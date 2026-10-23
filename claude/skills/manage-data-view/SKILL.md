---
name: manage-data-view
description: Find, read, list, create, update, soft-delete, publish, unpublish, inspect and execute Pivotly data views (named, parameterized, read-only SELECT queries over published domains, stored as data_view config items) through the Pivotly MCP tool config-item_data-view. Use it whenever someone mentions a Pivotly data view, a dvw- slug, a saved parameterized query or a published usdf.dvw_ function, even without naming Pivotly, e.g. write a data view that lists open orders by status, add a p_since parameter to this view, publish the view, is the data view live, what parameters does it take, run the open orders view for status open, why did my data view save fail, unpublish it completely, disable that view, INVALID_SQL_DDL_KEYWORD, PUBLISH_FAILED.
category: core
---

```skill
category: core
```

# Manage Pivotly data views

One MCP tool, `config-item_data-view`, covers the whole data view lifecycle: author the config item, publish it as a database function, then read its published definition and execute it. `§` numbers cite the internal Data View REST reference (revision 2026-10-06). That doc is **not shipped** with this plugin; everything you need is in this file.

## Safety / confirmation policy

- **Never run a write without the user's explicit yes.** Writes are `create`, `update`, `soft_delete`, `publish` and `unpublish`. Reads (`get_by_slug`, `get`, `list`, `list_published`, `list_publications`, `get_definition`) and `execute` (a read-only query, §10) need no confirmation.
- **One confirmation per call.** Every ⚠️ step renders the Review card with `show_widget`, then ends the turn. Markdown only when that tool is unavailable or the call fails. A yes or button click approves exactly the payload on that card, for one call.
- **One gate per lifecycle stage; never advance a stage unasked.** Saving (`create` / `update`) never makes anything live. "Create the view" ends after `create`: report the saved result and *offer* to publish. Even "create and publish it" is two gates: the publish card comes only after the saved result is on screen.
- **Resolve unknowns before the card.** Ask for a missing slug, SQL, parameter type or default first. A card never contains a `<placeholder>`.
- **Verify a crossing before reporting it.** After `publish`, read `list_publications` or `get_definition` and report what they show. After `unpublish`, report the message and what remains.
- Never author `cfg_data._runtime`. Never send `data.id` on `create`. Never guess an `id`: an `update` to an unknown id **creates** a new data view (§8.5).

## Review card

Every ⚠️ step shows this card and waits for the reply. Never call the tool before it.

