# Orbit

Use a UTF-8 terminal with at least 72 columns and 24 rows on macOS or Linux.
Python 3.10+ with curses is enough to run the console.

1. Open this directory and run `python3 still.py` to inspect the banner.
2. Run `python3 orbit.py`. Up and Down change the simulated station, Space pauses the chart and q exits.
3. In Figby 6.6.0, press F at welcome to open `layout.figmap` or `motion.figmap`.
   The second project has a looping sweep and coalescing planet. Choose Layer FX → Play all.
4. Play the prebuilt intro with `figby play motion.figseq`. To start the app after one pass, use the following commands.

```sh
figby bake motion.figmap -o intro.figseq --hold-last 1
figby play intro.figseq && python3 orbit.py
```

To use your own lettering, replace `banner.txt` with the output of
`figby -d . -f orbit ORBIT` after generating an orbit.flf locally.
Keep the word within 36 columns and ten nonblank lines. The supplied sample
uses the output from Menlo at 12 points with the block character set.
No system font file is bundled.

The console reads the text file at startup. The Figmaps are editable snapshots.
The download also includes the template, script and image used in the reference pages.
