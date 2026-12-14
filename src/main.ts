// The laptop page: controls, a preview of the wall, and the wall window.

import '@fontsource/roboto-slab/400.css';
import '@fontsource/roboto-slab/500.css';
import '@fontsource/atkinson-hyperlegible-next/300.css';
import '@fontsource/atkinson-hyperlegible-next/400.css';
import './surface.css';
import './controller.css';
import type { CropMode } from './crop';
import { isSixteenNine, type Layout } from './geometry';
import { FULLSCREEN_MSG, WALL_NAME, type LaptopWindow, type WallWindow } from './link';
import { ImageContent, ShareContent, VideoContent } from './media';
import { formatTime } from './osd';
import { readPptx } from './notes';
import { PdfContent } from './pdf';
import { PptxContent } from './pptxContent';
import {
  guessWall,
  loadScreens,
  onScreensChange,
  wallWindowFeatures,
  windowManagementSupported,
  type ScreenInfo,
  type ScreenState,
} from './screens';
import { Show, type Content } from './show';
import { Stage, buildSurface, type SideMode } from './stage';
import { mountFooter } from './footer';
import { initTheme } from './theme';

const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector<T>(sel)!;

const els = {
  preview: $('#preview'),
  sourceName: $('#source-name'),
  wallPill: $('#wall-pill'),
  pager: $('#pager'),
  pagerStatus: $('#pager-status'),
  filmstrip: $('#filmstrip'),
  videoBar: $('#video-bar'),
  playBtn: $('#play-btn'),
  muteBtn: $('#mute-btn'),
  seek: $<HTMLInputElement>('#seek'),
  volume: $<HTMLInputElement>('#volume'),
  loopBtn: $('#loop-btn'),
  videoTime: $('#video-time'),
  videoDuration: $('#video-duration'),
  soundBlocked: $('#sound-blocked'),
  shareBar: $('#share-bar'),
  shareStatus: $('#share-status'),
  cropInfo: $('#crop-info'),
  screens: $('#screens'),
  wallStatus: $('#wall-status'),
  openWall: $<HTMLButtonElement>('#open-wall'),
  fsWall: $('#fs-wall'),
  closeWall: $('#close-wall'),
  nextCard: $('#next-card'),
  nextThumb: $('#next-thumb'),
  elapsed: $('#elapsed'),
  patternBtn: $('#pattern-btn'),
  blackoutBtn: $('#blackout-btn'),
  sideChoice: $<HTMLFieldSetElement>('#side-choice'),
  file: $<HTMLInputElement>('#file'),
  pptxFile: $<HTMLInputElement>('#pptx-file'),
  notesCard: $('#notes-card'),
  notesPage: $('#notes-page'),
  notesWarning: $('#notes-warning'),
  notesText: $('#notes-text'),
  notesEmpty: $('#notes-empty'),
  notesSource: $('#notes-source'),
  deckInfo: $('#deck-info'),
  queue: $<HTMLOListElement>('#queue'),
  queueEmpty: $('#queue-empty'),
  clearQueue: $('#clear-queue'),
  drop: $('#drop'),
  toast: $('#toast'),
  shareHint: $<HTMLDialogElement>('#share-hint'),
  macNote: $('#mac-note'),
};

const isMac = /Mac/.test(navigator.platform || navigator.userAgent);

// ---------- Preferences (per browser, best effort) ----------

function readPref(key: string): string | null {
  try {
    return localStorage.getItem(`videowall.${key}`);
  } catch {
    return null;
  }
}
function savePref(key: string, value: string): void {
  try {
    localStorage.setItem(`videowall.${key}`, value);
  } catch {
    // storage blocked: fine, just not remembered
  }
}
function pref<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
  const v = readPref(key) as T | null;
  return v && allowed.includes(v) ? v : fallback;
}

// ---------- The show and its outputs ----------

const show = new Show();
show.layout = pref<Layout>('layout', ['centre', 'left'], 'centre');
show.side = pref<SideMode>('side', ['clock', 'next', 'none'], 'clock');

const previewSurface = buildSurface(document, false);
els.preview.append(previewSurface);
show.addStage(new Stage(previewSurface, false));

// ---------- The wall window ----------

let wallWin: WallWindow | null = null;
let wallStage: Stage | null = null;
let wallSince = 0;

/**
 * Window mode: stretch the wall window over the wall display instead of
 * going full screen. On a Mac, full screen puts the window in its own Space;
 * with "Displays have separate Spaces" turned off, that Space takes over
 * every display, so this page disappears. Chrome still reports the page as
 * visible, so we can't detect it: people choose window mode, and we offer it
 * when someone leaves full screen soon after entering it. Remembered.
 */
let windowMode = readPref('windowMode') === '1';
let wasFullscreen = false;
let fullscreenAt = 0;
let offerWindowMode = false;

function attachWall(win: Window): void {
  const w = win as WallWindow;
  if (wallStage) detachWall();
  const host = w.document.getElementById('surface-host');
  if (!host || !w.__skyloungeWall) return;
  const surface = buildSurface(w.document, true);
  host.replaceChildren(surface);
  wallWin = w;
  wasFullscreen = false;
  if (windowMode) {
    w.__skyloungeWall.windowed = true;
    w.__skyloungeWall.refresh();
  }
  wallStage = new Stage(surface, true);
  show.addStage(wallStage);
  wallSince = Date.now();
  w.__skyloungeWall.hooks = {
    key: (e) => handleKey(e),
    clicked: () => {
      if (show.content instanceof VideoContent) show.content.wallClicked();
    },
    status: () => {
      checkSpaces();
      refresh();
    },
    detached: () => detachWall(),
  };
  if (windowMode) fillWindowed();
  refresh();
}
(window as LaptopWindow).__skyloungeAttach = attachWall;

