import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
const browser = await chromium.launch({headless:true});
const results = [];
try {
  for (const width of [375,1440]) {
    const context = await browser.newContext({viewport:{width,height:900}});
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    page.on('console', m => { if(m.type()==='error') errors.push(m.text()); });
    for (const [kind,route] of [['demo','creative-demos/serial-permutation-canvas/'],['post','blog/how-claude-code-memory-works/']]) {
      errors.length = 0;
      await page.goto('http://127.0.0.1:8765/'+route,{waitUntil:'networkidle'});
      await page.locator('h1').first().waitFor({state:'attached'});
      let evidence = {};
      if(kind==='demo') {
        await page.locator('canvas').first().waitFor();
        const before = await page.locator('canvas').first().evaluate(c => c.toDataURL());
        await page.locator('#particles').fill('450');
        await page.locator('#particles').dispatchEvent('input');
        await page.waitForTimeout(1000);
        const after = await page.locator('canvas').first().evaluate(c => c.toDataURL());
        assert.notEqual(before,after,'live artwork must change');
        await page.locator('#particles').evaluate(el => el.blur());
        await page.keyboard.press('h');
        const artOnly = await page.locator('html').evaluate(el=>el.classList.contains('art-only-active'));
        assert.ok(artOnly,'hide controls using existing art-only keyboard interaction');
        await page.screenshot({path:`reports/aeo/demo-${width}-art-only.png`});
        await page.keyboard.press('h');
        evidence = {canvasChanged:true, sliderValue:await page.locator('#particles').inputValue(),artOnly};
      } else {
        const answer = page.locator('[data-aeo-answer]');
        assert.ok((await answer.innerText()).split(/\s+/).length<=60);
        assert.ok(await answer.isVisible());
      }
      await page.screenshot({path:`reports/aeo/${kind}-${width}.png`,fullPage:false});
      results.push({kind,width,route,errors:[...errors],...evidence});
    }
    await context.close();
  }
} finally {
  await browser.close();
  await fs.writeFile('reports/aeo/site-fixes-browser.json',JSON.stringify(results,null,2));
}
console.log(JSON.stringify(results,null,2));
assert.ok(results.every(r=>r.errors.length===0),'browser console must be clean');
