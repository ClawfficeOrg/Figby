"""Build the portable Orbit checkpoints and record the real app in a PTY."""

from pathlib import Path
import shutil
import sys, os, subprocess, json, time, pty, fcntl, termios, struct, select, zipfile, codecs

project = Path("public/project").resolve()
sys.path.insert(0, str(project))
from orbit import layout

figby = Path("../figby-rs/target/debug/figby").resolve()
names = ["Console", "Banner", "Planet", "Telemetry"]
colors = ["", "#f2f4ff", "#6afae6", "#ffc56b", "#8a99cc", "#9575e8"]


def layer(i):
    blank = dict(ch=" ", fg=None, bg=None, height=None)
    cells = [[blank] * 72 for _ in range(24)]
    for x, y, c, text in layout(0, 0):
        target = (1 if x == 2 else 2) if 4 <= y <= 13 else (3 if 18 <= y <= 20 else 0)
        if target != i:
            continue
        for j, ch in enumerate(text):
            if ch != " ":
                cells[y][x + j] = dict(blank, ch=ch, fg=colors[c])
    return dict(
        name=names[i],
        buffer=dict(width=72, height=24, cells=cells),
        visible=True,
        locked=False,
        opacity=255,
        blend_mode="Normal",
        mask=None,
        group=None,
        link=None,
        accepts_lighting=True,
        casts_shadow=True,
    )


doc = dict(
    version=1,
    kind="Image",
    width=72,
    height=24,
    active_layer=1,
    layers=list(map(layer, range(4))),
    groups=[],
    links=[],
    timeline=None,
    lights=[],
    palette=[],
    text_blocks=[],
)
for name in ("layout", "motion"):
    if name == "motion":
        for i, preset in [(1, "sweep"), (2, "coalesce")]:
            doc["layers"][i]["motion"] = dict(
                source=dict(Preset=preset), speed="Half", looping=True
            )
    p = project / (name + ".figmap")
    p.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")))
    subprocess.run(
        [figby, "bake", p, "-o", p.with_suffix(".figseq")]
        + (["--loop"] if name == "motion" else []),
        check=True,
    )

shutil.copyfile("public/clips/interface.png", project / "console.png")
with zipfile.ZipFile("public/orbit.zip", "w", zipfile.ZIP_DEFLATED) as z:
    for p in sorted(project.iterdir()):
        if p.is_file() and not p.name.startswith("."):
            z.write(p, "orbit/" + p.name)


def save(name, ev, w, h):
    rows = [dict(version=3, term=dict(cols=w, rows=h, type="xterm-256color"))] + ev
    Path("recordings/" + name + ".cast").write_text(
        "".join(json.dumps(r, ensure_ascii=False) + "\n" for r in rows)
    )


ev = [[0, "m", "interface"]]
master, slave = pty.openpty()


def control_tty():
    os.setsid()
    fcntl.ioctl(0, termios.TIOCSCTTY, 0)


fcntl.ioctl(slave, termios.TIOCSWINSZ, struct.pack("HHHH", 24, 72, 0, 0))
proc = subprocess.Popen(
    [sys.executable, "orbit.py"],
    cwd=project,
    stdin=slave,
    stdout=slave,
    stderr=slave,
    preexec_fn=control_tty,
    env={**os.environ, "TERM": "xterm-256color"},
)
last = time.monotonic()
decoder = codecs.getincrementaldecoder("utf8")()
try:
    for key, delay in [
        (b"", 1.6),
        (b"j", 1.65),
        (b"j", 1.5),
        (b" ", 1),
        (b"k", 1.2),
        (b" ", 2.3),
    ]:
        if key:
            os.write(master, key)
        until = time.monotonic() + delay
        while time.monotonic() < until:
            if select.select([master], [], [], 0.05)[0]:
                text = decoder.decode(os.read(master, 65536))
                now = time.monotonic()
                ev.append([round(now - last, 5), "o", text])
                last = now
    os.write(master, b"q")
    for i in range(20):
        if proc.poll() is not None:
            break
        if select.select([master], [], [], 0.05)[0]:
            os.read(master, 65536)

    assert proc.wait(timeout=3) == 0
finally:
    if proc.poll() is None:
        proc.terminate()
    os.close(slave)
    os.close(master)
assert "ORBIT" in "".join(row[2] for row in ev)
save("orbit", ev, 72, 24)
ev = []
for key, args in [
    ("first-command", ["-f", "standard", "ORBIT"]),
    ("layouts", ["-k", "-f", "slant", "ORBIT"]),
    ("align", ["-c", "-w", "72", "ORBIT"]),
    ("templates", ["-T", "orbit.ftmp"]),
    ("images", ["image", "console.png", "--width", "62", "--height", "18", "--color"]),
]:
    ev.extend([[0, "m", key], [0, "o", "\x1b[2J\x1b[H\x1b[38;2;108;247;205m$ "]])
    ev.extend([0.065, "o", c] for c in "figby " + " ".join(args))
    rendered = subprocess.check_output(
        [figby, *args],
        cwd=project if key in ("templates", "images") else "..",
        text=True,
    )
    ev.extend(
        [
            [0.42, "o", "\r\n\x1b[0m" + rendered.replace("\n", "\r\n")],
            [2.2, "o", "\x1b[0m"],
        ]
    )
save("cli", ev, 72, 22)
