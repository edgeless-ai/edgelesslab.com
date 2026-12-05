/// <reference lib="webworker" />
// NOTICE: Adapted from vercel-labs/tui, apps/docs/src/components/live-example/worker.ts
// (Apache-2.0). Modified for pausing and resuming a single game. See tui-LICENSE.txt.
import type { FromWorker, Grid, Locator, Phase, ToWorker } from "./protocol";

const scope = self as unknown as DedicatedWorkerGlobalScope;
const send = (message: FromWorker) => scope.postMessage(message);
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const keys = new Set<(chunk: Uint8Array) => void>();
const resizes = new Set<() => void>();
let grid: Grid = { columns: 80, rows: 24 };
let active = false;
let phase: Phase | undefined;
let sync: (() => void) | undefined;

const stdout = {
  isTTY: true,
  get columns() { return grid.columns; },
  get rows() { return grid.rows; },
  write(bytes: string | Uint8Array) {
    if (active) send({ type: "write", data: typeof bytes === "string" ? bytes : decoder.decode(bytes) });
    return true;
  },
  on(event: string, listener: () => void) { if (event === "resize") resizes.add(listener); },
  off(event: string, listener: () => void) { if (event === "resize") resizes.delete(listener); },
};
const stdin = {
  isTTY: true,
  on(event: string, listener: (chunk: Uint8Array) => void) { if (event === "data") keys.add(listener); },
  off(event: string, listener: (chunk: Uint8Array) => void) { if (event === "data") keys.delete(listener); },
  setRawMode() {}, resume() {}, pause() {},
};
function quit() { send({ type: "quit" }); scope.close(); }

Object.assign(globalThis, {
  process: {
    stdout, stdin, stderr: { isTTY: false, write: console.error },
    env: { TERM: "xterm-256color", COLORTERM: "truecolor" },
    argv: ["node", "move-like-a-bug"], platform: "browser", pid: 1, on() {}, off() {}, exit: quit,
  },
  setImmediate: (callback: () => void) => setTimeout(callback, 0),
});

async function start() {
  const [{ runApp }, { createGame }] = await Promise.all([import("tui"), import("move-like-a-bug")]);
  const session = createGame("offline", undefined, quit);
  let app: ReturnType<typeof runApp> | undefined;
  let elapsed = 0;
  let locator: Locator | null = null;
  sync = () => {
    if (!active) {
      // Detach input and cancel tui's frame timer. Keep the colony and its simulation clock.
      app?.stop();
      app = undefined;
    } else if (!app) {
      const resumedAt = elapsed;
      app = runApp({
        ...session.options, input: stdin, output: stdout, colors: "truecolor",
        view(frame) {
          if (!active) return;
          // tui starts its frame clock at zero on each bind. Keep shot flashes on game time.
          const localTime = frame.time;
          elapsed = resumedAt + localTime;
          frame.time = elapsed;
          try { session.options.view(frame); } finally { frame.time = localTime; }
          const point = session.playerLocator(frame.rect);
          if (point?.x !== locator?.x || point?.y !== locator?.y || point?.rows !== locator?.rows) {
            locator = point;
            send({ type: "locator", point });
          }
          if (phase !== session.game.phase) {
            phase = session.game.phase;
            send({ type: "phase", phase });
          }
        },
      });
    }
  };
  sync();
}
scope.onmessage = ({ data }: MessageEvent<ToWorker>) => {
  if (data.type === "start") {
    grid = data;
    active = true;
    start().catch(error => { console.error(error); send({ type: "error" }); scope.close(); });
  } else if (data.type === "active") {
    active = data.active;
    sync?.();
  } else if (data.type === "resize") {
    grid = data;
    for (const listener of resizes) listener();
  } else if (data.type === "data" && active) {
    const bytes = encoder.encode(data.data);
    for (const listener of keys) listener(bytes);
  }
};
