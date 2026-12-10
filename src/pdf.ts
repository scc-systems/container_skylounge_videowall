// PDF source. pdf.js renders each page straight onto a canvas at the squashed
// on-screen size with a non-uniform transform, so each page is sampled once.

import * as pdfjs from 'pdfjs-dist';
import type { PDFDocumentLoadingTask, PDFDocumentProxy } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { containRect, type Rect } from './geometry';
import type { Source, Stage } from './stage';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

const CACHE_SIZE = 6;

interface Placed {
  canvas: HTMLCanvasElement;
  /** Device-pixel rect on screen. */
  dx: number;
  dy: number;
}

export class PdfSource implements Source {
  readonly kind = 'pdf';
  readonly hasNextPreview = true;
  readonly name: string;

  private doc: PDFDocumentProxy;
  private task: PDFDocumentLoadingTask;
  private page = 1;
  private stage!: Stage;
  private cache = new Map<string, Promise<HTMLCanvasElement>>();
  private generation = 0;
  private main: HTMLCanvasElement | null = null;
  private preview: HTMLCanvasElement | null = null;
  private onChange: () => void;

  private constructor(task: PDFDocumentLoadingTask, doc: PDFDocumentProxy, name: string, onChange: () => void) {
    this.task = task;
    this.doc = doc;
    this.name = name;
    this.onChange = onChange;
  }

  static async open(file: File, onChange: () => void): Promise<PdfSource> {
    const data = new Uint8Array(await file.arrayBuffer());
    const task = pdfjs.getDocument({ data });
    const doc = await task.promise;
    return new PdfSource(task, doc, file.name, onChange);
  }

  get pageCount(): number {
    return this.doc.numPages;
  }

  get currentPage(): number {
    return this.page;
  }

  mount(stage: Stage): void {
    this.stage = stage;
  }

  unmount(): void {
    this.generation++;
    this.cache.clear();
    void this.task.destroy();
  }

  status(): string {
    return `Page ${this.page} / ${this.doc.numPages}`;
  }

  next(): void {
    this.go(this.page + 1);
  }
  prev(): void {
    this.go(this.page - 1);
  }
  first(): void {
    this.go(1);
  }
  last(): void {
    this.go(this.doc.numPages);
  }

  go(n: number): void {
    const clamped = Math.min(Math.max(1, n), this.doc.numPages);
    if (clamped === this.page) return;
    this.page = clamped;
    this.layout();
    this.onChange();
  }

  layout(): void {
    const gen = ++this.generation;
    void this.show(gen);
  }

  private async show(gen: number): Promise<void> {
    const stage = this.stage;
    const box = stage.contentRect();
    const main = await this.place(this.page, box);
    if (gen !== this.generation) return;
    this.swap('main', main);

    const side = stage.sideRect();
    const wantPreview = side && stage.side === 'next' && this.page < this.doc.numPages;
    if (wantPreview) {
      const pv = await this.place(this.page + 1, previewBox(side));
      if (gen !== this.generation) return;
      this.swap('preview', pv);
    } else {
      this.swap('preview', null);
    }

    // Warm the cache so the clicker feels instant.
    if (this.page < this.doc.numPages) void this.place(this.page + 1, box);
    if (this.page > 1) void this.place(this.page - 1, box);
  }

  private swap(slot: 'main' | 'preview', placed: Placed | null): void {
    const old = slot === 'main' ? this.main : this.preview;
    const next = placed?.canvas ?? null;
    if (old && old !== next) old.remove();
    if (placed) {
      const dpr = window.devicePixelRatio || 1;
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
  private async place(pageNum: number, virtBox: Rect): Promise<Placed> {
    const page = await this.doc.getPage(pageNum);
    const viewport = page.getViewport({ scale: 1 });
    const virt = containRect(viewport.width / viewport.height, virtBox);
    const real = this.stage.toReal(virt);
    const dpr = window.devicePixelRatio || 1;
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
      pending = this.render(pageNum, dw, dh);
      pending.catch(() => this.cache.delete(key));
    }
    this.cache.set(key, pending);
    while (this.cache.size > CACHE_SIZE) {
      const oldest = this.cache.keys().next().value!;
      this.cache.delete(oldest);
    }
    return { canvas: await pending, dx, dy };
  }

  private async render(pageNum: number, w: number, h: number): Promise<HTMLCanvasElement> {
    const page = await this.doc.getPage(pageNum);
    const viewport = page.getViewport({ scale: 1 });
    const canvas = document.createElement('canvas');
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
