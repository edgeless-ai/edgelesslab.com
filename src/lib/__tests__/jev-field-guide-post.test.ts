import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { posts } from "../blog";
import { jevFieldGuidePost } from "../jev-field-guide-post";

describe("Jev field guide post", () => {
  const source = readFileSync("content/blog/jev-field-guide.md", "utf8");
  it("registers exactly once", () => {
    expect(posts.filter(p => p.slug === jevFieldGuidePost.slug)).toEqual([jevFieldGuidePost]);
  });
  it("matches the markdown source, leaving the h1 to the route", () => {
    const [heading, ...rest] = source.replace(/^---\n[\s\S]*?\n---\n/, "").trim().split("\n");
    expect(heading).toBe(`# ${jevFieldGuidePost.title}`);
    expect(jevFieldGuidePost.content).toBe(rest.join("\n").trim());
    expect(jevFieldGuidePost.content).not.toMatch(/^# /m);
  });
});
