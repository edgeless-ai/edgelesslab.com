// Run against a static server serving out/. Arguments: base URL, screenshot directory.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { chromium, expect } from "@playwright/test";

const require = createRequire(import.meta.url);
const sharp = createRequire(require.resolve("next/package.json"))("sharp");
const [url, directory] = process.argv.slice(2);
if (!url || !directory) throw new Error("Expected a static server URL and a screenshot directory");

async function pixels(canvas) {
  const png = await canvas.evaluate(el => el.toDataURL("image/png").split(",")[1]);
  return sharp(Buffer.from(png, "base64")).removeAlpha().raw().toBuffer({ resolveWithObject: true });
}
function variance({ data }) {
  let sum = 0, squares = 0;
  const count = data.length / 3;
  for (let i = 0; i < data.length; i += 3) {
    const luminance = .2126 * data[i] + .7152 * data[i+1] + .0722 * data[i+2];
    sum += luminance; squares += luminance * luminance;
  }
  return squares / count - (sum / count) ** 2;
}
function changedPixels(a, b) {
  assert.deepEqual(a.info, b.info);
  let count = 0;
  for (let i = 0; i < a.data.length; i += 3) {
    if (a.data.readUIntBE(i, 3) !== b.data.readUIntBE(i, 3)) count++;
  }
  return count;
}

