"""Synthetic offline regression evidence only; not a full export/build claim."""
import copy
import hashlib
import json
import os
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch

import publication_baseline as pb

HTML = '''<!doctype html><html><head><title>Test title</title>
<link rel="canonical" href="https://edgelesslab.com/blog/test">
<meta name="description" content="Test description">
<script type="application/ld+json">{"@type":"Article","dateModified":"2026-01-01"}</script>
<link rel="stylesheet" href="/_next/static/css/abc123.css">
<script src="/_next/static/chunks/abc123.js"></script></head>
<body><header><a href="/">Brand</a><nav>Menu</nav></header>
<main><article><header><h1>Test heading</h1></header><p>There are 12 examples.</p>
<h2>Details</h2><a href="/sources">Source</a><time datetime="2026-01-01">January</time>
<p hidden>Hidden content</p><footer>Article author</footer></article></main>
<footer><a href="/about">About</a></footer></body></html>'''


class PublicationBaseline(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(dir=os.environ.get('TMPDIR'))
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        self.out = self.root / 'out'
        self.target = self.put('/blog/test', HTML)
        css = self.out / '_next/static/css/abc123.css'
        css.parent.mkdir(parents=True, exist_ok=True)
        css.write_text('p { color: red; }')
        self.git('init', '-q')
        self.git('config', 'user.name', 'Fixture')
        self.git('config', 'user.email', 'fixture@example.invalid')
        self.git('-c', 'core.hooksPath=/dev/null', 'commit', '--allow-empty', '-qm', 'fixture')
        self.reference = {'version': 1, 'base_commit': pb.BASE_COMMIT, 'pages': {
            '/blog/test': {'snapshot': self.snapshot(), 'failures': ['answer_block']}}}
        self.baseline = {'version': 1, 'base_commit': pb.BASE_COMMIT, 'entries': [
            {'page': '/blog/test', 'checks': ['answer_block'], 'reason': 'Synthetic known failure'}]}
        self.ref_path = self.root / 'reference.json'
        self.base_path = self.root / 'baseline.json'
        self.write_documents()
        pin = hashlib.sha256(self.ref_path.read_bytes()).hexdigest()
        patcher = patch.object(pb, 'REFERENCE_SHA256', pin)
        patcher.start()
        self.addCleanup(patcher.stop)
        location = patch.object(pb, 'BASELINE_RELATIVE_PATH', 'baseline.json')
        location.start()
        self.addCleanup(location.stop)

    def git(self, *args):
        result = subprocess.run(['git', '-C', str(self.root), *args], text=True, capture_output=True,
                                env={k: v for k, v in os.environ.items() if not k.startswith('GIT_')})
        self.assertEqual(result.returncode, 0, result.stderr)
        return result.stdout

    def put(self, route, raw):
        file = self.out / route.lstrip('/') / 'index.html'
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_text(raw)
        return file

    def snapshot(self, raw=HTML, target=None):
        return pb.semantic_snapshot(raw, str(target or self.target), self.out)

    def write_documents(self):
        self.ref_path.write_text(json.dumps(self.reference))
        self.base_path.write_text(json.dumps(self.baseline))

    def repin(self):
        self.write_documents()
        pb.REFERENCE_SHA256 = hashlib.sha256(self.ref_path.read_bytes()).hexdigest()

    def policy(self):
        return pb.load_policy(self.ref_path, self.base_path, self.root)

    def row(self, **changes):
        row = {'target': str(self.target), 'source_identity': '/blog/test', 'kind': 'article',
               'checks': {'answer_block': False, 'canonical': True}, 'structural_pass': False,
               'model_quote': False, 'model_status': 'TimeoutExpired'}
        row.update(changes)
        return row

    def apply(self, row, policy=None):
        return pb.apply_policy([row], self.out, policy or self.policy())

    def test_untouched_named_failure_is_allowed_without_model(self):
        row = self.row()
        self.assertEqual(self.apply(row), [])
        self.assertFalse(row['page_changed'])
        self.assertTrue(row['publication_pass'])
        self.assertEqual(row['baseline_allowed'], ['answer_block'])
        self.assertFalse(row['structural_pass'])
        self.assertFalse(row['model_quote'])

    def test_new_untouched_failure_is_not_allowed(self):
        row = self.row(checks={'answer_block': False, 'canonical': False})
        self.assertTrue(self.apply(row))
        self.assertEqual(row['blocking_checks'], ['canonical'])

    def test_changed_page_cannot_use_allowance(self):
        self.target.write_text(HTML.replace('12 examples', '13 examples'))
        row = self.row()
        self.assertTrue(self.apply(row))
        self.assertTrue(row['page_changed'])
        self.assertEqual(row['baseline_allowed'], [])
        self.assertIn('answer_block', row['blocking_checks'])

    def test_new_failing_page_blocks_but_new_passing_page_can_pass(self):
        target = self.put('/blog/new', HTML)
        row = self.row(target=str(target), source_identity='/blog/new')
        self.assertTrue(self.apply(row))
        self.assertTrue(row['page_changed'])
        row = self.row(target=str(target), source_identity='/blog/new', checks={'canonical': True}, structural_pass=True)
        self.assertEqual(pb.apply_policy([self.row(), row], self.out, self.policy()), [])
        self.assertTrue(row['publication_pass'])

    def test_model_timeout_and_terminal_verified_do_not_influence(self):
        for model in (False, True, None):
            row = self.row(model_quote=model, model_status='TimeoutExpired',
                           checks={'answer_block': False, 'model_quote': False, 'terminal_verified': False})
            self.assertEqual(self.apply(row), [])
            self.assertEqual(pb.failed_checks(row), ['answer_block'])

    def test_asset_only_change_is_unchanged(self):
        new = self.out / '_next/static/css/def456.css'
        new.write_text('p { color: blue; }')
        self.target.write_text(HTML.replace('abc123', 'def456'))
        row = self.row()
        self.assertEqual(self.apply(row), [])
        self.assertFalse(row['page_changed'])

    def test_inline_svg_geometry_is_content_not_an_ignored_asset(self):
        raw = HTML.replace('</article>', '<svg viewBox="0 0 10 10"><path d="M0 0L1 1"/></svg></article>')
        self.assertNotEqual(self.snapshot(raw), self.snapshot(raw.replace('M0 0L1 1', 'M0 0L9 9')))

    def test_semantic_changes_are_detected(self):
        mutations = [('Test title', 'New title'), ('https://edgelesslab.com/blog/test', 'https://edgelesslab.com/other'),
                     ('"@type":"Article"', '"@type":"BlogPosting"'),
                     ('2026-01-01', '2026-01-02'), ('/sources', '/different'),
                     ('12 examples', '13 examples'), ('Details', 'New heading'),
                     ('Test description', 'Different description'), ('Hidden content', 'Hidden edit'),
                     ('Article author', 'New author')]
        for before, after in mutations:
            with self.subTest(before=before):
                self.target.write_text(HTML.replace(before, after))
                row = self.row()
                self.assertTrue(self.apply(row))
                self.assertTrue(row['page_changed'])
                self.assertFalse(row['publication_pass'])

    def test_shared_chrome_has_separate_mandatory_gate(self):
        for before, after in [('Brand', 'Rebrand'), ('About', 'Company'), ('Menu', 'Navigation')]:
            with self.subTest(before=before):
                self.target.write_text(HTML.replace(before, after))
                row = self.row()
                self.assertTrue(self.apply(row))
                self.assertFalse(row['page_changed'])
                self.assertIn('shared_content_changed', row['blocking_checks'])
                self.assertFalse(row['publication_pass'])

    def test_css_hiding_change_is_content_change(self):
        (self.out / '_next/static/css/abc123.css').write_text('p { display: none; }')
        row = self.row()
        self.assertTrue(self.apply(row))
        self.assertTrue(row['page_changed'])

    def test_unreadable_export_is_changed_and_blocking(self):
        policy = self.policy()
        self.target.unlink()
        row = self.row()
        self.assertTrue(self.apply(row, policy))
        self.assertTrue(row['page_changed'])
        self.assertIn('snapshot_error', row['blocking_checks'])

    def test_parser_failure_is_changed_and_blocking(self):
        policy = self.policy()
        with patch.object(pb, 'semantic_snapshot', side_effect=RuntimeError('fixture failure')):
            row = self.row()
            self.assertTrue(self.apply(row, policy))
            self.assertTrue(row['page_changed'])
            self.assertIn('snapshot_error', row['blocking_checks'])

    def test_unreadable_stylesheet_fails_closed(self):
        policy = self.policy()
        (self.out / '_next/static/css/abc123.css').unlink()
        row = self.row()
        self.assertTrue(self.apply(row, policy))
        self.assertTrue(row['page_changed'])
        self.assertIn('snapshot_error', row['blocking_checks'])

    def test_asset_hash_normalization_preserves_meaningful_media_changes(self):
        raw = HTML.replace('</article>', '<img src="/images/chart.12345678.webp" alt="Chart"></article>')
        original = self.snapshot(raw)
        self.assertEqual(original, self.snapshot(raw.replace('12345678', 'abcdefab')))
        self.assertNotEqual(original, self.snapshot(raw.replace('chart.', 'diagram.')))
        self.assertNotEqual(original, self.snapshot(raw.replace('alt="Chart"', 'alt="New chart"')))

    def test_missing_inventory_and_malformed_rows_block(self):
        self.assertTrue(pb.apply_policy([], self.out, self.policy()))
        self.assertTrue(pb.apply_policy([None], self.out, self.policy()))
        self.assertEqual(pb.failed_checks(self.row(checks={'canonical': True})), ['structural_pass'])

    def test_broken_reference_snapshot_and_unknown_error_fail_closed(self):
        self.reference['pages']['/blog/test']['snapshot']['shared'] = [{}]
        self.repin()
        with self.assertRaisesRegex(ValueError, 'shared snapshot'):
            self.policy()
        self.assertIn('unexpected_error', pb.failed_checks(self.row(unexpected_error='failure')))

    def test_errors_cannot_be_baselined(self):
        self.reference['pages']['/blog/test']['failures'].append('error')
        self.baseline['entries'][0]['checks'].append('error')
        self.repin()
        row = self.row(error='unreadable evidence')
        self.assertTrue(self.apply(row))
        self.assertIn('error', row['blocking_checks'])

    def test_recursive_exact_names_and_alias_terminal_change(self):
        terminal_target = self.put('/terminal', HTML)
        terminal = self.row(target=str(terminal_target), source_identity='/terminal')
        alias = self.row(kind='redirect_alias', checks={'alias_destination': True, 'terminal_structural': False,
                                                       'terminal_verified': False}, terminal=terminal)
        self.assertEqual(pb.failed_checks(alias), ['terminal.answer_block', 'terminal_structural'])
        self.reference['pages']['/terminal'] = {'snapshot': self.snapshot(target=terminal_target), 'failures': ['answer_block']}
        failures = ['terminal.answer_block', 'terminal_structural']
        self.reference['pages']['/blog/test']['failures'] = failures
        self.baseline['entries'][0]['checks'] = failures
        self.repin()
        self.assertEqual(self.apply(alias), [])
        terminal_target.write_text(HTML.replace('12 examples', '14 examples'))
        self.assertTrue(self.apply(alias))
        self.assertTrue(alias['page_changed'])
        self.assertEqual(alias['baseline_allowed'], [])
        self.assertIn('terminal.answer_block', alias['blocking_checks'])

    def test_alias_needs_named_nested_allowances(self):
        terminal_target = self.put('/terminal', HTML)
        terminal = self.row(target=str(terminal_target), source_identity='/terminal')
        self.reference['pages']['/terminal'] = {'snapshot': self.snapshot(target=terminal_target), 'failures': ['answer_block']}
        self.reference['pages']['/blog/test']['failures'] = ['terminal_structural', 'terminal.answer_block']
        self.baseline['entries'][0]['checks'] = ['terminal_structural']
        self.repin()
        alias = self.row(kind='redirect_alias', checks={'terminal_structural': False}, terminal=terminal)
        self.assertTrue(self.apply(alias))
        self.assertEqual(alias['blocking_checks'], ['terminal.answer_block'])

    def test_missing_terminal_blocks(self):
        row = self.row(kind='redirect_alias')
        self.assertTrue(self.apply(row))
        self.assertTrue(row['page_changed'])
        self.assertIn('terminal_missing', row['blocking_checks'])

    def test_missing_broken_baseline_and_bad_pin(self):
        self.base_path.unlink()
        with self.assertRaises(ValueError):
            self.policy()
        self.base_path.write_text('{broken')
        with self.assertRaises(ValueError):
            self.policy()
        self.write_documents()
        self.ref_path.write_text(self.ref_path.read_text() + ' ')
        with self.assertRaisesRegex(ValueError, 'SHA256'):
            self.policy()

    def test_duplicate_json_keys_rejected(self):
        self.base_path.write_text('{"version":1,"version":1}')
        with self.assertRaisesRegex(ValueError, 'duplicate'):
            self.policy()

    def test_schema_route_check_and_reason_validation(self):
        mutations = [lambda b: b.update(version=True), lambda b: b.update(base_commit='wrong'),
                     lambda b: b['entries'].append(copy.deepcopy(b['entries'][0])),
                     lambda b: b['entries'][0].update(page='/unknown'),
                     lambda b: b['entries'][0].update(page='/blog/test/'),
                     lambda b: b['entries'][0].update(checks=['canonical']),
                     lambda b: b['entries'][0].update(checks=['answer_block', 'answer_block']),
                     lambda b: b['entries'][0].update(checks=['model_quote']),
                     lambda b: b['entries'][0].update(reason='two\nlines')]
        original = copy.deepcopy(self.baseline)
        for mutate in mutations:
            self.baseline = copy.deepcopy(original)
            mutate(self.baseline)
            self.base_path.write_text(json.dumps(self.baseline))
            with self.subTest(document=self.baseline), self.assertRaises(ValueError):
                self.policy()

    def test_baseline_is_shrink_only_against_head(self):
        self.reference['pages']['/blog/test']['failures'].append('canonical')
        self.repin()
        self.git('add', 'baseline.json')
        self.git('-c', 'core.hooksPath=/dev/null', 'commit', '-qm', 'baseline')
        self.baseline['entries'][0]['checks'].append('canonical')
        self.base_path.write_text(json.dumps(self.baseline))
        with self.assertRaisesRegex(ValueError, 'widened'):
            self.policy()
        self.baseline['entries'] = []
        self.base_path.write_text(json.dumps(self.baseline))
        self.assertEqual(self.policy()['allowances'], {})

    def test_missing_git_history_fails_closed(self):
        with patch.object(pb, '_git', side_effect=ValueError('git unavailable')):
            with self.assertRaises(ValueError):
                self.policy()

    def test_symlink_cannot_bypass_committed_baseline_lookup(self):
        replacement = self.root / 'untracked-baseline.json'
        replacement.write_bytes(self.base_path.read_bytes())
        self.base_path.unlink()
        self.base_path.symlink_to(replacement)
        with self.assertRaisesRegex(ValueError, 'symlinks'):
            self.policy()

    def test_snapshot_deterministic_json_and_hidden_text(self):
        snapshot = self.snapshot()
        self.assertEqual(snapshot, json.loads(json.dumps(snapshot)))
        self.assertEqual(snapshot, self.snapshot())
        self.assertNotIn('Hidden content', snapshot['text'])
        self.assertIn('Hidden content', snapshot['all_text'])
        self.assertNotIn('Brand', snapshot['text'])
        self.assertIn('Article author', snapshot['text'])
        self.assertTrue(snapshot['shared'])

    def test_shared_top_level_cannot_disagree(self):
        self.reference['shared'] = {'/blog/test': []}
        self.repin()
        with self.assertRaisesRegex(ValueError, 'shared reference'):
            self.policy()

    def test_invalid_policy_and_empty_inventory_block(self):
        row = self.row()
        self.assertTrue(pb.apply_policy([row], self.out, None))
        self.assertIn('policy_error', row['blocking_checks'])
        self.assertTrue(pb.apply_policy([], self.out, self.policy()))

    def test_nested_model_exclusions_and_row_error(self):
        row = self.row(terminal=self.row(error='failure', terminal=self.row(checks={'canonical': False, 'terminal_verified': False})))
        self.assertEqual(pb.failed_checks(row), ['answer_block', 'terminal.answer_block', 'terminal.error', 'terminal.terminal.canonical'])


if __name__ == '__main__':
    unittest.main()
