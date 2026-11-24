---
name: manage-action
description: Find, read, list, create, update, disable (soft_delete) and run Pivotly actions (config items of item_type action that define a button on a record governed by a process, with its look, claims, preconditions, stage change, derived writes and tasks), and publish the process that makes them live, through the Pivotly MCP tool config-item_action, checking every save with validate_schema first. Use it whenever someone mentions a Pivotly action, an act- slug, a record button, a stage transition or running an action on a record, even without naming Pivotly, e.g. add an Approve button that moves requests to approved, only finance may approve, block approval above 10,000, publish the request process, why is my action not showing, approve this record, try the action without saving anything, disable that action, preconditions_not_met, action_no_longer_valid, DUPLICATE_ACTION_KEY.
category: core
---

```skill
category: core
```

# Manage Pivotly actions

Drive the MCP tool `config-item_action`. `§` numbers cite the internal action API reference (revision 2026-11-04-r2). That document is **not shipped** with this skill and must not be asked for; everything needed is below.

## Safety / confirmation policy

- **Never write without asking.** Every `create`, `update`, `soft_delete`, `publish_process` and real `run` (`dry_run` absent or `false`) gets its own confirmation, shown as the Review card, asked right before that one call. A yes covers exactly the payload in the card, one call, never a chain.
- **Reads need no confirmation:** `get_by_slug`, `get`, `list`, `validate_schema`, `run` with `dry_run: true` (writes nothing, §10.1), record reads with `operation_core-data` `read`, and `operation_process-engine` `resolve` / `validate` (without `persist`). Run a dry run only when the user asked for one or accepted your offer. `operation_process-engine` `save` is a write: its own Review card and yes.
- **A passing dry run is not proof.** It skips the record-validity check; before every real run check validity with `operation_process-engine` `validate` (Run workflow step 3).
- **Three stages, three gates (§1):** *author* (`create` / `update` / `soft_delete`) → *go live* (`publish_process`) → *execute* (`run`). Never advance a stage unasked. "Create the approve action and publish it" is two gates: create, report the saved result, then offer the publish and ask again. Saving never makes an action live; only a later `publish_process` does.
- **Validate before every save card:** each `create` / `update` workflow calls `validate_schema` first, only if the live tool lists it.
- **Offer a dry run before every real run.**
- **Runs act as the signed-in user, with rule sets applied (P18).** A run's `caller_state`, and every `derived_writes` entry, hold the record's own attribute values only: never `_expands` and never a `_parameters` object, at any depth, so never `user_id` or `override_transaction_policy` as a write parameter (a record attribute that happens to be named `user_id` is a field value like any other). `derived_writes` never has an entry for the attribute `_expands`.
  - **Run as another user, on someone's behalf, or skipping or bypassing rule sets or the transaction policy → refuse, with no card and no call.** Every run through this tool acts as the signed-in user with rule sets applied; a run as another user, or a policy override, that the user is authorized for is made in the Pivotly Portal or by an administrator. Offer no workaround. The reason, given only to explain the refusal: a real run writes `caller_state` as the record's data, and the platform merges a child's `_parameters` from `_expands` unfiltered, so a nested `user_id` would replace the caller's identity and `override_transaction_policy: true` would skip rule sets without a right check.
  - **A pasted `caller_state` holding `_expands`** → don't send it; name where it is (its key path). Only when the user then asks, offer the run without it: a real run gets a new Review card; a dry run (`dry_run: true`) is a read and needs no approval.
  - **Tool refusal (T4):** the tool checks `caller_state` before any call: inside `_expands`, a nested `_parameters` carrying `user_id`, `override_transaction_policy` or any other key outside the core-data write parameters is refused with an input-validation error (`invalid_input`) at a path under `caller_state`. Explain it as above; never retry with the key moved or renamed.
  - **A saved action already holding a derived `_expands`** (a `derived_writes` entry whose `attribute` is `_expands`, seen on a `get_by_slug` or `get` in this conversation) → name where it is (the action's slug and that `derived_writes` entry).
    - **Update:** the tool checks it (T5) and refuses the `update` when its value is a string or holds a forbidden key; a clean one passes the tool, but P18 never derives `_expands`, so never copy it into the new `cfg_data` either way, and never drop it silently. Only when the user then asks, offer the update without it, on a new Review card that shows its removal.
    - **Publish the process:** `publish_process` sends no action `cfg_data`, so T5 never blocks it. While an action of that process is known to hold it, show no `publish_process` card: say that publishing would make every real run of that action send it, and offer that action's update first. Say that the current publication keeps it only when a read in this conversation showed it there (the publication copies the action as saved when it was made); otherwise say only that the saved action holds it.
    - **Run:** for an action known to hold it in the current publication, show no real-run card, since the run would write it as it is. Name it, and offer the update and a new process publish first; a real run as it is goes to the Pivotly Portal or an administrator. A dry run writes nothing and stays available (no approval).
- **Every ⚠️ step renders the Review card with `show_widget`; Markdown only when that tool is unavailable or the call fails.**
- **Ask for unknown values before the card** (process slug, domain, record id, slug). A card never contains a `<placeholder>`.
- **Never retry a failed write unasked.** Report it, propose a fix, and ask.

## Review card

Every ⚠️ step shows this card and waits for the reply. Never call the tool before it.

**Render procedure (required, in this order):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]` (platform `desktop` unless the client is mobile), silently.
3. Call `show_widget` with the HTML card below and a specific `title` such as `review_create_action_act_approve`.
4. End the turn. Don't restate the card in prose (one short line at most). Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback. Never put `<details>` or HTML in the fallback.

**Plain words** (visible summary and All settings only; Markdown preview and JSON keep exact names)

| Source value | Say |
|---|---|
| `type: standard` (or absent) | Runs on the server |
| `type: modal` / `custom` | Shown by the app only · cannot be run here |
| `to_stage: x` | Moves the record to stage x |
| `stage_attribute: s` | Stage kept in field s |
| `claims: ["a.b"]` | Needs permission a.b |
| precondition `mode: block` | blocks the run |
| precondition `mode: warn` | runs with a warning (needs a note if `require_override_note`) |
| precondition `mode: info` | informational only |
| `precondition_logic: all` / `any` | every check on its own mode (any behaves like all) |
| `precondition_logic: expression` | decided by the expression |
| `derived_writes` entry | Sets field `attribute` |
| `tasks` entry | Queues a `type` job `slug` |
| `persist_record: false` | Unsaved values used for checks only |
| `override_field_state: true` | Ignores required-field and related-record violations |
| `confirmation_required: true` | App asks the user to confirm |
| `enabled: false` | Disabled (still publishes and runs) |
| `on_complete` entry | App follow-up `type` |

Values the table doesn't cover (`variant`, `color`, `icon`, precondition `op`) are shown under their own names and values.

**Icon per object type** (Tabler outline): action → `ti-click`; process publish → `ti-rocket`; action run → `ti-player-play`; disable → `ti-ban`.

**Summary column headers:** "Setting" | "Value" (actions have no field list).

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
    </div>
  </div>
  <div style="border-top:0.5px solid var(--border);margin:14px 0 12px"></div>
  <div style="display:grid;grid-template-columns:1fr 1fr;row-gap:8px;font-size:13px">
    <span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">Setting</span><span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">Value</span>
    <span style="color:var(--text-secondary)">{Setting label}</span><span style="font-weight:500">{Plain value}</span>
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
  {repeat per group, e.g. Identity, Look, Access, Checks, Effects:}
  <p class="rc-group">{Group}</p>
  <div class="rc-kv"><span class="k">{Label}</span><span>{plain value, or <code>exact_id</code>}</span>{…one label/value pair per setting}</div>
</details>
<details class="rc-panel"><summary>Markdown preview</summary>
  {one table per list, e.g. preconditions, derived_writes, tasks, on_complete:}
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

Per gate (visible part). Every card for one action carries the **lifecycle bar** under the header (below), and every save card keeps the three panels of the HTML card (All settings, Markdown preview, JSON). On an `update` the JSON panel always holds the **complete** `cfg_data` that will be stored, written out in full (no "as before" shortcuts): the save replaces the stored object whole, so it is where the user checks that earlier tabs survive.

| Gate | Header (icon · title · subtitle) | Summary rows | Warning line | Proceed button |
|---|---|---|---|---|
| `create` (step 1 · Create) | `ti-click` · name · "New action · {description}" | Name, Slug, Description, Area (chips: name · code · published; "Unassigned" when empty), Shows on (domain · process); muted line "Area affects inherited access (ACL / DAC). Empty = Unassigned." | — | Create action ↗ |
| `update` · Behavior (step 2) | `ti-adjustments` · name · "Behavior · version {n} → {n+1}" | Every Behavior field, set or "(default)": Type, Action key ("no clash in {process}"), To stage (+ stage attribute), Button (icon · variant · color), Require confirmation + message, Persist record, Override field state, Authorization claims ("you have it" / "you don't"), On complete; then a **button preview** pill "{ACTION_KEY} → {to_stage}" | "Not live until the process is published again" | Save behavior ↗ |
| `update` · Preconditions (step 3) | `ti-filter` · name · "Preconditions · version {n} → {n+1}" | Logic (and expression); one row per condition in plain words · mode; then the **pre-test** table (Pre-test, below) | "Not live until the process is published again" · "Checks read unsaved run values; they are not a security boundary" | Save preconditions ↗ |
| `update` · Effects (step 4) | `ti-pencil-bolt` · name · "Effects · version {n} → {n+1}" | One row per derived write: "Sets {attribute}" = value in plain words (`${now()}` time of the click, `${current_user_id()}` the clicker); "Fields exist: …" from the domain read; "No derived writes" when empty | "Not live until the process is published again" | Save effects ↗ |
| `update` · Tasks (step 5) | `ti-list-check` · name · "Tasks · version {n} → {n+1}" | One row per task: "{Type} {slug}" = parameter names · "found, published v{n}" or **NOT FOUND**; "No tasks" when empty | "Not live until the process is published again"; "{slug} does not exist: it will be skipped silently" per missing target | Save tasks ↗ |
| `update` (any other edit) | `ti-click` · name · "Update action · version {n} → {n+1}" | only the settings that change, "old → new", grouped under their Portal tab | "Not live until the process is published again" | Update action ↗ |
| Rule set step (go live 6–7) | `ti-world-upload` · rule set slug · "{Edit / Publish} rule set · via config-item_rule-set" | Rule changed, "Offers at {stage}: {old list} → + {slug}", Rule set version | "Still not live: the process must be published next" | Edit rule set ↗ / Publish rule set ↗ |
| `soft_delete` | `ti-ban` · name · "Disable action · version {n} → {n+1}" | Slug, Id, Enabled → No, Still offered by (rule set · rule), To really stop it | "Disabling does not take it out of use: it still publishes and runs" | Disable action ↗ |
| `publish_process` (go live 8) | `ti-rocket` · processSlug · "Publish process · version {n} → {n+1}" | Rule set (published, from step 7), Saved vs live per action ("{slug}: v{live} → v{saved}", "none → v{n}"), Action keys (no duplicate), Record to test on ("{k} {stage} records found" / none: offer to add one) | "If a publish-time check fails, the current publication is removed and the domain has no live process until a publish succeeds" | Publish process ↗ |
| Trial run (go live 9, read, no approval) | `ti-flask` · action slug · "Trial run · nothing is saved" | Record, Result (stage now → after, or the refusal), Would set / queue, Validity (`validate` for the current stage: "valid" or each violation; the dry run itself skips this check) | — | Continue to real run ↗ |
| `run` (go live 10) | `ti-player-play` · action slug · "Run action · writes {record title}" | Stage now → after, Sets · Queues, Unsaved values (each `caller_state` key), Notes (`override_notes` keys), Trial run (result, when), Validity (`validate` result for the current stage), Record read ("{when} · token not enforced on this domain" for last-writer-wins, "token current" for first-writer-wins) | "Writes the record and queues tasks; there is no undo"; add "Unsaved values decide whether this action is offered and whether its checks pass" when `caller_state` sets the stage attribute or a field a precondition reads | Run action ↗ |

**Lifecycle bar** (every card above): ten segments, done `--text-secondary`, current `--text-accent`, the rest `--border`; caption "Step {n} of 10 · {step}" left and "Live: {no | after this | v{x} in process v{y}}" right. Steps: 1 Create · 2 Behavior · 3 Preconditions · 4 Effects · 5 Tasks · 6 Add to rule set · 7 Publish rule set · 8 Publish process · 9 Trial run · 10 Run. A later edit of one tab shows that tab's step as current.

**Markdown fallback (only when the render procedure can't run):**
> **{Target display name}**
> {What happens} · {description}
>
> | Setting | Value |
> |---|---|
> | {Setting label} | **{Plain value}** |
>
> {notable settings, joined with ·} · {warning, if any}
>
> Reply **yes** to {verb} {object type}, or **show settings** / **show markdown** / **show JSON** to see more.

On request: settings as a two-column Markdown table (Setting | Value), markdown as rendered Markdown tables with exact names in backticks, JSON in a fenced ` ```json ` block.

