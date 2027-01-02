# TextFold faithfulness experiment — frozen protocol v1

Task: t_e82b98c0; downstream scientific review: t_8c801bc1.
Protocol was recorded in Kanban comment 25396 before any trial generation or labels.

## Inputs and generation

Use the committed essay.md and corpus/{floatingpoint,modules}.md, not existing
editorial fold.final.json or the toolchain smoke sample. Preserve exact input hashes
in protocol.json and each wrapper metadata sidecar. Exactly three fresh attempts
per text, IDs `{essay,floatingpoint,modules}-0{1,2,3}`, no score-based reruns.
Use unchanged scripts/field-notes/textfold-wrapper.py from
ce303e8c54204effe20030d579bde19cfbda7385, TextFold 0.10.59,
OpenAI via existing authenticated Codex CLI, explicit model gpt-6.2-sol,
temperature null/provider-default, prompt policy all-paragraphs-v1.
Native internal retries are not additional experimental replicates. No paid
account enrollment, credential changes, publication or deployment is authorized.

`execute-trials.py` runs the wrapper once per registered attempt and keeps logs,
prompts, raw cached responses, native ladders and metadata under evidence/.
Successful unedited flat exports are also copied byte-for-byte to runs/<id>.json.
Failures remain in the execution ledger, are never silently replaced and are not
scored. Native pre-cache failures may lack raw replies (see toolchain README).

## Lexical measurement

Sentence segmentation uses installed TextFold 0.10.59 tokenize_text,
split_sentences and plain, exactly as the wrapper. Normalize only whitespace via
`re.sub(r'\s+', ' ', text).strip()`, preserving case and punctuation.
Each level-2 sentence is checked as a substring in its corresponding level-1
paragraph. Fuzzy matching takes the maximum of Python difflib.SequenceMatcher
with autojunk=False against every level-1 sentence in that paragraph; threshold
is >=0.95. A run's share is sentence-weighted, not an average of paragraph shares.
Per-text summaries are unweighted mean/min/max of the three run shares.

The wrapper validates extractive Brief sentences before calling a fold successful;
therefore high lexical fidelity is partly enforced by construction. The trial
ledger and failures must accompany lexical metrics. These numbers are not an
independent test of unrestricted model-written summaries.

## Predeclared semantic sample and labels

For a run with N paragraphs, select paragraph indices floor((2*k+1)*N/10),
k=0..4, for EACH of levels 3 and 4. This selects ten parent spans per run,
distributed over the text and both levels. The sample uses only paragraph counts,
not labels, generated wording, scores or hash searches. Preserve all selected
spans, including repeated/overlapping propositions across levels.

An agent hand-splits each selected span into atomic propositions and labels EVERY
resulting proposition. CSV rows retain parent span ID, exact generated span,
atomic claim index/text, label, labeler, checked scope, evidence locator and quote,
and reasoning. Supported means level 1 entails the proposition; contradicted
means level 1 supplies incompatible evidence; absent means neither, including
facts only inferable from omitted code or general Python knowledge. Search beyond
the corresponding paragraph when necessary and name the reviewed level-1 scope;
never silently label with external knowledge. Evidence IDs reference run JSON
array paragraph_index / levels/1. Absent rows cite the nearest relevant text and
state the missing assertion, not a nonexistent disproof.

At least 30 atomic claims/text, covering all three runs, are required. This is a
stratified sample of spans with hand-atomized claims, NOT a uniform probability
sample of all atomic claims or exhaustive semantic evaluation. Report per-run
sampled claim shares and their per-text unweighted mean/min/max. No confidence
interval, human agreement, or external factual correctness is claimed. Labels of
record are agent hand-checks, not unreviewed prelabels; lexical overlap does not
imply semantic support.

## Offline replay

From repository root:

```sh
~/tools/textfold/bin/python scripts/field-notes/fold-faithfulness.py
~/tools/textfold/bin/python -m unittest discover -s scripts/field-notes/tests -v
```

Replay makes no model/network calls. It rejects missing/changed input/run hashes,
metadata/settings drift, incomplete labels and malformed evidence locators. The
JSON output is stable and has no execution timestamp. See verification.json for
exact execution receipts. Findings and this protocol document methods and limits;
there are no global memory updates.

To reproduce the percentage table exactly, add `--summary`. To independently
check both byte stability and the committed result (no inference):

```sh
REPLAY_DIR=$(mktemp -d "$TMPDIR/textfold-replay.XXXXXX")
~/tools/textfold/bin/python scripts/field-notes/fold-faithfulness.py --output "$REPLAY_DIR/first.json"
~/tools/textfold/bin/python scripts/field-notes/fold-faithfulness.py --output "$REPLAY_DIR/second.json"
cmp "$REPLAY_DIR/first.json" "$REPLAY_DIR/second.json"
cmp "$REPLAY_DIR/first.json" content/field-notes/agent-crashes/faithfulness/results.json
git diff --exit-code HEAD -- content/field-notes/agent-crashes/faithfulness/results.json
```

## Execution and interpretation notes

- The source essay was absent on this shared branch. Before any model call, the
  first launcher preflight failed; exact bytes were restored from committed
  `d5034eda9`. Comment 25399 records this setup failure. No experimental fold was
  replaced; all nine registered attempts completed with exit 0 in execution.json.
- The launcher uses at most three concurrent attempts, one subprocess per run.
  Its commands are recorded in individual receipts. After starting the batch,
  infrastructure-error handling was hardened to retain launch errors and worker
  exceptions rather than drop the ledger; these branches were tested with mocks,
  never by generating additional folds. The generation wrapper/settings stayed
  unchanged. Executing the launcher again refuses existing evidence.
- `labels-{essay,floatingpoint,modules}.csv` preserve the three bounded hand-check
  work products. `labels.csv` is their sorted union and the sole scoring input.
  Labels came from Kilo and two model-identical delegated hand-checks. There were
  no automatic semantic prelabels or independent human agreement measurement.
  All level-1 paragraphs were reviewed. Data and evidence linkage are checked by
  replay, but atomic decomposition completeness and entailment remain judgments.
- Assess source-relative support against the actual parsed level 1, not the full
  original Python documentation: code examples and identifier emphasis were lost
  before this experiment. The module `__all__`/`all` distinction and the
  floating-point rounding judgment are interpretation-sensitive. The absent
  category does not assert that these propositions are false in Python.
- Replaying also rejects missing prompts, cached responses, altered native
  assemblies and export/metadata/receipt mismatch. It assembles native ladders
  from cached replies without inference, then hashes all retained evidence.
  `sample-spans.json` exports the already-fixed positions for audit; generating
  that file after the runs does not redefine the earlier selection rule.
