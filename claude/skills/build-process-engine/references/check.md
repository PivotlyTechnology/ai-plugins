# Check: simulate and diagnose a record

Read-only checks with `operation_process-engine` (P7). `§` cites the internal process engine reference (not shipped), `F` and `P` are the skill's own rules. This skill never calls `save` and never sets `persist`.

## 1. Which call answers which question

| Question | Operation | Notes |
| --- | --- | --- |
| What would a new record look like? | `resolve_new` | `caller_state` is the whole record; `{}` is allowed. The engine adds no defaults and no first stage: send the stage value, or stage rules don't match (§6.15, §10.7) |
| What does this record show now? | `resolve` | Stored record. `resolve_labels` adds the labels of list values (§10.1) |
| What would it show with these values? | `resolve_with_state` | Each key replaces the stored value, for this answer only. Another stage value shows the record as at that stage (§10.6) |
| What is missing at a stage? | `validate` with `stage` | Stored record only; unsaved values can't be sent (§10.4) |
| What would this button do? | `simulate_action` | Section 5 |
| All options of a `domain_query` or `data_view` list | `render` | In `rendering.picklist_values`. `rendering.form` has no layout: read `specification.form` (§10.5) |
| What did it show earlier? | `resolve_log` | Section 7 |

Is the process live at all? `resolve_new` with `caller_state: {}` answers with `process_slug` and `version` when it is.

## 2. Read the specification

The answer is in `data` (`data.specification` for `render`).

| Part | Read | § |
| --- | --- | --- |
| `stage`, `stages` | The record's stage. `null` when the attribute is empty | §6.6 |
| `field_state` | Only fields with a matching rule. `visible`, `required`, `enabled`, `picklist`. **A property no rule sets is `false`** | §6.8 |
| `form_slug`, `form` | The chosen form and its layout. Slug set and `form` `null`: the form isn't published | §6.6 |
| `actions[]` | One entry per offered button. `eligible`: preconditions, required data extensions and related records at the target stage. `authorized`: the claims, **for this connection only** (section 8). `preconditions[].met` with its `message` says what is missing | §6.9 |
| `data_extensions[]` | `resolution_status` other than `resolved` (`unresolved`, `invalid`): read `resolution_message` | §6.10 |
| `templates` | `resolved_content` per template name | §6.10 |
| `derived_values[]` | `status` `set` when the record already has a value, an empty text included. `deferred: true` (`workflow`, `script`): the engine doesn't compute it | §6.10 |
| `related_records[]` | `status` `fulfilled` or `unfulfilled`, and `fulfillment`, below | §6.10 |
| `validity` | `valid` is `true` when nothing with mode `block` is listed | §6.11 |
| `transaction_policy` | A preview of the write-time **field** rules with `all_transactions` only. It doesn't show rules for stage changes, `enabled: false` rules, a refusal by a related-record step, or `outputs.derived_values` | §6.13 |
| `component_manifest` | What the process publication holds a copy of | §6.6 |

**`fulfillment`:** `manual` (default), `check`, `auto`, `assisted`. Only `auto` creates the missing record, and only in a real action run; every other value just looks it up (§6.10). Saving a record never creates it (§6.14).

**`stage_readiness` is no use for buttons.** It is keyed by the current stage value of each listed stage attribute, `{ "<stage>": { "forward_actions": [] } }`, and `{}` when none has a value, so always when the process is headless. `forward_actions` is **always empty**: read `actions[].eligible` (§6.6).

## 3. Which rule produced what (§10.1)

| Part | Field that names the rule |
| --- | --- |
| `field_state`, `actions`, `templates`, `dex_gates` | `_matched_rule` |
| `data_extensions` | `matched_rule` (no underscore) |
| `derived_values`, `related_records` | `rule_slug` |

A rule saved without a slug shows as `rule-<position>`, counted from 0. Only the highest matching rule is named; a lower one can still have filled a missing property (§6.5). Rules that didn't match are never reported, and `debug` adds nothing: never promise a trace.

