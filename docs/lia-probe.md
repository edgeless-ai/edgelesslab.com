# LIA release probe contract

Run `npm run test:lia-probe` for offline controls. Node and Poppler's `pdftotext`
are prerequisites (macOS: the installed Poppler command; Ubuntu: `poppler-utils`).
The Frontend Tests workflow installs Poppler and runs these controls.

Run the live probe against a **new** evidence directory:

```sh
LIA_HEADED=1 node scripts/verify-lia.mjs https://edgelesslab.com evidence/lia-new-run
```

`LIA_HEADED=1` selects installed Chrome for both page checks and citation recovery.
Without it, page checks use Playwright Chromium and citation recovery uses
headless installed Chrome. `PLAYWRIGHT_BROWSERS_PATH` can select an existing
browser installation. The probe never installs a browser or signs up for a service.

By default citation recovery uses a fresh temporary profile, deleted after the
run. An explicitly supplied `LIA_CITATION_PROFILE` reuses an existing profile and
acquires an exclusive adjacent `.lia-probe-lock` directory. Do not concurrently
open that profile with another probe or browser tool. Chrome also enforces its
own profile lock. A profile already in use is a failure, not a reason to kill its
owner or remove its locks. Persistent profile bytes are never evidence artifacts.

## Current index authority

`content/lia/lia-public-index-v0.1.md` now authorizes four artifacts: the methods
note, the founding text, and two creative demos. The original three-artifact
oracle predates the founding-text addition (canonical change `4fab2003c`). The
probe requires exact route-set equality with this authorized set, rejecting
missing, extra, duplicate and substituted routes. The offline control compares
the explicit contract with the public Markdown source; a future authorized index
change requires a deliberate corresponding oracle update, not a count relaxation.

`/lia/read/` is the separate long-form reader and is tested for HTTP200 and its
heading, independently of `[data-lia-index]`. Whitespace introduced by the reader's
styled heading is not an identity difference.

## Citation acceptance and evidence

The eleven original hrefs are unchanged and must match the cleared methods-note
href set. API responses require expected publication identity and substantive
body terms, not merely a successful status. The Oxford identity includes its
published abstract's distinctive reference to Victorian newspaper press
directories, not only the title/navigation. These terms can be independently
checked in Crossref's DOI metadata (`10.1093/llc/fqac037`); metadata is an identity
reference, **not** proof of original-source access.

A failed API observation remains in the report. Browser recovery performs one
navigation per citation, observing that navigation's main-frame responses and
rendered document up to ten times at four-second intervals. A `Loading https://…`
title is explicitly not content and cannot terminate the challenge wait as a
success. Launch/navigation/body/decode/cleanup errors fail closed. The Chrome
launch retains the candidate recovery's AutomationControlled argument; this is
not a guarantee that an origin will admit the browser. No reload-until-green
loop is used. Redirect and challenge responses remain in `observations`.

PDF proof requires PDF MIME, `%PDF-` bytes and decoded expected thesis identity;
a blank PDF viewer title or a successful MIME alone does not pass. Chrome can
expose an HTML viewer shell as a PDF main-frame body. In that specific case the
probe makes one separately recorded `browser-session-api-pdf` request with the
admitted session, retaining the viewer response and validating actual PDF bytes. A failed
browser navigation is not silently ignored even if it previously saw HTTP200.
The UVA source alone can pass with HTTP202 **and** substantive expected Kable
content; its empty API shell does not pass. Other citations require HTTP200.

For the three known blocked sources, failed browser recovery is followed by one
pinned Wayback request. Reports retain method, requested/final URL, timestamp,
status, content type, decoded text, SHA256 and the raw-body artifact name. The
Oxford archive points at the DOI's known publisher target at the recorded
snapshot, rather than mistaking an archived DOI redirect for article content.
Archive identity success is labeled `archived-content-only`; it never sets
`originalOk`, changes an original response status, or clears a release gate.
Unavailable/truncated archives remain failures. No citation or approved prose
is rewritten to make a probe pass.

A run refuses an existing destination so it cannot reuse old successful JSON or
screenshots. It writes partial checkpoints after citations and a final report
on launch/execution errors. Script and contract hashes bind the evidence to the
executed source. Raw response/DOM bytes and screenshots are local review
artifacts: do not commit them, browser profiles, `out/`, or challenge tokens.

Exit0 means all asserted page/registry/privacy/overflow and original-source
identity gates passed. Exit1, including an archive-only recovery, is **not final
acceptance**. Preserve the first failure and route unresolved access to the
release owner; do not retry until green or interpret an archived200 as live200.
The archive and browser observations describe access from this execution, not
whether a source is universally available or dead.