function detachWall(): void {
  if (wallStage) show.removeStage(wallStage);
  wallStage = null;
  wallWin = null;
  refresh();
}

// The wall window may be closed with its own close button.
setInterval(() => {
  if (wallWin && wallWin.closed) detachWall();
}, 1000);

window.addEventListener('pagehide', () => {
  try {
    if (wallWin?.__skyloungeWall) wallWin.__skyloungeWall.hooks = null;
  } catch {
    // window already gone
  }
});

function openWall(): void {
  if (wallWin && !wallWin.closed) {
    wallWin.focus();
    return;
  }
  const target = chosenScreen();
  const w = window.open('wall.html', WALL_NAME, wallWindowFeatures(target?.screen, !windowMode));
  if (!w) {
    toast('The browser blocked the video wall window. Allow pop-ups for this site and try again.');
    return;
  }
  // The wall page calls attachWall() itself once it has loaded.
  setTimeout(refresh, 300);
}

function fillWall(): void {
  if (!wallWin) return;
  if (windowMode) {
    fillWindowed();
    return;
  }
  // Chromium lets a click here make the wall full screen ("capability
  // delegation"). Elsewhere the wall shows "click anywhere here to go full screen".
  try {
    wallWin.postMessage(FULLSCREEN_MSG, { targetOrigin: location.origin, delegate: 'fullscreen' } as WindowPostMessageOptions);
  } catch {
    wallWin.postMessage(FULLSCREEN_MSG, location.origin);
  }
  setTimeout(() => {
    if (wallWin && !wallWin.document.fullscreenElement) {
      toast('Click once on the video wall to make it full screen.');
    }
  }, 600);
}

/** Stretch the wall window over the wall display, without full screen. */
function fillWindowed(): void {
  const w = wallWin;
  if (!w) return;
  const st = w.__skyloungeWall;
  if (st) {
    st.windowed = true;
    st.refresh();
  }
  // The chosen screen if the browser can see screens, else the one the wall
  // window is on (the person dragged it there).
  const sc = (chosenScreen()?.screen ?? w.screen) as Screen & { availLeft?: number; availTop?: number };
  try {
    w.moveTo(sc.availLeft ?? 0, sc.availTop ?? 0);
    w.resizeTo(sc.availWidth, sc.availHeight);
  } catch {
    // not a script-opened popup: leave it where it is
  }
  refresh();
}

/**
 * Left full screen within 30 seconds of entering it? Probably because it hid
 * this page. Offer window mode.
 */
function checkSpaces(): void {
  const fs = wallInfo().fullscreen;
  if (fs && !wasFullscreen) fullscreenAt = Date.now();
  if (!fs && wasFullscreen && !windowMode && Date.now() - fullscreenAt < 30_000) offerWindowMode = true;
  if (fs) offerWindowMode = false;
  wasFullscreen = fs;
}

function useWindowMode(): void {
  windowMode = true;
  offerWindowMode = false;
  savePref('windowMode', '1');
  const w = wallWin;
  if (w?.document.fullscreenElement) {
    void w.document.exitFullscreen().catch(() => {});
    setTimeout(fillWindowed, 300);
  } else {
    fillWindowed();
  }
}

function tryFullscreenAgain(): void {
  windowMode = false;
  savePref('windowMode', '0');
  const st = wallWin?.__skyloungeWall;
  if (st) {
    st.windowed = false;
    st.refresh();
  }
  fillWall();
}

interface WallInfo {
  open: boolean;
  fullscreen: boolean;
  windowed: boolean;
  /** The wall window's viewport, or the screen in window mode. */
  w: number;
  h: number;
}

function wallInfo(): WallInfo {
  const closed = { open: false, fullscreen: false, windowed: false, w: 0, h: 0 };
  if (!wallWin || !wallStage) return closed;
  try {
    const windowed = !!wallWin.__skyloungeWall?.windowed;
    return {
      open: true,
      fullscreen: !!wallWin.document.fullscreenElement,
      windowed,
      w: windowed ? wallWin.screen.width : wallWin.innerWidth,
      h: windowed ? wallWin.screen.height : wallWin.innerHeight,
    };
  } catch {
    return closed;
  }
}

// ---------- Queue ----------
// Everything opened goes in a queue. One item is live (on the video wall).
// Items keep their place (slide, video position) when you switch away.

interface QueueItem {
  id: number;
  content: Content;
}

const queue: QueueItem[] = [];
let nextId = 1;
let liveId: number | null = null;

const liveIndex = () => queue.findIndex((q) => q.id === liveId);

function goLive(item: QueueItem | null): void {
  if ((item?.id ?? null) === liveId && show.content === (item?.content ?? null)) return;
  show.content?.deactivate?.();
  liveId = item?.id ?? null;
  show.setContent(item?.content ?? null);
  thumbsFor = null;
  renderQueue();
  refresh();
}

