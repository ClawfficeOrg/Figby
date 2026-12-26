FROM node:24-bookworm-slim AS build
WORKDIR /repo/docs-site
COPY docs-site/package*.json ./
RUN npm ci --no-audit --no-fund
COPY docs-site/ ./
COPY assets/e2e-art/timelapse/astra/ ../assets/e2e-art/timelapse/astra/
RUN NODE_OPTIONS=--dns-result-order=ipv4first npm run build && npm run check

FROM nginxinc/nginx-unprivileged:alpine
COPY docs-site/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/docs-site/dist/client/ /usr/share/nginx/html/
EXPOSE 8080
HEALTHCHECK --interval=20s --timeout=4s --start-period=3s CMD wget -q -O /dev/null http://127.0.0.1:8080/ || exit 1
