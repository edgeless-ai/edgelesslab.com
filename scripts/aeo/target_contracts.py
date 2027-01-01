"""Source-backed non-article contracts; no rendered-page kind inference or route allowlist.

The approved producer tree is the inventory-kind boundary, not mutable HEAD.
Static public redirect documents are producers in their own right. Neither a
dirty export nor a new commit can turn an Article into an exempt kind: advancing
the reviewed producer tree is an explicit inventory-kind contract change.
Unknown terminal kinds deliberately retain the strict Article contract.
"""
from pathlib import Path
import os
import re
import subprocess
from urllib.parse import urlsplit

ORIGIN = 'https://edgelesslab.com'
# Decisions A/B approved the producers in this candidate. This is a whole-tree
# manifest revision, not a route/slug allowlist. New kinds require reviewed change.
REVIEWED_PRODUCER_TREE = 'f0d7b08b65c97c87123504b5ddd420083a56a125'
ARTICLE_ONLY = ('schema_identity', 'answer_block', 'numbered_sentence',
                'article_modified', 'published_matches_source', 'llms_listed')


def destination(value, absolute=False):
    """Accept only unambiguous same-origin, unencoded static export routes."""
    if (not isinstance(value, str) or not value or re.search(r'[\s\\%?#]', value)
            or any(ord(c) < 33 or ord(c) == 127 for c in value)):
        raise ValueError('ambiguous destination')
    p = urlsplit(value)
    if p.scheme or p.netloc:
        if p.scheme != 'https' or p.netloc != 'edgelesslab.com':
            raise ValueError('external destination')
    elif absolute or not value.startswith('/') or value.startswith('//'):
        raise ValueError('expected absolute canonical or root-relative destination')
    if not re.fullmatch(r'/(?:[A-Za-z0-9_-]+/)*[A-Za-z0-9_.-]*/*', p.path):
        raise ValueError('invalid destination path')
    if any(x in {'.', '..'} for x in p.path.split('/')) or '//' in p.path:
        raise ValueError('traversal or ambiguous separator')
    return p.path.rstrip('/') or '/'


def export_file(route, root):
    destination(route)
    root = Path(root).resolve()
    candidate = root / route.lstrip('/')
    if not route.endswith('.html'):
        candidate = candidate / 'index.html'
    candidate = candidate.resolve()
    candidate.relative_to(root)
    if not candidate.is_file():
        raise ValueError('missing terminal export file')
    return candidate


def target_route(target, export_root):
    if str(target).startswith(('https://', 'http://')):
        return destination(str(target), absolute=True)
    if export_root is None:
        return None
    relative = Path(target).resolve().relative_to(Path(export_root).resolve()).as_posix()
    return destination('/' + relative.removesuffix('index.html').rstrip('/'))


def git(repo, *args):
    env = os.environ.copy()
    for key in ('GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_COMMON_DIR'):
        env.pop(key, None)
    env['GIT_LITERAL_PATHSPECS'] = '1'
    try:
        run = subprocess.run(['git', '-C', str(repo), *args], capture_output=True,
                             text=True, env=env, timeout=30)
    except (OSError, subprocess.TimeoutExpired) as exc:
        raise ValueError('tracked producer Git unavailable') from exc
    if run.returncode:
        raise ValueError('tracked producer unavailable')
    return run.stdout


def committed(repo, path, revision='HEAD'):
    """Only regular committed producers; never follow a source symlink."""
    entry = git(repo, 'ls-tree', revision, '--', path)
    if not entry.startswith('100644 ') and not entry.startswith('100755 '):
        raise ValueError('producer not a tracked regular file')
    return git(repo, 'show', revision + ':' + path)


def reviewed_producer(repo, path):
    """Refuse producer drift until the manifest is reviewed and advanced."""
    approved = committed(repo, path, REVIEWED_PRODUCER_TREE)
    if committed(repo, path) != approved:
        raise ValueError('producer differs from reviewed inventory-kind manifest')
    current = Path(repo) / path
    current.resolve().relative_to(Path(repo).resolve())
    if current.is_symlink() or not current.is_file() or current.read_text() != approved:
        raise ValueError('working producer differs from reviewed inventory-kind manifest')
    return approved


def classify(route, repo, parse, walk):
    result = {'kind': 'article', 'route': route, 'source': None}
    if not route:
        return result
    # Dedicated app routes outrank public files, just as the actual router does.
    source = 'src/app' + (route if route != '/' else '') + '/page.tsx'
    try:
        text = reviewed_producer(repo, source)
    except ValueError:
        text = None
        # A new/changed dedicated Article still outranks an older public alias.
        try:
            committed(repo, source)
            return {**result, 'source': source, 'classification_error': 'unreviewed dedicated producer'}
        except ValueError:
            if (Path(repo) / source).exists():
                return {**result, 'source': source, 'classification_error': 'unreviewed working producer'}
    if text is not None:
        if re.search(r'[\"\']@type[\"\']\s*:\s*[\"\']CollectionPage[\"\']', text):
            # A dedicated producer must actually declare an ItemList, not merely
            # mention CollectionPage in prose. Reject mixed Article declarations.
            if (re.search(r'[\"\']@type[\"\']\s*:\s*[\"\']ItemList[\"\']', text)
                    and not re.search(r'[\"\'](?:Article|BlogPosting)[\"\']', text)):
                return {'kind': 'collection', 'route': route, 'source': source, 'producer_tree': REVIEWED_PRODUCER_TREE,
                        'source_text': text}
        return {**result, 'source': source}
    source = 'public' + (route if route != '/' else '')
    if not route.endswith('.html'):
        source += '/index.html'
    try:
        text = reviewed_producer(repo, source)
        parser = parse(); parser.feed(text)
        refreshes = [n for n in walk(parser.root) if n.tag == 'meta' and n.attrs.get('http-equiv', '').lower() == 'refresh']
        if refreshes:
            return {'kind': 'redirect_alias', 'route': route, 'source': source, 'producer_tree': REVIEWED_PRODUCER_TREE,
                    'source_text': text}
    except ValueError:
        pass
    return result


