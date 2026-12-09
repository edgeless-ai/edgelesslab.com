import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { chromium, webkit } from '@playwright/test';

// Headless static-export presentation gate; deliberately does not test pending media.
const artifacts = resolve(process.env.LIA_AUDIO_ARTIFACTS || '.next/lia-audio-evidence');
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
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}`;
try {
  for (const [name, engine] of Object.entries({ chromium, webkit })) {
    const browser = await engine.launch({ headless: true });
    try {
      for (const width of [1440, 375]) {
        const page = await browser.newPage({ viewport: { width, height: 1000 }, reducedMotion: 'reduce' });
        const errors = [];
        const mediaRequests = [];
        page.on('pageerror', err => errors.push(err.message));
        page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
        page.on('request', req => { if (req.url().endsWith('.mp3')) mediaRequests.push(req.url()); });
        await page.goto(`${base}/lia/`);
        await page.locator('a[href="/lia/read/#audio"]').click();
        await page.locator('#audio-title').waitFor();
        await page.evaluate(() => document.fonts.ready);
        assert.equal(await page.locator('audio').count(), 6);
        assert.equal(await page.locator('#audio a').count(), 6);
        assert.ok(await page.locator('#audio').innerText().then(t => t.includes('AI-narrated (Spero TTS, voice spero-f1)')));
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        assert.ok(await page.locator('audio').evaluateAll(nodes => nodes.every(n => n.controls && n.preload === 'none' && !n.autoplay && n.getBoundingClientRect().width <= n.parentElement.clientWidth)));
        const download = page.locator('#audio a').first();
        await download.focus();
        assert.ok(await download.evaluate(el => el.matches(':focus-visible') && getComputedStyle(el).outlineStyle !== 'none'));
        await page.locator('#audio').evaluate(el => el.scrollIntoView({ behavior: 'instant', block: 'start' }));
        let box = await page.locator('#audio').boundingBox();
        await page.setViewportSize({ width, height: Math.ceil(box.height) + 300 });
        await page.locator('#audio').evaluate(el => el.scrollIntoView({ behavior: 'instant', block: 'start' }));
        box = await page.locator('#audio').boundingBox();
        await page.screenshot({ path: `${artifacts}/${name}-${width}.png`, clip: { x: box.x, y: Math.max(0, box.y), width: box.width, height: box.height } });
        assert.deepEqual(errors, []);
        assert.deepEqual(mediaRequests, []);
        console.log(`${name} ${width}: six players, landing anchor, responsive layout, keyboard focus, no console errors, no preload requests PASS`);
        await page.close();
      }
    } finally { await browser.close(); }
  }
} finally { server.close(); }