/** Add to the end. Shows the first one if nothing is live (or if asked to). */
function addToQueue(contents: Content[], showNow = false): void {
  if (!contents.length) return;
  const items = contents.map((content) => ({ id: nextId++, content }));
  queue.push(...items);
  if (liveId === null || showNow) {
    goLive(items[0]);
  } else {
    toast(items.length === 1 ? `Added to the queue: ${items[0].content.name}` : `Added ${items.length} items to the queue.`);
  }
  renderQueue();
}

function removeFromQueue(id: number): void {
  const i = queue.findIndex((q) => q.id === id);
  if (i < 0) return;
  const [item] = queue.splice(i, 1);
  // Removing the live item leaves the video wall empty, rather than jumping
  // to something else in front of the audience.
  if (item.id === liveId) goLive(null);
  item.content.dispose();
  renderQueue();
  refresh();
}

function clearQueue(): void {
  goLive(null);
  for (const q of queue.splice(0)) q.content.dispose();
  renderQueue();
  refresh();
}

/** Swap an item's content in place (a PDF replacing its PowerPoint file). */
function replaceContent(item: QueueItem, content: Content): void {
  const old = item.content;
  item.content = content;
  if (item.id === liveId) {
    show.setContent(content);
    thumbsFor = null;
  }
  old.dispose();
  renderQueue();
  refresh();
}

/** Next/previous queue item. Returns false at either end. */
function stepQueue(dir: 1 | -1): boolean {
  const target = queue[liveIndex() + dir];
  if (!target) return false;
  goLive(target);
  return true;
}

/** Next slide, or the next queue item after the last slide. */
function nextStep(): void {
  const c = show.content;
  if (c?.next && (c.index ?? 0) < (c.count ?? 1) - 1) c.next();
  else stepQueue(1);
}

/** Previous slide, or the previous queue item before the first slide. */
function prevStep(): void {
  const c = show.content;
  if (c?.prev && (c.index ?? 0) > 0) c.prev();
  else stepQueue(-1);
}

async function attachNotes(c: PdfContent, file: File): Promise<void> {
  try {
    c.setNotes((await readPptx(file)).slides, file.name);
    toast(c.notesWarning ? '' : `Speaker notes from ${file.name}.`);
  } catch (err) {
    toast(`Could not read the notes: ${(err as Error).message}`);
  }
}

/** talk.pdf and talk.pptx are the same deck. */
function sameDeck(a: string, b: string): boolean {
  const base = (n: string) => n.replace(/\.[^.]+$/, '').toLowerCase();
  return base(a) === base(b);
}

const isPdf = (f: File) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
const isPptx = (f: File) => /\.pptx$/i.test(f.name);
const isVideo = (f: File) => f.type.startsWith('video/') || /\.(mp4|m4v|webm|mov)$/i.test(f.name);
const isImage = (f: File) => f.type.startsWith('image/');

/**
 * Turn opened files into queue items, in the order given:
 *  - a PDF and a .pptx of the same name: one item (slides from the PDF, notes from the .pptx);
 *  - a .pptx whose PDF is already queued: notes for that PDF;
 *  - a PDF whose .pptx is already queued: replaces it, keeping the notes;
 *  - several images at once: one slideshow item;
 *  - anything else: one item each.
 */
async function openFiles(files: File[]): Promise<void> {
  const pdfs = files.filter(isPdf);
  const pairedPptx = new Set(files.filter((f) => isPptx(f) && pdfs.some((p) => sameDeck(p.name, f.name))));
  const made: Content[] = [];
  const unsupported: string[] = [];
  let imagesDone = false;
  let failed = false;

  for (const f of files) {
    if (pairedPptx.has(f)) continue; // handled with its PDF
    try {
      if (isPdf(f)) {
        toast(`Opening ${f.name}…`);
        const c = await PdfContent.open(f, show.changed);
        const twin = queue.find((q) => q.content instanceof PptxContent && sameDeck(q.content.name, f.name));
        const notes = [...pairedPptx].find((p) => sameDeck(p.name, f.name)) ?? (twin?.content as PptxContent | undefined)?.file;
        if (notes) await attachNotes(c, notes);
        if (twin) replaceContent(twin, c);
        else made.push(c);
      } else if (isPptx(f)) {
        const twin = queue.find((q) => q.content instanceof PdfContent && sameDeck(q.content.name, f.name));
        if (twin) {
          await attachNotes(twin.content as PdfContent, f);
        } else {
          toast(`Opening ${f.name}…`);
          made.push(await PptxContent.open(f, show.changed));
        }
      } else if (isVideo(f)) {
        made.push(new VideoContent(f, show, show.changed));
      } else if (isImage(f)) {
        if (imagesDone) continue;
        imagesDone = true;
        made.push(new ImageContent(files.filter(isImage), show.changed));
      } else {
        unsupported.push(f.name);
      }
    } catch (err) {
      console.error(err);
      failed = true;
      toast(`Could not open ${f.name}: ${(err as Error).message}`);
    }
  }
  if (!failed) toast('');
  addToQueue(made);
  if (unsupported.length) {
    const slides = unsupported.some((n) => /\.(ppt|key|odp)$/i.test(n));
    toast(
      `Can’t open ${unsupported.join(', ')}. ` +
        (slides
          ? 'Save it as .pptx, or export the slides to PDF, and open that.'
          : 'Open a PowerPoint (.pptx), PDF, image or video.'),
    );
  }
}

