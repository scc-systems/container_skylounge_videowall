// How the laptop page and the wall window find each other.
//
// The laptop opens wall.html with window.open(). Both pages are the same
// origin in the same browser, so the laptop drives the wall's DOM directly:
// nothing goes over the network. The wall calls back into the laptop through
// a few hooks.
//
// If either page reloads, the wall re-attaches: it keeps `window.opener` and
// calls `opener.__skyloungeAttach(window)` when it finds a new one.

import type { PptxDeck } from './pptx';

export const WALL_NAME = 'skylounge-wall';
export const FULLSCREEN_MSG = 'skylounge:fullscreen';

/** Laptop functions the wall calls. */
export interface WallHooks {
  key(e: KeyboardEvent): void;
  clicked(): void;
  status(): void;
  detached(): void;
}

export interface WallState {
  hooks: WallHooks | null;
  attach: unknown;
  /**
   * Window mode: the wall window is stretched over the wall display instead
   * of going full screen. On a Mac with "Displays have separate Spaces"
   * turned off, full screen hides every other display, laptop included.
   */
  windowed: boolean;
  /** Redraw the wall's notices. */
  refresh(): void;
  /**
   * Load a PowerPoint deck in this window, with this window's own copy of the
   * renderer, so its elements and fonts belong to this document.
   */
  openDeck(buffer: ArrayBuffer): Promise<PptxDeck>;
}

export type WallWindow = Window & { __skyloungeWall?: WallState };
export type LaptopWindow = Window & { __skyloungeAttach?: (win: Window) => void };
