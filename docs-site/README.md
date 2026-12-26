# Figby documentation

A standalone [TanStack Start](https://tanstack.com/start/latest/docs/framework/react/guide/static-prerendering)
site for Figby 6.7.0. All 41 routes render to static HTML at build time. Search,
chapter selection, light and dark themes, and replay controls run in the browser.
No application server, account, analytics service or external media host is needed.

## Try Figby Web beside a guide

Choose **Figby Web** in the header. On narrow screens use the terminal icon.
The four pane buttons move the app to the left, right, top or bottom. Drag
the divider or focus it and use the arrow keys. Double-click to reset the
split. You can change guides or play a recording while editing. Closing the
pane or reloading the page clears the session.

Type in the terminal or use the text field on a touchscreen. Up and Down
select the standard, banner and big fonts. Left and Right move the cursor.
Use **Clear** to start over or **Copy banner** to copy the complete output,
even when a narrow pane clips the preview.

The browser runs Figby’s Rust banner editor and Ghostty locally. The
terminal accepts editor input only. System font import, drawing tools and
layer animation require the native Figby TUI.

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

Docker includes the Rust build stage. For a local build use Node 24 or newer,
npm and the repository Rust toolchain. From this directory, run

```sh
rustup target add wasm32-unknown-unknown
cargo install --locked --version 0.2.127 --root ../figby-rs/target/web-tools wasm-bindgen-cli
npm ci
npm run dev
npm run build
npm run check
```

Both dev and build compile the Rust library and generate browser bindings in
`src/generated/`. Rerun `npm run web` after Rust edits. Keep the CLI version
in sync with `wasm-bindgen` in `figby-rs/Cargo.lock` and the Dockerfile.
The production build starts a temporary loopback server for prerendering.
If a Linux build resolves localhost to different addresses, set
`NODE_OPTIONS=--dns-result-order=ipv4first` as in the Dockerfile.
The checks read the built pages and validate links, canonical paths,
replay ranges, step order, GIFs and coverage of all 16 tools. Edit `src/content.ts` to add a guide.
This registry supplies the sidebar, local search, previous and next links,
prerender list and sitemap. The router generates `src/routeTree.gen.ts`.

## Walkthroughs

Each of the 41 pages includes a walkthrough. On the introduction page,
scroll past the landscape to **Your first banner**. In Terminal mode,
expand the instruction under the player and choose a timestamp to play
from that step. GIF mode shows the instructions as a numbered list.

The player loads [Ghostty Web](https://github.com/coder/ghostty-web)
only after a playback request. It replays output events from fixed-size
asciinema v3 files, including the events before the chapter boundary that
restore the terminal state. A cast download contains the complete take.
The GIF switch uses a separate loop for the current chapter. The player
also falls back to GIF if the cast or WASM cannot load.

The editor takes use the local Figby binary with keyboard and mouse input
from the repository MCP client. Each session has its own temporary settings.
The scripts verify editor state during capture and check the saved Figmap
and animated PNG before removing the temporary outputs.

| Recording under `recordings/` | Walkthroughs |
| --- | --- |
| `quickstart.cast`, `sunset.cast`, `layers.cast` | Save a status light, paint a sunset and mask the Orbit banner |
| `tools.cast` | Brush through Eyedropper, including all four selection tools |
| `details.cast` | Spray, Braille, Text, Emitter and Lighting |
| `workspace.cast`, `export.cast` | Menus, control layouts, F6 and F7, multilayer APNG export |
| `font.cast`, `timeline.cast` | Import a system font, preview ORBIT, inspect glyphs, arrange layers and animate the console |
| `cli.cast`, `orbit.cast` | A shell running Figby and the Python console in separate PTYs |

The welcome tour, layer effects, graph, particles and gallery use the
[Figby harbour recordings](../assets/e2e-art/timelapse/astra/README.md).
The opening landscape
comes from `scripts/landscape.mjs`. The [Orbit archive](public/orbit.zip)
includes source, banner, Figmaps, sequences and reference files. The system
font stays local.

Editor recordings use Nerd Font icons with labels. The configuration lesson
cycles through all three modes. The player loads a local 14 KB subset of
ShureTechMono Nerd Font Mono before drawing the terminal. The [font license](public/fonts/LICENSE.txt)
ships with the site. To refresh the subset after changing the editor icon map,
run the following from `docs-site` with Python FontTools installed.

```sh
python3 scripts/icons.py /path/to/ShureTechMonoNerdFontMono-Regular.ttf
```

All media needed for a normal build is checked in. To replace recordings,
work in a clean checkout and use Python 3.10+, tmux, asciinema 3, agg,
FFmpeg, ShureTechMono Nerd Font Mono and Menlo. The font take currently
filters for Menlo. Recording overwrites the corresponding processed assets.
Run from the repository root.

```sh
cargo build --manifest-path figby-rs/Cargo.toml
python3 -B docs-site/scripts/record.py quickstart sunset layers tools details
python3 -B docs-site/scripts/record.py font timeline workspace export
cd docs-site
node scripts/landscape.mjs
python3 -B scripts/project.py
python3 -B scripts/media.py
npm run build && npm run check
```

For a single take, run `REHEARSE=1 python3 -B docs-site/scripts/record.py tools`
to check the workflow without replacing any media. Then omit `REHEARSE=1`
and run `python3 -B scripts/media.py tools` inside `docs-site`. Repeat for
`details` to cover the last five tools. Raw takes stay under the ignored
`assets/e2e-art/recordings/` directory. Page markers in the processed casts
start chapters. Markers prefixed with `step/` are instructions within them.
The media script derives the player timings and posters from those events.

The project generator reuses the checked-in interface poster for the image
conversion example. Review the casts, posters and chapter boundaries after
changes to terminal layout. Test keyboard search, pause, seeking, fullscreen,
GIF switching, automatic fallback with WASM blocked and the mobile menu.
