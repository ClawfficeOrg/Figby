"""Record the drawing and welcome switcher in the real Figby binary, from the repo root."""

import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

sys.path.insert(0, str(Path("skills/figby-mcp/scripts").resolve()))
from figby_mcp import Figby

os.environ.pop("NO_COLOR", None)


def launch(app, record=None):
    args = {
        "cols": 120 if build else 144,
        "rows": {"build": 44, "effects": 50, "studio": 50, "ensemble": 50, "controls": 50, "tour": 40}[mode],
        "keep_welcome": True,
    }
    if record:
        args["record"] = record
    app.call("launch", **args)


def raw(s, pause=0.055):
    app.call("type_text", text=s)
    time.sleep(pause)


def key(k):
    app.call("keypress", key=k)


def screen():
    return app.call("wait_for_text", text="", timeout_seconds=0.2)["screen"]


def check(s):
    r = app.call("wait_for_text", text=s, timeout_seconds=2.0)
    if not r["found"]:
        raise RuntimeError(s + "\n" + r["screen"])


def mouse(x, y, n=0, end="M"):
    return f"\x1b[<{n};{x + 1};{y + 1}{end}"


def image():
    key("c")
    check("New Image")
    raw("\x7f" * 6 + "64")
    key("Down")
    raw("\x7f" * 6 + "30")
    key("Enter")
    time.sleep(0.3)


def layer(name):
    mark(name)
    raw("\x1bl", 0.18)
    check("New Layer")
    key("Enter")
    key("F2")
    raw("\x7f" * 20 + name)
    key("Enter")
    check(name)
    time.sleep(0.25)


def paint(color, *runs, delay=0.055):
    """One foreground selection followed by horizontal brush strokes (y, x, end)."""
    raw("h" + color + "\r", 0.08)
    for y, x, end in runs:
        assert 0 <= x <= end < 64 and 0 <= y < 30
        stroke = mouse(X + x, Y + y)
        if end != x:
            stroke += mouse(X + end, Y + y, 32)
        raw(stroke + mouse(X + end, Y + y, 0, "m"), delay)


