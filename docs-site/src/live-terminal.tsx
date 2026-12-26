import { useEffect, useRef, useState } from "react";
import { Check, Copy, Eraser, LoaderCircle } from "lucide-react";
import type { Terminal } from "ghostty-web";
import type { WebApp } from "./generated/figby";

const move = (row: number, col: number) => "\x1b[" + row + ";" + col + "H";
const mint = "\x1b[38;2;130;235;202m";
const soft = "\x1b[38;2;144;155;186m";
const reset = "\x1b[0m";
function paint(term: Terminal, app: WebApp, touch: boolean) {
  const { cols, rows } = term;
  const width = Math.max(1, cols - 4);
  const banner = app.banner().split("\n");
  const length = Math.max(...banner.map((line) => line.trimEnd().length));
  const left = Math.max(2, Math.floor((cols - length) / 2) + 1);
  const compact = rows < banner.length + 7;
  const prompt = touch ? -1 : compact ? 1 : 3;
  const start = Math.max(
    prompt + 2,
    Math.floor((rows - banner.length) / 2) + 1,
  );
  let frame = "\x1b[?25l\x1b[2J";
  if (!touch) {
    const text = Array.from(app.text());
    const cursor = app.cursor();
    const offset = Math.max(0, cursor - width + 2);
    const visible = text.slice(offset, offset + width - 1);
    if (!compact) frame += move(1, 2) + soft + "BANNER TEXT";
    frame +=
      move(prompt, 2) +
      mint +
      "> " +
      reset +
      visible.slice(0, cursor - offset).join("") +
      "\x1b7" +
      visible.slice(cursor - offset).join("") +
      move(prompt + 1, 2) +
      soft +
      "─".repeat(width);
  }
  const clipped = length > width || start + banner.length - 1 > rows;
  for (const [i, line] of banner.entries()) {
    if (start + i > rows) break;
    const color =
      "\x1b[38;2;" +
      (130 + i * 6) +
      ";" +
      (235 - i * 8) +
      ";" +
      Math.min(255, 202 + i * 7) +
      "m";
    frame += move(start + i, left) + color + line.slice(0, width).trimEnd();
  }
  term.write(frame + reset + (touch ? "" : "\x1b8\x1b[?25h"));
  return clipped;
}

