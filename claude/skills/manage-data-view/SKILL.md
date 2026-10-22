---
name: manage-data-view
description: Find, read, list, create, update, soft-delete, publish, unpublish, inspect and execute Pivotly data views (named, parameterized, read-only SELECT queries over published domains, stored as config items) through the Pivotly MCP tool config-item_data-view. Use it whenever someone mentions a Pivotly data view, a dvw- slug or a saved parameterized query over domains, even without naming Pivotly, e.g. write a data view that lists open orders by status, add a p_since parameter to this view, publish the view, is the data view live, what parameters does it take, run the open orders view for status open, why did my data view save fail, unpublish it, disable that view, INVALID_SQL_DDL_KEYWORD, PUBLISH_FAILED.
category: core
---

```skill
category: core
```

# Manage Pivotly data views

Section numbers (§) cite the internal Data View REST API reference (revision 2026-10-06). That document is not shipped with this skill; everything needed to act is below.

## Safety / confirmation policy

- **Only the MCP tool.** Every action goes through `config-item_data-view`. Never call the Pivotly REST API directly, build URLs, or use curl; the REST paths below are citations only.
- **Never handle credentials.** Never ask for, accept, or send tokens, hosts, tenant ids or keys. The tenant comes from the MCP connection (`x-tenant-id` request header), and request headers are not tool inputs.
- **One confirmation per write call.** `create`, `update`, `soft_delete`, `publish` and `unpublish` each need their own explicit "yes" for that exact call. A yes never carries over to a second call, a retry, or the next stage.
- **One gate per lifecycle stage; never advance a stage unasked.** The stages are author (save) → publish → use (execute). "Create X" ends at the saved result; then *offer* publish. "Create and publish X" in one breath is still two gates: save first, show the saved result, then ask separately about publishing what was actually stored. Never execute after a publish unless the user asks.
- **Readable previews.** Before each write, say in plain words what will change (operation, target slug or id, and anything permanent or going live), then show the exact `operation` and `args` in a fenced `json` block, pretty-printed with 2-space indent, one key per line, arrays one element per line. Never inline JSON in a sentence or collapse it onto one line. Show `cfg_data` in full, and the `direct_sql` text in full as a separate `sql` block so it can be read. Key names and order stay exactly as sent.
- **Resolve gaps before the gate.** If any value is unknown (slug, domain, column, parameter name, type, an execute value), ask for it first, then show the final payload. A preview never contains a `<placeholder>`, and the approval asks one question: send *this* payload, yes or no.
- **Never invent.** Slugs, domain slugs (`usdf.<domain>`), column names, parameter names, `${env:...}` / `${settings:...}` / `${template:...}` keys and execute values come from the user or from a tool result, never from a guess. When unsure whether a domain or column exists, ask.
- **Never retry a rejected save or publish unchanged.** Report the error, explain what it means, propose a specific fix, and preview the corrected payload as a new call.
- **Row-count warning.** `execute` returns every row, with no pagination and no limit (§10.2). Before executing a view whose SQL does not bound its own row count (for example no `LIMIT` in the outer query; builder views are never bounded, because `builder.limit` is not used), warn the user that the result may be very large and wait for a go-ahead.
- **Scope.** Authoring (create / update) is limited to `authoring_mode` `"direct_sql"`. Do not create or edit builder views; reading, publishing, unpublishing, soft-deleting (without a body) and executing existing builder views is fine. Out of scope: the cross-type config-item list (`GET /v3/config-items?itemType=data_view`), the older run-by-name path `GET /v3/views/{viewName}`, and endpoints that only consume a data view (reports, packages, app-builder, process engine).

## Mental model

- A **data view** is a governed, versioned config item (`item_type` = `data_view`) holding a named, parameterized, read-only query over published domains. Its definition lives in `cfg_data`.
- Two authoring modes: `direct_sql` (the author writes the SELECT body) and `builder` (sources, columns and filters compiled by the platform). This skill authors `direct_sql` only.
- Identity: a server-generated `id` (UUID) and a `slug` (unique across **all** config items, case-sensitive, cannot be renamed). Config-item operations use `id` (get, update, soft_delete) or `slug` (get_by_slug); publish-side operations use `slug`.
- Lifecycle (§1): **Author** (create, read, list, update, soft-delete) → **Publish** (compile the stored definition into the function `usdf.dvw_<...>`; list publications; unpublish) → **Use** (read the published definition; execute with named parameters).
- Saving never publishes. A saved change has no effect on what `execute` runs until the data view is published again.
- Soft-delete only disables (`enabled` = `false`); it does not unpublish, and the view stays readable, updatable and publishable.

