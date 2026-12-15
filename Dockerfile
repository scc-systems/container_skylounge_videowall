# syntax=docker/dockerfile:1.7

# ---- Stage 1: build the static site ------------------------------------
# Node only lives in this stage. Pinned to $BUILDPLATFORM so multi-arch
# builds don't run the build under QEMU emulation; the output is plain
# HTML/JS/CSS, so it's the same for every target platform.
FROM --platform=$BUILDPLATFORM node:lts-alpine@sha256:86e5f875d14818ce8131f24a3e8936c20694140045b8f03b645e60534852424e AS build
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
# VERSION and COMMIT are shown on the page; .git isn't in the build context.
ARG VERSION=dev
ARG COMMIT=dev
RUN VERSION=${VERSION} COMMIT=${COMMIT} npm run build

# ---- Stage 2: serve it -------------------------------------------------
# Official nginx image. deploy/nginx.conf replaces the default site and
# listens on 8080; deploy/nginx-main.conf moves the pid file and temp
# directories to /tmp so it runs on a read-only root filesystem.
# Base images follow a moving tag pinned by digest; Dependabot bumps the
# digest when the tag is republished (see .github/dependabot.yaml).
FROM nginx:stable-alpine-slim@sha256:2192246648c6f5e77d39051cc572201eca0eb006a4bad0347eeab4768415b682 AS runtime
COPY deploy/nginx-main.conf /etc/nginx/nginx.conf
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /src/dist /usr/share/nginx/html
EXPOSE 8080
