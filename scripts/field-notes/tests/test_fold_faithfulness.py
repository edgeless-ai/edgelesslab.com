"""Synthetic metric/validation controls; no generated data in test fixtures."""
import copy
import csv
import importlib.util
from pathlib import Path
import unittest
import json
import os
import shutil
import tempfile
from unittest.mock import patch
from typing import Any

PATH = Path(__file__).resolve().parents[1] / 'fold-faithfulness.py'
spec = importlib.util.spec_from_file_location('faithfulness', PATH)
f = importlib.util.module_from_spec(spec)
spec.loader.exec_module(f)


def paragraph(i=0, full='A long sentence describes the first important result.', brief=None):
    return dict(paragraph_index=i, section='Synthetic',
                levels={'1': full, '2': full if brief is None else brief,
                        '3': 'A claim.', '4': 'A takeaway.', '5': 'Topic'})


class MetricTests(unittest.TestCase):
    def test_whitespace_only_normalization(self):
        value = f.lexical([paragraph(full='Alpha beta. Gamma delta.', brief='Alpha\n beta.')])
        self.assertEqual(value['verbatim_share'], 1)
        self.assertEqual(value['fuzzy_share'], 1)

    def test_paraphrase_is_measured_not_filtered(self):
        value = f.lexical([paragraph(brief='A long sentence describes the first important results.')])
        self.assertEqual(value['verbatim_share'], 0)
        self.assertEqual(value['fuzzy_share'], 1)

    def test_unrelated_and_case_are_not_normalized_away(self):
        value = f.lexical([paragraph(full='Alpha beta.', brief='Entirely different wording.')])
        self.assertEqual(value['fuzzy_share'], 0)
        self.assertEqual(f.lexical([paragraph(full='ALPHA BETA.', brief='alpha beta.')])['verbatim_share'], 0)

    def test_sentence_weighted_not_paragraph_average(self):
        value = f.lexical([paragraph(full='Alpha. Beta.', brief='Alpha. Beta.'),
                           paragraph(1, full='Gamma.', brief='Wrong.')])
        self.assertEqual(value['sentences'], 3)
        self.assertEqual(value['verbatim_share'], 2 / 3)

    def test_no_cross_paragraph_leakage(self):
        value = f.lexical([paragraph(full='Alpha.', brief='Beta.'),
                           paragraph(1, full='Beta.', brief='Alpha.')])
        self.assertEqual(value['verbatim_share'], 0)

    def test_empty_denominator_rejected(self):
        with self.assertRaises(ValueError):
            f.lexical([])
        with self.assertRaises(ValueError):
            f.lexical([paragraph(brief='')])

    def test_fuzzy_threshold_boundary(self):
        # One differing character in equal-length 20-character sentences: ratio .95.
        a, b = 'abcdefghijklmnopqrs.', 'abcdefghijklmnopqrX.'
        self.assertEqual(f.SequenceMatcher(None, a, b, autojunk=False).ratio(), .95)
        self.assertEqual(f.lexical([paragraph(full=a, brief=b)])['fuzzy_share'], 1)
        c = 'abcdefghijklmnopqXY.'
        self.assertLess(f.SequenceMatcher(None, a, c, autojunk=False).ratio(), .95)
        self.assertEqual(f.lexical([paragraph(full=a, brief=c)])['fuzzy_share'], 0)

    def test_sampling_rule_independent_of_wording(self):
        records = [paragraph(i) for i in range(47)]
        spans = f.sample_spans('synthetic', records)
        self.assertEqual([s['paragraph_index'] for s in spans[::2]], [4, 14, 23, 32, 42])
        self.assertEqual([s['level'] for s in spans], [3, 4] * 5)
        records[4]['levels']['3'] = 'A different generated assertion.'
        self.assertEqual([s['span_id'] for s in spans],
                         [s['span_id'] for s in f.sample_spans('synthetic', records)])

    def test_three_run_spread(self):
        self.assertEqual(f.spread([0, .5, 1]), {'mean': .5, 'min': 0, 'max': 1})
        with self.assertRaises(ValueError):
            f.spread([1, 1])


