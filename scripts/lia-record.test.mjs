import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';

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
