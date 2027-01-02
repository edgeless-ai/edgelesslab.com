# TextFold integration candidate (no publication)

## Sources and caller

This isolated candidate starts at canonical `edgeless-ai/edgelesslab.com` main
`8ed40c0ef550bd6e65eac4974866922f486658da`, not the unrelated AEO branch in the
shared checkout. The caller is `getFieldNotes()` in `src/lib/field-notes.server.ts`:
it discovers the standalone HTML, joins `creativeDemos`, and passes the item to
`FieldNotesGallery`. Curated / Full archive expose the new item; the existing
Featured selection policy is deliberately unchanged.

Transplanted inputs: viewer shell `f052947e9e0666ca572d6bb5a0bbee95f3dfa26e`,
essay/stats `d5034eda9`, toolchain `ce303e8c54204effe20030d579bde19cfbda7385`,
nine-run experiment `4c1324eaca40fdb3538ab45da4b65dc53b303035`. The four
upstream editorial artifacts from t_48b14237 remain byte-identical to the shared
checkout: `fold.final.json`, `fold.raw.json`, `fold.metadata.json`, `corrections.md`.
The shared branch and `.textfold-task-t_48b14237` are untouched.

## Editorial fold versus raw evidence

The upstream final fold is not monotonic: L3 has 5,283 paragraph characters,
versus L2's 5,242. `fold.viewer.json` is an explicitly documented display-only
derivative: six L3 spans are tightened to make the required depth interaction
monotonic, without changing L1/L2/L4/L5, grouping, or paragraph count. See
`viewer-corrections.md` for every original/replacement span and the input digest.
Both upstream final and derivative are retained. This additional editorial pass
is not evidence of measured faithfulness. The raw experiment is unchanged.

`node scripts/field-notes/build-textfold-viewer.mjs` materializes the six-section,
23-paragraph derivative as `#fold-data` and the nine raw experiment rows, table,
verbatim-share whisker chart and full findings as static HTML. It escapes `<` in
JSON and uses `textContent` for fold paragraphs. `--check` detects source/HTML
drift without writing. Tables and findings work without JavaScript; folding does
not. The wrapper-enforced L2 extraction and correlated agent semantic judgments
are disclosed above the results, as are omitted Python code/markup and unequal
run denominators. The scorer replay does not independently validate labels.

## Fixed runtime cohort

Original `stats.json` and essay remain historical, not silently refreshed.
`stats.integration-requery.json` records the same half-open seven-day cohort:
2026-11-19T05:50:02Z <= `task_runs.started_at` < 2026-11-26T05:50:02Z.

```sh
~/tools/textfold/bin/python scripts/field-notes/agent-crash-stats.py --end 1795672202
```

The integration requery of the source Kanban database returned 1,643 runs,
555 crashed, 550 completed and 91 execution-unknown errors (a crashed subset).
The original snapshot had 546 completed. Terminal outcomes can change after
start-time selection; the viewer explicitly discloses this difference. These are
runs, not distinct tasks. No conclusion about prevented crashes follows.

## Reproduction (no model calls)

After `npm ci --ignore-scripts` and the documented TextFold Python environment:

```sh
node scripts/field-notes/build-textfold-viewer.mjs --check
npx tsc --noEmit
npm run check:design-system
npm run lint:experiments
npm run build
npx playwright test tests/textfold.spec.ts --project=chromium --workers=2
~/tools/textfold/bin/python -m unittest discover -s scripts/field-notes/tests -v
~/tools/textfold/bin/python scripts/field-notes/fold-faithfulness.py --output "$TMPDIR/textfold-results.json"
cmp content/field-notes/agent-crashes/faithfulness/results.json "$TMPDIR/textfold-results.json"
```

Playwright serves the real `out/` export and checks widths 375 and 1440, keys
1–5 with decreasing visible text, all 23 paragraph values at every level,
six sections, local reset/global reset by keys/slider/buttons, provenance,
nine per-run rows, unweighted means/min–max and pooled counts, chart attributes,
caveats, findings, overflow, injection-as-text, JavaScript-disabled tables and
actual Curated discovery. Public screenshots are deferred to publication.

This is only a locally committed PR candidate. No push, PR, merge, GitHub CI,
Pages deployment, or production behavior is claimed. The pre-created critic
review t_55727c9b precedes independent verifier t_6fcc2e9d. Their review and the
publication lane, not this implementation task, own release decisions. Both
CNAME files remain `edgelesslab.com`. Never commit `out/`, dependencies or caches.
