import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
const base = "content/field-notes/agent-crashes/";
const fold = JSON.parse(readFileSync(base + "fold.viewer.json", "utf8"));
const results = JSON.parse(readFileSync(base + "faithfulness/results.json", "utf8"));
const percent = (n: number) => (100 * n).toFixed(3);
const spread = (x: {mean: number; min: number; max: number}) => `${percent(x.mean)} [${percent(x.min)}–${percent(x.max)}]`;

for (const width of [375, 1440]) {
  test.describe(`TextFold at ${width}px`, () => {
    test.use({ viewport: { width, height: 1000 }, contextOptions: { reducedMotion: "reduce" } });

    test("keys 1–5 strictly reduce visible text and preserve provenance", async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.goto("/creative-demos/agent-crashes-textfold/");
      await expect(page.locator(".section")).toHaveCount(6);
      await expect(page.locator(".section h2")).toHaveText(fold.map((s: {section: string}) => s.section));
      await expect(page.locator("#fold-lines rect")).toHaveCount(30);
      await expect(page.locator("#fold-labels > text")).toHaveCount(6);
      const lengths: number[] = [];
      const pageLengths: number[] = [];
      for (let level = 1; level <= 5; level++) {
        await page.keyboard.press(String(level));
        await expect(page.locator("#level")).toHaveValue(String(level));
        await expect(page.locator(".section").first()).toHaveAttribute("data-level", String(level));
        await expect(page.locator(".provenance").first()).toContainText(level <= 2 ? "Author-source · verbatim" : "AI-written fold");
        await expect(page.locator(".paragraphs p")).toHaveCount(23);
        await expect(page.locator(".paragraphs p")).toHaveText(fold.flatMap((s: {paragraphs: {levels: Record<string, string>}[]}) => s.paragraphs.map(p => p.levels[level])));
        lengths.push((await page.locator("#reading").innerText()).length);
        pageLengths.push((await page.locator("body").innerText()).length);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
        if (level <= 2) {
          expect(await page.locator(".paragraphs").first().evaluate(el => getComputedStyle(el).fontFamily)).toContain("Georgia");
        }
      }
      for (let i = 1; i < lengths.length; i++) {
        expect(lengths[i - 1]).toBeGreaterThan(lengths[i]);
        expect(pageLengths[i - 1]).toBeGreaterThan(pageLengths[i]);
      }
      console.log(`${width}px section text lengths: ${lengths.join(" > ")}; body: ${pageLengths.join(" > ")}`);
      await expect(page.locator("#reading")).toHaveClass(/map/);
      await page.screenshot({ path: testInfo.outputPath(`textfold-map-${width}.png`), fullPage: true });
      expect(errors).toEqual([]);
    });

    test("map cards unfold independently; slider and segmented controls reset local depth", async ({ page }, testInfo) => {
      await page.goto("/creative-demos/agent-crashes-textfold/");
      const first = page.locator(".section").first();
      const second = page.locator(".section").nth(1);
      await first.locator("h2").click();
      await expect(first).toHaveAttribute("data-level", "4");
      await expect(first).toHaveClass(/expanded/);
      await expect(first.locator(".unfold")).toHaveAttribute("aria-expanded", "true");
      await expect(second).toHaveAttribute("data-level", "5");
      await first.locator(".unfold").click();
      await first.locator(".unfold").click();
      await expect(first).toHaveAttribute("data-origin", "author");
      await first.locator(".unfold").click();
      await expect(first.locator(".unfold")).toBeDisabled();
      await expect(first).toHaveAttribute("data-level", "1");
      await page.screenshot({ path: testInfo.outputPath(`textfold-unfolded-${width}.png`), fullPage: true });
      await first.getByRole("button", { name: "Follow global level" }).click();
      await expect(first).toHaveAttribute("data-level", "5");
      await first.locator(".unfold").click();
      const slider = page.getByRole("slider", { name: /Reading depth/ });
      await slider.focus();
      await page.keyboard.press("Home");
      await expect(slider).toHaveValue("1");
      await expect(second).toHaveAttribute("data-level", "1");
      await slider.blur();
      await page.keyboard.press("5");
      await first.locator(".unfold").click();
      await page.getByRole("button", { name: "Level 3: Key", exact: true }).click();
      await expect(first).toHaveAttribute("data-level", "3");
      await expect(second).toHaveAttribute("data-level", "3");
      await expect(page.locator(".reset:visible")).toHaveCount(0);
      await expect(page.getByRole("link", { name: "chenxiachan / TextFold" })).toHaveAttribute("href", "https://github.com/chenxiachan/textfold");
      await expect(page.locator("#verbatim-chart")).toBeVisible();
      await expect(page.locator("#run-results tbody tr")).toHaveCount(9);
    });

    test("raw experiment rows, means, spreads and caveats match source", async ({ page }) => {
      await page.goto("/creative-demos/agent-crashes-textfold/");
      await expect(page.locator("#run-results tbody tr")).toHaveCount(9);
      for (const [id, run] of Object.entries(results.per_run) as [string, any][]) {
        await expect(page.locator("#run-results tbody tr").filter({has: page.getByRole("rowheader", {name: id, exact: true})}).locator("th,td")).toHaveText([id, String(run.lexical.sentences), percent(run.lexical.verbatim_share), percent(run.lexical.fuzzy_share), ...["supported","absent","contradicted"].map(k => String(run.claim_counts[k]))]);
      }
      const labels: Record<string, string> = {essay: "Essay", floatingpoint: "Floating point", modules: "Modules"};
      for (const [text, metric] of Object.entries(results.per_text) as [string, any][]) {
        const counts = ["supported","absent","contradicted"].map(k => Object.values(results.per_run).filter((r: any) => r.text === text).reduce((sum: number, r: any) => sum + r.claim_counts[k], 0));
        await expect(page.locator("#claim-summary tbody tr").filter({hasText: labels[text]}).locator("th,td")).toHaveText([labels[text] + " / 3", `${metric.sampled_claims}: ${counts.join(" / ")}`, ...["supported","absent","contradicted"].map(k => spread(metric.sampled_claim_shares[k]))]);
        const bar = page.locator(`#verbatim-chart g[data-text="${text}"]`);
        for (const k of ["mean","min","max"]) await expect(bar).toHaveAttribute("data-" + k, String(metric.verbatim_share[k]));
      }
      const experiment = page.locator("#experiment");
      await expect(experiment).toContainText("L2 extraction is wrapper-enforced");
      await expect(experiment).toContainText("NOT human consensus");
      await expect(experiment).toContainText("not false Python claims");
      await expect(page.locator("#measured")).toContainText("do not independently validate semantics");
      await expect(page.locator("#measured")).toContainText("550 completed");
      await page.getByText("Full findings, examples and limitations", {exact: true}).click();
      await expect(page.locator("#findings-content")).toContainText("279 claims across 90 spans");
      await expect(page.locator("#findings-content")).toContainText("not semantic judgments");
      await expect(page.locator("#findings-content")).toContainText("essay-01:p6:L3#5");
      await expect(page.locator("body")).not.toContainText(/Placeholder edition|no labels loaded|awaiting evidence/i);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });


    test("fold payload is rendered as text, never markup", async ({ page }) => {
      const malicious = structuredClone(fold);
      const payload = '<img id="fold-xss" src="invalid" onerror="window.__injected=true">';
      malicious[0].paragraphs[0].levels[1] = payload;
      await page.route("**/creative-demos/agent-crashes-textfold/", async route => {
        const response = await route.fetch();
        const body = (await response.text()).replace(/(<script id="fold-data" type="application\/json">)[\s\S]*?(<\/script>)/, (_, a, b) => a + JSON.stringify(malicious).replace(/</g, "\\u003c") + b);
        await route.fulfill({response, body});
      });
      await page.goto("/creative-demos/agent-crashes-textfold/");
      await page.keyboard.press("1");
      await expect(page.locator(".paragraphs p").first()).toHaveText(payload);
      await expect(page.locator("#fold-xss")).toHaveCount(0);
      expect(await page.evaluate(() => "__injected" in window)).toBe(false);
    });

    test("global keys reset overrides, but do not hijack focused slider", async ({ page }) => {
      await page.goto("/creative-demos/agent-crashes-textfold/");
      await page.locator(".unfold").first().click();
      await page.keyboard.press("2");
      await expect(page.locator('.section[data-level="2"]')).toHaveCount(6);
      await expect(page.locator(".reset:visible")).toHaveCount(0);
      await page.locator("#level").focus();
      await page.keyboard.press("4");
      await expect(page.locator("#level")).toHaveValue("2");
    });
  });
}

test("exported Field Notes actually links the reading instrument", async ({ page }) => {
  await page.goto("/field-notes/");
  await page.getByRole("button", {name: /^Curated/}).click();
  await expect(page.getByRole("link", {name: /Why our agents crashed/}).first()).toHaveAttribute("href", "/creative-demos/agent-crashes-textfold/");
});

test("experiment findings stay accessible without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({javaScriptEnabled: false, baseURL: test.info().project.use.baseURL});
  const page = await context.newPage();
  await page.goto("/creative-demos/agent-crashes-textfold/");
  await expect(page.locator(".section")).toHaveCount(0); // folding script is genuinely disabled
  await expect(page.locator("#run-results tbody tr")).toHaveCount(9);
  await expect(page.locator("#claim-summary tbody tr")).toHaveCount(3);
  await page.getByText("Full findings, examples and limitations", {exact: true}).click();
  await expect(page.locator("#findings-content")).toContainText("279 claims across 90 spans");
  await context.close();
});