def alias_destination(parser, walk, visible, hidden):
    ns = list(walk(parser.root))
    if any(n.tag == 'base' for n in ns) or getattr(parser, 'duplicate_attributes', False):
        raise ValueError('base or duplicate attributes')
    robots = [n for n in ns if n.tag == 'meta' and n.attrs.get('name', '').lower() in {'robots', 'googlebot', 'bingbot'}]
    if len(robots) != 1 or robots[0].attrs.get('name', '').lower() != 'robots':
        raise ValueError('missing/conflicting robots declarations')
    directives = [x.strip().lower() for x in robots[0].attrs.get('content', '').split(',')]
    if directives not in (['noindex'], ['noindex', 'follow']):
        raise ValueError('invalid robots directives')
    cs = [n for n in ns if n.tag == 'link' and 'canonical' in n.attrs.get('rel', '').lower().split()]
    rs = [n for n in ns if n.tag == 'meta' and n.attrs.get('http-equiv', '').lower() == 'refresh']
    links = [n for n in ns if n.tag == 'a']
    if len(cs) != 1 or len(rs) != 1 or len(links) != 1:
        raise ValueError('missing/conflicting canonical refresh or fallback')
    if any(n.parent is None or n.parent.tag != 'head' for n in (*robots, *cs, *rs)):
        raise ValueError('redirect declarations must be in head')
    canonical = destination(cs[0].attrs.get('href'), absolute=True)
    refresh = re.fullmatch(r'0\s*;\s*url\s*=\s*([^\s]+)', rs[0].attrs.get('content', ''), re.I)
    a = links[0]
    def label(node):
        if not visible(node, hidden):
            return ''
        return ''.join(label(c) if hasattr(c, 'tag') else c for c in node.children)
    ancestor = a
    while ancestor is not None:
        if 'inert' in ancestor.attrs or ancestor.attrs.get('aria-disabled') == 'true':
            raise ValueError('inaccessible fallback ancestor')
        ancestor = ancestor.parent
    if (not refresh or not visible(a, hidden) or not label(a).strip()
            or a.attrs.get('tabindex', '0') != '0'
            or 'download' in a.attrs or any(k.startswith('on') for k in a.attrs)
            or a.attrs.get('target', '_self') != '_self'):
        raise ValueError('invalid refresh or inaccessible fallback')
    if destination(refresh[1]) != canonical or destination(a.attrs.get('href')) != canonical:
        raise ValueError('conflicting destinations')
    # The existing static producer includes location.replace; if present it must
    # be the sole executable script and agree, never provide a second redirect.
    scripts = [n for n in ns if n.tag == 'script']
    if scripts:
        if len(scripts) != 1 or scripts[0].attrs:
            raise ValueError('unsupported redirect script')
        match = re.fullmatch(r"location\.replace\((['\"])([^'\"]+)\1\);?", scripts[0].text())
        if not match or destination(match[2]) != canonical:
            raise ValueError('conflicting redirect script')
    return canonical


def collection_date(contract, repo):
    source = contract['source']
    log = git(repo, 'log', '-1', '--format=%H%n%cI', '--', source).splitlines()
    if len(log) != 2 or git(repo, 'rev-parse', '--is-shallow-repository').strip() != 'false':
        raise ValueError('unresolved collection history')
    return {'dateModified': log[1], 'source': source,
            'git': {'commit': log[0], 'committed_at': log[1], 'tracked': True},
            'source_evidence': {'kind': 'dedicated-collection-route', 'modified_from': 'git'}}


def collection_destinations(contract):
    """Bounded adapter for literal slug records rendered through a mapped Link.

    Unknown/computed producers fail closed instead of trusting export schema.
    """
    text = contract['source_text']
    templates = re.findall(r'href=\{`(/[^`]*\$\{\w+\.slug\}[^`]*)`\}', text)
    slugs = re.findall(r'\bslug:\s*[\"\']([a-z0-9-]+)[\"\']', text)
    if len(templates) != 1 or not slugs or len(slugs) != len(set(slugs)):
        raise ValueError('unsupported collection list producer')
    return [destination(re.sub(r'\$\{\w+\.slug\}', slug, templates[0])) for slug in slugs]


def accounting(rows):
    kinds = {}
    for row in rows:
        kind = row.get('kind', 'unknown')
        group = kinds.setdefault(kind, {'targets': 0, 'applicable': 0, 'not_applicable': 0, 'failed': 0})
        group['targets'] += 1
        for value in row.get('checks', {}).values():
            group['not_applicable' if value is None else 'applicable'] += 1
            group['failed'] += value is False
    return kinds