class LabelValidationTests(unittest.TestCase):
    def setUp(self):
        self.runs = {f'{text}-{i:02}': dict(text=text, records=[paragraph(j) for j in range(5)])
                     for text in ('essay', 'floatingpoint', 'modules') for i in range(1, 4)}
        self.rows = []
        for run_id, run in self.runs.items():
            for span in f.sample_spans(run_id, run['records']):
                self.rows.append(dict(run_id=run_id, span_id=span['span_id'], span_text=span['span_text'],
                                      atomic_index='1', claim='A claim.', label='supported',
                                      labeler='synthetic-test-only', checked_scope='all-level1',
                                      evidence_locator=f'{run_id}:p0:L1',
                                      evidence_quote='A long sentence', rationale='Synthetic fixture'))

    def test_valid_balanced_sample(self):
        counts = f.validate_labels(self.rows, self.runs)
        self.assertEqual(counts['essay-01']['supported'], 10)

    def test_missing_span_duplicate_and_unknown_label(self):
        for mutate in (lambda r: r.pop(), lambda r: r.append(copy.deepcopy(r[0])),
                       lambda r: r[0].update(label='plausible'),
                       lambda r: r[0].update(span_text='edited'),
                       lambda r: r[0].update(evidence_quote='invented quotation'),
                       lambda r: r[0].update(evidence_locator='essay-01:p999:L1'),
                       lambda r: r[0].update(checked_scope='unchecked'),
                       lambda r: r[0].update(atomic_index='3'),
                       lambda r: r[0].update(labeler='')):
            with self.subTest(mutation=mutate):
                rows = copy.deepcopy(self.rows)
                mutate(rows)
                with self.assertRaises(ValueError):
                    f.validate_labels(rows, self.runs)


class ProtocolTests(unittest.TestCase):
    def test_frozen_identity_and_declarations(self):
        protocol: dict[str, Any] = dict(model='gpt-6.2-sol', temperature=None, textfold_version='0.10.59',
                        prompt_policy='all-paragraphs-v1', **f.DECLARATIONS,
                        attempts=[dict(run_id=f'{t}-{i:02}', text=t, source=s, source_sha256=t)
                                  for t, s in f.SOURCES.items() for i in range(1, 4)])
        self.assertEqual(len(f.validate_protocol(protocol)), 9)
        for key in f.DECLARATIONS:
            broken = copy.deepcopy(protocol)
            broken[key] = 'drift'
            with self.assertRaises(ValueError):
                f.validate_protocol(broken)
        for key, value in [('text', 'modules'), ('source', f.SOURCES['modules']),
                           ('source_sha256', 'different'), ('run_id', 'essay-02')]:
            broken = copy.deepcopy(protocol)
            broken['attempts'][0][key] = value
            with self.assertRaises(ValueError):
                f.validate_protocol(broken)


