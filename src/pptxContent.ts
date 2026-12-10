// A .pptx shown directly: the slides are drawn by @aiden0z/pptx-renderer as
// HTML/SVG inside the squashed stage, and the speaker notes come from the same
// file. Hidden slides are skipped, as in a slideshow.
//
// Each window draws with its own copy of the renderer (see pptx.ts), so the
// wall window loads the deck itself from the bytes we hand it.

import { containRect, type Rect } from './geometry';
import type { WallWindow } from './link';
import { readPptx } from './notes';
import { missingFonts } from './officeFonts';
import { previewBox } from './pdf';
import type { PptxDeck, SlideHandle } from './pptx';
import type { Content, View } from './show';
import { placeVirtual, type Stage } from './stage';

export class PptxContent implements Content {
  readonly kind = 'pptx';
  readonly hasNextPreview = true;
  readonly name: string;
  readonly file: File;
  readonly notesFile: string;
  /** Fonts the deck uses that this laptop can't draw faithfully. */
  readonly missingFonts: string[];
  notesWarning: string | undefined;
  private buffer: ArrayBuffer;
  /** Drawn on this page: preview and thumbnails. */
  private deck: PptxDeck;
  /** Decks loaded inside other windows (the wall). */
  private remote = new Map<Window, Promise<PptxDeck>>();
  /** Deck slide numbers of the visible slides, in order. */
  private order: number[];
  private notes: string[];
  private pos = 0;
  private onChange: () => void;

  private constructor(
    file: File,
    buffer: ArrayBuffer,
    deck: PptxDeck,
    notes: string[],
    missing: string[],
    onChange: () => void,
  ) {
    this.name = file.name;
    this.file = file;
    this.notesFile = file.name;
    this.buffer = buffer;
    this.deck = deck;
    this.order = deck.hidden.flatMap((h, i) => (h ? [] : [i]));
    this.notes = notes;
    this.missingFonts = missing;
    this.onChange = onChange;
    if (notes.length !== this.order.length) {
      this.notesWarning = 'The speaker notes may be on the wrong slides: this file has an unusual slide list.';
    }
  }

  static async open(file: File, onChange: () => void): Promise<PptxContent> {
    const buffer = await file.arrayBuffer();
    const [{ PptxDeck }, info] = await Promise.all([import('./pptx'), readPptx(file)]);
    const deck = await PptxDeck.open(buffer.slice(0));
    const notes = info.slides.filter((s) => !s.hidden).map((s) => s.notes);
    return new PptxContent(file, buffer, deck, notes, missingFonts(info.fonts.used, info.fonts.embedded), onChange);
  }

  get index(): number {
    return this.pos;
  }
  get count(): number {
    return this.order.length;
  }
  /** Deck slide number for a position in the show. */
  slideAt(pos: number): number | undefined {
    return this.order[pos];
  }
  get aspect(): number {
    return this.deck.width / this.deck.height;
  }

  /** The deck for a stage: this page's, or one loaded inside the wall window. */
  deckFor(stage: Stage): Promise<PptxDeck> {
    if (stage.doc === document) return Promise.resolve(this.deck);
    let p = this.remote.get(stage.win);
    if (!p) {
      const wall = (stage.win as WallWindow).__skyloungeWall;
      if (!wall) return Promise.reject(new Error('The wall window is not ready.'));
      p = wall.openDeck(this.buffer.slice(0));
      this.remote.set(stage.win, p);
    }
    return p;
  }

  forgetWindow(win: Window): void {
    const p = this.remote.get(win);
    this.remote.delete(win);
    void p?.then((d) => d.destroy()).catch(() => {});
  }

  createView(stage: Stage): View {
    return new PptxView(this, stage);
  }

  dispose(): void {
    for (const win of [...this.remote.keys()]) this.forgetWindow(win);
    this.deck.destroy();
  }

  status(): string {
    return `Slide ${this.pos + 1} / ${this.count}`;
  }

  nextLabel(): string {
    return this.pos + 1 < this.count ? 'Next' : 'End of slides';
  }

