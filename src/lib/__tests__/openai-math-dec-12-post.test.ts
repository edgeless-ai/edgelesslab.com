import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { posts } from "../blog";
import { openaiMathDec12Post } from "../openai-math-dec-12-post";

describe("OpenAI Math December 12 post", () => {
  const source = readFileSync(resolve(process.cwd(), "content/blog/openai-math-breakthroughs-december-12-2026.md"), "utf8");

  it("registers exactly once", () => {
    expect(posts.filter((p) => p.slug === openaiMathDec12Post.slug)).toEqual([openaiMathDec12Post]);
  });

  it("matches the markdown source; the route renders the title as h1", () => {
    const body = source.split("---\n").slice(2).join("---\n").trim();
    expect(body.startsWith(`# ${openaiMathDec12Post.title}\n\n`)).toBe(true);
    expect(openaiMathDec12Post.content).toBe(body.slice(`# ${openaiMathDec12Post.title}\n\n`.length));
  });
});
