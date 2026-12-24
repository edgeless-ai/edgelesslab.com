import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { INDEX_ROUTES, CITATIONS, ARCHIVES, indexParity, assessContent, sha256, decodeBody, browserRecheck, bounded, archiveUrl } from './lia-probe-contract.mjs';

const oxford = CITATIONS[6];
function article(spec = oxford) {
  const text = `${spec.identity} ${spec.terms.join(' ')} ${'Substantive article content. '.repeat(40)}`;
  return { status: 200, finalUrl: `https://${spec.host}${spec.path}`, title: spec.identity, text, sha256: sha256(text), observedAt: new Date().toISOString(), contentType: 'text/html' };
}
test('exact authorized route set matches public input; missing/extra/duplicate/wrong routes fail', async () => {
  const source = await readFile(new URL('../content/lia/lia-public-index-v0.1.md', import.meta.url), 'utf8');
  const routes = [...source.matchAll(/\]\((\/[^)]+)\)/g)].map(match => match[1]);
  assert.deepEqual(routes, INDEX_ROUTES);
  assert.equal(indexParity(routes.toReversed()), true);
  for (const bad of [routes.slice(1), [...routes, '/lia/read/'], [...routes.slice(1), routes[1]], routes.map((r, i) => i ? r : '/unapproved/')]) assert.equal(indexParity(bad), false);
});
test('true article accepted, loading/challenge 200 and wrong article rejected', () => {
  assert.equal(assessContent(oxford, article()).ok, true);
  for (const title of ['Loading https://academic.oup.com/dsh/article/38/1/1/6644524', 'Just a moment...', 'Security verification', 'Ensuring the security']) assert.equal(assessContent(oxford, { ...article(), title }).ok, false);
  for (const change of [{ text: 'Verify you are human' }, { text: 'A different article '.repeat(100) }, { status: 403 }, { status: 202 }, { finalUrl: 'https://academic.oup.com/dsh/article/38/1/2/999' }, { finalUrl: 'https://other.test/' }, { error: 'navigation failed' }, { sha256: null }, { observedAt: null }, { observedAt: '2000-01-01T00:00:00Z' }, { observedAt: '2999-01-01T00:00:00Z' }]) assert.equal(assessContent(oxford, { ...article(), ...change }).ok, false);
});
test('PDF requires actual magic + decoded identity, not a MIME or blank viewer title', () => {
  const spec = CITATIONS[2];
  const snapshot = { ...article(spec), finalUrl: 'https://eprints.soton.ac.uk/id/eprint/459924/1/229515.pdf', contentType: 'application/pdf', pdfMagic: true, title: '' };
  assert.equal(assessContent(spec, snapshot).ok, true);
  for (const change of [{ pdfMagic: false }, { text: '' }, { text: 'Wrong thesis '.repeat(100) }, { contentType: 'text/html' }]) assert.equal(assessContent(spec, { ...snapshot, ...change }).ok, false);
});
test('raw HTML title/identity decode does not promote embedded script text', async () => {
  const result = await decodeBody(Buffer.from('<title>Loading https://academic.oup.com</title><script>Bias and representativeness</script><body>challenge</body>'), 'text/html');
  assert.match(result.title, /^Loading/);
  assert.doesNotMatch(result.text, /representativeness/);
});
test('archived identity is reported only as archived and does not establish original access', () => {
  const snapshot = { ...article(), finalUrl: archiveUrl(oxford) };
  assert.equal(assessContent(oxford, snapshot).ok, false);
  assert.equal(assessContent(oxford, snapshot, { archive: true }).reason, 'archived-content-only');
  assert.equal(assessContent(oxford, { ...snapshot, finalUrl: 'https://web.archive.org/' }, { archive: true }).ok, false);
});
function fakeBrowser({ launchError, navigationError, loading = false, closeError = false, spec = oxford, pdfViewer = false, pdfBytes } = {}) {
  let closed = 0, navigations = 0, waits = 0, pdfRequests = 0, onResponse;
  const frame = {};
  const page = {
    setDefaultTimeout() {}, on(event, callback) { if (event === 'response') onResponse = callback; },
    mainFrame() { return frame; },
    async goto() {
      navigations++;
      if (navigationError) throw new Error('navigation failed');
      onResponse({ request: () => ({ isNavigationRequest: () => true }), frame: () => frame, status: () => 200, url: () => pdfViewer ? 'https://eprints.soton.ac.uk/id/eprint/459924/1/229515.pdf' : article(spec).finalUrl, headers: () => ({ 'content-type': pdfViewer ? 'application/pdf' : 'text/html' }), body: async () => Buffer.from(pdfViewer ? '<embed>PDF viewer</embed>' : article(spec).text) });
    },
    async waitForTimeout() { waits++; },
    async title() { return loading ? 'Loading https://academic.oup.com' : oxford.identity; },
    locator() { return { innerText: async () => article().text }; },
    url() { return article().finalUrl; },
    async content() { return '<html>fixture</html>'; },
  };
  return {
    chromium: { async launchPersistentContext() { if (launchError) throw new Error('launch failed'); return { request: { async get() { pdfRequests++; return { status: () => 200, url: () => 'https://eprints.soton.ac.uk/id/eprint/459924/1/229515.pdf', headers: () => ({ 'content-type': 'application/pdf' }), body: async () => pdfBytes }; } }, newPage: async () => page, async close() { closed++; if (closeError) throw new Error('close failed'); } }; } },
    counts: () => ({ closed, navigations, waits, pdfRequests }),
  };
}
for (const scenario of ['launchError', 'navigationError', 'loading', 'closeError']) {
  test(`browser ${scenario} fails closed with bounded observation/cleanup`, async () => {
    const fake = fakeBrowser({ [scenario]: true });
    const result = await browserRecheck(fake.chromium, oxford, { profile: 'fixture-not-opened', save: async bytes => ({ sha256: sha256(bytes) }), polls: 3, interval: 0 });
    assert.equal(result.ok, false);
    const counts = fake.counts();
    assert.ok(counts.navigations <= 1);
    assert.ok(counts.waits <= 3);
    assert.equal(counts.closed, scenario === 'launchError' ? 0 : 1);
  });
}