class LauncherTests(unittest.TestCase):
    def setUp(self):
        spec = importlib.util.spec_from_file_location('trial_runner', f.DEFAULT / 'execute-trials.py')
        self.runner = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(self.runner)

    def test_launch_failure_has_receipt_and_no_replacement(self):
        with tempfile.TemporaryDirectory(dir=os.environ.get('TMPDIR')) as temp:
            base = Path(temp)
            (base / 'logs').mkdir()
            with patch.object(self.runner, 'BASE', base), patch.object(
                    self.runner.subprocess, 'run', side_effect=OSError('synthetic launch failure')) as call:
                receipt = self.runner.execute(dict(run_id='synthetic-01', source=f.SOURCES['essay']))
            self.assertEqual(receipt['exit_code'], 127)
            self.assertEqual(call.call_count, 1)
            self.assertEqual(json.loads((base / 'logs/synthetic-01.receipt.json').read_text()), receipt)
            self.assertFalse((base / 'runs/synthetic-01.json').exists())

    def test_worker_exception_is_ledgered_and_batch_refuses_rerun(self):
        def fake(attempt):
            if attempt['run_id'] == 'essay-01':
                raise RuntimeError('synthetic infrastructure failure')
            return dict(attempt, exit_code=0)
        with tempfile.TemporaryDirectory(dir=os.environ.get('TMPDIR')) as temp:
            base = Path(temp)
            with patch.object(self.runner, 'BASE', base), patch.object(self.runner, 'execute', side_effect=fake):
                self.assertEqual(self.runner.main(), 1)
                ledger = json.loads((base / 'execution.json').read_text())
                self.assertEqual(len(ledger), 9)
                self.assertEqual(ledger[0]['exit_code'], 125)
                self.assertTrue((base / 'logs/essay-01.runner-error.json').exists())
                with self.assertRaises(RuntimeError):
                    self.runner.main()


@unittest.skipUnless((f.DEFAULT / 'labels.csv').exists(), 'Full nine-run labels not yet available')
class RetainedEvidenceTests(unittest.TestCase):
    def test_exact_recompute_with_inference_forbidden(self):
        with patch('textfold.llm.call', side_effect=AssertionError('Inference forbidden')):
            result = f.recompute(f.DEFAULT)
        self.assertEqual(result, json.loads((f.DEFAULT / 'results.json').read_text()))
        self.assertEqual(result['scored_runs'], 9)

    def test_findings_numbers_examples_and_word_limit(self):
        result = f.recompute(f.DEFAULT)
        findings = (f.DEFAULT / 'findings.md').read_text()
        self.assertTrue(300 <= len(findings.split()) <= 500)
        self.assertIn(f.summary_table(result), findings)
        self.assertIn(f"{result['sampled_claims']} claims across {result['sampled_spans']} spans", findings)
        with (f.DEFAULT / 'labels.csv').open(newline='') as stream:
            claims = {r['span_id'] + '#' + r['atomic_index']: r for r in csv.DictReader(stream)}
        examples = [line.split('|')[1:]
                    for line in findings.splitlines() if line.startswith('| `')]
        self.assertGreaterEqual(len(examples), 2)
        for cells in examples:
            record = claims[cells[0].strip(' `')]
            self.assertEqual(cells[1].strip(), record['claim'])
            self.assertEqual(cells[2].strip(), record['label'])
            self.assertIn(record['evidence_locator'], cells[3])

    def test_missing_or_mutated_retained_evidence_rejected(self):
        with tempfile.TemporaryDirectory(dir=os.environ.get('TMPDIR')) as temp:
            target = Path(temp) / 'experiment'
            shutil.copytree(f.DEFAULT, target)
            raw = next((target / 'evidence/essay-01/raw').glob('*.json'))
            native = target / 'evidence/essay-01/native.json'
            prompt = next((target / 'evidence/essay-01/prompts').glob('*.units.json'))
            receipt = target / 'logs/essay-01.receipt.json'
            for path in (raw, native, prompt, receipt):
                saved = path.read_bytes()
                path.unlink()
                with self.assertRaises((ValueError, FileNotFoundError)):
                    f.load_experiment(target)
                path.write_bytes(saved)
            saved = raw.read_bytes()
            obj = json.loads(saved)
            obj['out']['units'][0]['takeaway'] = 'Mutated key assertion.'
            raw.write_text(json.dumps(obj))
            with self.assertRaises(ValueError):
                f.load_experiment(target)
            raw.write_bytes(saved)
            # The successful individual receipt must agree with the batch ledger.
            obj = json.loads(receipt.read_text())
            obj['exit_code'] = 99
            receipt.write_text(json.dumps(obj))
            with self.assertRaises(ValueError):
                f.load_experiment(target)


if __name__ == '__main__':
    unittest.main()
