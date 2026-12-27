# AEO implementation status

## Refreshed preparation t_9476fd8e — NOT DEPLOYED

The refreshed branch replays the reviewed AEO delta onto canonical main
`422874110e3bab16a480f74bc4f69cd277e10eef`, preserving current posts,
inline shop picks, figure rendering, homepage experiment, notebooks and CI security.
Historical sections below are snapshots, not current verification receipts.
Old reports/aeo are deliberately not copied into this PR; fresh test/export evidence
is attached to the Kanban preparation/review handoff. Deployment timestamp and
SHA remain null; no at-deploy or >=7-day citation outcome is claimed.
The publication checker remains fail-closed on newer route/registry syntax and
visibility selectors; that defect is explicitly routed separately before treating
`verify:publication` as a passing gate. Independent critic approval is required.

## 2026-12-08 — INTEGRATION measured handoff; NOT publication-ready

Builder `t_86a941cc`, branch `aeo/integration`; authoritative full-history verification clone `/Users/djm/.herdr/worktrees/aeo-integration-full` (the original requested worktree is synchronized at handoff; full clone remains authoritative for provenance). All three lane heads merged. Exact-three canary rendering now reaches the TS-backed article without replacing its arguments; seven-answer byte-preservation regression retained. Final SHA is in the card completion; detailed evidence: `reports/aeo/integration-report.md`.

Measured: Python **93/93**, Vitest **218/218**, focused **17/17**, publication tests **9/9**, marimo **8 Node + 33 Vitest**, typecheck and scoped ESLint pass. Targeted clean Chromium **14/14** at 375/1440, all six demo/width cases show input-driven pixels and hide/restore, zero console/page errors. Broader smoke **11 pass / 4 fail** (search/palette and two prompt-engine interactions); full lint timed out, not certified.

Fresh export exists, but full build **exit 1 with six missing-reference failures**. Crawl **211 URLs**, H1 missing **2**, JSON-LD missing **2**, llms **211/211 local = 211/253 historical absolute inventory**, unequal modified/published **43/43**, distinct lastmods **13/175** dated entries; dedicated demos **132/132** structural passes. Unequal dates are not provenance proof: GATE reports **48 article-modified mismatches** against actual TS source history. Independent full canonical clone resolves the missing ancestor objects and malformed-source issues for the current inventory; two noncanonical date stubs remain.

Citation reports must remain distinct: requested historical **87 targets / 7 structural / 0 overall** (no model), GATE-revalidated baseline **87 / 82 calls / 9 valid model quotes / 0 structural or overall**, fresh after **49 / 44 included calls / 17 valid model quotes / 0 structural or overall**. Different target inventories prohibit a controlled uplift inference; **44 unverified CSS** pages remain fail-closed. No live search-engine citation claim.

Stored canary SQL replay against the explicit edgeless board DB matches **1652/1362/472 run attempts**. Scoped credential-pattern scans have zero matching files. No push, deploy, live probe, scheduler activation, timestamp publication, or content deletion. Original **>=2/7 citations at >=7d NOT achieved**. Complete implementation floor to release critic `t_38910e94` → verifier `t_e0471fd1` → hive `t_305eb11a`; do not treat this as publication approval. All upstream lane sections below are preserved as dated snapshots.



## 2026-12-08 — SITE lane local measured floor, not deployment acceptance

Builder `t_439189c0`, branch `aeo/site-fixes` in isolated `/Users/djm/.herdr/worktrees/site-fixes`. Baseline syntax prerequisite `3576d5234`; site implementation `5483b9b2c`. Fresh local sitemap is **211**, not the historical 253: missing H1 **86 → 2**, missing JSON-LD **133 → 2**, llms coverage **78 → 211/211**, modified != published **0 → 16/43**, distinct lastmods **69/211 → 56/92** dated sitemap entries. All **132** exported creative demos have H1/paragraph/CreativeWork. Seven answer-only Markdown additions (47–52 words) feed the rendered post headers; original arguments retained. Sitemap-generated llms index, shared content-history resolver and full-depth deployment checkouts implemented.

Verification: existing `test:marimo` exit 0 (8 Node + 33 Vitest); focused tests exit 0 (16); TypeScript exit 0. Clean headless Chromium at 375/1440 for edited post and serial-permutation demo; real slider/canvas changes and hide/restore controls verified. Evidence: `reports/aeo/site-fixes-report.md`, before/after crawl JSON, test logs and screenshots.

