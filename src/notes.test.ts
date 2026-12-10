// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { alignNotes, placeholderText, readFonts, readSlides, resolvePart, type SlideInfo } from './notes';

const NS = `xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"`;

function sp(type: string | null, paragraphs: string[]): string {
  const ph = type === null ? '<p:ph idx="1"/>' : `<p:ph type="${type}"/>`;
  const body = paragraphs.map((t) => `<a:p><a:r><a:t>${t}</a:t></a:r></a:p>`).join('');
  return `<p:sp><p:nvSpPr><p:cNvPr id="2" name="x"/><p:cNvSpPr/><p:nvPr>${ph}</p:nvPr></p:nvSpPr><p:txBody><a:bodyPr/>${body}</p:txBody></p:sp>`;
}

function slideXml(title: string, hidden = false): string {
  return `<p:sld ${NS}${hidden ? ' show="0"' : ''}><p:cSld><p:spTree>${sp('title', [title])}</p:spTree></p:cSld></p:sld>`;
}

function notesXml(lines: string[]): string {
  return `<p:notes ${NS}><p:cSld><p:spTree>${sp('sldImg', [])}${sp('body', lines)}${sp('sldNum', ['7'])}</p:spTree></p:cSld></p:notes>`;
}

/** A minimal deck: slide 2 is hidden and has no notes. */
function deck(): Record<string, string> {
  const rel = (id: string, target: string, type: string) =>
    `<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${type}" Target="${target}"/>`;
  const rels = (inner: string) => `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${inner}</Relationships>`;
  return {
    'ppt/presentation.xml': `<p:presentation ${NS}><p:sldIdLst><p:sldId id="256" r:id="rId2"/><p:sldId id="257" r:id="rId3"/><p:sldId id="258" r:id="rId4"/></p:sldIdLst></p:presentation>`,
    // Relationship order deliberately differs from slide order.
    'ppt/_rels/presentation.xml.rels': rels(
      rel('rId4', 'slides/slide3.xml', 'slide') + rel('rId2', 'slides/slide1.xml', 'slide') + rel('rId3', 'slides/slide2.xml', 'slide'),
    ),
    'ppt/slides/slide1.xml': slideXml('Welcome'),
    'ppt/slides/slide2.xml': slideXml('Backup', true),
    'ppt/slides/slide3.xml': slideXml('Results'),
    'ppt/slides/_rels/slide1.xml.rels': rels(rel('rId1', '../notesSlides/notesSlide1.xml', 'notesSlide')),
    'ppt/slides/_rels/slide3.xml.rels': rels(rel('rId1', '../notesSlides/notesSlide2.xml', 'notesSlide')),
    'ppt/notesSlides/notesSlide1.xml': notesXml(['Say hello.', 'Introduce the team.']),
    'ppt/notesSlides/notesSlide2.xml': notesXml(['Point at the graph.']),
  };
}

describe('resolvePart', () => {
  it('resolves relative targets', () => {
    expect(resolvePart('ppt/presentation.xml', 'slides/slide1.xml')).toBe('ppt/slides/slide1.xml');
    expect(resolvePart('ppt/slides/slide1.xml', '../notesSlides/notesSlide1.xml')).toBe('ppt/notesSlides/notesSlide1.xml');
    expect(resolvePart('ppt/slides/slide1.xml', '/ppt/media/a.png')).toBe('ppt/media/a.png');
  });
});

describe('placeholderText', () => {
  it('takes the notes body, not the slide number', () => {
    expect(placeholderText(notesXml(['One', 'Two']), ['body'])).toBe('One\nTwo');
  });
  it('treats a placeholder with no type as body', () => {
    const xml = `<p:notes ${NS}><p:cSld><p:spTree>${sp(null, ['Untyped'])}</p:spTree></p:cSld></p:notes>`;
    expect(placeholderText(xml, ['body'])).toBe('Untyped');
  });
});

describe('readSlides', () => {
  it('reads slides in presentation order with notes and hidden flags', () => {
    const files = deck();
    const slides = readSlides((p) => files[p] ?? null);
    expect(slides).toEqual([
      { title: 'Welcome', notes: 'Say hello.\nIntroduce the team.', hidden: false },
      { title: 'Backup', notes: '', hidden: true },
      { title: 'Results', notes: 'Point at the graph.', hidden: false },
    ]);
  });
  it('rejects a file that is not a pptx', () => {
    expect(() => readSlides(() => null)).toThrow(/not a PowerPoint/);
  });
});

describe('alignNotes', () => {
  const slides: SlideInfo[] = [
    { title: 'A', notes: 'a', hidden: false },
    { title: 'B', notes: 'b', hidden: true },
    { title: 'C', notes: 'c', hidden: false },
  ];
  it('skips hidden slides, like the PDF export does', () => {
    expect(alignNotes(slides, 2)).toEqual({ notes: ['a', 'c'] });
  });
  it('keeps hidden slides if the PDF has them', () => {
    expect(alignNotes(slides, 3)).toEqual({ notes: ['a', 'b', 'c'] });
  });
  it('warns when the counts do not match', () => {
    const r = alignNotes(slides, 5);
    expect(r.notes).toEqual(['a', 'c']);
    expect(r.warning).toMatch(/5 pages.*2 slides.*1 hidden/);
  });
});

describe('readFonts', () => {
  const theme = `<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:themeElements><a:fontScheme name="x">
    <a:majorFont><a:latin typeface="Aptos Display"/><a:ea typeface=""/></a:majorFont>
    <a:minorFont><a:latin typeface="Aptos"/></a:minorFont></a:fontScheme></a:themeElements></a:theme>`;
  const slide = `<p:sld ${NS}><p:cSld><p:spTree><p:sp><p:txBody><a:p><a:r><a:rPr><a:latin typeface="+mj-lt"/></a:rPr><a:t>x</a:t></a:r>
    <a:r><a:rPr><a:latin typeface="Georgia"/><a:sym typeface="Wingdings"/></a:rPr><a:t>y</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:sld>`;
  const pres = `<p:presentation ${NS}><p:embeddedFontLst><p:embeddedFont><p:font typeface="Georgia"/><p:regular r:id="rId9"/></p:embeddedFont></p:embeddedFontLst></p:presentation>`;
  const files: Record<string, string> = {
    'ppt/theme/theme1.xml': theme,
    'ppt/slides/slide1.xml': slide,
    'ppt/presentation.xml': pres,
  };
  it('collects theme and text fonts, skipping theme references and symbol fonts', () => {
    const f = readFonts(Object.keys(files), (p) => files[p] ?? null);
    expect(f.used).toEqual(['Aptos', 'Aptos Display', 'Georgia']);
  });
  it('lists embedded fonts', () => {
    expect(readFonts(Object.keys(files), (p) => files[p] ?? null).embedded).toEqual(['Georgia']);
  });
});
