---
name: manage-picklist
description: Find, read, list, create, update, disable (soft-delete), publish, inspect and resolve Pivotly picklists (value, label and description options, static or sourced from a domain, a data view, a workflow or a script) through the Pivotly MCP tool config-item_picklist. Use it whenever someone mentions a picklist, dropdown or select options, an option list or a lookup list in Pivotly, even indirectly, e.g. add a picklist for order status, what options does pkl-order-status have, add On hold to the status dropdown, make this picklist pull technicians from a data view, publish the picklist, why does the dropdown still show the old values, show the publish history, resolve the picklist for this record, disable that picklist, PICKLIST_NOT_FOUND, SLUG_DENORM_MATCH.
category: core
---

```skill
category: core
```

# Manage Pivotly picklists

Covers the full picklist lifecycle through one MCP tool, `config-item_picklist`: author (create, update, soft-delete), publish, inspect (publication history, published values) and resolve. `§` numbers cite the internal picklist API reference (doc_revision 2026-10-06). That doc is not shipped with this plugin; everything needed is in this skill.

## Safety / confirmation policy

- **Never write without the user's explicit yes.** The writes are `create`, `update`, `soft_delete` and `publish`. Every one of them is ⚠️ and shows the Review card first; the tool is called only after a button click or a reply approving *that* card.
- **Every ⚠️ step renders the Review card with `show_widget`; Markdown only when that tool is unavailable or the call fails.**
- **One confirmation per call, one gate per stage.** Saving (`create` / `update` / `soft_delete`) and going live (`publish`) are separate stages. A yes covers one call, never a chain.
- **Never advance a stage unasked.** "Create X" ends at `create`: report the saved row, then *offer* publish. Even "create and publish X" in one sentence is two gates: save, show the saved result, then a separate publish card.
- **Verify before reporting.** After `publish`, read `list_publications` (and `list_published_values` for `static`) and report what they say, not just the call's success.
- Read-only operations (`filter`, `get_by_slug`, `get`, `list`, `list_publications`, `list_published_values`, `resolve`) need no confirmation.
- Ask for any missing value (slug, source, domain, view slug, options) **before** the card, so the card shows the exact payload that will be sent. No `<placeholder>` in a card.

## Review card

Every ⚠️ step shows this card and waits for the reply. Never call the tool before it.

