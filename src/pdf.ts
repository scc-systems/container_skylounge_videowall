// PDF content. pdf.js renders each page straight onto a canvas at the squashed
// on-screen size with a non-uniform transform, so each page is sampled once.
//
// Each output window loads its own copy of the document with its own
// ownerDocument, so pdf.js registers fonts where that window's canvases can
// use them.

import * as pdfjs from 'pdfjs-dist';
import type { PDFDocumentLoadingTask, PDFDocumentProxy } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { containRect, type Rect } from './geometry';
import { alignNotes, type SlideInfo } from './notes';
import type { Content, View } from './show';
import type { Stage } from './stage';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

const CACHE_SIZE = 6;

function load(data: Uint8Array, ownerDocument: Document): PDFDocumentLoadingTask {
  // pdf.js may transfer the buffer to its worker, so give it a copy.
  return pdfjs.getDocument({ data: data.slice(), ownerDocument });
}

export class PdfContent implements Content {
  readonly kind = 'pdf';
  readonly hasNextPreview = true;
  readonly name: string;
  readonly data: Uint8Array;
  /** Loaded in the laptop's document, for the preview and thumbnails. */
  readonly doc: PDFDocumentProxy;
  private task: PDFDocumentLoadingTask;
  private page = 0;
  private onChange: () => void;
  private thumbs = new Map<string, Promise<HTMLCanvasElement>>();
  /** Speaker notes per page, from the .pptx. Only shown on the laptop. */
  notes: string[] | null = null;
  notesWarning: string | undefined;
  notesFile = '';

  private constructor(name: string, data: Uint8Array, task: PDFDocumentLoadingTask, doc: PDFDocumentProxy, onChange: () => void) {
    this.name = name;
    this.data = data;
    this.task = task;
    this.doc = doc;
    this.onChange = onChange;
  }

  static async open(file: File, onChange: () => void): Promise<PdfContent> {
    const data = new Uint8Array(await file.arrayBuffer());
    const task = load(data, document);
    const doc = await task.promise;
    return new PdfContent(file.name, data, task, doc, onChange);
  }

  get index(): number {
    return this.page;
  }
  get count(): number {
    return this.doc.numPages;
  }
  /** 1-based page number. */
  get pageNumber(): number {
    return this.page + 1;
  }

  createView(stage: Stage): View {
    return new PdfView(this, stage);
  }

  setNotes(slides: SlideInfo[], fileName: string): void {
    const aligned = alignNotes(slides, this.count);
    this.notes = aligned.notes;
    this.notesWarning = aligned.warning;
    this.notesFile = fileName;
    this.onChange();
  }

  clearNotes(): void {
    this.notes = null;
    this.notesWarning = undefined;
    this.notesFile = '';
    this.onChange();
  }

  /** Notes for the current page; null if no .pptx was added. */
  currentNotes(): string | null {
    return this.notes ? (this.notes[this.page] ?? '') : null;
  }

  dispose(): void {
    this.thumbs.clear();
    void this.task.destroy();
  }

  status(): string {
    return `Page ${this.page + 1} / ${this.count}`;
  }

  nextLabel(): string {
    return this.page + 1 < this.count ? 'Next' : 'End of slides';
  }

  go(i: number): void {
    const n = Math.min(Math.max(0, i), this.count - 1);
    if (n === this.page) return;
    this.page = n;
    this.onChange();
  }
  next(): void {
    this.go(this.page + 1);
  }
  prev(): void {
    this.go(this.page - 1);
  }

  onKey(e: KeyboardEvent): boolean {
    if (e.key === 'Home') this.go(0);
    else if (e.key === 'End') this.go(this.count - 1);
    else return false;
    return true;
  }

  /** A small, unsquashed thumbnail for the laptop page. Cached. */
  thumbnail(index: number, maxW: number, maxH: number): Promise<HTMLCanvasElement> {
    const dpr = window.devicePixelRatio || 1;
    const key = `${index}:${maxW}x${maxH}@${dpr}`;
    let p = this.thumbs.get(key);
    if (!p) {
      p = (async () => {
        const page = await this.doc.getPage(index + 1);
        const vp = page.getViewport({ scale: 1 });
        const r = containRect(vp.width / vp.height, { x: 0, y: 0, w: maxW, h: maxH });
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(r.w * dpr);
        canvas.height = Math.round(r.h * dpr);
        canvas.style.width = `${r.w}px`;
        canvas.style.height = `${r.h}px`;
        const s = canvas.width / vp.width;
        await page.render({
          canvas,
          canvasContext: canvas.getContext('2d', { alpha: false })!,
          viewport: vp,
          transform: [s, 0, 0, canvas.height / vp.height, 0, 0],
        }).promise;
        return canvas;
      })();
      this.thumbs.set(key, p);
    }
    return p;
  }
}

interface Placed {
  canvas: HTMLCanvasElement;
  /** Top-left in device pixels. */
  dx: number;
  dy: number;
}

