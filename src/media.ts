// Image, video and screen-share content. These sit in the squashed stage and
// use object-fit: contain, so the browser samples them once onto the screen.

import { centredAspect, detectBars, fullFrame, scaleCrop, union, type Crop, type CropMode } from './crop';
import { containRect } from './geometry';
import { formatTime } from './osd';
import type { Content, Show, View } from './show';
import { placeVirtual, type Stage } from './stage';

// ---------- Images ----------

export class ImageContent implements Content {
  readonly kind = 'images';
  readonly hasNextPreview = false;
  readonly name: string;
  readonly urls: string[];
  private i = 0;
  private onChange: () => void;

  constructor(files: File[], onChange: () => void) {
    this.urls = files.map((f) => URL.createObjectURL(f));
    this.name = files.length === 1 ? files[0].name : `${files.length} images`;
    this.onChange = onChange;
  }

  get index(): number {
    return this.i;
  }
  get count(): number {
    return this.urls.length;
  }

  createView(stage: Stage): View {
    const img = stage.doc.createElement('img');
    img.className = 'fill';
    img.alt = '';
    img.decoding = 'async';
    img.src = this.urls[this.i];
    stage.contentEl.append(img);
    return {
      layout: () => {},
      update: () => {
        img.src = this.urls[this.i];
      },
      destroy: () => img.remove(),
    };
  }

  dispose(): void {
    for (const u of this.urls) URL.revokeObjectURL(u);
  }

  status(): string {
    return this.urls.length > 1 ? `Image ${this.i + 1} / ${this.urls.length}` : '';
  }

  go(i: number): void {
    const n = Math.min(Math.max(0, i), this.urls.length - 1);
    if (n === this.i) return;
    this.i = n;
    this.onChange();
  }
  next(): void {
    this.go(this.i + 1);
  }
  prev(): void {
    this.go(this.i - 1);
  }
  onKey(e: KeyboardEvent): boolean {
    if (e.key === 'Home') this.go(0);
    else if (e.key === 'End') this.go(this.urls.length - 1);
    else return false;
    return true;
  }
}

// ---------- Video ----------
// Every output has its own <video>. One is the "player": the wall if it is
// open, else the laptop preview. It plays with sound. The others are muted
// mirrors that follow it.

class VideoView implements View {
  readonly el: HTMLVideoElement;
  readonly stage: Stage;
  private content: VideoContent;

  constructor(content: VideoContent, stage: Stage) {
    this.content = content;
    this.stage = stage;
    const v = stage.doc.createElement('video');
    v.className = 'fill';
    v.src = content.url;
    v.playsInline = true;
    v.preload = 'auto';
    v.disablePictureInPicture = true;
    v.muted = true;
    for (const type of ['play', 'pause', 'timeupdate', 'durationchange', 'ended', 'seeked', 'volumechange']) {
      v.addEventListener(type, () => {
        if (content.player === this) content.playerEvent(type);
      });
    }
    this.el = v;
    stage.contentEl.append(v);
  }

  layout(): void {}
  update(): void {}

  destroy(): void {
    this.content.unregister(this);
    this.el.pause();
    this.el.removeAttribute('src');
    this.el.load();
    this.el.remove();
  }
}

export class VideoContent implements Content {
  readonly kind = 'video';
  readonly hasNextPreview = false;
  readonly name: string;
  readonly url: string;
  player: VideoView | null = null;
  private views: VideoView[] = [];
  private show: Show;
  private onChange: () => void;
  /** Kept so playback carries on when the player changes. */
  private state = { time: 0, paused: true };
  volume = 1;
  muted = false;
  loop = false;
  /** The browser refused to play with sound in the wall window. */
  soundBlocked = false;
  private pickQueued = false;
  private handingOff = false;

  /** Length, read up front so the queue can show it before the video is shown. */
  private knownDuration = 0;

  constructor(file: File, show: Show, onChange: () => void) {
    this.name = file.name;
    this.url = URL.createObjectURL(file);
    this.show = show;
    this.onChange = onChange;
    const probe = document.createElement('video');
    probe.preload = 'metadata';
    probe.muted = true;
    probe.addEventListener(
      'loadedmetadata',
      () => {
        if (Number.isFinite(probe.duration)) this.knownDuration = probe.duration;
        probe.removeAttribute('src');
        probe.load();
        this.onChange();
      },
      { once: true },
    );
    probe.src = this.url;
  }

