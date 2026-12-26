"""Run from the repository root after cargo build. Capture real 6.6 editor sessions."""

from pathlib import Path
import sys, os, json, tempfile, time, re

sys.path.insert(0, str(Path("skills/figby-mcp/scripts").resolve()))
from figby_mcp import Figby

os.environ.pop("NO_COLOR", None)
dest = Path("docs-site/recordings")


def raw(s, wait=0.24):
    app.call("type_text", text=s)
    time.sleep(wait)


def key(k, wait=0.32):
    app.call("keypress", key=k)
    time.sleep(wait)


def screen(needle=""):
    r = app.call("wait_for_text", text=needle, timeout_seconds=10 if needle else 0.2)
    if needle and not r["found"]:
        raise RuntimeError(needle + "\n" + r["screen"])
    return r["screen"]


def mark(name):
    print(name, flush=True)
    marks.append((time.monotonic() - start - (0 if name == "End" else 0.15), name))


def mouse(x, y, button=0, release=False):
    return f"\x1b[<{button};{x + 1};{y + 1}" + ("m" if release else "M")


def click(x, y):
    raw(mouse(x, y, 35) + mouse(x, y) + mouse(x, y, 0, True), 0.45)


def stroke(*points):
    for i, (x, y) in enumerate(points):
        raw(mouse(X + x, Y + y, 32 if i else 0), 0.12)
    raw(mouse(X + x, Y + y, 0, True), 0.32)


def font():
    lesson("import-font", "Press N to open the system font browser.")
    key("n")
    screen("New Font from System")
    time.sleep(0.6)
    cue("Filter for Menlo and press Enter. Replace the point size with 12.")
    raw("Menlo", 0.75)
    key("Enter", 0.55)
    raw("\x7f" * 3 + "12", 0.55)
    key("Enter", 0.45)
    cue("Choose block with Right. Press Enter to generate the glyphs.")
    key("Right", 0.7)
    screen("Charset: block")
    key("Enter", 1.15)
    screen("W Preview")
    lesson(
        "banner", "In Overview, press uppercase W and clear the preview with Backspace."
    )
    raw("W", 0.55)
    raw("\x7f" * 24, 0.25)
    cue("Type ORBIT and confirm with Enter. Check the spacing in the preview.")
    for ch in "ORBIT":
        raw(ch, 0.22)
    key("Enter", 1.25)
    screen("Preview: ORBIT")
    lesson("glyphs", "Type /O to find the capital O. Press Enter to inspect the glyph.")
    raw("/O", 0.7)
    key("Enter", 1.5)
    key("Escape", 0.6)
    key("Escape", 0.35)
    cue("Press H to inspect the header. Escape returns to Overview.")
    raw("H", 1.6)
    key("Escape", 0.45)
    cue("Press S to inspect the smushing rules for adjacent letters.")
    raw("S", 2.1)
    key("Escape", 0.6)


def canvas(path):
    key("f")
    raw(path, 0.45)
    key("Enter", 0.65)
    origin("64x30")


def origin(size):
    global X, Y
    lines = screen(size).splitlines()
    Y = next(i for i, line in enumerate(lines) if "╔ " + size in line) + 1
    X = lines[Y - 1].index("╔") + 1


HARBOUR = "assets/e2e-art/timelapse/astra/harbour.figmap"
ORBIT = "docs-site/public/project/layout.figmap"


def cue(text):
    # Allow time to read each instruction even when an edit is very fast.
    if marks and marks[-1][1].startswith("step/"):
        time.sleep(max(0, 2.75 - (time.monotonic() - start - marks[-1][0])))
    mark("step/" + text)
    time.sleep(0.42)


def lesson(name, text):
    if marks:
        time.sleep(2)
    mark(name)
    cue(text)


def select(row):
    click(5, 5 + row)
    label = screen().splitlines()[5 + row].split("│")[1].strip()
    status = screen().splitlines()[-1]
    icon, name = label.split()
    assert len(icon) == 1 and ord(icon) >= 0xE000 and name in status, (label, status)