def draw():
    global X, Y
    mark("New 64 x 30 canvas")
    image()
    check("64x30")
    lines = screen().splitlines()
    Y = next(i for i, line in enumerate(lines) if "╔ 64x30" in line) + 1
    X = lines[Y - 1].index("╔") + 1
    mark("Sky and sea")
    sky = """101439 161a46 1c1e50 242257 302761 422d69 533471 6b3872
    863d73 a64572 c64e70 df596a f66e65 ff8765 ffa764 ffc378 ffd287 f89c68
    a74867 713c6a 513666 3b305e 302956 24254f 1d2049 191d41 151a3a
    111737 10142e 0c1129"""
    for y, color in enumerate(sky.split()):
        paint(color, (y, 0, 63), delay=0.11)
    paint("eb736e", (11, 0, 12), (11, 17, 21), (12, 5, 15), (12, 55, 63), (13, 56, 60))
    paint("ffa878", (14, 0, 18), (13, 30, 37), (13, 47, 54), (15, 53, 63))
    layer("Sun and light")
    for y, (radius, color) in enumerate(
        zip(
            [4, 7, 8, 9, 9, 9, 8, 6, 4],
            [
                "fffcca",
                "fff7b6",
                "fff3a5",
                "ffee99",
                "ffe08a",
                "ffd07a",
                "ffc16d",
                "ffad5f",
                "ff9260",
            ],
        ),
        10,
    ):
        paint(color, (y, 41 - radius, 41 + radius), delay=0.1)
    paint("ff9767", (13, 25, 36), (14, 46, 55), (16, 30, 39), (17, 45, 52))
    paint(
        "d35b6e",
        (19, 29, 48),
        (20, 35, 51),
        (21, 32, 44),
        (22, 38, 47),
        (23, 34, 42),
        (25, 39, 47),
        (26, 36, 39),
        (28, 32, 40),
    )
    paint(
        "ff9564",
        (18, 32, 49),
        (19, 33, 44),
        (20, 39, 47),
        (21, 34, 43),
        (22, 39, 45),
        (23, 37, 40),
        (24, 40, 45),
        (26, 40, 42),
        (28, 38, 39),
    )
    paint(
        "ffdc80",
        (18, 35, 44),
        (19, 38, 46),
        (20, 36, 42),
        (21, 39, 42),
        (23, 42, 44),
        (25, 40, 41),
    )
    layer("Headlands")
    for color, left, right in [
        ("713257", [2, 6, 8, 16, 23, 26], [62, 59, 57, 55, 51, 46]),
        ("412553", [0, 2, 5, 8, 13, 18], [63, 62, 60, 56, 54, 51]),
        ("171637", [0, 0, 1, 4, 7, 16], [63, 63, 63, 61, 58, 54]),
    ]:
        offset = {"713257": 13, "412553": 14, "171637": 15}[color]
        paint(
            color,
            *[(offset + i, 0, x) for i, x in enumerate(left)],
            *[(offset + i, x, 63) for i, x in enumerate(right)],
        )
    paint("0b102c", (19, 0, 13), (20, 0, 16), (21, 0, 19), (20, 51, 63), (21, 48, 63))
    paint(
        "70508b",
        (22, 3, 9),
        (22, 15, 18),
        (23, 8, 15),
        (24, 0, 5),
        (25, 13, 21),
        (27, 4, 10),
        (29, 10, 18),
        (22, 53, 62),
        (24, 49, 55),
        (25, 59, 63),
        (27, 51, 59),
    )
    paint(
        "feab68",
        (19, 54, 54),
        (19, 58, 59),
        (18, 62, 62),
        (21, 54, 55),
        (22, 60, 61),
        (24, 9, 12),
        (26, 8, 9),
        (29, 43, 44),
    )
    layer("Beacon and sails")
    paint(
        "301c46",
        (12, 10, 12),
        (13, 9, 13),
        (14, 10, 12),
        (15, 8, 14),
        (16, 10, 12),
        (17, 9, 13),
        (18, 9, 13),
        (19, 8, 14),
    )
    paint(
        "fff4ba",
        (14, 10, 12),
        (16, 11, 12),
        (18, 11, 13),
        (19, 11, 13),
        (14, 14, 18),
        (14, 20, 21),
    )
    paint("ec5860", (12, 11, 11), (13, 10, 12), (15, 10, 13), (17, 10, 13))
    paint(
        "0b102c",
        *[(y, 24, 24) for y in range(17, 25)],
        (24, 17, 33),
        (25, 19, 31),
        (26, 22, 29),
    )
    paint("cc465e", *[(y, 23 - (y - 18), 23) for y in range(18, 24)], (17, 21, 23))
    paint("ffe8a2", *[(y, 25, 25 + int((y - 17) * 1.12)) for y in range(17, 24)])
    paint(
        "ff915e", (22, 28, 30), (23, 28, 31), (24, 26, 32), (27, 23, 27), (28, 26, 30)
    )
    layer("Starlight")
    paint(
        "ffcc75",
        *[
            (y, x, x)
            for x, y in [
                (2, 4),
                (5, 1),
                (9, 6),
                (20, 1),
                (56, 4),
                (60, 7),
                (10, 9),
                (34, 1),
                (46, 0),
                (27, 10),
                (4, 9),
                (61, 2),
                (50, 9),
            ]
        ],
    )
    paint(
        "fff9d7",
        (2, 6, 6),
        (3, 5, 7),
        (4, 6, 6),
        (5, 58, 58),
        (6, 57, 59),
        (7, 58, 58),
        (1, 53, 53),
        (1, 27, 27),
        (0, 14, 14),
        (7, 3, 3),
        (9, 55, 55),
        (10, 15, 15),
    )
    layer("FIGBY")
    glyphs = [
        [127, 96, 124, 96, 96],
        [126, 24, 24, 24, 126],
        [62, 96, 111, 99, 62],
        [126, 99, 126, 99, 126],
        [99, 99, 62, 28, 28],
    ]
    for depth, colors in [
        (1, ["251639"] * 5),
        (0, ["fffdec", "fff6d9", "ffe3a0", "ffbd69", "ff915d"]),
    ]:
        for j, color in enumerate(colors):
            strokes = []
            for i, glyph in enumerate(glyphs):
                bits = f"{glyph[j]:07b}"
                x = 10 + 9 * i + (5 - j) // 2 - depth
                for group in re.finditer("1+", bits):
                    strokes.append(
                        (3 + j + depth, x + group.start(), x + group.end() - 1)
                    )
            paint(color, *strokes, delay=0.04)
    time.sleep(1.1)
    mark("Save layered Figmap")
    raw("\x1bf", 0.3)
    check("Save as Figmap")
    raw("\x1b[B" * 4 + "\r", 0.5)
    check("Save to:")
    raw("\x7f" * 32 + str(project.relative_to(Path.cwd())), 0.6)
    key("Enter")
    time.sleep(0.8)
    if not project.exists():
        raise RuntimeError(screen())
    time.sleep(1)


