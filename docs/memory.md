# Figby development notes

## Figby Web in the manual

The root route owns the split workspace so navigation between the landing
page and article routes keeps the same Ghostty instance. The docs compile the full
editor for wasm32-wasip1 and the banner editor for wasm32-unknown-unknown.
The TUI worker exposes a virtual root backed by IndexedDB and a read-only
`/fonts` directory. The walkthrough players remain read-only.

## Astra welcome screens

The welcome menu uses the existing welcome actions for keyboard and mouse input.
Astra keeps its scene selection in the Figby config directory. Classic also
handles terminals smaller than 88×26. The custom card loads a local
`welcome.figseq` at startup.

[The recording project](../assets/e2e-art/timelapse/astra/) includes the
editable harbour, its baked frame, and the MCP inputs for each take.

## Image editor motion

A layer keeps its optional effect settings in the Figmap. The image editor
owns the temporary preview. Only explicit playback or an edit starts it.
F9 snapshots remain independent of the graph editor's working copy.

## Multilayer playback and control styles

Layer FX uses a shared clock for visible tracks. Timeline playback and
animated export sample the same tracks. Source indices map subdivision
frames back to their original timeline poses. The ensemble and controls
takes in `assets/e2e-art/timelapse/astra` exercise the editor via MCP.

The View menu remembers the control style beside the config file. The icon
set determines the glyphs independently of caption style.

## Documentation site

The docs-site directory owns the TanStack Start guide registry, player and Docker deployment. Its Compose project serves localhost port 4173 separately from the root editor container. The Orbit course uses a 72 × 24 console and four editable layers.

### Recorded walkthroughs

All 41 documentation pages have distinct walkthroughs. The player reads
175 timed instructions from the generated clip index. The two harbour tool
takes are `tools` and `details`. See [the recording instructions](../docs-site/README.md#walkthroughs)
for rehearsal, capture, rendering and verification.

The 6.6.1 walkthroughs use Nerd Font icons with labels, including the shared
Astra videos. The player uses the checked-in icon subset from the Figby map.
