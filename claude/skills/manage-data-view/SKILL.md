---
name: manage-data-view
description: Find, read, list, create, update, publish, unpublish, inspect, run and permanently delete Pivotly data views (named, parameterized, read-only queries over published domains, stored as data_view config items and published as usdf.dvw_ functions) through the Pivotly MCP tool config-item_data-view, checking every save with validate_schema first. Use it whenever someone mentions a Pivotly data view, a dvw- slug, a saved parameterized query or a usdf.dvw_ function, even without naming Pivotly, e.g. write a data view that lists open orders by status, add a p_since parameter to this view, is this data view valid, publish the view, is it live and what parameters does it take, run the open orders view for status open, unpublish it completely, delete that view for good, why did my save fail, INVALID_SQL_DDL_KEYWORD, PUBLISH_FAILED.
category: core
---

```skill
category: core
```

# Pivotly data views

`§` numbers cite the internal data view API reference (revision 2026-11-11). That doc is not shipped with this skill; everything needed is here.

## Safety / confirmation policy

- **One confirmation per write call.** `create`, `update`, `publish`, `unpublish` and `soft_delete` each run only after the user approves that exact call on a Review card. A yes covers one call with the payload shown, never a chain.
- **Every ⚠️ step renders the Review card with `show_widget`; Markdown only when that tool is unavailable or the call fails.**
- **One stage, one gate.** Author (save) → publish → use. "Create X" ends at `create`: report the saved result and *offer* publishing. "Create and publish X" is still two gates: the publish card shows the saved item, asked after the save result is on screen. Never advance a stage unasked.
- **Validate before the card.** Every `create` / `update` payload goes through `validate_schema` first (when the live tool lists it).
- **`soft_delete` is a PERMANENT delete** (⚠️⚠️), despite its name: it removes the item and tears down its current publication (§8.6). Never call it "disable". It needs the card plus the typed slug (skill rule).
- **Irreversible calls carry `confirm_irreversible: true` (server rule).** The server refuses `soft_delete` unless the call has `confirm_irreversible: true` next to `operation` (never inside `args`). Add it only to the one call the user has just approved on its card; never to any other call, where the server refuses it too. A refusal that names `confirm_irreversible` means nothing was sent: show the card and wait for a yes. Never add the flag just to get past the refusal.
- **Reads need no confirmation:** `get_by_slug`, `get`, `list`, `list_published`, `list_publications`, `get_definition`, `validate_schema`. `execute` is read-only (§10) and runs when the user asks to run the view; show the parameters you will pass in the reply.
- **Never retry a failed write unasked.** Report the error, propose a fix, re-validate, new card.

## Review card

Every ⚠️ step shows this card and waits for the reply. Never call the tool before it.

