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

- DDL that fails the PostgreSQL grammar parse → fix the SQL.
- An enum value or column that disagrees with the LLD-0 keystone → fix the component to match the keystone (the keystone wins).
- A convention violation the linter flags: `gen_random_uuid()`, `uuid7()`, `ON CONFLICT`, `%ROWTYPE`, a runtime read of `cfg_items_b` → correct it to the convention.
- **Reuse-matching recorded** — every domain/view/picklist reuse-vs-create decision is confirmed by SCHEMA (attributes/columns/source the app needs), not name/meaning alone, and recorded in LLD-1 as `reused <slug>` or `new <slug>` with a one-line rationale. Flag any item bound on name similarity without a schema-fit check or without a recorded decision.
- **Gap-analysis publication state** — no referenced domain/view/picklist is marked `[existing]` unless it resolves in the PUBLISHED read (not just `list`/`get_by_slug`). An `exists-but-unpublished` item is a Phase-0 publish gap, flagged like a missing item.
- **Reuse is user-confirmed (not assumed)** — every related-looking domain/view/picklist is treated as a `[to-confirm]` candidate and the USER confirms, per item, both relatedness and reuse/extend/new intent before it's marked `[existing]`. Unconfirmed candidates block step-4 approval. Flag any assumed reuse, batched "reuse all?" confirmation, or silent author-new on an obvious-looking match.
- **Folder picker is tree-like & level-by-level** — folders shown as a breadcrumbed tree (one per line, Select/Open/Create per node), current level only, and the pipeline waits at each level. Flag an inline dump, a pre-picked/"recommended" destination presented as decided, skipping levels, or inferring the folder from naming.
- **Runtime-package destination confirmed pre-gate** — storage location + destination folder are explicitly USER-CONFIRMED before the 14-document gate begins (never assumed, never deferred to build time, no pre-named/pre-created folder). The base `runtime_package.path` feeds LLD-4/LLD-2; only the `v<N>` subfolder is resolved later at upload. Flag any assumed/deferred folder or a gate started without a confirmed destination.
- **Upload versioning & ownership** — an upload into a folder with an existing `index.html` versions by folder (`v<N>/`, repoint path, re-save/republish if live), never overwrites; ownership read from the folder's `info.native_app` tag (set on every folder the skill creates): ours→auto / different-app→warn+confirm / untagged folder holding an `index.html`→confirm. Flag any overwrite, any missing ownership check, or a foreign-folder upload without confirmation.
- **index.html remediation & mismatch** — for index.html mode, missing/unpublished referenced config is detected and either offered as a safe fix (publish-existing-draft or create fully-inferable static picklist, each confirmed) or flagged; never fabricate a domain/view; bundle-vs-declared mismatches are surfaced and confirmed. Flag any auto-authored domain/view or any silent inclusion/exclusion.
- **Delivery-verified gate (present → confirm receipt → approve)** — the 14-doc set is presented in its OWN turn (no approval prompt), the user confirms the files actually rendered/opened, and ONLY THEN is approval sought (referencing docs the user confirmed seeing). A successful delivery call is not receipt. Flag any approval/"shall I proceed?" prompt issued before confirmed delivery, any same-turn present+approve, or any advance after a failed/declined presentation.
- **Human-approval checkpoint honored** — after presenting the 14-document set, the pipeline STOPPED and waited for the USER's explicit approval in a separate message before generating any frontend code. Flag any same-turn continuation, self-approval, or "asked then proceeded without waiting."
- **Docset presentation completeness** — all 14 deliverables (`01_…`–`14_…`, decks `03`/`06` included) + `pivotly-open-issues.md` exist, are non-empty, and the decks validate, AND every one is in the delivered set. Auto-flag if the presented set ≠ the manifest (run `scripts/check_docset.py`).
- **LLD-1 completeness** — a domain missing its full attribute table, a data_view missing its `direct_sql`/builder spec, or a picklist row missing its static `values` OR its dynamic source binding → author the missing detail into LLD-1 (§2/§4/§3). LLD-1 must be fully buildable, not a prose summary.
- A missing per-column explanation (incl. PK/FK) → add the `-- comment`.
- Wrong file-number band, wrong naming prefix, or a broken/renamed cross-reference → correct it.
- A contract restated inconsistently across two documents → align them to the LLD-0 wording.
- A contract a component clearly needs that is simply absent from LLD-0, with only one correct shape → add it to LLD-0 and propagate.
- Malformed JSON examples, a typo, a stale reference to a superseded doc → fix.
- A test changeset missing its `context:test` tag, or test SQL outside the `6000` band → correct it.

## Recommendation examples — apply if confidence > 90%, record for review

- A rename or contract change in one LLD that must propagate to a specific other LLD, where the target is unambiguous. → apply the propagation.
- A field that clearly should reference the pinned immutable `_c` snapshot row rather than the `_b` current pointer. → apply.
- A denormalized column the runtime clearly needs on a `_pub` snapshot per the design intent. → apply.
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

Run this loop **after authoring an LLD, and after any change to an already-authored LLD** — a change
can ripple into other LLDs and must be reconciled across the set.

## The iteration rule

1. Run the passes / reconciliation; collect all findings.
2. Fix every **mechanical** finding, and **apply every high-confidence (> 90%) recommendation** — keystone first, then propagate to all completed LLDs; re-run the verify gate on any touched DDL. Record each applied recommendation in the tracker.
3. **Re-run** — a fix or an applied recommendation can surface new findings.
4. Repeat 1–3 until nothing mechanical and no high-confidence recommendation remains.
5. Present the remaining **judgment** items together (finding · why it needs a human · your recommended default) and stop advancing until each is resolved or explicitly deferred.
6. The LLD is "closed out" only when the only open items are ones that truly require human intervention and the user has resolved or deferred them.

## Keystone discipline (applies throughout)

Any contract change lands in **LLD-0 first**, then propagates to every already-completed LLD that
cites it; re-verify each touched LLD. Never let two documents restate the same contract differently.
