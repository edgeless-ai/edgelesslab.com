import { describe, expect, it, vi } from "vitest";
import { verifyMarimoLive, verifyMarimoNotFound } from "../../../tests/helpers/verify-marimo-live";
import type { PublishedMarimoDemo } from "../marimo-demos";

const demo: PublishedMarimoDemo = {
  slug: "fixture", title: "Fixture", description: "Test only",
  category: "Research", tags: ["test"], published_url: "https://marimo.edgelesslab.com/fixture/",
};
const notebook = '<title>fixture</title><marimo-wasm hidden></marimo-wasm><marimo-code hidden>encoded-python</marimo-code><script type="module" src="./assets/index.js"></script>';
const html = (text = notebook, status = 200) => new Response(text, { status, headers: { "content-type": "text/html" } });
const asset = (text = "console.log('fixture')", status = 200, type = "application/javascript") => new Response(text, { status, headers: { "content-type": type } });
const mock = (...responses: Response[]) => vi.fn<typeof fetch>().mockImplementation(async () => {
  const response = responses.shift();
  if (!response) throw new Error("Unexpected extra request");
  return response;
});

describe("publisher live delivery gate", () => {
  it("requires real 404s for unknown slugs and nested assets on the selected host", async () => {
    const fetcher = mock(html("Notebook not found", 404), html("Notebook not found", 404));
    await verifyMarimoNotFound("https://preview.example", fetcher);
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual([
      "https://preview.example/bogus-slug-zz/", "https://preview.example/bogus-slug-zz/assets/missing.js",
    ]);
    expect(fetcher.mock.calls.every(([, options]) => options?.redirect === "error")).toBe(true);
  });
  it("rejects soft-404, redirects and notebooks disguised as 404", async () => {
    for (const response of [html(), html("redirect", 302), html(notebook, 404)]) {
      await expect(verifyMarimoNotFound(undefined, mock(response))).rejects.toThrow(/routing failed|fallback served/);
    }
  });
  it.each([
    "https://marimo.edgelesslab.com/fixture/",
    "https://edgelesslab.com/marimo/fixture/",
  ])("checks the canonical notebook %s AND its same-directory entry bundle", async (published_url) => {
    const publication = { ...demo, published_url };
    const fetcher = mock(html(), asset());
    await verifyMarimoLive(publication, fetcher);
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual([published_url, `${published_url}assets/index.js`]);
    expect(fetcher.mock.calls.every(([, options]) => options?.redirect === "error")).toBe(true);
  });
  it("rejects 404 and soft-404/unverified pages", async () => {
    await expect(verifyMarimoLive(demo, mock(html("Not found", 404)))).rejects.toThrow(/delivery failed/);
    await expect(verifyMarimoLive(demo, mock(html("<html>Not published</html>")))).rejects.toThrow(/Not a runnable/);
    await expect(verifyMarimoLive(demo, mock(html(notebook.replace("encoded-python", ""))))).rejects.toThrow(/Not a runnable/);
  });
  it("rejects an HTTP 200 page serving a different notebook (catch-all fallback)", async () => {
    const fallback = notebook.replace(
      "<title>fixture</title>",
      "<title>2610.20637-taylor-attention-state-economy</title>",
    );
    const fetcher = mock(html(fallback));
    await expect(verifyMarimoLive(demo, fetcher)).rejects.toThrow(/Wrong notebook served/);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it("rejects a runnable notebook page with no served title identity", async () => {
    const untitled = '<marimo-wasm hidden></marimo-wasm><marimo-code hidden>encoded-python</marimo-code><script type="module" src="./assets/index.js"></script>';
    const fetcher = mock(html(untitled));
    await expect(verifyMarimoLive(demo, fetcher)).rejects.toThrow(/Wrong notebook served/);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it("rejects missing, off-origin and off-notebook entry bundles", async () => {
    for (const entry of ["", '<script type="module" src="https://evil.example/a.js"></script>', '<script type="module" src="/other/a.js"></script>']) {
      const body = notebook.replace(/<script.*<\/script>/, entry);
      await expect(verifyMarimoLive(demo, mock(html(body)))).rejects.toThrow(/Missing notebook entry|Unexpected notebook entry/);
    }
  });
  it.each([
    "https://marimo.edgelesslab.com/fixture/",
    "https://edgelesslab.com/marimo/fixture/",
  ])("keeps entry bundles within the exact notebook directory for %s", async (published_url) => {
    for (const entry of [
      "https://evil.example/marimo/fixture/assets/index.js",
      "/fixture/assets/index.js", "/marimo/other/assets/index.js",
      "/marimo/fixture-other/assets/index.js", "../assets/index.js",
      "./%2e%2e/assets/index.js",
    ]) {
      if (entry.startsWith(new URL(published_url).pathname)) continue;
      const fetcher = mock(html(notebook.replace("./assets/index.js", entry)));
      await expect(verifyMarimoLive({ ...demo, published_url }, fetcher)).rejects.toThrow(/Unexpected notebook entry/);
      expect(fetcher).toHaveBeenCalledTimes(1);
    }
  });
  it("rejects HTML and bundle redirects without following them", async () => {
    await expect(verifyMarimoLive(demo, mock(html("redirect", 302)))).rejects.toThrow(/delivery failed/);
    await expect(verifyMarimoLive(demo, mock(html(), asset("redirect", 302)))).rejects.toThrow(/Broken notebook entry/);
  });
  it("rejects broken/missing/soft-404/empty JavaScript even when the HTML returns 200", async () => {
    for (const response of [asset("missing", 404), asset("<html>Not found</html>", 200, "text/html"), asset("")]) {
      await expect(verifyMarimoLive(demo, mock(html(), response))).rejects.toThrow(/Broken notebook entry/);
    }
  });
  it("fails closed on network errors without rerun loops", async () => {
    const fetcher = vi.fn<typeof fetch>().mockRejectedValue(new Error("network unavailable"));
    await expect(verifyMarimoLive(demo, fetcher)).rejects.toThrow("network unavailable");
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
});
