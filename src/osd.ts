// VLC-style on-screen display: a big glyph on a see-through circle that fades
// out, and a seek bar with the time. It sits over the content box in the
// squashed .top layer, so the circle is round on the wall.

export type Glyph = 'play' | 'pause' | 'back' | 'forward' | 'mute' | 'sound' | 'restart';

const PATHS: Record<Glyph, string> = {
  play: '<path d="M38 28 L76 50 L38 72 Z"/>',
  pause: '<rect x="32" y="28" width="12" height="44" rx="2"/><rect x="56" y="28" width="12" height="44" rx="2"/>',
  back: '<path d="M50 30 L24 50 L50 70 Z"/><path d="M76 30 L50 50 L76 70 Z"/>',
  forward: '<path d="M24 30 L50 50 L24 70 Z"/><path d="M50 30 L76 50 L50 70 Z"/>',
  restart: '<rect x="26" y="30" width="8" height="40" rx="2"/><path d="M74 30 L38 50 L74 70 Z"/>',
  mute: '<path d="M22 40 H34 L50 26 V74 L34 60 H22 Z"/><path d="M60 38 L80 62 M80 38 L60 62" stroke="#fff" stroke-width="6" stroke-linecap="round"/>',
  sound:
    '<path d="M22 40 H34 L50 26 V74 L34 60 H22 Z"/><path d="M60 36 Q70 50 60 64 M68 28 Q84 50 68 72" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/>',
};

export function formatTime(s: number): string {
  if (!Number.isFinite(s) || s < 0) s = 0;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = Math.floor(s % 60);
  const mm = h ? String(m).padStart(2, '0') : String(m);
  return `${h ? `${h}:` : ''}${mm}:${String(sec).padStart(2, '0')}`;
}

export class Osd {
  readonly root: HTMLElement;
  private glyphEl: HTMLElement;
  private barEl: HTMLElement;
  private fillEl: HTMLElement;
  private timeEl: HTMLElement;
  private textEl: HTMLElement;
  private timers = new Map<HTMLElement, number>();

  constructor(root: HTMLElement) {
    this.root = root;
    root.innerHTML = `
      <div class="osd-glyph"><svg viewBox="0 0 100 100" aria-hidden="true"></svg></div>
      <div class="osd-text"></div>
      <div class="osd-bar"><div class="osd-time"></div><div class="osd-track"><div class="osd-fill"></div></div></div>`;
    this.glyphEl = root.querySelector('.osd-glyph')!;
    this.textEl = root.querySelector('.osd-text')!;
    this.barEl = root.querySelector('.osd-bar')!;
    this.fillEl = root.querySelector('.osd-fill')!;
    this.timeEl = root.querySelector('.osd-time')!;
  }

  glyph(kind: Glyph): void {
    this.glyphEl.querySelector('svg')!.innerHTML = `<circle cx="50" cy="50" r="50" class="bg"/>${PATHS[kind]}`;
    this.flash(this.glyphEl, 700);
  }

  seek(time: number, duration: number): void {
    const pct = duration > 0 ? Math.min(100, (time / duration) * 100) : 0;
    this.fillEl.style.width = `${pct}%`;
    this.timeEl.textContent = `${formatTime(time)} / ${formatTime(duration)}`;
    this.flash(this.barEl, 1500);
  }

  text(msg: string): void {
    this.textEl.textContent = msg;
    this.flash(this.textEl, 1200);
  }

  private flash(el: HTMLElement, ms: number): void {
    const win = el.ownerDocument.defaultView!;
    clearTimeout(this.timers.get(el));
    // Restart the fade even if it is already showing.
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
    this.timers.set(
      el,
      win.setTimeout(() => el.classList.remove('show'), ms),
    );
  }
}