**Render procedure (required, in this order):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]` (platform `desktop` unless the client is mobile), silently.
3. Call `show_widget` with the HTML card below and a specific `title` such as `review_create_pkl_order_status` or `review_publish_pkl_order_status`.
4. End the turn. Don't restate the card in prose (one short line at most). Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback. Never put `<details>` or HTML in the fallback.

**Plain words** (visible summary and All settings only; Markdown preview and JSON keep exact names)
| Source value | Say |
|---|---|
| `source.type` `static` (or absent) | Fixed list |
| `source.type` `domain_query` | Records from domain `<domain>` |
| `source.type` `data_view` | Rows from data view `<view_slug>` |
| `source.type` `workflow` / `script` | Workflow / Script source (stored, not resolved) |
| `value` / `label` / `description` | Stored value / Option shown / Note |
| `value_attribute` (default `id`) | Value from |
| `label_attribute` (default `name`) | Label from (also sort and search) |
| `description_attribute` | Note from |
| `filter_criteria.conditions[]` op `eq` / `neq` / `in` / `contains` | equals / not equal / one of (comma list) / contains |
| `${record:<key>}` | the record's `<key>` |
| parameter type `text` / `integer` / `numeric` / `uuid` / `boolean` / `date` / `timestamptz` | Text / Whole number / Number / ID / Yes/No / Date / Date & time |
| `enabled: true` / `false` | Enabled / Disabled |

**Icon:** picklist → `ti-list` (Tabler outline, never `-filled`).

**Summary column headers:** `static` options → "Option shown" | "Stored value · note"; other sources, soft-delete and publish → "Setting" | "Value".

**What each card shows visibly**
- `create` / `update`: title = `name` (or slug); subtitle "New picklist · {description}" or "Update picklist · version {n} → {n+1}". Rows = every option (static) or Source, Domain / Data view, Value from, Label from, Note from, Filters, Parameters. Settings line: slug, Enabled/Disabled. Warning on update: "Replaces the whole definition; options go live only after the next publish."
- `soft_delete`: subtitle "Disable · {slug}"; rows Picklist, Now → Disabled, Version → {n+1}. Warning: "Still listed, still publishes and resolves; consumers must check enabled."
- `publish`: built from a fresh read of the **saved** item, not an earlier payload. Rows Source, Saved version, Options to publish (static: count of entries with a non-empty `value`), Currently published (count from `list_published_values`). Warning for `static`: "Replaces all currently published values." For other sources: "Records a publication entry only; options stay live-read."

**HTML card** (the `widget_code` for `show_widget`; theme colors only through CSS variables, font weights 400/500 only; one header pair, then one summary row pair per item). Keep the `<style>` block and the closing `<script>` exactly as written; fill only the `{…}` parts:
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
    <i class="ti ti-list" style="font-size:20px;margin-top:2px;color:var(--text-secondary)" aria-hidden="true"></i>
    <div>
      <p style="margin:0;font-weight:500">{Target display name}</p>
      <p style="margin:0;font-size:13px;color:var(--text-secondary)">{What happens} · {description}</p>
    </div>
  </div>
  <div style="border-top:0.5px solid var(--border);margin:14px 0 12px"></div>
  <div style="display:grid;grid-template-columns:1fr 1fr;row-gap:8px;font-size:13px">
    <span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">{Column 1 header}</span><span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">{Column 2 header}</span>
    <span style="color:var(--text-secondary)">{Label}</span><span style="font-weight:500">{Plain value} · {note}</span>
  </div>
  <p style="font-size:13px;color:var(--text-secondary);margin:14px 0 0">{notable settings, joined with ·}</p>
  {only if it replaces, disables or affects live options:}
  <p style="font-size:13px;color:var(--text-warning);margin:6px 0 0">{warning, one line}</p>
  <div style="display:flex;gap:8px;margin-top:14px">
    <button onclick="sendPrompt('Yes, {operation} {target}')">{Verb} picklist ↗</button>
    <button onclick="sendPrompt('I want to change something in {target}')">Request changes ↗</button>
  </div>
</div>
<details class="rc-panel"><summary>All settings</summary>
  {repeat per group: Identity (slug, name, description, full_path, parent_item_id, enabled), Source, Options, Filters, Parameters}
  <p class="rc-group">{Group}</p>
  <div class="rc-kv"><span class="k">{Label}</span><span>{plain value, or <code>exact_id</code>}</span>{…one pair per setting}</div>
</details>
<details class="rc-panel"><summary>Markdown preview</summary>
  {one table per list: source.values (value | label | description), parameters (name | type | default | required), filter_criteria.conditions (attribute | op | value)}
  <table class="rc-md"><thead><tr><th>{exact key}</th>{…}</tr></thead><tbody><tr><td><code>{exact value}</code></td>{… "—" when unset}</tr></tbody></table>
  {then the remaining scalar keys:}
  <table class="rc-md"><thead><tr><th>key</th><th>value</th></tr></thead><tbody><tr><td><code>{data.slug}</code></td><td><code>{exact value}</code></td></tr></tbody></table>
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
Example visible part for a new static picklist: `ti-list` · "Order status" · "New picklist · Lifecycle states of a sales order"; header "Option shown" | "Stored value · note"; rows Open → "open", In progress → "in_progress", Closed → "closed · No further changes allowed"; settings "pkl-order-status · Enabled"; buttons "Create picklist ↗" and "Request changes ↗". Proceed labels: "Create picklist ↗", "Update picklist ↗", "Disable picklist ↗", "Publish picklist ↗".

**Markdown fallback (only when the render procedure can't run):**
> **{Target display name}**
> {What happens} · {description}
>
> | Option shown | Stored value · note |
> |---|---|
> | {Label} | **{value} · {note}** |
>
> {notable settings, joined with ·} · {warning, if any}
>
> Reply **yes** to {verb} picklist, or **show settings** / **show markdown** / **show JSON** to see more.

On request: settings as a two-column Markdown table (Setting | Value), markdown as rendered Markdown tables with exact names in backticks, JSON in a fenced ` ```json ` block.

