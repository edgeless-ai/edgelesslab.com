"""Validate the append-only excavation register and export real revision history.

Standard library only. No network access. See record/README.md for commands.
"""
import argparse
import datetime
import hashlib
import json
import pathlib
import re
import subprocess
from urllib.parse import urlsplit

FIELDS = ('lia_version id claim corpus cutoff latency_class sources inference alternatives contradictory_evidence novelty_check status validation limitations next_test date_added type title note').split()
STATUSES = {'candidate', 'corroborated', 'validated', 'rediscovered', 'rejected', 'unresolved'}
TYPES = {'example', 'counterfactual', 'submission', 'rediscovery', 'practice'}
# A practice example shows LIA being practised; it makes no §8 finding, so its status is empty.
PRACTICE = 'practice'
CLASSES = {'archival', 'relational', 'inferential', 'contextual', 'representational'}
ROOT = pathlib.Path(__file__).resolve().parents[1]


def validate_url(value):
    """Allow persistent HTTP(S) references, never active-content URLs."""
    if not isinstance(value, str) or any(c.isspace() or ord(c) < 32 for c in value):
        raise ValueError('Invalid source URL')
    parsed = urlsplit(value)
    if parsed.scheme not in {'https', 'http'} or not parsed.hostname or parsed.username or parsed.password:
        raise ValueError('Invalid source URL')
    return value


def validate_entries(entries, baseline=None):
    """Validate all §8 fields and prohibit rewriting any baseline entry."""
    if not isinstance(entries, list):
        raise ValueError('Entries must be an array')
    ids = set()
    for entry in entries:
        if not isinstance(entry, dict) or set(entry) != set(FIELDS):
            raise ValueError('Entry must contain exactly the §8 fields and index metadata')
        for key in FIELDS:
            if key in {'sources', 'alternatives', 'contradictory_evidence', 'limitations'}:
                if not isinstance(entry[key], list):
                    raise ValueError(key + ' must be an array')
            elif key == 'status' and entry['type'] == PRACTICE:
                if entry[key] != '':
                    raise ValueError('Practice examples carry no status')
            elif not isinstance(entry[key], str) or not entry[key].strip():
                raise ValueError(key + ' must be nonempty text')
        if not re.fullmatch(r'lia-[a-z0-9]+(?:-[a-z0-9]+)*', entry['id']) or entry['id'] in ids:
            raise ValueError('Invalid or duplicate ID')
        ids.add(entry['id'])
        if not re.fullmatch(r'\d+\.\d+(?:\.\d+)?', entry['lia_version']):
            raise ValueError('Invalid LIA version')
        if entry['type'] not in TYPES or (entry['type'] != PRACTICE and entry['status'] not in STATUSES):
            raise ValueError('Invalid status or type')
        if not set(entry['latency_class'].split(', ')) <= CLASSES:
            raise ValueError('Invalid latency class')
        datetime.date.fromisoformat(entry['date_added'])
        for key in ('alternatives', 'contradictory_evidence', 'limitations'):
            if any(not isinstance(item, str) or not item.strip() for item in entry[key]):
                raise ValueError(key + ' must contain nonempty text')
        if not entry['sources']:
            raise ValueError('At least one source is required')
        for source in entry['sources']:
            if not isinstance(source, dict) or set(source) != {'reference', 'evidence', 'available_at'}:
                raise ValueError('Invalid source fields')
            validate_url(source['reference'])
            if any(not isinstance(value, str) or not value.strip() for value in source.values()):
                raise ValueError('Source values must be nonempty text')
    if baseline is not None:
        validate_entries(baseline)
        # Prefix equality also protects historical order, not only membership.
        if entries[:len(baseline)] != baseline:
            raise ValueError('Append-only: existing entries cannot be modified, removed or reordered; append a new ID that supersedes the prior ID in note')
    return entries


def git(repo, *args):
    return subprocess.check_output(['git', '-C', str(repo), *args], text=True).strip()


