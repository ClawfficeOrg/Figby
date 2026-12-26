# Figby implementation notes

## Browser saves

The TUI writes a temporary file and renames it over the destination.
Track both sides of the rename and persist the final names together in
one IndexedDB transaction. Report success only after that transaction
commits. Directory operations must also respect the immutable font folder.

## Docking a live Ghostty terminal

Observe the host and use `FitAddon.proposeDimensions()` when a pane changes
size. The add-on’s resize debounce can skip the last layout change when
docking twice quickly. Test a narrow side pane followed by a bottom pane
and check the canvas dimensions as well as the container.

## Recording interactive artwork

- Launch with `keep_welcome` and an isolated `XDG_CONFIG_HOME` to exercise
  scene selection without changing the user's startup preference.
- Check the actual palette colour and particle settings after simulated input.
  A field can open and close correctly while a shortcut consumes its digits.
  The emitter dialog needs arrow keys and Enter before the Layers drawer.
- A saved Figmap stores the drawing. The live F7 and particle previews in the
  Astra effects recording have to be replayed in the editor. Baking this
  single-frame project produces a still card.

## Inspector controls

Rebuild the inspector's hit rectangles each frame without resetting keyboard
focus. Enter on a focused button must run before keyboard paint. Apply the
effect to occupied cells before blending to preserve holes, masks and layers
above the target. Applying a shader to the final bounding rectangle would
also change the background.

## Animated export and button geometry

Round cumulative centisecond boundaries within each timeline hold. Rounding
each sample delay separately changes the animation length. Test Figseq cells
against live playback using a deterministic shader.

Measure terminal columns for both painting and hit testing. A Nerd Font
glyph can occupy several UTF-8 bytes in a single column. Pin the control
style in recordings that use absolute mouse positions.

## Documentation site

List every documentation route during prerendering because collapsed navigation hides links from crawlers. For a clipped asciinema replay, process earlier output events before showing the clip. Terminal redraws depend on state from previous frames.

### Rehearsing Figby lessons

Use Props before pressing K for keyframes. With Layers active, Enter can
toggle visibility instead of closing a polygon, so click the first vertex
again. Fill needs a different replacement character. Test for the new cells
after the click. Extract posters from a constant frame rate stream into a
fresh file so a final hold cannot leave the previous poster in place.

The glyph set and control captions are independent. Set both for capture,
load the web font before Ghostty opens its canvas, and supply the matching
font to agg for GIFs and video. Test the web player without local fonts.
