// The wall window. It has no content logic of its own: the laptop page builds
// the output surface in here and drives it. This script only:
//  - finds the laptop page and asks it to attach,
//  - goes full screen on click (or when the laptop delegates it),
//  - passes keys (clicker, keyboard) back to the laptop,
//  - shows prompts that only make sense on the wall.

import '@fontsource/roboto-slab/500.css';
import '@fontsource/atkinson-hyperlegible-next/300.css';
import '@fontsource/atkinson-hyperlegible-next/400.css';
import './surface.css';
import './wall.css';
import { clockText } from './brand';
import { isSixteenNine } from './geometry';
import { FULLSCREEN_MSG, type LaptopWindow, type WallState, type WallWindow } from './link';

const state: WallState = {
  hooks: null,
  attach: null,
  windowed: false,
  refresh: () => updateNotices(),
  // Loaded on demand, in this window: see pptx.ts.
  openDeck: async (buffer) => (await import('./pptx')).PptxDeck.open(buffer),
};
(window as WallWindow).__skyloungeWall = state;

const $ = (sel: string) => document.querySelector<HTMLElement>(sel)!;
const waiting = $('#waiting');
const fsPrompt = $('#fs-prompt');
const warn = $('#warn');

function hooksCall(fn: (h: NonNullable<WallState['hooks']>) => void): void {
  const h = state.hooks;
  if (!h) return;
  try {
    fn(h);
  } catch {
    // The laptop page went away or reloaded.
    state.hooks = null;
    state.attach = null;
  }
}

function tryAttach(): void {
  const opener = window.opener as LaptopWindow | null;
  let fn: LaptopWindow['__skyloungeAttach'] = undefined;
  try {
    fn = opener && !opener.closed ? opener.__skyloungeAttach : undefined;
  } catch {
    fn = undefined;
  }
  if (!fn) {
    state.hooks = null;
    state.attach = null;
  } else if (fn !== state.attach) {
    state.attach = fn;
    try {
      fn(window);
    } catch (err) {
      console.error(err);
      state.attach = null;
    }
  }
  updateNotices();
}

function updateNotices(): void {
  const attached = !!state.hooks;
  waiting.hidden = attached;
  tickWaiting();
  const fs = !!document.fullscreenElement;
  fsPrompt.hidden = fs || !attached || state.windowed;
  // In window mode the title bar takes some height, so check the screen
  // itself. The shape is still right: the wall only stretches sideways.
  const w = state.windowed ? screen.width : window.innerWidth;
  const h = state.windowed ? screen.height : window.innerHeight;
  warn.hidden = !(fs || state.windowed) || isSixteenNine(w, h);
  warn.querySelector('.size')!.textContent = `${w} × ${h}`;
}

async function goFullscreen(): Promise<void> {
  if (document.fullscreenElement) return;
  try {
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
  } catch {
    // needs a click in this window
  }
}

document.addEventListener('click', () => {
  if (!state.windowed) void goFullscreen();
  hooksCall((h) => h.clicked());
});

window.addEventListener('message', (e) => {
  if (e.origin === location.origin && e.data === FULLSCREEN_MSG) void goFullscreen();
});

document.addEventListener('keydown', (e) => {
  // Esc leaves full screen (the browser handles it). F goes back in.
  if ((e.key === 'f' || e.key === 'F') && !document.fullscreenElement) {
    void goFullscreen();
    e.preventDefault();
    return;
  }
  hooksCall((h) => h.key(e));
});

const onStatus = () => {
  updateNotices();
  hooksCall((h) => h.status());
};
window.addEventListener('resize', onStatus);
document.addEventListener('fullscreenchange', onStatus);

window.addEventListener('pagehide', () => hooksCall((h) => h.detached()));

// Hide the cursor when it stops moving.
let idle = 0;
document.addEventListener('pointermove', () => {
  document.body.classList.remove('idle');
  clearTimeout(idle);
  idle = window.setTimeout(() => document.body.classList.add('idle'), 2000);
});

function tickWaiting(): void {
  if (waiting.hidden) return;
  const { time, date } = clockText();
  waiting.querySelector('.w-time')!.textContent = time;
  waiting.querySelector('.w-date')!.textContent = date;
}

tryAttach();
setInterval(tryAttach, 1000);
setInterval(tickWaiting, 1000);
void goFullscreen();
