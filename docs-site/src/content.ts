import type { Clip } from "./player";
export type Part = { title: string; body: string; code?: string };
export type Page = {
  slug: string;
  title: string;
  group: string;
  intro: string;
  clip: Clip;
  sections: Part[];
  file?: string;
  key?: string;
};
export const pages: Page[] = [];
const section = (title: string, body: string, code?: string) => ({
  title,
  body,
  code,
});
let group = "Getting started";
function add(
  slug: string,
  title: string,
  intro: string,
  clip: Clip,
  sections: Part[],
  file?: string,
  key?: string,
) {
  pages.push({ slug, title, group, intro, clip, sections, file, key });
}
add(
  "introduction",
  "Introduction",
  "In 1991, Glenn Chappell took inspiration from Frank’s email signature. With help from Ian Chai, he wrote FIGlet, a command-line program that draws big letters with ordinary characters. Its name stands for Frank, Ian and Glenn’s Letters.",
  "dusk",
  [
    section(
      "Start here",
      "Try a banner below, explore the drawing tools, or build Orbit, a working terminal interface, in five lessons.",
    ),
    section(
      "Your first banner",
      "Choose Figby Web → Banner and type Hello. Switch between standard, banner and big to see how each font builds letters from rows of text. On the command line, the first command prints the banner and the second saves it.",
      'figby "Hello"\nfigby "Hello" > welcome.txt',
    ),
    section(
      "Drawing in the browser",
      "Choose Figby Web → Full TUI. Press C then Enter to create a canvas. Drag to draw and choose Save. Confirm the filename and wait for Saved in browser. To reopen a Figmap, press F on the welcome screen, select the file and press Enter twice. Saved files stay in this browser for this site. Clearing site data removes them. The editor reads bundled fonts from /fonts and has no access to your computer’s files.",
    ),
    section(
      "How Figby works",
      "Use the command line for repeatable output and the editor for hands-on work. A FIGfont stores reusable glyphs. A Figmap stores your layers, text and effects. A Figseq stores finished frames for playback.",
    ),
    section(
      "About the recordings",
      "The title scene is an original half-block terminal animation. Editor walkthroughs use Figby 6.6.1. Press play to watch with Ghostty Web. Expand the step below a recording and choose a timestamp to replay that action. In GIF mode, expand the same control for a written guide. Replays display recorded output and never run shell commands.",
    ),
  ],
);
add(
  "installation",
  "Installation",
  "Build Figby from source, check the installed version and point the renderer at your font library.",
  "first-command",
  [
    section(
      "Build the binary",
      "Install Rust and Git. These instructions use a POSIX shell and the Astra branch.",
      'git clone --branch astra-redesign https://github.com/ClawfficeOrg/Figby.git\ncd Figby\ncargo build --manifest-path figby-rs/Cargo.toml --release\nexport PATH="$PWD/figby-rs/target/release:$PATH"\nfigby -v',
    ),
    section(
      "Make fonts available",
      "Run this in the checkout. Keep the absolute font directory when changing folders. For a larger collection, initialize the optional figby-fonts submodule.",
      'export FIGLET_FONTDIR="$PWD/fonts"\nfigby -d fonts -f slant "ORBIT"\ngit submodule update --init figby-fonts',
    ),
    section(
      "Open the editor",
      "Use a UTF-8 terminal with true colour. Start with 120 columns by 44 rows. The recordings use a Nerd Font with icons and labels. Select a Nerd Font in your terminal, or use FIGBY_ICONS=ascii for text symbols.",
      "figby --tui",
    ),
    section(
      "Try Docker",
      "The root Compose service runs the actual editor with a TTY. The documentation server has its own Compose file under docs-site.",
      "docker compose run --rm figby -f standard ORBIT",
    ),
  ],
);
add(
  "quickstart",
  "Quickstart",
  "Render a word, compare spacing and make your first editable canvas. Allow five minutes after installation.",
  "quickstart",
  [
    section(
      "Render a word",
      "Run from the Figby checkout. Standard gives you broad letters. Slant leans to the right. Keep both versions for comparison.",
      "figby -d fonts -f standard ORBIT\nfigby -d fonts -f slant -k ORBIT",
    ),
    section(
      "Fit a header",
      "Decide how many columns your application can spare. Centre a banner within 72 columns. Use a quoted argument to preserve the spaces in a phrase.",
      "figby -c -w 72 ORBIT > title.txt\ncat title.txt",
    ),
    section(
      "Draw a status light",
      "Launch figby --tui. Press C for New canvas and set 32 × 12. Click Brush in the toolbox, type h followed by 6afae6 and press Enter. Drag a short line near the upper left.",
    ),
    section(
      "Save your source",
      "Choose File → Save as Figmap. Use a new name such as signal.figmap. Open it with F from the welcome screen. The light is still editable. Continue to the Orbit project to combine a generated font and an interface.",
    ),
  ],
);
group = "Workspace";
add(
  "workspace",
  "Editor overview",
  "Find the canvas, switch documents and customize the welcome screen.",
  "tour",
  [
    section(
      "Choose a starting point",
      "Use Tab or the arrow keys to move between Create, Open, Import and Recent. Press N for a system font, C for a canvas or F for a Figmap. Recent only appears after you have opened a file.",
    ),
    section(
      "Read the workspace",
      "The document strip switches tabs. Choose a tool on the left, draw in the centre and adjust Layers or Props on the right. The status bar reports the current tool, coordinates and unsaved state. Use View to restore a hidden drawer.",
    ),
    section(
      "Change the scene",
      "Press W at the welcome screen to cycle automatic, Afterglow, Orbit, Firefly, Custom and Classic. Add a local welcome.figseq beside config.toml for Custom. Below 88 × 26, the compact Classic menu takes over.",
    ),
  ],
);
add(
  "font-editor",
  "Font editor",
  "Open an FLF or TLF font, find a glyph and check its spacing in a word.",
  "glyphs",
  [
    section(
      "Find a character",
      "Use O on the welcome screen for an existing font. In Overview type /O to filter the grid. Select the capital O and press Enter. Press Escape to return and again to clear the filter.",
    ),
    section(
      "Edit a glyph",
      "In the glyph editor, move with the arrows. Use the brush to close a broken stroke. Return to Overview and press uppercase W. Enter ORO to check both sides of the letter.",
    ),
    section(
      "Inspect spacing",
      "H opens header settings, S opens smush rules and T opens transforms in Overview. Compare ORBIT with full width and kerning before changing a font-wide rule. Save a separate copy first.",
      "figby -d . -f orbit -W ORBIT\nfigby -d . -f orbit -k ORBIT",
    ),
  ],
);
add(
  "canvas",
  "Canvas & palette",
  "Build a sunset with horizontal strokes and exact colours.",
  "sunset",
  [
    section(
      "Set the canvas size",
      "Create a 64 × 30 canvas. A terminal cell is usually taller than it is wide. Check your composition at 1× before drawing a circular sun.",
    ),
    section(
      "Paint the sky",
      "Choose Brush and a solid block. Press h, type 101439 and confirm with Enter. Drag a line across the first row. Repeat with 462e70 above the horizon and ff9170 below it.",
    ),
    section(
      "Keep colours consistent",
      "Sample a colour with Eyedropper. Switch back to Brush before painting. Open View → Palette Editor to change swatches. Save the work as a Figmap so the palette travels with the artwork.",
    ),
  ],
  "/media/harbour.figmap",
);
add(
  "layers",
  "Layers & masks",
  "Keep the background, lettering and moving parts independent.",
  "layers",
  [
    section(
      "Inspect the stack",
      "Open layout.figmap with F. In Layers, select Banner. Toggle visibility to check that the planet remains. The panel thumbnail isolates the current layer when space permits.",
    ),
    section(
      "Add a layer",
      "Choose Layers → New Layer and press F2 to rename it. Paint a signal indicator there. Lock the Console layer while you work. Use the layer controls to move the new layer above the artwork it should cover.",
    ),
    section(
      "Reveal part of a layer",
      "With Layers focused, uppercase M creates or removes a mask. A blank mask hides the layer. Non-space mask cells reveal matching pixels. On a masked layer, lowercase m toggles the mask. Without a mask the same key merges down, so check the layer first.",
    ),
    section(
      "Preserve the source",
      "Keep the Figmap alongside a flat export. Merge Down combines layers and removes the separate editing boundary. Duplicate a layer first if you want to compare treatments.",
    ),
  ],
  "/project/layout.figmap",
);
add(
  "images",
  "Image import",
  "Convert a local image to text at a fixed width or bring an animated GIF into the timeline.",
  "images",
  [
    section(
      "Convert a screenshot",
      "Download console.png and run the example beside it. Width is measured in terminal columns. True colour keeps the palette of the source.",
      "figby image console.png --width 62 --height 18 --color",
    ),
    section(
      "Try a smaller grid",
      "Each braille character represents eight dots. Compare a dithered version with a plain grayscale ramp.",
      'figby image console.png -b --dither --width 52\nfigby image console.png --grayscale --map " .:+#@"',
    ),
    section(
      "Import a GIF",
      "Choose Import → Animated GIF at welcome. Start with a small animation and inspect the frame delays in the timeline. Save the result as a Figmap before changing the frame count.",
    ),
  ],
  "/project/console.png",
);
group = "Drawing tools";
const tools: [Clip, string, string, string, string, string, string][] = [
  [
    "brush",
    "Brush",
    "B",
    "Paint a single cell or a continuous stroke.",
    "Pick a solid block, set size to one in Props and choose a foreground colour. Press Space for one cell or drag across the canvas.",
    "On a fresh Signals layer paint three short gold rows from columns 12 through 19. Use h then ffdc79 and Enter for the exact colour.",
    "Zoom in to check for gaps, then undo one stroke with Ctrl+Z.",
  ],
  [
    "move",
    "Move",
    "U",
    "Reposition a selection or a whole layer.",
    "Select the layer first. Drag from the object to its new position. Arrow keys move an unselected layer one cell at a time.",
    "Shift the gold signal ten columns to the right. Leave the sky and lettering on their own layers.",
    "If the background moves too, undo and verify the active layer. Content moved beyond the canvas can be clipped.",
  ],
  [
    "rotate",
    "Rotate",
    "R",
    "Turn a selected region or the active layer in quarter turns.",
    "Draw a marquee around the object for a local rotation. Choose Rotate and drag horizontally. Reverse direction to turn the other way.",
    "Turn a short horizontal signal into a vertical marker. Undo to compare the two silhouettes.",
    "Leave enough room for the height and width to swap. Terminal cells change how tall a rotated object looks.",
  ],
  [
    "marquee",
    "Marquee",
    "V",
    "Draw a rectangular selection around a group of cells.",
    "Choose Select in the toolbox. Drag from one corner to the opposite corner, then release.",
    "Select the marker with one clear cell around it. Choose Move to shift just the selected area.",
    "Press Escape to clear the boundary before painting elsewhere.",
  ],
  [
    "lasso",
    "Lasso",
    "L",
    "Trace an irregular shape without catching the surrounding cells.",
    "Hold the mouse down and drag around the outline. Release near the first point to close it.",
    "Follow the outline of the harbour sails. Keep the mast inside and the reflection outside.",
    "Inspect the boundary at a larger zoom. Retrace if the mask cuts across a corner.",
  ],
  [
    "circle",
    "Circle select",
    "C",
    "Draw a circular selection by setting its centre and radius.",
    "Press at the centre and drag outward. The distance from your starting point sets the radius in cells.",
    "Start at the centre of the sun and drag five cells to the right. Release to keep the selection.",
    "Terminal cells are taller than they are wide. For a wider outline, trace the edge with Lasso.",
  ],
  [
    "polygon",
    "Polygon select",
    "P",
    "Define a selection with straight edges and precise corners.",
    "Click at least three vertices. Click the starting point again to close the shape. With Layers open, Enter can toggle layer visibility.",
    "Click the three corners of a sail and a fourth point beside the mast. Close the selection and move it by one cell.",
    "Order the vertices around the perimeter to avoid crossing edges.",
  ],
  [
    "fill",
    "Fill",
    "G",
    "Replace a connected area in the current layer.",
    "Choose Brush, open Props and click Char. Enter # and confirm. Choose Fill and a colour. Fill follows connected cells with the same character. Using the same replacement character leaves the region unchanged.",
    "Select Signals. Press h and enter ff718a. Click the gold marker to replace its connected blocks with pink # characters.",
    "If paint reaches the edge, undo and look for gaps on this layer. A line on another layer cannot contain the fill.",
  ],
  [
    "line",
    "Line",
    "I",
    "Draw a straight stroke between two endpoints.",
    "Set the character in Brush properties, then switch to Line to set the width. Press at the first endpoint, drag to the second and release.",
    "Draw a narrow antenna from column 33 to 52. Add a parallel horizontal rail two cells below it.",
    "Start with a single-cell width. Check both ends before increasing the width.",
  ],
  [
    "eraser",
    "Eraser",
    "E",
    "Clear pixels to reveal the layer below.",
    "Choose Eraser and a small size. Click once for a notch or drag across a larger area.",
    "Cut two gaps into the signal rail. The original sky appears in the gaps.",
    "Painting a dark block would cover the sky. Erasing leaves the lower colour visible when the background changes.",
  ],
  [
    "eyedropper",
    "Eyedropper",
    "D",
    "Pick a colour from the artwork for the next stroke.",
    "Click a coloured cell and inspect the foreground swatch. Return to Brush to use the sample.",
    "Sample the yellow sun, then add a small glint along the upper edge of a sail.",
    "Choose a solid part of the object. A blank cell may lack a foreground colour.",
  ],
  [
    "spray",
    "Spray",
    "A",
    "Scatter marks with a brush radius and density.",
    "In Props raise the size, change Char to a dot and lower the density. Move the pointer as you drag to spread particles along a path.",
    "Spray a short trail of stars above the title on its own layer. Try 20 percent density for the first pass.",
    "Use short passes so you can undo only the last cluster.",
  ],
  [
    "text",
    "Text",
    "T",
    "Place editable text on top of a scene.",
    "Select Text, open the Text tab in the right panel and type a word. Hover over the canvas to preview it, then click to place the block.",
    "Place OK near the indicator. In the Text tab, cycle the font, scale and justification to fit the space.",
    "Save a Figmap before using Rasterize. Rasterizing converts that block to cells for tools like Eraser.",
  ],
  [
    "emitter",
    "Emitter",
    "M",
    "Place a particle source and preview a stream over the canvas.",
    "Select Emitter and click the source location. Use the emitter controls to change wind, lift and colour.",
    "Place the source above the lighthouse. Start with a small upward velocity, then add horizontal drift.",
    "The emitter is a live simulation. Record the editor to preserve the exact performance. A saved Layer FX recipe is separate.",
  ],
  [
    "lighting",
    "Lighting",
    "N",
    "Shade an existing scene with a movable light.",
    "Select Lighting and open Props. Press uppercase G to enter the lighting editor. Press P to add a point light.",
    "Place a light near the beacon. Use + and - to adjust intensity. Press C to cycle the tint and watch the lighter cells respond.",
    "Start with a pale surface. A coloured light multiplies the underlying colour, so a dark surface can hide the effect.",
  ],
  [
    "braille",
    "Braille",
    "K",
    "Draw dots on a 2 × 4 grid within one character.",
    "Position the canvas cursor first. Select Braille and use the arrows to move between dots. Press Space or Enter to toggle the current dot.",
    "Light the first dot, move right and toggle the second. Move down twice and add a thin descending stroke.",
    "A mouse click addresses a whole cell. Use the keyboard for individual dots and check the result with a font that supports braille.",
  ],
];
for (const [slug, title, key, intro, how, exercise, tip] of tools)
  add(
    slug,
    title,
    intro,
    slug,
    [
      section("Use the tool", how),
      section("Try it in the harbour", exercise),
      section("Check your result", tip),
    ],
    "/media/harbour.figmap",
    key,
  );