async function startShare(): Promise<void> {
  try {
    const c = await ShareContent.start(() => {
      const item = queue.find((q) => q.content === c);
      if (item) removeFromQueue(item.id);
    }, show.changed);
    // You just picked the window, so show it now.
    addToQueue([c], true);
  } catch (err) {
    const e = err as DOMException;
    if (e.name === 'NotAllowedError' && isMac) {
      // macOS rejects straight away when the browser lacks screen-recording permission.
      toast('Screen sharing was blocked. See the Mac note, then try again.');
      askShare(true);
    } else if (e.name !== 'AbortError' && e.name !== 'NotAllowedError') {
      toast(`Could not share: ${e.message}`);
    }
  }
}

function askShare(force = false): void {
  // Show the how-to on first use (and the Mac permission note on Macs).
  if (readPref('shareHintSeen') === '1' && !force) {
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
  // The Continue click still counts as a user gesture for getDisplayMedia.
  void startShare();
});

// ---------- Screens ----------

let screenState: ScreenState = { kind: 'unsupported' };
let chosenLabel = readPref('screen') ?? '';

function chosenScreen(): ScreenInfo | undefined {
  if (screenState.kind !== 'ready') return undefined;
  const list = screenState.screens;
  return list.find((s) => s.label === chosenLabel) ?? guessWall(list);
}

async function refreshScreens(prompt: boolean): Promise<void> {
  screenState = await loadScreens(prompt);
  renderScreens();
}
onScreensChange(() => void refreshScreens(false));

type NoteLink = [label: string, fn: () => void];

function note(text: string, kind: '' | 'warn' | 'bad' = '', ...links: NoteLink[]): HTMLElement {
  const p = document.createElement('p');
  p.className = `note ${kind}`;
  p.textContent = text;
  links.forEach(([label, fn], i) => {
    if (i) p.append(' · ');
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'link';
    b.textContent = label;
    b.addEventListener('click', fn);
    p.append(b);
  });
  return p;
}

function openWindowModeHelp(): void {
  window.open('help.html#window-mode', '_blank', 'noopener');
}

const EXTEND_HELP =
  'Set the laptop to EXTEND to the video wall, not mirror it. Windows: press Win + P and pick Extend. ' +
  'Mac: System Settings → Displays, and set the video wall as an extended display.';

function renderScreens(): void {
  const box = els.screens;
  box.replaceChildren();
  if (wallInfo().open) return; // only needed before opening
  switch (screenState.kind) {
    case 'unsupported':
      box.append(
        note(
          'This browser can’t place the video wall window by itself. After you open it, drag it onto the video wall ' +
            'wall and click on it. (Chrome and Edge do this for you.)',
        ),
      );
      return;
    case 'needs-permission': {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = 'Find the video wall display';
      b.addEventListener('click', () => void refreshScreens(true));
      box.append(note('Let the browser see your displays, so the video wall window opens on the right one.'), b);
      return;
    }
    case 'denied':
      box.append(
        note(
          'Display access is blocked for this site, so the video wall window opens here and you drag it onto the ' +
            'wall. To allow it, click the site icon in the address bar and turn on “Window management”.',
          'warn',
        ),
      );
      return;
  }

  const list = screenState.screens;
  const chosen = chosenScreen();
  if (list.length > 1) {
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
        (s.isCurrent ? ' · this laptop window' : '');
      label.append(input, name, meta);
      box.append(label);
    }
  }

  if (list.length === 1) {
    box.append(
      note(
        list[0].is169
          ? `Only one display found. Is the video wall cable plugged in? If the laptop is mirroring, ${EXTEND_HELP}`
          : `Only one display found, and it is not 16:9: the laptop is probably mirroring. ${EXTEND_HELP}`,
        'bad',
      ),
    );
  } else if (chosen && chosen.isCurrent) {
    box.append(note('The chosen display is the one this page is on. Pick the video wall.', 'warn'));
  } else if (chosen && !chosen.is169) {
    box.append(
      note(`The chosen display is ${chosen.cssW} × ${chosen.cssH}, not 16:9, so the picture will be the wrong shape. ${EXTEND_HELP}`, 'bad'),
    );
  } else if (chosen && !chosen.isSignal) {
    box.append(
      note(
        `The video wall signal should be 1920 × 1080. This display reports ${chosen.physW} × ${chosen.physH}. ` +
          'The shape is still right, but set it to 1920 × 1080 for the sharpest picture.',
        'warn',
      ),
    );
  }
}




// ---------- UI state ----------

