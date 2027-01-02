#!/usr/bin/env python3
"""Offline replay of the preregistered TextFold experiment. No model calls."""
import argparse
import csv
from difflib import SequenceMatcher
import hashlib
import importlib.metadata
import importlib.util
import json
from pathlib import Path
import re
from statistics import mean

from textfold.tokens import plain, split_sentences, tokenize_text

ROOT = Path(__file__).resolve().parents[2]
DEFAULT = ROOT / 'content/field-notes/agent-crashes/faithfulness'
LABELS = ('supported', 'contradicted', 'absent')
SOURCES = {'essay': 'content/field-notes/agent-crashes/essay.md',
           'floatingpoint': 'content/field-notes/agent-crashes/corpus/floatingpoint.md',
           'modules': 'content/field-notes/agent-crashes/corpus/modules.md'}
DECLARATIONS = {
    'sentence_segmentation': 'TextFold0.10.59 tokenize_text/split_sentences/plain',
    'fuzzy': 'difflib.SequenceMatcher; autojunk=False; maximum source-sentence ratio >=0.95',
    'sample': 'levels3,4 at paragraph floor((2*k+1)*N/10), k=0..4; hand-atomize all selected spans',
}
FIELDS = ('run_id', 'span_id', 'span_text', 'atomic_index', 'claim', 'label',
          'labeler', 'checked_scope', 'evidence_locator', 'evidence_quote', 'rationale')


def require(condition, message):
    if not condition:
        raise ValueError(message)


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def normalize(text):
    return re.sub(r'\s+', ' ', text).strip()


def sentences(text):
    tokens = tokenize_text(text)
    return [normalize(plain(tokens[a:b], {})) for a, b in split_sentences(tokens)]


def lexical(records):
    """Measure rather than require verbatim Brief (unlike generation validation)."""
    total = exact = fuzzy = 0
    for paragraph in records:
        full = normalize(paragraph['levels']['1'])
        candidates = sentences(paragraph['levels']['1'])
        brief = sentences(paragraph['levels']['2'])
        require(full and candidates and brief, 'Empty lexical denominator')
        for sentence in brief:
            total += 1
            exact += sentence in full
            ratio = max(SequenceMatcher(None, sentence, source, autojunk=False).ratio()
                        for source in candidates)
            fuzzy += ratio >= 0.95
    require(total > 0, 'Empty lexical denominator')
    return dict(sentences=total, verbatim_matches=exact, fuzzy_matches=fuzzy,
                verbatim_share=exact / total, fuzzy_share=fuzzy / total)


