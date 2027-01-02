"""Pinned, structural-only publication policy. No model result authorizes publication.

Snapshots use the citation parser lazily (cite_test may import this module). Shared
chrome is retained separately, not discarded: any shared semantic change blocks
publication even when a page's own content is unchanged. This is an offline HTML
comparison, not proof of a browser render or a real production build.
"""
import hashlib
import importlib
import json
import os
from pathlib import Path
import re
import subprocess

BASE_COMMIT = '71947e0121f1828ab666f051c3e288d49f0ee340'
BASELINE_RELATIVE_PATH = 'scripts/aeo/structural-baseline.json'
REFERENCE_SHA256 = '9b5eb169902c299dcf686b596a2478a2ced5dcafd85a16316477c2224c7485cb'


def _cite():
    return importlib.import_module('cite_test')


def _space(value):
    return ' '.join(value.split())


def semantic_snapshot(raw, target, export_root):
    """Return deterministic JSON data; read/parse failures raise, never equal a page.

    Ignore executable hydration bundles and stylesheet filenames, but evaluate CSS
    visibility with the same parser/evaluator as the structural gate. Preserve all
    prose (including hidden prose), heading order, metadata, dates, destinations,
    media and accessibility text. Article-local headers/footers are page content.
    """
    if not isinstance(raw, str):
        raise ValueError('snapshot requires decoded HTML')
    cite = _cite()
    parser = cite.Parser()
    parser.feed(raw)
    parser.close()
    elements = list(cite.nodes(parser.root))
    canonical = [n.attrs.get('href', '') for n in elements
                 if n.tag == 'link' and 'canonical' in n.attrs.get('rel', '').split()]
    hidden, visibility, issues = cite.evaluate_visibility(
        elements, canonical[0] if canonical else '', target, export_root)
    if any(issue.startswith('unresolved_stylesheet:') for issue in issues):
        raise ValueError('snapshot stylesheet unreadable or unresolved')

    def shared_root(n):
        # Only site chrome outside article/main is shared; never drop article headers.
        chain = []
        while n is not None:
            chain.append(n)
            n = n.parent
        if any(x.tag in {'article', 'main'} for x in chain):
            return None
        return next((x for x in reversed(chain) if x.tag in {'header', 'footer', 'nav'}), None)

    def text(n, visible_only, owner):
        if n.tag in {'head', 'script', 'style', 'template', 'noscript'}:
            return ''
        if shared_root(n) is not owner:
            return ''
        if visible_only:
            p = n
            while p is not None:
                style = re.sub(r'\s+', '', p.attrs.get('style', '').lower())
                if (id(p) in hidden or 'hidden' in p.attrs or
                        p.attrs.get('aria-hidden', '').lower() == 'true' or
                        'display:none' in style or 'visibility:hidden' in style):
                    return ''
                p = p.parent
        return _space(' '.join(text(c, visible_only, owner) if isinstance(c, cite.Node)
                               else c for c in n.children))

    def asset(value):
        # Normalize only explicit content hashes in asset filenames, never page URLs,
        # query strings, descriptive basenames, or JSON-LD/metadata destinations.
        if not isinstance(value, str):
            return value
        return re.sub(r'(?<=[./_-])[a-fA-F0-9]{8,}(?=\.[A-Za-z0-9]+(?:[?#\s,]|$))', '<hash>', value)

    def region(owner):
        scoped = [n for n in elements if shared_root(n) is owner]
        root = owner if owner is not None else parser.root
        def in_svg(n):
            while n is not None:
                if n.tag == 'svg':
                    return True
                n = n.parent
            return False
        return {
            'text': text(root, True, owner),
            'all_text': text(root, False, owner),
            'headings': [[n.tag, text(n, True, owner), text(n, False, owner)]
                         for n in scoped if re.fullmatch(r'h[1-6]', n.tag)],
            'links': [[n.tag, {k: v for k, v in sorted(n.attrs.items())
                               if k in {'href', 'rel', 'target', 'download', 'hreflang', 'type', 'title', 'aria-label'}},
                       text(n, True, owner), text(n, False, owner)]
                      for n in scoped if n.tag in {'a', 'area'}],
            'dates': [dict(sorted(n.attrs.items())) | {'text': text(n, False, owner)}
                      for n in scoped if n.tag == 'time'],
            'media': [[n.tag, {k: asset(v) if k in {'src', 'srcset', 'poster', 'data', 'href'} else v
                               for k, v in sorted(n.attrs.items())
                               if in_svg(n) or k in {'src', 'srcset', 'alt', 'title', 'aria-label', 'poster', 'data', 'href'}}]
                      for n in scoped if in_svg(n) or n.tag in {'img', 'video', 'audio', 'source', 'iframe', 'object'}],
            'accessibility': [[n.tag, {k: v for k, v in sorted(n.attrs.items())
                                      if k in {'role', 'aria-label', 'aria-labelledby', 'alt'}}]
                              for n in scoped if any(k in n.attrs for k in ('role', 'aria-label', 'aria-labelledby', 'alt'))],
        }

    schemas = []
    for n in elements:
        if n.tag == 'script' and n.attrs.get('type', '').lower() == 'application/ld+json':
            # Invalid schema is still meaningful content; don't silently drop it.
            try:
                schemas.append(json.loads(n.text(), parse_constant=_invalid_constant))
            except (ValueError, TypeError):
                schemas.append({'invalid_json': n.text()})
    shared = []
    for n in elements:
        if shared_root(n) is n:
            shared.append({'tag': n.tag, **region(n)})
    return {
        'version': 1,
        **region(None),
        'title': [n.text() for n in elements if n.tag == 'title'],
        'canonical': canonical,
        'jsonld': schemas,
        'metadata': [dict(sorted(n.attrs.items())) for n in elements if n.tag == 'meta'],
        'document_links': [{k: asset(v) if k == 'href' and
                           set(n.attrs.get('rel', '').split()) & {'icon', 'apple-touch-icon'} else v
                           for k, v in sorted(n.attrs.items())} for n in elements if n.tag == 'link'
                           and not set(n.attrs.get('rel', '').split()) &
                           {'stylesheet', 'preload', 'modulepreload', 'prefetch'}],
        'visibility': {'status': visibility, 'issues': sorted(issues)},
        'duplicate_attributes': parser.duplicate_attributes,
        'shared': shared,
    }


