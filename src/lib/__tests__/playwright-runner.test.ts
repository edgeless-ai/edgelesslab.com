import { describe, expect, it } from "vitest";
import smoke from "../../../playwright.config";
import consent from "../../../tests/consent.config";
import dataStory from "../../../tests/data-story.config";
import publication from "../../../tests/publication.config";

describe("publication gate browser selection", () => {
  for (const [name, config] of Object.entries({ smoke, consent, dataStory, publication })) {
    it(`${name} uses bundled full Chromium headlessly, including project overrides`, () => {
      expect(config.use?.channel).toBe("chromium");
      expect(config.use?.headless).toBe(true);
      for (const project of config.projects ?? []) {
        const effective = { ...config.use, ...project.use };
        expect(effective.channel).toBe("chromium");
        expect(effective.headless).toBe(true);
      }
    });
  }

  it("retains consent transport options and keeps live publication independent of the export server", () => {
    expect(consent.use?.launchOptions?.args).toEqual(["--disable-blink-features=AutomationControlled"]);
    expect(publication.webServer).toBeUndefined();
  });
});
