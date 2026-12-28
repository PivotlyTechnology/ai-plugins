---
name: manage-action
description: "Find, read, list, create, update, permanently delete (soft_delete) and run Pivotly actions (config items of item_type action: one button on a record governed by a process, with its look, claims, preconditions, stage change, derived writes and tasks), and publish the process that makes them live, through the MCP tool config-item_action, with a Review card and a yes before every write, publish and real run. Use it whenever someone mentions a Pivotly action, a process button or running an action on a record, even without saying action, e.g. add an Approve button to service requests, make Submit move the request to review, only managers may approve over 10000, is our approval limit safe or can it be bypassed, the dry run passed though the amount is locked, why is the Approve button missing, run approve on this record, dry-run submit first, publish the process so the button shows up, delete the old reject action for good, action_no_longer_valid, preconditions_not_met, persist_failed."
category: core
---

```skill
category: core
```

# Pivotly actions (`config-item_action`)

Author, publish and run Pivotly actions through the MCP tool `config-item_action`. `§` numbers cite the internal action reference doc (revision 2026-12-11-r1), which is not shipped with this skill; everything needed is here. `P1`–`P20` are this skill's decided policies (rules, not platform facts); `S1` is a shared policy; `O`/`T` ids name observed platform behaviour and tool rules the policies rest on.

## Safety / confirmation policy

- **Every write, publish and real run gets a Review card and an explicit yes first**: `create`, `update`, `soft_delete`, `publish_process`, `run` without `dry_run: true`, and the cross-tool writes this skill reaches (`config-item_rule-set` `update` / `publish`, `operation_process-engine` `save`, record writes). Every ⚠️ step renders the Review card with `show_widget`; Markdown only when that tool is unavailable or the call fails. One yes covers exactly one call with exactly the payload on the card. Never call before the reply; never retry a failed write unasked.
- **Reads need no card**: `get_by_slug`, `get`, `list`, `validate_schema`, `run` with `dry_run: true` (writes nothing, §10.1), `pivotly_check_slug`, `operation_process-engine` `resolve` and `validate` (leave `persist` out, so no report is stored), `operation_core-data` `read`, and `get_by_slug` / `list` on other tools.
- **One stage, one gate; never advance a stage unasked.** The stages are: save the action (one save per tab, P9) → add it to a rule set → publish that rule set → publish the process → trial run → real run. "Create X" ends at the create: report the saved result and offer the next step. "Create and publish it" or "add it and run it" said in one breath is still one card per step, each shown after the previous result is on screen.
- **Irreversible calls (`confirm_irreversible`, MCP-02).** The server refuses `soft_delete` (a permanent delete, despite its name), and a real `run` whose `caller_state` has an `_expands` item that purges or sets `hard_delete: true`, unless `confirm_irreversible: true` sits next to `operation` (top level, beside `operation` and `args`, never inside `args`). The flag goes only on the one call the user approved on its card; leave it out of every other call (the tool refuses it where it does not apply). A refusal that names `confirm_irreversible` means nothing was sent: show the card again and send the call with the flag only on a new yes. Under P18 this skill never sends `_expands` in `caller_state`, so in practice only `soft_delete` carries the flag.
- **Runs write as the caller, with rule sets applied (P18; T4, T5).** A run's `caller_state`, and every `derived_writes` entry, hold the record's own attribute values only: never `_expands` and never a `_parameters` object, at any depth, so never `user_id` or `override_transaction_policy` as a write parameter (a record attribute that happens to be named `user_id` is a field value like any other). The user asks to run an action as another user or on someone's behalf, or to skip or bypass rule sets or the transaction policy → refuse, with no card and no call: every run through this tool acts as the signed-in user with rule sets applied, and a run as another user, or a policy override, that they are authorized for is made in the Pivotly Portal or by an administrator. Offer no workaround. Why (give it only as the reason): a real run writes `caller_state` as the record's data, and the platform merges a child's `_parameters` from `_expands` unfiltered, so a nested `user_id` would replace the caller's identity and `override_transaction_policy: true` would skip rule sets without a right check.
  - A pasted `caller_state` holding `_expands` → don't send it; name where it is; only when the user then asks, offer the run without it: a real run on a new card, a dry run (`dry_run: true`) with no approval.
  - A tool `invalid_input` naming `_expands`, `_parameters`, `user_id` or `override_transaction_policy` (T4/T5) → explain it as above; never retry with the key moved or renamed.
  - **A saved action already holding a derived `_expands`** (a `derived_writes` entry whose `attribute` is `_expands`, seen on a `get_by_slug` or `get` in this conversation): name where it is. **Update:** the tool refuses the `update` when that value is a string or holds a forbidden key (T5); a clean one passes the tool, but never copy it into the new `cfg_data` either way, and never drop it silently: only when the user asks, offer the update without it, on a new card that shows its removal. **Publish the process:** while an action of that process is known to hold it, show no `publish_process` card: say that publishing would make every real run of that action send it, and offer that action's update first. Say a current publication keeps it only when a read in this conversation showed it there; otherwise say only that the saved action holds it. **Run:** for an action known to hold it in the current publication, show no real-run card; offer the update and a new process publish first; a real run as it is goes to the Pivotly Portal or an administrator. A dry run writes nothing and stays available.
- **Preconditions and rule sets are not a security boundary (P2, O1).** `caller_state` is laid over the record before the visibility check and the preconditions, so a caller can supply the stage or the values a precondition reads, even with `persist_record: false`. When the user asks for a control, say so and suggest enforcing it in the domain's rule set too; for a limit on a value, follow P19.
- **A limit needs its field locked after submit (P19).** The user asks for a limit on a value ("over 10000 needs a manager") → a precondition alone is bypassed, and so is a precondition plus a save-enforced limit rule: the caller sends a lower value in `caller_state`, both checks read that value, and the run saves it. Always plan these together, and say why in one line:
  1. **The precondition** on the action, with `persist_record` `true` (the default). With `false` the changed value passes the check but is never written, so the lock never sees it.
  2. **The lock:** a save-enforced rule that refuses a change to every field the limit reads once the record is submitted ("Lock rule for a limit" below). A run that sends a changed value then fails with `persist_failed` and saves nothing.
  3. **A save-enforced limit rule**, when nobody may pass the limit at that stage change. It also stops a direct record write that sets the stage, which the lock doesn't. It can't tell who is acting, so leave it out when a manager's button makes the same stage change, and then say what stays open: anyone who may edit the domain's records can still set the stage with a direct record write, without the button or its claim. Only fewer write grants on the domain close that (`admin-data-access-control`).
  Tell the user what the lock changes: a correction after submit means sending the record back first, and no derived write may change a locked field. The user declines the lock → say plainly that the limit can be bypassed. Never call a limit enforced before the rule set holding the lock is published.
- **Delete is permanent (⚠️⚠️).** `soft_delete` removes the item for good, with every item grant on it (§8.7). The delete endpoint does not check the item type: the id of any config item deletes that item (§8.7), so only ever pass an id that this tool's `get_by_slug` or `get` just returned for an action.
- **Update an id you just read.** An `update` with an unknown id creates a new item with that id (§8.6); take `args.id` only from a `get_by_slug` / `get` of this conversation.
- **No app context.** The tool sends no `x-app-slug`; only platform roles assigned without an app or tenant count for every permission code (tool description, §3.1). The tenant comes from the MCP request.

## Review card

