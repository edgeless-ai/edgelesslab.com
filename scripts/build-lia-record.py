"""Build /lia/record/ and /lia/changes/ offline from pinned public data.

Refresh: python3 scripts/build-lia-record.py --refresh /path/to/public/repo
Build:   python3 scripts/build-lia-record.py
"""
import argparse
import hashlib
import html
import importlib.util
import json
import pathlib
import shutil
import subprocess
import tempfile
import os

ROOT = pathlib.Path(__file__).resolve().parents[1]
DATA = ROOT / 'public/lia/data'


def load_module(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    if spec is None or spec.loader is None:
        raise ImportError('Cannot load ' + str(path))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


sheet = load_module('lia_sheet', ROOT / 'scripts/build-lia.py')
figures = load_module('lia_figures', ROOT / 'scripts/lia-figures.py')


def text(value):
    return html.escape(str(value), quote=True)


def shell(title, path, body, description, json_ld=None):
    # Reuse the Field Sheet shell/CSS, with repository links kept same-origin.
    return sheet.page(title, description, path, body, json_ld)


def record_ld(title, path, description):
    return sheet.lia_json_ld({
        "@context": "https://schema.org",
        "@type": "ScholarlyArticle",
        "headline": title,
        "description": description,
        "author": sheet.LIA_ORG,
        "publisher": sheet.LIA_ORG,
        "url": "https://edgelesslab.com" + path,
        "mainEntityOfPage": {"@type": "WebPage", "@id": "https://edgelesslab.com" + path},
        "isPartOf": sheet.LIA_ORG,
    })


def reference_html(value):
    # Keep the source snapshot exact; route repository-owned evidence via the
    # fixed same-origin helper without exposing contributor metadata.
    provenance = json.loads((DATA / 'provenance.json').read_text())
    evidence = provenance['repository'] + '/blob/main/record/evidence/switching-cost-results.md'
    if value == evidence:
        return '<a href="/lia/source/?view=switching-results">Switching-cost study report (public source)</a>'
    return f'<a href="{text(value)}" rel="noopener noreferrer">{text(value)}</a>'


def value_html(value):
    if isinstance(value, list):
        if not value:
            return '<p>None recorded.</p>'
        return '<ul>' + ''.join('<li>' + (''.join('<p><span class="label">' + text(k) + '</span><br>' + (reference_html(v) if k == 'reference' else text(v)) + '</p>' for k, v in item.items()) if isinstance(item, dict) else text(item)) + '</li>' for item in value) + '</ul>'
    return '<p>' + text(value) + '</p>'


def entry_label(entry):
    # A practice example makes no §8 finding, so it shows no status label.
    if entry['type'] == 'practice':
        return text(entry['date_added']) + ' / practice example'
    return text(entry['date_added']) + ' / ' + text(entry['type']) + ' / ' + text(entry['status'])


def render_record(entries):
    validator = load_module('lia_schema', ROOT / 'scripts/lia-record-schema.py')
    validator.validate_entries(entries)
    intro = '''<header class="note-header"><div class="label">LIA / public excavation register</div><h1>The excavation <em>record.</em></h1><p class="deck">Claims, evidence, tests and the next question. Candidate is a status, not a finding of truth or novelty.</p></header>
<section class="intro reading"><h2>Read, challenge, extend</h2><p>Examples frame an excavation; counterfactuals ask what a frozen historical corpus could support; submissions bring new candidates; rediscoveries recover prior articulation. Practice examples show the method in use and carry no status. Validity and novelty are separate questions.</p><p>Entries are append-only. A correction or status change receives a new ID and names the superseded ID in its note; the earlier record remains visible. Empty evidence lists mean nothing has been recorded, not that a search found nothing.</p><p><a href="/lia/source/?view=submit">Submit an excavation / sighting</a> through the public repository’s issue form. No account here, backend or email is required. <a href="/lia/source/?view=record">Contribution instructions</a> · <a href="/lia/data/entries.json">Pinned JSON</a> · <a href="/lia/data/provenance.json">Snapshot provenance</a></p><p>Latent Information Archaeology is the systematic identification, reconstruction, and validation of previously unrecognized information, relationships, implications, and opportunities latent within existing informational artifacts (also written <em>archeology</em>). <a href="/lia/">Part of Latent Information Archaeology</a>.</p></section>'''
    index = '<nav class="index" id="entries" aria-label="Excavation index"><h2>Entries</h2><ul>' + ''.join(f'<li><span class="label">{entry_label(e)}</span><br><a href="#{text(e["id"])}">{text(e["title"])}</a><p>{text(e["note"])}</p></li>' for e in entries) + '</ul></nav>'
    articles = ''
    for e in entries:
        articles += f'<article class="reading founding-text" id="{text(e["id"])}"><h2>{text(e["title"])}</h2><dl class="filing">'
        # Index metadata belongs to the record page, not the §8 excavation fields.
        hidden = {'type', 'date_added', 'title', 'note'} | ({'status'} if e['type'] == 'practice' else set())
        for key in (k for k in validator.FIELDS if k not in hidden):
            articles += '<div><dt>' + text(key) + '</dt><dd>' + value_html(e[key]) + '</dd></div>'
        articles += '</dl></article>'
    description = 'The public excavation record: candidates, evidence, tests, and the next question.'
    return shell(
        'LIA excavation record',
        '/lia/record/',
        intro + figures.record_graph() + index + articles,
        description,
        record_ld('LIA excavation record', '/lia/record/', description)
        + sheet.lia_breadcrumbs('LIA excavation record', '/lia/record/'),
    )


def render_changes(revisions):
    body = '''<header class="note-header"><div class="label">LIA / revision history</div><h1>A visible <em>record of change.</em></h1><p class="deck">Founding text and long-form editions, traced to their published Git history.</p></header><section class="intro reading"><p>The founding edition is v0.1, dated November 25, 2026. Its date follows the text, not a UTC commit timestamp. Later rows use the commit date. Public manuscript amendments and published site-reader revisions are separate records, even when they concern the same edition.</p><p>Rows are generated from content-changing commits, not a hand-maintained changelog. New manuscript amendments and published reader revisions are appended by rerunning the history generator. Commit and tree identifiers preserve the audit trail without reproducing contributor metadata.</p><p><a href="/lia/source/">Public source repository</a> · <a href="/lia/data/revisions.json">Revision data</a> · <a href="/lia/data/provenance.json">Pinned provenance</a></p><p>Latent Information Archaeology is the systematic identification, reconstruction, and validation of previously unrecognized information, relationships, implications, and opportunities latent within existing informational artifacts (also written <em>archeology</em>). <a href="/lia/">Part of Latent Information Archaeology</a>.</p></section><section class="reading founding-text">'''
    for row in sorted(revisions, key=lambda r: (r['date'], r['repository'], revisions.index(r))):
        label = {'founding': 'Founding text', 'longform': 'Long-form manuscript', 'reader': 'Published long-form reader'}[row['edition']]
        version = ' v' + row['version'] if row['version'] else ''
        link = '/lia/source/?commit=' + row['commit'] if row['repository'] == 'public' else 'https://github.com/edgeless-ai/edgelesslab.com/commit/' + row['commit']
        body += f'<article id="{text(row["id"])}"><h2>{text(label + version)}</h2><p class="label"><time datetime="{text(row["date"])}">{text(row["date"])}</time> / {text(row["repository"])}</p><p>Content revision <a href="{text(link)}"><code>{text(row["commit"][:12])}</code></a></p><ul>' + ''.join('<li><code>' + text(p) + '</code></li>' for p in row['paths']) + f'</ul><p class="label">Tree <code>{text(row["tree"])}</code></p></article>'
    description = 'The revision history: founding text and long-form editions, traced to their published Git history.'
    return shell(
        'LIA changes',
        '/lia/changes/',
        body + '</section>',
        description,
        record_ld('LIA changes', '/lia/changes/', description)
        + sheet.lia_breadcrumbs('LIA changes', '/lia/changes/'),
    )


def refresh(public_repo):
    """Export the public snapshot and retain routing from its actual Git origin.

    Older public exporters omit repository. Do not patch the vendored generator
    or guess an owner from the checkout directory or a stale site manifest.
    """
    origin = subprocess.check_output(
        ['git', '-C', str(public_repo), 'remote', 'get-url', 'origin'], text=True
    ).strip()
    import re
    match = re.fullmatch(r'(?:https://github\.com/|git@github\.com:)([A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+?)(?:\.git)?/?', origin)
    if not match:
        raise ValueError('Public origin must identify a GitHub repository')
    repository = 'https://github.com/' + match[1]
    subprocess.run(['python3', str(public_repo / 'scripts/record.py'), '--site-repo', str(ROOT), '--export', str(DATA)], check=True)
    shutil.copyfile(public_repo / 'scripts/record.py', ROOT / 'scripts/lia-record-schema.py')
    manifest_path = DATA / 'provenance.json'
    manifest = json.loads(manifest_path.read_text())
    manifest['repository'] = repository
    manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + '\n')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--refresh', type=pathlib.Path)
    args = parser.parse_args()
    if args.refresh:
        refresh(args.refresh)
    provenance = json.loads((DATA / 'provenance.json').read_text())
    for name, digest in provenance['sha256'].items():
        if hashlib.sha256((DATA / name).read_bytes()).hexdigest() != digest:
            raise ValueError('Snapshot checksum mismatch: ' + name)
    if hashlib.sha256((ROOT / 'scripts/lia-record-schema.py').read_bytes()).hexdigest() != provenance['generator_sha256']:
        raise ValueError('Pinned validator differs from public generator')
    entries = json.loads((DATA / 'entries.json').read_text())
    revisions = json.loads((DATA / 'revisions.json').read_text())
    for route, rendered in [('record', render_record(entries)), ('changes', render_changes(revisions))]:
        if 'murray' in rendered.lower():
            raise ValueError('Contributor metadata leaked into ' + route)
        destination = ROOT / 'public/lia' / route
        destination.mkdir(parents=True, exist_ok=True)
        # Parallel build tests may render while another reads; publish whole files.
        with tempfile.NamedTemporaryFile(mode='w', encoding='utf-8', dir=destination, delete=False) as handle:
            handle.write(rendered)
            pending = handle.name
        os.replace(pending, destination / 'index.html')
    print('Rendered /lia/record/ and /lia/changes/ from verified pinned public data')


if __name__ == '__main__':
    main()
