"""Real CLI-control flow on synthetic HTML/Git/subprocess fixtures, not live pages."""
from contextlib import redirect_stdout
import hashlib
import io
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import time
import unittest
from unittest.mock import patch

import cite_test as cite
import publication_baseline as baseline
from test_cite_test import HTML, URL


class PublicationCli(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        self.out = self.root / 'out'
        self.target = self.out / 'blog/example/index.html'
        self.target.parent.mkdir(parents=True)
        self.target.write_text(HTML)
        self.llms = self.out / 'llms.txt'
        self.llms.write_text(f'[Example]({URL})')
        self.ref = self.root / 'reference.json'
        self.base = self.root / 'baseline.json'
        self.adapter = self.root / 'adapter.py'
        self.adapter.write_text('import sys\nsys.stdin.read()\nprint("{}")\n')
        self.git('init', '-q')
        self.git('config', 'user.name', 'Fixture')
        self.git('config', 'user.email', 'fixture@example.invalid')
        self.git('-c', 'core.hooksPath=/dev/null', 'commit', '--allow-empty', '-qm', 'fixture')
        self.freeze([])
        location = patch.object(baseline, 'BASELINE_RELATIVE_PATH', 'baseline.json')
        location.start()
        self.addCleanup(location.stop)

    def git(self, *args):
        result = subprocess.run(['git', '-C', str(self.root), *args], text=True, capture_output=True,
                                env={k: v for k, v in os.environ.items() if not k.startswith('GIT_')})
        self.assertEqual(result.returncode, 0, result.stderr)
        return result.stdout

    def freeze(self, failures):
        reference = {'version': 1, 'base_commit': baseline.BASE_COMMIT, 'pages': {
            '/blog/example': {'snapshot': baseline.semantic_snapshot(self.target.read_text(), str(self.target), self.out),
                              'failures': failures}}}
        entries = [{'page': '/blog/example', 'checks': failures, 'reason': 'Synthetic inherited failure'}] if failures else []
        self.ref.write_text(json.dumps(reference))
        self.base.write_text(json.dumps({'version': 1, 'base_commit': baseline.BASE_COMMIT, 'entries': entries}))

    def run_cli(self, more=()):
        argv = ['cite_test.py', str(self.out / 'blog'), '--repo', str(self.root), '--llms', str(self.llms),
                '--export-root', str(self.out), '--expected-modified', '2026-11-01',
                '--reference', str(self.ref), '--baseline', str(self.base),
                '--model-command', json.dumps([sys.executable, str(self.adapter)]), *more]
        with patch.object(sys, 'argv', argv), patch.object(baseline, 'REFERENCE_SHA256', hashlib.sha256(self.ref.read_bytes()).hexdigest()), redirect_stdout(io.StringIO()) as output:
            code = cite.main()
        return code, json.loads(output.getvalue())

    def test_model_timeout_is_recorded_and_does_not_block_cli(self):
        self.adapter.write_text('import time\ntime.sleep(60)\n')
        with patch.object(cite, 'MODEL_TIMEOUT', 0.05):
            code, report = self.run_cli()
        self.assertEqual(code, 0)
        self.assertEqual(report['results'][0]['model_status'], 'TimeoutExpired')
        self.assertTrue(report['results'][0]['model_attempted'])
        self.assertTrue(report['publication_authorized'])
        self.assertFalse(report['results'][0]['model_quote'])

    def test_model_error_does_not_block_cli(self):
        self.adapter.write_text('raise RuntimeError("synthetic failure")\n')
        code, report = self.run_cli()
        self.assertEqual(code, 0)
        self.assertEqual(report['results'][0]['model_status'], 'CalledProcessError')

    def test_unexpected_adapter_error_is_advisory(self):
        with patch.object(cite, 'run_model_command', side_effect=RuntimeError('synthetic adapter bug')):
            code, report = self.run_cli()
        self.assertEqual(code, 0)
        self.assertEqual(report['results'][0]['model_status'], 'RuntimeError')

    def test_timeout_kills_adapter_descendants(self):
        marker = self.root / 'descendant-survived.txt'
        child = self.root / 'child.py'
        child.write_text('import time\nfrom pathlib import Path\ntime.sleep(0.5)\nPath(' + repr(str(marker)) + ').write_text("survived")\n')
        self.adapter.write_text('import subprocess,sys,time\nsubprocess.Popen([sys.executable,' + repr(str(child)) + '])\ntime.sleep(60)\n')
        with self.assertRaises(subprocess.TimeoutExpired):
            cite.run_model_command([sys.executable, str(self.adapter)], input='fixture', text=True, timeout=0.2)
        time.sleep(0.7)
        self.assertFalse(marker.exists(), 'adapter descendant outlived its timeout')

    def test_baselined_failure_passes_then_edited_page_blocks(self):
        self.target.write_text(HTML.replace('Gates check 3 conditions', 'Gates check conditions'))
        self.freeze(['numbered_sentence'])
        code, report = self.run_cli()
        self.assertEqual(code, 0)
        self.assertEqual(report['results'][0]['baseline_allowed'], ['numbered_sentence'])
        self.target.write_text(self.target.read_text().replace('Review catches mistakes.', 'Review catches errors.'))
        code, report = self.run_cli()
        self.assertEqual(code, 1)
        self.assertTrue(report['results'][0]['page_changed'])
        self.assertIn('numbered_sentence', report['results'][0]['blocking_checks'])

    def test_new_failure_on_untouched_page_blocks_cli(self):
        self.llms.write_text('The catalog no longer includes the unchanged article.')
        code, report = self.run_cli()
        self.assertEqual(code, 1)
        row = report['results'][0]
        self.assertFalse(row['page_changed'])
        self.assertIn('llms_listed', row['blocking_checks'])

    def test_missing_broken_and_widened_baseline_block_cli(self):
        initial = self.base.read_text()
        for bad in (None, '{', initial.replace('"entries": []', '"entries": [{"page":"/blog/example","checks":["canonical"],"reason":"unapproved"}]')):
            with self.subTest(bad=bad):
                if bad is None:
                    self.base.unlink()
                else:
                    self.base.write_text(bad)
                code, report = self.run_cli()
                self.assertEqual(code, 1)
                self.assertTrue(report['policy_errors'])
                self.assertIn('policy_error', report['results'][0]['blocking_checks'])

    def test_new_failing_page_and_missing_inventory_block_cli(self):
        target = self.out / 'blog/new/index.html'
        target.parent.mkdir()
        target.write_text(HTML.replace('<h1>', '<h2>').replace('</h1>', '</h2>'))
        code, report = self.run_cli()
        self.assertEqual(code, 1)
        self.assertEqual(report['total'], 2)
        self.assertIn('one_h1', report['results'][1]['blocking_checks'])
        target.unlink()
        self.target.unlink()
        code, report = self.run_cli()
        self.assertEqual(code, 1)
        self.assertTrue(any('inventory' in e for e in report['policy_errors']))

    def test_advisory_budget_exhaustion_is_explicit(self):
        page = cite.parse_page(HTML)
        with patch.object(cite, 'MODEL_DEADLINE', 0):
            row = cite.model_check(page, [sys.executable, str(self.adapter)])
        self.assertEqual(row['model_status'], 'advisory_budget_exhausted')
        self.assertFalse(row['model_attempted'])

    def test_committed_widening_cannot_self_authorize(self):
        self.target.write_text(HTML.replace('Gates check 3 conditions', 'Gates check conditions'))
        self.freeze(['numbered_sentence'])
        # Commit the original ceiling, then a shrink, then an unreviewed expansion.
        original = self.base.read_text()
        self.git('add', 'baseline.json')
        self.git('-c', 'core.hooksPath=/dev/null', 'commit', '-qm', 'original fixture')
        self.base.write_text(json.dumps({'version': 1, 'base_commit': baseline.BASE_COMMIT, 'entries': []}))
        self.git('add', 'baseline.json')
        self.git('-c', 'core.hooksPath=/dev/null', 'commit', '-qm', 'shrink fixture')
        self.base.write_text(original)
        self.git('add', 'baseline.json')
        self.git('-c', 'core.hooksPath=/dev/null', 'commit', '-qm', 'unapproved widening fixture')
        code, report = self.run_cli()
        self.assertEqual(code, 1)
        self.assertTrue(any('widened against' in error for error in report['policy_errors']))
        self.git('-c', 'core.hooksPath=/dev/null', 'commit', '--allow-empty', '-qm', 'unrelated fixture')
        code, report = self.run_cli()
        self.assertEqual(code, 1, 'an unrelated commit must not launder widening')
        self.assertTrue(any('widened against' in error for error in report['policy_errors']))

    def test_renamed_baseline_cannot_bypass_canonical_history(self):
        alternate = self.root / 'alternate.json'
        alternate.write_bytes(self.base.read_bytes())
        code, report = self.run_cli(['--baseline', str(alternate)])
        self.assertEqual(code, 1)
        self.assertTrue(any('canonical policy path' in error for error in report['policy_errors']))


if __name__ == '__main__':
    unittest.main()
