// A PowerPoint deck drawn by @aiden0z/pptx-renderer, as HTML and SVG.
//
// The renderer creates elements with, and registers fonts in, the document of
// the window that loaded it. So every window loads its own copy of this
// module (the laptop page imports it; the wall window imports it too, see
// wall.ts) and gets its own PptxDeck from the same .pptx bytes.
//
// Loaded on demand: it is large (it includes ECharts for charts).

import { PptxViewer, RECOMMENDED_ZIP_LIMITS, buildPresentation, parseZip, type SlideHandle } from '@aiden0z/pptx-renderer';
import { OFFICE_FONT_FACES } from './officeFonts';

export type { SlideHandle };

export class PptxDeck {
  /** Intrinsic slide size in CSS px. */
  readonly width: number;
  readonly height: number;
  /** One per slide, in presentation order. */
  readonly hidden: boolean[];
  private viewer: PptxViewer;
  private host: HTMLElement;

  private constructor(viewer: PptxViewer, host: HTMLElement, hidden: boolean[]) {
    this.viewer = viewer;
    this.host = host;
    this.width = viewer.slideWidth;
    this.height = viewer.slideHeight;
    this.hidden = hidden;
  }

  static async open(buffer: ArrayBuffer): Promise<PptxDeck> {
    const files = await parseZip(buffer, RECOMMENDED_ZIP_LIMITS);
    const presentation = buildPresentation(files);
    // The viewer wants a container of its own; we render into our own boxes.
    const host = document.createElement('div');
    host.style.cssText = 'position:absolute;left:-99999px;top:0;width:1000px;height:1px;overflow:hidden';
    document.body.append(host);
    const viewer = new PptxViewer(host, {
      pdfjs: false,
      // Nothing leaves the laptop: don't fetch media linked from the internet.
      externalMedia: 'block',
      fontFaces: OFFICE_FONT_FACES,
    });
    viewer.load(presentation);
    return new PptxDeck(
      viewer,
      host,
      presentation.slides.map((s) => !!s.hidden),
    );
  }

  get count(): number {
    return this.viewer.slideCount;
  }

  /** Draw a slide into `container`, scaled to `width` CSS px wide. */
  render(index: number, container: HTMLElement, width: number): SlideHandle | null {
    return this.viewer.renderSlideToContainer(index, container, width / this.width);
  }

  thumbnail(index: number, container: HTMLElement, width: number, height: number): SlideHandle | null {
    return this.viewer.renderThumbnailToContainer(index, container, { width, height });
  }

  destroy(): void {
    this.viewer.destroy();
    this.host.remove();
  }
}
