from datetime import date
import json
from pathlib import Path
import tempfile
import unittest

import decay
from test_cite_test import HTML, URL


class DecayTest(unittest.TestCase):
    def test_old_posts_versions_and_link_status(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / 'example').mkdir()
            (root / 'example/index.html').write_text(HTML.replace('2026-11-01', '2026-07-01').replace('Review catches mistakes.', 'Uses Python 3.11. <a href="https://example.com/gone">Reference</a>'))
            report = decay.decay_report(root, date(2026, 12, 7), False)
            self.assertEqual(report['old_articles'], 1)
            row = report['posts'][0]
            self.assertIn('Python 3.11', row['versions'])
            self.assertEqual(row['links'][0]['status'], 'not_checked')
            self.assertTrue(row['refresh_candidate'])
            self.assertEqual(decay.decay_report(root, date(2026, 1, 5), False)['old_articles'], 0)

    def test_inventory_excludes_stubs_and_non_blog_canonicals(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            for name, html in [('valid', HTML), ('redirect', '<link rel="canonical" href="https://edgelesslab.com/">'), ('root', HTML.replace(URL, 'https://edgelesslab.com/'))]:
                (root / name).mkdir()
                (root / name / 'index.html').write_text(html)
            self.assertEqual(decay.article_inventory(root), [URL])

    def test_invalid_and_future_content_dates_are_reported(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / 'example').mkdir()
            for changed in ('2026-01-01garbage', '2099-01-01'):
                (root / 'example/index.html').write_text(HTML.replace('2026-11-01', changed))
                report = decay.decay_report(root, date(2026, 12, 7), False)
                self.assertEqual(report['errors'][0]['error'], 'invalid_content_date')

    def test_status_errors_are_not_dead_links(self):
        for code, expected in [('404', 'dead'), ('410', 'dead'), ('200', 'ok'), ('403', 'restricted'), ('429', 'restricted'), ('500', 'error'), ('000', 'error')]:
            self.assertEqual(decay.classify_status(code), expected)

    def test_ledger_negative_observation_is_explicit_and_window_covered(self):
        with tempfile.TemporaryDirectory() as tmp:
            ledger = Path(tmp) / 'ledger.jsonl'
            probes = [{'kind': 'category', 'q': 'A', 'answer': 'See source.', 'urls': ['https://edgelesslab.com/blog/other'], 'n_urls': 1, 'cited': True}]
            decay.append_probe(ledger, probes, '2026-08-01', [URL])
            self.assertEqual(decay.no_citation(ledger, [URL], date(2026, 12, 7)), [])  # One old observation is insufficient.
            decay.append_probe(ledger, probes, '2026-12-07', [URL])
            self.assertEqual(decay.no_citation(ledger, [URL], date(2026, 12, 7)), [URL])
            decay.append_probe(ledger, [{'q': 'B', 'answer': 'See source.', 'urls': [URL + '/']}], '2026-12-07', [URL])
            self.assertEqual(decay.no_citation(ledger, [URL], date(2026, 12, 7)), [])

    def test_incomplete_capture_never_becomes_negative_evidence(self):
        with tempfile.TemporaryDirectory() as tmp:
            ledger = Path(tmp) / 'ledger.jsonl'
            for fields in ({}, {'n_urls': 20}, {'n_urls': 0, 'cited': True}):
                probe = {'q': 'A', 'answer': 'See source.', 'urls': [], **fields}
                decay.append_probe(ledger, [probe], '2026-08-01', [URL])
                decay.append_probe(ledger, [probe], '2026-12-07', [URL])
            self.assertTrue(all(r['cited'] is None for r in map(json.loads, ledger.read_text().splitlines())))
            self.assertEqual(decay.no_citation(ledger, [URL], date(2026, 12, 7)), [])

    def test_failed_empty_probes_never_become_negative_evidence(self):
        with tempfile.TemporaryDirectory() as tmp:
            ledger = Path(tmp) / 'ledger.jsonl'
            for answer in ('', 'ERR timeout'):
                with self.assertRaises(ValueError):
                    decay.append_probe(ledger, [{'q': 'A', 'answer': answer, 'urls': []}], '2026-12-07', [URL])
            self.assertFalse(ledger.exists())

    def test_invalid_batch_is_atomic_and_future_dates_rejected(self):
        with tempfile.TemporaryDirectory() as tmp:
            ledger = Path(tmp) / 'ledger.jsonl'
            with self.assertRaises(ValueError):
                decay.append_probe(ledger, [{'q': 'A', 'answer': 'x', 'urls': []}, {'q': 'B', 'answer': '', 'urls': []}], '2026-12-07', [URL])
            self.assertFalse(ledger.exists())
            with self.assertRaises(ValueError):
                decay.append_probe(ledger, [{'q': 'A', 'answer': 'x', 'urls': []}], '2099-01-01', [URL])


if __name__ == '__main__':
    unittest.main()
