#!/usr/bin/env python3
"""No-agent decay audit and observation ledger. Reports refresh candidates, never deletes."""
import argparse
from datetime import date, timedelta
import fcntl
import json
import math
import os
from pathlib import Path
import re
import subprocess
import tempfile
import time
from urllib.parse import urljoin, urlsplit, urlunsplit

from cite_test import Parser, iso_date, nodes, normalize_url, parse_page


def classify_status(code):
    """Legacy age-report classifier; the network audit folds uncertainty to unknown."""
    if code in {'404', '410'}:
        return 'dead'
    if code in {'401', '403', '429'}:
        return 'restricted'
    if code.isdigit() and 200 <= int(code) < 400:
        return 'ok'
    return 'error'


def curl_status(url):
    """One bounded GET probe. A transport failure is never proof a link is dead."""
    try:
        run = subprocess.run(['curl', '--silent', '--show-error', '--location', '--max-redirs', '3', '--max-time', '15', '--max-filesize', '2000000', '--proto', '=http,https', '--proto-redir', '=http,https', '--output', '/dev/null', '--write-out', '%{http_code}', '--', url], capture_output=True, text=True, timeout=20)
        code = run.stdout.strip()
        status = classify_status(code) if run.returncode == 0 else 'error'
        return {'url': url, 'http_status': code,
                'status': status if status in {'ok', 'dead'} else 'unknown',
                'reason': f'http_{code}' if run.returncode == 0 else f'curl_exit_{run.returncode}'}
    except (OSError, subprocess.SubprocessError) as exc:
        return {'url': url, 'http_status': None, 'status': 'unknown',
                'reason': type(exc).__name__}


def page_links(html, page_url):
    """All anchor destinations, independent of article age/schema/date validity.

    Drop fragments but preserve queries and trailing slashes (different resources).
    Host/scheme case is insignificant. Include internal links for the legacy
    age report; outbound_links selects the network audit inventory separately.
    """
    parser = Parser()
    parser.feed(html)
    links = set()
    for node in nodes(parser.root):
        if node.tag != 'a' or not node.attrs.get('href'):
            continue
        parts = urlsplit(urljoin(page_url, node.attrs['href']))
        if parts.scheme.lower() not in {'http', 'https'} or not parts.hostname:
            continue
        links.add(urlunsplit((parts.scheme.lower(), parts.netloc.lower(), parts.path, parts.query, '')))
    return sorted(links)


def outbound_links(html, page_url):
    internal = {'edgelesslab.com', 'www.edgelesslab.com', urlsplit(page_url).hostname}
    return [url for url in page_links(html, page_url) if urlsplit(url).hostname not in internal]


def _validate_limits(max_links, min_delay, per_host_budget):
    if (type(max_links) is not int or max_links < 0 or
            type(per_host_budget) is not int or per_host_budget < 0 or
            not math.isfinite(min_delay) or min_delay < 0):
        raise ValueError('require nonnegative integer link/host budgets and finite nonnegative min-delay')


def _checkpoint(path, state):
    """Replace one complete snapshot, durable before returning. Caller holds lock.

    The temp must be on the destination filesystem for atomic replace. Fsync both
    the file and its parent directory so a killed process cannot truncate state.
    """
    fd, name = tempfile.mkstemp(prefix=f'.{path.name}.', suffix='.tmp', dir=path.parent)
    try:
        with os.fdopen(fd, 'w') as output:
            json.dump(state, output, indent=2, sort_keys=True)
            output.write('\n')
            output.flush()
            os.fsync(output.fileno())
        os.replace(name, path)
        directory = os.open(path.parent, os.O_RDONLY)
        try:
            os.fsync(directory)
        finally:
            os.close(directory)
    finally:
        if os.path.exists(name):
            os.unlink(name)


def _load_link_state(path):
    if not path.exists():
        return {'version': 1, 'inventory': [], 'results': {}}
    try:
        state = json.loads(path.read_text())
        if not isinstance(state, dict) or state.get('version') != 1 or not isinstance(state.get('results'), dict):
            raise ValueError('unsupported link audit state')
        for url, row in state['results'].items():
            if (not isinstance(row, dict) or row.get('url') != url or
                    row.get('network_checked') is not True or
                    row.get('status') not in {'ok', 'dead', 'unknown'} or
                    (row['status'] == 'dead' and row.get('http_status') not in {'404', '410'}) or
                    (row['status'] == 'ok' and classify_status(str(row.get('http_status') or '')) != 'ok')):
                raise ValueError('invalid completed link audit result')
        return state
    except (ValueError, TypeError) as exc:
        raise ValueError(f'invalid link audit state {path}: {exc}') from exc


