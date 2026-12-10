import { describe, expect, it } from 'vitest';
import { centredAspect, detectBars, union } from './crop';

/** A w x h frame, black except a grey rectangle. */
function frame(w: number, h: number, box: { x: number; y: number; w: number; h: number } | null): Uint8ClampedArray {
  const px = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const inside = box && x >= box.x && x < box.x + box.w && y >= box.y && y < box.y + box.h;
      const v = inside ? 40 : 0;
      px[i] = px[i + 1] = px[i + 2] = v;
      px[i + 3] = 255;
    }
  }
  return px;
}

describe('centredAspect', () => {
  it('crops an 8:3 slide out of a 16:9 screen', () => {
    expect(centredAspect(1920, 1080, 8 / 3)).toEqual({ x: 0, y: 180, w: 1920, h: 720 });
  });
  it('crops a 16:9 slide out of a 16:10 screen', () => {
    expect(centredAspect(1440, 900, 16 / 9)).toEqual({ x: 0, y: 45, w: 1440, h: 810 });
  });
  it('pillarboxes when the frame is wider than the aspect', () => {
    expect(centredAspect(3200, 1080, 8 / 3)).toEqual({ x: 160, y: 0, w: 2880, h: 1080 });
  });
});

describe('detectBars', () => {
  it('finds PowerPoint letterbox bars top and bottom', () => {
    const c = detectBars(frame(160, 90, { x: 0, y: 15, w: 160, h: 60 }), 160, 90);
    expect(c).toEqual({ x: 0, y: 15, w: 160, h: 60 });
  });
  it('finds pillarbox bars at the sides', () => {
    const c = detectBars(frame(160, 90, { x: 20, y: 0, w: 120, h: 90 }), 160, 90);
    expect(c).toEqual({ x: 20, y: 0, w: 120, h: 90 });
  });
  it('keeps the crop symmetric when one edge of the slide is dark', () => {
    // Slide is y 15..75, but its bottom 20 rows are black too.
    const c = detectBars(frame(160, 90, { x: 0, y: 15, w: 160, h: 40 }), 160, 90);
    expect(c).toEqual({ x: 0, y: 15, w: 160, h: 60 });
  });
  it('returns null for an all-black frame', () => {
    expect(detectBars(frame(160, 90, null), 160, 90)).toBeNull();
  });
  it('returns the full frame when there are no bars', () => {
    expect(detectBars(frame(160, 90, { x: 0, y: 0, w: 160, h: 90 }), 160, 90)).toEqual({ x: 0, y: 0, w: 160, h: 90 });
  });
});

describe('union', () => {
  it('only ever grows the crop', () => {
    expect(union({ x: 0, y: 20, w: 100, h: 40 }, { x: 0, y: 15, w: 100, h: 60 })).toEqual({ x: 0, y: 15, w: 100, h: 60 });
  });
});
