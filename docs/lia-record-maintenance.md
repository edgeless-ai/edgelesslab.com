# LIA register and revision history maintenance

## Offline generation

From the site root:

```
python3 scripts/build-lia.py
node --test scripts/lia-*.test.mjs scripts/build-lia.test.mjs
```

The normal Python Field Sheet generator also rebuilds `/lia/record/` and
`/lia/changes/`. A build verifies SHA-256 checksums against
`public/lia/data/provenance.json`. The long-form generator preserves register and
history navigation in the exported reader; the landing preview remains separate
from those navigation links. No dependency or browser fetch is added.

## Update public data and published history

The public repository owns `record/entries.json`, `scripts/record.py`, the issue
form and contribution policy. Site `public/lia/data/entries.json` is only a pinned
snapshot, not a second editable register. Never edit that snapshot by hand.

1. Append the public entry (new ID; corrections name the superseded ID in `note`).
   Run `python3 scripts/record.py` there; it rejects edits/removals/reordering of
   committed entries. For PR review explicitly supply a baseline from the merge
   base. Run `python3 -m unittest discover -s tests -v` in that repository.
2. The public revision generator reads complete first-parent Git history for
   `LIA.md` and `longform/`. It writes `record/revisions.json` and refuses to lose
   existing rows. No manuscript edits are needed to refresh history.
3. Once the public change has its own committed provenance, from this site run:

   ```
   python3 scripts/build-lia-record.py --refresh /absolute/path/to/public-repo
   python3 scripts/build-lia.py
   node --test scripts/lia-*.test.mjs scripts/build-lia.test.mjs
   ```

   Refresh also derives site-reader revision rows from committed reader assets,
   renderer and long-form Markdown history. It pins the public validator/generator
   into `scripts/lia-record-schema.py`; do not edit that copy separately.
4. Review and commit the three `public/lia/data/*.json` files, both static pages,
   and the pinned validator with the site change. The manifest identifies public
   and site HEADs, entry snapshot state, all snapshot hashes and the public
   generator hash. `entries_match_public_commit: false` identifies a draft
   working-tree snapshot; refresh after the public data commit before publishing.

Do not handwrite revision rows or overwrite earlier entries. Canonical v0.1 uses
2026-11-25 from the text, even when Git's UTC timestamp falls the following day.
The pages omit contributor metadata; public source/issue links go through
`/lia/source/`, a fixed-destination same-origin static redirect. Its only accepted
commit query is a complete 40-character lowercase Git SHA, never an arbitrary URL.
With JavaScript disabled, the redirect still reaches the repository root.

Full site build, browser checks and deployment remain separate release gates.
This workflow does not authorize editing any copy of `LIA.md` or publishing either
repository.
