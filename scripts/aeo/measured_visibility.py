"""Measured static-visibility evidence for the AEO citation gate (EDGA).

scripts/aeo/visibility.py stays the FIRST pass and keeps its fail-closed contract
untouched: unknown attribute selectors, dynamic values and conditional hiding rules
make a whole stylesheet `unverified_external_css`. This module adds the one reviewed
fallback agreed for *generic* stylesheet issues only:

    measured visibility: headless Chromium, JavaScript DISABLED, at 1440 and 375,
    zero hidden text nodes inside the SAME audited text scope the static gate
    reads (first <article>, else first <main>, else the document root, plus every
    <h1> document-wide), failing closed on any missing tier, remote request,
    404/failed stylesheet or document, unloaded stylesheet, console error or page
    error.

Two accounting rules, both explicit and both reported as facts:

  * hidden text inside the audited scope (or on an <h1>) is hidden article text.
    The ONLY exemption is the structural closed-nav disclosure chrome: a
    layout-hidden short control label inside a <nav> whose every
    button[aria-expanded] reads exactly "false". It is strictly layout-only, so
    an sr-only (1px clip) node never borrows it.
  * hidden text outside the audited scope is page chrome, counted in
    `chrome_hidden` with samples. It is reported, never silently dropped, and it
    is not hidden article text because the static gate does not read it either.

There is NO page-wide visually-hidden tolerance: an sr-only control label,
clipped prose or a clipped long link inside the scope is hidden text and fails.

`measured_visibility.mjs` only collects facts. Every pass/fail decision lives in
`verdict()` here, so a crashed probe, a missing width or unparsable output is a
failed measurement (the page keeps its static `unverified_external_css`), never a
pass. Eligible issue classes are deliberately narrow: a page with an unresolved or
remote stylesheet, css_import, malformed CSS or inline dynamic visibility is NOT
measured at all — it simply fails, as before.
"""

import json
import re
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
# A selector suffix must look like a selector, never like a smuggled extra issue
# (e.g. `.a{};css_import`). Conservative whitelist of selector characters.
SELECTOR_CHARS = re.compile(r"^[A-Za-z0-9_.#\-\[\]=\"'*:>()~+,\s]+$")
SMUGGLE_TOKENS = ('css_import', 'unresolved_stylesheet', 'malformed_css', 'dynamic_inline_visibility', 'remote_stylesheet')

# Every measured width must carry these fields with the right type; a missing
# key is a failed measurement, never an assumed-empty list or zero count.
REQUIRED_WIDTH_INTS = ('width', 'observed_width', 'text_nodes', 'visible_text_nodes', 'hidden_count', 'chrome_hidden')
REQUIRED_WIDTH_LISTS = ('failed_responses', 'failed_requests', 'remote_requests', 'sheets_unloaded',
                        'console_errors', 'page_errors')
# The audited text scope mirrors the static gate; an unknown or missing scope is
# a failed measurement, never an assumed whole-document pass.
TEXT_SCOPES = ('article', 'main', 'document')


def _eligible_issue(issue):
    if issue in ELIGIBLE_EXACT:
        return True
    text = str(issue)
    if not text.startswith(ELIGIBLE_PREFIX):
        return False
    suffix = text[len(ELIGIBLE_PREFIX):]
    if not suffix or not SELECTOR_CHARS.match(suffix):
        return False
    lowered = suffix.lower()
    if any(token in lowered for token in SMUGGLE_TOKENS):
        return False
    if any(ch in suffix for ch in '{};\n\r'):
        return False
    return True


def eligible(visibility, issues):
    """True only when the static pass failed on generic stylesheet issues alone."""
    if visibility != 'unverified_external_css':
        return False
    issues = list(issues or [])
    if not issues:
        return False
    return all(_eligible_issue(issue) for issue in issues)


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

    `route` binds the facts to the route they must describe: an unbound verdict
    (route is None), a fact set measured on another route, or a route that was
    never recorded is a failed measurement.
    """
    reasons = []
    if not isinstance(facts, dict):
        return False, ['missing_measurement']
    measured = facts.get('widths')
    if not isinstance(measured, dict):
        return False, ['missing_measurement']
    if not route:
        reasons.append('route_binding_missing')
    elif facts.get('route') != route:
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
        if route and item.get('route') != route:
            reasons.append('width_route_mismatch:%s:%s' % (width, str(item.get('route'))[:80]))
        if item.get('error'):
            reasons.append('width_error:%s:%s' % (width, str(item['error'])[:160]))
        if not isinstance(item.get('navigated_away'), bool):
            reasons.append('missing_field:%s:navigated_away' % width)
        if item.get('navigated_away'):
            reasons.append('navigated_away:%s' % width)
        if not isinstance(item.get('final_url'), str) or not item.get('final_url'):
            reasons.append('missing_field:%s:final_url' % width)
        missing_fields = False
        if 'missing_field:%s:navigated_away' % width in reasons or 'missing_field:%s:final_url' % width in reasons:
            missing_fields = True
        for key in REQUIRED_WIDTH_INTS:
            value = item.get(key)
            if isinstance(value, bool) or not isinstance(value, int) or value < 0:
                reasons.append('missing_field:%s:%s' % (width, key))
                missing_fields = True
        for key in REQUIRED_WIDTH_LISTS:
            if not isinstance(item.get(key), list):
                reasons.append('missing_field:%s:%s' % (width, key))
                missing_fields = True
        if item.get('text_scope') not in TEXT_SCOPES:
            reasons.append('missing_field:%s:text_scope' % width)
            missing_fields = True
        for failed in item.get('failed_responses') if isinstance(item.get('failed_responses'), list) else []:
            if not isinstance(failed, dict):
                reasons.append('malformed_field:%s:failed_responses' % width)
                continue
            reasons.append('failed_resource:%s:%s:%s' % (width, failed.get('status'), failed.get('url')))
        for failed in item.get('failed_requests') if isinstance(item.get('failed_requests'), list) else []:
            if not isinstance(failed, dict):
                reasons.append('malformed_field:%s:failed_requests' % width)
                continue
            reasons.append('failed_request:%s:%s' % (width, failed.get('url')))
        for url in item.get('remote_requests') if isinstance(item.get('remote_requests'), list) else []:
            reasons.append('remote_request:%s:%s' % (width, url))
        for href in item.get('sheets_unloaded') if isinstance(item.get('sheets_unloaded'), list) else []:
            reasons.append('unloaded_stylesheet:%s:%s' % (width, href))
        for message in item.get('console_errors') if isinstance(item.get('console_errors'), list) else []:
            reasons.append('console_error:%s:%s' % (width, str(message)[:120]))
        for message in item.get('page_errors') if isinstance(item.get('page_errors'), list) else []:
            reasons.append('page_error:%s:%s' % (width, str(message)[:120]))
        if not missing_fields:
            if item['observed_width'] != width:
                reasons.append('observed_width_mismatch:%s:%s' % (width, item['observed_width']))
            if item['text_nodes'] == 0:
                reasons.append('no_text_measured:%s' % width)
            if item['visible_text_nodes'] == 0:
                reasons.append('no_visible_text:%s' % width)
            if item['hidden_count']:
                samples = item.get('hidden_samples')
                sample = samples[0] if isinstance(samples, list) and samples and isinstance(samples[0], dict) else {}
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