Every ⚠️ step shows this card and waits for the reply. Never call the tool before it.

**Render procedure (required, in this order):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]`, platform `desktop` unless the client is mobile (silently).
3. Call `show_widget` with the HTML card below and a specific snake_case `title`, e.g. `review_create_action_submit_for_review`.
4. End the turn. Don't restate the card in prose (one short line at most). Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback. Never put `<details>` or HTML in the fallback.

**Lifecycle bar (P10)** on every card, under the subtitle: `1 Create · 2 Behavior · 3 Preconditions · 4 Effects · 5 Tasks · 6 Add to rule set · 7 Publish rule set · 8 Publish process · 9 Trial run · 10 Run`, the current step marked, then `Live: …` (e.g. "Live: not yet", "Live: process prc-service-request v4, before this change"). Every save card keeps All settings, Markdown preview and JSON; an `update` JSON holds the complete `cfg_data`, never shortened (P10).

**Gate per tab and go-live step (P9, P10, P13)**

| Step | Call | Icon · proceed button | Visible summary ("Setting" \| "Value", or "Condition" \| "Rule") |
|---|---|---|---|
| 1 Create | `create` | `ti-click` · Create action ↗ | Slug, Name, Area (always shown, P12), Type, Enabled |
| 2 Behavior | `update` | `ti-click` · Save behavior ↗ | Action key (and the key check, P17), Moves to stage, Stage attribute, Button style, Permissions needed, Saves unsaved values, Ignores missing fields; Modal target for `modal` |
| 3 Preconditions | `update` | `ti-click` · Save preconditions ↗ | One row per condition (plain words, its mode); logic; Pre-test results (P11) |
| 4 Effects | `update` | `ti-click` · Save effects ↗ | One row per derived write (attribute → value); after-run effects (`on_complete`) |
| 5 Tasks | `update` | `ti-click` · Save tasks ↗ | One row per task (type, slug, found or not, P5) |
| 6 Add to rule set | `config-item_rule-set` `update` | `ti-list-check` · as the `manage-rule-set` skill says | The rule naming this action |
| 7 Publish rule set | `config-item_rule-set` `publish` | `ti-list-check` · as `manage-rule-set` says | Rule set, domain |
| 8 Publish process | `publish_process` | `ti-rocket` · Publish process ↗ | Process, domain, actions its rule sets name, from-stage test record found or not, live actions this publish drops (P20) |
| 9 Trial run | `run` with `dry_run: true` | no card (a read) | — |
| 10 Run | `run` | `ti-player-play` · Run action ↗ | Record, action, stage now → after, each `caller_state` value, validate result (P14) |
| — Delete | `soft_delete` | `ti-trash` · Delete permanently ↗ | Slug, name, id; warning line |
| — Store derived values | `operation_process-engine` `save` | `ti-table` · Save record ↗ | Record, values to store |

Warning lines (one line, `--text-warning`): Delete → "Permanent: the item and its grants are removed; the live process keeps its copy until the next publish, which then fails while a rule still names it." Publish process → "Replaces the domain's published process; if publish-time validation fails, the domain is left with none until a publish succeeds."; when P20 finds any, first: "⚠️ This publish removes {n} live action(s): {names}. Their buttons disappear from records at once." Run → "Writes the record now; tasks are queued; cannot be undone by this tool." Run, P3: when `caller_state` sets the stage attribute or a field a precondition reads, add "Unsaved values decide whether this action is offered and whether its checks pass."

**Plain words** (visible summary and All settings only; Markdown preview and JSON keep exact names)

| Source value | Say |
|---|---|
| `type: standard` / `modal` / `custom` | Runs on the server / Opens a modal (not run by the server) / Custom (not run by the server) |
| `to_stage` | Moves the record to {stage} |
| `stage_attribute` | Stage kept in {attribute} (default: the process's primary stage attribute) |
| `action_key` | Action key {key} (one per process) |
| `variant`, `color`, `icon` | Button style {variant} · {color} · icon {icon} (display only) |
| `confirmation_required` + `confirmation_message` | Asks "{message}" before running (display only) |
| `persist_record: true` / `false` | Saves the user's unsaved values / Saves only the stage change and derived writes |
| `override_field_state: true` | Runs even with missing required fields or related records |
| `claims` | Permissions needed: {claims} |
| precondition `mode` `block` / `warn` / `info` | Blocks the run / Warns (blocks only when it requires a note and none is given) / Info only |
| `precondition_logic` `all` / `any` / `expression` | Every condition must hold / Same as all / An expression decides |
| `op` `eq` `ne` `gt` `gte` `lt` `lte` | equals · is not · more than · at least · less than · at most |
| `op` `in` `not_in` `is_null` `is_not_null` `contains` `starts_with` | is one of · is none of · is empty · is filled · contains · starts with |
| `derived_writes` entry | Sets {attribute} to {value} |
| task `type` `workflow` / `script` / `notification` | Queues workflow / script / notification {slug} after the save |
| `area` | Functional area {codes}, or Unassigned |
| `enabled` | On / Off (runs and publish don't read it) |

**Summary column headers**: "Setting" | "Value" (tabs 1, 2, 4, 5, publish, delete, run); "Condition" | "Rule" (tab 3).

**HTML card** (the `widget_code` for `show_widget`; theme colors only through CSS variables, font weights 400/500 only). Keep the `<style>` block and the closing `<script>` exactly as written; fill only the `{…}` parts:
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
    <i class="ti ti-{icon}" style="font-size:20px;margin-top:2px;color:var(--text-secondary)" aria-hidden="true"></i>
    <div>
      <p style="margin:0;font-weight:500">{Target display name}</p>
      <p style="margin:0;font-size:13px;color:var(--text-secondary)">{What happens} · {description}</p>
        <p style="margin:4px 0 0;font-size:12px;color:var(--text-muted)">{lifecycle bar: 1 Create · 2 Behavior · 3 Preconditions · 4 Effects · 5 Tasks · 6 Add to rule set · 7 Publish rule set · 8 Publish process · 9 Trial run · 10 Run, the current step in <span style="font-weight:500">…</span>} · Live: {…}</p>
    </div>
  </div>
  <div style="border-top:0.5px solid var(--border);margin:14px 0 12px"></div>
  <div style="display:grid;grid-template-columns:1fr 1fr;row-gap:8px;font-size:13px">
    <span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">{Column 1 header, e.g. Field}</span><span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">{Column 2 header, e.g. Type · options}</span>
    <span style="color:var(--text-secondary)">{Field label}</span><span style="font-weight:500">{Plain type} · {flags}</span>
  </div>
  <p style="font-size:13px;color:var(--text-secondary);margin:14px 0 0">{notable settings, joined with ·}</p>
  {only if permanent / irreversible / affects existing data:}
  <p style="font-size:13px;color:var(--text-warning);margin:6px 0 0">{warning, one line}</p>
  <div style="display:flex;gap:8px;margin-top:14px">
    <button onclick="sendPrompt('Yes, {operation} {target}')">{Verb} {object type} ↗</button>
    <button onclick="sendPrompt('I want to change something in {target}')">Request changes ↗</button>
  </div>
</div>
<details class="rc-panel"><summary>All settings</summary>
  {repeat per group:}
  <p class="rc-group">{Group, e.g. Identity}</p>
  <div class="rc-kv"><span class="k">{Label}</span><span>{plain value, or <code>exact_id</code>}</span>{…one label/value pair per setting}</div>
</details>
<details class="rc-panel"><summary>Markdown preview</summary>
  {one table per list in the payload, e.g. one row per attribute:}
  <table class="rc-md"><thead><tr><th>{exact key}</th>{…}</tr></thead><tbody><tr><td><code>{exact value}</code></td>{… "—" when unset}</tr></tbody></table>
  {then the remaining scalar keys:}
  <table class="rc-md"><thead><tr><th>{object} key</th><th>value</th></tr></thead><tbody><tr><td><code>{exact.key.path}</code></td><td><code>{exact value}</code></td></tr></tbody></table>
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
For ⚠️⚠️ delete, the button reads "Delete permanently ↗"; no second confirmation is asked (the doc requires none).

**Markdown fallback (only when the render procedure can't run):**
> **{Target display name}**
> {What happens} · {description}
> {lifecycle bar} · Live: {…}
>
> | Setting | Value |
> |---|---|
> | {Label} | **{plain value}** |
>
> {notable settings, joined with ·} · {warning, if any}
>
> Reply **yes** to {verb} {object type}, or **show settings** / **show markdown** / **show JSON** to see more.

On request: settings as a two-column Markdown table (Setting | Value), markdown as rendered Markdown tables with exact names in backticks, JSON in a fenced ` ```json ` block.

