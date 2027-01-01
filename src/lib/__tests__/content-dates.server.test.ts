import { beforeEach, describe, expect, it, vi } from "vitest";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

vi.mock("node:child_process", () => ({ execFileSync: vi.fn() }));
vi.mock("node:fs", () => ({ existsSync: vi.fn(), readFileSync: vi.fn() }));

const slug = "fixture-post";
const published = "2026-01-01";
function response(overrides: Record<string, unknown> = {}) {
  return JSON.stringify({
    canonical_url: `https://edgelesslab.com/blog/${slug}`,
    slug,
    source: "src/lib/fixture-post.ts",
    datePublished: published,
    dateModified: "2026-02-03T04:05:06-08:00",
    ...overrides,
  });
}

beforeEach(() => {
  vi.resetModules();
  vi.resetAllMocks();
});

describe("rendered blog content dates", () => {
  it("uses the imported post's own source and resolved maximum, cached across both APIs", async () => {
    vi.mocked(execFileSync).mockReturnValue(response());
    const { blogContentSource, blogModified } = await import("../content-dates.server");
    expect(blogContentSource(slug)).toBe("src/lib/fixture-post.ts");
    expect(blogModified(slug, published)).toBe("2026-02-03T12:05:06.000Z");
    expect(blogModified(slug, published)).toBe("2026-02-03T12:05:06.000Z");
    expect(execFileSync).toHaveBeenCalledExactlyOnceWith("python3", [
      path.join(process.cwd(), "scripts/aeo/content_dates.py"),
      "--repo", process.cwd(), "--target", `https://edgelesslab.com/blog/${slug}`,
    ], expect.objectContaining({ cwd: process.cwd(), encoding: "utf8" }));
    expect(readFileSync).not.toHaveBeenCalled();
  });

  it("ignores unrelated Markdown provenance while still loading only the Markdown answer", async () => {
    vi.mocked(execFileSync).mockReturnValue(response({ source: "src/lib/blog-new-posts.ts" }));
    vi.mocked(existsSync).mockReturnValue(true);
    vi.mocked(readFileSync).mockReturnValue("---\nupdated: 2099-01-01\n---\n<!-- aeo-answer -->Fixture answer.<!-- /aeo-answer -->");
    const { blogContentSource, blogModified, blogAnswer } = await import("../content-dates.server");
    expect(blogModified(slug, published)).toBe("2026-02-03T12:05:06.000Z");
    expect(blogContentSource(slug)).toBe("src/lib/blog-new-posts.ts");
    expect(existsSync).not.toHaveBeenCalled();
    expect(readFileSync).not.toHaveBeenCalled();
    expect(blogAnswer(slug)).toBe("Fixture answer.");
    expect(readFileSync).toHaveBeenCalledExactlyOnceWith(`content/blog/${slug}.md`, "utf8");
    expect(execFileSync).toHaveBeenCalledTimes(1);
  });

  it.each(["creative-coding-guides", "blog-superdark-factory"])("accepts defining source for known nested registry %s", async (name) => {
    vi.mocked(execFileSync).mockReturnValue(response({ source: `src/lib/${name}.ts` }));
    const { blogContentSource, blogModified } = await import("../content-dates.server");
    expect(blogContentSource(slug)).toBe(`src/lib/${name}.ts`);
    expect(blogModified(slug, published)).toBe("2026-02-03T12:05:06.000Z");
  });

  it("normalizes date-only results to UTC and accepts equivalent publication instants", async () => {
    vi.mocked(execFileSync).mockReturnValue(response({ dateModified: published }));
    const { blogModified } = await import("../content-dates.server");
    expect(blogModified(slug, "2026-01-01T00:00:00Z")).toBe("2026-01-01T00:00:00.000Z");
  });

  it("fails closed on subprocess failure without trying a guessed source or declared date", async () => {
    vi.mocked(execFileSync).mockImplementation(() => { throw new Error("unavailable"); });
    const { blogContentSource, blogModified } = await import("../content-dates.server");
    expect(() => blogModified(slug, published)).toThrow("Content date resolver failed");
    expect(() => blogContentSource(slug)).toThrow("Content date resolver failed");
    expect(execFileSync).toHaveBeenCalledTimes(1);
    expect(existsSync).not.toHaveBeenCalled();
    expect(readFileSync).not.toHaveBeenCalled();
  });

  it.each([
    "not JSON", "null",
    response({ canonical_url: `http://edgelesslab.com/blog/${slug}` }),
    response({ slug: "other-post" }),
    response({ source: "content/blog/fixture-post.md" }),
    response({ dateModified: "2026-02-03T04:05:06" }),
    response({ dateModified: "invalid" }),
    response({ dateModified: "2026-02-30" }),
    response({ datePublished: null }),
    response({ dateModified: "2025-01-01" }),
  ])("rejects invalid resolver protocol response %#", async (output) => {
    vi.mocked(execFileSync).mockReturnValue(output);
    const { blogModified } = await import("../content-dates.server");
    expect(() => blogModified(slug, published)).toThrow("Content date resolver failed");
  });

  it("rejects a caller publication date that disagrees with the rendered source", async () => {
    vi.mocked(execFileSync).mockReturnValue(response());
    const { blogModified } = await import("../content-dates.server");
    expect(() => blogModified(slug, "2026-01-02")).toThrow("Published date disagrees");
    expect(blogModified(slug, published)).toBe("2026-02-03T12:05:06.000Z");
    expect(execFileSync).toHaveBeenCalledTimes(1);
  });

  it("rejects noncanonical slug input before invoking the resolver", async () => {
    const { blogContentSource } = await import("../content-dates.server");
    expect(() => blogContentSource("../other")).toThrow("Invalid blog slug");
    expect(execFileSync).not.toHaveBeenCalled();
  });

  it("leaves the general contentModified API's declared-date/history behavior unchanged", async () => {
    vi.mocked(execFileSync).mockReturnValue("2026-02-01T00:00:00Z\n");
    const { contentModified } = await import("../content-dates.server");
    expect(contentModified("fixture.md", published, "2026-03-01")).toBe("2026-03-01T00:00:00.000Z");
    expect(contentModified("fixture.md", published)).toBe("2026-02-01T00:00:00.000Z");
    expect(execFileSync).toHaveBeenCalledTimes(1);
    expect(vi.mocked(execFileSync).mock.calls[0][0]).toBe("git");
  });
});
