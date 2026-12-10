// Cropping a screen share to the slide.
//
// PowerPoint fits an 8:3 slide into a 16:9 (or 16:10) screen with black bars
// top and bottom. Shared as is, the wall would add its own bars at the sides
// as well. So we crop the shared picture to the slide before it is laid out.

export interface Crop {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type CropMode = 'auto' | '8:3' | '16:9' | 'none';

export function fullFrame(w: number, h: number): Crop {
  return { x: 0, y: 0, w, h };
}

/** The largest centred region of the given aspect. */
export function centredAspect(w: number, h: number, aspect: number): Crop {
  if (w / h > aspect) {
    const cw = Math.round(h * aspect);
    return { x: Math.round((w - cw) / 2), y: 0, w: cw, h };
  }
  const ch = Math.round(w / aspect);
  return { x: 0, y: Math.round((h - ch) / 2), w, h: ch };
}

/**
 * Find letterbox or pillarbox bars: rows and columns at the edges where every
 * pixel is near black. `rgba` is ImageData-style pixels of a w x h frame.
 *
 * Bars are made symmetric (PowerPoint centres the slide), using the smaller
 * side, so a slide with a dark edge on one side is not cut into.
 * Returns null if the frame is all black.
 */
export function detectBars(rgba: Uint8ClampedArray, w: number, h: number, threshold = 24): Crop | null {
  const dark = (i: number) => rgba[i] <= threshold && rgba[i + 1] <= threshold && rgba[i + 2] <= threshold;
  const rowDark = (y: number) => {
    for (let x = 0; x < w; x++) if (!dark((y * w + x) * 4)) return false;
    return true;
  };
  const colDark = (x: number, y0: number, y1: number) => {
    for (let y = y0; y < y1; y++) if (!dark((y * w + x) * 4)) return false;
    return true;
  };

  let top = 0;
  while (top < h && rowDark(top)) top++;
  if (top === h) return null;
  let bottom = 0;
  while (bottom < h && rowDark(h - 1 - bottom)) bottom++;
  const v = Math.min(top, bottom);

  let left = 0;
  while (left < w && colDark(left, v, h - v)) left++;
  let right = 0;
  while (right < w && colDark(w - 1 - right, v, h - v)) right++;
  const hz = Math.min(left, right);

  return { x: hz, y: v, w: w - 2 * hz, h: h - 2 * v };
}

/** The smallest crop that contains both. */
export function union(a: Crop, b: Crop): Crop {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
}

/** Scale a crop measured on a small probe frame up to the real frame size. */
export function scaleCrop(c: Crop, sx: number, sy: number): Crop {
  return { x: Math.round(c.x * sx), y: Math.round(c.y * sy), w: Math.round(c.w * sx), h: Math.round(c.h * sy) };
}
