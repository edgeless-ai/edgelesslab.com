"use client";

// NOTICE: Adapted from vercel-labs/tui, apps/docs/src/components/live-example/live-terminal.tsx
// (Apache-2.0). Modified for touch controls and preserving rounds while hidden. See tui-LICENSE.txt.
import "@wterm/react/css";
import { GhosttyCore } from "@wterm/ghostty";
import { Terminal, useTerminal } from "@wterm/react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { FromWorker, Locator, Phase, ToWorker } from "./protocol";

const arrows = [["up", "↑", "A"], ["left", "←", "D"], ["down", "↓", "B"], ["right", "→", "C"]] as const;
const statusText = {
  loading: "Loading terminal…", title: "Ready to play", handoff: "Choose a marked ant",
  playing: "Carry the sugar to the east crack", caught: "The hunter found you",
  escaped: "Sugar delivered", sealed: "The crack closed", quit: "Round closed",
  error: "The terminal could not start.",
};

export function LiveTerminal() {
  const [run, setRun] = useState(0);
  return <Round key={run} reopen={() => setRun(value => value + 1)} />;
}

function Round({ reopen }: { reopen: () => void }) {
  const { ref, write, focus } = useTerminal();
  const frame = useRef<HTMLDivElement>(null);
  const worker = useRef<Worker | null>(null);
  const grid = useRef({ columns: 80, rows: 24 });
  const repeat = useRef<ReturnType<typeof setInterval> | null>(null);
  const [phase, setPhase] = useState<Phase | "loading" | "quit" | "error">("loading");
  const [surface, setSurface] = useState<HTMLElement | null>(null);
  const [locator, setLocator] = useState<Locator | null>(null);
  const [core, setCore] = useState<GhosttyCore | null>(null);
  const [ready, setReady] = useState(false);
  const [seen, setSeen] = useState(false);
  const [onScreen, setOnScreen] = useState(false);
  const [tabVisible, setTabVisible] = useState(true);
  const active = onScreen && tabVisible;

  function post(message: ToWorker) { worker.current?.postMessage(message); }
  function input(data: string) { post({ type: "data", data }); }
  function stopRepeat() {
    if (repeat.current !== null) clearInterval(repeat.current);
    repeat.current = null;
  }

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      setOnScreen(entry.isIntersecting);
      if (entry.isIntersecting) setSeen(true);
    });
    observer.observe(frame.current!);
    const visibility = () => setTabVisible(!document.hidden);
    document.addEventListener("visibilitychange", visibility);
    visibility();
    return () => { observer.disconnect(); document.removeEventListener("visibilitychange", visibility); };
  }, []);

  useEffect(() => {
    if (!seen) return;
    let current = true;
    GhosttyCore.load().then(loaded => { if (current) setCore(loaded); })
      .catch(() => { if (current) setPhase("error"); });
    return () => { current = false; };
  }, [seen]);

  useEffect(() => {
    if (!ready || !active) {
      post({ type: "active", active: false });
      stopRepeat();
      return;
    }
    if (worker.current) {
      post({ type: "active", active: true });
      return;
    }
    const instance = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
    worker.current = instance;
    instance.onmessage = ({ data }: MessageEvent<FromWorker>) => {
      if (data.type === "write") write(data.data);
      else if (data.type === "locator") setLocator(data.point);
      else if (data.type === "phase") setPhase(data.phase);
      else setPhase(data.type);
    };
    instance.onerror = () => setPhase("error");
    post({ type: "start", ...grid.current });
  }, [ready, active, write]);
  useEffect(() => () => { worker.current?.terminate(); stopRepeat(); }, []);

  const ended = phase === "caught" || phase === "escaped" || phase === "sealed";
  const disconnected = phase === "error" || phase === "quit";
  const action = phase === "title" ? "Start" : phase === "error" ? "Retry" : "Restart";
  return <>
    <div className="play-screen" ref={frame} data-phase={phase} data-active={active}
      onPointerDownCapture={event => {
        if (event.pointerType !== "touch") return;
        // wterm handles desktop mouse reports. Touch goes to the same SGR input without opening a keyboard.
        const surface = frame.current?.querySelector(".term-gpu-canvas") ?? frame.current?.querySelector(".term-grid");
        if (!surface || !event.isPrimary) return;
        const rect = surface.getBoundingClientRect();
        const x = 1 + Math.floor((event.clientX - rect.left) * grid.current.columns / rect.width);
        const y = 1 + Math.floor((event.clientY - rect.top) * grid.current.rows / rect.height);
        if (x < 1 || y < 1 || x > grid.current.columns || y > grid.current.rows) return;
        event.preventDefault();
        input(`\x1b[<0;${x};${y}M\x1b[<0;${x};${y}m`);
      }}>
      {core && <Terminal ref={ref} core={core} autoResize renderer="webgl" cursorBlink={false}
        aria-label="Move Like a Bug terminal" scrollbackLines={0} renderingPaused={!active}
        onData={input}
        onResize={(columns, rows) => { grid.current = { columns, rows }; post({ type: "resize", columns, rows }); }}
        onReady={terminal => {
          grid.current = { columns: terminal.cols, rows: terminal.rows };
          setSurface(terminal.element);
          const field = frame.current?.querySelector("textarea");
          if (field) { field.inputMode = "none"; field.blur(); }
          setReady(true);
        }}
        onError={() => setPhase("error")} />}
      {surface && locator && active && phase === "playing" && createPortal(
        <span className="play-locator" aria-hidden="true" style={{
          left: `calc(var(--play-inset) + ${locator.x} * var(--term-cell-width))`,
          top: `calc(var(--play-inset) + ${locator.y} * var(--term-row-height))`,
          height: `calc(${locator.rows} * var(--term-row-height))`,
        }} />, surface)}
      {(phase === "loading" || disconnected) && <div className="play-poster"><span>{statusText[phase]}</span></div>}
    </div>
    <div className="play-controls">
      <div className="play-actions">
        {(phase === "title" || ended || disconnected) && <button type="button" onClick={() => {
          if (disconnected) { reopen(); return; }
          input("\r"); focus();
        }}>{action}</button>}
        <span className="play-status" role="status">{statusText[phase]}</span>
      </div>
      <div className="play-pad" role="group" aria-label="Steer your ant">
        {arrows.map(([direction, glyph, key]) => <button key={direction} type="button" disabled={phase !== "playing"}
          aria-label={`Steer ${direction}`}
          onPointerDown={event => {
            if (event.button !== 0) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            stopRepeat();
            input(`\x1b[${key}`);
            repeat.current = setInterval(() => input(`\x1b[${key}`), 100);
          }}
          onLostPointerCapture={stopRepeat} onPointerUp={stopRepeat} onPointerCancel={stopRepeat}
          onClick={event => { if (event.detail === 0) input(`\x1b[${key}`); }}>{glyph}</button>)}
      </div>
    </div>
  </>;
}
