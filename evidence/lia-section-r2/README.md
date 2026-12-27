# LIA section — round 2 review evidence

Scope: PR #210, branch `wt/t_d607345c`, integrated with canonical main
`422874110`. **Local static export only; not a production verification claim.**

## Verified

- `npm run build`: exit 0, full build and postbuild (including Critters).
- Build includes `test:lia`: 24 passed, no skips.
- `npx vitest run`: 346 passed across 32 files.
- `SMOKE_PORT=8896 npx playwright test`: final run 27 passed.
- `python3 scripts/verify-lia-section.py`: 10 editorial pages, 10 unique titles
  and descriptions, 32 JSON-LD blocks parsed with Python `json.loads`; expected
  collection/article/breadcrumb schemas, Organization author/publisher, all five
  defined terms, complete hub-first sitemap, all article backlinks.
- Browser witness: 390×844 and 1440×900, zero overflow, zero console errors;
  all nine cards successfully clicked at both sizes (18 checks); all five filter
  states at both sizes (10 checks); all 30 unique hrefs including fragment
  variants returned HTTP 200. Full list: `browser-report.json`.
- Source inventory test imports published `posts`: the four bodies naming LIA
  are `latent-information-archaeology`, `the-right-definition`,
  `the-sky-already-recorded-it`, and `modernize-for-excavability`. All have cards.
- Canonical founding Markdown hash test remains unchanged and passes.

## Corrections and discoveries

1. Sitemap now starts with the hub and includes all five section documents.
2. Four previously missing definition/backlink wrappers are now present.
3. Spelling variant is inside the hub definition, exactly once visibly.
4. Final-export browser testing exposed Critters pruning `[hidden]`, making the
   original filters ineffective after postbuild. Filters now set inline display
   as well as hidden; a CI browser regression test covers the finished export.
5. Start here/cards now precede the very tall figures, making them discoverable
   without scrolling past the entire record graph on a phone.
6. Founding-page meta description is distinct from the hub, and DefinedTermSet
   uses schema.org `hasDefinedTerm` rather than the unrecognized `termSet` key.

## Honest failed checks

- Initial browser probe caught the filter failure above; final probe passes.
- An intermediate full Playwright run failed on Studio Notes' unrelated detached
  DOM scroll race. The subsequent complete run, and final complete run after the
  last schema edit, pass. The intermediate log is retained as `playwright.log`.
- A first secret-scan invocation timed out; staged-diff scan is the bounded gate.

## Visual review

Both screenshots were loaded with vision_analyze. No horizontal overflow or
clipped cards observed; the mobile single-column and desktop four-column card
layouts are legible. The ninth desktop card is an orphan in the final row
(cosmetic). Every piece is one card tap away once scrolled to the browsing area;
this is also verified by actual navigation, not inferred from a screenshot.

## Release gate still open

Critic re-review is required before merge. After approval, merge the exact tested
head and require Frontend Tests, E2E Tests, and Deploy to GitHub Pages success.
Then rerun the probe against the custom domain, capture and inspect live
screenshots, collect live per-page SEO/JSON-LD and href results, and run the
requested search ranking snapshot. Do not mark the task DONE on local evidence.
