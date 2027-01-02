import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';

const read = p => readFileSync(p, 'utf8');
const entries = JSON.parse(read('public/lia/data/entries.json'));

test('original two entries and Error Diffusion retain their original content and formatting', () => {
  const original = JSON.stringify(entries.slice(0, 2), null, 2) + '\n';
  assert.equal(createHash('sha256').update(original).digest('hex'), 'af7b4af494821729e62a0339aad534e3e6e4391d06edbcc8aa8f49a7a24b5269');
  assert.ok(read('public/lia/data/entries.json').startsWith(original.trimEnd().slice(0, -1).trimEnd()));
  const r1 = JSON.stringify(entries.slice(0, 3), null, 2) + '\n';
  assert.equal(createHash('sha256').update(r1).digest('hex'), '9270bdb517ad637fc7faa5409e77fcbfa77ea61debfc79e4d101c17e68deb74f');
  assert.ok(read('public/lia/data/entries.json').startsWith(r1.trimEnd().slice(0, -1).trimEnd()));
  const added = entries[2];
  assert.equal(added.id, 'lia-error-diffusion-revival-001');
  assert.equal(added.title, 'Error Diffusion revival');
  assert.equal(added.status, 'candidate');
  assert.equal(added.latency_class, 'archival, contextual');
  assert.match(added.claim, /96\.7%.*61\.7%/);
  assert.match(added.novelty_check, /2024.*2504\.14814/);
  assert.match(added.next_test, /1999/);
  assert.doesNotMatch(JSON.stringify(entries), /Lovecraft/i);
});

