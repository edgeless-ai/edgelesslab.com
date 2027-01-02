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
// console / sheet failure it saw. Hidden text is accounted inside the SAME audited
// scope the static gate reads (first <article>, else first <main>, else the
// document root, plus every <h1> document-wide); hidden text outside that scope is
// page chrome (`chrome_hidden`) and the closed-nav layout exemption is the only
// exemption. A crash, timeout, missing tier or unparsable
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
  const MAX_STATES = 24;

  // Keyframes that change any property able to hide text are flagged
  // fail-closed wherever they apply to a text ancestor, so a hide narrower than
  // a sampled phase cannot pass just because no sampled instant landed on it.
  const RISKY_KEYFRAMES = (() => {
    const names = new Set();
    const risky = /(^|[;{\s])(opacity|visibility|display|clip|clip-path|transform|translate|scale|rotate|height|min-height|max-height|width|min-width|max-width|line-height|overflow|overflow-x|overflow-y|white-space|font-size|color|text-indent|text-fill-color|-webkit-text-fill-color|filter|left|right|top|bottom|inset|margin(-[a-z-]+)?|padding(-[a-z-]+)?|zoom|content-visibility|mask(-[a-z-]+)?|grid-template(-[a-z]+)?|background-clip)\s*:/i;
    const visit = (rules) => {
      for (const rule of rules || []) {
        if (rule.type === 7) {
          if (risky.test(rule.cssText || '')) names.add(String(rule.name || ''));
        } else if (rule.cssRules) {
          visit(rule.cssRules);
        }
      }
    };
    for (const sheet of document.styleSheets) {
      try {
        visit(sheet.cssRules);
      } catch (error) {
        /* unreadable sheet is reported by the stylesheet checks */
      }
    }
    return names;
  })();

  // Never let settling hide a failure: sample the page as found, then settle only
  // CSS transitions (their end state is what a reader ends on), then sample CSS
  // animations at each phase of their life (start after the delay, mid first
  // iteration, last millisecond of the first iteration, and the finite end time).
  // A risky-keyframe animation on a text ancestor is flagged regardless of phase.
  // Every sample is a vote and the worst one wins, so a transient or animated
  // hide cannot slip past a snapshot that happened while the text was visible.
  const states = [];

  function filterOpacity(cs) {
    const raw = String(cs.filter || '');
    if (!raw || raw === 'none') return 1;
    let mult = 1;
    const re = /opacity\(\s*([0-9.]+%?)\s*\)/g;
    let match;
    while ((match = re.exec(raw))) {
      const value = /%$/.test(match[1]) ? parseFloat(match[1]) / 100 : parseFloat(match[1]);
      if (Number.isFinite(value)) mult *= Math.min(Math.max(value, 0), 1);
    }
    return mult;
  }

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
  // Alpha of a computed colour string (rgb()/rgba(), modern color()/oklch()/oklab()/lab()
  // with a /alpha slash, #rrggbbaa, or the transparent keyword); 1 when unparsable so
  // an unknown colour syntax never silently counts as transparent.
  function alphaOf(color) {
    const text = String(color || '').trim().toLowerCase();
    if (!text) return 1;
    if (text === 'transparent') return 0;
    const parseAlpha = (raw) => {
      const alpha = /%$/.test(raw) ? parseFloat(raw) / 100 : parseFloat(raw);
      if (!Number.isFinite(alpha)) return null;
      return Math.min(1, Math.max(0, alpha));
    };
    const rgb = /^rgba?\((.+)\)$/.exec(text);
    if (rgb) {
      const parts = rgb[1].split(/[,/]/).map((part) => part.trim()).filter((part) => part !== '');
      if (parts.length < 4) return 1;
      const alpha = parseAlpha(parts[3]);
      return alpha === null ? 1 : alpha;
    }
    const slash = text.lastIndexOf('/');
    if (slash !== -1) {
      const tail = text.slice(slash + 1).replace(/\)+\s*$/, '').trim();
      if (/^-?(?:[0-9]*\.)?[0-9]+%?$/.test(tail)) {
        const alpha = parseAlpha(tail);
        if (alpha !== null) return alpha;
      }
      return 0; // an alpha we cannot parse is treated as fully transparent (fail closed)
    }
    const hex = /^#([0-9a-f]{8})$/.exec(text);
    if (hex) return parseInt(hex[1].slice(6), 16) / 255;
    return 1;
  }

  // A hidden text node: any ancestor (or the text node's own box) has no box, is
  // display:none / visibility:hidden / content-visibility:hidden, is clipped or
  // clipped away (clip / clip-path), is moved off the horizontal viewport, has
  // transparent text paint, negative text-indent, or an effective opacity < 0.1 —
  // i.e. the text is not painted at this viewport without JavaScript running.
  // The 1px + clip-path idiom (visually-hidden / sr-only) is reported separately as
  // `sr-only-clip@` so it is never exemptible: sr-only text in the audited scope is
  // hidden text (outside the scope it is chrome, reported in chrome_hidden).
  function hiddenReasons(node, el) {
    const reasons = [];
    let effectiveOpacity = 1;
    const range = document.createRange();
    range.selectNodeContents(node);
    const rects = [...range.getClientRects()];
    for (let cur = el; cur && cur.nodeType === 1; cur = cur.parentElement) {
      const cs = getComputedStyle(cur);
      if (cs.display === 'none') {
        reasons.push('display:none@' + describe(cur));
        continue;
      }
      // A closed <details> paints only its own <summary>: every other descendant is
      // hidden by the UA (not by CSS), so prose parked in a closed details fails.
      if (cur.tagName === 'DETAILS' && !cur.open) {
        const own = cur.querySelector(':scope > summary');
        if (!own || !own.contains(el)) reasons.push('closed-details@' + describe(cur));
      }
      if (cs.visibility === 'hidden' || cs.visibility === 'collapse') reasons.push('visibility:' + cs.visibility + '@' + describe(cur));
      if (cs.contentVisibility === 'hidden') reasons.push('content-visibility:hidden@' + describe(cur));
      // Overflow clipping: an ancestor whose overflow-x/y clips and whose box is a
      // 1px stub (the overflow-only visually-hidden idiom) or does not overlap any
      // text rect hides the text just as clip/clip-path does.
      const clipX = cs.overflowX === 'hidden' || cs.overflowX === 'clip';
      const clipY = cs.overflowY === 'hidden' || cs.overflowY === 'clip';
      if ((clipX || clipY) && rects.length) {
        const cb = cur.getBoundingClientRect();
        if (cb.width <= 1 || cb.height <= 1) {
          reasons.push('sr-only-overflow@' + describe(cur));
        } else {
          const overlaps = rects.some((r) => r.left < cb.right - 1 && r.right > cb.left + 1 && r.top < cb.bottom - 1 && r.bottom > cb.top + 1);
          if (!overlaps) reasons.push('overflow-clip@' + describe(cur));
        }
      }
      const opacity = Number(cs.opacity);
      if (Number.isFinite(opacity)) effectiveOpacity *= Math.min(Math.max(opacity, 0), 1);
      effectiveOpacity *= filterOpacity(cs);
      const anims = String(cs.animationName || 'none').split(',').map((part) => part.trim()).filter((part) => part && part !== 'none');
      for (const name of anims) {
        if (RISKY_KEYFRAMES.has(name)) reasons.push('animated:' + name + '@' + describe(cur));
      }
      if (cs.clipPath && cs.clipPath !== 'none') {
        const box = cur.getBoundingClientRect();
        const srOnly = box.width <= 1 || box.height <= 1;
        reasons.push((srOnly ? 'sr-only-clip@' : 'clip-path:inset@') + describe(cur));
      }
      if (cs.clip && cs.clip !== 'auto') {
        const box = cur.getBoundingClientRect();
        const srOnly = box.width <= 1 || box.height <= 1;
        reasons.push((srOnly ? 'sr-only-clip@' : 'clip:rect@') + describe(cur));
      }
      if (cur === el) {
        if (parseFloat(cs.textIndent) < 0) reasons.push('negative-text-indent@' + describe(cur));
        const bgClip = String(cs.webkitBackgroundClip || cs.backgroundClip || '');
        const textPaintedByBackground = /text/.test(bgClip);
        if (!textPaintedByBackground && alphaOf(cs.color) < 0.1) reasons.push('transparent-color@' + describe(cur));
        const fill = cs.webkitTextFillColor;
        if (!textPaintedByBackground && fill && alphaOf(fill) < 0.1) reasons.push('transparent-text-fill@' + describe(cur));
      }
      if (cs.display === 'contents') continue;
      const r = cur.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) reasons.push('zero-box@' + describe(cur));
    }
    if (effectiveOpacity < 0.1) reasons.push('effective-opacity:' + effectiveOpacity.toFixed(3));
    const viewportWidth = window.innerWidth || document.documentElement.clientWidth || 0;
    if (!rects.length || rects.every((r) => r.width === 0 || r.height === 0)) reasons.push('zero-text-box');
    else if (viewportWidth > 0 && rects.every((r) => r.right <= 0 || r.left >= viewportWidth)) reasons.push('offscreen-horizontal');
    else if (rects.every((r) => r.bottom <= 0)) reasons.push('offscreen-top');
    return reasons;
  }

  // Audited text scope — the SAME scope the static gate reads its text from
  // (scripts/aeo/cite_test.py): the first <article> in document order, else the
  // first <main>, else the document root. The static gate also counts <h1>
  // visibility DOCUMENT-WIDE, so a hidden <h1> is audited wherever it sits.
  // Hidden text INSIDE this scope (or on a hidden <h1>) is hidden article text
  // and fails; hidden text outside the scope is page chrome, counted in
  // chrome_hidden with samples, never counted as hidden article text.
  const scopeElement = document.querySelector('article') || document.querySelector('main');
  const textScope = scopeElement ? scopeElement.tagName.toLowerCase() : 'document';
  function inAuditedScope(el) {
    if (!scopeElement) return true;
    return scopeElement === el || scopeElement.contains(el);
  }
  function isHeadingText(el) {
    return !!(el.closest && el.closest('h1'));
  }

  // The single allowed exemption is structural and never keyed on a route, a
  // class or a label value:
  //  * nav-closed-disclosure — a LAYOUT-hidden short label of an interactive
  //    control (a link/button/summary) inside a <nav> whose every
  //    button[aria-expanded] reads exactly "false"; any other value (missing,
  //    "true", "", "mixed") voids the exemption, and the label may not contain
  //    block-level content. The exemption is strictly layout-only: an sr-only
  //    clip inside that scope never borrows it.
  // There is NO page-wide visually-hidden tolerance: the 1px + clip-path sr-only
  // idiom is hidden text. Inside the audited scope, or on an <h1>, an sr-only
  // control label, clipped prose or a clipped long link is hidden text and
  // fails; outside the scope it is chrome and lands in chrome_hidden.
  function closedNavScope(el) {
    const nav = el.closest('nav');
    if (!nav) return null;
    const controls = [...nav.querySelectorAll('button[aria-expanded]')];
    if (!controls.length) return null;
    if (!controls.every((c) => String(c.getAttribute('aria-expanded') || '').trim().toLowerCase() === 'false')) return null;
    return nav;
  }
  function classifyHidden(el, text, reasons) {
    const label = el.closest('a, button, summary');
    if (!label) return null;
    const labelText = (label.textContent || '').replace(/\s+/g, ' ').trim();
    if (!text || text.length > 40 || labelText.length > 40) return null;
    if (label.querySelector('p, div, article, section, li, ul, ol, h1, h2, h3, h4, h5, h6, blockquote, pre, td, th, dd, dt, figcaption, main, header, footer, nav')) return null;
    const isLayout = (r) => r.startsWith('display:none@') || r.startsWith('zero-box@') || r === 'zero-text-box';
    const isSrOnly = (r) => r.startsWith('sr-only-clip@') || r.startsWith('sr-only-overflow@');
    if (reasons.some(isSrOnly)) return null;
    if (!reasons.every(isLayout)) return null;
    return closedNavScope(el) ? 'nav-closed-disclosure' : null;
  }


  const facts = {
    text_nodes: 0,
    visible_text_nodes: 0,
    hidden_count: 0,
    exempt_chrome_hidden: 0,
    gate_excluded_text_nodes: 0,
    hidden_samples: [],
    exempt_samples: [],
    chrome_hidden: 0,
    chrome_samples: [],
    text_scope: textScope,
    observed_width: window.innerWidth,
    sheets_total: document.styleSheets.length,
    sheets_unloaded: [],
    stylesheet_links: 0,
  };

  for (const link of document.querySelectorAll('link[rel~="stylesheet" i]')) {
    facts.stylesheet_links += 1;
    if (link.sheet === null) facts.sheets_unloaded.push(link.getAttribute('href') || '(inline href)');
  }

  function sample() {
    const found = {
      text_nodes: 0,
      visible_text_nodes: 0,
      hidden_count: 0,
      exempt_chrome_hidden: 0,
      gate_excluded_text_nodes: 0,
      hidden_samples: [],
      exempt_samples: [],
      chrome_hidden: 0,
      chrome_samples: [],
    };
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.nodeValue.replace(/\s+/g, ' ').trim();
      if (!text) continue;
      const el = node.parentElement;
      if (!el) continue;
      found.text_nodes += 1;
      // The static gate reads no text out of a never-rendered tag, the `hidden`
      // attribute, aria-hidden="true" or an inline display:none / visibility:hidden
      // subtree; measured accounting mirrors that exclusion exactly.
      if (gateExclusion(el)) {
        found.gate_excluded_text_nodes += 1;
        continue;
      }
      const reasons = hiddenReasons(node, el);
      if (!reasons.length) {
        found.visible_text_nodes += 1;
        continue;
      }
      const kind = classifyHidden(el, text, reasons);
      if (kind === 'nav-closed-disclosure') {
        found.exempt_chrome_hidden += 1;
        if (found.exempt_samples.length < MAX_SAMPLES) found.exempt_samples.push({ text: text.slice(0, 80), exemption: kind, element: describe(el) });
        continue;
      }
      if (!inAuditedScope(el) && !isHeadingText(el)) {
        found.chrome_hidden += 1;
        if (found.chrome_samples.length < MAX_SAMPLES) found.chrome_samples.push({ text: text.slice(0, 80), reasons: reasons.slice(0, 4), element: describe(el) });
        continue;
      }
      found.hidden_count += 1;
      if (found.hidden_samples.length < MAX_SAMPLES) {
        found.hidden_samples.push({ text: text.slice(0, 80), reasons: reasons.slice(0, 4), element: describe(el) });
      }
    }
    return found;
  }

  const isTransition = (anim) => typeof CSSTransition !== 'undefined' && anim instanceof CSSTransition;

  states.push(sample());
  let anims = [];
  try {
    if (typeof document.getAnimations === 'function') {
      const all = document.getAnimations();
      for (const anim of all) {
        if (isTransition(anim)) {
          try { anim.finish(); } catch (error) { /* ignore */ }
        }
      }
      void document.documentElement.offsetHeight;
      states.push(sample());
      anims = all.filter((anim) => !isTransition(anim));
    }
  } catch (error) { /* unsupported: keep the as-found sample */ }

  for (const anim of anims) {
    if (states.length >= MAX_STATES) break;
    try {
      const running = anim.playState === 'running';
      const timing = anim.effect && anim.effect.getComputedTiming ? anim.effect.getComputedTiming() : null;
      const duration = timing && Number.isFinite(Number(timing.duration)) ? Number(timing.duration) : 0;
      const delay = timing && Number.isFinite(Number(timing.delay)) ? Number(timing.delay) : 0;
      const base = Math.max(0, delay);
      const times = new Set();
      if (duration > 0) {
        times.add(base);
        times.add(base + duration * 0.5);
        times.add(Math.max(base, base + duration - 1));
      } else {
        times.add(base);
      }
      if (timing && Number.isFinite(timing.endTime)) times.add(Math.max(0, timing.endTime));
      for (const time of [...times].sort((x, y) => x - y)) {
        try {
          anim.pause();
          anim.currentTime = time;
        } catch (error) { /* ignore single phase */ }
        void document.documentElement.offsetHeight;
        states.push(sample());
        if (states.length >= MAX_STATES) break;
      }
      if (running) { try { anim.play(); } catch (error) { /* ignore */ } }
    } catch (error) { /* ignore single animation */ }
  }

  const worst = states.reduce((best, cur) => (cur.hidden_count > best.hidden_count ? cur : best), states[0]);
  facts.text_nodes = Math.min(...states.map((state) => state.text_nodes));
  facts.visible_text_nodes = Math.min(...states.map((state) => state.visible_text_nodes));
  facts.hidden_count = worst.hidden_count;
  facts.hidden_samples = worst.hidden_samples;
  facts.exempt_chrome_hidden = Math.max(...states.map((state) => state.exempt_chrome_hidden));
  const maxExempt = Math.max(...states.map((state) => state.exempt_chrome_hidden));
  facts.exempt_samples = (states.find((state) => state.exempt_chrome_hidden === maxExempt) || states[0]).exempt_samples;
  facts.gate_excluded_text_nodes = Math.max(...states.map((state) => state.gate_excluded_text_nodes));
  facts.chrome_hidden = Math.max(...states.map((state) => state.chrome_hidden));
  const maxChrome = facts.chrome_hidden;
  facts.chrome_samples = (states.find((state) => state.chrome_hidden === maxChrome) || states[0]).chrome_samples;
  return facts;
}