## Prerequisites

- The Pivotly MCP connector must be connected and authorized in the client. How that is set up is outside this skill; if the tool is missing or every call fails with 401, tell the user to check their connector.
- The caller needs a `data_view` permission per action (§3.2): `view` (get_by_slug, get, list_published, list_publications, get_definition), `list` (list), `create` (create), `change` (update, **unpublish**), `delete` (soft_delete), `publish` (publish), `run` (execute). A 403 means the user lacks that permission: tell them which action is needed and stop; do not retry.
- Publishing reads domains through `usdf.<domain>`, so the domains the SQL reads must already be published.

## Calling the tool

Tool: `config-item_data-view`. Input: `{ "operation": <name>, "args": { ... } }`. Only `operation` is required by the schema; each operation's required args are listed below. `args` omitted = `{}`; unknown keys are rejected (`additionalProperties: false`).

`operation` enum: `get_by_slug` | `get` | `list` | `create` | `update` | `soft_delete` | `publish` | `unpublish` | `list_published` | `list_publications` | `get_definition` | `execute`.

| `args` property | Type | Used by | Notes |
|---|---|---|---|
| `slug` | string, min 1 | get_by_slug, publish, unpublish, list_publications, get_definition, execute | Exact, case-sensitive. |
| `id` | string, UUID pattern | get, update, soft_delete | Take it from a read result in this session; never type one in. |
| `fetchType` | `"list"` \| `"paginated"` | list | Default `paginated`. `list` returns every row; `page`/`pageSize` ignored. |
| `page` | integer ≥ 0 | list, list_published, list_publications | Zero-based, default 0. |
| `pageSize` | number (send an integer) | list (1–100, default 25); list_published, list_publications (1–500, default 20) | |
| `slugContains` | string | list (slug), list_published (`view_slug`) | Case-insensitive substring. |
| `search` | string | list (`name` or slug), list_published (`name` or `view_slug`, trimmed) | |
| `sortModel` | array of `{ field, sort: "asc" \| "desc" }` | list, list_published, list_publications | Pass a JSON array; the tool JSON-encodes it. |
| `filterModel` | array of `{ field, operator, value? }`, or `{ items?, logicOperator?, quickFilterValues?, quickFilterLogicOperator? }` | list, list_published, list_publications | Pass JSON; the tool encodes it. See Shared mechanics. |
| `parameters` | object | execute: `{ <p_name>: value }`. create: `id` forbidden. update: `id` must equal `args.id`. soft_delete: ignored | Convention: omit it on create, update and soft_delete. |
| `data` | object | create, update (required); soft_delete (optional) | Item data, snake_case keys. Below. |

`args.data` properties (schema, `additionalProperties: false`):

| Property | Type | Create | Update | Notes |
|---|---|---|---|---|
| `slug` | string 1–255 | required | required: the **current** slug | Effective rule `^[a-z][a-z0-9_-]{0,127}$`; not starting `sys_`, `dtm_`, `dtm-`, `dtv_`, `dtv-`. `dvw-` / `dvw_` is the conventional prefix, not reserved. |
| `item_type` | string | required `"data_view"` | required `"data_view"` | |
| `cfg_data` | object | required | required, **complete** | Replaces the stored `cfg_data` wholesale. |
| `name` | string ≤ 255 | optional (omitted or `""` → slug) | optional (omitted → kept; blank → `REQUIRED` error) | `null` rejected. |
| `description` | string ≤ 1000 or null | optional | optional (omitted → kept; null / blank → cleared) | |
| `parent_item_id` | UUID | optional | optional (omitted → kept; cannot be cleared) | Existence not checked. |
| `full_path` | string ≤ 500 | optional (→ slug) | optional (omitted → kept; blank → 500) | `depth` derived from it. |
| `enabled` | boolean or null | optional (→ `true`) | optional (omitted → kept; `null` → 500) | No effect on publish or execute. |
| `version` | integer > 0 | ignored | ignored | Server-managed; do not send. |
| `id` | UUID | **forbidden** | optional, must equal `args.id` | Convention: omit. |

## Operations

### get_by_slug — read one data view by slug (§8.1, `GET /v3/config-items/data_view/by-slug/{slug}`)

