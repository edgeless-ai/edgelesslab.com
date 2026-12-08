"""Read-only landing-message-01 analysis. Credentials come exclusively from env."""
import datetime as dt
import json
import math
import os
import sys
import urllib.request

UTC = dt.timezone.utc
START = dt.datetime(2026, 12, 8, 11, 5, 24, tzinfo=UTC)
STOP = dt.datetime(2027, 3, 9, tzinfo=UTC)
RECRUITMENT_CLOSE = dt.datetime(2027, 3, 2, tzinfo=UTC)
WINDOW = dt.timedelta(days=7)
N = 435
EVENTS = ('landing_message_exposure', 'landing_message_service_arrival')


def timestamp(value):
    parsed = dt.datetime.fromisoformat(value.replace('Z', '+00:00'))
    if parsed.tzinfo is None:
        raise ValueError('Timestamp missing timezone')
    return parsed.astimezone(UTC)


def wilson(k, n):
    if not n:
        return None
    z = 1.959963984540054
    p = k / n
    center = (p + z*z/(2*n))/(1+z*z/n)
    half = z*math.sqrt(p*(1-p)/n + z*z/(4*n*n))/(1+z*z/n)
    return [center-half, center+half]


def newcombe(control_k, control_n, treatment_k, treatment_n):
    """95% unpaired Newcombe score interval (method 10), treatment minus control."""
    if not control_n or not treatment_n:
        return None
    c, t = control_k/control_n, treatment_k/treatment_n
    control_interval = wilson(control_k, control_n)
    treatment_interval = wilson(treatment_k, treatment_n)
    assert control_interval is not None and treatment_interval is not None
    cl, cu = control_interval
    tl, tu = treatment_interval
    return [t-c-math.hypot(t-tl, cu-c), t-c+math.hypot(tu-t, c-cl)]


def analyze(rows, now):
    cutoff = min(now, STOP)
    visitors = {}
    for row in rows:
        if len(row) != 8:
            raise ValueError('Unexpected query row shape')
        event, time, visitor, variant, experiment, hostname, internal, bot = row
        if event not in EVENTS or experiment != 'landing-message-01' or hostname != 'edgelesslab.com' or internal is not False or bot is not False:
            continue
        if not isinstance(visitor, str) or not visitor or variant not in ('control', 'treatment'):
            raise ValueError('Invalid experiment assignment')
        time = timestamp(time)
        if not START <= time < cutoff:
            continue
        if event == EVENTS[0] and time >= RECRUITMENT_CLOSE:
            continue
        visitors.setdefault(visitor, []).append((time, event, variant))
    counts = {v: {'recruited': 0, 'mature': 0, 'conversions': 0} for v in ('control', 'treatment')}
    conflicts = 0
    for records in visitors.values():
        if len({r[2] for r in records}) > 1:
            conflicts += 1
            continue
        exposures = sorted(r for r in records if r[1] == EVENTS[0])
        if not exposures:
            continue
        first, _, variant = exposures[0]
        arm = counts[variant]
        arm['recruited'] += 1
        if first + WINDOW > cutoff:
            continue
        arm['mature'] += 1
        arm['conversions'] += int(any(event == EVENTS[1] and first < time <= first + WINDOW for time, event, _ in records))
    for arm in counts.values():
        arm['wilson_95'] = wilson(arm['conversions'], arm['mature'])
        arm['immature'] = arm['recruited'] - arm['mature']
    control, treatment = counts['control'], counts['treatment']
    pvalue = None
    difference = None
    if control['mature'] and treatment['mature']:
        difference = treatment['conversions']/treatment['mature'] - control['conversions']/control['mature']
        pooled = (control['conversions']+treatment['conversions'])/(control['mature']+treatment['mature'])
        se = math.sqrt(pooled*(1-pooled)*(1/control['mature']+1/treatment['mature']))
        pvalue = math.erfc(abs(difference/se)/math.sqrt(2)) if se else 1.0
    decision = 'status only — no early winner' if now < STOP else 'inconclusive'
    if now >= STOP and all(a['mature'] >= N for a in counts.values()) and pvalue is not None and pvalue < .05:
        decision = 'treatment' if difference > 0 else 'retain control'
    return {'as_of_utc': now.isoformat(), 'stop_utc': STOP.isoformat(), 'counts': counts,
            'recruitment_close_utc': RECRUITMENT_CLOSE.isoformat(),
            'conflicting_visitors_excluded': conflicts, 'two_sided_p': pvalue,
            'treatment_minus_control': difference, 'decision': decision,
            'treatment_minus_control_newcombe_95': newcombe(control['conversions'], control['mature'], treatment['conversions'], treatment['mature']),
            'metric': '7-day service-page arrival intent proxy; not leads/revenue'}


def query_rows():
    required = ['POSTHOG_PERSONAL_API_KEY', 'POSTHOG_HOST', 'POSTHOG_PROJECT_ID']
    if any(not os.environ.get(name) for name in required):
        raise ValueError('Missing required environment: ' + ', '.join(name for name in required if not os.environ.get(name)))
    host = os.environ['POSTHOG_HOST'].rstrip('/')
    project = os.environ['POSTHOG_PROJECT_ID']
    if not host.startswith('https://') or not project.isdigit():
        raise ValueError('Require HTTPS PostHog host and numeric project ID')
    # Fetch both streams, including all assignments for conflict exclusion. No person joins.
    sql = """SELECT event, timestamp, properties.experiment_visitor_id,
    properties.variant, properties.experiment_id, properties.experiment_hostname,
    properties.experiment_internal, properties.experiment_bot
    FROM events WHERE event IN ('landing_message_exposure','landing_message_service_arrival')
    AND properties.experiment_id = 'landing-message-01'
    AND timestamp >= '2026-12-08 11:05:24' AND timestamp < '2027-03-09 00:00:00'
    ORDER BY timestamp LIMIT 1000000"""
    request = urllib.request.Request(f'{host}/api/projects/{project}/query/',
        data=json.dumps({'query': {'kind': 'HogQLQuery', 'query': sql}}).encode(),
        headers={'Authorization': 'Bearer ' + os.environ[required[0]], 'Content-Type': 'application/json'}, method='POST')
    with urllib.request.urlopen(request, timeout=60) as response:
        result = json.load(response)
    rows = result.get('results')
    if not isinstance(rows, list) or result.get('error') or result.get('hasMore') or result.get('next') or len(rows) >= 1000000 or result.get('is_cached') is True:
        raise ValueError('Incomplete, cached or invalid query response; no results reported')
    return rows


def main():
    try:
        report = analyze(query_rows(), dt.datetime.now(UTC))
    except Exception:
        # Never print exceptions: HTTP bodies/URLs may contain sensitive data.
        print('Report unavailable: missing configuration, query failure or invalid/incomplete data. No counts inferred.', file=sys.stderr)
        return 1
    print(json.dumps(report, indent=2))
    return 0


if __name__ == '__main__':
    sys.exit(main())
