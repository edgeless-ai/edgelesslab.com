import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { creativeCodingGuides } from "../creative-coding-guides";
import { posts } from "../blog";

const root = process.cwd();
const catalog = JSON.parse(fs.readFileSync(path.join(root, "public/.well-known/ai-catalog.json"), "utf8"));
const llms = fs.readFileSync(path.join(root, "src/app/llms.txt/route.ts"), "utf8");

describe("recovered creative coding guides", () => {
  it("registers three unique posts in the production blog and discovery indexes", () => {
    expect(creativeCodingGuides).toHaveLength(3);
    for (const post of creativeCodingGuides) {
      expect(posts.filter(p => p.slug === post.slug)).toHaveLength(1);
      expect(catalog.entries.some((entry: {url: string}) => entry.url.endsWith(`/blog/${post.slug}`))).toBe(true);
      expect(llms).toContain(`/blog/${post.slug}`);
      expect(post.content.length).toBeGreaterThan(2000);
    }
  });

  it("links only to registered blog posts or concrete shipped artifacts", () => {
    for (const post of creativeCodingGuides) {
      for (const match of post.content.matchAll(/\]\((\/[^)]+)\)/g)) {
        const href = match[1].replace(/\/$/, "");
        const blogSlug = href.match(/^\/blog\/(.+)$/)?.[1];
        if (blogSlug) {
          expect(posts.some(p => p.slug === blogSlug), href).toBe(true);
        } else if (href.startsWith("/lab/")) {
          expect(fs.readFileSync(path.join(root, "src/lib/data.ts"), "utf8"), href).toContain(`slug: "${href.split("/").pop()}"`);
        } else {
          expect([
            path.join(root, "public", href, "index.html"),
            path.join(root, "public", href),
            path.join(root, "src/app", href, "page.tsx"),
          ].some(p => fs.existsSync(p)), href).toBe(true);
        }
      }
    }
  });

  it("does not imply a shipped TouchDesigner component or measured student results", () => {
    const td = creativeCodingGuides.find(p => p.slug.startsWith("touchdesigner"))!;
    expect(td.content).toContain("does not provide a TOX download or a tested TouchDesigner network");
    for (const post of creativeCodingGuides) {
      expect(post.content).not.toMatch(/Real Student Results|41,572|100\+ physical|60fps|400\+ frequency/);
      expect(post.productSlug).toBeUndefined();
    }
  });
});
