// Speaker notes from a PowerPoint (.pptx) file.
//
// We don't draw PowerPoint slides: the PDF export does that, faithfully. A
// .pptx is a zip of XML, and the speaker notes are plain text in it, so we
// read just the notes and show them on the laptop next to the PDF.

import { strFromU8, unzip, type Unzipped } from 'fflate';

export interface SlideInfo {
  title: string;
  notes: string;
  /** Hidden slides are left out of a PDF export by default. */
  hidden: boolean;
}

/** All elements below `node` with this local name, whatever the namespace. */
function els(node: Document | Element, name: string): Element[] {
  return [...node.getElementsByTagName('*')].filter((e) => e.localName === name);
}

function parseXml(xml: string): Document {
  return new DOMParser().parseFromString(xml, 'application/xml');
}

/** Relationship id -> { target, type } from a .rels file. */
export function parseRels(xml: string): Map<string, { target: string; type: string }> {
  const map = new Map<string, { target: string; type: string }>();
  for (const r of els(parseXml(xml), 'Relationship')) {
    map.set(r.getAttribute('Id') ?? '', {
      target: r.getAttribute('Target') ?? '',
      type: r.getAttribute('Type') ?? '',
    });
  }
  return map;
}

/** Resolve a relationship target against the folder of the part that has it. */
export function resolvePart(fromPart: string, target: string): string {
  if (target.startsWith('/')) return target.slice(1);
  const parts = fromPart.split('/').slice(0, -1);
  for (const seg of target.split('/')) {
    if (seg === '..') parts.pop();
    else if (seg && seg !== '.') parts.push(seg);
  }
  return parts.join('/');
}

/** The .rels part that belongs to a part: ppt/slides/slide1.xml -> ppt/slides/_rels/slide1.xml.rels */
function relsPath(part: string): string {
  const i = part.lastIndexOf('/');
  return `${part.slice(0, i)}/_rels/${part.slice(i + 1)}.rels`;
}

/** Text of a text body, one line per paragraph. */
function bodyText(txBody: Element): string {
  const lines: string[] = [];
  for (const p of els(txBody, 'p')) {
    let line = '';
    for (const child of p.children) {
      if (child.localName === 'r' || child.localName === 'fld') {
        line += els(child, 't').map((t) => t.textContent ?? '').join('');
      } else if (child.localName === 'br') {
        line += '\n';
      }
    }
    lines.push(line);
  }
  return lines.join('\n').trim();
}

/**
 * Text of the shapes whose placeholder type is one of `types`.
 * In notes slides the notes are the "body" placeholder; the slide picture
 * and slide number are other placeholder types.
 */
export function placeholderText(xml: string, types: string[]): string {
  const out: string[] = [];
  for (const sp of els(parseXml(xml), 'sp')) {
    const ph = els(sp, 'ph')[0];
    if (!ph) continue;
    // A placeholder with no type is a body placeholder.
    const type = ph.getAttribute('type') ?? 'body';
    if (!types.includes(type)) continue;
    const tx = els(sp, 'txBody')[0];
    const text = tx ? bodyText(tx) : '';
    if (text) out.push(text);
  }
  return out.join('\n\n');
}

export function isHiddenSlide(xml: string): boolean {
  return parseXml(xml).documentElement.getAttribute('show') === '0';
}

/** Slides in presentation order, with title, notes and hidden flag. */
export function readSlides(read: (part: string) => string | null): SlideInfo[] {
  const presPart = 'ppt/presentation.xml';
  const pres = read(presPart);
  const presRels = read(relsPath(presPart));
  if (!pres || !presRels) throw new Error('This is not a PowerPoint (.pptx) file.');
  const rels = parseRels(presRels);
  const slides: SlideInfo[] = [];
  for (const id of els(parseXml(pres), 'sldId')) {
    // The relationship id is the prefixed "r:id", not the plain numeric "id".
    const rid = [...id.attributes].find((a) => a.localName === 'id' && a.name.includes(':'))?.value;
    const rel = rid ? rels.get(rid) : undefined;
    if (!rel) continue;
    const slidePart = resolvePart(presPart, rel.target);
    const slideXml = read(slidePart);
    if (!slideXml) continue;
    let notes = '';
    const slideRels = read(relsPath(slidePart));
    if (slideRels) {
      for (const r of parseRels(slideRels).values()) {
        if (!r.type.endsWith('/notesSlide')) continue;
        const notesXml = read(resolvePart(slidePart, r.target));
        if (notesXml) notes = placeholderText(notesXml, ['body']);
      }
    }
    slides.push({
      title: placeholderText(slideXml, ['title', 'ctrTitle']).replace(/\s+/g, ' '),
      notes,
      hidden: isHiddenSlide(slideXml),
    });
  }
  return slides;
}