export function LiveTerminal() {
  const touchText = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const host = useRef<HTMLDivElement>(null);
  const session = useRef<{
    app: WebApp;
    term: Terminal;
    redraw: () => void;
  } | null>(null);
  const [fonts, setFonts] = useState<string[]>([]);
  const [selected, select] = useState(0);
  const [clipped, setClipped] = useState(false);
  const [error, fail] = useState(false);
  const [attempt, retry] = useState(0);
  const [copy, setCopy] = useState("Copy banner");
  useEffect(() => {
    let closed = false;
    const node = host.current!;
    let term: Terminal | undefined;
    let app: WebApp | undefined;
    let observer: ResizeObserver | undefined;
    async function boot() {
      const [{ Terminal, Ghostty, FitAddon }, wasm, figby] = await Promise.all([
        import("ghostty-web"),
        import("ghostty-web/ghostty-vt.wasm?url"),
        import("./generated/figby.js"),
      ]);
      const [ghostty] = await Promise.all([
        Ghostty.load(wasm.default),
        figby.default(),
        document.fonts.load("15px FigMono"),
      ]);
      if (closed) return;
      const editor = (app = new figby.WebApp());
      const terminal = (term = new Terminal({
        ghostty,
        cols: 40,
        rows: 12,
        fontFamily: "FigMono, monospace",
        fontSize: 15,
        cursorBlink: true,
        cursorStyle: "bar",
        scrollback: 0,
        theme: {
          background: "#0c1021",
          foreground: "#f5f5ff",
          cursor: "#82ebca",
        },
      }));
      const fit = new FitAddon();
      terminal.loadAddon(fit);
      terminal.open(node);
      // Ghostty creates a second focusable input for selection and paste.
      node.querySelector("textarea")?.setAttribute("tabindex", "-1");
      node.setAttribute("aria-label", "Live Figby terminal");
      terminal.write("\x1b[?1049h");
      const redraw = () => {
        setText(editor.text());
        select(editor.selected);
        setClipped(paint(terminal, editor, !!touchText.current?.offsetWidth));
      };
      terminal.onResize(redraw);
      terminal.onData((data) => {
        editor.input(data);
        setCopy("Copy banner");
        redraw();
      });
      // FitAddon skips observations during its resize debounce. A rapid
      // change of dock can otherwise leave the canvas at its old dimensions.
      observer = new ResizeObserver(() => {
        const next = fit.proposeDimensions();
        if (
          next &&
          (terminal.cols !== next.cols || terminal.rows !== next.rows)
        )
          terminal.resize(next.cols, next.rows);
      });
      observer.observe(node);
      session.current = { app: editor, term: terminal, redraw };
      setFonts(editor.fonts());
      redraw();
      terminal.focus();
    }
    boot().catch((err) => {
      if (!closed) {
        console.error("Figby Web could not start", err);
        fail(true);
      }
    });
    return () => {
      closed = true;
      observer?.disconnect();
      session.current = null;
      term?.dispose();
      app?.free();
      node.replaceChildren();
    };
  }, [attempt]);
  function change(update: (app: WebApp) => void) {
    const live = session.current;
    if (!live) return;
    update(live.app);
    setCopy("Copy banner");
    live.redraw();
    if (touchText.current?.offsetWidth) touchText.current.focus();
    else live.term.focus();
  }
  async function copyBanner() {
    if (!session.current) return;
    try {
      await navigator.clipboard.writeText(session.current.app.banner());
      setCopy("Copied");
    } catch {
      setCopy("Copy failed");
    }
  }
  return (
    <>
      <div className="live-commands">
        <label>
          Font
          <select
            aria-label="Banner font"
            value={selected}
            disabled={!fonts.length}
            onChange={(e) =>
              change((app) => {
                app.selected = Number(e.target.value);
              })
            }
          >
            {fonts.map((name, i) => (
              <option key={name} value={i}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <button
          title="Clear text"
          aria-label="Clear text"
          disabled={!fonts.length}
          onClick={() => change((app) => app.input("\x15"))}
        >
          <Eraser />
          <span>Clear</span>
        </button>
        <button
          title={copy}
          aria-label={copy}
          disabled={!fonts.length}
          onClick={copyBanner}
        >
          {copy === "Copied" ? <Check /> : <Copy />}
          <span>{copy}</span>
        </button>
      </div>
      <input
        ref={touchText}
        className="touch-text"
        type="text"
        aria-label="Banner text"
        disabled={!fonts.length}
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        placeholder="Enter banner text"
        value={text}
        maxLength={128}
        onChange={(event) =>
          change((app) => {
            app.input("\x15");
            app.input(event.target.value);
          })
        }
      />
      <div className="live-screen">
        <div
          ref={host}
          className="live-host"
          role="group"
          aria-label="Live Figby terminal"
          onKeyDownCapture={(event) => {
            // Let Tab leave the terminal instead of encoding it as VT input.
            if (event.key === "Tab") event.stopPropagation();
          }}
        />
        {error ? (
          <div className="live-notice" role="alert">
            Could not load Figby Web.
            <button
              onClick={() => {
                fail(false);
                retry((n) => n + 1);
              }}
            >
              Retry
            </button>
          </div>
        ) : (
          !fonts.length && (
            <div className="live-notice" role="status">
              <LoaderCircle className="spin" />
              Starting Figby Web…
            </div>
          )
        )}
      </div>
      <div className="live-hint">
        {clipped
          ? "Preview clipped · Copy for full banner"
          : "Type to edit · ↑ ↓ change font"}
        <span>Ghostty WASM</span>
      </div>
    </>
  );
}
