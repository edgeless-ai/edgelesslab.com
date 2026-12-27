import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const history = new Map<string, string>();
/** Content history, never build time. Full history is a deployment prerequisite. */
export function contentModified(source: string, published?: string, updated?: string): string | undefined {
  const dates = [published, updated].filter((d): d is string => !!d && Number.isFinite(Date.parse(d)));
  if (!history.has(source)) {
    let date = "";
    try {
      date = execFileSync("git", ["log", "-1", "--format=%cI", "--", source], { encoding: "utf8", cwd: process.cwd(), stdio: ["ignore", "pipe", "ignore"] }).trim();
    } catch {
      console.warn(`Content history unavailable for ${source}; using declared dates only`);
    }
    history.set(source, date);
  }
  const committed = history.get(source);
  if (committed && Number.isFinite(Date.parse(committed))) dates.push(committed);
  return dates.length ? new Date(Math.max(...dates.map(Date.parse))).toISOString() : undefined;
}

export function blogContentSource(slug: string): string {
  const markdown = `content/blog/${slug}.md`;
  if (existsSync(path.join(process.cwd(), markdown))) return markdown;
  const newer = readFileSync(path.join(process.cwd(), "src/lib/blog-new-posts.ts"), "utf8");
  return newer.includes(`slug: "${slug}"`) ? "src/lib/blog-new-posts.ts" : "src/lib/blog.ts";
}

export function blogModified(slug: string, published: string): string {
  const source = blogContentSource(slug);
  const declared = source.endsWith(".md") ? readFileSync(source, "utf8").match(/^updated:\s*['"]?([^'"\n]+)/m)?.[1].trim() : undefined;
  return contentModified(source, published, declared)!;
}

/** Only the newly added answer is read from Markdown. Existing TS prose is untouched. */
export function blogAnswer(slug: string): string | undefined {
  const source = `content/blog/${slug}.md`;
  if (!existsSync(source)) return undefined;
  return readFileSync(source, "utf8").match(/<!-- aeo-answer -->\s*([\s\S]*?)\s*<!-- \/aeo-answer -->/)?.[1];
}
