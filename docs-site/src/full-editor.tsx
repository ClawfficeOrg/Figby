import { useEffect, useRef, useState } from "react";
import { LoaderCircle, Maximize, Minimize } from "lucide-react";
import { LiveTerminal } from "./live-terminal";

const names: Record<string, string> = {
  ArrowUp: "Up",
  ArrowDown: "Down",
  ArrowLeft: "Left",
  ArrowRight: "Right",
  Escape: "Esc",
  Backspace: "Backspace",
  Tab: "Tab",
  Enter: "Enter",
  Delete: "Delete",
  Home: "Home",
  End: "End",
  Insert: "Insert",
  PageUp: "PageUp",
  PageDown: "PageDown",
};
function modifiers(e: KeyboardEvent | MouseEvent) {
  return (
    Number(e.shiftKey) +
    2 * Number(e.ctrlKey || e.metaKey) +
    4 * Number(e.altKey)
  );
}

function Editor({ active }: { active: boolean }) {
  const screen = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState("loading");
  const [saved, report] = useState("Browser storage");
  const [retry, start] = useState(0);
  const worker = useRef<Worker | null>(null);
  useEffect(() => {
    worker.current?.postMessage({ pause: !active });
    if (active) host.current?.focus({ preventScroll: true });
  }, [active]);
  useEffect(() => {
    const node = host.current!,
      box = screen.current!;
    let disposed = false,
      release = () => {};
    const controller = new AbortController();
    const options = { signal: controller.signal, capture: true };
    async function open() {
      const [{ Terminal, Ghostty }, wasm] = await Promise.all([
        import("ghostty-web"),
        import("ghostty-web/ghostty-vt.wasm?url"),
      ]);
      const [ghostty] = await Promise.all([
        Ghostty.load(wasm.default),
        document.fonts.load("16px FigMono"),
        document.fonts.load("16px FigbyIcons", "\uf1fc"),
      ]);
      if (disposed) return;
      const term = new Terminal({
        ghostty,
        cols: 112,
        rows: 40,
        disableStdin: true,
        fontFamily: "FigMono, FigbyIcons, monospace",
        fontSize: 16,
        scrollback: 0,
        theme: { background: "#0c1021", foreground: "#f5f5ff" },
      });
      term.open(node);
      const thread = new Worker(
        new URL("./editor.worker.ts", import.meta.url),
        { type: "module" },
      );
      worker.current = thread;
      const canvas = node.querySelector("canvas")!;
      const send = (event: unknown) => thread.postMessage({ event });
      thread.onerror = () => setStatus("failed");
      thread.onmessage = ({ data }) => {
        if (disposed) return;
        if (data.bytes) term.write(data.bytes);
        if (data.ready) setStatus("ready");
        if (data.quit) setStatus("quit");
        if (data.failed) setStatus("failed");
        if (data.saved) report("Saved in browser · " + data.saved);
        if (data.storageError)
          report("Browser save failed · Check storage space");
      };
      // Browser keys map to editor events, including shortcuts reserved by
      // browsers. Keep paste text separate from key commands.
      box.addEventListener(
        "keydown",
        (e) => {
          if (e.isComposing || (e.key === "Tab" && e.ctrlKey)) return;
          if (e.ctrlKey && e.shiftKey && e.code === "Space") {
            e.preventDefault();
            e.stopPropagation();
            document
              .querySelector<HTMLButtonElement>(".editor-modes button")
              ?.focus();
            return;
          }
          if (e.key === "Escape" && document.fullscreenElement) return;
          if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "v") return;
          const code =
            e.key === "Tab" && e.shiftKey
              ? "BackTab"
              : (names[e.key] ??
                (/^F\d+$/.test(e.key)
                  ? { F: Number(e.key.slice(1)) }
                  : Array.from(e.key).length === 1
                    ? { Char: e.key }
                    : null));
          if (!code) return;
          e.preventDefault();
          e.stopPropagation();
          send({ Key: [code, modifiers(e)] });
        },
        options,
      );
      box.addEventListener(
        "paste",
        (e) => {
          e.preventDefault();
          e.stopPropagation();
          const text = e.clipboardData?.getData("text/plain");
          if (text) send({ Paste: text });
        },
        options,
      );
      const mouse = (e: MouseEvent, kind: unknown) => {
        const rect = canvas.getBoundingClientRect();
        const col = Math.min(
          term.cols - 1,
          Math.max(
            0,
            Math.floor(((e.clientX - rect.left) * term.cols) / rect.width),
          ),
        );
        const row = Math.min(
          term.rows - 1,
          Math.max(
            0,
            Math.floor(((e.clientY - rect.top) * term.rows) / rect.height),
          ),
        );
        send({ Mouse: [kind, col, row, modifiers(e)] });
      };
      let button = "Left";
      canvas.addEventListener(
        "pointerdown",
        (e) => {
          e.preventDefault();
          node.focus({ preventScroll: true });
          canvas.setPointerCapture(e.pointerId);
          button = ["Left", "Middle", "Right"][e.button] ?? "Left";
          mouse(e, { Down: button });
        },
        options,
      );
      canvas.addEventListener(
        "pointermove",
        (e) => mouse(e, e.buttons ? { Drag: button } : "Moved"),
        options,
      );
      canvas.addEventListener(
        "pointerup",
        (e) => mouse(e, { Up: button }),
        options,
      );
      canvas.addEventListener(
        "pointercancel",
        (e) => mouse(e, { Up: button }),
        options,
      );
      canvas.addEventListener(
        "contextmenu",
        (e) => e.preventDefault(),
        options,
      );
      box.addEventListener(
        "wheel",
        (e) => {
          e.preventDefault();
          e.stopPropagation();
          mouse(e, e.deltaY > 0 ? "ScrollDown" : "ScrollUp");
        },
        { ...options, passive: false },
      );
      function fit() {
        const { clientWidth: w, clientHeight: h } = box;
        if (!w || !h) return;
        const cols = Math.min(200, Math.max(110, Math.floor(w / 8)));
        const rows = Math.min(80, Math.max(36, Math.floor(h / 16)));
        if (cols !== term.cols || rows !== term.rows) term.resize(cols, rows);
        const scale = Math.min(w / cols, h / (rows * 2));
        node.style.width = cols * scale + "px";
        node.style.height = rows * 2 * scale + "px";
        thread.postMessage({ cols, rows });
      }
      const resize = new ResizeObserver(fit);
      resize.observe(box);
      fit();
      node.focus({ preventScroll: true });
      release = () => {
        resize.disconnect();
        term.dispose();
        thread.postMessage({ stop: true });
        worker.current = null;
      };
    }
    open().catch((error) => {
      if (!disposed) {
        console.error(error);
        setStatus("failed");
      }
    });
    return () => {
      disposed = true;
      controller.abort();
      release();
      node.replaceChildren();
    };
  }, [retry]);
  return (
    <>
      <div ref={screen} className="editor-screen">
        <div
          ref={host}
          className="editor-host"
          tabIndex={0}
          role="application"
          aria-label="Figby editor"
        />
        {status !== "ready" && (
          <div className="live-notice" role="status">
            {status === "loading" ? (
              <>
                <LoaderCircle className="spin" />
                Starting Figby…
              </>
            ) : (
              <>
                {status === "quit"
                  ? "Editor closed"
                  : "Could not open the editor. Check browser storage."}
                <button
                  onClick={() => {
                    report("Browser storage");
                    setStatus("loading");
                    start((n) => n + 1);
                  }}
                >
                  Restart
                </button>
              </>
            )}
          </div>
        )}
      </div>
      <div className="editor-status">
        <span role="status" title={saved}>
          {saved}
        </span>
        <button
          disabled={status !== "ready"}
          title="Save in browser storage (Ctrl S)"
          onClick={() => {
            worker.current?.postMessage({ event: { Key: [{ Char: "s" }, 2] } });
            host.current?.focus({ preventScroll: true });
          }}
        >
          Save <kbd>Ctrl S</kbd>
        </button>
      </div>
    </>
  );
}

function hostFocus() {
  document
    .querySelector<HTMLElement>(".editor-host")
    ?.focus({ preventScroll: true });
}
export function EditorPane() {
  const [full, setFull] = useState(true);
  const [expanded, expand] = useState(false);
  useEffect(() => {
    const onChange = () => {
      expand(!!document.fullscreenElement);
      if (document.fullscreenElement?.id === "figby-web") hostFocus();
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);
  return (
    <>
      <div className="editor-modes">
        <button
          aria-pressed={full}
          onClick={() => {
            setFull(true);
            hostFocus();
          }}
        >
          Full TUI
        </button>
        <button aria-pressed={!full} onClick={() => setFull(false)}>
          Banner
        </button>
        <button
          aria-label={expanded ? "Exit fullscreen" : "Fullscreen editor"}
          onClick={() =>
            expanded
              ? document.exitFullscreen()
              : document.getElementById("figby-web")?.requestFullscreen()
          }
        >
          {expanded ? <Minimize /> : <Maximize />}
        </button>
      </div>
      <div className="editor-panel" hidden={!full}>
        <Editor active={full} />
      </div>
      {!full && <LiveTerminal />}
    </>
  );
}