## 4. Find the record (P11)

`transact-core-data` → `operation_core-data` `read`, filtered on the key the user gave. It is a read: no card. One match: take its `id`, stage and `version_token`. Several: ask which. None: say so and offer a test record (section 9).

## 5. Dry-run an action

1. `resolve` the record and find the button in `actions[]`. Not there: the rules don't offer it now (the checklist in section 6 says why, points 1, 2 and 6). `type` `modal` or `custom`: it can't be run or simulated here (§6.9).
2. `validate` with the record's **current** stage. A violation there means a real run is refused with `validity_gate_blocked`, which a dry run never tests (§10.2). Three refinements:
   - the button has `override_field_state: true`: `required` and `related_record_missing` don't block, the other kinds do;
   - the run would send values for the missing fields: `validate` can't see them, so judge those lines yourself;
   - the stage attribute is empty, or the process is headless: send no `stage`.
3. `simulate_action` with `domain`, `recordId`, `action_slug`, `dry_run: true`, and only if needed:
   - `caller_state`: the record's own attribute values. **Never `_expands`, never `_parameters`, at any depth (P14)**;
   - `override_notes`: a note per warning that needs one, keyed by the precondition's `attribute` (or its `id`; `precondition_expression` for an expression). Any object passes a related-record warning that needs a note;
   - `context`: extra values the rules read. Send `stage` and `process_settings` here if the action's derived writes use them (§6.12).

   No card: nothing is written. The tool refuses `version_token` and any `dry_run` other than `true`.
4. Read the answer. `data` is the record as it would be: new stage, derived writes and derived values applied. The message says "executed successfully" on a dry run too; tell the user nothing was saved. The slug in the message is the action that ran, which can be another one with the same `action_key`.

**Refused** (HTTP 500, except the first row). Read `meta.reason`:

| `meta.reason` | Say |
| --- | --- |
| `access_denied` (403 `ACCESS_DENIED`) | They may view the process, not run its buttons |
| `action_no_longer_valid` | The button isn't offered at this stage, or isn't in the live process |
| `action_type_not_executable` | A modal or custom button |
| `unauthorized` | A claim is missing: `meta.failed_claim`. From this connection only (section 8) |
| `preconditions_not_met` | Show the `message` of the unmet `meta.preconditions`. `requires_override: true`: a note would let it pass |
| `dex_gates_not_met` | Required form-fragment fields are empty: `meta.dex_gates` |
| `related_records_not_met` | A related record is missing at the target stage: `meta.related_records_gate` |

No `meta.reason`: read `message` (no published process, or record not found).

**What a passing dry run doesn't prove (§10.2).** Not tested: the validity check, the write itself (`version_token`, data access, write-time rules, constraints), and the cleanup when the stage goes back. Not reported: related records that would be created, and tasks. What finally runs an action's tasks isn't documented: they can stay pending, so test one before relying on it (§14.3).

**A limit on a value (P15).** A dry run with a lower amount passes even when the lock works, because the lock is a write-time rule. Never report it as a bypass or as proof. The proof is a real run through `manage-action`, on its own card and on a test record over the limit, with a lower amount sent: it must be refused with `persist_failed` and the lock's message, and the record must keep its stage and amount. Say on the card that the button goes through if the lock is missing.

## 6. Validate

- Current stage → would a button be refused now? Target stage → what will be missing after the move? No `stage` → every stage in turn, which doesn't say whether the record is fine now (§10.4).
- A stage name the process doesn't have is not refused and usually answers `valid: true`: check the spelling.
- `valid` is `false` for any violation, warnings included. `stage_attribute` has no effect.
- It is stricter than `resolve` (data-extension fields, missing derived values) and doesn't use the write-time rules, so the two can disagree (§6.11).

### Checklist: "my rule didn't fire"

