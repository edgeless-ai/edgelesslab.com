#!/usr/bin/env node
// Live check for src/lib/blog-shop-picks.ts (t_e42fff58). Run before publishing:
//   node scripts/check-blog-shop-picks.mjs
// For every pick: it must exist in https://shop.edgelesslab.com/catalog.json,
// be available, and match title, kind and price. Its /d/<slug>/ page must
// return 200, say InStock, and show the same price. Exits 1 on any mismatch.
import fs from "node:fs";

const src = fs.readFileSync(new URL("../src/lib/blog-shop-picks.ts", import.meta.url), "utf8");
const block = src.slice(src.indexOf("export const blogShopPicks"), src.indexOf("export const blogShopSkips"));
const picks = [...block.matchAll(/\{\s*postSlug: "([^"]+)",\s*designSlug: "([^"]+)",\s*title: "([^"]+)",\s*kind: "([^"]+)",\s*priceUsd: (\d+(?:\.\d+)?),/g)]
  .map(([, postSlug, designSlug, title, kind, price]) => ({ postSlug, designSlug, title, kind, priceUsd: Number(price) }));

if (picks.length === 0) {
  console.error("FAIL: no picks parsed from blog-shop-picks.ts");
  process.exit(1);
}

const catalog = await (await fetch("https://shop.edgelesslab.com/catalog.json")).json();
const bySlug = new Map(catalog.designs.map((d) => [d.slug, d]));
let failures = 0;
for (const p of picks) {
  const d = bySlug.get(p.designSlug);
  const problems = [];
  if (!d) problems.push("not in catalog");
  else {
    if (!d.available || d.sold_out) problems.push(`unavailable (available=${d.available}, sold_out=${d.sold_out})`);
    if (d.title !== p.title) problems.push(`title ${JSON.stringify(d.title)} != ${JSON.stringify(p.title)}`);
    if (d.kind !== p.kind) problems.push(`kind ${d.kind} != ${p.kind}`);
    if (Number(d.price_usd) !== p.priceUsd) problems.push(`price ${d.price_usd} != ${p.priceUsd}`);
  }
  const res = await fetch(`https://shop.edgelesslab.com/d/${encodeURIComponent(p.designSlug)}/?utm_source=blog_inline`);
  const html = await res.text();
  if (res.status !== 200) problems.push(`/d/ page HTTP ${res.status}`);
  if (!html.includes("schema.org/InStock")) problems.push("/d/ page not InStock");
  if (!html.includes(`"price": "${p.priceUsd.toFixed(2)}"`)) problems.push("/d/ page price differs");
  console.log(`${problems.length ? "FAIL" : "ok  "} ${p.postSlug} -> ${p.designSlug} (${p.title}, ${p.kind}, $${p.priceUsd})${problems.length ? ": " + problems.join("; ") : ""}`);
  failures += problems.length ? 1 : 0;
}
process.exit(failures ? 1 : 0);
