#!/usr/bin/env python3
"""Exact-phrase WebSearch canaries; snippet evidence, not full-page validation.

Live runs require a Claude Max/Pro claude.ai subscription, checked before every
batch. No API fallback. Dry runs append explicitly unmeasured rows (null flags).
A random control runs FIRST; positive or unavailable control fails the batch.
"""
import argparse
from datetime import datetime, timezone
import fcntl
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile
from urllib.parse import urlsplit
import uuid

ROOT = Path(__file__).resolve().parents[2]
REGISTRY = ROOT / 'docs/projects/blog-pipeline/canaries.json'
LEDGER = ROOT / 'reports/aeo/canary-probes.jsonl'
ROUTE = 'claude.ai-subscription/WebSearch'


def now():
    return datetime.now(timezone.utc).isoformat().replace('+00:00', 'Z')


def subscription_env():
    env = os.environ.copy()
    # Never silently inherit a metered API or third-party route.
    for key in list(env):
        if key.startswith(('ANTHROPIC_', 'CLAUDE_CODE_USE_')) or key == 'CLAUDECODE':
            env.pop(key)
    return env


def check_subscription(env):
    proc = subprocess.run(['claude', 'auth', 'status'], env=env,
                          capture_output=True, text=True, timeout=30, check=True)
    auth = json.loads(proc.stdout)
    if not (auth.get('loggedIn') is True and auth.get('authMethod') == 'claude.ai'
            and auth.get('apiProvider') == 'firstParty'
            and auth.get('subscriptionType') in ('max', 'pro')):
        raise ValueError('Included Claude Max/Pro subscription not confirmed; no fallback')


def urls(text):
    return list(dict.fromkeys(re.findall(r'https?://[^\s<>\)\]\"]+', text)))


def canonical(url):
    value = urlsplit(url.rstrip('.,;'))
    if value.scheme not in ('http', 'https') or not value.hostname:
        raise ValueError('Invalid citation URL')
    return (value.hostname.lower(), value.path.rstrip('/') or '/')


def score_stream(stdout, phrase, target_url):
    """Require actual successful WebSearch tool results; ignore prompt/answer echoes.

    Exact phrase must occur in retrieved tool text AND the model's evidence quote;
    its URL must occur in that same tool result. This is snippet-level evidence,
    not proof of a full-page read or of exhaustive search/index coverage.
    """
    events = [json.loads(line) for line in stdout.splitlines() if line.strip()]
    search_ids, retrieved, final = set(), [], None
    for event in events:
        if event.get('type') == 'assistant':
            for block in event.get('message', {}).get('content', []):
                if block.get('type') == 'tool_use' and block.get('name') == 'WebSearch':
                    search_ids.add(block['id'])
        if event.get('type') == 'user':
            for block in event.get('message', {}).get('content', []):
                if block.get('type') != 'tool_result' or block.get('tool_use_id') not in search_ids:
                    continue
                if block.get('is_error'):
                    raise ValueError('WebSearch failed')
                content = block.get('content', '')
                text = content if isinstance(content, str) else '\n'.join(
                    part.get('text', '') for part in content if part.get('type') == 'text')
                # WebSearch echoes its query before the actual retrieved results.
                text = '\n'.join(line for line in text.splitlines()
                                 if not line.lstrip().lower().startswith('web search results for query:'))
                if text.strip():
                    retrieved.append(text)
        if event.get('type') == 'result':
            final = event
    if not retrieved or not final or final.get('is_error') or final.get('subtype') != 'success':
        raise ValueError('No complete successful WebSearch observation')
    answer = json.loads(final['result'])
    matches = answer.get('matches')
    if not isinstance(matches, list):
        raise ValueError('Expected JSON matches array')
    accepted = []
    for match in matches:
        quote, url = match['quote'], match['url']
        canonical(url)
        if phrase not in quote or not any(quote in text and url in urls(text) for text in retrieved):
            raise ValueError('Unsupported quote/citation; not a negative observation')
        accepted.append(url)
    # An empty answer despite an exact retrieved hit is contradictory, not not-found.
    if not accepted and any(phrase in text for text in retrieved):
        raise ValueError('Unresolved exact hit in search results')
    return {'found': bool(accepted),
            'cited': any(canonical(url) == canonical(target_url) for url in accepted) if target_url else False,
            'url': accepted[0] if accepted else None, 'urls': accepted,
            'evidence': matches, 'retrieved_results': retrieved,
            'model': next((event.get('message', {}).get('model') for event in events
                           if event.get('type') == 'assistant'), None),
            'measurement_limit': 'one engine, one run, retrieved snippets only; not exhaustive'}


