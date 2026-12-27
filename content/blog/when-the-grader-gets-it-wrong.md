---
title: "When the grader gets it wrong"
date: 2026-12-24
summary: "What public evaluations and our own review records reveal about checks, false confidence, and the limits of a done status."
tags: [agents, evaluations, reliability]
---

An agent was asked to send an email with counts of items that were ready and not ready. The check looked for the characters “3” and “4” in the email. It did not need to establish which count belonged to which category. An email that swapped the counts could satisfy that check while misleading its reader.

That example comes from [Eugene Yan’s investigation of public agent evaluations](https://eugeneyan.com/writing/public-evals). It stayed with me because the test has the shape of verification: look for the expected output, report a pass. But the thing the recipient needs is not the presence of two digits. It is a correct statement about the world.

We build systems in which agents research, write, implement, and review work. Their completion messages are useful for coordination. They are not receipts for correctness. Yan’s article made us ask a less comfortable question: when our agents say they are done, what evidence do we have that someone checked the work, and what did that check actually establish?

The answer is narrower than the dashboard might suggest. We can count review signals and references to artifacts. We cannot infer from those counts how much work was correct. Nor did we establish that most of our checks look only for presence. That is a failure mode we need to test, not a conclusion our board data can supply.

## What is an evaluation actually checking?

An evaluation gives an agent a task, lets it act, and applies a grader: a test or judgment that decides whether the result meets a standard. The task might ask for an email, a software change, or an answer supported by sources. The grader might inspect a file, run a test suite, or ask another model to judge the result.

Those are different things. A file can exist but contain the wrong answer. Tests can pass because they never cover the broken behavior. A model reviewer can read a plausible summary and miss that its source says the opposite. Even a human reviewer needs access to the relevant evidence and enough time to inspect it.

The grader is part of the measurement, not an objective window outside it. If it checks the wrong property, a clean result can be a confidently reported mistake. If it demands something the task never requested, it can reject good work. Both errors distort what we think we know about the agent.

Yan reports evidence of valid work being failed by graders in eight of the twelve public evaluations he studied. That is his synthesis of the cases he examined, not a representative estimate for all evaluations. The individual audits are still useful because they show how specific mismatches arise.

![Different ways graders can fail: rejecting valid work or accepting flawed work](/blog/when-the-grader-gets-it-wrong/03-two-grader-errors.png)

*A false negative rejects work that should pass; a false positive accepts work that should fail. The audits shown use different samples and methods, so their rates are not directly comparable.*

## Wrong in either direction

In a [public audit of Terminal Bench](https://preferencemodel.com/blog/terminal-bench-4-is-saturated), reviewers found unstated grader rules in 41 of 65 examined tasks. A model could do what the visible instructions asked and still fail because the grader expected an additional condition. That is a false negative: a valid result gets rejected.

A separate [DeepSWE review](https://epoch.ai/benchmarks/deepswe/review) hand-confirmed false negatives in at least 23 of 113 tasks it examined. The auditors stopped after reaching their threshold, so that is a lower bound for that audit, not a full count of all defects.

The opposite failure matters just as much. An [audit of Harvey LAB-AA](https://artificialanalysis.ai/articles/harvey-lab-aa-v1-1) reported material hallucinations in more than 60% of otherwise passing results across the models tested. That is not the share of all tasks that hallucinated: the denominator is already-passing results, and the hallucination check used model judges. Treat it as an audit finding with a method, not infallible ground truth.

The Terminal Bench auditors also ran a revised port. They reported 62.8% of attempts passing on the original and 89.2% on the port. The port made requirements clearer, but it also closed shortcuts and changed the environment. The difference does not tell us how much any single change contributed. It does tell us to inspect the test before treating a benchmark score as a property of the model alone.

![Reported results on the original benchmark and an audited port](/blog/when-the-grader-gets-it-wrong/05-repaired-benchmark.png)

*The comparison includes multiple changes to tasks, grading, and environment; it is not an isolated test of clearer instructions.*

## A lucky retry is not reliability

There is another way a good-looking number can hide a problem. Suppose an agent succeeds on 70% of trials. If we let it retry, what do we want to know: whether it succeeds at least once, or whether it succeeds every time?

Researchers call the first idea pass@k: the chance of at least one success across a chosen number of attempts. Pass^k asks for success on every attempt. Both are useful. If a person can cheaply inspect options and pick a good one, occasional success may be enough. If an unattended workflow needs the right result each time, consistency matters more.

For an illustrative agent with independent trials and a 70% chance on each, the chance of at least one success in five tries is about 99.8%. The chance of five successes in five tries is about 16.8%. Another hypothetical agent that always solves the same fixed 70% of tasks, and never the rest, has a different reliability profile despite the same average success rate. Neither scenario is measured from our board. They are examples of why the pattern of failures matters as much as the average. See the [reliability paper](https://arxiv.org/abs/2406.12045) for the formal definitions.

![Illustration comparing retries with repeatable success](/blog/when-the-grader-gets-it-wrong/02-retries-versus-reliability.png)

*Hypothetical agents, not our production measurements. The independent-retry calculation depends on its independence assumption.*

## We looked at our own completion records

We examined completed work cards in our agent system during the UTC window from November 24 to December 24, 2026, with the end excluded. A card is a unit of tracked work; an agent’s completed status is a coordination event, not proof that the delivered work is right.

We found 3,053 unique completed cards. Of those, 503, or 16.48%, had what we defined as an independent-verdict proxy: a terminal reviewer run or explicit negative verdict attributable to a different agent profile, on the card or a linked review. The measurement can include review before completion and later revisions. Different profiles are operationally separate roles; they do not guarantee different models, unbiased judgment, or a correct verdict.

We also found artifact references on 1,298 cards, or 42.52%. That means the records point to an attachment or other deliverable metadata. We did not establish that every referenced file was retrievable, complete, or good. Review and artifact-reference groups are not a funnel: we did not measure their overlap.

![Completed work, recorded review signals, and artifact references](/blog/when-the-grader-gets-it-wrong/01-where-done-is-checked.png)

*These are recorded signals, not a direct audit of correctness. The review and artifact groups are not necessarily nested.*

Among the 503 cards with the review proxy, 29 had a change-request signal: 5.77%. That is evidence that review sometimes records a request to revise. It is not a measured rate of false completion. A request could have happened before final completion, and the work could have been fixed before anyone marked it done. We cannot tell from this count how many completed deliverables were wrong, or how many errors reviewers missed.

That distinction changes the story. “A reviewer asked for changes” is more modest than “a reviewer overturned a false done claim.” The first is what our event definition can support. The second would require examining the actual result, the timing, and the requirement it failed.

## The control that found nothing

We compared a narrow post-completion signal, reopening, superseding, or a recorded status reversal, between the reviewed group and a size-matched sample without our review proxy. We found 0 of 503 in the reviewed group and 0 of 503 in the comparison group on that same measure.

![The same narrow post-completion signal in reviewed and matched unreviewed groups](/blog/when-the-grader-gets-it-wrong/04-null-control.png)

*No detected difference on this proxy is not proof of no defects or proof that review has no effect.*

This is an unexciting chart, and that is why it belongs here. A task can be wrong without being reopened. Review is not randomly assigned, and the more recent cards have less time for a follow-up to appear. Our comparison cannot isolate review’s effect. It can only say that this particular record-based signal detected no cases in either group over the available follow-up.

The change-request count and the null-control count also answer different questions. Putting them side by side as if one were a treatment and the other its outcome would make the comparison look more informative than it is. We need actual deliverables and requirements to measure false passes and false rejections.

## What we changed, and what remains open

Our evaluation guidance now asks the reviewer to inspect passing runs, not just investigate failures; compare each assertion with the original prompt in both directions; and count false claims of completion. In practice, that means asking both “does every asserted result have evidence?” and “did we check every requested outcome?” A correct answer to one does not settle the other.

For a research task, I want the reviewer to open the cited source and compare the claim with what it actually says. For a software task, I want the reviewer to distinguish a test that ran from a test that exercised the requested behavior. For an email, I want the check to associate each count with the right category, not merely spot the characters somewhere in the message. In each case, the proposed standard is tied to the work, not to the agent’s confidence in its own summary.

This is guidance we have written, not evidence that every execution path enforces it. We have not measured whether the change improves correctness, and we do not have a ground-truth sample of all completed work. A stronger next study would sample deliverables, preserve the original instructions, have reviewers independently judge the actual outputs, and record disagreements as well as errors. It would inspect apparently successful work as carefully as visible failures.

Our records show that review leaves useful traces, but those traces are not truth labels. Yan’s examples show that even a formal grader can ask the wrong question. The practical lesson for us is to keep the completion signal, keep the checks, and stop asking either one to stand in for evidence it does not contain.
