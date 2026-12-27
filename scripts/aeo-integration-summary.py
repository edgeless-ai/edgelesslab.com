"""Reduce integration evidence without treating model quotes as production citations."""
import collections
import hashlib
import json
from pathlib import Path

root = Path('reports/aeo')
after = json.loads((root / 'cite-after.json').read_text())
before = json.loads((root / 'cite-before.json').read_text())
model_before = json.loads((root / 'cite-model-before.json').read_text())
browser = json.loads((root / 'browser/results.json').read_text())

def summarize(report):
    results = report['results']
    return {
        'total': report.get('total', len(results)),
        'complete': report.get('complete'),
        'passed': sum(bool(r.get('passed')) for r in results),
        'structural_pass': sum(bool(r.get('structural_pass')) for r in results),
        'model_attempted': report.get('model_attempted', sum(bool(r.get('model_attempted')) for r in results)),
        'model_quote_pass': sum(bool(r.get('model_quote')) for r in results),
        'model_statuses': dict(collections.Counter(r.get('model_status', 'not_reported') for r in results)),
        'visibility': dict(collections.Counter(r.get('visibility', 'not_reported') for r in results)),
        'failed_checks': dict(collections.Counter(k for r in results for k, v in r.get('checks', {}).items() if not v)),
        'date_errors': dict(collections.Counter(str(r['date_error']) for r in results if r.get('date_error'))),
    }
summary = {
    'before': summarize(before), 'model_before': summarize(model_before), 'after': summarize(after),
    'comparison': 'Different export inventories; counts are not a controlled same-target improvement estimate.',
    'browser': {
        'cases': len(browser), 'passed': sum(r['passed'] for r in browser),
        'demo_cases': sum('canvasChanged' in r for r in browser),
        'canvas_changed_after_input': sum(r.get('canvasChanged', False) for r in browser),
        'controls_hidden': sum(r.get('controlHidden', False) for r in browser),
        'controls_restored': sum(r.get('controlsRestored', False) for r in browser),
        'console_errors': sum(len(r['consoleErrors']) for r in browser),
        'page_errors': sum(len(r['pageErrors']) for r in browser),
    },
    'deployed': False, 'original_citation_goal_achieved': False,
}
(root / 'integration-summary.json').write_text(json.dumps(summary, indent=2) + '\n')
manifest = {}
for path in sorted(Path('out/blog').rglob('*.html')):
    manifest[str(path)] = hashlib.sha256(path.read_bytes()).hexdigest()
for path in [Path('out/llms.txt'), *sorted(Path('out/_next/static/css').glob('*.css'))]:
    manifest[str(path)] = hashlib.sha256(path.read_bytes()).hexdigest()
(root / 'integration-export-manifest.json').write_text(json.dumps(manifest, indent=2) + '\n')
print(json.dumps(summary, indent=2))