def colour(value):
    key("h", 0.45)
    raw(value, 0.75)
    key("Enter", 0.5)


def signals():
    raw("\x1bl", 0.6)
    screen("New Layer")
    key("Enter")
    key("F2")
    raw("\x7f" * 20 + "Signals", 0.65)
    key("Enter")
    screen("Signals")


def char(glyph):
    click(101, 23)
    raw(glyph)
    key("Enter")
    screen(f"Char: '{glyph}'")


def tools():
    canvas(HARBOUR)
    lesson("brush", "Add a layer with Alt+L, Enter. Press F2 to name it Signals.")
    signals()
    cue("Select Brush. Press h and enter ffdc79 for gold.")
    select(0)
    colour("ffdc79")
    cue("Drag three short rows in the upper left to build a signal.")
    for y in (1, 2, 3):
        stroke((12, y), (15, y), (19, y))

    lesson("move", "Choose Move. Check that Signals is the active layer.")
    select(1)
    cue("Drag the gold signal ten columns to the right.")
    stroke((14, 2), (16, 2), (18, 2), (20, 2), (22, 2), (24, 2))
    cue("Only the signal moves. Use Ctrl+Z to compare, then drag again.")
    key("C-z", 1)
    stroke((14, 2), (19, 2), (24, 2))

    lesson("rotate", "Choose Select and drag a box around the signal.")
    select(3)
    stroke((21, 0), (26, 2), (30, 4))
    cue("Choose Rotate and drag right for a quarter turn.")
    select(2)
    stroke((25, 2), (29, 2), (32, 2))
    cue("Press Ctrl+Z to restore the horizontal signal. Escape clears the box.")
    key("C-z", 1)
    key("Escape")

    lesson("marquee", "Choose Select. Leave one clear cell around the gold block.")
    select(3)
    cue("Drag between opposite corners, then release to set the boundary.")
    stroke((21, 0), (23, 1), (26, 2), (28, 3), (30, 4))
    cue("Switch to Move and drag inside the box. Escape clears the selection.")
    select(1)
    stroke((24, 2), (20, 2), (16, 2), (14, 2))
    key("Escape", 0.6)

    lesson("lasso", "Select Beacon and sails, then pick Lasso.")
    click(104, 15)
    screen("› Beacon and sails")
    select(4)
    cue("Hold the mouse down. Trace the mast and the outside of the hull.")
    stroke(
        (24, 16),
        (26, 18),
        (28, 20),
        (32, 23),
        (34, 24),
        (30, 27),
        (22, 27),
        (17, 25),
        (16, 23),
        (19, 21),
        (22, 18),
        (24, 16),
    )
    cue("Release near the first point to close the outline. Escape clears it.")
    time.sleep(1.65)
    key("Escape")

    lesson("circle", "Select Sun and light. Choose Circle in the toolbox.")
    click(104, 19)
    screen("› Sun and light")
    select(5)
    cue("Start at the centre of the sun. Drag outward to increase the radius.")
    stroke((41, 14), (42, 14), (43, 14), (44, 14), (45, 14), (46, 14))
    cue("Check the curved boundary at the horizon. Press Escape to clear it.")
    time.sleep(1.65)
    key("Escape")

    lesson("polygon", "Select Beacon and sails. Choose Polygon.")
    click(104, 15)
    select(6)
    cue("Click around the right sail in order, starting at the mast.")
    for p in [(24, 16), (32, 23), (29, 23), (24, 23)]:
        stroke(p)
        time.sleep(0.3)
    cue("Click the first point again to close the outline.")
    stroke((24, 16))
    time.sleep(1.65)
    key("Escape")

    lesson("fill", "Select Signals. In Brush properties, change Char to #.")
    click(104, 9)
    screen("› Signals")
    select(0)
    click(100, 5)
    char("#")
    cue("Choose Fill. Press h, enter ff718a and confirm with Enter.")
    select(7)
    colour("ff718a")
    cue("Click inside the gold block to change all connected cells.")
    stroke((15, 2))
    screen("########")

    lesson("line", "Restore the solid block in Brush properties, then choose Line.")
    select(0)
    char("█")
    select(8)
    cue("Hold the first endpoint and drag the second to preview the angle.")
    stroke((33, 3), (39, 2), (43, 1), (46, 0), (49, 1), (52, 1))
    cue("Release to commit. Draw a second rail horizontally.")
    stroke((33, 3), (38, 3), (43, 3), (48, 3), (53, 3))

    lesson("eraser", "Select Eraser. Keep the Signals layer active.")
    select(9)
    cue("Drag down through both rails to expose the sky.")
    stroke((40, 0), (40, 1), (40, 2), (40, 3), (40, 4))
    cue("Cut a second gap four columns to the right.")
    stroke((44, 0), (44, 1), (44, 2), (44, 3), (44, 4))

    lesson("eyedropper", "Choose Eyedropper. Sample the bright centre of the sun.")
    select(10)
    stroke((39, 14))
    cue("Check the foreground swatch, then switch back to Brush.")
    select(0)
    cue("Paint the sampled colour along the edge of the sail.")
    stroke((25, 19), (26, 20), (27, 21), (28, 22))
    time.sleep(2.1)


