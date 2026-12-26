# Figby documentation

A standalone [TanStack Start](https://tanstack.com/start/latest/docs/framework/react/guide/static-prerendering)
site for Figby 6.6.0. All 41 routes render to static HTML at build time. Search,
chapter selection, light and dark themes, and replay controls run in the browser.
No application server, account, analytics service or external media host is needed.

## Run with Docker

From the repository root, run

```sh
docker compose -f docs-site/compose.yaml up --build -d
docker compose -f docs-site/compose.yaml ps
curl -f http://127.0.0.1:4173/tutorials
```

Open [the docs](http://127.0.0.1:4173) or [start the Orbit course](http://127.0.0.1:4173/import-font).
Set `DOCS_PORT` to change the host port. Stop this service with
`docker compose -f docs-site/compose.yaml down`. The root Compose project
still runs the editor.

The build uses the repository root as context so the editor recordings in
`assets/e2e-art/timelapse/astra` are shared. The runtime is an unprivileged
Nginx container with a read-only filesystem. It serves the generated pages,
fonts, recordings and WASM binary from the same origin.

## Serve figby.clawffice.org

Deploy the Compose service on the host that will terminate HTTPS. Point the
subdomain's DNS record at that host. Forward requests at the root of the
subdomain to the loopback port. With a host-based Caddy reverse proxy the
site block is

```caddyfile
figby.clawffice.org {
    reverse_proxy 127.0.0.1:4173
}
```

For a proxy running in another container, join its Docker network and use
`docs:8080` there. Keep the existing Clawffice apex site separate. Verify
`/sitemap.xml`, a direct visit to `/import-font` and both playback modes
through the proxy. Unrecognized URLs should return 404. This project does
not create DNS records or manage TLS.

## Local edits

Use Node 24 or newer and npm. From this directory, run

```sh
npm ci
npm run dev
npm run build
npm run check
```

The production build starts a temporary loopback server for prerendering.
If a Linux build resolves localhost to different addresses, set
`NODE_OPTIONS=--dns-result-order=ipv4first` as in the Dockerfile.
The checks read the built pages and validate links, canonical paths,
replay ranges, GIFs and tool count. Edit `src/content.ts` to add a guide.
This registry supplies the sidebar, local search, previous and next links,
prerender list and sitemap. The router generates `src/routeTree.gen.ts`.

## Walkthroughs

The player loads [Ghostty Web](https://github.com/coder/ghostty-web)
only after a playback request. It replays output events from fixed-size
asciinema v3 files, including the events before the chapter boundary that
restore the terminal state. A cast download contains the complete take.
The GIF switch uses a separate loop for the current chapter. The player
also falls back to GIF if the cast or WASM cannot load.

- `recordings/font.cast`, `tools.cast` and `timeline.cast` are editor
  sessions driven by the Figby MCP client. The harbour examples reuse the
  release recordings.
- `recordings/orbit.cast` captures the Python app in a PTY. CLI examples
  combine a scripted prompt with actual Figby output. `scripts/landscape.mjs`
  draws the original half-block title animation and its SVG poster.
- The [Orbit archive](public/orbit.zip) includes the Python source, banner,
  Figmaps, baked sequences and reference files. The system font stays local.

All media needed for a normal build is checked in. To replace recordings,
work in a clean checkout and use Python 3.10+, tmux, asciinema 3, agg,
FFmpeg and the fonts used by the recording machine. The font take currently
filters for Menlo. Recording overwrites the corresponding processed assets.
Run from the repository root.

```sh
cargo build --manifest-path figby-rs/Cargo.toml
python3 -B docs-site/scripts/record.py font tools timeline
cd docs-site
node scripts/landscape.mjs
python3 -B scripts/project.py
python3 -B scripts/media.py
npm run build && npm run check
```

The project generator reuses the checked-in interface poster for the image
conversion example. Review the casts, posters and chapter boundaries after
changes to terminal layout. Test keyboard search, pause, seeking, fullscreen,
GIF switching, automatic fallback with WASM blocked and the mobile menu.
