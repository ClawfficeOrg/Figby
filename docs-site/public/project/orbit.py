"""Orbit — a tiny offline mission monitor. Run with Python 3.10+ in a UTF-8 terminal."""

from pathlib import Path
import curses
import sys
import math


def banner():
    path = Path(__file__).with_name("banner.txt")
    lines = path.read_text(encoding="utf-8").strip("\n").splitlines()
    return [line.rstrip() for line in lines if line.strip()]


def layout(selected, tick):
    """Return (column, row, colour, text) so the same layout works in Figby."""
    items = [
        (2, 1, 1, "◈  ORBIT  /  FLIGHT CONSOLE"),
        (56, 1, 2, "●  SIMULATION"),
        (2, 2, 4, "─" * 68),
        (2, 14, 4, "─" * 68),
        (2, 16, 1, "STATIONS"),
        (40, 16, 1, "SIGNAL  /  60 SEC"),
        (2, 22, 4, "↑ ↓  select station     [space] pause     [q] quit"),
    ]
    for i, row in enumerate(banner()[:10]):
        items.append((2, 4 + i, 1 if i < 6 else 2, row[:36]))
    for i, name in enumerate(["Aurora", "Harbour", "Solstice"]):
        items.append(
            (
                2,
                18 + i,
                3 if i == selected else 4,
                ("▶ " if i == selected else "  ") + name,
            )
        )
    for i in range(10):
        y = (i - 4.5) / 5
        r = round(9 * (1 - y * y) ** 0.5)
        items.append(
            (
                54 - r,
                4 + i,
                1 if i < 3 else (2 if i < 7 else 5),
                ("█" if i % 3 else "▓") * (2 * r),
            )
        )
    items.extend([(41, 10, 3, "───────════════════"), (60, 9, 3, "════════──")])
    chart = "".join(
        "▁▂▃▄▅▆▇█"[round(3.5 + 3.4 * math.sin((n + tick) * (0.28 + selected * 0.12)))]
        for n in range(28)
    )
    items.extend(
        [
            (40, 18, 2, chart),
            (
                40,
                20,
                3,
                f"{[418, 522, 731][selected]} MHz    ·    {96 - selected * 7}% lock",
            ),
        ]
    )
    return items


def main(screen):
    curses.curs_set(0)
    curses.start_color()
    curses.use_default_colors()
    for i, c in enumerate([7, 6, 3, 4, 5], 1):
        curses.init_pair(i, c, -1)
    screen.timeout(120)
    station = tick = 0
    paused = False
    while True:
        screen.erase()
        h, w = screen.getmaxyx()
        if w < 72 or h < 24:
            if h > 1 and w > 1:
                screen.addnstr(0, 0, "Resize to 72 × 24", w - 1)
        else:
            for x, y, c, text in layout(station, tick):
                screen.addstr(y, x, text, curses.color_pair(c) | curses.A_BOLD)
            if paused:
                screen.addstr(1, 56, "Ⅱ  PAUSED    ")
        screen.refresh()
        key = screen.getch()
        if key in (ord("q"), 27):
            return
        if key in (curses.KEY_DOWN, ord("j")):
            station = (station + 1) % 3
        if key in (curses.KEY_UP, ord("k")):
            station = (station - 1) % 3
        if key == 32:
            paused = not paused
        if not paused:
            tick += 1


if __name__ == "__main__":
    if "--preview" in sys.argv:
        for x, y, c, text in layout(0, 0):
            print(f"\033[{y + 1};{x + 1}H{text}", end="")
        print("\033[24;1H")
    else:
        curses.wrapper(main)