def details():
    canvas(HARBOUR)
    signals()
    lesson("spray", "Pick Spray and open Props. Press ] twice to widen the brush.")
    select(11)
    click(100, 5)
    key("]")
    key("]")
    screen("Size: 3")
    cue("Click Char and enter a dot to spray small stars.")
    char(".")
    cue("Click the minus beside Density to lower it from 35% to 20%.")
    for _ in range(15):
        raw(mouse(95, 22) + mouse(95, 22, 0, True), 0.09)
    screen("Density: 20%")
    cue("Choose a pale yellow with h, then drag short passes across the sky.")
    colour("fff4ba")
    stroke((2, 2), (4, 3), (6, 2), (8, 2), (10, 1), (13, 2))
    stroke((49, 3), (51, 2), (53, 1), (55, 2), (58, 1))

    lesson("braille", "Select Braille. Start at the end of the right trail.")
    select(15)
    cue("Press Space, Right, Space to draw the top pair of dots.")
    for k in ("Space", "Right", "Space"):
        key(k, 0.45)
    cue("Alternate Down and Space twice. Move left to add the last dot.")
    for k in ("Down", "Space", "Down", "Space", "Left", "Space"):
        key(k, 0.32)

    lesson("text", "Choose Text in the toolbox, then open the Text tab on the right.")
    select(12)
    click(105, 5)
    cue("Type OK into the sidebar. Move over the canvas to preview it.")
    key("O")
    key("K")
    screen("Text: OK")
    raw(mouse(X + 37, Y + 6, 35), 0.8)
    cue("Click in the upper right to place the block. Look for Rasterize.")
    click(X + 46, Y + 3)
    screen("Rasterize")
    raw(mouse(105, 5, 35), 1.4)
    key("Escape")
    click(96, 5)

    lesson("emitter", "Choose Emitter and click the lamp on the lighthouse.")
    select(13)
    stroke((11, 14))
    screen("Spawn Rate")
    cue("Use Down and Enter to set horizontal velocity from 1 to 8.")
    last = 0
    for idx, val, label in [
        (3, 1, "Vel X Min"),
        (4, 8, "Vel X Max"),
        (5, -6, "Vel Y Min"),
        (6, -1, "Vel Y Max"),
    ]:
        if idx == 5:
            cue("Set vertical velocity from −6 to −1 so the sparks rise.")
        raw("\x1b[B" * (idx - last) + "\r")
        raw("\x7f" * 8 + str(val) + "\r", 0.5)
        screen(f"{label}: {val}")
        last = idx
    cue("Press Escape to close the controls and watch the drift.")
    key("Escape", 1.3)

    lesson("lighting", "Pick Lighting, open Props and press uppercase G.")
    select(14)
    click(100, 5)
    key("G")
    screen("Lighting Editor")
    cue("Press uppercase P to add a point light, then + to brighten it.")
    key("P", 0.85)
    key("+", 0.6)
    screen("Point  0.90")
    cue("Use the left arrow to move the light toward the lighthouse.")
    for _ in range(7):
        raw("\x1b[D" * 3, 0.2)
    cue("Press uppercase C to compare tints on the water.")
    key("C", 1.5)
    key("C", 1.8)


