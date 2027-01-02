# Corrections log

Reviewed every paragraph and each level 3–5 against its level 1. Paragraph indices below are zero-based, matching the preserved raw output. Level 2 is checked separately by the wrapper and the verification script. Raw records remain unchanged.

## Paragraph 1 · level 3

**Original AI text:** Kanban recorded 546 completed runs and 555 crashed runs, 91 marked “execution unknown.”. The seven-day snapshot counts runs by start time, so a retried task can appear more than once.

**Fixed text:** In the seven-day snapshot, 546 runs completed and 555 crashed; 91 crashed runs included “execution unknown” in the recorded error. These are run counts by start time, not unique tasks.

**Reason:** Clarify the seven-day window and that the phrase appears in an error; remove malformed punctuation.

## Paragraph 1 · level 4

**Original AI text:** Kanban recorded 546 completed runs and 555 crashed runs, 91 marked “execution unknown.”

**Fixed text:** In the seven-day snapshot, 546 runs completed and 555 crashed; 91 crashed runs included “execution unknown” in the recorded error.

**Reason:** Clarify time scope and error-message wording.

## Paragraph 6 · level 3

**Original AI text:** The engineering contract ties execution outcomes, durable history and provisioning to ownership. The execution interface must allow an explicit unknown, and a worker that loses its claim must stop writing.

**Fixed text:** The engineering contract ties execution outcomes, durable history and provisioning to ownership. The execution interface needs an explicit unknown, and a worker that loses its claim should not quietly keep writing while its replacement acts on the same task.

**Reason:** Preserve the source’s qualified recommendation rather than an unconditional stop-writing rule.

## Paragraph 10 · level 3

**Original AI text:** A drain interface reduces ambiguity, and crash safety requires persistent transitions and ownership fencing. The proposed drain stops admission and lets in-flight work settle or be checkpointed, and fencing lets receivers reject stale owners.

**Fixed text:** A drain interface can reduce ambiguity, while a crash-safe protocol needs persistent transitions and ownership fencing. The proposed interface stops admission, reports in-flight work and allows it to settle or be checkpointed; receivers reject stale owners through fencing.

**Reason:** Restore the source’s possibility qualifier; this is a proposal, not an established effect.

## Paragraph 10 · level 4

**Original AI text:** A drain interface reduces ambiguity, and crash safety requires persistent transitions and ownership fencing

**Fixed text:** A drain interface can reduce ambiguity; a crash-safe protocol needs persistent transitions and ownership fencing.

**Reason:** Restore the source’s can qualifier.

## Paragraph 13 · level 3

**Original AI text:** Sensitive credentials belong outside worker environments, with narrow interfaces mediating authorized operations. Threat review and executable verification must check that services enforce scope and workers cannot extract reusable authority.

**Fixed text:** The proposed direction keeps sensitive credentials outside worker environments and mediates authorized operations through narrow interfaces. The design requires threat review and executable verification; a helper or proxy is safe only if workers cannot extract reusable authority and services enforce scope.

**Reason:** Keep proposal status and distinguish necessary safety conditions from a verified implementation.

## Paragraph 13 · level 4

**Original AI text:** Sensitive credentials belong outside worker environments, with narrow interfaces mediating authorized operations

**Fixed text:** The proposed direction keeps sensitive credentials outside worker environments and mediates authorized operations through narrow interfaces.

**Reason:** Preserve proposal status.

## Paragraph 15 · level 3

**Original AI text:** An append-only session log preserves history outside the harness. The harness can build model context from retained history, while the proposed wake path still needs end-to-end replay verification.

**Fixed text:** Anthropic describes an append-only session log outside the harness. The harness can build context from history; our proposed wake path should not be confused with verified end-to-end replay.

**Reason:** Attribute the design and avoid implying a verified local session implementation.

## Paragraph 15 · level 4

**Original AI text:** An append-only session log preserves history outside the harness

**Fixed text:** Anthropic describes an append-only session log outside the harness.

**Reason:** Attribute the described design rather than assert a deployed local log.

## Paragraph 16 · level 3

**Original AI text:** An event record links consequential operations to attempts, owners, results or uncertainty, and versioned artifacts. The next worker can receive compact context if the underlying evidence stays accessible, including test commands, results, and tested revisions.

**Fixed text:** For consequential work, an event record should link attempts and owners to requested operations, results or uncertainty, and versioned artifacts. Compact context is useful if underlying evidence remains accessible; test summaries are no substitute for command, result and revision.

**Reason:** Restore the recommended, rather than existing, event record.

## Paragraph 16 · level 4

**Original AI text:** An event record links consequential operations to attempts, owners, results or uncertainty, and versioned artifacts

**Fixed text:** For consequential work, an event record should link attempts and owners to operations, results or uncertainty, and versioned artifacts.

**Reason:** Restore recommendation rather than asserting current implementation.

## Paragraph 17 · level 3

**Original AI text:** Recovery requires atomic checkpoints tied to the correct task and attempt and reconciled with later changes. The event log can record intent without proving completion, and an external system can accept an action before local recording.

**Fixed text:** The proposed wake interface would use durable state to assemble a resume point. A checkpoint must be atomic, tied to the correct task and attempt, and reconciled with later changes; recovery must address both unproven completion and external actions accepted before local recording.

**Reason:** Scope checkpoint requirements to the proposed design rather than claim all recovery requires checkpoints.

## Paragraph 17 · level 4

**Original AI text:** Recovery requires atomic checkpoints tied to the correct task and attempt and reconciled with later changes

**Fixed text:** A checkpoint must be atomic, tied to the correct task and attempt, and reconciled with later changes.

**Reason:** Scope the requirement to checkpoints rather than all recovery.

## Paragraph 18 · level 3

**Original AI text:** Verified work establishes progress only for the artifact, target, and revision its evidence covers. A durable session lets a replacement check whether test results and deployment receipts still apply after changes.

**Fixed text:** Progress should be expressed as verified work. Test results and deployment receipts refer to particular artifacts, targets or revisions, and old evidence may no longer establish the new state after changes.

**Reason:** Remove absolute claim that verified work establishes progress only for listed identifiers; preserve the source’s may qualifier.

## Paragraph 18 · level 4

**Original AI text:** Verified work establishes progress only for the artifact, target, and revision its evidence covers

**Fixed text:** Progress should be expressed in terms of verified work, with evidence checked against the relevant artifact, target and revision.

**Reason:** Avoid an unsupported absolute rule.

## Paragraph 21 · level 3

**Original AI text:** Crash receipts record ownership, requested operations, receiving system confirmations, uncertainty, and artifact locations. Replacements use receipts to decide whether to proceed, with idempotency keys where supported and reconciliation or explicit intervention otherwise.

**Fixed text:** The desired crash receipt identifies ownership, the requested operation, confirmed and uncertain outcomes, and the artifact location. It helps a replacement decide whether to proceed; idempotency keys can help where suitable, while operations without that support need reconciliation or intervention.

**Reason:** Mark the receipt as desired, not a currently existing capability.

## Paragraph 21 · level 4

**Original AI text:** Crash receipts record ownership, requested operations, receiving system confirmations, uncertainty, and artifact locations

**Fixed text:** The desired crash receipt identifies ownership, the requested operation, confirmed and uncertain outcomes, and the artifact location.

**Reason:** Mark the receipt as desired rather than operational.
