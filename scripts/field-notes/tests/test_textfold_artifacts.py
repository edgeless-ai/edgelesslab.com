"""Deterministic corpus and actual sample checks, never contacts a model."""
import hashlib
import importlib.util
import json
from pathlib import Path
import re
import unittest

ROOT = Path(__file__).resolve().parents[3]
CORPUS = ROOT / 'content/field-notes/agent-crashes/corpus'
spec = importlib.util.spec_from_file_location('wrapper', Path(__file__).resolve().parents[1] / 'textfold-wrapper.py')
assert spec and spec.loader
wrapper = importlib.util.module_from_spec(spec)
spec.loader.exec_module(wrapper)


class ArtifactTests(unittest.TestCase):
    def test_two_licensed_texts_with_matching_hashes_and_counts(self):
        items = json.loads((CORPUS / 'metadata.json').read_text())
        self.assertEqual(len(items), 2)
        for item in items:
            content = (CORPUS / item['file']).read_bytes()
            self.assertEqual(hashlib.sha256(content).hexdigest(), item['sha256'])
            count = len(re.findall(r"\b\w+(?:[’'-]\w+)*\b", content.decode()))
            self.assertEqual(count, item['word_count'])
            self.assertTrue(1500 <= count <= 3000)
            self.assertEqual(item['license'], 'PSF-2.0')
            self.assertTrue(item['source_url'].startswith('https://docs.python.org/3.14/tutorial/'))
        self.assertIn('royalty-free', (CORPUS / 'LICENSE-python.txt').read_text())

    def test_real_sample_all_paragraphs_five_levels_verbatim_brief(self):
        run = CORPUS / 'sample-floatingpoint-01'
        records = json.loads((run / 'fold.raw.json').read_text())
        metadata = json.loads((run / 'metadata.json').read_text())
        paragraphs = wrapper.parse_markdown((CORPUS / 'floatingpoint.md').read_text())
        wrapper.validate_fold(records)
        self.assertEqual(len(records), len(paragraphs))
        for record, paragraph in zip(records, paragraphs):
            self.assertEqual(record['levels']['1'], paragraph['text'])
            self.assertEqual(record['section'], paragraph['section'])
        self.assertEqual(metadata['status'], 'complete')
        self.assertEqual(metadata['paragraphs'], len(records))
        self.assertIsNone(metadata['temperature'])
        self.assertEqual(metadata['textfold_version'], '0.10.59')
        self.assertEqual(metadata['source_sha256'], hashlib.sha256((CORPUS / 'floatingpoint.md').read_bytes()).hexdigest())
        self.assertEqual(metadata['fold_sha256'], hashlib.sha256((run / 'fold.raw.json').read_bytes()).hexdigest())
        native = json.loads((run / 'native.json').read_text())
        self.assertFalse(native.get('gaps'))
        self.assertEqual(len(native['units']), len(records))
        self.assertTrue(all(unit['lad']['model'] != 'local' for unit in native['units'].values()))
        raw = list((run / 'raw').glob('*.json'))
        self.assertTrue(raw)
        for path in raw:
            response = json.loads(path.read_text())
            self.assertIn('out', response)
            self.assertIn(metadata['model'], ' '.join(response['models']))


if __name__ == '__main__':
    unittest.main()