test('sugar-rationing intake #5 retains its candidate scope and discriminating tests', () => {
  const r5 = JSON.stringify(entries.slice(0, 4), null, 2) + '\n';
  assert.equal(createHash('sha256').update(r5).digest('hex'), '7aafc0ee9ff8cb4434544e7314880ef07b59b94fcffb3632869543ff4401e94c');
  assert.ok(read('public/lia/data/entries.json').startsWith(r5.trimEnd().slice(0, -1).trimEnd()));
  const added = entries[3];
  assert.equal(added.id, 'lia-sugar-rationing-natural-experiment-001');
  assert.equal(added.type, 'example');
  assert.equal(added.status, 'candidate');
  assert.equal(added.latency_class, 'contextual, inferential');
  assert.match(added.claim, /64,761.*36–69%/);
  assert.match(added.sources[0].reference, /10\.1073\/pnas\.2610287123$/);
  assert.match(added.next_test, /1952.*1955.*smoking.*negative controls.*outside UK Biobank/);
  assert.match(added.validation, /have not been performed/);
  assert.match(added.novelty_check, /already published findings/);
  assert.match(added.limitations.join(' '), /lung cancer.*0\.59.*smoking/);
  assert.match(added.contradictory_evidence.join(' '), /early-onset.*mortality/);
  assert.match(added.note, /#4 remains intellectual lineage only/);
});

test('intakes #6-#9 keep their scoped statuses', () => {
  const byId = Object.fromEntries(entries.slice(4, 9).map(e => [e.id, e]));
  assert.deepEqual(entries.slice(4, 9).map(e => [e.id, e.status]), [
    ['lia-agent-constant-weight-code-633-001', 'validated'],
    ['lia-chantless-capability-extraction-001', 'candidate'],
    ['lia-schumann-spacecraft-generators-001', 'rejected'],
    ['lia-schumann-health-coupling-001', 'unresolved'],
    ['lia-constant-weight-code-improvements-001', 'validated'],
  ]);
  for (const e of entries.slice(4, 9)) assert.equal(e.type, 'example');
  const dot = byId['lia-agent-constant-weight-code-633-001'];
  assert.match(dot.claim, /A\(32,12,15\) >= 633.*optimality is not claimed/);
  assert.match(dot.validation, /200,028 pairs.*mutation control/);
  const chant = byId['lia-chantless-capability-extraction-001'];
  assert.match(chant.claim, /4,414.*20–27/);
  assert.match(chant.validation, /self-reported/);
  assert.match(chant.next_test, /random MLP rows/);
  assert.match(byId['lia-schumann-spacecraft-generators-001'].note, /novelty.*authority/);
  assert.match(byId['lia-schumann-health-coupling-001'].note, /unresolved, not rejected/);
  const cwc = byId['lia-constant-weight-code-improvements-001'];
  assert.match(cwc.claim, />= 641.*>= 305.*>= 240.*>= 122.*superseded/);
  assert.match(cwc.note, /not yet in the table/);
  const text = JSON.stringify(entries.slice(4, 9)).replace(/https?:\/\/[^"\s]+/g, '');
  assert.doesNotMatch(text, /Stapleton|Echols|Roemmele|tokenbender|Brouwer|\bAllen\b|David/);
});

test('intakes #10-#11 are practice examples with no status', () => {
  const r9 = JSON.stringify(entries.slice(0, 9), null, 2) + '\n';
  assert.ok(read('public/lia/data/entries.json').startsWith(r9.trimEnd().slice(0, -1).trimEnd()));
  assert.deepEqual(entries.slice(9, 11).map(e => [e.id, e.type, e.status, e.latency_class]), [
    ['lia-stacks-research-practice-001', 'practice', '', 'archival, relational'],
    ['lia-orellana-route-practice-001', 'practice', '', 'archival, contextual'],
  ]);
  const [stacks, route] = entries.slice(9, 11);
  assert.match(stacks.claim, /No claim about the world/);
  assert.match(stacks.validation + stacks.limitations.join(' '), /self-reported/);
  assert.match(route.claim, /No new finding/);
  assert.match(route.next_test, /new ID/);
  for (const page of ['public/lia/index.html', 'public/lia/record/index.html']) {
    assert.doesNotMatch(read(page), /\d+ candidates, \d+ class links/);
  }
  const record = read('public/lia/record/index.html');
  for (const e of entries.slice(9, 11)) {
    assert.ok(record.includes(`<span class="label">${e.date_added} / practice example</span><br><a href="#${e.id}">`), e.id);
    const article = record.split(`<article class="reading founding-text" id="${e.id}">`)[1].split('</article>')[0];
    assert.doesNotMatch(article, /<dt>status<\/dt>/);
  }
  // IDs are fixed public keys; scan prose and metadata with URLs and IDs removed.
  const text = JSON.stringify(entries.slice(9, 11)).replace(/https?:\/\/[^"\s]+/g, '').replace(/lia-[a-z0-9-]+/g, '');
  assert.doesNotMatch(text, /Morozov|Evgeny|byornoste|Orellana|Carvajal|David|Murray/i);
});

test('intakes #14-#17 and switching result append without renumbering', () => {
  assert.equal(entries.length, 16);
  const r11 = JSON.stringify(entries.slice(0, 11), null, 2) + '\n';
  assert.ok(read('public/lia/data/entries.json').startsWith(r11.trimEnd().slice(0, -1).trimEnd()));
  const added = entries.slice(11);
  assert.deepEqual(added.map(e => [e.id, e.type, e.status, e.latency_class]), [
    ['lia-near-field-switching-cost-001', 'example', 'candidate', 'relational, contextual'],
    ['lia-medicaid-fraud-bounty-001', 'practice', '', 'archival, relational'],
    ['lia-overlay-ocr-proofing-practice-001', 'practice', '', 'archival, representational'],
    ['lia-claude-conjectures-genome-gazing-001', 'example', 'candidate', 'archival, relational'],
    ['lia-near-field-switching-cost-result-001', 'example', 'unresolved', 'relational, contextual'],
  ]);
  const n14 = added[0];
  assert.match(n14.note, /^Intake #14; #12\/#13 reserved\./);
  assert.match(n14.validation, /None yet/);
  assert.match(n14.novelty_check, /Not done/);
  assert.match(n14.next_test, /label-shuffle mutation control.*rejected or unresolved/);
  assert.deepEqual(n14.sources.map(s => s.reference), [
    'https://doi.org/10.1353/pbm.1986.0087',
    'https://pubmed.ncbi.nlm.nih.gov/8137688/',
    'https://doi.org/10.1073/pnas.1424329112',
  ]);
  for (const page of ['public/lia/index.html', 'public/lia/record/index.html']) {
    assert.match(read(page), /16 record entries, 26 class links/);
  }
  const record = read('public/lia/record/index.html');
  assert.ok(record.includes('<span class="label">2026-12-18 / practice example</span><br><a href="#lia-medicaid-fraud-bounty-001">'));
  assert.ok(record.includes('<span class="label">2026-12-19 / practice example</span><br><a href="#lia-overlay-ocr-proofing-practice-001">'));
  // Only the cited sources' own authors may be named; scan without URLs, IDs and source citations.
  const prose = JSON.stringify({ ...n14, sources: n14.sources.map(s => s.available_at) })
    .replace(/https?:\/\/[^\s"]+/g, '').replace(/lia-[a-z0-9-]+/g, '');
  assert.doesNotMatch(prose, /David|Murray|Nicolas|Cole|Discord|\bX post\b/i);
});

test('candidate #17 preserves the prior raw record and the primary-paper limits', () => {
  // The site checkout need not have the public repository alongside it in CI.
  // Pin the previous snapshot's exact prefix hash instead (calculated before append).
  const raw = read('public/lia/data/entries.json');
  const prefix = raw.slice(0, raw.indexOf(',\n  {\n    "lia_version": "0.1",\n    "id": "lia-claude-conjectures-genome-gazing-001"'));
  assert.equal(createHash('sha256').update(prefix + '\n]\n').digest('hex'), '01024f4ee7e329334261ab4e2f1c8c114eec36750604fc196a72a7cc4f0b80a7');
  const entry = entries.find(entry => entry.id === 'lia-claude-conjectures-genome-gazing-001');
  assert.equal(entry.id, 'lia-claude-conjectures-genome-gazing-001');
  assert.match(entry.validation, /in-house, not independent corroboration/);
  assert.match(entry.validation, /three of the four came from older models/);
  assert.match(entry.limitations.join(' '), /Model 7 rated the leads itself/);
  assert.match(entry.limitations.join(' '), /provisional patent applications related to FRIDGE and Ebg/);
  assert.match(entry.claim, /amino-acid candidate remains untested experimentally/);
  assert.doesNotMatch(JSON.stringify(entry), /instagram|reel|David|Murray|Discord/i);
});

test('dropping candidate #17 membership fails the real R1 edge check in both layouts', () => {
  const result = spawnSync('python3', ['-c', `
import importlib.util, json, pathlib, tempfile
from xml.etree import ElementTree as ET
root = pathlib.Path.cwd()
path = root / 'scripts/lia-graph/record/verify_record_graph.py'
spec = importlib.util.spec_from_file_location('verify_r1', path)
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
data = json.loads((path.parent / 'record-graph-input.json').read_text())
m.check_pin(path, data)
classes, statuses = m.vocabulary()
folder = root / 'public/lia/figures'
alt = json.loads((folder / 'alt.json').read_text())
with tempfile.TemporaryDirectory() as tmp:
    for name in m.FIGURES:
        svg = ET.fromstring((folder / (name + '.svg')).read_text())
        edges = m.group(svg, 'edges')
        edge = next(e for e in edges if e.get('data-entry') == 'lia-claude-conjectures-genome-gazing-001' and e.get('data-class') == 'relational')
        edges.remove(edge)
        mutated = pathlib.Path(tmp) / (name + '.svg')
        mutated.write_text(ET.tostring(svg, encoding='unicode'))
        try:
            m.verify_svg(mutated, data, classes, statuses, alt[name])
        except m.Invalid as exc:
            assert str(exc).startswith('record-class edges differ:'), str(exc)
            print(name + ': #17 missing relational edge rejected: ' + str(exc))
        else:
            raise AssertionError(name + ': missing #17 edge escaped')
`], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /R1: #17 missing relational edge rejected/);
  assert.match(result.stdout, /R1-mobile: #17 missing relational edge rejected/);
});

test('both responsive graphs derive memberships, labels, counts and status from pinned entries', () => {
  for (const fid of ['R1', 'R1-mobile']) {
    const svg = read(`public/lia/figures/${fid}.svg`);
    const edges = [...svg.matchAll(/data-entry="([^"]+)" data-class="([^"]+)"/g)].map(m => `${m[1]}:${m[2]}`).sort();
    const expected = entries.flatMap(e => e.latency_class.split(', ').map(c => `${e.id}:${c}`)).sort();
    assert.deepEqual(edges, expected);
    for (const e of entries) {
      if (e.type === 'practice') {
        assert.ok(svg.includes(`data-id="${e.id}" data-type="practice"`), e.id);
        assert.ok(!svg.includes(`data-id="${e.id}" data-status`), e.id);
      } else assert.ok(svg.includes(`data-id="${e.id}" data-status="${e.status}" data-type="${e.type}"`));
    }
    assert.match(svg, /practice example, no status/);
    for (const c of ['archival','relational','inferential','contextual','representational']) assert.ok(svg.includes(`data-id="${c}"`));
    assert.match(svg, /data-id="lovecraft-1928"/);
    assert.match(svg, /data-id="swanson-1986"/);
    assert.match(svg, /data-experiment="t_c6fa0500" data-entry="lia-platos-key-dark-memories-001"/);
    assert.doesNotMatch(svg, /data-id="lovecraft-1928" data-status/);
  }
});

test('landing and record provide responsive R1, contextual figure links and no private attribution', () => {
  for (const file of readdirSync('public/lia', { recursive: true }).filter(n => n.endsWith('.html'))) assert.doesNotMatch(read(`public/lia/${file}`), /Murray|David|Originated/i, file);
  for (const route of ['', 'record/']) {
    const page = read(`public/lia/${route}index.html`);
    assert.match(page, /<source media="\(max-width:600px\)" srcset="\/lia\/figures\/R1-mobile.svg">/);
    assert.match(page, /src="\/lia\/figures\/R1.svg"/);
    assert.doesNotMatch(page, /Murray|David|Originated/i);
  }
  const landing = read('public/lia/index.html');
  for (const fid of ['F3','F5','F7']) {
    assert.ok(landing.includes(`src="/lia/figures/${fid}.svg"`));
    assert.ok(landing.includes(`href="/lia/read/#figure-${fid.toLowerCase()}"`));
  }
  for (const name of readdirSync('public/lia/figures').filter(n => /\.(svg|json)$/.test(n))) assert.doesNotMatch(read(`public/lia/figures/${name}`), /Murray|David|Originated/i);
  assert.equal(createHash('sha256').update(readFileSync('content/lia/LIA.md')).digest('hex'), '78ef5ce9ddd3c7fbffa2288a00f3ea57ce410a750b7726a9ed7ca465ec5f8a4c');
});
