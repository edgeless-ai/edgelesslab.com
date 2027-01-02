import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { runInNewContext } from 'node:vm';

// Exercise the real exporter (which omits repository), refresh adapter and
// browser helper together. All writes stay inside a disposable fixture.
test('refresh preserves source, submission, record and commit routing from the real origin', async () => {
  const manifest = JSON.parse(run(['-c', `
import contextlib, importlib.util, io, json, pathlib, shutil, subprocess, tempfile
root = pathlib.Path.cwd()
s = importlib.util.spec_from_file_location('builder', root / 'scripts/build-lia-record.py')
m = importlib.util.module_from_spec(s); s.loader.exec_module(m)
with tempfile.TemporaryDirectory() as folder:
    base = pathlib.Path(folder)
    public = base / 'public'; public.mkdir()
    site = base / 'site'; site.mkdir()
    def git(repo, *args):
        return subprocess.check_output(['git', '-C', str(repo), *args], text=True).strip()
    for repo in [public, site]:
        git(repo, 'init', '-q')
        git(repo, 'config', 'user.name', 'Fixture')
        git(repo, 'config', 'user.email', 'fixture@example.test')
        (repo / 'LIA.md').write_text('Version 0.1 · November 25, 2026\\n')
        git(repo, 'add', '.'); git(repo, 'commit', '-qm', 'fixture')
    (public / 'scripts').mkdir(); (public / 'record').mkdir()
    shutil.copyfile(root / 'scripts/lia-record-schema.py', public / 'scripts/record.py')
    shutil.copyfile(root / 'public/lia/data/entries.json', public / 'record/entries.json')
    git(public, 'add', '.'); git(public, 'commit', '-qm', 'record')
    (site / 'scripts').mkdir()
    m.ROOT = site; m.DATA = site / 'public/lia/data'
    for origin in ['https://github.com/fixture-owner/fixture-record.git', 'git@github.com:fixture-owner/fixture-record.git']:
        if git(public, 'remote'):
            git(public, 'remote', 'set-url', 'origin', origin)
        else:
            git(public, 'remote', 'add', 'origin', origin)
        with contextlib.redirect_stdout(io.StringIO()):
            # Capture the exporter's stdout separately from the JSON result.
            original = m.subprocess.run
            def quiet(*args, **kwargs):
                kwargs.setdefault('stdout', subprocess.PIPE)
                return original(*args, **kwargs)
            m.subprocess.run = quiet
            try: m.refresh(public)
            finally: m.subprocess.run = original
        manifest = json.loads((m.DATA / 'provenance.json').read_text())
        assert manifest['repository'] == 'https://github.com/fixture-owner/fixture-record'
        assert manifest['public_commit'] == git(public, 'rev-parse', 'HEAD')
        assert manifest['entries_match_public_commit'] is True
        assert (site / 'scripts/lia-record-schema.py').read_bytes() == (public / 'scripts/record.py').read_bytes()
    before = (m.DATA / 'provenance.json').read_bytes()
    git(public, 'remote', 'set-url', 'origin', 'https://example.test/not-github')
    try: m.refresh(public)
    except ValueError: pass
    else: raise AssertionError('unknown origin accepted')
    assert (m.DATA / 'provenance.json').read_bytes() == before
    print(json.dumps(manifest))
`]));
  const script = read('public/lia/source/index.html').match(/<script>([\s\S]*?)<\/script>/)[1];
  const repository = manifest.repository;
  for (const [query, suffix] of [
    ['', ''], ['?view=submit', '/issues/new?template=submit-excavation.yml'],
    ['?view=record', '/tree/main/record'],
    ['?view=switching-results', '/blob/main/record/evidence/switching-cost-results.md'],
    ['?view=https://example.test/', ''],
    ['?commit=' + manifest.public_commit, '/commit/' + manifest.public_commit],
  ]) {
    let target;
    const link = {};
    await runInNewContext(script, {
      URL, URLSearchParams,
      fetch: async path => {
        assert.equal(path, '/lia/data/provenance.json');
        return { ok: true, json: async () => manifest };
      },
      document: { getElementById: () => link },
      location: { search: query, replace: value => { target = value; } },
    });
    assert.equal(target, repository + suffix);
    assert.equal(link.href, target);
  }
});

test('switching evidence routes without changing the pinned source or historical entries', () => {
  run(['-c', `import importlib.util, json
s=importlib.util.spec_from_file_location('builder', 'scripts/build-lia-record.py')
m=importlib.util.module_from_spec(s); s.loader.exec_module(m)
p=json.load(open('public/lia/data/provenance.json'))
url=p['repository']+'/blob/main/record/evidence/switching-cost-results.md'
assert m.reference_html(url) == '<a href="/lia/source/?view=switching-results">Switching-cost study report (public source)</a>'
assert 'view=switching-results' not in m.reference_html(url+'?spoof=1')
e=json.load(open('public/lia/data/entries.json'))
r=next(x for x in e if x['id']=='lia-near-field-switching-cost-result-001')
assert r['sources'][0]['reference'] == url
h=m.render_record([r])
assert '392 matched' in h and 'penalty not established' in h
assert 'murray' not in h.lower()
`]);
});

