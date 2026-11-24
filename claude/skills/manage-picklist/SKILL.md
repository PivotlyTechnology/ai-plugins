---
name: manage-picklist
description: Find, read, list, create, update, publish, inspect, resolve and permanently delete Pivotly picklists (option lists of value, label and description, written in as a static list or read live from a domain or a data view; workflow and script sources are deferred) through the Pivotly MCP tool config-item_picklist, checking every save with validate_schema first. Use it whenever someone mentions a picklist, dropdown or select options, an option list or a lookup list in Pivotly, even indirectly, e.g. add a picklist for order status, what options does pkl-order-status have, add On hold to the status dropdown, make this picklist pull technicians from a data view, publish the picklist, why does the dropdown still show the old values, show the publish history, delete that picklist for good, FA_NOT_PUBLISHED, PICKLIST_NOT_FOUND, SLUG_DENORM_MATCH.
category: core
---

```skill
category: core
```

# Manage Pivotly picklists

`§` numbers cite the internal picklist API reference (revision 2026-11-12). That document is **not shipped** with this skill; everything needed is here.

## Safety / confirmation policy

- **Reads run freely:** `filter`, `get_by_slug`, `get`, `list`, `list_publications`, `resolve`, `list_published_values`, `validate_schema`. None writes anything.
- **Writes need the user's explicit yes, one call per yes:** `create`, `update` ⚠️, `publish` ⚠️, `delete_permanently` ⚠️⚠️. Every ⚠️ step renders the Review card with `show_widget` and waits; Markdown only when that tool is unavailable or the call fails.
- **Irreversible calls carry `confirm_irreversible: true` (server rule).** The server refuses `delete_permanently` unless the call has `confirm_irreversible: true` next to `operation` (never inside `args`). Add it only to the one call the user has just approved on its card; never to any other call, where the server refuses it too. A refusal that names `confirm_irreversible` means nothing was sent: show the card and wait for a yes. Never add the flag just to get past the refusal.
- **Validate before every create or update card**, only if the live tool lists `validate_schema` (see "validate_schema").
- **One stage, one gate. Never advance a stage unasked.** Saving (`create`, `update`) never publishes. "Create X" ends at create: report the saved result, then *offer* to publish. "Create and publish X" is still two gates: the publish card is shown only after the save result is on screen, and needs its own yes.
- **`delete_permanently` is permanent** (§8.7): the item and its published values are removed from storage and cannot be restored. Never call it "disable", "turn off", "archive" or reversible. Its button reads "Delete permanently ↗".
- **Turning a picklist off is not deleting it.** The only on/off flag is `enabled`, changed with `update`. Publish and resolve ignore it: a disabled picklist still publishes and still resolves its options (§6.1, §10.1). Tell the user this before they rely on it.
- **Never retry a failed write unasked.** Report the error, propose a fix, ask.
- Ask for unknown values (slug, source, functional-area codes) **before** the card, so the card shows the exact payload that will be sent.

## Review card

Every ⚠️ step shows this card and waits for the reply. Never call the tool before it.