  go(i: number): void {
    const n = Math.min(Math.max(0, i), this.count - 1);
    if (n === this.pos) return;
    this.pos = n;
    this.onChange();
  }
  next(): void {
    this.go(this.pos + 1);
  }
  prev(): void {
    this.go(this.pos - 1);
  }
  onKey(e: KeyboardEvent): boolean {
    if (e.key === 'Home') this.go(0);
    else if (e.key === 'End') this.go(this.count - 1);
    else return false;
    return true;
  }

  currentNotes(): string | null {
    return this.notes[this.pos] ?? '';
  }

  /** A thumbnail of a slide in the show, for the laptop page. */
  thumbnail(pos: number, width: number, height: number): HTMLElement {
    const box = document.createElement('div');
    box.className = 'pptx-thumb';
    const fit = containRect(this.aspect, { x: 0, y: 0, w: width, h: height });
    box.style.width = `${fit.w}px`;
    box.style.height = `${fit.h}px`;
    const slide = this.order[pos];
    // Charts size themselves when drawn and again if moved, so draw once the
    // caller has put the box in its place on the page.
    if (slide !== undefined) {
      requestAnimationFrame(() => {
        if (box.isConnected) this.deck.render(slide, box, fit.w);
      });
    }
    return box;
  }
}

interface Shown {
  box: HTMLElement;
  handle: SlideHandle | null;
}

class PptxView implements View {
  private content: PptxContent;
  private stage: Stage;
  private generation = 0;
  private main: Shown | null = null;
  private preview: Shown | null = null;
  private onFonts = () => this.render();

  constructor(content: PptxContent, stage: Stage) {
    this.content = content;
    this.stage = stage;
    // Fonts (lookalikes, embedded fonts) load after the first draw: redraw then.
    stage.doc.fonts.addEventListener('loadingdone', this.onFonts);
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
    this.stage.doc.fonts.removeEventListener('loadingdone', this.onFonts);
    this.clear(this.main);
    this.clear(this.preview);
    this.main = this.preview = null;
    if (this.stage.doc !== document) this.content.forgetWindow(this.stage.win);
  }

  private clear(s: Shown | null): void {
    s?.handle?.dispose();
    s?.box.remove();
  }

  private render(): void {
    const gen = ++this.generation;
    void this.show(gen).catch((err) => {
      if (gen === this.generation) console.error(err);
    });
  }

  private async show(gen: number): Promise<void> {
    const deck = await this.content.deckFor(this.stage);
    if (gen !== this.generation) return;
    const stage = this.stage;
    const c = this.content;

    const box = stage.contentRect();
    const slide = c.slideAt(c.index);
    const main = slide === undefined ? null : this.draw(deck, slide, stage.contentEl, box, box);

    const side = stage.sideRect();
    const nextSlide = c.slideAt(c.index + 1);
    const preview =
      side && stage.side === 'next' && nextSlide !== undefined
        ? this.draw(deck, nextSlide, stage.sideEl, previewBox(side), side)
        : null;

    // Swap once pictures are decoded, so a slide change never flashes blank.
    await Promise.race([decoded([main, preview]), wait(stage.win, 400)]);
    if (gen !== this.generation) {
      this.clear(main);
      this.clear(preview);
      return;
    }
    this.clear(this.main);
    this.clear(this.preview);
    for (const s of [main, preview]) if (s) s.box.style.visibility = '';
    this.main = main;
    this.preview = preview;
  }

  /**
   * Draw a slide fitted into `area` (virtual coords). `parent` is positioned
   * at `origin`, so the box is placed relative to it.
   */
  private draw(deck: PptxDeck, slide: number, parent: HTMLElement, area: Rect, origin: Rect): Shown {
    const fit = containRect(deck.width / deck.height, area);
    const box = this.stage.doc.createElement('div');
    box.className = 'pptx-slide';
    box.style.visibility = 'hidden';
    placeVirtual(box, { x: fit.x - origin.x, y: fit.y - origin.y, w: fit.w, h: fit.h });
    parent.append(box);
    return { box, handle: deck.render(slide, box, fit.w) };
  }
}

function decoded(shown: Array<Shown | null>): Promise<unknown> {
  const imgs = shown.flatMap((s) => (s ? [...s.box.querySelectorAll('img')] : []));
  return Promise.all(imgs.map((i) => i.decode().catch(() => {})));
}

function wait(win: Window, ms: number): Promise<void> {
  return new Promise((r) => win.setTimeout(r, ms));
}
