---
name: manage-event-rule
description: Find, read, list, create, update, disable (soft-delete) and publish Pivotly event rules (Automation → Events in the Portal; config items of item_type event_rule that watch transaction, file or job events and, when routing and conditions match, create a job or submit a transaction), check what is published, preview an event payload and inspect fired event actions, live and archived, through the Pivotly MCP tool config-item_event-rule. Use it whenever someone mentions an event, event rule, automation event, trigger or automation in Pivotly, even without naming Pivotly, e.g. when a customer is upserted run the sync script, add a condition on record.status, publish the event rule, is my trigger live, why didn't my automation fire, show failed event actions for evr-customer-sync, what does the event payload look like for this transaction, stop that trigger, VALIDATION_FAILED, ROUTING_FIELD_NOT_FOR_SOURCE, EVENT_RUN_AS_NOT_AUTHORIZED.
category: core
---

```skill
category: core
```

# Manage Pivotly event rules

`§` numbers cite the internal `event_rule` API reference (revision 2026-10-21). That document is **not shipped** with this plugin; everything needed to act is in this skill.

## Safety / confirmation policy

- **Never write without the user's explicit yes.** `create`, `update`, `soft_delete` and `publish` each need their own confirmation, given after the user has seen the Review card for *that* call. Reads (`filter`, `get_by_slug`, `get`, `list`, `get_publication`, `preview_payload`, `list_actions`, `get_action`, `list_archived_actions`, `get_archived_action`) need no confirmation.
- **Every ⚠️ step renders the Review card with `show_widget`, then waits.** Markdown only when that tool is unavailable or the call fails.
- **One stage, one gate.** Saving (`create`, `update`, `soft_delete`) changes only the **draft**; only `publish` changes what runs. "Create and publish", "disable it" or "fix and push it live" said in one breath is still two gates: save, report the saved result, then *offer* publish and ask again with a fresh card.
- **Never advance a stage unasked.** A create ends at create; a disable ends at disable (and the rule keeps running until published — say so).
- **Resolve unknowns before the card.** Ask for a missing slug, domain, `target_slug` or condition value first; never show a card with a placeholder in it.
- **Verify a publish before reporting it live** (`get_publication`, see Workflows).
- **Never call the tool in a loop to "try" payloads.** On a validation error, show the errors, fix with the user, and confirm again.

## Review card

Every ⚠️ step shows this card and waits for the reply. Never call the tool before it.