**Render procedure (required, in this order):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]` (platform `desktop` unless the client is mobile). Don't mention it.
3. Call `show_widget` with the HTML card below and a specific snake_case `title`, e.g. `review_create_dvw_open_orders`, `review_publish_dvw_open_orders`.
4. End the turn. Don't restate the card in prose (one line at most on what happens on yes). Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback. Never put `<details>` or other HTML in the fallback.

**Plain words** (visible summary and All settings only; Markdown preview and JSON keep exact names)
| Source value | Say |
|---|---|
| `authoring_mode: direct_sql` | Written SQL (SELECT only) |
| `authoring_mode: builder` | Built from sources, columns and filters |
| parameter `type` `text` / `integer` / `numeric` | Text / Whole number / Number |
| `boolean` / `date` / `timestamptz` / `uuid` | Yes/No / Date / Date & time / ID (UUID) |
| no `type` | Text (publish uses `text`) |
| `required: true`, no `default` | must be given |
| `required` false or absent, no `default` | optional · empty when not given |
| `default: <v>` | optional · default <v> |
| `enabled: false` | Disabled |
| `implementation: function` | Published as a function |
| `area` | Area |
| `columns[]` | Column notes (descriptive only) |

**Icon:** data view → `ti-table` (Tabler outline). **Summary column headers:** create / update → "Field" | "Type · options" (one row per `cfg_data.parameters[]` item, label = the exact parameter name, plus a first row "Query" | mode and the `usdf.<domain>` names it reads); publish, unpublish, soft-delete → "Setting" | "Value".

**HTML card** (`widget_code` for `show_widget`; theme colors only through CSS variables, font weights 400/500 only). Keep the `<style>` block and the closing `<script>` exactly as written; fill only the `{…}` parts:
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
      <p style="margin:0;font-weight:500">{Target display name}</p>
      <p style="margin:0;font-size:13px;color:var(--text-secondary)">{What happens} · {description}</p>
    </div>
  </div>
  <div style="border-top:0.5px solid var(--border);margin:14px 0 12px"></div>
  <div style="display:grid;grid-template-columns:1fr 1fr;row-gap:8px;font-size:13px">
    <span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">{Column 1 header}</span><span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">{Column 2 header}</span>
    <span style="color:var(--text-secondary)">{Label}</span><span style="font-weight:500">{Plain type or value} · {flags}</span>
  </div>
  <p style="font-size:13px;color:var(--text-secondary);margin:14px 0 0">{notable settings, joined with ·}</p>
  {only if permanent / irreversible / affects existing data:}
  <p style="font-size:13px;color:var(--text-warning);margin:6px 0 0">{warning, one line}</p>
  <div style="display:flex;gap:8px;margin-top:14px">
    <button onclick="sendPrompt('Yes, {operation} {target}')">{Verb} data view ↗</button>
    <button onclick="sendPrompt('I want to change something in {target}')">Request changes ↗</button>
  </div>
</div>
<details class="rc-panel"><summary>All settings</summary>
  {repeat per group, e.g. Identity, Query, Parameters, Columns, Other:}
  <p class="rc-group">{Group}</p>
  <div class="rc-kv"><span class="k">{Label}</span><span>{plain value, or <code>exact_id</code>}</span>{…one pair per value}</div>
</details>
<details class="rc-panel"><summary>Markdown preview</summary>
  {one table per list, e.g. parameters (columns name | type | required | default | description), "—" when unset:}
  <table class="rc-md"><thead><tr><th>{exact key}</th>{…}</tr></thead><tbody><tr><td><code>{exact value}</code></td>{…}</tr></tbody></table>
  {then the remaining scalar keys:}
  <table class="rc-md"><thead><tr><th>key</th><th>value</th></tr></thead><tbody><tr><td><code>{data.cfg_data.direct_sql}</code></td><td><code>{exact value}</code></td></tr></tbody></table>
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
Example, new view: header "Open orders" · "New data view · Open orders since a date"; rows Query → "Written SQL · reads usdf.orders", `p_status` → "Text · must be given", `p_since` → "Date · optional · default 2026-01-01"; settings "Enabled · not published until you publish it"; buttons "Create data view ↗", "Request changes ↗".

Card content per write:
- **create / update**: All settings holds the full `direct_sql` (or every builder source, column and filter), every parameter field, `columns`, `area`, outer fields. Update subtitle: "Update · replaces the whole saved definition (version {n} → {n+1})"; warning when a published version exists: "Saved only. Callers keep the published version until you publish again."
- **publish** (shows the *saved* record from a fresh `get_by_slug`, not the earlier payload): rows Slug, Saved version, Query, Parameter signature, Function name (`usdf.dvw_…`, §6.7). Warning: "Replaces the live function now. Domains that read through this view switch to it." Add "Also replaces the function of {other slug}" when another data view maps to the same function name.
- **unpublish**: rows Slug, Publication being removed (published_at, `db_object_name`), Publications left after this call. Warning: "execute fails until the view is published again."
- **soft_delete**: rows Slug, Name, Version. Warning: "Only disables the item. The published function stays callable; unpublish separately."

**Markdown fallback (only when the render procedure can't run):**
> **{Target display name}**
> {What happens} · {description}
>
> | Field | Type · options |
> |---|---|
> | {Label} | **{Plain type} · {flags}** |
>
> {notable settings} · {warning, if any}
>
> Reply **yes** to {verb} the data view, or **show settings** / **show markdown** / **show JSON** to see more.

On request: settings as a two-column table (Setting | Value), markdown as Markdown tables with exact names in backticks, JSON in a fenced ` ```json ` block.

## Mental model

