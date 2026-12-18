import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';

// Approved index source: content/lia/lia-public-index-v0.1.md. The reader is separate.
export const INDEX_ROUTES = [
  '/lia/building-an-instrument-that-can-say-no/',
  '/lia/founding-text/',
  '/creative-demos/code-as-a-field-of-relation/',
  '/creative-demos/the-rule-and-the-machine/',
];
export function indexParity(actual) {
  return actual.length === INDEX_ROUTES.length && new Set(actual).size === actual.length
    && INDEX_ROUTES.every(route => actual.includes(route));
}

// Identities are grounded in the cleared methods note and the linked publication metadata.
export const CITATIONS = [
  ['https://arxiv.org/abs/1901.00555', 'arxiv.org', '/abs/1901.00555', "An Introductory Guide to Fano's Inequality", ['Scarlett', 'Cevher']],
  ['https://soas-repository.worktribe.com/output/377701', 'soas-repository.worktribe.com', '/output/377701', 'Individuality and Identity in Cuneiform', ['Touillon', 'Assyrian']],
  ['https://eprints.soton.ac.uk/459924/1/229515.pdf', 'eprints.soton.ac.uk', '/(?:id/eprint/)?459924/1/229515.pdf', 'Image Processing and Hypermedia Tools for Archaeological Classification', ['Peter Durham', 'shape information', '1996']],
  ['https://xtf.lib.virginia.edu/xtf/view?docId=StudiesInBiblio%2FuvaBook%2Ftei%2Fsibv020.xml;chunk.id=vol020.12;toc.depth=1;toc.id=;brand=default', 'xtf.lib.virginia.edu', '/xtf/view', 'Kable', ['Jaggard', 'justification']],
  ['https://doi.org/10.1609/icwsm.v11i1.14870', 'ojs.aaai.org', '/index.php/ICWSM/article/view/14870', 'Tracing the Use of Practices Through Networks of Collaboration', ['Abstract', 'practices']],
  ['https://researchfragments.blogspot.com/2011/10/shape-of-incunable-survival.html', 'researchfragments.blogspot.com', '/2011/10/shape-of-incunable-survival.html', 'The Shape of Incunable Survival', ['McIntyre', 'Needham']],
  ['https://doi.org/10.1093/llc/fqac037', 'academic.oup.com', '/dsh/article/38/1/1/6644524', 'Bias and representativeness in digitized newspaper collections', ['Beelen', 'British provincial newspapers', 'Victorian newspaper press directories']],
  ['https://dhq.digitalhumanities.org/vol/10/4/000268/000268.html', 'dhq.digitalhumanities.org', '/vol/10/4/000268/000268.html', 'Machine Reading the Primeros Libros', ['OCR', 'Abstract']],
  ['https://petsymposium.org/popets/2021/popets-2021-0080.php', 'petsymposium.org', '/popets/2021/popets-2021-0080.php', 'Supervised Authorship Segmentation of Open Source Code Projects', ['Abstract', 'authorship']],
  ['https://git-scm.com/docs/git-blame', 'git-scm.com', '/docs/git-blame', 'git-blame', ['DESCRIPTION', 'revision']],
  ['https://arxiv.org/abs/1308.6101', 'arxiv.org', '/abs/1308.6101', 'Pattern formation in individual-based systems with time-varying parameters', ['Ashcroft', 'Galla']],
].map(([href, host, path, identity, terms]) => ({ href, host, path, identity, terms }));
export const ARCHIVES = new Map([
  [CITATIONS[1].href, '20251009090818'],
  [CITATIONS[2].href, '20251024164215'],
  [CITATIONS[6].href, '20260702192339'],
]);
export function archiveUrl(spec) {
  const source = spec === CITATIONS[6] ? `https://${spec.host}${spec.path}` : spec.href;
  return `https://web.archive.org/web/${ARCHIVES.get(spec.href)}id_/${source}`;
}
export async function bounded(operation, milliseconds, label) {
  let timer;
  try {
    return await Promise.race([operation, new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`${label} deadline exceeded`)), milliseconds); })]);
  } finally { clearTimeout(timer); }
}
export const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const normalize = text => text.toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim();
export function challengePage(title = '', text = '') {
  return /^(loading(?:\s|\.{3})|just a moment|security verification|ensuring the security)/i.test(title.trim())
    || /verify (?:that )?you are human|checking your browser|enable javascript and cookies to continue|access denied|making sure you.re not a bot|anubis.*challenge/i.test(text);
}
export function assessContent(spec, snapshot, { archive = false } = {}) {
  const reject = reason => ({ ok: false, reason, expectedIdentity: spec.identity });
  if (snapshot.error) return reject('transport-error');
  const age = Date.now() - Date.parse(snapshot.observedAt);
  if (!/^[a-f0-9]{64}$/.test(snapshot.sha256 || '') || !Number.isFinite(age) || age < -5000 || age > 120000) return reject('missing-fresh-content-evidence');
  if (!(snapshot.status === 200 || (spec === CITATIONS[3] && snapshot.status === 202))) return reject('http-status');
  let url;
  try { url = new URL(snapshot.finalUrl); } catch { return reject('invalid-final-url'); }
  if (archive) {
    // Exact snapshot URL, not a calendar, redirect shell, or arbitrary archived page.
    const stamp = ARCHIVES.get(spec.href);
    if (!stamp || snapshot.finalUrl !== archiveUrl(spec)) return reject('wrong-archive-url');
  } else if (url.protocol !== 'https:' || url.host !== spec.host
    || !new RegExp(`^${spec.path.replaceAll('.', '\\.')}\\/?$`).test(url.pathname)
    || (spec === CITATIONS[3] && url.search !== new URL(spec.href).search)) return reject('wrong-source-url');
  if (challengePage(snapshot.title, snapshot.text)) return reject('challenge-or-loading');
  if (spec === CITATIONS[2] && (!snapshot.pdfMagic || !/application\/pdf/i.test(snapshot.contentType))) return reject('not-actual-pdf');
  const text = normalize(snapshot.text || '');
  if (text.length < 500 || !text.includes(normalize(spec.identity))
    || !spec.terms.every(term => text.includes(normalize(term)))) return reject('content-identity-mismatch');
  return { ok: true, reason: archive ? 'archived-content-only' : 'original-source-content', expectedIdentity: spec.identity };
}

