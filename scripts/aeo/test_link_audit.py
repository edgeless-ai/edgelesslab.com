"""Offline regression tests for the resumable outbound audit (no live network)."""
from datetime import date
import fcntl
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
from typing import Any
import unittest
from unittest.mock import patch

import decay
from test_cite_test import HTML


class LinkAuditTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(dir=os.environ.get('TMPDIR'))
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        self.state = self.root / 'state.json'

    def run_audit(self, urls, **kwargs):
        return decay.audit_links(urls, state_file=self.state, min_delay=0, **kwargs)

    @staticmethod
    def response(url):
        return {'url': url, 'http_status': '200', 'status': 'ok'}

    def post(self, name, links, modified='2026-11-01', schema=True):
        html = HTML.replace('2026-11-01', modified).replace(
            '</article>', ''.join(f'<a href="{url}">Link</a>' for url in links) + '</article>')
        if not schema:
            html = html.replace('BlogPosting', 'WebPage')
        path = self.root / name / 'index.html'
        path.parent.mkdir()
        path.write_text(html)

    def test_all_post_ages_bad_dates_and_missing_schema_are_in_inventory(self):
        self.post('old', ['https://a.example/old'], modified='2026-07-01')
        self.post('fresh', ['https://b.example/new'])
        self.post('invalid', ['https://c.example/bad-date'], modified='invalid')
        self.post('no-schema', ['https://d.example/no-schema'], schema=False)
        with patch.object(decay, 'curl_status', side_effect=self.response) as network:
            report = decay.decay_report(self.root, date(2026, 12, 7), True,
                                        state_file=self.state, min_delay=0)
        self.assertEqual(network.call_count, 4)
        self.assertEqual(report['old_articles'], 1)
        self.assertEqual(len(report['posts']), 1)
        self.assertEqual(len(report['errors']), 2)
        self.assertEqual(report['link_audit']['inventory'], 4)
        self.assertEqual(report['link_audit']['ok'], 4)
        self.assertFalse(report['incomplete_links'])

    def test_outbound_dedupe_fragments_queries_and_non_http(self):
        self.post('one', ['https://A.example/x#one', 'https://a.example/x#two',
                          'https://a.example/x?q=1', '/blog/local', '#anchor',
                          'https://edgelesslab.com/blog/local', 'mailto:a@example.com',
                          'https://www.edgelesslab.com/blog/local'])
        self.post('two', ['https://a.example/x', '//a.example/x'])
        with patch.object(decay, 'curl_status', side_effect=self.response) as network:
            report = decay.decay_report(self.root, date(2026, 12, 7), True,
                                        state_file=self.state, min_delay=0)
        self.assertEqual(sorted(c.args[0] for c in network.call_args_list),
                         ['https://a.example/x', 'https://a.example/x?q=1'])
        self.assertEqual(report['link_audit']['inventory'], 2)

    def test_interrupted_run_checkpoints_each_url_then_resume_skips_unknown(self):
        urls = ['https://a.example/1', 'https://a.example/2', 'https://a.example/3']
        first = {'url': urls[0], 'http_status': '403', 'status': 'unknown'}
        with patch.object(decay, 'curl_status', side_effect=[first, KeyboardInterrupt]):
            with self.assertRaises(KeyboardInterrupt):
                self.run_audit(urls)
        saved = json.loads(self.state.read_text())
        self.assertEqual(list(saved['results']), [urls[0]])
        self.assertTrue(saved['results'][urls[0]]['network_checked'])
        with patch.object(decay, 'curl_status', side_effect=self.response) as network:
            report = self.run_audit(urls)
        self.assertEqual([c.args[0] for c in network.call_args_list], urls[1:])
        self.assertEqual(report['completed'], 3)
        self.assertEqual(report['unknown'], 1)
        self.assertEqual(report['network_unknown'], 1)
        self.assertEqual(report['network_checked'], 3)
        self.assertEqual(report['network_checked_this_run'], 2)
        self.assertEqual(report['resumed'], 1)
        self.assertEqual(report['pending'], 0)

    def test_per_run_budget_resume_preserves_counts_and_zero_budget(self):
        urls = ['https://a.example/1', 'https://b.example/2', 'https://c.example/3']
        with patch.object(decay, 'curl_status', side_effect=self.response) as network:
            first = self.run_audit(urls, max_links=1)
            second = self.run_audit(urls, max_links=1)
            third = self.run_audit(urls, max_links=0)
        self.assertEqual(network.call_count, 2)
        self.assertEqual((first['inventory'], first['completed'], first['pending']), (3, 1, 2))
        self.assertEqual((first['unknown'], first['budget_unknown']), (2, 2))
        self.assertEqual((second['completed'], second['pending'], second['ok']), (2, 1, 2))
        self.assertEqual(third['network_checked_this_run'], 0)
        self.assertEqual(third['network_checked'], 2)
        self.assertEqual(third['pending'], 1)
        self.assertEqual(len(json.loads(self.state.read_text())['results']), 2)

    def test_host_budget_does_not_starve_other_hosts_or_poison_resume(self):
        urls = ['https://a.example/1', 'https://a.example/2',
                'https://a.example/3', 'https://b.example/1']
        with patch.object(decay, 'curl_status', side_effect=self.response) as network:
            first = self.run_audit(urls, per_host_budget=1)
            second = self.run_audit(urls, per_host_budget=3)
        self.assertEqual(first['host_budget_unknown'], 2)
        self.assertEqual(first['network_checked_this_run'], 2)
        self.assertEqual(first['pending'], 2)
        self.assertEqual(second['pending'], 0)
        self.assertEqual(second['completed'], 4)
        self.assertEqual(network.call_count, 4)
        self.assertTrue(all(r['network_checked'] for r in second['results']))

    def test_host_budget_is_shared_by_schemes_ports_and_case(self):
        urls = ['http://a.example/1', 'https://A.example:8443/2', 'https://b.example/1']
        with patch.object(decay, 'curl_status', side_effect=self.response) as network:
            report = self.run_audit(urls, per_host_budget=1)
        self.assertEqual(network.call_count, 2)
        self.assertEqual(report['host_budget_unknown'], 1)

    def test_rate_limit_uses_monotonic_start_times_not_wall_clock(self):
        now = [10.0]
        starts = []
        sleeps = []

        def fetch(url):
            starts.append(now[0])
            now[0] += 0.25
            return self.response(url)

        def sleep(seconds):
            sleeps.append(seconds)
            now[0] += seconds

        with patch.object(decay, 'curl_status', side_effect=fetch), \
             patch.object(decay.time, 'monotonic', side_effect=lambda: now[0]), \
             patch.object(decay.time, 'sleep', side_effect=sleep):
            decay.audit_links(['https://a.example/1', 'https://b.example/2',
                               'https://c.example/3'], state_file=self.state, min_delay=1)
        self.assertEqual(starts, [10.0, 11.0, 12.0])
        self.assertEqual(sleeps, [0.75, 0.75])

    def test_curl_transport_uncertain_errors_are_unknown_never_dead(self):
        for code in ('401', '403', '429', '500', '000', '', 'abc'):
            with self.subTest(code=code), patch.object(
                    decay.subprocess, 'run', return_value=subprocess.CompletedProcess([], 0, code, '')):
                result = decay.curl_status('https://a.example/')
                self.assertEqual(result['status'], 'unknown')
        for code, status in [('200', 'ok'), ('301', 'ok'), ('404', 'dead'), ('410', 'dead')]:
            with self.subTest(code=code), patch.object(
                    decay.subprocess, 'run', return_value=subprocess.CompletedProcess([], 0, code, '')):
                self.assertEqual(decay.curl_status('https://a.example/')['status'], status)
        for error in (subprocess.TimeoutExpired('curl', 20), OSError('offline')):
            with patch.object(decay.subprocess, 'run', side_effect=error):
                self.assertEqual(decay.curl_status('https://a.example/')['status'], 'unknown')
        with patch.object(decay.subprocess, 'run', return_value=subprocess.CompletedProcess([], 28, '404', '')) as run:
            self.assertEqual(decay.curl_status('https://a.example/')['status'], 'unknown')
            self.assertNotIn('shell', run.call_args.kwargs)

    def test_legacy_transport_statuses_and_exceptions_are_finished_unknowns(self):
        urls = ['https://a.example/1', 'https://b.example/2', 'https://c.example/3']
        with patch.object(decay, 'curl_status', side_effect=[
                {'status': 'restricted', 'http_status': '403'},
                {'status': 'error', 'http_status': '500'}, TimeoutError()]):
            first = self.run_audit(urls)
        with patch.object(decay, 'curl_status') as network:
            second = self.run_audit(urls)
        network.assert_not_called()
        self.assertEqual(first['unknown'], 3)
        self.assertEqual(second['completed'], 3)
        self.assertEqual(second['pending'], 0)
        self.assertEqual(second['budget_unknown'], 0)

    def test_dead_requires_http_404_or_410_even_for_custom_checker(self):
        with patch.object(decay, 'curl_status', return_value={'status': 'dead', 'http_status': '500'}):
            report = self.run_audit(['https://a.example/'])
        self.assertEqual(report['dead'], 0)
        self.assertEqual(report['unknown'], 1)

    def test_uncertain_status_cannot_be_marked_ok_by_custom_checker(self):
        with patch.object(decay, 'curl_status', return_value={'status': 'ok', 'http_status': '403'}):
            report = self.run_audit(['https://a.example/'])
        self.assertEqual(report['ok'], 0)
        self.assertEqual(report['unknown'], 1)

    def test_dead_links_and_global_count_invariants(self):
        urls = ['https://a.example/1', 'https://b.example/2', 'https://c.example/3',
                'https://d.example/4', 'https://e.example/5']
        with patch.object(decay, 'curl_status', side_effect=[
                {'status': 'ok', 'http_status': '200'},
                {'status': 'dead', 'http_status': '404'},
                {'status': 'dead', 'http_status': '410'},
                {'status': 'unknown', 'http_status': '429'}]):
            report = self.run_audit(urls, max_links=4)
        self.assertEqual((report['ok'], report['dead'], report['unknown']), (1, 2, 2))
        self.assertEqual(report['inventory'], report['completed'] + report['pending'])
        self.assertEqual(report['inventory'], report['ok'] + report['dead'] + report['unknown'])
        self.assertEqual(report['completed'], report['ok'] + report['dead'] + report['network_unknown'])
        self.assertEqual(report['unknown'], report['network_unknown'] + report['budget_unknown'])

    def test_cli_zero_budget_writes_complete_inventory_and_truthful_report(self):
        self.post('fresh', ['https://a.example/1', 'https://b.example/2'])
        output = self.root / 'report.json'
        run = subprocess.run([
            sys.executable, str(Path(decay.__file__)), '--root', str(self.root),
            '--as-of', '2026-12-07', '--check-links', '--link-state', str(self.state),
            '--max-links', '0', '--per-host-budget', '2', '--min-delay', '0',
            '--report', str(output), '--ledger', str(self.root / 'ledger.jsonl'),
        ], capture_output=True, text=True)
        self.assertEqual(run.returncode, 0, run.stderr)
        counts = json.loads(run.stdout)['link_audit']
        self.assertEqual((counts['inventory'], counts['completed'], counts['pending']), (2, 0, 2))
        self.assertEqual(counts['budget_unknown'], 2)
        self.assertEqual(counts['network_checked'], 0)
        saved = json.loads(self.state.read_text())
        self.assertEqual(len(saved['inventory']), 2)
        self.assertEqual(saved['results'], {})
        self.assertEqual(json.loads(output.read_text())['link_audit']['unknown'], 2)

    def test_cli_rejects_report_state_collision(self):
        run = subprocess.run([
            sys.executable, str(Path(decay.__file__)), '--root', str(self.root),
            '--link-state', str(self.state), '--report', str(self.state),
        ], capture_output=True, text=True)
        self.assertEqual(run.returncode, 2)
        self.assertIn('must not overwrite', run.stderr)
        self.assertFalse(self.state.exists())

    def test_lock_rejects_second_writer_and_is_reusable(self):
        lock = self.state.with_name(self.state.name + '.lock')
        with lock.open('a') as held:
            fcntl.flock(held, fcntl.LOCK_EX | fcntl.LOCK_NB)
            with patch.object(decay, 'curl_status') as network:
                with self.assertRaisesRegex(RuntimeError, 'locked'):
                    self.run_audit(['https://a.example/'])
                network.assert_not_called()
        with patch.object(decay, 'curl_status', side_effect=self.response):
            self.assertEqual(self.run_audit(['https://a.example/'])['completed'], 1)

    def test_atomic_checkpoint_fsync_replace_and_failure_preserves_previous(self):
        with patch.object(decay, 'curl_status', side_effect=self.response), \
             patch.object(decay.os, 'fsync', wraps=os.fsync) as sync, \
             patch.object(decay.os, 'replace', wraps=os.replace) as replace:
            self.run_audit(['https://a.example/'])
        self.assertGreaterEqual(sync.call_count, 4)  # initial + URL, file + directory
        self.assertEqual(replace.call_count, 2)
        previous = self.state.read_bytes()
        with patch.object(decay.os, 'replace', side_effect=OSError('interrupted replace')):
            with self.assertRaises(OSError):
                self.run_audit(['https://b.example/'])
        self.assertEqual(self.state.read_bytes(), previous)
        self.assertEqual(sorted(p.name for p in self.root.iterdir()), ['state.json', 'state.json.lock'])

    def test_corrupt_or_unsupported_state_is_not_overwritten(self):
        for content in ('{', '{"version": 999}', '{"version": 1, "results": []}',
                        '{"version": 1, "results": {"https://a.example/": {"status":"dead"}}}'):
            self.state.write_text(content)
            with patch.object(decay, 'curl_status') as network:
                with self.assertRaises(ValueError):
                    self.run_audit(['https://a.example/'])
                network.assert_not_called()
            self.assertEqual(self.state.read_text(), content)

    def test_inventory_changes_only_count_current_urls_without_losing_old_results(self):
        with patch.object(decay, 'curl_status', side_effect=self.response):
            self.run_audit(['https://a.example/', 'https://b.example/'])
            report = self.run_audit(['https://b.example/', 'https://c.example/'])
        self.assertEqual(report['inventory'], 2)
        self.assertEqual(report['completed'], 2)
        self.assertEqual(report['resumed'], 1)
        self.assertEqual(len(json.loads(self.state.read_text())['results']), 3)

    def test_offline_does_not_create_state_or_touch_network(self):
        self.post('old', ['https://a.example/'], modified='2026-07-01')
        with patch.object(decay, 'curl_status') as network:
            report = decay.decay_report(self.root, date(2026, 12, 7), False,
                                        state_file=self.state)
        network.assert_not_called()
        self.assertFalse(self.state.exists())
        self.assertEqual(report['posts'][0]['links'][0]['status'], 'not_checked')
        self.assertEqual(report['link_audit']['pending'], 1)
        self.assertEqual(report['link_audit']['network_checked'], 0)

    def test_old_report_keeps_internal_links_without_spending_network_budget(self):
        self.post('old', ['/blog/internal', 'https://a.example/gone'], modified='2026-07-01')
        with patch.object(decay, 'curl_status', return_value={
                'status': 'dead', 'http_status': '404'}) as network:
            report = decay.decay_report(self.root, date(2026, 12, 7), True,
                                        state_file=self.state, min_delay=0)
        network.assert_called_once_with('https://a.example/gone')
        self.assertEqual(len(report['posts'][0]['links']), 2)
        self.assertTrue(report['posts'][0]['refresh_candidate'])
        self.assertEqual(report['link_audit']['dead'], 1)

    def test_invalid_budgets_and_delay_rejected_before_state_write(self):
        cases: tuple[dict[str, Any], ...] = (
            {'max_links': -1}, {'per_host_budget': -1}, {'min_delay': -1},
            {'min_delay': float('nan')}, {'min_delay': float('inf')})
        for kwargs in cases:
            with self.subTest(kwargs=kwargs), self.assertRaises(ValueError):
                decay.audit_links(['https://a.example/'], state_file=self.state, **kwargs)
        self.assertFalse(self.state.exists())


if __name__ == '__main__':
    unittest.main()
