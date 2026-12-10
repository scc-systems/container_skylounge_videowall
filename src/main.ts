import './style.css';
import { isSixteenNine, type Layout } from './geometry';
import { ImageSource, ShareSource, VideoSource } from './media';
import { PdfSource } from './pdf';
import {
  enterFullscreen,
  exitFullscreen,
  guessWall,
  loadScreens,
  onScreensChange,
  windowManagementSupported,
  type ScreenInfo,
  type ScreenState,
} from './screens';
import { Stage, type SideMode, type Source } from './stage';
import { testPatternSvg } from './testpattern';

const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector<T>(sel)!;

const stage = new Stage($('#surface'));
const els = {
  sourceName: $('#source-name'),
  status: $('#status'),
  hud: $('#hud'),
  hint: $('#hint'),
  hudStatus: $('#hud-status'),
  empty: $('#empty'),
  pattern: $('#pattern'),
  blackout: $('#blackout'),
  wallWarn: $('#wall-warn'),
  clock: $('#clock'),
  nextLabel: $('#next-label'),
  screens: $('#screens'),
  file: $<HTMLInputElement>('#file'),
  drop: $('#drop'),
  toast: $('#toast'),
  shareHint: $<HTMLDialogElement>('#share-hint'),
  macNote: $('#mac-note'),
  sideChoice: $<HTMLFieldSetElement>('#side-choice'),
};

const isMac = /Mac/.test(navigator.platform || navigator.userAgent);
const forceWall = new URLSearchParams(location.search).has('wall');

// ---------- Preferences (per browser, best effort) ----------

function pref<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
  try {
    const v = localStorage.getItem(`videowall.${key}`) as T | null;
    return v && allowed.includes(v) ? v : fallback;
  } catch {
    return fallback;
  }
}
function savePref(key: string, value: string): void {
  try {
    localStorage.setItem(`videowall.${key}`, value);
  } catch {
    // storage blocked: fine, just not remembered
  }
}

stage.layout = pref<Layout>('layout', ['centre', 'left'], 'centre');
stage.side = pref<SideMode>('side', ['clock', 'next', 'none'], 'clock');

// ---------- Sources ----------

function setSource(src: Source | null): void {
  stage.setSource(src);
  refresh();
}

async function openFiles(files: File[]): Promise<void> {
  const pdf = files.find((f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name));
  const video = files.find((f) => f.type.startsWith('video/'));
  const images = files.filter((f) => f.type.startsWith('image/'));
  try {
    if (pdf) {
      toast(`Opening ${pdf.name}…`);
      setSource(await PdfSource.open(pdf, refresh));
      toast('');
    } else if (video) {
      setSource(new VideoSource(video, refresh));
    } else if (images.length) {
      setSource(new ImageSource(images, refresh));
    } else {
      toast('That file type is not supported. Use a PDF, an image or a video.');
      return;
    }
    if (files.length > 1 && (pdf || video)) toast('Showing the first file only.');
  } catch (err) {
    console.error(err);
    toast(`Could not open the file: ${(err as Error).message}`);
  }
}

async function startShare(): Promise<void> {
  try {
    const src = await ShareSource.start(() => {
      if (stage.source === src) setSource(null);
    });
    setSource(src);
  } catch (err) {
    const e = err as DOMException;
    if (e.name === 'NotAllowedError' && isMac) {
      // macOS rejects straight away when the browser lacks screen-recording permission.
      els.macNote.hidden = false;
      toast('Screen sharing was blocked. See the Mac note, then try again.');
      void askShare(true);
    } else if (e.name !== 'AbortError' && e.name !== 'NotAllowedError') {
      toast(`Could not share: ${e.message}`);
    }
  }
}

function askShare(force = false): void {
  // Show the how-to on first use (and the Mac permission note on Macs).
  let seen = false;
  try {
    seen = localStorage.getItem('videowall.shareHintSeen') === '1';
  } catch {
    // ignore
  }
  if (seen && !force) {
    void startShare();
    return;
  }
  els.macNote.hidden = !isMac;
  els.shareHint.returnValue = '';
  els.shareHint.showModal();
}
els.shareHint.addEventListener('close', () => {
  if (els.shareHint.returnValue !== 'ok') return;
  savePref('shareHintSeen', '1');
  void startShare();
});
// The dialog's Continue button is a click, so getDisplayMedia still has a user gesture.

// ---------- Wall / fullscreen ----------

let screenState: ScreenState = { kind: 'unsupported' };
let chosenLabel = '';
try {
  chosenLabel = localStorage.getItem('videowall.screen') ?? '';
} catch {
  // ignore
}