First settle the kind. A **topic rule** shows in the answers above. A **write-time rule** (`outputs`) acts only when a record is written.

1. **Is the rule set published?** A saved rule changes nothing until then (§6.1). Evidence: `build-order.md` section 3, point 6; otherwise ask.
2. **Do the criteria hold** for the record plus `caller_state`? Compare them with `record` in the answer, which is what the rules read (§6.4). With a `data_view` record source the view's row replaces the record, and `caller_state` has no effect. `context` values you didn't send are empty, so conditions on them compare with nothing (§6.5).
3. **Did a higher rule win?** Order: `priority`, highest first; then most conditions; then rule-set slug; then position. A `replace` rule applies only if nothing higher matched, and then blocks everything lower (§6.5).
4. **Write-time rule: is `stage_attribute` the column?** It must equal the `attribute` of a declared stage attribute, not its display name (§6.7).
5. **Write-time rule: does `enforced_on` ever fire?** `all_transactions` always; `stage_transitions` when a stage value changes, a new record included; `forward_stage_transitions` and `backward_stage_transitions` **never** (P5, §6.7). For topic rules `enforced_on` is ignored.
6. **A missing button: is the action in `component_manifest.actions`?** If not, the process needs a publish (§6.2). Also: the process is headless, so it shows no buttons at all (§6.6).
7. **A missing layout: is the form published?** `form_slug` set with `form` `null` means no (§6.1).
8. **Did the write change anything?** A write that changes nothing succeeds without running write-time rules (§6.13).
9. **Does `validate` disagree with `resolve`?** `validate` doesn't use the record source, process settings, stage name or your `context` (§6.4, §6.5).

### `NO_PUBLISHED_PROCESS`

Three causes look the same: the process isn't published, the domain slug is wrong, or **the user may not view the process** (§3.3). `validate` doesn't check the view right: if it answers and `resolve` doesn't, the process is live and the user can't view it. That is a Portal step (P9).

## 7. Resolve log (§10.8)

`resolve_log` with `page` and a small `limit`: each entry holds a whole specification in `spec_output`, newest first, `data.total` in all. `from` and `to` have no effect. Previews of new records, `validate`, dry runs and refused calls are never in it. An unknown record gives an empty list, not an error. How long entries are kept is not documented.

## 8. What these checks can't show (P12)

They run as the connected user and outside any app: no `X-App-Slug` is sent, so roles given inside an app don't count (§3.1). They can't show another user's buttons, claims, refusals or data access, nor the same user's inside an app. Never report your own `authorized` as what users will see.

Turn each such check into an unticked test under "You do in the Portal": who signs in, the **App Slug** to set in the Process Engine Simulator (the app the users work in), which record or stage to open, and what they should see. Example:

> ☐ Confirm only managers can Close: in the Process Engine Simulator (App Slug = your app), open a request at the **Resolved** stage as a manager (Close available) and as a non-manager (Close not available).

Use the Simulator's own **Simulate** button. The buttons on its **Form** tab ignore the App Slug field (§3.1). Don't use a real run for a claim test: it can fail with `persist_failed` for a user whose data access comes only from an app's role, because the write carries no app (§10.2).

## 9. Test records and real runs (P6, P7)

Only on the user's approval, each on its own card in the owning skill.

- **Create** through `transact-core-data`, with every not-null column and always the stage. The platform needs the stage only when its attribute can't be empty and has no default (§6.15); this skill always sends it, because the engine adds no first stage. Never plan an insert without it.
- **Run for real** through `manage-action`. On a domain with first-write-wins attributes it needs the record's current `version_token` (§6.12). A success returns no outcome: `resolve` again and compare the stage. A 200 with an unchanged stage means the user may not write the stage attribute (§6.14).
- **Never repeat a real run after a timeout** before reading the record: it isn't safe to run twice (§10.2).
- List every test record in the plan. At the end, offer to delete them through `transact-core-data`.