def _link_summary(urls, results, deferred, checked_this_run, resumed, **limits):
    rows = [results[url] if url in results else {
        'url': url, 'http_status': None, 'status': 'unknown',
        'network_checked': False, 'reason': deferred[url],
    } for url in urls]
    completed = sum(row['network_checked'] for row in rows)
    pending = len(rows) - completed
    network_unknown = sum(row['network_checked'] and row['status'] == 'unknown' for row in rows)
    return {
        'inventory': len(urls), 'pending': pending, 'completed': completed,
        'ok': sum(row['status'] == 'ok' for row in rows),
        'dead': sum(row['status'] == 'dead' for row in rows),
        'unknown': pending + network_unknown,
        'network_checked': completed, 'network_checked_this_run': checked_this_run,
        'network_unknown': network_unknown,
        'budget_unknown': sum(reason in {'max_links', 'per_host_budget'} for reason in deferred.values()),
        'host_budget_unknown': sum(reason == 'per_host_budget' for reason in deferred.values()),
        'resumed': resumed, 'results': rows, **limits,
    }


def audit_links(urls, max_links=100, *, state_file=None, min_delay=0.25, per_host_budget=10):
    """Probe unique URLs with per-run budgets; resume finished unknowns too.

    state_file=None is an ephemeral audit for backwards-compatible library callers.
    The CLI always supplies a durable state path. Counts cover the current inventory
    only; removed URLs' observations remain cached if they later reappear. Budget
    deferrals are NEVER completed results and can run on the next invocation.
    Budgets/delay apply to URL probes; curl may follow up to three redirects.
    """
    _validate_limits(max_links, min_delay, per_host_budget)
    urls = sorted(set(urls))
    lock = None
    path = Path(state_file).resolve() if state_file is not None else None
    try:
        if path is not None:
            path.parent.mkdir(parents=True, exist_ok=True)
            # A separate stable inode is required: locking the replaced JSON
            # inode itself permits a second writer to lock the new snapshot.
            lock = path.with_name(path.name + '.lock').open('a')
            try:
                fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
            except BlockingIOError as exc:
                raise RuntimeError(f'link audit state is locked: {path}') from exc
        state = _load_link_state(path) if path is not None else {'version': 1, 'results': {}}
        state['inventory'] = urls
        results = state['results']
        resumed = sum(url in results for url in urls)
        if path is not None:
            _checkpoint(path, state)
        deferred, host_counts = {}, {}
        checked = 0
        last_start = None
        for url in urls:
            if url in results:
                continue
            host = urlsplit(url).hostname
            if checked >= max_links:
                deferred[url] = 'max_links'
                continue
            if host_counts.get(host, 0) >= per_host_budget:
                deferred[url] = 'per_host_budget'
                continue
            if last_start is not None:
                remaining = min_delay - (time.monotonic() - last_start)
                if remaining > 0:
                    time.sleep(remaining)
            last_start = time.monotonic()
            checked += 1
            host_counts[host] = host_counts.get(host, 0) + 1
            try:
                raw = curl_status(url)
                code = str(raw.get('http_status') or '')
                status = raw.get('status')
                # Do not promote uncertain/custom transport errors to dead.
                if (status not in {'ok', 'dead'} or
                        (status == 'dead' and code not in {'404', '410'}) or
                        (status == 'ok' and classify_status(code) != 'ok')):
                    status = 'unknown'
                row = {'url': url, 'http_status': code or None, 'status': status,
                       'network_checked': True, 'reason': str(raw.get('reason') or f'http_{code}')}
            except Exception as exc:
                # Transport/library failures are observations of uncertainty.
                # BaseException (interrupt/termination) must stop without marking
                # an unobserved URL complete; earlier snapshots remain resumable.
                row = {'url': url, 'http_status': None, 'status': 'unknown',
                       'network_checked': True, 'reason': type(exc).__name__}
            results[url] = row
            if path is not None:
                _checkpoint(path, state)
        return _link_summary(urls, results, deferred, checked, resumed,
                             max_links=max_links, min_delay=min_delay,
                             per_host_budget=per_host_budget,
                             state_file=str(path) if path is not None else None,
                             budget_unit='URL probes (each may follow up to 3 redirects)')
    finally:
        if lock is not None:
            lock.close()


