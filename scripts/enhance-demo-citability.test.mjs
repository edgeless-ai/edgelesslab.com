import test from 'node:test';
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { enhanceDemoHtml, enhanceDemos } from './enhance-demo-citability.mjs';

const repo = fileURLToPath(new URL('../', import.meta.url));
const document = (body = '', head = '') => `<!doctype html><html><head><title>Ink &amp; Motion</title>${head}</head><body>${body}</body></html>`;
const schemas = (html) => [...html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map((match) => JSON.parse(match[1]));
const stripEnhancements = (html) => html
  .replace(/\n<style id="demo-citability-style">[\s\S]*?<\/style>\n/g, '')
  .replace(/\n<script type="application\/ld\+json" data-demo-citability>[\s\S]*?<\/script>\n/g, '')
  .replace(/\n<details id="demo-citability"[\s\S]*?<\/details>\n/g, '');

function verify(html, original) {
  assert.match(html, /<h1\b[^>]*>[\s\S]+?<\/h1>/i);
  assert.match(html, /<p\b[^>]*>[\s\S]+?<\/p>/i);
  assert.ok(schemas(html).some((item) => item['@type'] === 'CreativeWork'));
  assert.equal(enhanceDemoHtml(html), html, 'second enhancement must be byte-identical');
  assert.equal(stripEnhancements(html), original, 'existing art, controls, CSS, and JS must be byte-identical');
}

test('adds raw semantic text and valid schema from metadata, collapsed and art-only compatible', () => {
  const original = document('<canvas id="art"></canvas><script>draw();</script>', '<meta content="Move &amp; draw &#x2192; ink" NAME="description">');
  const html = enhanceDemoHtml(original);
  verify(html, original);
  assert.match(html, /<h1>Ink &amp; Motion<\/h1>/);
  assert.match(html, /<p>Move &amp; draw → ink<\/p>/);
  assert.deepEqual(schemas(html)[0], { '@context': 'https://schema.org', '@type': 'CreativeWork', name: 'Ink & Motion', description: 'Move & draw → ink' });
  assert.match(html, /<details id="demo-citability" data-art-only-hide data-art-only-ui="true" data-demo-floating>/);
  assert.doesNotMatch(html, /<details[^>]*\sopen(?:\s|>)/);
  assert.match(html, /max-height:32vh/);
  assert.match(html, /html\.art-only-active #demo-citability\{display:none!important\}/);
});

test('reuses existing prose and adds nothing except missing CreativeWork', () => {
  const original = document('<h1>Existing artwork</h1><p>A real <em>description</em>.</p>');
  const html = enhanceDemoHtml(original);
  verify(html, original);
  assert.doesNotMatch(html, /<details|demo-citability-style/);
  assert.equal(schemas(html)[0].description, 'A real description .');
});

test('adds only missing heading or paragraph, including empty existing elements', () => {
  for (const [body, headingCount, paragraphCount] of [
    ['<h1>Original</h1>', 1, 1], ['<p>Original prose</p>', 1, 1], ['<h1> </h1><p></p>', 2, 2],
  ]) {
    const original = document(body);
    const html = enhanceDemoHtml(original);
    verify(html, original);
    assert.equal((html.match(/<h1\b/g) || []).length, headingCount);
    assert.equal((html.match(/<p\b/g) || []).length, paragraphCount);
  }
});

test('uses title verbatim rather than inventing a description when none exists', () => {
  const original = document();
  const html = enhanceDemoHtml(original);
  verify(html, original);
  assert.match(html, /<p>Ink &amp; Motion<\/p>/);
  assert.equal(schemas(html)[0].description, 'Ink & Motion');
});

test('ignores fake markup in scripts, CSS, comments, templates and textarea', () => {
  const original = document(`<!-- <h1>fake</h1><p>fake</p> -->
<script>const fake = '<h1>fake</h1><p>fake</p>'; const q = '<body>';</script>
<style>p:before { content: '<h1>fake</h1>'; }</style>
<template><h1>fake</h1><p>fake</p><script type="application/ld+json">{"@type":"CreativeWork"}</script></template>
<textarea><h1>fake</h1><p>fake</p></textarea>`);
  const html = enhanceDemoHtml(original);
  assert.match(html, /<h1>Ink &amp; Motion<\/h1>/);
  assert.match(html, /<p>Ink &amp; Motion<\/p>/);
  assert.match(html, /data-demo-citability/);
  assert.equal(enhanceDemoHtml(html), html);
  assert.equal(stripEnhancements(html), original);
});

test('recognizes existing CreativeWork in graphs, arrays and type arrays without duplication', () => {
  for (const schema of [
    { '@type': 'CreativeWork' },
    { '@graph': [{ '@type': ['Thing', 'CreativeWork'] }] },
    [{ '@type': 'https://schema.org/CreativeWork' }],
  ]) {
    const original = document('<h1>Existing</h1><p>Text.</p>', `<script type="application/ld+json">${JSON.stringify(schema)}</script>`);
    assert.equal(enhanceDemoHtml(original), original);
  }
});

test('does not treat unrelated or invalid JSON-LD as a CreativeWork', () => {
  for (const json of ['{"@type":"WebPage"}', '{bad json}', '{"name":"CreativeWork"}']) {
    const html = enhanceDemoHtml(document('', `<script type="application/ld+json">${json}</script>`));
    assert.match(html, /data-demo-citability/);
    assert.equal(enhanceDemoHtml(html), html);
  }
});

test('source text cannot inject HTML or close JSON-LD scripts', () => {
  const original = document('', `<meta name='description' content='&lt;/script&gt;&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &#38; &#169; &#x110000;'>`);
  const html = enhanceDemoHtml(original);
  verify(html, original);
  assert.equal(schemas(html)[0].description, '</script><script>alert("x")</script> & © �');
  assert.match(html, /\\u003c\/script>/);
  assert.match(html, /<p>&lt;\/script&gt;/);
});

test('prefers an existing panel but never inserts prose inside an artwork container', () => {
  for (const id of ['info-panel', 'control-panel', 'controls', 'panel']) {
    const original = document(`<div id="${id}"><button>Pause</button></div><canvas></canvas>`);
    const html = enhanceDemoHtml(original);
    verify(html, original);
    assert.match(html, /<\/details>\n<\/div><canvas>/);
    assert.doesNotMatch(html, /<details[^>]*data-demo-floating/);
  }
  for (const artwork of ['<canvas></canvas>', '<svg></svg>', '<div data-art-only-artwork></div>']) {
    const original = document(`<div id="controls">${artwork}</div>`);
    const html = enhanceDemoHtml(original);
    verify(html, original);
    assert.match(html, /<details[^>]*data-demo-floating/);
  }
});

test('missing document/title fails loudly; existing h1 and og:description can supply source text', () => {
  assert.throws(() => enhanceDemoHtml('<title>Fragment</title>'), /complete standalone/);
  assert.throws(() => enhanceDemoHtml('<html><head> </head><body> </body></html>'), /Missing source title/);
  const original = '<html><head><meta property="og:description" content="Real description"></head><body><h1>Known title</h1></body></html>';
  const html = enhanceDemoHtml(original);
  verify(html, original);
  assert.equal(schemas(html)[0].name, 'Known title');
  assert.equal(schemas(html)[0].description, 'Real description');
});

async function temporaryRoot(t) {
  // Keep every test write inside the delegated worktree, never public or the live checkout.
  const root = await fs.mkdtemp(path.join(repo, '.demo-citability-test-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  return root;
}

test('CLI processes only standalone demo indexes, reports idempotency and rejects missing output', async (t) => {
  const root = await temporaryRoot(t);
  const nested = path.join(root, 'creative-demos', 'one');
  await fs.mkdir(nested, { recursive: true });
  await fs.writeFile(path.join(nested, 'index.html'), document('<canvas></canvas>'));
  await fs.writeFile(path.join(nested, 'other.html'), 'untouched');
  await fs.writeFile(path.join(root, 'index.html'), 'untouched root');
  const script = path.join(repo, 'scripts/enhance-demo-citability.mjs');
  for (const changed of [1, 0]) {
    const result = spawnSync(process.execPath, [script, root], { encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, new RegExp(`1 standalone demos checked; ${changed} enhanced`));
  }
  assert.equal(await fs.readFile(path.join(nested, 'other.html'), 'utf8'), 'untouched');
  assert.equal(await fs.readFile(path.join(root, 'index.html'), 'utf8'), 'untouched root');
  assert.equal(spawnSync(process.execPath, [script, path.join(root, 'missing')]).status, 1);
});

test('validates all demos before writes and rejects an empty demo directory', async (t) => {
  const root = await temporaryRoot(t);
  const demos = path.join(root, 'creative-demos');
  await fs.mkdir(demos);
  await assert.rejects(enhanceDemos(root), /No standalone demos/);
  for (const slug of ['a', 'z']) await fs.mkdir(path.join(demos, slug));
  const first = path.join(demos, 'a/index.html');
  await fs.writeFile(first, document());
  await fs.writeFile(path.join(demos, 'z/index.html'), '<html>broken</html>');
  await assert.rejects(enhanceDemos(root), /creative-demos\/z\/index.html/);
  assert.equal(await fs.readFile(first, 'utf8'), document());
});

test('all existing standalone demos retain byte-identical art and gain idempotent raw citation markup', async (t) => {
  const root = await temporaryRoot(t);
  const source = path.join(repo, 'public/creative-demos');
  const originals = new Map();
  async function walk(dir, relative = '') {
    for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
      const name = path.join(relative, entry.name);
      if (entry.isDirectory()) await walk(path.join(dir, entry.name), name);
      else if (entry.isFile() && entry.name === 'index.html') {
        const original = await fs.readFile(path.join(dir, entry.name), 'utf8');
        originals.set(name, original);
        const target = path.join(root, 'creative-demos', name);
        await fs.mkdir(path.dirname(target), { recursive: true });
        await fs.writeFile(target, original);
      }
    }
  }
  await walk(source);
  assert.ok(originals.size > 100, 'exercise the real full demo corpus');
  const first = await enhanceDemos(root);
  assert.equal(first.scanned, originals.size);
  for (const [name, original] of originals) {
    const html = await fs.readFile(path.join(root, 'creative-demos', name), 'utf8');
    try { verify(html, original); } catch (error) { throw new Error(`${name}: ${error.message}`, { cause: error }); }
  }
  assert.deepEqual(await enhanceDemos(root), { scanned: originals.size, changed: 0 });
  t.diagnostic(`Verified ${originals.size} actual demo exports; ${first.changed} enhanced; second pass changed 0; original source bytes preserved.`);
});