**Render procedure (required, in this order):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]` (platform `desktop` unless the client is mobile), silently.
3. Call `show_widget` with the HTML card below and a specific `title` such as `review_create_event_rule_evr_customer_sync`.
4. End the turn. Don't restate the card in prose (one short line at most). Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback. Never put `<details>` or HTML in the fallback.

**Plain words** (visible summary and All settings only; Markdown preview and JSON keep exact names)

| Source value | Say |
|---|---|
| `routing.source` `transaction` / `file` / `job` | Transaction events / File saves / Job changes |
| `op_type` `upsert` | Upsert (also matches insert and update) |
| `result` `success` | Succeeded |
| `operation` `new` / `change` | First save of a file / Later saves |
| unset routing field | Any |
| `logic` `all` / `any` / `expression` | All conditions / Any condition / Expression |
| `op` `eq`, `ne`, `gt`, `gte`, `lt`, `lte` | equals, not equal, greater than, at least, less than, at most |
| `op` `in` / `not_in` / `contains` | is one of / is not one of / contains |
| `op` `is_null` / `is_not_null` | is empty / has a value |
| job action (`target_type` `job`) | Create a job for `<target_slug>` |
| transaction action (`action_type` `transaction`) | Submit a `<op>` transaction on `<domain>` (default: the event's domain) |
| `latency` `asynchronous` / `synchronous` | Queued / Immediate |
| `include_full_event_data: true` | Event payload added to job input |
| `single_active_enabled: true` | One active job per record |
| `min_seconds_between_actions: N` | At most once per record every N s |
| `enabled: false` | Disabled |

**Icon:** event rule → `ti-bolt` (Tabler outline, never `-filled`).

**Summary column headers:** "Setting" | "Value".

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
    <i class="ti ti-bolt" style="font-size:20px;margin-top:2px;color:var(--text-secondary)" aria-hidden="true"></i>
    <div>
      <p style="margin:0;font-weight:500">{Target display name}</p>
      <p style="margin:0;font-size:13px;color:var(--text-secondary)">{What happens} · {description}</p>
    </div>
  </div>
  <div style="border-top:0.5px solid var(--border);margin:14px 0 12px"></div>
  <div style="display:grid;grid-template-columns:1fr 1fr;row-gap:8px;font-size:13px">
    <span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">Setting</span><span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">Value</span>
    <span style="color:var(--text-secondary)">{Setting label}</span><span style="font-weight:500">{plain value}</span>
  </div>
  <p style="font-size:13px;color:var(--text-secondary);margin:14px 0 0">{notable settings, joined with ·}</p>
  {only if permanent / irreversible / affects what runs:}
  <p style="font-size:13px;color:var(--text-warning);margin:6px 0 0">{warning, one line}</p>
  <div style="display:flex;gap:8px;margin-top:14px">
    <button onclick="sendPrompt('Yes, {operation} {target}')">{Verb} event rule ↗</button>
    <button onclick="sendPrompt('I want to change something in {target}')">Request changes ↗</button>
  </div>
</div>
<details class="rc-panel"><summary>All settings</summary>
  {repeat per group: Identity, Routing, Conditions, Action, Throttling and tenant, Info}
  <p class="rc-group">{Group}</p>
  <div class="rc-kv"><span class="k">{Label}</span><span>{plain value, or <code>exact_id</code>}</span>{…one pair per setting}</div>
</details>
<details class="rc-panel"><summary>Markdown preview</summary>
  {one table for detailed_conditions.conditions (columns id, attribute or left, op, value or right; "—" when unset), one for action.data operands if any:}
  <table class="rc-md"><thead><tr><th>{exact key}</th>{…}</tr></thead><tbody><tr><td><code>{exact value}</code></td>{…}</tr></tbody></table>
  {then the remaining scalar keys:}
  <table class="rc-md"><thead><tr><th>key</th><th>value</th></tr></thead><tbody><tr><td><code>{exact.key.path}</code></td><td><code>{exact value}</code></td></tr></tbody></table>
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

**What each card shows (visible part):**

| Step | Title · subtitle | Summary rows | Warning line |
|---|---|---|---|
| `create` | name (or slug) · "New event rule · {description}" | Slug, Listens to, Conditions, Action, Throttling, State ("Enabled · draft only") | "Saved as a draft; it does not run until published." |
| `update` | name · "Change event rule · version {n} → {n+1}" | only the settings that change, as "old → new" | "Replaces the whole rule definition; the live rule is unchanged until published." |
| `soft_delete` | name · "Disable · draft only" | Slug, Version, Live version (from `get_publication`) | "The published rule keeps running until you publish again." |
| `publish` | name · "Publish · draft version {n} becomes the rule that runs" | Draft version, Currently live (version, or "Never published"), Enabled, Listens to, Action | "Runs from the next matching event. There is no unpublish." (disabled draft: "This stops the live rule.") |

The proceed button is "Create event rule ↗", "Save changes ↗", "Disable event rule ↗" or "Publish event rule ↗".

**Markdown fallback (only when the render procedure can't run):**
> **{Target display name}**
> {What happens} · {description}
>
> | Setting | Value |
> |---|---|
> | {Setting label} | **{plain value}** |
>
> {notable settings, joined with ·} · {warning, if any}
>
> Reply **yes** to {verb} the event rule, or **show settings** / **show markdown** / **show JSON** to see more.

On request: settings as a two-column Markdown table, markdown as rendered Markdown tables with exact names in backticks, JSON in a fenced `json` block.

## Mental model

- An **event rule** is a config item with `item_type` `event_rule` (the Portal shows it under Automation → Events). Its `cfg_data` has **routing** (which events: `source` `transaction`, `file` or `job`, plus filters), optional **detailed conditions** on the event payload, one **action** (a **job action** that creates a job for a config item, or a **transaction action** that submits a child transaction), and throttling (`single_active_enabled`, `min_seconds_between_actions`) plus `tenant_slug`.
- **Lifecycle (§1):** author the **draft** (`create`, `update`, `soft_delete`) → **publish** (copies the draft to the published rule; only the published copy runs) → **inspect** (`get_publication`, `preview_payload`) → **audit** (each firing that passes its conditions leaves an **action record**: `list_actions`, `get_action`; older ones in the archive).
- Identity: the draft has an `id` (UUID) and a `slug`; the slug is immutable and unique across every config item of every type. The published rule has its own `id` (it appears as `ruleId` on action records).
- There is **no unpublish**. To stop a rule: disable the draft, then publish it (§14).

## Prerequisites

- The Pivotly MCP connector is connected and signed in. The tool is `config-item_event-rule`; input is always `{ "operation": "...", "args": { ... } }` (`args` omitted = `{}`).
- **Tenant** comes from the connection (the MCP request's `x-tenant-id` header). Headers are not tool inputs. `list_actions` / `list_archived_actions` need a tenant unless the caller has a platform-wide grant (`TENANT_REQUIRED`).
- **Permissions** (object type / action) differ per family (§3.4): `filter`/`list` `event_rule`/`list`; `get_by_slug`/`get` `event_rule`/`view`; `create` `event_rule`/`create`; `update` `event_rule`/`change`; `soft_delete` `event_rule`/`delete`; `publish` `event`/`publish`; `get_publication` `event-rule`/`view`; `preview_payload` `event`/`view`; `list_actions`/`get_action` `event-action`/`list`·`view`; archive `event-action-archive`/`list`·`view`. A 403 means the role lacks that exact grant; tell the user which one.
- Never send headers, tokens or `tenantId` to set the tenant; `args.tenantId` is checked but not used.

## config-item_event-rule

Not in the tool listing (gaps): the listing has **no `outputSchema` and no `annotations`**. Results are the raw API response (§4); the shapes below come from the reference doc. Side effects are classified from the doc: the four writes are ⚠️, everything else is read-only. How an HTTP error is flagged at the MCP layer (for example `isError`) is not documented — read `message`, `error_code` and `details` of whatever comes back. The tool also checks `cfg_data` save rules before sending; the shape of a tool-side rejection is not documented — show its message as-is.

### filter — exact-match list (§8.1)
Read-only. Exact column filters, ANDed; no sort, no total count, deleted-flagged rows not excluded.

| args | Type | Req. | Notes |
|---|---|---|---|
| `itemType` | string const `"event_rule"` | yes | |
| `id`, `createdBy`, `modifiedBy`, `parentItemId` | string (UUID) | no | a non-UUID fails with 500 `Failed to fetch config items by columns` |
| `slug`, `name` (case-sensitive), `description`, `fullPath` | string | no | exact match |
| `version`, `depth` | number | no | exact match |
| `enabled`, `isDeleted` | boolean | no | disabled rules are returned unless `enabled: true` is sent |
| `page` | integer | no | **1-based**, default 1 |
| `limit` | integer ≤ 100 | no | default 25; `0` → `[]`; negative → 500 |

Output: `data` = array of records with read keys `id`, `itemType`, `isDeleted`, `version`, `enabled`, `parentItemId` (always `null`), `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`.
Example: `{"operation":"filter","args":{"itemType":"event_rule","enabled":true}}`

### get_by_slug — read the draft by slug (§8.2)
Read-only. `args.slug` (string, required). Disabled rules are returned. Output `data` = one record (read keys above), `message` `Config item retrieved successfully`. Error: 404 `event_rule with slug "<slug>" not found` (also when the slug belongs to another config-item type).
Example: `{"operation":"get_by_slug","args":{"slug":"evr-customer-sync"}}`

### get — read the draft by id (§8.3)
Read-only. `args.id` (string, required). Errors: 404 `Config item not found`; 404 `Config item type mismatch: expected event_rule, got <type>`; 500 `Failed to fetch config item` (id not a UUID).

### list — paginated, sortable, searchable list with publish state (§8.4)
Read-only.

| args | Type | Notes |
|---|---|---|
| `fetchType` | `list` \| `paginated` | default `paginated`; `list` returns every row (`page`/`page_size` come back `null`) |
| `page` | integer | **0-based**, default 0 |
| `pageSize` | integer 1–100 | default 25 |
| `slugContains` | string | case-insensitive substring of `slug`; `%` `_` are wildcards |
| `search` | string | substring of `name` or `slug` |
| `sortModel` | JSON string or array `[{"field","sort":"asc"\|"desc"}]` | default `createdAt` desc |
| `filterModel` | JSON string, array of `{field, operator, value?}`, or `{items, logicOperator, quickFilterValues, quickFilterLogicOperator}` | fields are the read keys (camelCase); operators below |

Output: rows with `id`, `itemType`, `version`, `enabled`, `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `createdBy`, `modifiedAt`, `modifiedBy`, `parentItemId`, and **`is_published`** (true only when a published copy exists at the draft's current `version`); `pagination` `{page, page_size, total_records}` (exact). Error: 500 `Failed to fetch config items` (a value that can't be compared, e.g. a non-boolean against `enabled`).
Example: `{"operation":"list","args":{"slugContains":"customer","sortModel":[{"field":"modifiedAt","sort":"desc"}]}}`