  createView(stage: Stage): View {
    const v = new VideoView(this, stage);
    this.views.push(v);
    this.queuePick();
    return v;
  }

  unregister(v: VideoView): void {
    this.views = this.views.filter((x) => x !== v);
    if (this.player === v) {
      this.state = { time: v.el.currentTime, paused: v.el.paused };
      this.player = null;
    }
    this.queuePick();
  }

  private queuePick(): void {
    if (this.pickQueued) return;
    this.pickQueued = true;
    queueMicrotask(() => {
      this.pickQueued = false;
      this.pick();
    });
  }

  /** The wall plays if it is open; otherwise the preview does. */
  private pick(): void {
    const want = this.views.find((v) => v.stage.isWall) ?? this.views[0] ?? null;
    if (want === this.player) return;
    const old = this.player;
    if (old) this.state = { time: old.el.currentTime, paused: old.el.paused };
    this.player = want;
    for (const v of this.views) {
      v.el.muted = true;
      v.el.loop = this.loop;
    }
    if (!want) return;
    const el = want.el;
    el.volume = this.volume;
    el.muted = this.muted;
    // The new player fires events while it loads (durationchange etc).
    // Ignore them until it has taken over, or they reset the saved position.
    const from = { ...this.state };
    this.handingOff = true;
    const start = () => {
      el.currentTime = from.time;
      this.handingOff = false;
      if (!from.paused) void this.playPlayer();
      this.syncMirrors(true);
      this.onChange();
    };
    if (el.readyState >= 1) start();
    else el.addEventListener('loadedmetadata', start, { once: true });
    this.onChange();
  }

  private async playPlayer(): Promise<void> {
    const el = this.player?.el;
    if (!el) return;
    try {
      await el.play();
    } catch (err) {
      if ((err as DOMException).name === 'NotAllowedError' && !el.muted) {
        // A new window can't start sound until someone clicks in it.
        this.soundBlocked = true;
        el.muted = true;
        this.onChange();
        await el.play().catch(() => {});
      }
    }
  }

  /** Someone clicked the wall: sound is allowed now. */
  wallClicked(): void {
    if (!this.soundBlocked || !this.player) return;
    this.soundBlocked = false;
    this.player.el.muted = this.muted;
    this.onChange();
  }

  playerEvent(type: string): void {
    if (this.handingOff) return;
    const el = this.player!.el;
    this.state = { time: el.currentTime, paused: el.paused };
    this.syncMirrors(type === 'seeked' || type === 'play' || type === 'pause');
    this.onChange();
  }

  private syncMirrors(hard: boolean): void {
    const p = this.player?.el;
    if (!p) return;
    for (const v of this.views) {
      if (v === this.player) continue;
      const m = v.el;
      if (hard || Math.abs(m.currentTime - p.currentTime) > 0.3) m.currentTime = p.currentTime;
      if (p.paused && !m.paused) m.pause();
      if (!p.paused && m.paused) void m.play().catch(() => {});
    }
  }

  dispose(): void {
    URL.revokeObjectURL(this.url);
  }

  /** Switched to another queue item: pause, and resume from here later. */
  deactivate(): void {
    this.el?.pause();
  }

  get el(): HTMLVideoElement | null {
    return this.player?.el ?? null;
  }
  get paused(): boolean {
    return this.el ? this.el.paused || this.el.ended : true;
  }
  get time(): number {
    return this.el?.currentTime ?? this.state.time;
  }
  get duration(): number {
    const d = this.el?.duration;
    return d && Number.isFinite(d) ? d : this.knownDuration;
  }

  status(): string {
    return `${formatTime(this.time)} / ${formatTime(this.duration)}`;
  }

  toggle(): void {
    const el = this.el;
    if (!el) return;
    if (el.paused || el.ended) {
      if (el.ended) el.currentTime = 0;
      void this.playPlayer();
      this.show.osd((s) => s.osd.glyph('play'));
    } else {
      el.pause();
      this.show.osd((s) => s.osd.glyph('pause'));
    }
  }

