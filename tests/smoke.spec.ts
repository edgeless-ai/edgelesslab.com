import { test, expect, type ConsoleMessage } from "@playwright/test";
import { writeFile } from "node:fs/promises";
import { marimoDemos, marimoCategories } from "../src/lib/marimo-demos";
import { validateMarimoCatalog } from "../src/lib/marimo-gallery-contract";
import { isKnownMarimoFallback } from "../src/lib/marimo-fallback-check";

/**
 * Smoke tests against the static export (out/), served by a plain file server.
 * See playwright.config.ts — no Next server involved, mirroring GitHub Pages.
 */

test.describe("static site smoke", () => {
  test("Studio Notes renders all seven source links and fits desktop/mobile without browser errors", async ({ page }, testInfo) => {
    const url = "/blog/studio-notes-correctness-before-speed/";
    const sources = [
      "http://naotokui.net/projects/brian-eno-the-ship/",
      "https://spacetypegenerator.com/",
      "https://twitter.com/_danlever/status/1617853361822498816",
      "https://www.instagram.com/p/CNO016hJuut/",
      "https://x.com/mattdesl/status/2070470499772080512?s=46&t=RVhjef0w0e9lRruybcGtTg",
      "https://x.com/mccoyspace/status/2038835924059271354?s=20",
      "https://blog.glyphdrawing.club/how-to-clean-up-your-glyph-drawing-in-adobe-illustrator/",
    ];
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(`console: ${message.text()}`);
    });
    const viewports = [{ name: "desktop", width: 1440, height: 900 }, { name: "mobile", width: 375, height: 812 }];
    const results: { viewport: string; scrollWidth: number; innerWidth: number; links: string[] }[] = [];
    for (const viewport of viewports) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      const response = await page.goto(url);
      expect(response?.status()).toBe(200);
      await expect(page.getByRole("heading", { level: 1, name: "Studio Notes: Correctness Before Speed" })).toBeVisible();
      await expect(page.getByText("Proposed experiment, not physically tested.", { exact: false })).toBeVisible();
      const links = await page.locator(".prose-custom a").evaluateAll((anchors) => anchors.map((anchor) => anchor.getAttribute("href") || ""));
      expect(links).toEqual(sources);
      await page.locator(".prose-custom h2").last().scrollIntoViewIfNeeded();
      await expect(page.getByText("What counts as a failed output when the coordinates are correct", { exact: false })).toBeVisible();
      const dimensions = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth }));
      results.push({ viewport: viewport.name, ...dimensions, links });
      expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.innerWidth);
      await page.screenshot({ path: testInfo.outputPath(`studio-notes-${viewport.name}.png`), fullPage: true });
    }
    await writeFile(testInfo.outputPath("studio-notes-browser.json"), JSON.stringify({ url, results, errors }, null, 2));
    expect(errors).toEqual([]);
  });
  test("creative-loop study is discoverable without implying a built demo", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("/field-notes/");
    await page.getByRole("button", { name: /^Curated / }).click();
    await page.getByRole("searchbox", { name: "Search Field Notes" }).fill("Borrow the creative loop");
    const card = page.locator('a[href="/creative-demos/borrow-the-creative-loop/"]');
    await expect(card).toBeVisible();
    await expect(card).toContainText("Not built");
    await card.hover();
    await expect(card.locator("iframe")).toHaveCount(0);
    await card.click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Borrow the creative loop, not the artwork");
    await expect(page.getByText("Status: a design study, not a working instrument.", { exact: true })).toBeVisible();
    await expect(page.locator("canvas, iframe")).toHaveCount(0);
    const download = page.waitForEvent("download");
    await page.getByRole("link", { name: /Download the prototype acceptance card/ }).click();
    expect((await download).suggestedFilename()).toBe("acceptance-card.md");
    const cardResponse = await page.request.get("/creative-demos/borrow-the-creative-loop/acceptance-card.md");
    expect(cardResponse.status()).toBe(200);
    expect(await cardResponse.text()).toContain("all instrument tests NOT RUN");
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(errors).toEqual([]);
  });

  test("opening search preserves text entered before its focus frame", async ({ page }) => {
    await page.goto("/blog/");
    await page.evaluate(() => {
      const frames = new Map<number, FrameRequestCallback>();
      const request = window.requestAnimationFrame.bind(window);
      const cancel = window.cancelAnimationFrame.bind(window);
      let nextId = 0;
      window.requestAnimationFrame = (callback) => {
        frames.set(++nextId, callback);
        return nextId;
      };
      window.cancelAnimationFrame = (id) => { frames.delete(id); };
      Object.assign(window, {
        flushOpeningFrames: () => {
          window.requestAnimationFrame = request;
          window.cancelAnimationFrame = cancel;
          const pending = [...frames.values()];
          frames.clear();
          pending.forEach((callback) => callback(performance.now()));
        },
      });
    });
    await page.getByRole("button", { name: /Search/ }).click();
    const input = page.getByRole("textbox", { name: "Search site content" });
    await input.fill("Total Serialism");
    await expect(input).toHaveValue("Total Serialism");
    await page.evaluate(() => {
      (window as unknown as { flushOpeningFrames: () => void }).flushOpeningFrames();
    });
    await expect(input).toBeFocused();
    await expect(input).toHaveValue("Total Serialism");
    // Opening a later session still starts with an empty query.
    await page.keyboard.press("Control+k");
    await expect(input).toHaveCount(0);
    await page.keyboard.press("Control+k");
    await expect(input).toBeFocused();
    await expect(input).toHaveValue("");
  });

  test("TOC initialization preserves prose nodes and scroll-reveal wrappers", async ({ page }) => {
    await page.addInitScript(() => {
      const frames = new Map<number, FrameRequestCallback>();
      const request = window.requestAnimationFrame.bind(window);
      const cancel = window.cancelAnimationFrame.bind(window);
      let nextId = 0;
      window.requestAnimationFrame = (callback) => {
        frames.set(++nextId, callback);
        return nextId;
      };
      window.cancelAnimationFrame = (id) => { frames.delete(id); };
      Object.assign(window, {
        flushTocFrames: () => {
          window.requestAnimationFrame = request;
          window.cancelAnimationFrame = cancel;
          const pending = [...frames.values()];
          frames.clear();
          pending.forEach((callback) => callback(performance.now()));
        },
      });
    });
    await page.goto("/blog/studio-notes-correctness-before-speed/");
    const prose = page.locator(".prose-custom");
    // Reveal's timer runs first; TOC's animation frame remains explicitly held.
    await expect(prose.locator(".blog-section").first()).toBeAttached();
    await expect(page.getByRole("navigation", { name: "Table of contents" })).toHaveCount(0);
    const originalProse = await prose.elementHandle();
    const heading = await prose.locator("h2").last().elementHandle();
    const wrapper = await prose.locator(".blog-section").last().elementHandle();
    expect(originalProse).not.toBeNull();
    expect(heading).not.toBeNull();
    expect(wrapper).not.toBeNull();
    await page.evaluate(() => {
      (window as unknown as { flushTocFrames: () => void }).flushTocFrames();
    });
    const toc = page.getByRole("navigation", { name: "Table of contents" });
    await expect(toc).toBeAttached();
    expect(await originalProse!.evaluate((node) => node.isConnected)).toBe(true);
    expect(await heading!.evaluate((node) => node.isConnected)).toBe(true);
    expect(await wrapper!.evaluate((node) => node.isConnected)).toBe(true);
    await expect(prose).toHaveClass(/prose-editorial/);
    const id = await heading!.getAttribute("id");
    expect(id).toBeTruthy();
    await expect(toc.locator(`a[href="#${id}"]`)).toHaveCount(1);
    await heading!.scrollIntoViewIfNeeded();
    await expect(prose.locator(".blog-section").last()).toHaveCSS("opacity", "1");
  });

  test("creative-loop study is indexed by site search", async ({ page }) => {
    await page.goto("/blog/");
    await page.getByRole("button", { name: /Search/ }).click();
    const searchInput = page.getByRole("textbox", { name: "Search site content" });
    // Opening resets the query and focuses on the next animation frame.
    await expect(searchInput).toBeFocused();
    await searchInput.fill("Borrow the creative loop");
    await expect(searchInput).toHaveValue("Borrow the creative loop");
    await expect(page.locator("[data-index]").filter({ hasText: /Borrow the creative loop/i }).first()).toBeVisible({ timeout: 10_000 });
  });

  test("home page responds with nav and hero", async ({ page }) => {
    const response = await page.goto("/");
    expect(response?.status()).toBe(200);
    await expect(page.locator("nav").first()).toBeVisible();
    await expect(page.locator("h1").first()).toBeVisible();
    await expect(page).toHaveTitle(/edgeless/i);
  });

  test("home workbench exposes live work, a connections map, and contact routes", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("/");

    await expect(page.getByRole("heading", { name: "What's running now." })).toBeVisible();
    await expect(page.getByRole("heading", { name: "From field note to working artifact." })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Start with why you're writing." })).toBeVisible();
    await expect(page.locator('[data-work-card="Total Serialism"] a[href="/total-serialism/app/"]')).toBeVisible();
    await expect(page.locator('a[href^="mailto:david@edgelesslab.com?subject=Speaking"]')).toBeVisible();

    const card = page.locator('[data-work-card="Agent safeguards"]');
    const handle = page.getByRole("button", { name: "Drag Agent safeguards card" });
    await handle.scrollIntoViewIfNeeded();
    await expect(handle).toBeVisible();
    const before = await card.evaluate((element) => getComputedStyle(element).transform);
    const box = await handle.boundingBox();
    expect(box).not.toBeNull();
    if (box) {
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width / 2 + 36, box.y + box.height / 2 + 18, { steps: 4 });
      await page.mouse.up();
    }
    await expect
      .poll(() => card.evaluate((element) => getComputedStyle(element).transform))
      .not.toBe(before);
    expect(errors).toEqual([]);
  });

  test("home workbench fits a 390px viewport", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "What's running now." })).toBeVisible();
    const dragHandles = page.locator('button[aria-label^="Drag "][aria-label$=" card"]');
    await expect(dragHandles).toHaveCount(4);
    await expect(dragHandles.first()).toBeHidden();
    const fits = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    expect(fits).toBe(true);
  });

  test("/lab/marimo/ lists exactly the verified publication catalog", async ({ page }) => {
    // Raw catalog is independently validated, not the same filtered export as the UI.
    const published = validateMarimoCatalog(marimoDemos);
    const urls = published.map((demo) => demo.published_url);
    // Catalog-declared legacy fallbacks keep their card but must not be links to a
    // preview that cannot load; every other published notebook stays an anchor.
    const denied = published.filter((demo) => isKnownMarimoFallback(demo.published_url));
    const admitted = published.filter((demo) => !isKnownMarimoFallback(demo.published_url));
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const response = await page.goto("/lab/marimo/");
    expect(response?.status()).toBe(200);
    const cards = page.locator("main [data-marimo-card]");
    await expect(cards).toHaveCount(published.length);
    const liveCards = page.locator('main a[data-marimo-card="admitted"]');
    await expect(liveCards).toHaveCount(admitted.length);
    expect((await liveCards.evaluateAll((els) => els.map((a) => a.getAttribute("href")))).sort())
      .toEqual(admitted.map((demo) => demo.published_url).sort());
    await expect(page.getByText(`${published.length} published notebooks`, { exact: false })).toBeVisible();
    // Relative/unregistered bundles remain forbidden; primary-domain links must
    // match exactly the canonical URLs admitted by the publication contract.
    await expect(page.locator('a[href^="/marimo/"]')).toHaveCount(0);
    const primaryUrls = urls.filter((url) => url.startsWith("https://edgelesslab.com/marimo/"));
    const primaryLinks = page.locator('a[href^="https://edgelesslab.com/marimo/"]');
    await expect(primaryLinks).toHaveCount(primaryUrls.length);
    expect((await primaryLinks.evaluateAll((els) => els.map((a) => a.getAttribute("href")))).sort()).toEqual([...primaryUrls].sort());
    for (const demo of admitted) {
      const card = liveCards.filter({ has: page.getByRole("heading", { name: demo.title, exact: true }) });
      await expect(card).toHaveCount(1);
      await expect(card).toHaveAttribute("href", demo.published_url);
      await expect(card).toHaveAttribute("target", "_blank");
      await expect(card).toHaveAttribute("rel", /noopener/);
      await expect(card).toContainText(demo.description);
      for (const tag of demo.tags.slice(0, 3)) await expect(card).toContainText(tag);
    }
    for (const demo of denied) {
      const card = page.locator('main [data-marimo-card="unavailable"]')
        .filter({ has: page.getByRole("heading", { name: demo.title, exact: true }) });
      await expect(card).toHaveCount(1);
      await expect(card).toContainText(demo.description);
      await expect(card).toContainText("Preview unavailable");
      // No route advertisement: a denied card is not a link and carries no href.
      await expect(card).not.toHaveAttribute("href");
      await expect(card.locator("a, iframe")).toHaveCount(0);
      for (const tag of demo.tags.slice(0, 3)) await expect(card).toContainText(tag);
    }
    await expect(page.locator('main a[data-marimo-card="unavailable"]')).toHaveCount(0);
    for (const draft of marimoDemos.filter((demo) => demo.published_url == null)) {
      await expect(cards.getByRole("heading", { name: draft.title, exact: true })).toHaveCount(0);
    }
    const jsonLd = (await page.locator('script[type="application/ld+json"]').allTextContents())
      .map((text) => JSON.parse(text))
      .find((item) => item["@type"] === "CollectionPage");
    expect(jsonLd).toBeDefined();
    expect(jsonLd.numberOfItems).toBe(published.length);
    expect(jsonLd.itemListElement).toEqual(published.map((demo, i) => ({
      "@type": "ListItem", position: i + 1, name: demo.title, url: demo.published_url,
    })));
    const populatedCategories = marimoCategories.filter((category) => published.some((demo) => demo.category === category));
    await expect(page.locator("main section")).toHaveCount(populatedCategories.length);
    for (const category of marimoCategories) {
      const demos = published.filter((demo) => demo.category === category);
      const section = page.locator("main section").filter({ has: page.getByRole("heading", { name: category, exact: true }) });
      if (!demos.length) {
        await expect(section).toHaveCount(0);
        continue;
      }
      await expect(section).toBeVisible();
      await expect(section.getByText(`${demos.length} ${demos.length === 1 ? "demo" : "demos"}`, { exact: true })).toBeVisible();
      await expect(section.locator("[data-marimo-card]")).toHaveCount(demos.length);
      expect(await section.locator("h3").allTextContents()).toEqual(demos.map((demo) => demo.title));
    }
    expect(errors).toEqual([]);
  });

  test("/field-notes/ renders the featured studies", async ({ page }) => {
    // Match the canonical trailing-slash route emitted by the static export.
    const response = await page.goto("/field-notes/");
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { name: "Field Notes" })).toBeVisible();
    const cards = page.locator('a[href^="/creative-demos/"]');
    expect(await cards.count()).toBeGreaterThanOrEqual(6);
  });

  test("command palette opens and searches without runtime errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await page.goto("/blog/");
    await page.getByRole("button", { name: /Search/ }).click();

    const searchInput = page.getByRole("textbox", { name: "Search site content" });
    await expect(searchInput).toBeVisible();
    await searchInput.fill("Total Serialism");
    await expect(
      page.locator("[data-index]").filter({ hasText: /Total Serialism/i }).first(),
    ).toBeVisible({ timeout: 10_000 });
    expect(errors).toEqual([]);
  });

  test("/lab/prompt-engine/ loads and generates a batch", async ({ page }) => {
    const response = await page.goto("/lab/prompt-engine/");
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { name: "Prompt Engine" })).toBeVisible();

    // Default batch size is 24; generating may lazy-fetch the museum sref pack.
    await page.getByRole("button", { name: /^Generate/ }).click();
    const cards = page.locator("[data-prompt-card]");
    await expect(cards.first()).toBeVisible({ timeout: 20_000 });
    expect(await cards.count()).toBeGreaterThanOrEqual(12);
    await expect(page.locator("[data-copy-prompt]").first()).toBeVisible();
  });

  test("/lab/prompt-engine/ wide engine rolls with a pinned register", async ({ page }) => {
    await page.goto("/lab/prompt-engine/");
    await expect(page.getByRole("button", { name: /^Wide/ })).toHaveAttribute("aria-pressed", "true");

    // The register list fills once the lazily loaded wide.py banks arrive.
    const register = page.getByLabel("Register");
    await expect(register).toBeEnabled({ timeout: 20_000 });
    await register.selectOption({ index: 5 });
    const pinned = await register.inputValue();
    expect(pinned).not.toBe("");

    await page.getByRole("button", { name: /^Generate/ }).click();
    const cards = page.locator("[data-prompt-card]");
    await expect(cards.first()).toBeVisible({ timeout: 20_000 });
    const n = await cards.count();
    expect(n).toBeGreaterThanOrEqual(12);
    await expect(cards.filter({ hasText: pinned })).toHaveCount(n);
    await expect(cards.first()).toContainText(/--ar \S+ --s \d+/);
    // coverage state persisted to this browser
    await expect(page.getByText(/candidates walked/)).toBeVisible();
  });

  test("/lab/prompt-engine/ generates with a custom-taste subject", async ({ page }) => {
    await page.goto("/lab/prompt-engine/");
    await expect(page.getByRole("heading", { name: "Prompt Engine" })).toBeVisible();

    // Taste packs customize the classic (blender.py) engine; wide is the default.
    await page.getByRole("button", { name: /^Classic themes/ }).click();

    // This flow customizes the TAGGED subject bank, so pick the theme that reads
    // from it. As of the r30 bank refresh the default (Nous Branded) draws from
    // the wide subject bank, where these tagged entries never surface.
    await page.getByRole("button", { name: /Colorist Typography/ }).click();

    // Open the Customize (bring-your-own-taste) drawer.
    await page.getByRole("button", { name: /Customize banks/ }).click();

    // Expand the tagged Subjects axis and add a distinctive custom subject.
    const SUBJECT = "a quokka wearing a brass monocle";
    await page.getByRole("button", { name: /Subjects \(tagged bank\)/ }).click();
    await page.getByLabel("Subject text").fill(SUBJECT);
    await page.getByRole("button", { name: "Add subject" }).click();

    // Replace so ONLY the custom subject can be picked — makes the effect of
    // the custom bank deterministic in the generated batch.
    await page
      .getByRole("switch", { name: /Replace \(use only my entries/ })
      .click();

    // Generate a real batch; it must roll with the resolved custom banks.
    await page.getByRole("button", { name: /^Generate/ }).click();
    const cards = page.locator("[data-prompt-card]");
    await expect(cards.first()).toBeVisible({ timeout: 20_000 });

    // The custom subject must surface in the real generated output.
    await expect(
      cards.filter({ hasText: SUBJECT }).first(),
    ).toBeVisible({ timeout: 20_000 });
  });

  test("home page has no severe console errors", async ({ page }) => {
    // Known pre-existing issues (2026-07-05), filtered so this test only
    // catches NEW severe errors. Remove entries as the underlying bugs get fixed:
    //  - X-Frame-Options via <meta> is ignored by browsers (should be an HTTP header)
    //  - React error #418 = hydration mismatch on the home page
    const KNOWN_ISSUES = /X-Frame-Options may only be set via an HTTP header|Minified React error #418/;
    const errors: string[] = [];
    const record = (entry: string) => {
      if (!KNOWN_ISSUES.test(entry)) errors.push(entry);
    };
    page.on("pageerror", (err) => record(`pageerror: ${err.message}`));
    page.on("console", (msg: ConsoleMessage) => {
      if (msg.type() !== "error") return;
      const text = msg.text();
      // Benign in the static-file-server context: analytics/beacon endpoints
      // don't exist here, and 404s for optional resources are not app bugs.
      if (/posthog|favicon|Failed to load resource|net::ERR_/i.test(text)) return;
      record(`console.error: ${text}`);
    });
    await page.goto("/");
    await page.waitForLoadState("networkidle").catch(() => {});
    expect(errors).toEqual([]);
  });
});