**Render procedure (required, in this order):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]` (platform `desktop` unless the client is mobile), silently.
3. Call `show_widget` with the HTML card below and a specific `title`, e.g. `review_create_pkl_order_status`.
4. End the turn. Don't restate the card in prose (one short line at most). Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback. Never put `<details>` or HTML in the fallback.

**Plain words** (visible summary and All settings only; Markdown preview and JSON keep exact names)
| Source value | Say |
|---|---|
| `source.type: static` (or absent) | Fixed list of options |
| `source.type: domain_query` | Read live from domain `<domain>` |
| `source.type: data_view` | Read live from data view `<view_slug>` |
| `source.type: workflow` / `script` | Workflow / script source (deferred: resolve returns no options) |
| `value_attribute` / `label_attribute` / `description_attribute` | Value from / Label from / Description from (defaults `id` / `name`) |
| `filter_criteria.conditions[]` `op` `eq` / `neq` / `in` / `contains` | equals / not equal / one of (comma-separated) / contains (case-insensitive) |
| `${record:<key>}` | the record's `<key>` |
| `enabled: true` / `false` | Enabled / Disabled (still publishes and resolves) |
| `acl_required: true` / `false` | Restricted (access grants apply) / Not restricted |
| `area` | Functional areas (codes) |
| parameter `type` (`text`, `integer`, …) | shown as the doc term, unchanged |

**Icon:** picklist → `ti-list` (Tabler outline). **Summary headers:** static options → "Option" | "Value · description"; everything else → "Setting" | "Value".

**HTML card** (`widget_code` for `show_widget`; theme colors only via CSS variables; weights 400/500). Keep `<style>` and `<script>` exactly; fill only `{…}`:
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
<h2 class="sr-only">Review card for {operation} {slug}.</h2>
<div style="border:0.5px solid var(--border);border-radius:12px;padding:1rem 1.25rem">
  <div style="display:flex;gap:12px;align-items:flex-start">
    <i class="ti ti-list" style="font-size:20px;margin-top:2px;color:var(--text-secondary)" aria-hidden="true"></i>
    <div>
      <p style="margin:0;font-weight:500">{Picklist name}</p>
      <p style="margin:0;font-size:13px;color:var(--text-secondary)">{New picklist | Update · version n | Publish | Delete permanently} · {description}</p>
    </div>
  </div>
  <div style="border-top:0.5px solid var(--border);margin:14px 0 12px"></div>
  <div style="display:grid;grid-template-columns:1fr 1fr;row-gap:8px;font-size:13px">
    <span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">{Option | Setting}</span><span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">{Value · description | Value}</span>
    <span style="color:var(--text-secondary)">{Label}</span><span style="font-weight:500">{value · description}</span>
  </div>
  <p style="font-size:13px;color:var(--text-secondary);margin:14px 0 0">{notable settings, joined with ·}</p>
  {only if permanent / irreversible / affects existing data:}
  <p style="font-size:13px;color:var(--text-warning);margin:6px 0 0">{warning, one line}</p>
  <div style="display:flex;gap:8px;margin-top:14px">
    <button onclick="sendPrompt('Yes, {operation} {slug}')">{Create picklist | Update picklist | Publish picklist | Delete permanently} ↗</button>
    <button onclick="sendPrompt('I want to change something in {slug}')">Request changes ↗</button>
  </div>
</div>
<details class="rc-panel"><summary>All settings</summary>
  <p class="rc-group">{Identity | Source | Parameters | Filters | Access}</p>
  <div class="rc-kv"><span class="k">{Label}</span><span>{plain value, or <code>exact_id</code>}</span></div>
</details>
<details class="rc-panel"><summary>Markdown preview</summary>
  <table class="rc-md"><thead><tr><th>value</th><th>label</th><th>description</th></tr></thead><tbody><tr><td><code>{value}</code></td><td><code>{label}</code></td><td><code>{description or —}</code></td></tr></tbody></table>
  <table class="rc-md"><thead><tr><th>data key</th><th>value</th></tr></thead><tbody><tr><td><code>{exact.key.path}</code></td><td><code>{exact value}</code></td></tr></tbody></table>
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
Card contents per step: **create/update** → one row per static option (or the source settings), settings line e.g. "Fixed list · Enabled · Not restricted · Areas: FIN"; validation line from `not_checked` when present. **publish** → what is *saved now* (`get_by_slug`: version, source type, options) and "Published values are replaced by these options" (static) or "Nothing is compiled; options are read live" (domain / data view). **delete_permanently** → slug, version, warning "Permanent: the picklist and its published values are removed and cannot be restored. Publication history is kept. Other configuration that uses this slug is not checked." The *All settings*, *Markdown preview* and *JSON* panels together hold every value in the call. A change request at the card → rebuild (and re-validate for create/update), then a new card.

**Markdown fallback (only when the render procedure can't run):**
> **{Picklist name}**
> {What happens} · {description}
>
> | Option | Value · description |
> |---|---|
> | {Label} | **{value} · {description}** |
>
> {notable settings} · {warning, if any}
>
> Reply **yes** to {create / update / publish / delete permanently} the picklist, or **show settings** / **show markdown** / **show JSON** to see more.

On request: settings as a Setting | Value table, markdown as real Markdown tables with exact names in backticks, JSON in a fenced ```json block.

## Mental model

- A **picklist** is a config item of `item_type` `picklist`: a reusable list of options for a select control. Each option is `{ value, label, description }`. Other configuration (for example a data extension field) binds to it by **slug** (§1).
- The options come from one **source**, `cfg_data.source.type` (§6.3): `static` (a list written into the definition), `domain_query` (records of a domain, read at resolve), `data_view` (rows of a data view, read at resolve), `workflow` / `script` (accepted and stored; resolve returns no options).
- **Identity:** `id` (UUID; used by `get`, `update`, `delete_permanently`) and `slug` (used by `get_by_slug`, `publish`, `list_publications`, `resolve`, `list_published_values`). The slug never changes after create.
- **Lifecycle:** *saved* (`create` / `update`; never publishes) → *published* (`publish`; for `static`, compiles `source.values` into **published values**) → *used* (`resolve`). Once a `static` picklist has been published, resolve serves the published values, not the saved definition, until the next publish (§10.1).
- `delete_permanently` removes the item and its published values. Publication history stays readable by slug (§8.7, §9.2).

