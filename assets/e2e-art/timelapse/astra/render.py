"""Group full TUI draws, add chapter markers, trim shutdown and export video."""

import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path


def render(raw, dest):
    marks = json.loads(raw.with_suffix(".marks").read_text())
    t = last = 0
    pending = ""
    home = str(Path.home())
    end = marks[-1][0] - 0.11
    marker = re.compile(r"\x1b\[\?25(?:l|h\x1b\[\d+;\d+H)")
    cast = dest.with_suffix(".cast")
    with raw.open() as src, cast.open("x") as out:
        header = json.loads(next(src))
        assert header["version"] == 3
        for key in ("command", "env"):
            header.pop(key, None)
        header["title"] = "Figby / Astra / " + dest.name
        print(json.dumps(header), file=out)

        def event(tag, value, at):
            nonlocal last
            print(
                json.dumps([round(at - last, 5), tag, value], ensure_ascii=False),
                file=out,
            )
            last = at

        chapters = iter(marks[1:-1])
        chapter = next(chapters, None)
        for line in src:
            dt, tag, data = json.loads(line)
            t += dt
            if t >= end:
                break
            if tag != "o":
                continue
            pending += data
            while match := marker.search(pending):
                frame, pending = pending[: match.end()], pending[match.end() :]
                while chapter and chapter[0] - 0.08 <= t:
                    event("m", chapter[1], chapter[0] - 0.08)
                    chapter = next(chapters, None)
                # Save As draws absolute paths. Keep cursor columns intact
                # while omitting the account name from shared recordings.
                event("o", frame.replace(home, "~".rjust(len(home))), t)
        if chapter or last < end - 3:
            raise ValueError("Incomplete session")
        event("o", "\x1b[0m", end)
    size = header["term"]
    with tempfile.TemporaryDirectory() as tmp:
        gif = Path(tmp) / "frames.gif"
        subprocess.run(
            [
                "agg",
                "--quiet",
                "--fps-cap",
                "25",
                "--font-size",
                "16",
                "--line-height",
                "1.25",
                "--text-font-family",
                "ShureTechMono Nerd Font Mono" if dest.name == "controls" else "Menlo",
                "--last-frame-duration",
                "1.2",
                cast,
                gif,
            ],
            check=True,
        )
        scale = f"scale={size['cols'] * 10}:{size['rows'] * 20}:flags=lanczos"
        subprocess.run(
            [
                "ffmpeg",
                "-nostdin",
                "-v",
                "error",
                "-i",
                gif,
                "-an",
                "-vf",
                f"fps=30,crop=iw-20:ih-20:10:10,{scale},format=yuv420p",
                "-c:v",
                "libx264",
                "-crf",
                "14",
                "-preset",
                "fast",
                "-movflags",
                "+faststart",
                dest.with_suffix(".mp4"),
            ],
            check=True,
        )


if __name__ == "__main__":
    render(*map(Path, sys.argv[1:]))
