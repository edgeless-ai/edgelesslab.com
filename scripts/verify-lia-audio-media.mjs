import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { chromium, webkit } from '@playwright/test';
import { audioEdition } from './lia-audio.mjs';

// Hosted-media gate: for each of the six players, metadata loads, playback starts,
// and seeking to duration/2 lands and keeps playing. Needs network access to the host.
const artifacts = resolve(process.env.LIA_AUDIO_ARTIFACTS || '.next/lia-audio-evidence/media');
await mkdir(artifacts, { recursive: true });
const root = resolve('out');
const server = createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const path = resolve(root, '.' + pathname + (pathname.endsWith('/') ? 'index.html' : ''));
    if (!path.startsWith(root + '/')) throw new Error('Invalid path');
    const bytes = await readFile(path);
    res.setHeader('Content-Type', ({ '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2' })[extname(path)] || 'application/octet-stream');
    res.end(bytes);
  } catch { res.writeHead(404); res.end(); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

const runs = [
  ['chromium', chromium, 1440, { viewport: { width: 1440, height: 1000 } }],
  ['chromium', chromium, 375, { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }],
  ['webkit', webkit, 1440, { viewport: { width: 1440, height: 1000 } }],
  ['webkit', webkit, 375, { viewport: { width: 375, height: 812 } }],
  ['webkit-mobile', webkit, 375, { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' }],
];

const summary = [];
let failed = false;
try {
  for (const [name, engine, width, ctxOpts] of runs) {
    const browser = await engine.launch({ headless: true, args: name === 'chromium' ? ['--autoplay-policy=no-user-gesture-required'] : [] });
    const log = [];
    try {
      const context = await browser.newContext({ ...ctxOpts, reducedMotion: 'reduce' });
      const page = await context.newPage();
      const errors = [];
      // Playwright's WebKit mobile emulation lacks the native media-controls placard icons and logs
      // them from engine-internal blob: URLs. Only that exact engine message is classified, only there.
      const engineInternal = name === 'webkit-mobile' ? /^Button failed to load, iconName = [a-z]+-placard, layoutTraits = \[MacOSLayoutTraits Inline\], src = blob:/ : null;
      const excluded = [];
      page.on('console', msg => {
        log.push(`[console.${msg.type()}] ${msg.text()}`);
        if (msg.type() !== 'error') return;
        if (engineInternal && engineInternal.test(msg.text())) excluded.push(msg.text()); else errors.push(msg.text());
      });
      page.on('pageerror', err => { log.push(`[pageerror] ${err.message}`); errors.push(err.message); });
      page.on('requestfailed', req => { if (req.url().includes('.mp3')) log.push(`[requestfailed] ${req.url().split('?')[0]} ${req.failure()?.errorText}`); });
      page.on('response', res => { const u = res.url(); if (u.includes('.mp3') || u.includes('release-assets')) log.push(`[response] ${res.status()} ${u.split('?')[0]}`); });
      await page.goto(`${base}/lia/read/#audio`);
      await page.locator('#audio-title').waitFor();
      assert.equal(await page.locator('audio').count(), 6);
      for (let i = 0; i < 6; i++) {
        const part = audioEdition.parts[i];
        const result = await page.locator('audio').nth(i).evaluate(async (a, expectedMin) => {
          const once = (ev, ms) => new Promise((ok, no) => {
            const t = setTimeout(() => no(new Error(`timeout waiting for ${ev}`)), ms);
            a.addEventListener(ev, () => { clearTimeout(t); ok(); }, { once: true });
          });
          const meta = once('loadedmetadata', 60000);
          a.load();
          await meta;
          const duration = a.duration;
          const t0 = a.currentTime;
          await a.play();
          // Poll (up to 15 s) until playback actually advances; buffering can lag play().
          for (let n = 0; n < 150 && a.currentTime - t0 < 1; n++) await new Promise(r => setTimeout(r, 100));
          const playingAdvance = a.currentTime - t0;
          const target = duration / 2;
          const seeked = once('seeked', 60000);
          a.currentTime = target;
          await seeked;
          const afterSeek = a.currentTime;
          await new Promise(r => setTimeout(r, 2000));
          const afterPlay = a.currentTime;
          const state = { paused: a.paused, readyState: a.readyState, error: a.error && a.error.code, src: a.currentSrc.split('?')[0] };
          a.pause();
          return { duration, expectedMin, playingAdvance, target, afterSeek, afterPlay, ...state };
        }, part.minutes);
        const ok = Number.isFinite(result.duration) && result.duration > 0
          && Math.abs(result.duration / 60 - part.minutes) <= 0.1
          && result.playingAdvance > 0.2
          && Math.abs(result.afterSeek - result.target) <= 2
          && result.afterPlay - result.afterSeek > 0.2
          && !result.paused && result.error === null;
        const line = `${name} ${width} part ${i} ${part.file}: duration=${result.duration.toFixed(2)}s (${(result.duration / 60).toFixed(2)} min, manifest ${part.minutes}) play+${result.playingAdvance.toFixed(2)}s seek target=${result.target.toFixed(2)} landed=${result.afterSeek.toFixed(2)} after2s=${result.afterPlay.toFixed(2)} paused=${result.paused} readyState=${result.readyState} src=${result.src} ${ok ? 'PASS' : 'FAIL'}`;
        console.log(line); log.push(line); summary.push(line);
        if (!ok) failed = true;
      }
      // Screenshot with metadata loaded (native controls show duration and mid-file position).
      await page.locator('#audio').evaluate(el => el.scrollIntoView({ behavior: 'instant', block: 'start' }));
      const box = await page.locator('#audio').boundingBox();
      await page.setViewportSize({ width, height: Math.ceil(box.height) + 300 });
      await page.locator('#audio').evaluate(el => el.scrollIntoView({ behavior: 'instant', block: 'start' }));
      const b2 = await page.locator('#audio').boundingBox();
      await page.screenshot({ path: `${artifacts}/${name}-${width}.png`, clip: { x: b2.x, y: Math.max(0, b2.y), width: b2.width, height: b2.height } });
      const errLine = `${name} ${width}: console errors = ${errors.length}${errors.length ? ' ' + JSON.stringify(errors) : ''}${excluded.length ? ` (engine-internal media-controls icon messages classified separately: ${excluded.length})` : ''}`;
      console.log(errLine); log.push(errLine); summary.push(errLine);
      if (errors.length) failed = true;
      await context.close();
    } catch (err) {
      failed = true; const line = `${name} ${width}: ERROR ${err.message}`; console.log(line); log.push(line); summary.push(line);
    } finally {
      await writeFile(`${artifacts}/${name}-${width}-console.log`, log.join('\n') + '\n');
      await browser.close();
    }
  }
} finally { server.close(); }
await writeFile(`${artifacts}/summary.txt`, summary.join('\n') + '\n');
console.log(failed ? 'MEDIA GATE FAIL' : 'MEDIA GATE PASS');
process.exit(failed ? 1 : 0);