## Prerequisites

- The Pivotly MCP server is connected; the tool is `config-item_picklist` (no server prefix). The tenant comes from the MCP connection's `x-tenant-id`; headers are not tool inputs, and the tool sends no `x-app-slug` and no `x-run-identity-token`. So permissions held only through an app context do not apply here.
- Role permissions (§3.2): `picklist.list` (filter, list), `picklist.view` (get_by_slug, get, list_publications, list_published_values), `picklist.create`, `picklist.edit`, `picklist.delete`, `picklist.publish`, `picklist.resolve`; `picklist.*` grants all. Changing `acl_required`, or `area` on a restricted item, also needs `acl.manage` plus access-control manage rights on the item.
- **Restricted items** (`acl_required: true`): view, edit, publish and delete also need an access-control Allow on the item (from grants on the item or its functional areas). Grants are managed outside this skill.
- `area` entries must be codes of **published, active functional areas** (exact, case-sensitive). If the user doesn't know a code, ask; functional areas themselves are managed with `config-item_functional-area`, not here.

## Tool `config-item_picklist`

Input: `{ operation, validate_schema_as?, args }`. `operation` is required; `args` omitted = `{}`. **Unknown keys are rejected** in `args` and `args.data` (the schema allows no extra keys), although the REST layer would drop them: send only the keys below. Results are the raw API response (§4); no `outputSchema` or annotations are published, so side effects below come from the doc. How the tool marks a failed call (for example `isError`) is not documented: read the result's `error`, `status`, `error_code`, `message`, `details`.

| `operation` | Does | Side effects | Required `args` | § |
|---|---|---|---|---|
| `filter` | List by exact-match column filters, no sort order, no total | read | `itemType: "picklist"` | 8.1 |
| `get_by_slug` | One picklist with its `access` block | read | `slug` | 8.2 |
| `get` | One picklist by id, with `access` | read | `id` | 8.3 |
| `list` | Paged, sorted, filtered list with `pagination` | read | — | 8.4 |
| `create` | New picklist (never published) | ⚠️ write | `data` | 8.5 |
| `update` | Full resubmission of one picklist; an unknown id **creates** | ⚠️ write | `id`, `data` | 8.6 |
| `delete_permanently` | Removes the item and its published values | ⚠️⚠️ permanent | `id` | 8.7 |
| `publish` | Publishes the **stored** definition; adds a history entry | ⚠️ stage: go-live | `slug` | 9.1 |
| `list_publications` | Last 20 publish attempts, newest first | read | `slug` | 9.2 |
| `resolve` | The options a caller gets now | read | `slug` | 10.1 |
| `list_published_values` | Values written by the last successful `static` publish | read | `slug` | 10.2 |
| `validate_schema` | Runs `create`/`update` input checks, writes nothing | read | `validate_schema_as`, the op's args | — |

Example calls:
```
{ "operation": "get_by_slug", "args": { "slug": "pkl-order-status" } }
{ "operation": "list", "args": { "page": 0, "pageSize": 25, "sortModel": [ { "field": "name", "sort": "asc" } ], "filterModel": { "items": [ { "field": "isDeleted", "operator": "is", "value": false } ], "quickFilterValues": ["status"] } } }
{ "operation": "create", "args": { "data": { "slug": "pkl-order-status", "item_type": "picklist", "name": "Order status", "cfg_data": { "source": { "type": "static", "values": [ { "value": "open", "label": "Open" }, { "value": "closed", "label": "Closed" } ] } } } } }
{ "operation": "publish", "args": { "slug": "pkl-order-status" } }   → meta { "source_type": "static", "value_count": 2, "pub_id": "…" }
{ "operation": "resolve", "args": { "slug": "pkl-technician", "record_context": { "region": "north" } } }
{ "operation": "delete_permanently", "args": { "id": "3f2b8c1a-6d4e-4f7a-9b2c-1e5d7a9c0b84" }, "confirm_irreversible": true }
```

### `args` (exactly the schema's properties)