**Render procedure (required, in this order):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]` (silently).
3. Call `show_widget` with the HTML card below and a specific `title` such as `review_create_dvw_open_orders`.
4. End the turn. Don't restate the card in prose. Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback. Never put `<details>` or HTML in the fallback.

**What goes in the card**

| Operation | Icon | Title · subtitle | Summary (header row) | Warning line |
|---|---|---|---|---|
| `create` / `update` | `ti-table` | name · "New data view · {description}" / "Update · version {n} → {n+1}" | "Parameter" \| "Type · options", one row per `parameters[]` item; then the query (see below) | update: "Replaces the whole saved configuration · the live view changes only on publish" |
| `publish` | `ti-upload` | name · "Publish · as function usdf.dvw_{…}" | "Parameter" \| "Type · options" from the SAVED item | "Replaces the live function{, shared with slug X}" |
| `unpublish` | `ti-download` | slug · "Unpublish · removes the latest of {N} publications" | "Setting" \| "Value": function, published at, records left after | "Running the view fails until it is published again" |
| `soft_delete` | `ti-trash` | name · "Delete permanently · {slug}" | "Setting" \| "Value": slug, id, item type, version, published? | "Permanent: removes the item and its live function; cannot be undone" |

- **The query is visible.** For `direct_sql`, show the SQL as sent in a monospace block under the summary. For `builder`, one row per source, column and filter in plain words.
- **Notable settings line:** mode, area codes, `enabled`, restricted (`acl_required`) when true.
- **Buttons:** "Create data view ↗", "Save changes ↗", "Publish data view ↗", "Unpublish data view ↗", "Delete permanently ↗"; always "Request changes ↗".
- Collapsed panels: *All settings* (groups Identity, Query, Parameters, Access), *Markdown preview* (exact names), *JSON* (exact `operation` + `args`).

**Plain words** (visible summary and All settings only; Markdown preview and JSON keep exact names)

| Source value | Say |
|---|---|
| parameter `type` `text` / `integer` / `numeric` / `boolean` / `date` / `timestamptz` | Text / Whole number / Number / Yes/No / Date / Date & time |
| parameter `type` `uuid`, or absent | `uuid` / Text (publish uses `text` when `type` and `data_type` are absent, §6.3) |
| `required: true` and no `default` | required |
| `default: v` | default v |
| `authoring_mode` `direct_sql` / `builder` | Written query / Builder (sources, columns, filters) |
| `acl_required: true` | restricted (needs access grants) |
| `enabled: false` | disabled (publish and run ignore it, §6.1) |

**HTML card** (the `widget_code`; theme colors only through CSS variables, font weights 400/500 only). Keep the `<style>` block and the closing `<script>` exactly as written; fill only the `{…}` parts:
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
    <span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">{Column 1 header}</span><span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">{Column 2 header}</span>
    <span style="color:var(--text-secondary)">{Label}</span><span style="font-weight:500">{Plain type} · {flags}</span>
  </div>
  {direct_sql only:}<pre style="font-family:var(--font-mono);font-size:12px;white-space:pre-wrap;margin:12px 0 0;padding:8px 10px;background:var(--surface-1);border-radius:var(--radius)">{SQL as sent, < and & escaped}</pre>
  <p style="font-size:13px;color:var(--text-secondary);margin:14px 0 0">{notable settings, joined with ·}</p>
  {only if permanent / irreversible / affects existing data:}
  <p style="font-size:13px;color:var(--text-warning);margin:6px 0 0">{warning, one line}</p>
  <div style="display:flex;gap:8px;margin-top:14px">
    <button onclick="sendPrompt('Yes, {operation} {target}')">{Verb} {object type} ↗</button>
    <button onclick="sendPrompt('I want to change something in {target}')">Request changes ↗</button>
  </div>
</div>
<details class="rc-panel"><summary>All settings</summary>
  <p class="rc-group">{Group}</p>
  <div class="rc-kv"><span class="k">{Label}</span><span>{plain value, or <code>exact_id</code>}</span></div>
</details>
<details class="rc-panel"><summary>Markdown preview</summary>
  <table class="rc-md"><thead><tr><th>{exact key}</th></tr></thead><tbody><tr><td><code>{exact value}</code></td></tr></tbody></table>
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
*Markdown preview* holds one table for `parameters[]` (columns `name`, `type`, `required`, `default`, "—" when unset) and one key | value table for the rest. For ⚠️⚠️ `soft_delete`, after the click ask in chat: "Type the slug `{slug}` to delete it permanently." Call only when the typed text equals the slug.

**Markdown fallback (only when the render procedure can't run):**
> **{Target display name}**
> {What happens} · {description}
>
> | Parameter | Type · options |
> |---|---|
> | {p_name} | **{Plain type} · {flags}** |
>
> {query as a fenced `sql` block, for direct_sql}
> {notable settings} · {warning, if any}
>
> Reply **yes** to {verb} data view, or **show settings** / **show markdown** / **show JSON** to see more.

On request: settings as a Setting | Value table, markdown as Markdown tables with exact names in backticks, JSON in a fenced ` ```json ` block.

## Mental model

- A **data view** is a config item of `item_type` `data_view` whose `cfg_data` describes one read-only query over published domains' read views `usdf.<domain>` (§1).
- Two forms: **`direct_sql`** (a written query) or **`builder`** (sources, columns, filters compiled at publish) (§1, §6.5).
- Identity: `id` (uuid, used by `get`, `update`, `soft_delete`) and `slug` (used by everything else). The slug cannot change (§6.1).
- Lifecycle in the doc's words: **Author** (create, read, list, update, permanently delete) → **Publish** (compiles the saved configuration into the function `usdf.dvw_<normalized slug>` and records a publication) → **Use** (read the published definition, execute with named parameters). **Unpublish** drops the function and removes the latest publication record (§1, §9).
- A data view is not live until published. Saving never changes the published function; publishing again replaces it with the current saved configuration (§1).

