# Cross-cutting issue taxonomy — mechanical, recommendation, judgment

The governing rule of the LLD close-out and reconciliation loop:

> **Fix mechanical issues yourself. For judgment findings, generate a recommendation — and if your
> confidence in that recommendation is greater than 90%, apply it too (recording it for review).
> Bring to the user only the changes that truly require human intervention.** Iterate until only
> those remain.

This gives three tiers:

- **Mechanical** — exactly one correct fix; applying it changes nothing about the intended design. → **fix silently.**
- **Recommendation** — a judgment finding that is a *consistency / propagation / alignment* fix (there IS a likely-correct answer), and your confidence in the fix is **> 90%**. → **apply it, and record it as a `recommendation`** (with the confidence and rationale) so the user can review or override.
- **Judgment (escalate)** — a genuine design decision, trade-off, preference, or risk-acceptance (no single correct answer), **or** any recommendation with confidence **≤ 90%**. → **generate a recommendation but do not apply it; escalate.**

**Hard carve-out:** genuine design decisions and security risk-acceptance items are **never**
auto-applied, even at high confidence — confidence is not the right frame for a choice that is the
user's to make. Those always escalate. "Truly requires human intervention" means exactly these.

**Not a finding: `amend`.** A fifth class tracks a change request through the amend loop (see
`references/amend.md`): `issues.py add --class amend --source amend --title "<the change>"`. It stays open
while the amend runs (`check_delta.py` requires it), is ignored by `gate` and `phase0`, and is closed when the
amend ends.

## Mechanical — fix directly, do not ask

**Document checks** (each close-out round, on the written documents):

- An enum value or column that disagrees with the LLD-0 keystone → fix the component to match the keystone (the keystone wins).
- **Reuse-matching recorded** — every domain/view/picklist reuse-vs-create decision is confirmed by SCHEMA (attributes/columns/source the app needs), not name/meaning alone, and recorded in LLD-1 as `reused <slug>` or `new <slug>` with a one-line rationale. Flag any item bound on name similarity without a schema-fit check or without a recorded decision.
- **Gap-analysis publication state** — no referenced domain/view/picklist is marked `[existing]` unless it resolves in the PUBLISHED read (not just `list`/`get_by_slug`). An `exists-but-unpublished` item is a Phase-0 publish gap, flagged like a missing item.
- **Reuse is user-confirmed (not assumed)** — every related-looking domain/view/picklist is treated as a `[to-confirm]` candidate and the USER confirms, per item, both relatedness and reuse/extend/new intent before it's marked `[existing]`. Unconfirmed candidates block step-4 approval. Flag any assumed reuse, a reuse not settled through F8's summary ('apply all', 'all new' or 'one at a time'), or silent author-new on an obvious-looking match.
- **LLD-1 completeness** — a domain missing its full attribute table, a data_view missing its `direct_sql`/builder spec, or a picklist row missing its static `values` OR its dynamic source binding → author the missing detail into LLD-1 (§2/§4/§3). LLD-1 must be fully buildable, not a prose summary.
- Wrong file-number band, wrong naming prefix, or a broken/renamed cross-reference → correct it.
- A contract restated inconsistently across two documents → align them to the LLD-0 wording.
- A contract a component clearly needs that is simply absent from LLD-0, with only one correct shape → add it to LLD-0 and propagate.
- Malformed JSON examples, a typo, a stale reference to a superseded doc → fix.

**Pipeline checks** (checked where each happens: Steps 1–3 before the design set, delivery and approval at the
delivery gate, the upload at Step 8; not re-read in a design close-out round, D-109):