### create — new draft rule (§8.5) ⚠️
**Writes. Confirm first → Review card (render, then wait).** Does not make the rule run.

| `args.data` | Type | Req. | Notes |
|---|---|---|---|
| `slug` | string | yes | `^[a-z][a-z0-9_-]{0,127}$`; unused by any config item of any type; immutable |
| `item_type` | string | yes | exactly `"event_rule"` |
| `cfg_data` | object | yes | at least `routing.source` and an `action` (see Shared mechanics) |
| `name` | string ≤ 255 | no | absent or `""` → the slug; `null` rejected |
| `description` | string ≤ 1000 or null | no | |
| `full_path` | string ≤ 500 | no | absent or `""` → the slug; sets `depth` |
| `enabled` | boolean or null | no | absent/null → `true` |
| `parent_item_id` | UUID string | no | existence not checked |

Never send `args.parameters.id` or `args.data.id` (`ID should not be provided for creation. Use PATCH for updates.`); `data.version` is ignored (starts at 1).
Output: 201, `data` with snake_case save keys (`id`, `item_type`, `is_deleted`, `deleted_at`, `version`, `enabled`, `name`, `description`, `slug`, `full_path`, `depth`, `cfg_data`, `created_at`, `created_by`, `modified_at`, `modified_by`, `parent_item_id`); `meta` `{action: "insert", id, slug, version, item_type}`. Keep `data.id` for update/disable.
Errors → next action: 400 `VALIDATION_FAILED` → list each `details[]` entry (`path`, `code`, `detail`) and fix with the user (codes in Shared mechanics). 500 `23505` (another event rule has the slug; the message gives its id) → offer to update that rule instead. 500 `22023` (slug used by another type) or `23514` (slug pattern) → ask for a new slug. 500 `22003` → `min_seconds_between_actions` or `priority` above 2147483647.