- Read-only. Args: `slug` (required).
- Output: `data` = one record in the **read shape** (camelCase): `id`, `itemType`, `isDeleted`, `version`, `enabled`, `parentItemId` (always `null` here), `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`. Disabled views are returned. No publication state; use list_publications.
- Fields that matter: `id` (for update / soft_delete), `slug`, `version`, `cfgData` (base for an update), `modifiedAt` (compare with publication `published_at`).
- Errors: 404 `data_view with slug "<slug>" not found` → the slug is wrong or belongs to another item type; offer list with `search`.

```json
{ "operation": "get_by_slug", "args": { "slug": "dvw-open-orders" } }
```

### get — read one data view by id (§8.2, `GET /v3/config-items/data_view/{id}`)

- Read-only. Args: `id` (required). Same output as get_by_slug.
- Errors: 404 `Config item not found`; 404 `Config item type mismatch: expected data_view, got <stored item_type> not found` (the id is another type).

### list — list data view config items (§8.3, `GET /v3/config-items/data_view`)

- Read-only. Args: `fetchType`, `page`, `pageSize`, `slugContains`, `search`, `sortModel`, `filterModel` (all optional).
- Output: `data` = array of read-shape records (`data_view` only; disabled rows included, filter on `enabled` to hide them). `pagination` = `{ page, page_size, total_records }` (`page` / `page_size` are `null` with `fetchType` `list`). Default order `createdAt` descending.
- Sort / filter fields: any read-shape field in camelCase (`id`, `itemType`, `isDeleted`, `version`, `enabled`, `parentItemId`, `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`). Quick-filter fields: `name`, `slug`, `description`, `fullPath`.
- Errors: 400 for bad paging values (e.g. `Too big: expected number to be <=100`); 500 `Failed to fetch config items` when a filter value cannot be compared with its column → fix the value type.

```json
{
  "operation": "list",
  "args": {
    "search": "orders",
    "sortModel": [
      { "field": "name", "sort": "asc" }
    ],
    "filterModel": {
      "items": [
        { "field": "enabled", "operator": "equals", "value": true }
      ]
    }
  }
}
```

### create — save a new data view ⚠️ (§8.4, `POST /v3/config-items/data_view`)

- ⚠️ Creates a config item. Confirm first (preview per policy). Does **not** publish; offer publish afterwards.
- Args: `data` with `slug`, `item_type` `"data_view"`, `cfg_data` (required), and optional `name`, `description`, `parent_item_id`, `full_path`, `enabled`. No `id` anywhere.
- Authoring conventions (chosen by this skill, not system defaults): always send `cfg_data.authoring_mode` `"direct_sql"` and `cfg_data.implementation` `"function"`; give every parameter a `type`; omit `cfg_data.columns`, `cfg_data.slug` and `cfg_data._runtime`. Rules for `cfg_data` are under "Authoring cfg_data".
- Output (201): `data` = the stored row in the **write shape** (snake_case): `id`, `item_type`, `is_deleted` (`false`), `deleted_at`, `version` (1), `enabled`, `name`, `description`, `slug`, `full_path`, `depth`, `cfg_data`, `created_at`, `created_by`, `modified_at`, `modified_by`, `parent_item_id`. `meta` = `{ action: "insert", id, slug, version: 1, item_type }`. `message` = `success`.
- Fields that matter: `data.id` (for update / soft_delete), `data.slug` (for publish), `data.version`.
- Errors → next action:
  - 500 `error_code` `INVALID`, `message` `Validation failed`: every violation is in `details[]` (`path`, `code`, `detail`, `severity`, `remediation`). Explain each, fix, preview again. Never resend unchanged.
  - 500 `23505` `Slug "<slug>" already exists. Provide _parameters.id ...`: a data view with that slug exists. Offer to read it and update it instead (operation `update` with `args.id`), or pick a new slug with the user.
  - 500 `22023` `Slug "<slug>" already exists with item_type "<other type>" ...`: the slug belongs to another config item type; ask for a different slug.
  - 400 `Item type mismatch: ...` / `ID should not be provided for creation. Use PATCH for updates.`: fix the payload.
- Not idempotent: a repeated identical create fails with the duplicate-slug error. All or nothing.

### update — resubmit a data view's definition ⚠️ (§8.5, `PATCH /v3/config-items/data_view/{id}`)