  seek(t: number, osd = true): void {
    const el = this.el;
    if (!el) return;
    el.currentTime = Math.min(Math.max(0, t), this.duration || 0);
    if (osd) this.show.osd((s) => s.osd.seek(el.currentTime, this.duration));
  }

  skip(dt: number): void {
    this.seek(this.time + dt, false);
    this.show.osd((s) => {
      s.osd.glyph(dt < 0 ? 'back' : 'forward');
      s.osd.seek(this.time, this.duration);
    });
  }

  restart(): void {
    this.seek(0, false);
    this.show.osd((s) => s.osd.glyph('restart'));
  }

  setVolume(v: number): void {
    this.volume = Math.min(1, Math.max(0, v));
    if (this.volume > 0) this.muted = false;
    this.applyVolume();
    this.show.osd((s) => s.osd.text(`Volume ${Math.round(this.volume * 100)}%`));
  }

  toggleMute(): void {
    this.muted = !this.muted;
    this.applyVolume();
    this.show.osd((s) => s.osd.glyph(this.muted ? 'mute' : 'sound'));
  }

  setLoop(on: boolean): void {
    this.loop = on;
    for (const v of this.views) v.el.loop = on;
    this.show.osd((s) => s.osd.text(on ? 'Loop on' : 'Loop off'));
    this.onChange();
  }

  private applyVolume(): void {
    const el = this.el;
    if (el) {
      el.volume = this.volume;
      el.muted = this.muted || this.soundBlocked;
    }
    this.onChange();
  }

  onKey(e: KeyboardEvent): boolean {
    switch (e.key) {
      case ' ':
      case 'k':
      case 'K':
      case 'Enter':
        this.toggle();
        return true;
      case 'ArrowLeft':
        this.skip(-10);
        return true;
      case 'ArrowRight':
        this.skip(10);
        return true;
      case 'ArrowUp':
        this.setVolume(this.volume + 0.1);
        return true;
      case 'ArrowDown':
        this.setVolume(this.volume - 0.1);
        return true;
      case 'm':
      case 'M':
        this.toggleMute();
        return true;
      case 'Home':
        this.restart();
        return true;
    }
    return false;
  }
}

// ---------- Screen share ----------

// CaptureController isn't in every lib.dom version yet.
interface CaptureControllerLike {
  setFocusBehavior?(b: 'focus-captured-surface' | 'no-focus-change'): void;
}
declare const CaptureController: { new (): CaptureControllerLike } | undefined;

export class ShareContent implements Content {
  readonly kind = 'share';
  readonly hasNextPreview = false;
  readonly name: string;
  readonly stream: MediaStream;
  cropMode: CropMode = 'auto';
  /** Auto crop found so far, in video pixels. Only ever grows. */
  private auto: Crop | null = null;
  /** A detached <video> on this page, sampled to find the black bars. */
  private probe = document.createElement('video');
  private canvas = document.createElement('canvas');
  private timer = 0;
  private size = { w: 0, h: 0 };
  private onChange: () => void;

  private constructor(stream: MediaStream, onEnded: () => void, onChange: () => void) {
    this.stream = stream;
    this.onChange = onChange;
    const track = stream.getVideoTracks()[0];
    this.name = track?.label || 'Shared window';
    track?.addEventListener('ended', onEnded);
    const p = this.probe;
    p.muted = true;
    p.playsInline = true;
    p.srcObject = stream;
    void p.play().catch(() => {});
    this.timer = window.setInterval(() => this.detect(), 500);
  }

  /** Must be called from a user gesture. */
  static async start(onEnded: () => void, onChange: () => void): Promise<ShareContent> {
    const controller = typeof CaptureController === 'function' ? new CaptureController() : undefined;
    const options = {
      video: {
        displaySurface: 'window',
        // A local MediaStream into a <video> has no encoder in the path, so
        // latency is already about one frame. Ask for full frame rate.
        frameRate: { ideal: 60 },
        cursor: 'motion',
      },
      audio: false,
      controller,
      selfBrowserSurface: 'exclude',
      surfaceSwitching: 'include',
      monitorTypeSurfaces: 'include',
    };
    const stream = await navigator.mediaDevices.getDisplayMedia(options as DisplayMediaStreamOptions);
    // Put focus back on the shared window (e.g. PowerPoint) so the clicker
    // drives the slideshow. Must run right after the promise resolves.
    try {
      controller?.setFocusBehavior?.('focus-captured-surface');
    } catch {
      // not supported for this surface type
    }
    return new ShareContent(stream, onEnded, onChange);
  }

