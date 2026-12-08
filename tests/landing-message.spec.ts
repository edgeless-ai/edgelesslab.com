import { expect, test } from "@playwright/test";

for (const width of [390, 1440]) for (const variant of ["control", "treatment"]) {
  test(`local unmeasured preview ${variant} ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1100 });
    const external: string[] = [];
    // Offline isolation: no analytics/flags request may leave this browser.
    await page.route("**/*", route => {
      const url = new URL(route.request().url());
      if (url.hostname !== "localhost") { external.push(url.hostname); return route.abort(); }
      return route.continue();
    });
    page.on("pageerror", error => console.log("browser error", error.message));
    page.on("console", message => { if (message.type() === "error") console.log("console error", message.text()); });
    await page.goto(`/?landing-message-preview=${variant}`);
    await expect(page.locator("h1")).toHaveAttribute("data-landing-variant", variant);
    await expect(page.locator("h1")).toContainText(variant === "control" ? "Systems that" : "Explore AI");
    await expect(page.getByRole("link", { name: "Work with David", exact: true }).first()).toHaveAttribute("href", "/services/private-ai-systems/");
    await page.getByRole("button", { name: "Reject analytics", exact: true }).click();
    expect(await page.evaluate(() => localStorage.getItem("edgeless.analytics-consent.v1"))).toBe("rejected");
    expect(await page.evaluate(() => localStorage.getItem("edgeless.analytics-id.v1"))).toBeNull();
    expect(await page.evaluate(() => localStorage.getItem("edgeless.landing-message-01"))).toBeNull();
    expect(external.filter(host => /posthog/.test(host))).toEqual([]);
    await page.screenshot({ path: `evidence/landing-message-01/${variant}-${width}.png` });
  });
}
