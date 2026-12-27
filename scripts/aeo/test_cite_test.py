import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

import cite_test as cite

URL = 'https://edgelesslab.com/blog/example'
HTML = '''<html><head><link rel="canonical" href="%s"><title>How do gates work?</title>
<script type="application/ld+json">{"@graph":[{"@type":"BlogPosting","url":"https://edgelesslab.com/blog/example","headline":"How do gates work?","datePublished":"2026-01-01","dateModified":"2026-11-01"}]}</script></head>
<body><nav>Not article text 999.</nav><article><h1>How do gates work?</h1>
<p>Gates check 3 conditions before publishing.</p><p>Review catches mistakes.</p></article>
<script>Hidden number 42.</script></body></html>''' % URL


class CiteTest(unittest.TestCase):
    def test_valid_structure(self):
        result = cite.check_page(cite.parse_page(HTML), f'[Example]({URL}/)', None)
        self.assertTrue(all(result.values()), result)

    def test_three_broken_controls(self):
        for html in (HTML.replace('<h1>', '<h2>').replace('</h1>', '</h2>'),
                     HTML.replace('<p>Gates check 3 conditions before publishing.</p>', ''),
                     HTML.replace('</h1>', '</h1><div>Unrelated metadata</div>')):
            with self.subTest(html=html):
                checks = cite.check_page(cite.parse_page(html), f'[Example]({URL})', None)
                self.assertTrue(checks['llms_listed'])
                self.assertTrue(checks['article_modified'])
                self.assertFalse(all(checks.values()))

    def test_three_broken_controls_cli(self):
        controls = [HTML.replace('<h1>', '<h2>').replace('</h1>', '</h2>'),
                    HTML.replace('<p>Gates check 3 conditions before publishing.</p>', ''),
                    HTML.replace('</h1>', '</h1><div>Unrelated metadata</div>')]
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp)
            (p / 'llms.txt').write_text(f'[Example]({URL})')
            for i, html in enumerate(controls):
                (p / 'broken.html').write_text(html)
                run = subprocess.run([sys.executable, str(Path(cite.__file__)), str(p / 'broken.html'), '--llms', str(p / 'llms.txt')], capture_output=True, text=True)
                self.assertEqual(run.returncode, 1, (i, run.stderr))
                self.assertFalse(json.loads(run.stdout)['results'][0]['structural_pass'])

    def test_hidden_content_cannot_be_cited(self):
        page = cite.parse_page(HTML)
        self.assertFalse(cite.verify_quote(page, {'answer': 'x', 'quote': 'Hidden number 42.'}))
        self.assertFalse(cite.verify_quote(page, {'answer': 'x', 'quote': 'Not article text 999.'}))
        self.assertTrue(cite.verify_quote(page, {'answer': 'Three checks.', 'quote': 'Gates check 3 conditions before publishing.'}))
        self.assertFalse(cite.verify_quote(page, {'answer': '', 'quote': 'Gates check 3 conditions before publishing.'}))
        self.assertFalse(cite.verify_quote(page, {'answer': 'x', 'quote': 'check 3'}))

    def test_llms_exact_url_not_prefix_or_prose(self):
        page = cite.parse_page(HTML)
        for text in (URL + '-other', URL + '?other=1', 'This prose mentions ' + URL):
            self.assertFalse(cite.check_page(page, text, None)['llms_listed'])

    def test_long_answer_duplicate_h1_bad_dates(self):
        self.assertFalse(cite.check_page(cite.parse_page(HTML.replace('Gates check 3 conditions before publishing.', 'word ' * 61)), URL, None)['answer_block'])
        self.assertFalse(cite.check_page(cite.parse_page(HTML.replace('</article>', '<h1>Other</h1></article>')), URL, None)['one_h1'])
        for date in ('not-a-date', '2099-01-01', '2025-01-01'):
            self.assertFalse(cite.check_page(cite.parse_page(HTML.replace('2026-11-01', date)), URL, None)['article_modified'])
        self.assertFalse(cite.check_page(cite.parse_page(HTML), URL, '2026-12-01')['article_modified'])

    def test_cli_offline_is_never_publish_pass(self):
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp)
            target = p / 'blog/example/index.html'
            target.parent.mkdir(parents=True)
            target.write_text(HTML)
            (p / 'llms.txt').write_text(f'[Example]({URL})')
            run = subprocess.run([sys.executable, str(Path(cite.__file__)), str(target), '--llms', str(p / 'llms.txt'), '--export-root', str(p), '--expected-modified', '2026-11-01', '--structural-only'], capture_output=True, text=True)
            self.assertEqual(run.returncode, 1)
            row = json.loads(run.stdout)['results'][0]
            self.assertTrue(row['structural_pass'])
            self.assertFalse(row['passed'])
            self.assertEqual(row['model_status'], 'not_run')

    def test_model_json_acceptance_and_fail_closed(self):
        page = cite.parse_page(HTML)
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp) / 'model.py'
            p.write_text('import sys,json\nsys.stdin.read()\nprint(json.dumps({"answer":"Three checks.","quote":"Gates check 3 conditions before publishing.","answers_title":True}))\n')
            result = cite.model_check(page, [sys.executable, str(p)])
            self.assertTrue(result['model_quote'])
            p.write_text('print("not json")\n')
            self.assertFalse(cite.model_check(page, [sys.executable, str(p)])['model_quote'])


if __name__ == '__main__':
    unittest.main()