function refresh(): void {
  const c = show.content;
  els.sourceName.textContent = c ? c.name : 'Nothing open';

  // Wall card
  const wall = wallInfo();
  const live = wall.fullscreen || wall.windowed;
  els.openWall.hidden = wall.open;
  els.fsWall.hidden = !wall.open || live;
  els.closeWall.hidden = !wall.open;
  els.wallPill.className = `pill ${wall.open ? (live ? 'live' : 'half') : ''}`;
  els.wallPill.textContent = `Video wall: ${wall.open ? (live ? 'Live' : 'Not full screen') : 'Off'}`;
  // One message at a time, most important first.
  els.wallStatus.replaceChildren();
  if (wall.open && live && !isSixteenNine(wall.w, wall.h)) {
    els.wallStatus.append(note(`The video wall display is ${wall.w} × ${wall.h}, not 16:9. ${EXTEND_HELP}`, 'bad'));
  } else if (wall.windowed) {
    els.wallStatus.append(
      note('Window mode: the video wall shows a thin title bar. ', '', ['Use full screen', tryFullscreenAgain], ['Why?', openWindowModeHelp]),
    );
  } else if (offerWindowMode && wall.open && !live) {
    els.wallStatus.append(
      note('Did this page disappear when the video wall went full screen? ', 'warn', ['Use window mode', useWindowMode]),
    );
  } else if (wall.open && !live) {
    els.wallStatus.append(note('The video wall window is open. Click “Go full screen” to finish.'));
  } else if (wall.open) {
    els.wallStatus.append(note(`Live at ${wall.w} × ${wall.h}. Press Esc on the video wall to leave full screen.`));
  }
  renderScreens();

  // Transport bars
  const paged = !!c?.count;
  els.pager.hidden = !paged || c!.count! < 2;
  if (paged) els.pagerStatus.textContent = c!.status();
  els.filmstrip.hidden = !paged || c!.count! < 2;
  if (paged) renderFilmstrip(c!);

  const video = c instanceof VideoContent ? c : null;
  els.videoBar.hidden = !video;
  els.soundBlocked.hidden = !video?.soundBlocked;
  if (video) {
    els.playBtn.classList.toggle('playing', !video.paused);
    els.playBtn.setAttribute('aria-label', video.paused ? 'Play' : 'Pause');
    els.muteBtn.classList.toggle('muted', video.muted || video.volume === 0);
    els.videoTime.textContent = formatTime(video.time);
    els.videoDuration.textContent = formatTime(video.duration);
    if (!seeking) els.seek.value = String(video.duration ? Math.round((video.time / video.duration) * 1000) : 0);
    els.volume.value = String(Math.round((video.muted ? 0 : video.volume) * 100));
    els.loopBtn.setAttribute('aria-pressed', String(video.loop));
    paintRange(els.seek);
    paintRange(els.volume);
  }

  const share = c instanceof ShareContent ? c : null;
  els.shareBar.hidden = !share;
  els.cropInfo.hidden = !share;
  if (share) {
    els.shareStatus.textContent = share.status();
    for (const b of els.shareBar.querySelectorAll<HTMLButtonElement>('[data-crop]')) {
      b.setAttribute('aria-pressed', String(b.dataset.crop === share.cropMode));
    }
    const info = share.cropInfo();
    els.cropInfo.textContent = info ? `Showing ${info}.` : '';
  }

  renderNotes(c);
  renderDeckInfo(c);
  updateQueue();

  // Up next: the next slide, or the next queue item at the end of this one.
  const nextItem = queue[liveIndex() + 1] ?? null;
  els.nextCard.hidden = !c || (!paged && !nextItem);
  if (c) renderNext(c, nextItem);

  // Layout
  for (const r of document.querySelectorAll<HTMLInputElement>('input[name=layout]')) r.checked = r.value === show.layout;
  for (const r of document.querySelectorAll<HTMLInputElement>('input[name=side]')) r.checked = r.value === show.side;
  els.sideChoice.disabled = show.layout !== 'left';
  els.patternBtn.setAttribute('aria-pressed', String(show.pattern));
  els.blackoutBtn.setAttribute('aria-pressed', String(show.blackout));
}
show.onChange(refresh);

// ---------- Queue list ----------

const KIND_ICON: Record<Content['kind'], string> = {
  pptx: '<path d="M4 4h16v12H4zM8 20h8M12 16v4" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  pdf: '<path d="M6 2h9l5 5v15H6z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M14 2v6h6" fill="none" stroke="currentColor" stroke-width="2"/>',
  images:
    '<rect x="3" y="4" width="18" height="16" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="m3 17 5-5 4 4 3-3 6 6" fill="none" stroke="currentColor" stroke-width="2"/>',
  video: '<rect x="2" y="5" width="15" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="m17 10 5-3v10l-5-3z" fill="currentColor"/>',
  share:
    '<rect x="2" y="3" width="20" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 21h8M12 17v4M9 10l3-3 3 3M12 7v6" fill="none" stroke="currentColor" stroke-width="2"/>',
};

const KIND_LABEL: Record<Content['kind'], string> = {
  pptx: 'PowerPoint',
  pdf: 'PDF',
  images: 'Images',
  video: 'Video',
  share: 'Screen share',
};

const QUEUE_DRAG = 'application/x-skylounge-queue';

function renderQueue(): void {
  els.queue.replaceChildren(
    ...queue.map((item) => {
      const li = document.createElement('li');
      li.className = 'q-item';
      li.dataset.id = String(item.id);
      li.draggable = true;
      li.tabIndex = 0;
      li.title = 'Click to show this on the video wall. Drag to reorder.';
      li.innerHTML = `
        <span class="q-icon" title="${KIND_LABEL[item.content.kind]}"><svg viewBox="0 0 24 24" aria-hidden="true">${KIND_ICON[item.content.kind]}</svg></span>
        <span class="q-main"><span class="q-name"></span><span class="q-status"></span></span>
        <span class="q-badge">Live</span>
        <button type="button" class="q-remove" aria-label="Remove from the queue" title="Remove from the queue">×</button>`;
      li.querySelector('.q-name')!.textContent = item.content.name;
      return li;
    }),
  );
  els.queueEmpty.hidden = queue.length > 0;
  els.clearQueue.hidden = queue.length === 0;
  updateQueue();
}

