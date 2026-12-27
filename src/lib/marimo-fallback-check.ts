/**
 * Preview admission for marimo notebooks served from the legacy aggregate host.
 *
 * A catalog-declared fallback route (`https://marimo.edgelesslab.com/<key>/`)
 * answers with a placeholder notebook instead of the notebook the gallery
 * advertises, so it must never mount a preview frame. Identity is host + exact
 * notebook path; query and hash do not change it, and the same slug on another
 * origin is a different route.
 */
import { marimoFallbackKeys } from "./marimo-pages-catalog.gen";

/**
 * Bundles copied back into `public/marimo/` on 2026-12-11 were removed from the
 * catalog's `fallbacks` map, but their `published_url` still points at the
 * legacy host, which still answers those routes with the fallback identity
 * (browser-confirmed on t_6928f9f2). They stay denied until their published_url
 * is moved to the repository-hosted bundle and re-verified. The original
 * browser evidence covers those routes; newer restored routes below carry
 * their own live identity evidence and re-verification conditions.
 */
export const RESTORED_ROUTES_STILL_ON_LEGACY_HOST = [
  // 2026-12-27: live index SHA-256 is the placeholder
  // 813c7d42b411ff7563fcc172bac93678dd8d1093ca9ad4eb0122bbcb4f5f4fbb.
  // Re-verify after PR #229 deploys; admit only when it serves approved index
  // 0d31b0b6f87c7ba838f000f335d0a5842a9220b80b83a1ac3422857039efe894.
  "2607.00908-tasa-knapsack",
  "2609.38201-speculative-tool-exec",
  "borwein-falsifier",
] as const;

/** Host that serves the legacy aggregate deployment (and its fallback routes). */
const LEGACY_HOST = "marimo.edgelesslab.com";

const DENIED_KEYS: ReadonlySet<string> = new Set<string>([
  ...marimoFallbackKeys,
  ...RESTORED_ROUTES_STILL_ON_LEGACY_HOST,
]);

/**
 * True when `url` is a notebook route on the legacy host that serves a fallback
 * notebook. Never throws: an unparseable URL is not a denial, it is upstream
 * validation's problem.
 */
export function isKnownMarimoFallback(url: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }

  if (parsed.protocol !== "https:") return false;
  // `host` carries an explicit port, so `:8443` is a different route.
  if (parsed.host !== LEGACY_HOST) return false;

  // Exactly one path segment: nested asset paths are not notebook identity.
  const segments = parsed.pathname.split("/").filter(Boolean);
  if (segments.length !== 1) return false;

  return DENIED_KEYS.has(segments[0]);
}