- A **data view** is a config item (`item_type` = `data_view`) holding a named, parameterised, read-only SELECT over published domains, defined in `cfg_data` (§1, §6).
- Two authoring modes: **`direct_sql`** (you write the SELECT over `usdf.<domain>`, parameters by bare name such as `p_status`) or **`builder`** (sources, columns, filters compiled to a SELECT; cannot use parameters).
- Identity: `id` (UUID) for `get` / `update` / `soft_delete`; `slug` for everything else. The slug never changes.
- Lifecycle, in the doc's words: **Author** (create, read, list, update, soft-delete) → **Publish** (compile the stored definition into function `usdf.dvw_<slug>`; list publications; unpublish) → **Use** (read the published definition, execute with named parameters).
- Saving and publishing are separate. A saved change has no effect on the published function until you publish again. `get_definition` and `execute` always use the latest publication.

## Prerequisites

- The Pivotly MCP connector is connected and signed in. The tool forwards the user's identity; the tenant comes from the MCP request's `x-tenant-id` header. Headers (`Authorization: Bearer <JWT>`, `X-Tenant-Id`, `X-App-Slug`) are **not** tool inputs.
- The user needs a permission on object type `data_view` per operation (§3.2): `view` (get_by_slug, get, list_published, list_publications, get_definition), `list` (list), `create`, `change` (update **and** unpublish), `delete` (soft_delete), `publish`, `run` (execute).
- Domains a view reads must already be published (they are read as `usdf.<domain>`).

## Tool `config-item_data-view`

Purpose: author, publish, inspect and run data views. Input `{ operation, args }`.

| Input | Type | Required | Default | Notes |
|---|---|---|---|---|
| `operation` | string enum | yes | — | `get_by_slug` \| `get` \| `list` \| `create` \| `update` \| `soft_delete` \| `publish` \| `unpublish` \| `list_published` \| `list_publications` \| `get_definition` \| `execute` |
| `args` | object | no | `{}` | Fields below; unknown keys are rejected (`additionalProperties: false`) |

`args` properties (exactly as the schema has them):

| Name | Type | Used by | Notes |
|---|---|---|---|
| `slug` | string, min 1 | get_by_slug, publish, unpublish, list_publications, get_definition, execute (**required** there) | Exact, case-sensitive |
| `id` | string, UUID `^[0-9a-f]{8}-…$` (lowercase) | get, update, soft_delete (**required** there) | From `get_by_slug` / `list` / a write result |
| `fetchType` | `list` \| `paginated` | list | Default `paginated`; `list` returns every row, `page`/`pageSize` not sent |
| `page` | integer ≥ 0 | list, list_published, list_publications | Zero-based, default 0 |
| `pageSize` | number | same | list 1–100 (default 25); the others 1–500 (default 20) |
| `slugContains` | string | list (slug), list_published (`view_slug`) | Case-insensitive substring |
| `search` | string | list (`name` or `slug`), list_published (`name` or `view_slug`, trimmed) | |
| `sortModel` | array of `{ field, sort: "asc"\|"desc" }` | the three lists | Fields per list in Shared mechanics |
| `filterModel` | array of `{ field, operator, value? }`, or `{ items?, logicOperator?, quickFilterValues?, quickFilterLogicOperator? }` | the three lists | Shared mechanics |
| `parameters` | object | execute: `{ p_name: value }`; create/update/soft_delete: request parameters `{ id? }` | create: `id` forbidden; update: `id` must equal `args.id`; soft_delete: ignored |
| `data` | object | create, update (**required**); soft_delete (optional) | Below |

`args.data` properties (snake_case; `additionalProperties: false`):

| Name | Type | create | update | soft_delete |
|---|---|---|---|---|
| `slug` | string 1–255 | **required**; effective `^[a-z][a-z0-9_-]{0,127}$`, not `sys_` / `dtm_` / `dtm-` / `dtv_` / `dtv-`, unique across all config items | **required** = current slug (cannot be renamed) | optional, must equal stored slug |
| `item_type` | string | **required** `"data_view"` | **required** `"data_view"` | ignored |
| `cfg_data` | object | **required**, complete definition | **required**, complete; replaces the stored one wholesale | optional; if sent, replaces it (even `{}`) |
| `name` | string ≤ 255 | omitted or `""` → the slug | omitted → kept; `""` → fails `REQUIRED` | as update |
| `description` | string ≤ 1000 or null | stored as sent | omitted → kept; null / `""` → cleared | as update |
| `parent_item_id` | UUID | existence not checked | omitted → kept; cannot be cleared | as update |
| `full_path` | string ≤ 500 | omitted or `""` → the slug | omitted → kept; `""` → 500 `23502` | as update |
| `enabled` | boolean or null | null/omitted → `true` | boolean; null → 500 `23502` | ignored (forced `false`) |
| `version` | integer > 0 | ignored, not sent by the tool (server-managed) | same | same |
| `id` | UUID | **forbidden** | optional, must equal `args.id` | ignored |