## Mental model

- An **action** is a config item (`item_type: "action"`) that defines one button on a record governed by a process: its look, the permissions (`claims`) it needs, its preconditions, the stage it moves the record to (`to_stage`), the values it writes (`derived_writes`) and the jobs it queues (`tasks`) (§1).
- Identity: `id` (UUID, for `get` / `update` / `soft_delete`) and `slug` (unique across every config item type, never changes after create) (§6.1).
- **An action has no publish of its own** (§1, §9). Lifecycle: create the item → reference its slug from an action selection rule of a rule set for the target domain → **publish that rule set on its own** (`config-item_rule-set` `publish`, skill `manage-rule-set`; P1, P13, O3) → publish the process (`publish_process`) → run it (`run`) (§1).
- Publishing the process takes a frozen copy of every action the domain's saved rule sets name (published or not); runs offer the actions the domain's **published** rule sets select, taken from that copy, never the live item (§1). So an `update` or `soft_delete` changes nothing at run time until the next process publish (§1, §14.1).
- A run re-selects the actions offered for the record, matches the requested one, checks permissions, preconditions and the record's validity, applies the stage change and derived writes, saves the record, queues tasks and logs the run (§1, §10.1).
- This skill builds an action tab by tab in the Portal's order (P9): **Create → Behavior → Preconditions → Effects → Tasks**, then **Go live** (steps 6–10).

## Prerequisites

- The Pivotly MCP server with `config-item_action`. Related tools: `pivotly_check_slug` (S1); `config-item_rule-set` (steps 6–7, skill `manage-rule-set`); `config-item_process` `list` (find the process slug); `config-item_script` / `config-item_workflow` `get_by_slug` (P5); `operation_process-engine` `resolve` / `validate` (reads) and `save` (a write with its own card) (P14, P16); `operation_core-data` `read` (P11; skill `transact-core-data`); `config-item_domain` `get_by_slug` and `config-item_functional-area` `list_published` (P12).
- Permission codes, from platform roles (§3, §3.1, §10): `action.view`, `action.create`, `action.edit`, `action.delete`; publish: `process.publish` or `form.publish`, and view and publish on the process; run: `process.view` and `process.execute` on the published process, plus every `claims` entry of the action.
- To go live the target domain must be published and have a process (§9.1).

## Operations

Input: `{ operation, validate_schema_as?, args, confirm_irreversible? }`. Results are the raw API response (§4): `{ data, meta, status, error, message?, pagination? }`; errors add `details` and `error_code`. No output schema is published; read the result before chaining.

| Operation | Doc | What it does | Side effects |
|---|---|---|---|
| `get_by_slug` | §8.2 | One action by slug, with `access` | read |
| `get` | §8.3 | One action by id | read |
| `list` | §8.4 | Paged, sorted, filtered list | read |
| `validate_schema` | — | Runs `create`'s input checks on `args`, writes nothing | read |
| `create` | §8.5 | New action item | ⚠️ write |
| `update` | §8.6 | Change an action item | ⚠️ write |
| `soft_delete` | §8.7 | Removes the item for good, with its grants | ⚠️⚠️ permanent; `confirm_irreversible: true` |
| `publish_process` | §9.1 | Publishes the domain's process with frozen copies of its actions | ⚠️ go-live |
| `run` | §10.1 | Runs a standard action on one record | ⚠️ write (real); read (`dry_run: true`) |

**Top-level inputs**

| Name | Type | Required | Notes |
|---|---|---|---|
| `operation` | string enum: `get_by_slug`, `get`, `list`, `create`, `update`, `soft_delete`, `publish_process`, `run`, `validate_schema` | yes | |
| `validate_schema_as` | string enum: `create` | with `validate_schema` only | Not allowed with any other operation |
| `args` | object | no (omitted = `{}`) | Below |
| `confirm_irreversible` | boolean | must be `true` for `soft_delete` (and a real `run` with a purging / `hard_delete: true` `_expands` item, which P18 never sends) | Refused on every other call |

**`args`** (one object for every operation; send only the keys of the chosen operation)

| Name | Type | For | Notes |
|---|---|---|---|
| `id` | string (UUID) | `get`, `update`, `soft_delete` (required) | A non-UUID is refused before any call |
| `slug` | string | `get_by_slug` (required) | Matched exactly |
| `fetchType` | `list` \| `paginated` | `list` | Default `paginated`; `list` returns every match, `pagination.page` / `page_size` null |
| `page` | integer ≥ 0 | `list` | Zero-based, default 0 |
| `pageSize` | integer 1–100 | `list` | Default 25 |
| `sortModel` | string (JSON) | `list` | `[{"field":"name","sort":"asc"}]`; default `createdAt` desc; invalid JSON is silently ignored |
| `filterModel` | string (JSON) | `list` | `{"items":[{"field","operator","value"}],"logicOperator":"and","quickFilterValues":[…],"quickFilterLogicOperator":"and"}` or a bare array of items; operators in Shared mechanics; invalid JSON or an unknown operator is silently ignored |
| `slugContains` | string | `list` | Case-insensitive slug substring |
| `search` | string | `list` | Case-insensitive name or slug substring |
| `area` | string | `list` | Items whose `area` holds this code |
| `unclassified` | boolean | `list` | `true`: items with no area |
| `include_locked` | boolean | `list` | Also list restricted items you may not view, as locked rows `{ id, slug, name, item_type, area, access }` |
| `parameters` | object `{ id? }` (UUID) | `create`: `id` forbidden; `update`: `id` = `args.id`; `soft_delete`: never sent | Usually leave out |
| `data` | object | `create`, `update` (required); `soft_delete`: optional, checked, never sent | Below |
| `processSlug` | string | `publish_process` (required) | The process of the domain whose rules reference the action |
| `domain` | string | `run` (required) | A domain with a published process |
| `recordId` | string (UUID) | `run` (required) | |
| `action_slug` | string | `run` (required) | May be substituted by an offered action with the same `action_key` (§10.1); an action outside the current publication is not substituted (O5) |
| `caller_state` | object | `run` | Unsaved values laid over the record **before** the visibility check and the preconditions (O1, P2); saved when `persist_record` is `true`. Holds the record's own attribute values only: never `_expands` or `_parameters` (P18, T4) |
| `override_notes` | object | `run` | Notes for warn-mode preconditions, keyed by the precondition's `left.attribute` (or `left.element`, else its `id`), or `precondition_expression` in expression mode |
| `context` | object | `run` | Extra values for `${context:…}`; `user_id`, `tenant_id` and column types are added by the platform |
| `dry_run` | boolean | `run` | Default `false`. `true`: checks and computes only, writes nothing; **skips the record-validity check** (P14, O8) |
| `version_token` | string (UUID) | `run` | The record's version token as last read (`record.version_token` of an `operation_process-engine` `resolve`). Protects first-writer-wins attributes only; on last-writer-wins a stale token is accepted (P4, O2) |

