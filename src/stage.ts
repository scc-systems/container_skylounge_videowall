// One output surface: the 8:3 preview on the laptop, or the wall window.
//
// The surface has three layers:
//  - .stage: the virtual 8:3 stage, CSS-squashed by scaleX(squash). Images,
//    video, screen share and the clock live here.
//  - .real: an unsquashed layer in on-screen px. PDF canvases live here because
//    pdf.js already renders them squashed; CSS-squashing them again would
//    resample twice and soften the text.
//  - .top: a second squashed layer above .real, for the test pattern,
//    blackout and on-screen display (OSD).
//
// A Stage may live in another window (the wall). It uses that window's
// ResizeObserver, animation frames and devicePixelRatio, and creates elements
// with that window's document.

import {
  SQUASH,
  contentBox,
  sideBox,
  stageGeometry,
  toReal,
  type Layout,
  type Rect,
  type StageGeometry,
} from './geometry';
import { Osd } from './osd';

export type SideMode = 'clock' | 'next' | 'none';

export function placeVirtual(el: HTMLElement, r: Rect): void {
  el.style.left = `${r.x}px`;
  el.style.top = `${r.y}px`;
  el.style.width = `${r.w}px`;
  el.style.height = `${r.h}px`;
}

/** Build the surface markup in the given document. */
export function buildSurface(doc: Document, isWall: boolean): HTMLElement {
  const s = doc.createElement('div');
  s.className = `surface ${isWall ? 'is-wall' : 'is-preview'}`;
  s.innerHTML = `
    <div class="stage virtual">
      <div class="content"></div>
      <div class="side" hidden>
        <div class="clock"><div class="time"></div><div class="date"></div></div>
        <div class="next-label" hidden>Next</div>
      </div>
    </div>
    <div class="real"></div>
    <div class="top virtual">
      ${isWall ? '' : '<div class="bezels" aria-hidden="true"></div>'}
      <div class="empty">
        <p class="kicker">InfoLab21</p>
        <p class="big">SkyLounge Video Wall</p>
        <p class="sub">${isWall ? 'Choose something to show on the laptop.' : 'Open a file or share a window.'}</p>
      </div>
      <div class="pattern" hidden></div>
      <div class="blackout" hidden>${isWall ? '' : '<span>The wall is black. Press B to bring it back.</span>'}</div>
      <div class="osd"></div>
    </div>`;
  return s;
}

export class Stage {
  readonly win: Window;
  readonly doc: Document;
  readonly isWall: boolean;
  readonly surface: HTMLElement;
  readonly stageEl: HTMLElement;
  readonly topEl: HTMLElement;
  readonly realEl: HTMLElement;
  readonly contentEl: HTMLElement;
  readonly sideEl: HTMLElement;
  readonly osd: Osd;

  layout: Layout = 'centre';
  side: SideMode = 'clock';

  private listeners: Array<() => void> = [];
  private geo: StageGeometry = stageGeometry(1, 1, 1);
  private frame = 0;
  private ro: ResizeObserver;
  private onResize = () => this.schedule();

  constructor(surface: HTMLElement, isWall: boolean) {
    this.surface = surface;
    this.isWall = isWall;
    this.doc = surface.ownerDocument;
    this.win = this.doc.defaultView!;
    const q = (sel: string) => surface.querySelector<HTMLElement>(sel)!;
    this.stageEl = q('.stage');
    this.topEl = q('.top');
    this.realEl = q('.real');
    this.contentEl = q('.content');
    this.sideEl = q('.side');
    this.osd = new Osd(q('.osd'));
    this.ro = new (this.win as Window & typeof globalThis).ResizeObserver(this.onResize);
    this.ro.observe(surface);
    this.win.addEventListener('resize', this.onResize);
  }

  get dpr(): number {
    return this.win.devicePixelRatio || 1;
  }

  q<T extends HTMLElement = HTMLElement>(sel: string): T {
    return this.surface.querySelector<T>(sel)!;
  }

  onLayout(fn: () => void): void {
    this.listeners.push(fn);
  }

  geometry(): StageGeometry {
    return this.geo;
  }

  /** Main content box, virtual coords. */
  contentRect(): Rect {
    return contentBox(this.geo, this.layout);
  }

  /** Side column, virtual coords, or null in centre layout. */
  sideRect(): Rect | null {
    return sideBox(this.geo, this.layout);
  }

  toReal(r: Rect): Rect {
    return toReal(r, this.geo.squash);
  }

  schedule(): void {
    if (this.frame) return;
    this.frame = this.win.requestAnimationFrame(() => {
      this.frame = 0;
      this.relayout();
    });
  }

  relayout(): void {
    const realW = this.surface.clientWidth;
    const realH = this.surface.clientHeight;
    if (!realW || !realH) return;
    this.geo = stageGeometry(realW, realH, this.isWall ? SQUASH : 1);
    const g = this.geo;
    for (const el of [this.stageEl, this.topEl]) {
      el.style.width = `${g.virtW}px`;
      el.style.height = `${g.virtH}px`;
      el.style.transform = `scaleX(${g.squash})`;
    }
    // Text and OSD sizes scale with the stage height.
    this.surface.style.setProperty('--u', `${g.virtH / 100}px`);
    const content = this.contentRect();
    placeVirtual(this.contentEl, content);
    placeVirtual(this.osd.root, content);
    const side = this.sideRect();
    this.sideEl.hidden = !side;
    if (side) placeVirtual(this.sideEl, side);
    for (const fn of this.listeners) fn();
  }

  destroy(): void {
    this.ro.disconnect();
    this.win.removeEventListener('resize', this.onResize);
    if (this.frame) this.win.cancelAnimationFrame(this.frame);
    this.listeners = [];
    this.surface.remove();
  }
}
