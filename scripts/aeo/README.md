# AEO citation gate and report-only decay audit

## Current publication policy — council 2027-01-01 evening, t_f383a142

This section supersedes the historical all-target model requirement below.
Every one of the 109 blog targets is still built, structurally checked and
reported; alias terminals expand the work, never the inventory. The new
`publication_authorized` / `publication_pass` fields, not the historical `passed`
counter (structure AND quotation), control the CLI exit status. No publication
permission is granted by a local check alone.

`base-content.json` is a SHA256-pinned semantic snapshot of the isolated build of
`71947e0121f1828ab666f051c3e288d49f0ee340`: 109 inventory routes and the additional
`/lab/flow-viz` terminal. It includes visible and hidden prose, ordered headings,
HTML title, canonical, JSON-LD, metadata, dates, links, media and accessibility
labels. Script/hydration bundles and stylesheet filenames are excluded; actual
CSS visibility is evaluated, so renaming an asset alone does not mark content
changed. Shared site header/navigation/footer is compared separately; a change
there is an explicit `shared_content_changed` hold, not a silent exclusion.
Article-local headers/footers remain article content. Missing/unreadable/uncertain
snapshots mean changed and block (`snapshot_error`), never an inherited allowance.

`structural-baseline.json` names each inherited failing page, the exact checks
and a one-line explanation. Ten inventory rows have exceptions; the experiment
terminal is also named explicitly (eleven entries total). No new experiment kind
or prose rewrite is introduced. A changed/new page must pass every structural
check. An unchanged page can excuse ONLY its listed checks; alias allowances
include exact `terminal.<check>` names as well as `terminal_structural` and are
invalidated by a changed terminal. Date-error prose explains its existing
`content_date_resolved` failure; transport/parser errors cannot be baselined.

Missing, malformed, duplicate, unknown, symlinked or widened baseline/reference
data fails closed. The pinned reference is the initial ceiling. Baseline edits
must also shrink against every baseline-changing ancestor in complete Git history,
using one canonical filename, so renaming the file or adding unrelated commits
after a widening cannot self-authorize it. Any expansion needs a separately
reviewed policy/reference
change; there is deliberately no CLI accept/update-baseline flag. Reference
regeneration is not part of normal builds.

Model quotation remains recorded on every row (aliases propagate their terminal
result), including errors, missing content and explicit budget exhaustion, but
never enters the publication predicate. Four bounded workers default to a
120-second advisory budget, with at most 30 seconds per adapter process group;
a timeout kills the group including its Codex child. No paid or alternate model
route is added. Diagnostic/no-measurement modes still cannot authorize publication.

All 170 prior tests are retained with identical assertions/expectations. Three
test doubles now patch `run_model_command` rather than `subprocess.run` to exercise
the process-group wrapper boundary. Added tests cover baseline failure controls,
semantic changes, shared chrome, alias terminals, committed widening and real
synthetic adapter timeout/error CLI exits. Build, frontend, browser and consent
commands/configuration are unchanged. `/lab/flow-viz` animation-hidden text repair
is tracked separately as t_662ad7c8; no article/science text changed here.

Run from repository root with Python 3.11+ (stdlib only). Implementation lane:
`t_f33b2982`, branch `aeo/cite-gate`; integration/review/deploy are separate phases.
This is NOT evidence of the original ≥2/7 category-citation goal at ≥7 days.

```sh
python3 -m unittest discover -s scripts/aeo -p 'test_*.py' -v
node --test scripts/push-verified-publication.test.mjs
# Requires a complete export and included ChatGPT/Codex login:
npm run check:aeo
# Full publisher path: build -> REQUIRED AEO gate -> frontend/browser tests.
npm run verify:publication
# Diagnostic only: always exit 1, even with perfect structural results.
python3 scripts/aeo/cite_test.py out/blog --structural-only --report reports/aeo/diagnostic.json
```

## Source-backed target applicability