Unmet: full build exits 1 on six **pre-existing** broken-reference gates after static export; exact failures in report. Shared Git storage has missing reachable object `2367a59250b583e7f90a501fa02d9ebf460d920b`, so full history provenance cannot be asserted for all sources. Real shallow/full fixture comparison proves the mechanism, not a clean site clone comparison. Absolute 240/253 inventory target unmet; 211/211 local coverage is not 253. Kanban category mapped to `the-7-second-duplicate`, to confirm with coordinator. No push/deploy; integration `t_86a941cc` owns intact merged build and broader browser checks. Original >=2/7 citations at >=7d remains unachieved.

## 2026-12-08 — GATE implementation phase, not production acceptance

Task `t_f33b2982`, branch `aeo/cite-gate`, isolated worktree
`/Users/djm/.herdr/worktrees/cite-gate`; code batch
`dd839db3cd202067129b1eb7cc042fd23e203eba`, hardening batch
`ba9dd0fe4c5849bc6490c184c491f8b0d6ec3fb1`. No shared-checkout edits, deploy,
scheduler changes or category-citation uplift claim. Original ≥2/7 at ≥7-day goal
is **not achieved**. SITE/CANARY/integration/critic/verifier remain separate lanes.

### Gate scope implemented

- Canonical/schema URL/@id/mainEntityOfPage/headline bound to audited target/H1.
- Inline/local static stylesheet hiding supported conservatively; unknown CSS
  explicitly `unverified_external_css` and blocks pass (no computed-style claim).
- Git content-date resolver validates active TS route/registry selection, supports
  source frontmatter, emits provenance, rejects shallow/corrupt history, dirty
  source and unsupported assembly; dateModified never comes from build time.
- One real included Codex/ChatGPT adapter with API keys/endpoints stripped and
  no paid fallback; no shell invocation and page data explicitly untrusted.
- `package.json` makes `check:aeo --included-model` a REQUIRED step after build in
  `verify:publication`; existing verified-push script calls that pipeline.
  Critic → verifier checklist updated in `docs/content-pipeline.md`.
  SITE owns deploy.yml; no other profile skills were edited.
- Resumable link audit covers all outbound links regardless of article age/schema:
  per-URL atomic/fsynced checkpoints, locking, rate limiting, cumulative host
  budget, per-run URL budget, honest unknown/deferred accounting, no auto-delete.

### Measured results (pre-existing export, not a fresh build/live crawl)

All evidence under `reports/aeo/` in this branch:

- `model-route-probe.json`: actual 5,649-character page prompt, 8.17 seconds,
  `codex-chatgpt-subscription` / `gpt-6.2-sol`, ChatGPT login, $0 incremental metered
  API route. Valid protocol, **answers_title=false**: route works, cite gate fails.
- `cite-model-before.json`: **87 HTML targets**, **82 actual model calls**, **5
  missing-title/text skips**, **9 valid answer/quote results**, **0 structural /
  0 overall publish passes**; complete inventory processed. No fabricated calls.
- `export-witness.json`: post-sweep target/llms hashes and prompt lengths.
  `baseline-final-validation.json`: all 87 final-code structural/quote validations
  equal the real sweep; geometric CSS additions changed zero model prompts.
- `link-audit-before.json` + `link-audit-state.json`: **86 unique outbound URLs**,
  **86 network-checked**, **70 ok / 3 dead (404) / 13 unknown**, **0 pending**.
  `link-audit-resume-proof.json`: SIGKILL after **4** checkpoints; same state
  retained all 4 and ran remaining **82** probes. Unknown is never dead.
- `unit-tests.txt`: **78 Python unittest tests, OK**, including 3 broken-page CLI
  controls, schema mismatch, unresolved CSS, source dates, locking/checkpoints,
  budgets/count invariants and model route restrictions.
  `publication-gate-tests.txt`: **7 focused Node publisher tests pass**.
- Broader `npm run test:publication-push` cannot load its unrelated TypeScript
  dependency suite in this dependency-free worktree; no full build/UI claimed.
  Downstream integration owns dependencies/full build/browser validation.

### Blocking observations for downstream publication (not waived)

**82** targets have unverified CSS. All **87** fail automatic content-date
resolution: **37** encounter missing git object
`2367a59250b583e7f90a501fa02d9ebf460d920b` while simplifying
`c15b64bc90a13b2443b841a2440fa23b7d624720`; **48** hit actual unbalanced delimiters
in `src/lib/blog-new-posts.ts`; **2** have noncanonical URLs. Tests prove those
conditions fail closed. Integration needs intact/full history and repaired source,
not overrides or guessed dates. Unknown visibility must remain blocking.