function blankFacts(route, width) {
  return {
    route,
    width,
    error: null,
    final_url: null,
    navigated_away: false,
    text_nodes: 0,
    visible_text_nodes: 0,
    hidden_count: 0,
    exempt_chrome_hidden: 0,
    gate_excluded_text_nodes: 0,
    chrome_hidden: 0,
    text_scope: null,
    observed_width: null,
    hidden_samples: [],
    exempt_samples: [],
    chrome_samples: [],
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

// Merge the light and dark colour-scheme snapshots of one page: worst case wins.
function mergeFacts(light, dark) {
  const pick = dark.hidden_count > light.hidden_count ? dark : light;
  return {
    ...pick,
    text_nodes: Math.min(light.text_nodes, dark.text_nodes),
    visible_text_nodes: Math.min(light.visible_text_nodes, dark.visible_text_nodes),
    hidden_count: Math.max(light.hidden_count, dark.hidden_count),
    exempt_chrome_hidden: Math.max(light.exempt_chrome_hidden, dark.exempt_chrome_hidden),
    gate_excluded_text_nodes: Math.max(light.gate_excluded_text_nodes, dark.gate_excluded_text_nodes),
    hidden_samples: pick.hidden_samples,
    exempt_samples: dark.exempt_chrome_hidden > light.exempt_chrome_hidden ? dark.exempt_samples : light.exempt_samples,
    chrome_hidden: Math.max(light.chrome_hidden || 0, dark.chrome_hidden || 0),
    chrome_samples: (dark.chrome_hidden || 0) > (light.chrome_hidden || 0) ? (dark.chrome_samples || []) : (light.chrome_samples || []),
    text_scope: light.text_scope === dark.text_scope ? light.text_scope : null,
    observed_width: light.observed_width === dark.observed_width ? light.observed_width : -1,
    sheets_total: Math.min(light.sheets_total, dark.sheets_total),
    stylesheet_links: Math.max(light.stylesheet_links, dark.stylesheet_links),
    sheets_unloaded: [...new Set([...(light.sheets_unloaded || []), ...(dark.sheets_unloaded || [])])],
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
    const light = await page.evaluate(measureInPage);
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.waitForTimeout(50);
    const dark = await page.evaluate(measureInPage);
    Object.assign(facts, mergeFacts(light, dark));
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