def mark(name):
    print(name, flush=True)
    marks.append([round(time.monotonic() - start, 4), name])


def effects():
    def click(x, y):
        raw(mouse(x, y, 35) + mouse(x, y) + mouse(x, y, 0, "m"), 0.2)

    key("f")
    time.sleep(0.3)
    raw(str(project.relative_to(Path.cwd())), 0.4)
    key("Enter")
    time.sleep(0.6)
    check("64x30")
    lines = screen().splitlines()
    Y = next(i for i, line in enumerate(lines) if "╔ 64x30" in line) + 1
    X = lines[Y - 1].index("╔") + 1
    time.sleep(0.7)
    mark("Coalesce the canvas")
    key("F7")
    check("Run effect")
    raw("fx::coalesce((1600, QuadOut)).with_area(canvas)", 0.6)
    key("Enter")
    time.sleep(2)
    mark("Place the lighthouse emitter")
    click(5, 18)
    click(X + 11, Y + 14)
    time.sleep(0.5)
    check("Spawn Rate")
    last = 0
    for idx, val, label in [
        (0, 12, "Spawn Rate"),
        (1, 2, "Lifetime Min"),
        (2, 3, "Lifetime Max"),
        (3, 1, "Vel X Min"),
        (4, 8, "Vel X Max"),
        (5, -6, "Vel Y Min"),
        (6, -1, "Vel Y Max"),
        (13, 255, "Color R"),
        (14, 222, "Color G"),
        (15, 110, "Color B"),
    ]:
        if idx == 3:
            mark("Set wind and lift")
        if idx == 13:
            mark("Select a warm gold")
        raw("\x1b[B" * (idx - last) + "\r", 0.13)
        raw("\x7f" * 8 + str(val) + "\r", 0.22)
        check(f"{label}: {val}")
        last = idx
    key("Escape")
    time.sleep(2.1)
    mark("Sweep with particles")
    key("F7")
    check("Run effect")
    raw("\x7f" * 55, 0.18)
    raw(
        "fx::sweep_in(LeftToRight, 12, 0, Color::Black, (1800, SineOut)).with_area(canvas)",
        0.9,
    )
    key("Enter")
    time.sleep(4.2)
    if "Run effect" in screen():
        raise RuntimeError("Sweep prompt still open")