Output: **no `outputSchema` in the tool listing.** The tool returns the raw API response (envelope in Shared mechanics). Not documented: whether the tool flags failures as an MCP `isError` result. Always read `error`, `status`, `error_code` and `details` in the result before chaining or reporting success.

### get_by_slug (§8.1) · read-only
- `args.slug`. Returns `data` = one record in the **camelCase read shape** (`id`, `itemType`, `version`, `enabled`, `name`, `slug`, `fullPath`, `cfgData`, `createdAt`, …). Use `data.id` for update/soft_delete and `data.cfgData` as the base for an update. Disabled items are returned.
- 404 `data_view with slug "<slug>" not found` → check the spelling with `list` (`slugContains`), or offer to create.
- Example: `{"operation":"get_by_slug","args":{"slug":"dvw-open-orders"}}`

### get (§8.2) · read-only
- `args.id`. Same read shape. 404 `Config item not found` or `Config item type mismatch: expected data_view, got <type> not found` → the id is wrong or belongs to another item type; look the view up by slug.

### list (§8.3) · read-only
- Paging/sort/filter args. Returns `data` = array of read-shape records plus `pagination { page, page_size, total_records }`. Disabled items are **included**; filter `enabled` `equals` `true` to hide them. Default order `createdAt` desc.
- 500 `Failed to fetch config items` → usually a filter value that can't be compared with its field; fix the filter.
- Example: `{"operation":"list","args":{"search":"orders","filterModel":{"items":[{"field":"enabled","operator":"equals","value":true}]}}}`

### create (§8.4) · ⚠️ writes (confirm with the Review card first)
- `args.data` with `slug`, `item_type: "data_view"`, `cfg_data`; optional `name`, `description`, `parent_item_id`, `full_path`, `enabled`. `args.parameters`, if sent, must not hold `id`.
- Returns 201, `data` = stored row in the **snake_case write shape** (`id`, `version` = 1, `cfg_data`, `full_path`, …), `meta { action: "insert", id, slug, version, item_type }`. Saving does not publish.
- Errors: 500 `INVALID` + `details[]` → fix each listed `path` (table in Shared mechanics), re-confirm, retry. 500 `23505` `Slug "<slug>" already exists…` → the view exists: offer an update of it instead. 500 `22023` `…already exists with item_type…` → another item type owns the slug; pick a new slug. 400 `ID should not be provided for creation…` → drop `id`.
- Example `args`: `{"data":{"slug":"dvw-open-orders","item_type":"data_view","name":"Open orders","description":"Open orders since a date","cfg_data":{"authoring_mode":"direct_sql","implementation":"function","direct_sql":"SELECT id, status, amount, created_at FROM usdf.orders WHERE status = p_status AND created_at >= p_since","parameters":[{"name":"p_status","type":"text","required":true},{"name":"p_since","type":"date","required":false,"default":"2026-01-01"}]}}}`

### update (§8.5) · ⚠️ writes (confirm with the Review card first)
- `args.id` + `args.data` with the **current** `slug`, `item_type: "data_view"` and the **complete** `cfg_data`. A partial `cfg_data` replaces the whole definition and loses the rest. Omitted outer fields are kept.
- Build it from a fresh read: take `data.cfgData` from `get` / `get_by_slug`, apply the change, send it as `cfg_data`. Don't copy `parentItemId` (reads always show `null`; omitting keeps the stored parent).
- Returns 200 write shape, `meta.action` = `update`, `version` + 1. **If `meta.action` is `insert`, the id was unknown and a new view was created**: tell the user at once.
- Errors: `INVALID` → fix `details[]`; `IMMUTABLE_IMPLEMENTATION` / `IMMUTABLE_SLUG_DENORM` (remediation `drop_and_recreate`) → a published view can't change `implementation` or `cfg_data.slug`; send the published values (or omit them). 500 `22023` `Slug mismatch for id…` → send the stored slug. 400 `ID mismatch between URL and body.` → make `parameters.id` / `data.id` equal `args.id` or drop them.