/** Live marker and per-item status; cheap, runs on every refresh. */
function updateQueue(): void {
  for (const li of els.queue.querySelectorAll<HTMLElement>('.q-item')) {
    const item = queue.find((q) => q.id === Number(li.dataset.id));
    if (!item) continue;
    const live = item.id === liveId;
    li.classList.toggle('live', live);
    li.setAttribute('aria-current', String(live));
    const status = item.content.status() || KIND_LABEL[item.content.kind];
    const el = li.querySelector('.q-status')!;
    if (el.textContent !== status) el.textContent = status;
  }
}

els.queue.addEventListener('click', (e) => {
  const li = (e.target as HTMLElement).closest<HTMLElement>('.q-item');
  if (!li) return;
  const id = Number(li.dataset.id);
  if ((e.target as HTMLElement).closest('.q-remove')) removeFromQueue(id);
  else goLive(queue.find((q) => q.id === id) ?? null);
});

els.queue.addEventListener('keydown', (e) => {
  const li = (e.target as HTMLElement).closest<HTMLElement>('.q-item');
  if (!li || (e.target as HTMLElement).closest('button')) return;
  const id = Number(li.dataset.id);
  if (e.key === 'Enter' || e.key === ' ') goLive(queue.find((q) => q.id === id) ?? null);
  else if (e.key === 'Delete' || e.key === 'Backspace') removeFromQueue(id);
  else return;
  // Don't also treat these as slide keys.
  e.preventDefault();
  e.stopPropagation();
});

// Drag to reorder.
let dragId: number | null = null;
els.queue.addEventListener('dragstart', (e) => {
  const li = (e.target as HTMLElement).closest<HTMLElement>('.q-item');
  if (!li || !e.dataTransfer) return;
  dragId = Number(li.dataset.id);
  e.dataTransfer.setData(QUEUE_DRAG, li.dataset.id!);
  e.dataTransfer.effectAllowed = 'move';
  li.classList.add('dragging');
});
els.queue.addEventListener('dragend', () => {
  dragId = null;
  for (const li of els.queue.querySelectorAll('.q-item')) li.classList.remove('dragging', 'drop-before', 'drop-after');
});
function dropTarget(e: DragEvent): { li: HTMLElement; after: boolean } | null {
  const li = (e.target as HTMLElement).closest<HTMLElement>('.q-item');
  if (!li) return null;
  const r = li.getBoundingClientRect();
  return { li, after: e.clientY > r.top + r.height / 2 };
}
els.queue.addEventListener('dragover', (e) => {
  if (dragId === null) return;
  e.preventDefault();
  e.stopPropagation();
  if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
  const t = dropTarget(e);
  for (const li of els.queue.querySelectorAll('.q-item')) {
    li.classList.toggle('drop-before', li === t?.li && !t.after);
    li.classList.toggle('drop-after', li === t?.li && t.after);
  }
});
els.queue.addEventListener('drop', (e) => {
  if (dragId === null) return;
  e.preventDefault();
  e.stopPropagation();
  const t = dropTarget(e);
  const from = queue.findIndex((q) => q.id === dragId);
  if (t && from >= 0) {
    const [item] = queue.splice(from, 1);
    let to = queue.findIndex((q) => q.id === Number(t.li.dataset.id));
    if (t.after) to++;
    queue.splice(to, 0, item);
  }
  dragId = null;
  renderQueue();
  refresh();
});

// ---------- Speaker notes ----------

let notesSize = Number(readPref('notesSize')) || 1.25;
const applyNotesSize = () => els.notesText.style.setProperty('--notes-size', `${notesSize}rem`);
applyNotesSize();

function setNotesSize(delta: number): void {
  notesSize = Math.min(2.6, Math.max(0.9, Math.round((notesSize + delta) * 100) / 100));
  savePref('notesSize', String(notesSize));
  applyNotesSize();
}

let notesShown: string | null = null;
function renderNotes(c: Content | null): void {
  const n = c && typeof c.currentNotes === 'function' ? c : null;
  els.notesCard.hidden = !n;
  if (!n) return;
  const text = n.currentNotes!();
  els.notesPage.textContent = text === null ? '' : `· slide ${(n.index ?? 0) + 1}`;
  els.notesEmpty.hidden = text !== null;
  els.notesWarning.hidden = !n.notesWarning;
  els.notesWarning.textContent = n.notesWarning ?? '';
  // Notes from a separate .pptx (next to a PDF) say where from and can be removed.
  els.notesSource.hidden = text === null || !n.clearNotes;
  els.notesSource.querySelector('span')!.textContent = `From ${n.notesFile ?? ''}`;
  if (text === notesShown) return;
  notesShown = text;
  els.notesText.replaceChildren();
  els.notesText.hidden = text === null;
  if (text === null) return;
  if (!text) {
    const p = document.createElement('p');
    p.className = 'muted';
    p.textContent = 'No notes for this slide.';
    els.notesText.append(p);
    return;
  }
  for (const para of text.split(/\n{2,}/)) {
    const p = document.createElement('p');
    p.textContent = para;
    els.notesText.append(p);
  }
  els.notesText.scrollTop = 0;
}

// ---------- About a PowerPoint deck ----------

