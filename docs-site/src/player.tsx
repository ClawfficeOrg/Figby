import { useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  Play,
  Pause,
  Maximize,
  Minimize,
  TerminalSquare,
  RotateCcw,
  LoaderCircle,
} from "lucide-react";
import clips from "./clips.json";
export type Clip = keyof typeof clips;
const stamp = (t: number) =>
  Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
type Event = [number, string, string];
export function Player({ clip, label }: { clip: Clip; label: string }) {
  const { source, start, duration, cols, rows, steps } = clips[clip];
  const cast = source === "dusk" ? "/dusk.cast" : "/media/" + source + ".cast";
  const host = useRef<HTMLDivElement>(null),
    box = useRef<HTMLDivElement>(null);
  const [format, setFormat] = useState<"Terminal" | "GIF">("Terminal");
  const [time, setTime] = useState(0),
    [speed, setSpeed] = useState(1),
    [playing, setPlaying] = useState(false);
  const [ready, setReady] = useState(false),
    [loaded, setLoaded] = useState(false),
    [failed, setFailed] = useState(false),
    [full, setFull] = useState(false);
  const clock = useRef(0),
    paint = useRef<(t: number) => void>(() => {});
  function change(t: number) {
    clock.current = t;
    setTime(t);
    paint.current(t);
  }
  function startPlayer() {
    if (time >= duration) change(0);
    setLoaded(true);
    setPlaying(!playing);
  }
  const gif = format === "GIF";
  const nextStep = steps.findIndex((step) => step.at > time);
  const currentStep = (nextStep < 0 ? steps.length : nextStep) - 1;
  function playFrom(at: number) {
    setLoaded(true);
    change(at);
    setPlaying(true);
  }
  useEffect(() => {
    const handler = () => setFull(document.fullscreenElement === box.current);
    document.addEventListener("fullscreenchange", handler);
    return () => document.removeEventListener("fullscreenchange", handler);
  }, []);
  useEffect(() => {
    if (!loaded || gif) return;
    let alive = true,
      dispose = () => {};
    const abort = new AbortController();
    async function boot() {
      const [{ Terminal, Ghostty }, wasm, raw] = await Promise.all([
        import("ghostty-web"),
        import("ghostty-web/ghostty-vt.wasm?url"),
        fetch(cast, { signal: abort.signal }).then((r) => {
          if (!r.ok) throw Error();
          return r.text();
        }),
      ]);
      const ghostty = await Ghostty.load(wasm.default);
      // Ghostty measures cells when opening the canvas. Load both faces first.
      await Promise.all([
        document.fonts.load("16px FigMono"),
        document.fonts.load("16px FigbyIcons", "\uf1fc"),
      ]);
      if (!alive || !host.current) return;
      let absolute = 0;
      const frames: { at: number; data: string }[] = [];
      for (const line of raw.trim().split("\n").slice(1)) {
        const [dt, kind, data] = JSON.parse(line) as Event;
        absolute += dt;
        // A chapter can end at the exact time of the next clear-screen event.
        if (
          absolute > start + duration + 0.0001 ||
          (kind === "m" && absolute >= start + duration - 0.0001)
        )
          break;
        if (kind === "o") frames.push({ at: absolute - start, data });
      }
      if (!frames.length) throw Error();
      const term = new Terminal({
        ghostty,
        cols,
        rows,
        disableStdin: true,
        fontSize: 16,
        fontFamily: "FigMono, FigbyIcons, monospace",
        scrollback: 0,
        theme: { background: "#0c1021", foreground: "#f5f5ff" },
      });
      dispose = () => term.dispose();
      term.open(host.current);
      let index = 0,
        last = -1;
      paint.current = (t) => {
        if (t < last) {
          term.reset();
          index = 0;
        }
        last = t;
        let batch = "";
        while (index < frames.length && frames[index].at <= t + 0.0001)
          batch += frames[index++].data;
        if (batch) term.write(batch);
      };
      paint.current(clock.current);
      setReady(true);
    }
    boot().catch(() => {
      if (alive) {
        setFailed(true);
        setFormat("GIF");
        setPlaying(true);
      }
    });
    return () => {
      alive = false;
      abort.abort();
      dispose();
      paint.current = () => {};
    };
  }, [cast, loaded, gif, start, duration, cols, rows]);
  useEffect(() => {
    if (!playing || !ready || gif) return;
    let frame = 0;
    let last: number | undefined;
    function tick(t: number) {
      clock.current = Math.min(
        duration,
        clock.current + ((t - (last ?? t)) / 1000) * speed,
      );
      last = t;
      paint.current(clock.current);
      setTime(clock.current);
      if (clock.current >= duration) {
        setPlaying(false);
        return;
      }
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, ready, speed, gif, duration]);
  const waiting = loaded && !ready && !gif;
  const toggle = () => {
    setFormat(gif ? "Terminal" : "GIF");
    setTime(0);
    clock.current = 0;
    setReady(false);
    setLoaded(true);
    setPlaying(true);
  };
  const status = playing
    ? gif
      ? "Stop"
      : "Pause"
    : time >= duration
      ? "Replay"
      : "Play";
  return (
    <div ref={box} className="player" aria-label={label} role="region">
      <div
        className="screen"
        style={
          {
            aspectRatio: cols + "/" + rows * 2,
            "--ratio": cols / (rows * 2),
          } as React.CSSProperties
        }
      >
        <div ref={host} className="terminal" aria-hidden inert />
        {(gif || !ready) && (
          <img
            alt={label}
            src={
              gif && playing
                ? "/clips/" + clip + ".gif"
                : clip === "dusk"
                  ? "/dusk.svg"
                  : "/clips/" + clip + ".png"
            }
          />
        )}
        <button
          className="surface"
          aria-label={status + " " + label}
          onClick={startPlayer}
        >
          {waiting && <LoaderCircle className="spin" />}
        </button>
      </div>
      <div className="transport">
        <button title={status} aria-label={status} onClick={startPlayer}>
          {playing ? (
            <Pause fill="currentColor" />
          ) : time >= duration ? (
            <RotateCcw />
          ) : (
            <Play fill="currentColor" />
          )}
        </button>
        {gif ? (
          <span className="gifNote">
            {failed ? "Terminal unavailable · " : ""}GIF{" "}
            {playing ? "loop" : "stopped"}
          </span>
        ) : (
          <>
            <span className="time">
              {stamp(time >= duration ? Math.ceil(duration) : time)} <i>/</i>{" "}
              {stamp(Math.ceil(duration))}
            </span>
            <input
              type="range"
              aria-label="Seek replay"
              min="0"
              max={duration}
              step=".01"
              value={time}
              style={{
                background:
                  "linear-gradient(to right,var(--mint) " +
                  (time / duration) * 100 +
                  "%,#383c4b 0%)",
              }}
              onChange={(e) => {
                setLoaded(true);
                change(+e.target.value);
              }}
            />
            <button
              className="speed"
              aria-label="Playback speed"
              title="Playback speed"
              onClick={() => setSpeed(speed === 2 ? 0.5 : speed + 0.5)}
            >
              {speed}×
            </button>
          </>
        )}
        <button
          className="format"
          aria-label={gif ? "Switch to terminal" : "Switch to GIF"}
          title={gif ? "Use Ghostty terminal" : "Switch to animated GIF"}
          onClick={toggle}
        >
          <TerminalSquare />
          {format}
          <span>⇄</span>
        </button>
        <button
          className="expand"
          aria-label={full ? "Exit fullscreen" : "Fullscreen"}
          onClick={() =>
            full ? document.exitFullscreen() : box.current?.requestFullscreen()
          }
        >
          {full ? <Minimize /> : <Maximize />}
        </button>
      </div>
      {steps.length > 0 && (
        <details className="walkthrough">
          <summary title="Show walkthrough steps">
            <span>
              {gif
                ? steps.length + " steps"
                : `Step ${currentStep + 1}/${steps.length}`}
            </span>
            {gif ? "Follow along with the GIF" : steps[currentStep].text}
            <ChevronDown />
          </summary>
          <ol aria-label="Walkthrough steps">
            {steps.map(({ at, text }, i) => (
              <li key={at}>
                {gif ? (
                  <span>
                    {i + 1}. {text}
                  </span>
                ) : (
                  <button
                    aria-current={i === currentStep ? "step" : undefined}
                    onClick={() => playFrom(at)}
                  >
                    <span>{stamp(at)}</span>
                    {text}
                  </button>
                )}
              </li>
            ))}
          </ol>
        </details>
      )}
    </div>
  );
}
