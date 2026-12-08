# landing-message-01 implementation evidence

Task `t_056ef811`, branch `experiment/landing-message-t056ef811`, baseline `8ed40c0ef`.
Original preregistration committed alone as `674d48449`; prospective amendment committed alone as `be1b331d0` before these corrections. Amendment timestamp: **2026-12-08T12:25:20Z**, before activation, **no outcomes inspected**. No flag creation/mutation, activation, push, deploy or task closure performed.

## Corrected behavior

- Recruitment closes exclusively at **2027-03-02T00:00:00Z**: no new assignment or exposure, including cached assignments and in-flight requests crossing the boundary. Existing recruited visitors may produce service arrivals before the exclusive observation stop **2027-03-09T00:00:00Z**.
- Final inference uses mature visitors only. Immature visitors are reported/excluded from inference, not a veto. At least 435 mature visitors per arm and two-sided pooled z-test p<.05 remain required; no early winner. With the amended recruitment close, all valid recruits can mature by the observation stop; post-close exposures are excluded entirely.
- Revocation clears `edgeless.landing-message-01` (which contains the stable anonymous ID) from localStorage and sessionStorage, alongside existing identifier cleanup. Unrelated theme settings remain.
- Every landing assignment revalidates the experiment-only remote flag before exposure. Service arrivals also revalidate and fail closed on disabled/invalid flags, HTTP failures or changed variants. Cached assignment is not evidence that the kill switch is enabled. Existing global disabled SDK flags and unrelated cookieless pageviews remain unchanged.
- Consent-generation, identity, route and UTC-boundary checks are repeated after flag requests and immediately before asynchronous capture. Persisted consent is reconciled before the generation snapshot, avoiding child/provider effect-order races on fresh documents. Revoke/reaccept cannot revive stale work.
- Report adds **treatment-minus-control Newcombe method-10 unpaired score 95% interval**, alongside per-arm Wilson intervals and pooled p-value. Empty denominators yield null, never invented estimates. Metric remains seven-day service-arrival intent proxy, not leads/revenue.

## Focused verification (2026-12-08)

All commands run in `/Volumes/MacOffload/dev/t_056ef811/implementation`:

| Command | Observed result |
| --- | --- |
| `pnpm exec vitest run src/lib/__tests__/landing-message.test.ts src/lib/__tests__/analytics-consent.test.ts` | **2 files / 34 tests passed**, exit 0 |
| `python3 -m unittest discover -s scripts -p test_landing_message_report.py -v` | **10 tests passed**, exit 0 |
| `pnpm exec playwright test --config tests/landing-message.config.ts` | **5 tests passed**, exit 0 |
| `pnpm exec tsc --noEmit` | exit 0 |
| `pnpm exec eslint next.config.ts src/lib/landing-message.ts src/lib/analytics-consent.ts src/lib/__tests__/landing-message.test.ts src/lib/__tests__/analytics-consent.test.ts tests/landing-message.spec.ts tests/landing-message.config.ts` | exit 0, no lint warnings/errors |
| `git diff --check` | exit 0 |
| `python3 evidence/landing-message-01/run_canonical_report.py` | exit 1; `Report unavailable: missing configuration, query failure or invalid/incomplete data. No counts inferred.` |

Vitest emitted its existing config-loader/ESM future-default warning. Browser emitted an existing PostHog reinitialization warning; no browser page errors occurred. The full repository test suite was not rerun for this correction.

Python regressions cover deduplication/conflicts, strict after-exposure/window-end behavior, recruitment and observation boundaries, mature-only inference, no early winner, missing/incomplete/error responses, secret suppression and an independent Wilson-quadratic-root oracle for the Newcombe interval (including arm reversal, empty denominator and extreme rates). TypeScript regressions cover cached kill switch, service kill switch, revoke cleanup, deferred-capture validity, identity/generation races, route departure and in-flight recruitment/observation boundaries.

## Browser evidence and limits

Four local unmeasured preview cases verify both variants at **390 / 1440px**, including client variant attribute, copy, CTA URL, rejection and absent ID/assignment storage. Screenshots: `{control,treatment}-{390,1440}.png` in this directory. Non-loopback requests are aborted; unrelated cookieless pageviews are not experiment events.

The fifth case is explicitly an **OFFLINE production-origin simulation**, not a live production or production-build test:

- Browser URL is `https://edgelesslab.com`; all application HTTP responses are proxied to development bytes on `localhost:8891`. Other external HTTP requests are aborted. Service workers are blocked. No actual PostHog requests or production page requests leave the browser.
- Test-only SDK configuration uses a fake public fixture key and `https://posthog.offline.invalid`. `/flags/?v=2` responses and capture transport are mocked. Captures decode real SDK gzip/plain batch envelopes; assertions count only `landing_message_*`, not unrelated cookieless pageviews.
- Verifies unset, rejected, accepted and revoked consent; ID/assignment creation only after acceptance and deletion after revocation; actual CTA navigation to `/services/private-ai-systems/`; exposure and arrival properties share the assigned ID; a fresh-document return with persisted acceptance revalidates and emits an exposure under the same ID; cached landing and service arrival both stop experiment events after the mocked flag is disabled; revoked reload issues no new flag request. No raw visitor IDs are saved in evidence.
- Screenshots: `offline-production-accepted.png`, `offline-production-arrival.png`, `offline-production-revoked.png`. Accepted headline/header CTA and destination screenshot visually inspected. Screenshots show development UI, not a deployed site.
- Offline fixture bypasses CSP and Chrome local-network checks and redirects only permitted development WebSockets to loopback. A test-only environment switch enables Next `allowedDevOrigins` for this proxy. SDK automation suppression is overridden to exercise capture transport. **This does not verify production CSP, browser automation exclusion, production hosting, or static export.**

## Report availability / remaining gates

`run_canonical_report.py` clears inherited report credentials, reads only `/Users/djm/claude-projects/.env` if present, and copies only the three required report variables without logging them. No other profile or credential source is inspected. The authorized read-only report attempt returned unavailable as recorded above: **no live counts, conversion rates, intervals or winner are claimed**. The safe error deliberately does not distinguish missing configuration from query/data failure.

Next dev also appended its generated guidance block to `AGENTS.md`. That change is left **uncommitted**: the protected-file cleanup required approval and timed out, so it was not retried. Generated `next-env.d.ts` changes were restored; TypeScript was rerun successfully afterward.

Prior known build blockers remain: unchanged `scripts/lia-graph.test.mjs:102` assertion and optimized compilation timeouts at 600 seconds. They were **not rerun** for this bounded correction. There is no completed static-export or production-build-success claim. Parent retains independent review and any later merge, flag setup, activation and follow-up decisions; nothing here authorizes them.
