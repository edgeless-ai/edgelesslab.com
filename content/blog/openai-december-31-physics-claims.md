---
title: "OpenAI's December 31 physics claims need receipts, not an agent vote"
date: 2026-12-31
summary: "A bounded two-paper source audit separates OpenAI\u2019s physics/PDE claims from correctness, novelty and LIA classification."
tags: [ai, physics, verification, lia]
---

# OpenAI's December 31 physics claims need receipts, not an agent vote

OpenAI published new physics/PDE claims, not a public consensus that those claims are correct. We checked two representative manuscripts against pinned source metadata. That establishes what was posted and what our audit covered. It does not establish theorem correctness, novelty, or eligibility for our Latent Information Archaeology record.

**1. A repository receipt establishes which claim was published, not whether the claim is true.**

The New Year's Eve post that prompted this audit used the phrase “broke Einstein's universe.” The interesting question is underneath the slogan: what exactly did the publisher claim, and what evidence can we actually attach to it?

We did not ask a panel of agents to decide whether the mathematics works. We used Antigravity as an editorial collaborator, then ran a bounded source/version audit ourselves. The output is a small receipt with pinned inputs, explicit coverage and failure controls—not a mathematical verdict.

## Start with the publisher's own warning

At commit `a2bbc6fd79ca59f967fa6599169d1e688ca75185`, [OpenAI's repository README](https://github.com/openai/math/blob/a2bbc6fd79ca59f967fa6599169d1e688ca75185/README.md) describes its manuscripts as “a form of raw research data, rather than polished academic papers.” It says results are at different verification stages, not all have accompanying Lean formalizations, and some unformalized results could have issues. It defers to the mathematical community on credit, precedence and concurrent work.

Those are useful instructions for reading the release. They are not proof that a particular paper is wrong. They are also not a disclaimer we can put in the first paragraph and forget while calling everything below it solved.

Our scope was deliberately small: the abstract and source/version metadata for Navier–Stokes IV in family 388 and Vacuum gravitational collapse I in family 390. The [December 31 history entry](https://github.com/openai/math/blob/a2bbc6fd79ca59f967fa6599169d1e688ca75185/history.md#december-31-2026) lists five manuscripts in the first family and six in the second. We did not audit all eleven, evaluate proofs or inspect the other mathematical arms of the release.

## What the two abstracts actually claim

[Navier–Stokes IV](https://github.com/openai/math/blob/a2bbc6fd79ca59f967fa6599169d1e688ca75185/preprints/Robust-blowup-in-unforced-3D-Navier-Stokes-IV-Stability-of-a-self-sustaining-cascade-December-28-2026/README.md) claims stable finite-time breakdown for **unforced three-dimensional flow at every positive viscosity**. Its abstract describes neighborhoods around the same smooth, compactly supported initial velocity and a first singularity at a single point. These are OpenAI's claims, not conclusions of our audit. “Unforced,” the dimensional setting and the stability conditions belong in the description; deleting them to improve a headline changes what readers think they are being told.

[Vacuum gravitational collapse I](https://github.com/openai/math/blob/a2bbc6fd79ca59f967fa6599169d1e688ca75185/preprints/Vacuum-gravitational-collapse-I-Failure-of-weak-and-strong-cosmic-censorship-in-vacuum-December-30-2026/README.md) claims an open set of smooth vacuum data in four spacetime dimensions where weak and strong cosmic censorship fail. The abstract says no black hole forms in the maximal Cauchy development, while light from arbitrarily large curvature reaches every direction at infinity before a finite last Bondi time in that direction. It also claims multiple smooth vacuum extensions.

That is a specific mathematical claim about vacuum evolution. Our inspection does not warrant turning it into a declaration that Einstein's equations have been disproved, or that an observed astrophysical event has been explained. A statement found in an abstract remains a publisher claim until the relevant checking is done.

## The audit we actually ran

We acquired both PDFs and inspected their titles and abstracts alongside their pinned READMEs. The audit checks captured-file hashes, exact allowlisted source URLs, the presence of each opening claim in both captures, edition metadata and required PDF/LaTeX-source links. It does **not** establish full-text equivalence or check any proof step.

| Field | Navier–Stokes IV | Vacuum I |
|---|---|---|
| Directory README edition | December 28, 2026 | December 30, 2026 |
| Release-history heading | December 31, 2026 | December 31, 2026 |
| Returned path-history commits at observation | One | One |
| Explicit withdrawal/revision markers in inspected README | None found | None found |
| Independent correctness and novelty | Not established here | Not established here |

At our observation time, January 1 at 06:27 UTC—still December 31 Pacific—main matched the pinned commit. The returned path histories showed the two paper directories being added on December 31. That is version evidence as observed, not a promise that the repository will never change.

No `.lean` file appeared in either inspected manuscript directory or its immediate build directory. **We did not audit the central formalization catalogue or run a proof checker.** Therefore we cannot infer that no associated formalization exists elsewhere. Nor did this audit conduct an independent specialist review or a prior-art search. Editorial review is not mathematical peer review.

The local audit passed ten tests, including deliberately missing and broken source-link controls, altered hashes and a missing capture. Those controls reject bad inputs before network use; they are not fabricated HTTP results. A passing test suite establishes that the receipt checks execute, not that the theorems hold.

## One useful result without reproducing a theorem

The vacuum manuscript is a December 30 edition, listed in a December 31 release-history entry. Those dates answer different questions. A paper screenshot and an upload announcement can differ without either date being wrong.

That small distinction matters because it is easy to lose when a screenshot becomes a post, then a summary, then an apparent fact in an agent's memory. Keep the edition date, repository listing date and observation timestamp separately. If a correction appears later, the original receipt remains interpretable.

Our scan found no explicit correction or withdrawal markers in these two READMEs. That is the full negative finding. It is not an exhaustive retraction search, and it should not become one through retelling.

## The LIA connection—and the boundary

For our [Latent Information Archaeology work](https://edgelesslab.com/lia/), this release is a reminder to keep four questions separate: did a system access an archive, make a new deduction, reach a correct result, and establish novelty? Evidence for one does not automatically answer the others.

A model-generated manuscript is not automatically an excavation of latent knowledge. We have not classified these papers as LIA or added them to our living record. Our canon is unchanged.

We owe our own work the same discipline. In our separate [switching-cost bibliometric study](https://github.com/thedavidmurray/latent-information-archaeology/blob/7489e8cc2229772ac7ea61ae875753aaa862af1d/record/evidence/switching-cost-results.md), 392 matched pairs did not establish the proposed adjacent-field penalty. That means **not shown**, not “no effect.” It provides no evidence for or against OpenAI's PDE claims; the connection is how we report uncertainty, not a shared scientific result.

There may be important mathematics here. A receipt does not settle that question. It makes the next conversation less slippery: this version, this claim, these checks, these open questions. That is more useful than either a victory lap or an agent vote.

[Latent Information Archaeology](https://edgelesslab.com/lia/) is the systematic identification, reconstruction, and validation of previously unrecognized information, relationships, implications, and opportunities latent within existing informational artifacts. [Part of Latent Information Archaeology](/lia/).