  setCropMode(mode: CropMode): void {
    this.cropMode = mode;
    this.onChange();
  }

  /** The part of a vw x vh frame to show. */
  cropFor(vw: number, vh: number): Crop {
    switch (this.cropMode) {
      case 'none':
        return fullFrame(vw, vh);
      case '8:3':
        return centredAspect(vw, vh, 8 / 3);
      case '16:9':
        return centredAspect(vw, vh, 16 / 9);
      case 'auto':
        return this.auto ?? fullFrame(vw, vh);
    }
  }

  /** Sample the shared picture and grow the auto crop to fit what is lit. */
  private detect(): void {
    const v = this.probe;
    const vw = v.videoWidth;
    const vh = v.videoHeight;
    if (!vw || !vh || v.readyState < 2) return;
    if (vw !== this.size.w || vh !== this.size.h) {
      // A different window or a resize: start again.
      this.size = { w: vw, h: vh };
      this.auto = null;
      this.onChange();
    }
    if (this.cropMode !== 'auto') return;
    const pw = Math.min(480, vw);
    const ph = Math.max(1, Math.round((vh * pw) / vw));
    const c = this.canvas;
    c.width = pw;
    c.height = ph;
    const ctx = c.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(v, 0, 0, pw, ph);
    const found = detectBars(ctx.getImageData(0, 0, pw, ph).data, pw, ph);
    if (!found) return; // all black, e.g. a blank slide: keep what we have
    const scaled = scaleCrop(found, vw / pw, vh / ph);
    const next = this.auto ? union(this.auto, scaled) : scaled;
    const a = this.auto;
    if (!a || a.x !== next.x || a.y !== next.y || a.w !== next.w || a.h !== next.h) {
      this.auto = next;
      this.onChange();
    }
  }

  createView(stage: Stage): View {
    // A box shaped like the crop, fitted into the content area, with the
    // video placed inside it so only the cropped part shows.
    const wrap = stage.doc.createElement('div');
    wrap.className = 'crop';
    const v = stage.doc.createElement('video');
    v.muted = true;
    v.autoplay = true;
    v.playsInline = true;
    v.disablePictureInPicture = true;
    v.srcObject = this.stream;
    wrap.append(v);
    stage.contentEl.append(wrap);
    void v.play().catch(() => {});

    const layout = () => {
      const box = stage.contentRect();
      const vw = v.videoWidth;
      const vh = v.videoHeight;
      if (!vw || !vh) return;
      const c = this.cropFor(vw, vh);
      const t = containRect(c.w / c.h, { x: 0, y: 0, w: box.w, h: box.h });
      placeVirtual(wrap, t);
      const k = t.w / c.w;
      v.style.left = `${-c.x * k}px`;
      v.style.top = `${-c.y * k}px`;
      v.style.width = `${vw * k}px`;
      v.style.height = `${vh * k}px`;
    };
    v.addEventListener('resize', layout);
    v.addEventListener('loadedmetadata', layout);
    return {
      layout,
      update: layout,
      destroy: () => {
        v.srcObject = null;
        wrap.remove();
      },
    };
  }

  dispose(): void {
    clearInterval(this.timer);
    this.probe.srcObject = null;
    for (const t of this.stream.getTracks()) t.stop();
  }

  status(): string {
    return `Sharing “${this.name}”`;
  }

  /** Size of the shared picture and of the crop, for the laptop page. */
  cropInfo(): string {
    const { w, h } = this.size;
    if (!w) return '';
    const c = this.cropFor(w, h);
    return c.w === w && c.h === h ? `${w} × ${h}, not cropped` : `${c.w} × ${c.h} of ${w} × ${h}`;
  }
}