// The publishable architecture is an independent public document, not a view
// into operational data. Exercise its real controls in the static export.
test("public swarm Field Note is discoverable and interactive", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/field-notes/");
  const link = page.locator('a[href="/creative-demos/connected-learning-swarm/"]');
  await expect(link).toContainText("The Return Path");
  await link.click();
  await expect(page.getByRole("heading", { name: "The Return Path", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Play walkthrough" }).click();
  await expect(page.locator("#trace-counter")).toHaveText("Handoff 1 / 11");
  await expect(page.locator("#packet-layer animateMotion")).toHaveCount(1);
  await expect(page.locator(".graph-edge.active .wire")).toHaveCSS("stroke", "rgb(198, 242, 78)");
  await page.getByRole("button", { name: "Pause" }).click();
  await page.getByRole("button", { name: "Work engine", exact: true }).click();
  await page.getByLabel("Follow a scenario", { exact: true }).selectOption("failure");
  await page.getByRole("button", { name: "Next handoff" }).click();
  await page.getByRole("button", { name: "Next handoff" }).click();
  await expect(page.locator("#trace-counter")).toHaveText("Handoff 2 / 5");
  await page.getByRole("button", { name: "Inspect Bounded recovery", exact: true }).click();
  await expect(page.locator("#detail-title")).toHaveText("Bounded recovery");
  await page.getByRole("button", { name: "Field sheet", exact: true }).click();
  await expect(page.locator("#architecture-svg")).toHaveAttribute("data-theme", "light");
  await page.getByRole("button", { name: "Present", exact: true }).click();
  await page.getByRole("button", { name: "Hide guide", exact: true }).click();
  await expect(page.locator(".walkthrough")).not.toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".walkthrough")).toBeVisible();
  expect(errors).toEqual([]);
});

test("public swarm Field Note fits a mobile viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/creative-demos/connected-learning-swarm/");
  await expect(page.getByRole("heading", { name: "The Return Path", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Play walkthrough" })).toBeVisible();
  const fits = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  expect(fits).toBe(true);
  await page.getByRole("button", { name: "Zoom in", exact: true }).click();
  await expect(page.locator("#zoom-label")).toHaveText("125%");
});
