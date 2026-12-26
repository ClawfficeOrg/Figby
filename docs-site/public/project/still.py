"""Run with python3 still.py from the Orbit project folder."""
from pathlib import Path

lines = Path("banner.txt").read_text(encoding="utf-8").splitlines()
word = [row.rstrip() for row in lines if row.strip()]
print("  ORBIT  /  FLIGHT CONSOLE")
print("  " + "─" * 68)
for row in word:
    print("  " + row)
print("  " + "─" * 68)
print("  ▶ Aurora      Harbour      Solstice")
