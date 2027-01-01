"use client";

import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { MARIMO_PREVIEW_SETTLE_MS, selectMarimoPreviews } from "@/lib/marimo-preview-admission";

const Admission = createContext<ReadonlySet<string>>(new Set());

/** One owner across categories: retain visible frames, admit only after scrolling settles. */
export function MarimoPreviewGallery({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const [admitted, setAdmitted] = useState<ReadonlySet<string>>(new Set());
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let timer: ReturnType<typeof setTimeout>;
    const candidates = () => Array.from(el.querySelectorAll<HTMLElement>("[data-marimo-admission-id]")).map((node) => {
      const r = node.getBoundingClientRect();
      return { id: node.dataset.marimoAdmissionId!, top: r.top, bottom: r.bottom, left: r.left, right: r.right };
    });
    const update = (allowNew: boolean) => {
      const rects = candidates();
      setAdmitted((previous) => {
        const next = new Set(selectMarimoPreviews(allowNew ? rects : rects.filter((r) => previous.has(r.id)), innerWidth, innerHeight));
        return previous.size === next.size && [...previous].every((id) => next.has(id)) ? previous : next;
      });
    };
    const schedule = () => {
      clearTimeout(timer);
      update(false);
      timer = setTimeout(() => update(true), MARIMO_PREVIEW_SETTLE_MS);
    };
    const resize = new ResizeObserver(schedule);
    resize.observe(el);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    schedule();
    return () => {
      clearTimeout(timer);
      resize.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);
  return <Admission.Provider value={admitted}><div ref={root}>{children}</div></Admission.Provider>;
}
import { isKnownMarimoFallback } from "@/lib/marimo-fallback-check";

/**
 * Lazy preview of a published marimo WASM notebook. Use the catalog's admitted
 * URL, not a reconstructed legacy-host URL: newer notebooks live on this site.
 * Pyodide can take ~10-15s to boot before painting over the placeholder.
 *
 * Catalog-declared legacy fallback routes never mount a frame: they render an
 * honest unavailable state instead. The denial is re-derived here from the URL
 * so a caller's optimistic `isFallback={false}` cannot override it.
 */
export function MarimoPreview({
  url,
  title,
  isFallback = false,
}: {
  url: string;
  title: string;
  isFallback?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();
  const admitted = useContext(Admission);
  const denied = isFallback || isKnownMarimoFallback(url);
  const inView = admitted.has(id);

  if (denied) {
    return (
      <div
        ref={ref}
        data-marimo-preview="unavailable"
        className="relative mb-4 aspect-[16/10] w-full overflow-hidden rounded-md border"
        style={{ borderColor: "var(--border-subtle)", background: "var(--bg-base)" }}
      >
        <div className="flex h-full w-full items-center justify-center">
          <span
            className="text-sm text-center px-4"
            style={{ color: "var(--text-tertiary)" }}
          >
            Preview unavailable — published route serves a fallback notebook.
          </span>
        </div>
      </div>
    );
  }

  const publishedUrl = new URL(url);
  // Keep primary-domain notebooks same-origin in local static-export checks too.
  const src = publishedUrl.origin === "https://edgelesslab.com"
    ? `${publishedUrl.pathname}${publishedUrl.search}${publishedUrl.hash}`
    : url;

  return (
    <div
      ref={ref}
      data-marimo-admission-id={id}
      className="group/preview relative mb-4 aspect-[16/10] w-full overflow-hidden rounded-md border"
      style={{ borderColor: "var(--border-subtle)", background: "var(--bg-base)" }}
    >
      {inView && (
        <iframe
          src={src}
          title={`${title} — live preview`}
          loading="lazy"
          tabIndex={-1}
          aria-hidden
          scrolling="no"
          // @ts-expect-error — `inert` is a valid HTML attribute.
          inert=""
          className="absolute inset-0 h-full w-full"
          style={{ border: 0, pointerEvents: "none" }}
        />
      )}
      {/* Loading/placeholder shimmer sits UNDER the iframe (which paints over it once Pyodide boots). */}
      <div
        className="absolute inset-0 -z-10 animate-pulse"
        style={{ background: "var(--bg-surface-hover)" }}
      />
      {/* 'Open' hint on hover — signals the preview is live + clickable. */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-end p-2 opacity-0 transition-opacity duration-200 group-hover:opacity-100"
        style={{ background: "linear-gradient(to top, rgba(9,9,11,0.72), transparent)" }}
      >
        <span
          className="rounded px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em]"
          style={{ background: "var(--accent-muted)", color: "var(--accent)" }}
        >
          Open ↗
        </span>
      </div>
    </div>
  );
}
