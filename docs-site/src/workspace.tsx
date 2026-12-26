import { Outlet } from "@tanstack/react-router";
import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import {
  PanelLeft,
  PanelRight,
  PanelTop,
  PanelBottom,
  SquareTerminal,
  X,
} from "lucide-react";
import { LiveTerminal } from "./live-terminal";
import "./workspace.css";

const sides = {
  left: PanelLeft,
  right: PanelRight,
  top: PanelTop,
  bottom: PanelBottom,
};
type Side = keyof typeof sides;
const Split = createContext({ open: false, toggle: () => {} });
export function SplitButton() {
  const { open, toggle } = useContext(Split);
  return (
    <button
      className="split-button"
      aria-expanded={open}
      aria-controls={open ? "figby-web" : undefined}
      aria-label={open ? "Close Figby Web" : "Open Figby Web in split view"}
      onClick={toggle}
    >
      <SquareTerminal />
      <span>Figby Web</span>
    </button>
  );
}

// The root route stays mounted when moving between the landing page and a guide.
export function Workspace() {
  const [side, setSide] = useState<Side | null>(null);
  const [size, setSize] = useState(50);
  const lastSide = useRef<Side | null>(null);
  const scroll = useRef<number | null>(null);
  const open = !!side;
  const horizontal = side === "left" || side === "right";
  const reverse = side === "right" || side === "bottom";
  function toggle() {
    const docs = document.querySelector(".layout");
    scroll.current = open ? (docs?.scrollTop ?? 0) : window.scrollY;
    if (side) lastSide.current = side;
    setSide(
      open
        ? null
        : (lastSide.current ?? (window.innerWidth < 850 ? "bottom" : "right")),
    );
  }
  useLayoutEffect(() => {
    if (scroll.current === null) return;
    if (open) document.querySelector(".layout")?.scrollTo(0, scroll.current);
    else {
      window.scrollTo(0, scroll.current);
      document
        .querySelector<HTMLButtonElement>(".split-button")
        ?.focus({ preventScroll: true });
    }
    scroll.current = null;
  }, [open]);
  function resize(value: number) {
    setSize(Math.min(70, Math.max(30, Math.round(value))));
  }
  return (
    <Split.Provider value={{ open, toggle }}>
      <div
        className="workspace"
        data-dock={side}
        style={{ "--size": size + "%", "--ratio": size / 100 } as CSSProperties}
      >
        <Outlet />
        {side && (
          <>
            <div
              className="divider"
              tabIndex={0}
              role="separator"
              aria-label="Resize Figby Web"
              aria-orientation={horizontal ? "vertical" : "horizontal"}
              aria-valuemin={30}
              aria-valuemax={70}
              aria-valuenow={size}
              onDoubleClick={() => setSize(50)}
              onPointerDown={(e) =>
                e.currentTarget.setPointerCapture(e.pointerId)
              }
              onPointerMove={(e) => {
                if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
                const top =
                  document.querySelector("header")?.getBoundingClientRect()
                    .bottom ?? 0;
                const fraction = horizontal
                  ? e.clientX / window.innerWidth
                  : (e.clientY - top) / (window.innerHeight - top);
                resize(100 * (reverse ? 1 - fraction : fraction));
              }}
              onKeyDown={(e) => {
                const keys = horizontal
                  ? ["ArrowLeft", "ArrowRight"]
                  : ["ArrowUp", "ArrowDown"];
                if (!keys.includes(e.key)) return;
                e.preventDefault();
                resize(
                  size + (e.key === keys[0] ? -5 : 5) * (reverse ? -1 : 1),
                );
              }}
            />
            <div id="figby-web" role="region" aria-label="Figby Web">
              <div className="dock-tools">
                <strong>
                  <SquareTerminal /> Figby Web
                </strong>
                <div role="group" aria-label="Pane position">
                  {Object.entries(sides).map(([name, Icon]) => (
                    <button
                      key={name}
                      aria-label={"Dock " + name}
                      title={"Dock " + name}
                      aria-pressed={side === name}
                      onClick={() => setSide(name as Side)}
                    >
                      <Icon />
                    </button>
                  ))}
                </div>
                <button
                  aria-label="Close pane"
                  title="Close pane"
                  onClick={toggle}
                >
                  <X />
                </button>
              </div>
              <LiveTerminal />
            </div>
          </>
        )}
      </div>
    </Split.Provider>
  );
}