| Arg | Type | Used by | Notes |
|---|---|---|---|
| `itemType` | string const `picklist` | filter | Required for filter. |
| `id` | string (UUID) | get, update, delete_permanently; filter | Required for the three; exact match for filter. |
| `slug` | string | get_by_slug, publish, list_publications, resolve, list_published_values; filter | Exact. Publish/resolve: not whitespace only (`MISSING_PARAM`). |
| `version`, `depth` | number | filter | Exact match. |
| `enabled`, `isDeleted` | boolean | filter | Exact match. Lists include deleted items still on record; filter `isDeleted: false` to leave them out. |
| `name`, `description`, `fullPath`, `createdBy`, `modifiedBy`, `parentItemId` | string | filter | Exact match (`createdBy`/`modifiedBy` UUIDs; a non-UUID fails with 500). |
| `page` | number | filter, list | filter: ≥ 1, default 1. list: **zero-based**, ≥ 0, default 0. |
| `limit` | number | filter, resolve | filter: 0–100, default 25. resolve: 1–200. |
| `fetchType` | `list` \| `paginated` | list | Default `paginated`; `list` returns every row (`page`/`page_size` null). |
| `pageSize` | number | list | 1–100, default 25. |
| `slugContains` | string | list | Case-insensitive substring of slug; `%` `_` are wildcards. |
| `search` | string | list, resolve | list: substring of name or slug. resolve: see "resolve". |
| `sortModel` | array of `{ field, sort }` | list | Structured value, **not** a JSON string (the tool JSON-encodes it). `sort`: `asc`/`desc`. Default `createdAt` desc. |
| `filterModel` | array of items, or `{ items?, logicOperator?, quickFilterValues?, quickFilterLogicOperator? }` | list | Structured value, not a JSON string. Item `{ field, operator, value? }`. |
| `parameters` | object or array | create, update, delete_permanently, resolve | create/update: `{ id? }` (create: no `id`; update: = `args.id`); delete_permanently: never sent. resolve: caller values `{ <name>: value }` or `[{ name, value }]`. |
| `record_context` | object | resolve | The record the picklist is used for (`${record:<key>}` values; the data view record). |
| `caller_state` | object | resolve | Used as `record_context` only when that is absent. |
| `offset` | number | resolve | ≥ 0. |
| `count_mode` | `none` \| `exact` \| `estimate` \| `auto` | resolve | Passed to a data view read only; no count returned. |
| `data` | object | create, update; delete_permanently | Required for create/update; optional and never sent for delete_permanently. |

`sortModel` / `filterModel` `field` values: `id`, `itemType`, `isDeleted`, `version`, `enabled`, `parentItemId`, `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`, `area`, `aclRequired`. Operators: `contains`, `doesNotContain`, `equals`, `doesNotEqual`, `startsWith`, `endsWith`, `isEmpty`, `isNotEmpty`, `is`, `not`, `isAnyOf`, `=`, `!=`, `>`, `>=`, `<`, `<=`, `after`, `before`, `onOrAfter`, `onOrBefore` (§5.2). `equals`/comparisons skip the item on a null value; substring operators need a string; `isAnyOf` needs a non-empty array. `quickFilterValues` terms match `name`, `slug`, `description` or `fullPath`. A malformed model is **ignored without an error** (unfiltered or default-sorted result), so check the result.

### `args.data` (create / update, §6.1)

| Key | Type | Req | Default | Rule |
|---|---|---|---|---|
| `slug` | string | ! | — | 1–128 chars, `^[a-z][a-z0-9_-]{0,127}$`, not `sys_…`; unique across **every** item type, deleted items included. Convention `pkl-`. Update: the **current** slug (immutable). |
| `item_type` | string | ! | — | Exactly `picklist` (immutable). |
| `cfg_data` | object | ! | — | The **complete** definition; update replaces the stored one wholesale. |
| `name` | string | ? | create: the slug | ≤ 255, not null. Update: trimmed; blank → `REQUIRED`. |
| `description` | string or null | ? | `null` | ≤ 1000. Update: blank or `null` clears it. |
| `full_path` | string | ? | create: the slug | ≤ 500, not null. Update: blank → 409 `23502`. |
| `enabled` | boolean (create: or null) | ? | `true` | Update: `null` → 409 `23502`. Publish and resolve ignore it. |
| `area` | string[] | ? | `[]` | Functional-area **codes** (not slugs), each a published, active area (`FA_NOT_PUBLISHED`). De-duplicated and sorted. Update: omitted keeps the stored list, which is **re-checked on every update**; `[]` clears. |
| `acl_required` | boolean | ? | `false` | Create: `true` is refused (`ACL_MANAGE_GRANT_REQUIRED`): create unrestricted, grant manage, then restrict. Update: a change needs manage rights. |
| `parent_item_id` | string (UUID) | ? | `null` | `null` rejected; existence not checked; reads always return `null`. |
| `id` | string (UUID) | ? | — | Create: absent. Update: = `args.id`. |
| `version` | integer > 0 | ? | — | Ignored; the platform sets it. |
| `created_at`, `created_by`, `modified_at`, `modified_by`, `depth` | any | ? | — | Ignored; accepted by the tool and never sent. |

Before `create`, `filter` { `itemType`: `"picklist"`, `slug` } shows a picklist already holding the slug (deleted ones included). A slug held by another item type only shows at save (`22023`).