def studio():
    """Apply a changed F9 graph to the text layer and save a new Figmap."""
    output = project.with_name("harbour-motion.figmap")
    if output.exists():
        raise FileExistsError(output)

    def click(x, y):
        raw(mouse(x, y, 35) + mouse(x, y) + mouse(x, y, 0, "m"), 0.25)

    mark("Open the layered harbour")
    key("f")
    time.sleep(0.3)
    raw(str(project.relative_to(Path.cwd())), 0.45)
    key("Enter")
    check("64x30")
    check("LAYER PREVIEW")
    time.sleep(1.6)
    mark("Coalesce the FIGBY layer")
    click(14, 3)
    check("LAYER FX")
    time.sleep(0.65)
    click(135, 10)
    check("LAYER FX   coalesce")
    time.sleep(0.65)
    click(121, 14)
    click(121, 14)
    check("Speed 0.5x")
    click(135, 14)
    check("Loop on")
    time.sleep(2.4)
    click(133, 15)
    mark("Edit Sweep in the F9 graph")
    click(26, 3)
    check("FX Graph")
    time.sleep(0.55)
    for _ in range(4):
        key("Down")
        time.sleep(0.16)
    check("sweep_in")
    time.sleep(0.65)
    key("e")
    key("p")
    check("colour")
    time.sleep(0.6)
    for _ in range(4):
        key("Down")
    key("Left")
    check("Magenta")
    key("Down")
    raw("850", 0.45)
    key("Enter")
    check("850ms")
    time.sleep(1.15)
    for _ in range(3):
        key("Escape")
        time.sleep(0.25)
    check("Use current F9 graph")
    mark("Apply the edited graph")
    click(125, 13)
    check("LAYER FX   F9 graph")
    check("Playing on this layer")
    time.sleep(3.6)
    click(133, 15)
    click(4, 3)
    check("LAYER PREVIEW")
    time.sleep(0.9)
    mark("Save the motion project")
    raw("\x1bf", 0.3)
    check("Save as Figmap")
    raw("\x1b[B" * 4 + "\r", 0.5)
    check("Save to:")
    raw("\x7f" * 32 + output.name, 0.6)
    check(output.name)
    key("Enter")
    time.sleep(0.8)
    if not output.is_file():
        raise RuntimeError("Missing saved project")
    saved = json.loads(output.read_text())
    motion = saved["layers"][saved["active_layer"]]["motion"]
    if "Magenta" not in json.dumps(motion) or not motion["looping"]:
        raise RuntimeError("Expected the edited looping graph")
    time.sleep(0.8)


def ensemble():
    """Animate three layers, save the recipes, then bake an APNG via Export."""
    source = folder / "harbour-motion.figmap"
    output = folder / "harbour-ensemble.figmap"
    animation = output.with_suffix(".apng")
    for dest in (output, animation):
        if dest.exists():
            raise FileExistsError(dest)

    def click(x, y):
        raw(mouse(x, y, 35) + mouse(x, y) + mouse(x, y, 0, "m"), 0.24)

    mark("Open the F9 sweep project")
    key("f")
    time.sleep(0.3)
    raw(str(source.relative_to(Path.cwd())), 0.4)
    key("Enter")
    check("64x30")
    time.sleep(0.7)
    click(14, 3)
    check("LAYER FX   F9 graph")
    click(118, 15)
    time.sleep(1.8)
    mark("Coalesce the stars")
    click(118, 7)
    check("Starlight")
    click(135, 10)
    check("LAYER FX   coalesce")
    click(135, 14)
    check("Loop on")
    time.sleep(1.2)
    mark("Fade in the beacon and sails at half speed")
    click(118, 7)
    check("Beacon and sails")
    click(121, 11)
    check("LAYER FX   fade-in")
    click(121, 14)
    click(121, 14)
    check("Speed 0.5x")
    time.sleep(1.25)
    mark("Play all three layers")
    click(126, 15)
    check("Playing all layers")
    time.sleep(2.0)
    click(141, 7)
    check("Playing all layers")
    time.sleep(1.2)
    click(141, 7)
    check("LAYER FX   F9 graph")
    time.sleep(1.9)
    click(133, 15)
    mark("Save the editable project")
    raw("\x1bf", 0.3)
    check("Save as Figmap")
    raw("\x1b[B" * 4 + "\r", 0.5)
    check("Save to:")
    raw("\x7f" * 32 + output.name, 0.6)
    check(output.name)
    key("Enter")
    time.sleep(0.85)
    saved = json.loads(output.read_text())
    assert sum(bool(layer.get("motion")) for layer in saved["layers"]) == 3
    mark("Export 43 APNG frames")
    key("C-e")
    check("Format: [PNG]")
    raw("T", 0.7)
    check("Frames: [43]  Layer FX")
    raw(str(animation.relative_to(Path.cwd())), 1.1)
    key("Enter")
    time.sleep(0.6)
    mark("Replay during export")
    click(126, 15)
    check("Playing all layers")
    time.sleep(3.5)
    # Trim the wait for the background encoder, keeping Figby running until
    # its atomic write completes.
    mark("End")
    deadline = time.monotonic() + 90
    while not animation.is_file() and time.monotonic() < deadline:
        time.sleep(0.25)
    if not animation.is_file():
        raise RuntimeError("APNG export did not finish")