- ⚠️ Modifies the saved definition. Confirm first. Does not change what execute runs until the next publish.
- Args: `id` (required, from a read); `data` with `slug` (the **current** slug), `item_type` `"data_view"`, `cfg_data` (the **complete** definition; it replaces the stored one, no merge), plus any of `name`, `description`, `parent_item_id`, `full_path`, `enabled` (omitted ones are kept).
- Build `cfg_data` from a fresh get / get_by_slug: the read returns it as `cfgData`; send it back as `cfg_data` with only the requested change applied. Keys **inside** it stay exactly as stored.
- Refuse (out of scope) when the stored view is a builder view: `cfgData.authoring_mode` is `"builder"`, or `authoring_mode` is absent and `builder.sources` is a non-empty array. When `authoring_mode` is absent and the view is effectively `direct_sql`, keep it absent or, if you add `"direct_sql"`, say in the preview that the keyword and base-table checks will now apply.
- Do not change `cfg_data.implementation` or `cfg_data.slug` on a published view (`IMMUTABLE_IMPLEMENTATION`, `IMMUTABLE_SLUG_DENORM`, remediation `drop_and_recreate`). The parameter list may change freely; the next publish replaces the function signature.
- ⚠️ An unknown `id` **creates** a new data view with that id (`meta.action` = `insert`). Only use an id returned by a read in this session.
- Output (200): write-shape row; `meta` = `{ action: "update", id, slug, version: <new>, item_type }`. Every call increments `version`; last write wins (no concurrency check).
- Errors: same `INVALID` / `details[]` handling as create; 500 `22023` `Slug mismatch for id <id> (existing="...", provided="...")` → send the stored slug (slugs cannot be renamed; a new slug means a new data view); 500 `22023` `Item type conflict ...` → the id is another type; 500 `23502` → `enabled` was `null` or `full_path` blank; 400 `ID mismatch between URL and body.`

### soft_delete — disable a data view ⚠️ (§8.6, `DELETE /v3/config-items/data_view/{id}`)

- ⚠️ Sets `enabled` = `false` and increments `version`. Confirm first. It does **not** unpublish: the published function stays callable. Offer "Unpublish a data view" if the user wants it gone from execute.
- Args: `id` (required). Convention: send no `data` (a sent `data.cfg_data` would replace the stored definition, even `{}`).
- After it: `is_deleted` stays `false`; the view is still returned by reads and lists, keeps its slug (cannot be reused), can be re-enabled with update (`enabled: true`), and can still be published.
- Output (200): write-shape row with `enabled` `false`; `meta.action` `update`.
- Errors: 404 `Config item not found`; 500 `INVALID` when the stored definition no longer passes current save rules (report the `details[]`; fixing it needs an update, which for builder views is out of scope).

### publish — make the saved definition live ⚠️ (§9.1, `POST /v3/data-views/{slug}/publish`)

- ⚠️ Stage crossing: compiles the **currently stored** definition into a callable function and creates a new publication. Its own confirmation, always after a fresh read of what is stored. No dry-run exists.
- Args: `slug` (required).
- What the gate shows: slug, saved `version` and `modifiedAt` from a fresh get_by_slug, the full `direct_sql` (or a summary of `builder` for an existing builder view), the parameters in order, the function name `db_object_name` it will create (§6.7: `usdf.dvw_` + slug with a leading `dvw-`/`dvw_` removed and every `-` turned into `_`), and these permanent effects:
  - any function with the same name is replaced, including one published from a **different** slug that maps to the same name (`dvw-clients`, `dvw_clients`, `clients` all map to `usdf.dvw_clients`); check list_published for a row with that `db_object_name` and another `view_slug`, and call it out;
  - `${env:key}`, `${settings:key}` and `${template:key}` tokens are replaced with a quoted literal at publish time (frozen until the next publish); every other namespace and any unresolvable token becomes `''`;
  - published domains that use this data view as their read view are re-bound to the new publication;
  - after this, `cfg_data.implementation` and `cfg_data.slug` can no longer change.