## Prerequisites

- The Pivotly MCP connector is connected and signed in. The tenant comes from the MCP request's `x-tenant-id` header; headers are not tool inputs, and no `x-app-slug` or `x-run-identity-token` is sent (tool listing).
- Permissions (`data_view.<action>`, §3.2, §7): `view` (get, definition, publication lists), `list` (list), `create`, `edit` (update **and unpublish**), `delete` (soft_delete), `publish`, `execute`. On a restricted item (`acl_required: true`), item view/edit/publish/delete also need access grants (§3.3).
- Domains the query reads must be published (their read view `usdf.<domain>` must exist), or publish fails (§6.5, §9.1).
- `area` holds **functional-area codes**, never `fa-` slugs: each value must be the code of a published, active functional area (§6.1). Get codes from `config-item_functional-area` `list_published` (each area's `code`). When the user names an area by display name or by its `fa-` slug, find that area there and use its `code` (the code is the slug without `fa-`, per that tool's listing).

## Tool: `config-item_data-view`

Input: `{ operation, validate_schema_as?, args }`. `args` is omitted = `{}`. Unknown keys are rejected. Results are the raw API response envelope (`data`, `meta`, `status`, `error`, `message`, `pagination` on lists; errors add `details`, `error_code`) (§4). **Not documented by the tool:** an output schema and side-effect annotations; output shapes below come from the doc, side effects from the doc's endpoint descriptions.

### `args` properties

| Property | Type | Used by | Notes |
|---|---|---|---|
| `id` | string (uuid) | `get`, `update`, `soft_delete` (required) | Config item id (`data.id` of `create`, `id` of reads). |
| `slug` | string | `get_by_slug`, `publish`, `unpublish`, `list_publications`, `get_definition`, `execute` (required) | Exact, case-sensitive. |
| `fetchType` | `list` \| `paginated` | `list` | Default `paginated`; `list` returns every row. |
| `page` | number | `list`, `list_published`, `list_publications` | Integer ≥ 0, zero-based, default 0. |
| `pageSize` | number | same | `list` 1–100 (default 25); `list_published` / `list_publications` 1–500 (default 20). |
| `slugContains` | string | `list`, `list_published` | Case-insensitive substring; `%` and `_` are wildcards. |
| `search` | string | `list`, `list_published` | Substring of name or slug. |
| `sortModel` | array of `{ field, sort: asc \| desc }` | `list`, `list_published`, `list_publications` | Fields per operation, see Shared mechanics. |
| `filterModel` | array of items, or `{ items?, logicOperator?, quickFilterValues?, quickFilterLogicOperator? }` | same | Item `{ field, operator, value? }`. |
| `parameters` | object | `create`/`update`/`soft_delete`: request options `{ id? }` (create: id forbidden; update: must equal `args.id`; soft_delete: ignored). `execute`: `{ <p_name>: value }` | For execute, keys match `^[a-z][a-z0-9_]*$`; every published parameter without a default is required. |
| `data` | object | `create`, `update` (required); `soft_delete` (optional, shape-checked, never sent) | See `data` fields. |

### `data` fields (create / update)