`t_86a941cc` consumes this implementation with SITE/CANARY branches, then critic
`t_38910e94` and verifier/deploy `t_e0471fd1` own later gates. Retain the pinned
branch/worktree until those consumers have the commits; ordinary worktree/branch
cleanup only after authorized integration. `docs/projects/blog-pipeline/status.md`
is a shared-lane hotspot: preserve each lane's additions during integration.

Rollback: revert this lane's path-scoped code/evidence commits; no live service or
scheduler was activated. Detailed commands/limitations: `scripts/aeo/README.md`
and `reports/aeo/verification.md`.


## 2026-12-08 — canary implementation, not publication or citation acceptance

Builder card `t_60466e43`, isolated branch `aeo/canaries` off `86c28debc`. Three measured sentences added once each on **non-baseline** posts; no other content changes. Registry: `docs/projects/blog-pipeline/canaries.json`. All `published_date` values remain null; verifier deploy owns filling them at the actual deploy time. The original ≥2/7 category citations at ≥7 days objective is **not achieved**.

### Canary sources and reproduced output

Source: Edgeless swarm board SQLite `task_runs`, opened read-only. Named queries are the registry IDs; exact SQL and JSON results live beside each phrase. Fixed closed observation window: run **end time** ≥ `2026-11-01T00:00:00Z` and < `2026-12-01T00:00:00Z`. These are recorded outcomes of run attempts, not distinct tasks, verified artifacts, causal diagnoses, or success rates. Retries count separately; unfinished runs are excluded. Historical database edits/retention could change a future replay; the stored result is the dated observation, not an immutable database snapshot.

Exact per-canary queries run twice at `2026-12-08T10:53:02Z`, exit 0:

```text
crashed:   [{"runs":1652}]   replay: [{"runs":1652}]
blocked:   [{"runs":1362}]   replay: [{"runs":1362}]
reclaimed: [{"runs":472}]    replay: [{"runs":472}]
```

Post placement: crash → `self-healing-ai-infrastructure`; blocker → `how-we-debugged-a-stuck-multi-agent-swarm-without-touching-the-production-pipeline`; reclaim → `the-loop-is-not-the-guarantee`. `git diff 86c28debc -- content/` shows exactly those three added sentences plus blank-line separation, no argument rewrites. Registry/content test checks every phrase appears exactly once across content.

### Probe operation and limits

```sh
python3 -m unittest discover -s scripts/aeo -p 'test_*.py' -v
# Ran 31 tests; OK; exit 0 (15 canary tests + 16 foundation tests)
python3 scripts/aeo/canary_probe.py --dry-run
# exit 0; four rows: random null control + three phrases
# status=dry_run_unmeasured, found/cited/url=null on every row
```

The append-only, flock/fsync ledger is `reports/aeo/canary-probes.jsonl`; its four initial rows are **dry-run plans, not search observations**. No live result is expected/claimed before deploy. Unit tests are synthetic protocol checks, including a not-found null control exiting 0, a false-positive control aborting with exit 1, query-echo rejection, unsupported citations, tool errors, and append-only behavior. They are not real engine evidence.

Route matches baseline `probe.py`: Claude CLI + WebSearch. Read-only `claude auth status` confirmed logged-in `claude.ai`, `firstParty`, `max` (`max_20x`) at implementation time; no account identifiers saved here. Every live batch repeats the subscription check, removes API/provider routing environment variables, uses safe mode/empty settings and MCP configuration, WebSearch as the only tool, and an empty temporary working directory. No API fallback. Live execution and stream compatibility smoke test are downstream at deploy; this card deliberately made **no live engine calls**.

After deploy: `python3 scripts/aeo/canary_probe.py` (optionally `--ledger <path>`). A random UUID control runs first; unavailable or found control aborts the batch. Search failures stay unknown (`found/cited=null`, exit 1), never not-found. A positive needs an exact retrieved tool-result quote and a source URL present in that result, not an echo of the input or an unsupported model assertion. `found` means a source snippet contains the phrase; `cited` additionally means an accepted URL matches the registered post's exact host/path (not just domain substring); `urls` preserves every accepted URL. This is one engine/one run, snippet-level evidence, not exhaustive search coverage, a full-page read, or independent proof of each quote-to-URL association within a multi-result tool block. Retrieved tool-result text and accepted quotes/URLs are retained in live ledger rows for downstream review; CLI initialization metadata (including local working directories) is not persisted. The known dry-run control phrase must never be reused as a live control (each invocation generates a new one).

Rollback: revert this lane's commit; no deployment/runtime/scheduler changes. Integration owns the full export/browser gates and reconciliation of sibling status sections.


## 2026-12-07 — partial tooling foundation, not acceptance

