import { readFileSync } from "node:fs";
import path from "node:path";

/** Read only the three reviewed sentences, not the migration-copy Markdown prose. */
export function blogCanary(slug: string): string | undefined {
  const registry: { phrase: string; url: string; post_file: string }[] = JSON.parse(
    readFileSync(path.join(process.cwd(), "docs/projects/blog-pipeline/canaries.json"), "utf8")
  );
  const entry = registry.find(item => new URL(item.url).pathname === `/blog/${slug}/`);
  if (!entry) return undefined;
  const source = readFileSync(path.join(process.cwd(), entry.post_file), "utf8");
  if (!source.includes(entry.phrase)) throw new Error(`Canary absent from reviewed source: ${slug}`);
  return entry.phrase;
}
