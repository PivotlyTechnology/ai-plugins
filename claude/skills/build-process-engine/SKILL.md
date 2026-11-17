---
name: build-process-engine
description: Coordinates a whole Pivotly process engine for one domain, planning its stages, buttons (actions), rules, forms and lookups in a Markdown plan file, saving every item through its own skill and then publishing them after a readiness check (all at once with one confirmation per stage, or one at a time), then checking records with the MCP tool operation_process-engine, dry runs first. Record simulation is this skill's too, action dry runs included. A change to one item outside a build goes to that item's own skill (manage-action, manage-rule-set and the like). Use it whenever someone wants a process engine, a stage workflow with buttons and rules, or to simulate or diagnose a record, even without naming Pivotly, e.g. build a process engine for orders, set up stages and buttons for service requests, plan this process spec, continue the build, save everything at once, simulate approve on SR-001, try this action on the record without saving, why didn't my rule fire on this record.
category: core
---

```skill
category: core
```

# Build a process engine

`§` numbers cite the Process Engine record runtime reference (not shipped with this skill); other docs are cited by name; `F…` and `P…` are this skill's policies.

## What this skill does

A **governed domain** is a domain with a **published process**; there is at most one per domain (§1, `process.md` §9.1). The process names the stage attributes and stages, rule sets on the domain decide form, field state, actions, data extensions, templates, derived values and related records, and actions move a record between stages (§1). This skill is a **coordinator** for one domain, one process (F1):

- **Plan** the whole implementation in a Markdown plan file (F2, F3).
- **Build** it in two stages, every save before any publish, each write handed to the item's own skill (F4, P2), all at once with one confirmation per stage or one at a time (F7).
- **Check** it on records with `operation_process-engine`, read-only calls and dry runs first (P7).
- **Simulate and diagnose** records of the domain, inside or outside a build: resolving a record, validating it and dry-running an action on it with `simulate_action` (F1, P1). `manage-action` keeps authoring actions, its own pre-test and trial-run steps, and real runs (P1).

It never writes an item's `cfg_data` and never restates an item's authoring rules: the plan says what to configure, the owning skill builds the payload (P2). A change to one item that is not part of a build or a diagnosis goes to that item's skill, and the skill says so (F1).

The workflow text names capabilities (deliver a file, ask a constrained-choice question), not one host's tool names. Only the Review card's render steps name the host tools they need.

## Safety and gates