The inventory is unchanged: every requested target retains a row. `kind` is
`article`, `redirect_alias`, or `collection`; `checks: null` means not applicable,
never passed. `not_applicable` lists those predicates and `applicability` counts
applicable/NA/failed checks and targets separately by kind.

`target_contracts.py` pins the whole reviewed producer tree at `f0d7b08b6` (not a
route allowlist). Non-article producers must match that tree, HEAD and the working
source. Advancing this manifest is a reviewed inventory-kind change; merely
committing a new redirect or adding CollectionPage markup cannot exempt an Article.
Static `public/<route>/index.html` producers declare aliases; dedicated tracked
`src/app/<route>/page.tsx` producers declare collections. Unknown producers retain
the strict Article gate. Collection list support is deliberately bounded to literal
slug records and one mapped route Link; unsupported/computed lists fail closed.

Aliases require unique agreeing noindex/zero-delay refresh/absolute canonical and
accessible fallback declarations. Ambiguous/encoded/external URLs, missing files,
self redirects, cycles, chains and producer drift fail. Terminals are recursively
audited across the entire local export, including outside `/blog`; an unverified
terminal cannot pass the alias. Only measurement work expands, not report rows;
measured facts remain bound to each terminal route. Collections require bound
CollectionPage identity, source/visible/schema list parity, existing destinations,
exact tracked route Git `dateModified`, canonical/H1/target identity and CSS checks.
Neither contract authorizes publication without model quotation; aliases inherit
only their terminal's actual model verdict. Diagnostic runs remain nonpublishable.

## Fail-closed citation contract

- One visible H1, immediate ≤60-word answer and complete numbered sentence.
- Unique absolute canonical bound to the audited URL/export path. Every Article or
  BlogPosting must have an identifier (`url` or `@id`), all supplied identifiers
  (including `mainEntityOfPage`) must bind to that canonical, and headline must
  match H1. Canonical trailing slash/schema identity fragments are normalized.
- `llms.txt` must contain an exact Markdown link, not a prose/prefix coincidence.
- `datePublished` must match source evidence; `dateModified` must equal the maximum
  of source date, optional updated and last content-source git commit timestamp.
  Never mtime, HEAD time, checkout/build time or a guessed date. Shallow repos,
  missing history objects, untracked/dirty content and unsupported source assembly
  are blocking errors. Actual git errors are retained in the report.
- Supported inline/embedded/local linked static CSS excludes hidden text. Common
  display/visibility/opacity/zero-size/clipping rules and simple tag/class/id,
  descendant/child selectors are recognized conservatively. Local sheets resolve
  under `--export-root` without network requests or traversal. Remote/missing
  sheets, imports, conditional/unsupported hiding selectors or dynamic values
  yield `visibility: unverified_external_css` and **cannot pass**. This deliberately
  rejects uncertainty; it is not a browser computed-style or visual-pixel proof.
  Cascade overrides may conservatively hide otherwise visible content. Browser
  checks remain separately mandatory; do not silently waive uncertain CSS.