### update — replace a draft rule (§8.6) ⚠️
**Writes. Confirm first → Review card (render, then wait).** The live rule is unchanged until published.

| args | Type | Req. | Notes |
|---|---|---|---|
| `id` | string | yes | the draft id, from `get_by_slug` / `list` / `filter` |
| `data.slug` | string | yes | the **current** slug (cannot change) |
| `data.item_type` | string | yes | `"event_rule"` |
| `data.cfg_data` | object | yes | the **complete** rule: it replaces the stored `cfg_data` whole; any key left out is removed |
| `data.name`, `data.full_path` | string | no | omitted → kept; `""` fails with `23502` |
| `data.description` | string or null | no | `null` or `""` clears it |
| `data.enabled` | boolean | no | `true` re-enables; `null` fails with `23502` |
| `data.parent_item_id` | UUID string | no | cannot be cleared |
| `data.id`, `parameters.id` | UUID string | no | must equal `args.id` (`ID mismatch between URL and body.`); simplest is not to send them |

Version always becomes stored + 1; no concurrency check (last write wins). **An `id` that matches nothing creates a new rule** (`meta.action` `insert`), so always take the id from a read.
Output: 200, save keys as for create; `meta.action` `update`.
Errors: 500 `22023` `Slug mismatch for id …` (slug changed) or `Item type conflict for slug …` (id is another type); `VALIDATION_FAILED`; `23502`.

### soft_delete — disable the draft (§8.7) ⚠️
**Writes. Confirm first → Review card (render, then wait).** Sets `enabled: false`, version + 1. Not deleted (`isDeleted` stays `false`; still readable). **The published rule keeps running** until the rule is published again.
`args.id` (required). Send no `data` unless the user asks: any `data.slug` (must equal the stored slug), `cfg_data` (whole replace), `name`, `description`, `full_path`, `parent_item_id` sent are applied in the same save; `enabled`, `item_type`, `version`, `id` are ignored. Repeatable.
Errors: 404 `Config item not found` / `Config item type mismatch: expected event_rule, got <type>`; `VALIDATION_FAILED` (the stored `cfg_data` no longer passes — it can only be disabled with a valid `cfg_data`; fix via update); 500 `22023` slug mismatch.
To re-enable: `update` with `data.enabled: true`, then publish.