let deckInfoFor: Content | null = null;
function renderDeckInfo(c: Content | null): void {
  const deck = c instanceof PptxContent ? c : null;
  els.deckInfo.hidden = !deck;
  if (!deck || deckInfoFor === deck) return;
  deckInfoFor = deck;
  const info = document.createElement('p');
  info.className = 'note';
  const lib = document.createElement('a');
  lib.href = 'https://github.com/aiden0z/pptx-renderer';
  lib.target = '_blank';
  lib.rel = 'noopener';
  lib.textContent = 'pptx-renderer';
  info.append(
    'Note: these slides are drawn by ',
    lib,
    ', not Microsoft PowerPoint. Animations and slide transitions don’t play, and videos inside slides won’t play: open the video file instead. ' +
      'If text or layout looks wrong, export a PDF from PowerPoint and open the PDF and the .pptx together: ' +
      'the PDF is shown and the .pptx gives your speaker notes.',
  );
  els.deckInfo.replaceChildren(info);
  if (deck.missingFonts.length) {
    const list = deck.missingFonts.join(', ');
    els.deckInfo.append(
      note(
        `This deck uses ${list}, which this laptop doesn’t have, so text may wrap differently. ` +
          'Embed the fonts when you save it (PowerPoint settings → Save → Embed fonts in the file), or export to PDF.',
        'warn',
      ),
    );
  }
}

// ---------- Filmstrip and up next ----------

let thumbsFor: Content | null = null;
let thumbObserver: IntersectionObserver | null = null;

function thumbFor(c: Content, i: number, w: number, h: number): Promise<HTMLElement> {
  if (c instanceof PdfContent) return c.thumbnail(i, w, h);
  if (c instanceof PptxContent) return Promise.resolve(c.thumbnail(i, w, h));
  const img = document.createElement('img');
  img.src = (c as ImageContent).urls[i];
  img.alt = '';
  return Promise.resolve(img);
}

function renderFilmstrip(c: Content): void {
  const strip = els.filmstrip;
  if (thumbsFor !== c) {
    thumbsFor = c;
    thumbObserver?.disconnect();
    strip.replaceChildren();
    // Draw thumbnails only as they scroll into view.
    thumbObserver = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const btn = e.target as HTMLButtonElement;
          thumbObserver!.unobserve(btn);
          const i = Number(btn.dataset.index);
          void thumbFor(c, i, 190, 70).then((el) => btn.prepend(el));
        }
      },
      { root: strip, rootMargin: '0px 400px' },
    );
    for (let i = 0; i < (c.count ?? 0); i++) {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.index = String(i);
      b.title = `Go to ${c.kind === 'images' ? 'image' : 'slide'} ${i + 1}`;
      b.innerHTML = `<span class="num">${i + 1}</span>`;
      b.addEventListener('click', () => c.go?.(i));
      strip.append(b);
      thumbObserver.observe(b);
    }
  }
  const current = strip.querySelector('.current');
  const want = strip.children[c.index ?? 0] as HTMLElement | undefined;
  if (current !== want) {
    current?.classList.remove('current');
    want?.classList.add('current');
    want?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
  }
}

let nextShown = '';
function renderNext(c: Content, nextItem: QueueItem | null): void {
  const i = (c.index ?? 0) + 1;
  const atEnd = i >= (c.count ?? 0);
  const key = atEnd ? `item:${nextItem?.id ?? 'none'}:${nextItem?.content.name}` : `${c.name}:${i}`;
  if (key === nextShown) return;
  nextShown = key;
  if (atEnd) {
    if (nextItem) {
      const box = document.createElement('div');
      box.className = 'next-item';
      box.innerHTML = `<span class="q-icon"><svg viewBox="0 0 24 24" aria-hidden="true">${KIND_ICON[nextItem.content.kind]}</svg></span>
        <span><span class="muted small">Next in the queue (Page Down or the clicker)</span><b></b></span>`;
      box.querySelector('b')!.textContent = nextItem.content.name;
      els.nextThumb.replaceChildren(box);
    } else {
      els.nextThumb.textContent = c.count ? (c.kind === 'images' ? 'Last image' : 'End of slides') : 'End of the queue';
    }
    return;
  }
  void thumbFor(c, i, 320, 160).then((el) => {
    if (nextShown !== key) return;
    // Thumbnails are cached and shared with the filmstrip, so show a copy.
    let shown = el;
    if (el instanceof HTMLCanvasElement) {
      const copy = document.createElement('canvas');
      copy.width = el.width;
      copy.height = el.height;
      copy.getContext('2d')!.drawImage(el, 0, 0);
      shown = copy;
    }
    els.nextThumb.replaceChildren(shown);
  });
}

setInterval(() => {
  els.elapsed.textContent = wallSince ? formatTime((Date.now() - wallSince) / 1000) : '0:00';
}, 1000);

// ---------- Video bar ----------

let seeking = false;
els.seek.addEventListener('input', () => {
  seeking = true;
  const v = show.content;
  if (v instanceof VideoContent) v.seek((Number(els.seek.value) / 1000) * v.duration);
});
els.seek.addEventListener('change', () => (seeking = false));
els.volume.addEventListener('input', () => {
  const v = show.content;
  if (v instanceof VideoContent) v.setVolume(Number(els.volume.value) / 100);
});
/** Sliders show their filled part with a CSS variable (see .player in controller.css). */
function paintRange(r: HTMLInputElement): void {
  const pct = ((Number(r.value) - Number(r.min)) / (Number(r.max) - Number(r.min))) * 100;
  r.style.setProperty('--pct', `${pct}%`);
}
for (const r of [els.seek, els.volume]) r.addEventListener('input', () => paintRange(r));

// ---------- Actions ----------

function setLayout(layout: Layout): void {
  savePref('layout', layout);
  show.setLayout(layout);
}
function setSide(side: SideMode): void {
  savePref('side', side);
  show.setSide(side);
}
const SIDES: SideMode[] = ['clock', 'next', 'none'];
const video = () => (show.content instanceof VideoContent ? show.content : null);