def search(item, env):
    prompt = ('Use WebSearch to search the exact quoted phrase below. Do not use local files. '
              'Return ONLY JSON {"matches": [{"quote": "verbatim retrieved text containing the exact phrase", '
              '"url": "retrieved source URL"}]}. If no retrieved source contains the exact phrase, '
              'return {"matches": []}. Never treat the query itself as source evidence. Phrase: '
              + json.dumps(item['phrase']))
    command = ['claude', '-p', prompt, '--allowedTools', 'WebSearch', '--tools', 'WebSearch',
               '--output-format', 'stream-json', '--verbose', '--safe-mode',
               '--strict-mcp-config', '--mcp-config', '{"mcpServers":{}}',
               '--setting-sources', '', '--no-session-persistence']
    # Empty cwd prevents repository instructions/content from contaminating retrieval.
    with tempfile.TemporaryDirectory(prefix='canary-', dir=os.environ.get('TMPDIR')) as cwd:
        proc = subprocess.run(command, env=env, cwd=cwd, capture_output=True,
                              text=True, timeout=240, check=True)
    return score_stream(proc.stdout, item['phrase'], item.get('url'))


def append_row(path, row):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open('a', encoding='utf-8') as handle:
        fcntl.flock(handle, fcntl.LOCK_EX)
        handle.write(json.dumps(row, ensure_ascii=False) + '\n')
        handle.flush()
        os.fsync(handle.fileno())


def run(items, ledger, dry_run=False, engine=search, env=None):
    batch_id = str(uuid.uuid4())
    control = {'id': 'null-control', 'phrase': 'Unpublished canary control ' + str(uuid.uuid4()), 'url': None}
    failed = False
    for item in [control, *items]:
        row = {'batch_id': batch_id, 'id': item['id'], 'phrase': item['phrase'],
               'target_url': item.get('url'), 'observed_at': now(), 'route': ROUTE,
               'dry_run': dry_run, 'control': item is control,
               'found': None, 'cited': None, 'url': None}
        if dry_run:
            row['status'] = 'dry_run_unmeasured'
        else:
            try:
                row.update(engine(item, env))
                row['observed_at'] = now()
                row['status'] = 'observed'
                if item is control and row['found'] is not False:
                    row['status'] = 'null_control_failed'
                    failed = True
            except (ValueError, KeyError, TypeError, OSError, subprocess.SubprocessError) as exc:
                row.update(status='unavailable', error=type(exc).__name__)
                failed = True
        append_row(ledger, row)
        print(json.dumps({k: row[k] for k in ('id', 'status', 'found', 'cited', 'url')}))
        if item is control and failed:
            break
    return 1 if failed else 0


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--registry', type=Path, default=REGISTRY)
    parser.add_argument('--ledger', type=Path, default=LEDGER)
    parser.add_argument('--dry-run', action='store_true')
    args = parser.parse_args()
    items = json.loads(args.registry.read_text())
    if not isinstance(items, list) or not items:
        parser.error('Registry must be a nonempty array')
    for item in items:
        if not item.get('id') or not isinstance(item.get('phrase'), str) or not item['phrase'].strip():
            parser.error('Each canary needs an id and phrase')
        canonical(item['url'])
    env = subscription_env()
    if not args.dry_run:
        try:
            check_subscription(env)
        except (ValueError, OSError, subprocess.SubprocessError) as exc:
            parser.exit(1, 'Included subscription unavailable: ' + type(exc).__name__ + '\n')
    return run(items, args.ledger, args.dry_run, env=env)


if __name__ == '__main__':
    raise SystemExit(main())
