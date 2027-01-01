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

type BlogDates = { source: string; datePublished: string; dateModified: string };
const blogDates = new Map<string, BlogDates | Error>();
const isoDate = /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2}))?$/;

function dateInstant(value: unknown): number {
  if (typeof value !== "string" || !isoDate.test(value) || !Number.isFinite(Date.parse(value)) ||
      new Date(`${value.slice(0, 10)}T00:00:00Z`).toISOString().slice(0, 10) !== value.slice(0, 10)) {
    throw new Error("Expected an ISO date or timezone-aware timestamp");
  }
  return Date.parse(value);
}

/** Share the audit resolver's actual rendered-source mapping and fail closed. */
function resolveBlogDates(slug: string): BlogDates {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new Error("Invalid blog slug");
  if (!blogDates.has(slug)) {
    try {
      const canonical = `https://edgelesslab.com/blog/${slug}`;
      const result = JSON.parse(execFileSync("python3", [
        path.join(process.cwd(), "scripts/aeo/content_dates.py"),
        "--repo", process.cwd(), "--target", canonical,
      ], { encoding: "utf8", cwd: process.cwd(), stdio: ["ignore", "pipe", "pipe"], timeout: 120_000 }));
      if (!result || result.canonical_url !== canonical || result.slug !== slug ||
          typeof result.source !== "string" ||
          !/^src\/lib\/(?:blog|blog-new-posts|creative-coding-guides|blog-superdark-factory|[a-z0-9]+(?:-[a-z0-9]+)*-post)\.ts$/.test(result.source)) {
        throw new Error("Invalid rendered-source resolver response");
      }
      const published = dateInstant(result.datePublished);
      const modified = dateInstant(result.dateModified);
      if (modified < published) throw new Error("Resolved modification precedes publication");
      blogDates.set(slug, {
        source: result.source,
        datePublished: new Date(published).toISOString(),
        dateModified: new Date(modified).toISOString(),
      });
    } catch {
      blogDates.set(slug, new Error(`Content date resolver failed for blog/${slug}; source-backed dates are required`));
    }
  }
  const result = blogDates.get(slug)!;
  if (result instanceof Error) throw result;
  return result;
}

export function blogContentSource(slug: string): string {
  return resolveBlogDates(slug).source;
}

export function blogModified(slug: string, published: string): string {
  const result = resolveBlogDates(slug);
  if (dateInstant(published) !== Date.parse(result.datePublished)) {
    throw new Error(`Published date disagrees with rendered source for blog/${slug}`);
  }
  return result.dateModified;
}

/** Only the newly added answer is read from Markdown. Existing TS prose is untouched. */
export function blogAnswer(slug: string): string | undefined {
  const source = `content/blog/${slug}.md`;
  if (!existsSync(source)) return undefined;
  return readFileSync(source, "utf8").match(/<!-- aeo-answer -->\s*([\s\S]*?)\s*<!-- \/aeo-answer -->/)?.[1];
}