- Output (200): `data` = `{}`; `meta` = `{ slug, db_object_name, pub_id }`; `message` `Data view "<slug>" published as function <db_object_name>.` Synchronous: the publication's `status` is `complete` when the call returns.
- Verify before reporting: call get_definition (published parameters and columns) and report those plus `db_object_name` and `pub_id`.
- Errors (500 with `error_code` unless noted): `NOT_FOUND` (404) → wrong slug; `INVALID_CFG_DATA` (e.g. `authoring_mode is "direct_sql" but direct_sql is empty.`, `Parameter at index <n> has no name.`, `Parameter "<name>" has invalid type "<type>". ...`); `INVALID_PARAMETER_NAME_PREFIX`; `INVALID_SQL_DDL_KEYWORD` (`meta.keyword` names it); `INVALID_SQL_BASE_TABLE_REFERENCE` (`Replace usdf.clients_b with usdf.clients (etc.).`); `INVALID_FILTER_OP`; `PUBLISH_FAILED` (invalid SQL: syntax error, unknown domain/column/alias, `:p_name` syntax, no output columns, parameter ordering `input parameters after one with a default value must also have defaults`, a `default` that does not convert to its type). On failure nothing changes: the previous function and publications stay. Fix the saved definition with an update (its own gate), then offer publish again.

### unpublish — remove the latest publication ⚠️ (§9.2, `DELETE /v3/data-views/{slug}/unpublish`)

- ⚠️ Drops the function of the **most recent** `complete` publication and deletes only that one publication record. Confirm each call. Needs `data_view` / `change`, not `publish`.
- Args: `slug` (required). The config item need not exist.
- Earlier publications remain: after N publishes, one unpublish leaves N−1. While any remain, list_published still lists the view, get_definition returns the earlier definition, execute fails with 500 `Failed to execute data view "<slug>"`, and the immutability save rules still apply. To unpublish completely, repeat until the message is `Data view "<slug>" has no active publication.`
- Output (200): `data` `{}`; either `message` `Data view "<slug>" unpublished.` with `meta` `{ slug, dropped }`, or `Data view "<slug>" has no active publication.` with `meta` `{ slug }`.
- Errors: 500 `UNPUBLISH_FAILED` (database text) → report and stop; 500 `MISSING_PARAM` → empty slug.
- Unpublishing does not change the config item and does not re-bind domains that use this view as their read view.

### list_published — list live data views (§9.3, `GET /v3/data-views/publications`)

- Read-only. Args: `page`, `pageSize` (1–500, default 20), `slugContains`, `search`, `sortModel`, `filterModel`.
- Output: one row per slug (latest `complete`, `function` publication): `view_slug`, `name`, `description`, `parameter_signature` (e.g. `p_status text, p_since date`), `db_object_name`, `published_at`, `published_by`; plus `pagination`. Default order `view_slug` ascending. Disabled views with a remaining publication are included.
- Sort / filter fields: `view_slug`, `name`, `published_at`, `published_by`, `db_object_name`; quick filter `view_slug`, `name`. A partial UUID against `published_by` fails (500).

### list_publications — publication history of one data view (§9.4, `GET /v3/data-views/{slug}/publications`)

- Read-only. Args: `slug` (required), `page`, `pageSize` (1–500, default 20), `sortModel`, `filterModel`.
- Output rows: `id` (the `pub_id`), `view_slug`, `status` (`not_started` | `publishing` | `complete`; publish writes `complete`), `implementation`, `parameter_signature`, `db_object_name`, `published_at`, `published_by`. Default order `published_at` descending. An unknown slug gives `[]`. `pagination.total_records` = how many unpublish calls a full unpublish needs.
- Sort / filter fields: `status`, `implementation`, `published_at`, `published_by`, `parameter_signature`, `db_object_name`. On `status`, pattern operators and values other than `not_started`, `publishing`, `complete` return 500; quick filter on `status` works.

### get_definition — read the published contract (§10.1, `GET /v3/data-views/{slug}/definition`)

- Read-only. Args: `slug` (required).
- Output: from the **latest complete publication**, not the saved item: `data.parameters[]` (`name`, `type`, `required`, `default` when published with one) and `data.columns[]` (`name`, `type`). A parameter published without `type` shows `""` (the function uses `text`). `required` is `true` for any truthy value, and a parameter with a `default` is optional regardless.
- Fields that matter: the parameter names and which ones are mandatory for execute (`required: true` and no `default`).
- Errors: 404 `No published function data view found for slug "<slug>". not found` → not published; offer publish.

### execute — run the published data view (§10.2, `POST /v3/data-views/{slug}/execute`)

