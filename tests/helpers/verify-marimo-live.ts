import type { PublishedMarimoDemo } from "../../src/lib/marimo-demos";

/** Run on the actual upload preview and production host before promotion. */
export async function verifyMarimoNotFound(origin = "https://marimo.edgelesslab.com", fetcher: typeof fetch = fetch) {
  for (const path of ["/bogus-slug-zz/", "/bogus-slug-zz/assets/missing.js"]) {
    const response = await fetcher(new URL(path, origin).href, { redirect: "error", signal: AbortSignal.timeout(20_000) });
    if (response.status !== 404) {
      throw new Error(`Notebook not-found routing failed: ${path} HTTP ${response.status}`);
    }
    const html = await response.text();
    if (/<marimo-(?:wasm|code)\b/i.test(html)) {
      throw new Error(`Notebook fallback served as not-found: ${path}`);
    }
  }
}

/** Publisher-only network check. CI validates the manifest and built UI offline.
 * Reject 404s, soft-404 HTML, redirects, a different notebook served under this
 * slug, and missing/incorrect entry bundles. A marimo export titles itself with
 * its notebook slug, so comparing the served `<title>` to the expected slug is
 * what separates a real deployment from an HTTP 200 Pages catch-all/fallback
 * (which serves another notebook for any unknown path). This proves delivery of
 * the intended notebook, not Python/control correctness; publishers must still
 * exercise the new notebook's controls before opting in.
 */
export async function verifyMarimoLive(demo: PublishedMarimoDemo, fetcher: typeof fetch = fetch) {
  const response = await fetcher(demo.published_url, { redirect: "error", signal: AbortSignal.timeout(20_000) });
  if (response.status !== 200 || !response.headers.get("content-type")?.includes("text/html")) {
    throw new Error(`Notebook delivery failed: ${demo.slug} HTTP ${response.status}`);
  }
  const html = await response.text();
  const code = html.match(/<marimo-code\b[^>]*>([^<]*)<\/marimo-code>/)?.[1];
  if (!/<marimo-wasm\b/.test(html) || !code?.trim()) {
    throw new Error(`Not a runnable marimo notebook: ${demo.slug}`);
  }
  // The aggregate host answers any unknown slug with HTTP 200 serving the root
  // app (Pages catch-all), so status alone would certify an unpublished demo.
  const title = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim();
  if (title !== demo.slug) {
    throw new Error(`Wrong notebook served: ${demo.slug} title ${title ?? "missing"}`);
  }
  const entry = html.match(/<script\b[^>]*\btype=["']module["'][^>]*\bsrc=["']([^"']+)["']/)?.[1];
  if (!entry) throw new Error(`Missing notebook entry bundle: ${demo.slug}`);
  const notebookUrl = new URL(demo.published_url);
  const url = new URL(entry, notebookUrl);
  if (url.origin !== notebookUrl.origin || !url.pathname.startsWith(notebookUrl.pathname)) {
    throw new Error(`Unexpected notebook entry URL: ${demo.slug}`);
  }
  const asset = await fetcher(url.href, { redirect: "error", signal: AbortSignal.timeout(20_000) });
  if (asset.status !== 200 || !/(?:javascript|ecmascript)/.test(asset.headers.get("content-type") ?? "") || !(await asset.text()).trim()) {
    throw new Error(`Broken notebook entry bundle: ${demo.slug} HTTP ${asset.status}`);
  }
}
