import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();
  
  // Navigate to the blog post
  await page.goto('https://edgelesslab.com/blog/vending-bench-astra-quindecillion/');
  
  // Wait for the page to load
  await page.waitForLoadState('networkidle');
  
  // Take screenshot at 375px (mobile)
  await page.setViewportSize({ width: 375, height: 812 });
  await page.screenshot({ path: '/tmp/vending-bench-astra-quindecillion-375px.png', fullPage: true });
  console.log('375px screenshot taken');
  
  // Take screenshot at 1440px (desktop)
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.screenshot({ path: '/tmp/vending-bench-astra-quindecillion-1440px.png', fullPage: true });
  console.log('1440px screenshot taken');
  
  await browser.close();
})();
