# Approved marimo catalog repair — 2026-12-27

Task: `t_9bebe0e2`. Base: canonical main `422874110e3bab16a480f74bc4f69cd277e10eef`.
This is input repair only: no upload, deployment, merge, or publication-state change.
The packager implementation is unchanged.

## Provenance before pin changes

Both failing `sha256` fields contained **index.html hashes**, not the sorted compact
JSON manifest digest required by `package_marimo_pages.py`. Comparing either whole
tree digest with those index hashes cannot demonstrate content drift.

### CG4AI — 2608.26375-cg4ai-column-generation

- Critic approval: `t_753161ac`; recovered validation receipt dated 2026-12-22.
- Complete comparison of committed tree against recovered approved output: **zero
  added, removed, or changed files** (759 files / 47,489,692 bytes).
- Source SHA256: `8c7aeade9efd271323940eb566b9e1f1ff306af445bffd36f8db4b9ea6d6da28` (receipt anchor).
- Index SHA256: `02bfc49a04b0d90bbe0e77ac3b2041197c022bfc231d09c4386954c7b378663c` (verified).
- Correct manifest SHA256: `d6541cf781822d874a5f34529c36b9074225c4ee74b8e387321c55d52f3efa41`.
- Commit `4cd44560b` introduced the index-as-manifest error. No payload byte changed here.

### TASA — 2607.00908-tasa-knapsack

- Corrected offline recovery critic approval: `t_eaef404b`, run 59480. Its handoff
  explicitly records byte-identical re-export plus fail-closed RPC timeout patch.
- Receipt: 2026-12-17 corrected recovery; **758 files / 47,482,110 bytes**.
- Index SHA256: `0d31b0b6f87c7ba838f000f335d0a5842a9220b80b83a1ac3422857039efe894`.
- Patched `assets/state-_Qai_QyX.js` SHA256:
  `a81dd34b672bb2f78f4e2dfe73e2fbec51da9533d2313d789d0ebc2dbffc1b97`.
- All three recorded integrity anchors match the existing corrected output.
  The only excluded files are `.wrangler/cache/pages.json` and
  `.wrangler/cache/wrangler-account.json`. Neither is read into or copied to the
  committed bundle. Original output folders are unchanged.
- The sanitized copy is committed under `public/marimo/2607.00908-tasa-knapsack`
  and selected as a repository source, avoiding mutable output-root cache state.
- Correct manifest SHA256: `c6bdd5db280abd28caddac3a5aebe89832984021b3d1a34276b1441c626d3673`.
- PR #212 / `ea174ef1f` introduced the index-as-manifest error. There is no
  evidence here requiring a notebook rebuild or a new scientific approval.

The old approvals did not record exhaustive per-file manifests; equality to every
historical byte cannot be proved from their aggregate anchors alone. CG4AI's
committed and recovered trees are exhaustively equal; TASA's sanitized copy is
exhaustively equal to the present corrected output minus the two named cache files.

## Additional failures uncovered by the full unmodified packager

Once pins passed, the packager correctly rejected stale routing:

1. `4cd44560b` also removed the Taylor source mount but retained its asset rewrite.
   Restore the exact prior 710-file record with unchanged approved manifest
   `7d72a847befcd2123c667f5a866e3171af1ea92d80071801f340f5981e97df0a`.
   Catalog now has 60 sources; none of the former 59 is removed.
2. RoLaQ and TASA require their patched 724-file asset tree, not the old root or
   unpatched vision tree. Both now rewrite to the byte-identical RefusalBench tree.
3. CG4AI requires the unpatched 724-file vision tree, not the 698-file root tree.
   Its rewrite now targets vision-unified-generation.

All three replacement targets passed complete asset-path/hash equality in the
unmodified packager. No historical rule was simply discarded to bypass validation.

## Execution receipts

From the repository, with `OUTPUTS_ROOT` set to the retained marimo-public folder,
and `EVIDENCE` set to a directory outside both source roots:

```sh
python3 scripts/package_marimo_pages.py --outputs-root "$OUTPUTS_ROOT" \
  --output "$EVIDENCE/full-baseline" --receipt "$EVIDENCE/full-baseline.json"
python3 scripts/package_marimo_pages.py --outputs-root "$OUTPUTS_ROOT" \
  --add emergence-logistic-feigenbaum-ca=35f54c0892fff38473a63b9c8f01f52fa1a90f357a65f366bdf10c60991bdc20 \
  --output "$EVIDENCE/full-feigenbaum" --receipt "$EVIDENCE/full-feigenbaum.json"
npm run test:marimo
```

| Run | Exit | Logical files | Packaged files | Package manifest SHA256 |
|---|---:|---:|---:|---|
| full baseline | 0 | 42,058 | 3,962 | `86e48c0f0b39b881891faa1ab8b833ff08f4e45ab4c8c6901bb033584a74466c` |
| Feigenbaum --add | 0 | 42,817 | 3,997 | `92636416f1a15fe88d14cf77901e27836070c0120476416200a3c6488330f196` |
| directional explicit-migration diagnostic | 0 | 42,583 | 4,016 | `08cc31d6d2e18dd98351870cfbc66574d7caec6167e2362a01510b3a98335fb6` |

All physical hashes were re-read and every logical path resolved to the exact
receipt hash; zero `.wrangler` or account-cache files in any package.
`npm run test:marimo`: 22 Node tests, 21 Python tests, and 88 Vitest tests pass.
The new Python regression tests run in the standard npm test path.

### Directional addition is NOT an ordinary --add

Using the committed catalog and
`--add 2608.11227-directional-side-effects=b032b00e9636de312c18b61f4d578ef57c9e70ec170e627789fe12375991bab3`
correctly exits **2**: `Existing bundle/fallback cannot be replaced`.
This is an existing protected fallback, not a missing source dependency.
For diagnostic evidence only, a separate uncommitted catalog removed just that
fallback and ran the same unmodified packager with --add; it passed as above.
This diagnostic is **not** approval or publication of a fallback migration.
Publisher `t_607eaf12` must perform its independently reviewed migration; this PR
intentionally leaves the fallback intact. The request for direct --add exit 0 on
both waiting notebooks therefore cannot literally be satisfied without changing
that separate publication contract.

## Safety and limits

- Gitleaks scan: two generic-api-key false positives in minified vendor file
  `assets/terminal-Ck_vK-34.js`, both `t.FourKeyMap=t.TwoKeyMap=void 0` assignments.
  Exact bytes equal the already committed CG4AI asset (SHA256
  `129632741cbe970928e725033129e8ca458ab660a9b5ad788c595913b53d3c82`).
  No credential values or account-cache files are included in the new tree.
- Existing `CLAUDE.md` files in other immutable bundles are preserved, not silently
  stripped/re-pinned. `.nojekyll` is an intentional export file.
- Offline delivery equivalence is not browser runtime or production acceptance.
- No scientific notebook changes or web UI changes; no new browser runtime claim.
- Rollback: revert this repair PR; no external production state was changed.