def workspace():
    lesson("shortcuts", "Press F on the welcome screen to open a Figmap.")
    canvas(HARBOUR)
    for letter, title, item in [
        ("f", "File", "Save as Figmap"),
        ("l", "Layers", "New Layer"),
        ("a", "Animation", "Add Frame"),
    ]:
        cue(f"Alt+{letter.upper()} opens {title}. Find {item}, then press Escape.")
        raw("\x1b" + letter, 1.4)
        screen(item)
        key("Escape")
    cue("F9 opens the graph editor. Escape returns to the artwork.")
    key("F9", 1.3)
    screen("welcome-fade")
    key("Escape", 0.5)
    key("Escape", 0.5)
    screen("64x30")

    lesson("settings", "Open View with Alt+V. Cycle Controls shows the current layout.")
    for label, text in [
        ("Both", "Choose Cycle Controls to show just the Nerd Font icons."),
        ("Icons", "Repeat for labels only. Compare the toolbox and layer buttons."),
        (
            "Labels",
            "Cycle again to pair icons with labels. Figby remembers the choice.",
        ),
    ]:
        raw("\x1bv", 0.9)
        screen("Cycle Controls")
        assert label in screen().splitlines()[5]
        cue(text)
        click(22, 5)
        time.sleep(1.4)
    screen("Brush")

    lesson("script", "Press F6 to inspect the sample sequence and its canvas target.")
    key("F6", 1.2)
    screen("FX Script")
    cue("Ctrl+R replays the sequence. Watch the canvas above the editor.")
    key("C-r", 0.35)
    screen("ok: running")
    time.sleep(1.15)
    key("Escape")
    cue("Press F7 to run a single expression without editing the sample.")
    key("F7", 0.6)
    screen("Run effect")
    for part in ("fx::coalesce", "(800)", ".with_area(canvas)"):
        raw(part, 0.42)
    cue("Press Enter to assemble the harbour over 800 milliseconds.")
    key("Enter", 0.3)
    screen("running expression")
    time.sleep(2.3)


def create(w, h):
    global X, Y
    key("c", 0.6)
    screen("New Image")
    raw("\x7f" * 6 + str(w), 0.5)
    key("Down")
    raw("\x7f" * 6 + str(h), 0.5)
    key("Enter", 0.7)
    origin(f"{w}x{h}")


def quickstart():
    lesson("quickstart", "Press C. Enter 32 for width, Down, then 12 for height.")
    create(32, 12)
    cue("Select Brush. Press h and enter 6afae6 for a mint status light.")
    select(0)
    colour("6afae6")
    cue("Drag two short strokes to light up the top left of the panel.")
    stroke((3, 2), (5, 2), (7, 2))
    stroke((3, 3), (5, 3), (7, 3))
    cue("Open File with Alt+F and choose Save as Figmap.")
    raw("\x1bf", 0.6)
    for _ in range(4):
        key("Down", 0.23)
    key("Enter", 0.7)
    screen("Save to:")
    cue("Give the editable project a new name and confirm with Enter.")
    path = Path(tmp).resolve().relative_to(Path.cwd()) / "signal.figmap"
    raw("\x7f" * 32 + str(path), 0.9)
    key("Enter", 1.5)
    assert json.loads(path.read_text())["width"] == 32


