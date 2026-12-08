# landing-message-01 implementation evidence

Task `t_056ef811`, branch `experiment/landing-message-t056ef811`, baseline `8ed40c0ef`.
Preregistration was committed alone as `674d48449` before implementation. No outcome data inspected. No PostHog flag was created or changed, no push/deploy performed, and task remains open for independent review.

## Changes

- Existing headline/control preserved; neutral treatment only changes headline text. Hero classes, remaining copy, CTA labels/URLs and layout source preserved.
- Public PostHog flags request limited to `landing-message-01`, with credentials omitted, no referrer, and existing consented random ID. Missing/invalid assignments fail closed; asynchronous response rechecks consent and identity. No global SDK flag/consent configuration changes.
- Explicit production HTTPS, internal-opt-out, bot and hard-stop gates. Loopback previews are unmeasured and production ignores preview query parameters.
- Exposure and destination-route arrival events carry experiment ID, variant and matching anonymous visitor ID. Reporting deduplicates first exposure, excludes assignment conflicts, uses seven-day after-exposure arrivals (not clicks), and enforces frozen UTC/stop/maturity rules. The metric is intent proxy only, not leads/revenue.
- Read-only stdlib report uses environment credentials only, prints Wilson intervals and pooled two-sided test, fails nonzero without counts on configuration/query/data failure. It conservatively declares final inconclusive if any recruited windows remain immature, matching the frozen no-immature-windows rule.

## Verified

- `pnpm exec vitest run`: **28 files / 302 tests passed**.
- `python3 -m unittest discover -s scripts -p test_landing_message_report.py -v`: **8 tests passed**, including mock-only network errors, secret suppression, missing credentials and incomplete query responses.
- `pnpm exec tsc --noEmit`: passed.
- Scoped ESLint on experiment source/tests/config: no errors; one warning from assigning a mocked `window.location.href` in the unit test.
- `pnpm exec playwright test --config tests/landing-message.config.ts`: **4 passed**, using local development server and installed Chrome, rejecting analytics and blocking every non-loopback browser request. Client variant attribute, copy, CTA destination, missing ID/assignment storage and absence of PostHog requests asserted. These are development-browser checks, not production-export evidence.
- Screenshots: `evidence/landing-message-01/{control,treatment}-{390,1440}.png`. Treatment mobile and both desktop screenshots visually inspected for headline/CTA clipping. Next development indicator remains visible; no production screenshot claim.

## Blockers / remaining gates

- `pnpm build` failed in unchanged `scripts/lia-graph.test.mjs:102` (expected `/lia/figures/${fid}.svg` source), before Next build. Did not bypass hooks or alter the unrelated LIA files.
- Separate diagnostic `next build` and `next build --webpack` attempts timed out after 600 seconds during optimized compilation. **No completed static export or production-build success**.
- Initial shared dependency symlink was incompatible with Turbopack root resolution; replaced by worktree-local `pnpm install --frozen-lockfile`. Shared dependencies were not modified. Next dev needed `localhost` (not 127.0.0.1) for HMR hydration, webpack mode, and a 300-second startup allowance on this machine.
- Real report attempted: exited nonzero with no counts. `POSTHOG_PERSONAL_API_KEY`, `POSTHOG_HOST`, and `POSTHOG_PROJECT_ID` all absent in this builder environment. Parent must run from its authorized environment if available.
- Parent owns independent review, baseline build remediation/verification, 50/50 PostHog multivariate flag setup, merge/activation decisions and follow-up scheduling. Nothing here authorizes those actions.
- Site-local traffic session/status files were not present. Suggested append for parent-owned root session/status docs: “t_056ef811: prospective freeze 674d48449; consent-only landing headline implementation and read-only report prepared for independent review. Vitest 302, report unittest 8, Playwright 4 and TypeScript passed. Build blocked by unchanged LIA figure assertion; diagnostic optimized builds timed out. No live report credentials, flag change, push, deploy, activation or task closure. Screenshots: site evidence/landing-message-01/{control,treatment}-{390,1440}.png.”