### `cfg_data` (§6.2–§6.5)

| Key | Applies to | Rule |
|---|---|---|
| `source.type` | all | `static` (default when absent or `null`), `domain_query`, `data_view`, `workflow`, `script`. **Never send `""`**: save accepts it, publish compiles nothing, resolve fails `UNKNOWN_SOURCE`. |
| `source.values` | static | Array of `{ value, label?, description? }`, in display order. `value` required per published option; entries without `value` are silently skipped at publish. **Values must be unique** (exact, case-sensitive): save doesn't check, publish fails 409 `23505`. Must be an array for publish (`INVALID_VALUES`). `label` defaults to `value` at publish. |
| `source.domain` | domain_query | Required slug of the domain; not checked at save (an unusable domain fails resolve with `QUERY_FAILED`). |
| `source.view_slug` | data_view | Required slug of the data view; not checked at save (`DATA_VIEW_NOT_FOUND` at resolve). |
| `source.slug` | workflow, script | Required. |
| `source.value_attribute` / `label_attribute` / `description_attribute` | domain_query, data_view | Defaults `id` / `name` / none. Label is also the sort key and search target. Not checked at save. |
| `source.filter` | domain_query | `{ "<attribute>": <value> }` equality filters, all applied. |
| `parameters[]` | data_view (and domain_query, §10.1) | `{ name?: ^p_[a-z][a-z0-9_]*$ (unique), type?: text\|integer\|uuid\|boolean\|numeric\|date\|timestamptz, default?: string\|null, required?: boolean (not enforced), test_value? }`. `overridable` is rejected. |
| `filter_criteria.conditions[]` | domain_query | `{ attribute, op?: eq (default)\|neq\|in\|contains, value?: literal or exactly ${record:<key>} }`, all ANDed at resolve. A condition whose value is missing or not found is skipped. |
| `slug` | root | Optional copy of the item slug; if not `""` it must equal `data.slug` (`SLUG_DENORM_MATCH`). |
| `source_type` | root | **Rejected** whatever its value (`LEGACY_TOP_LEVEL_SOURCE_TYPE`; the tool rejects it too). Use `source.type`. |

Keys of another source type, and unknown `cfg_data` keys, are stored as sent and ignored. Three valid `cfg_data` values, one per source type (§6.8):
```
{ "source": { "type": "static", "values": [ { "value": "open", "label": "Open", "description": "Order received, not yet shipped" }, { "value": "on_hold", "label": "On hold" } ] } }
{ "source": { "type": "domain_query", "domain": "technician", "value_attribute": "id", "label_attribute": "full_name", "description_attribute": "region" },
  "filter_criteria": { "conditions": [ { "attribute": "region", "op": "eq", "value": "${record:region}" } ] } }
{ "source": { "type": "data_view", "view_slug": "dvw-active-technicians", "value_attribute": "id", "label_attribute": "full_name" },
  "parameters": [ { "name": "p_region", "type": "text", "default": "${record:region}" } ] }
```

### Results that feed the next call

- **Reads** (`filter`, `get_by_slug`, `get`, `list`) return camelCase records: `id`, `itemType`, `isDeleted`, `version`, `enabled`, `parentItemId` (always `null`), `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`, `area`, `aclRequired`. `get_by_slug`/`get` add `access` { `acl_required`, `can_view`, `can_edit`, `can_execute`, `can_publish`, `can_delete`, `can_manage` }. `list` adds `pagination` { `page`, `page_size`, `total_records` }.
- **create / update** return the saved row in **snake_case** (`id`, `item_type`, `version`, `cfg_data`, `full_path`, `area`, `acl_required`, …) and `meta` { `action`: `insert` \| `update`, `id`, `slug`, `version`, `item_type` }. On update, `meta.action` `insert` means the id did not exist and a new picklist was created: tell the user.
- **delete_permanently**: `data` { `id`, `item_type`, `slug`, `version` }, `meta.action` `delete`, `meta.cleaned` (one count of removed published values; its key is internal).
- **publish**: `data` `{}`, `meta` { `picklist_slug`, `source_type`, `value_count`, `pub_id` }, message `Picklist "<slug>" published successfully (<n> values).`
- **list_publications**: rows { `id` (= `pub_id`), `picklist_slug`, `source_type`, `value_count`, `status` (`complete`\|`error`), `published_at`, `published_by`, `error_message` }.
- **list_published_values**: rows { `id`, `picklist_slug`, `value`, `label`, `description`, `ordinal`, `is_active` } in `ordinal` order; `[]` for unknown, never-published or deleted slugs.
- **resolve**: `data` { `values`: [{ `value`, `label`, `description` }], `source_type` }, `meta` { `picklist_slug`, `source_type`, `resolve_current_value_only`, `search_applied` }. Deferred types: `data` { `source_type`, `slug`, `deferred: true` }.

