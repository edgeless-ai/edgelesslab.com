#!/usr/bin/env python3
"""Summarize recorded AEO evidence, not a publication check."""
from collections import Counter
import json
from pathlib import Path

root = Path('reports/aeo')
cite = json.loads((root / 'cite-before.json').read_text())
decay = json.loads((root / 'decay-2026-12-07.json').read_text())
rows = [json.loads(line) for line in (root / 'citation-ledger.jsonl').read_text().splitlines()]
statuses = {link['url']: link['status'] for post in decay['posts'] for link in post['links']}
print(json.dumps({
    'cite_snapshot': {k: cite[k] for k in ('mode', 'total', 'structural_pass', 'passed')},
    'failed_checks': {k: sum(not row['checks'][k] for row in cite['results']) for k in cite['results'][0]['checks']},
    'decay': {k: decay[k] for k in ('old_articles', 'link_check_enabled', 'incomplete_links', 'no_citation_90d_candidates')},
    'refresh_candidates': sum(p['refresh_candidate'] for p in decay['posts']),
    'checked_links': {url: status for url, status in statuses.items() if status != 'not_checked'},
    'ledger_inventory_urls': len({row['url'] for row in rows}),
    'ledger_rows': len(rows),
    'ledger_citation_states': dict(Counter(str(row['cited']) for row in rows)),
    'observed_dates': sorted({row['observed_at'] for row in rows}),
    'warning': 'December 5 built snapshot; not current-source or live verification. Historical November 29 probes only. No after/deploy/7-day evidence.'
}, indent=2))
