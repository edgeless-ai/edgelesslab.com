---
title: "A field guide to Jev: what decision models are good for"
date: "2026-12-04"
summary: "Jev and the models that copied it answer typed questions with probabilities instead of writing text. Here are the patterns that work, the evidence behind them, and where they break."
tags: [AI, evaluation, decision-models]
---

# A field guide to Jev: what decision models are good for

Jev, from TypeSafe, is the first popular "System One" model. You send it a state, which is some text or JSON, plus a set of typed questions. It answers every question in one pass, in about a tenth of a second, and it never writes prose. A **noul** returns the probability that a statement is true. A **choice** picks from up to 255 options and returns a probability for each. A **score** rates against ordered levels. Input costs $0.042 per million tokens, and output is free.

Within two months the same request shape showed up elsewhere. Microsoft's Decision-1.1 on Azure Foundry, OpenAI's Decisions API, and several open clones all accept it. So the patterns below apply to the whole category, not to one vendor.

We read all of TypeSafe's cookbooks, the independent evaluations, and the research on small judge models. This is the condensed version.

## The one idea: ask small questions, combine them in code

Every good use of Jev has the same shape. Code owns the workflow. Jev supplies the judgments code can't make: does this sentence say what the source says, which of these 31 intents is this, is this message toxic. Code then combines the answers with thresholds and rules you can read and change.

The most common failure is the opposite: one big question. "Does this reply invent any fact, name, number or offer?" bundles five judgments into one yes or no. When we tried that, it flagged 17 good replies for every 2 real problems. Splitting it into one judgment per sentence, and putting every field the judgment depended on into the state, fixed most of it. TypeSafe's own docs say the same thing: each question should be a gut check that a knowledgeable person could answer in a few seconds.

## Patterns worth copying

