# landing-message-01 — prospective preregistration

Frozen 2026-12-08T11:05:24Z (actual UTC clock), before implementation or outcome inspection. Baseline commit 8ed40c0ef; task t_056ef811. This document is committed alone before implementation. No activation or deployment is authorized by this freeze.

## Intervention and assignment

PostHog multivariate flag `landing-message-01`: control 50%, treatment 50%, stable assignment using only `getConsentedAnonymousId()` (random anonymous ID created after accepted analytics consent). No identity, assignment request, experiment event or experiment storage before consent. Existing cookieless analytics and disabled SDK flags remain unchanged. Request only this flag through the public flags endpoint; do not broadly enable SDK flags. Missing/invalid assignment fails closed to existing copy without exposure.

Control: “Systems that work. / Studies that show why.” Treatment: “Explore AI systems. / See how they are built.” Neutral wording introduces no first-person claims. Only headline text changes; existing hero, CTA labels, CTA URLs, classes/layout remain. Local-only preview query `landing-message-preview=control|treatment` is not an assignment and never emits experiment measurements. Production ignores preview overrides.

Eligibility: consented visitors on https://edgelesslab.com/ during recruitment. Exclude all other hosts, bot user agents (bot, crawler, spider, headless, slurp, preview), and internal visitors explicitly opted out with localStorage `edgeless.experiments.internal=1`. Opt out before browsing; this is not an internal-person detection system. Identity is the consented anonymous browser ID, not a person/cross-device identifier. Revocation stops experiment work; stored assignment is unusable without matching consented ID. No new tracking or fingerprinting.

## Primary endpoint

Unique eligible consented landing visitors who subsequently **arrive** at `/services/private-ai-systems` (optional trailing slash), within 7 days strictly after their first exposure. Capture a destination-route arrival, not a CTA click or prefetch. All experiment events explicitly carry experiment_id, variant, experiment_visitor_id matching the assignment ID, production hostname, internal=false and bot=false. First exposure defines variant and time; exclude visitors with conflicting variants in either event stream. Deduplicate conversions per visitor. Count all eligible exposed visitors in the denominator once their seven-day window matures, including those who never arrive. Require conversion by the hard stop.

This is a weaker qualified-intent proxy: a service-page arrival suggests interest but does not demonstrate a submitted lead, fit, revenue, or even reading the page. It is implementable without inventing a lead system or additional identity collection. Findings must never be labeled lead/revenue improvement. Consent selection and browser resets limit generalizability.

## Planning and decision

Assumed baseline 5% (planning assumption, not measured); MDE +5 percentage points to 10% (2x). Two-sided alpha .05, power .8. Standard independent-proportion normal approximation, pooled alternative p=.075:

`ceil((z(.975)*sqrt(2*p*(1-p)) + z(.8)*sqrt(.05*.95+.10*.90))**2 / .05**2) = 435 per arm`, 870 total. Computed with Python stdlib statistics.NormalDist and math.ceil. At 50 visitors/week this is 17.4 recruitment weeks, plus seven-day maturation. 50/week is an optimistic consented ceiling, not forecast actual eligible traffic; stop may leave this underpowered.

Recruitment closes **2027-03-02T00:00:00Z** (exclusive): no new assignment or exposure at/after this boundary, including returning cached assignments. Observations stop **2027-03-09T00:00:00Z** (exclusive). Existing recruited visitors may produce service arrivals until the observation stop. Follow-up readout: **2026-12-22** is status only, never an early winner. No early winner or optional stopping: final decision only at/after observation stop, >=435 mature visitors in each arm, and two-sided pooled z-test p<.05 on the mature cohort only. Positive treatment difference selects treatment; significant negative difference retains control. Otherwise inconclusive. Immature visitors are reported and excluded from inference, not a veto on a sufficiently powered mature cohort. Exposures at/after recruitment close are excluded entirely. Do not extend either boundary based on observed results. All counted inference windows must be complete.

Amendment **2026-12-08T12:25:20Z**, before activation and with **no outcomes inspected**: resolves the original all-recruits-mature/late-exposure contradiction by separating recruitment close from observation stop and specifying mature-only inference. The original preregistration remains preserved in commit `674d48449`; this is an explicit prospective amendment, not a claim that these amended words were in the original freeze.

Operational checkpoint **2026-12-27**: launch was delayed; the December 22 status checkpoint was missed. Next status-only follow-up **2027-01-10**. This adds an operational readout date only; hypothesis, variants, endpoint, sample size and frozen recruitment/observation boundaries above are unchanged. No winner may be selected early.

Read-only report: UTC boundaries, first-exposure deduplication, conflict exclusion, strict after-exposure conversion within seven days, explicit production/internal/bot filters, Wilson 95% arm intervals and pooled two-sided p-value. Print recruitment and mature counts separately. Missing credentials, query/network errors and malformed/truncated responses are errors, not invented zero counts. Report API is read-only POST query; credentials only from environment, never logs. Review and activation remain separate gates; no flag creation here.
