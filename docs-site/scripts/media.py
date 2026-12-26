"""Render offline GIFs and paused posters from the v3 casts. Run in docs-site."""

import json, subprocess, tempfile, sys
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor

out = Path("public/clips")
out.mkdir(parents=True, exist_ok=True)
index = {}
jobs = []
for file in [
    Path("public/dusk.cast"),
    *sorted(Path("recordings").glob("*.cast")),
    *sorted(Path("../assets/e2e-art/timelapse/astra").glob("*.cast")),
]:
    data = file.read_text().strip().splitlines()
    header = json.loads(data[0])
    assert header["version"] == 3
    t = 0
    marks = []
    for line in data[1:]:
        dt, k, d = json.loads(line)
        t += dt
        if k == "m":
            marks.append((t, d))
    ranges = [(0, t, file.stem)]
    if file.stem in ("tools", "font", "orbit", "timeline", "cli"):
        for i, (a, name) in enumerate(marks):
            b = marks[i + 1][0] if i + 1 < len(marks) else t
            ranges.append((a, b, name))
    for start, end, name in ranges:
        if file.stem == "tools" and not start:
            continue
        index[name] = {
            "source": file.stem,
            "start": round(start, 4),
            "duration": round(end - start, 4),
            "cols": header["term"]["cols"],
            "rows": header["term"]["rows"],
        }
        if len(sys.argv) == 1 or name in sys.argv[1:] or file.stem in sys.argv[1:]:
            jobs.append((file, name, start, end))


def render(job):
    file, name, start, end = job
    lines = file.read_text().strip().splitlines()
    init = ""
    events = []
    t = 0
    last = start
    for line in lines[1:]:
        dt, k, d = json.loads(line)
        t += dt
        if k != "o":
            continue
        if t <= start:
            init += d
        elif t <= end:
            events.append([round(t - last, 6), "o", d])
            last = t
    if init:
        events.insert(0, [0, "o", init])
    with tempfile.TemporaryDirectory() as tmp:
        src = Path(tmp) / "part.cast"
        src.write_text(lines[0] + "\n" + "\n".join(map(json.dumps, events)) + "\n")
        dest = out / (name + ".gif")
        subprocess.run(
            [
                "agg",
                "--quiet",
                "--font-size",
                "12",
                "--line-height",
                "1.2",
                "--text-font-family",
                "ShureTechMono Nerd Font Mono" if name == "controls" else "Menlo",
                "--fps-cap",
                "10",
                "--idle-time-limit",
                "120",
                "--last-frame-duration",
                str(max(2.2 if file.stem == "cli" else 0.3, end - last)),
                src,
                dest,
            ],
            check=True,
        )
        if name != "dusk":
            stamp = (end - start) * (0.67 if name != "font" else 0.56)
            poster = out / (name + ".png")
            if file.stem == "cli" and start > 0:
                stamp = end - start - 2.26
            subprocess.run(
                [
                    "ffmpeg",
                    "-v",
                    "error",
                    "-i",
                    dest,
                    "-ss",
                    str(stamp),
                    "-frames:v",
                    "1",
                    "-y",
                    poster,
                ],
                check=True,
            )
            assert poster.is_file(), name
        print(name, flush=True)


Path("src/clips.json").write_text(json.dumps(index, indent=2) + "\n")
with ThreadPoolExecutor(3) as pool:
    list(pool.map(render, jobs))
