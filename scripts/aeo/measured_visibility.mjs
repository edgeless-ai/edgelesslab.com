#!/usr/bin/env node
// Measured static-visibility measurement for the AEO citation gate.
//
// scripts/aeo/visibility.py decides visibility from CSS alone and is intentionally
// conservative: an unknown attribute selector, a dynamic value or a conditional
// at-rule makes the whole sheet unverified. This script supplies the *measured*
// evidence used only for those generic stylesheet issues (see
// scripts/aeo/measured_visibility.py for eligibility and the verdict).
//
// It reports FACTS ONLY and never decides pass/fail: it serves a built export on
// loopback, loads each route in headless Chromium with JavaScript DISABLED at both
// required viewport tiers, and reports every hidden text node plus every network /
// console / sheet failure it saw. A crash, timeout, missing tier or unparsable
// answer is therefore a fail-closed measurement failure, not a pass.
//
// stdin:  {"exportRoot": "<abs path>", "widths": [1440, 375], "routes": ["/blog/x/", ...]}
// stdout: {"routes": {"/blog/x/": {"widths": {"1440": {...}, "375": {...}}}}, "error": null}

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.webmanifest': 'application/manifest+json',
};

// Meta refresh is neutralised so a legacy redirect stub is measured as the page it
// serves rather than followed (following it would silently measure another route).
const META_REFRESH = /<meta\b[^>]*http-equiv\s*=\s*["']?refresh["']?[^>]*>/gi;

function startServer(root) {
  const server = http.createServer((req, res) => {
    let pathname = '/';
    try {
      pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
    } catch {
      res.writeHead(400, { 'content-type': 'text/plain' });
      res.end('bad request');
      return;
    }
    const resolved = path.resolve(root, '.' + path.posix.normalize(pathname));
    if (resolved !== root && !resolved.startsWith(root + path.sep)) {
      res.writeHead(403, { 'content-type': 'text/plain' });
      res.end('forbidden');
      return;
    }
    let file = resolved;
    try {
      if (fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    } catch {
      /* missing path: fall through to the 404 below */
    }
    let body;
    try {
      body = fs.readFileSync(file);
    } catch {
      res.writeHead(404, { 'content-type': 'text/plain' });
      res.end('not found');
      return;
    }
    const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
    if (type.startsWith('text/html')) body = Buffer.from(body.toString('utf8').replace(META_REFRESH, '<!-- meta refresh neutralised -->'), 'utf8');
    res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store', 'content-length': String(body.length) });
    res.end(body);
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, origin: `http://127.0.0.1:${port}` });
    });
  });
}

