import { describe, expect, it } from "vitest";
import { isKnownMarimoFallback } from "../marimo-fallback-check";

describe("isKnownMarimoFallback", () => {
  describe("valid fallback URLs", () => {
    it("returns true for 2606.04781-pass-semantics", () => {
      expect(isKnownMarimoFallback("https://marimo.edgelesslab.com/2606.04781-pass-semantics/")).toBe(true);
    });

    it("returns true for 2607.00908-tasa-knapsack", () => {
      expect(isKnownMarimoFallback("https://marimo.edgelesslab.com/2607.00908-tasa-knapsack/")).toBe(true);
    });

    it("returns true for 2608.11227-directional-side-effects", () => {
      expect(isKnownMarimoFallback("https://marimo.edgelesslab.com/2608.11227-directional-side-effects/")).toBe(true);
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

    it("returns true for 2610.14244-hbm-power-underbound", () => {
      expect(isKnownMarimoFallback("https://marimo.edgelesslab.com/2610.14244-hbm-power-underbound/")).toBe(true);
    });

    it("returns true for 2610.40221-dissipation-plateau", () => {
      expect(isKnownMarimoFallback("https://marimo.edgelesslab.com/2610.40221-dissipation-plateau/")).toBe(true);
    });

    it("returns true for borwein-falsifier", () => {
      expect(isKnownMarimoFallback("https://marimo.edgelesslab.com/borwein-falsifier/")).toBe(true);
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
      expect(isKnownMarimoFallback("https://marimo....com@evil.example/test-notebook/")).toBe(false);
    });
  });
});
