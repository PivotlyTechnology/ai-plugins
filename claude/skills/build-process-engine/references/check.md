# Check: records against the built process

Read this for the Check phase (Phase 11) and for any simulation or diagnosis of a record (P7, P1). `§` numbers cite the Process Engine record runtime reference, not shipped with this skill.

## Order of work (P7)

1. **Find the record (P11).** Users name records by a business key (`SR-001`); every record call takes the record's id (a UUID, §10). Look it up with `transact-core-data` (`operation_core-data` `read`, filtered on the key the user gave; a read, no card). One match: use its id, stage and `version_token`. Several: ask which. None: say so and offer a test record.
2. **Read-only first.** `resolve_new`, `resolve`, `resolve_with_state`, `validate` with `stage`, `render`, `resolve_log` (§10.1, §10.4–§10.8), and action dry runs with `simulate_action` (§10.2). A dry run writes nothing and needs no card.
3. **Real things only on approval, one card each.** A test record inserted through `transact-core-data`, a real action run through `manage-action`, a `save` (§10.3) through this skill's Review card. List every test record in the plan's check script with its id.
4. **At the end,** offer to delete each test record through `transact-core-data`, one card per delete.

## Which operation answers which question

| Question | Call | § |
|---|---|---|
| What does a new record look like at stage X? | `resolve_new` with `caller_state` holding the stage in the primary stage attribute | §10.7 |
| How does this stored record behave now? | `resolve` (`resolve_labels: "true"` for option labels) | §10.1 |
| What if the user changed these values? | `resolve_with_state` with `caller_state` (not written) | §10.6 |
| What is missing before it can move to stage X? | `validate` with `stage: "X"` | §10.4 |
| What will the Simulator draw? | `render` | §10.5 |
| Who resolved it, and what did they get? | `resolve_log` (`page`, `limit`) | §10.8 |
| Would this button run, and what would it change? | `simulate_action` with `domain`, `recordId`, `action_slug`, `dry_run: true` (and optional `caller_state` with the record's attribute values only, never `_expands` or `_parameters` (P14), `override_notes`, `context`; never `version_token`), then `validate` with the target stage | §10.2 |
| Run the button for real | ⚠️ `manage-action` real run, its own card, `version_token` from the latest resolve on a first-write-wins domain | §10.2, §6.11 |
| Write field values | ⚠️ `save` with `caller_state` and `version_token` → Review card (render, then wait) | §10.3 |

A new record must be inserted before `resolve`, `validate` or a dry run can use it: insert through `transact-core-data` with every not-null column, the stage included (P6, §6.9), then resolve it by its new id.

## Reading the specification (§6.6, §6.7)

Every resolve returns the specification in `data` (`render` in `data.specification`); every key is always present.

| Key | What it tells you |
|---|---|
| `stage`, `stage_ordinal`, `stages`, `stage_attributes`, `is_headless` | where the record is; headless → no actions (§6.5) |
| `field_state.<attribute>` | `visible`, `required`, `enabled`, `picklist`, and `_matched_rule` (`slug`, `topic`, `priority`, `mode`). Only attributes some `field_rules` rule touched are listed; unset properties are `false` (§14 #8) |
| `form_slug`, `form` | the form chosen by `form_selection`; `form: null` when it is not published (§6.1) |
| `actions[]` | per action: `authorized` (claims), `eligible` (block preconditions, related-record and data-extension gates), `preconditions`, `related_records_gate`, `dex_gates`, `_matched_rule` |
| `data_extensions[]` | `resolution_status` `resolved`, `unresolved` or `invalid`, with `resolution_message`; `matched_rule` |
| `templates.<slot>[]` | `template_slug`, `resolved_content`, `_matched_rule` |
| `derived_values[]` | `attribute`, `value`, `resolved`, `deferred` (`workflow`/`script` are never evaluated here), `status` |
| `related_records[]` | `domain`, `fulfillment`, `status` `fulfilled`/`unfulfilled`, `mode`, `record_id` |
| `validity` | `valid`, `violation_count`, `violations` (`required`, `picklist_invalid`, `related_record_missing`, plus policy-preview entries without `type`) |
| `transaction_policy` | the policy preview for an update of `record`; `policy_trace.rule_sets` lists the rule-set publications it used |
| `record`, `record_source` | the working record; a `data_view` record source replaces it and drops `caller_state` (§14 #14) |
| `stage_readiness` | keyed by the current stage value of each stage attribute: `{ "<stage>": { "forward_actions": [ … ] } }`, one entry per selected `standard` action moving to a stage with a higher authored `ordinal`: `action_slug`, `target_stage`, `ready`, `checklist` (`required_field`, `data_extension`, `precondition`, `related_record`, each with `met`). Correct only when the authored ordinals follow the order of `stages[]`; `{}` when headless, with no stage set, or on a readiness failure: use `actions[].eligible` then (§6.6, §14 #10) |

**Explain from `_matched_rule`.** Say which rule produced each result by the `_matched_rule` slug (or `matched_rule` on data extensions). Rules are applied by `priority` descending, then condition count, then rule-set slug, then position; `replace` ends a topic (§6.3). `debug` changes nothing and returns no trace of skipped rules: never promise one (P7, §6.8, §14 #15). When nothing matches a topic, it is empty (§6.3).

## Dry runs (§10.2, `simulate_action`)

- A dry run checks the action's selection, type, claims, preconditions, data-extension and related-record gates, then returns the **simulated record** (stage change, derived writes, derived values applied). It skips the validity check, the write, tasks and the cleanup, so a dry run that passes can still fail for real with `validity_gate_blocked`: run `validate` with the target stage too (§14 #12).
- Call: `simulate_action` with `domain`, `recordId`, `action_slug` and `dry_run: true`; optional `caller_state` (overlaid, not written; it holds the record's attribute values only, never `_expands` or `_parameters`, P14), `override_notes` (acknowledges `warn` checks) and `context`. The tool refuses a missing or non-`true` `dry_run` and any `version_token` before calling (tool supplement T1).
- Dry-run refusals are **500** with the reason as `message` and in `meta.reason` (`action_no_longer_valid`, `action_type_not_executable`, `unauthorized`, `preconditions_not_met`, `dex_gates_not_met`, `related_records_not_met`); read `message` and `meta`, not the status (§14 #2). The action's own text is in `meta.preconditions[].message`. `validity_gate_blocked` comes only from a real run.
- **Real runs are never made with this tool:** they go through `manage-action` (`config-item_action` `run`) with its own card, after the user's approval (P7). A real run returns `data: {}`: re-resolve to read the new stage (§14 #1). A real run writes without the app scope, so app-scoped data access can refuse it with `persist_failed` where a save succeeds (§14 #16).

## Validate (§10.4)

Pass `stage` for the stage you mean; without it every stage of the primary stage attribute is checked and `violations` include stages the record is not in (§14 #11). Validate reads the stored row only, does not check picklist values and has no policy preview. Its violation types: `required`, `data_extension_required`, `data_extension_field_required`, `derived_value_missing`, `related_record_missing`. `persist` `"true"` is a write (needs a tenant, else 409 `23502`, §14 #20): only when the user asks, with its own card.

## Checks only the user can make (P12)

`actions[].authorized`, a permission refusal (403 `{ error }`) and data access on a write are all evaluated for the connected user without an app (§3.1, §3.2), so they don't show what another user, or the same user inside an app, gets. Don't report them as what users will see: turn each such check into a Portal test in the plan (`references/build-order.md`, "Portal tests"). When telling the user why, use plain words (P13).

## Resolve log (§10.8)

Newest first; `page` (≥ 1) and `limit` (≥ 0); `from`/`to` are ignored. Each entry holds the full `spec_output` and the `caller_state` sent. The log is not scoped to the caller or tenant and is kept indefinitely (§14 #18): don't paste other users' entries unasked. `resolve_new` and dry runs are not logged here.

## Rule didn't fire: checklist

Work through it in order and report the first failing point.

1. **Rule set published?** Selection and policy rules come only from current publications (§6.1). Evidence (P4 #6): a rule set listed in `transaction_policy.policy_trace.rule_sets`, or one whose rule slug appears in a `_matched_rule`, is published (§6.6); its publish succeeding in this run counts too. Without evidence, ask.
2. **Stage attribute matched by column?** A stage-specific rule set's `stage_attribute` must equal a declared stage attribute's `attribute` column, or it is left out of the transaction policy (§6.5). `policy_trace.rule_sets` shows which ones were used.
3. **`enforced_on` one that fires?** `forward_stage_transitions` / `backward_stage_transitions` never apply; `stage_transitions` needs a write that changes a stage value; the resolve preview shows only `all_transactions` (P5, §6.5, §6.7).
4. **Criteria hold for `record` + `caller_state`?** Check the working `record` in the answer, including what a record source replaced (§6.6, §6.8). A `replace` rule earlier in the topic, or a higher-priority winner, can hide it (§6.3).
5. **Action in the process publication's copy?** An action selected by a rule but missing from `component_manifest.actions` is skipped silently: republish the process (§6.1, §6.2).
6. **Form published?** `form: null` with a `form_slug` means the form has no publication (§6.1).
7. **Headless?** `is_headless: true` → `actions` is always `[]` (§6.5).

Fixes go through the owning skill and P8's publish rule; record each in the plan (F6).