## Mental model

- An **action** is a config item (`item_type` = `action`) defining a button on a record governed by a process: its look, who may run it (`claims`), when (`preconditions`), and what it does (stage change, derived writes, queued tasks, completion effects) (§1).
- `cfg_data.type`: `standard` runs on the server; `modal` and `custom` are rendered by the client and the run refuses them (§6.2, §10.1).
- **Lifecycle (§1):** 1) author with `create` / `update` (each save stores a new version); 2) a rule set of the target domain references the action (rule with `topic` `action_selection` whose `output` lists action slugs; rule sets are another config item type, not handled by this tool); 2b) **the rule set is published on its own** with `config-item_rule-set` `publish` (skill `manage-rule-set`). A saved but unpublished rule set is still listed in `publish_process` `data.rule_sets` and the publish succeeds, but no action is offered on any record (every run: `action_no_longer_valid`) until the rule set is published and the process published again (observed); 3) **publish the process** for that domain (`publish_process`), which copies every referenced action into the publication; there is no publish for a single action; 4) **run** the action on a record, which uses the copy made at the last process publish.
- **Three run-time gates (§1):** *Visible* (a published `action_selection` rule matches the record), *Authorized* (caller holds every claim in `claims`), *Eligible* (preconditions, data-extension gates, related-record gate, record validity).
- Identity: `id` (UUID, server-generated) and `slug` (unique across **all** config items, immutable). `act-` prefix is customary, not enforced (§6.1).

## Prerequisites

- The Pivotly MCP server is connected and the tool `config-item_action` is listed. The tool authenticates the caller; you never send `Authorization: Bearer <JWT>` or any token yourself.
- The tenant comes from the MCP request's `x-tenant-id` header; request headers are not tool inputs (tool description). The tool never sends `X-App-Slug`, so every `run` uses the app scope `core` (§10.1) for claim checks and data access.
- Record lookups (record id, current stage, `version_token`) use the plugin's `operation_core-data` tool (skill `transact-core-data`), operation `read` — a read, no confirmation:
  `{ "operation": "read", "args": { "parameters": { "domain": "requests", "system": "core", "limit": 10, "filters": { "stage": "receiving" } } } }`
  Each returned record carries `id`, the stage attribute and `version_token`. Omit `select_cols` (a `select_cols` naming `core_record_id` was refused with `READ_COL_NOT_AUTHORIZED`); add `tenant_id` when the domain is multi-tenant.
