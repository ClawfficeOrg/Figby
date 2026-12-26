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
    mark("import-font")
    key("n")
    screen("New Font from System")
    time.sleep(0.6)
    raw("Menlo", 0.75)
    key("Enter", 0.55)
    raw("\x7f" * 3 + "12", 0.55)
    key("Enter", 0.45)
    key("Right", 0.7)
    screen("Charset: block")
    key("Enter", 1.15)
    screen("W Preview")
    mark("banner")
    raw("W", 0.55)
    raw("\x7f" * 24, 0.25)
    for ch in "ORBIT":
        raw(ch, 0.22)
    key("Enter", 1.25)
    screen("Preview: ORBIT")
    mark("glyphs")
    raw("/O", 0.7)
    key("Enter", 1.5)
    key("Escape", 0.6)
    key("Escape", 0.35)
    raw("H", 1.3)
    key("Escape", 0.45)
    raw("S", 1.3)
    key("Escape", 0.6)


def canvas(path):
    global X, Y
    key("f")
    raw(path, 0.45)
    key("Enter", 0.65)
    lines = screen("64x30").splitlines()
    Y = next(i for i, line in enumerate(lines) if "╔ 64x30" in line) + 1
    X = lines[Y - 1].index("╔") + 1


def tool(i):
    time.sleep(0.75)
    name = "brush move rotate marquee lasso circle polygon fill line eraser eyedropper spray text emitter lighting braille".split()[
        i
    ]
    mark(name)
    click(5, 5 + i)
    print(screen().splitlines()[-1][:45], flush=True)


def tools():
    canvas("assets/e2e-art/timelapse/astra/harbour.figmap")
    raw("\x1bl")
    key("Enter")
    key("F2")
    raw("\x7f" * 20 + "Signals")
    key("Enter")
    tool(0)
    raw("hffdc79\r")
    for y in (1, 2, 3):
        stroke((12, y), (19, y))
    tool(1)
    stroke((14, 2), (19, 2), (24, 2))
    tool(2)
    stroke((25, 2), (29, 2), (32, 2))
    key("C-z")
    tool(3)
    stroke((20, 0), (31, 4))
    time.sleep(0.8)
    key("Escape")
    tool(4)
    stroke((20, 1), (23, 0), (28, 0), (31, 2), (29, 4), (23, 4), (20, 1))
    time.sleep(0.7)
    key("Escape")
    tool(5)
    stroke((18, 0), (33, 4))
    time.sleep(0.8)
    key("Escape")
    tool(6)
    for p in [(20, 0), (32, 1), (28, 4), (21, 3)]:
        stroke(p)
    key("Enter", 1)
    key("Escape")
    tool(7)
    raw("hff718a\r", 0.5)
    stroke((24, 2))
    tool(8)
    stroke((33, 3), (39, 1), (52, 1))
    stroke((33, 3), (53, 3))
    tool(9)
    stroke((40, 0), (40, 4))
    stroke((44, 0), (44, 4))
    tool(10)
    stroke((39, 14))
    click(5, 5)
    stroke((7, 2), (11, 2))
    tool(11)
    stroke((3, 1), (7, 1), (10, 2), (11, 3), (17, 2), (19, 3))
    tool(15)
    for k in (
        "Space",
        "Right",
        "Space",
        "Down",
        "Space",
        "Down",
        "Space",
        "Left",
        "Space",
    ):
        key(k, 0.17)
    tool(12)
    click(X + 12, Y + 8)
    raw("OK", 0.7)
    key("Enter", 0.65)
    key("Escape")
    tool(13)
    stroke((10, 13))
    time.sleep(1.5)
    key("Escape")
    tool(14)
    key("G", 0.7)
    key("a", 0.7)
    key("Down")
    key("Enter", 1)
    key("Escape", 0.7)


def timeline():
    mark("composition")
    key("f")
    raw("docs-site/public/project/layout.figmap", 0.45)
    key("Enter", 0.75)
    screen("72x24")
    click(14, 3)
    click(28, 3)
    time.sleep(0.65)
    key("Escape")
    key("Escape")
    click(14, 3)
    mark("orbit-motion")
    # Labels mode keeps the inspector anchored to the right edge.
    click(97, 10)
    screen("LAYER FX   sweep")
    click(97, 14)
    click(97, 14)
    click(111, 14)
    click(117, 7)
    screen("Planet")
    click(111, 10)
    click(97, 14)
    click(97, 14)
    click(111, 14)
    click(102, 15)
    screen("Playing all layers")
    time.sleep(2.6)
    click(109, 15)
    mark("frames")
    click(4, 3)
    raw("\x1ba", 0.65)
    screen("Add Frame")
    key("Enter", 0.8)
    raw("A", 0.65)
    raw("A", 0.65)
    key("Left", 0.65)
    raw("K", 0.8)
    key("Down", 0.6)
    key("Escape", 0.65)
    key("F8", 0.9)
    key("Escape", 0.5)
    mark("script")
    key("F6", 1.3)
    key("Escape", 0.8)
    key("F7", 1)
    key("Escape", 0.6)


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
    assert str(Path.home()) not in content and "End" == chapter[1]
    (dest / (name + ".cast")).write_text(content)


for name in sys.argv[1:]:
    marks = []
    with (
        tempfile.TemporaryDirectory() as tmp,
        Figby(
            ".",
            env={
                "XDG_CONFIG_HOME": tmp,
                "COLORTERM": "truecolor",
                "FIGBY_ICONS": "ascii",
            },
        ) as app,
    ):
        cfg = Path(tmp) / "figby"
        cfg.mkdir()
        (cfg / "control-style").write_text("labels")
        start = time.monotonic()
        app.call(
            "launch",
            cols=120,
            rows=44,
            keep_welcome=True,
            record=f"docs-{name}-{time.time_ns()}-raw",
        )
        {"font": font, "tools": tools, "timeline": timeline}[name]()
        mark("End")
        source = Path(app.call("record_stop", make_gif=False)["cast"])
        print(source, flush=True)
        source.with_suffix(".marks").write_text(json.dumps(marks))
        clean(source, name)
