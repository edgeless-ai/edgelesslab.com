# Viewer-only tightening

The four upstream artifacts, including `fold.final.json`, remain byte-identical. `fold.viewer.json` is this candidate's explicitly edited display derivative. It changes only six L3 spans; all L1/L2/L4/L5 text, six sections and 23 paragraphs are unchanged. No raw experiment output, labels or scores change. No generation was invoked.

Reason: upstream L3 totals 5,283 paragraph characters against L2's 5,242. The required depth control must reduce visible text, not lengthen it. Keep proposal/unknown/should qualifiers while tightening repeated wording. This is editorial review, not a new faithfulness experiment.

Upstream SHA-256: `425b95bf5bbe9bd1eef528b9416c85ff5a4efa2e390e1f6bdd21f6fd86e459d4`.

## Paragraph 6 · L3 (zero-based)

**Upstream:** The engineering contract ties execution outcomes, durable history and provisioning to ownership. The execution interface needs an explicit unknown, and a worker that loses its claim should not quietly keep writing while its replacement acts on the same task.

**Viewer:** Execution, history and provisioning need ownership boundaries. Execution needs an explicit unknown; a worker that loses its claim should not quietly write alongside its replacement.

## Paragraph 10 · L3 (zero-based)

**Upstream:** A drain interface can reduce ambiguity, while a crash-safe protocol needs persistent transitions and ownership fencing. The proposed interface stops admission, reports in-flight work and allows it to settle or be checkpointed; receivers reject stale owners through fencing.

**Viewer:** A proposed drain can reduce ambiguity: stop admission, report in-flight work, then settle or checkpoint it. Crash safety still needs persistent transitions and fencing that rejects stale owners.

## Paragraph 13 · L3 (zero-based)

**Upstream:** The proposed direction keeps sensitive credentials outside worker environments and mediates authorized operations through narrow interfaces. The design requires threat review and executable verification; a helper or proxy is safe only if workers cannot extract reusable authority and services enforce scope.

**Viewer:** The proposal keeps credentials outside workers and uses narrow interfaces. Safety still needs threat review, executable verification, enforced scope and no extractable reusable authority.

## Paragraph 16 · L3 (zero-based)

**Upstream:** For consequential work, an event record should link attempts and owners to requested operations, results or uncertainty, and versioned artifacts. Compact context is useful if underlying evidence remains accessible; test summaries are no substitute for command, result and revision.

**Viewer:** An event record should connect attempts and owners to operations, outcomes or uncertainty, and versioned artifacts. Compact context needs accessible evidence: test command, result and revision.

## Paragraph 17 · L3 (zero-based)

**Upstream:** The proposed wake interface would use durable state to assemble a resume point. A checkpoint must be atomic, tied to the correct task and attempt, and reconciled with later changes; recovery must address both unproven completion and external actions accepted before local recording.

**Viewer:** The proposed wake path assembles a resume point from durable state. Checkpoints need atomic writes, task/attempt identity and reconciliation; recovery must handle unproven completion and externally accepted actions not yet recorded locally.

## Paragraph 21 · L3 (zero-based)

**Upstream:** The desired crash receipt identifies ownership, the requested operation, confirmed and uncertain outcomes, and the artifact location. It helps a replacement decide whether to proceed; idempotency keys can help where suitable, while operations without that support need reconciliation or intervention.

**Viewer:** The desired receipt links ownership, requested operation, confirmed or uncertain outcome and artifact, helping replacements decide. Where safe, idempotency keys help; otherwise reconciliation or intervention remains necessary.