| Field | Type | Req. | Notes |
|---|---|---|---|
| `slug` | string | yes | `^[a-z][a-z0-9_-]{0,127}$`; not starting `sys_`, `dtm_`, `dtm-`, `dtv_`, `dtv-`; unique across all config items. update: the CURRENT slug. Convention: `dvw-<kebab-name>`. |
| `item_type` | string | yes | Exactly `data_view`. |
| `cfg_data` | object | yes | The COMPLETE configuration; update replaces the stored one as a whole (§6.2, §8.5). |
| `name` | string | no | ≤ 255. create: missing or `""` → slug. update: trimmed, must not be blank (`REQUIRED` at `$.name`). |
| `description` | string \| null | no | ≤ 1000. update: `""`, blank or `null` clears it. |
| `full_path` | string | no | ≤ 500. create: missing or `""` → slug. update: blank fails 409 (`23502`). |
| `parent_item_id` | uuid \| null | no | Existence not checked; reads always return `parentItemId: null`. |
| `enabled` | boolean \| null | no | create: default `true` (`null` → `true`). update: `null` fails 409. Not consulted by publish or execute. |
| `area` | string[] | no | Functional-area codes (see Prerequisites); default `[]`; `[]` clears on update; deduplicated and sorted. |
| `acl_required` | boolean | no | Default `false`; `true` rejected on create (`ACL_MANAGE_GRANT_REQUIRED`); changing it needs ACL administration rights. |
| `version` | integer | no | IGNORED; never send it. No optimistic concurrency: last write wins. |
| `id` | uuid | no | create: FORBIDDEN. update: optional, equal to `args.id`. |

### `cfg_data` (§6.2–§6.6)

| Field | Rule |
|---|---|
| `authoring_mode` | `builder` \| `direct_sql`. Always set it (convention): absent is checked as `direct_sql` at publish; `""` passes save, fails publish. |
| `implementation` | `function` \| `view`; publish always creates a function. Convention: send `function`. Cannot change once published (`IMMUTABLE_IMPLEMENTATION`). |
| `direct_sql` | Required non-empty for `direct_sql`. ONE read-only query against `usdf.<domain>` (never `usdf.<domain>_b` / `_c`). None of `CREATE`, `DROP`, `ALTER`, `TRUNCATE`, `GRANT`, `REVOKE`, `COMMENT`, `COPY`, `REINDEX`, `VACUUM`, `ANALYZE`, `CLUSTER`, `LOCK`, `INSERT`, `UPDATE`, `DELETE`, `MERGE` as a standalone word, even in literals, comments or identifiers (`created_at`, `last_update` pass). Reference parameters by bare name (`p_status`) or position (`$1`). |
| `builder` | `{ sources, columns?, filters? }` (§6.5). `sources[]`: `domain`, `role` (`primary` \| `joined`), `alias`, `join_type` (default `LEFT JOIN`), `join_on` (default `true`), `view_slug`, `data_view_slug`. `columns[]`: `attribute` (required at publish), `source`, `alias`, `included` (default true), `sort`. `filters[]`: `column`, `op` (`equals` default, `not equals`, `greater than`, `less than`, `in`, `is null`, `is not null`), `value`, `logic` (default `AND`). |
| `parameters` | Array, in order: `{ name, type?, data_type?, required?, default?, description? }`. `name` `^p_[a-z][a-z0-9_]*$`, unique, required at publish. `type` one of `text`, `integer`, `uuid`, `boolean`, `numeric`, `date`, `timestamptz`. Once one parameter has a default (a non-null `default`, or `required` not `true`), every later one needs one. Put required parameters first. |
| `columns` | Optional descriptions `{ name?, source?, type?, … }`; duplicate names rejected. Convention: leave it out so publish records the discovered output columns (§6.4, §14 item 11). |
| `slug` | Optional copy; when non-empty must equal `data.slug` (`SLUG_DENORM_MATCH`). |
| `description` | Free text. |
| `area` | Free label (non-blank string or non-empty array); NOT used for access or publish. The access `area` is `data.area`. |

### Operations

