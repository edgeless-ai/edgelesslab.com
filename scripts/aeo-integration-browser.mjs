import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
const base = process.env.AEO_BROWSER_BASE || 'http://127.0.0.1:8766/';
const root = 'reports/aeo/browser';
await fs.mkdir(root,{recursive:true});
const browser = await chromium.launch({headless:true});
const results=[];
const routes=[
 ['home',''], ['field-notes','field-notes/'],
 ['answer','blog/how-claude-code-memory-works/'],
 ['canary','blog/the-loop-is-not-the-guarantee/'],
 ['serial','creative-demos/serial-permutation-canvas/','#particles','450'],
 ['wave','creative-demos/parametric-type-wave/','#nSlider','220'],
 ['segregation','creative-demos/segregation-engine/','#threshold','90']
];
try {
 for(const width of [375,1440]) for(const [kind,route,selector,value] of routes) {
  const context=await browser.newContext({viewport:{width,height:900}});
  const page=await context.newPage();
  const row={kind,route,width,consoleErrors:[],pageErrors:[],passed:false};
  page.on('console',m=>{if(m.type()==='error')row.consoleErrors.push(m.text());});
  page.on('pageerror',e=>row.pageErrors.push(String(e)));
  try {
   const response=await page.goto(base+route,{waitUntil:'networkidle',timeout:60000});
   row.status=response.status(); assert.equal(row.status,200);
   await page.locator('h1').first().waitFor({state:'attached',timeout:10000});
   row.h1=await page.locator('h1').count(); assert.ok(row.h1>0);
   if(kind==='answer') {
    const answer=page.locator('[data-aeo-answer]');
    row.answerWords=(await answer.innerText()).split(/\s+/).length;
    assert.ok(row.answerWords<=60 && await answer.isVisible());
   }
   if(kind==='canary') assert.ok((await page.locator('body').innerText()).includes('472'));
   if(selector) {
    const canvas=page.locator('canvas').first(); await canvas.waitFor({timeout:20000});
    const control=page.locator(selector);
    row.initialValue=await control.inputValue();
    const before=await canvas.evaluate(c=>c.toDataURL());
    await control.fill(value); await control.dispatchEvent('input');
    await page.waitForTimeout(1200);
    const after=await canvas.evaluate(c=>c.toDataURL());
    row.inputValue=await control.inputValue(); row.canvasChanged=before!==after;
    assert.equal(row.inputValue,value); assert.ok(row.canvasChanged,'pixels change after input');
    await control.evaluate(el=>el.blur());
    await page.keyboard.press('h');
    row.artOnly=await page.locator('html').evaluate(el=>el.classList.contains('art-only-active'));
    row.controlHidden=!(await control.isVisible());
    assert.ok(row.artOnly && row.controlHidden,'controls hide for art only');
    await page.screenshot({path:`${root}/${kind}-${width}-art-only.png`});
    await page.keyboard.press('h'); row.controlsRestored=await control.isVisible();
    assert.ok(row.controlsRestored);
   }
   row.passed=row.consoleErrors.length===0 && row.pageErrors.length===0;
  } catch(e) {row.failure=String(e);}
  await page.screenshot({path:`${root}/${kind}-${width}.png`}).catch(e=>{row.screenshotError=String(e);});
  results.push(row); await context.close();
  await fs.writeFile(`${root}/results.json`,JSON.stringify(results,null,2)+'\n');
 }
} finally {await browser.close();}
console.log(JSON.stringify(results,null,2));
if(!results.every(r=>r.passed))process.exitCode=1;
