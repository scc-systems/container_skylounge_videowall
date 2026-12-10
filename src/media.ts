// Image, video and screen-share sources. These sit in the squashed stage and
// use object-fit: contain, so the browser samples them once onto the screen.

import type { Source, Stage } from './stage';

export class ImageSource implements Source {
  readonly kind = 'image';
  readonly hasNextPreview = false;
  readonly name: string;
  private urls: string[];
  private index = 0;
  private img = document.createElement('img');
  private onChange: () => void;

  constructor(files: File[], onChange: () => void) {
    this.urls = files.map((f) => URL.createObjectURL(f));
    this.name = files.length === 1 ? files[0].name : `${files.length} images`;
    this.onChange = onChange;
    this.img.className = 'fill';
    this.img.alt = '';
    this.img.decoding = 'async';
  }

  mount(stage: Stage): void {
    stage.contentEl.append(this.img);
    this.show();
  }
  layout(): void {}
  unmount(): void {
    this.img.remove();
    for (const u of this.urls) URL.revokeObjectURL(u);
  }
  status(): string {
    return this.urls.length > 1 ? `Image ${this.index + 1} / ${this.urls.length}` : '';
  }
  next(): void {
    this.go(this.index + 1);
  }
  prev(): void {
    this.go(this.index - 1);
  }
  first(): void {
    this.go(0);
  }
  last(): void {
    this.go(this.urls.length - 1);
  }
  private go(i: number): void {
    const n = Math.min(Math.max(0, i), this.urls.length - 1);
    if (n === this.index) return;
    this.index = n;
    this.show();
    this.onChange();
  }
  private show(): void {
    this.img.src = this.urls[this.index];
  }
}

export class VideoSource implements Source {
  readonly kind = 'video';
  readonly hasNextPreview = false;
  readonly name: string;
  private url: string;
  private video = document.createElement('video');
  private onChange: () => void;

  constructor(file: File, onChange: () => void) {
    this.name = file.name;
    this.url = URL.createObjectURL(file);
    this.onChange = onChange;
    const v = this.video;
    v.className = 'fill';
    v.src = this.url;
    v.playsInline = true;
    v.preload = 'auto';
    v.disablePictureInPicture = true;
    v.addEventListener('play', onChange);
    v.addEventListener('pause', onChange);
    v.addEventListener('ended', onChange);
  }

  mount(stage: Stage): void {
    stage.contentEl.append(this.video);
  }
  layout(): void {}
  unmount(): void {
    this.video.pause();
    this.video.remove();
    URL.revokeObjectURL(this.url);
  }
  status(): string {
    const v = this.video;
    const state = v.ended ? 'Ended' : v.paused ? 'Paused' : 'Playing';
    return `${state}${v.muted ? ' (muted)' : ''} · space to play/pause`;
  }
  toggle(): void {
    const v = this.video;
    if (v.paused || v.ended) void v.play().catch(() => {});
    else v.pause();
  }
  onKey(e: KeyboardEvent): boolean {
    const v = this.video;
    switch (e.key) {
      case ' ':
      case 'k':
        this.toggle();
        return true;
      case 'm':
        v.muted = !v.muted;
        this.onChange();
        return true;
      case 'ArrowLeft':
        v.currentTime = Math.max(0, v.currentTime - 5);
        return true;
      case 'ArrowRight':
        v.currentTime = Math.min(v.duration || 0, v.currentTime + 5);
        return true;
      case 'Home':
        v.currentTime = 0;
        return true;
    }
    return false;
  }
}

// CaptureController isn't in every lib.dom version yet.
interface CaptureControllerLike {
  setFocusBehavior?(b: 'focus-captured-surface' | 'no-focus-change'): void;
}
declare const CaptureController: { new (): CaptureControllerLike } | undefined;

export class ShareSource implements Source {
  readonly kind = 'share';
  readonly hasNextPreview = false;
  readonly name: string;
  private stream: MediaStream;
  private video = document.createElement('video');

  private constructor(stream: MediaStream, onEnded: () => void) {
    this.stream = stream;
    const track = stream.getVideoTracks()[0];
    this.name = track?.label || 'Shared window';
    track?.addEventListener('ended', onEnded);
    const v = this.video;
    v.className = 'fill';
    v.muted = true;
    v.autoplay = true;
    v.playsInline = true;
    v.disablePictureInPicture = true;
    v.srcObject = stream;
  }

  /** Must be called from a user gesture. */
  static async start(onEnded: () => void): Promise<ShareSource> {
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
    return new ShareSource(stream, onEnded);
  }

  mount(stage: Stage): void {
    stage.contentEl.append(this.video);
    void this.video.play().catch(() => {});
  }
  layout(): void {}
  unmount(): void {
    for (const t of this.stream.getTracks()) t.stop();
    this.video.srcObject = null;
    this.video.remove();
  }
  status(): string {
    return 'Sharing a window';
  }
}