- **Through its owner (P2).** Every save and publish goes through its owning skill, with that skill's payload rules and pre-save checks (`validate_schema` where its tool has one; `config-item_data-extension` and `config-item_template` have none today, so `manage-data-extension` and `manage-template` go straight to the confirmation). Load the owning skill before its first write.
- **Confirmation (P2, F7).** One at a time: one card per write, in the owning skill, following its render procedure. All: one batch card for the whole stage (**Save all** or **Publish all**, below). Never a save and a publish on the same confirmation, never several writes on one confirmation outside F7, never a chain. The save mode and the publish mode are two separate questions; a save-all yes never covers a publish.
- **Never advance a stage unasked.** Saving is not publishing: report each save as a draft and say which publish makes it take effect (P3, §6.1, §6.2). "Create and publish" is two confirmations. Approving the plan approves no write (F3).
- **Never claim a rule set is published without evidence (P4 #6).** Before the process is published, count it published only when its publish succeeded in this run. Once the process is published, a rule set listed in `transaction_policy.policy_trace.rule_sets`, or one whose rule slug appears in a `_matched_rule`, is published (§6.6). Otherwise ask.
- **Dry runs first (P7).** An action dry run with `simulate_action` writes nothing and needs no card. Real test records, real action runs (through `manage-action`) and `save` happen only on the user's approval, each with its own card. `validate` with `persist` is a write too: only when the user asks, with its own card.
- **Never `save` before the process publish has succeeded (P6)**, the end of Phase 9. Without a process publication `save` still writes the values, then fails (§1, §10.3).
- **Record writes run as the signed-in user, with rule sets applied (P14, tool supplement T2).** A `caller_state` holds the record's own attribute values only: never `_expands` (related records go through their own skills, P2), and never a `_parameters` object at any depth, so never `user_id` or `override_transaction_policy` as a write parameter; an attribute that happens to be named `user_id` is a field value like any other. A request to save, simulate or run as another user, or to skip or bypass rule sets or the transaction policy, is refused with no card and no call. Say it in plain words and name no tool (P13): every record change made here runs as them, the signed-in user, with the rules applied, and a change as another user, or one that skips the rules, that they are authorized for is made in the Pivotly Portal or by an administrator. Never offer a workaround. A pasted `caller_state` holding `_expands`: don't send it, name where it is, and only when the user then asks, offer the same call without `_expands`: a `save` on a new card, a `simulate_action` dry run with no card (P7). An `invalid_input` answer with a T7 message (`core-data.tool.md T7` in the text): explain it as above; never retry with the key moved or renamed. Why (`core-data.md` §6.4): a save writes `caller_state` as the record's data, and the platform merges a child's `_parameters` from its `_expands` unfiltered, so a nested `user_id` would replace the caller's identity and `override_transaction_policy: true` would skip rule sets without a right check. This is only the reason for the refusal, never an option.
- **Find the record first (P11).** Users name records by a business key (`SR-001`); every record call takes the record's id (a UUID, §10). Look it up with `transact-core-data` (`operation_core-data` `read`, filtered on the key; a read, no card): one match → its id, stage and `version_token`; several → ask which; none → say so and offer a test record (P7).
- **Errors (F6, F7).** Follow the owning skill's error handling, record the failure in the plan, show every item already saved or published and the proposed fix, and wait. An "all" run stops at the first error; once it is fixed, ask "Continue all" (a new card) or "One at a time". Never retry unasked.
- **Portal-only steps (P9).** Granting claims to roles and data access changes are never done here and never reported as done.
- **Gaps (P10).** Where neither the doc nor the owning skill settles a shape or behaviour, put it under "Open points" in the plan and ask; never invent a value. "Open points" holds only these gaps.
- **Checks only the user can make (P12).** This skill's record calls run as the connected user and without an app (§3.1, §3.2), so they can't show what another user, or the same user inside an app, gets: an action's `authorized` flag and claims, a permission refusal, or data access on a write. Each such check in the plan becomes an unticked, plain-words test under "You do in the Portal" (who signs in, the Simulator's **App Slug**, which record or stage, what they should see). Never report the skill's own `authorized` result as what users will see, and never report these tests as done. → `references/build-order.md`, "Portal tests".
- **Plain words for the user (P13).** The plan file and every reply say what the user sees and does; they never name tools, operations, request headers, "app scope" or "platform context" unless the user asks. Asked why a check couldn't be made here: one sentence ("my checks run as you, outside the app, so they can't show what other users get"), details only on a further ask.
- Every ⚠️ step of this skill's own calls renders the Review card below with `show_widget`; Markdown only when that tool is unavailable or the call fails.

## Review card

Used for this skill's own writes, `save` (§10.3) and `validate` with `persist` (§10.4), and for the F7 batch cards **Save all** and **Publish all**. One-at-a-time item writes use the owning skill's card (P2). Never call the tool before the reply.

