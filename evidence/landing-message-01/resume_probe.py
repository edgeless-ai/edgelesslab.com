"""Bounded authorized PostHog read probe. Never prints credential values or visitor rows."""
import json
import os
from pathlib import Path
import runpy
import urllib.error
import urllib.request

ROOT = Path(__file__).resolve().parents[2]
REQUIRED = {'POSTHOG_PERSONAL_API_KEY', 'POSTHOG_HOST', 'POSTHOG_PROJECT_ID'}
for line in Path('/Users/djm/.hermes/profiles/builder/.env').read_text().splitlines():
    name, sep, value = line.removeprefix('export ').partition('=')
    if sep and name.strip() in REQUIRED:
        os.environ[name.strip()] = value.strip().strip('"').strip("'")
assert os.environ.get('POSTHOG_PROJECT_ID') == '356459', 'Unexpected project'
host = os.environ['POSTHOG_HOST'].rstrip('/')
assert host.startswith('https://')
headers = {'Authorization': 'Bearer ' + os.environ['POSTHOG_PERSONAL_API_KEY']}
proof = {'project_id': 356459, 'host': host}
for endpoint in ('feature_flags', 'experiments'):
    url = f'{host}/api/projects/356459/{endpoint}/?limit=100'
    matches = []
    pages = 0
    try:
        while url:
            assert url.startswith(host + '/api/')
            with urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=45) as response:
                data = json.load(response)
                status = response.status
            pages += 1
            for item in data.get('results', []):
                if item.get('key') == 'landing-message-01' or item.get('feature_flag_key') == 'landing-message-01':
                    matches.append({k: item.get(k) for k in ('id', 'key', 'active', 'filters', 'name')})
            url = data.get('next')
            if pages >= 20 and url:
                raise ValueError('Pagination exceeded safe bound')
        proof[endpoint] = {'status': status, 'pages': pages, 'matches': matches}
    except urllib.error.HTTPError as error:
        proof[endpoint] = {'http_error': error.code}
print(json.dumps(proof, indent=2))
(ROOT / 'evidence/landing-message-01/posthog-access-20261227.json').write_text(json.dumps(proof, indent=2) + '\n')
report = runpy.run_path(str(ROOT / 'scripts/landing_message_report.py'))
try:
    result = report['analyze'](report['query_rows'](), report['dt'].datetime.now(report['UTC']))
    output = json.dumps(result, indent=2)
    print(output)
    (ROOT / 'evidence/landing-message-01/report-20261227.json').write_text(output + '\n')
except urllib.error.HTTPError as error:
    print(json.dumps({'report_http_error': error.code, 'counts': 'unavailable; not inferred'}))
    raise SystemExit(1)
except Exception as error:
    print(json.dumps({'report_error_type': type(error).__name__, 'counts': 'unavailable; not inferred'}))
    raise SystemExit(1)
