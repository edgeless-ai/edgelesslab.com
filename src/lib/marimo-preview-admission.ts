/** One gallery-wide budget. Runtime success is verified separately from admission. */
export const MARIMO_PREVIEW_LIMIT = 3;
export const MARIMO_PREVIEW_SETTLE_MS = 200;
export type PreviewRect = { id: string; top: number; bottom: number; left: number; right: number };

export function selectMarimoPreviews(rects: PreviewRect[], width: number, height: number): string[] {
  return rects.map((r, order) => {
    const w = r.right - r.left;
    const h = r.bottom - r.top;
    const visible = Math.max(0, Math.min(width, r.right) - Math.max(0, r.left))
      * Math.max(0, Math.min(height, r.bottom) - Math.max(0, r.top));
    return { id: r.id, order, visible: w > 0 && h > 0 ? visible / (w * h) : 0,
      distance: Math.abs((r.top + r.bottom) / 2 - height / 2) };
  }).filter((r) => r.visible > 0)
    .sort((a, b) => b.visible - a.visible || a.distance - b.distance || a.order - b.order)
    .slice(0, MARIMO_PREVIEW_LIMIT).map((r) => r.id);
}