def sample_spans(run_id, records):
    n = len(records)
    require(n >= 5, 'Sample needs at least five paragraphs')
    positions = [(2 * k + 1) * n // 10 for k in range(5)]
    require(len(set(positions)) == 5, 'Repeated sampled paragraph')
    return [dict(run_id=run_id, span_id=f'{run_id}:p{index}:L{level}',
                 paragraph_index=index, level=level,
                 span_text=records[index]['levels'][str(level)],
                 corresponding_level1=records[index]['levels']['1'])
            for index in positions for level in (3, 4)]


def spread(values):
    require(len(values) == 3, 'Every text needs three scored runs')
    return dict(mean=mean(values), min=min(values), max=max(values))


def validate_protocol(protocol):
    require(protocol['model'] == 'gpt-6.2-sol' and protocol['temperature'] is None
            and protocol['textfold_version'] == '0.10.59'
            and protocol['prompt_policy'] == 'all-paragraphs-v1', 'Protocol settings drift')
    require(all(protocol[key] == value for key, value in DECLARATIONS.items()),
            'Metric/sample declaration drift')
    expected = {f'{text}-{i:02}': (text, source) for text, source in SOURCES.items() for i in range(1, 4)}
    attempts = protocol['attempts']
    require(len(attempts) == 9 and {a['run_id'] for a in attempts} == set(expected),
            'Expected exactly the preregistered nine attempts')
    for attempt in attempts:
        require((attempt['text'], attempt['source']) == expected[attempt['run_id']],
                'Attempt ID/text/source mismatch')
    for text in SOURCES:
        require(len({a['source_sha256'] for a in attempts if a['text'] == text}) == 1,
                'Source hash changed between replicates')
    return set(expected)


def validate_evidence(directory, run_id, original, source, records, module):
    """Rebuild native assembly from retained responses, with zero inference."""
    evidence = directory / 'evidence' / run_id
    native = json.loads((evidence / 'native.json').read_text())
    doc = module.make_document(original, source.stem)
    expected_units = []
    expected_raw = set()
    for chunk in doc['chunks']:
        for part_index, uids in enumerate(module.ladder.parts(chunk)):
            name = f'{chunk["id"]}-{part_index}'
            prompt = (evidence / 'prompts' / f'{name}.txt').read_text()
            require('Experiment policy: EVERY unit is a source prose paragraph.' in prompt,
                    f'{run_id}: missing adapted prompt')
            require(json.loads((evidence / 'prompts' / f'{name}.units.json').read_text()) == uids,
                    f'{run_id}: prompt unit coverage')
            parts = [module.llm.system_for(doc['meta']), prompt, module.ladder.SCHEMA,
                     'codex/openai/gpt-6.2-sol']
            key = hashlib.sha256(json.dumps(parts).encode()).hexdigest()[:24]
            expected_raw.add(f'{key}.json')
            raw = json.loads((evidence / 'raw' / f'{key}.json').read_text())
            require(raw['models'] == ['codex/openai/gpt-6.2-sol'], f'{run_id}: raw model drift')
            units = raw['out']['units']
            require([u['id'] for u in units] == [f'U{i}' for i in range(len(uids))],
                    f'{run_id}: raw unit IDs')
            for uid, response in zip(uids, units):
                selected = response['evidence']
                require(isinstance(selected, list) and 1 <= len(selected) <= 3
                        and all(type(i) is int and 0 <= i < len(doc['units'][uid]['sents']) for i in selected)
                        and selected == sorted(set(selected)), f'{run_id}: invalid raw evidence')
                doc['units'][uid]['lad'] = module.ladder.assemble(
                    doc['units'][uid], response, doc['atoms'], 'codex/openai/gpt-6.2-sol')
                require(doc['units'][uid]['lad'] == native['units'][uid]['lad'], f'{run_id}: native drift')
                exported = module.fold.unit(doc, uid)
                actual = records[int(uid[1:])]['levels']
                require([actual[str(i)] for i in (2, 3, 4, 5)] ==
                        [' '.join(exported['brief']), exported['key'], exported['takeaway'], exported['topic']],
                        f'{run_id}: raw-to-export drift')
            expected_units.extend(uids)
    require(len(expected_units) == len(records) and len(set(expected_units)) == len(records),
            f'{run_id}: incomplete native coverage')
    require({p.name for p in (evidence / 'raw').glob('*.json')} == expected_raw,
            f'{run_id}: unexpected/missing cached responses')
    receipt = json.loads((directory / 'logs' / f'{run_id}.receipt.json').read_text())
    require(receipt['run_id'] == run_id and receipt['exit_code'] == 0, f'{run_id}: individual receipt')
    require((directory / 'logs' / f'{run_id}.stdout.json').read_bytes() ==
            (evidence / 'fold.raw.json').read_bytes(), f'{run_id}: stdout/export mismatch')
    require((directory / 'logs' / f'{run_id}.stderr.txt').is_file(), f'{run_id}: missing stderr')
    return {str(p.relative_to(evidence)): sha(p) for p in sorted(evidence.rglob('*')) if p.is_file()}


def load_experiment(directory):
    require(importlib.metadata.version('textfold') == '0.10.59', 'TextFold version drift')
    protocol = json.loads((directory / 'protocol.json').read_text())
    expected = validate_protocol(protocol)
    wrapper = ROOT / 'scripts/field-notes/textfold-wrapper.py'
    require(sha(wrapper) == protocol['wrapper_sha256'], 'Wrapper changed')
    spec = importlib.util.spec_from_file_location('faithfulness_wrapper', wrapper)
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    attempts = protocol['attempts']
    execution = json.loads((directory / 'execution.json').read_text())
    require(len(execution) == 9 and {r['run_id'] for r in execution} == expected,
            'Execution ledger missing/duplicate attempt')
    require(all(r['exit_code'] == 0 for r in execution),
            'Incomplete experiment: failed trials retained, no complete result may be reported')
    require({p.stem for p in (directory / 'runs').glob('*.json')} == expected,
            'Missing or extra raw fold exports')
    runs = {}
    for attempt in attempts:
        run_id = attempt['run_id']
        path = directory / 'runs' / f'{run_id}.json'
        source = ROOT / attempt['source']
        require(sha(source) == attempt['source_sha256'], f'{run_id}: source drift')
        records = json.loads(path.read_text())
        original = module.parse_markdown(source.read_text())
        require(isinstance(records, list) and len(records) == len(original), f'{run_id}: paragraph count')
        for i, (record, paragraph) in enumerate(zip(records, original)):
            require(record['paragraph_index'] == i and record['section'] == paragraph['section'],
                    f'{run_id}: paragraph identity')
            require(set(record['levels']) == set('12345') and all(
                isinstance(v, str) and v.strip() for v in record['levels'].values()),
                f'{run_id}: incomplete levels')
            require(record['levels']['1'] == paragraph['text'], f'{run_id}: source mismatch')
        evidence = directory / 'evidence' / run_id
        metadata = json.loads((evidence / 'metadata.json').read_text())
        require(metadata['run_id'] == run_id and metadata['status'] == 'complete'
                and metadata['model'] == protocol['model'] and metadata['temperature'] is None
                and metadata['textfold_version'] == protocol['textfold_version']
                and metadata['prompt_policy'].startswith('all-paragraphs-v1:')
                and metadata['source_sha256'] == attempt['source_sha256']
                and metadata['fold_sha256'] == sha(path), f'{run_id}: metadata drift')
        require(path.read_bytes() == (evidence / 'fold.raw.json').read_bytes(), f'{run_id}: edited export')
        receipt = next(r for r in execution if r['run_id'] == run_id)
        require(receipt['retained_export_sha256'] == sha(path), f'{run_id}: receipt drift')
        evidence_hashes = validate_evidence(directory, run_id, original, source, records, module)
        runs[run_id] = dict(text=attempt['text'], records=records, sha256=sha(path),
                            evidence_sha256=evidence_hashes)
    return protocol, runs


def validate_labels(rows, runs):
    spans = {span['span_id']: span for run_id, run in runs.items()
             for span in sample_spans(run_id, run['records'])}
    seen = {}
    counts = {run_id: dict.fromkeys(LABELS, 0) for run_id in runs}
    for row in rows:
        require(all(row.get(key, '').strip() for key in FIELDS), 'Incomplete label row')
        span = spans.get(row['span_id'])
        require(span is not None and row['run_id'] == span['run_id'], 'Unexpected sample span')
        require(row['span_text'] == span['span_text'], 'Edited parent span')
        require(row['label'] in LABELS, 'Unknown label')
        require(row['checked_scope'] == 'all-level1', 'Declare full level1 review scope')
        index = int(row['atomic_index'])
        require(index > 0, 'Invalid atomic index')
        indices = seen.setdefault(row['span_id'], [])
        require(index not in indices, 'Duplicate atomic claim ID')
        indices.append(index)
        match = re.fullmatch(re.escape(row['run_id']) + r':p(\d+):L1', row['evidence_locator'])
        require(match is not None, 'Invalid evidence locator')
        p = int(match.group(1))
        records = runs[row['run_id']]['records']
        require(p < len(records), 'Evidence paragraph missing')
        require(row['evidence_quote'] in records[p]['levels']['1'], 'Evidence quote mismatch')
        counts[row['run_id']][row['label']] += 1
    require(set(seen) == set(spans), 'Missing selected spans')
    for indices in seen.values():
        require(sorted(indices) == list(range(1, len(indices) + 1)), 'Atomic indices must be contiguous')
    for text in ('essay', 'floatingpoint', 'modules'):
        require(sum(sum(counts[r].values()) for r in runs if runs[r]['text'] == text) >= 30,
                f'{text}: fewer than 30 hand-checked claims')
    return counts


def recompute(directory):
    protocol, runs = load_experiment(directory)
    with (directory / 'labels.csv').open(newline='') as stream:
        reader = csv.DictReader(stream)
        require(tuple(reader.fieldnames or []) == FIELDS, 'Label CSV schema mismatch')
        rows = list(reader)
    counts = validate_labels(rows, runs)
    per_run = {}
    for run_id, run in sorted(runs.items()):
        labels = counts[run_id]
        total = sum(labels.values())
        per_run[run_id] = dict(text=run['text'], paragraphs=len(run['records']),
                               sha256=run['sha256'], evidence_sha256=run['evidence_sha256'],
                               lexical=lexical(run['records']),
                               sampled_claims=total, claim_counts=labels,
                               claim_shares={key: labels[key] / total for key in LABELS})
    per_text = {}
    for text in ('essay', 'floatingpoint', 'modules'):
        selected = [r for r in per_run.values() if r['text'] == text]
        per_text[text] = dict(
            runs=len(selected), sampled_claims=sum(r['sampled_claims'] for r in selected),
            verbatim_share=spread([r['lexical']['verbatim_share'] for r in selected]),
            fuzzy_share=spread([r['lexical']['fuzzy_share'] for r in selected]),
            sampled_claim_shares={key: spread([r['claim_shares'][key] for r in selected]) for key in LABELS})
    return dict(schema_version=1, protocol_sha256=sha(directory / 'protocol.json'),
                labels_sha256=sha(directory / 'labels.csv'),
                inference_during_recomputation=False, attempted_runs=len(protocol['attempts']), scored_runs=len(per_run),
                sampled_claims=len(rows), sampled_spans=len({r['span_id'] for r in rows}),
                semantic_scope='sampled spans, hand-atomized; NOT exhaustive or uniform atomic-claim sample',
                labelers=sorted({r['labeler'] for r in rows}),
                settings={key: protocol[key] for key in ('model', 'temperature', 'textfold_version', 'prompt_policy',
                                                         'sentence_segmentation', 'fuzzy', 'sample')},
                per_run=per_run, per_text=per_text)


def summary_table(result):
    """Exact percentage table embedded in findings.md, including all three-run ranges."""
    def percent(value):
        return (f'{100 * value["mean"]:.3f} '
                f'[{100 * value["min"]:.3f}–{100 * value["max"]:.3f}]')
    lines = ['| Text | Claims | Verbatim % | Fuzzy % | Supported % | Absent % | Contradicted % |',
             '|---|---:|---|---|---|---|---|']
    for text, title in (('essay', 'Essay'), ('floatingpoint', 'Floating point'), ('modules', 'Modules')):
        data = result['per_text'][text]
        cells = [title, str(data['sampled_claims']), percent(data['verbatim_share']),
                 percent(data['fuzzy_share'])]
        cells += [percent(data['sampled_claim_shares'][label])
                  for label in ('supported', 'absent', 'contradicted')]
        lines.append('| ' + ' | '.join(cells) + ' |')
    return '\n'.join(lines)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--directory', type=Path, default=DEFAULT)
    parser.add_argument('--output', type=Path)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--sample-spans', action='store_true', help='Export predeclared spans; no labels/scores')
    mode.add_argument('--summary', action='store_true', help='Recompute the exact findings percentage table')
    args = parser.parse_args()
    if args.sample_spans:
        _, runs = load_experiment(args.directory)
        result = [span for run_id, run in sorted(runs.items()) for span in sample_spans(run_id, run['records'])]
    else:
        result = recompute(args.directory)
    rendered = (summary_table(result) + '\n' if args.summary else
                json.dumps(result, ensure_ascii=False, sort_keys=True, indent=2) + '\n')
    if args.output:
        args.output.write_text(rendered)
    else:
        print(rendered, end='')


if __name__ == '__main__':
    main()