| Operation | § | Side effect | Required `args` | Key result fields |
|---|---|---|---|---|
| `get_by_slug` | 8.1 | read | `slug` | `data` record in camelCase (`id`, `slug`, `version`, `cfgData`, `fullPath`, `area`, `aclRequired`, `enabled`…) + `access` { `can_edit`, `can_execute`, `can_publish`, `can_delete`, … }. Does not say whether published. |
| `get` | 8.2 | read | `id` | Same as `get_by_slug` (no `message`). |
| `list` | 8.3 | read | — | `data[]` rows (camelCase, no `access`), `pagination`. Not filtered by item access; includes `isDeleted: true` rows; no published state. |
| `validate_schema` | — | read, writes nothing | `validate_schema_as` + that op's `args` | See validate_schema. |
| `create` | 8.4 | ⚠️ writes; confirm | `data` | 201, `meta` { `action`: `insert`, `id`, `slug`, `version`: 1 }; `data` in snake_case. Never publishes. |
| `update` | 8.5 | ⚠️ writes; confirm | `id`, `data` | `meta.action` `update` (`insert` when the id matched no item: an unknown id CREATES); `meta.version`. Never changes the published function. |
| `soft_delete` | 8.6 | ⚠️⚠️ PERMANENT delete + teardown of current publication; card + typed slug | `id` | `data` { `id`, `item_type`, `slug`, `version` }, `message` `delete`. `meta.cleaned` is diagnostic only. |
| `publish` | 9.1 | ⚠️ goes live; confirm | `slug` | `meta` { `slug`, `db_object_name`, `pub_id` }, `message` `Data view "<slug>" published as function <db_object_name>.` |
| `unpublish` | 9.2 | ⚠️ takes live function down; confirm each call | `slug` | `message` `Data view "<slug>" unpublished.` + `meta.dropped`, or `Data view "<slug>" has no active publication.` |
| `list_published` | 9.3 | read | — | One row per slug: `view_slug`, `name`, `description`, `parameter_signature`, `db_object_name`, `published_at`, `published_by`. |
| `list_publications` | 9.4 | read | `slug` | Records: `id` (= `pub_id`), `status`, `implementation`, `parameter_signature`, `db_object_name`, `published_at`, `published_by`; newest first by default. Unknown slug → `[]`. |
| `get_definition` | 10.1 | read | `slug` | `data.parameters[]` { `name`, `type`, `required`, `default`? }, `data.columns[]` { `name`, `type` }, from the latest publication, not the saved item. |
| `execute` | 10.2 | read-only run | `slug`; `parameters` as needed | `data[]` row objects keyed by output column; every row, no paging or limit. |

Example (create):
```json
{ "operation": "create", "args": { "data": {
  "slug": "dvw-open-orders", "item_type": "data_view", "name": "Open orders",
  "description": "Open orders by status", "area": ["sales"],
  "cfg_data": { "authoring_mode": "direct_sql", "implementation": "function",
    "direct_sql": "SELECT id, status, amount, created_at FROM usdf.orders WHERE status = p_status AND amount >= COALESCE(p_min_amount, 0)",
    "parameters": [
      { "name": "p_status", "type": "text", "required": true, "description": "Order status" },
      { "name": "p_min_amount", "type": "numeric", "required": false, "default": 0 } ] } } } }
```
Example (execute): `{ "operation": "execute", "args": { "slug": "dvw-open-orders", "parameters": { "p_status": "open", "p_min_amount": 100 } } }` → `data: [{ "id": "…", "status": "open", "amount": "1250.00", "created_at": "2026-11-03 08:15:00+00" }]`.

## validate_schema

Read-only: runs exactly the input checks of `create` or `update` on the `args` that operation would be sent, and writes nothing. No confirmation, no stage.

- **Only if the live tool lists it.** Check the `operation` enum the client shows at run time. If `validate_schema` is missing, or a call is rejected because `operation` does not accept it, skip every validation step for the rest of the conversation and go straight to the Review card. Never report that as a payload problem.
- Call: `{ "operation": "validate_schema", "validate_schema_as": "create" | "update", "args": <the exact args> }`. `validate_schema_as` is required here and not allowed with any other operation.
- **Passed** (result text starts with `validation: passed`): show the card for the same `args`. It may carry one muted line from the result's `not_checked`, e.g. "Checked before saving · uniqueness, area codes and permissions are checked when it saves".
- **Rejected** (an error listing each issue with its path, e.g. `operation "create": args.data.slug: …`): no card. Fix mechanical issues yourself (a key with a documented default, `item_type` `data_view`, your own type or format mistake, a missing `p_` you introduced). A fix that changes a value the user gave or what they asked for (renaming their slug or parameter, dropping a filter, changing a type) is shown in plain words and asked first. Values only the user knows are asked. Validate again; after 3 failed rounds, stop and report the remaining issues.
- A pass never replaces the user's yes. A change requested at the card → rebuild, validate again, new card.
- The write can still fail: slug uniqueness, stored slug, area codes, after-publish rules, transport locks and permissions are checked only when it runs; and many rules are checked only at publish (see Pitfalls).

