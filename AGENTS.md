# Notes for agents

Read `README.md` first. This file holds what the README leaves out: how the code fits together, the traps we have already hit, and house style.

## Commands

```sh
npm run dev        # Vite dev server on :5173
npm test           # Vitest (geometry, crop, notes)
npm run typecheck
npm run build      # type check, then build into dist/
```

Run `npm test` and `npm run build` before each commit.

## Pages

- `index.html` + `src/main.ts`: the controller on the laptop. It holds the queue, the preview, the player, the speaker notes and the settings.
- `wall.html` + `src/wall.ts`: the window on the wall.
- `help.html` + `src/help.ts`: user help. It shares the theme (`theme.ts`) and footer (`footer.ts`) with the controller.
- `lab/pptx.html`: a dev-only page that compares pptx-renderer output with a PDF export.

## How it fits together

- **Two windows, one DOM.** The controller opens `wall.html` with `window.open()`. The wall calls `opener.__skyloungeAttach(window)` (`src/link.ts`), and from then on the controller drives the wall's DOM directly. Nothing goes over the network. Either page can reload, and the wall attaches again.
- **Placement.** `src/screens.ts` uses the Window Management API to put the wall window on the wall display. A click on the laptop makes it full screen through `postMessage(..., { delegate: 'fullscreen' })`. Window mode is the fallback for macOS, where a full-screen window moves to its own Space.
- **Squash maths** (`src/geometry.ts`). `SQUASH = (16/9) / (8/3)`. The virtual stage is `innerWidth / SQUASH` × `innerHeight`. All sizes come from the viewport, so OS display scaling does not matter.
- **Surface** (`src/stage.ts`). Each output has three layers:
  - `.stage` is the 8:3 virtual stage, squashed with `scaleX`. It holds images, video, screen share and the clock.
  - `.real` is not squashed. PDF canvases go here, because pdf.js already draws them squashed.
  - `.top` is squashed. It holds the test pattern, black screen and on-screen display.

  The laptop preview uses the same surface with no squash.
- **Content model** (`src/show.ts`). `Show` owns what is on the wall. Each item in the queue is a `Content`, and each `Stage` gets its own `View` of it. Queue items keep their state, and `deactivate()` pauses video.
- **PDF** (`src/pdf.ts`). pdf.js draws each page once, straight at the squashed device-pixel size, with `transform: [sx, 0, 0, sy, 0, 0]`.
- **PowerPoint** (`src/pptx.ts`, `src/pptxContent.ts`). `@aiden0z/pptx-renderer` draws each slide as HTML and SVG. It is a separate 1.4 MB chunk. Animations, transitions and embedded video don't play.
- **Fonts** (`src/officeFonts.ts`). Carlito, Caladea, Arimo, Tinos and Cousine stand in for the Office fonts, with `local()` first. Missing fonts are found by measuring text on a canvas and listed on the laptop.
- **Speaker notes** (`src/notes.ts`). The code reads them from the .pptx XML with fflate and matches them to slides or PDF pages. It skips hidden slides, as PowerPoint's PDF export does. A PDF plus its .pptx gives the PDF on the wall and the notes from the .pptx.
- **Media** (`src/media.ts`). The wall's `<video>` plays with sound and the preview is a muted mirror. `src/crop.ts` crops a screen share to the slide.
- **On-screen display** (`src/osd.ts`). VLC-style play and pause, seek bar and volume.

## Traps

- **Every window needs its own copy.** Create elements with `stage.doc`, not `document`. pdf.js and pptx-renderer register fonts in the document that loaded them. So the wall loads its own renderer (`openDeck` in `src/wall.ts`) and its own PDF.
- **`instanceof` fails across windows.** An element from the wall window is not an `Element` of the controller. Use duck typing (`'closest' in t`).
- **Inline SVG `<style>` styles the whole page.** `src/testpattern.ts` sets styles as attributes for this reason. A `.left` rule in it once restyled `section.left`.
- **Text autosizing.** Keep `text-size-adjust: 100%` in every page's CSS, or Chrome enlarges paragraphs.
- **Video hand-off.** When the wall closes, the preview takes over the video. The `handingOff` flag stops `durationchange` resetting the position to 0.
- **Thumbnails.** Scope canvas CSS rules tightly (`#filmstrip > button > canvas`), or they shrink the chart canvases inside slides.
- **Tests use jsdom, not happy-dom.** happy-dom drops `r:id` attributes and lacks `getElementsByTagNameNS`. In the XML code, match elements by `localName`.
- **zsh.** `$IMG:latest` is a modifier in zsh. Write `${IMG}:latest`.
- **Registry.** The registry has deletes turned off, so the API can't remove an image pushed under a wrong name.

## Rules

- Never commit the licensed Lancaster fonts (Lexia, Effra, Aktiv). The web pages use Roboto Slab for headings in place of Lexia. `print/src/fonts/` is gitignored.
- Branding follows `lu_branding.md`: LU red as the only accent, square corners, the SCC logo, the white logo in dark mode. Every colour is a CSS token with light and dark values.
- After you change `scripts/make_template.py`, run it and commit the new `public/videowall-8x3-template.pptx`.
- Pin new dependencies to a version that is at least two weeks old.
- Keep `help.html`, the controller text and the template guide slide saying the same things in the same words.

## Writing style

All user text, docs and comments use British English (colour, centre, organise, licence as a noun).

Write plainly and briefly, the way a person would. Avoid AI-sounding phrases, sales words and filler.

- Say "content" for what people show, not "slides".
- Say "video wall" or "the wall" for the display, and "laptop" for the controller.
- Buttons and headings use sentence case.
- Don't use arrow glyphs in prose.
- Dialogs use plain titles and an **OK** button.
