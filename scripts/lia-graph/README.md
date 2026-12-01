# LIA R1 integration

This vendors the approved R1 generator and verifier from the LIA longform-v2
`figures/record/` package, preserving its desktop/mobile layout. F3, F5 and F7
are copied unchanged into `public/lia/figures/` from that edition.

## Inputs and reproducibility

- `public/lia/data/entries.json` is the **only record-entry input**. It is
  SHA-256 pinned by `public/lia/data/provenance.json`. No GitHub/API/live record
  is fetched while generating figures.
- `record/record-graph-input.json` retains only intellectual lineage and the
  separate Plato's Key experiment link. Lovecraft is lineage, never entry #4.
- Candidate #3's claim, prior reconstructions, novelty caveat and next test
  come from the approved R1 input's Error Diffusion candidate. Added schema
  fields explicitly distinguish unverified availability, reported results and
  independent reproduction. Original entries #1/#2 are untouched; the test
  pins the exact pre-append JSON bytes by SHA-256.
- Boska uses the site's existing SHA-256-pinned official self-hosting cache
  (`scripts/pen-plotter-boska.json`), not redistributed raw TTFs. For first-time
  setup run `node scripts/prepare-pen-plotter-fonts.mjs`; after caching these
  fonts, figure generation uses local inputs only. Do not replace this cache
  with unpinned downloads. JetBrains Mono is included with its OFL license.
- `uv`, Python 3.11 and installed Google Chrome are prerequisites. Dependency
  versions are explicit in `package.json`; install/cache them once before
  running offline. PNG rasterization uses local Chrome; SVGs embed their fonts
  and require no remote font service at render time.

```sh
npm run build:lia-figures
python3 scripts/build-lia.py
npm run test:lia
npm run build
uv run --python 3.11 --with playwright==1.56.0 python scripts/lia-graph/smoke.py
```

The figure verifier checks IDs, status/type shapes, class memberships and
counts, lineage, experiment links, text safety and PNG dimensions. Its mutation
control removes one entry-class edge in each SVG and requires rejection.
The ordinary LIA suite also enforces append-only entry content, responsive
markup, contextual links and privacy across every LIA HTML page and SVG/alt
asset. The source helper reads repository routing from the pinned local
provenance manifest instead of embedding contributor identifiers in HTML.

The smoke script serves the real `out/` export on ephemeral loopback, checks
1440/375px widths on both routes, asserts the correct responsive image and no
page/console/HTTP errors or horizontal overflow, exercises F3/F5/F7 links, and
writes screenshots plus `smoke.json` under ignored `output/lia-graphs/`.
The 375px figure is full viewport width to retain the approved label size;
full-size SVG links and the HTML entry index remain available for zoom/access.

Do not edit the shared canonical LIA.md or publish from this builder branch.