## Mental model

- A **picklist** is a versioned config item (`item_type` `"picklist"`, globally unique `slug`, convention `pkl-`) listing options for other config items, e.g. a form field's choices. Each option is a `value`, a `label` and an optional `description`.
- `cfg_data.source.type` says where options come from: `static` (inline `source.values`), `domain_query` (records of `source.domain`), `data_view` (rows of `source.view_slug`, fed by `cfg_data.parameters`), `workflow` / `script` (stored only; resolve returns a deferred marker).
- Identity: `id` (uuid) for `get` / `update` / `soft_delete`; `slug` for everything else. Slug and item type are immutable.
- Lifecycle (doc terms): **author** (create / update / soft-delete) → **publish** → **inspect** (publications, published values) → **resolve** (current options at runtime).
- Saving never publishes and never contacts the source. For `static`, resolve returns the **published** values once any exist, so inline edits show only after the next publish. `domain_query` and `data_view` are read live at resolve; publishing them only records a publication entry.
- Soft-delete only disables (`enabled: false`); the item stays visible and still publishes and resolves. There is no hard delete and no undelete; re-enable with `update` and `enabled: true`.

## Prerequisites

- The Pivotly MCP server must be connected and the user signed in. Clients see the tool as exactly `config-item_picklist` (no server prefix).
- The caller's roles must grant on object type `picklist`: `list` (filter, list), `view` (get_by_slug, get, list_publications, list_published_values), `create`, `change` (update), `delete` (soft_delete), `publish`, `resolve`. A 403 means a missing verb; tell the user, don't retry.
- Not documented in the tool listing: how the server supplies `Authorization: Bearer <JWT>`, `X-Tenant-Id` and `X-App-Slug`. There are no args for them; never ask the user for a token.

## The tool: `config-item_picklist`

Input `{ operation, args }`. `operation` (required) is one of `filter | get_by_slug | get | list | create | update | soft_delete | publish | list_publications | list_published_values | resolve`. `args` omitted = `{}`; unknown `args` keys are rejected (`additionalProperties: false`). No `outputSchema` or annotations are published; per the tool description, results are the **raw API response** (shapes below, from the doc).

| Operation | REST (§) | Side effects | Required args |
|---|---|---|---|
| `filter` | GET /v3/config-items (§8.1) | read-only | `itemType: "picklist"` |
| `get_by_slug` | GET /v3/config-items/picklist/by-slug/{slug} (§8.2) | read-only | `slug` |
| `get` | GET /v3/config-items/picklist/{id} (§8.3) | read-only | `id` |
| `list` | GET /v3/config-items/picklist (§8.4) | read-only | — |
| `create` | POST /v3/config-items/picklist (§8.5) | ⚠️ creates version 1 | `data` |
| `update` | PATCH /v3/config-items/picklist/{id} (§8.6) | ⚠️ replaces definition; unknown id creates | `id`, `data` |
| `soft_delete` | DELETE /v3/config-items/picklist/{id} (§8.7) | ⚠️ disables, version +1 | `id` |
| `publish` | POST /v3/picklists/{slug}/publish (§9.1) | ⚠️ go-live; static replaces published values | `slug` |
| `list_publications` | GET /v3/picklists/{slug}/publications (§9.2) | read-only | `slug` |
| `list_published_values` | GET /v3/picklists/{slug}/values (§9.3) | read-only | `slug` |
| `resolve` | POST /v3/process-engine/picklist/resolve (§10.1) | read-only | `slug` |