group = "Animation";
add(
  "timeline",
  "Timeline & keyframes",
  "Capture poses, control frame timing and animate a property between keyframes.",
  "frames",
  [
    section(
      "Capture a pose",
      "Open layout.figmap. Choose Animation → Add Frame. With the timeline visible, use uppercase A to capture another snapshot. Each snapshot holds pixels for every layer.",
    ),
    section(
      "Make a second pose",
      "Select the Planet layer, move it one cell and use the timeline arrows to review the poses. Open Props before pressing uppercase K to open the keyframe editor. Layers can capture K for linking. A captured frame alone does not create a transform keyframe.",
    ),
    section(
      "Animate a property",
      "Choose a property such as position or opacity, press Enter to edit its value and confirm. Set a second value on a later frame of the same layer. Leave frames between them to see the interpolation.",
    ),
    section(
      "Play and export",
      "Use the transport buttons to play, pause, stop or loop. Imported GIF holds use hundredths of a second. Layer FX can generate more than one exported frame per pose without lengthening the hold.",
    ),
  ],
  "/project/layout.figmap",
);
add(
  "layer-effects",
  "Layer effects",
  "Apply independent effects to the visible layers and play them together.",
  "ensemble",
  [
    section(
      "Attach a preset",
      "In the image editor, select a visible unlocked layer with artwork. Open Layer FX in the shortcut strip. Choose Sweep, Coalesce, Fade-in, Dissolve, Glitch or Pulse.",
    ),
    section(
      "Mix visible layers",
      "Speed cycles between 1×, 2× and 0.5×. Set Loop on each layer that should repeat. Play auditions one layer. Play all (All in compact layouts) starts every visible track at zero. A completed one-shot restores the original pixels.",
    ),
    section(
      "Keep editing",
      "Stop retains the recipe. Clear removes it from the selected layer. Save as Figmap to keep the presets. Reopen the project and use Play all to restart.",
    ),
  ],
  "/media/harbour-ensemble.figmap",
);
add(
  "graph",
  "FX graph & scripts",
  "Take a preset apart, change its timing and attach a snapshot to a layer.",
  "studio",
  [
    section(
      "Edit the graph",
      "Press F9 and select Sweep with the arrows. Press e to edit and p to open node properties. Choose Magenta for the sweep and type 850 in the duration field. Confirm with Enter.",
    ),
    section(
      "Use a snapshot",
      "Escape back to the image editor. In Layer FX choose Use current F9 graph. Set half speed for a 1.7 second sweep. A later graph edit needs to be attached again.",
    ),
    section(
      "Run a live effect",
      "F7 opens the effect prompt. F6 opens the script editor. Open a .figfx.toml file with Ctrl+O to load a saved script. In the Effects tab use Play or Stop beside a named effect. Live script playback is separate from the layer recipes used for baking.",
    ),
  ],
  "/media/harbour-motion.figmap",
);
add(
  "fx-scripts",
  "Effect scripts",
  "Try an expression in the editor, then bind an effect to an event in a local script.",
  "script",
  [
    section(
      "Try the editor",
      "With a drawing open, press F6. Ctrl+R replays the sample sequence. Press Escape, then F7 to try the expression below. Press Enter to run it. The canvas target keeps the effect off the menus.",
      "fx::coalesce(800).with_area(canvas)",
    ),
    section(
      "Bind a trigger",
      "Save the following as signal.figfx.toml. Use Ctrl+O to load the file in Figby. The on_save trigger queues this effect when you save a document. Try it on a spare copy.",
      '[[effect]]\nname = "signal"\ntrigger = "on_save"\nsource = "fx::coalesce(800).with_area(canvas)"',
    ),
    section(
      "Test and stop",
      "The Effects tab lists the loaded effects and their triggers. Use Play and Stop beside the name to audition an effect. A loop trigger repeats automatically. To include an effect in a baked file, choose the corresponding layer preset instead.",
    ),
  ],
  "/project/signal.figfx.toml",
);
add(
  "particles",
  "Particles & light",
  "Combine a warm particle trail with a sweep over the harbour.",
  "effects",
  [
    section(
      "Place the source",
      "Open harbour.figmap. Click Emitter, then the top of the lighthouse. Watch the origin of the stream before adjusting the size or colour.",
    ),
    section(
      "Shape the trail",
      "Change one setting at a time. Increase lift to clear the beacon and wind to carry particles out over the sea. Match the gold of the sun.",
    ),
    section(
      "Layer the effect",
      "Use F7 to run a sweep over the live scene. Record this performance as a cast. For a repeatable export, attach the sweep to a layer and use the export dialog.",
    ),
  ],
  "/media/harbour.figmap",
);
add(
  "export",
  "Export & playback",
  "Choose a still, animated image or a terminal-native playback file.",
  "export",
  [
    section(
      "Export an image",
      "Press Ctrl+E. While the suggested filename is selected, press T to cycle PNG, APNG, GIF, TXT and ANSI. Choose the format before typing the filename. Press Enter and wait for the background write.",
    ),
    section(
      "Control timing",
      "For APNG and GIF, F changes the sampling rate, L changes the loop count and P previews playback. Without a timeline the longest visible effect sets the duration. Shorter loops may restart mid-cycle. Layer FX exports default to 25 fps and allow up to 1,500 frames or four million total cells.",
    ),
    section(
      "Bake for the terminal",
      "From the Orbit download folder, bake a flat sequence. The .figseq contains already rendered cells with delays. Keep the .figmap to edit again.",
      "figby bake motion.figmap -o preview.figseq --loop\nfigby play preview.figseq",
    ),
    section(
      "Share a replay",
      "PNG and TXT are stills. APNG and GIF store animated pixels. Animated ANSI is a shell script with timed output. Inspect a script before running it. Asciinema captures an entire terminal session, including the controls.",
    ),
  ],
  "/media/harbour-ensemble.apng",
);
group = "Reference";
add(
  "cli",
  "Command line",
  "Generate banners, control spacing and reuse output in scripts.",
  "cli",
  [
    section(
      "Fonts and width",
      "Use -d to specify a folder, -f for a font and -w for the maximum column count. -l, -c and -r align left, centre and right. A quoted argument keeps a phrase together.",
      'figby -d fonts -f standard -w 72 -c "Orbit control"',
    ),
    section(
      "Spacing",
      "-W preserves full glyph width. -k removes horizontal gaps. -s enables smushing, which merges compatible boundary characters. -m accepts the layout number directly.",
      "figby -W ORBIT\nfigby -k ORBIT\nfigby -s ORBIT",
    ),
    section(
      "Pipes and subcommands",
      "Render text from standard input or use the font, image, bake, play and tui subcommands. Use -- to render a literal subcommand as a word.",
      'printf "Ready" | figby\nfigby -- play\nfigby font --help\nfigby image --help\nfigby play --help',
    ),
  ],
);
add(
  "templates",
  "Templates",
  "Combine a reusable banner with plain text using a .ftmp file.",
  "templates",
  [
    section(
      "Declare the canvas",
      "Use --- lines around a TOML header. Reserve enough rows for the tallest font and enough columns for the widest word. Save this example as orbit.ftmp.",
      '---\n[canvas]\nwidth = 72\nheight = 10\n\n[variables.title]\ntext = "ORBIT"\nfont = "standard"\n---\n{{title}}\nPOSITION  03    |    UPLINK  ONLINE',
    ),
    section(
      "Render and reuse",
      "Render the template to the terminal. Change the text in variables.title and render it again. If the title clips, increase the canvas width.",
      "figby -T orbit.ftmp\nfigby -T orbit.ftmp > screen.txt",
    ),
  ],
  "/project/orbit.ftmp",
);
add(
  "settings",
  "Configuration",
  "Choose the icon set, captions, colour theme and initial brush.",
  "settings",
  [
    section(
      "Find the config",
      "Create config.toml inside $XDG_CONFIG_HOME/figby. When XDG_CONFIG_HOME is unset, use ~/.config/figby. Keep just one copy of each section.",
      '[cli]\noutput_width = 80\n\n[tui]\nicons = "nerd"\ncontrols = "both"\ntheme = "astra"\nundo_limit = 200\n\n[tui.brush]\nsize = 1\ndensity = 35',
    ),
    section(
      "Fix missing icons",
      "Choose a Nerd Font in the terminal or set FIGBY_ICONS=ascii. The web player includes its own icons. Downloaded casts use your terminal font. The environment variable wins over the icon preference. View → Cycle Controls switches between icons, labels and both. Its saved control-style file takes priority over the initial controls setting.",
    ),
    section(
      "Restore a familiar layout",
      "At welcome press W to cycle scenes. Classic is available on small terminals. Use View → Toggle Side Panel to make room and turn off the timeline if the inspector is too short.",
    ),
  ],
);
add(
  "shortcuts",
  "Keyboard shortcuts",
  "Shortcuts depend on the active panel. Uppercase letters matter.",
  "shortcuts",
  [
    section(
      "Welcome",
      "C creates a canvas. N imports a system font. F opens a Figmap. O opens a FIGfont. W cycles the welcome scene. Escape dismisses the menu.",
    ),
    section(
      "Documents and panels",
      "Ctrl+O opens a file, Ctrl+S saves and Ctrl+E opens Export. Alt+F, Alt+V, Alt+L and Alt+A open the File, View, Layers and Animation menus. In the inspector, Tab and Shift+Tab move focus and Enter activates a button.",
    ),
    section(
      "Editor modes",
      "Uppercase W changes the preview in font Overview. With Props open, uppercase K opens keyframes and uppercase G enters lighting in the image editor. F6 opens scripts, F7 runs an effect and F9 opens the graph. Text entry captures printable keys. Press Escape before changing tools.",
    ),
    section(
      "Tool keys",
      tools
        .map(([, title, key]) => key.toLowerCase() + "  " + title)
        .join("   ·   ") +
        ". Switch to Props or use the toolbox if Layers captures a key. For example, l in Layers toggles the lock.",
    ),
  ],
);

