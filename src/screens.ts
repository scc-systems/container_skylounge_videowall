// Finding the wall display and going full screen on it.
// Chromium has the Window Management API; other browsers get plain fullscreen.

import { isSignalMultiple, isSixteenNine } from './geometry';

// Minimal types for the Window Management API (not in lib.dom yet).
export interface ScreenDetailed extends Screen {
  readonly left: number;
  readonly top: number;
  readonly isPrimary: boolean;
  readonly isInternal: boolean;
  readonly devicePixelRatio: number;
  readonly label: string;
}
interface ScreenDetails extends EventTarget {
  readonly screens: ReadonlyArray<ScreenDetailed>;
  readonly currentScreen: ScreenDetailed;
}
declare global {
  interface Window {
    getScreenDetails?: () => Promise<ScreenDetails>;
  }
  interface FullscreenOptions {
    screen?: ScreenDetailed;
  }
}

export interface ScreenInfo {
  screen: ScreenDetailed;
  label: string;
  cssW: number;
  cssH: number;
  physW: number;
  physH: number;
  is169: boolean;
  isSignal: boolean;
  isCurrent: boolean;
  isInternal: boolean;
}

export type ScreenState =
  | { kind: 'unsupported' }
  | { kind: 'needs-permission' }
  | { kind: 'denied' }
  | { kind: 'ready'; screens: ScreenInfo[] };

let details: ScreenDetails | null = null;
let listeners: Array<() => void> = [];

export function onScreensChange(fn: () => void): void {
  listeners.push(fn);
}
function emit(): void {
  for (const fn of listeners) fn();
}

export function windowManagementSupported(): boolean {
  return typeof window.getScreenDetails === 'function';
}

async function permissionState(): Promise<PermissionState | 'unknown'> {
  try {
    const p = await navigator.permissions.query({ name: 'window-management' as PermissionName });
    return p.state;
  } catch {
    return 'unknown';
  }
}

/**
 * Load screen details. With prompt=false it only loads if permission is
 * already granted, so it never pops a dialog on page load.
 */
export async function loadScreens(prompt: boolean): Promise<ScreenState> {
  if (!windowManagementSupported()) return { kind: 'unsupported' };
  if (!details) {
    const state = await permissionState();
    if (state === 'denied') return { kind: 'denied' };
    if (state !== 'granted' && !prompt) return { kind: 'needs-permission' };
    try {
      details = await window.getScreenDetails!();
      details.addEventListener('screenschange', emit);
      details.addEventListener('currentscreenchange', emit);
    } catch {
      return { kind: 'denied' };
    }
  }
  return { kind: 'ready', screens: describeScreens() };
}

function describeScreens(): ScreenInfo[] {
  if (!details) return [];
  const current = details.currentScreen;
  return details.screens.map((s, i) => {
    const dpr = s.devicePixelRatio || 1;
    const physW = Math.round(s.width * dpr);
    const physH = Math.round(s.height * dpr);
    return {
      screen: s,
      label: s.label || (s.isInternal ? 'Built-in display' : `Display ${i + 1}`),
      cssW: s.width,
      cssH: s.height,
      physW,
      physH,
      is169: isSixteenNine(s.width, s.height),
      isSignal: isSignalMultiple(physW, physH),
      isCurrent: sameScreen(s, current),
      isInternal: s.isInternal,
    };
  });
}

function sameScreen(a: ScreenDetailed, b: ScreenDetailed): boolean {
  return a === b || (a.left === b.left && a.top === b.top && a.width === b.width && a.height === b.height);
}

/** Best guess at the wall: an external 16:9 screen that is not this one. */
export function guessWall(screens: ScreenInfo[]): ScreenInfo | undefined {
  const score = (s: ScreenInfo) =>
    (s.isCurrent ? 0 : 8) + (s.is169 ? 4 : 0) + (s.isInternal ? 0 : 2) + (s.isSignal ? 1 : 0);
  return [...screens].sort((a, b) => score(b) - score(a))[0];
}

/** Must be called from a user gesture. */
export async function enterFullscreen(target?: ScreenDetailed): Promise<void> {
  const el = document.documentElement;
  if (target) {
    try {
      await el.requestFullscreen({ screen: target, navigationUI: 'hide' });
      return;
    } catch {
      // fall through to plain fullscreen
    }
  }
  await el.requestFullscreen({ navigationUI: 'hide' });
}

export async function exitFullscreen(): Promise<void> {
  if (document.fullscreenElement) await document.exitFullscreen();
}