Building **update** args from a read: `itemType` → `item_type`, `cfgData` → `cfg_data`, `fullPath` → `full_path`, `aclRequired` → `acl_required`; `slug`, `name`, `description`, `enabled`, `area` keep their names. Never copy `parentItemId` (reads show `null`, and `null` is rejected): leave `parent_item_id` out to keep the stored value.

### resolve (§10.1)

- `static`: published values when they exist (message `… (n values, published).`); otherwise `source.values` **raw** (labels not defaulted, entries without `value` included). `parameters` and `record_context` unused.
- `domain_query`: records of `source.domain`, sorted by label. Filters ANDed: `filter_criteria.conditions` (with `${record:<key>}` from `record_context` plus `parameters`); **if there are no conditions, every `parameters` key becomes an equality filter on the domain attribute of that name** (a non-attribute key → `QUERY_FAILED`; a `null` value → no options, no error); `source.filter`; search.
- `data_view`: rows of `source.view_slug`, read as the caller; each declared parameter gets the caller's value of that name, else its non-null `default`; other caller names are not sent. Sorted by label.
- `workflow` / `script`: no options, `deferred: true`.
- **Search:** case-insensitive; `*` matches any run; unless the text ends with `*`, a match must **start** with it (`ord` = starts with; `*ord` = contains). `static` searches `label`/`description` (not `value`); others search the label attribute (or description attribute when set).
- **Paging:** `static` and `domain_query` ignore `limit`/`offset` without a search (every option returned); with a search, default `limit` 50, `offset` 0. `data_view`: `limit` (default 200) and `offset` passed to the view.
- `enabled` and parameter `required` are not checked.

## validate_schema

Read-only; writes nothing; needs no confirmation; crosses no stage. Run it only if the **live** tool's `operation` enum lists `validate_schema`. If it doesn't, or a call is refused because `operation` doesn't accept it, skip validation for the rest of the conversation and go straight to the card; never report that as a payload problem.

- Input: `operation: "validate_schema"`, `validate_schema_as: "create"` or `"update"`, and **exactly** the `args` that operation will be sent.
- **Passed** (result text starts with `validation: passed`): show the card for the same `args`; it may carry one muted line from the result's `not_checked`.
- **Rejected** (an error listing each issue with its path, e.g. `operation "create": args.data.slug: …`): no card. Fix **mechanical** issues yourself (your own type or key mistake, a documented default). A fix that changes **a value the user gave or what they asked for** (their slug, an option, the source) → show the issue and the proposed change in plain words and ask first. Ask for values only the user knows. Validate again; after **3** failed rounds, stop and report.
- A pass never replaces the user's yes. It covers the tool's input checks only: slug pattern and `sys_`, slug uniqueness, area codes, `acl_required`, permissions, the picklist validator (§6, `INVALID` sub-codes) and the transport lock still run at save. Pre-check what you can (pattern, `p_` names, ops, unique static values).

## Workflows

**Find / inspect** (reads, no gate): `get_by_slug` (exact slug) → else `list` with `search` or `slugContains` → `get` by id. Show name, slug, source, options (`cfgData.source.values`), `enabled`, `area`, `aclRequired`, `version`. "What does the dropdown show now?" → `resolve`. "What was published?" → `list_published_values` and `list_publications`.

**Create a picklist**

**Slug check before create (S1).** Once the slug is chosen, and before `validate_schema` and the create Review card, call `pivotly_check_slug` with `{ "slug": "<slug>" }`. It is a read: no card, no approval. Slugs are unique across every config item type, and a deleted item keeps its slug, so a `get_by_slug` on this type alone is not enough. `taken` → name each holder (item type, name, deleted or not), propose a free slug and check it again; no create card. `unknown` → say which types could not be checked (`not_checked`) and add that as a warning line on the card. `available` → go on. The create can still be refused as a duplicate; then follow the error table.

1. Collect: slug (suggest `pkl-…`), name, source type and its keys (options for `static`; `domain`/`view_slug` and attributes otherwise), optional description, `area` codes. `acl_required` stays `false`.
2. Pre-check: slug pattern, unique static `value`s, no `source.type: ""`, `p_` parameter names, valid `op`s.
3. Validate, only if the live tool lists `validate_schema` (otherwise step 4): `validate_schema_as: "create"` with the exact `create` args. Rejected → fix mechanical issues; ask before changing user values; validate again; 3 rounds max. Passed → step 4.
4. ⚠️ Preview the same payload → Review card (render, then wait). Change requested → back to step 3.
5. `create` with exactly that payload. Report `id`, `slug`, `version` 1. On error: report, propose a fix, back to step 3. Never retry unasked.
6. **STOP.** The picklist is saved, not published. Offer: "Publish a picklist".

