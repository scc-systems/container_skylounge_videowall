// The output surface. It holds:
//  - #stage: the virtual 8:3 stage, CSS-squashed by scaleX(squash). Images,
//    video, screen share and the clock live here.
//  - #real: an unsquashed layer in on-screen px. PDF canvases live here because
//    pdf.js already renders them squashed; CSS-squashing them again would
//    resample twice and soften the text.
//  - #top: a second squashed virtual layer above #real, for the test pattern,
//    blackout, warnings and the wall HUD.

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

export type SideMode = 'clock' | 'next' | 'none';

export interface Source {
  readonly kind: 'pdf' | 'image' | 'video' | 'share';
  readonly name: string;
  /** True if this source can show a next-slide preview in the side column. */
  readonly hasNextPreview: boolean;
  mount(stage: Stage): void;
  layout(): void;
  unmount(): void;
  next?(): void;
  prev?(): void;
  first?(): void;
  last?(): void;
  /** Short status for the HUD, e.g. "Page 3 / 12". */
  status?(): string;
  /** Handle a key. Return true if handled. */
  onKey?(e: KeyboardEvent): boolean;
}

export function placeVirtual(el: HTMLElement, r: Rect): void {
  el.style.left = `${r.x}px`;
  el.style.top = `${r.y}px`;
  el.style.width = `${r.w}px`;
  el.style.height = `${r.h}px`;
}

export class Stage {
  readonly surface: HTMLElement;
  readonly stageEl: HTMLElement;
  readonly topEl: HTMLElement;
  readonly realEl: HTMLElement;
  readonly contentEl: HTMLElement;
  readonly sideEl: HTMLElement;

  layout: Layout = 'centre';
  side: SideMode = 'clock';
  wallMode = false;
  source: Source | null = null;

  private listeners: Array<() => void> = [];
  private geo: StageGeometry = stageGeometry(1, 1, 1);
  private frame = 0;

  constructor(surface: HTMLElement) {
    this.surface = surface;
    this.stageEl = surface.querySelector('#stage')!;
    this.topEl = surface.querySelector('#top')!;
    this.realEl = surface.querySelector('#real')!;
    this.contentEl = this.stageEl.querySelector('#content')!;
    this.sideEl = this.stageEl.querySelector('#side')!;
    new ResizeObserver(() => this.schedule()).observe(surface);
    window.addEventListener('resize', () => this.schedule());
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

  setWallMode(on: boolean): void {
    this.wallMode = on;
    this.relayout();
  }

  setLayout(layout: Layout): void {
    this.layout = layout;
    this.relayout();
  }

  setSide(side: SideMode): void {
    this.side = side;
    this.relayout();
  }

  setSource(src: Source | null): void {
    this.source?.unmount();
    this.contentEl.replaceChildren();
    this.realEl.replaceChildren();
    this.source = src;
    src?.mount(this);
    this.relayout();
  }

  schedule(): void {
    if (this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.relayout();
    });
  }

  relayout(): void {
    const realW = this.surface.clientWidth;
    const realH = this.surface.clientHeight;
    if (!realW || !realH) return;
    this.geo = stageGeometry(realW, realH, this.wallMode ? SQUASH : 1);
    const g = this.geo;
    for (const el of [this.stageEl, this.topEl]) {
      el.style.width = `${g.virtW}px`;
      el.style.height = `${g.virtH}px`;
      el.style.transform = `scaleX(${g.squash})`;
    }
    // Text sizes in the HUD and clock scale with the stage height.
    this.surface.style.setProperty('--u', `${g.virtH / 100}px`);
    placeVirtual(this.contentEl, this.contentRect());
    const side = this.sideRect();
    this.sideEl.hidden = !side;
    if (side) placeVirtual(this.sideEl, side);
    this.source?.layout();
    for (const fn of this.listeners) fn();
  }
}
