import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  isKnownMarimoFallback,
  RESTORED_ROUTES_STILL_ON_LEGACY_HOST,
} from "../marimo-fallback-check";
import { marimoFallbackKeys } from "../marimo-pages-catalog.gen";
import { MarimoPreview } from "../../components/marimo-preview";

describe("isKnownMarimoFallback", () => {
  describe("valid fallback URLs", () => {
    it("returns true for 2606.04781-pass-semantics", () => {
      expect(isKnownMarimoFallback("https://marimo.edgelesslab.com/2606.04781-pass-semantics/")).toBe(true);
    });

    it("returns true for 2609.04379-tsne-symmetry-sectors", () => {
      expect(isKnownMarimoFallback("https://marimo.edgelesslab.com/2609.04379-tsne-symmetry-sectors/")).toBe(true);
    });

    it("returns true for 2609.27051-anytime-valid-referee", () => {
      expect(isKnownMarimoFallback("https://marimo.edgelesslab.com/2609.27051-anytime-valid-referee/")).toBe(true);
    });

    it("returns true for 2609.38201-speculative-tool-exec", () => {
      expect(isKnownMarimoFallback("https://marimo.edgelesslab.com/2609.38201-speculative-tool-exec/")).toBe(true);
    });

    it("returns true for 2610.40221-dissipation-plateau", () => {
      expect(isKnownMarimoFallback("https://marimo.edgelesslab.com/2610.40221-dissipation-plateau/")).toBe(true);
    });

    it("returns true for borwein-falsifier", () => {
      expect(isKnownMarimoFallback("https://marimo.edgelesslab.com/borwein-falsifier/")).toBe(true);
    });
  });

  describe("restored-route admission", () => {
    it("admits TASA after the full-catalog deploy serves its approved index", () => {
      expect(isKnownMarimoFallback("https://marimo.edgelesslab.com/2607.00908-tasa-knapsack/")).toBe(false);
    });

    it("admits 2608.11227-directional-side-effects after the fallback migrates to its approved bundle", () => {
      expect(isKnownMarimoFallback("https://marimo.edgelesslab.com/2608.11227-directional-side-effects/")).toBe(false);
    });
  });

  describe("optional trailing slash", () => {
    it("returns true without trailing slash", () => {
      expect(isKnownMarimoFallback("https://marimo.edgelesslab.com/2609.38201-speculative-tool-exec")).toBe(true);
    });

    it("returns true with trailing slash", () => {
      expect(isKnownMarimoFallback("https://marimo.edgelesslab.com/2609.38201-speculative-tool-exec/")).toBe(true);
    });
  });

  describe("query/hash do not change identity", () => {
    it("ignores query string", () => {
      expect(isKnownMarimoFallback("https://marimo.edgelesslab.com/2609.38201-speculative-tool-exec/?draft=true")).toBe(true);
    });

    it("ignores hash", () => {
      expect(isKnownMarimoFallback("https://marimo.edgelesslab.com/2609.38201-speculative-tool-exec/#draft")).toBe(true);
    });
  });

  describe("does not deny unrelated routes", () => {
    it("returns false for HBM which serves the approved real index", () => {
      expect(isKnownMarimoFallback("https://marimo.edgelesslab.com/2610.14244-hbm-power-underbound/")).toBe(false);
    });

    it("returns false for primary-domain slug match", () => {
      // Same slug but on primary domain /marimo/ or edgelesslab.com root
      expect(isKnownMarimoFallback("https://edgelesslab.com/marimo/2609.38201-speculative-tool-exec")).toBe(false);
    });

    it("returns false for unrelated host", () => {
      expect(isKnownMarimoFallback("https://evil.example/2609.38201-speculative-tool-exec/")).toBe(false);
    });

    it("returns false for different key on marimo.edgelesslab.com", () => {
      expect(isKnownMarimoFallback("https://marimo.edgelesslab.com/other-notebook/")).toBe(false);
    });

    it("returns false for valid live URL", () => {
      // This is a live verified publication, not a fallback
      expect(isKnownMarimoFallback("https://marimo.edgelesslab.com/2610.20686-rolaq-cache-accounting/")).toBe(false);
    });

    it("returns false for 2609.38372-self-optimizing-harness which is live verified", () => {
      expect(isKnownMarimoFallback("https://marimo.edgelesslab.com/2609.38372-self-optimizing-harness/")).toBe(false);
    });

    it("returns false for a nested asset path under a fallback key", () => {
      expect(isKnownMarimoFallback("https://marimo.edgelesslab.com/borwein-falsifier/assets/index.js")).toBe(false);
    });

    it("returns false for an explicit non-default port", () => {
      expect(isKnownMarimoFallback("https://marimo.edgelesslab.com:8443/borwein-falsifier/")).toBe(false);
    });
  });

  describe("invalid URLs do not throw", () => {
    it("returns false for empty string", () => {
      expect(isKnownMarimoFallback("")).toBe(false);
    });

    it("returns false for not-a-url", () => {
      expect(isKnownMarimoFallback("not-a-url")).toBe(false);
    });

    it("returns false for javascript: protocol", () => {
      expect(isKnownMarimoFallback("javascript:alert(1)")).toBe(false);
    });

    it("returns false for http protocol (not https)", () => {
      expect(isKnownMarimoFallback("http://marimo.edgelesslab.com/2609.38201-speculative-tool-exec/")).toBe(false);
    });

    it("returns false for relative URL", () => {
      expect(isKnownMarimoFallback("/marimo/2609.38201-speculative-tool-exec/")).toBe(false);
    });

    it("returns false for malformed URL", () => {
      expect(isKnownMarimoFallback("https://***@evil.example/test-notebook/")).toBe(false);
    });
  });
});

