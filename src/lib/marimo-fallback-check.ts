/**
 * Server-side helper to determine if a marimo URL is a catalog-declared
 * legacy fallback that should be denied for preview admission.
 *
 * This is a pure function that derives from existing catalog fallback keys
 * rather than maintaining a separate blacklist. See the marimo-pages-catalog.json
 * provenance source.
 */

// Hardcoded set of catalog-fallback keys that serve wrong notebook identity.
// Derived from scripts/marimo-pages-catalog.json fallbacks.
// All URLs matching https://marimo.edgelesslab.com/<key>/ are denied.
const FALLBACK_KEYS = new Set([
  '2606.04781-pass-semantics',
  '2607.00908-tasa-knapsack',
  '2608.11227-directional-side-effects',
  '2609.04379-tsne-symmetry-sectors',
  '2609.27051-anytime-valid-referee',
  '2609.38201-speculative-tool-exec',
  '2610.14244-hbm-power-underbound',
  '2610.40221-dissipation-plateau',
  'borwein-falsifier',
]);

/**
 * Check if a URL is a known marimo fallback route.
 *
 * Matches: `https://marimo.edgelesslab.com/<catalog-key>/`
 * - Optional trailing slash is accepted
 * - Query/hash do not change identity
 * - Does not deny same-slug primary-domain /marimo/<slug>/ or unrelated hosts
 *
 * Invalid URLs must not throw; returns false for unparseable URLs.
 *
 * @param url - The URL to check
 * @returns true if the URL is a known fallback that should be denied for preview
 */
export function isKnownMarimoFallback(url: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    // Invalid URL - don't throw, return false for upstream validation to handle
    return false;
  }

  // Must be marimo.edgelesslab.com host
  if (parsed.host !== 'marimo.edgelesslab.com') {
    return false;
  }

  // Must use HTTPS
  if (parsed.protocol !== 'https:') {
    return false;
  }

  // Extract the path and check against known fallback keys
  // Expected format: /<key>/ or /<key>
  const pathname = parsed.pathname;

  // Must start with /
  if (!pathname.startsWith('/')) {
    return false;
  }

  // Remove leading slash, optionally trailing slash for comparison
  const pathSegment = pathname.slice(1).replace(/\/$/, '');

  // Check if this is a known fallback key
  return FALLBACK_KEYS.has(pathSegment);
}