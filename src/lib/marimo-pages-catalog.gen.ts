/**
 * Fallback keys declared by `scripts/marimo-pages-catalog.json`.
 *
 * Keys only: the catalog itself carries ~19 KB of provenance, deployment and
 * redirect records that must not enter the client bundle, and the gallery
 * preview admits or denies on the key alone.
 *
 * This file is a projection, not a source of truth. `marimo-fallback-check.test.ts`
 * re-reads the catalog and fails when the two disagree, so a catalog update that
 * forgets this file is a red test rather than a silently admitted fallback.
 */
export const marimoFallbackKeys = [
  "2606.04781-pass-semantics",
  "2607.00908-tasa-knapsack",
  "2608.11227-directional-side-effects",
  "2609.04379-tsne-symmetry-sectors",
  "2609.27051-anytime-valid-referee",
  "2610.14244-hbm-power-underbound",
  "2610.40221-dissipation-plateau",
] as const;
