"""Prepare (never activate) the scoped preregistered PostHog flag, with readback."""
import json
import os
from pathlib import Path
import urllib.request

for line in Path('/Users/djm/.hermes/profiles/builder/.env').read_text().splitlines():
    name, sep, value = line.removeprefix('export ').partition('=')
    if sep and name.strip() in {'POSTHOG_PERSONAL_API_KEY', 'POSTHOG_HOST', 'POSTHOG_PROJECT_ID'}:
        os.environ[name.strip()] = value.strip().strip('"').strip("'")
assert os.environ['POSTHOG_PROJECT_ID'] == '356459'
host = os.environ['POSTHOG_HOST'].rstrip('/')
assert host.startswith('https://')
base = f'{host}/api/projects/356459/feature_flags/'
headers = {'Authorization': 'Bearer ' + os.environ['POSTHOG_PERSONAL_API_KEY'], 'Content-Type': 'application/json'}
def request(url, payload=None):
    with urllib.request.urlopen(urllib.request.Request(url, headers=headers, data=None if payload is None else json.dumps(payload).encode(), method='GET' if payload is None else 'POST'), timeout=45) as response:
        return json.load(response)
url = base + '?limit=100'
matches = []
while url:
    assert url.startswith(base)
    page = request(url)
    matches.extend(item for item in page['results'] if item.get('key') == 'landing-message-01')
    url = page.get('next')
assert len(matches) <= 1
if matches:
    flag = matches[0]
else:
    flag = request(base, {'key': 'landing-message-01', 'name': 'Landing headline intent-proxy test; t_056ef811; inactive pending reviewed deployment', 'active': False, 'ensure_experience_continuity': False, 'filters': {'groups': [{'properties': [], 'rollout_percentage': 100}], 'multivariate': {'variants': [{'key': 'control', 'name': 'Control', 'rollout_percentage': 50}, {'key': 'treatment', 'name': 'Treatment', 'rollout_percentage': 50}]}}})
readback = request(base + str(flag['id']) + '/')
assert readback['key'] == 'landing-message-01'
assert readback['active'] is False, 'Expected inactive preparation; refusing activation'
assert {v['key']: v['rollout_percentage'] for v in readback['filters']['multivariate']['variants']} == {'control': 50, 'treatment': 50}
proof = {key: readback.get(key) for key in ('id', 'key', 'name', 'active', 'filters')}
proof['project_id'] = 356459
proof['readback_verified'] = True
Path(__file__).with_name('flag-prepared-20261227.json').write_text(json.dumps(proof, indent=2) + '\n')
print(json.dumps(proof, indent=2))
