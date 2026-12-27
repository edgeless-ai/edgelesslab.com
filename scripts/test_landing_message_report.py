import unittest
import datetime as dt
import io
import os
from contextlib import redirect_stdout, redirect_stderr
from unittest.mock import patch
from landing_message_report import analyze, START, STOP, RECRUITMENT_CLOSE, WINDOW, EVENTS, wilson, newcombe, main, query_rows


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
        report = analyze([row(time=RECRUITMENT_CLOSE-dt.timedelta(seconds=1))], RECRUITMENT_CLOSE)
        self.assertEqual(report['counts']['control']['immature'], 1)
        self.assertIn('no early winner', report['decision'])
        self.assertIn('no early winner', analyze([], START)['decision'])

    def test_invalid_data_not_zero(self):
        with self.assertRaises(ValueError):
            analyze([['bad']], STOP)
        self.assertIsNone(wilson(0, 0))
        interval = wilson(5, 100)
        assert interval is not None
        self.assertAlmostEqual(interval[1], .11175, places=4)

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
        self.assertEqual(analyze(rows, STOP)['decision'], 'treatment')

    def test_recruitment_and_observation_boundaries(self):
        before = RECRUITMENT_CLOSE-dt.timedelta(microseconds=1)
        rows = [row(time=before), row(time=RECRUITMENT_CLOSE, visitor='closed'),
                row(time=RECRUITMENT_CLOSE+dt.timedelta(seconds=1), visitor='late'),
                row(EVENTS[1], STOP-dt.timedelta(microseconds=1)),
                row(EVENTS[1], STOP, visitor='closed')]
        arm = analyze(rows, STOP)['counts']['control']
        self.assertEqual((arm['recruited'], arm['mature'], arm['immature'], arm['conversions']), (1, 1, 0, 1))
        rows = [row(time=before), row(EVENTS[1], STOP)]
        self.assertEqual(analyze(rows, STOP+WINDOW)['counts']['control']['conversions'], 0)

    def test_newcombe_interval(self):
        self.assertIsNone(newcombe(0, 0, 1, 10))
        interval = newcombe(5, 100, 10, 100)
        assert interval is not None
        low, high = interval
        # Independent Wilson score-root oracle, not the production wilson helper.
        import math
        from statistics import NormalDist
        z2 = NormalDist().inv_cdf(.975)**2
        def roots(k, n):
            a, b, c = n+z2, -(2*k+z2), k*k/n
            return ((-b-math.sqrt(b*b-4*a*c))/(2*a),
                    (-b+math.sqrt(b*b-4*a*c))/(2*a))
        cl, cu = roots(5, 100)
        tl, tu = roots(10, 100)
        self.assertAlmostEqual(low, .05-math.sqrt((.1-tl)**2+(cu-.05)**2))
        self.assertAlmostEqual(high, .05+math.sqrt((tu-.1)**2+(.05-cl)**2))
        reverse = newcombe(10, 100, 5, 100)
        assert reverse is not None
        self.assertAlmostEqual(reverse[0], -high)
        self.assertAlmostEqual(reverse[1], -low)
        extreme = newcombe(0, 100, 100, 100)
        assert extreme is not None
        self.assertEqual(extreme[1], 1)


if __name__ == '__main__':
    unittest.main()
