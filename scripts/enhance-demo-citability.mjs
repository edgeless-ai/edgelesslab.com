#!/usr/bin/env node
/** Add citation text to exported demos only; never serialize or replace the artwork.
 * Usage: node scripts/enhance-demo-citability.mjs [out-root] (default: out).
 * No authors, dates, or descriptions are inferred: absent prose falls back to the title.
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0', ndash: '–', mdash: '—', hellip: '…', middot: '·', copy: '©', reg: '®', trade: '™', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', times: '×', deg: '°', rarr: '→', larr: '←', bull: '•' };
function decode(text) {
  return text.replace(/&(#x[\da-f]+|#\d+|[a-z][\da-z]+);/gi, (whole, entity) => {
    if (entity[0] !== '#') return ENTITIES[entity] ?? whole;
    const value = entity[1].toLowerCase() === 'x' ? parseInt(entity.slice(2), 16) : Number(entity.slice(1));
    return value > 0 && value <= 0x10ffff && !(value >= 0xd800 && value <= 0xdfff) ? String.fromCodePoint(value) : '\ufffd';
  });
}
const escape = (text) => text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const VOID = new Set('area base br col embed hr img input link meta param source track wbr'.split(' '));

/** Quote-aware source offsets, with raw-text and template contents excluded from evidence.
 * Keeping offsets (rather than round-tripping a DOM) preserves inline code and art byte for byte.
 */
