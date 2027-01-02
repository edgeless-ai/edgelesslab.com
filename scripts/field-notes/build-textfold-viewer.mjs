#!/usr/bin/env node
// Inference-free materialization. Raw results never use the editorial viewer fold.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import MarkdownIt from 'markdown-it';

const root = new URL('../../', import.meta.url);
const source = 'content/field-notes/agent-crashes/';
const read = path => readFileSync(new URL(path, root), 'utf8');
const fold = JSON.parse(read(source + 'fold.viewer.json'));
const upstream = JSON.parse(read(source + 'fold.final.json'));
for (let i = 0; i < fold.length; i++) {
  assert.equal(fold[i].section, upstream[i].section);
  assert.equal(fold[i].paragraphs.length, upstream[i].paragraphs.length);
  for (let j = 0; j < fold[i].paragraphs.length; j++) for (const level of ['1','2','4','5']) {
    assert.equal(fold[i].paragraphs[j].levels[level], upstream[i].paragraphs[j].levels[level]);
  }
}
const bytes = read(source + 'faithfulness/results.json');
const results = JSON.parse(bytes);
const digest = createHash('sha256').update(bytes).digest('hex');
assert.equal(fold.length, 6);
assert.equal(fold.reduce((n, section) => n + section.paragraphs.length, 0), 23);
for (const section of fold) for (const paragraph of section.paragraphs) {
  for (let level = 1; level <= 5; level++) assert.equal(typeof paragraph.levels[level], 'string');
}
assert.equal(results.attempted_runs, 9);
assert.equal(results.scored_runs, 9);
assert.equal(results.inference_during_recomputation, false);
const escape = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pct = x => (x * 100).toFixed(3);
const spread = x => `${pct(x.mean)} [${pct(x.min)}–${pct(x.max)}]`;
const names = { essay: 'Essay', floatingpoint: 'Floating point', modules: 'Modules' };
const row = cells => '<tr>' + cells.map((x, i) => i ? `<td>${escape(x)}</td>` : `<th scope="row">${escape(x)}</th>`).join('') + '</tr>';
const entries = Object.entries(results.per_run);
const summary = Object.entries(results.per_text).map(([text, metrics]) => {
  const runs = entries.filter(([, run]) => run.text === text);
  assert.equal(runs.length, 3);
  const counts = ['supported', 'absent', 'contradicted'].map(label => runs.reduce((n, [, run]) => n + run.claim_counts[label], 0));
  return row([`${names[text]} / 3`, `${metrics.sampled_claims}: ${counts.join(' / ')}`, ...['supported','absent','contradicted'].map(label => spread(metrics.sampled_claim_shares[label]))]);
}).join('\n');
const runs = entries.map(([id, run]) => row([id, run.lexical.sentences, pct(run.lexical.verbatim_share), pct(run.lexical.fuzzy_share), ...['supported','absent','contradicted'].map(label => run.claim_counts[label])])).join('\n');
let chart = '<path d="M120 20V170H400" fill="none" stroke="#646b77"/>';
for (const tick of [0, .5, 1]) {
  const x = 120 + tick * 260;
  chart += `<path d="M${x} 20V170" stroke="#343943"/><text x="${x}" y="194" fill="#b1b5bd" font-size="12" text-anchor="middle">${tick * 100}%</text>`;
}
Object.entries(results.per_text).forEach(([text, metrics], index) => {
  const y = 45 + index * 50;
  const {min, max, mean} = metrics.verbatim_share;
  const x = n => 120 + n * 260;
  chart += `<g data-text="${text}" data-mean="${mean}" data-min="${min}" data-max="${max}"><title>${escape(names[text])}: ${spread(metrics.verbatim_share)}%</title><text x="6" y="${y + 4}" fill="#ecebe5" font-size="13">${names[text]}</text><path d="M${x(min)} ${y - 7}V${y + 7}M${x(min)} ${y}H${x(max)}M${x(max)} ${y - 7}V${y + 7}" stroke="#edbd75" stroke-width="2"/><circle cx="${x(mean)}" cy="${y}" r="4" fill="#b8cce6"/></g>`;
});
const path = 'public/creative-demos/agent-crashes-textfold/index.html';
const original = read(path);
let html = original;
function replace(pattern, fn) {
  assert.equal([...html.matchAll(new RegExp(pattern.source, 'g'))].length, 1, `Expected one slot: ${pattern}`);
  html = html.replace(pattern, fn);
}
const json = value => JSON.stringify(value, null, 2).replace(/</g, '\\u003c');
replace(/(<script id="fold-data" type="application\/json">)[\s\S]*?(<\/script>)/, (_, a, b) => a + '\n' + json(fold) + '\n' + b);
const compact = { results_sha256: digest, per_text: results.per_text, per_run: Object.fromEntries(entries.map(([id, {text, lexical, claim_counts, sampled_claims}]) => [id, {text, lexical, claim_counts, sampled_claims}])) };
replace(/(<script id="experiment-data" type="application\/json">)[\s\S]*?(<\/script>)/, (_, a, b) => a + '\n' + json(compact) + '\n' + b);
replace(/(<table id="claim-summary">[\s\S]*?<tbody>)[\s\S]*?(<\/tbody>)/, (_, a, b) => a + summary + b);
replace(/(<table id="run-results">[\s\S]*?<tbody>)[\s\S]*?(<\/tbody>)/, (_, a, b) => a + runs + b);
replace(/(<svg id="verbatim-chart"[\s\S]*?<\/desc>)[\s\S]*?(<\/svg>)/, (_, a, b) => a + chart + b);
replace(/(<span id="results-source">)[\s\S]*?(<\/span>)/, (_, a, b) => a + 'Source: faithfulness/results.json · SHA-256 ' + digest + b);
const findings = new MarkdownIt({ html: false }).render(read(source + 'faithfulness/findings.md')).replace(/<h1>/g, '<h3>').replace(/<\/h1>/g, '</h3>');
replace(/(<div id="findings-content">)[\s\S]*?(<\/div>)/, (_, a, b) => a + findings + b);
if (process.argv.includes('--check')) {
  assert.equal(html, original, 'Viewer data drift: run node scripts/field-notes/build-textfold-viewer.mjs');
  console.log(`TextFold viewer matches 6 sections / 23 paragraphs / 9 raw runs; results SHA-256 ${digest}`);
} else {
  writeFileSync(fileURLToPath(new URL(path, root)), html);
  console.log(`Materialized ${path}; no inference. Results SHA-256 ${digest}`);
}
