import { test, expect } from "@playwright/test";

const slug = "water-wheel";
const held = ["eval-bench", "kanban-dispatcher", "bid-no-bid", "mechanical-watch", "turbofan", "windmill", "trebuchet"];

test("curated Anatomy gallery exposes only the publication candidate", async ({ page }) => {
  await page.goto("/field-notes/");
  await page.getByRole("button", { name: /^Curated / }).click();
  await page.getByRole("button", { name: "Anatomy", exact: true }).click();
  const card = page.locator(`a[href="/creative-demos/${slug}/"]`);
  await expect(card).toBeVisible();
  await expect(card.locator("h2")).toHaveText("Water, turned into flour");
  for (const name of held) await expect(page.locator(`a[href="/creative-demos/${name}/"]`)).toHaveCount(0);
});

for (const filename of ["index.html", "light.html"]) {
  for (const width of [375, 390, 1440]) {
    test(`Anatomy ${slug}/${filename} at ${width}px: built controls and layout`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height: 1000 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      const errors: string[] = [], remoteRequests: string[] = [];
      page.on("pageerror", error => errors.push(error.message));
      page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
      page.on("request", request => {
        if (/^https?:/.test(request.url()) && new URL(request.url()).origin !== new URL(testInfo.project.use.baseURL!).origin) remoteRequests.push(request.url());
      });
      expect((await page.goto(`/creative-demos/${slug}/${filename}`))?.status()).toBe(200);
      const stage = page.locator(".ww-stage"), detail = page.locator(".ww-closeup");
      await expect(stage.locator("#machine")).toBeVisible();
      await expect(page.locator(".field-note-nav")).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      expect(await page.locator("html").getAttribute("data-preserve-inline-styles")).not.toBeNull();
      // Real readouts AND geometry must change; class/attribute-only assertions are insufficient.
      const initial = await stage.locator("#machine").innerHTML();
      await page.locator("#open").click();
      await expect(page.locator("#opening")).toHaveText("100%");
      await expect(page.locator("#wheel-rpm")).toHaveText("8.0");
      await expect(page.locator("#stone-rpm")).toHaveText("120.0");
      await expect.poll(() => stage.locator("#machine").innerHTML()).not.toBe(initial);
      await expect(detail).toHaveAttribute("data-gate", "1");
      await page.locator("#close").click();
      await expect(page.locator("#stone-rpm")).toHaveText("0.0");
      await expect(detail).toHaveAttribute("data-gate", "0");
      await stage.focus(); await page.keyboard.press("End");
      await expect(page.locator("#opening")).toHaveText("100%");
      await page.locator("#sluice").evaluate((el: HTMLInputElement) => { el.value = "65"; el.dispatchEvent(new Event("input", { bubbles: true })); });
      await expect(page.locator("#opening")).toHaveText("65%");
      await page.locator(".field-note-context > details > summary").click();
      await expect(page.locator(".field-note-context")).toContainText("no flow, power or efficiency is measured");
      await page.locator(".field-note-context > details > summary").click();
      const bounds = await page.evaluate(() => {
        const r = (s: string) => document.querySelector(s)!.getBoundingClientRect();
        return { footerGap: r(".field-note-context").top - r(".ww-closeup").bottom,
          detailGap: r(".ww-closeup").top - r(".ww-stage").bottom };
      });
      expect(bounds.footerGap).toBeGreaterThanOrEqual(0); expect(bounds.detailGap).toBeGreaterThanOrEqual(0);
      await page.mouse.move(0, 0);
      await page.screenshot({ path: testInfo.outputPath(`${slug}-${filename}-${width}.png`), fullPage: true });
      expect(errors).toEqual([]); expect(remoteRequests).toEqual([]);
    });
  }
}

test("water wheel runs, closes and resumes its source-derived close-up", async ({ page }) => {
  await page.goto(`/creative-demos/${slug}/`);
  const stage = page.locator(".ww-stage");
  const angle = await stage.getAttribute("data-angle");
  await expect.poll(() => stage.getAttribute("data-angle")).not.toBe(angle);
  await page.locator("#close").click();
  await expect.poll(async () => Number(await stage.getAttribute("data-gate")), { timeout: 15000 }).toBeLessThan(0.001);
  await page.locator("#open").click();
  await expect.poll(async () => Number(await page.locator(".ww-closeup").getAttribute("data-gate")), { timeout: 15000 }).toBeGreaterThan(0.99);
  await page.locator("#tour").click();
  await expect(page.locator("#tour")).toHaveAttribute("aria-pressed", "true");
});