describe("catalog projection", () => {
  const catalog = JSON.parse(
    readFileSync(join(process.cwd(), "scripts/marimo-pages-catalog.json"), "utf8")
  ) as { fallbacks: Record<string, unknown> };

  it("mirrors the catalog fallbacks map exactly", () => {
    expect([...marimoFallbackKeys].sort()).toEqual(Object.keys(catalog.fallbacks).sort());
  });

  it("denies every catalog fallback plus the routes still served by the legacy host", () => {
    const denied = [...marimoFallbackKeys, ...RESTORED_ROUTES_STILL_ON_LEGACY_HOST];
    expect(new Set(denied).size).toBe(denied.length);
    for (const key of denied) {
      expect(isKnownMarimoFallback(`https://marimo.edgelesslab.com/${key}/`)).toBe(true);
    }
  });
});

describe("MarimoPreview unavailable state", () => {
  const FALLBACK_URL = "https://marimo.edgelesslab.com/borwein-falsifier/";
  const LIVE_URL = "https://marimo.edgelesslab.com/2610.20686-rolaq-cache-accounting/";

  const render = (props: Parameters<typeof MarimoPreview>[0]) =>
    renderToStaticMarkup(createElement(MarimoPreview, props));

  it("mounts no frame and no live hint for a denied URL", () => {
    const html = render({ url: FALLBACK_URL, title: "Borwein falsifier" });
    expect(html).not.toContain("<iframe");
    expect(html).not.toContain("Open");
    expect(html).toContain('data-marimo-preview="unavailable"');
    expect(html).toContain("Preview unavailable");
  });

  it("cannot be optimistically overridden by a caller passing isFallback: false", () => {
    const html = render({ url: FALLBACK_URL, title: "Borwein falsifier", isFallback: false });
    expect(html).not.toContain("<iframe");
    expect(html).toContain("Preview unavailable");
  });

  it("keeps the admitted preview path for a live-verified URL", () => {
    const html = render({ url: LIVE_URL, title: "Rotating cache accounting" });
    expect(html).not.toContain("Preview unavailable");
    expect(html).toContain("Open");
  });

  it("stays admitted for the same slug on the primary domain", () => {
    const html = render({
      url: "https://edgelesslab.com/marimo/borwein-falsifier/",
      title: "Repository-hosted copy",
    });
    expect(html).not.toContain("Preview unavailable");
  });

  it("honours a server denial even when the URL itself looks admitted", () => {
    const html = render({ url: LIVE_URL, title: "Rotating cache accounting", isFallback: true });
    expect(html).toContain("Preview unavailable");
  });
});