**Render procedure (required, in this order):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]` (silently).
3. Call `show_widget` with the HTML card below and a specific `title` such as `review_save_<domain>_<record>`.
4. End the turn. Don't restate the card in prose. Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback. Never put `<details>` or HTML in the fallback.

**Visible part.** Icon `ti-table` (a record). Title: the record's label and domain ("SR-001 · service requests").
- **`save`** (§10.3): subtitle `Save · writes now, not atomic`; summary header "Field" | "New value", one row per `caller_state` key; settings line `Version token sent` or `No version token`; warning line "Writes at once; if the re-resolve fails the values stay written"; buttons "Save record ↗" and "Request changes ↗".
- **`validate` with `persist`** (§10.4): subtitle `Store validation result`; summary header "Setting" | "Value", rows Domain, Record and Stage (or "every stage"); warning line "Replaces the record's latest stored validation result"; buttons "Store result ↗" and "Request changes ↗".
- **Dry runs** (`simulate_action`) get no card: they write nothing (P7).
- **Save all** (F7): icon `ti-stack-2`; title "Save <n> items · <domain>"; summary header "Item" | "Details", one row per save in phase order (item type and slug | new or change, and "checked" or "no pre-save check"); settings line "Saved in phase order · stops at the first error"; warning line "Saving is not publishing: nothing goes live"; buttons "Save all ↗" and "Request changes ↗". The collapsed panels hold every payload in full (one JSON block per save).
- **Publish all** (F7): icon `ti-rocket`; title "Publish <n> items · <domain>"; summary header "Item" | "Saved version", one row per publish in Phase 9's order, showing what was saved (slug and version), not the earlier payloads; settings line "Goes live in this order · stops at the first failure · the process publish copies the actions, data extensions and templates"; warning line "Each publish is live at once"; buttons "Publish all ↗" and "Request changes ↗".

Values come from the user, the P11 lookup or the latest resolve, never placeholders.

**HTML card** (keep the `<style>` and `<script>` exactly; fill only `{…}`):
```html
<style>
.rc-panel{border:0.5px solid var(--border);border-radius:12px;padding:10px 14px;margin-top:8px;font-size:13px}
.rc-panel summary{cursor:pointer}
.rc-group{font-size:12px;color:var(--text-muted);margin:14px 0 6px;padding-bottom:4px;border-bottom:0.5px solid var(--border)}
.rc-kv{display:grid;grid-template-columns:minmax(120px,1fr) 2fr;gap:6px 16px}
.rc-kv .k{color:var(--text-secondary)}
.rc-md{border-collapse:collapse;width:100%;margin-top:10px;font-size:12px}
.rc-md th,.rc-md td{border:0.5px solid var(--border);padding:5px 8px;text-align:left;vertical-align:top}
.rc-md th{background:var(--surface-1);font-weight:500}
.rc-panel code{font-family:var(--font-mono);font-size:12px}
.rc-json{font-family:var(--font-mono);font-size:12px;line-height:1.6;white-space:pre-wrap;word-break:break-word;margin:10px 0 0;padding:10px 12px;background:var(--surface-1);border-radius:var(--radius)}
.rc-json .jk{color:var(--text-accent)}.rc-json .js{color:var(--text-success)}.rc-json .jn{color:var(--text-warning)}.rc-json .jb{color:var(--text-danger)}.rc-json .jp{color:var(--text-muted)}
</style>
<h2 class="sr-only">Review card for {operation} {target}.</h2>
<div style="border:0.5px solid var(--border);border-radius:12px;padding:1rem 1.25rem">
  <div style="display:flex;gap:12px;align-items:flex-start">
    <i class="ti ti-table" style="font-size:20px;margin-top:2px;color:var(--text-secondary)" aria-hidden="true"></i>
    <div>
      <p style="margin:0;font-weight:500">{Record label · domain}</p>
      <p style="margin:0;font-size:13px;color:var(--text-secondary)">{What happens} · {description}</p>
    </div>
  </div>
  <div style="border-top:0.5px solid var(--border);margin:14px 0 12px"></div>
  <div style="display:grid;grid-template-columns:1fr 1fr;row-gap:8px;font-size:13px">
    <span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">Field</span><span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">New value</span>
    <span style="color:var(--text-secondary)">{attribute}</span><span style="font-weight:500">{value}</span>
  </div>
  <p style="font-size:13px;color:var(--text-secondary);margin:14px 0 0">{settings line}</p>
  <p style="font-size:13px;color:var(--text-warning);margin:6px 0 0">{warning, one line}</p>
  <div style="display:flex;gap:8px;margin-top:14px">
    <button onclick="sendPrompt('Yes, {operation} {target}')">{Verb} {object type} ↗</button>
    <button onclick="sendPrompt('I want to change something in {target}')">Request changes ↗</button>
  </div>
