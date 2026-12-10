import { describe, expect, it } from 'vitest';
import {
  SQUASH,
  WALL_ASPECT,
  containRect,
  contentBox,
  isSixteenNine,
  isSignalMultiple,
  sideBox,
  stageGeometry,
  toReal,
} from './geometry';

describe('constants', () => {
  it('wall is 8:3 and squash is 2/3', () => {
    expect(WALL_ASPECT).toBeCloseTo(8 / 3);
    expect(SQUASH).toBeCloseTo(2 / 3);
  });
});

describe('stageGeometry', () => {
  it('makes a 1920x1080 viewport into a 2880x1080 virtual stage', () => {
    const g = stageGeometry(1920, 1080, SQUASH);
    expect(g.virtW).toBeCloseTo(2880);
    expect(g.virtH).toBe(1080);
  });
  it('works from viewport size, so a scaled 1280x720 viewport is still 8:3', () => {
    const g = stageGeometry(1280, 720, SQUASH);
    expect(g.virtW / g.virtH).toBeCloseTo(8 / 3);
  });
  it('leaves the stage unsquashed when squash is 1 (laptop preview)', () => {
    const g = stageGeometry(800, 300, 1);
    expect(g.virtW).toBe(800);
  });
});

describe('containRect', () => {
  it('puts bars at each side of 16:9 content on the 8:3 stage', () => {
    const r = containRect(16 / 9, { x: 0, y: 0, w: 2880, h: 1080 });
    expect(r).toEqual({ x: 480, y: 0, w: 1920, h: 1080 });
  });
  it('fills the stage with 8:3 content', () => {
    const r = containRect(8 / 3, { x: 0, y: 0, w: 2880, h: 1080 });
    expect(r).toEqual({ x: 0, y: 0, w: 2880, h: 1080 });
  });
  it('letterboxes very wide content top and bottom', () => {
    const r = containRect(4, { x: 0, y: 0, w: 2880, h: 1080 });
    expect(r.w).toBe(2880);
    expect(r.h).toBe(720);
    expect(r.y).toBe(180);
  });
});

describe('layout boxes', () => {
  const g = stageGeometry(1920, 1080, SQUASH);
  it('centre mode uses the whole stage', () => {
    expect(contentBox(g, 'centre')).toEqual({ x: 0, y: 0, w: g.virtW, h: 1080 });
    expect(sideBox(g, 'centre')).toBeNull();
  });
  it('left mode uses the left 2x2 panels, which are exactly 16:9', () => {
    const b = contentBox(g, 'left');
    expect(b.w / b.h).toBeCloseTo(16 / 9);
    expect(b.x).toBe(0);
    const s = sideBox(g, 'left')!;
    expect(s.x).toBeCloseTo(1920);
    expect(s.w).toBeCloseTo(960);
  });
});

describe('toReal', () => {
  it('squashes x and width only', () => {
    expect(toReal({ x: 480, y: 10, w: 1920, h: 1000 }, SQUASH)).toEqual({ x: 320, y: 10, w: 1280, h: 1000 });
  });
});

describe('display checks', () => {
  it('accepts 16:9 sizes', () => {
    expect(isSixteenNine(1920, 1080)).toBe(true);
    expect(isSixteenNine(1280, 720)).toBe(true);
    expect(isSixteenNine(3840, 2160)).toBe(true);
  });
  it('rejects a mirrored 16:10 MacBook', () => {
    expect(isSixteenNine(1440, 900)).toBe(false);
    expect(isSixteenNine(1728, 1117)).toBe(false);
  });
  it('knows whole multiples of the 1920x1080 signal', () => {
    expect(isSignalMultiple(1920, 1080)).toBe(true);
    expect(isSignalMultiple(3840, 2160)).toBe(true);
    expect(isSignalMultiple(1280, 720)).toBe(false);
  });
});
