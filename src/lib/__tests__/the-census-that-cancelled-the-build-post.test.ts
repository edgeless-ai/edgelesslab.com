import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { posts } from "../blog";

const slug = "the-census-that-cancelled-the-build";

describe("The census that cancelled the build", () => {
  const source = readFileSync(resolve(process.cwd(), `content/blog/${slug}.md`), "utf8");

  it("registers the article exactly once", () => {
    expect(posts.filter((post) => post.slug === slug)).toHaveLength(1);
  });

  it("preserves the approved metadata and markdown without duplicating the route h1", () => {
    const post = posts.find((entry) => entry.slug === slug);
    expect(post).toBeDefined();
    expect(post).toMatchObject({
      title: "The census that cancelled the build",
      description: "A small census changed an engineering decision before a harness optimization became another thing to maintain.",
      date: "2026-12-25",
      tags: ["field-notes", "statistics", "verification", "ai"],
      editorial: true,
    });
    const body = source.split("---\n").slice(2).join("---\n").trim();
    const heading = `# ${post!.title}\n\n`;
    expect(body.startsWith(heading)).toBe(true);
    expect(post!.content).toBe(body.slice(heading.length));
  });
});