**Fan out in one request.** Questions are evaluated in parallel and in isolation, so 45 questions cost about the same latency as one: a 144 ms median against 151 ms in TypeSafe's [content audit demo](https://docs.typesafe.ai/demos/content-audit). Ask everything you might need and ignore the answers that don't apply. See [speculative fan-out](https://docs.typesafe.ai/patterns/fan-out).

**Let code find candidates and let Jev choose one.** A regex proposes the phone numbers, amounts or dates in a document. Jev picks the right one from that list, and code copies the exact text. The model never writes a digit, so it can't invent one. See [value extraction](https://docs.typesafe.ai/cookbooks/pre_parsed_value_extraction_cookbook).

**Pair every choice with a "does any option fit?" noul.** A choice always picks something, because its probabilities sum to one. The [companion noul](https://docs.typesafe.ai/patterns/companion-noul) tells you when none of the options fit. The docs disagree with themselves on this, and the pattern pages say the companion question works better than adding an "other" option.

**Use three bands, not one threshold.** Treat above 0.7 as yes and below 0.3 as no, and send the middle to someone else. In TypeSafe's [banking assistant](https://docs.typesafe.ai/cookbooks/pydantic_ai_banking_assistant), the assistant acts when it is at least 80% sure and otherwise asks the user to pick from two to four options. That raised accuracy from 96.0% to 98.3% while asking on only 6% of requests.

**Cascade: cheap model, Jev check, expensive model only on failure.** In the [SDE cascade cookbook](https://docs.typesafe.ai/cookbooks/sde_cascade), a small LLM answers and Jev checks six rules. Only 13% of answers fail and go to the big model. That reached 96.5% accuracy for about a quarter of the cost of always using the big model. Hightouch ran the same idea in production for [identity resolution](https://hightouch.com/blog/llm-judges-identity-resolution): Jev handles the confident cases and asks Opus about the uncertain middle. They got 98.8% accuracy against 99.0% for Opus alone, at about 4.4 times lower cost.

**Verify an LLM's answer against its source.** Three nouls (is the question answerable, did the model decline, is the answer supported) combine into a risk score. On 1,000 questions, passing only the low-risk answers kept 73% of them at 95.7% correct and held back 84 of the 115 wrong ones ([verify LLM outputs](https://docs.typesafe.ai/cookbooks/verify_llm_outputs)).

**Rerank a shortlist.** Fetch 30 candidates with keyword search, then sort them by P(relevant). On a legal retrieval set, top-1 accuracy went from 5% to 30% ([reranking](https://docs.typesafe.ai/cookbooks/rerank_typesafe)).

**Turn judgments into features.** Ask a few dozen scores per row and train a small classical model on the answers. In TypeSafe's [feature discovery cookbook](https://docs.typesafe.ai/cookbooks/autoresearch_feature_discovery), an LLM proposed new questions, Jev answered them, and the model kept a change only when its error on check rows dropped.

## Ideas to borrow from other judge models

The research on fact checking and LLM judges carries over almost directly:

- **Check sentences, not tiny facts.** [MiniCheck](https://arxiv.org/abs/2404.10774) matched GPT-4 at checking grounding at a fraction of the cost, without splitting text into atomic facts. Later work found that splitting finer adds noise. Make each sentence stand on its own (replace "she" with the name), then check it whole.
- **Ask "is this checkable?" first.** [VeriScore](https://arxiv.org/abs/2406.19276) only verifies sentences that make a checkable claim. Add one choice to the same request (claim, offer, pleasantry, opinion) and stop asking whether "Thanks for visiting!" is supported.
- **Pick thresholds the way you'd pick them for any classifier.** Label 100 to 200 examples per failure mode and measure precision and recall. Only let a check block when its precision holds up on examples you didn't tune on. [Trust or Escalate](https://arxiv.org/abs/2407.18370) shows how to choose a threshold with a real guarantee: test from the strictest threshold down and stop at the first one that fails. Hamel Husain's [judge guide](https://hamel.dev/blog/posts/llm-judge/) covers the labeling side well.
- **Ask the same thing two or three ways.** Rephrasings cost almost nothing in a fan-out, and averaging them is cheap insurance against one unlucky wording.

## Where it breaks

TypeSafe publishes an honest [jaggedness page](https://docs.typesafe.ai/model-jaggedness). It is weak at counting, math, date comparison and multi-hop reasoning. It reads instructions literally, leans toward the first option in a choice, and can be moved by adversarial text in the state, so don't treat it as a prompt-injection guard. Keep anything exact in code.

The calibration claim also needs checking on your own data. [Vals AI's independent evaluation](https://www.vals.ai/blogs/independent-evaluation-of-jev) found Jev the best calibrated of 12 systems on 10-K claim checks, but the worst on a legal benchmark, where it answered "Yes" to every item in one subtask. The `confidence` field is computed from the probabilities, so it adds no information of its own. And TypeSafe's own workflow evals grade against labels produced by other LLMs, not by people.

None of this makes the model less useful. It means a probability is only as trustworthy as the labeled sample you measured it on.

## Where to start

- The [docs index](https://docs.typesafe.ai/llms.txt), which links every cookbook. Read the one closest to your problem before designing.
- TypeSafe's [agent skill](https://github.com/typesafe-ai/skills), if you build with a coding agent.
- Microsoft's [Decision model guide](https://learn.microsoft.com/en-us/azure/foundry/foundry-models/how-to/use-foundry-models-microsoft-decision), if you need the same API inside your own Azure tenant. Its usage notes are a useful second opinion: scores depend on wording and order, so treat them as rankings first.
- The [Latent Space interview](https://www.latent.space/p/jev) with TypeSafe's CEO, for the reasoning behind the design. It's long, but it's the best explanation of why the model doesn't write text.
- [The Batch](https://www.deeplearning.ai/the-batch/models-built-to-do-one-thing-well) and [Flavio Copes' deep dive](https://flaviocopes.com/jev/), for shorter independent overviews.

The short version: find the place in your system where an LLM writes a paragraph that code then parses into a yes, a no or a label. That is where a decision model belongs.
