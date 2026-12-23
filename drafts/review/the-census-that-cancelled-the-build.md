---
title: "The census that cancelled the build"
slug: "the-census-that-cancelled-the-build"
description: "A small census changed an engineering decision before a harness optimization became another thing to maintain."
status: draft
---

# The census that cancelled the build

We had a plausible optimization and a name for the thing we wanted to remove. Before building it, we counted.

The idea was to add a gate to our coding-agent harness: after an edit, run a deterministic check without spending another model turn just to ask for it. The pitch was attractive. Tests and linters are deterministic; why pay an agent to say “run the tests” again?

Attractive isn't the same as material. We set a decision rule before the build: proceed only if a lane's measured share of check-only turns reached **10%** of its model calls. Then we looked at our own transcripts.

## The count

The census covered the kilo, builder and verifier coding lanes. Its recorded result was **1,162 check-only turns across 123,908 model calls**. The lane breakdown:

| Lane | Check-only turns / model calls | Share |
|---|---:|---:|
| kilo | 517 / 53,269 | 0.97% |
| builder | 505 / 31,245 | 1.62% |
| verifier | 140 / 39,394 | 0.36% |

Builder was the highest at **1.62%**. None crossed the **10%** gate.

The census also reported a size-matched random-sample control and **10/10** hand spot-checks passing its recorded classification criteria. That is useful checking, not proof that every flagged turn was unnecessary or safe to remove. In particular, sampling turns already classified by the same rule does not independently validate the rule itself.

## What we actually counted

The measurement used assistant messages as a proxy for model calls because the stored API-call counter was incomplete for some sessions. It looked for single-terminal-call turns containing a recognized check, with a matching command earlier in the session and an earlier file edit. The edit did **not** have to occur between the previous check and the repeat. The classifier also misses some custom checks and multi-tool turns; conversely, a terminal command containing a check can contain other actions too.

That definition matters. A repeated test after a fix may be exactly the verification we need. A count of classifier matches is not a count of model calls that a replacement gate could safely eliminate. The spot-checks confirmed sampled matches against the recorded rule; they did not establish that removing those turns would preserve task success. Per-turn token counts were unavailable, so the study's token figures are allocations from session totals, not observed tokens for those calls.

The result is bounded to those lanes, that transcript window and that definition. A different workflow or a better measurement could lead to a different decision. This one did not establish an effect on speed, cost or correctness.

## The work we didn't start

Because the highest measured lane share was below the threshold, we skipped the proposed second phase. **No gate script, branch or A/B was built, and nothing was activated.** There is no measured speedup to report, no verified token saving, and no rollout graph hiding behind the headline.

That is the important outcome, not an apology for the lack of one. The census turned an attractive general idea into a local decision with an explicit boundary. We kept the option to revisit it if the workload or evidence changes, without taking on a new gate and its maintenance burden today.

A measurement that says “don't build” can be a shipped result. The thing shipped is the decision and the evidence behind it—not an optimization we never tested.

<!-- Editorial provenance, not for publication: source board t_2054ef0e, task_runs summary; detailed methods /Users/djm/claude-projects/docs/projects/harness-token-efficiency/census.md. Summary calls counts hash sha256; report identifies it as sha256_16. Queue.md inspected: current file contains W51, not the requested W52 row; reconcile before publication. -->