// Runs inside the page. Everything it needs is defined here: it is serialised and
// evaluated over CDP, so no outer closure is available.
function measureInPage() {
  const NEVER_RENDERED = new Set(['script', 'style', 'template', 'noscript', 'head', 'title']);
  const MAX_SAMPLES = 12;

  // Structural exclusions the static parser also applies before it reads text
  // (visibility.py visible()): never-rendered tags, the `hidden` attribute,
  // aria-hidden="true" and inline display:none / visibility:hidden.
  function gateExclusion(el) {
    for (let cur = el; cur && cur.nodeType === 1; cur = cur.parentElement) {
      const tag = cur.tagName.toLowerCase();
      if (NEVER_RENDERED.has(tag)) return 'gate_excluded:tag:' + tag;
      if (cur.hasAttribute('hidden')) return 'gate_excluded:attr:hidden';
      const aria = cur.getAttribute('aria-hidden');
      if (aria && aria.toLowerCase() === 'true') return 'gate_excluded:aria-hidden';
      const inline = (cur.getAttribute('style') || '').replace(/\s+/g, '').toLowerCase();
      if (inline.includes('display:none')) return 'gate_excluded:inline-display-none';
      if (inline.includes('visibility:hidden')) return 'gate_excluded:inline-visibility-hidden';
    }
    return null;
  }

  function describe(el) {
    let name = el.tagName.toLowerCase();
    if (el.id) name += '#' + el.id;
    const cls = typeof el.className === 'string' ? el.className.trim() : '';
    if (cls) name += '.' + cls.split(/\s+/).slice(0, 3).join('.');
    return name;
  }

  // A hidden text node: any ancestor (or the text node's own box) has no box, is
  // display:none / visibility:hidden / content-visibility:hidden, or opacity 0 —
  // i.e. the text is not painted at this viewport without JavaScript running.
  function hiddenReasons(node, el) {
    const reasons = [];
    for (let cur = el; cur && cur.nodeType === 1; cur = cur.parentElement) {
      const cs = getComputedStyle(cur);
      if (cs.display === 'none') {
        reasons.push('display:none@' + describe(cur));
        continue;
      }
      if (cs.visibility === 'hidden' || cs.visibility === 'collapse') reasons.push('visibility:' + cs.visibility + '@' + describe(cur));
      if (cs.contentVisibility === 'hidden') reasons.push('content-visibility:hidden@' + describe(cur));
      if (Number(cs.opacity) === 0) reasons.push('opacity:0@' + describe(cur));
      if (cs.display === 'contents') continue;
      const r = cur.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) reasons.push('zero-box@' + describe(cur));
    }
    const range = document.createRange();
    range.selectNodeContents(node);
    const rects = [...range.getClientRects()];
    if (!rects.length || rects.every((r) => r.width === 0 || r.height === 0)) reasons.push('zero-text-box');
    return reasons;
  }

  // The single allowed exception: labels of a closed mobile-menu disclosure inside
  // a <nav>. Matched on structure alone — never on a route, a label or a class:
  //  * inside a <nav> that has a button[aria-expanded], none of which is open;
  //  * the text belongs to an interactive label (a link/button/summary), not to
  //    arbitrary prose that a hidden panel might conceal;
  //  * it is hidden only by layout (display:none / zero box), not by opacity,
  //    visibility or content-visibility tricks.
  // If any disclosure control in that nav is open, the exception is void.
  function closedMenuChrome(el, reasons) {
    if (!reasons.every((r) => r.startsWith('display:none@') || r.startsWith('zero-box@') || r === 'zero-text-box')) return null;
    if (!el.closest('a, button, summary')) return null;
    const nav = el.closest('nav');
    if (!nav) return null;
    const controls = [...nav.querySelectorAll('button[aria-expanded]')];
    if (!controls.length) return null;
    if (controls.some((c) => c.getAttribute('aria-expanded') === 'true')) return null;
    return 'nav-closed-disclosure';
  }

  const facts = {
    text_nodes: 0,
    visible_text_nodes: 0,
    hidden_count: 0,
    exempt_chrome_hidden: 0,
    gate_excluded_text_nodes: 0,
    hidden_samples: [],
    exempt_samples: [],
    sheets_total: document.styleSheets.length,
    sheets_unloaded: [],
    stylesheet_links: 0,
  };

  for (const link of document.querySelectorAll('link[rel~="stylesheet" i]')) {
    facts.stylesheet_links += 1;
    if (link.sheet === null) facts.sheets_unloaded.push(link.getAttribute('href') || '(inline href)');
  }

  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.nodeValue.replace(/\s+/g, ' ').trim();
    if (!text) continue;
    const el = node.parentElement;
    if (!el) continue;
    facts.text_nodes += 1;
    if (gateExclusion(el)) {
      facts.gate_excluded_text_nodes += 1;
      continue;
    }
    const reasons = hiddenReasons(node, el);
    if (!reasons.length) {
      facts.visible_text_nodes += 1;
      continue;
    }
    const exempt = closedMenuChrome(el, reasons);
    if (exempt) {
      facts.exempt_chrome_hidden += 1;
      if (facts.exempt_samples.length < MAX_SAMPLES) facts.exempt_samples.push({ text: text.slice(0, 80), exemption: exempt, element: describe(el) });
      continue;
    }
    facts.hidden_count += 1;
    if (facts.hidden_samples.length < MAX_SAMPLES) {
      facts.hidden_samples.push({ text: text.slice(0, 80), reasons: reasons.slice(0, 4), element: describe(el) });
    }
  }
  return facts;
}

