# Figby development notes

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