## Shared mechanics

- **Two spellings, by layer.** Request bodies and save responses use snake_case (`cfg_data`, `full_path`, `acl_required`, `parent_item_id`, `item_type`). Reads return camelCase (`cfgData`, `fullPath`, `aclRequired`, `parentItemId`, `itemType`, `isDeleted`, `createdAt`). Keys inside `cfgData` stay as stored (`authoring_mode`, `direct_sql`). Publication rows use snake_case (`view_slug`, `published_at`). Copy each as shown; never convert.
- **Sort / filter fields per operation** (unknown fields are ignored silently; an invalid model is dropped silently): `list` → `id`, `itemType`, `isDeleted`, `version`, `enabled`, `parentItemId`, `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`, `area`, `aclRequired`; `list_published` → `view_slug`, `name`, `published_at`, `published_by`, `db_object_name`; `list_publications` → `status`, `implementation`, `published_at`, `published_by`, `parameter_signature`, `db_object_name` (§5).
- **Filter operators:** `contains`, `doesNotContain`, `startsWith`, `endsWith` (text, `%`/`_` wildcards); `equals`, `is`, `=`, `doesNotEqual`, `not`, `!=`, `>`, `>=`, `<`, `<=`, `after`, `before`, `onOrAfter`, `onOrBefore` (need a non-null value); `isAnyOf` (non-empty array); `isEmpty`, `isNotEmpty`. On `list_publications`, pattern operators on `status`, or a `status` outside `not_started` / `publishing` / `complete`, fail with 500.
- **Large numbers:** whole numbers of 16+ digits in stored JSON (`cfgData`, published defaults, json columns) come back as strings (§4.1).
- **Errors:** save rejections are 4xx with `error_code`; validator issues are `error_code` `INVALID`, `message` `Validation failed`, `details[]` { `path`, `code`, `detail`, `remediation`, `current`?, `proposed`? }. Publish configuration rejections are **500 with an `error_code`**; read and execute failures are 500 with a message only (§11). Use `error_code`, not the status.
- **Function name:** `usdf.dvw_` + slug minus a leading `dvw-`/`dvw_`, with `-` → `_` (`dvw-open-orders` → `usdf.dvw_open_orders`) (§7).

## Workflows

### Find and inspect (reads, no confirmation)
1. By slug → `get_by_slug`; by id → `get`; browse → `list` (`search`, `slugContains`, `sortModel` `[{ "field": "modifiedAt", "sort": "desc" }]`).
2. "Is it live?" → `list_publications` (`slug`): a `complete` row means a publication exists; then `get_definition` for its parameters and columns. Saved-vs-live differences: compare `cfgData` with the definition.
3. "Which views can I run?" → `list_published`.

### Create a data view

**Slug check before create (S1).** Once the slug is chosen, and before `validate_schema` and the create Review card, call `pivotly_check_slug` with `{ "slug": "<slug>" }`. It is a read: no card, no approval. Slugs are unique across every config item type, and a deleted item keeps its slug, so a `get_by_slug` on this type alone is not enough. `taken` → name each holder (item type, name, deleted or not), propose a free slug and check it again; no create card. `unknown` → say which types could not be checked (`not_checked`) and add that as a warning line on the card. `available` → go on. The create can still be refused as a duplicate; then follow the error table.

1. Gather: what rows, from which domain(s), which inputs. Pick `direct_sql` when the view takes parameters (builder filter values are literal text, never parameters). Ask for anything only the user knows (domain, columns, area by name).
2. Build the payload: slug `dvw-…`, `item_type` `data_view`, `cfg_data` with `authoring_mode`, `implementation` `function`, the query, `parameters` (required ones first). Resolve area names or `fa-` slugs to codes via `config-item_functional-area` `list_published`. Pre-check the publish-only rules (Pitfalls) and fix or ask.
3. Validate, only if the live tool lists `validate_schema` (otherwise go to step 4): `validate_schema` with `validate_schema_as: "create"` and the exact `create` args. Rejected → fix mechanical issues yourself; a fix that changes a value the user gave: show it and ask first; values you can't know: ask. Validate again; after 3 rounds, stop and report. Passed → step 4.
4. ⚠️ Preview the same payload → Review card (render, then wait). The user requests a change → back to step 3.
5. Call `create` with exactly that payload. On error: report (`details[].code` and `detail`), propose a fix, back to step 3. Never retry unasked.
6. Report the saved `id`, `slug`, `version`. Say it is not live yet. Offer: Publish a data view.

