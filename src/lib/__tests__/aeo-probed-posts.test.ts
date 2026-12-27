import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// AEO play 2 (card t_c5ff318c): each of the 7 category-probed posts carries a
// <=60-word answer block directly under its H1, and none of them carries a
// canary fact (canaries live on non-probed posts so citations stay attributable).
// Query -> post mapping is from the 2026-11-29 audit probes.json "category" set.
const root = process.cwd();

const PROBED: Record<string, string> = {
  "How does Claude Code memory actually work between sessions?": "how-claude-code-memory-works",
  "What's a simple one-file memory system for AI agent swarms?": "one-file-memory-system",
  "Why are MCP servers like Unix pipes for AI?": "mcp-servers-unix-pipes-of-ai",
  "How do I build AI agent infrastructure as a solo developer?": "building-ai-agent-infrastructure-solo",
  "How do I make generative art for pen plotters?": "generative-art-pen-plotters",
  "How do you write LLM prompts that survive production?": "writing-prompts-that-survive-production",
  "How do I run a multi-agent AI swarm with a kanban board?": "the-7-second-duplicate",
};

type Canary = { phrase: string; post: string };
const canaries: Canary[] = JSON.parse(
  readFileSync(join(root, "docs/projects/blog-pipeline/canaries.json"), "utf8")
).map((c: { phrase: string; post_file: string }) => ({
  phrase: c.phrase,
  post: c.post_file.replace(/^content\/blog\//, "").replace(/\.md$/, ""),
}));

const read = (slug: string) => readFileSync(join(root, "content/blog", `${slug}.md`), "utf8");

describe("AEO probed posts", () => {
  it.each(Object.entries(PROBED))("%s -> %s has one <=60-word answer block under the H1", (_q, slug) => {
    const lines = read(slug).split("\n");
    const h1 = lines.findIndex((l) => l.startsWith("# "));
    expect(h1).toBeGreaterThanOrEqual(0);
    const open = lines.findIndex((l) => l.trim() === "<!-- aeo-answer -->");
    const close = lines.findIndex((l) => l.trim() === "<!-- /aeo-answer -->");
    expect(lines.filter((l) => l.trim() === "<!-- aeo-answer -->")).toHaveLength(1);
    // Directly under the H1: only blank lines between them.
    expect(open).toBeGreaterThan(h1);
    expect(lines.slice(h1 + 1, open).every((l) => l.trim() === "")).toBe(true);
    const words = lines.slice(open + 1, close).join(" ").split(/\s+/).filter(Boolean);
    expect(words.length).toBeGreaterThan(0);
    expect(words.length).toBeLessThanOrEqual(60);
  });

  it("keeps every canary off the probed posts and on its recorded post", () => {
    expect(canaries).toHaveLength(3);
    const probed = new Set(Object.values(PROBED));
    for (const c of canaries) {
      expect(probed.has(c.post)).toBe(false);
      expect(read(c.post)).toContain(c.phrase);
      for (const slug of probed) expect(read(slug)).not.toContain(c.phrase);
    }
  });

  // llms.txt appends the full sitemap() inventory, and sitemap() maps every
  // post in content/blog. Guard that wiring here; the built out/llms.txt is
  // checked against the 7 URLs by the integration verification run.
  it("builds llms.txt from the sitemap, which includes every blog post", () => {
    const route = readFileSync(join(root, "src/app/llms.txt/route.ts"), "utf8");
    expect(route).toMatch(/sitemap\(\)\.map\(\(entry\) => entry\.url\)/);
    const sitemap = readFileSync(join(root, "src/app/sitemap.ts"), "utf8");
    expect(sitemap).toMatch(/posts\.map\(\(post\) => \(\{\s*url: `https:\/\/edgelesslab\.com\/blog\/\$\{post\.slug\}\/`/);
  });
});
