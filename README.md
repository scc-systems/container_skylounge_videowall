# SkyLounge Video Wall

A static web page for the SkyLounge video wall, served at https://skylounge-videowall.scc.lancs.ac.uk: 3 × 2 panels of 16:9 (8:3 overall), driven by a controller that stretches one 1920 × 1080 input across the whole wall. That makes everything 1.5× too wide. The page squashes content horizontally by 2/3, and the wall's stretch restores the correct shape.

People bring their own laptops and open the page. The laptop page is the controller. **Open on the wall** opens a second window (`wall.html`) on the wall display and makes it full screen. Users pick a PDF, an image or video, or a shared window, and control it from the laptop. Nothing is uploaded. There is no server.

## Branding

The laptop page follows the Lancaster University internal-app style in `lu_branding.md` (copied from container_first_aid): LU red as the single accent, square corners, Roboto Slab headings (a free stand-in for the licensed Lexia), Aptos/system body text, and the SCC logo (`public/logos/scc-lancaster.svg`) top right. The licensed brand fonts are not included. The video wall's idle screen shows a clock and the site address.

## Develop

```sh
npm install
npm run dev        # http://localhost:5173
npm test           # geometry unit tests
npm run build      # typecheck + static build into dist/
```

Deploy `dist/` to any static host. The build uses relative paths, so it also works from a sub-folder.

To try the wall without a wall, click **Open on the wall** on a single screen. The wall window opens over the laptop page, squashed. Press Esc to leave full screen.

## How it works

- **Two windows.** `index.html` is the controller on the laptop. It opens `wall.html` with `window.open()` and places it on the wall with the Window Management API. Both pages are the same origin in the same browser, so the laptop drives the wall's DOM directly. Nothing goes over the network. `src/link.ts` describes the handshake. The wall re-attaches if either page reloads.
- **Full screen.** "Go full screen" asks Chromium to make the wall window full screen from a click on the laptop, using `postMessage(..., { delegate: 'fullscreen' })`. If the browser can't do that, the wall says "click anywhere here".
- **`src/show.ts`** owns what is on the wall: the content, layout, test pattern and blackout. Each output (the laptop preview and the wall window) is a `Stage`, and each Stage gets its own view of the content.
- **`src/geometry.ts`** has the wall maths. The virtual stage is `innerWidth / SQUASH` × `innerHeight`, with `SQUASH = (16/9) / (8/3)`. Everything is worked out from the viewport size, so OS display scaling does not matter.
- **`src/stage.ts`** builds the output surface in three layers:
  - `.stage` is the virtual 8:3 stage, CSS-squashed with `scaleX(SQUASH)`. It holds images, video, the screen share and the clock.
  - `.real` is unsquashed. PDF canvases go here, because pdf.js already renders them squashed.
  - `.top` is squashed. It holds the test pattern, blackout and on-screen display.

  The laptop preview uses the same surface unsquashed.
- **`src/pdf.ts`** renders each page with pdf.js straight onto a canvas at the squashed, device-pixel size, using `transform: [sx, 0, 0, sy, 0, 0]`. This samples each page once. Each window loads its own copy of the PDF (`ownerDocument`), so the fonts work in both.
- **`src/pptx.ts`, `src/pptxContent.ts`** show a .pptx directly. [`@aiden0z/pptx-renderer`](https://github.com/aiden0z/pptx-renderer) draws each slide as HTML/SVG inside the squashed stage. The renderer creates elements and registers fonts in the document of the window that loaded it, so the wall window loads its own copy (`openDeck` in `src/wall.ts`) from the same bytes. It is a separate 1.4 MB chunk, loaded only when a .pptx is opened. Hidden slides are skipped. Animations, transitions and embedded video don't play.
- **`src/officeFonts.ts`** bundles metric-compatible open fonts (Carlito for Calibri, Caladea for Cambria, Arimo for Arial, Tinos for Times New Roman, Cousine for Courier New), so text wraps as in PowerPoint. The real font is used if installed. Fonts a deck uses that we can't match (for example Aptos) are reported on the laptop page.
- **`src/notes.ts`** reads speaker notes and the fonts used from a .pptx (unzipped with `fflate`, XML only, never the media). Notes are matched to slides or to a PDF's pages, skipping hidden slides like PowerPoint's PDF export does. They only show on the laptop.
- **PDF + .pptx together:** the PDF goes on the wall (it is exactly what PowerPoint drew) and the notes come from the .pptx.
- **`lab/pptx.html`** (dev server only) compares the renderer with a PDF export, slide by slide.
- **`src/crop.ts`** crops a screen share to the slide, removing the black bars PowerPoint adds around an 8:3 slide on a 16:9 screen.
- **`src/media.ts`** handles images, video and `getDisplayMedia()` screen share. For video, the wall's `<video>` plays with sound and the preview is a muted mirror. If the wall closes, the preview takes over where it was.
- **`src/osd.ts`** draws the VLC-style on-screen display: the play/pause symbol on a see-through circle, the seek bar and the volume.

## PowerPoint template

`public/videowall-8x3-template.pptx` is generated by `scripts/make_template.py`. It is 40.64 × 15.24 cm, with bezel guides and a guide slide.

```sh
python3 -m venv .venv && .venv/bin/pip install python-pptx
.venv/bin/python scripts/make_template.py
```

User help is in `help.html`.

## Container

The `Dockerfile` builds the site with Node and serves `dist/` with nginx on port 8080. It runs on a read-only root filesystem with a tmpfs on `/tmp`:

```sh
docker build -t skylounge_videowall .
docker run --rm --read-only --tmpfs /tmp -p 8080:8080 skylounge_videowall
```

## Release process

`.github/workflows/build.yml` tests, builds for amd64 and arm64, and pushes to `$DOCKER_REGISTRY/skylounge_videowall`. It needs the `DOCKER_REGISTRY`, `DOCKER_USERNAME` and `DOCKER_PASSWORD` repository secrets.

| Event | Tags |
|---|---|
| Pull request | `pr-<num>`, `pr-<num>-<sha>` |
| Push to `main` | `main-<sha>` |
| Tag `vX.Y.Z` | `X.Y.Z`, `X.Y`, `X`, `latest` |
| Tag like `v1.2.3-rc1` | that version only |

Merging to `main` is not a release. To release, tag and push:

```sh
git tag v1.0.0
git push origin v1.0.0
```

Point watchtower at the major tag (`:1`) so production picks up minor and patch releases automatically.

## Dependency updates

Dependabot (`.github/dependabot.yaml`) opens PRs for the base images, npm packages and GitHub Actions. The base images follow a moving tag (`node:lts-alpine`, `nginx:stable-alpine-slim`) pinned by digest, so a republished tag arrives as a digest bump.

`.github/workflows/dependabot-automerge.yaml` handles each Dependabot PR without anyone looking at it:

1. Runs the tests, builds the image and checks nginx serves the site.
2. Squash-merges the PR.
3. If anything outside `.github/` changed, tags the next patch version (`v1.0.3` → `v1.0.4`) and starts `build.yml` for that tag, so watchtower deploys it.

If the checks fail, the PR stays open and is assigned to the maintainer (`MAINTAINER` in the workflow) with a link to the failed run. If a release build fails, an issue is opened and assigned to them.

The page header shows the version (from `git describe --tags`) and, on hover, the commit.