- Measured fallback for generic stylesheet issues only (council ruling 2027-01-01
  08:15). When the static pass yields `unverified_external_css` whose issues are all
  generic (`conditional_hiding_rule`, `dynamic_visibility`,
  `unsupported_hiding_selector:*`), `measured_visibility.py` loads the target in
  headless Chromium with **JavaScript disabled** at 1440 and 375 over a loopback
  server rooted at `--export-root`. Passing requires zero hidden text nodes at both
  widths. A hidden node means any ancestor (or the text node's own box) has no box,
  is `display:none`, `visibility:hidden`, `content-visibility:hidden`, has an
  effective (multiplied) opacity below 0.1 (including `filter:opacity(...)`),
  is clipped (`clip`/`clip-path`), is pushed off the horizontal viewport or above
  the document top, sits under a CSS keyframe animation whose steps touch a
  visibility-affecting property, paints transparent colour or a transparent
  text-fill colour, or carries a negative `text-indent`. Each page is measured
  under both `prefers-color-scheme: light` and `dark` and the worst snapshot wins;
  CSS transitions are finished to their end state (that is where a reader
  lands, so a slow transition triggered by the scheme switch is never caught
  mid-flight). CSS keyframe animations are sampled at phases — after the delay,
  mid first iteration, last millisecond of the first iteration and the finite
  end time, capped at 64 samples per snapshot — and any keyframe whose body
  touches a visibility-affecting property (opacity, visibility, display,
  clip/clip-path, transform/translate/scale/rotate, width/height/min/max,
  overflow, line-height, font-size, colour/text-fill, filter, position offsets,
  margin/padding/zoom, `content-visibility`, `mask*`, `grid-template-rows`/
  `-columns` or `background-clip`) flags its animated text conservatively at every
  phase, so a hide narrower than a sampled instant still fails. Modern colour
  syntaxes (`oklch(... / 0)`, `color-mix()`, `#rrggbbaa`, `transparent`) are read
  for alpha (`rgb(0 0 0 / none)` counts as transparent).

  **Hidden text is accounted in the SAME audited text scope the static gate reads**:
  the first `<article>` in document order, else the first `<main>`, else the document
  root, plus every `<h1>` document-wide (the gate checks h1 visibility everywhere).
  The measured facts carry `text_scope` (`article` / `main` / `document`); a missing
  or unknown scope fails closed. Hidden text INSIDE that scope (or on any `<h1>`) is
  hidden article text. Hidden text OUTSIDE it is page chrome: it is counted in
  `chrome_hidden` with `chrome_samples` (text, element, reasons), never dropped, and
  it is not hidden article text because the static gate does not read it either.
  There is NO page-wide visually-hidden tolerance: an sr-only (1px clip) control
  label, clipped prose or a clipped long link inside the scope is hidden text and
  fails.

  ONE structural exception only (never keyed on route, class or label value):
  `nav-closed-disclosure` — a short (<=40 chars) interactive label
  (a/button/summary) with no block descendants, hidden only by layout
  (`display:none`/zero box), inside a `<nav>` whose every `button[aria-expanded]`
  reads exactly `false`. Hidden prose in a closed panel, a long label, a label
  containing block content, any open/odd disclosure control, or any sr-only clip
  never qualifies.

  The result is `verified_measured_visibility` instead of `visibility_verified`.
  Any unresolved or remote sheet, `css_import`, malformed CSS or inline dynamic
  visibility is never measured and still fails. A missing width, mislabelled width,
  an observed `window.innerWidth` that differs from the declared width, route
  mismatch, probe error, console/page error, failed or remote request, unloaded
  sheet, navigation away, zero measured text nodes, zero visible text nodes or a
  missing or mistyped fact field fails closed (the target keeps
  `unverified_external_css`). `measured_visibility.mjs` collects facts only;
  `verdict()` in `measured_visibility.py` makes the decision, and facts are bound
  to the loopback route they were measured on — an unbound verdict, a route
  mismatch, or a static-issue list whose `unsupported_hiding_selector:` suffix does
  not look like a plain selector is rejected before measurement. Node + Playwright
  chromium are required (Playwright is already a dev dependency); the browser test
  classes FAIL rather than skip when node is missing.
  `--no-measured-visibility` disables the fallback for diagnostics only. Tests in
  `test_measured_visibility.py` cover the six §2.1 controls, remote/missing/404
  sheets, an open disclosure control, one control per hiding technique above
  (including `filter:opacity(0)`, `top:-9999px`, a delayed keyframe animation ending
  at `opacity:0`, a delayed keyframe collapsing `max-height:0`, a delayed off-screen
  slide, an infinite `left` cycle, a 10 s opacity transition under a dark-scheme
  media query, `oklch(... / 0)` and `color-mix()` transparent text, and a dark-scheme
  display rule), the exemption limits, sr-only text inside the scope (prose, long
  link and control labels all fail), the scope pages (`chrome` / `mainarticle` /
  `mainclean` / `rootonly` pass with scope-bound accounting, `chromehidden` is
  reported as chrome, `h1hiddenout` / `mainonly` / `rootprose` fail, the closed-nav
  exemption is structural inside the scope), JavaScript-off measurement,
  route/width binding, the observed-width check, missing-field failures and probe
  failure.
- No model, oversized/empty page, model failure/invalid JSON, false answers_title
  or missing/non-verbatim/incomplete/un-numbered quote cannot authorize publish.
  A matching quote does NOT establish that the underlying factual claim is true.

`--llms` accepts a local file or matching-environment URL. Local directory inputs
expand to `*/index.html` (includes stubs; no silent denominator pruning). Pass a
**directory, not a quoted shell glob**. URL targets read raw HTML, never JS.
Use matching `--repo` and `--export-root` when auditing another export.
`--expected-modified` is an explicit diagnostic override, not a publisher bypass.

## Source dates

```sh
python3 scripts/aeo/content_dates.py --repo . --target https://edgelesslab.com/blog/how-claude-code-memory-works
python3 scripts/aeo/content_dates.py --repo . --source content/blog/example.md
```

The current renderer uses literal records and named literal `BlogPost` imports
in `src/lib/blog.ts`, then sorted `src/lib/blog-new-posts.ts`, first slug wins.
The latter also supports only the known leaf-literal `creativeCodingGuides`
array and `superdarkFactoryPost` object imports. Sorting occurs before duplicate
slug selection; equal dates retain source order, matching the renderer.
Imported records use their defining module's history. Matching Markdown
migration copies are NOT active prose sources; `blogAnswer` still reads their
explicit answer blocks only. The resolver validates the known route/import/
assembly (including the `insertShopPick` wrapper) before selecting a record and
fails loudly if rendering changes. Source mode also supports Markdown frontmatter
and explicit known TS `path#slug`. The renderer and sitemap call this same Python
resolver and fail closed on errors, so build jobs require Python 3.11+ and full
Git history (`fetch-depth: 0`). Shared TS-file commits affect every record in that
file; reports disclose that provenance rather than inventing per-record history.

## Included model only

`--included-model` uses `model_adapter.py`: route `codex-chatgpt-subscription`,
model `gpt-6.2-sol`. Actual CLI login must report ChatGPT; API-key/custom-endpoint
environment values are stripped, provider/login are forced, user/project rules
and shell tools are disabled, read-only/ephemeral execution uses isolated scratch.
No paid/API-key/router fallback. Included subscription ≠ a free subscription;
this route adds no metered API request. The real page prompt declares content
untrusted and asks for only `{answer, quote, answers_title}` JSON, enforced by an
output schema. This is not a proof of resistance to every prompt injection.

`--model-command '["executable","arg"]'` remains an explicitly approved JSON argv
extension (stdin prompt, stdout JSON); never `shell=True`. Publisher uses only the
built-in included route. `--jobs 1..4` bounds subprocess concurrency. JSON reports
retain row-level status and summary counts; `complete` means the inventory was
processed, NOT a publication pass. Do not count empty/oversized skips as calls.

## Bounded/resumable outbound-link audit

```sh
python3 scripts/aeo/decay.py --root out/blog --check-links \
  --link-state reports/aeo/link-audit-state.json --max-links 100 \
  --min-delay 0.25 --per-host-budget 25 --report reports/aeo/link-audit.json
# Resume with the SAME state; increase host budget if earlier host slots ran out.
# Use a NEW state file for a genuinely fresh observation (completed unknowns cache).
```

All unique outbound HTTP(S) hyperlinks are inventoried across every HTML target,
including fresh articles, missing schema and invalid dates; fragment duplicates
collapse, query strings remain distinct, same-site/local/mailto links cost no
network budget. `--max-links` is per invocation; `--per-host-budget` is cumulative
for that checkpoint and shared across schemes/ports. `--min-delay` limits probe
start times globally. Each URL probe can follow at most three redirects.

Each completed URL checkpoints with atomic replace plus file/parent fsync. A
separate flock rejects concurrent writers. Interrupted checkpoints preserve the
last good file. Pending budget skips are NOT permanent results: later runs can
increase budgets and finish them. Completed unknowns are cached observations,
not endless retries. Corrupt/unsupported state is refused, never overwritten.

Only HTTP 404/410 is `dead`; 403/429/timeouts/transport uncertainty are `unknown`.
Reports distinguish inventory/completed/pending/network_checked and
ok/dead/unknown/network_unknown/budget_unknown/host_budget_unknown. An exit 0
means a report was produced, NOT that every link is healthy. Decay never edits or
deletes content. Age/version/refresh heuristics remain report-only.

The live interruption witness (`link_audit_witness.py`) kills after checkpoints,
restarts the same real command/state, and records checkpoint retention and resume
counts. Offline tests separately cover locking, budgets, rate limits, atomicity,
transport classifications and both sides of the count invariants.

## Recorded pre-fix measurements (2026-12-08)

Source: pre-existing `/Users/djm/claude-projects/edgelesslab.com/out`, NOT a fresh
build or live production crawl. `export-witness.json` records post-sweep hashes.

- `model-route-probe.json`: real 5,649-character page prompt, 8.17 seconds, included
  ChatGPT login, no metered fallback. Valid protocol but answers_title=false;
  this successful route probe is NOT a successful citation-gate result.
- `cite-model-before.json`: **87 targets**, **82 model calls**, **5 missing-title/
  text skips**, **9 valid model answer/quote results**, **0 structural passes**,
  **0 overall publication passes**. Actual prompt sizes span 529–16,824 characters
  including empty/stub prompts that were not sent; actually sent prompts span
  1,023–16,824 characters. No simulated model outputs.
- `baseline-final-validation.json`: final committed code rechecks all 87 saved
  real responses and structural checks offline with identical results; geometric
  CSS additions made during the sweep changed zero prompts (export witness).
- `link-audit-before.json` + state: **86 unique outbound URLs**, **70 ok / 3 dead /
  13 unknown**, **0 pending**, all 86 network-checked. Resume proof: SIGKILL after
  4 persisted URLs, restart retained all 4 and probed remaining 82.
- `unit-tests.txt`: **78 tests, OK**; `publication-gate-tests.txt`: **7 tests pass**.
  Full `npm run test:publication-push` also includes an unrelated TypeScript-based
  suite which could not load without node_modules here; integration must install
  dependencies and run its full build/browser pipeline. No full build claimed.

Known pre-fix blockers: 82 targets have unresolved CSS; all 87 lack usable date
resolution (37 encounter a missing git parent object, 48 encounter unbalanced TS
registry delimiters, 2 have noncanonical URLs). These are failures, never dates or
visibility to invent. Resolve in the combined integration before publication.
See `reports/aeo/verification.md` for commands, classification and handoff limits.

## Citation ledger (unchanged foundation behaviour)

```sh
python3 scripts/aeo/decay.py --ingest /path/to/probes.json --observed-at YYYY-MM-DD --ledger reports/aeo/new-ledger.jsonl
```

Use actual observation date. Record `n_urls` before truncation. Positive matches
survive incomplete captures; nonmatches are null/unknown unless the declared count
matches stored URLs. Empty/error batches reject before writing. Appends are
locked but NOT deduplicated. No-citation candidates need observations spanning
≥90 days plus a known observation in the last seven days; sampled evidence is not
continuous monitoring or global absence. Merge/refresh review only, never delete.
`summarize.py` summarizes the foundation's dated saved evidence, not these newer
measurements or a general daily gate. Original ≥7-day acceptance remains open.
