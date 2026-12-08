# LIA audio edition — implementation verification

Status: presentation implementation complete; independent review and hosted-media integration pending. Do not merge or publish placeholders.

## Scope

Six native players at `/lia/read/#audio`, linked from `/lia/`. Existing Field Sheet tokens, exact AI disclosure, narration-scope note, Part labels, durations, decimal MB sizes, and download links. Total: **326 minutes / 5 hr 26 min**, matching the six source-manifest durations. No personal byline added. No media files committed.

`content/lia/audio.json` is the only audio configuration. Replace its reserved `.invalid` base URL with the hosting handoff and clear `pending` only after actual playback/seek checks. Cross-origin URLs deliberately use ordinary links; same-origin URLs get `download`. The preview visibly warns that playback/downloads are unavailable. Keep media external to avoid putting roughly 150 MB of narration into the static-site repository.

## Executed gates

- `pnpm build`: full static export and postbuild passed. An initial `/lia/audio/` placeholder failed the missing-local-link gate; changed to an explicitly reserved external placeholder, then the complete build passed.
- `pnpm test:lia`: 18 passed, 0 failed, including manifest renderer and hosting-link behavior.
- `node scripts/verify-lia-audio-parity.mjs`: original HEAD renderer versus changed renderer; generated manuscript, endnotes and appendix byte-identical.
- `node scripts/verify-lia-audio.mjs`: headless Chromium and WebKit at both 1440 and 375 widths passed. Exercises landing link, six controls, preload none, no autoplay, no horizontal overflow, visible keyboard focus, no console/page errors, and no MP3 requests before interaction. Does not claim playback or seeking of placeholders.
- `git diff --check`: passed.

Actual `cmp` output (empty stdout is reported explicitly by the parity runner):

```text
cmp HEAD:content/lia/LIA.md content/lia/LIA.md: exit 0, output ""
cmp HEAD:public/lia/founding-text/LIA.md public/lia/founding-text/LIA.md: exit 0, output ""
cmp HEAD:content/lia/lia-longform-v2.md content/lia/lia-longform-v2.md: exit 0, output ""
Generated manuscript, endnotes and appendix: byte-identical to HEAD renderer
```

The reader template only adds `{{audioEdition}}` immediately before the existing `.manuscript`. Rendering changes add the section value and the landing anchor; manuscript rendering is untouched. CSS changes are additive. The package change includes the new renderer tests in the existing LIA gate.

## Local export screenshots

Captured from the complete static export, not synthetic markup. The screenshot scripts enlarge capture height after verifying each requested viewport width so all six Parts remain visible in one image.

- [1440px Chromium](chromium-1440.png)
- [375px Chromium](chromium-375.png)

WebKit screenshots are also attached to the implementation Kanban handoff. Reproduce with the script above (requires Playwright Chromium and WebKit).

## Remaining downstream gates

Hosted URLs, range HTTP 206, real metadata/playback/start/half-duration seeking on all six files, mobile browser checks, independent review, then separately authorized merge/deployment. This implementation does not deploy production.
