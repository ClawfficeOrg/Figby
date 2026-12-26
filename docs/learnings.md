# Figby implementation notes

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
