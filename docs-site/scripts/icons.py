"""Build a small, self-hosted icon face from the font used by agg."""

from pathlib import Path
import re
import sys

from fontTools import subset
from fontTools.ttLib import TTFont

icons = Path("../figby-rs/assets/icons.yaml").read_text()
# The map has one unquoted private-use character per value. Ignore examples
# and alternative glyphs in trailing comments.
codes = {ord(c) for c in re.findall(r"^[\w-]+:\s*([^\s#])", icons, re.M)}
font = TTFont(sys.argv[1])
if not codes or not codes <= font.getBestCmap().keys():
    raise ValueError("The input font does not cover Figby's icon map")
options = subset.Options()
options.name_IDs += [13, 14]
subsetter = subset.Subsetter(options)
subsetter.populate(unicodes=codes)
subsetter.subset(font)
for item in font["name"].names:
    if item.nameID in (1, 3, 4, 6, 16):
        name = "FigbyIcons" if item.nameID == 6 else "Figby Icons"
        item.string = name.encode(item.getEncoding())
font.flavor = "woff"
output = Path("public/fonts/figby-icons.woff")
font.save(output)
assert TTFont(output).getBestCmap().keys() == codes
print(f"Included {len(codes)} Figby icons in {output}")