- **Folder picker is tree-like & level-by-level** — folders shown one level at a time with a breadcrumb (the widget, else the numbered table, F5), current level only, and the pipeline waits at each level. Flag an inline dump, a pre-picked/"recommended" destination presented as decided, skipping levels, or inferring the folder from naming.
- **Runtime-package destination confirmed pre-gate** — storage location + destination folder are explicitly USER-CONFIRMED before the 11-document gate begins (never assumed, never deferred to build time, no pre-named/pre-created folder). The base `runtime_package.path` feeds LLD-4/LLD-2; only the `v<N>` subfolder is resolved later at upload. Flag any assumed/deferred folder or a gate started without a confirmed destination.
- **Upload versioning & ownership** — an upload into a folder with an existing `index.html` versions by folder (`v<N>/`, repoint path, re-save/republish if live), never overwrites; ownership read from the folder's `info.native_app` tag (set on every folder the skill creates): ours→auto / different-app→warn+confirm / untagged folder holding an `index.html`→confirm. Flag any overwrite, any missing ownership check, or a foreign-folder upload without confirmation.
- **index.html remediation & mismatch** — for index.html mode, missing/unpublished referenced config is detected and either offered as a safe fix (publish-existing-draft or create fully-inferable static picklist, each confirmed) or flagged; never fabricate a domain/view; bundle-vs-declared mismatches are surfaced and confirmed. Flag any auto-authored domain/view or any silent inclusion/exclusion.
- **Delivery-verified gate (present → confirm receipt → approve)** — the 11-document set is presented in its OWN turn (no approval prompt), the user confirms the files actually rendered/opened, and ONLY THEN is approval sought (referencing docs the user confirmed seeing). A successful delivery call is not receipt. Flag any approval/"shall I proceed?" prompt issued before confirmed delivery, any same-turn present+approve, or any advance after a failed/declined presentation.
- **Human-approval checkpoint honored** — after presenting the 11-document set, the pipeline STOPPED and waited for the USER's explicit approval in a separate message before generating any frontend code. Flag any same-turn continuation, self-approval, or "asked then proceeded without waiting."
- **Docset presentation completeness** — all 11 deliverables (`01`, `02`, `04`, `07`–`14`; snapshots 03/05/06 are optional and not checked) + `pivotly-open-issues.md` exist, are non-empty, AND every one is in the delivered set. Auto-flag if the presented set ≠ the manifest (run `scripts/check_docset.py`).

## Recommendation examples — apply if confidence > 90%, record for review

- A rename or contract change in one LLD that must propagate to a specific other LLD, where the target is unambiguous. → apply the propagation.
- Reconciling a value that appears two ways when the keystone/guide makes the correct one clear. → apply to match the source of truth.

Each applied recommendation is recorded: `issues.py add --class recommendation …` then
`issues.py close OI-NNN --resolution "auto-applied recommendation (confidence NN%): <what/why>"`.

## Judgment — escalate to the user (one consolidated list)

- A genuine design decision with trade-offs (e.g. worker DB-access path: direct pool vs mediated; a retention window; a model choice; whether to build a deferred capability now).
- A conflict where following a guide would change the feature's intended behaviour, or two guides conflict.
- A security gap that requires a design change or an explicit risk-acceptance (not a one-line hardening).
- An ambiguous, missing, or contradictory requirement that changes what to build.
- Any case where you would have to invent architecture or pick between valid alternatives, **or** any consistency fix you are less than 90% confident about.

## When to run

Run this loop **once the whole design set is written** (the LLDs and documents 12–14), and again after any change to an already-written document
(the review phase of the delivery gate, or an amend): a change can ripple into other LLDs and must be reconciled across
the set. Never run it after each LLD while the others are still being written.

## The iteration rule

1. Run the passes / reconciliation; collect all findings.
2. Fix every **mechanical** finding, and **apply every high-confidence (> 90%) recommendation** — keystone first, then propagate to all completed LLDs and to documents 12–14 that cite them; re-run the passes on any touched document and `check_docset.py` (D-109). Record each applied recommendation in the tracker.
3. **Re-run** — a fix or an applied recommendation can surface new findings.
4. Repeat 1–3 until nothing mechanical and no high-confidence recommendation remains.
5. Log each remaining **judgment** item in the tracker as a `decision` with its recommended default (finding · why it needs a human · your recommended default). Don't ask the user about them while the documents are being written: the delivery gate goes through them together, after the documents are delivered (`references/design-gate.md`, "The delivery gate"). In an amend, they go through with the user before the delta is presented (`references/amend.md`).
6. The close-out is done when the only open items are ones that truly require human intervention; the delivery gate (in an amend, the step before the delta is presented) settles them before approval.

## Keystone discipline (applies throughout)

Any contract change lands in **LLD-0 first**, then propagates to every already-completed LLD that
cites it; re-verify each touched LLD. Never let two documents restate the same contract differently.
