import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { posts } from "../blog";
import { emptyTerminalPost } from "../empty-terminal-post";

describe("approved W49 empty-terminal field note", () => {
  const source = readFileSync("content/blog/when-empty-output-is-not-an-outage.md", "utf8");
  it("preserves the AUTO-approved source and date except the faithful duration numeral", () => {
    expect(source.match(/about 30 minutes/g)).toHaveLength(1);
    const approved = source.replace("about 30 minutes", "about half an hour");
    expect(createHash("sha256").update(approved).digest("hex")).toBe("7c1e9876cd65491c5472e587a3250d10c3df0b54322c7ca92235d9dff6c42b89");
    expect(emptyTerminalPost.date).toBe("2026-11-30");
  });
  it("registers exactly once with the production route/listing loader", () => {
    expect(posts.filter(post => post.slug === emptyTerminalPost.slug)).toEqual([emptyTerminalPost]);
  });
  it("preserves all approved body prose, leaving the sole h1 to the route", () => {
    const markdown = source.replace(/^---\n[\s\S]*?\n---\n/, "").trim();
    const [heading, ...rest] = markdown.split("\n");
    expect(heading).toBe(`# ${emptyTerminalPost.title}`);
    expect(emptyTerminalPost.content).toBe(rest.join("\n").trim());
    expect(emptyTerminalPost.content).not.toMatch(/^# /m);
  });
});
