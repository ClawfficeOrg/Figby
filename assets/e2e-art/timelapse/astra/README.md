# Astra · Harbour

These are terminal sessions recorded with asciinema 3. Figby's MCP server
sends keyboard and mouse input to the debug build under tmux. The chapter
markers follow the input steps. The exports group terminal redraws and trim
the quit sequence.

| Take | What happens | Replay |
| --- | --- | --- |
| Build | Start at 64×30, paint the sky and water, add the sunset, cliffs, lighthouse, sails, stars and lettering, then save six editable layers. | [Cast](build.cast) · [Video](build.mp4) |
| Effects | Reopen the drawing, run Coalesce with F7, add a gold particle emitter to the lighthouse, set its velocity and run a sweep. | [Cast](effects.cast) · [Video](effects.mp4) |
| Tour | Switch tabs, pin scenes, show the custom harbour and Classic, then return to Auto. | [Cast](tour.cast) · [Video](tour.mp4) |
| Studio | Edit a sweep in F9 and save the graph on the FIGBY layer. | [Cast](studio.cast) · [Video](studio.mp4) |
| Ensemble | Layer a looping star effect and a slow beacon fade over the saved sweep, play all three and export an APNG. | [Cast](ensemble.cast) · [Video](ensemble.mp4) |
| Controls | Switch between icons, labels and both during playback. | [Cast](controls.cast) · [Video](controls.mp4) |

## Replay the saved layer effect

Press **F** on the welcome screen to open
[harbour-motion.figmap](harbour-motion.figmap). Select **FIGBY** in the
layer list and choose **Layer FX → Play**
to replay the magenta sweep. It runs for 850 ms at normal speed. The saved
half-speed setting makes each pass last 1.7 seconds.

Open [harbour-ensemble.figmap](harbour-ensemble.figmap) and choose **Layer FX
→ Play all** to see all three effects. [The APNG](harbour-ensemble.apng)
contains 43 frames covering 1.7 seconds at 1024×960. The cast ends while the
background encoder finishes. The recording driver waits for the saved file.

## Source artwork

Open [harbour.figmap](harbour.figmap) with **F** on the welcome screen.
The [custom card](welcome.figseq) is a single frame baked from that drawing.
The effects take previews live effects. The three built-in scenes and menu
interactions run in Rust.

## Try the custom scene

From the repository root, launch with a temporary configuration and press
**W** four times. Use a true-colour terminal at least 88×26, ideally 144×40.

```sh
cargo build --manifest-path figby-rs/Cargo.toml
demo=$(mktemp -d)
mkdir -p "$demo/figby"
cp assets/e2e-art/timelapse/astra/welcome.figseq "$demo/figby/"
XDG_CONFIG_HOME="$demo" figby-rs/target/debug/figby --tui
```

## Re-record

Use Python 3.10+, tmux and asciinema 3. The renderer uses agg, ShureTechMono Nerd Font Mono and
FFmpeg. Keep the working directory at the repository root. The following
creates a separate drawing and records all six takes.

```sh
driver=assets/e2e-art/timelapse/astra
export ASTRA_DIR=$(mktemp -d "$PWD/astra-take.XXXXXX")
python3 -B "$driver/record.py" build effects tour studio ensemble controls
```

The studio take reads the drawing created by the build take. It saves a
separate `harbour-motion.figmap` beside the drawing and refuses to overwrite
an existing copy. Ensemble reads the studio project and saves a separate
Figmap and APNG. Controls reads the ensemble project. Use a Nerd Font to replay the casts in a local terminal. The docs player bundles the icons.

Each take prints the raw cast path. Keep the sibling `.marks` file with it.
To export one take, set `raw` to the printed path and run
`python3 "$driver/render.py" "$raw" "$ASTRA_DIR/build"` with a fresh output
name for each cast. To replay a checked-in take directly, run
`asciinema play "$driver/build.cast"`.
