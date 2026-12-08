import unittest
import datetime as dt
import io
import os
from contextlib import redirect_stdout, redirect_stderr
from unittest.mock import patch
from landing_message_report import analyze, START, STOP, WINDOW, EVENTS, wilson, main, query_rows


def row(event=EVENTS[0], time=START, visitor='a', variant='control', host='edgelesslab.com', internal=False, bot=False):
    return [event, time.isoformat(), visitor, variant, 'landing-message-01', host, internal, bot]


class ReportTests(unittest.TestCase):
    def test_query_failure_never_prints_secret_or_zero(self):
        stdout, stderr = io.StringIO(), io.StringIO()
        with patch('landing_message_report.query_rows', side_effect=ValueError('OFFLINE_SECRET_SENTINEL')), redirect_stdout(stdout), redirect_stderr(stderr):
            self.assertEqual(main(), 1)
        self.assertEqual(stdout.getvalue(), '')
        self.assertNotIn('OFFLINE_SECRET_SENTINEL', stderr.getvalue())
        self.assertIn('No counts inferred', stderr.getvalue())

    def test_missing_environment_never_networks(self):
        with patch.dict(os.environ, {}, clear=True), patch('urllib.request.urlopen') as network:
            with self.assertRaises(ValueError):
                query_rows()
            network.assert_not_called()

    def test_incomplete_response_rejected_offline(self):
        import json
        config = {'POSTHOG_PERSONAL_API_KEY': 'OFFLINE_SENTINEL', 'POSTHOG_HOST': 'https://offline.invalid', 'POSTHOG_PROJECT_ID': '1'}
        for response in [{'results': [], 'hasMore': True}, {'results': [], 'is_cached': True}, {'error': 'test'}]:
            with patch.dict(os.environ, config, clear=True), patch('urllib.request.urlopen', return_value=io.BytesIO(json.dumps(response).encode())):
                with self.assertRaises(ValueError):
                    query_rows()

    def test_dedup_strict_after_and_window(self):
        rows = [row(), row(), row(EVENTS[1]), row(EVENTS[1], START+dt.timedelta(days=1)), row(EVENTS[1], START+WINDOW), row(visitor='b'), row(EVENTS[1], START+WINDOW+dt.timedelta(seconds=1), visitor='b')]
        arm = analyze(rows, START+WINDOW+dt.timedelta(days=1))['counts']['control']
        self.assertEqual((arm['mature'], arm['conversions']), (2, 1))

    def test_conflicts_and_exclusions(self):
        rows = [row(), row(variant='treatment'), row(visitor='b', host='localhost'), row(visitor='c', internal=True), row(visitor='d', bot=True), row(EVENTS[1], visitor='orphan')]
        report = analyze(rows, STOP)
        self.assertEqual(report['conflicting_visitors_excluded'], 1)
        self.assertEqual(report['counts']['control']['recruited'], 0)

    def test_maturity_stop_and_no_early_winner(self):
        report = analyze([row(time=STOP-dt.timedelta(days=1))], STOP)
        self.assertEqual(report['counts']['control']['immature'], 1)
        self.assertEqual(report['decision'], 'inconclusive')
        self.assertIn('no early winner', analyze([], START)['decision'])

    def test_invalid_data_not_zero(self):
        with self.assertRaises(ValueError):
            analyze([['bad']], STOP)
        self.assertIsNone(wilson(0, 0))
        self.assertAlmostEqual(wilson(5, 100)[1], .11175, places=4)

    def test_no_early_winner_even_sufficient_and_final_winner(self):
        rows = []
        for variant, conversions in [('control', 22), ('treatment', 70)]:
            for i in range(435):
                visitor = f'{variant}-{i}'
                rows.append(row(visitor=visitor, variant=variant))
                if i < conversions:
                    rows.append(row(EVENTS[1], START+dt.timedelta(days=1), visitor, variant))
        self.assertIn('no early winner', analyze(rows, START+WINDOW)['decision'])
        self.assertEqual(analyze(rows, STOP)['decision'], 'treatment')
        rows.append(row(time=STOP-dt.timedelta(days=1), visitor='late'))
        self.assertEqual(analyze(rows, STOP)['decision'], 'inconclusive')


if __name__ == '__main__':
    unittest.main()
