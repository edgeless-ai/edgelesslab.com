import contextlib
import io
import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import canary_probe as probe

PHRASE = 'The measured canary has 472 attempts.'
URL = 'https://edgelesslab.com/blog/example/'
ITEM = {'id': 'example', 'phrase': PHRASE, 'url': URL}


def stream(text, matches, error=False):
    return '\n'.join(json.dumps(event) for event in [
        {'type': 'assistant', 'message': {'content': [
            {'type': 'tool_use', 'name': 'WebSearch', 'id': 'search-1', 'input': {'query': PHRASE}}]}},
        {'type': 'user', 'message': {'content': [
            {'type': 'tool_result', 'tool_use_id': 'search-1', 'is_error': error, 'content': text}]}},
        {'type': 'result', 'subtype': 'success', 'is_error': False,
         'result': json.dumps({'matches': matches})}])


class CanaryTests(unittest.TestCase):
    def test_exact_retrieved_quote_and_target_citation(self):
        result = probe.score_stream(stream(PHRASE + '\n' + URL,
                                          [{'quote': PHRASE, 'url': URL}]), PHRASE, URL)
        self.assertTrue(result['found'])
        self.assertTrue(result['cited'])

    def test_other_source_is_found_but_not_target_citation(self):
        other = 'https://example.org/copy'
        result = probe.score_stream(stream(PHRASE + '\n' + other,
                                          [{'quote': PHRASE, 'url': other}]), PHRASE, URL)
        self.assertTrue(result['found'])
        self.assertFalse(result['cited'])

    def test_query_echo_is_not_a_hit(self):
        result = probe.score_stream(stream('Web search results for query: ' + PHRASE +
                                          '\nNo matching results.', []), PHRASE, URL)
        self.assertFalse(result['found'])
        self.assertIsNone(result['url'])

    def test_substring_host_is_not_target_citation(self):
        other = 'https://edgelesslab.com.evil.example/blog/example/'
        result = probe.score_stream(stream(PHRASE + '\n' + other,
                                          [{'quote': PHRASE, 'url': other}]), PHRASE, URL)
        self.assertFalse(result['cited'])

    def test_unsupported_model_quote_rejected(self):
        with self.assertRaises(ValueError):
            probe.score_stream(stream('Unrelated results ' + URL,
                                      [{'quote': PHRASE, 'url': URL}]), PHRASE, URL)

    def test_unresolved_hit_is_unknown_not_negative(self):
        with self.assertRaises(ValueError):
            probe.score_stream(stream(PHRASE + '\n' + URL, []), PHRASE, URL)

    def test_tool_error_is_unknown(self):
        with self.assertRaises(ValueError):
            probe.score_stream(stream('search failed', [], error=True), PHRASE, URL)

    def test_no_search_and_malformed_output_rejected(self):
        for output in ('', 'not json', json.dumps({'type': 'result', 'subtype': 'success',
                                                  'result': '{"matches": []}'})):
            with self.subTest(output=output), self.assertRaises(ValueError):
                probe.score_stream(output, PHRASE, URL)

    def run_batch(self, engine, dry=False):
        with tempfile.TemporaryDirectory(dir=os.environ.get('TMPDIR')) as directory:
            ledger = Path(directory) / 'ledger.jsonl'
            with contextlib.redirect_stdout(io.StringIO()):
                code = probe.run([ITEM], ledger, dry, engine=engine)
                first = ledger.read_bytes()
                if dry:
                    probe.run([ITEM], ledger, dry, engine=engine)
                    self.assertTrue(ledger.read_bytes().startswith(first))
            return code, [json.loads(line) for line in ledger.read_text().splitlines()]

    def test_null_control_not_found_exit_zero(self):
        def engine(item, env):
            return probe.score_stream(stream('No matching results.', []), item['phrase'], item['url'])
        code, rows = self.run_batch(engine)
        self.assertEqual(code, 0)
        self.assertEqual(len(rows), 2)
        self.assertTrue(rows[0]['control'])
        self.assertFalse(rows[0]['found'])
        self.assertNotEqual(rows[0]['phrase'], PHRASE)

    def test_positive_null_control_aborts_exit_one(self):
        code, rows = self.run_batch(lambda item, env: {'found': True, 'cited': False, 'url': URL})
        self.assertEqual(code, 1)
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]['status'], 'null_control_failed')

    def test_unavailable_control_does_not_become_not_found(self):
        def engine(item, env):
            raise ValueError('tool unavailable')
        code, rows = self.run_batch(engine)
        self.assertEqual(code, 1)
        self.assertIsNone(rows[0]['found'])
        self.assertEqual(rows[0]['status'], 'unavailable')

    def test_dry_run_no_engine_calls_and_append_only(self):
        def engine(item, env):
            self.fail('dry run invoked engine')
        code, rows = self.run_batch(engine, dry=True)
        self.assertEqual(code, 0)
        self.assertEqual(len(rows), 4)
        self.assertTrue(all(row['found'] is None and row['cited'] is None for row in rows))
        self.assertNotEqual(rows[0]['phrase'], rows[2]['phrase'])

    def test_metered_environment_removed(self):
        with patch.dict(os.environ, {'ANTHROPIC_API_KEY': 'test', 'ANTHROPIC_BASE_URL': 'test',
                                    'CLAUDE_CODE_USE_BEDROCK': '1'}):
            env = probe.subscription_env()
        self.assertNotIn('ANTHROPIC_API_KEY', env)
        self.assertNotIn('ANTHROPIC_BASE_URL', env)
        self.assertNotIn('CLAUDE_CODE_USE_BEDROCK', env)

    def test_subscription_required(self):
        for auth, valid in [({'loggedIn': True, 'authMethod': 'claude.ai',
                              'apiProvider': 'firstParty', 'subscriptionType': 'max'}, True),
                            ({'loggedIn': True, 'authMethod': 'apiKey'}, False)]:
            with patch.object(probe.subprocess, 'run') as run:
                run.return_value.stdout = json.dumps(auth)
                if valid:
                    probe.check_subscription({})
                else:
                    with self.assertRaises(ValueError):
                        probe.check_subscription({})

    def test_registry_sentences_appear_once_in_content(self):
        items = json.loads(probe.REGISTRY.read_text())
        self.assertEqual(len(items), 3)
        files = list((probe.ROOT / 'content').rglob('*.md'))
        contents = {path: path.read_text() for path in files}
        for item in items:
            self.assertEqual(sum(text.count(item['phrase']) for text in contents.values()), 1)
            self.assertIn(item['phrase'], contents[probe.ROOT / item['post_file']])


if __name__ == '__main__':
    unittest.main()