### publish — make the draft the rule that runs (§9.1) ⚠️ stage gate
**Changes what runs. Its own confirmation, after showing the saved draft → Review card (render, then wait).**
`args.slug` (required). No body. Copies the current draft as last saved, whatever its `enabled` state; no validator runs. First publish creates the published rule; later ones overwrite it and keep its `id`. Atomic: a failure leaves the previous published rule untouched. Re-publishing an unchanged draft succeeds.
Output: `message` `Event rule "<slug>" published successfully.`; `meta` `{id, slug, source, source_type}` (`id` = the published rule's id); `data.step_responses.row` = the published rule in snake_case (`version`, `enabled`, `tenant_id`, routing columns, `detailed_conditions`, `action`, `info`, …). Ignore `data.pub_id`, `data.statuses` and `data.has_warnings` — they are always `""`, empty and `false`.
Errors → next action:

| Code / message | Meaning → next action |
|---|---|
| 500 `ITEM_NOT_FOUND` | no config item has this slug → check the slug with `list` |
| 500 `ITEM_TYPE_INVALID` | the slug is another config-item type |
| 500 `MISSING_SLUG` | slug was only spaces |
| 500 `cfg_item "<tenant_slug>" has invalid or missing tenant slug` | `cfg_data.tenant_slug` names no config item → fix via update, or set it to `null` |
| 400 `EVENT_RUN_AS_INVALID` | `action.run_as_user_id` is not an existing, active user |
| 403 `EVENT_RUN_AS_NOT_AUTHORIZED` | a rule with `run_as_user_id` set cannot currently be published (§14) → set it to `null` via update, then publish |
| 500 with a five-character code | a stored draft value cannot be converted → re-save the draft with valid values via update |

### get_publication — read the published rule (§10.1)
Read-only. `args.slug` (required). `data` = the published rule, or `{}` when never published (not an error). Keys (camelCase): `id`, `slug`, `version`, `name`, `description`, `enabled`, `tenantId`, `singleActiveEnabled`, `minSecondsBetweenActions`, `source`, `sourceType`, `detailedConditions`, `action`, `info`, `createdAt`, `createdBy`, `modifiedAt`, `modifiedBy`, `domain`, `opType`, `result`. It does **not** return `document_type`, `storage_location`, `operation`, `job_status` or `item_slug`; for those use the publish response or the draft's `cfgData.routing`.

### preview_payload — show the event payload (§10.2)
Read-only; nothing is evaluated or recorded. Use it to find condition paths and values.

| args | Type | Req. |
|---|---|---|
| `source` | `transaction` \| `file` \| `job` | yes |
| `id` | UUID of that transaction, file or job | yes |

Output: **branch on `data.result`, not on HTTP status.** `success` → `data.data.payload`; `error` → `data.error_code` `NOT_FOUND`, `data.error_message` `No <source> found with id '<id>'.` (HTTP 200).
Payload keys: transaction `source`, `source_type`, `tenant_id`, `auth_context`, `transaction` `{id, transaction_target_type, domain, op_type_req, result, status, system, core_record_id}`, and when there is a core record `record`, `read_view`, `record_source`, `changes` (per attribute `{old, new}`), `xref`. File: `source`, `source_type`, `tenant_id`, `operation`, `file` `{…}`. Job: `source`, `source_type`, `tenant_id`, `job` `{…}`. The file preview always shows `operation` `change`; a real first save carries `new`.
Example: `{"operation":"preview_payload","args":{"source":"transaction","id":"0192a5e3-0d1c-7e2f-a031-4b5c6d7e8f90"}}`

### list_actions / list_archived_actions — fired action records (§10.3, §10.5)
Read-only. Same inputs and row shape; the archive holds older records (when records move there is not documented).

| args | Type | Notes |
|---|---|---|
| `page` | integer ≥ 0 | 0-based, default 0 |
| `pageSize` | integer 1–100 | default 25 |
| `sortModel` | as for `list` | default `createdAt` desc |
| `filterModel` | **array only** of `{field, operator, value?}`, ≤ 50 items, ANDed | operators `equals`, `contains`, `startsWith`, `endsWith`, `isEmpty`, `isNotEmpty`, `after`, `before`, `onOrAfter`, `onOrBefore`; scalar `value` only |
| `tenantId` | UUID | checked, not used |

Row keys: `id`, `createdAt`, `modifiedAt`, `tenantId`, `status`, `result`, `ruleId`, `eventType`, `source`, `referenceId`, `referenceType`, `coreRecordId`, `eventPayload`, `actionType`, `actionPayload` (`{rule_id, rule_slug, action, event}` + `input_data` for job actions), `claimedBy`, `claimedAt`, `info`, `ruleSlug`, `ruleName`. `pagination` adds `count_mode` (`exact` or `estimate`; `estimate` = approximate total).
Errors (strict filters): 400 `Unknown filter field "<field>"`; 400 `INVALID_VALUE` (array value, or a value that doesn't fit the field — e.g. an unknown `status`); 400 `BAD_REQUEST` (> 50 filters); 400 `TENANT_REQUIRED` (connection has no tenant).
Example: `{"operation":"list_actions","args":{"pageSize":50,"filterModel":[{"field":"ruleSlug","operator":"equals","value":"evr-customer-sync"},{"field":"result","operator":"equals","value":"error"}]}}`

### get_action / get_archived_action — one action record (§10.4, §10.6)
Read-only. `args.id` (UUID, required; `id` from a list row). Errors: 400 `Invalid UUID`; 404 `Event action not found` / `Event action archive not found`.

## Shared mechanics

- **Key styles are mixed — copy them as shown.** Write keys are snake_case (`data.cfg_data`, `full_path`). Draft reads are camelCase (`cfgData`, `fullPath`) except `is_published` on `list`. Save and publish responses are snake_case. `get_publication` and action records are camelCase (`singleActiveEnabled`, `ruleSlug`), but nested `actionPayload` and payloads are snake_case. Tool `args` for filters/paging are camelCase (`itemType`, `pageSize`, `slugContains`).
- **Error envelope:** `{data: null, meta, status, error: true, message, details?, error_code?}`; permission denials are `{"error": "..."}` with HTTP 403. Several client mistakes return **500** with an `error_code` (`23505`, `22023`, `23514`, `23502`, `22003`, publish codes): branch on `error_code` and `message`, not status.
- **Validator `details[]`** (`VALIDATION_FAILED`): `{path, code, detail, severity: "error", remediation, proposed?}`; `path` is a JSON Pointer under `/cfg_data`. Codes: `ROUTING_REQUIRED`, `INVALID_SOURCE`, `ROUTING_FIELD_NOT_FOR_SOURCE`, `INVALID_ROUTING_OP_TYPE`, `INVALID_ROUTING_RESULT`, `INVALID_ROUTING_JOB_STATUS`, `INVALID_FILE_OPERATION`, `TYPE`, `MIN_SECONDS_NONNEGATIVE`, `INVALID_DETAILED_CONDITIONS_LOGIC`, `EXPRESSION_REQUIRED_FOR_EXPRESSION_LOGIC`, `INVALID_CONDITION_SHAPE`, `CANONICAL_CRITERIA_TRANSACTION_ONLY`, `CONDITION_OPERAND_REQUIRED`, `CONDITION_ATTRIBUTE_REQUIRED`, `CONDITION_OP_REQUIRED`, `INVALID_CONDITION_OP`, `INVALID_CONDITION_ID_FOR_EXPRESSION`, `VALUE_REQUIRED_FOR_OP`, `VALUE_MUST_BE_ARRAY_FOR_OP`, `DUPLICATE_CONDITION_ID`, `ACTION_REQUIRED`, `INVALID_ACTION_TARGET_TYPE`, `ACTION_TARGET_SLUG_REQUIRED`, `INVALID_ACTION_PRIORITY`, `INVALID_ACTION_TRANSACTION_OP`, `INVALID_ACTION_TRANSACTION_DATA`, `INVALID_ACTION_LATENCY`, `INVALID_ACTION_RUN_AS`. Warnings are never returned.
- **`cfg_data.routing` (§6.3):** `source` required. Allowed keys per source — transaction: `source`, `source_type` (`domain`, `not_set`), `domain`, `op_type` (`insert`, `update`, `upsert`, `delete`, `merge`, `link`, `bundle_header`, `no_op`, `undelete`, `purge`), `result` (`not_set`, `success`, `warning`, `error`, `skipped`, `cleared`, `canceled`); file: `source`, `source_type` (`content`, `attachment`, `import`, `export`, `output`, `log`), `domain`, `document_type`, `storage_location`, `operation` (`new`, `change`, `delete`); job: `source`, `source_type` (config-item type, e.g. `script`), `item_slug`, `job_status` (`pending`, `processing`, `cancel_requested`, `complete`), `result`. Values are strings or null; `""` = unset = matches anything. Any other non-empty key → `ROUTING_FIELD_NOT_FOR_SOURCE`. `operation` `delete` never fires (no event carries it).
- **`cfg_data.detailed_conditions` (§6.4, §6.8):** `{logic, expression, conditions}`. `logic` `all` (default) \| `any` \| `expression`; with `expression`, `expression` is required and every condition `id` must match `^c[0-9]+$`; write it with ids, `and`, `or`, `not`, parentheses only, e.g. `(c1 and c2) or not c3` (syntax is checked only at runtime; a bad one silently never fires). Ids must be unique. No conditions → always fires.
  - **Legacy** `{id?, attribute, op, value?, json_path?}`: `attribute` is a dotted path into the payload (e.g. `record.status`); `value` required (not null/`""`) for every `op` except `is_null`/`is_not_null`; an array for `in`/`not_in`. Compared as text; numeric when both are numbers.
  - **Canonical** `{id?, left, op, right}` — **transaction rules only**. Operand `{source, value?, attribute?, element?}`: `source` `literal` (`value`), `record` (`attribute` path), `changes` (`attribute` + `element` `old`/`new`), `expression` (`value` like `record:priority`), `settings`; `transition`, `target`, `input`, `refkey` resolve to null.
  - The **first** condition decides the form for the whole list: don't mix legacy and canonical.
- **`cfg_data.action` (§6.5):** *Job action* (no `action_type`, or anything but `transaction`): `target_type` `"job"` (required), `target_slug` (required; the config item the job runs; existence never checked — a wrong slug only shows up as `error` action records), `priority` (integer ≥ 0, default 5), `worker`, `queue_name`, `include_full_event_data` (default true), `input` (copied verbatim, no placeholder substitution), `label_template` (unused); `run_as_user_id` must be absent/null. *Transaction action*: `action_type` `"transaction"`, `op` (or `operation`) `insert`\|`update`\|`upsert`\|`delete`\|`noop` (required), `domain` (default: the event's domain), `data` (object: target attribute → operand; dotted keys nest), `latency` `synchronous` (default) \| `asynchronous`, `settings`, `core_record_id`, `version_token`, `run_as_user_id` (UUID or null — leave null, see publish).
- **Other `cfg_data`:** `tenant_slug` (string or null; at publish must be the slug of an existing config item), `single_active_enabled` (boolean, default false), `min_seconds_between_actions` (integer ≥ 0 or null), `info` (any JSON, stored, never used). Unknown top-level keys are stored and ignored.
- **Reading action records (§6.8):** `status` `pending` + `result` `not_set` = dispatch in progress. `complete` + `success` = job created (or the target's own concurrency settings skipped it), or child transaction accepted/queued (`info.action_result`, `info.child_tx_id`). `complete` + `skipped` = throttled (`info.reason` `single_active_enabled` or `min_seconds_between_actions`). `complete` + `error` = job creation or child transaction failed (`info.error_code`, `info.error_message`, `info.error_detail`). **No record** = the conditions didn't match (or the rule didn't route/run) — nothing is recorded then.

Example `cfg_data` (job action, §6.9 A):
```json
{"single_active_enabled": true, "min_seconds_between_actions": 60,
 "routing": {"source": "transaction", "source_type": "domain", "domain": "customer", "op_type": "upsert", "result": "success"},
 "detailed_conditions": {"logic": "all", "conditions": [{"id": "c1", "attribute": "record.status", "op": "in", "value": ["active", "pending"]}]},
 "action": {"target_type": "job", "target_slug": "scr-sync-customer", "priority": 5, "include_full_event_data": true, "input": {"_parameters": {"mode": "full"}, "_data": {}}}}
```

## Workflows

**Find and read a rule.** `list` (`search` / `slugContains`) or `get_by_slug` → show name, slug, enabled, version, `is_published`, and the rule in plain words. For "what is live", `get_publication`.

**Create an event rule.**
1. Ask what should trigger it (source, domain/operation/result or file/job filters), any conditions, and the action (job: `target_slug`; transaction: `op`, `domain`, `data`). Ask for a slug (suggest one like `evr-<purpose>`) and name.
2. If conditions need payload paths, offer `preview_payload` on a real transaction/file/job id.
3. Build `cfg_data`; check routing keys against the source and the condition form against the source before showing anything.
4. ⚠️ `create` → Review card (render, then wait).
5. Report the saved `id`, `slug`, `version`. Say it is a draft that does not run yet. **Offer: Publish an event rule.** Stop.

**Change an event rule.**
1. `get_by_slug` → take `id`, current `slug` and the full `cfgData`.
2. Apply the user's change to a copy of the whole `cfgData`; send it as `data.cfg_data` with the same slug.
3. ⚠️ `update` → Review card showing old → new (render, then wait).
4. Report the new `version`; say the live rule is unchanged. **Offer: Publish an event rule.** Stop.

**Publish an event rule.**
1. `get_by_slug` (draft: version, enabled, rule) and `get_publication` (live version, or never published). If `action.run_as_user_id` is set, stop and explain it must be null first.
2. ⚠️ `publish` → Review card with the **saved draft** and what it replaces (render, then wait).
3. Verify: `get_publication` → `version` equals the draft's `version` and `enabled` is what the user expects (or `list` shows `is_published: true`). Report that, not just the publish message.

**Stop (disable) a rule.**
1. `get_by_slug` → `id`; `get_publication` → is it live?
2. ⚠️ `soft_delete` → Review card (render, then wait). Report: draft disabled, **still running if it was published**.
3. STOP — continue only on a separate yes. Offer: publish the disabled draft to stop it running → ⚠️ `publish` → Review card (render, then wait) → verify `get_publication` shows `enabled: false`.

**Re-enable a rule.** `get_by_slug` → ⚠️ `update` with `data.enabled: true` (same slug, complete `cfg_data`) → Review card (render, then wait) → report → offer Publish (separate gate).

**Why didn't my rule fire? / What did it do?**
1. `get_publication`: `{}` = never published; `enabled: false` = stopped; version behind the draft = latest edits not live.
2. Compare routing with the event (source, domain, `op_type`, `result`, …).
3. `list_actions` filtered by `ruleSlug` (add `result` `error`/`skipped`, `createdAt` `onOrAfter`), newest first; then `get_action` for detail; use the archive for older records.
4. No record → conditions didn't match: `preview_payload` on the `referenceId`/transaction id and evaluate each condition against it in plain words. `skipped` → throttling. `error` → read `info` (e.g. unknown `target_slug`).

## User phrasing → call

| User says | Call |
|---|---|
| "show my automation events / triggers" | `list` (`fetchType` `paginated`) |
| "find the customer sync trigger" | `list` with `search` `customer` |
| "show evr-customer-sync" | `get_by_slug` |
| "which rules are disabled" | `filter` `{itemType: "event_rule", enabled: false}` |
| "is it live / what's published" | `get_publication` (+ `list` `is_published`) |
| "when a customer is upserted, run the sync script" | Create workflow: routing `transaction`/`customer`/`upsert`, job action `target_slug` |
| "when an order is inserted, create a task" | Create workflow: transaction action `op` `insert`, `domain` `task` |
| "only when status is active" | add legacy condition `record.status` `eq` `active` (or canonical on transaction rules) |
| "at most once a minute per record" | `min_seconds_between_actions: 60` (via update) |
| "push it live / activate it" | Publish workflow |
| "turn it off / stop that trigger / delete it" | Stop workflow (`soft_delete`, then offer `publish`) |
| "what does the event payload look like for this transaction" | `preview_payload` `{source: "transaction", id}` |
| "did it fire / show failed runs" | `list_actions` with `ruleSlug` + `result` filters |
| "show old firings from last month" | `list_archived_actions` with `createdAt` `onOrAfter` |

## Pitfalls

- **Draft ≠ live.** Every save (including disable) leaves the published rule as it was and makes `is_published` false until republished.
- **Disable doesn't stop a published rule** and doesn't delete anything; there is no delete or unpublish. Publish the disabled draft to stop it.
- **Update replaces `cfg_data` whole** and needs the current slug; always start from a fresh `get_by_slug`. An unknown `id` silently creates a new rule.
- **`filter` pages are 1-based; `list` and action lists are 0-based.**
- **Malformed `sortModel`/`filterModel` on `list` is ignored without error** → results look unfiltered. Action lists are strict instead (400) and accept only the array form; the object form is not used there.
- **Canonical conditions only work on `transaction` rules**; file and job rules use legacy `{attribute, op, value}`. Don't mix forms in one rule.
- **`target_slug` and `domain` are never checked** at save or publish; mistakes surface only as `error` action records.
- **`run_as_user_id`**: a rule that sets it cannot currently be published (`EVENT_RUN_AS_NOT_AUTHORIZED`); keep it null.
- **`tenant_slug`** must name an existing config item at publish time, or publish fails.
- **Expression syntax is not validated** at save; a bad expression means the rule never fires and nothing is recorded.
- **`get_publication` omits file/job routing fields** (`document_type`, `storage_location`, `operation`, `job_status`, `item_slug`).
- **`preview_payload` "not found" is HTTP 200** with `data.result` `error`.
- **Permission names differ by family** (`event_rule`, `event-rule`, `event`, `event-action`, `event-action-archive`); a role may need several. A role's grants for `update` (`change`) and for `get_publication`/action records may need to be added by name.
- **The duplicate-slug message** says `Provide _parameters.id to update the existing record (id=<id>)`; with this tool, use `update` with `args.id` set to that id.