- Record runtime checks use `operation_process-engine` (skill `build-process-engine` owns simulation; this skill uses three operations):
  - `resolve` `{ "operation": "resolve", "args": { "domain": "requests", "recordId": "<id>" } }` (read) → `stage` and `actions[]` (`slug`, `action_key`, `to_stage`, `eligible`, `authorized`): the actions offered on the record that exist in the publication.
  - `validate` `{ "operation": "validate", "args": { "domain": "requests", "recordId": "<id>", "stage": "<current stage>" } }` (read; never send `persist`) → `valid`, `violations[]` with the same check the real run applies (`required`, `derived_value_missing`, data-extension and related-record types). Without `stage` it checks every stage: always send the current one.
  - `save` ⚠️ `{ "operation": "save", "args": { "domain": "requests", "recordId": "<id>", "caller_state": {}, "version_token": "<token>" } }` (write) → stores `caller_state` and every resolved, pending, non-deferred derived value. Values from a workflow or script source are deferred and not written.
- Platform permissions (§3; any one per row): reads `action` / `view` or `list`; `create` `action` / `create`; `update` `action` / `change`; `soft_delete` `action` / `delete`; `publish_process` `process` / `publish` or `form` / `publish`; `run` `action` / `run` or `simulator` / `run`. A run also needs every claim in the action's `claims`, checked in the run's tenant and app scope.
- Before `publish_process`: the target domain is published, and no other process is published for it (§9.1).
- Before `run`: the domain has a published process, and the record exists in it (§10.1).

## The tool: `config-item_action`

Input: `{ operation, validate_schema_as?, args }`. `operation` (required) is one of `get_by_slug` | `get` | `list` | `create` | `update` | `soft_delete` | `publish_process` | `run` | `validate_schema`. `validate_schema_as` is required with `validate_schema` (`create` | `update`) and not allowed with any other operation. `args` omitted = `{}`; unknown keys are rejected. Results start with `upstream_status: <n>`, followed by the raw API response (envelope in Shared mechanics).

| Operation | Endpoint (§) | Side effects |
|---|---|---|
| `get_by_slug` | GET by slug (§8.2) | read-only |
| `get` | GET by id (§8.3) | read-only |
| `list` | grid list (§8.4) | read-only |
| `validate_schema` | none, runs the checks of `create` / `update` | read-only, writes nothing |
| `create` | POST (§8.5) | ⚠️ creates an action, version 1 |
| `update` | PATCH (§8.6) | ⚠️ replaces `cfg_data` whole, version +1; unknown id **creates** |
| `soft_delete` | DELETE (§8.7) | ⚠️ sets `enabled` = `false`, version +1 |
| `publish_process` | process publish (§9.1) | ⚠️ go-live for every action of the domain's process |
| `run` | action run (§10.1) | ⚠️ writes the record, may create related records, queues tasks, logs; `dry_run: true` writes nothing |

### `args` (mirror of the input schema)