export interface FontInfo {
  /** Latin fonts the deck uses: theme fonts and fonts set on text. */
  used: string[];
  /** Fonts embedded in the file (PowerPoint "Embed fonts in the file"). */
  embedded: string[];
}

/** Symbol fonts are used for bullets; missing ones don't change text layout. */
const IGNORED_FONTS = new Set(['Symbol', 'Wingdings', 'Wingdings 2', 'Wingdings 3', 'Webdings', 'Marlett']);

/** Which fonts a deck needs, from its theme, masters, layouts and slides. */
export function readFonts(parts: string[], read: (part: string) => string | null): FontInfo {
  const used = new Set<string>();
  const scan = (xml: string) => {
    for (const el of els(parseXml(xml), 'latin')) {
      const face = el.getAttribute('typeface') ?? '';
      // "+mj-lt" / "+mn-lt" point at the theme fonts, which we read directly.
      if (face && !face.startsWith('+') && !IGNORED_FONTS.has(face)) used.add(face);
    }
  };
  for (const part of parts) {
    if (/^ppt\/(theme|slideMasters|slideLayouts|slides)\/[^/]+\.xml$/.test(part)) {
      const xml = read(part);
      if (xml) scan(xml);
    }
  }
  const embedded = new Set<string>();
  const pres = read('ppt/presentation.xml');
  if (pres) {
    for (const f of els(parseXml(pres), 'embeddedFont')) {
      const face = els(f, 'font')[0]?.getAttribute('typeface');
      if (face) embedded.add(face);
    }
  }
  return { used: [...used].sort(), embedded: [...embedded].sort() };
}

export interface PptxInfo {
  slides: SlideInfo[];
  fonts: FontInfo;
}

/** Read the slides and fonts of a .pptx file. Only the XML is unzipped, not the media. */
export async function readPptx(file: File): Promise<PptxInfo> {
  const data = new Uint8Array(await file.arrayBuffer());
  const files = await new Promise<Unzipped>((resolve, reject) =>
    unzip(
      data,
      { filter: (f) => f.name.startsWith('ppt/') && /\.(xml|rels)$/.test(f.name) },
      (err, out) => (err ? reject(new Error('This is not a PowerPoint (.pptx) file.')) : resolve(out)),
    ),
  );
  const read = (part: string) => (files[part] ? strFromU8(files[part]) : null);
  return { slides: readSlides(read), fonts: readFonts(Object.keys(files), read) };
}

export interface AlignedNotes {
  /** Notes for each PDF page, by page index. */
  notes: string[];
  /** Set when the slides and pages may not line up. */
  warning?: string;
}

/**
 * Match slides to PDF pages. PowerPoint leaves hidden slides out of a PDF
 * export unless asked, so try visible slides first, then all slides.
 */
export function alignNotes(slides: SlideInfo[], pageCount: number): AlignedNotes {
  const visible = slides.filter((s) => !s.hidden);
  if (visible.length === pageCount) return { notes: visible.map((s) => s.notes) };
  if (slides.length === pageCount) return { notes: slides.map((s) => s.notes) };
  const hidden = slides.length - visible.length;
  return {
    notes: visible.map((s) => s.notes),
    warning:
      `The PDF has ${pageCount} pages but the PowerPoint has ${visible.length} slides` +
      `${hidden ? ` (plus ${hidden} hidden)` : ''}. The notes may be on the wrong slides. ` +
      'Export the PDF again from this PowerPoint file.',
  };
}
