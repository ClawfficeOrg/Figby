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
    for key, delay, instruction in [
        (b"", 2.4, "Start Orbit with the Aurora station selected."),
        (b"j", 2.6, "Press j to select Harbour. Watch the frequency change."),
        (b"j", 2.5, "Press j again to switch to Solstice."),
        (b" ", 2.3, "Press Space to freeze the waveform."),
        (b"k", 2.3, "Press k to move back to Harbour while paused."),
        (b" ", 2.6, "Press Space to resume the simulated signal."),
    ]:
        now = time.monotonic()
        ev.append([round(now - last, 5), "m", "step/" + instruction])
        last = now
        if key:
            os.write(master, key)
        until = time.monotonic() + delay
        while time.monotonic() < until:
            if select.select([master], [], [], 0.05)[0]:
                text = decoder.decode(os.read(master, 65536))
                now = time.monotonic()
                ev.append([round(now - last, 5), "o", text])
                last = now
    ev.append([round(time.monotonic() - last, 5), "o", "\x1b[0m"])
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
# Capture an interactive shell under a PTY. Only the commands below are typed.
# Use a fixed prompt, no user profiles, and the same binary as the TUI takes.
ev = []
master, slave = pty.openpty()
fcntl.ioctl(slave, termios.TIOCSWINSZ, struct.pack("HHHH", 22, 72, 0, 0))
prompt = b"$ "
proc = subprocess.Popen(
    ["/bin/sh", "-i"],
    cwd=project,
    stdin=slave,
    stdout=slave,
    stderr=slave,
    preexec_fn=control_tty,
    env={
        "HISTFILE": "/dev/null",
        "PS1": prompt.decode(),
        "TERM": "xterm-256color",
        "LC_ALL": "en_US.UTF-8",
        "PATH": f"{figby.parent}:/bin:/usr/bin",
        "FIGLET_FONTDIR": str(Path("../fonts").resolve()),
        "HOME": str(project),
    },
)


def read_until(suffix):
    buf = b""
    while not buf.endswith(suffix):
        if not select.select([master], [], [], 5)[0]:
            raise TimeoutError(buf[-120:])
        buf += os.read(master, 65536)
    return buf.decode()


def command(label, cmd):
    ev.append([0, "m", "step/" + label])
    # Clear between examples using the terminal's own escape sequence.
    ev.append([0, "o", "\x1b[2J\x1b[H" + shell_prompt])
    for c in cmd:
        os.write(master, c.encode())
        ev.append([0.055, "o", read_until(c.encode())])
    os.write(master, b"\n")
    output = read_until(prompt)
    assert "error:" not in output.lower() and "not found" not in output, output
    ev.extend([[0.45, "o", output], [2.8, "o", "\x1b[0m"]])


try:
    shell_prompt = read_until(prompt)
    ev.append([0, "m", "first-command"])
    command("Run figby -v to verify the binary on your PATH.", "figby -v")
    command("Check the standard font with a short word.", "figby -f standard ORBIT")
    ev.append([0, "m", "hello"])
    command("Render a greeting with the default font.", 'figby "Hello"')
    command(
        "Change the font to slant and compare the letters.", 'figby -f slant "Hello"'
    )
    ev.append([0, "m", "layouts"])
    command("Use -W to keep the full width of each letter.", "figby -W -f slant ORBIT")
    command(
        "Switch to -k to remove gaps between the same letters.",
        "figby -k -f slant ORBIT",
    )
    ev.append([0, "m", "align"])
    command("Centre the word inside a 72-column header.", "figby -c -w 72 ORBIT")
    command("Pipe a status message to Figby on standard input.", "printf Ready | figby")
    ev.append([0, "m", "templates"])
    command(
        "Inspect the canvas, title variable and placeholder in orbit.ftmp.",
        "cat orbit.ftmp",
    )
    command(
        "Run figby -T to put the banner above the status line.", "figby -T orbit.ftmp"
    )
    ev.append([0, "m", "images"])
    command(
        "Convert console.png to a 62 × 18 colour grid.",
        "figby image console.png --width 62 --height 18 --color",
    )
    command(
        "Compare the same screenshot in dithered braille.",
        "figby image console.png -b --dither --width 52 --height 15",
    )
    os.write(master, b"exit\n")
    for _ in range(30):
        if proc.poll() is not None:
            break
        if select.select([master], [], [], 0.1)[0] and not os.read(master, 65536):
            break
    assert proc.wait(timeout=3) == 0
finally:
    if proc.poll() is None:
        proc.terminate()
    os.close(master)
    os.close(slave)
assert str(Path.home()) not in str(ev)
save("cli", ev, 72, 22)
