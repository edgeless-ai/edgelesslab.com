import { chromium } from '@playwright/test';
import { mkdir, writeFile, mkdtemp, rm, readFile } from 'node:fs/promises';
import { resolve, join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { INDEX_ROUTES, CITATIONS, ARCHIVES, indexParity, sha256, decodeBody, assessContent, browserRecheck, bounded, archiveUrl } from './lia-probe-contract.mjs';

// Run against the static export first, then the custom domain after deployment.
const base = process.argv[2] || 'http://127.0.0.1:8877';
const dest = process.argv[3] || 'evidence/lia';
// Exclusive destination prevents stale success/screenshot reuse. Each invocation owns its evidence.
await mkdir(dirname(dest), { recursive: true });
await mkdir(dest, { recursive: false, mode: 0o700 });
const results = { base, startedAt: new Date().toISOString(), sourceSha256: sha256(await readFile(new URL(import.meta.url))), contractSha256: sha256(await readFile(new URL('./lia-probe-contract.mjs', import.meta.url))), indexExpected: INDEX_ROUTES, routes: [], citations: [], screenshots: [], errors: [] };
let browser;
let profile;
let lock;
let ownProfile = false;
let sequence = 0;
async function save(bytes) {
  const filename = `content-${String(++sequence).padStart(4, '0')}.bin`;
  await writeFile(join(dest, filename), bytes, { flag: 'wx', mode: 0o600 });
  return { sha256: sha256(bytes), bytes: bytes.length, evidence: filename };
}
async function requestContent(request, href, method) {
  const entry = { method, requestedUrl: href, observedAt: new Date().toISOString() };
  try {
    const response = await request.get(href, { timeout: 45000 });
    Object.assign(entry, { status: response.status(), finalUrl: response.url(), contentType: response.headers()['content-type'] || '' });
    const bytes = await response.body();
    Object.assign(entry, await save(bytes), await decodeBody(bytes, entry.contentType));
  } catch (error) { entry.error = String(error); }
  return entry;
}
const check = (ok, message) => { if (!ok) results.errors.push(message); };
try {
  browser = await chromium.launch(process.env.LIA_HEADED === '1' ? { channel: 'chrome', headless: false, timeout: 20000 } : { timeout: 20000 });
  const page = await browser.newPage();
  for (const width of [375, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    const response = await page.goto(`${base}/lia/`);
    check(response.status() === 200, '/lia/ must return 200');
    await page.screenshot({ path: `${dest}/lia-${width}.png`, fullPage: true });
    results.screenshots.push(`lia-${width}.png`);
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Landing overflow at ${width}`);
  }
  const links = await page.locator('[data-lia-index] a').evaluateAll(nodes => nodes.map(n => n.getAttribute('href')));
  results.indexActual = links;
  check(indexParity(links), 'Index must exactly match the authorized public route set (no missing, extra or duplicate links)');
  for (const href of links) {
    const response = await page.request.get(`${base}${href}`);
    results.routes.push({ href, status: response.status() });
    check(response.status() === 200, `Indexed route failed: ${href}`);
  }
  // Long-form reader is a distinct public route, not an index artifact.
  const reader = await page.goto(`${base}/lia/read/`);
  results.routes.push({ href: '/lia/read/', status: reader?.status() });
  check(reader?.status() === 200 && /Latent\s+Information\s+Archaeology/i.test(await page.locator('h1').innerText()), 'Long-form reader unavailable or wrong identity');
  const note = '/lia/building-an-instrument-that-can-say-no/';
  await page.goto(`${base}${note}`);
  check(await page.locator('h1').innerText() === 'Building an Instrument That Can Say No', 'Field note heading missing');
  const citations = await page.locator('article a[href^="https:"]').evaluateAll(nodes => nodes.map(n => n.href));
  check(citations.length === 11, 'Expected eleven cleared citation links');
  check(citations.length === CITATIONS.length && CITATIONS.every(spec => citations.includes(spec.href)) && new Set(citations).size === citations.length, 'Citation href set differs from cleared sources');
  for (const href of citations) {
    const spec = CITATIONS.find(item => item.href === href);
    if (!spec) { check(false, `Unrecognized citation: ${href}`); continue; }
    const api = await requestContent(page.request, href, 'original-api');
    api.assessment = assessContent(spec, api);
    const entry = { href, api, originalOk: api.assessment.ok };
    // Preserve the initial response even on success after browser recovery.
    if (!entry.originalOk) {
      if (!profile) {
        if (process.env.LIA_CITATION_PROFILE) {
          profile = resolve(process.env.LIA_CITATION_PROFILE);
          const candidateLock = `${profile}.lia-probe-lock`;
          await mkdir(candidateLock);
          lock = candidateLock; // No overlapping probe users of a shared persistent profile.
        } else {
          profile = await mkdtemp(join(tmpdir(), 'lia-citation-'));
          ownProfile = true;
        }
      }
      entry.browser = await browserRecheck(chromium, spec, { profile, headed: process.env.LIA_HEADED === '1', save });
      entry.originalOk = entry.browser.ok;
    }
    if (!entry.originalOk && ARCHIVES.has(href)) {
      entry.archive = await requestContent(page.request, archiveUrl(spec), 'wayback-archive-only');
      entry.archive.assessment = assessContent(spec, entry.archive, { archive: true });
    }
    entry.acceptance = entry.originalOk ? 'original-source-verified' : 'UNRESOLVED-original-source-access';
    results.citations.push(entry);
    // Archives are useful evidence, NEVER a waiver or original HTTP200.
    check(entry.originalOk, `Citation original-source identity/access unresolved: ${href}`);
    await writeFile(join(dest, 'probe.json'), JSON.stringify(results, null, 2));
  }
  for (const route of ['/lia/', note]) {
    await page.goto(`${base}${route}`);
    const text = await page.locator('main').innerText();
    check(!/\/Users\/|research\/|audits\/|D-0\d\d|t_[a-f0-9]{8}|\b[a-f0-9]{40,64}\b/.test(text), `Private provenance leaked: ${route}`);
    for (const width of [375, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Overflow ${route} at ${width}`);
      if (route === note) {
        await page.screenshot({ path: `${dest}/field-note-${width}.png`, fullPage: true });
        results.screenshots.push(`field-note-${width}.png`);
      }
    }
  }
  await page.goto(`${base}/field-notes/`);
  const schema = await page.locator('script[type="application/ld+json"]').allTextContents();
  const collection = schema.map(JSON.parse).find(s => s['@type'] === 'CollectionPage');
  check(collection.itemListElement.some(item => item.url === `https://edgelesslab.com${note}`), 'Field note absent from archive registry');
  check(collection.numberOfItems === collection.itemListElement.length, 'Schema count must match registry');
  check(await page.locator(`[data-editorial-note] a[href="${note}"]`).count() === 1, 'Field note missing from archive DOM');
} catch (error) {
  check(false, `Probe execution failed: ${error}`);
} finally {
  try { if (browser) await bounded(browser.close(), 10000, 'browser-close'); }
  catch (error) { check(false, `Browser cleanup failed: ${error}`); }
  if (ownProfile) await rm(profile, { recursive: true, force: true });
  if (lock) await rm(lock, { recursive: true, force: true });
  results.finishedAt = new Date().toISOString();
  await writeFile(`${dest}/probe.json`, JSON.stringify(results, null, 2));
}
console.log(JSON.stringify(results, null, 2));
if (results.errors.length) process.exitCode = 1;
