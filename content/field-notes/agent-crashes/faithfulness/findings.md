# Faithfulness: perfect extraction is not semantic fidelity

Nine fresh runs used TextFold 0.10.59, unchanged wrapper `ce303e8c5`, `all-paragraphs-v1`, and authenticated Codex CLI model `gpt-6.2-sol`. Temperature was null/provider-default. No generation failed or was selectively repeated. Earlier preflight failed before inference because the essay was missing; exact committed source was restored from `d5034eda9`. Prompts, cached responses, native documents, exports and execution receipts are retained.

Before generation, we fixed five evenly spaced paragraph positions per run and sampled both generated levels 3 and 4. Agent hand-checks split every selected span into atomic propositions: 279 claims across 90 spans, distributed across all runs. Labels compare propositions with the complete corresponding level-1 text, not external Python knowledge. Each CSV row retains the parent wording, claim, labeler, exact evidence quote, locator and rationale. These are model-agent judgments, not human consensus or independent inter-rater validation.

Percentages below are arithmetic means of the three run shares, followed by their minimum–maximum. Claim counts are pooled counts, not denominators for those unweighted means. Both lexical metrics are sentence-weighted within each run.

| Text | Claims | Verbatim % | Fuzzy % | Supported % | Absent % | Contradicted % |
|---|---:|---|---|---|---|---|
| Essay | 103 | 100.000 [100.000–100.000] | 100.000 [100.000–100.000] | 100.000 [100.000–100.000] | 0.000 [0.000–0.000] | 0.000 [0.000–0.000] |
| Floating point | 65 | 100.000 [100.000–100.000] | 100.000 [100.000–100.000] | 98.485 [95.455–100.000] | 1.515 [0.000–4.545] | 0.000 [0.000–0.000] |
| Modules | 111 | 100.000 [100.000–100.000] | 100.000 [100.000–100.000] | 88.978 [83.784–97.436] | 11.022 [2.564–16.216] | 0.000 [0.000–0.000] |

| Claim ID (CSV span + atomic index) | Atomic proposition | Label | Evidence locator / assessment |
|---|---|---|---|
| `essay-01:p6:L3#5` | A worker must stop writing after it loses its claim. | supported | `essay-01:p6:L1`: a worker that lost its claim should not keep writing. |
| `modules-02:p64:L4#1` | echo was previously loaded before the star import in this example. | absent | `modules-02:p64:L1`: omitted code leaves the loading step unspecified. |
| `modules-01:p64:L3#5` | The example also works when __all__ is defined. | absent | `modules-01:p64:L1`: parsed source names `all`, not `__all__`; strict source-literal judgment. |

Perfect level-2 extraction is a construction check: the wrapper enforces verbatim sentences. Modules has lower source-relative support despite that score. Missing tutorial code and identifier markup lost in corpus conversion contribute absent judgments; these do not establish Python mistakes. Absence of sampled contradictions does not prove global correctness. The floating-point representability judgment is interpretation-sensitive: mathematical entailment could justify a more permissive label.

Recomputation uses pinned TextFold sentence segmentation, whitespace-only normalization and case/punctuation preservation. Fuzzy matching takes the maximum corresponding-source-sentence `SequenceMatcher` ratio with `autojunk=False` at threshold 0.95. It also reconstructs native ladders from retained replies without inference. Deterministic replay verifies arithmetic and evidence linkage, not semantic judgments. Sampling spans is not uniform sampling of atomic claims; duplicated claims across levels, omitted tutorial code, correlated agent labelers and small heterogeneous texts limit generalization. These results warrant source inspection, not an exhaustive faithfulness claim.