def sunset():
    lesson("sunset", "Press C to make a 64 × 30 canvas. Use Down to change fields.")
    create(64, 30)
    cue("Pick Brush. Press h, enter 101439 and drag across the top.")
    select(0)
    colour("101439")
    stroke((0, 0), (21, 0), (44, 0), (63, 0))
    cue("Paint from dark blue to violet. Change the hex colour for each band.")
    for i, color in enumerate(
        (
            "101439",
            "242257",
            "462e70",
            "863d73",
            "df596a",
            "ff9170",
            "a74867",
            "513666",
            "24254f",
            "10142e",
        )
    ):
        if i == 5:
            cue("Add a peach horizon with ff9170. Darken the water below it.")
        raw("h" + color + "\r")
        for y in range(max(1, 3 * i), 3 * i + 3):
            stroke((0, y), (63, y))
    cue("Use Eyedropper to pick up the horizon colour, then return to Brush.")
    select(10)
    stroke((35, 16))
    select(0)
    cue("Add shorter strokes on the water for the reflection.")
    for y, a, b in [(19, 30, 49), (21, 34, 47), (23, 38, 44)]:
        stroke((a, y), (b, y))
    time.sleep(1.7)


def layers():
    lesson("layers", "Open layout.figmap. Select Banner in the Layers panel.")
    key("f")
    raw(ORBIT, 0.5)
    key("Enter", 0.75)
    screen("72x24")
    click(104, 13)
    screen("› Banner")
    cue("Click the eye under Banner to hide the word. Click again to restore it.")
    click(94, 14)
    assert "" in screen().splitlines()[14][94:]
    time.sleep(1)
    click(94, 14)
    cue("Press uppercase M to add a blank mask. It hides the lettering.")
    key("M", 1.3)
    cue("Lowercase m disables the mask. Uppercase M removes it.")
    key("m", 1.2)
    key("M", 0.75)
    screen("4 layers")
    cue("Open Layers with Alt+L. Add a layer and press F2 to rename it.")
    signals()
    screen("5 layers")
    time.sleep(1.8)


def export():
    canvas(HARBOUR.replace("harbour.", "harbour-ensemble."))
    lesson(
        "export", "With the three effects loaded, open Layer FX and choose Play all."
    )
    click(14, 3)
    click(102, 15)
    screen("Playing all layers")
    time.sleep(2.5)
    click(109, 15)
    cue("Ctrl+E opens Export. Press T to switch from PNG to APNG.")
    key("C-e", 0.85)
    screen("Format: [PNG]")
    key("T", 0.85)
    screen("Frames: [43]  Layer FX")
    cue("Check the frame count. Keep 25 fps for this 1.7 second loop.")
    time.sleep(1.7)
    cue("Enter a fresh filename. Press Enter to start the background export.")
    path = Path(tmp).resolve().relative_to(Path.cwd()) / "harbour.apng"
    raw(str(path), 1.25)
    key("Enter", 1.3)
    cue("Preview the layers again while Figby writes the animation.")
    click(102, 15)
    screen("Playing all layers")
    time.sleep(3)
    mark("End")
    deadline = time.monotonic() + 90
    while not path.is_file() and time.monotonic() < deadline:
        time.sleep(0.25)
    assert b"acTL" in path.read_bytes()[:256]


