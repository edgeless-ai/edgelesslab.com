import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { posts } from "../blog";
import { renderBlogFigureBlock } from "../blog-figures";
import { blogAnswer } from "../content-dates.server";

// Use the route's actual pure Markdown renderer, not a replacement Markdown parser.
const route = readFileSync("src/app/blog/[slug]/page.tsx", "utf8");
const { outputText } = ts.transpileModule(route.slice(route.indexOf("function renderBarChart(")), {
  compilerOptions: { target: ts.ScriptTarget.ES2020 },
});
const renderMarkdown = runInNewContext(`${outputText}\nrenderMarkdown`, {
  renderBlogFigureBlock,
}) as (content: string) => string;

const numericRepairs = [
  ["hermes-heartbeat-forgery", "For 4 hours, the shared coordination file claimed Hive was online.", "For four hours, the shared coordination file claimed Hive was online."],
  ["multi-agent-goal-loops-theory-and-practice", "Each cycle produces exactly 1 verifiable artifact.", "Each cycle produces exactly one verifiable artifact."],
  ["wei-name-service-edgeless-wei", "send to yourname.wei instead of a 42-character address.", "send to yourname.wei instead of a 42-character address"],
  ["when-empty-output-is-not-an-outage", "We also watched the relevant logs for about 30 minutes and saw no matching warning during the sampled period.", "We also watched the relevant logs for about half an hour and saw no matching warning during the sampled period."],
] as const;

// Minimal renderer fixtures, NOT full Next exports or model/publication evidence.
// Invoke the unmodified Python gate so sentence splitting and word limits cannot drift.
function checks(slug: string, body: string, answer = blogAnswer(slug)) {
  const post = posts.find(post => post.slug === slug)!;
  const dir = mkdtempSync(path.join(tmpdir(), "c-other-citability-"));
  try {
    const target = path.join(dir, "article.html");
    const llms = path.join(dir, "llms.txt");
    writeFileSync(llms, "");
    writeFileSync(target, `<article><h1>${post.title}</h1><p>${answer || post.description}</p>${renderMarkdown(body)}</article>`);
    const run = spawnSync("python3", ["scripts/aeo/cite_test.py", target,
      "--llms", llms, "--expected-modified", post.date,
      "--structural-only"], { encoding: "utf8" });
    expect(run.error).toBeUndefined();
    expect(run.stderr).toBe("");
    // A diagnostic fixture lacking schema/canonical must never authorize publication.
    expect(run.status, run.stderr).toBe(1);
    const report = JSON.parse(run.stdout);
    expect(report.mode).toBe("diagnostic");
    expect(report.passed).toBe(0);
    expect(report.results[0].model_attempted).toBe(false);
    return report.results[0].checks as Record<string, boolean>;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

describe("C_other article content citability", () => {
  for (const [slug, revised, original] of numericRepairs) {
    it(`${slug}: existing numeric evidence is a complete rendered sentence`, () => {
      const post = posts.find(post => post.slug === slug)!;
      expect(post.content).toContain(revised);
      expect(checks(slug, post.content).numbered_sentence).toBe(true);
      // Pre-repair content still fails: list numbering, code and title digits don't count.
      expect(checks(slug, post.content.replace(revised, original)).numbered_sentence).toBe(false);
    });
  }

  it("the-loop-is-not-the-guarantee: uses the bounded Markdown answer instead of the long description", () => {
    const slug = "the-loop-is-not-the-guarantee";
    const post = posts.find(post => post.slug === slug)!;
    const answer = blogAnswer(slug)!;
    expect(route).toContain('{blogAnswer(post.slug) && <p');
    expect(answer).toContain("does not guarantee exactly-once execution");
    expect(answer.split(/\s+/).length).toBeLessThanOrEqual(60);
    expect(checks(slug, post.content).answer_block).toBe(true);
    expect(checks(slug, post.content, "").answer_block).toBe(false);
  });
});
