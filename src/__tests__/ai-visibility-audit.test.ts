import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

// Guardrails from OFFER-PAGE-COPY-DECK.md §7 (card t_e70bf210 / t_2666abdd).
const page = readFileSync("src/app/ai-visibility-audit/page.tsx", "utf8");

describe("AI-visibility audit offer page", () => {
  it("wires the approved mailto CTA", () => {
    expect(page).toContain("mailto:david@edgelesslab.com?subject=AI-visibility%20audit");
  });

  it("carries every required phrase", () => {
    for (const phrase of ["Pricing on request", "Unavailable", "directional", "No guaranteed ranking"]) {
      expect(page).toContain(phrase);
    }
  });

  it("shows no price figure, free tier or subscription", () => {
    expect(page).not.toMatch(/\$\s?\d/);
    expect(page).not.toMatch(/\bfree\b/i);
    expect(page).not.toMatch(/\/mo\b|per month|monthly|subscription|retainer/i);
    expect(page).not.toMatch(/"@type":\s*"Offer"|priceSpecification|"price"/);
  });

  it("names no audited firm and quotes no volume-index figure", () => {
    expect(page).not.toMatch(
      /Dinergy|dinergywealth|Cornel|D&F|Valiant|Matrix|Seattle Dental Studio|\bHCM\b|hcmwealth|Epic Financial|epic-financial/i,
    );
    expect(page).not.toMatch(/1,000 businesses|1,256|1256|1,108/);
  });

  it("makes no ranking promise or uplift claim, and excludes other offerings", () => {
    expect(page.replaceAll("No guaranteed ranking", "")).not.toMatch(/guarantee/i);
    expect(page).not.toMatch(/rank #1|boost your ranking|\d+\s?%/i);
    expect(page).not.toMatch(/compliance scan|decision[- ]engine/i);
  });
});