function scan(html) {
  const nodes = [];
  const stack = [];
  const tags = /<!--[\s\S]*?-->|<![^>]*>|<\/?[a-z][\w:-]*\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi;
  let match;
  while ((match = tags.exec(html))) {
    const source = match[0];
    if (source.startsWith('<!')) continue;
    const name = /^<\/?([\w:-]+)/.exec(source)[1].toLowerCase();
    if (source.startsWith('</')) {
      const index = stack.findLastIndex((node) => node.name === name);
      if (index >= 0) {
        stack[index].close = match.index;
        stack[index].end = tags.lastIndex;
        stack.length = index;
      }
      continue;
    }
    const attrs = {};
    const attribute = /([^\s=<>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
    const attributeSource = source.slice(/^<[\w:-]+/.exec(source)[0].length, -1);
    let a;
    while ((a = attribute.exec(attributeSource))) attrs[a[1].toLowerCase()] = decode(a[2] ?? a[3] ?? a[4] ?? '');
    const node = { name, attrs, start: match.index, openEnd: tags.lastIndex, close: tags.lastIndex, end: tags.lastIndex, parent: stack.at(-1), inert: stack.some((n) => n.name === 'template') };
    nodes.push(node);
    if (['script', 'style', 'textarea', 'title', 'xmp', 'iframe', 'noembed', 'noframes'].includes(name)) {
      const end = new RegExp(`</${name}\\s*>`, 'gi');
      end.lastIndex = tags.lastIndex;
      const closing = end.exec(html);
      if (!closing) throw new Error(`Unclosed <${name}>`);
      node.close = closing.index;
      node.end = end.lastIndex;
      tags.lastIndex = end.lastIndex;
    } else if (!VOID.has(name)) stack.push(node);
  }
  return nodes;
}
function textOf(html, node) {
  return decode(html.slice(node.openEnd, node.close).replace(/<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
}
function hasCreativeWork(value) {
  if (!value || typeof value !== 'object') return false;
  const types = Array.isArray(value['@type']) ? value['@type'] : [value['@type']];
  if (types.some((type) => typeof type === 'string' && /^(?:https?:\/\/schema\.org\/)?CreativeWork$/.test(type))) return true;
  return Object.values(value).some((child) => Array.isArray(child) ? child.some(hasCreativeWork) : hasCreativeWork(child));
}

const STYLE = `<style id="demo-citability-style">
/* Scoped, collapsed by default, and compatible with the existing art-only toggle. */
#demo-citability{box-sizing:border-box;display:block;width:fit-content;max-width:min(26rem,calc(100vw - 24px));max-height:32vh;overflow:auto;margin:8px 0;padding:8px 10px;border:1px solid #666;border-radius:4px;background:#151619;color:#f4f4ef;font:13px/1.5 system-ui,sans-serif;text-align:left;letter-spacing:normal;text-transform:none;pointer-events:auto}
#demo-citability[data-demo-floating]{position:fixed;left:max(12px,env(safe-area-inset-left));bottom:max(12px,env(safe-area-inset-bottom));z-index:1000;margin:0}
#demo-citability>summary{display:list-item;cursor:pointer;font:600 12px/1.5 system-ui,sans-serif;color:inherit}
#demo-citability>h1{position:static;margin:10px 0 6px;padding:0;font:600 18px/1.3 system-ui,sans-serif;color:inherit;letter-spacing:normal;text-transform:none}
#demo-citability>p{position:static;margin:6px 0;padding:0;font:13px/1.5 system-ui,sans-serif;color:inherit;letter-spacing:normal;text-transform:none}
html.art-only-active #demo-citability{display:none!important}
</style>`;

export function enhanceDemoHtml(html) {
  const nodes = scan(html);
  const live = nodes.filter((node) => !node.inert);
  const body = live.find((node) => node.name === 'body');
  const head = live.find((node) => node.name === 'head');
  if (!body || !head || body.end <= body.openEnd || head.end <= head.openEnd) throw new Error('Expected a complete standalone HTML document');
  const withinBody = (node) => node.start >= body.openEnd && node.end <= body.close;
  const headings = live.filter((node) => withinBody(node) && node.name === 'h1' && textOf(html, node));
  const paragraphs = live.filter((node) => withinBody(node) && node.name === 'p' && textOf(html, node));
  const titleNode = live.find((node) => node.name === 'title');
  const title = (titleNode && textOf(html, titleNode)) || (headings[0] && textOf(html, headings[0]));
  if (!title) throw new Error('Missing source title and heading; refusing to invent citation text');
  const meta = live.find((node) => node.name === 'meta' && node.attrs.name?.toLowerCase() === 'description' && node.attrs.content?.trim())
    ?? live.find((node) => node.name === 'meta' && node.attrs.property?.toLowerCase() === 'og:description' && node.attrs.content?.trim());
  const description = meta?.attrs.content.trim() || (paragraphs[0] && textOf(html, paragraphs[0])) || title;
  const schemaPresent = live.some((node) => {
    if (node.name !== 'script' || node.attrs.type?.toLowerCase() !== 'application/ld+json') return false;
    try { return hasCreativeWork(JSON.parse(html.slice(node.openEnd, node.close))); } catch { return false; }
  });
  const insertions = [];
  if (!schemaPresent) {
    const schema = { '@context': 'https://schema.org', '@type': 'CreativeWork', name: title, description };
    // Escape less-than to prevent a source description from terminating the JSON-LD script.
    insertions.push({ at: head.close, text: `\n<script type="application/ld+json" data-demo-citability>${JSON.stringify(schema).replace(/</g, '\\u003c')}</script>\n` });
  }
  if (!headings.length || !paragraphs.length) {
    if (live.some((node) => node.attrs.id === 'demo-citability')) throw new Error('Existing citation panel is incomplete; refusing to duplicate its ID');
    // Prefer an existing UI panel, never a canvas/SVG/artwork container or a hidden template.
    const panel = live.find((node) => withinBody(node) && ['div', 'aside', 'section'].includes(node.name)
      && /^(info-panel|control-panel|controls|panel)$/.test(node.attrs.id ?? '')
      && node.close > node.openEnd
      && !live.some((child) => child.start >= node.openEnd && child.end <= node.close && (['canvas', 'svg', 'iframe'].includes(child.name) || 'data-art-only-artwork' in child.attrs)));
    const prose = `${headings.length ? '' : `\n<h1>${escape(title)}</h1>`}${paragraphs.length ? '' : `\n<p>${escape(description)}</p>`}`;
    insertions.push({ at: panel?.close ?? body.close, text: `\n<details id="demo-citability" data-art-only-hide data-art-only-ui="true"${panel ? '' : ' data-demo-floating'}>\n<summary>About this work</summary>${prose}\n</details>\n` });
    insertions.push({ at: head.close, text: `\n${STYLE}\n` });
  }
  // Stable sort preserves insertion order when schema and CSS share an offset.
  for (const insertion of insertions.sort((a, b) => b.at - a.at)) html = html.slice(0, insertion.at) + insertion.text + html.slice(insertion.at);
  return html;
}

export async function enhanceDemos(outRoot = 'out') {
  const root = path.resolve(outRoot);
  const demoRoot = path.join(root, 'creative-demos');
  const files = [];
  async function walk(directory) {
    for (const entry of (await fs.readdir(directory, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name))) {
      const file = path.join(directory, entry.name);
      if (entry.isDirectory()) await walk(file);
      else if (entry.isFile() && entry.name === 'index.html') files.push(file);
    }
  }
  await walk(demoRoot);
  if (!files.length) throw new Error(`No standalone demos found in ${demoRoot}`);
  // Validate all inputs before writing any, so missing metadata fails the build visibly.
  const updates = [];
  for (const file of files) {
    const original = await fs.readFile(file, 'utf8');
    let enhanced;
    try { enhanced = enhanceDemoHtml(original); } catch (error) { throw new Error(`${path.relative(root, file)}: ${error.message}`, { cause: error }); }
    if (original !== enhanced) updates.push({ file, enhanced });
  }
  for (const { file, enhanced } of updates) await fs.writeFile(file, enhanced);
  return { scanned: files.length, changed: updates.length };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    if (process.argv.length > 3) throw new Error('Usage: node scripts/enhance-demo-citability.mjs [out-root]');
    const result = await enhanceDemos(process.argv[2]);
    console.log(`Demo citability: ${result.scanned} standalone demos checked; ${result.changed} enhanced.`);
  } catch (error) {
    console.error(`Demo citability: ${error.message}`);
    process.exitCode = 1;
  }
}
