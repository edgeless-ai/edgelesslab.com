import json
from pathlib import Path
p = Path(__file__).parent
r = json.loads((p/'browser-report.json').read_text())
s = json.loads((p/'seo.json').read_text())
summary = {
    'pages': len(s['pages']), 'unique_titles': len({x['title'] for x in s['pages']}),
    'unique_descriptions': len({x['description'] for x in s['pages']}),
    'json_ld_blocks_parsed': sum(x['json_ld_count'] for x in s['pages']),
    'cards': s['card_count'], 'card_navigation_checks': len(r['cards']),
    'filter_checks': len(r['filters']), 'hrefs_checked': len(r['links']),
    'hrefs_200': sum(x.get('status') == 200 for x in r['links']),
    'console_errors': r['consoleErrors'], 'failures': r['failures'], 'views': r['views'],
}
print(json.dumps(summary, indent=2))
assert not r['failures']
assert all(x['status'] == 200 for x in r['links'])
assert len(r['cards']) == 18