def controls():
    """Compare the same live animation with all three caption styles."""
    mark("Open the three-layer animation")
    key("f")
    time.sleep(0.3)
    source = folder / "harbour-ensemble.figmap"
    raw(str(source.relative_to(Path.cwd())), 0.45)
    key("Enter")
    check("64x30")

    def click(x, y):
        raw(mouse(x, y, 35) + mouse(x, y) + mouse(x, y, 0, "m"), 0.3)

    time.sleep(1.0)
    mark("Icons and labels")
    click(15, 3)
    check("LAYER FX   F9 graph")
    click(126, 15)
    check("Playing all layers")
    time.sleep(2.8)
    for style in ("Icons", "Labels", "Both"):
        mark("View / Cycle Controls / " + style)
        raw("\x1bv", 0.35)
        check("Cycle Controls")
        raw("\x1b[B" * 3, 0.6)
        key("Enter")
        time.sleep(0.4)
        assert (config / "control-style").read_text() == style
        check("Playing all layers")
        time.sleep(2.15)
    click(132, 15)
    click(4, 3)
    check("LAYER PREVIEW")
    time.sleep(1.15)


def tour():
    check("Afterglow")
    time.sleep(0.6)
    for name, k in [
        ("Open / Orbit", "Tab"),
        ("Import / Firefly", "Tab"),
        ("Create", "Tab"),
        ("Pin Afterglow", "w"),
        ("Orbit", "w"),
        ("Firefly", "w"),
        ("Custom artwork", "w"),
        ("Classic", "w"),
        ("Automatic", "w"),
    ]:
        mark(name)
        key(k)
        time.sleep(2.6 if name.startswith("Custom") else 1.55)
        if name.startswith("Custom"):
            check("[W] Custom")
        if name == "Classic":
            check("Switch scene")


folder = Path(os.environ.get("ASTRA_DIR", Path(__file__).parent)).resolve()
folder.relative_to(Path.cwd())
folder.mkdir(parents=True, exist_ok=True)
project = folder / "harbour.figmap"
art = folder / "welcome.figseq"
for mode in sys.argv[1:] or ("build", "effects", "tour"):
    if mode not in ("build", "effects", "tour", "studio", "ensemble", "controls"):
        raise SystemExit("Use build, effects, tour, studio, ensemble or controls")
    build = mode == "build"
    if build and (project.exists() or art.exists()):
        raise SystemExit(
            "Move existing harbour.figmap and welcome.figseq before rebuilding"
        )
    marks = []
    name = f"astra-{mode}-{time.time_ns()}-raw"
    with (
        tempfile.TemporaryDirectory() as d,
        Figby(
            ".",
            env={
                "XDG_CONFIG_HOME": d,
                "COLORTERM": "truecolor",
                "FIGBY_ICONS": "nerd" if mode == "controls" else "ascii",
            },
        ) as app,
    ):
        config = Path(d) / "figby"
        config.mkdir()
        if mode != "controls":
            (config / "control-style").write_text("labels")
        if mode == "tour":
            shutil.copyfile(art, config / "welcome.figseq")
        start = time.monotonic()
        launch(app, name)
        mark("Afterglow")
        if build:
            draw()
        elif mode == "controls":
            controls()
        elif mode == "ensemble":
            ensemble()
        elif mode == "studio":
            studio()
        elif mode == "effects":
            effects()
        else:
            tour()
        if mode != "ensemble":
            mark("End")
        cast = app.call("record_stop", make_gif=False)["cast"]
        print(cast)
        Path(cast).with_suffix(".marks").write_text(json.dumps(marks))
    if build:
        subprocess.run(
            ["figby-rs/target/debug/figby", "bake", str(project), "-o", str(art)],
            check=True,
        )