Builder task `t_c5ff318c`; hive's December 6 instruction permits an honest partial result with remaining work routed. No public content or production configuration changed.

Implemented dependency-free `scripts/aeo/cite_test.py` and `decay.py`, with 16 passing unittest tests. Cite diagnostics cannot authorize publication (exit 1 without valid model evidence). Null controls execute the CLI on three broken pages and assert structural rejection. Model tests are canned subprocess protocol tests, not real model evidence or injection-resistance proof.

### Recorded evidence

`reports/aeo/cite-before.json` audits the pre-existing December 5 `out/blog` snapshot, NOT a fresh export/live crawl. It contains **87 HTML targets**, not the original card's 84: the expanded file inventory includes redirect stubs/non-article artifacts. No targets were silently excluded from cite scores.

- Structural passes: **7/87**. Model-backed passes: **0/87** (model not run).
- Failing checks: one H1 46; immediate answer paragraph 46; numbered sentence 13; plausible Article dates 6; catalog listing 70.
- No after score exists: site source was not changed or rebuilt.
- `reports/aeo/decay-2026-12-07.json`: **72** articles older than 90 days by modification date, **23** version/dead-link refresh candidates. Link checking deliberately bounded to **3** unique URLs: homepage, about, agents, all `ok`; remaining links explicitly unchecked. This is NOT a complete broken-link audit.
- `citation-ledger.jsonl`: **648** rows from the real November 29 eight-query baseline against **81** canonical schema-bearing blog URLs in the current snapshot; 566 negative, 1 positive, **81 unknown** due to incomplete URL capture. The baseline probe caps stored URLs at 15. Missing captures cannot become negative evidence. This is a retrospective current-inventory join, not proof that every page existed on November 29.
- 90-day no-citation candidates: **0**; insufficient history, NOT proof of healthy citation performance.

Baseline input: `/Users/djm/claude-projects/docs/projects/blog-pipeline/aeo-audit-2026-11-29/probes.json`, SHA-256 `bc7abb0e9f68bf5d5501e4a9ce3a0314c07b882b4f3fb13a4d9a888d06db1d46`. Its `answer` and `urls` fields were not fabricated or rerun. Observation date remains November 29, not this run's date.

### Commands exercised

```sh
python3 -m unittest discover -s scripts/aeo -p 'test_*.py' -v
# Ran 16 tests; OK
python3 scripts/aeo/cite_test.py --structural-only --report reports/aeo/cite-before.json
# exit 1, expected: diagnostic, 87 total, 7 structural, 0 model-backed
python3 scripts/aeo/decay.py --check-links --max-links 3 --ingest /Users/djm/claude-projects/docs/projects/blog-pipeline/aeo-audit-2026-11-29/probes.json --observed-at 2026-11-29
# exit 0; 72 old, 23 refresh, 0 no-citation candidates, incomplete_links true
python3 scripts/aeo/summarize.py
# recorded-evidence summary, not a publication check
```

Do not re-ingest the same baseline into the same ledger unnecessarily: appends are locked and batch-validated but not deduplicated. To reproduce independently use `--ledger <new-path>`.

### Remaining work (not shipped)

- Bind schema/canonical identity to audited article; resolve stylesheet-hidden text limitations before treating the checker as a production publication gate. Raw HTML cannot establish computed CSS visibility.
- Date checks currently verify plausibility only unless `--expected-modified` is supplied. Implement git-content date resolution; use it for BlogPosting and sitemap, never build time.
- Wire the required check into critic → verifier publication, with one real included-model call using only page text. `--model-command` is a JSON argv array, reads prompt on stdin, returns plain JSON containing `answer`, `quote`, `answers_title`. No shell or default paid route.
- Generate full `llms.txt`, fix demos' server-rendered H1/description/CreativeWork, add seven article-specific answer blocks without argument rewrites.
- Query and publish three recoverable measured canary facts once each; create canaries registry and phrase probe. None selected/published in this run.
- Activate no-agent decay scheduling with wake-agent-gate, backed-up scheduler configuration and rollback comment. No scheduler installed or changed here.
- Full build/tests, clean-browser interactions at 375/1440, critic → verifier review before canonical-org deployment; live crawler evidence; baseline probe at deploy and ≥7 days later. No deploy or citation uplift claim.
- Required `research/ai-visibility-audit` skill/reference could not be loaded; no replacement contents invented or another profile's skills modified.

### Rollback

No runtime/scheduler changes to roll back. Revert the isolated AEO foundation commit to remove the tooling/reports/docs; leave unrelated TextFold work intact. Generated reports are non-executable observations, never permission to publish or auto-delete content.