def decay_report(root, as_of, check_links, max_links=100, *, state_file=None,
                 min_delay=0.25, per_host_budget=10):
    """Retain the >90-day report while auditing outbound links from ALL targets."""
    _validate_limits(max_links, min_delay, per_host_budget)
    posts, inventory = [], set()
    old_articles = 0
    errors = []
    for path in sorted(root.glob('*/index.html')):
        html = path.read_text()
        page = parse_page(html)
        # Inventory precedes age/date/schema filtering: a fresh/invalid article
        # still has outbound URLs which must not disappear from a link audit.
        links = outbound_links(html, page['url'])
        inventory.update(links)
        if not page['articles']:
            errors.append({'file': str(path), 'error': 'missing_article_schema'})
            continue
        article = page['articles'][0]
        try:
            content_date = iso_date(article.get('dateModified') or article['datePublished']).date()
            if content_date > date.today():
                raise ValueError('future content date')
        except (ValueError, KeyError, TypeError):
            errors.append({'file': str(path), 'error': 'invalid_content_date'})
            continue
        if (as_of - content_date).days <= 90:
            continue
        old_articles += 1
        versions = sorted(set(re.findall(r'\b[A-Za-z][A-Za-z0-9.+-]*\s+v?\d+\.\d+(?:\.\d+)?\b', page['text'])))
        posts.append({'url': page['url'], 'file': str(path), 'content_date': content_date.isoformat(), 'versions': versions, 'links': page_links(html, page['url'])})
    if check_links:
        audit = audit_links(inventory, max_links, state_file=state_file,
                            min_delay=min_delay, per_host_budget=per_host_budget)
    else:
        audit = _link_summary(sorted(inventory), {}, {url: 'disabled' for url in inventory}, 0, 0)
    cache = {row['url']: row for row in audit['results']}
    for post in posts:
        post['links'] = [cache[url] if check_links and url in cache else
                         {'url': url, 'status': 'not_checked'} for url in post['links']]
        post['refresh_candidate'] = bool(post['versions']) or any(row['status'] == 'dead' for row in post['links'])
    return {'as_of': as_of.isoformat(), 'basis': 'raw built HTML; age since dateModified (fallback datePublished); version mentions are heuristic', 'old_articles': old_articles, 'link_check_enabled': check_links, 'link_budget': max_links, 'incomplete_links': bool(audit['unknown']), 'link_audit': audit, 'errors': errors, 'posts': posts}


def append_probe(ledger, probes, observed_at, inventory):
    observed = date.fromisoformat(observed_at)
    if observed > date.today() or not probes or not inventory:
        raise ValueError('require non-future observation date, probes and explicit URL inventory')
    rows = []
    for probe in probes:
        if not isinstance(probe, dict) or not isinstance(probe.get('answer'), str) or not probe['answer'].strip() or probe['answer'].startswith('ERR ') or not isinstance(probe.get('urls'), list) or not all(isinstance(u, str) for u in probe['urls']) or not isinstance(probe.get('q'), str):
            raise ValueError('invalid/failed probe; cannot record as negative evidence')
        cited = {normalize_url(u) for u in probe['urls']}
        # Baseline probe.py stores only its first 15 URLs. Missing URLs in a
        # truncated/unrecorded capture are UNKNOWN, never negative evidence.
        count = probe.get('n_urls')
        complete = type(count) is int and count == len(probe['urls'])
        if probe.get('cited') is True and not any(urlsplit(u).hostname == 'edgelesslab.com' for u in probe['urls']):
            complete = False
        for url in sorted({normalize_url(u) for u in inventory}):
            if not url.startswith('https://edgelesslab.com/'):
                raise ValueError('inventory must contain canonical public article URLs')
            rows.append({'observed_at': observed_at, 'url': url, 'query': probe['q'], 'kind': probe.get('kind', 'unknown'), 'cited': True if url in cited else (False if complete else None), 'capture_complete': complete, 'scope': 'this probe only'})
    # Validate whole batch before touching ledger; lock concurrent appenders.
    ledger.parent.mkdir(parents=True, exist_ok=True)
    with ledger.open('a') as output:
        fcntl.flock(output, fcntl.LOCK_EX)
        output.write(''.join(json.dumps(row, sort_keys=True) + '\n' for row in rows))
        output.flush()
        fcntl.flock(output, fcntl.LOCK_UN)