async function verify(browser, width, height) {
  const mobile = width < 600;
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: mobile, isMobile: mobile, colorScheme: "dark" });
  try {
    const page = await context.newPage();
    page.on("pageerror", error => console.error("Page error:", error.message));
    page.on("console", message => { if (message.type() === "error") console.error("Browser:", message.text()); });
    page.on("response", response => {
      if (response.status() >= 400) console.error(`HTTP ${response.status()}: ${new URL(response.url()).pathname}`);
    });
    // Observe the real worker boundary so animation alone cannot pass the input/pause checks.
    await page.addInitScript(() => {
      const original = Worker.prototype.postMessage;
      window.gameInput = [];
      window.gameWrites = 0;
      Worker.prototype.postMessage = function(message, ...rest) {
        if (message?.type === "start" || message?.type === "resize") {
          window.gameGrid = { columns: message.columns, rows: message.rows };
        }
        if (message?.type === "start") this.addEventListener("message", event => {
          if (event.data?.type === "write") window.gameWrites++;
          if (event.data?.type === "locator") {
            window.gameLocator = event.data.point;
            if (event.data.point && !window.resumeRound) {
              // Hold the first marked frame while the browser captures its one-second cue.
              this.postMessage({ type: "active", active: false });
              window.resumeRound = () => this.postMessage({ type: "active", active: true });
            }
          }
        });
        if (message?.type === "data") window.gameInput.push(message.data);
        return original.call(this, message, ...rest);
      };
    });
    await page.goto(new URL("/play/", url).href, { waitUntil: "domcontentloaded", timeout: 120000 });
    await page.getByRole("button", { name: "Reject analytics" }).click();
    await page.getByRole("link", { name: /Move Like a Bug/ }).click();
    await page.waitForURL("**/play/move-like-a-bug/");
    await page.reload({ waitUntil: "domcontentloaded" });
    const screen = page.locator(".play-screen");
    const canvas = screen.locator(".term-gpu-canvas");
    await expect(screen).toHaveAttribute("data-phase", "title", { timeout: 30000 });
    await expect(canvas).toBeVisible();
    const { columns, rows } = await page.evaluate(() => window.gameGrid);
    const cellWidth = (await canvas.boundingBox()).width / columns;
    assert(cellWidth >= (mobile ? 10.9 : 15.9), `cell width ${cellWidth}px at ${width}px`);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "horizontal overflow");
    await page.getByRole("button", { name: "Start", exact: true }).click();
    await expect(screen).toHaveAttribute("data-phase", "handoff");
    await page.waitForFunction(() => window.gameWrites > 2);
    await page.waitForTimeout(150);
    const selection = await pixels(canvas);
    if (mobile) {
      // Tap the amber body of a visible carrier inside the arena.
      const { width: w, height: h } = selection.info;
      let point;
      for (let y = Math.floor(h * .30); y < h * .70 && !point; y++) {
        for (let x = Math.floor(w * .12); x < w * .88; x++) {
          const i = 3 * (y * w + x);
          if (selection.data[i] > 205 && selection.data[i+1] > 120 && selection.data[i+1] < 200 && selection.data[i+2] < 125) {
            point = { x, y }; break;
          }
        }
      }
      assert(point, "visible amber carrier to tap");
      const bounds = await canvas.boundingBox();
      await page.touchscreen.tap(bounds.x + point.x * bounds.width / w, bounds.y + point.y * bounds.height / h);
    } else {
      await page.keyboard.press("1");
    }
    await expect(screen).toHaveAttribute("data-phase", "playing");
    const locator = screen.locator(".play-locator");
    await expect(locator).toBeVisible();
    await expect.poll(() => page.evaluate(() => {
      const board = document.querySelector(".term-gpu-canvas").getBoundingClientRect();
      const ring = document.querySelector(".play-locator")?.getBoundingClientRect();
      const point = window.gameLocator;
      if (!ring || !point) return false;
      const cell = board.width / window.gameGrid.columns;
      const row = board.height / window.gameGrid.rows;
      const centerX = board.left + (point.x + 1) * cell;
      const centerY = board.top + (point.y + point.rows / 2) * row;
      return Math.abs(ring.left + ring.width / 2 - centerX) < 2 &&
        Math.abs(ring.top + ring.height / 2 - centerY) < 2;
    }), { timeout: 1000 }).toBe(true);
    const path = resolve(directory, `play-${width}.png`);
    await page.evaluate(() => window.scrollTo(0, 0));
    const controls = await page.getByRole("group", { name: "Steer your ant" }).boundingBox();
    assert(controls.y + controls.height <= height, "steering controls must fit below the board");
    await page.screenshot({ path });
    const before = await pixels(canvas);
    await page.evaluate(() => window.resumeRound());
    for (let i = 0; i < 4; i++) {
      if (mobile) await page.getByRole("button", { name: "Steer right" }).tap();
      else await page.keyboard.press("ArrowRight");
      await page.waitForTimeout(85);
    }
    const keys = await page.evaluate(() => window.gameInput);
    assert(keys.filter(key => /^\x1b\[[\d;:]*C$/.test(key)).length >= 4, "four right-arrow reports");
    if (mobile) assert(keys.some(key => key.startsWith("\x1b[<0;")), "SGR terminal tap");
    const after = await pixels(canvas);
    const delta = changedPixels(before, after);
    const spread = variance(after);
    assert(spread > 0 && delta > 0 && changedPixels(selection, after) > 0, "interactive canvas pixels");
    await expect(locator).toBeVisible();
    await expect(locator).toBeHidden({ timeout: 2000 });
    if (mobile) {
      const bounds = await canvas.boundingBox();
      await page.touchscreen.tap(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
    } else {
      await page.keyboard.press("ArrowLeft");
    }
    await expect(locator).toBeVisible();
    await page.evaluate(() => {
      // Even a short page must let the whole board leave a tall desktop viewport.
      document.body.style.paddingBottom = "110vh";
      window.scrollTo(0, document.body.scrollHeight);
    });
    await expect(screen).toHaveAttribute("data-active", "false");
    await page.waitForTimeout(200);
    const writes = await page.evaluate(() => window.gameWrites);
    await page.waitForTimeout(800);
    assert.equal(await page.evaluate(() => window.gameWrites), writes, "worker writes while off screen");
    await screen.scrollIntoViewIfNeeded();
    await expect(screen).toHaveAttribute("data-active", "true");
    await page.waitForFunction(count => window.gameWrites > count, writes);
    await expect(screen).toHaveAttribute("data-phase", "playing");
    // Exercise the visibilitychange handler while the board still intersects the viewport.
    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", { configurable: true, value: true });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await expect(screen).toHaveAttribute("data-active", "false");
    await page.waitForTimeout(180);
    const hiddenWrites = await page.evaluate(() => window.gameWrites);
    await page.waitForTimeout(600);
    assert.equal(await page.evaluate(() => window.gameWrites), hiddenWrites, "worker writes in hidden tab");
    await page.evaluate(() => {
      delete document.hidden;
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await expect(screen).toHaveAttribute("data-active", "true");
    await expect(page.getByRole("button", { name: "Restart" })).toBeVisible({ timeout: 34000 });
    await page.getByRole("button", { name: "Restart" }).click();
    await expect(screen).toHaveAttribute("data-phase", "handoff");
    console.log(`${width}x${height}: grid=${columns}x${rows}, cell=${cellWidth.toFixed(2)}px, WebGL variance=${spread.toFixed(2)}, changed pixels=${delta}, input/locator/expiry/pause/resume/restart passed; ${path}`);
  } finally { await context.close(); }
}

const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL, args: ["--enable-unsafe-swiftshader"] });
try {
  await Promise.all([verify(browser, 390, 844), verify(browser, 1440, 900)]);
} finally { await browser.close(); }