</div>
<details class="rc-panel"><summary>All settings</summary>
  <p class="rc-group">Target</p>
  <div class="rc-kv"><span class="k">Domain</span><span><code>{domain}</code></span><span class="k">Record</span><span><code>{recordId}</code></span><span class="k">Version token</span><span><code>{version_token or —}</code></span></div>
</details>
<details class="rc-panel"><summary>Markdown preview</summary>
  <table class="rc-md"><thead><tr><th>caller_state key</th><th>value</th></tr></thead><tbody><tr><td><code>{key}</code></td><td><code>{value}</code></td></tr></tbody></table>
  <table class="rc-md"><thead><tr><th>args key</th><th>value</th></tr></thead><tbody><tr><td><code>{exact.key}</code></td><td><code>{exact value}</code></td></tr></tbody></table>
</details>
<details class="rc-panel"><summary>JSON</summary><pre class="rc-json">{exact operation + args, pretty-printed, 2-space indent, < and & escaped}</pre></details>
<script>
document.querySelectorAll('.rc-json').forEach(function(el){
  var e=el.textContent.replace(/&/g,'&amp;').replace(/</g,'&lt;');
  el.innerHTML=e.replace(/("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|[{}\[\],]/g,function(m,s,c,l){
    if(s)return c?'<span class="jk">'+s+'</span><span class="jp">'+c+'</span>':'<span class="js">'+s+'</span>';
    if(l)return '<span class="jb">'+m+'</span>';
    if(/^[{}\[\],]$/.test(m))return '<span class="jp">'+m+'</span>';
    return '<span class="jn">'+m+'</span>';
  });
});
</script>
```

**Markdown fallback (only when the render procedure can't run):**
> **{Record label · domain}**
> {What happens} · {description}
>
> | Field | New value |
> |---|---|
> | {attribute} | **{value}** |
>
> {settings line} · {warning}
>
> Reply **yes** to {verb} {object type}, or **show settings** / **show markdown** / **show JSON** to see more.

On request: settings as a two-column Markdown table (Setting | Value), markdown as Markdown tables with exact names in backticks, JSON in a fenced `json` block.

## Prerequisites

- The MCP tool `operation_process-engine` (no server prefix). The tenant comes from the MCP request's tenant header; the tool sends no app scope, so calls run in platform context: `actions[].authorized` and permission checks can differ from what the Portal shows, since the Portal sends its app (§3.1, §10 "Where the Portal calls").
- Permissions per operation (§3.2): `simulator` `resolve` or `view` (resolve); `action` `run` or `simulator` `run` (simulate_action); `simulator` `resolve` (resolve_with_state, resolve_new); `simulator` `create` or `change` (save); `simulator` `view` (validate, render); `simulator` `view` or `resolution-audit` `view` (resolve_log). A missing one returns a bare `{ "error": … }` body (§3.3).
- The domain must have a published process for every operation except `resolve_log` (§1).

## `operation_process-engine`

Input `{ operation, args }`; `operation` is required. Results are the raw API response (the upstream status, then the body in the §4 envelope). The specification every resolve returns is described in `references/check.md`.

| `operation` | § | Side effects | Use |
|---|---|---|---|
| `resolve` | §10.1 | read; adds a resolve-log entry | how a stored record behaves |
| `resolve_with_state` | §10.6 | read; log entry keeps `caller_state` | the same with unsaved values or a `context` |
| `simulate_action` | §10.2 | dry run: writes nothing, no card (P7) | would this button run, and what would it change |
| `resolve_new` | §10.7 | read; nothing created | a record that does not exist yet |
| `validate` | §10.4 | read; ⚠️ write with `persist` `"true"` (needs a tenant, else 409 `23502`) | what is missing, per stage |
| `render` | §10.5 | read; log entry | the Simulator bundle |
| `resolve_log` | §10.8 | read | past resolves of a record |
| `save` | §10.3 | ⚠️ writes the record, then derived values and auto related records; **not atomic** | only on approval (P7) |

| `args` key | Type | Required | Operations and notes |
|---|---|---|---|
| `domain` | string | always | at least 1 non-blank character |
| `recordId` | string | all but `resolve_new` | a UUID |
| `stage_attribute` | string | no | resolve, render, resolve_with_state, resolve_new: filters `stage_attributes`; validate: ignored, not sent |
| `debug` | string or boolean | no | resolve (only `true` counts); resolve_with_state, resolve_new: boolean; render: ignored, not sent. No effect on the answer (§6.8, §14 #15) |
| `resolve_labels` | string or boolean | no | resolve only: fills `resolved_labels`; render: ignored, not sent |
| `action_slug` | string | simulate_action | the action to simulate, at least 1 character; may be matched through a shared `action_key` (§10.2) |
| `dry_run` | boolean | simulate_action | exactly `true`: this tool only simulates (tool supplement T1); real runs are `config-item_action` `run`, through `manage-action` |
| `override_notes` | object | no | simulate_action: notes acknowledging `warn` checks, keyed by a precondition's attribute (else its id) or `precondition_expression` (§10.2) |
| `caller_state` | object | save, resolve_new | save: attributes to write; resolve_new: the whole record; resolve_with_state, simulate_action: overlay, not written. Every operation: an `_expands` must be an object of arrays of child writes, and each `_parameters` in it, at any depth, may carry only `core-data.md` §10.1 write parameters; `user_id`, `override_transaction_policy` and any other key are refused before any call (T2). This skill sends neither (P14) |
| `context` | object | no | simulate_action, resolve_with_state, resolve_new; save: used only by the returned specification (§6.8) |
| `version_token` | string | no | save: `record.version_token` from the latest resolve, a UUID (§6.11, §14 #7); simulate_action: refused (T1) |
| `stage` | string | no | validate: as if at this stage; absent = every stage |
| `persist` | string or boolean | no | validate: `true` (or the text `"true"`) stores the result |
| `page` / `limit` | integer | no | resolve_log: integer ≥ 1 (default 1) / integer ≥ 0 (default 50) |
| `from` / `to` | string | no | resolve_log: ignored, not sent |

**Errors → next action.** 404 `RECORD_NOT_FOUND`: check the id. 500 `NO_PUBLISHED_PROCESS`: the process is not published, or the domain is misspelt (exact, case-sensitive; §10.1, §14 #3). 403 `{ error }`: name the missing permission (§3.2). Save: 409 `FWW_LOCK_REQUIRED` → re-resolve for a fresh `version_token` and ask again; 400 with the policy message → the transaction policy blocked it (§6.10, §10.3); other refused writes are 400 with the write's message and no `error_code` (`update_access denied`, `ROW_SCOPE_DENIED`, `TENANT_REQUIRED`, §14 #6) → report it, re-resolve before any retry (§10.3). `simulate_action` without a published process or record: 500 `No published process found for domain "<domain>".` / `Record not found: <recordId> in domain "<domain>".` (§10 "Shared path parameters"). `simulate_action` refusals (`action_no_longer_valid`, `unauthorized`, `preconditions_not_met`, `dex_gates_not_met`, `related_records_not_met`, …) are 500 with the reason as `message` and in `meta.reason`; several other refusals are 500 too: read the message, not the status (§10.2, §11, §14 #2). `invalid_input` with a path under `caller_state` and a T7 message (T2): nothing was sent; explain it per P14, never retry with the key moved or renamed. Never retry unasked.

Examples: `{ "operation": "resolve_new", "args": { "domain": "work_order", "caller_state": { "status": "draft", "priority": "high" } } }` → `data.form_slug`, `data.field_state`, `data.actions`. `{ "operation": "simulate_action", "args": { "domain": "work_order", "recordId": "3f2b9c1e-8d4a-4b6f-9a12-7c5e0d1f2a3b", "action_slug": "act-approve", "dry_run": true } }` → `data` is the simulated record (§10.2).

## Pipeline

Intake and inventory first (F2): ask once, as constrained choices, only what the spec leaves open, and read what already exists through the owning skills' reads. Each item is `new`, `reuse` or `change` (before → after); never recreate an item under a new slug. Then write the plan file `<domain_slug>-process-plan.md` from `references/plan-template.md` and deliver it: the single source of truth, updated after each call and re-delivered after each phase (F3). The user approves it before Phase 1; the save mode question follows (F7). For a filled-in model of a whole build (stages, lookups, forms, actions, two rule sets, the check), read `references/worked-example.md`.

**Save stage** (every save before any publish, F4). Before Phase 1 ask the **save mode** (F7): "Save all (one confirmation)" or "One at a time".

| # | Saves | Owning skill |
|---|---|---|
| 1 | Domains | `manage-domain` |
| 2 | Picklists | `manage-picklist` |
| 3 | Data extensions and templates | `manage-data-extension`, `manage-template` |
| 4 | Forms | `manage-form` |
| 5 | Actions | `manage-action` |
| 6 | Process | `manage-process` |
| 7 | Rule sets | `manage-rule-set` |

**Publish stage** (only once every save has succeeded).

| # | Step | Owning skill |
|---|---|---|
| 8 | Readiness check (P4), then ask the **publish mode** (F7): "Publish all (one confirmation)" or "One at a time" | this skill |
| 9 | ⚠️ Publishes in order: domains → picklists → forms → rule sets → the process; each verified before the next. Data extensions, templates and actions have no publish of their own: the process publish copies them (§6.1) | `manage-domain`, `manage-picklist`, `manage-form`, `manage-rule-set`, `manage-process` |
| 10 | Portal steps listed for the user (P9) | `admin-roles-permissions`, `admin-data-access-control` |
| 11 | Check (P7) | this skill |

The two mode questions are separate constrained choices, never preselected and never answered by the plan approval; a stage with a single write skips its question and uses that write's own card (F7). Skip a phase whose items are all `reuse`; never start a phase before the previous one is done (F4). The order follows what the runtime reads and what process publish refuses (§6.1, §6.4). On resume, re-read each item's live state, mark what is done, ask the mode again for what remains, continue; never rerun a finished call (F5). → read `references/build-order.md` for each phase's items, the full F7 rules, P4's checks and the plan file's sections.

## Check

Find the record's id by its business key first (P11). Read-only first: `resolve_new`, `resolve`, `resolve_with_state`, `validate` with `stage`, `render`, `resolve_log`, and action dry runs with `simulate_action` (`dry_run: true`, §10.2). A dry run skips the validity check, so also run `validate` with the target stage. Real records (`transact-core-data`), real runs (`manage-action`, `config-item_action` `run`) and `save` only on approval, each with its own card; list test records in the plan and offer to delete them at the end. Explain results from `_matched_rule`; `debug` adds no trace (§6.8). Claim, permission and data-access checks for other users or inside an app become Portal tests (P12). After a real run, re-resolve: the run returns no outcome (§14 #1). (P7, P11, P12) → read `references/check.md`, including the "rule didn't fire" checklist.

## Amending after a build

Which change needs which publish (P8, §6.2):

| Change | Publish |
|---|---|
| A rule set's rules | the rule-set publish only |
| A rule set that starts naming a new action | the rule-set publish **and** a process republish; until then the action is silently absent (§14 #13) |
| A rule set that starts naming a new picklist, data extension or template | the rule-set publish only: the item is read from its latest saved version until a process publish copies it (§6.2, §14 #13) |
| An action | a process republish |
| A form | the form publish only; the Simulator's rendering bundle keeps the old form copy until the process is republished (§10.5) |
| A picklist's options | nothing beyond the picklist's own save or publish: options are read live |
| A picklist's source settings, or a data extension or template the process already references | a process republish |
| A domain | the domain publish, then a process republish |
| The process itself (stages, stage attributes, settings, record source) | a process republish (`process.md` §9.1) |

## Hand-offs

| Skill | What goes there (P2) |
|---|---|
| `manage-domain` | domains |
| `manage-picklist` | picklists and their options |
| `manage-data-extension` | data extensions |
| `manage-template` | templates |
| `manage-form` | form layouts and form publish |
| `manage-action` | actions and real action runs; dry runs are this skill's (`simulate_action`, P1, P7) |
| `manage-process` | process save and publish |
| `manage-rule-set` | rules and rule-set publish |
| `transact-core-data` | test records (insert, delete) and the record lookup by business key (P11) |
| `admin-roles-permissions`, `admin-data-access-control` | drafts of the Portal steps (P9) |
| This skill keeps | intake, the plan file, the readiness check, record checks and action dry runs with `operation_process-engine` |

## User phrasing → route

| User says | Route |
|---|---|
| "build a process engine for the orders domain" | Pipeline from intake (F2) |
| "set up stages, buttons and rules for service requests" | Pipeline from intake (F2) |
| "here is my spec, plan it" | Intake, then the plan from `references/plan-template.md` (F2, F3); no write until it is approved |
| "continue the build" | Resume (F5); ask the mode again for what remains (F7) |
| "save everything at once" | F7 save mode → **Save all** card |
| "publish all of it" | F7 publish mode → **Publish all** card, after the readiness check (P4) |
| "do them one by one" | F7 one at a time: each write on its owning skill's card |
| "simulate approve on SR-001" | P11 lookup, `resolve`, then `simulate_action` (this skill, not `manage-action`) (P1, P7) |
| "try the approve action on this record without saving" | `simulate_action`, then `validate` with the target stage (P7) |
| "why didn't my rule fire on this record" | `references/check.md`, "Rule didn't fire" |
| "what does a new order look like" | `resolve_new` with the stage in `caller_state` (§10.7) |
| "which change needs which publish" | Amending after a build (P8) |
| "add one action to the request process" | `manage-action`, not this skill (F1, P1); then the P8 republish |
| "approve SR-001 for real" | P11 lookup, then a real run through `manage-action` with its card; re-resolve after (P7, §14 #1) |
| "save this as user X" / "skip the rules when you save" | Refuse (P14): no card, no call; in plain words, naming no tool (P13): every record change made here runs as them with the rules applied, and a change as another user, or one that skips the rules, that they are authorized for is made in the Pivotly Portal or by an administrator; no workaround |

## Pitfalls

1. **Direction rules never fire:** `forward_stage_transitions` and `backward_stage_transitions` never apply today. Plan `stage_transitions` with a criterion on the new stage, and say so if the user asks for them (P5, §6.5, §14 #10).
2. **Domain-wide rule sets** (`stage_attribute` null) use only `all_transactions` (P5, `rule-set.md` §6.3); the resolve preview shows only `all_transactions` rules (§6.5, §6.7).
3. **One-stage rules** are selection rules with a criterion on the stage column; a rule set's `stage_attribute` is matched by column name (P5, §6.5).
4. **No endpoint creates a record:** insert through `transact-core-data` with every not-null column, the stage included; no default stage is applied (P6, §6.9).
5. **Save writes the stage only if `caller_state` holds it;** stage changes belong to actions (P6, §6.5).
6. **Headless processes offer no actions** (no primary stage attribute) (P6, §6.5, §14 #9).
7. **First-write-wins domains:** saves and real runs need the current `version_token` (P6, §6.11).
8. **Rule-set publish is not enough** for a newly named action: it stays silently absent until the process is republished (§6.2, §14 #13). A newly named picklist, data extension or template needs no process republish.
9. **Validate without `stage` checks every stage** (§10.4, §14 #11).
10. **Field-state defaults are `false`** for properties a rule leaves unset (§6.6, §14 #8).
11. **Save is not atomic** and does not enforce resolve-time `field_state` (§10.3, §14 #4, #5).
12. **No process publication:** every operation except `resolve_log` fails, and `save` writes before it fails: never `save` before the process publish has succeeded, the end of Phase 9 (P6, §1, §10.3).
13. **A passing dry run can still fail for real** with `validity_gate_blocked`: the dry run skips the validity check (§10.2, §14 #12).
14. **`authorized` here is not what users see:** it is evaluated for the connected user without an app; check claims as Portal tests (P12, §3.2, §6.6).