**`args` properties** (exactly the schema's):

| Arg | Type | Used by | Notes |
|---|---|---|---|
| `itemType` | const `"picklist"` | filter | Required for filter; missing → 403. |
| `id` | string (uuid) | get, update, soft_delete; filter | Path id; a non-uuid fails with 500. filter: exact match. |
| `slug` | string | get_by_slug, publish, list_publications, list_published_values, resolve; filter | Exact, case-sensitive. |
| `name`, `description`, `fullPath`, `createdBy`, `modifiedBy`, `parentItemId` | string | filter | Exact, case-sensitive equality. `createdBy` / `modifiedBy` must be full uuids. |
| `version`, `depth` | number | filter | Whole number. |
| `enabled`, `isDeleted` | boolean \| string | filter | `true`/`false`/`"1"`/`"0"`; `isDeleted` is always false for picklists. |
| `page` | number | filter (≥ 1, default 1), list (≥ 0, default 0) | One-based on filter, zero-based on list. |
| `limit` | number \| string | filter (≤ 100, default 25; 0 → `[]`), resolve (1–200) | |
| `fetchType` | `list` \| `paginated` | list | `list` returns every row; `page`/`pageSize` ignored. |
| `pageSize` | number | list | 1–100, default 25. |
| `slugContains` | string | list | Case-insensitive substring on slug; `%` `_` are wildcards. |
| `search` | string | list, resolve | list: substring on `name` or `slug`. resolve: prefix match on label/description, `*` = any run. |
| `sortModel` | `[{ field, sort: asc \| desc }]` or JSON string | list | Invalid → silently ignored; default `createdAt` desc. |
| `filterModel` | items array or `{ items, logicOperator?, quickFilterValues?, quickFilterLogicOperator? }`, or JSON string | list | Invalid → silently ignored. |
| `data` | object | create, update (required); soft_delete (optional) | Item envelope + `cfg_data` (below). |
| `parameters` | object or `[{ name, value? }]` | resolve; create / update / soft_delete | resolve: parameter values. Writes: request options `{ id? }` (create: forbidden; update: = path id; soft_delete: ignored). |
| `record_context` | object | resolve | Values for `${record:<key>}`. |
| `caller_state` | object | resolve | Used only when `record_context` is absent. |
| `offset` | number \| string | resolve | ≥ 0, default 0. |
| `count_mode` | `none` \| `exact` \| `estimate` \| `auto` | resolve | No visible effect. |

### Read operations: `filter`, `get_by_slug`, `get`, `list`

- `filter`: exact-match lookup, AND-combined, one unpaginated page, no guaranteed order. `{ "operation": "filter", "args": { "itemType": "picklist", "enabled": true, "limit": 50 } }`
- `get_by_slug` / `get`: one item. 404 `picklist with slug "<slug>" not found` / `Config item not found` / `Config item type mismatch: expected picklist, got <type> not found` → tell the user, offer `list` with `search`.
- `list`: search, filter, sort, page. `{ "operation": "list", "args": { "search": "status", "pageSize": 25, "sortModel": [{ "field": "name", "sort": "asc" }] } }`. Response adds `pagination = { page, page_size, total_records }`.
- All return **read records** (camelCase): `id`, `itemType`, `isDeleted`, `version`, `enabled`, `parentItemId` (always `null`, see Gaps), `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`. Disabled picklists are included; filter on `enabled` to hide them.
- Filterable/sortable fields for `list`: the 19 read-record keys. Operators: `contains`, `doesNotContain`, `startsWith`, `endsWith`, `equals`, `is`, `=`, `doesNotEqual`, `not`, `!=`, `>`, `>=`, `<`, `<=`, `after`, `onOrAfter`, `before`, `onOrBefore`, `isEmpty`, `isNotEmpty`, `isAnyOf`. A value the field can't accept → 500 `Failed to fetch config items`.
- Fields that feed later calls: `id` (update, soft_delete), `slug` (publish, resolve), `cfgData` (resend as `cfg_data` on update), `version` (card subtitle).

### `create` ⚠️ (author stage; Review card, then wait)

- `args.data` required fields: `slug` (1–128 chars, `^[a-z][a-z0-9_-]{0,127}$`, not starting with `sys_`, globally unused across all config item types), `item_type` (exactly `"picklist"`), `cfg_data` (object, rules below).
- Optional: `name` (≤ 255; default = slug), `description` (≤ 1000 or null), `full_path` (≤ 500; default = slug), `parent_item_id` (uuid; never null), `enabled` (default `true`). `version` is ignored (always 1). Never send `data.id` or `parameters.id` (400 `ID should not be provided for creation. Use PATCH for updates.`).
- Returns 201 with the **save row** (snake_case): `id`, `item_type`, `is_deleted`, `deleted_at`, `version` (1), `enabled`, `parent_item_id`, `name`, `description`, `slug`, `full_path`, `depth`, `cfg_data`, `created_at`, `created_by`, `modified_at`, `modified_by`; `meta = { action: "insert", id, slug, version, item_type }`.
- Does not publish. Offer: "Publish a picklist".

```json
{ "operation": "create", "args": { "data": { "slug": "pkl-order-status", "item_type": "picklist", "name": "Order status",
  "cfg_data": { "source": { "type": "static", "values": [ { "value": "open", "label": "Open" }, { "value": "closed", "label": "Closed" } ] } } } } }
```

### `update` ⚠️ (author stage; Review card, then wait)

- **Full resubmission.** Always send `args.id` plus `args.data.slug` (the CURRENT slug), `args.data.item_type` (`"picklist"`) and the **complete** `args.data.cfg_data`, which replaces the stored one wholesale (keys left out are removed). Read first, then edit the read `cfgData`.
- Optional envelope fields are patched one by one (omitted = kept): `name` (blank → `REQUIRED`), `description` (blank → null), `full_path` (blank → 500 `23502`), `parent_item_id` (cannot be cleared), `enabled` (boolean; `null` → 500 `23502`). `data.id` / `parameters.id`, if sent, must equal `args.id` (400 `ID mismatch between URL and body.`).
- No optimistic lock: `version` is ignored, last write wins.
- ⚠️ **An `id` that matches nothing creates a new picklist** (200, `meta.action: "insert"`, version 1). Only use an `id` taken from a read.
- Returns the save row; `meta.action` `update`. Published values are unchanged until the next publish. Offer: "Publish a picklist".

### `soft_delete` ⚠️ (author stage; Review card, then wait)

- `args.id` only is required. Sets `enabled: false`, version +1; `is_deleted` stays false. The item still appears in reads, still publishes and resolves, and its published values stay.
- It **re-saves and re-validates** the stored `cfg_data`. A picklist saved under older rules (top-level `source_type`, a parameter `overridable`) fails with `INVALID` until a corrected `args.data.cfg_data` is sent. Optional `data.slug` must equal the stored slug. Without `data.cfg_data`, 16+-digit integers in it are re-saved as strings.
- 404 `Config item not found` → re-check the id with `get_by_slug`.

### `publish` ⚠️ (go-live stage; its own Review card built from the saved item, then wait)

- `args.slug` required; no body. Publishes the highest saved version; `enabled` is not checked.
- `static`: removes **all** published values of the slug, then publishes each object entry of `source.values` with a non-empty `value` (`label` defaults to the value; `ordinal` = array position; all stored as text). Missing `source`/`values` publishes nothing and still clears old values.
- `domain_query`, `data_view`, `workflow`, `script`: published values unchanged; only a publication entry is recorded (`value_count` 0).
- Success: `data` `{}`, `meta = { picklist_slug, source_type, value_count, pub_id }`, `message` `Picklist "<slug>" published successfully (<n> values).`
- Failures (500): `MISSING_PARAM` (blank slug), `PICKLIST_NOT_FOUND`, `INVALID_VALUES` (`source.values` not an array), `23505` (two entries with the same `value` text; old values kept). These except `MISSING_PARAM` are also recorded as a publication entry with `status` `error`.

### `list_publications` / `list_published_values` (read-only)

- `list_publications`: latest 20 entries, newest first: `id`, `picklist_slug`, `source_type`, `value_count`, `status` (`complete` \| `error`), `published_at`, `published_by`, `error_message`. Unknown slug → `[]`.
- `list_published_values`: active published values by `ordinal`: `id`, `picklist_slug`, `value`, `label`, `description`, `ordinal` (gaps possible), `is_active` (always true). Never published → `[]`.

### `resolve` (read-only)

- `args.slug` required; optional `parameters`, `record_context` (or `caller_state`), `search`, `limit`, `offset`, `count_mode`.
- `static`: published values if any exist (message ends `published).`), otherwise inline `source.values` exactly as stored (unnormalized, including entries publish would skip).
- `domain_query`: records of `source.domain`; `value` = value attribute (default `id`), `label` = label attribute (default `name`), `description` only if configured; sorted by label. Filters AND-combined: `filter_criteria.conditions` (when non-empty; `${record:<key>}` looked up in record context merged with `parameters`, missing key drops the condition), else each `parameters` key as attribute-equals (attribute names, not `p_` names); plus `source.filter`; plus search.
- `data_view`: each declared `cfg_data.parameters` entry gets the caller's value (key present, even null), else its `default`, else nothing; undeclared caller keys are dropped. The data view then applies its own defaults (a caller `null` falls back to the **data view's** default). `${...}` values are evaluated (`record` = record context; `context` has `user_id`, `tenant_id` always null). Sorted by label, nulls last.
- `workflow` / `script`: `data = { source_type, slug, deferred: true }`.
- Paging: with search, `offset`/`limit` page every type (`limit` default 50). Without search, `static` and `domain_query` return all; `data_view` returns `limit` (default 200) from `offset`.
- Response: `data = { values: [{ value, label, description }], source_type }`; `meta = { picklist_slug, source_type, resolve_current_value_only: false, search_applied }`.