**Update a picklist** (add an option, change a label, switch source, set `enabled`, `area`, `acl_required`)
1. `get_by_slug` (or `get`) to obtain `id`, the current slug and the **complete** `cfgData`. Never update an id you have not read: an unknown id creates a new picklist.
2. Build `data` from the read (mapping above), apply only the requested change, send the full `cfg_data`.
3. Validate, only if the live tool lists `validate_schema` (otherwise step 4): `validate_schema_as: "update"` with the exact `update` args (`id`, `data`). Same fix rules, 3 rounds max.
4. ⚠️ Preview → Review card (render, then wait). Show what changes vs. the stored version. Change requested → step 3.
5. `update`. Report `version`; if `meta.action` is `insert`, say a new picklist was created. Never retry unasked.
6. **STOP.** For a `static` picklist that was already published, the dropdown keeps the old values until publish. Offer: "Publish a picklist".

**Publish a picklist** (its own gate, on a separate yes)
1. `get_by_slug` to show what is saved now: version, source type, options. For `static`, pre-check unique values and that `source.values` is an array.
2. ⚠️ Review card with the saved result (not an earlier payload): `static` → "Published values are replaced by these n options"; other types → "Nothing is compiled; options are read live". → Review card (render, then wait).
3. `publish` with `slug`.
4. Verify: `list_publications` (newest entry `status` `complete`, `id` = `meta.pub_id`), and for `static` `list_published_values`. Report those, not just the call result.

**Turn a picklist off**: explain first that `enabled: false` does **not** stop publish or resolve; dropdowns bound to it keep getting options. If the user still wants the flag, run "Update a picklist" with `enabled: false`. If they want it gone, that is "Delete a picklist permanently".

**Delete a picklist permanently** ⚠️⚠️
1. `get_by_slug` (or `get`) to confirm the exact item: `id`, slug, name, version.
2. ⚠️⚠️ Review card: button "Delete permanently ↗"; warning: the picklist and its published values are removed and cannot be restored; history stays by slug; references from data extensions, forms or processes are not checked and will then fail with `PICKLIST_NOT_FOUND` at resolve. → Review card (render, then wait).
3. `delete_permanently` with `id` only. Report `data.slug`, `data.version`, the removed-values count. A second call answers 404.

## Errors → next action

Match on `error_code`, not HTTP status: publish and resolve answer **500** for several caller-side conditions (§11.1).

| Code / message | Meaning | Next action |
|---|---|---|
| `INVALID` + `details[]` | Picklist validation failed; each item has `path`, `code`, `detail` | Fix each sub-code below; re-validate; new card. |
| `VALUE`, `RESERVED_PREFIX_SYS` (`$.slug`) | Slug pattern / `sys_` prefix | Ask for a valid slug. |
| `REQUIRED` (`$.name`) | Name blank on update | Send a non-blank name. |
| `INVALID_SOURCE_TYPE`, `SOURCE_SHAPE_MATCHES_TYPE` | Bad `source.type`, or its required key missing | Fix `source`. |
| `SLUG_DENORM_MATCH` | `cfg_data.slug` ≠ item slug (`proposed` shows the expected) | Use `proposed` or drop the key. |
| `LEGACY_TOP_LEVEL_SOURCE_TYPE`, `LEGACY_PARAMETER_OVERRIDABLE` | Old keys | Remove them. |
| `INVALID_PARAMETER_NAME_PREFIX`, `DUPLICATE_PARAM_NAME`, `INVALID_PARAM_TYPE`, `TYPE`, `INVALID_FILTER_OP` | Parameter / condition problems | Fix the named path. |
| `22023` + `FA_NOT_PUBLISHED` | An `area` code is not a published, active functional area (also a **kept** code on update) | Ask for a valid code, or remove it from `area`. |
| `22023` + `ACL_MANAGE_GRANT_REQUIRED` | Created with `acl_required: true` | Create unrestricted; restrict later. |
| `22023` slug used by another type / `23505` slug exists | Slug taken (deleted items count) | Ask for another slug, or update the existing one (its id is in the message). |
| `22023` `Slug mismatch` / `Item type conflict` | Update changed the slug, or id is another type | Send the current slug; check the id. |
| `ACCESS_DENIED` (403) | Missing `picklist.<action>`, access-control Allow, or manage rights for `area` | Report; the user needs the permission. |
| `42501` (+ `ACCESS_DENIED` / `ACL_MANAGE_GRANT_REQUIRED`) | Changing `acl_required` without manage rights | Report. |
| `NOT_FOUND` (404) | No live / viewable item (deleted, wrong id, or not allowed) | Re-find with `list`; don't guess. |
| `CFG_ITEM_LOCKED` (409) | Locked by configuration transport | Report the message: change it where it came from and promote again. `enabled`, `full_path`, `area`, `acl_required` changes still pass on update. |
| `23502` (409) | `full_path` blank or `enabled` `null` on update | Send a value or omit the key. |
| `23505` on publish | Duplicate static `value` | Fix duplicates with update, then publish again (separate yeses). |
| `INVALID_VALUES` (500) | `source.values` not an array | Fix with update. |
| `PICKLIST_NOT_FOUND` (500) | No live picklist with the slug, or (publish) not viewable without tenant context | Check the slug; else a permission problem. |
| `MISSING_PARAM` | Blank slug | Send the slug. |
| `QUERY_FAILED`, `MISSING_DOMAIN` | domain_query read failed (unpublished domain, unknown attribute, bad `parameters` key) | Check `domain`, attributes, conditions, parameters. |
| `DATA_VIEW_NOT_FOUND`, `MISSING_VIEW`, `NO_READABLE_OUTPUT_COLUMNS`, `UNREADABLE_COLUMN_REFERENCE`, `DATA_VIEW_DISPATCH_FAILED`, `READ_ACCESS_DENIED` | data_view problems (missing/disabled view, unreadable columns, parameter type, no read access) | Report; fix `view_slug`, attributes or parameters, or the user's access. |
| `UNKNOWN_SOURCE` | `source.type` is `""` (or a legacy value) | Update with `static` or another valid type. |
| `{"error":"Authorization failed. …"}` (403, not the envelope) | Missing the operation's role permission | Report the needed `picklist.<action>`. |