| Name | Type | Used by | Notes |
|---|---|---|---|
| `id` | string | `get`, `update`, `soft_delete` (required) | Action item id, a UUID; a non-UUID fails with 500 |
| `slug` | string | `get_by_slug` (required) | Matched exactly, case-sensitive |
| `fetchType` | `list` \| `paginated` | `list` | Default `paginated`; `list` returns every match and ignores `page` / `pageSize` |
| `page` | integer ≥ 0 | `list` | Zero-based, default `0` |
| `pageSize` | integer 1–100 | `list` | Default `25` |
| `slugContains` | string | `list` | Case-insensitive substring of slug; `%` and `_` are wildcards |
| `search` | string | `list` | Case-insensitive substring of name or slug; `%` and `_` are wildcards |
| `sortModel` | string (JSON) | `list` | `[{"field":"<column>","sort":"asc"\|"desc"}]`; default `createdAt` desc; invalid → silently ignored |
| `filterModel` | string (JSON) | `list` | See Shared mechanics; invalid → silently ignored |
| `parameters` | object `{ id? }` | `create`, `update`, `soft_delete` | `id` UUID pattern. create: `id` **forbidden**; update: must equal `args.id`; soft_delete: overwritten. Normally omit |
| `data` | object | `create`, `update` (required); `soft_delete` (optional, don't send) | Item data, below |
| `processSlug` | string | `publish_process` (required) | Slug of the process of the domain that uses the actions |
| `domain` | string | `run` (required) | Domain with a published process |
| `recordId` | string | `run` (required) | Record id, a UUID (8-4-4-4-12 hex, any case); the `id` from an `operation_core-data` `read` |
| `action_slug` | string | `run` (required) | Action to run; may be substituted by an available action with the same `action_key` (observed: an action outside the current publication is not substituted) |
| `caller_state` | object | `run` | Unsaved field values overlaid on the record; **written** unless the action has `persist_record: false`. Overlaid **before** the visibility check and the preconditions: a stage or checked field sent here changes whether the action is offered and whether its checks pass (observed), also with `persist_record: false`. Record attribute values only: never `_expands` or `_parameters`, at any depth (P18, Safety). Tool rule (T4): an `_expands` in it is checked as a core-data nested write; `user_id`, `override_transaction_policy` and any other key in a nested `_parameters` are refused (`invalid_input`) |
| `override_notes` | object | `run` | Notes acknowledging `warn` checks, keyed by the precondition operand name or id, or `precondition_expression` |
| `context` | object | `run` | Values for `${context:…}` tokens; `user_id`, `tenant_id`, `column_types` are overwritten by the platform |
| `dry_run` | boolean | `run` | `true` evaluates without writing; `data` then holds the merged record state |
| `version_token` | string | `run` | The record's version token (from an `operation_core-data` `read`); required in practice on first-writer-wins domains. Not checked on a dry run. Protects first-writer-wins attributes only: on a last-writer-wins domain a stale or foreign token is accepted and the write goes through (observed) |

**`args.data`** (§6.1; `additionalProperties: false`):

| Name | Type | Required | Notes |
|---|---|---|---|
| `slug` | string 1–255 | create, update | `^[a-z][a-z0-9_-]{0,127}$`, not `sys_…`, unique across all config items. update: the **current** slug (immutable) |
| `item_type` | string 1–100 | create, update | Exactly `"action"` |
| `cfg_data` | object | create, update | The **complete** `cfg_data` (next section); update replaces the stored one whole |
| `name` | string ≤ 255 | no | create: omitted or `""` → the slug. update: absent = keep; `""` / whitespace fails `REQUIRED`; `null` → 400 |
| `description` | string ≤ 1000 or null | no | update: absent = keep; `null` / `""` clears |
| `parent_item_id` | string (UUID) | no | No existence check; `null` → 400. Reads back as `null` even when stored: never copy it from a read |
| `full_path` | string ≤ 500 | no | create: omitted or `""` → the slug. update: `""` fails (409 `23502`); `null` → 400 |
| `enabled` | boolean or null | no | create: null/absent → `true`. update: `null` fails (409 `23502`). Not checked by publish or run |
| `version` | integer > 0 | no | **Ignored**; never send. No optimistic lock |
| `id` | string (UUID) | no | create: **forbidden**. update: must equal `args.id`. Normally omit |

### `cfg_data` (§6.2; unknown keys are stored and ignored)

| Key | Type / values | Default | Notes |
|---|---|---|---|
| `slug` | string | — | When non-empty must equal `data.slug` (`SLUG_DENORM_MATCH`) |
| `type` | `standard` \| `modal` \| `custom` | `standard` | `INVALID_ACTION_TYPE`; only `standard` runs |
| `action_key` | string | — | Two actions of one process must not share it (`DUPLICATE_ACTION_KEY`, at publish only) |
| `to_stage` | string | — | Target stage. Ignored for `modal` / `custom` |
| `stage_attribute` | string | process's primary stage attribute | Record attribute holding the stage |
| `icon` | string | — | Client display |
| `variant` | `outlined` \| `contained` \| `text` | — | `INVALID_VARIANT` |
| `color` | `primary` \| `secondary` \| `success` \| `warning` \| `error` \| `info` | — | `INVALID_COLOR` |
| `confirmation_required`, `confirmation_message` | boolean, string | — | Client display; not checked |
| `persist_record` | boolean | `true` | Not checked at save; a value not readable as boolean fails the run |
| `override_field_state` | JSON boolean | `false` | `INVALID_OVERRIDE_FIELD_STATE_TYPE` |
| `claims` | array of `"<object>.<verb>"` | none | Each non-empty entry matches `^[a-z_*][a-z0-9_*]*\.[a-z_*][a-z0-9_*]*$` (`INVALID_CLAIM_FORMAT`) |
| `preconditions` | array of objects | `[]` | Below. Not an array → `TYPE` |
| `precondition_logic` | `all` \| `any` \| `expression` | `all` | `INVALID_PRECONDITION_LOGIC`; `any` runs exactly like `all` |
| `precondition_expression` | string | — | Required non-empty with `expression` logic (`EXPRESSION_REQUIRED_FOR_EXPRESSION_LOGIC`). Precondition ids with `AND`, `OR`, `NOT`, `&&`, `\|\|`, `!`, parentheses; an id-less entry is `c1`, `c2`, … by position; an expression that doesn't evaluate cleanly counts as not met |
| `precondition_mode` | `block` \| `warn` \| `info` | `block` | `INVALID_PRECONDITION_MODE`; used only with `expression` logic |
| `precondition_message` | string | — | Never returned by the run |
| `require_override_note` | boolean | `false` | Expression logic with `warn`: run refused unless `override_notes.precondition_expression` is present |
| `derived_writes` | array of `{ attribute, value }` | `[]` | `${…}` tokens resolved at run time; not checked at save. Tool rule (T5): an entry whose `attribute` is `_expands` has its `value` checked as a core-data nested write (a string value is refused); never write one (Safety, P18) |
| `tasks` | array of `{ type, slug, parameters }` | `[]` | Non-empty `type` ∈ `workflow` \| `script` \| `notification` (`INVALID_TASK_TYPE`). Unknown `slug` is skipped silently at run time, so check each slug exists first (`config-item_script` / `config-item_workflow` `get_by_slug`). Script tasks run on queue `pe_action_tasks` (job message `PE action <slug> on <domain>.<recordId>`) |
| `modal` | `{ domain, process_slug, form_slug?, record_id?, template? }` | — | Required with `type: modal`, `domain` and `process_slug` non-empty (`MODAL_REQUIRED_WHEN_TYPE_MODAL`) |
| `parameters` | object | — | Not read by the run |
| `on_complete` | array of `{ type, … }` | `[{"type":"refresh"}]` | Must be an array (`LEGACY_ON_COMPLETE_OBJECT` for a single object); each entry needs a non-empty `type` (`MISSING_ON_COMPLETE_TYPE`), no `kind` key (`LEGACY_ON_COMPLETE_KIND`). Open values, e.g. `set_stage` with `to`. Not returned by the run |
| `_runtime` | object | — | Never send |

**Preconditions need two shapes (§6.3).** The save checks `attribute` / `op` / `value`; the run evaluates **`left` / `op` / `right`** and ignores `attribute` / `value`. An entry without `left` is never met at run time (with `block`, the action can never run), so the tool refuses an entry without `left` (`PRECONDITION_LEFT_REQUIRED`), or without `right` for every op except `is_null` / `is_not_null` (`PRECONDITION_RIGHT_REQUIRED`); the platform itself would accept both. Always write both:

```json
{ "id": "c1", "attribute": "amount", "op": "lte", "value": 10000,
  "left": { "source": "record", "attribute": "amount" },
  "right": { "source": "literal", "value": 10000 },
  "mode": "block", "message": "Amount must be 10,000 or less." }
```

- `op` ∈ `eq`, `ne`, `gt`, `gte`, `lt`, `lte`, `in`, `not_in`, `is_null`, `is_not_null`, `contains`, `starts_with` (`INVALID_PRECONDITION_OP`). `value` present, non-null, non-empty for `eq`…`lte`, `contains`, `starts_with` (`VALUE_REQUIRED_FOR_OP`); a JSON array for `in` / `not_in` (`VALUE_MUST_BE_ARRAY_FOR_OP`); not needed for `is_null` / `is_not_null`.
- `attribute` and `op` non-empty (`PRECONDITION_ATTRIBUTE_REQUIRED`, `PRECONDITION_OP_REQUIRED`). `id` required with `expression` logic (`PRECONDITION_ID_REQUIRED_FOR_EXPRESSION`); non-empty ids unique, case-sensitive (`DUPLICATE_PRECONDITION_ID`). Each entry must be an object (`INVALID_PRECONDITION_SHAPE`).
- `mode` `block` | `warn` | `info`, default `block`. `message` supports `${…}` and is returned in a refusal's `meta.preconditions[]` (every entry, met or not: show only the unmet ones); `info` results are **not** returned on a successful run (observed). `require_override_note` on a `warn` entry: the run is refused unless `override_notes` has the operand name (`left.attribute`, else `left.element`, else `id`).
- Operand `source` (complete): `literal` (uses `value`), `expression`, `record` (the merged record's `attribute`, dot paths allowed), `target`, `input`, `changes`, `transition` (`element` + `attribute`), `settings` (`attribute`), `refkey` (always null); any other source is null. In a run, `target`, `input`, `settings`, `changes` and `transition` read what the caller puts under those keys in `context`.
- **Preconditions are not a security boundary.** `record` operands read the record **after** `caller_state` is overlaid, so a caller can send the very values a check reads (observed: `caller_state: { amount: 4000 }` passed `amount <= 10000` on a record stored at 12,000). Say so when the user asks for a limit or a control, and suggest enforcing it with a rule of the domain's rule set as well.

**`${…}` tokens (§6.5)**, in `derived_writes[].value`, literal `right.value` and precondition `message`: `${now()}` (not `${now}`), `${current_user_id()}`, or `<namespace>:<key.path>` with namespaces `record`, `context`, `stage`, `env`, `settings`, `process`, `template`. A value that is exactly one token keeps its type; an unbalanced `${` makes the value null; failures give null, never an error.

## Operations

### `get_by_slug` / `get` (read-only)
`{ "operation": "get_by_slug", "args": { "slug": "act-approve" } }` or `{ "operation": "get", "args": { "id": "<uuid>" } }`. Result `data` = one item with **camelCase** keys: `id`, `itemType`, `isDeleted`, `version`, `enabled`, `parentItemId` (always `null`), `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`. Disabled items are returned too. `data.id` feeds `update` / `soft_delete`; `slug` and `cfgData` feed an update.
Errors: 404 `action with slug "<slug>" not found` → check the slug or `list` with `search`; 404 `Config item not found` / `Config item type mismatch: expected action, got <item_type> not found` → wrong id; 500 `Failed to fetch config item` → id is not a UUID.

### `list` (read-only)
`{ "operation": "list", "args": { "search": "approve", "pageSize": 20, "sortModel": "[{\"field\":\"slug\",\"sort\":\"asc\"}]" } }`. Result `data` = array of items (shape above), `pagination` = `{ page, page_size, total_records }` (page values `null` with `fetchType: list`). Disabled items are included; filter with `enabled` to hide them. Exact-column lookups (e.g. one `fullPath`) use `filterModel` with `equals`. Error 500 `Failed to fetch config items` → a filter `value` that doesn't fit its column.

### `validate_schema` (read-only, writes nothing)
Runs the input checks of `create` or `update` on the `args` that operation would be sent.
- Inputs: `operation: "validate_schema"`, `validate_schema_as: "create"` or `"update"`, and **exactly** the `args` of that write. No other tool-level parameters.
- **Only if the live tool lists it**: check the `operation` enum the client shows now. If it's absent, or a call is rejected because `operation` doesn't accept it, skip validation for the rest of the conversation and go straight to the Review card; never report that as a payload problem.
- **Passed** (result text starts with `validation: passed`): show the card for the same args; the card may carry one muted line from the result's `not_checked`.
- **Rejected:** the tool refuses before any API call with an MCP input-validation error listing every violation at once (no `upstream_status:` line), e.g. `Input validation error: Invalid arguments for tool config-item_action: operation "update": args.data.cfg_data.type: INVALID_ACTION_TYPE: … (doc §6.2, §6.4) at args.data.cfg_data.type`. No card. Fix mechanical issues yourself (a missing `item_type: "action"`, `cfg_data.slug` ≠ `data.slug`, a missing `left` / `right` reported as `PRECONDITION_LEFT_REQUIRED` / `PRECONDITION_RIGHT_REQUIRED`, `on_complete` given as an object). A fix that changes a value the user gave or what they asked for is shown and asked first. After 3 failed rounds, stop and report the remaining issues.
- `create` / `update` with a bad payload are refused by the tool the same way, before any API call; nothing is written.
- A pass never replaces the yes, and the write can still fail (uniqueness, slug conflicts, permissions). Also check the payload against the rules in the `cfg_data` section before validating.

### `create` ⚠️ (confirm first)

**Slug check before create (S1).** Once the slug is chosen, and before `validate_schema` and the create Review card, call `pivotly_check_slug` with `{ "slug": "<slug>" }`. It is a read: no card, no approval. Slugs are unique across every config item type, and a deleted item keeps its slug, so a `get_by_slug` on this type alone is not enough. `taken` → name each holder (item type, name, deleted or not), propose a free slug and check it again; no create card. `unknown` → say which types could not be checked (`not_checked`) and add that as a warning line on the card. `available` → go on. The create can still be refused as a duplicate; then follow the error table.

`{ "operation": "create", "args": { "data": { "slug": "act-approve", "item_type": "action", "name": "Approve request", "cfg_data": { "slug": "act-approve", "type": "standard", "action_key": "approve", "to_stage": "approved", "claims": ["requests.approve"], "preconditions": [ … ], "derived_writes": [ { "attribute": "approved_at", "value": "${now()}" } ], "on_complete": [ { "type": "set_stage", "to": "approved" } ] } } } }`
Success 201: `data` = stored item in **snake_case** (`id`, `item_type`, `version`, `enabled`, `slug`, `cfg_data`, …); `meta` = `{ action: "insert", id, slug, version, item_type }`. Not idempotent. Not live until the process is published.

### `update` ⚠️ (confirm first)
`{ "operation": "update", "args": { "id": "<uuid>", "data": { "slug": "<current slug>", "item_type": "action", "cfg_data": { <complete object> } } } }`
Full resubmission: `cfg_data` replaces the stored one whole, there is no merge. Top-level fields absent = keep. `meta.action` = `update` (`insert` if the id didn't exist: an unknown id **creates** a new action, so always take `id` from a read). Clears any soft-delete flag. Changes reach records only after the process is published again.

### `soft_delete` ⚠️ (confirm first)
`{ "operation": "soft_delete", "args": { "id": "<uuid>" } }`. Send only the id: a `data.cfg_data` sent here **replaces** the stored `cfg_data`. Effect: `enabled` = `false`, version +1; `isDeleted` stays `false`, the item stays listed and readable, **still publishes and still runs** (§8.7). Can fail with `Validation failed` if the stored item breaks a newer rule. To really take an action out of use: remove it from the rule sets' `action_selection` outputs and publish the process again (rule sets are outside this tool). Re-enable with `update` (`enabled: true`).

### `publish_process` ⚠️ (go-live; confirm first)
`{ "operation": "publish_process", "args": { "processSlug": "prc-request" } }`. Publishes the **whole** process of the domain: every action referenced by the domain's `action_selection` rules is checked and copied, together with forms, picklists and more. Each success creates a new publication version, even with no changes.
- **Success:** `data.status` = `valid`; `data.component_manifest.actions` = published action slugs; `data.publish_response.status` = `succeeded` | `succeeded_with_warnings`, with `publication_id`, `summary`, `issues` (warnings/infos); `message` = `Process "<processSlug>" published successfully (version <n>).`
- **Failure is HTTP 200** with `data.failed: true`, `data.error_message`, and for cross-reference failures `data.errors[]`. Always check `data.failed`.

| `message` / `data.errors[].code` | Meaning → next action |
|---|---|
| `Process definition not found in <internal store>.` | No process with that slug → ask for the right `processSlug` |
| `Domain must be published before its process.` | Publish the domain first (outside this tool) |
| `One process per domain constraint violated.` | Another process is published for the domain → ask the user |
| `target_domain is required.` | The process has no target domain → fix the process (outside this tool) |
| `Cross-reference validation failed.` | Read `data.errors[]`: `DUPLICATE_ACTION_KEY` (two or more actions share `action_key`; the message names only the key and count → find the pair: read the domain's rule sets, `get_by_slug` every action their `action_selection` rules name at any stage, list the slugs sharing the key, then propose which one to change with `update`), `MODAL_ACTION_MISSING_MODAL` / `MODAL_ACTION_MISSING_DOMAIN` (fix `modal`), `Referenced action slug "<slug>" not found …` (rule set names a missing action). `info` items (`MODAL_ACTION_DOMAIN_NOT_FOUND`, `MODAL_ACTION_EXEC_FIELDS_POPULATED`, `CUSTOM_ACTION_EXEC_FIELDS_POPULATED`, …) don't fail it alone; observed: a modal action with `to_stage`, `derived_writes` and `tasks` published with `issues: []`, so don't rely on these |
| `Publish-time validation failed; see data.publish_response.issues for details.` | ⚠️ The previous publication **has already been removed**; the domain has no live process. The issues are not returned. Tell the user plainly |
| a database message | Rolled back; e.g. a `modal` / `custom` action whose `derived_writes` or `tasks` is not an array → fix and ask before publishing again |

### `run` ⚠️ (execute; dry run offered first, real run confirmed)
`{ "operation": "run", "args": { "domain": "requests", "recordId": "3c2b1a09-8f7e-4d6c-9b5a-0f1e2d3c4b5a", "action_slug": "act-approve", "caller_state": { "approval_note": "Within budget" }, "override_notes": { "amount": "Approved by finance" }, "dry_run": true } }`
- Sequence (§10.1): published process and record loaded → `caller_state` overlaid (so everything after it sees the caller's values) → **visible** (by slug, else same `action_key`) → `type` `standard` → **claims** → **preconditions** → data-extension gate → related-records gate (only with `to_stage`) → record validity (skipped on dry run) → execute (stage, `derived_writes`, derived values, related records, write, `tasks`, action log).
- Runs the **published copy**: edits saved after the last process publish have no effect.
- **Dry run:** same refusals except the validity check; nothing written, no tasks; `data` = merged record state. It does **not** check `version_token` (no record write), so a passing dry run doesn't prove the token is current. It **skips the validity check**, so it can pass where the real run is refused `validity_gate_blocked` (typically `derived_value_missing` on a record created by a direct insert, which never had its derived values written; observed). Pair every dry run with `operation_process-engine` `validate` for the current stage. Resolve / render `validity` never holds `derived_value_missing`: don't use it for this.
- **Real run success:** `data` = `{}`, `message` = `Action "<executed slug>" executed successfully.` (names the action actually run, which differs after an `action_key` substitution). The updated record and `on_complete` are not returned: re-read the record with `operation_core-data` `read` to show the new stage.
- Not idempotent: a repeat runs again (or is refused because the stage moved). Never retry.
- **Actions offered on a record:** `operation_process-engine` `resolve` lists them (`actions[]`, with `eligible` and `authorized`; a read). `eligible` doesn't predict the validity check: use `validate`.
- **Refusals:** the platform sends every refusal with `meta.reason` as HTTP 500; the tool returns it as a normal result (not an error) whose text starts `refused: true` and `reason: <meta.reason>`, then `upstream_status: 500` and the raw body. It is an answer about the record: report it with the table below, never as a server or tool failure. Other failures stay error results; branch on `reason` / `message` / `error_code`, not the status:

| `meta.reason` / message | Next action |
|---|---|
| `action_no_longer_valid` | One refusal for three causes (`meta` holds only `reason` and `requested_slug`). Diagnose with reads, in order, and say which case it is: 1) `get_by_slug` the slug → 404: unknown or misspelled slug → `list` with `search` for close matches. 2) `operation_process-engine` `resolve` the record → show its `stage` and `actions[]`; the action isn't listed → it isn't offered at this stage (name the stage and the offered actions), or it isn't in the publication → if the user expects it here, check the rule set's `action_selection` rule for this stage (skill `manage-rule-set`) and publish the process. 3) `actions[]` empty on every record, or right after a first publish → the rule set isn't published → publish it (`config-item_rule-set` `publish`), then the process again (observed). A same-`action_key` action outside the publication is not substituted (observed) |
| `action_type_not_executable` | `type` is `modal` / `custom` → can't run here |
| `unauthorized` | Caller lacks `meta.failed_claim` → stop; the user needs that permission |
| `preconditions_not_met` | Show `meta.preconditions[]` (attribute, op, met, message, mode); `requires_override: true` → ask the user for a note in `override_notes` |
| `dex_gates_not_met` | Show `meta.dex_gates[].fields` with `met: false` → fill the data-extension fields |
| `related_records_not_met` | Show `meta.related_records_gate[]` |
| `validity_gate_blocked` | Show `meta.violations` in plain words. `derived_value_missing` → the derived value was never stored → offer `operation_process-engine` `save` with `caller_state: {}` and the fresh `version_token` (its own card) and run again after it; a workflow / script value is deferred and save won't write it → say so. `required` → ask for the value (save, or `caller_state`) |
| `persist_failed` (**400**, `error_code` `P0001`; `details` = free-text failure) | Write failed and rolled back: stale or missing `version_token` **on a first-writer-wins attribute** (on last-writer-wins a stale token is accepted, observed), data access refusal or invalid values → re-read the record for a fresh token, then ask |
| `regression_cleanup_failed` (**400**, `P0001`) | Backwards-stage cleanup failed, rolled back → report |
| another database message (`error_code` = database error state, status by class) | Rolled back; e.g. a non-boolean `persist_record` → 400 → fix the action, report |
| `No published process found for domain "<domain>".` / `Record not found: <recordId> in domain "<domain>".` | Wrong domain / record, or publish the process |

## Shared mechanics

- **Result text:** every result that reached the API starts with `upstream_status: <n>` (the HTTP status), followed by the raw API envelope. An HTTP error arrives as an error result (isError) in that same form, except a `run` refusal: a normal result with `refused: true` and `reason: <meta.reason>` lines before `upstream_status: 500`. A refusal by the tool's own input checks has no `upstream_status:` line (see `validate_schema`).
- **Envelope (§4):** success `{ data, meta, status, error: false, message?, pagination? }`; error `{ data: null, meta, status, error: true, message, details?, error_code? }`. `details` is an array (request validation, §6.4 violations) or a free-text diagnostic string (possibly empty; never parse it). 403 refusals are `{"error":"Authorization failed. You don't have access to perform this action."}`, not the envelope. Branch on `message`, `error_code`, `meta.reason`, `data.failed`, not the status alone.
- **Status nuance (§4, §11):** save refusals are **400** (`INVALID`, `22023`) or **409** (`23505`, `23502`); run refusals with `meta.reason` are **500** (returned by the tool as `refused: true` results); run failures with an `error_code` take their status from it; publish failures are **200** with `data.failed: true`. A five-character database error state sets the status by class: `P0` / `22` → 400, `23` / `40` → 409, `42501` → 403, other → 500.
- **App scope:** the tool never sends `X-App-Slug`, so every `run` uses app scope `core` for claim checks and data access (§10.1).
- **Mixed key styles, reproduced as the API uses them:** reads return camelCase (`cfgData`, `fullPath`, `itemType`); saves take and return snake_case (`cfg_data`, `full_path`, `item_type`); `list` args are camelCase (`pageSize`, `slugContains`, `sortModel`, `filterModel`, `fetchType`); `run` args mix (`recordId`, `processSlug` vs `action_slug`, `caller_state`, `dry_run`). When building an update from a read, copy `cfgData` into `data.cfg_data`.
- **Save failure (§6.4):** **400**, `message` `Validation failed`, `error_code` `INVALID`, `details[]` of `{ path, code, detail, severity, remediation, current?, proposed? }`, all violations together. Other save errors (`details` a free-text string): **409** `23505` `Slug "<slug>" already exists. …` (pick another slug or update the existing id); **400** `22023` slug used by another type / `Slug mismatch …` / `Item type conflict …`; **409** `23502` (`enabled: null` or empty `full_path`); 400 `ID should not be provided for creation. Use PATCH for updates.`; 400 `ID mismatch between URL and body.`
- **filterModel (§5):** JSON string, `{"items":[{"field","operator","value"}],"logicOperator":"and"|"or","quickFilterValues":[…],"quickFilterLogicOperator":"and"|"or"}` or a bare array of items. Operators: `contains`, `doesNotContain`, `startsWith`, `endsWith`, `equals`, `is`, `=`, `doesNotEqual`, `not`, `!=`, `>`, `>=`, `<`, `<=`, `after`, `onOrAfter`, `before`, `onOrBefore`, `isEmpty`, `isNotEmpty`, `isAnyOf`. Columns are the read keys (`id`, `slug`, `name`, `enabled`, `isDeleted`, `fullPath`, `createdAt`, …); an unknown field is ignored. `quickFilterValues` terms must each appear in `name`, `slug`, `description` or `fullPath`. Example: `"{\"items\":[{\"field\":\"enabled\",\"operator\":\"is\",\"value\":true}]}"`.

## Workflows

### Find or read an action
1. Slug known → `get_by_slug`. Id known → `get`. Otherwise `list` with `search` / `slugContains` / `filterModel`.
2. Report name, slug, `enabled`, `version`, and the `cfgData` in plain words (Mental model terms). Mention that what runs is the copy from the last process publish.

### Build an action (tab-guided, the Portal's order)
Follow the Portal's action editor (Properties, then the tabs **Behavior · Preconditions · Effects · Tasks**) so no setting is missed: **Create → Behavior → Preconditions → Effects → Tasks**, then **Go live**. Each tab is its own question round (one elicitation form showing every field of the tab with its default), its own validated Review card and its own save (`create` for step 1, `update` for steps 2–5). Never merge two tabs into one card and never skip one: a tab the user doesn't need still gets one line ("No preconditions: keep it that way?") and is saved only if something changed. After each save, report the new version in one line and go straight to the next tab's questions.

1. **Create (step 1).** Ask name, slug (suggest `act-<name>`; a slug the user gives is kept as given), description, **area**, and the domain and process the button belongs to. Read the domain (`config-item_domain` `get_by_slug`) to confirm it is published and to learn its stage values, attributes and `area`.
   - **Area** (functional area codes, a list): suggest the domain's area(s); one → preselect it and say why; several, or several named by the user → ask which (multi-select: one, several or none); none → default "Unassigned" plus a search over `config-item_functional-area` `list_published`. Only published, active codes. Never assign silently: the card always shows Area, "Unassigned" included. With more than one area, show the combined inherited access and suggest the fewest that fit.
   - **Sending it:** only if the live tool's `args.data` lists `area` (check the tool listing). Otherwise keep `area` out of the payload, show the Area row as "set in the Portal after create", and after the create set it in the Portal (Properties dialog, Area, Save; through Chrome when available) as its own step with its own yes.
   - Validate a minimal `create` (`type: standard`, `cfg_data.slug`, `on_complete: [{ "type": "refresh" }]`). Card → `create`.
2. **Behavior (step 2).** One form, every field with its default: Type (standard), Action key (suggest the slug in snake_case; read the actions every `action_selection` rule of the domain's rule sets names, at every stage, as the publish check does, and check none shares it), To stage (offer the process's stages) and Stage attribute (the primary one), Icon, Variant, Color, Require confirmation + message (`${record:<field>}` allowed), Persist record (true), Override field state (false), Authorization claims (`<object>.<verb>`; check with `admin_roles-permissions` `list_my_claims` whether the user would pass, deny beating `*.*`), On complete (refresh). Card with the button preview → `update`.
3. **Preconditions (step 3).** Ask: none, or each condition in plain words; write both shapes (`attribute`/`op`/`value` and `left`/`right`); ask logic (all, or an expression), the mode per condition (block / warn / info), its message, and for `warn` whether a note is required. Run the **pre-test** and put its table on the card. Card → `update`.
4. **Effects (step 4).** Ask which fields the click sets and to what; offer `${now()}` for a time field, `${current_user_id()}` for a "who" field, a literal, `${record:<field>}`. Check each attribute exists in the domain (step 1 read). No derived write sets the attribute `_expands` (P18, T5; Safety). Card → `update`.
5. **Tasks (step 5).** Ask: none, or each task's type (workflow / script / notification), slug and parameters. Read every slug (`config-item_script` / `config-item_workflow` `get_by_slug`); the card shows found / published or NOT FOUND, and a missing one is saved only if the user confirms. Card → `update`.
6. Offer **Go live** in one line: the action is on no record until then.

#### Pre-test (step 3)
A real trial run uses the **published** copy, so new checks can't be trial-run until the process is published again. The pre-test is a preview:
- Read up to 5 records of the domain at the from-stage (`operation_core-data` `read`, `filters: { <stage attribute>: <from stage> }`, `limit: 5`); none → read 5 of any stage and say so.
- Evaluate each condition yourself per record (`left.attribute` vs `right.value`, the op, null rules) and the logic or expression. Table: record (title · key value) · each condition met / not met · result (Runs / Needs a note / Blocked by c1).
- Label it **"Preview by Claude, not the platform"**. If the action is already live in the published process, also `run` with `dry_run: true` and `operation_process-engine` `validate` (current stage) on one of those records and show the platform's answers beside the preview.
- No records → "Nothing to pre-test on"; offer to add a test record (`operation_core-data` `write`, its own card).

### Go live (steps 6–10)
6. **Add to rule set** with `config-item_rule-set` (skill `manage-rule-set`): read the domain's rule set, add the slug to the `output` of the `action_selection` rule for the from-stage (or a new rule), `update` with the complete `cfg_data` after its `validate_schema`. Rule set step card.
7. **Publish the rule set** with `config-item_rule-set` `publish` (keep its `pub_id` and `version`: no endpoint reads them back). Rule set step card.
8. **Publish the process** (`publish_process` card, Publish workflow). Confirm the slug is in `component_manifest.actions`. No record at the from-stage → say so on the card and offer to add one.
9. **Trial run** (read): `run` with `dry_run: true` on a from-stage record, plus `operation_process-engine` `validate` for that stage (the dry run skips validity); trial-run card shows both, no approval needed. A `derived_value_missing` violation → offer the `save` from the Run workflow before step 10.
10. **Run** (`run` card, Run workflow), then re-read the record.

### Update an action
1. Read it (`get_by_slug` / `get`) to get `id`, the current `slug` and `cfgData`. A `derived_writes` entry with `attribute` `_expands` → name it; never copy it into `cfg_data` or drop it silently; remove it only when the user asks, on a card that shows its removal (P18, Safety).
2. Build `data`: current `slug`, `item_type: "action"`, the complete `cfg_data` (stored `cfgData` + the requested changes). Omit `parent_item_id`, `version`, `id`; send other top-level fields only when changing them. A changed `action_key` gets the Behavior key check again (every action the domain's rule sets name, every stage); a clash goes on the card.
3. Validate, only if the live tool lists `validate_schema` (otherwise go to step 4): `validate_schema` with `validate_schema_as: "update"` and the exact `update` args. Rejected → fix mechanical issues yourself; changes to the user's values: ask first. Validate again; after 3 rounds, stop and report. Passed → step 4.
4. ⚠️ Preview → Review card showing only what changes, grouped under its Portal tab (Behavior, Preconditions, Effects, Tasks); a precondition change also gets the pre-test table and a task change the target reads (render, then wait). Change requested → back to step 3.
5. Call `update` with exactly that payload. Check `meta.action` = `update`. Never retry unasked.
6. Report the new version and that it is not live until the process is published. Offer: **Publish the process**. Stop here.

### Disable an action
1. Read it for `id`. Explain first that disabling doesn't stop it from publishing or running; the real way out is removing it from the rule sets and publishing the process.
2. ⚠️ If the user still wants it: Review card for `soft_delete` with only `args.id` (render, then wait).
3. Call `soft_delete`; report `enabled: false` and the new version.

### Publish the process
1. Get `processSlug` from the user (this tool can't look up a domain's process). Show what was saved in this conversation (slugs, versions) that will go live. An action of this process known to hold a derived `_expands` → no card; offer that action's update first (P18, Safety).
2. ⚠️ Review card for `publish_process` with the publish warning line (render, then wait).
3. Call `publish_process`. Then verify: `data.failed` true → report the failure table row, stop. Otherwise report the version from `message`, `publish_response.status`, the actions in `component_manifest.actions` (confirm the user's action is listed), and any warnings/infos in `issues`. `data.rule_sets` lists the rule sets found, published or not; if the first runs afterwards all return `action_no_longer_valid`, the rule set isn't published (Lifecycle 2b).
4. Offer: **Run an action** on a record. Stop here.

### Run an action on a record
1. Gather `domain`, `action_slug`, and any `caller_state` (the record's own attribute values only, never `_expands` or `_parameters`: P18, Safety), `override_notes`. Find the record with `operation_core-data` `read` (`system: "core"`, `filters` from what the user said, no `select_cols`; a read, no confirmation): take its `id` as `recordId`, its current stage, and its `version_token`. Optionally read the action to describe what it will do, noting the run uses the published copy. If `caller_state` would set the stage attribute or a field a precondition reads, say so before the card: those values decide whether the action is offered and whether its checks pass, and are written unless `persist_record` is `false`.
2. Unsure which action applies, or the user names one the record may not offer? `operation_process-engine` `resolve` the record and show its `stage` and `actions[]` (`eligible`, `authorized`). The requested action isn't listed → diagnose with the `action_no_longer_valid` row before any run.
3. Check validity (read): `operation_process-engine` `validate` with `stage` = the current stage. Offer a dry run too: "Try it as a dry run first? Nothing is written." On yes → `run` with the same args plus `dry_run: true`; report the merged state (stage, derived writes) or the refusal and its next action, **and** the `validate` result beside it. A dry-run pass with validate violations means the real run will be refused `validity_gate_blocked`: say so plainly. `derived_value_missing` → ⚠️ offer `operation_process-engine` `save` (`caller_state: {}`, fresh `version_token`; its own card naming the derived values it will store), then `validate` again; a deferred (workflow / script) value isn't written by save → say so. A pass proves neither validity nor a current `version_token`.
4. ⚠️ Real run: the action is known to hold a derived `_expands` → no real-run card; offer its update and a new process publish first, a dry run stays available (P18, Safety). Otherwise, just before it, re-read the record if time has passed (or after a save) so `version_token` is fresh (on a last-writer-wins domain a stale token is not refused, so a fresh read is the only protection against overwriting newer changes). Review card with the exact args and `dry_run` absent or `false`, the current stage → target stage, the `validate` result ("valid" or the violations), the run warning line (render, then wait).
5. Call `run` once. Report `message` (the action actually run). `data` is `{}`: re-read the record with `operation_core-data` `read` (same filter or its `id`) and show the new stage. On refusal use the run table; never retry unasked.

## User phrasing → call

| User says | Call |
|---|---|
| "show me act-approve", "what does the approve button do" | `get_by_slug` `{ slug }` |
| "which actions do we have", "find actions about approval" | `list` `{ search: "approv" }` |
| "show only enabled actions" | `list` `{ filterModel: "{\"items\":[{\"field\":\"enabled\",\"operator\":\"is\",\"value\":true}]}" }` |
| "create an action named X", "add an Approve button that moves requests to approved" | Build workflow (Create → Behavior → Preconditions → Effects → Tasks → Go live), `to_stage: "approved"` in Behavior |
| "put it in the HR area", "which area is this action in" | Area: Build step 1 (create), or the Portal Properties dialog while the tool has no `area` |
| "make it live", "show the button on records" | Go live workflow (rule set, publish rule set, publish process, trial run, run) |
| "only finance may approve" | `cfg_data.claims` (ask for the exact `<object>.<verb>`) |
| "block approval above 10,000" | precondition `op: "lte"`, both shapes, `mode: "block"` |
| "warn but allow with a note" | precondition `mode: "warn"`, `require_override_note: true` |
| "is this valid?", "check this before saving" | `validate_schema` with `validate_schema_as: "create"` / `"update"` |
| "change the color to success" | Update workflow, `cfg_data.color: "success"` |
| "make it live", "publish the request process" | Publish workflow, `publish_process` `{ processSlug }` |
| "why is my change not showing" | Explain publish copy; offer Publish workflow |
| "try approving this record without saving" | `run` with `dry_run: true` |
| "which actions can I run on this record?" | `operation_process-engine` `resolve` → `actions[]` (`eligible`, `authorized`) |
| "why can't I run approve on this record", `action_no_longer_valid` | Diagnosis in the run table (`get_by_slug`, then `resolve`) |
| "will the real run pass?", "the dry run passed but the run failed" | `operation_process-engine` `validate` (current stage); `derived_value_missing` → offer `save` |
| "find the request from ACME", "what stage is it in" | `operation_core-data` `read` with `filters` |
| "approve record 3c2b…" | Run workflow (dry run offered, then card) |
| "run approve as user X", "do it on someone's behalf" | P18 refusal (Safety): no card, no call; runs act as the signed-in user; a run as another user is made in the Pivotly Portal or by an administrator |
| "run it but skip the rules", "bypass the transaction policy" | P18 refusal (Safety): no card, no call; rule sets always apply; a policy override is made in the Pivotly Portal or by an administrator |
| "disable / delete that action" | Disable workflow (explain the limits first) |

## Pitfalls

- **Preconditions in the save shape only never pass at run time** (§6.3, §14). Always include `left` / `right`.
- **Saved ≠ live.** Runs use the copy made at the last process publish (§1, §14).
- **`soft_delete` doesn't delete or stop anything** (§8.7). `enabled` isn't honoured by publish or run.
- **`update` with an unknown id creates** a new action (§8.6). Always take `id` from a read.
- **`update` replaces `cfg_data` whole.** Missing keys are lost.
- **`parentItemId` reads back `null`** even when stored; never send `parent_item_id: null` (400).
- **A failed publish-time check can leave the domain with no live process** (`PUBLISH_FAILED`, §9.1).
- **Status codes:** publish failures are HTTP 200 (`data.failed: true`); run refusals with `meta.reason` are 500, returned as `refused: true` results, not errors; save refusals are 400 / 409; `persist_failed` and `regression_cleanup_failed` are 400 (`P0001`).
- **`action_no_longer_valid` usually means "not offered at this stage"**, not "not published"; an unknown slug looks the same. Diagnose (`get_by_slug`, then `resolve`); never guess.
- **A dry run skips the validity check.** It passed while the real run was refused `validity_gate_blocked` / `derived_value_missing` (observed 2026-11-05). Check with `operation_process-engine` `validate`; resolve / render `validity` never shows `derived_value_missing`.
- **`DUPLICATE_ACTION_KEY` doesn't name the actions.** Find the pair by reading every action the domain's rule sets name.
- **A dry run skips the `version_token` check**; a real run can still fail with `persist_failed`, but only for first-writer-wins attributes: on a last-writer-wins domain a stale or foreign token is accepted and the write overwrites newer changes (observed).
- **`caller_state` comes before visibility and preconditions.** A caller-supplied stage made an action run on a record whose stored stage doesn't offer it, and a caller-supplied value passed a `block` check, also with `persist_record: false` (observed). Neither the rule set nor preconditions is a security boundary; real limits need domain rules.
- **A rule set has its own publish.** Saved but unpublished, it is listed by `publish_process`, the publish succeeds, and no action is offered (`action_no_longer_valid`) until it is published (`config-item_rule-set` `publish`) and the process published again (observed).
- **`info` precondition results aren't returned on success**, and a refusal lists every precondition's message, met or not: show only `met: false` ones.
- **`precondition_logic: any` behaves like `all`** at run time.
- **Some rule conditions can be dropped silently at publish** (§9.1); publish success doesn't prove every rule condition is active.
- **`modal` / `custom` with `to_stage`, `derived_writes` or `tasks`:** the save and the publish succeed silently (no warning, no info item, observed); the fields are ignored. Non-array `derived_writes` / `tasks` on these types fail the publish.
- **`${now}` is not a token**; use `${now()}`. Unknown tokens resolve to null silently.
- **A task with an unknown slug is skipped silently**; the run still succeeds.
- **Run app scope is always `core`:** the tool never sends `X-App-Slug`, so claims and data access are evaluated for app `core` (§10.1), whatever app the user works in.
- **Record reads:** `operation_core-data` `read` with a `select_cols` naming `core_record_id` is refused (`READ_COL_NOT_AUTHORIZED`); omit `select_cols`.
- **The column-filter endpoint (§8.1) is not in the tool;** use `list` with `filterModel` `equals`.
- **Platform message vs field name:** the duplicate-slug message says `Provide _parameters.id …`; the tool field is `args.parameters.id`.

## Not documented (gaps)

- No `outputSchema` or `annotations` in the tool listing: result shapes come from the platform reference (raw API response) and side effects are classified from it.
- Whether `validate_schema` covers every platform save rule (§6.4) and the exact text of its pass result beyond `validation: passed`.
- This tool only publishes a process (`publish_process`); creating and editing processes belong to the process tooling, and rule sets to `config-item_rule-set` (skill `manage-rule-set`). No tool creates roles or permissions.
- The action reference doc has no `area` field, so `config-item_action` rejects `data.area` (`Unrecognized key`) although the Portal's Properties dialog sets it and actions store it; set it in the Portal until the doc and tool add it.
- No operation looks up a domain's process slug (the user supplies it). This tool has no operation that lists the actions available on a record: `operation_process-engine` `resolve` lists them (`actions[]`, P16). Record ids, stages and `version_token` come from `operation_core-data` `read`.