def timeline():
    lesson("composition", "Press F and open the four-layer Orbit layout.")
    key("f")
    raw(ORBIT, 0.45)
    key("Enter", 0.75)
    screen("72x24")
    cue("Click the eye under each layer to isolate the console frame.")
    for row in (10, 12, 14):
        click(94, row)
        assert "" in screen().splitlines()[row][94:]
        time.sleep(0.35)
    cue("Restore Banner, Planet and Telemetry one at a time.")
    for row in (14, 12, 10):
        click(94, row)
        time.sleep(0.45)
    lesson("orbit-motion", "Select Banner. Open Layer FX and choose Sweep.")
    click(104, 13)
    click(14, 3)
    click(97, 10)
    screen("LAYER FX   sweep")
    cue("Click Speed twice for half speed. Enable Loop.")
    click(97, 14)
    click(97, 14)
    click(111, 14)
    screen("Loop on")
    cue("Switch to Planet with the right arrow. Choose Coalesce.")
    click(117, 7)
    screen("Planet")
    click(111, 10)
    screen("LAYER FX   coalesce")
    cue("Match the speed and loop settings. Click Play all.")
    click(97, 14)
    click(97, 14)
    click(111, 14)
    click(102, 15)
    screen("Playing all layers")
    time.sleep(3.1)
    click(109, 15)

    lesson("frames", "Choose Layers, then Alt+A and Add Frame to start the timeline.")
    click(4, 3)
    raw("\x1ba", 0.85)
    screen("Add Frame")
    key("Enter", 0.8)
    cue("Press uppercase A twice for two more snapshots. Step left one frame.")
    raw("A", 0.65)
    raw("A", 0.65)
    key("Left", 0.65)
    cue("Open Props so the Layers panel releases K. Press uppercase K.")
    click(100, 5)
    raw("K", 1.1)
    screen("Keyframe Editor")
    key("Down", 0.9)
    cue("Escape returns to the timeline. Press F8 to preview the sequence.")
    key("Escape", 0.65)
    key("F8", 2.2)
    key("Escape", 0.5)


def clean(path, name):
    lines = path.read_text().splitlines()
    head = json.loads(lines[0])
    assert head["version"] == 3
    result = [{k: head[k] for k in ("version", "term")}]
    total = last = 0
    pending = ""
    chapters = iter(marks)
    chapter = next(chapters)
    marker = re.compile(r"\x1b\[\?25(?:l|h\x1b\[\d+;\d+H)")
    for line in lines[1:]:
        dt, kind, data = json.loads(line)
        total += dt
        if total >= marks[-1][0]:
            break
        if kind != "o":
            continue
        pending += data
        while m := marker.search(pending):
            frame, pending = pending[: m.end()], pending[m.end() :]
            while chapter and chapter[0] < total:
                result.append([round(chapter[0] - last, 5), "m", chapter[1]])
                last = chapter[0]
                chapter = next(chapters, None)
            result.append([round(total - last, 5), "o", frame])
            last = total
    result.append([round(marks[-1][0] - last, 5), "o", "\x1b[0m"])
    content = "\n".join(json.dumps(row, ensure_ascii=False) for row in result) + "\n"
    # The save dialog draws the checkout path. Keep cell offsets intact.
    root = str(Path.cwd())
    content = content.replace(root, "~/Figby".rjust(len(root)))
    assert str(Path.home()) not in content and "End" == chapter[1]
    (dest / (name + ".cast")).write_text(content)


takes = {
    fn.__name__: fn
    for fn in (
        font,
        tools,
        details,
        workspace,
        layers,
        quickstart,
        sunset,
        export,
        timeline,
    )
}
for name in sys.argv[1:]:
    marks = []
    with (
        tempfile.TemporaryDirectory(dir=".", prefix="demo-") as tmp,
        Figby(
            ".",
            env={
                "XDG_CONFIG_HOME": tmp,
                "COLORTERM": "truecolor",
                "FIGBY_ICONS": "nerd",
            },
        ) as app,
    ):
        cfg = Path(tmp) / "figby"
        cfg.mkdir()
        (cfg / "control-style").write_text("both")
        start = time.monotonic()
        app.call(
            "launch",
            cols=120,
            rows=44,
            keep_welcome=True,
            **(
                {}
                if os.getenv("REHEARSE")
                else {"record": f"docs-{name}-{time.time_ns()}-raw"}
            ),
        )
        takes[name]()
        if marks[-1][1] != "End":
            mark("End")
        if os.getenv("REHEARSE"):
            continue
        source = Path(app.call("record_stop", make_gif=False)["cast"])
        print(source, flush=True)
        source.with_suffix(".marks").write_text(json.dumps(marks))
        clean(source, name)
