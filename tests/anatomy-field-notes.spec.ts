import { test, expect } from "@playwright/test";

const held = ["water-wheel", "eval-bench", "kanban-dispatcher", "bid-no-bid", "mechanical-watch", "turbofan", "windmill"];

test("curated Anatomy gallery exposes only the publication candidates", async ({ page }) => {
  await page.goto("/field-notes/");
  await page.getByRole("button", { name: /^Curated / }).click();
  await page.getByRole("button", { name: "Anatomy", exact: true }).click();
  const trebuchet = page.locator('a[href="/creative-demos/trebuchet/"]');
  await expect(trebuchet).toBeVisible();
  await expect(trebuchet.locator("h2")).toHaveText(/^Counterweight Trebuchet. Medieval Reconstruction Model$/);
  for (const name of held) await expect(page.locator(`a[href="/creative-demos/${name}/"]`)).toHaveCount(0);
});

for (const filename of ["index.html", "light.html"]) {
  for (const width of [390, 1440]) {
    test(`Anatomy trebuchet/${filename} at ${width}px: built controls and layout`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height: 1000 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      const errors: string[] = [], remoteRequests: string[] = [];
      page.on("pageerror", error => errors.push(error.message));
      page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
      page.on("request", request => {
        if (/^https?:/.test(request.url()) && new URL(request.url()).origin !== new URL(testInfo.project.use.baseURL!).origin) remoteRequests.push(request.url());
      });
      expect((await page.goto(`/creative-demos/trebuchet/${filename}`))?.status()).toBe(200);
      const stage = page.locator(".iso-stage");
      await expect(stage.locator("svg")).toBeVisible();
      await expect(page.locator(".field-note-nav")).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await expect(page.locator("#range")).toHaveText("143.6 m");
      await page.screenshot({ path: testInfo.outputPath(`trebuchet-${filename}-${width}-cocked.png`), fullPage: true });
      // Real readouts AND geometry must change; class/attribute-only assertions are insufficient.
      const cocked = await stage.locator("#scene").innerHTML();
      await page.locator("#fire").click();
      await expect(stage).toHaveAttribute("data-phase", "landed");
      await expect(page.locator("#distance")).toHaveText("143.6 m");
      await expect.poll(() => stage.locator("#scene").innerHTML()).not.toBe(cocked);
      await page.screenshot({ path: testInfo.outputPath(`trebuchet-${filename}-${width}-landed.png`), fullPage: true });
      await page.locator("#reset").click();
      await expect(stage).toHaveAttribute("data-phase", "cocked");
      await page.locator("#apart").click();
      await expect(page.locator("#apart")).toHaveAttribute("aria-pressed", "true");
      await page.screenshot({ path: testInfo.outputPath(`trebuchet-${filename}-${width}-apart.png`), fullPage: true });
      await page.locator("#apart").click();
      await page.locator(".tuning > summary").click();
      await page.locator("#counterweight").evaluate((el: HTMLInputElement) => { el.value = "4000"; el.dispatchEvent(new Event("input", { bubbles: true })); });
      await expect(page.locator("#cw-label")).toHaveText("4000 kg");
      await expect(page.locator("#range")).not.toHaveText("143.6 m");
      await page.locator(".field-note-context > details > summary").click();
      await expect(page.locator(".field-note-context")).toContainText("not fitted to the 168 m shot");
      expect(errors).toEqual([]); expect(remoteRequests).toEqual([]);
    });
  }
}