### Update a data view
1. `get` (or `get_by_slug`) right before editing; last write wins.
2. Build `data` = current `slug`, `item_type` `data_view`, the COMPLETE `cfgData` with the user's change applied (sent as `cfg_data`). Send `name`, `description`, `area`, `enabled`, `full_path`, `acl_required` only when changing them (absent keeps the stored value); never send `parent_item_id` from a read (it reads back `null`). Don't change `implementation` or a non-empty `cfg_data.slug` on a published view.
3. Validate, only if the live tool lists `validate_schema` (otherwise go to step 4): `validate_schema` with `validate_schema_as: "update"` and the exact `update` args (`id` + `data`). Same fix rules and 3-round limit as create.
4. ⚠️ Preview → Review card (render, then wait). Show what changed versus the saved version. Change requested → back to step 3.
5. Call `update` with exactly that payload. On error: report, propose a fix, back to step 3.
6. Report the new `version`. If the view is published, say the live function is unchanged until republished. Offer: Publish a data view.

### Publish a data view
1. `get_by_slug` and show what is SAVED (version, mode, query, parameters). Run the publish pre-check (Pitfalls). Check `list_published` for another slug with the same `db_object_name`; if found, warn that publishing replaces that function.
2. ⚠️ Review card for `publish` with the saved content (render, then wait). Never reuse an earlier create/update approval.
3. Call `publish` with `slug`. A 500 with `error_code` (`INVALID_CFG_DATA`, `INVALID_PARAMETER_NAME_PREFIX`, `INVALID_SQL_DDL_KEYWORD`, `INVALID_SQL_BASE_TABLE_REFERENCE`, `INVALID_FILTER_OP`, `PUBLISH_FAILED`) is a configuration problem: nothing changed; explain the `message`, offer: Update a data view. Never retry unasked.
4. Verify: `list_publications` (newest row `complete`, `id` = `meta.pub_id`) and `get_definition`. Report the function name, parameters and output columns from those reads.

### Run a data view
1. `get_definition` (`slug`). 404 → not published; offer publishing.
2. Collect a value for every parameter with `required: true` and no `default`; ask the user for missing ones. Use only published names (`p_…`).
3. Call `execute`. Large results: every row is returned; warn before running a view without filtering parameters on big domains. `numeric`/`bigint` values are strings; dates are database text.
4. 500 `Failed to execute data view "<slug>"` carries no detail: re-check keys, required values and types against the definition, and whether the latest publication's function was dropped (`list_publications`).

### Unpublish a data view
1. `list_publications` (`slug`): count `complete` records. Each `unpublish` removes only the latest one; older ones become current, so `get_definition` still answers and `execute` fails with 500.
2. ⚠️ Review card for one `unpublish` call (render, then wait), stating how many records remain after it.
3. Call `unpublish`. Report the `message`. If records remain and the user wants it fully retired, offer the next call: a new card, a new yes. Done when the answer is `Data view "<slug>" has no active publication.`
The config item is unchanged. After-publish rules keep applying while any record remains.

### Delete a data view permanently
1. `get_by_slug` or `get`; confirm `itemType` is `data_view` (the delete acts on any item id, whatever its type). `list_publications` to show whether it is published and how many records exist.
2. ⚠️⚠️ Review card for `soft_delete` (render, then wait): "Delete permanently", warning that the item and its live function are removed and cannot be restored. After the click, ask the user to type the slug.
3. Only when the typed slug matches: call `soft_delete` with `id` and `confirm_irreversible: true`. On `CFG_ITEM_LOCKED` or `P0001`, nothing was removed; report.
4. Report. If the view had been published more than once, older publication records remain (the slug stays in `list_published`, `get_definition` answers, `execute` fails). Offer: Unpublish a data view, one confirmed call per record.

## User phrasing → call