const actions: Record<string, () => void> = {
  open: () => els.file.click(),
  share: () => askShare(),
  clear: clearQueue,
  'stop-share': () => {
    const item = queue.find((q) => q.id === liveId);
    if (item?.content instanceof ShareContent) removeFromQueue(item.id);
  },
  pattern: () => show.setPattern(!show.pattern),
  blackout: () => show.setBlackout(!show.blackout),
  'open-wall': openWall,
  'fullscreen-wall': fillWall,
  'close-wall': () => wallWin?.close(),
  prev: prevStep,
  next: nextStep,
  layout: () => setLayout(show.layout === 'centre' ? 'left' : 'centre'),
  side: () => setSide(SIDES[(SIDES.indexOf(show.side) + 1) % SIDES.length]),
  'reset-timer': () => {
    wallSince = Date.now();
  },
  'video-toggle': () => video()?.toggle(),
  'video-back': () => video()?.skip(-10),
  'video-forward': () => video()?.skip(10),
  'video-mute': () => video()?.toggleMute(),
  'video-loop': () => {
    const v = video();
    if (v) v.setLoop(!v.loop);
  },
  'notes-smaller': () => setNotesSize(-0.15),
  'notes-bigger': () => setNotesSize(0.15),
  'add-notes': () => els.pptxFile.click(),
  'remove-notes': () => {
    show.content?.clearNotes?.();
  },
};

// ---------- Footer and theme ----------

mountFooter();
initTheme();

document.addEventListener('click', (e) => {
  const crop = (e.target as HTMLElement).closest<HTMLElement>('[data-crop]');
  if (crop && show.content instanceof ShareContent) {
    show.content.setCropMode(crop.dataset.crop as CropMode);
    return;
  }
  const el = (e.target as HTMLElement).closest<HTMLElement>('[data-action]');
  const fn = el && actions[el.dataset.action!];
  if (fn) fn();
});

document.addEventListener('change', (e) => {
  const t = e.target as HTMLInputElement;
  if (t.name === 'layout') setLayout(t.value as Layout);
  if (t.name === 'side') setSide(t.value as SideMode);
});

els.pptxFile.addEventListener('change', () => {
  const f = els.pptxFile.files?.[0];
  els.pptxFile.value = '';
  if (f && show.content instanceof PdfContent) void attachNotes(show.content, f);
});

els.file.addEventListener('change', () => {
  const files = [...(els.file.files ?? [])];
  els.file.value = '';
  if (files.length) void openFiles(files);
});

// ---------- Keyboard and presentation clickers ----------
// Clickers send PageDown/PageUp (sometimes arrows), "b" or "." for black,
// and F5 / Shift+F5 / Esc for start/stop. Keys pressed on the wall window
// come here too.

const NEXT_KEYS = new Set(['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'n', 'Enter']);
const PREV_KEYS = new Set(['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace', 'p']);

function handleKey(e: KeyboardEvent): void {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const t = e.target as Element | null;
  const onThisPage = t?.ownerDocument === document;
  if (onThisPage && t && 'closest' in t) {
    if (t.closest('input[type=text], textarea, select, dialog[open]')) return;
    // Let buttons, sliders and radios handle their own Space/Enter/arrows.
    if (t.closest('button, input') && /^( |Enter|Arrow.*)$/.test(e.key)) return;
  }

  const c = show.content;
  let handled = true;
  if (c?.onKey?.(e)) {
    // content handled it (video play/pause etc.)
  } else if (NEXT_KEYS.has(e.key)) {
    nextStep();
  } else if (PREV_KEYS.has(e.key)) {
    prevStep();
  } else if (e.key === ']') {
    stepQueue(1);
  } else if (e.key === '[') {
    stepQueue(-1);
  } else if (e.key === 'b' || e.key === 'B' || e.key === '.') {
    actions.blackout();
  } else if (e.key === 'F5') {
    // Clicker "start show". Never reload: that would lose the file.
    if (!wallInfo().open) openWall();
    else fillWall();
  } else if (e.key === 'l' || e.key === 'L') {
    actions.layout();
  } else if (e.key === 'c' || e.key === 'C') {
    actions.side();
  } else if (e.key === 't' || e.key === 'T') {
    actions.pattern();
  } else if (e.key === 'Escape' && show.pattern) {
    show.setPattern(false);
  } else {
    handled = false;
  }
  if (handled) e.preventDefault();
}
document.addEventListener('keydown', handleKey);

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
  if (!e.dataTransfer?.types.includes('Files')) return; // e.g. a queue row dropped outside the list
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
  if (msg) toastTimer = window.setTimeout(() => (els.toast.hidden = true), 6000);
}

// ---------- Start ----------

refresh();
void refreshScreens(false);
if (!windowManagementSupported()) renderScreens();

// Say what the page is for, once. Browsers without the Window Management API
// (Safari, Firefox) can't place the video wall window on the wall, so they
// also get a line recommending Chrome, Edge or Brave.
const about = $<HTMLDialogElement>('#about');
$('#browser-note').hidden = windowManagementSupported();
if (readPref('aboutSeen') !== '1') {
  about.showModal();
  // Focus the dialog, not its button, so Chrome doesn't draw a focus ring on Ok.
  about.focus();
}
about.addEventListener('close', () => savePref('aboutSeen', '1'));
