# Anatomy publication: independent release gates

Publication task `t_318afc8b`, coordinator `t_fa00a89e`.

## Current candidate

Only **trebuchet — Counterweight Trebuchet, Medieval Reconstruction Model** is
prepared in the site tree (`t_dd033300`). Independent verifier `t_1d977db8`
recorded the built-output browser gate at 1440 and 390 px: 0 console errors,
and Fire, Re-cock and the counterweight slider all work.
`public/creative-demos/trebuchet/provenance.json` pins source input hashes.
Publication proceeds only after full tests/build, exact-head CI and independent
release review pass.

**water-wheel** was withdrawn from this candidate (`t_19804089`) under Hive rule
`t_ca6ebf7b`: the earlier bytes must not publish before `t_e23bf316`'s integrated
SHA receives a fresh built-output 4-critic PASS. The withdrawn bytes stay
recoverable on branch `hold/water-wheel-6cbaee545`
(commit `6cbaee545b1b15fc053a0958a14d09969a8daa76`).

## Skipped / held independently

| Figure | Reason not released in this candidate | Follow-up |
| --- | --- | --- |
| kanban-dispatcher | Latest built-output HOLD: mapping, counters, phone legibility; canonical rework remains open | `t_1822c974` |
| bid-no-bid | Phone mechanism HOLD; rework blocked on source measurements | `t_7c708521` |
| mechanical-watch | Desktop selection/context HOLD remains unclosed; source rework card archived without a completed release | `t_9ac2d358` |
| turbofan | Dark internals / phone geometry HOLD; rework pending | `t_716ecd1c` |
| windmill | Gearing and label contrast HOLD; rework pending | `t_3360a3ac` |
| water-wheel | Hive HOLD: current bytes predate the integrated rework; needs that SHA plus a fresh built-output 4-critic PASS | `t_e23bf316` |
| eval-bench | Coordinator's conditional editorial approval supersedes old blanket human hold, but the new judge-bias/stealth disclaimers and independent source/release verification are not implemented in this candidate | `t_d2710b01` |

None of these seven directories exists under `public/creative-demos/` or the
static export. Filesystem discovery must not accidentally expose a held bundle.
A future independently passing figure may release without waiting for the rest.

## Historical failure evidence (not erased)

November's full browser run ended 20 passed, 2 failed in prompt-engine generation
(`smoke.spec.ts:209/:222`, absent prompt cards). Original traces remain in the
publisher workspace under `evidence/final-ci-failures/` and attachment archives.
Independent four-arm N=5 investigation `t_8ed04606` reproduced the symptom on clean
main and config-only arms; demo-only and full snapshot arms passed 5/5. Anatomy
changes are not necessary to reproduce it. Underlying latency/load causality is
unproven; deterministic follow-up is `t_2c7b67cd`. No assertion is weakened here.

## Verification contract

Use Node 22. Run `npx tsc --noEmit`, `npm run check:design-system`,
`npm run lint:experiments`, `npx vitest run --maxWorkers=1`, complete
`npm run build`, and `CI=1 npx playwright test --workers=1`.
The Anatomy suite checks real geometry and speed changes, keyboard control,
reduced motion, tour, both themes at 375/390/1440, bounding-box footer gaps,
no console errors or remote requests, and curated gallery inclusion.
Retain full command/exit receipts and screenshots outside rebuildable output.
Inspect dark/light built pages individually at desktop and phone; never promote
an earlier favorable contact sheet over a newer individual HOLD.

Deploy only after exact-head required CI is green via
`npm run publish:merge -- --pr 100`; verify the live custom domain afterward.
Rollback: revert the publication commit via a reviewed PR, leaving held figures
absent. Do not directly push main or weaken CI/agent-readiness gates.