const read = path => readFileSync(path, 'utf8');
const run = args => {
  const result = spawnSync('python3', args, { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout;
};

test('record and changes reproduce pinned snapshots offline without contributor metadata', () => {
  const paths = ['public/lia/record/index.html', 'public/lia/changes/index.html'];
  const before = paths.map(read);
  run(['scripts/build-lia-record.py']);
  paths.forEach((path, index) => {
    assert.equal(read(path), before[index]);
    assert.doesNotMatch(read(path), /murray|david|the founding text says/i);
    assert.match(read(path), /#f3eddd/);
    assert.match(read(path), /Boska/);
    assert.match(read(path), /href="\/lia\/record\/"/);
    assert.match(read(path), /href="\/lia\/changes\/"/);
  });
});

test('snapshot checksums and real site Git provenance are verifiable', () => {
  const manifest = JSON.parse(read('public/lia/data/provenance.json'));
  for (const [path, expected] of Object.entries(manifest.sha256)) {
    assert.equal(createHash('sha256').update(readFileSync('public/lia/data/' + path)).digest('hex'), expected);
  }
  const rows = JSON.parse(read('public/lia/data/revisions.json'));
  assert.ok(rows.filter(row => row.repository === 'public').length >= 4);
  assert.ok(rows.some(row => row.edition === 'reader'));
  const shallow = spawnSync('git', ['rev-parse', '--is-shallow-repository'], { encoding: 'utf8' }).stdout.trim() === 'true';
  for (const row of rows.filter(row => row.repository === 'site')) {
    assert.match(row.commit, /^[a-f0-9]{40}$/);
    assert.match(row.tree, /^[a-f0-9]{40}$/);
    if (shallow) continue; // CI checkout has only HEAD; full local check verifies historical objects.
    const result = spawnSync('git', ['rev-parse', row.commit + '^{tree}'], { encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout.trim(), row.tree);
  }
  assert.match(read('public/lia/changes/index.html'), /Founding text v0.1/);
  assert.match(read('public/lia/changes/index.html'), /2026-11-25/);
});

test('all entry fields are rendered and hostile text is escaped', () => {
  const rendered = read('public/lia/record/index.html');
  const entries = JSON.parse(read('public/lia/data/entries.json'));
  for (const field of Object.keys(entries[0]).filter(key => !['type', 'date_added', 'title', 'note'].includes(key))) assert.ok(rendered.includes('<dt>' + field + '</dt>'), field);
  assert.doesNotMatch(rendered, /<dt>type<\/dt>/);
  const platos = entries.find(entry => entry.id === 'lia-platos-key-dark-memories-001');
  assert.equal(platos.status, 'candidate');
  assert.equal(platos.latency_class, 'representational');
  assert.match(platos.next_test, /t_c6fa0500/);
  assert.match(rendered, /No invariant extraction/);
  assert.match(rendered, /view=submit/);
  run(['-c', `import importlib.util, json
s=importlib.util.spec_from_file_location('builder', 'scripts/build-lia-record.py')
m=importlib.util.module_from_spec(s); s.loader.exec_module(m)
e=json.load(open('public/lia/data/entries.json'))
e[0]['claim']='<script>alert("escape")</script>'
e[0]['sources'][0]['reference']='https://example.test/?q="quoted"&x=<tag>'
h=m.render_record(e)
assert '<script>alert' not in h
assert '&lt;script&gt;' in h
assert '&quot;quoted&quot;' in h
assert '&amp;x=&lt;tag&gt;' in h
`]);
});

test('practice examples carry no status and render without a status label', () => {
  run(['-c', `import copy, importlib.util, json
s=importlib.util.spec_from_file_location('builder', 'scripts/build-lia-record.py')
m=importlib.util.module_from_spec(s); s.loader.exec_module(m)
v=importlib.util.spec_from_file_location('schema', 'scripts/lia-record-schema.py')
schema=importlib.util.module_from_spec(v); v.loader.exec_module(schema)
e=json.load(open('public/lia/data/entries.json'))
practice=[x for x in e if x['type']=='practice']
assert len(practice) >= 2
assert all(x['status']=='' for x in practice)
h=m.render_record(e)
for x in practice:
    assert '<span class="label">'+x['date_added']+' / practice example</span>' in h
    article=h.split('id="'+x['id']+'"')[1].split('</article>')[0]
    assert '<dt>status</dt>' not in article
assert '<dt>status</dt>' in h.split('id="'+e[0]['id']+'"')[1].split('</article>')[0]
for bad in ['candidate', 'validated']:
    m2=copy.deepcopy(e); m2[e.index(practice[-1])]['status']=bad
    try: schema.validate_entries(m2)
    except ValueError: pass
    else: raise AssertionError('practice status accepted: '+bad)
m3=copy.deepcopy(e); m3[0]['status']=''
try: schema.validate_entries(m3)
except ValueError: pass
else: raise AssertionError('empty finding status accepted')
`]);
});

test('landing and reader generators preserve record navigation', () => {
  for (const route of ['/lia/record/', '/lia/changes/']) {
    assert.ok(read('public/lia/index.html').includes('href="' + route + '"'));
    assert.ok(read('scripts/build-lia.py').includes('href="' + route + '"'));
    assert.ok(read('scripts/build-lia-longform.mjs').includes('href="' + route + '"'));
  }
  const source = read('public/lia/source/index.html');
  assert.match(source, /\^\[a-f0-9\]\{40\}\$/);
  assert.match(source, /submit-excavation.yml/);
});
