FROM rust:1.97.1-bookworm AS web
WORKDIR /repo
RUN rustup target add wasm32-unknown-unknown && cargo install --locked --version 0.2.127 wasm-bindgen-cli
RUN rustup target add wasm32-wasip1
COPY figby-rs/ figby-rs/
COPY docs-site/scripts/build-web.sh docs-site/scripts/
RUN sh docs-site/scripts/build-web.sh

FROM node:24-bookworm-slim AS build
WORKDIR /repo/docs-site
COPY docs-site/package*.json ./
RUN npm ci --no-audit --no-fund
COPY docs-site/ ./
COPY fonts/*.flf ../fonts/
COPY figby-rs/tests/fixtures/ ../figby-rs/tests/fixtures/
COPY --from=web /repo/docs-site/src/generated/ src/generated/
COPY assets/e2e-art/timelapse/astra/ ../assets/e2e-art/timelapse/astra/
RUN NODE_OPTIONS=--dns-result-order=ipv4first npm run build:site && npm run check

FROM nginxinc/nginx-unprivileged:alpine
COPY docs-site/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/docs-site/dist/client/ /usr/share/nginx/html/
EXPOSE 8080
HEALTHCHECK --interval=20s --timeout=4s --start-period=3s CMD wget -q -O /dev/null http://127.0.0.1:8080/ || exit 1