function blankFacts(route, width) {
  return {
    route,
    width,
    error: null,
    final_url: null,
    navigated_away: null,
    text_nodes: 0,
    visible_text_nodes: 0,
    hidden_count: 0,
    exempt_chrome_hidden: 0,
    gate_excluded_text_nodes: 0,
    hidden_samples: [],
    exempt_samples: [],
    sheets_total: 0,
    stylesheet_links: 0,
    sheets_unloaded: [],
    console_errors: [],
    page_errors: [],
    failed_responses: [],
    failed_requests: [],
    remote_requests: [],
  };
}

async function measureRoute(context, origin, route, width) {
  const facts = blankFacts(route, width);
  const page = await context.newPage();
  const aborted = new Set();
  try {
    await page.route('**/*', (intercepted) => {
      const url = intercepted.request().url();
      if (url.startsWith(origin + '/') || url === origin) return intercepted.continue();
      facts.remote_requests.push(url);
      aborted.add(url);
      return intercepted.abort();
    });
    page.on('console', (msg) => {
      if (msg.type() === 'error') facts.console_errors.push(msg.text().slice(0, 300));
    });
    page.on('pageerror', (error) => facts.page_errors.push(String((error && error.message) || error).slice(0, 300)));
    page.on('requestfailed', (request) => {
      if (aborted.has(request.url())) return;
      const type = request.resourceType();
      if (type !== 'stylesheet' && type !== 'document') return;
      facts.failed_requests.push({ url: request.url(), resource_type: type, failure: String((request.failure() || {}).errorText || 'failed') });
    });
    page.on('response', (response) => {
      if (response.status() < 400) return;
      const type = response.request().resourceType();
      if (type !== 'stylesheet' && type !== 'document') return;
      facts.failed_responses.push({ url: response.url(), status: response.status(), resource_type: type });
    });
    await page.goto(origin + route, { waitUntil: 'load', timeout: 30000 });
    await page.waitForTimeout(150);
    facts.final_url = page.url();
    if (facts.final_url !== origin + route) facts.navigated_away = facts.final_url;
    Object.assign(facts, await page.evaluate(measureInPage));
  } catch (error) {
    facts.error = String((error && error.message) || error).slice(0, 500);
  } finally {
    await page.close().catch(() => {});
  }
  return facts;
}

async function main() {
  const input = JSON.parse(fs.readFileSync(0, 'utf8'));
  const exportRoot = path.resolve(input.exportRoot);
  const widths = Array.isArray(input.widths) ? input.widths.map(Number) : [1440, 375];
  const routes = Array.isArray(input.routes) ? input.routes : [];
  const out = { routes: {}, error: null };
  if (!fs.existsSync(exportRoot)) {
    out.error = 'export root missing: ' + exportRoot;
    process.stdout.write(JSON.stringify(out));
    return;
  }
  const { server, origin } = await startServer(exportRoot);
  let browser = null;
  try {
    browser = await chromium.launch();
    const contexts = {};
    for (const width of widths) {
      contexts[width] = await browser.newContext({ javaScriptEnabled: false, viewport: { width, height: 900 }, deviceScaleFactor: 1 });
    }
    for (const route of routes) {
      out.routes[route] = { widths: {} };
      for (const width of widths) {
        out.routes[route].widths[String(width)] = await measureRoute(contexts[width], origin, route, width);
      }
    }
    for (const context of Object.values(contexts)) await context.close().catch(() => {});
  } catch (error) {
    out.error = String((error && error.message) || error).slice(0, 500);
  } finally {
    if (browser) await browser.close().catch(() => {});
    server.close();
  }
  process.stdout.write(JSON.stringify(out));
}

main().catch((error) => {
  process.stdout.write(JSON.stringify({ routes: {}, error: String((error && error.stack) || error).slice(0, 800) }));
  process.exitCode = 1;
});