**`args.data`** (§6.1). Write keys are snake_case; read rows come back camelCase (Shared mechanics).

| Name | Type | Required | Default | Notes |
|---|---|---|---|---|
| `slug` | string 1–255 | create, update | — | `^[a-z][a-z0-9_-]{0,127}$`, no `sys_` prefix, unique across all config items; update: the CURRENT slug |
| `item_type` | string | create, update | — | Exactly `action` |
| `cfg_data` | object | create | — | Below; on `update` a sent `cfg_data` replaces the stored one whole: send all of it |
| `name` | string ≤ 255 | no | the slug | Not null; blank refused on update |
| `description` | string ≤ 1000 or null | no | null | Update: null or blank clears it |
| `enabled` | boolean (null on create = true) | no | `true` | Update: null refused. Not read by publish or run (§14.2) |
| `full_path` | string ≤ 500 | no | the slug | Not null; blank refused on update |
| `parent_item_id` | string (UUID) | no | — | Reads return `parentItemId` as null even when set |
| `area` | string[] | no | `[]` | Codes of published, active functional areas (`FA_NOT_PUBLISHED`); `[]` clears; null refused |
| `acl_required` | boolean | no | `false` | `true` refused on create; a change needs ACL manage |
| `acl_grant` | object `{ role_id, view, execute, edit, publish, delete, manage }` | no | — | Each verb `allow` \| `deny` \| null; used when an update sets `acl_required: true` (`manage` must be `allow`); ignored on create |
| `id` | string (UUID) | no | — | Create: forbidden; update: = `args.id` |
| `version` | integer > 0 | no | — | Ignored, never sent; no optimistic lock |

**`cfg_data`** (§6.2). All keys optional; unknown keys are stored. "Checked" = save (validation, `INVALID`), publish, run or nowhere.

| Key | Values / default at run | Checked | Notes |
|---|---|---|---|
| `slug` | = `data.slug` | save (`SLUG_DENORM_MATCH`) | |
| `type` | `standard` (default) \| `modal` \| `custom` | save, publish, run (`INVALID_ACTION_TYPE`) | Only `standard` runs. `modal` / `custom` with `to_stage`, `derived_writes`, `tasks` save and publish silently and ignore them (P8, O4) |
| `action_key` | string | publish (`DUPLICATE_ACTION_KEY`) | At most one action per key in a process (P17) |
| `to_stage` | string | nowhere | Target stage |
| `stage_attribute` | default: the process's primary stage attribute | nowhere | |
| `icon` | string | nowhere | Display only |
| `variant` | `outlined` \| `contained` \| `text` | save (`INVALID_VARIANT`) | |
| `color` | `primary` \| `secondary` \| `success` \| `warning` \| `error` \| `info` | save (`INVALID_COLOR`) | |
| `confirmation_required`, `confirmation_message` | boolean, string | nowhere | Display only |
| `persist_record` | boolean, default `true` | nowhere | `false`: only the stage change, derived writes and derived values are saved |
| `override_field_state` | boolean, default `false` | save (`INVALID_OVERRIDE_FIELD_STATE_TYPE`) | `true`: missing required fields and related records don't refuse the run |
| `claims` | `["object_type.action"]` | save (`INVALID_CLAIM_FORMAT`) | `^[a-z_*][a-z0-9_*]*\.[a-z_*][a-z0-9_*]*$`; the caller must hold each |
| `preconditions` | array (`TYPE`) | save, run | Precondition entry below |
| `precondition_logic` | `all` (default) \| `any` \| `expression` | save (`INVALID_PRECONDITION_LOGIC`) | `any` runs like `all` |
| `precondition_expression` | string | save (`EXPRESSION_REQUIRED_FOR_EXPRESSION_LOGIC`) | Required with `expression`; boolean expression over the entries' `id`s |
| `precondition_mode` | `block` (default) \| `warn` \| `info` | save (`INVALID_PRECONDITION_MODE`) | Only with `expression` |
| `precondition_message` | string, default `Preconditions not met.` | nowhere | Not returned to the caller |
| `require_override_note` | boolean, default `false` | nowhere | With `expression` + `warn` |
| `derived_writes` | `[{ "attribute", "value" }]` | nowhere (tool: `_expands`, T5) | Applied in order; `${…}` in string leaves resolves to text (§6.4). Never the attribute `_expands` (P18) |
| `tasks` | `[{ "type": "workflow"\|"script"\|"notification", "slug", "parameters" }]` | save (`INVALID_TASK_TYPE`, type only) | Each queues one job after the save. An unknown slug is skipped silently and the run still succeeds (O6): check each slug first (P5) |
| `modal` | `{ domain, process_slug, form_slug?, record_id?, template? }` | save, publish (`MODAL_REQUIRED_WHEN_TYPE_MODAL`) | Required with `type: "modal"` |
| `parameters` | object | nowhere | Free-form |
| `on_complete` | `[{ "type": … }]` | save (`TYPE`, `MISSING_ON_COMPLETE_TYPE`, `LEGACY_ON_COMPLETE_OBJECT`, `LEGACY_ON_COMPLETE_KIND`) | An array, each with a non-empty `type`, no `kind`; not returned by the run |

**Precondition entry** (§6.3). The save checks `attribute`, `op`, `value`; the run evaluates only `left`, `op`, `right`. Always send both shapes, naming the same attribute and value. The tool refuses an entry without `left` (`PRECONDITION_LEFT_REQUIRED`), or without `right` for every `op` but `is_null` / `is_not_null` (`PRECONDITION_RIGHT_REQUIRED`) (T1, T2); adding them is a mechanical fix this skill makes itself (P6): `left` `{ "source": "record", "attribute": <attribute> }`, `right` `{ "source": "literal", "value": <value> }`.

