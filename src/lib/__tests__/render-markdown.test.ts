import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { renderBlogFigureBlock } from "../blog-figures";
import { theCensusThatCancelledTheBuildPost as census } from "../the-census-that-cancelled-the-build-post";

// Exercise the actual route's pure renderer without importing Next's server runtime.
const source = readFileSync("src/app/blog/[slug]/page.tsx", "utf8");
const renderer = source.slice(source.indexOf("function renderBarChart("));
const { outputText } = ts.transpileModule(renderer, {
  compilerOptions: { target: ts.ScriptTarget.ES2020 },
});
// The source slice excludes route imports; supply the real pure figure renderer.
const renderMarkdown = runInNewContext(`${outputText}\nrenderMarkdown`, {
  renderBlogFigureBlock,
}) as (input: string) => string;

describe("blog markdown", () => {
  it("keeps the route title as the only h1 without dropping body heading text", () => {
    expect(renderMarkdown("# Body title\n\nParagraph.\n\n## Section\n\n### Detail\n\n# Another title"))
      .toBe('<h2 id="body-title">Body title</h2>\n<p>Paragraph.</p>\n<h2 id="section">Section</h2>\n<h3>Detail</h3>\n<h2 id="another-title">Another title</h2>');
    expect(renderMarkdown("```\n# Not a heading\n```"))
      .toBe('<pre><code># Not a heading</code></pre>');
  });
  it("renders trusted figures through the route's imported renderer", () => {
    const figure = '![Example figure](/images/blog/example/chart.svg)';
    expect(renderMarkdown(figure)).toBe(renderBlogFigureBlock(figure));
    expect(renderMarkdown(figure)).toContain('<figure class="blog-figure">');
  });

  it("renders the approved census as three semantic lane rows", () => {
    const html = renderMarkdown(census.content);
    expect(html).toContain('<thead><tr><th scope="col">Lane</th>');
    expect(html).toContain('Check-only turns / model calls</th>');
    expect(html.match(/<td/g)).toHaveLength(9);
    for (const row of [
      ["kilo", "517 / 53,269", "0.97%"],
      ["builder", "505 / 31,245", "1.62%"],
      ["verifier", "140 / 39,394", "0.36%"],
    ]) for (const value of row) expect(html).toContain(`>${value}</td>`);
    expect(html).not.toContain('|---');
    expect(census.date).toBe("2026-12-25");
  });

  it("preserves existing block and inline rendering", () => {
    expect(renderMarkdown("## Heading\n\nSome **bold** and `code` with [link](/blog).\n\n- one\n- two\n\n> quote\n\n```\n<a> | b\n```\n\n:::metric\n42 | Count\n:::"))
      .toBe('<h2 id="heading">Heading</h2>\n<p>Some <strong>bold</strong> and <code>code</code> with <a href="/blog">link</a>.</p>\n<ul><li>one</li><li>two</li></ul>\n<blockquote>quote</blockquote>\n<pre><code>&lt;a&gt; | b</code></pre>\n<div class="blog-viz blog-metrics"><div class="blog-metric"><div class="blog-metric-value">42</div><div class="blog-metric-label">Count</div></div></div>');
  });

  it("does not interpret ordinary pipes, invalid dividers or fenced tables", () => {
    for (const text of ["a | b\nnot | a divider", "a | b\n--- | invalid", "a | b\n---", "```\na | b\n--- | ---\n1 | 2\n```"])
      expect(renderMarkdown(text)).not.toContain("<table");
  });

  it("escapes table cells and supports outer-pipe-free and escaped-pipe rows", () => {
    const html = renderMarkdown('Before\nName | Value\n:--- | ---:\n<img src=x onerror=alert(1)> | a \\| b & c\n\nAfter');
    expect(html).toContain('<p>Before</p>');
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;</td>');
    expect(html).toContain('>a | b &amp; c</td>');
    expect(html).not.toContain('<img');
    expect(html).toContain('<p>After</p>');
  });
});