function chosenScreen(): ScreenInfo | undefined {
  if (screenState.kind !== 'ready') return undefined;
  const list = screenState.screens;
  return list.find((s) => s.label === chosenLabel) ?? guessWall(list);
}

async function showOnWall(): Promise<void> {
  try {
    await enterFullscreen(chosenScreen()?.screen);
  } catch (err) {
    toast(`Could not go full screen: ${(err as Error).message}`);
  }
}

function toggleWall(): void {
  if (document.fullscreenElement) void exitFullscreen();
  else void showOnWall();
}

function updateWallMode(): void {
  const wall = forceWall || !!document.fullscreenElement;
  document.body.classList.toggle('wall', wall);
  stage.setWallMode(wall);
  if (wall) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (!isSixteenNine(w, h)) {
      els.wallWarn.querySelector('p')!.textContent =
        `This display is ${w} × ${h}, which is not 16:9, so the picture will be the wrong shape. ` +
        `Set the laptop to EXTEND its display to the wall, not mirror it (Windows: Win + P → Extend. ` +
        `Mac: System Settings → Displays → use the wall as an extended display).`;
      els.wallWarn.hidden = false;
    } else {
      els.wallWarn.hidden = true;
    }
    showHint();
  } else {
    els.wallWarn.hidden = true;
    showMenu(false);
  }
  refresh();
}
document.addEventListener('fullscreenchange', updateWallMode);
window.addEventListener('resize', () => {
  if (document.body.classList.contains('wall')) updateWallMode();
});

async function refreshScreens(prompt: boolean): Promise<void> {
  screenState = await loadScreens(prompt);
  renderScreens();
}
onScreensChange(() => void refreshScreens(false));

function note(text: string, kind: '' | 'warn' | 'bad' = ''): HTMLElement {
  const p = document.createElement('p');
  p.className = `note ${kind}`;
  p.textContent = text;
  return p;
}

const EXTEND_HELP =
  'Set the laptop to EXTEND to the wall, not mirror it. Windows: press Win + P and pick Extend. ' +
  'Mac: System Settings → Displays, and set the wall as an extended display.';

function renderScreens(): void {
  const box = els.screens;
  box.replaceChildren();
  switch (screenState.kind) {
    case 'unsupported':
      box.append(
        note(
          'This browser cannot pick the wall display for you. Drag this window onto the wall screen, ' +
            'then click Show on wall. (Chrome and Edge can do this automatically.)',
        ),
      );
      return;
    case 'needs-permission': {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = 'Find the wall display';
      b.addEventListener('click', () => void refreshScreens(true));
      box.append(note('Let the browser see your displays so it can open on the wall automatically.'), b);
      return;
    }
    case 'denied':
      box.append(
        note(
          'Display access is blocked for this site, so drag this window onto the wall screen before ' +
            'clicking Show on wall. To allow it, click the site icon in the address bar and turn on ' +
            '“Window management”.',
          'warn',
        ),
      );
      return;
  }

  const list = screenState.screens;
  const chosen = chosenScreen();
  for (const s of list) {
    const label = document.createElement('label');
    label.className = 'screen';
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'screen';
    input.checked = s === chosen;
    input.addEventListener('change', () => {
      chosenLabel = s.label;
      savePref('screen', s.label);
      renderScreens();
    });
    const name = document.createElement('span');
    name.textContent = s.label;
    const badge = document.createElement('span');
    badge.className = `badge ${s.is169 ? 'ok' : 'bad'}`;
    badge.textContent = s.is169 ? '16:9' : 'not 16:9';
    name.append(badge);
    const meta = document.createElement('span');
    meta.className = 'meta';
    meta.textContent =
      `${s.physW} × ${s.physH}` +
      (s.physW !== s.cssW ? ` (scaled to ${s.cssW} × ${s.cssH})` : '') +
      (s.isCurrent ? ' · this window is here' : '');
    label.append(input, name, meta);
    box.append(label);
  }

  if (list.length === 1) {
    box.append(
      note(
        list[0].is169
          ? `Only one display found. Is the wall cable plugged in? If the laptop is mirroring, ${EXTEND_HELP}`
          : `Only one display found, and it is not 16:9. The laptop is probably mirroring. ${EXTEND_HELP}`,
        list[0].is169 ? 'warn' : 'bad',
      ),
    );
  } else if (chosen && !chosen.is169) {
    box.append(
      note(
        `The chosen display is ${chosen.cssW} × ${chosen.cssH}, not 16:9, so the picture will be the wrong shape. ${EXTEND_HELP}`,
        'bad',
      ),
    );
  } else if (chosen && !chosen.isSignal) {
    box.append(
      note(
        `The wall signal should be 1920 × 1080. This display reports ${chosen.physW} × ${chosen.physH}. ` +
          'The shape is still right, but set the display to 1920 × 1080 for the sharpest picture.',
        'warn',
      ),
    );
  }
}

