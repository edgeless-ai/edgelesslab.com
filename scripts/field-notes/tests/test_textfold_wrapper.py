import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

SCRIPT = Path(__file__).resolve().parents[1] / 'textfold-wrapper.py'
spec = importlib.util.spec_from_file_location('wrapper', SCRIPT)
wrapper = importlib.util.module_from_spec(spec)
spec.loader.exec_module(wrapper)


def record():
    return {'section': 'Example', 'paragraph_index': 0, 'levels': {
        '1': 'First sentence. Second sentence. Third sentence.',
        '2': 'First sentence. Third sentence.', '3': 'A synthesis. A reason.',
        '4': 'A synthesis', '5': 'Synthesis'}}


class WrapperTests(unittest.TestCase):
    def test_markdown_order(self):
        paragraphs = wrapper.parse_markdown('# A\n\nOne *word*.\n\n- List prose.\n\n```\nnot prose\n```\n\n## B\n\nOther.\n')
        self.assertEqual([p['section'] for p in paragraphs], ['A', 'A', 'B'])
        self.assertEqual([p['paragraph_index'] for p in paragraphs], [0, 1, 2])
        self.assertEqual(paragraphs[0]['text'], 'One word.')

    def test_empty_markdown(self):
        with self.assertRaises(ValueError):
            wrapper.parse_markdown('# Only heading')

    def test_native_unit_per_paragraph(self):
        paragraphs = wrapper.parse_markdown('# Test\n\n' + 'Sentence. ' * 40)
        doc = wrapper.make_document(paragraphs, 'test')
        self.assertEqual(len(doc['units']), 1)
        self.assertEqual(len(doc['units']['p0']['sents']), 40)

    def test_valid_noncontiguous_brief(self):
        wrapper.validate_fold([record()])

    def test_whitespace_normalization(self):
        item = record()
        item['levels']['1'] = item['levels']['1'].replace(' ', '\n')
        wrapper.validate_fold([item])

    def test_paraphrase_rejected(self):
        item = record()
        item['levels']['2'] = 'An invented claim.'
        with self.assertRaisesRegex(ValueError, 'non-verbatim'):
            wrapper.validate_fold([item])

    def test_partial_sentence_rejected(self):
        item = record()
        item['levels']['2'] = 'First'
        with self.assertRaisesRegex(ValueError, 'non-verbatim'):
            wrapper.validate_fold([item])

    def test_reordered_brief_rejected(self):
        item = record()
        item['levels']['2'] = 'Third sentence. First sentence.'
        with self.assertRaises(ValueError):
            wrapper.validate_fold([item])

    def test_missing_or_empty_level(self):
        for value in (None, ''):
            item = record()
            if value is None:
                del item['levels']['5']
            else:
                item['levels']['5'] = value
            with self.assertRaises(ValueError):
                wrapper.validate_fold([item])

    def test_temperature_not_faked(self):
        with self.assertRaisesRegex(ValueError, 'temperature'):
            wrapper.fold_markdown(Path('unused'), 'x', 'model', 0.0, output_dir=Path('unused'))

    def test_run_id_not_path(self):
        with self.assertRaisesRegex(ValueError, 'run_id'):
            wrapper.fold_markdown(Path('unused'), '../x', 'model', None, output_dir=Path('unused'))

    def test_pipeline_uses_real_export_and_fresh_calls(self):
        def call(prompt, schema, spec, cache_dir, **kwargs):
            self.assertTrue(kwargs['force'])
            self.assertEqual(spec['runtime'], 'codex')
            self.assertEqual(spec['model'], 'test-model')
            self.assertIn('Experiment policy: EVERY unit', prompt)
            return {'out': {'units': [{'id': 'U0', 'evidence': [0], 'takeaway': 'A summary', 'reason': 'A reason', 'topic': 'summary'}]}}, False
        with tempfile.TemporaryDirectory() as tmp:
            source, output = Path(tmp) / 'source.md', Path(tmp) / 'run'
            source.write_text('# Test\n\nFirst sentence. Second sentence.')
            with patch.object(wrapper.llm, 'call', call):
                result = wrapper.fold_markdown(source, 'run', 'test-model', None, output_dir=output)
            self.assertEqual(result[0]['levels']['2'], 'First sentence.')
            self.assertEqual(json.loads((output / 'metadata.json').read_text())['status'], 'complete')
            with self.assertRaises(FileExistsError):
                wrapper.fold_markdown(source, 'run', 'test-model', None, output_dir=output)

    def test_invalid_raw_evidence_and_empty_takeaway_fail_without_deletion(self):
        for evidence, takeaway in [([], 'Summary'), ([99], 'Summary'), ([1, 0], 'Summary'),
                                    ([0, 0], 'Summary'), ([True], 'Summary'), ([0], '')]:
            with self.subTest(evidence=evidence, takeaway=takeaway), tempfile.TemporaryDirectory() as tmp:
                source, output = Path(tmp) / 'source.md', Path(tmp) / 'run'
                source.write_text('First sentence. Second sentence.')
                response = {'out': {'units': [{'id': 'U0', 'evidence': evidence, 'takeaway': takeaway, 'reason': '', 'topic': 'summary'}]}}
                def call(*args, **kwargs):
                    raw = output / 'raw'
                    raw.mkdir()
                    (raw / 'response.json').write_text(json.dumps(response))
                    return response, False
                with patch.object(wrapper.llm, 'call', call), self.assertRaises(ValueError):
                    wrapper.fold_markdown(source, 'run', 'test-model', None, output_dir=output)
                self.assertEqual(json.loads((output / 'raw/response.json').read_text()), response)
                self.assertTrue((output / 'native.json').exists())
                self.assertTrue(json.loads((output / 'metadata.json').read_text())['status'].startswith('failed'))


if __name__ == '__main__':
    unittest.main()