def no_citation(ledger, inventory, as_of):
    if not ledger.exists():
        return []
    rows = [json.loads(line) for line in ledger.read_text().splitlines() if line.strip()]
    cutoff = as_of - timedelta(days=90)
    candidates = []
    for url in sorted({normalize_url(u) for u in inventory}):
        observations = [(date.fromisoformat(r['observed_at']), r['cited']) for r in rows if r['url'] == url and type(r.get('cited')) is bool and date.fromisoformat(r['observed_at']) <= as_of]
        if not observations:
            continue
        if min(d for d, _ in observations) <= cutoff and max(d for d, _ in observations) >= as_of - timedelta(days=7) and not any(cited for d, cited in observations if d >= cutoff):
            candidates.append(url)
    return candidates


def article_inventory(root):
    """Exclude redirect stubs and root/lab canonicals from the article ledger."""
    pages = [parse_page(p.read_text()) for p in sorted(root.glob('*/index.html'))]
    return sorted({normalize_url(p['url']) for p in pages if p['articles'] and p['url'].startswith('https://edgelesslab.com/blog/')})


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--root', type=Path, default=Path('out/blog'))
    parser.add_argument('--as-of', type=date.fromisoformat, default=date.today())
    parser.add_argument('--check-links', action='store_true', help='bounded network GETs via curl, default off')
    parser.add_argument('--max-links', type=int, default=100, help='maximum new URL probes per invocation (default 100)')
    parser.add_argument('--link-state', type=Path, default=Path('reports/aeo/link-audit-state.json'), help='durable URL checkpoint; reuse to resume, use a new path for a fresh audit')
    parser.add_argument('--min-delay', type=float, default=0.25, help='minimum seconds between URL probe starts (default 0.25)')
    parser.add_argument('--per-host-budget', type=int, default=10, help='maximum new URL probes per hostname per invocation (default 10)')
    parser.add_argument('--ledger', type=Path, default=Path('reports/aeo/citation-ledger.jsonl'))
    parser.add_argument('--ingest', type=Path, help='original probe.py probes.json (not model text)')
    parser.add_argument('--observed-at', type=date.fromisoformat, help='actual probe date, required with --ingest')
    parser.add_argument('--report', type=Path)
    args = parser.parse_args()
    if not args.root.is_dir():
        parser.error('require existing built blog root')
    try:
        _validate_limits(args.max_links, args.min_delay, args.per_host_budget)
    except ValueError as exc:
        parser.error(str(exc))
    path = args.report or Path(f'reports/aeo/decay-{args.as_of}.json')
    if path.resolve() in {
            args.link_state.resolve(), args.link_state.with_name(args.link_state.name + '.lock').resolve()}:
        parser.error('--report must not overwrite the link state or its lock')
    if args.as_of > date.today():
        parser.error('--as-of cannot be in the future')
    if args.ingest and not args.observed_at:
        parser.error('--ingest requires actual --observed-at date; never infer from current clock')
    inventory = article_inventory(args.root)
    if args.ingest:
        append_probe(args.ledger, json.loads(args.ingest.read_text()), args.observed_at.isoformat(), inventory)
    try:
        report = decay_report(args.root, args.as_of, args.check_links, args.max_links,
                              state_file=args.link_state, min_delay=args.min_delay,
                              per_host_budget=args.per_host_budget)
    except (OSError, ValueError, RuntimeError) as exc:
        parser.error(str(exc))
    report['no_citation_90d_candidates'] = no_citation(args.ledger, inventory, args.as_of)
    report['citation_scope'] = 'Only recorded probes, not proof of absence elsewhere; requires >=90 days of history and observation within 7 days. Merge/refresh review only, never delete.'
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(report, indent=2) + '\n')
    counts = {key: report['link_audit'][key] for key in (
        'inventory', 'pending', 'completed', 'ok', 'dead', 'unknown',
        'network_checked', 'network_checked_this_run', 'network_unknown', 'budget_unknown')}
    print(json.dumps({'report': str(path), 'old_articles': report['old_articles'], 'refresh_candidates': sum(p['refresh_candidate'] for p in report['posts']), 'no_citation_90d_candidates': len(report['no_citation_90d_candidates']), 'incomplete_links': report['incomplete_links'], 'link_audit': counts}))


if __name__ == '__main__':
    main()
