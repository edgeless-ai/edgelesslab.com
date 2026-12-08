import { expect, test } from "@playwright/test";
import { gunzipSync } from "node:zlib";

const origin = "https://edgelesslab.com";
const consentKey = "edgeless.analytics-consent.v1";
const assignmentKey = "edgeless.landing-message-01";
const idKey = "edgeless.analytics-id.v1";

// Offline transport host and loopback HMR differ from the site's CSP allowlist.
// Routing below remains deny-by-default; this is not a CSP verification.
test.use({ bypassCSP: true, userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36" });

test("OFFLINE production-origin simulation: unset/rejected/accepted/navigation/revoked and kill switch", async ({ page, context }) => {
  // Production URL/eligibility, development application bytes. No production traffic.
  const flags: Record<string, unknown>[] = [];
  const captures: { event: string; properties: Record<string, unknown> }[] = [];
  const blocked: string[] = [];
  let enabled = true;
  const pageErrors: string[] = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  await context.addInitScript(() => {
    // Exercise capture transport rather than the SDK's automation suppression.
    Object.defineProperty(navigator, "webdriver", { get: () => false });
    const NativeWebSocket = window.WebSocket;
    window.WebSocket = class extends NativeWebSocket {
      constructor(url: string | URL, protocols?: string | string[]) {
        const parsed = new URL(url);
        if (!["edgelesslab.com", "localhost"].includes(parsed.hostname)) throw new Error("Offline fixture blocks external WebSocket");
        super(`ws://localhost:8891${parsed.pathname}${parsed.search}`, protocols);
      }
    };
  });
  await context.route("**/*", async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.hostname === "localhost") return route.continue();
    if (url.hostname === "posthog.offline.invalid") {
      if (url.pathname === "/flags/") {
        flags.push(request.postDataJSON());
        return route.fulfill({ json: { flags: { "landing-message-01": { enabled, variant: enabled ? "treatment" : false } } } });
      }
      // Mock capture transport, including unrelated cookieless pageviews. Only
      // landing_message_* entries are asserted as experiment measurements.
      if (url.pathname === "/e/" || url.pathname === "/i/v0/e/") {
        const body = request.postDataBuffer()!;
        const text = body[0] === 0x1f && body[1] === 0x8b ? gunzipSync(body).toString() : body.toString();
        const parsed = JSON.parse(text);
        captures.push(...(Array.isArray(parsed) ? parsed : parsed.batch ?? [parsed]));
      }
      return route.fulfill({ json: { status: "Ok" } });
    }
    if (url.origin === origin) {
      // Only loopback is contacted by the proxy. Browser still sees HTTPS origin.
      const response = await route.fetch({ url: `http://localhost:8891${url.pathname}${url.search}`, headers: { ...request.headers(), host: "localhost:8891", origin: "http://localhost:8891" } });
      return route.fulfill({ response });
    }
    blocked.push(url.hostname);
    return route.abort();
  });
  await page.goto(origin);
  await expect(page.locator("h1")).toHaveAttribute("data-landing-variant", "unassigned");
  const experimentEvents = () => captures.filter(item => item.event?.startsWith("landing_message_"));
  const identifiers = () => page.evaluate(([id, assignment]) => [localStorage.getItem(id), localStorage.getItem(assignment)], [idKey, assignmentKey]);
  expect(await identifiers()).toEqual([null, null]);
  expect(flags).toEqual([]); expect(experimentEvents()).toEqual([]);
  await page.getByRole("button", { name: "Reject analytics", exact: true }).click();
  await page.reload();
  await expect(page.locator("h1")).toHaveAttribute("data-landing-variant", "unassigned");
  expect(await identifiers()).toEqual([null, null]);
  expect(flags).toEqual([]); expect(experimentEvents()).toEqual([]);
  await page.getByRole("button", { name: "Analytics settings", exact: true }).click();
  await page.getByRole("button", { name: "Accept analytics", exact: true }).click();
  await expect(page.locator("h1")).toHaveAttribute("data-landing-variant", "treatment");
  await expect.poll(() => experimentEvents().filter(item => item.event === "landing_message_exposure").length).toBeGreaterThan(0);
  const id = (await identifiers())[0];
  expect(id).toBeTruthy();
  expect(flags[0]).toMatchObject({ distinct_id: id, flag_keys_to_evaluate: ["landing-message-01"] });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: "evidence/landing-message-01/offline-production-accepted.png" });
  await page.getByRole("link", { name: "Work with David", exact: true }).first().click();
  await expect(page).toHaveURL(`${origin}/services/private-ai-systems/`, { timeout: 30000 });
  await expect.poll(() => experimentEvents().filter(item => item.event === "landing_message_service_arrival").length).toBeGreaterThan(0);
  for (const event of experimentEvents()) expect(event.properties).toMatchObject({ experiment_visitor_id: id, variant: "treatment", experiment_id: "landing-message-01" });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: "evidence/landing-message-01/offline-production-arrival.png" });
  // Fresh-document cached assignment must revalidate and measure with persisted
  // acceptance, even when child effects run before provider reconciliation.
  const beforeReturn = experimentEvents().length;
  await page.goto(origin);
  await expect(page.locator("h1")).toHaveAttribute("data-landing-variant", "treatment");
  await expect.poll(() => experimentEvents().length).toBeGreaterThan(beforeReturn);
  expect((await identifiers())[0]).toBe(id);
  enabled = false;
  const beforeKill = experimentEvents().length;
  const beforeFlags = flags.length;
  await page.goto(origin);
  await expect.poll(() => flags.length).toBeGreaterThan(beforeFlags);
  await expect(page.locator("h1")).toHaveAttribute("data-landing-variant", "unassigned");
  await page.getByRole("link", { name: "Work with David", exact: true }).first().click();
  await expect(page).toHaveURL(`${origin}/services/private-ai-systems/`, { timeout: 30000 });
  await expect.poll(() => flags.length).toBeGreaterThan(beforeFlags+1);
  await page.getByRole("button", { name: "Analytics settings", exact: true }).click();
  await page.getByRole("button", { name: "Revoke analytics consent", exact: true }).click();
  await expect.poll(() => page.evaluate(key => localStorage.getItem(key), consentKey)).toBe("rejected");
  await expect.poll(identifiers).toEqual([null, null]);
  const revokedFlags = flags.length;
  await page.goto(origin);
  await expect(page.locator("h1")).toHaveAttribute("data-landing-variant", "unassigned");
  expect(experimentEvents()).toHaveLength(beforeKill);
  expect(flags).toHaveLength(revokedFlags);
  expect(pageErrors).toEqual([]);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: "evidence/landing-message-01/offline-production-revoked.png" });
  expect(blocked).not.toContain("us.i.posthog.com");
});

for (const width of [390, 1440]) for (const variant of ["control", "treatment"]) {
  test(`local unmeasured preview ${variant} ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1100 });
    const external: string[] = [];
    // Offline isolation: no analytics/flags request may leave this browser.
    await page.route("**/*", route => {
      const url = new URL(route.request().url());
      if (url.hostname !== "localhost") { external.push(url.href); return route.abort(); }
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
    // Existing cookieless pageviews may be attempted (and aborted); not experiment events.
    expect(external.filter(url => url.includes("/flags/"))).toEqual([]);
    await page.screenshot({ path: `evidence/landing-message-01/${variant}-${width}.png` });
  });
}
