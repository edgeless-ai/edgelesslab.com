import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';

const base = process.argv[2] || 'http://127.0.0.1:8877';
const dest = process.argv[3] || 'evidence/lia-section';
await mkdir(dest, { recursive: true });
const report = { base, views: [], filters: [], cards: [], links: [], consoleErrors: [], failures: [] };
const check = (ok, message) => { if (!ok) report.failures.push(message); };
const browser = await chromium.launch();
try {
  for (const [width, height] of [[390, 844], [1440, 900]]) {
    const context = await browser.newContext({ viewport: { width, height } });
    const page = await context.newPage();
    page.on('pageerror', e => report.consoleErrors.push(String(e)));
    page.on('console', m => { if (m.type() === 'error') report.consoleErrors.push(m.text()); });
    await page.goto(`${base}/lia/`, { waitUntil: 'networkidle' });
    await page.screenshot({ path: `${dest}/hub-${width}.png`, fullPage: true });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    report.views.push({ width, height, overflow });
    check(!overflow, `overflow at ${width}`);
    const cards = await page.locator('[data-lia-card]').evaluateAll(ns => ns.map(n => ({ href: n.getAttribute('href'), type: n.dataset.type })));
    check(cards.length > 0, 'no cards');
    for (const filter of ['intro', 'field note', 'methods', 'case study', 'all']) {
      await page.locator(`[data-filter="${filter}"]`).click();
      const visible = await page.locator('[data-lia-card]:visible').count();
      const expected = cards.filter(c => filter === 'all' || c.type === filter).length;
      report.filters.push({ width, filter, visible, expected });
      check(visible === expected, `filter ${filter} at ${width}`);
    }
    for (const card of cards) {
      const responsePromise = page.waitForNavigation();
      await page.locator(`[data-lia-card][href="${card.href}"]`).click();
      const response = await responsePromise;
      report.cards.push({ width, href: card.href, status: response?.status(), url: page.url(), taps: 1 });
      check(response?.status() === 200 && new URL(page.url()).pathname === card.href, `card ${card.href}`);
      await page.goto(`${base}/lia/`, { waitUntil: 'domcontentloaded' });
    }
    if (width === 390) {
      const links = await page.locator('a[href]').evaluateAll(ns => [...new Set(ns.map(n => n.href))]);
      for (const href of links) {
        try {
          const response = await page.request.get(href, { timeout: 30000 });
          report.links.push({ href, status: response.status(), finalUrl: response.url() });
          check(response.status() === 200, `link status ${response.status()}: ${href}`);
        } catch (e) {
          report.links.push({ href, error: String(e) });
          check(false, `link failed: ${href}`);
        }
      }
    }
    await context.close();
  }
  check(report.consoleErrors.length === 0, 'browser console errors');
} finally {
  await browser.close();
  await writeFile(`${dest}/browser-report.json`, JSON.stringify(report, null, 2));
}
console.log(JSON.stringify(report, null, 2));
if (report.failures.length) process.exitCode = 1;
