# Figby

[![CI](https://github.com/ClawfficeOrg/figby/actions/workflows/ci.yml/badge.svg)](https://github.com/ClawfficeOrg/figby/actions)
[![Crates.io](https://img.shields.io/crates/v/figby)](https://crates.io/crates/figby)
[![License](https://img.shields.io/badge/license-BSD--3--Clause-blue.svg)](LICENSE)

In 1991, a friend’s email signature gave Glenn Chappell the idea for
**FIGlet**. With help from Ian Chai, he wrote a C program that turned
ordinary text into big letters drawn with keyboard characters. The name
stands for *Frank, Ian and Glenn’s Letters*. Frank supplied the signature.

FIGlet fonts describe each letter as a stack of text rows. The program
can move letters closer together to fill gaps (kerning) or merge their
edges (smushing). Try the same word in two fonts to see the difference.

```sh
figby "Hello"
figby -f slant "Hello"
```

Figby brings the FIGlet 2.2.5 renderer to Rust and adds an interactive
editor for drawing, layers and animation. It reads FIGfont (`.flf`) and
TOIlet (`.tlf`) files, supports UTF-8 and retains FIGlet’s command-line
options and control files. See the [original manual](figlet.6#L993),
[original C source](c-figlet/figlet.c) and [Rust implementation](figby-rs/).

## Documentation site

[Run the documentation site](docs-site/README.md) with Docker. Its
41 walkthroughs cover all 16 tools and include clickable steps, local
Nerd Font icons and GIF fallbacks. The five-part Orbit tutorial
starts with an installed font and ends with a keyboard-controlled terminal
app. [Download the project](docs-site/public/orbit.zip) to follow along.

```sh
docker compose -f docs-site/compose.yaml up --build -d
```

Open [localhost:4173](http://localhost:4173) and choose **Figby Web** to
use the full editor beside a guide. The browser reads bundled fonts from
`/fonts` and keeps your saved projects in IndexedDB for that site.

## Features

- Full FIGlet 2.2.5 CLI flag coverage (27 flags; `-F` is removed, matching C
  FIGlet; options apply in command-line order, as with C getopt — see
  [Intentional differences](#intentional-differences-from-c-figlet))
- FIGfont (`.flf`) and TOIlet (`.tlf`) font support
- Kerning and smushing (all 11 rules: H1–H6, V1–V5)
- Multi-byte input: UTF-8, DBCS, Shift-JIS, HZ
- Control files (`.flc`) with translate, freeze, ISO 2022 charset handling
- Deutsch flag character re-routing (`-D`/`-E`)
- Compressed font support (ZIP/deflate)
- UTF-8 native — no `wchar_t` hacks
- Full-screen TUI editor (`--tui`): drawing tools, layers (grouping,
  linking, mouse toolbar), palette/font editing, image import, and an
  **animation timeline** — keyframing, tweening (linear/ease-in/ease-out/
  bounce), onion skinning, animated GIF import with real per-frame timing,
  a clickable play/pause/stop/loop transport bar, and GIF/APNG/ANSI
  export.
- [Layer FX](#layer-effects-in-the-image-editor) plays saved TachyonFX presets
  and edited F9 graphs on one layer or several at once. Bake the result into
  GIF, APNG, animated ANSI or Figseq.
- `--play <file.gif>`: play an animated GIF fullscreen in the terminal, then
  exit — no TUI required. Scales to fit the terminal by default (or to
  `--play-width <N>` columns), so GIFs larger than the terminal — or larger
  than would otherwise fit the animation import size cap — still play. Honors
  the GIF's real per-frame timing. Add `--loop` to repeat until any key is
  pressed instead of playing once. See
  [docs/sonnet5-review.md](docs/sonnet5-review.md) for current known
  limitations of the animation subsystem.
- `--bake` / `.figseq`: bake a `.figmap` project into a **frame sequence** —
  one flat rasterized screen per frame with its own hold time — and play it
  back with `--play`. A `.figmap` is a project (layers, keyframes, lights,
  editable text blocks); a `.figseq` is what is left once you stop editing.
  Baking includes static lighting that `--play` on a Figmap ignores unless
  the document has light *keyframes*. It also samples visible Layer FX. A single baked frame can be roughly 10x smaller than
  the figmap it came from (a 76×26 frame: ~270 KB → ~18 KB), and a one-frame
  sequence prints through a pipe like any other figlet render. `--loop` and
  `--hold-last <SECONDS>` set the sequence's repeat and end-of-playback hold —
  by default playback ends by clearing the screen, so the last frame flashes
  past unless you ask it to stay.
  Apps can play a `.figseq` without depending on all of `figby`: the lightweight `figseq` crate
  (`figby-rs/figseq`) provides `FigSeqFile::from_json_str`, `Player` and a ratatui `Banner` widget.

## Installation

### From source (cargo)

```bash
cargo install --path figby-rs
```

### Build from git

```bash
git clone https://github.com/ClawfficeOrg/figby.git
cd figby
cargo build --manifest-path figby-rs/Cargo.toml --release
```

The binary is at `figby-rs/target/release/figby`.

### Pre-built binaries

Not yet available. Track progress via [GitHub Releases](https://github.com/ClawfficeOrg/figby/releases).

### System package managers

Not yet packaged. Package manager contributions welcome.

## Quick Start

```bash
# Run from repo root with bundled fonts
cargo run --manifest-path figby-rs/Cargo.toml -- -d fonts -f standard "Hello, world!"

# After installing: pipe input
figby -d fonts < tests/input.txt

# Pick a different font
figby -d fonts -f banner "Figby"
```

Default font directory is `/usr/share/figlet`. Use `-d <path>` or
`FIGLET_FONTDIR` to override without system install.

## TUI

Run `figby` with no arguments in a terminal (or `figby --tui`) to open the
editor.

Use **View → Cycle Controls** to switch from **Both** (default) to **Icons**,
**Labels** and back. The menu shows the current choice. It applies to the
toolbox, Tools menu, shortcut strip, drawer tabs, layer buttons, Layer FX,
script playback, Rasterize and timeline transport. The inspector shows the
focused action when you Tab through icons. Destructive confirmations keep
their wording in every mode. [Watch the three layouts](assets/e2e-art/timelapse/astra/controls.mp4).

For glyphs, select a [Nerd Font](https://www.nerdfonts.com/) in your terminal.
For plain abbreviations, set `FIGBY_ICONS=ascii` or use `icons = "ascii"`
under `[tui]` in `config.toml`. The environment variable takes priority.
Set `controls = "icons"`, `"labels"` or `"both"` in the same section for the
initial layout. A saved View choice in `control-style` beside `config.toml`
takes priority. An asterisk in the menu indicates an unsaved choice.

### Astra welcome screen

At 88 columns by 26 rows or larger, use **Tab** or **← →** to switch
between Create, Open, Import and Recent. Recent appears when you have files
to reopen. Use **↑ ↓** and **Enter**, or click a row. **Esc** dismisses the menu.

Press **W** to switch from Auto to Afterglow, Orbit, Firefly, Custom (if
available), Classic and back to Auto. Auto changes the illustration with the
tab. Figby remembers the choice in `welcome-screen` beside `config.toml`.
An asterisk means Figby could not save the choice. Smaller terminals always
use Classic.

To display your own art, bake a Figmap and place the result beside
`config.toml` as `welcome.figseq`. Restart Figby and press **W** until Custom
appears. The card supports up to 64×30 cells, 300 frames and 8 MiB. Animation
loops automatically. See the [editable harbour and recordings](assets/e2e-art/timelapse/astra/).

### Layer effects in the image editor

[Watch the 25-second walkthrough](assets/e2e-art/timelapse/astra/studio.mp4)
or [replay the terminal recording](assets/e2e-art/timelapse/astra/studio.cast).

Select a visible, unlocked layer with artwork in **Layers**. When there is
room, the checkerboard thumbnail shows that layer in isolation. Open
**Layer FX** in the strip under the document tabs. The same controls are in **Props**. Use **Tab**, **Shift+Tab**
and **Enter** or click a button. If the inspector is too short, close the
timeline or increase the terminal height.

- Choose **Sweep**, **Coalesce**, **Fade-in**, **Dissolve**, **Glitch** or
  **Pulse** to attach the effect and start a preview. **Speed** cycles through
  1×, 2× and 0.5×. **Loop** toggles repetition. **Stop** restores the view
  while keeping the effect. **Clear** removes it.
- To use a custom animation, open **F9 Graph**. Select a preset with **↑ ↓**
  or load a saved graph with **Shift+L**. Press `e` to edit and `p` for
  node properties. Press **Esc** until you return to the editor, then choose
  **Use current F9 graph**. This attaches a snapshot. Repeat after changing
  the graph.
- **Save as Figmap** preserves the effect and settings. When you reopen it,
  select the layer and press **Play**. The [harbour example](assets/e2e-art/timelapse/astra/harbour-motion.figmap)
  has an edited sweep attached to the FIGBY layer.

**Play** previews the selected layer. **Play all** (shown as **All** in
compact layouts) starts the visible effects together. Switch layers as they
run. Each layer keeps its own speed and loop setting. A finished one-shot
returns to its original pixels. Graph regions use the occupied area of the
layer, up to 65,535 cells and 128 nodes. Masks and blending apply after the
effects. Playback leaves the drawing and timeline snapshots intact.

Press **Ctrl+E**, then **T** to choose APNG, GIF or ANSI before typing the
path. For GIF and APNG, **F** changes the sampling rate and **P** previews
the result. Baking starts at time zero even when the inspector is stopped.
Without a timeline, the longest effect sets the duration. Shorter loops may
restart mid-cycle when the exported file repeats. Timeline holds are split
into samples that preserve each hold's total duration. Layer FX export
defaults to 25 fps and allows up to 1,500 frames or four million total cells,
whichever comes first. PNG and text exports stay still.

[Watch the recording](assets/e2e-art/timelapse/astra/ensemble.mp4) or open
[the three-layer animation](assets/e2e-art/timelapse/astra/harbour-ensemble.figmap).
To bake a looping terminal animation from the repository root, run

```sh
figby-rs/target/debug/figby bake assets/e2e-art/timelapse/astra/harbour-ensemble.figmap -o harbour.figseq --loop
figby-rs/target/debug/figby --play harbour.figseq
```

### Config file

`$XDG_CONFIG_HOME/figby/config.toml` (default `~/.config/figby/config.toml`).
Every key is optional, and keys the file doesn't recognise are ignored.

```toml
[cli]
font = "slant"          # default -f; command-line flags still win
output_width = 100      # default -w

[tui]
icons = "ascii"         # "nerd" (default) or "ascii"
theme = "my-theme.yaml" # YAML path, "astra" (also used when unset) or "default" for the previous palette
recent_files_max = 20
undo_limit = 200        # capped at 10000
render_mode = "fast"    # "fast" or unset (dirty-rectangle redraw)

[tui.brush]
shape = "circle"        # square, circle, spray, dither, custom
size = 3
density = 50
ch = "#"
```

## CLI Usage

```
figby [OPTIONS] [MESSAGE]
```

| Flag | Description |
|------|-------------|
| `-f <font>` | Font name (without `.flf`/`.tlf` suffix) |
| `-d <dir>` | Font directory path |
| `-k` | Kerning (default for most fonts) |
| `-s` | Smushing |
| `-S` | Force smushing |
| `-o` | No smushing (overlap only) |
| `-W` | No width handling (no smushing, no kerning) |
| `-m <mode>` | Smush mode bitmask (0–255) |
| `-c` | Center justification |
| `-l` | Left justification |
| `-r` | Right justification |
| `-x` | Default justification |
| `-L` | Left-to-right text direction |
| `-R` | Right-to-left text direction |
| `-X` | Default text direction |
| `-t` | Use terminal width for output |
| `-w <width>` | Output width (default 80) |
| `-I <code>` | Display info (0=usage, 1=version, 2=fontdir, 3=font, 4=width, 5=formats) |
| `-D` | Deutsch mode (map `[\]` to Ä/Ö/Ü, `{|}~` to ä/ö/ü/ß) |
| `-E` | Disable Deutsch mode |
| `-C <name>` | Control file (`.flc`): a bare name like `utf8` is looked up in the font directory, as in C |
| `-p` | Paragraph mode |
| `-n` | No paragraph mode |
| `-A` | Read input from stdin (positional args also work) |
| `-F` | Removed (matches C FIGlet 2.2.5) — list fonts with `figlist` |
| `-h` | Print help |
| `-V` | Print version |
| `--tui` | Launch the full-screen TUI editor (drawing, layers, animation timeline) |
| `--play <file.gif\|figmap\|figseq>` | Play an animated GIF, figmap or figseq fullscreen in the terminal, then exit |
| `--play-width <N>` | Scale playback to N columns [default: fit to terminal] |
| `--loop` | With `--play`: repeat until any key is pressed, instead of playing once. With `--bake`: mark the sequence as looping |
| `--hold-last <SECONDS>` | Keep the final frame on screen N seconds after a non-looping animation ends, instead of clearing immediately. With `--bake`: record it in the sequence |
| `--bake <file.figmap>` + `--output <file.figseq>` | Bake a project into a flat frame sequence (needs `--output`) |
| `--output <file>` / `--to-file <file>` | Write rendered text or template output to a file (atomically) instead of stdout |

### Subcommands

The extension programs also have subcommands. Each one does exactly what the
long options above do, and those options keep working:

| Subcommand | Same as |
|---|---|
| `figby play <file> [--loop] [--hold-last S] [--width N] [--inline] [--timeline] [--daemon\|--tmux [--tmux-size P]\|--detach]` | `--play`, `--play-width`, `--play-inline`, `--play-timeline`, `--play-daemon`, `--play-tmux`, `--play-tmux-size`, `--play-detach` |
| `figby bake <file.figmap> -o <file.figseq> [--loop] [--hold-last S]` | `--bake ... --output ...` |
| `figby image <file>... [-b] [--color] [--width N] ...` | `--image <file>` (once per file) |
| `figby font <name> \| --file <font.ttf> [--size P] [--charset C] [-o out.flf]` | `--create-font` / `--create-font-path`, `--font-size`, `--create-font-charset`, `--output` |
| `figby tui [--render-mode fast\|dirty]` | `--tui`, `--tui-render-mode` |

A subcommand is recognised only as the **first** argument, and never when the
binary runs as `figlet`. To render one of these five words as a banner, write
`figby -- play`, `figby -A play` or `echo play | figby`. `figby <subcommand>
--help` lists each subcommand's options.

### Examples

```bash
# Basic usage
figby -f standard "Hello"

# Smushing with a smush-friendly font
figby -f smush -s "FIGBY"

# Center-justified output at terminal width
figby -f standard -c -t "Welcome to Figby"

# Right-to-left text
figby -f standard -R "reverse"

# Pipe input
echo "Hello from pipe" | figby

# Deutsch mode
figby -D -f standard "\]

# Load font from custom directory
figby -d ~/my-fonts -f custom "Figby"

# Show version info
figby -I 1
```

## Font Directory Setup

Figby looks for fonts in the following order:

1. **`-d <path>`** flag — overrides the default search directory
2. **`FIGLET_FONTDIR`** environment variable
3. **`/usr/share/figlet`** — default system-wide path

When loading a font named `standard`, Figby searches for:
- `<fontdir>/standard.flf`
- `<fontdir>/standard.tlf`
- `./standard.flf`
- `./standard.tlf`

Each candidate is checked for ZIP magic bytes; compressed fonts are
decompressed automatically.

## Getting Fonts

Bundled fonts are in the `fonts/` directory at the repo root. Hundreds more
are available from the FIGlet font archive:

- [FIGlet font collection](http://www.figlet.org/fontdb.cgi) (official)
- [Patriotic fonts](http://patorjk.com/figlet/fonts/) (patched for modern FIGlet)
- [FIGlet font archive](https://github.com/xero/figlet-fonts) (community)

The community collection lives in the `figby-fonts` git submodule. A plain `git clone`
leaves it empty, so either initialise it first:

```bash
git submodule update --init figby-fonts
```

or let the install script do it. The script below initialises the submodule if needed, then copies into
`/usr/local/share/figlet`, which figby searches by default):

```bash
scripts/install-fonts.sh              # system-wide (uses sudo if needed)
scripts/install-fonts.sh ~/.figlet    # or anywhere; then: export FIGLET_FONTDIR=~/.figlet
```

To install fonts system-wide by hand:

```bash
sudo mkdir -p /usr/share/figlet
sudo cp path/to/fonts/*.flf /usr/share/figlet/
```

Or use `-d` per session:

```bash
figby -d /path/to/fonts -f myfont "Hello"
```

## Comparison with C FIGlet

| Feature | C FIGlet 2.2.5 | Figby (Rust) |
|---------|----------------|--------------|
| FIGfont parser | sscanf-based | Type-safe parser |
| TLF support | Via code path | Native |
| Kerning | Yes | Yes |
| Smushing (H1–H6) | Yes | Yes |
| Smushing (V1–V5) | Yes | Yes |
| Multi-byte (UTF-8) | `-C utf8` | `-C utf8` (same as C); internal encoding is Unicode |
| Multi-byte (DBCS/SJIS/HZ) | Yes | Yes |
| Control files | Yes | Yes |
| ISO 2022 | Yes | Yes |
| Deutsch mode | Yes | Yes |
| ZIP fonts | Yes | Yes (`zip` crate) |
| CLI flags | 27 flags | Coverage of every implemented flag |
| Output compatibility | Baseline | Byte-identical on the fixture suite and the live C differential (see below) |
| Memory safety | Manual | Guaranteed (Rust) |
| Error handling | Silent fallbacks | Explicit `Result` |
| Internal encoding | `wchar_t` / `inchr` | `char` (Unicode scalar) |
| Global state | 20+ globals | None (encapsulated) |

Figby's output is byte-identical to C FIGlet 2.2.5 on everything we test it
against. That comes from two sources:

- **Fixtures:** `figby-rs/tests/run_tests.rs` runs the scenarios in
  `figby-rs/tests/cparity/scenarios.tsv`. Their expected output is generated
  from C by `scripts/regenerate-expected.sh`.
- **Live differential:** `scripts/cparity-diff.sh` builds C FIGlet from
  `c-figlet/` and diffs it against Figby over every bundled font × layout
  flags, non-ASCII input, control files and option order. CI runs it as the
  `cparity` job.

There are currently no known, unintended divergences. The table in
`scenarios.tsv` has no `known-divergence` rows, and `test_cparity_table_in_sync`
fails if one is left in place after its test starts passing.

## Intentional differences from C FIGlet

Each of these is a C behaviour that loses data or is a bug, so Figby doesn't
copy it:

| Situation | C FIGlet 2.2.5 | Figby |
|---|---|---|
| `-v` | Prints the FIGlet copyright banner (same as `-I0`) | Prints `figby <version>`; use `-I0` for the banner |
| Malformed UTF-8 under `-C utf8` | Consumes the next byte as a continuation byte without checking it (`\xc3\n` → `Ê`, and the newline is lost) | Emits U+0080 (C's own "illegal character" code), then reads the next byte normally |
| Font file whose last line has no trailing newline | `myfgets` returns NULL, so the final glyph row is read as empty | Keeps the row |
| 8-bit (Latin-1) bytes inside a `.flf` | Written back out as raw bytes (not valid UTF-8) | Decoded as Latin-1 and written as UTF-8 (`Ä`, not `\xC4`) |
| No font directory installed | `standard: Unable to open font file` | Falls back to the copy of `standard` embedded in the binary |

## Project Status

Active development — a safe, idiomatic Rust FIGlet port that has grown into
a full ASCII-art TUI editor.

Run `figby -v` to check the installed release. The Cargo package version
(currently `6.8.0`, see [CHANGELOG.md](CHANGELOG.md)) is the canonical release version. `7.0.x` git tags are
milestone markers for the animation-editor line, not package versions — the
package continued on the `6.0.x` hardening line after `7.0.0-rc.1`.

- **v1** — C-to-Rust port (complete): parser, render engine, CLI, control
  files, multi-byte input, test suite. See [docs/todo-v1.md](docs/todo-v1.md).
- **v2–v5** — Polish & extensions (complete): templates, image-to-ASCII, font
  creation, and the full TUI editor (drawing tools, layers, palette editor,
  animation timeline/keyframes/GIF import-export).
- **v6** — Pre-release hardening & polish (complete): security fixes, green
  test suite, CI gate, parser hardening, architecture cleanup. See
  [docs/todo-v6.md](docs/todo-v6.md).
- **v7.0/v7.1** — Animation editor, playback & architecture (v7.0 complete,
  v7.1 active): usable animation editor, keymap/props overhaul, module
  architecture split. See [docs/todo-v7.md](docs/todo-v7.md).
- **v8** — Next backlog batch ("Part Twah"): multi-document tab strip, figmap
  file format, and smaller wins. See [docs/todo-v8.md](docs/todo-v8.md).

## Roadmap

Not yet done (tracked in [docs/todo-v6.md](docs/todo-v6.md)'s deferred
section unless noted):

- Reduced-motion (`--no-anim`) and color-depth fallback
- Panic-hook terminal restore + autosave
- Additional export formats: SVG, asciinema, sixel
- Template starter library
- Release tooling (cargo-dist / release-plz / VHS demos)
- Onboarding (`?`-help, which-key, tutorial)
- Figby → rename/de-brand (flagged as a copyrighted name in the v6 audit)

See [docs/todo.md](docs/todo.md) for the full milestone index.

## Contributing

Contributions welcome! Here's how to get started:

### Setup

```bash
git clone https://github.com/ClawfficeOrg/figby.git
cd figby
cargo build --manifest-path figby-rs/Cargo.toml -p figby
cargo test --manifest-path figby-rs/Cargo.toml -p figby
```

### Quality gates

Before committing, ensure (all from the repo root, using the crate's
`--manifest-path` — the root has no `Cargo.toml`):

```bash
# Check formatting
cargo fmt --manifest-path figby-rs/Cargo.toml -- --check

# Run linter (deny all warnings)
cargo clippy --manifest-path figby-rs/Cargo.toml --all-targets --all-features -- -D warnings

# Run tests
cargo test --manifest-path figby-rs/Cargo.toml
```

### Conventions

- **No `unwrap()` in production** — use proper error handling (`Result`, `Option`)
- **FIGfont spec compliance** is non-negotiable — test against original C output
- **UTF-8 native** — no `wchar_t` hacks
- **No global state** — all state passed explicitly as function parameters
- Tasks tracked in `docs/todo-*.md` — each task maps to a `task-X.Y.Z` branch

### Pull requests

1. Fork the repo
2. Create a feature branch off `main`
3. Implement your changes
4. Ensure `cargo fmt --manifest-path figby-rs/Cargo.toml -- --check` and
   `cargo clippy --manifest-path figby-rs/Cargo.toml --all-targets --all-features -- -D warnings` pass
5. Open a pull request

File issues at [github.com/ClawfficeOrg/figby/issues](https://github.com/ClawfficeOrg/figby/issues).

## License

New BSD License (same as FIGlet 2.2.5)