## User phrasing → call

| User says | Call |
|---|---|
| "what picklists do we have", "find the status list" | `list` { `search` } (add `filterModel` `isDeleted` `is` `false`) |
| "show pkl-order-status", "what options does it have" | `get_by_slug` { `slug` } |
| "what does the dropdown show now", "options for this record" | `resolve` { `slug`, `record_context`?, `search`? } |
| "check this before saving", "is this valid?" | `validate_schema` + `validate_schema_as` `create`/`update` |
| "add a picklist for order status" | Create workflow (`create`) |
| "add On hold to the status dropdown" | Update workflow, then offer Publish |
| "make it pull technicians from a data view" | Update: `source.type` `data_view`, `view_slug` |
| "put it in the finance functional area" | Update: `data.area` with the area **code** |
| "publish the picklist", "make the new values live" | Publish workflow |
| "why does the dropdown still show the old values" | `get_by_slug` vs `list_published_values` / `list_publications`; offer publish |
| "show the publish history" | `list_publications` |
| "disable / turn off that picklist" | Explain `enabled` (doesn't stop resolve); update or delete as chosen |
| "delete it for good", "remove the picklist" | Delete permanently workflow (`delete_permanently`) |

## Pitfalls

- **Update is a full resubmission**: current `slug`, `item_type`, complete `cfg_data` every time; `version` +1 even with no change; last writer wins. Unknown id = create.
- **Saved ≠ live**: after the first publish, `static` edits reach resolve and published values only after the next publish. Switching to another source type keeps old published values; `list_published_values` keeps returning them.
- **Disabled still resolves**: `enabled` is ignored by publish and resolve.
- **`area` takes codes, not slugs**, re-checked on every update: if an area is later unpublished, every update fails `FA_NOT_PUBLISHED` until the code is removed.
- **Context differences** (§14.6): this tool sends the tenant but no app context; publish checks the item without tenant or app context. `access.can_publish: true` can still meet a publish refusal (`ACCESS_DENIED`, or 500 `PICKLIST_NOT_FOUND`).
- **Mixed naming is real**: reads camelCase (`cfgData`), writes and write responses snake_case (`cfg_data`), list arguments camelCase (`pageSize`, `sortModel`), resolve body snake_case (`record_context`, `count_mode`). Copy each as shown.
- **Layer differences**: the REST doc gives `sortModel`/`filterModel` as JSON strings; the tool takes structured values and encodes them. The REST layer drops unknown body keys; the tool rejects them. Slug: tool and REST allow 255 characters, the platform 128.
- `filter` has no sort order and no total; `list` has no tie-breaker; both include deleted items still on record.
- `%` and `_` act as wildcards in `slugContains`, `search` and substring filters.
- Delete does not check references; publication history survives and shows up again for a new picklist with the same slug.
- Validation warnings are never returned: a static option without `value` saves silently and is skipped at publish.
