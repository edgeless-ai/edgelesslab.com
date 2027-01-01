import { test, expect } from '@playwright/test';

for (const width of [1440, 390]) {
  test(`real gallery bounds admission through scroll/reversal/resize at ${width}`, async ({page}, info) => {
    test.setTimeout(90_000);
    const errors: unknown[] = [];
    page.on('pageerror', e => errors.push({kind:'pageerror', message:e.message}));
    page.on('console', m => {if(m.type()==='error') errors.push({kind:'console',message:m.text(),location:m.location()});});
    page.on('requestfailed', r => errors.push({kind:'requestfailed',url:r.url(),failure:r.failure()}));
    page.on('response', r => {if(r.status()>=400) errors.push({kind:'http',url:r.url(),status:r.status()});});
    await page.setViewportSize({width,height:900});
    await page.addInitScript(() => {
      const state = {peak:0, samples:[] as number[]};
      Object.assign(window,{previewAdmissionWitness:state});
      new MutationObserver(() => {
        const count=document.querySelectorAll('main iframe').length;
        state.peak=Math.max(state.peak,count);state.samples.push(count);
      }).observe(document,{childList:true,subtree:true});
    });
    try {
      await page.goto('/lab/marimo/');
      await page.getByRole('button',{name:'Reject analytics',exact:true}).click();
      const previews=page.locator('[data-marimo-admission-id]');
      expect(await previews.count()).toBeGreaterThan(30);
      await previews.first().evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));
      await expect.poll(()=>page.locator('main iframe').count()).toBeGreaterThan(0);
      // A retained selected frame is not recreated during a stationary interval.
      const first=page.locator('main iframe').first();
      const handle=await first.elementHandle();
      await page.waitForTimeout(350);
      expect(await handle?.evaluate(e=>e.isConnected)).toBe(true);
      for(const behavior of ['smooth','instant'] as const) {
        for(const i of [8,18,35,24,12,0]) {
          await previews.nth(i).evaluate((e,b)=>e.scrollIntoView({block:'center',behavior:b}),behavior);
          await page.waitForTimeout(100);
        }
        await page.waitForTimeout(500);
        expect(await page.locator('main iframe').count()).toBeLessThanOrEqual(3);
      }
      await page.setViewportSize({width:width===1440?390:1440,height:900});
      await page.waitForTimeout(500);
      const witness=await page.evaluate(()=> (window as unknown as {previewAdmissionWitness:{peak:number;samples:number[]}}).previewAdmissionWitness);
      expect(witness.peak).toBeLessThanOrEqual(3);
      expect(witness.samples.some(n=>n>0)).toBe(true);
      // Resizing changes document layout; explicitly re-center before requiring
      // this specific card (not an unrelated now-visible card) to re-admit.
      await previews.first().evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));
      await expect(previews.first().locator('iframe')).toHaveCount(1);
      // All catalogue links stay rendered regardless of which previews are admitted.
      expect(await page.locator('main a:has(h3)').count()).toBeGreaterThan(30);
      await info.attach('admission.json',{body:JSON.stringify(witness,null,2),contentType:'application/json'});
    } finally {
      // These are scope-limited admission assertions, NOT a clean-runtime claim.
      await info.attach('raw-errors.json',{body:JSON.stringify(errors,null,2),contentType:'application/json'});
    }
  });
}