// ---------- HUD (wall only) ----------

// The menu stays hidden until H is pressed. A small "Press H for the menu"
// hint shows for a few seconds when the wall opens and when the mouse moves.

const HINT_MS = 3000;
const MENU_MS = 6000;
let hintTimer = 0;
let menuTimer = 0;
let idleTimer = 0;

const onWall = () => document.body.classList.contains('wall');

function showHint(): void {
  if (!onWall() || !els.hud.hidden) return;
  els.hint.classList.remove('fade');
  clearTimeout(hintTimer);
  hintTimer = window.setTimeout(() => els.hint.classList.add('fade'), HINT_MS);
}

function showMenu(on: boolean): void {
  els.hud.hidden = !(on && onWall());
  if (!els.hud.hidden) {
    clearTimeout(hintTimer);
    els.hint.classList.add('fade');
    keepMenu();
  }
}

/** Restart the menu's auto-hide timer. It stays up while the mouse is on it. */
function keepMenu(): void {
  if (els.hud.hidden) return;
  clearTimeout(menuTimer);
  menuTimer = window.setTimeout(() => {
    if (els.hud.matches(':hover')) keepMenu();
    else els.hud.hidden = true;
  }, MENU_MS);
}

document.addEventListener('pointermove', () => {
  document.body.classList.remove('idle');
  clearTimeout(idleTimer);
  idleTimer = window.setTimeout(() => document.body.classList.add('idle'), HINT_MS);
  if (els.hud.hidden) showHint();
  else keepMenu();
});

// ---------- Overlays ----------

function togglePattern(force?: boolean): void {
  const show = force ?? els.pattern.hidden;
  if (show && !els.pattern.firstChild) els.pattern.innerHTML = testPatternSvg();
  els.pattern.hidden = !show;
  refresh();
}
function toggleBlackout(): void {
  els.blackout.hidden = !els.blackout.hidden;
  refresh();
}

// ---------- Side column: clock or next-slide preview ----------

function updateSide(): void {
  const side = stage.sideRect();
  const src = stage.source;
  const showNext = !!side && stage.side === 'next' && !!src?.hasNextPreview;
  const showClock = !!side && (stage.side === 'clock' || (stage.side === 'next' && !src?.hasNextPreview));
  els.clock.hidden = !showClock;
  els.nextLabel.hidden = !showNext;
  if (showNext && src instanceof PdfSource) {
    els.nextLabel.textContent = src.currentPage < src.pageCount ? 'Next' : 'End of slides';
  }
  if (showClock) tickClock();
}