### soft_delete (§8.6) · ⚠️ writes (confirm with the Review card first)
- `args.id`; `args.data` optional (normally omit it). Sets `enabled` = `false`, increments `version`. `is_deleted` stays `false`; the view stays readable, listable, updatable (set `enabled: true` to restore) and publishable, and its slug can't be reused. **It does not unpublish**: the published function stays callable.
- Errors: 404 as `get`. 500 `INVALID` → the stored definition no longer passes current save rules; fix it with an update first.

### publish (§9.1) · ⚠️ makes it live (separate gate, after the saved result is shown)
- `args.slug`. Compiles the **currently stored** definition (`enabled` and soft-delete don't block it). Synchronous: returns `data` `{}`, `meta { slug, db_object_name, pub_id }`, `message` `Data view "<slug>" published as function <db_object_name>.`
- Each call drops and recreates the function and adds a new publication record. Domains that read through this view are re-bound to it. Slugs that map to the same function name replace each other's function (§6.7).
- On failure nothing changes. Errors (all 500 except `NOT_FOUND` 404): `NOT_FOUND` → wrong slug; `INVALID_CFG_DATA` → fix the named problem (empty `direct_sql`, blank parameter name, `type` `""` or invalid); `INVALID_SQL_DDL_KEYWORD` (`meta.keyword`) / `INVALID_SQL_BASE_TABLE_REFERENCE` → rewrite as a plain SELECT on `usdf.<domain>`; `INVALID_FILTER_OP` → builder filter `op` `""`; `PUBLISH_FAILED` → read the database text (bad SQL, unknown domain/column, parameter ordering, unconvertible `default`, builder pitfalls). Fix with an update (own gate), then a new publish gate.
- Verify: `list_publications` (newest row `id` = `pub_id`, `status` `complete`) or `get_definition`.

### unpublish (§9.2) · ⚠️ takes the live version down (separate gate)
- `args.slug`. Removes **only the most recent** complete publication and normally drops the function. Two 200 outcomes: `Data view "<slug>" unpublished.` with `meta.dropped`, or `Data view "<slug>" has no active publication.`
- Earlier publications remain: the view stays in `list_published`, `get_definition` returns the earlier definition, `execute` fails, and the immutability rules still apply. To unpublish completely, repeat (one card per call) until the message says there is no active publication. Does not change the config item.
- Errors: 500 `UNPUBLISH_FAILED` → report the database text; ask before retrying.

### list_published (§9.3) · read-only
- Paging/sort/filter args, `slugContains`, `search`. One row per slug, the latest complete `function` publication: `view_slug`, `name`, `description`, `parameter_signature` (e.g. `p_status text, p_since date`), `db_object_name`, `published_at`, `published_by`. Default order `view_slug` asc. Disabled views with a remaining publication appear.

### list_publications (§9.4) · read-only
- `args.slug` + paging/sort/filter. Rows: `id` (= `pub_id`), `view_slug`, `status` (`not_started` \| `publishing` \| `complete`), `implementation`, `parameter_signature`, `db_object_name`, `published_at`, `published_by`. Unknown slug → `[]`. Default `published_at` desc. Use `total_records` to tell how many unpublish rounds remain.
- 500 `Failed to fetch paginated publication history` → pattern operators, or a value other than `not_started` / `publishing` / `complete`, on `status` fail; use quick filter instead.

### get_definition (§10.1) · read-only
- `args.slug`. From the latest complete publication (not the saved item): `data.parameters[]` (`name`, `type`, `required`, `default` when present) and `data.columns[]` (`name`, `type`). `type` `""` means the function uses `text`. `required` shows `true` for any non-empty string, and a parameter with a `default` is optional anyway.
- 404 `No published function data view found for slug "<slug>". not found` → not published; offer the publish workflow.

### execute (§10.2) · read-only query (no confirmation)
- `args.slug`, `args.parameters` `{ p_name: value }`. Keys must match `^[a-z][a-z0-9_]*$` and be published parameter names; values string, number, boolean or null. Booleans only match `boolean` parameters: send strings for every other type. Send every parameter that is `required` with no `default` (check `get_definition` first).
- Returns `data` = array of row objects keyed by output column, `[]` when nothing matches. `numeric` / `bigint` come back as strings, dates and timestamps as ISO-8601 strings. **No pagination and no row limit.**
- Errors: 404 `…Publish the data view first. not found` → publish first. 400 `Invalid parameter name: "<key>"` → fix the key. 500 `Failed to execute data view "<slug>"` → unknown or missing parameter, unconvertible value, function dropped by a partial unpublish, or a query error: compare with `get_definition`.
- Example: `{"operation":"execute","args":{"slug":"dvw-open-orders","parameters":{"p_status":"open","p_since":"2026-09-01"}}}`

## Shared mechanics

**Key styles are mixed; copy them as shown.** `args` list options are camelCase (`fetchType`, `pageSize`, `slugContains`, `sortModel`, `filterModel`). `data` and `cfg_data` are snake_case. Read results (get_by_slug, get, list) are camelCase records (`cfgData`, `fullPath`, `itemType`); write results are snake_case rows (`cfg_data`, `full_path`, `item_type`); publication rows are snake_case (`view_slug`, `db_object_name`).

**Envelope (§4).** Success: `data`, `meta`, `status`, `error: false`, optional `message`, `pagination { page, page_size, total_records }` on lists. Error: `data: null`, `meta` (may hold `traceId`, `slug`, `keyword`), `status`, `error: true`, `message`, `details` (request or save validation), `error_code`. A 403 permission denial is `{"error":"Authorization failed. You don't have access to perform this action."}` with no envelope. **Branch on `error_code` and `details[].code`, not on status**: save validation, slug conflicts and publish rejections all return 500.

**Lists (§5).** Sort/filter fields: list → any camelCase record field (`id`, `name`, `slug`, `enabled`, `version`, `createdAt`, `modifiedAt`, …), quick filter on `name`, `slug`, `description`, `fullPath`; list_published → `view_slug`, `name`, `published_at`, `published_by`, `db_object_name` (quick: `view_slug`, `name`); list_publications → `status`, `implementation`, `published_at`, `published_by`, `parameter_signature`, `db_object_name` (quick: `status`, `implementation`, `db_object_name`, `parameter_signature`). Operators: `contains`, `doesNotContain`, `startsWith`, `endsWith` (case-insensitive, string value), `equals` / `is` / `=`, `doesNotEqual` / `not` / `!=`, `>` `>=` `<` `<=` (= `after`, `onOrAfter`, `before`, `onOrBefore`), `isEmpty`, `isNotEmpty` (no value), `isAnyOf` (non-empty array). Items combine with `logicOperator` (default `and`). Unknown fields, and items whose value doesn't fit the operator, are skipped silently; a value the database can't compare (text against a date or `version`) gives 500.

**`cfg_data` (§6.2).** Unknown keys are stored as sent.
| Key | Rule |
|---|---|
| `authoring_mode` | `builder` \| `direct_sql`. **Always send it** (when absent, publish still demands `direct_sql` and skips the keyword rules). |
| `implementation` | `function` \| `view`; publish always creates a function; can't change once published. Send `function` or omit. |
| `direct_sql` | Required non-empty in `direct_sql` mode. A SELECT reading `usdf.<domain>`; parameters by bare name (`p_status`; `:p_status` fails at publish). Must not contain, as whole words, `CREATE` `DROP` `ALTER` `TRUNCATE` `GRANT` `REVOKE` `COMMENT` `COPY` `REINDEX` `VACUUM` `ANALYZE` `CLUSTER` `LOCK` `INSERT` `UPDATE` `DELETE` `MERGE` (`created_at` is fine), nor `usdf.<domain>_b` / `_c`. `${env:key}`, `${settings:key}`, `${template:key}` are replaced at publish; other `${…}` become `''`. |
| `builder` | Required in `builder` mode: `{ sources: [{ domain, alias?, role?: "primary"\|"joined", join_type?, join_on? }], columns?: [{ source?, attribute, alias?, included? }], filters?: [{ column, op?, value?, logic? }] }`. |
| `parameters` | Array, in function order. Item: `name` `^p_[a-z][a-z0-9_]*$` (unique; required at publish), `type` (`text` `integer` `uuid` `boolean` `numeric` `date` `timestamptz`; absent → `data_type` or `text`; `""` fails publish), `required` (boolean; `true` + no `default` = must be sent), `default` (makes it optional even with `required: true`; text containing `${` → NULL), `description`. **Once one parameter has a default, every later one must too.** |
| `columns` | Descriptive only: `[{ name, type?, description?, source?, source_attr?, alias? }]`, unique names. `get_definition` derives a column's name from `source`. |
| `slug` | Optional; if set, must equal the outer slug. |
| `description` | Not validated. |
| `area` | Non-blank string or non-empty array of non-blank strings. |
| `_runtime` | Never author it. |

**Builder rules (§6.5).** Publish uses the last `role: "primary"` source as FROM (no primary → one `?column?` column, no rows) and `joined` sources as joins. `join_type` is emitted verbatim: use `INNER JOIN`, `LEFT JOIN` (default), `RIGHT JOIN` or `FULL JOIN`, never `INNER` / `""`. `join_on` absent → `true`. Filter `op`: `equals`, `not equals`, `greater than`, `less than`, `is null`, `is not null` (`in` passes save but fails publish). Filter `column` must be unqualified (`status`, not `o.status`); `value` is always a literal. No included columns → `SELECT *`.

**Function name (§6.7).** `usdf.dvw_` + slug without a leading `dvw-`/`dvw_`, `-` → `_`: `dvw-orders-by-q3` → `usdf.dvw_orders_by_q3`, `clients` → `usdf.dvw_clients`. `dvw-clients`, `dvw_clients` and `clients` share one name.

**Save errors (`error_code` `INVALID`, §6.10, §11.2).** `details[]` lists every violation: `{ path, code, detail, severity: "error", remediation, current?, proposed? }`. Codes: `REQUIRED` (`$.name`), `VALUE` (slug pattern, `authoring_mode`, `implementation`), `RESERVED_PREFIX_SYS`, `RESERVED_PREFIX_DTM_DTV`, `AUTHORING_MODE_REQUIRES_BODY`, `INVALID_SQL_DDL_KEYWORD`, `INVALID_SQL_BASE_TABLE_REFERENCE`, `INVALID_SOURCE_DOMAIN`, `INVALID_FILTER_OP`, `TYPE`, `INVALID_PARAMETER_NAME_PREFIX`, `INVALID_PARAMETER_TYPE`, `DUPLICATE_PARAMETER_NAME`, `DUPLICATE_COLUMN_NAME`, `SLUG_DENORM_MATCH`, `IMMUTABLE_SLUG_DENORM`, `IMMUTABLE_IMPLEMENTATION`, `INVALID_DATA_VIEW_AREA`. `remediation` `rename_and_retry` → change the named value; `drop_and_recreate` → a published value can't change. Explain each `detail` in plain words, propose the fix, and confirm again before retrying.

## Workflows

**Find / inspect** (no gates): `list_published` to see what is live; `get_by_slug` for the saved definition; `get_definition` for the live parameters and columns; `list_publications` for history. Saved vs live can differ: compare `cfgData.parameters` with `get_definition`.

**Create a data view**
1. Gather slug (suggest the conventional `dvw-` prefix), name, mode, SQL or builder parts, parameters (name with `p_`, type, required/default). Before showing it, check the SQL is a plain SELECT on `usdf.<domain>` and that every parameter with a `default` comes after those without.
2. ⚠️ `create` → Review card (render, then wait).
3. Report `id`, slug, `version`. Stop. Offer: Publish a data view.

**Update a data view**
1. `get_by_slug` (or `get`) for the current `id`, `slug`, `version`, `cfgData`.
2. Apply the change to the complete `cfgData`; keep `implementation` and `cfg_data.slug` unchanged if published.
3. ⚠️ `update` with `args.id`, current `slug`, full `cfg_data` → Review card (render, then wait).
4. Check `meta.action` = `update`; report the new `version`. Stop. If a publication exists (`list_published` / `get_definition`), say callers still see the old version and offer: Publish a data view.

**Publish a data view**
1. `get_by_slug` to show what is saved; `list_published` (`slugContains`) to show what is live and spot a function-name collision.
2. ⚠️ `publish` → Review card with the saved record (render, then wait).
3. Verify with `list_publications` (newest `complete` row, `id` = `pub_id`) or `get_definition`; report `db_object_name` and the parameter signature. On failure, explain, offer an Update (its own gate), then a new Publish gate.

**Run a data view** (no gate)
1. `get_definition` for parameters; ask for any required value the user hasn't given.
2. `execute`; show the rows as a table (all rows if few; otherwise the first rows plus the count).

**Disable a data view**
1. `get_by_slug` for `id`; `list_published` to see if it is live.
2. ⚠️ `soft_delete` → Review card (render, then wait). Report `enabled: false`. If it is published, say it is still callable and offer: Unpublish a data view.

**Unpublish a data view**
1. `list_publications` for the slug: the newest row is what the next call removes; `total_records` is how many calls a full unpublish needs.
2. ⚠️ `unpublish` → Review card (render, then wait).
3. Report the message. If the user wants it fully gone and publications remain, show the next one and repeat step 2 with a new card. Stop when the message is `Data view "<slug>" has no active publication.`

## User phrasing → call

| User says | Call |
|---|---|
| "show me the open orders view", "what's in dvw-open-orders" | `get_by_slug` `{slug}` |
| "which data views do we have", "find views about orders" | `list` `{search}` (add `enabled` `equals` `true` to hide disabled) |
| "which views are live / published" | `list_published` |
| "is it live?", "when was it last published?" | `list_publications` `{slug}` |
| "what parameters does it take", "what columns does it return" | `get_definition` `{slug}` |
| "run it for status open", "give me the results" | `get_definition` then `execute` `{slug, parameters}` |
| "make a view that lists …" | Create workflow → `create` |
| "add a p_since parameter", "change the query" | Update workflow → `update` (full `cfg_data`) |
| "publish it", "make it live", "push the change" | Publish workflow → `publish` |
| "turn it off", "delete the view" | Disable workflow → `soft_delete` (explain it only disables) |
| "unpublish it", "take it down completely" | Unpublish workflow → `unpublish`, repeated |
| "why did save fail?", "INVALID_SQL_DDL_KEYWORD" | Read `error_code` / `details[]`; explain with Shared mechanics |

## Pitfalls

- **Writes return 500 for validation.** Don't treat 500 as an outage; read `error_code`.
- **Update is a full resubmission** of `cfg_data`; the read result spells it `cfgData`, the update sends `cfg_data`. Inner keys are unchanged.
- **Unknown id on update creates a view.** Always take `id` from a fresh read.
- **Soft-delete ≠ unpublish**, and one unpublish ≠ fully unpublished.
- **`parentItemId` is always `null` in reads**; the stored parent is only visible in write results.
- **Builder can't use parameters**; filters compare literals. Use `direct_sql` when the view needs inputs.
- **Function-name collisions** replace another view's function on publish.
- **No concurrency control**: last write wins; `version` is informational.
- **`execute` has no row limit**; prefer selective parameters.
- **Tool vs doc layer:** list sort/filter args are JSON arrays/objects in the tool (the tool JSON-encodes them for the API, which takes JSON strings). The tool accepts only lowercase UUIDs for `id`. `data.version` is never forwarded. The tool names the tenant header `x-tenant-id` (doc: `X-Tenant-Id`); neither is a tool input.
- **Not documented:** parameter names longer than 63 characters (§6.3); object or array values in `execute` parameters (send strings); how `usdf.<domain>` views scope rows for the caller (§10.2); the tool's result shape beyond "raw API response" (no `outputSchema`) and whether failures set `isError`; tool annotations (side effects above come from the doc).
