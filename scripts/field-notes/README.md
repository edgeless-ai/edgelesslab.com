# Local TextFold tooling and comparison corpus

[TextFold](https://github.com/chenxiachan/textfold) by chenxiachan is Apache-2.0.
This wrapper uses its installed Python pipeline, not its hosted application or a
replacement summarizer. Tested with Python 3.11.3, TextFold **0.10.59**, and Codex
CLI 0.174.0. No site deployment is part of this tooling.

## Setup

```sh
python3 -m venv ~/tools/textfold
~/tools/textfold/bin/python -m pip install -U textfold
# To reproduce this tested integration rather than take upstream changes:
~/tools/textfold/bin/python -m pip install textfold==0.10.59
codex login status
```

Use an already-installed, authenticated `codex` CLI on PATH. Do not enroll in a
paid service or copy keys into this repository. This host uses its existing
ChatGPT authentication. The tested provider is **OpenAI through local Codex**,
model **gpt-6.2-sol**, passed explicitly rather than inferred from TextFold
settings. No TextFold account, server, HTTP service, or credential is used.
This is **offline from hosted TextFold**, not offline inference: Codex still
requires access to its own model provider. TextFold invokes Codex with a read-only
sandbox and an ephemeral scratch working directory. **Use only reviewed, trusted
Markdown**, such as this frozen corpus: that working directory is not a filesystem
isolation boundary. This integration does not establish that shell reads or
configured MCP servers are disabled; do not use it as a safe processor for
untrusted documents or assume credentials are inaccessible.

Codex exposes **no temperature control**. Omit `--temperature`: the recorded value
is `null`, with `temperature_policy: provider-default; CLI offers no control`.
Numeric requests are rejected before generation. Do not describe this as a
controlled-temperature experiment. Use the same explicit model and default
policy across the downstream experiment; provider-default sampling can change.

## Generate a fresh run

From the repository root:

```sh
~/tools/textfold/bin/python scripts/field-notes/textfold-wrapper.py \
  content/field-notes/agent-crashes/corpus/floatingpoint.md \
  floatingpoint-run-02 --model gpt-6.2-sol \
  --output-dir content/field-notes/agent-crashes/corpus/floatingpoint-run-02
```

Stdout is the JSON array; progress goes to stderr. The output directory **must
not exist**: previous runs cannot be overwritten. Each generation forces fresh
calls and has its own response cache; changing a run ID is not sufficient if an
old directory is reused. TextFold can retry failed reasoning requests internally;
this wrapper supplies no reasoning-effort override. Model/backend errors are not
replaced with synthetic output. Failures leave a failed status, prompts, partial
native state, and any response records already cached by TextFold. **Retention
limit:** the native Codex backend parses its reply before caching and deletes its
temporary files. Malformed JSON or a backend failure before caching may therefore
leave no raw reply. Such a failed attempt is not a scored trial; retain its failure
metadata and report the missing evidence rather than silently retrying it away.

Outputs:

- `fold.raw.json`: top-level array of `{section, paragraph_index, levels}`;
  `paragraph_index` is global and zero-based, keys `"1"` through `"5"` are strings.
- `metadata.json`: run ID, exact model, provider, temperature policy, TextFold
  version, UTC generation time, source/output SHA-256, and success/failure status.
- `raw/*.json`: unedited TextFold model response records, including sentence-index
  evidence selections. Preserve these for faithfulness scoring.
- `native.json`: native TextFold token document/ladders, before wrapper validation.

Levels: **1 Full** (source prose), **2 Brief** (1–3 source sentences), **3 Key**
(AI takeaway plus reason), **4 Takeaway** (AI), **5 Topic** (AI). The public
TextFold export field names define this mapping; historical internal ladder
comments reverse the Brief/Key terminology. **Experiment adaptation:** native
TextFold deliberately suppresses written levels for short/context-only units.
The wrapper replaces that one prompt rule with `all-paragraphs-v1`, requiring
nonempty AI takeaway/topic for every prose paragraph, without inventing omitted
code. This is an explicit prompt-policy change, not unmodified upstream default
behavior. Native `prompt_for`, `SCHEMA`, `llm.call`, `assemble` and public export
remain the implementation. Actual prompts and unit-ID maps are retained under
`prompts/`. Raw evidence selections must already be valid, ordered, unique,
in-range integer indices; no native sorting/truncation/default substitution is
accepted. Unlike native `ladder.build`, the wrapper does not delete cached
responses rejected by its validation; pre-cache backend failures have the
retention limitation described above.
The initial unmodified-default attempt failed on suppressed paragraphs and is
retained under `failed-default-policy-01/`; it is not a successful fold or trial.

Validation checks all five nonempty
levels and verifies Brief sentence selection verbatim/in order after whitespace
normalization. Missing generation units and TextFold's `local` fallback are errors,
not successful AI folds. Validation is structural/extractive, **not** a semantic
faithfulness judgment of levels 3–5. Never silently correct raw experiment files.

Markdown handling: CommonMark prose paragraphs, including list prose, in source
order. Headings label the following paragraphs. Inline markup is flattened and
whitespace normalized. Code fences, HTML blocks and tables are excluded. Long
prose paragraphs remain one native unit. Full means this rendered prose, not
literal Markdown syntax. Consecutive same-title headings are coalesced; indices
remain unique. If a viewer needs `[{section, paragraphs:[{levels}]}]`, group the
flat records into contiguous sections; the on-disk experiment format deliberately
follows the tooling card's per-paragraph schema.

## Corpus and sample

`content/field-notes/agent-crashes/corpus/` contains:

- `floatingpoint.md`: Python 3.14 tutorial, *Floating-Point Arithmetic: Issues and
  Limitations*; 1,604 words.
- `modules.md`: Python 3.14 tutorial, *Modules*; 2,753 words.
- `metadata.json`: source URLs, attribution, PSF-2.0 license URL, source/Markdown
  hashes, word-count method, and precise adaptation description.
- `LICENSE-python.txt`: complete source license page including notices.
- `sample-floatingpoint-01/`: the real, uncorrected full-text sample run. This
  setup smoke test is **not** one of the downstream preregistered nine trials.

Copyright © 2001 Python Software Foundation; All Rights Reserved. The corpus
contains **prose-only adaptations**, not complete tutorials: code examples and list-item text not wrapped in HTML `p` elements were omitted;
headings and all prose `p` elements (including those nested in lists) were retained
in source order, inline
markup flattened. Some paragraphs consequently refer to code on the linked
source page. Use these exact frozen Markdown bytes for comparisons; don't
silently refresh between trials. The sample's written levels derive from this
PSF-licensed text. Full attribution and modification notice are retained here
and in the metadata.

To refresh deliberately (requires network, not needed to run frozen corpus):

```sh
curl -fsSL https://docs.python.org/3.14/tutorial/floatingpoint.html -o "$TMPDIR/textfold-floatingpoint.html"
curl -fsSL https://docs.python.org/3.14/tutorial/modules.html -o "$TMPDIR/textfold-modules.html"
curl -fsSL https://docs.python.org/3.14/license.html -o "$TMPDIR/textfold-license.html"
~/tools/textfold/bin/python scripts/field-notes/prepare-corpus.py
```

## Deterministic verification

```sh
~/tools/textfold/bin/python -m unittest discover -s scripts/field-notes/tests -v
```

Unit tests exercise parsing, native-unit preservation, five-level validation,
noncontiguous/verbatim Brief, failure preservation, explicit model selection,
fresh-call policy and no-overwrite protection. Artifact tests revalidate the
committed corpus and real sample without any model/network call. The generation
command above is the additional live end-to-end check, not a deterministic test.