def collect_revisions(repo_path, kind='public'):
    """Derive rows from content-changing commits, retaining commit/blob provenance.

    Public history includes all amendments to either manuscript. Site history uses
    first-parent published reader revisions, not unpublished feature-branch work.
    Commit subjects/authors are deliberately not republished as editorial prose.
    """
    paths = ['LIA.md', 'longform'] if kind == 'public' else ['public/lia/read', 'scripts/build-lia-longform.mjs', 'content/lia/lia-longform*.md']
    log = git(repo_path, 'log', '--first-parent', '--reverse', '--format=%H%x09%cs', '--', *paths)
    rows = []
    for line in log.splitlines():
        commit, date = line.split('\t')
        files = git(repo_path, 'diff-tree', '--root', '--no-commit-id', '--name-only', '-r', commit, '--', *paths).splitlines()
        # Merge commits need their first-parent diff.
        if not files:
            files = git(repo_path, 'diff', '--name-only', commit + '^', commit, '--', *paths).splitlines()
        for family in (['founding', 'longform'] if kind == 'public' else ['reader']):
            selected = [p for p in files if (p == 'LIA.md') == (family == 'founding')] if kind == 'public' else files
            if not selected:
                continue
            version = None
            row_date = date
            if family == 'founding':
                text = git(repo_path, 'show', commit + ':LIA.md')
                match = re.search(r'Version ([\d.]+) · ([A-Za-z]+ \d+, \d{4})', text)
                if match:
                    version = match[1]
                    if not any(row['edition'] == 'founding' for row in rows):
                        row_date = datetime.datetime.strptime(match[2], '%B %d, %Y').date().isoformat()
            rows.append({'id': kind + '-' + commit + '-' + family, 'repository': kind, 'commit': commit,
                         'date': row_date, 'edition': family, 'version': version, 'paths': selected,
                         'tree': git(repo_path, 'rev-parse', commit + '^{tree}')})
    return rows


def encode(value):
    return json.dumps(value, indent=2, ensure_ascii=False) + '\n'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--baseline', help='JSON baseline file; defaults to committed HEAD entries')
    parser.add_argument('--baseline-ref', default='HEAD', help='Git baseline revision; CI uses the PR base or pre-push revision')
    parser.add_argument('--validate-only', action='store_true', help='Check entries without exporting unpublished revision history')
    parser.add_argument('--site-repo', type=pathlib.Path)
    parser.add_argument('--export', type=pathlib.Path, help='Site snapshot directory')
    args = parser.parse_args()
    entries_path = ROOT / 'record/entries.json'
    entries = json.loads(entries_path.read_text())
    if args.baseline:
        baseline = json.loads(pathlib.Path(args.baseline).read_text())
    elif git(ROOT, 'ls-tree', '--name-only', args.baseline_ref, '--', 'record/entries.json'):
        baseline = json.loads(git(ROOT, 'show', args.baseline_ref + ':record/entries.json'))
    else:
        baseline = []
    validate_entries(entries, baseline)
    if args.validate_only:
        print(f'Validated {len(entries)} append-only entries')
        return
    revisions = collect_revisions(ROOT)
    revision_path = ROOT / 'record/revisions.json'
    if revision_path.exists():
        previous = json.loads(revision_path.read_text())
        if revisions[:len(previous)] != previous:
            raise ValueError('Revision history was rewritten; restore complete Git history')
    revision_path.write_text(encode(revisions))
    if args.export:
        if not args.site_repo:
            parser.error('--export requires --site-repo')
        args.export.mkdir(parents=True, exist_ok=True)
        snapshots = {'entries.json': entries, 'revisions.json': revisions + collect_revisions(args.site_repo, 'site')}
        for name, value in snapshots.items():
            (args.export / name).write_text(encode(value))
        manifest = {'public_commit': git(ROOT, 'rev-parse', 'HEAD'),
                    'site_commit': git(args.site_repo, 'rev-parse', 'HEAD'),
                    'entries_source': 'record/entries.json',
                    'entries_match_public_commit': bool(git(ROOT, 'ls-tree', '--name-only', 'HEAD', '--', 'record/entries.json')) and json.loads(git(ROOT, 'show', 'HEAD:record/entries.json')) == entries,
                    'sha256': {name: hashlib.sha256((args.export / name).read_bytes()).hexdigest() for name in snapshots},
                    'generator_sha256': hashlib.sha256(pathlib.Path(__file__).read_bytes()).hexdigest()}
        (args.export / 'provenance.json').write_text(encode(manifest))
    print(f'Validated {len(entries)} entries; generated {len(revisions)} public revision rows')


if __name__ == '__main__':
    main()
