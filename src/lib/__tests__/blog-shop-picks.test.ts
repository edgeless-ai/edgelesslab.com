import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  blogShopPicks,
  blogShopSkips,
  insertShopPick,
  renderShopPickHtml,
  shopPickHref,
} from "../blog-shop-picks";

const root = process.cwd();

function h2s(md: string): string[] {
  return md
    .split("\n")
    .filter((l) => /^## /.test(l))
    .map((l) => l.replace(/^## /, "").trim());
}

describe("blog shop picks", () => {
  it("has at most one pick per post", () => {
    const slugs = blogShopPicks.map((p) => p.postSlug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it("links every pick to its /d/<slug>/ page with utm_source=blog_inline", () => {
    for (const pick of blogShopPicks) {
      const url = new URL(shopPickHref(pick));
      expect(url.origin).toBe("https://shop.edgelesslab.com");
      expect(url.pathname).toBe(`/d/${pick.designSlug}/`);
      expect(url.searchParams.get("utm_source")).toBe("blog_inline");
      expect(url.searchParams.get("utm_campaign")).toBe(pick.postSlug);
    }
  });

  it("targets real posts, real headings and a shipped thumbnail", () => {
    for (const pick of blogShopPicks) {
      const md = fs.readFileSync(path.join(root, "content/blog", `${pick.postSlug}.md`), "utf8");
      expect(h2s(md)).toContain(pick.beforeHeading);
      expect(fs.existsSync(path.join(root, "public", pick.image))).toBe(true);
    }
  });

  it("inserts exactly one card directly before the configured heading", () => {
    const pick = blogShopPicks[0];
    const html = `<p>intro</p><h2 id="a">First</h2><p>x</p><h2 id="b">${pick.beforeHeading}</h2><p>y</p>`;
    const out = insertShopPick(html, pick.postSlug);
    expect(out.match(/data-shop-pick=/g)?.length).toBe(1);
    expect(out.indexOf("data-shop-pick")).toBeLessThan(out.indexOf(`>${pick.beforeHeading}</h2>`));
    expect(out.indexOf("data-shop-pick")).toBeGreaterThan(out.indexOf(">First</h2>"));
  });

  it("fails closed when the post has no pick or the heading is missing", () => {
    const html = `<h2 id="a">Nothing here</h2>`;
    expect(insertShopPick(html, "no-such-post")).toBe(html);
    expect(insertShopPick(html, blogShopPicks[0].postSlug)).toBe(html);
  });

  it("escapes catalog text in the card", () => {
    const out = renderShopPickHtml({ ...blogShopPicks[0], title: `<script>x</script> & "q"` });
    expect(out).not.toContain("<script>");
    expect(out).toContain("&lt;script&gt;x&lt;/script&gt; &amp; &quot;q&quot;");
  });

  it("states the no-account path on every card", () => {
    for (const pick of blogShopPicks) {
      expect(renderShopPickHtml(pick)).toContain("No account needed");
    }
  });

  it("records a reason for every skipped top page", () => {
    for (const skip of blogShopSkips) expect(skip.reason.length).toBeGreaterThan(20);
  });
});