export async function decodeBody(bytes, contentType) {
  if (/application\/pdf/i.test(contentType) && bytes.subarray(0, 5).toString() === '%PDF-') {
    // A viewer title/MIME alone is not PDF identity. Fail closed if Poppler is absent.
    const child = execFile('pdftotext', ['-', '-'], { timeout: 10000, maxBuffer: 16 * 1024 * 1024 });
    const output = new Promise((resolve, reject) => {
      let stdout = '';
      child.stdout.on('data', data => { stdout += data; });
      child.on('error', reject);
      child.on('close', code => code === 0 ? resolve(stdout) : reject(new Error(`pdftotext exit ${code}`)));
      child.stdin.on('error', reject);
    });
    child.stdin.end(bytes);
    return { title: '', text: await output, pdfMagic: true };
  }
  const html = bytes.toString('utf8');
  const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '';
  const text = html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]*>/g, ' ').replace(/&(?:nbsp|#160);/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"');
  return { title, text, pdfMagic: false };
}

// One navigation, then bounded observation of that navigation's JS challenge, never reload-until-green.
export async function browserRecheck(chromium, spec, { profile, headed = false, save, polls = 10, interval = 4000 } = {}) {
  let context;
  const result = { method: 'browser', href: spec.href, observations: [], ok: false };
  try {
    context = await chromium.launchPersistentContext(profile, { channel: 'chrome', headless: !headed, timeout: 20000, args: ['--disable-blink-features=AutomationControlled'] });
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    let latest;
    let pdfBodyAttempted = false;
    let pending = Promise.resolve();
    page.on('response', response => {
      if (!response.request().isNavigationRequest() || response.frame() !== page.mainFrame()) return;
      pending = pending.then(async () => {
        const snapshot = { method: 'browser-response', status: response.status(), finalUrl: response.url(), contentType: response.headers()['content-type'] || '', observedAt: new Date().toISOString() };
        try {
          const bytes = await bounded(response.body(), 10000, 'response-body');
          Object.assign(snapshot, await decodeBody(bytes, snapshot.contentType), await save(bytes));
        } catch (error) { snapshot.error = String(error); }
        result.observations.push(snapshot);
        latest = snapshot;
      });
    });
    // A failed navigation is not evidence of content, even if an earlier response was 200.
    await page.goto(spec.href, { waitUntil: 'domcontentloaded', timeout: 45000 });
    for (let i = 0; i < polls; i++) {
      await page.waitForTimeout(interval);
      await pending;
      // Chrome exposes a 601-byte PDF viewer shell as response.body() on this host.
      // Retrieve the bytes ONCE using the admitted browser session; retain the viewer observation.
      if (latest?.status === 200 && /application\/pdf/i.test(latest.contentType) && !latest.pdfMagic && !pdfBodyAttempted) {
        pdfBodyAttempted = true;
        const pdf = { method: 'browser-session-api-pdf', requestedUrl: latest.finalUrl, observedAt: new Date().toISOString() };
        try {
          const response = await context.request.get(latest.finalUrl, { timeout: 45000 });
          Object.assign(pdf, { status: response.status(), finalUrl: response.url(), contentType: response.headers()['content-type'] || '' });
          const bytes = await response.body();
          Object.assign(pdf, await save(bytes), await decodeBody(bytes, pdf.contentType));
        } catch (error) { pdf.error = String(error); }
        pdf.assessment = assessContent(spec, pdf);
        result.observations.push(pdf);
        if (pdf.assessment.ok) { result.ok = true; break; }
      }
      const title = await page.title();
      const text = await page.locator('body').innerText({ timeout: 5000 });
      const snapshot = { ...latest, title, text, finalUrl: page.url(), observedAt: new Date().toISOString() };
      // For HTML retain the rendered document as well as the original main-frame response.
      if (!/application\/pdf/i.test(latest?.contentType || '')) {
        Object.assign(snapshot, await save(Buffer.from(await page.content())));
      } else Object.assign(snapshot, { text: latest.text, pdfMagic: latest.pdfMagic });
      snapshot.assessment = assessContent(spec, snapshot);
      result.observations.push(snapshot);
      if (snapshot.assessment.ok) { result.ok = true; break; }
    }
    result.final = result.observations.at(-1);
  } catch (error) { result.error = String(error); result.ok = false; }
  finally {
    if (context) {
      try { await bounded(context.close(), 10000, 'context-close'); }
      catch (error) { result.cleanupError = String(error); result.ok = false; }
    }
  }
  return result;
}
