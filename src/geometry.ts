// Wall maths. The wall is 3 x 2 panels of 16:9, so it is 8:3. The controller
// stretches a 16:9 signal across it, so everything comes out 1.5x too wide.
// We lay content out on a virtual 8:3 stage and squash it by 2/3 horizontally.

export const WALL_COLS = 3;
export const WALL_ROWS = 2;
export const SIGNAL_W = 1920;
export const SIGNAL_H = 1080;
export const SIGNAL_ASPECT = SIGNAL_W / SIGNAL_H; // 16:9
export const WALL_ASPECT = (WALL_COLS * 16) / (WALL_ROWS * 9); // 8:3
export const SQUASH = SIGNAL_ASPECT / WALL_ASPECT; // 0.667

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface StageGeometry {
  /** Size of the element on screen, in CSS px. */
  realW: number;
  realH: number;
  /** Horizontal scale from virtual stage to screen. 1 in the laptop preview. */
  squash: number;
  /** Size of the virtual stage, in virtual px. */
  virtW: number;
  virtH: number;
}

export type Layout = 'centre' | 'left';

export function stageGeometry(realW: number, realH: number, squash: number): StageGeometry {
  return { realW, realH, squash, virtW: realW / squash, virtH: realH };
}

/** Fit content of the given aspect inside a box, centred (object-fit: contain). */
export function containRect(aspect: number, box: Rect): Rect {
  if (!(aspect > 0) || box.w <= 0 || box.h <= 0) return { ...box };
  let w = box.w;
  let h = w / aspect;
  if (h > box.h) {
    h = box.h;
    w = h * aspect;
  }
  return { x: box.x + (box.w - w) / 2, y: box.y + (box.h - h) / 2, w, h };
}

/** Where the main content goes, in virtual coords. */
export function contentBox(g: StageGeometry, layout: Layout): Rect {
  if (layout === 'left') {
    return { x: 0, y: 0, w: (g.virtW * (WALL_COLS - 1)) / WALL_COLS, h: g.virtH };
  }
  return { x: 0, y: 0, w: g.virtW, h: g.virtH };
}

/** The right-hand panel column in left layout, in virtual coords. */
export function sideBox(g: StageGeometry, layout: Layout): Rect | null {
  if (layout !== 'left') return null;
  const colW = g.virtW / WALL_COLS;
  return { x: g.virtW - colW, y: 0, w: colW, h: g.virtH };
}

/** Virtual stage coords to on-screen CSS px. */
export function toReal(r: Rect, squash: number): Rect {
  return { x: r.x * squash, y: r.y, w: r.w * squash, h: r.h };
}

export function isSixteenNine(w: number, h: number, tolerance = 0.01): boolean {
  if (w <= 0 || h <= 0) return false;
  return Math.abs(w / h / SIGNAL_ASPECT - 1) < tolerance;
}

export function isSignalMultiple(w: number, h: number): boolean {
  const k = w / SIGNAL_W;
  return k >= 1 && Number.isInteger(k) && h === SIGNAL_H * k;
}
