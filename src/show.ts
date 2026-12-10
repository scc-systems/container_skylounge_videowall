// The show: what is on the wall, and the settings around it. The laptop owns
// it. Each output (the laptop preview and the wall window) is a Stage, and
// each Stage gets its own View of the current content.

import { clockText } from './brand';
import type { Layout } from './geometry';
import type { SideMode, Stage } from './stage';
import { testPatternSvg } from './testpattern';

export interface View {
  /** The stage size or layout changed. */
  layout(): void;
  /** The content changed (page, image...). */
  update(): void;
  destroy(): void;
}

export interface Content {
  readonly kind: 'pdf' | 'pptx' | 'images' | 'video' | 'share';
  readonly name: string;
  /** True if this content can show a next-slide preview in the side column. */
  readonly hasNextPreview: boolean;
  createView(stage: Stage): View;
  /** Free everything. Called when the item leaves the queue, not when it is switched away from. */
  dispose(): void;
  /** Switched away from (it stays in the queue): e.g. pause a video. */
  deactivate?(): void;
  /** Short status, e.g. "Page 3 / 12". */
  status(): string;
  /** Pages or images: 0-based position and total. */
  readonly index?: number;
  readonly count?: number;
  go?(index: number): void;
  next?(): void;
  prev?(): void;
  /** Label above the next-slide preview. */
  nextLabel?(): string;
  /** Handle a key. Return true if handled. */
  onKey?(e: KeyboardEvent): boolean;

  // Speaker notes, shown on the laptop only.
  /** Notes for the current slide; null if this content could have notes but has none loaded. */
  currentNotes?(): string | null;
  readonly notesFile?: string;
  readonly notesWarning?: string;
  /** Present if the notes came from a separate file and can be removed. */
  clearNotes?(): void;
}

export class Show {
  content: Content | null = null;
  layout: Layout = 'centre';
  side: SideMode = 'clock';
  pattern = false;
  blackout = false;

  readonly stages: Stage[] = [];
  private views = new Map<Stage, View>();
  private listeners: Array<() => void> = [];

  constructor() {
    setInterval(() => this.tickClocks(), 1000);
  }

  onChange(fn: () => void): void {
    this.listeners.push(fn);
  }

  /** Content calls this when its own state changes (page turn etc). */
  changed = (): void => {
    for (const v of this.views.values()) v.update();
    for (const s of this.stages) this.applyOverlays(s);
    this.emit();
  };

  private emit(): void {
    for (const fn of this.listeners) fn();
  }

  /** Show this content. The previous one is not disposed: the queue owns it. */
  setContent(c: Content | null): void {
    for (const v of this.views.values()) v.destroy();
    this.views.clear();
    this.content = c;
    for (const s of this.stages) {
      if (c) this.views.set(s, c.createView(s));
      s.relayout();
    }
    this.changed();
  }

  addStage(stage: Stage): void {
    stage.layout = this.layout;
    stage.side = this.side;
    this.stages.push(stage);
    stage.onLayout(() => {
      this.views.get(stage)?.layout();
      this.applyOverlays(stage);
    });
    if (this.content) this.views.set(stage, this.content.createView(stage));
    stage.relayout();
    this.applyOverlays(stage);
    this.emit();
  }

  removeStage(stage: Stage): void {
    const i = this.stages.indexOf(stage);
    if (i < 0) return;
    this.stages.splice(i, 1);
    this.views.get(stage)?.destroy();
    this.views.delete(stage);
    stage.destroy();
    this.emit();
  }

  setLayout(layout: Layout): void {
    this.layout = layout;
    for (const s of this.stages) {
      s.layout = layout;
      s.relayout();
    }
    this.emit();
  }

  setSide(side: SideMode): void {
    this.side = side;
    for (const s of this.stages) {
      s.side = side;
      s.relayout();
    }
    this.emit();
  }

  setPattern(on: boolean): void {
    this.pattern = on;
    for (const s of this.stages) this.applyOverlays(s);
    this.emit();
  }

  setBlackout(on: boolean): void {
    this.blackout = on;
    for (const s of this.stages) this.applyOverlays(s);
    this.emit();
  }

  /** Show the same OSD on every output. */
  osd(fn: (stage: Stage) => void): void {
    for (const s of this.stages) fn(s);
  }

  private applyOverlays(s: Stage): void {
    const pattern = s.q('.pattern');
    if (this.pattern && !pattern.firstChild) pattern.innerHTML = testPatternSvg();
    pattern.hidden = !this.pattern;
    s.q('.blackout').hidden = !this.blackout;
    const empty = !!this.content || this.pattern;
    s.q('.empty').hidden = empty;
    if (!empty) this.tickIdle(s);

    const c = this.content;
    const hasSide = !!s.sideRect();
    const showNext = hasSide && this.side === 'next' && !!c?.hasNextPreview;
    const showClock = hasSide && (this.side === 'clock' || (this.side === 'next' && !c?.hasNextPreview));
    s.q('.clock').hidden = !showClock;
    const label = s.q('.next-label');
    label.hidden = !showNext;
    if (showNext) label.textContent = c?.nextLabel?.() ?? 'Next';
    if (showClock) this.tickClock(s);
  }

  private tickClocks(): void {
    for (const s of this.stages) {
      if (!s.q('.clock').hidden && s.sideRect()) this.tickClock(s);
      if (!s.q('.empty').hidden) this.tickIdle(s);
    }
  }

  private tickClock(s: Stage): void {
    const { time, date } = clockText();
    s.q('.clock .time').textContent = time;
    s.q('.clock .date').textContent = date;
  }

  /** The idle screen's big clock. */
  private tickIdle(s: Stage): void {
    const { time, date } = clockText();
    const t = s.q('.idle-time');
    if (t.textContent !== time) t.textContent = time;
    const d = s.q('.idle-date');
    if (d.textContent !== date) d.textContent = date;
  }
}
