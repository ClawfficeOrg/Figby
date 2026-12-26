---
name: figby-mcp
description: Connect to a local Figby checkout over stdio MCP to drive its terminal editor, inspect screens, test keyboard and mouse interactions, or record Figby artwork and motion graphics as asciicasts and GIFs.
---

# Figby MCP

Use the Figby checkout containing `scripts/figby-mcp.py`. Read its `docs/recording-guide.md` for the recording workflow. Check the current source before assuming F6, F7 and F9 are available. Those controls need `figby-rs/src/tui/fx_script/`.

## Connect

Prefer attached `figby-tui-control` tools if available and the session is yours. Launch replaces that server's session. Use a separate stdio process for experiments or if another session may contain user work.

The bundled Python client manages initialization, tool listing, calls and shutdown without modifying MCP configuration. From the Figby root, set `CLIENT` to this skill's `scripts/figby_mcp.py`. Run `python3 "$CLIENT"` to see the tools and schemas. Pass `--root /path/to/Figby` for another checkout. The server needs Python 3.9+, tmux, a PTY, and `figby-rs/target/debug/figby`. Build from that root with `cargo build --manifest-path figby-rs/Cargo.toml` when needed. Use a checkout path without spaces or shell metacharacters because the server builds a shell command. Pillow enables PNGs, asciinema 3 records, and agg renders GIFs.

Keep all steps in one session. The client accepts an action array from stdin or a file.

```sh
python3 "$CLIENT" - <<'JSON'
[
  {"tool":"launch","args":{"cols":140,"rows":50}},
  {"tool":"wait_for_text","args":{"text":"Font Editor","timeout_seconds":5}},
  {"tool":"keypress","args":{"key":"C-o"}},
  {"tool":"snapshot","png":"figby-open.png"},
  {"tool":"keypress","args":{"key":"Escape"}},
  {"tool":"stop"}
]
JSON
```

Choose an unused PNG path. For branching scripts, put the client's directory on Python's module search path and use `with Figby(root) as app:` after `from figby_mcp import Figby`. Each `app.call("keypress", key="Down")` returns the decoded result. Read `app.call("wait_for_text", text="", timeout_seconds=0.2)["screen"]` for a quick text-only check. Snapshot returns PNG data in a separate MCP image block, exposed by the client as `png_base64`.

## Drive and record

- If a color take comes out monochrome, check for an inherited `NO_COLOR`. When color is wanted, run just the client under `env -u NO_COLOR COLORTERM=truecolor`. Recheck a screenshot before recording.
- Rehearse without recording first. For a welcome take, check the launch schema for `keep_welcome`. Pass `"keep_welcome":true` and omit `figmap` to leave the menu open. Older launchers send Escape about two seconds after startup.
- Inspect the current layout before clicking. Use zero-based coordinates, `down`, then `move` with the held button for a drag, then `up` with that button. For Alt+F use `{"tool":"type_text","args":{"text":"\u001bf"}}`. Wait for visible state changes before editing.
- Set a fresh `record` basename on **launch**. The server refuses an existing .cast or .gif. Keep the terminal size fixed. Use `{"sleep":1.5}` for a deliberate hold. For an animation, confirm that frames change. On newer Figby builds use the animation transport or F8 and verify playback, since Space may paint.
- End a disposable take with `{"tool":"record_stop","args":{"make_gif":false}}`, then `stop`. Save any work you intend to keep first. The server sends quit and can discard unsaved changes. The client closes the server on exit.
- Find the recorded path in the returned result under `assets/e2e-art/recordings/`. Keep the raw cast. For a quick GIF use `make_gif:true`. For a timed edit use the repository guide and render to a new name with agg. Check the first frame, transitions and ending for teardown flashes or split redraws before delivering. State whether a recording uses stock Figby or a prototype.