test('browser positive control requires observed main-frame content, not just page title', async () => {
  const fake = fakeBrowser();
  const result = await browserRecheck(fake.chromium, oxford, { profile: 'fixture-not-opened', save: async bytes => ({ sha256: sha256(bytes) }), polls: 3, interval: 0 });
  assert.equal(result.ok, true);
  assert.equal(result.observations[0].status, 200);
  assert.deepEqual(fake.counts(), { closed: 1, navigations: 1, waits: 1, pdfRequests: 0 });
});

function syntheticPdf() {
  // Synthetic offline PDF. This is decoder coverage, never live citation proof.
  const lines = [CITATIONS[2].identity, ...CITATIONS[2].terms, ...Array(15).fill('Synthetic thesis body for offline decoder control.')];
  const stream = `BT /F1 10 Tf 20 780 Td ${lines.map(line => `(${line}) Tj 0 -12 Td`).join(' ')} ET`;
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>', `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`];
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((object, i) => { offsets.push(Buffer.byteLength(pdf)); pdf += `${i + 1} 0 obj\n${object}\nendobj\n`; });
  const start = Buffer.byteLength(pdf);
  pdf += `xref\n0 6\n0000000000 65535 f \n${offsets.slice(1).map(offset => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`;
  return Buffer.from(pdf);
}
test('actual PDF bytes decode with Poppler; malformed PDF is rejected', async () => {
  const pdf = syntheticPdf();
  const decoded = await decodeBody(Buffer.from(pdf), 'application/pdf');
  assert.equal(decoded.pdfMagic, true);
  const snapshot = { ...article(CITATIONS[2]), ...decoded, finalUrl: 'https://eprints.soton.ac.uk/459924/1/229515.pdf', contentType: 'application/pdf' };
  assert.equal(assessContent(CITATIONS[2], snapshot).ok, true);
  await assert.rejects(decodeBody(Buffer.from('%PDF-broken'), 'application/pdf'));
});

test('bounded cleanup rejects a non-resolving close without waiting indefinitely', async () => {
  await assert.rejects(bounded(new Promise(() => {}), 5, 'fixture-close'), /deadline exceeded/);
});
test('actual CLI launch failure writes fresh failed evidence; existing output cannot be reused', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'lia-cli-control-'));
  try {
    const dest = join(directory, 'evidence');
    const env = { ...process.env, LIA_HEADED: '', PLAYWRIGHT_BROWSERS_PATH: join(directory, 'no-browsers') };
    const script = fileURLToPath(new URL('./verify-lia.mjs', import.meta.url));
    const first = spawnSync(process.execPath, [script, 'http://127.0.0.1:1', dest], { env, timeout: 30000 });
    assert.equal(first.status, 1);
    const bytes = await readFile(join(dest, 'probe.json'));
    const report = JSON.parse(bytes);
    assert.match(report.errors.join(' '), /Probe execution failed/);
    assert.equal(report.citations.length, 0);
    assert.ok(report.finishedAt);
    const second = spawnSync(process.execPath, [script, 'http://127.0.0.1:1', dest], { env, timeout: 30000 });
    assert.equal(second.status, 1);
    assert.match(second.stderr.toString(), /EEXIST/);
    assert.deepEqual(await readFile(join(dest, 'probe.json')), bytes);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

for (const valid of [true, false]) {
  test(`browser PDF viewer gets exactly one session-body request: valid=${valid}`, async () => {
    const spec = CITATIONS[2];
    const fake = fakeBrowser({ spec, pdfViewer: true, pdfBytes: valid ? syntheticPdf() : Buffer.from('<html>not a PDF</html>') });
    const result = await browserRecheck(fake.chromium, spec, { profile: 'fixture-not-opened', save: async bytes => ({ sha256: sha256(bytes) }), polls: 3, interval: 0 });
    assert.equal(result.ok, valid);
    assert.equal(fake.counts().pdfRequests, 1);
    assert.equal(fake.counts().navigations, 1);
    assert.equal(result.observations[0].pdfMagic, false);
    assert.equal(result.observations[1].method, 'browser-session-api-pdf');
    if (valid) assert.equal(result.final.pdfMagic, true);
  });
}