class PdfView implements View {
  private content: PdfContent;
  private stage: Stage;
  private doc: Promise<PDFDocumentProxy>;
  private task: PDFDocumentLoadingTask | null = null;
  private cache = new Map<string, Promise<HTMLCanvasElement>>();
  private generation = 0;
  private main: HTMLCanvasElement | null = null;
  private preview: HTMLCanvasElement | null = null;

  constructor(content: PdfContent, stage: Stage) {
    this.content = content;
    this.stage = stage;
    if (stage.doc === document) {
      this.doc = Promise.resolve(content.doc);
    } else {
      this.task = load(content.data, stage.doc);
      this.doc = this.task.promise;
    }
    this.render();
  }

  layout(): void {
    this.render();
  }
  update(): void {
    this.render();
  }

  destroy(): void {
    this.generation++;
    this.cache.clear();
    this.main?.remove();
    this.preview?.remove();
    void this.task?.destroy();
  }

  private render(): void {
    const gen = ++this.generation;
    void this.show(gen).catch((err) => {
      if (gen === this.generation) console.error(err);
    });
  }

  private async show(gen: number): Promise<void> {
    const doc = await this.doc;
    if (gen !== this.generation) return;
    const stage = this.stage;
    const page = this.content.pageNumber;
    const box = stage.contentRect();
    const main = await this.place(doc, page, box);
    if (gen !== this.generation) return;
    this.swap('main', main);

    const side = stage.sideRect();
    if (side && stage.side === 'next' && page < doc.numPages) {
      const pv = await this.place(doc, page + 1, previewBox(side));
      if (gen !== this.generation) return;
      this.swap('preview', pv);
    } else {
      this.swap('preview', null);
    }

    // Warm the cache so the clicker feels instant.
    if (page < doc.numPages) void this.place(doc, page + 1, box).catch(() => {});
    if (page > 1) void this.place(doc, page - 1, box).catch(() => {});
  }

  private swap(slot: 'main' | 'preview', placed: Placed | null): void {
    const old = slot === 'main' ? this.main : this.preview;
    const next = placed?.canvas ?? null;
    if (old && old !== next) old.remove();
    if (placed) {
      const dpr = this.stage.dpr;
      const c = placed.canvas;
      c.className = `pdf-${slot}`;
      c.style.left = `${placed.dx / dpr}px`;
      c.style.top = `${placed.dy / dpr}px`;
      c.style.width = `${c.width / dpr}px`;
      c.style.height = `${c.height / dpr}px`;
      if (c.parentElement !== this.stage.realEl) this.stage.realEl.append(c);
    }
    if (slot === 'main') this.main = next;
    else this.preview = next;
  }

  /** Work out where a page goes on screen and get (or render) its canvas. */
  private async place(doc: PDFDocumentProxy, pageNum: number, virtBox: Rect): Promise<Placed> {
    const page = await doc.getPage(pageNum);
    const viewport = page.getViewport({ scale: 1 });
    const virt = containRect(viewport.width / viewport.height, virtBox);
    const real = this.stage.toReal(virt);
    const dpr = this.stage.dpr;
    // Snap to whole device pixels so the canvas maps 1:1 onto the screen.
    const dx = Math.round(real.x * dpr);
    const dy = Math.round(real.y * dpr);
    const dw = Math.max(1, Math.round((real.x + real.w) * dpr) - dx);
    const dh = Math.max(1, Math.round((real.y + real.h) * dpr) - dy);

    const key = `${pageNum}:${dw}x${dh}`;
    let pending = this.cache.get(key);
    if (pending) {
      this.cache.delete(key); // refresh LRU order
    } else {
      pending = this.draw(doc, pageNum, dw, dh);
      pending.catch(() => this.cache.delete(key));
    }
    this.cache.set(key, pending);
    while (this.cache.size > CACHE_SIZE) {
      this.cache.delete(this.cache.keys().next().value!);
    }
    return { canvas: await pending, dx, dy };
  }

  private async draw(doc: PDFDocumentProxy, pageNum: number, w: number, h: number): Promise<HTMLCanvasElement> {
    const page = await doc.getPage(pageNum);
    const viewport = page.getViewport({ scale: 1 });
    const canvas = this.stage.doc.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const canvasContext = canvas.getContext('2d', { alpha: false })!;
    // Non-uniform scale: squash horizontally, straight onto the output pixels.
    const sx = w / viewport.width;
    const sy = h / viewport.height;
    await page.render({ canvas, canvasContext, viewport, transform: [sx, 0, 0, sy, 0, 0] }).promise;
    return canvas;
  }
}

/** Leave room for the "Next" label above the preview. */
export function previewBox(side: Rect): Rect {
  const pad = side.w * 0.06;
  const label = side.h * 0.12;
  return { x: side.x + pad, y: side.y + label, w: side.w - 2 * pad, h: side.h - label - pad };
}
