export type Phase = "title" | "handoff" | "playing" | "caught" | "escaped" | "sealed";
export type Grid = { columns: number; rows: number };
export type Locator = { x: number; y: number; rows: number };
export type ToWorker =
  | ({ type: "start" | "resize" } & Grid)
  | { type: "active"; active: boolean }
  | { type: "data"; data: string };
export type FromWorker =
  | { type: "write"; data: string }
  | { type: "phase"; phase: Phase }
  | { type: "locator"; point: Locator | null }
  | { type: "quit" | "error" };