- Read-only query, safe to repeat; results reflect live data. Runs the latest complete publication, not the saved definition. Returns **every** row (no pagination, no limit): apply the row-count warning.
- Args: `slug` (required); `parameters` `{ <p_name>: value }`. Keys must match `^[a-z][a-z0-9_]*$` and be published parameter names (they start with `p_`). Values: string, number, boolean or null. Booleans only match `boolean` parameters; for any other type send a string. Every mandatory published parameter must be sent; optional ones fall back to their default or `NULL`.
- Output: `data` = array of row objects keyed by output column name, in column order (`[]` when nothing matches). `numeric` and `bigint` come back as strings; dates and timestamps as ISO-8601 strings; `json`/`jsonb` parsed; SQL `NULL` as `null`.
- Errors: 404 `No published function data view found for slug "<slug>". Publish the data view first. not found`; 400 `Invalid parameter name: "<key>"`; 500 `Failed to execute data view "<slug>"` → unknown or missing parameter, unconvertible value, function removed by a partial unpublish, or a query error. Re-check names and values against get_definition before asking the user for corrected values.

```json
{
  "operation": "execute",
  "args": {
    "slug": "dvw-open-orders",
    "parameters": {
      "p_status": "open",
      "p_since": "2026-09-01"
    }
  }
}
```

## Authoring cfg_data (direct_sql)

The validator runs on every create, update and soft-delete; publish re-checks and compiles. Unknown `cfg_data` keys are stored as sent.