| User says | Call |
|---|---|
| "show me dvw-open-orders" | `get_by_slug` `{ slug }` |
| "which data views do we have / find the orders views" | `list` `{ search: "orders" }` |
| "is it live / what parameters does it take" | `list_publications` `{ slug }` then `get_definition` `{ slug }` |
| "which views can I run" | `list_published` |
| "write a view that lists open orders by status" | Create workflow → `create` |
| "add a p_since parameter / change the query" | Update workflow → `update` (full `cfg_data`) |
| "is this valid / check before saving" | `validate_schema` with `validate_schema_as` `create` or `update` |
| "publish it / make it live" | Publish workflow → `publish` `{ slug }` |
| "run it for status open" | `get_definition` then `execute` `{ slug, parameters: { p_status: "open" } }` |
| "take it offline / unpublish it completely" | Unpublish workflow → `unpublish`, one confirmed call per record |
| "delete / drop / get rid of that view", "disable it" | Delete workflow → `soft_delete` (permanent; say so; there is no disable-only operation) |
| "put it in the Sales area" | `config-item_functional-area` `list_published` → code → `update` with `data.area` |

## Pitfalls

- **`soft_delete` is permanent**, not a disable, and is not type-checked: it deletes whatever item the id names. Confirm the type first. There is no restore (§8.6). To keep a view but stop it running, unpublish instead.
- **Passes save, fails publish** (§14 item 2): parameter without `name`; `type: ""`; required parameter after one with a default; non-boolean `required` without `default`; unconvertible `default`; `authoring_mode` or `implementation` `""`; builder without a `primary` source (publishes a function with no rows and one column `?column?`); primary source without a usable `domain`; builder column without `attribute`; filter `op` `in`; filter `column` alias-qualified (`o.status` is one name) or whitespace-only; any query the database cannot compile, two output columns with the same name, or more than one statement.
- **Keyword rule over-matches:** a column or alias named `comment`, `update`, `lock`, `copy` etc. is rejected even inside quotes or comments. Rename with an alias that joins words by `_`.
- **`${…}` tokens** resolve once at publish (`env`, `settings`, `template`; others become `''`). Changes to them need a republish (§6.6).
- **Shared function names:** `dvw-orders`, `dvw_orders` and `orders` publish to the same function; publishing one replaces the others' (§9.1). Very long slugs (function name over 63 characters) may fail republish (§14 item 8, not verified).
- **Saved ≠ live.** `get`/`get_by_slug` show the saved item; `get_definition`/`execute` use the latest publication. Republish after every save that should go live.
- **`get_definition` column names** come from `columns[].source`; authored `columns` without `source` come back with `name: ""`, and a non-string `source` makes it fail with 500. Leave `cfg_data.columns` out.
- **Area:** `data.area` takes codes (`sales`), never `fa-sales`; `FA_NOT_PUBLISHED` means a code is not a published, active area: re-check `list_published` of `config-item_functional-area`. On a restricted item, changing `area` needs ACL administration rights (403 `ACCESS_DENIED`).
- **`list`** shows restricted and `isDeleted` rows and no published state. Use `list_published` / `list_publications` for live state.
- **`unpublish`** needs `data_view.edit` (there is no separate unpublish permission) and works even when the config item no longer exists.
- **Scoped permissions:** a permission held only in an app-scoped role can pass the route check and still be refused (403 `ACCESS_DENIED`) on create or publish (§14 item 15).
- **`CFG_ITEM_LOCKED`** (409): the item came through configuration transport; change it at its source. Only `enabled`, `full_path`, `parent_item_id`, `area`, `acl_required` can change here.
- **Not-found messages** end in ` not found` even when doubled (`… Publish the data view first. not found`); match on status or `error_code`, not text.
- **Doc vs tool:** the REST doc sends `sortModel`/`filterModel` as JSON strings; the tool takes arrays/objects and encodes them. The tool rejects keys the doc would store (extra keys in `parameters[]` items, `builder`, `builder.sources[]`, `builder.filters[]`): keep to the listed keys. The tool's operation names (`soft_delete`, `list_published`, `list_publications`, `get_definition`) map to the doc's delete, published list, publication history and definition endpoints.