function tickClock(): void {
  const now = new Date();
  els.clock.querySelector('.time')!.textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  els.clock.querySelector('.date')!.textContent = now.toLocaleDateString([], {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
}
setInterval(() => {
  if (!els.clock.hidden && stage.sideRect()) tickClock();
}, 1000);

// ---------- UI state ----------

function refresh(): void {
  const src = stage.source;
  const status = src?.status?.() ?? '';
  els.sourceName.textContent = src ? src.name : 'Nothing loaded';
  els.status.textContent = status;
  els.hudStatus.textContent = status;
  els.empty.hidden = !!src || !els.pattern.hidden;
  for (const b of document.querySelectorAll<HTMLButtonElement>('[data-action=prev],[data-action=next]')) {
    b.disabled = !src?.next;
  }
  for (const r of document.querySelectorAll<HTMLInputElement>('input[name=layout]')) r.checked = r.value === stage.layout;
  for (const r of document.querySelectorAll<HTMLInputElement>('input[name=side]')) r.checked = r.value === stage.side;
  els.sideChoice.disabled = stage.layout !== 'left';
  updateSide();
}
stage.onLayout(updateSide);

function setLayout(layout: Layout): void {
  savePref('layout', layout);
  stage.setLayout(layout);
  refresh();
}
function setSide(side: SideMode): void {
  savePref('side', side);
  stage.setSide(side);
  refresh();
}
const SIDES: SideMode[] = ['clock', 'next', 'none'];

// ---------- Actions ----------

const actions: Record<string, () => void> = {
  open: () => els.file.click(),
  share: () => askShare(),
  clear: () => setSource(null),
  pattern: () => togglePattern(),
  blackout: toggleBlackout,
  wall: () => void showOnWall(),
  exit: () => void exitFullscreen(),
  prev: () => stage.source?.prev?.(),
  next: () => stage.source?.next?.(),
  layout: () => setLayout(stage.layout === 'centre' ? 'left' : 'centre'),
  side: () => setSide(SIDES[(SIDES.indexOf(stage.side) + 1) % SIDES.length]),
  'dismiss-warn': () => (els.wallWarn.hidden = true),
};

document.addEventListener('click', (e) => {
  const el = (e.target as HTMLElement).closest<HTMLElement>('[data-action]');
  const fn = el && actions[el.dataset.action!];
  if (fn) {
    fn();
    keepMenu();
    // On the wall, don't leave focus on a HUD button: Space/Enter from a
    // clicker would press it again.
    if (document.body.classList.contains('wall')) el.blur();
  }
});

document.addEventListener('change', (e) => {
  const t = e.target as HTMLInputElement;
  if (t.name === 'layout') setLayout(t.value as Layout);
  if (t.name === 'side') setSide(t.value as SideMode);
});

els.file.addEventListener('change', () => {
  const files = [...(els.file.files ?? [])];
  els.file.value = '';
  if (files.length) void openFiles(files);
});

// ---------- Keyboard and presentation clickers ----------
// Clickers send PageDown/PageUp (sometimes arrows), "b" or "." for black,
// and F5 / Shift+F5 / Esc for start/stop.

const NEXT_KEYS = new Set(['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'n', 'Enter']);
const PREV_KEYS = new Set(['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace', 'p']);

document.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const t = e.target instanceof Element ? e.target : document.body;
  if (t.closest('input[type=text], textarea, select, dialog[open]')) return;
  // Let buttons and radios handle their own Space/Enter/arrows on the laptop page.
  if (!document.body.classList.contains('wall') && t.closest('button, input') && /^( |Enter|Arrow.*)$/.test(e.key)) {
    return;
  }

  keepMenu();
  const src = stage.source;
  let handled = true;
  if (src?.onKey?.(e)) {
    // source handled it (video play/pause etc.)
  } else if (NEXT_KEYS.has(e.key)) {
    src?.next?.();
  } else if (PREV_KEYS.has(e.key)) {
    src?.prev?.();
  } else if (e.key === 'Home') {
    src?.first?.();
  } else if (e.key === 'End') {
    src?.last?.();
  } else if (e.key === 'b' || e.key === 'B' || e.key === '.') {
    toggleBlackout();
  } else if (e.key === 'F5') {
    // Clicker "start show". Never reload: that would lose the file.
    if (!document.fullscreenElement) void showOnWall();
  } else if (e.key === 'f' || e.key === 'F') {
    toggleWall();
  } else if (e.key === 'l' || e.key === 'L') {
    actions.layout();
  } else if (e.key === 'c' || e.key === 'C') {
    actions.side();
  } else if (e.key === 't' || e.key === 'T') {
    togglePattern();
  } else if (e.key === 'Escape' && !els.pattern.hidden) {
    togglePattern(false);
  } else if (e.key === 'h' || e.key === 'H' || e.key === '?') {
    showMenu(els.hud.hidden === true);
  } else {
    handled = false;
  }
  if (handled) e.preventDefault();
});

// ---------- Drag and drop ----------

let dragDepth = 0;
window.addEventListener('dragenter', (e) => {
  if (!e.dataTransfer?.types.includes('Files')) return;
  dragDepth++;
  els.drop.hidden = false;
});
window.addEventListener('dragleave', () => {
  dragDepth = Math.max(0, dragDepth - 1);
  if (!dragDepth) els.drop.hidden = true;
});
window.addEventListener('dragover', (e) => {
  e.preventDefault();
  if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
});
window.addEventListener('drop', (e) => {
  e.preventDefault();
  dragDepth = 0;
  els.drop.hidden = true;
  const files = [...(e.dataTransfer?.files ?? [])];
  if (files.length) void openFiles(files);
});

// ---------- Toast ----------

let toastTimer = 0;
function toast(msg: string): void {
  clearTimeout(toastTimer);
  els.toast.textContent = msg;
  els.toast.hidden = !msg;
  if (msg) toastTimer = window.setTimeout(() => (els.toast.hidden = true), 5000);
}

// ---------- Start ----------

$('#version').textContent = __VERSION__ === 'dev' ? '' : __VERSION__;
$('#version').title = `commit ${__COMMIT__}`;

updateWallMode();
refresh();
void refreshScreens(false);
if (!windowManagementSupported()) renderScreens();