| Key | Rule |
|---|---|
| `authoring_mode` | Send `"direct_sql"`. (Allowed values: `builder`, `direct_sql`; `""` = absent.) |
| `implementation` | Send `"function"` on create; on update keep the stored value. Publish always creates a function. |
| `direct_sql` | Required, non-empty. One SELECT body. Read domains only as `usdf.<domain>`, never `usdf.<domain>_b` / `_c` (`INVALID_SQL_BASE_TABLE_REFERENCE`). Must not contain any of these as a whole word, case-insensitive, anywhere in the text: `CREATE`, `DROP`, `ALTER`, `TRUNCATE`, `GRANT`, `REVOKE`, `COMMENT`, `COPY`, `REINDEX`, `VACUUM`, `ANALYZE`, `CLUSTER`, `LOCK`, `INSERT`, `UPDATE`, `DELETE`, `MERGE` (`INVALID_SQL_DDL_KEYWORD`; `created_at`, `is_deleted` are fine). Reference parameters by bare name (`p_status`); the `:p_status` form fails at publish. Spaces-only passes save and fails publish. |
| `parameters` | Array, in function-argument order. Each item: `name` (required at publish; `^p_[a-z][a-z0-9_]*$`, the `p_` prefix is mandatory and stored verbatim; unique, case-sensitive), `type` (`text` \| `integer` \| `uuid` \| `boolean` \| `numeric` \| `date` \| `timestamptz`; absent → `data_type` or `text`; `""` fails publish), `required` (boolean; `true` with no `default` makes it mandatory for execute), `default` (any JSON value; makes it optional even with `required: true`; text containing `${` gives `NULL`; must convert to the type), `description` (free text). |
| `columns` | Descriptive only (the function's columns are inferred from the SELECT). Convention: omit it, so the publication records the real inferred columns; if sent, `name`s must be unique and get_definition derives each name from `source`. |
| `slug` | Omit, or equal to the outer slug (`SLUG_DENORM_MATCH`). |
| `description` | Free text, not validated. |
| `area` | Optional: a non-blank string, or a non-empty array of non-blank strings (`INVALID_DATA_VIEW_AREA`). |
| `_runtime` | Do not author. |

Parameter ordering (publish): once one parameter has a default, every later one must too. Put mandatory parameters (`required: true`, no `default`) first, then defaulted ones.

`${namespace:key}` in the SQL is resolved once, at publish, to a quoted literal: `env` → environment variable with slug `key`; `settings` → setting with slug = first `.`-part of `key`, walked by further parts; `template` → the template config item's `content`. Any other namespace, or an unresolvable token, becomes `''` without an error. Only use keys the user names.

Example `cfg_data` (from the doc's create example):

```json
{
  "authoring_mode": "direct_sql",
  "implementation": "function",
  "direct_sql": "SELECT id, status, amount, created_at FROM usdf.orders WHERE status = p_status AND created_at >= p_since",
  "parameters": [
    { "name": "p_status", "type": "text", "required": true },
    { "name": "p_since", "type": "date", "required": false, "default": "2026-01-01" }
  ]
}
```

## Shared mechanics

- **Result = raw API envelope.** Success: `{ data, meta, status, error: false, message?, pagination? }`. Error: `{ data: null, meta, status, error: true, message, details?, error_code? }`; `meta` may carry `traceId`, save failures `action`, `id`, `slug`, `item_type`. Branch on `error_code` and `details[].code`, not on status: most validation, slug-conflict and publish rejections are **500**. The 403 body is not an envelope: `{"error":"Authorization failed. You don't have access to perform this action."}`.
- **Save validation `details[]`** (on `error_code` `INVALID`): `path` (e.g. `$.cfg_data.parameters[0].name`), `code`, `detail`, `severity` (`error`), `remediation` (`none` | `rename_and_retry` | `drop_and_recreate`), optional `current` / `proposed`. All violations are reported at once. Codes: `REQUIRED`, `VALUE`, `RESERVED_PREFIX_SYS`, `RESERVED_PREFIX_DTM_DTV`, `AUTHORING_MODE_REQUIRES_BODY`, `INVALID_SQL_DDL_KEYWORD`, `INVALID_SQL_BASE_TABLE_REFERENCE`, `INVALID_SOURCE_DOMAIN`, `INVALID_FILTER_OP`, `TYPE`, `INVALID_PARAMETER_NAME_PREFIX`, `INVALID_PARAMETER_TYPE`, `DUPLICATE_PARAMETER_NAME`, `DUPLICATE_COLUMN_NAME`, `SLUG_DENORM_MATCH`, `IMMUTABLE_SLUG_DENORM`, `IMMUTABLE_IMPLEMENTATION`, `INVALID_DATA_VIEW_AREA`, and `INVALID` at path `$` (validator failed unexpectedly; `error_code` is then a database state code).
- **Mixed key styles, reproduced as the source spells them:** tool args and list query args are camelCase (`fetchType`, `pageSize`, `slugContains`, `sortModel`, `filterModel`); `args.data` and write responses are snake_case (`item_type`, `cfg_data`, `full_path`, `parent_item_id`); config-item read responses are camelCase (`itemType`, `cfgData`, `fullPath`, `parentItemId`); publication rows and `meta` are snake_case (`view_slug`, `db_object_name`, `pub_id`, `page_size`, `total_records`). Keys inside `cfg_data` are always snake_case as stored.
- **Filters.** Operators: `contains`, `doesNotContain`, `equals`, `doesNotEqual`, `startsWith`, `endsWith`, `isEmpty`, `isNotEmpty`, `is`, `not`, `isAnyOf`, `=`, `!=`, `>`, `>=`, `<`, `<=`, `after`, `before`, `onOrAfter`, `onOrBefore`. Pattern operators are case-insensitive. `isAnyOf` needs a non-empty array; pattern operators need a string; comparisons need a non-null value. Items combine with `logicOperator` (default `and`); quick-filter terms match any quick-filter field and combine with `quickFilterLogicOperator` (default `and`). Unknown fields are skipped. A malformed `sortModel` / `filterModel` is **silently ignored** (the list runs unsorted or unfiltered), so check results look filtered. A value the database cannot compare with the column gives 500.

## Workflows

**Find and inspect a data view**
1. Slug known: get_by_slug. Otherwise list with `search` / `slugContains`, then get_by_slug on the chosen row.
2. Live state: list_publications (count, latest `published_at`) and get_definition (published parameters and columns).
3. If `modifiedAt` is later than the latest `published_at`, tell the user the saved definition has changes that are not live.

**Create a data view** (ends at save)
1. Collect from the user: slug, name, the domains and columns to read, filters, parameters (names `p_...`, types, mandatory or default). Ask; never assume a domain or column exists.
2. Draft `cfg_data` per "Authoring cfg_data"; self-check the keyword list, base-table rule, parameter pattern and ordering.
3. ⚠️ Preview the `create` call (policy format, SQL in its own block) and wait for yes.
4. Call create. Report `id`, `slug`, `version` and that nothing is live yet. On `INVALID`, explain every `details[]` entry and return to step 2.
5. Offer: "Publish a data view". Do not publish in this workflow.

**Update a data view** (ends at save)
1. get / get_by_slug for the current record; refuse if it is a builder view.
2. Apply only the requested change to `cfgData`; keep `implementation` and `cfg_data.slug` as stored.
3. ⚠️ Preview the `update` call: say what changes (before → after for the SQL or parameters), with the complete `cfg_data`. Wait for yes.
4. Call update; report the new `version`. If the view is published, say the change is not live until it is published again; offer "Publish a data view".

**Publish a data view** (separate gate)
1. get_by_slug for the stored definition (never reuse a payload from an earlier gate); list_published to check for a `db_object_name` collision; list_publications for the current live state.
2. Pre-check the publish-only rules: non-blank `direct_sql`, every parameter named and typed, defaults ordered, no `:p_name` syntax.
3. ⚠️ Gate: show what will go live (see publish) and wait for yes.
4. Call publish. Verify with get_definition; report `db_object_name`, `pub_id`, parameters and columns. On error, report it; the fix is an update with its own gate.

**Unpublish a data view**
1. list_publications: tell the user how many publications exist and that each call removes only the latest one.
2. ⚠️ Confirm one unpublish call; call it; report the message and how many remain.
3. Repeat step 2, with a new confirmation each time, until the message is `Data view "<slug>" has no active publication.` or the user stops.

**Disable (soft-delete) a data view**
1. Read it to get `id`; check list_publications.
2. ⚠️ Preview `soft_delete` with only `id`; state that a published function stays callable. Wait for yes.
3. Call it; report `enabled` `false`. Offer "Unpublish a data view" if it is still published.

**Execute a data view**
1. get_definition for the published parameters (404 → not published; offer publish).
2. Ask the user for every mandatory parameter value and any optional ones they want; never fill in values.
3. Row-count check: read the saved SQL with get_by_slug. If it has no bound (no outer `LIMIT`), is a builder view, or the saved definition is newer than the latest publication (so the running SQL cannot be confirmed), warn that every matching row will be returned and wait for a go-ahead.
4. Show the `execute` call, run it, and report the row count and the rows (summarize large results).

## User phrasing → call

| User says | Call |
|---|---|
| "show me the open orders view", "what's in dvw-open-orders" | get_by_slug `slug` |
| "which data views do we have", "find views about orders" | list `search` |
| "only enabled ones, sorted by name" | list `filterModel` `enabled` `equals` `true`, `sortModel` `name` `asc` |
| "which views are live / published" | list_published |
| "is it published", "when was it last published", "publish history" | list_publications `slug` |
| "what parameters does it take", "what columns does it return" | get_definition `slug` |
| "make a view that lists ... by status" | Create workflow → create |
| "add a p_since filter", "change the SQL" | Update workflow → update |
| "rename the slug" | Not possible; offer a new data view with the new slug |
| "publish it", "make it live", "push the change" | Publish workflow → publish |
| "take it offline", "unpublish" | Unpublish workflow → unpublish (repeat) |
| "delete / disable / archive the view" | Disable workflow → soft_delete `id` |
| "run it for status open", "give me the results" | Execute workflow → execute `parameters` |
| "why did my save fail" | Explain `error_code` and each `details[]` entry |
| "build it with the builder" | Out of scope: offer a `direct_sql` view instead |

## Pitfalls

- Every save and publish rejection is a **500** with `error_code`; do not treat 500 as "server down" before reading `error_code`.
- Update replaces `cfg_data` wholesale: a partial `cfg_data` deletes everything not sent. Always start from a fresh read.
- Update with an unknown id creates a new data view instead of failing.
- Soft-delete does not unpublish and does not free the slug; execute keeps working until unpublish.
- One unpublish removes one publication; a partially unpublished view still lists as live, but execute fails.
- A publish can silently replace another data view's function when two slugs map to the same `db_object_name`.
- Saved changes, including fixes, are invisible to execute and get_definition until published again. `enabled` has no effect on publish or execute.
- Read responses always show `parentItemId` `null`; the stored value is only in write responses (`parent_item_id`).
- get_definition shows `required: true` for a string `"false"`, and `type` `""` for an untyped parameter (which runs as `text`).
- Malformed sort or filter input is ignored, not rejected.
- Doc vs tool spelling: the 23505 message says `Provide _parameters.id`; through this tool that means operation `update` with `args.id` (and optional `args.parameters.id`). The doc names the tenant header `X-Tenant-Id`; the tool listing says `x-tenant-id`; it is not a tool input either way. The doc lists `sortModel` / `filterModel` as JSON-encoded strings; the tool takes them as JSON values and encodes them itself.
- Not documented (marked, do not guess):
  - The tool listing has no `outputSchema` and no `annotations`. Results are the raw API envelope (above); side effects here come from the reference doc. Whether a failed call is also flagged `isError` by the MCP layer is not documented: read `error` / `error_code` in the result.
  - The outcome for parameter names longer than 63 characters (§6.3).
  - The outcome for object or array values in execute `parameters` (§10.2): send strings when in doubt.
  - How the `usdf.<domain>` views scope rows for the caller during execute; no tenant or user context is passed to the query (§10.2).
