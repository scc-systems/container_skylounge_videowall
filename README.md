# SkyLounge Video Wall

A static web page at https://skylounge-videowall.scc.lancs.ac.uk for the SkyLounge video wall.

The wall has 3 × 2 panels of 16:9, so it is 8:3 overall. Its controller stretches one 1920 × 1080 input across all six panels, which makes everything 1.5 times too wide. The page squashes content to 2/3 of its width, and the wall's stretch puts the shape right again.

People open the page on their own laptop, plug into the wall and click **Open video wall**. The laptop page controls a second window on the wall. It shows PDFs, PowerPoint files, images, video and shared windows, with speaker notes on the laptop. Files stay in the browser. Nothing is uploaded and there is no back end.

User help is in `help.html`. Notes for developers and AI agents are in `AGENTS.md`.

The code is free software under the [GNU Affero General Public License v3.0 or later](LICENSE). The university logos and `lu_branding.md` are not covered: see [`NOTICE`](NOTICE).

## Develop

```sh
npm install
npm run dev     # http://localhost:5173
npm test        # Vitest
npm run build   # type check, then a static build into dist/
```

You don't need a wall to try it. Click **Open video wall** on one screen and the wall window opens over the laptop page, squashed. Press Esc to leave full screen.

The build uses relative paths, so `dist/` works from any static host or sub-folder.

## Container

The `Dockerfile` builds the site and serves `dist/` with nginx on port 8080. The container runs with a read-only root filesystem and a tmpfs on `/tmp`.

```sh
docker build -t skylounge_videowall .
docker run --rm --read-only --tmpfs /tmp -p 8080:8080 skylounge_videowall
```

## Releases

`.github/workflows/build.yml` runs the tests, builds the image for amd64 and arm64, and pushes it to `$DOCKER_REGISTRY/skylounge_videowall`. It needs the `DOCKER_REGISTRY`, `DOCKER_USERNAME` and `DOCKER_PASSWORD` repository secrets.

| Event | Image tags |
|---|---|
| Pull request | `pr-<num>`, `pr-<num>-<sha>` |
| Push to `main` | `main-<sha>` |
| Tag `vX.Y.Z` | `X.Y.Z`, `X.Y`, `X`, `latest` |
| Tag with a suffix, such as `v1.2.3-rc1` | that version only |

A merge to `main` is not a release. To release, push a tag:

```sh
git tag v1.0.6
git push origin v1.0.6
```

Production runs Watchtower on the major tag (`:1`), so it picks up each minor and patch release.

Dependabot opens PRs for npm packages, base images and GitHub Actions. `dependabot-automerge.yaml` tests each one, merges it, and tags the next patch release if anything outside `.github/` changed. A failed check assigns the PR to the maintainer. A failed release build opens an issue.

## PowerPoint template

`public/videowall-8x3-template.pptx` comes from `scripts/make_template.py`:

```sh
python3 -m venv .venv && .venv/bin/pip install python-pptx
.venv/bin/python scripts/make_template.py
```

## Printed notices

`print/` holds a 150 × 150 mm notice and a 50 × 25 mm label for the room. The HTML sources are in `print/src/`. They use the licensed Lexia and Effra fonts, which are not in this repository. To rebuild the PDFs, put `lexia-700-normal.woff2`, `effra-400-normal.woff2` and `effra-700-normal.woff2` in `print/src/fonts/`, then:

```sh
python3 -m http.server 4400 --bind 127.0.0.1 &
chrome="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
"$chrome" --headless=new --no-pdf-header-footer \
  --print-to-pdf=print/videowall-notice-150mm.pdf http://127.0.0.1:4400/print/src/notice.html
"$chrome" --headless=new --no-pdf-header-footer \
  --print-to-pdf=print/videowall-label-50x25mm.pdf http://127.0.0.1:4400/print/src/label.html
```
