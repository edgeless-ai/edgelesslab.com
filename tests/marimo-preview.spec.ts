import { test, expect } from "@playwright/test";
import { marimoDemos } from "../src/lib/marimo-demos";
import { validateMarimoCatalog } from "../src/lib/marimo-gallery-contract";
import {
  isKnownMarimoFallback,
  RESTORED_ROUTES_STILL_ON_LEGACY_HOST,
} from "../src/lib/marimo-fallback-check";
import { marimoFallbackKeys } from "../src/lib/marimo-pages-catalog.gen";

const published = validateMarimoCatalog(marimoDemos);
const admitted = published.filter((demo) => !isKnownMarimoFallback(demo.published_url));
const denied = published.filter((demo) => isKnownMarimoFallback(demo.published_url));
const deniedKeys = [...marimoFallbackKeys, ...RESTORED_ROUTES_STILL_ON_LEGACY_HOST];

/** Denied notebook routes as the browser would actually request them. */
const deniedRoutes = deniedKeys.map(
  (key) => new RegExp(`^https://marimo\\.edgelesslab\\.com/${key.replace(/\./g, "\\.")}/?$`)
);

for (const width of [1440, 390]) {
  test(`gallery previews use registered URLs and pass frame CSP (offline fixtures) at ${width}px`, async ({ page }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width, height: 900 });
    const violations: string[] = [];
    await page.exposeFunction("recordPreviewDenial", (url: string) => violations.push(url));
    await page.addInitScript(() => {
      document.addEventListener("securitypolicyviolation", (event) => {
        if (event.effectiveDirective === "frame-src") {
          (window as unknown as { recordPreviewDenial: (url: string) => void }).recordPreviewDenial(event.blockedURI);
        }
      });
    });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      // Next prefetches /feed.xml/__next.* while scrolling the footer;
      // that unrelated static-export 404 is not a notebook/CSP failure.
      if (message.type() === "error" && !/\/feed\.xml\/__next\./.test(message.location().url)) {
        errors.push(message.text());
      }
    });
    // Explicit offline fixture: exercise actual browser CSP without Pyodide/CDN
    // availability. Real notebook rendering is a separate publication probe.
    const urls = new Set(admitted.map((demo) => demo.published_url));
    await page.route("**/*", (route) => {
      const request = route.request();
      const url = new URL(request.url());
      const canonical = url.origin.startsWith("http://127.0.0.1:")
        ? `https://edgelesslab.com${url.pathname}` : request.url();
      if (request.isNavigationRequest() && urls.has(canonical)) {
        return route.fulfill({ contentType: "text/html", body: "<!doctype html><p>Offline notebook preview fixture</p>" });
      }
      return route.continue();
    });
    await page.goto("/lab/marimo/");
    await page.getByRole("button", { name: "Reject analytics", exact: true }).click();
    expect(admitted.length).toBeGreaterThan(0);
    for (const demo of admitted) {
      const card = page.locator("main a:has(h3)").filter({
        has: page.getByRole("heading", { name: demo.title, exact: true }),
      });
      await card.scrollIntoViewIfNeeded();
      const frame = card.locator("iframe");
      const url = new URL(demo.published_url);
      const expected = url.origin === "https://edgelesslab.com"
        ? `${url.pathname}${url.search}${url.hash}` : demo.published_url;
      await expect(frame).toHaveAttribute("src", expected);
      await expect(frame.contentFrame().locator("body")).toHaveText("Offline notebook preview fixture");
    }
    expect(violations).toEqual([]);
    expect(errors).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });

  test(`gallery CSP blocks unrelated and lookalike iframe hosts at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const blocked = [
      "https://notebooks.example.invalid/",
      "https://other.edgelesslab.com/",
      "https://marimo.edgelesslab.com.evil.example/",
      "http://marimo.edgelesslab.com/",
    ];
    const requests: string[] = [];
    const violations: string[] = [];
    await page.exposeFunction("recordFrameDenial", (url: string) => violations.push(url));
    await page.addInitScript(() => {
      document.addEventListener("securitypolicyviolation", (event) => {
        if (event.effectiveDirective === "frame-src") {
          (window as unknown as { recordFrameDenial: (url: string) => void }).recordFrameDenial(event.blockedURI);
        }
      });
    });
    await page.route("**/*", (route) => {
      if (blocked.includes(route.request().url())) {
        requests.push(route.request().url());
        return route.fulfill({ contentType: "text/html", body: "Forbidden fixture must never load" });
      }
      // Do not boot neighboring Pyodide notebooks during this offline denial
      // check. CSP still runs before route interception, including the probes.
      if (route.request().isNavigationRequest() && route.request().frame().parentFrame()) {
        return route.fulfill({ contentType: "text/html", body: "Non-target notebook fixture" });
      }
      return route.continue();
    });
    await page.goto("/lab/marimo/");
    await page.evaluate((urls) => {
      for (const url of urls) {
        const frame = document.createElement("iframe");
        frame.src = url;
        document.body.append(frame);
      }
    }, blocked);
    await expect.poll(() => [...violations].sort()).toEqual(blocked.map((url) => new URL(url).origin).sort());
    expect(requests).toEqual([]);
  });

  test(`denied fallback cards mount no frame, no link and request no notebook at ${width}px`, async ({ page }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width, height: 900 });
    const notebookRequests: string[] = [];
    page.on("request", (request) => {
      if (deniedRoutes.some((route) => route.test(request.url()))) {
        notebookRequests.push(request.url());
      }
    });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error" && !/\/feed\.xml\/__next\./.test(message.location().url)) {
        errors.push(message.text());
      }
    });
    // Nothing on the legacy host should be fetched for a denied card; serve a
    // loud fixture in case the regression returns, so the failure is explicit.
    // Admitted previews are fulfilled with a quiet local fixture so this test
    // measures denied-card behavior, not the legacy host's own 81-byte stub.
    const admittedUrls = new Set(admitted.map((demo) => demo.published_url));
    await page.route("**/*", (route) => {
      const request = route.request();
      if (deniedRoutes.some((pattern) => pattern.test(request.url()))) {
        return route.fulfill({ contentType: "text/html", body: "<!doctype html><p>Denied fallback must never load</p>" });
      }
      const url = new URL(request.url());
      const canonical = url.origin.startsWith("http://127.0.0.1:")
        ? `https://edgelesslab.com${url.pathname}` : request.url();
      if (request.isNavigationRequest() && admittedUrls.has(canonical)) {
        return route.fulfill({ contentType: "text/html", body: "<!doctype html><p>Admitted notebook fixture</p>" });
      }
      return route.continue();
    });

    await page.goto("/lab/marimo/");
    await page.getByRole("button", { name: "Reject analytics", exact: true }).click();
    expect(denied.length).toBeGreaterThan(0);

    for (const demo of denied) {
      const card = page.locator('main [data-marimo-card="unavailable"]').filter({
        has: page.getByRole("heading", { name: demo.title, exact: true }),
      });
      await card.scrollIntoViewIfNeeded();
      // Scroll + settle: an IntersectionObserver-driven mount would fire here.
      await page.mouse.wheel(0, 240);
      await page.waitForTimeout(250);
      await card.scrollIntoViewIfNeeded();
      await expect(card).toHaveCount(1);
      await expect(card.locator("iframe")).toHaveCount(0);
      await expect(card.locator("a")).toHaveCount(0);
      await expect(card.getByText("Preview unavailable", { exact: false })).toBeVisible();
      // Scientific metadata and provenance stay on the card.
      if (demo.description) {
        await expect(card.getByText(demo.description, { exact: true })).toBeVisible();
      }
    }

    // Instant jump straight to a denied card near the end of the page.
    const last = denied[denied.length - 1];
    await page.evaluate((title) => {
      const heading = [...document.querySelectorAll("main h3")].find((el) => el.textContent === title);
      heading?.scrollIntoView({ block: "center" });
    }, last.title);
    await page.waitForTimeout(300);
    await expect(
      page.locator('main [data-marimo-card="unavailable"]').filter({
        has: page.getByRole("heading", { name: last.title, exact: true }),
      }).locator("iframe")
    ).toHaveCount(0);

    // A viewport change re-renders every card; the denial must survive it.
    await page.setViewportSize({ width: width === 1440 ? 390 : 1440, height: 900 });
    await page.waitForTimeout(250);
    await expect(page.locator('main [data-marimo-card="unavailable"]')).toHaveCount(denied.length);

    expect(notebookRequests).toEqual([]);
    expect(errors).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}