```json
{ "operation": "resolve", "args": { "slug": "pkl-technicians-by-region",
  "parameters": [ { "name": "p_region_id", "value": "5b6c7d8e-9f0a-4b1c-8d2e-3f4a5b6c7d8e" } ], "search": "al", "limit": 20 } }
```

## cfg_data rules (validated at save, §6)

- `source` (object; not required). `source.type`: `static` \| `domain_query` \| `data_view` \| `workflow` \| `script` (absent/null/`""` = static at save; but `""` makes resolve fail `UNKNOWN_SOURCE` — don't author it).
  - `static`: `source.values` = `[{ value, label?, description? }]`. Values must be unique and non-empty to publish.
  - `domain_query`: `source.domain` required; optional `value_attribute`, `label_attribute`, `description_attribute`, `filter` (`{ <attribute>: value }` equality).
  - `data_view`: `source.view_slug` required; optional attribute keys as above.
  - `workflow` / `script`: `source.slug` required.
  - `cache_ttl`: stored only, unused.
- `parameters` (array, null rejected): `[{ name, type?, default?, required?, test_value? }]`. `name` matches `^p_[a-z][a-z0-9_]*$` and is unique; `type` one of `text`, `integer`, `uuid`, `boolean`, `numeric`, `date`, `timestamptz`; `default` a string (literal or `${...}`) or null. Used only by `data_view`; the name must equal the data view's parameter name. Never send `overridable` (retired).
- `filter_criteria` (domain_query only): `{ conditions: [{ attribute, op?, value? }] }`, `op` one of `eq` (default), `neq`, `in`, `contains`; `value` a literal or exactly `${record:<key>}`. Never `null` for `conditions`.
- `slug` (optional copy): must equal the outer slug (`SLUG_DENORM_MATCH`). `source_type` at top level is retired: never send it (`LEGACY_TOP_LEVEL_SOURCE_TYPE`). Don't author `_runtime`.

## Errors → next action

Platform rejections arrive as **HTTP 500**; branch on `error_code` and `details[].code`, never on the status. 403 denials have a bare `{ "error": "..." }` body.

| Signal | Meaning | Next action |
|---|---|---|
| 400 + `details[].code` (`invalid_type`, `too_small`, `too_big`, `invalid_format`, `invalid_value`, `invalid_union`) | Request shape wrong (`details[].field` names it) | Fix the arg, show a new card for writes. |
| 400 `Item type mismatch…` / `ID should not be provided…` / `ID mismatch between URL and body.` | Envelope mistake | Fix and re-card. |
| 401 / 403 | Not signed in / missing verb | Tell the user; don't retry. |
| 404 | No such id/slug, or another item type | Look it up with `list` `search`. |
| `INVALID` + `details[]` | §6 rule(s) violated; all listed | Show each `details[].code` with `path` and `detail`; fix; re-card. |
| `REQUIRED` `$.name` | Blank name on update/soft_delete | Send a non-blank name. |
| `VALUE` / `RESERVED_PREFIX_SYS` (`$.slug`) | Bad slug | Propose a valid `pkl-` slug. |
| `SLUG_DENORM_MATCH` | `cfg_data.slug` ≠ outer slug | Remove `cfg_data.slug` or set it to `proposed`. |
| `LEGACY_TOP_LEVEL_SOURCE_TYPE` / `LEGACY_PARAMETER_OVERRIDABLE` | Retired keys | Remove the key (move the type to `source.type`). |
| `INVALID_SOURCE_TYPE`, `SOURCE_SHAPE_MATCHES_TYPE`, `INVALID_PARAMETER_NAME_PREFIX`, `INVALID_PARAM_TYPE`, `DUPLICATE_PARAM_NAME`, `INVALID_FILTER_OP`, `TYPE` | cfg_data content wrong | Fix the named path. |
| `22023` | Slug used by another type, slug mismatch, or item type conflict | Read the message; never change the slug on update. |
| `23505` on create | Slug used by another picklist (message gives its id) | Offer to update that picklist instead. |
| `23505` on publish | Duplicate `value` texts | Dedupe `source.values`, update, re-publish (two gates). |
| `23502` | `enabled: null` or blank `full_path` | Send a real value. |
| `MISSING_PARAM`, `PICKLIST_NOT_FOUND` | Blank or unknown slug | Check the slug with `get_by_slug`. |
| `INVALID_VALUES` | `source.values` not an array | Fix via update. |
| `MISSING_DOMAIN`, `MISSING_VIEW`, `UNKNOWN_SOURCE` | Source incomplete or type `""` | Fix `cfg_data.source` via update. |
| `QUERY_FAILED` | Unknown domain/attribute, bad value type, `in`/`contains` on non-text | Check domain and attribute names. |
| `DATA_VIEW_NOT_FOUND`, `DATA_VIEW_DISPATCH_FAILED` | View missing/disabled, or it failed | Check the view slug and its parameters. |
| 403 `READ_ACCESS_DENIED`, `NO_READABLE_OUTPUT_COLUMNS`, `UNREADABLE_COLUMN_REFERENCE` | Caller can't read the data view or a searched column | Tell the user; it's a permission issue. |
| 500 without `error_code` (`Failed to fetch…`, `Internal server error`) | Bad id/filter value or opaque failure | Check uuids and filter values; quote `meta.traceId` if present. |

## Workflows

**Find a picklist.** `get_by_slug` if the slug is known; else `list` with `search` (or `filter` for exact columns). Report name, slug, source, enabled, version.

**Show its options.** `resolve` with `slug` (plus `parameters` / `record_context` if it's `data_view` or uses `${record:…}`). For `static`, also compare `list_published_values` with the read `cfgData.source.values` and say if unpublished edits exist.

**Create a picklist.**
1. Gather slug (`pkl-…`), name, source type and its required field, options or attributes, parameters.
2. ⚠️ `create` → Review card (render, then wait).
3. Report the saved row (`id`, `slug`, version 1). Offer: "Publish a picklist". **STOP.**

**Change a picklist** (e.g. add "On hold").
1. `get_by_slug` → take `id`, `slug`, `version`, `cfgData`.
2. Build the complete new `cfg_data` from `cfgData` with the change applied.
3. ⚠️ `update` with `id`, `slug`, `item_type`, full `cfg_data` → Review card (render, then wait).
4. Report the new version. For `static`, say the options go live only after publishing. Offer: "Publish a picklist". **STOP.**

**Publish a picklist** (only on its own request or a yes to the offer).
1. `get_by_slug` (saved version and `cfgData`); for `static`, `list_published_values` (current live options).
2. ⚠️ `publish` with `slug` → Review card showing the saved result (render, then wait).
3. Verify: `list_publications` newest entry (`status`, `value_count`, `error_message`); for `static`, `list_published_values`. Report those.

**Disable a picklist.** `get_by_slug` → ⚠️ `soft_delete` with `id` → Review card (render, then wait). Report `enabled: false` and that it still resolves. **Re-enable:** ⚠️ `update` with the full current definition and `enabled: true` → Review card (render, then wait).

**Why does the dropdown still show old values?** Read the item, `list_published_values`, `list_publications`: unpublished `static` edits (offer publish), a failed last publish (`status` `error`), or old static values left after switching source type.

## User phrasing → call

| User says | Call |
|---|---|
| "what picklists do we have", "find the status list" | `list` `{ search }` |
| "show pkl-order-status" | `get_by_slug` `{ slug }` |
| "what options does it have", "what will the dropdown show" | `resolve` `{ slug }` |
| "options for this record / region" | `resolve` `{ slug, parameters, record_context }` |
| "search the list for al" | `resolve` `{ slug, search: "al" }` |
| "add a picklist for order status" | Create workflow (`create`) |
| "add On hold", "rename a label", "remove an option" | Change workflow (`update`) |
| "pull technicians from a data view" | `update`/`create` with `source.type` `data_view`, `view_slug`, `parameters` |
| "list customers' contacts as options" | `source.type` `domain_query`, `domain`, `filter_criteria` |
| "publish it", "make it live" | Publish workflow (`publish`) |
| "did the publish work", "publish history" | `list_publications` `{ slug }` |
| "what's live right now" | `list_published_values` `{ slug }` |
| "disable / delete / turn off that picklist" | Disable workflow (`soft_delete`) |
| "turn it back on" | `update` with `enabled: true` |
| "only enabled picklists" | `filter` `{ itemType: "picklist", enabled: true }` |

## Pitfalls

- **Case styles are mixed and must stay so:** `filter`/`list` args and read records are camelCase (`fullPath`, `cfgData`, `parentItemId`); `data` on writes, save rows and publish/resolve fields are snake_case (`full_path`, `cfg_data`, `parent_item_id`, `picklist_slug`). Resend a read `cfgData` as `data.cfg_data`.
- `page` is one-based on `filter`, zero-based on `list`.
- Slug: the request layer allows 255 chars, the platform 128; 129–255 fails at save with `VALUE`.
- Create stores text untrimmed; update trims and clears blanks.
- Integers of 16+ digits in `cfgData` / `cfg_data` / `values` / `meta` arrive as strings; keep them as returned when resending.
- Switching a picklist away from `static` leaves its old published values listed (§9.3), though resolve no longer uses them.
- If a static publish produces no values (all blank), resolve falls back to the inline entries.
- `required` and `test_value` on parameters are not used by any operation here; `required` is checked only when a config item that references the picklist is published.
- `count_mode` has no visible effect; resolve returns no totals.
- A `domain_query` with `filter_criteria.conditions: null` fails at resolve with a 500; omit the key or send `[]`.
- Tool listing vs doc: the listing says `data.version` is "IGNORED — server-set; not sent", while the doc says a positive integer is accepted and ignored. Don't send it.

## Gaps (not documented; don't guess)

- No `outputSchema` in the tool listing; output shapes come from the doc (the tool returns the raw API response). Read each result before chaining.
- No tool annotations; side effects above come from the doc.
- How the tool surfaces HTTP failures (an `isError` result or a plain envelope) is not documented; read `error`, `error_code` and `details` either way.
- How auth and the `X-Tenant-Id` / `X-App-Slug` headers are supplied is not documented in the listing.
- `parentItemId` in read records appears always `null`; whether the `parentItemId` filter can match is unknown.
- The exact text format of `published_at` (likely `2026-10-06 09:20:41.118302+00`, possibly ISO-8601) and the time-zone offset of save-row timestamps are not determinable. Parse leniently.
