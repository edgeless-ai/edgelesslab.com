import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { posts } from "../blog";
import { renderBlogFigureBlock } from "../blog-figures";

const slug = "right-51-percent-and-still-broke";

describe("Right 51% of the time and still broke", () => {
  const source = readFileSync(resolve(process.cwd(), `content/blog/${slug}.md`), "utf8");

  it("registers the article exactly once", () => {
    expect(posts.filter((post) => post.slug === slug)).toHaveLength(1);
  });

  it("preserves the approved metadata and markdown without duplicating the route h1", () => {
    const post = posts.find((entry) => entry.slug === slug);
    expect(post).toBeDefined();
    expect(post).toMatchObject({
      title: "Right 51% of the time and still broke",
      description: "An open-source candle-forecasting model called the next hour's direction correctly 51.59% of the time. Charged realistic fees, that same cell's simulated account ended at -100.00% net, and none of the twelve model, pair and horizon combinations we tested cleared the gate.",
      date: "2026-12-28",
      tags: ["field-notes", "trading", "backtesting", "verification", "forecasting"],
      editorial: true,
    });
    const body = source.split("---\n").slice(2).join("---\n").trim();
    const heading = `# ${post!.title}\n\n`;
    expect(body.startsWith(heading)).toBe(true);
    expect(post!.content).toBe(body.slice(heading.length));
  });

  it("renders each chart as a trusted figure that points at an existing public file", () => {
    const post = posts.find((entry) => entry.slug === slug)!;
    const refs = [...post.content.matchAll(/^!\[[^\]]+\]\(([^)]+)\)$/gm)].map((m) => m[1]);
    expect(refs).toEqual([
      "/blog-images/right-51-percent-01-hit-rate-vs-net-return.png",
      "/blog-images/right-51-percent-02-gross-to-net.png",
      "/blog-images/right-51-percent-03-best-hit-rate-equity.png",
    ]);
    for (const ref of refs) {
      expect(existsSync(resolve(process.cwd(), "public", ref.slice(1))), ref).toBe(true);
      expect(renderBlogFigureBlock(`![chart](${ref})`)).toContain(`src="${ref}"`);
    }
  });
});
