// Lab: compare @aiden0z/pptx-renderer against the PDF export, slide by slide.
// Dev server only (lab/pptx.html is not a build input).

import { PptxViewer, RECOMMENDED_ZIP_LIMITS, buildPresentation, parseZip, type SlideHandle } from '@aiden0z/pptx-renderer';
import * as pdfjs from 'pdfjs-dist';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { OFFICE_FONT_FACES } from './officeFonts';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

const $ = (id: string) => document.getElementById(id)!;
const pptxFrame = $('pptx-frame');
const pdfFrame = $('pdf-frame');
const log = (msg: string) => ($('log').textContent += `${msg}\n`);

let viewer: PptxViewer | null = null;
let handle: SlideHandle | null = null;
let pdf: PDFDocumentProxy | null = null;
let index = 0;
let count = 0;
let aspect = 16 / 9;
let useFonts = true;
let lastFiles: File[] = [];

function sizeFrames(): number {
  const w = pptxFrame.parentElement!.clientWidth;
  for (const f of [pptxFrame, pdfFrame]) {
    f.style.width = `${w}px`;
    f.style.height = `${w / aspect}px`;
  }
  return w;
}

async function show(): Promise<void> {
  $('status').textContent = count ? `Slide ${index + 1} / ${count}` : 'No file';
  const w = sizeFrames();
  if (viewer) {
    handle?.dispose();
    pptxFrame.replaceChildren();
    const t0 = performance.now();
    handle = viewer.renderSlideToContainer(index, pptxFrame, w / viewer.slideWidth);
    $('timing').textContent = `renderer: ${Math.round(performance.now() - t0)} ms`;
  }
  if (pdf && index < pdf.numPages) {
    const page = await pdf.getPage(index + 1);
    const vp = page.getViewport({ scale: 1 });
    const dpr = devicePixelRatio || 1;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round((w / aspect) * dpr);
    await page.render({
      canvas,
      canvasContext: canvas.getContext('2d')!,
      viewport: vp,
      transform: [canvas.width / vp.width, 0, 0, canvas.height / vp.height, 0, 0],
    }).promise;
    pdfFrame.replaceChildren(canvas);
  } else {
    pdfFrame.replaceChildren();
  }
}

async function openPptx(file: File): Promise<void> {
  const t0 = performance.now();
  const files = await parseZip(await file.arrayBuffer(), RECOMMENDED_ZIP_LIMITS);
  const presentation = buildPresentation(files);
  viewer?.destroy();
  viewer = new PptxViewer($('hidden'), {
    pdfjs: false,
    fontFaces: useFonts ? OFFICE_FONT_FACES : undefined,
    onNodeError: (id, err) => log(`node ${id}: ${String(err)}`),
    onSlideError: (i, err) => log(`slide ${i + 1}: ${String(err)}`),
  });
  viewer.load(presentation);
  count = viewer.slideCount;
  aspect = viewer.slideWidth / viewer.slideHeight;
  index = 0;
  log(`${file.name}: ${count} slides, ${viewer.slideWidth} × ${viewer.slideHeight}, parsed in ${Math.round(performance.now() - t0)} ms`);
}

async function openFiles(files: File[]): Promise<void> {
  lastFiles = files;
  $('log').textContent = '';
  const pptx = files.find((f) => /\.pptx$/i.test(f.name));
  const pdfFile = files.find((f) => /\.pdf$/i.test(f.name));
  try {
    if (pptx) await openPptx(pptx);
    pdf = pdfFile ? await pdfjs.getDocument({ data: new Uint8Array(await pdfFile.arrayBuffer()) }).promise : null;
    if (!pptx && pdf) {
      count = pdf.numPages;
      const vp = (await pdf.getPage(1)).getViewport({ scale: 1 });
      aspect = vp.width / vp.height;
    }
    await show();
  } catch (err) {
    log(`error: ${(err as Error).stack ?? err}`);
  }
}

$('prev').addEventListener('click', () => {
  if (index > 0) index--;
  void show();
});
$('next').addEventListener('click', () => {
  if (index < count - 1) index++;
  void show();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowRight' || e.key === 'PageDown') $('next').click();
  if (e.key === 'ArrowLeft' || e.key === 'PageUp') $('prev').click();
});
window.addEventListener('dragover', (e) => e.preventDefault());
window.addEventListener('drop', (e) => {
  e.preventDefault();
  void openFiles([...(e.dataTransfer?.files ?? [])]);
});
window.addEventListener('resize', () => void show());
$('fonts').addEventListener('change', () => {
  useFonts = ($('fonts') as HTMLInputElement).checked;
  const keep = index;
  void openFiles(lastFiles).then(() => {
    index = Math.min(keep, count - 1);
    return show();
  });
});
log(`${OFFICE_FONT_FACES.length} Office lookalike font faces available`);