def _invalid_constant(value):
    raise ValueError('non-finite JSON value: ' + value)


def _unique_object(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError('duplicate JSON key: ' + key)
        result[key] = value
    return result


def _decode(raw):
    return json.loads(raw, object_pairs_hook=_unique_object, parse_constant=_invalid_constant)


def _excluded(check):
    return check == 'terminal_verified' or check == 'model' or check.startswith('model_')


def failed_checks(row):
    """Return sorted exact structural names, recursively prefixed with terminal.

    None is the gate's explicit not-applicable value. Malformed/missing evidence
    and row errors are failures; model timeout/quote/status is never structural.
    """
    def collect(value, prefix='', seen=None):
        seen = set() if seen is None else seen
        if not isinstance(value, dict) or id(value) in seen:
            return {prefix + 'row_error'}
        seen.add(id(value))
        failures = set()
        checks = value.get('checks')
        if not isinstance(checks, dict) or not checks:
            failures.add(prefix + 'checks')
        else:
            for name, passed in checks.items():
                if not isinstance(name, str) or not name:
                    failures.add(prefix + 'checks')
                elif not _excluded(name) and passed is not True and passed is not None:
                    failures.add(prefix + name)
        for field in value:
            # Date resolution diagnostics explain the content_date_resolved check;
            # they are not an additional un-baselinable runtime exception.
            if field == 'date_error' and checks and checks.get('content_date_resolved') is False:
                continue
            if (isinstance(field, str) and not _excluded(field) and
                    (field == 'error' or field.endswith('_error')) and value[field]):
                failures.add(prefix + field)
        terminal = value.get('terminal')
        if terminal is not None:
            failures.update(collect(terminal, prefix + 'terminal.', seen))
        elif value.get('kind') == 'redirect_alias':
            failures.add(prefix + 'terminal_missing')
        if value.get('structural_pass') is False and not failures:
            failures.add(prefix + 'structural_pass')
        return failures
    return sorted(collect(row))


def _route(route):
    contracts = importlib.import_module('target_contracts')
    if not isinstance(route, str) or contracts.destination(route) != route:
        raise ValueError('noncanonical route: ' + repr(route))
    return route


def _names(values):
    if not isinstance(values, list) or len(values) != len(set(str(v) for v in values)):
        raise ValueError('checks/failures must be a unique list')
    for value in values:
        if (not isinstance(value, str) or not re.fullmatch(r'(?:terminal\.)*[A-Za-z][A-Za-z0-9_]*', value)
                or _excluded(value.split('.')[-1])):
            raise ValueError('invalid structural check name: ' + repr(value))
    return set(values)


def _header(document, keys):
    if (not isinstance(document, dict) or set(document) != keys or
            type(document.get('version')) is not int or document['version'] != 1 or
            document.get('base_commit') != BASE_COMMIT):
        raise ValueError('invalid schema/version/base_commit')


def _reference(document):
    keys = {'version', 'base_commit', 'pages'}
    if isinstance(document, dict) and 'shared' in document:
        keys.add('shared')
    _header(document, keys)
    pages = document['pages']
    if not isinstance(pages, dict) or not pages:
        raise ValueError('reference pages must be nonempty')
    for route, page in pages.items():
        _route(route)
        if not isinstance(page, dict) or set(page) != {'snapshot', 'failures'}:
            raise ValueError('invalid reference page')
        snapshot = page['snapshot']
        region_keys = {'text', 'all_text', 'headings', 'links', 'dates', 'media', 'accessibility'}
        snapshot_keys = region_keys | {'version', 'title', 'canonical', 'jsonld', 'metadata',
                                      'document_links', 'visibility', 'duplicate_attributes', 'shared'}
        if (not isinstance(snapshot, dict) or set(snapshot) != snapshot_keys or
                type(snapshot.get('version')) is not int or snapshot['version'] != 1 or
                type(snapshot.get('duplicate_attributes')) is not bool or
                not all(isinstance(snapshot[key], str) for key in ('text', 'all_text')) or
                not all(isinstance(snapshot[key], list) for key in snapshot_keys -
                        {'version', 'text', 'all_text', 'visibility', 'duplicate_attributes'}) or
                not isinstance(snapshot['visibility'], dict) or
                set(snapshot['visibility']) != {'status', 'issues'} or
                not isinstance(snapshot['visibility']['status'], str) or
                not isinstance(snapshot['visibility']['issues'], list)):
            raise ValueError('invalid reference snapshot')
        for shared in snapshot['shared']:
            if (not isinstance(shared, dict) or set(shared) != region_keys | {'tag'} or
                    shared['tag'] not in {'header', 'footer', 'nav'} or
                    not all(isinstance(shared[key], str) for key in ('text', 'all_text')) or
                    not all(isinstance(shared[key], list) for key in region_keys - {'text', 'all_text'})):
                raise ValueError('invalid shared snapshot')
        _names(page['failures'])
    if 'shared' in document:
        if not isinstance(document['shared'], dict):
            raise ValueError('shared must map routes to shared snapshots')
        for route, shared in document['shared'].items():
            if route not in pages or shared != pages[route]['snapshot']['shared']:
                raise ValueError('shared reference disagrees with page snapshot')
    return document


def _baseline(document, reference):
    _header(document, {'version', 'base_commit', 'entries'})
    if not isinstance(document['entries'], list):
        raise ValueError('baseline entries must be a list')
    entries = {}
    for entry in document['entries']:
        if not isinstance(entry, dict) or set(entry) != {'page', 'checks', 'reason'}:
            raise ValueError('invalid baseline entry')
        route = _route(entry['page'])
        if route in entries or route not in reference['pages']:
            raise ValueError('duplicate/unknown baseline page: ' + route)
        reason = entry['reason']
        if not isinstance(reason, str) or not reason.strip() or '\n' in reason or '\r' in reason:
            raise ValueError('baseline reason must be one nonempty line')
        checks = _names(entry['checks'])
        if not checks or not checks <= set(reference['pages'][route]['failures']):
            raise ValueError('baseline checks exceed reference failures: ' + route)
        entries[route] = checks
    return entries


def _git(repo, *args):
    env = {k: v for k, v in os.environ.items()
           if k not in {'GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_COMMON_DIR'}}
    run = subprocess.run(['git', '-C', str(repo), *args], capture_output=True,
                         text=True, timeout=30, env=env)
    if run.returncode:
        raise ValueError('Git policy lookup failed: ' + run.stderr.strip())
    return run.stdout


def load_policy(reference_path, baseline_path, repo):
    """Validate or raise ValueError; return a policy consumed by apply_policy.

    The reference hash is pinned in source. The baseline must exist, name only
    reference failures, and shrink against the committed HEAD baseline if present.
    Git lookup failures (including unavailable HEAD) are not an absent baseline.
    """
    try:
        raw = Path(reference_path).read_bytes()
        if hashlib.sha256(raw).hexdigest() != REFERENCE_SHA256:
            raise ValueError('reference SHA256 mismatch (or pin not generated)')
        reference = _reference(_decode(raw))
        logical_baseline = Path(os.path.abspath(baseline_path))
        baseline_path = logical_baseline.resolve(strict=True)
        if logical_baseline.is_symlink():
            raise ValueError('baseline must not traverse symlinks')
        allowances = _baseline(_decode(baseline_path.read_bytes()), reference)
        root = Path(_git(repo, 'rev-parse', '--show-toplevel').strip()).resolve()
        # Permit platform aliases above the checkout (e.g. /var -> /private/var),
        # but never resolve a symlink *inside* it before choosing the HEAD path.
        logical_root = next((p for p in logical_baseline.parents if p.resolve() == root), None)
        if logical_root is None:
            raise ValueError('baseline is outside repository')
        relative_path = logical_baseline.relative_to(logical_root)
        if (root / relative_path).resolve() != root / relative_path:
            raise ValueError('baseline must not traverse symlinks')
        relative = relative_path.as_posix()
        if relative != BASELINE_RELATIVE_PATH:
            raise ValueError('baseline must use the canonical policy path')
        _git(repo, 'rev-parse', '--verify', 'HEAD')
        if _git(repo, 'rev-parse', '--is-shallow-repository').strip() != 'false':
            raise ValueError('complete baseline history required')
        # Compare both working changes and a committed candidate against its
        # predecessor. Comparing HEAD alone would let a widening self-authorize
        # merely by being committed before CI runs.
        # Walk every baseline-changing ancestor, not just HEAD's parent: adding
        # an unrelated commit must not launder an unreviewed expansion. Full
        # history also retains merged side-branch shrink decisions.
        revisions = list(dict.fromkeys(['HEAD', *_git(repo, 'log', '--full-history',
            '--format=%H', 'HEAD', '--', relative).splitlines()]))
        for revision in revisions:
            entry = _git(repo, 'ls-tree', revision, '--', relative).strip()
            if revision != 'HEAD' and not entry:
                raise ValueError('baseline was removed in policy history')
            if entry:
                if not entry.startswith(('100644 ', '100755 ')):
                    raise ValueError('committed baseline is not a regular file')
                previous = _baseline(_decode(_git(repo, 'show', revision + ':' + relative)), reference)
                for route, checks in allowances.items():
                    if not checks <= previous.get(route, set()):
                        raise ValueError('baseline widened against ' + revision + ': ' + route)
        return {'reference': reference, 'allowances': allowances, 'valid': True}
    except (OSError, UnicodeError, subprocess.SubprocessError, TypeError, KeyError) as exc:
        raise ValueError('invalid publication policy: ' + str(exc)) from exc


def apply_policy(rows, export_root, policy):
    """Mutate report rows without changing their structural/model evidence.

    baseline_allowed is the sorted subset of actual failures excused on an unchanged
    page. blocking_checks includes synthetic policy/snapshot/shared uncertainty.
    Return human-readable errors for every blocking row (empty means publishable).
    A changed terminal makes its alias changed too; alias allowances must explicitly
    name terminal.<check>, not merely terminal_structural.
    """
    errors = []
    valid = isinstance(policy, dict) and policy.get('valid') is True
    reference = policy.get('reference', {}).get('pages', {}) if valid else {}
    allowances = policy.get('allowances', {}) if valid else {}
    contracts = importlib.import_module('target_contracts')
    covered_routes = set()

    def compare(row, seen):
        extra = set()
        if not isinstance(row, dict) or id(row) in seen:
            return True, {'snapshot_error'}
        seen = seen | {id(row)}
        changed = True
        try:
            target = row['target']
            if str(target).startswith(('http://', 'https://')):
                raise ValueError('publication snapshots require local exports')
            route = contracts.target_route(target, export_root)
            _route(route)
            covered_routes.add(route)
            if row.get('source_identity') not in (None, route):
                raise ValueError('row source identity disagrees with target')
            candidate = semantic_snapshot(Path(target).read_text(encoding='utf-8'), target, export_root)
            old = reference.get(route)
            if old is not None:
                prior = old['snapshot']
                changed = ({k: v for k, v in candidate.items() if k != 'shared'} !=
                           {k: v for k, v in prior.items() if k != 'shared'})
                if candidate['shared'] != prior['shared']:
                    extra.add('shared_content_changed')
            else:
                # New pages still must use an approved shared-chrome snapshot.
                approved = [page['snapshot']['shared'] for page in reference.values()]
                if candidate['shared'] not in approved:
                    extra.add('shared_content_changed')
        except Exception as exc:
            # Parser/evaluator/I/O uncertainty cannot inherit a baseline allowance.
            extra.add('snapshot_error')
            errors.append('snapshot unavailable: ' + str(row.get('target')) + ': ' + str(exc))
        terminal = row.get('terminal')
        if terminal is not None:
            terminal_changed, terminal_extra = compare(terminal, seen)
            changed = changed or terminal_changed
            extra.update('terminal.' + check for check in terminal_extra)
        elif row.get('kind') == 'redirect_alias':
            changed = True
        return changed, extra

    seen_routes = set()
    for row in rows:
        if not isinstance(row, dict):
            errors.append('invalid publication row')
            continue
        changed, blocking = compare(row, set())
        failures = set(failed_checks(row))
        route = None
        try:
            route = contracts.target_route(row['target'], export_root)
            if route in seen_routes:
                blocking.add('duplicate_page')
            seen_routes.add(route)
        except (ValueError, KeyError, TypeError):
            blocking.add('row_error')
        if not valid:
            blocking.add('policy_error')
        allowed = set() if changed or not valid else failures & allowances.get(route, set())
        # Runtime errors are never an exception, even if recorded in the reference.
        allowed = {name for name in allowed if name.split('.')[-1] not in
                   {'error', 'checks', 'terminal_missing', 'structural_pass'}
                   and not name.endswith('_error')}
        blocking.update(failures - allowed)
        row.update(page_changed=changed, baseline_allowed=sorted(allowed),
                   blocking_checks=sorted(blocking), publication_pass=not blocking)
        if blocking:
            errors.append(str(route or row.get('target')) + ': ' + ', '.join(sorted(blocking)))
    if not rows:
        errors.append('publication inventory is empty')
    missing = set(reference) - covered_routes
    if missing:
        errors.append('reference inventory pages missing: ' + ', '.join(sorted(missing)))
    return errors
