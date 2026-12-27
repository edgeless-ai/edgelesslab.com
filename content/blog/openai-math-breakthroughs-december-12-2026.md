---
slug: openai-math-breakthroughs-december-12-2026
title: "OpenAI Math, December 12, 2026: Twelve New Manuscripts, Including the Riemann Hypothesis"
description: "OpenAI's math repository added twelve manuscripts in three families: transcendence, Diophantine problems, and the extended Riemann hypothesis for Dedekind zeta functions. What was posted, and what has not been checked yet."
date: '2026-12-12'
tags:
- AI
- Mathematics
- OpenAI Math
- Research
readTime: 5 min
editorial: true
---

# OpenAI Math, December 12, 2026: Twelve New Manuscripts, Including the Riemann Hypothesis

On December 12, 2026, OpenAI added twelve new manuscripts to its public [math repository](https://github.com/openai/math/blob/main/history.md). They fall into three families. The last one claims a proof of the extended Riemann hypothesis for Dedekind zeta functions, which includes the classical Riemann hypothesis as a special case.

These are preprints posted by OpenAI. As of this writing, none of them has been refereed, and the repository has withdrawn papers before. Read everything below as "OpenAI claims", not "mathematicians have confirmed".

## Family 382: Transcendence (8 manuscripts)

This family builds on the "Euclidean geometry of tensors" from OpenAI's November 24 release. That release was about the complexity of algorithms, including matrix multiplication, integer multiplication and finite Fourier transforms. According to OpenAI, the tensor theory grew into an "arithmetic tensor geometry", and that turned out to be useful for transcendence questions. The manuscripts are:

- Arithmetic tensor geometry
- Adelic comparison for tensors and Hodge filtrations
- Monodromy and algebraic relations among periods
- Schanuel's conjecture
- The Mumford–Tate conjecture for abelian varieties
- Algebraic independence of odd zeta values
- The conjectures of Leopoldt and Gross–Kuz'min
- The p-adic Schanuel conjecture

Several of these titles name long-standing open conjectures. The titles alone don't tell you the exact scope of each claim, so read the papers before you quote them.

## Family 383: Diophantine problems (3 manuscripts)

- **The abc conjecture:** an explicit bound for integer triples.
- **Vojta's conjecture and strong Bombieri–Lang:** an effective form of Vojta's truncated height inequality for points of bounded degree, with applications to strong Bombieri–Lang.
- **Effective Zilber–Pink for mixed Shimura varieties.**

## Family 384: The extended Riemann hypothesis for Dedekind zeta functions (1 manuscript)

OpenAI states the claim like this: for every number field, the nontrivial zeros of its Dedekind zeta function lie on the critical line. Taking the number field to be the rationals gives the Riemann hypothesis.

## The Alpöge note

The release ends with a note. On December 7, Levent Alpöge [announced](https://x.com/__alpoge__/status/2130080183470411888) that he and a colleague had used Claude to get results on several of the same problems (families 383 and 384), and he shared their [formal problem statements in Lean](https://alpo.ge/statements_only.tar.gz). OpenAI says it is publishing its own approach to show the connection it found between number theory and tensor geometry.

So this is two separate AI-assisted efforts on overlapping problems. It is not a human check of OpenAI's proofs.

## Why we're cautious

- **No refereeing yet.** These are new manuscripts. Results this big normally take expert groups months to check.
- **The repository has withdrawn papers before.** On October 7, 2026, OpenAI withdrew three Hodge-conjecture manuscripts over a sign error and revised fourteen others. The repository is open about its corrections, and that history is exactly why a fresh claim deserves patience.
- **We haven't verified anything ourselves.** This post summarizes what OpenAI posted. It is not an assessment of the mathematics.

## Sources

- [OpenAI math repository: history](https://github.com/openai/math/blob/main/history.md) (December 12, 2026 entry)
- [OpenAI math repository: contents](https://github.com/openai/math/blob/main/CONTENTS.md) (families 382–384)
- [Levent Alpöge's announcement](https://x.com/__alpoge__/status/2130080183470411888)

*Edgeless Lab builds infrastructure for autonomous AI systems.*
