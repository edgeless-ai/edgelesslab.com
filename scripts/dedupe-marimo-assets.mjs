#!/usr/bin/env node
// Deduplicate identical marimo WASM export asset bundles in the static export.
//
// Every exported marimo notebook ships its own ~25 MB `assets/` directory
// (the marimo frontend + Pyodide glue). Most of them are byte-identical, which
// pushed the GitHub Pages artifact past the 1 GB site limit. This keeps one
// copy of each distinct bundle under `/_marimo-assets/<hash>/` and rewrites
// the notebook's top-level files to point there. Chunks keep their relative
// imports because each bundle moves as a whole directory.
//
// Usage: node scripts/dedupe-marimo-assets.mjs [outDir] [--dry-run]
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const outDir = path.resolve(args.find((a) => !a.startsWith("--")) ?? "out");
const SHARED = "_marimo-assets";

function walkFiles(dir) {
  const result = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) result.push(...walkFiles(p));
    else if (entry.isFile()) result.push(p);
  }
  return result;
}

function bundleHash(assetsDir) {
  const h = createHash("sha256");
  for (const file of walkFiles(assetsDir).sort()) {
    h.update(path.relative(assetsDir, file));
    h.update("\0");
    h.update(fs.readFileSync(file));
    h.update("\0");
  }
  return h.digest("hex").slice(0, 16);
}

function findMarimoBundles(dir, found = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name === SHARED) continue;
    const p = path.join(dir, entry.name);
    const assets = path.join(p, "assets");
    if (
      fs.existsSync(path.join(p, "index.html")) &&
      fs.existsSync(assets) &&
      fs.readdirSync(assets).some((f) => f.endsWith(".wasm"))
    ) {
      found.push(p);
    }
    if (entry.name !== "assets" && entry.name !== "_next") findMarimoBundles(p, found);
  }
  return found;
}

const REWRITABLE = /\.(html|json|webmanifest|js|css|txt)$/;

const notebooks = findMarimoBundles(outDir);
const groups = new Map();
for (const nb of notebooks) {
  const hash = bundleHash(path.join(nb, "assets"));
  if (!groups.has(hash)) groups.set(hash, []);
  groups.get(hash).push(nb);
}

let saved = 0;
let moved = 0;
for (const [hash, dirs] of groups) {
  if (dirs.length < 2) continue;
  const target = path.join(outDir, SHARED, hash);
  const prefix = `/${SHARED}/${hash}/`;
  const bundleSize = walkFiles(path.join(dirs[0], "assets")).reduce((s, f) => s + fs.statSync(f).size, 0);
  if (!dryRun && !fs.existsSync(target)) {
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.cpSync(path.join(dirs[0], "assets"), target, { recursive: true });
  }
  for (const nb of dirs) {
    // Only rewrite the notebook's own top-level files, never the bundle itself.
    for (const entry of fs.readdirSync(nb, { withFileTypes: true })) {
      if (!entry.isFile() || !REWRITABLE.test(entry.name)) continue;
      const file = path.join(nb, entry.name);
      const before = fs.readFileSync(file, "utf8");
      const after = before.replace(/(["'(=\s])(?:\.\/)?assets\//g, `$1${prefix}`);
      if (after !== before && !dryRun) fs.writeFileSync(file, after);
    }
    if (!dryRun) fs.rmSync(path.join(nb, "assets"), { recursive: true, force: true });
    moved += 1;
  }
  saved += bundleSize * (dirs.length - 1);
}

console.log(
  `${dryRun ? "[dry-run] " : ""}marimo bundles: ${notebooks.length} notebooks, ${groups.size} distinct bundles, ` +
    `${moved} rewritten to /${SHARED}/, ~${Math.round(saved / 2 ** 20)} MB saved`,
);
