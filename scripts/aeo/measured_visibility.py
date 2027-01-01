"""Measured static-visibility evidence for the AEO citation gate (EDGA).

scripts/aeo/visibility.py stays the FIRST pass and keeps its fail-closed contract
untouched: unknown attribute selectors, dynamic values and conditional hiding rules
make a whole stylesheet `unverified_external_css`. This module adds the one reviewed
fallback agreed for *generic* stylesheet issues only:

    measured visibility: headless Chromium, JavaScript DISABLED, at 1440 and 375,
    zero hidden text nodes except chrome labels withheld by a closed-by-default
    nav disclosure control, failing closed on any missing tier, remote request,
    404/failed stylesheet or document, unloaded stylesheet, console error or
    page error.

`measured_visibility.mjs` only collects facts. Every pass/fail decision lives in
`verdict()` here, so a crashed probe, a missing width or unparsable output is a
failed measurement (the page keeps its static `unverified_external_css`), never a
pass. Eligible issue classes are deliberately narrow: a page with an unresolved or
remote stylesheet, css_import, malformed CSS or inline dynamic visibility is NOT
measured at all — it simply fails, as before.
"""

import json
import subprocess
from pathlib import Path

SCRIPT = Path(__file__).with_name('measured_visibility.mjs')
WIDTHS = (1440, 375)
MEASURED_VISIBILITY = 'verified_measured_visibility'

# The only static issues that may fall back to measurement: the sheet-wide
# genericity signals. Anything else (unresolved_stylesheet, css_import,
# malformed_css, dynamic_inline_visibility) never reaches measurement.
ELIGIBLE_EXACT = frozenset({'conditional_hiding_rule', 'dynamic_visibility'})
ELIGIBLE_PREFIX = 'unsupported_hiding_selector:'


def eligible(visibility, issues):
    """True only when the static pass failed on generic stylesheet issues alone."""
    if visibility != 'unverified_external_css':
        return False
    issues = list(issues or [])
    if not issues:
        return False
    return all(issue in ELIGIBLE_EXACT or str(issue).startswith(ELIGIBLE_PREFIX) for issue in issues)


def route_for(target, export_root):
    """Loopback route of an exported HTML target, or None when it is not measurable."""
    if not export_root or str(target).startswith(('http://', 'https://')):
        return None
    try:
        relative = Path(target).resolve().relative_to(Path(export_root).resolve()).as_posix()
    except (ValueError, OSError):
        return None
    if not relative.endswith('index.html'):
        return None
    directory = relative[: -len('index.html')].rstrip('/')
    return '/' + (directory + '/' if directory else '')


def verdict(facts, widths=WIDTHS, route=None):
    """Fail-closed verdict for one target's measured facts. Returns (ok, reasons).

    `route` binds the facts to the route they must describe: a fact set measured on
    another route (or a route that was never recorded) is a failed measurement.
    """
    reasons = []
    if not isinstance(facts, dict):
        return False, ['missing_measurement']
    measured = facts.get('widths')
    if not isinstance(measured, dict):
        return False, ['missing_measurement']
    if route is not None and facts.get('route') != route:
        reasons.append('route_mismatch:%s:%s' % (str(facts.get('route'))[:80], str(route)[:80]))
    if facts.get('error'):
        reasons.append('probe_error:' + str(facts['error'])[:160])
    for width in widths:
        item = measured.get(str(width))
        if not isinstance(item, dict):
            reasons.append('missing_width:%s' % width)
            continue
        if str(item.get('width')) != str(width):
            reasons.append('width_label_mismatch:%s:%s' % (width, str(item.get('width'))[:20]))
        if route is not None and item.get('route') != route:
            reasons.append('width_route_mismatch:%s:%s' % (width, str(item.get('route'))[:80]))
        if item.get('error'):
            reasons.append('width_error:%s:%s' % (width, str(item['error'])[:160]))
        if item.get('navigated_away'):
            reasons.append('navigated_away:%s' % width)
        for failed in item.get('failed_responses') or []:
            reasons.append('failed_resource:%s:%s:%s' % (width, failed.get('status'), failed.get('url')))
        for failed in item.get('failed_requests') or []:
            reasons.append('failed_request:%s:%s' % (width, failed.get('url')))
        for url in item.get('remote_requests') or []:
            reasons.append('remote_request:%s:%s' % (width, url))
        for href in item.get('sheets_unloaded') or []:
            reasons.append('unloaded_stylesheet:%s:%s' % (width, href))
        for message in item.get('console_errors') or []:
            reasons.append('console_error:%s:%s' % (width, str(message)[:120]))
        for message in item.get('page_errors') or []:
            reasons.append('page_error:%s:%s' % (width, str(message)[:120]))
        if not item.get('text_nodes'):
            reasons.append('no_text_measured:%s' % width)
        if not item.get('visible_text_nodes'):
            reasons.append('no_visible_text:%s' % width)
        if item.get('hidden_count'):
            sample = (item.get('hidden_samples') or [{}])[0]
            reasons.append('hidden_text:%s:%s:%s' % (width, item['hidden_count'], str(sample.get('text', ''))[:60]))
    return (not reasons), reasons


def measure(export_root, routes, *, timeout=600, node='node'):
    """Run the headless probe once for every route. Always returns a fact dict per route."""
    routes = list(routes)
    payload = json.dumps({'exportRoot': str(Path(export_root).resolve()), 'widths': list(WIDTHS), 'routes': routes})
    try:
        run = subprocess.run([node, str(SCRIPT)], input=payload, capture_output=True, text=True, timeout=timeout)
    except (OSError, subprocess.SubprocessError) as error:
        return {route: {'error': 'probe_failed:' + str(error)[:160], 'widths': {}} for route in routes}
    try:
        data = json.loads(run.stdout)
    except ValueError:
        detail = (run.stderr or run.stdout or '').strip()[-300:]
        return {route: {'error': 'probe_output_unparsable:%s:%s' % (run.returncode, detail), 'widths': {}} for route in routes}
    if not isinstance(data, dict):
        return {route: {'error': 'probe_output_unparsable:not_an_object', 'widths': {}} for route in routes}
    shared = data.get('error')
    found = data.get('routes') if isinstance(data.get('routes'), dict) else {}
    out = {}
    for route in routes:
        item = found.get(route)
        if isinstance(item, dict):
            out[route] = {'route': route, 'widths': item.get('widths') if isinstance(item.get('widths'), dict) else {}, **({'error': shared} if shared else {})}
        else:
            out[route] = {'route': route, 'error': shared or 'route_not_measured', 'widths': {}}
    return out


def main():
    import argparse
    parser = argparse.ArgumentParser(description='Measured static-visibility evidence (facts + fail-closed verdict) for exported AEO targets')
    parser.add_argument('routes', nargs='*', help='loopback routes such as /blog/slug/, or exported index.html paths')
    parser.add_argument('--export-root', type=Path, default=Path('out'))
    args = parser.parse_args()
    routes = []
    for item in args.routes:
        routes.append(route_for(item, args.export_root) or item)
    facts = measure(args.export_root, routes)
    rows = []
    for route in routes:
        ok, reasons = verdict(facts.get(route), route=route)
        rows.append({'route': route, 'measured_ok': ok, 'reasons': reasons, 'facts': facts.get(route)})
    print(json.dumps(rows, indent=2))
    return 0 if rows and all(row['measured_ok'] for row in rows) else 1


if __name__ == '__main__':
    raise SystemExit(main())