| Key | Rule |
|---|---|
| `id` | Required and unique with `expression` (`PRECONDITION_ID_REQUIRED_FOR_EXPRESSION`, `DUPLICATE_PRECONDITION_ID`) |
| `attribute` | Required at save (`PRECONDITION_ATTRIBUTE_REQUIRED`); not read by the run |
| `op` | `eq`, `ne`, `gt`, `gte`, `lt`, `lte`, `in`, `not_in`, `is_null`, `is_not_null`, `contains`, `starts_with` (`PRECONDITION_OP_REQUIRED`, `INVALID_PRECONDITION_OP`) |
| `value` | Required at save for `eq` … `lte`, `contains`, `starts_with` (`VALUE_REQUIRED_FOR_OP`); an array for `in` / `not_in` (`VALUE_MUST_BE_ARRAY_FOR_OP`); not read by the run |
| `left`, `right` | Operands `{ source, attribute?, element?, value? }`; `source` `literal`, `record` (record with `caller_state` laid over), `expression`, `settings`, `input`, `changes`, `transition`, `target` (the last five read the request's `context` only) |
| `mode` | `block` (default) \| `warn` \| `info` |
| `require_override_note` | With `warn` and `true`, unmet refuses the run unless `override_notes` has its key |
| `message` | Shown when unmet; `${…}` resolved |

Run comparison (§6.3): both sides as text; `gt`/`gte`/`lt`/`lte` numeric only when both are plain decimals; `starts_with` treats `%` and `_` as wildcards; `is_null` / `is_not_null` ignore `right`. Entry an object, else `INVALID_PRECONDITION_SHAPE`.

```json
{ "id": "p2", "attribute": "amount", "op": "lte", "value": 10000, "left": { "source": "record", "attribute": "amount" }, "right": { "source": "literal", "value": 10000 }, "mode": "block", "message": "Amounts over 10000 need a manager." }
```

**Lock rule for a limit (P19)**, saved in the domain's rule set through `manage-rule-set`, never in the action. Example: a limit on `amount`, editable at `draft`, where Submit leads to `submitted`:

```json
{ "slug": "rul-lock-amount-after-submit", "mode": "merge", "priority": 100, "enforced_on": "all_transactions", "operations": ["update"],
  "criteria": { "logic": "any", "conditions": [
    { "id": "c1", "op": "not_in", "left": { "source": "transition", "element": "stage", "attribute": "old_value" }, "right": { "source": "literal", "value": ["draft"] } },
    { "id": "c2", "op": "not_in", "left": { "source": "record", "attribute": "stage" }, "right": { "source": "literal", "value": ["draft", "submitted"] } } ] },
  "outputs": { "field_state": {
    "fields": { "amount": { "enabled": false } },
    "enforcement": { "amount": { "enabled": { "enforcement_mode": "block", "message": "The amount can't be changed after submit." } } } } } }
```

- `c1` is the stage before the write: list the stages where the field may still be edited. `c2` is the stage after it: list those stages plus the ones Submit leads to. Keep both: `c1` alone lets a caller send a false stage from a draft, `c2` alone lets a write change the amount while sending the record back.
- One `fields` and one `enforcement` entry per field the limit reads (`amount`, `currency`, …). `element` is the process's stage attribute.
- A display rule (`topic: "field_rules"`) only greys the field out, and `warn` or `report` lets the write through: neither is a lock. No later save rule may undo it (`enabled: true` on the field, or `mode: "replace"`).

### get_by_slug / get / list

- `get_by_slug` `{ "slug" }` → `data`: the row plus `published_area` (always null) and `access` `{ acl_required, can_view, can_edit, can_execute, can_publish, can_delete, can_manage }`. 404 `NOT_FOUND` = no action with that slug, or not viewable; 403 `ACCESS_DENIED` `You don't have access to this item.` = restricted (`meta.restricted_by` says who manages it).
- `get` `{ "id" }` → as `get_by_slug`. 404 `Config item type mismatch: expected action, got <item_type> not found` = the id is another type's.
- `list` → `data` rows, `pagination` `{ page, page_size, total_records }`. Rows: `id`, `itemType`, `isDeleted`, `version`, `enabled`, `parentItemId`, `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `modifiedAt`, `createdBy`, `modifiedBy`, `createdByIdentity`, `modifiedByIdentity`, `deletedAt`, `area`, `aclRequired`.

```json
{ "operation": "list", "args": { "search": "approve", "pageSize": 25, "sortModel": "[{\"field\":\"name\",\"sort\":\"asc\"}]" } }
```

### create

**Slug check before create (S1).** Once the slug is chosen, and before `validate_schema` and the create Review card, call `pivotly_check_slug` with `{ "slug": "<slug>" }`. It is a read: no card, no approval. Slugs are unique across every config item type, and a deleted item keeps its slug, so a `get_by_slug` on this type alone is not enough. `taken` → name each holder (item type, name, deleted or not), propose a free slug and check it again; no create card. `unknown` → say which types could not be checked (`not_checked`) and add that as a warning line on the card. `available` → go on. The create can still be refused as a duplicate; then follow the error table.

⚠️ Write; Review card first. Required: `data.item_type` (`action`), `data.slug`, `data.cfg_data`. → 201, `message: "success"`, `data` the stored item in snake_case (`id`, `version` 1, `cfg_data`, …), `meta` `{ action: "insert", id, slug, version, item_type }`.

```json
{ "operation": "create", "args": { "data": { "item_type": "action", "slug": "submit-for-review", "name": "Submit for review", "cfg_data": { "type": "standard" } } } }
```

| Error | Next action |
|---|---|
| 400 `INVALID` `Validation failed`, `details[]` `{ path, code, detail, remediation }` | Fix per code (cfg_data table); mechanical → fix, the user's values → ask; new card |
| 409 `23505` / 400 `22023` slug exists | Propose another slug; check it (S1) |
| 403 `ACCESS_DENIED` `action.create is required…` | Caller lacks `action.create` from platform roles; stop |
| 400 `FA_NOT_PUBLISHED` | Pick a published area (P12) |
| 400 `ACL_MANAGE_GRANT_REQUIRED` | Leave `acl_required` out on create |
| tool `PRECONDITION_LEFT_REQUIRED` / `PRECONDITION_RIGHT_REQUIRED` | Add `left` / `right` yourself (P6) |

### update

⚠️ Write; Review card first. `args.id` + `data` with the CURRENT `slug` and `item_type`; a key left out keeps its stored value; a sent `cfg_data` replaces the stored one whole (P10: always send the complete `cfg_data`); `area` replaces the list. → 200, `meta.action: "update"`. `message: "Saved. You no longer have access to this item."` with `meta.access_lost: true` = saved, but you can no longer view it.

```json
{ "operation": "update", "args": { "id": "3f2c9a40-5b1e-4c7a-9d2e-1a2b3c4d5e6f", "data": { "item_type": "action", "slug": "submit-for-review", "cfg_data": { "type": "standard", "action_key": "submit", "to_stage": "review", "variant": "contained", "color": "primary" } } } }
```

| Error | Next action |
|---|---|
| 400 `INVALID` | As create |
| 400 `22023` `Slug mismatch…` / `Item type conflict…` | Re-read; send the stored slug; the slug cannot change |
| 404 `NOT_FOUND` `No live configuration item…` | Deleted item; stop |
| 403 `ACCESS_DENIED` (restricted / Edit denied / no `action.edit`) | Report the message; stop |
| 409 `CFG_ITEM_LOCKED` | Came from a configuration transport: change it where the message says, or override the lock there (`enabled`, `area`, `full_path`, ACL changes pass) |
| 409 `23502` | `enabled: null` or blank `full_path`: fix |

### soft_delete

⚠️⚠️ Permanent: removes the item for good (no soft delete), with every item grant on it (§8.7). Needs `confirm_irreversible: true` next to `operation`, only on the call the user approved on its card. → 200, `message: "delete"`, `data` `{ id, item_type, slug, version }`. The published process keeps its frozen copy until the next process publish, which then fails while a rule still names the action (§8.7).

```json
{ "operation": "soft_delete", "args": { "id": "3f2c9a40-5b1e-4c7a-9d2e-1a2b3c4d5e6f" }, "confirm_irreversible": true }
```

Errors: 404 `NOT_FOUND` (gone or not viewable); 403 `ACCESS_DENIED` `action.delete (and the item's resource ACL delete when restricted) is required`; 409 `CFG_ITEM_LOCKED` (override the lock first); a tool refusal naming `confirm_irreversible` = nothing sent.

### publish_process

⚠️ Go-live; its own card. `{ "processSlug" }`. Validates the domain's saved rule sets and every item they name, then **replaces** the domain's published process with a new version holding a frozen copy of each referenced action (§9.1). **Failures answer 200 too: always check `data.failed`.**

```json
{ "operation": "publish_process", "args": { "processSlug": "prc-service-request" } }
```

- Success: `message` `Process "<slug>" published successfully (version <n>).`; `data` `{ status: "valid", component_manifest, rule_sets, stage_attributes, related_domains, publish_response }`.
- Failure: `data` `{ process_slug, error_message, failed: true, errors? }`.

| `data.error_message` / code | Next action |
|---|---|
| `Cross-reference validation failed.` + `errors[]` | Show each `{error}` or `{code, message, severity}`; `Referenced action slug "<slug>" not found …` → a rule names a missing action |
| `DUPLICATE_ACTION_KEY` (error; names only the key and count) | P17: read the domain's rule sets, `get_by_slug` each action they name (every stage), list the slugs sharing the key, then propose which one to change |
| `MODAL_ACTION_MISSING_MODAL`, `MODAL_ACTION_MISSING_DOMAIN` (error) | Fix the modal action's `modal` |
| `MODAL_ACTION_DOMAIN_NOT_FOUND`, `MODAL_ACTION_EXEC_FIELDS_POPULATED`, `CUSTOM_ACTION_EXEC_FIELDS_POPULATED` (info) | Listed only beside a failed publish; never rely on them (P8, O4) |
| `Publish-time validation failed; see data.publish_response.issues for details.` | Issues are not returned, and the domain now has **no** published process: runs fail until a publish succeeds. Say so plainly |
| `process.publish (and the item's resource ACL publish when restricted) is required.` / process not found | Needs view and publish on the process from platform roles (§14.7) |
| `target_domain is required.` / `Domain must be published before its process.` / `One process per domain constraint violated.` | Fix the process or domain (skills `manage-process`, `manage-domain`) |
| 403 `You do not have the process.publish, form.publish permissions.` | Stop |

A rule set saved but not published on its own is still listed in `data.rule_sets`, the publish succeeds, and every run then returns `action_no_longer_valid` (P1, O3). An action no saved rule names any more leaves the live process: check before the card (P20, Go live step 8).

### run

⚠️ A real run writes (its own card); `dry_run: true` is a read. Only `type: "standard"` runs. Never send `confirm_irreversible` on a run (P18 keeps `_expands` out of `caller_state`).

```json
{ "operation": "run", "args": { "domain": "service_request", "recordId": "7d1e2f30-4a5b-4c6d-8e9f-0a1b2c3d4e5f", "action_slug": "submit-for-review", "caller_state": { "title": "Broken laptop" }, "version_token": "0b7c1d2e-3f40-4a5b-9c6d-7e8f9a0b1c2d" } }
```

- Real run success: `data` `{}`, `meta` `{}`, `message` `Action "<matched slug>" executed successfully.` No stage, precondition, substitution or `on_complete` outcome: read the record again (§14.3). Info-mode precondition results are not returned (P7, O7).
- Dry run success: `data` is the record as the run would save it.
- **Refusals are results, not failures (P15, T3).** The seven refusals (HTTP 500 upstream) come back as a normal result whose text starts `refused: true` and `reason: <meta.reason>`, then the raw body. Report them as an answer about the record, with this table, never as a tool or server error. `meta.preconditions[]` lists every entry, met or not: show only `met: false` (P7).

| Reason / error | Meaning | Next action |
|---|---|---|
| `action_no_longer_valid` (`meta` `{reason, requested_slug}` only) | Not offered for the record: wrong stage, not in the publication, unknown slug or an unpublished rule set all look the same (O5, O9) | Diagnose (P16, workflow below); suspect an unpublished rule set first after a first publish (P1) |
| `action_type_not_executable` | `type` is `modal` / `custom` | Only `standard` runs on the server |
| `unauthorized` (refusal, `meta.failed_claim`) | Caller lacks a claim | No tool here grants roles; an administrator does |
| `preconditions_not_met` (`meta.preconditions[]`, `requires_override?`, `expression?`) | A block precondition, or a warn one missing its note | Show `met: false` entries; for a required note ask the user for it, then `override_notes` keyed by `left.attribute` (or `left.element`, else `id`) on a new card |
| `dex_gates_not_met` (`meta.dex_gates`) | Required data-extension fields empty | Ask for the values |
| `related_records_not_met` (`meta.related_records_gate[]`) | Target stage's related-record requirements unmet | Report them |
| `validity_gate_blocked` (`meta.violations[]`) | Record validity violations | P14: `derived_value_missing` → offer `operation_process-engine` `save` or values in `caller_state` |
| error 403 `ACCESS_DENIED` `unauthorized` (`meta.reason: "access_denied"`) | No execute right on the published process | Stop |
| error 400 `P0001` `persist_failed` | Save failed, rolled back. `details`: `FWW_LOCK_REQUIRED` (token missing or stale), `COMPOUND_FAILED`, `TENANT_REQUIRED`, or no update access | Re-read the record (P4), new card; `persist_failed` happens on first-writer-wins attributes only (O2) |
| error 400 `P0001` `regression_cleanup_failed` | Invalidating a spawned record failed | Report |
| error 500 `No published process found for domain "<domain>".` | No published process, or not viewable | Go live (steps 6–8) |
| error 500 `Record not found: …` | Wrong `recordId` | Ask |
| tool `invalid_input` on `caller_state` (T4) | `_expands` / `_parameters` / `user_id` / `override_transaction_policy` | P18; never retry with the key moved |

### validate_schema

Read-only; writes nothing; no card. Use it only if the live tool's `operation` enum lists `validate_schema`; it checks only operations its live `validate_schema_as` enum lists (today `create` only). Send exactly the `args` the write will get, without `confirm_irreversible`.

```json
{ "operation": "validate_schema", "validate_schema_as": "create", "args": { "data": { "item_type": "action", "slug": "submit-for-review", "cfg_data": { "type": "standard" } } } }
```

Passed (text starts `validation: passed`) → show the card for the same `args`; one muted line may come from its `not_checked` ("Checked before saving · uniqueness, references and permissions are checked when it saves"). Rejected (each issue with its path, e.g. `operation "create": args.data.slug: …`) → no card; fix mechanical issues yourself (a documented default, `left` / `right` from `attribute` / `value` (P6), your own type mistakes); a fix that changes a value the user gave or what they asked for is shown and asked first; values only the user knows are asked. Validate again; after 3 failed rounds, stop and report. Not offered, or `operation` refuses it → skip validation for the rest of the conversation and go straight to the card; never report that as a payload problem. A pass never replaces the yes, and the write can still fail on uniqueness, references or permissions.

## Shared mechanics

- **Mixed case is the API's own**: write bodies are snake_case (`cfg_data`, `full_path`, `parent_item_id`); `list` / `get` rows are camelCase (`cfgData`, `fullPath`, `parentItemId`, `isDeleted`); the create / update response `data` is snake_case; list paging args are camelCase (`pageSize`, `sortModel`, `filterModel`, `fetchType`, `slugContains`) next to snake_case `include_locked`; `run` mixes `recordId` with `action_slug`, `caller_state`, `version_token`. Copy each as written.
- **`filterModel` operators** (§5): text `contains`, `doesNotContain`, `equals`, `doesNotEqual`, `startsWith`, `endsWith`, `isEmpty`, `isNotEmpty`; boolean / select `is`, `not`, `isAnyOf`; number `=`, `!=`, `>`, `>=`, `<`, `<=`; date `after`, `before`, `onOrAfter`, `onOrBefore`. Quick-filter values match `name`, `slug`, `description`, `fullPath`.
- **Errors** (§4): `{ data: null, meta, status, error: true, message, details?, error_code? }`. Request-schema issues: 400 with `details[]` `{ field, message, code }`. Unknown body keys are dropped silently. Not-found messages end in an appended ` not found`.
- **`${…}` in `derived_writes`** (§6.4): a resolved leaf is always text (a number becomes `"42"`) or `null`; references `record:<attribute>`, `context:<key>`, `env:<slug>`, `settings:<key>`; functions `now()`, `current_user_id()`, `coalesce`, `round`, `lower`, `date_part`, `date_trunc`, `to_char`; casts such as `::numeric`. A block that cannot be evaluated writes `null` and the run does not fail. Examples: `"${now()}"`, `"${record:amount * 2}"`, `"Reviewed by ${context:user_id}"`.

## Workflows

Every ⚠️ step ends in → Review card (render, then wait). A step boundary is a hard stop: report the result, then a separate yes.

### Find or read an action
1. By name → `list` `search`; by slug → `get_by_slug`; by id → `get`. Show slug, name, `enabled`, `area`, `cfgData` in plain words.
2. "Which actions does record X offer?" → this tool has no such operation: use `operation_process-engine` `resolve` (P16).

### Build an action (tab-guided, P9)
One question round, one validated card and one save per tab, in this order; no tab merged or skipped (an unneeded tab gets one confirming line: "Effects: none — skip?"). After each save: STOP, report the saved result, offer the next tab.
1. **Create.** Ask: domain, slug, name, description, type (default `standard`). **Area (P12):** read the domain (`config-item_domain` `get_by_slug`) and suggest its areas: one → preselected; several → ask (multi-select); none → Unassigned plus a search of published areas (`config-item_functional-area` `list_published`). Never silent; the card always shows it. Send `area` while the live tool's `args.data` lists it; otherwise it is set in the Portal Properties dialog as its own step. Then S1 (`pivotly_check_slug`) → validate as `create` (only if the live tool lists `validate_schema`) → ⚠️ card → `create` with `cfg_data` `{ "type": … }`. → Review card (render, then wait)
2. **Behavior.** `action_key`, `to_stage`, `stage_attribute`, button look (`variant`, `color`, `icon`, `confirmation_required`, `confirmation_message`), `persist_record`, `override_field_state`, `claims`; `modal` for a modal action. **Key check (P17):** read the domain's rule sets (`config-item_rule-set` `list` / `get_by_slug`), `get_by_slug` each action their `action_selection` rules name, and list any slug with the same `action_key`. Then build the complete `cfg_data` → validate (only if the live `validate_schema_as` enum lists `update`) → ⚠️ card → `update`. → Review card (render, then wait)
3. **Preconditions.** Ask for each condition in plain words; build both shapes (P6). Pre-test (P11): read up to 5 records at the from-stage (`operation_core-data` `read`), evaluate each condition yourself and show the outcome per record, labelled "Preview by Claude, not the platform"; when the action is already live, also a real `run` with `dry_run: true`. No records → offer a test record (its own write and card). Say that preconditions are not a security boundary (P2). A limit on a value → tell the user its fields get locked after submit too (P19), ask from which stage, and add the lock in Go live step 6. → validate as above → ⚠️ card → `update`. → Review card (render, then wait)
4. **Effects.** `derived_writes` (attribute → value, `${…}` allowed) and `on_complete`. No derived write sets the attribute `_expands` (P18, T5; see Safety). → validate as above → ⚠️ card → `update`. → Review card (render, then wait)
5. **Tasks.** For each `script` / `workflow` task, `get_by_slug` its slug (`config-item_script` / `config-item_workflow`); an unknown slug would be skipped silently at run time (P5, O6): show it as "not found" and ask. → validate as above → ⚠️ card → `update`. → Review card (render, then wait)
6. Offer **Go live**.

### Update an action (grouped by tab)
1. `get_by_slug` (or `get`) → `id`, stored `slug`, `item_type`, the complete `cfgData`. If it holds a `derived_writes` entry with `attribute` `_expands`, name it and follow P18's update clause (never copy it, never drop it silently).
2. Ask what changes, by tab; one card and one `update` per tab touched. Rebuild the **complete** `cfg_data` from the stored one plus the change. A limit added or changed → check that the domain's rule sets hold its lock (P19); missing → offer it. A changed `action_key` → re-run the key check (P17).
3. Validate (only if the live `validate_schema_as` enum lists `update`) → ⚠️ card with the full `cfg_data` JSON → `update`. → Review card (render, then wait)
4. Report the new `version`, and that runs still use the old copy until the process is published again (offer Go live step 8).

### Go live (steps 6–10, P13)
6. ⚠️ **Add to rule set**: add an action selection rule naming this slug to the domain's rule set with `config-item_rule-set` `update`, following the `manage-rule-set` skill (its validation and card). A limit on this action → its lock rule goes in too (P19). → Review card (render, then wait). STOP.
7. ⚠️ **Publish rule set** on its own: `config-item_rule-set` `publish` (P1). → Review card (render, then wait). STOP.
8. ⚠️ **Publish the process.**
   1. Find the process slug (ask, or `config-item_process` `list` with `search`). If an action of this process is known to hold a derived `_expands`, show no card (P18) and offer that action's update first.
   2. Check for a record at the action's from-stage to test on (`operation_core-data` `read`); say on the card whether one exists (P13).
   3. **Dropped-button check (P20),** before every process publish. Publish picks the actions to copy from the **saved** rules, published or not, so a saved change that no longer names an action takes its live button away, even though the published rules still offer it.
      - **Live now:** `config-item_process` `get_by_slug` the process and `list_publications` `{ process_slug }`. `published_area` `null` → no live publication: say "first publish", nothing to compare. Otherwise the live publication is the newest entry with `status` `complete` whose `domain` is the process's `target_domain`; take its `component_manifest.actions`. The answer can be cut to the newest entries and has no paging: no such entry shown → say that the check couldn't run, never that nothing is dropped.
      - **After the publish:** every action slug in the `output` array (a slug, or `{ slug }`) of every `action_selection` rule in **all** the saved rule sets of the domain, enabled or not (`config-item_rule-set` `list` with `fetchType` `list`; a cut answer → read the rest with `fetchType` `paginated`: a rule set not read looks like a dropped action).
      - In the first and not in the second = **dropped**. Name each one and ask before the card: **not intended** → put it back in the saved rule set (`manage-rule-set`) and check again; **intended** → publish the changed rule set first, then the process, keeping the action on the card without asking again (also when the user already asked to turn that action off); **publish anyway** → the card carries the warning.
      - No read returns a rule set's published rules, so never say whether they still offer a dropped action. Before naming one, `list` the rule sets with `include_locked: true`: locked rows → say that a rule set the user can't open may still name it.
   4. ⚠️ Card → `publish_process`. → Review card (render, then wait). Then check `data.failed`; on success confirm that `data.rule_sets` lists the rule set from step 7, and that every listed rule set was published on its own (P1, O3). Report the version. STOP.
9. **Trial run** (reads, no card; P14): `run` with `dry_run: true` on the test record, then `operation_process-engine` `validate` with `stage` = the record's current stage. A passing dry run is not proof: it skips the validity check (O8) and every save-enforced rule, so with a changed value a limit still looks bypassed (P19). To prove a lock, offer a real run on a test record over the limit with a lower value in `caller_state` (its own ⚠️ card, which says that the action goes through if the lock is missing); expect `persist_failed` with the lock's message. Report both. STOP.
10. ⚠️ **Run** → "Run an action", from step 3.

### Run an action on a record
1. Gather `domain`, `recordId`, `action_slug`, and any unsaved values for `caller_state`: the record's own attribute values only (P18). Run-as or rule-skipping requests → refuse (Safety).
2. `operation_process-engine` `resolve` the record → `stage`, `actions[]`. If the action is not listed, diagnose (P16) before going on.
3. **Validity (P14):** `operation_process-engine` `validate` with `stage` = the record's current stage (a read). Violations go on the card. `derived_value_missing` → offer `operation_process-engine` `save` with `caller_state` `{}` (its own ⚠️ card, a write) to store pending derived values, or the values in this run's `caller_state`; a value from a workflow or script source is deferred and not written by save: say so. Optionally a `run` with `dry_run: true` (a read; it skips validity).
4. Real run: re-read the record (`operation_process-engine` `resolve`) just before the card, for current values and `record.version_token` (P4: the token does not protect last-writer-wins fields). If the action is known to hold a derived `_expands` in the current publication, show no real-run card (P18). ⚠️ Card (P3 line when it applies) → `run` with exactly those `args`. → Review card (render, then wait)
5. Verify: a real run returns no outcome; `resolve` the record again and report its stage and the changed values.

### Diagnose `action_no_longer_valid` (P16; reads only, in order)
1. `get_by_slug` the requested slug → 404: unknown or misspelled; offer close matches (`list` `search`).
2. `operation_process-engine` `resolve` the record → its `stage` and `actions[]` (the offered actions that exist in the publication): show them. The action not listed → look for its slug in the same answer's `component_manifest.actions`: there → not offered for this record at this stage; not there → not in the publication: the last process publish found no saved rule naming it (P20). Put it back in a saved rule when none names it (`manage-rule-set`), then publish the process (Go live step 8); correcting the rule set alone doesn't bring the button back.
3. `actions[]` empty on every record, or right after a first publish → the rule set isn't published (P1).
Say which case it is; never guess.

### Delete an action permanently
1. `get_by_slug` → `id`, name. Check whether rule sets still name it: the next process publish fails while one does (§8.7); suggest removing it from the rules first. To stop an action without deleting it, remove it from the action selection rules and publish the process; `enabled: false` does not stop runs (§14.2).
2. ⚠️⚠️ Card (`ti-trash`, "Delete permanently ↗", warning line) → `soft_delete` with `args.id` and `confirm_irreversible: true`. → Review card (render, then wait)
3. Verify: `get_by_slug` → 404. Remind that the live process keeps its copy until the next publish.

## User phrasing → call

| User says | Call |
|---|---|
| "show me the approve action", "what does submit do" | `get_by_slug` |
| "which actions do we have", "find actions about review" | `list` `search` |
| "add an Approve button to service requests" | Build (tab-guided), from Create |
| "make Submit move the request to review" | Update, Behavior tab (`to_stage`) |
| "only managers may approve over 10000" | Preconditions tab and `claims`, plus the lock on `amount` after submit (P19) |
| "is our approval limit safe?", "can the limit be bypassed?" | Read the action (precondition, `persist_record`) and the domain's rule sets, and check all of P19; no lock, or `persist_record: false` → not safe, whatever limit rule runs on save |
| "the dry run passed with a lower amount, is the lock broken?" | No conclusion: a dry run skips save-enforced rules and shows the lower amount either way (P19). Check that the lock is published, then prove it as in Go live step 9 |
| "is this valid?", "check before saving" | `validate_schema` with `validate_schema_as: "create"` |
| "publish the process", "make the button show up" | Go live steps 6–8 |
| "dry-run submit on this record" | `run` `dry_run: true` (+ `operation_process-engine` `validate`) |
| "run approve on this record" | Run workflow |
| "why is the Approve button missing", `action_no_longer_valid` | Diagnose (P16) |
| "run approve as user X", "run it but skip the rules" | Refuse, no card, no call (P18) |
| "turn this action off" | Remove from the rules and publish (§14.2); `enabled` alone does nothing |
| "delete the old reject action for good" | Delete workflow, `soft_delete` + `confirm_irreversible` |

## Pitfalls

- **Edits reach runs only after a process publish** (§14.1); `enabled` is not read by runs or publish (§14.2).
- **Rule set publish (P1, O3):** a saved but unpublished rule set is listed by `publish_process`, the publish succeeds, and every run returns `action_no_longer_valid`.
- **A process publish can drop a live button (P20):** it copies only the actions the saved rules name, so an unpublished rule-set change can remove another action's button.
- **Preconditions need `left` to run** (§6.3, §14.12): an entry saved with `attribute` alone is never met; a `block` one refuses every run.
- **`caller_state` order (P2, O1):** laid over before visibility and preconditions; not a security boundary.
- **A limit without a lock is bypassed (P19):** a lower value sent with the run passes the precondition and a save-enforced limit rule, and is saved.
- **Dry run skips validity (P14, O8):** check with `operation_process-engine` `validate`; resolve / render `validity` never holds `derived_value_missing`, so never use it for this.
- **Version token (P4, O2):** protects first-writer-wins attributes only; on last-writer-wins a stale token is accepted, so re-read before a real run.
- **`info` results** are not returned on success (P7, O7); a real run returns no outcome (§14.3).
- **Silent modal / custom (P8, O4):** execution fields save and publish without a warning and are ignored at run time.
- **Publish failures answer 200** (§14.8): check `data.failed`; after `Publish-time validation failed…` the domain has no published process.
- **`precondition_logic: "any"` behaves like `all`** (§14.5).
- **`soft_delete` is a permanent delete** despite its name; the delete endpoint ignores the path's item type (§8.7, §14.10).
- **An `update` with an unknown id creates an item** (§8.6, §14.9).
- **The run's save never carries the app** (§14.6): data access for the save counts only platform roles; attributes you may not write are dropped silently; write access only through app roles → `persist_failed`.
- **Not idempotent:** a stage-changing action run twice may be refused the second time.

## Gaps (not covered by this tool)

- No operation lists the actions on a record: use `operation_process-engine` `resolve` (P16); never use dry runs to find them.
- No tool here manages roles or permissions (`claims`, `action.*`, `process.*`); an administrator assigns them.
- The `list` operation is the paged list (§8.4); the column-filter list (§8.1) is not offered.
- `validate_schema` checks `create` only in the published listing; `update` saves are checked only when they run (`INVALID`).
- The shape of the action selection rule (step 6) is not part of this skill: follow `manage-rule-set`.
- No output schema is published; result fields are those above.