group = "Tutorials";
add(
  "tutorials",
  "Build Orbit",
  "Build a miniature flight console in five lessons. Each step adds to the previous one, from the first glyph to a working keyboard interface.",
  "timeline",
  [
    section(
      "Project files",
      "Download the starter archive and extract it into a new directory. It contains the completed Python app, banner, template, editable Figmaps and baked sequences. You can start with the supplied banner if your terminal has different fonts.",
    ),
    section(
      "What you need",
      "Use Figby 6.6.1 or later, a UTF-8 terminal and Python 3.10 or newer with curses on macOS or Linux. The demo uses simulated station data and requires no network connection.",
    ),
  ],
  "/orbit.zip",
);
add(
  "import-font",
  "Import a system font",
  "Choose a typeface on your computer and turn its outlines into text cells. The Orbit example uses Menlo at 12 points.",
  "import-font",
  [
    section(
      "Choose a family",
      "Launch figby --tui in a large terminal. On the Create tab press N for System font. Wait for the list, type Menlo and use the arrows to choose the family. On Linux try an installed monospace family such as DejaVu Sans Mono.",
    ),
    section(
      "Set size and character set",
      "Press Enter to move to Size. Replace the value with 12. Enter advances to Charset. Use Left or Right to select block. One more Enter generates the glyphs and opens the font overview.",
    ),
    section(
      "Save orbit.flf",
      "Use File → Save As and save a new file named orbit.flf in the project folder. Alternatively run this in a clean folder with the same installed family. The redirected output is a FIGfont.",
      'figby --create-font "Menlo" --font-size 12 --create-font-charset block > orbit.flf\nhead -n 1 orbit.flf',
    ),
    section(
      "Check the result",
      "The header should begin with flf2a. A font-not-found message means the family name did not resolve. Use the exact name displayed in the picker, or supply a local file with --create-font-path.",
    ),
  ],
);
add(
  "banner",
  "Render the banner",
  "Use the imported FIGfont to produce the word ORBIT in a 36-column space.",
  "banner",
  [
    section(
      "Preview the word",
      "In Overview press uppercase W. Clear the existing sample with Backspace, type ORBIT and press Enter. Look at the spaces between R and B, then inspect the counter inside the O.",
    ),
    section(
      "Save the rendered text",
      "In the folder containing orbit.flf, tell Figby to look in the current directory. Omit the extension after -f. Keep a generous render width so a long line cannot silently wrap into a second word.",
      "figby -d . -f orbit -w 100 ORBIT > banner.txt\ncat banner.txt",
    ),
    section(
      "Measure the result",
      "The app reserves 36 columns and ten nonblank rows. The sample block characters occupy one column each in a monospace terminal. If yours overflows, try -k or regenerate the font at a smaller size.",
      "python3 -c \"from pathlib import Path; rows=[r.rstrip() for r in Path('banner.txt').read_text().splitlines() if r.strip()]; print(max(map(len,rows)),len(rows))\"",
    ),
  ],
  "/project/banner.txt",
);
add(
  "layout",
  "Compose the interface",
  "Give the banner a home on a 72 × 24 console. Separate permanent artwork from data that changes.",
  "composition",
  [
    section(
      "Divide the screen",
      "Reserve row 1 for the header. Put the title at column 2, row 4. Keep the planet in columns 41–69. Use row 14 as a divider and rows 16–22 for station selection, signal strength and controls. Coordinates start at zero.",
    ),
    section(
      "Build the layers",
      "Open layout.figmap to follow along. Console contains the dividers and headings, Banner holds the text cells, Planet holds the sphere and ring, and Telemetry holds the selected station and chart. Toggle each layer to inspect the boundaries.",
    ),
    section(
      "Print a static console",
      "Save the following as still.py beside banner.txt and run python3 still.py. The renderer leaves room above and below its glyphs. Skip those empty rows, but keep the spaces at the start of each line.",
      '"""Run with python3 still.py from the Orbit project folder."""\nfrom pathlib import Path\n\nlines = Path("banner.txt").read_text(encoding="utf-8").splitlines()\nword = [row.rstrip() for row in lines if row.strip()]\nprint("  ORBIT  /  FLIGHT CONSOLE")\nprint("  " + "─" * 68)\nfor row in word:\n    print("  " + row)\nprint("  " + "─" * 68)\nprint("  ▶ Aurora      Harbour      Solstice")',
    ),
    section(
      "Use your own banner",
      "Extract the Orbit archive. Replace banner.txt beside orbit.py with the word from the previous lesson. The layout function reads each row and positions it independently of the planet. Check the static layout from a terminal at least 72 × 24.",
      "python3 orbit.py --preview",
    ),
    section(
      "Make a variation",
      "In the Figmap, duplicate Planet and hide the original. Use Move to reposition it and Line to extend the ring. Save as a new Figmap. The Python console reads banner.txt and draws its own data. Figmap changes affect the exported artwork.",
    ),
  ],
  "/project/layout.figmap",
);
add(
  "motion",
  "Animate two layers",
  "Sweep the banner into view as the planet assembles. Keep the controls and station names readable.",
  "orbit-motion",
  [
    section(
      "Animate the letters",
      "Select Banner. Open Layer FX, choose Sweep and cycle Speed twice to 0.5×. Turn Loop on. The 500 ms sweep now lasts one second.",
    ),
    section(
      "Bring in the planet",
      "Select Planet with the next-layer button. Choose Coalesce, set 0.5× and turn Loop on. Click Play all. Both layers return to the start together. Coalesce varies the order in which cells appear, so the planet may look different on each bake. Stop and save as motion.figmap.",
    ),
    section(
      "Bake the intro",
      "Bake one pass and hold the last frame for a second. A loop flag on an individual layer controls sampling. The CLI --loop flag controls replay of the entire sequence.",
      "figby bake motion.figmap -o intro.figseq --hold-last 1\nfigby play intro.figseq",
    ),
    section(
      "Try another treatment",
      "Open F9 and adjust the sweep colour. Apply the graph snapshot back to Banner. Compare the new loop against the supplied project.",
    ),
  ],
  "/project/motion.figmap",
);
add(
  "app",
  "Run the TUI app",
  "Connect the banner to a keyboard-driven station selector. The signal chart runs locally with simulated data.",
  "interface",
  [
    section(
      "Start Orbit",
      "Unzip the project and open its orbit directory. Keep banner.txt beside orbit.py. To include the animated startup, bake a one-shot intro before launching the app.",
      "figby bake motion.figmap -o intro.figseq --hold-last 1\nfigby play intro.figseq && python3 orbit.py",
    ),
    section(
      "Wire up the keys",
      "For a smaller implementation, create selector.py in the same folder and run python3 selector.py. The layout function in orbit.py returns column, row, colour and text. This first pass uses reverse video for the selected station. Redraw after each key and keep the selection in range with modulo.",
      'import curses\nfrom orbit import layout\n\ndef run(screen):\n    station = 0\n    while True:\n        screen.erase()\n        for x, y, colour, text in layout(station, 0):\n            style = curses.A_REVERSE if text.startswith("▶") else 0\n            screen.addstr(y, x, text, style)\n        key = screen.getch()\n        if key == ord("q"):\n            return\n        if key == curses.KEY_DOWN:\n            station = (station + 1) % 3\n        if key == curses.KEY_UP:\n            station = (station - 1) % 3\n\ncurses.wrapper(run)',
    ),
    section(
      "Move the signal",
      "In the full example, screen.timeout(120) lets getch return even when no key arrives. On each pass increment tick unless paused. Passing tick into layout advances the waveform without moving the station cursor.",
    ),
    section(
      "Try the keys",
      "Press Down or j to switch from Aurora to Harbour. Press Space to freeze the signal. Switch stations again, resume and press q to quit. If the app asks for room, resize the terminal to at least 72 × 24.",
    ),
    section(
      "Change the interface",
      "In orbit.py, find the list of three station names inside layout(). Change Harbour to Meridian and run the program again. The selected row and frequency use the same index. Add a fourth station by extending the frequency list and replacing the modulo 3 navigation with the station count.",
    ),
    section(
      "Share your work",
      "Bundle your script with its rendered banner. Include the editable project separately for collaborators. A viewer only needs Figby for the optional animated intro.",
    ),
  ],
  "/orbit.zip",
);
group = "Examples";
add(
  "examples",
  "Example gallery",
  "Open a finished scene, replay its construction or download an editable starting point.",
  "build",
  [
    section(
      "Harbour at sunset",
      "The six-layer harbour starts with long bands of colour. Watch the sun, sails and lettering appear one layer at a time. Download the source below or try one of the variations.",
    ),
    section(
      "Using the downloads",
      "Press F on the welcome screen to open a Figmap. Choose Layer FX → Play all to run attached effects. An APNG opens in a compatible browser. Extract the Orbit archive to run its Python app.",
    ),
  ],
  "/media/harbour.figmap",
);
export const pathFor = (slug: string) =>
  slug === "introduction" ? "/" : "/" + slug;
export const groups = [...new Set(pages.map((p) => p.group))];
export const find = (slug: string) => pages.find((p) => p.slug === slug)!;
