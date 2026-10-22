---
name: manage-picklist
description: "Find, read, list, create, update, disable (soft-delete), publish, inspect and resolve Pivotly picklists (value / label / description options, static or sourced from a domain, a data view, a workflow or a script) through the config-item_picklist MCP tool. Use it whenever the user talks about picklists, dropdown or select options, option lists or lookup lists in Pivotly, even indirectly. Triggers: add a picklist for order status, what options does pkl-order-status have, add On hold to the status dropdown, make this picklist pull technicians from a data view, publish the picklist, why does the dropdown still show the old values, disable that picklist, show the publish history, resolve the picklist for this record."
category: core
---

```skill
category: core
```

# Manage Pivotly picklists

Everything here is drawn from the Pivotly picklist API reference (revision 2026-10-06) and the `config-item_picklist` tool listing. `§` numbers cite that reference; **the reference doc is internal and is not shipped with this skill** — do not look for it or point the user to it. This file is self-contained.

## Safety / confirmation policy

Follow every rule on every call, including in the middle of a multi-step task.

1. **Tool only.** Work only through the MCP tool `config-item_picklist`. Never call the Pivotly REST API directly (no HTTP requests, curl, fetch or SDK calls), not even when the tool fails.
2. **Reads run freely.** `filter`, `get_by_slug`, `get`, `list`, `list_publications`, `list_published_values` and `resolve` are read-only; call them without asking.
3. **Every write needs its own explicit yes.** `create`, `update`, `soft_delete` and `publish` each change stored state. Before each one, show the preview (below) and wait for a yes that answers *that* preview. One yes covers one call, never a chain.
4. **One stage, one gate.** Saving (`create` / `update` / `soft_delete`) and publishing (`publish`) are separate stages. Never advance a stage unasked: "create X" ends after `create` — report the saved result and *offer* to publish. "Create and publish X" in one sentence is still **two** confirmations: first the create preview, then, after the saved result is on screen, a separate publish preview built from a fresh read of what was saved.
5. **Readable previews.** Above the payload, say in plain words what will happen: the operation, the picklist (slug and, for update / soft_delete, id), and anything that becomes permanent or visible (e.g. "publishing replaces all published values"). Then show the exact `operation` and `args` in a fenced ```` ```json ```` block, 2-space indent, one key per line, one array element per line — never inline JSON in a sentence or on one line. For static options also give the count and a table `value | label | description`, one row per option. Show the full `cfg_data`, never a trimmed excerpt. Key names and order stay exactly as sent.
6. **Resolve gaps before the gate.** If any value is unknown (slug, id, option values, domain, `view_slug`, parameter names, attribute names), ask for it first, then show the final payload with real values. A preview never contains a `<placeholder>`, and the approval question is only "proceed with this payload?" — never combined with another question.
7. **Never invent identifiers.** Slugs, ids, option `value`s, domain names, `view_slug`, `source.slug`, parameter names (`p_...`) and attribute names come from the user or from a tool result. You may *suggest* a slug in the `pkl-` convention, but use it only after the user accepts it (before the preview). Example values in this file (`pkl-order-status`, `dvw-service-technicians`, …) are illustrations, never defaults.
8. **Update ids come from reads.** Send an `update` / `soft_delete` `args.id` only if it came from a read record (`id`) or a save response (`data.id` / `meta.id`) in this conversation. An `update` to an unknown id **creates a new picklist** (§8.6).
9. **Read before update; resend everything.** Always read the current record first and send the complete `cfg_data` (it replaces the stored one wholesale) plus the current `slug`.
10. **Never retry a failed write unchanged.** Read `error_code` and `details[]`, explain the cause, fix the payload (or ask), show a new preview and get a new yes.
11. **No secrets.** Never put tokens, keys or passwords in `args` or in replies. Authentication belongs to the MCP connection.

## Mental model

- A **picklist** is a governed, versioned **config item** (`item_type` `picklist`) identified by a globally unique, immutable `slug` and a uuid `id`. It lists options for other config items to offer (e.g. a form field's choices). Each option is a `value`, a display `label` and an optional `description`.
- `cfg_data.source.type` says where options come from: `static` (inline `source.values`), `domain_query` (records of a domain), `data_view` (rows of a data view, called with the picklist's `parameters`), `workflow` / `script` (stored but not resolved — resolve returns a "deferred" marker).
- Lifecycle (§1): **Author** (create, read, list, update, soft-delete; saving runs the picklist validator and never contacts the source) → **Publish** (records a publication entry; for `static` also replaces the published value list) → **Inspect** (publication history, published values) → **Resolve** (return the current options).
- **Saving never publishes.** For `static`, resolve returns the **published** values as soon as any exist, so inline edits show only after the next publish. `domain_query` / `data_view` are read live at resolve time.
- **Soft-delete only disables** (`enabled: false`, version +1). The item stays visible and can still be published and resolved. There is no hard delete and no undelete; re-enable with an update sending `enabled: true`.

## Prerequisites

- The Pivotly MCP server is connected and authorized in the client; `config-item_picklist` appears under exactly that name.
- The user's Pivotly roles must grant the action verb on object type `picklist`: `list` (filter, list), `view` (get_by_slug, get, list_publications, list_published_values), `create`, `change` (update), `delete` (soft_delete), `publish`, `resolve`. A denial comes back as 403 `{ "error": "Authorization failed. You don't have access to perform this action." }` — tell the user; don't retry.
- `data_view` sources also need read access to the data view at resolve time (403 `READ_ACCESS_DENIED`).
- Never send credentials, headers or tenant ids in `args` (`args` accepts no extra keys). How tenant / app context reaches the platform is set by the connection and **not documented** in the tool listing.

## The tool: `config-item_picklist`

Input: `{ "operation": <enum>, "args": { ... } }`. `operation` is required; `args` defaults to `{}` and accepts **only** the properties below. Side effects come from the reference doc (the listing has no `annotations`).

| `operation` | Purpose | Side effects | REST behind it |
|---|---|---|---|
| `filter` | Exact-match lookup by columns | read-only | §8.1 |
| `get_by_slug` | One picklist by slug | read-only | §8.2 |
| `get` | One picklist by id | read-only | §8.3 |
| `list` | Search, filter, sort, page | read-only | §8.4 |
| `create` | New picklist, version 1 | ⚠️ writes | §8.5 |
| `update` | Full resubmission by id | ⚠️ writes; unknown id creates | §8.6 |
| `soft_delete` | Disable (`enabled: false`) | ⚠️ writes | §8.7 |
| `publish` | Publish latest saved definition | ⚠️ stage-crossing write | §9.1 |
| `list_publications` | Last 20 publication entries | read-only | §9.2 |
| `list_published_values` | Currently published values | read-only | §9.3 |
| `resolve` | Runtime options | read-only | §10.1 |

### `args` (exactly the schema's properties)

| Arg | Type | Used by | Notes |
|---|---|---|---|
| `itemType` | string, const `"picklist"` | filter | **Required** for filter (missing → 403 `Authorization Failed. Incorrect config or invalid id was provided`). |
| `id` | string (uuid) | get, update, soft_delete (required); filter | Non-uuid → 500. |
| `slug` | string | get_by_slug, publish, list_publications, list_published_values, resolve (required); filter | Exact, case-sensitive. |
| `name`, `description`, `fullPath` | string | filter | Exact, case-sensitive equality. |
| `version`, `depth` | number | filter | Whole number in 32-bit range, else 500. |
| `enabled`, `isDeleted` | boolean \| string | filter | `true`/`false`/`"1"`/`"0"`; `isDeleted` is always false for picklists. |
| `createdBy`, `modifiedBy` | string | filter | Full uuid, else 500. |
| `parentItemId` | string | filter | Whether it can ever match is not determinable. |
| `page` | number | filter (≥ 1, default 1, **one-based**); list (≥ 0, default 0, **zero-based**) | |
| `limit` | number \| string | filter (≤ 100, default 25, `0` → `[]`, negative → 500); resolve (1–200) | |
| `fetchType` | `list` \| `paginated` | list | Default `paginated`; `list` returns every row and ignores `page` / `pageSize`. |
| `pageSize` | number | list | 1–100, default 25. |
| `slugContains` | string | list | Case-insensitive substring on `slug`; `%` / `_` are wildcards. |
| `search` | string | list; resolve | list: substring on `name` or `slug` (`%` / `_` wildcards). resolve: prefix match on label / description, `*` wildcard. |
| `sortModel` | array or JSON string | list | `[{ "field", "sort": "asc" \| "desc" }]`; invalid → silently ignored; default `createdAt` desc. |
| `filterModel` | array, object or JSON string | list | See Shared mechanics; invalid → silently ignored. |
| `data` | object | create, update (required); soft_delete (optional) | See next table. |
| `parameters` | object, or array of `{ name, value? }` | resolve; create / update / soft_delete | resolve: caller parameter values. Writes: request options `{ id? }` — **omit on writes** (authoring convention; id is forbidden on create). |
| `record_context` | object | resolve | Values for `${record:<key>}`. |
| `caller_state` | object | resolve | Used only when `record_context` is absent. |
| `offset` | number \| string | resolve | ≥ 0, default 0. |
| `count_mode` | `none` \| `exact` \| `estimate` \| `auto` | resolve | No visible effect (no totals returned). Leave out. |

### `args.data` (create / update / soft_delete) — snake_case

| Field | Type | create | update | soft_delete |
|---|---|---|---|---|
| `slug` | string | **required**: 1–128 chars, `^[a-z][a-z0-9_-]{0,127}$`, not `sys_…`, unused by any config item of any type; convention `pkl-` | **required**: the CURRENT slug (immutable) | optional; must equal stored |
| `item_type` | string | **required** `"picklist"` | **required** `"picklist"` | ignored (forced) |
| `cfg_data` | object | **required** (see cfg_data) | **required**, complete; replaces stored wholesale | optional; replaces stored wholesale; omitted → stored one re-saved and re-validated |
| `name` | string ≤ 255 | default = slug | omitted keeps; blank → `REQUIRED` | as update |
| `description` | string ≤ 1000 \| null | default null | omitted keeps; blank → null | as update |
| `full_path` | string ≤ 500 | default = slug | omitted keeps; blank → `23502` | as update |
| `parent_item_id` | uuid string | default null | omitted keeps; cannot be cleared (`null` → 400) | set |
| `enabled` | boolean \| null | null/absent → true | boolean only (`null` → `23502`) | ignored (forced false) |
| `id` | uuid | **forbidden** (400) | optional, must equal `args.id` | ignored |
| `version` | number | ignored — don't send | ignored — don't send (no optimistic lock) | ignored |

Any other key in `data` is dropped by the request layer — so `cfgData` / `fullPath` (read-record spellings) sent inside `data` are lost.

### Output (all operations)

The tool returns the raw API envelope (§4). How the MCP result flags a failure (e.g. `isError`) is **not documented** — always read the envelope fields.

- Success: `{ data, meta, status, error: false, message?, pagination? }`.
- Error: `{ data: null, meta, status, error: true, message, details?, error_code? }`. Exception: 403 permission denials are just `{ "error": "<text>" }`.
- Integers of 16+ digits inside returned objects arrive as **strings**.

## Operation details

### `filter` — exact-match lookup
Args: `itemType: "picklist"` plus any column args, `page`, `limit`. Output: `data` = array of read records, no order, no `pagination`. Errors: 400 bad numbers; 500 `Failed to fetch config items by columns` (non-uuid `id`/`createdBy`/`modifiedBy`, bad `enabled`, negative `limit`) → fix the value.
```json
{ "operation": "filter", "args": { "itemType": "picklist", "enabled": true, "limit": 50 } }
```

### `get_by_slug` / `get` — one picklist
Args: `slug` / `id`. Output: `data` = one read record (includes disabled picklists). Errors: 404 `picklist with slug "<slug>" not found`; 404 `Config item not found`; 404 `Config item type mismatch: expected picklist, got <type> not found`; 500 `Failed to fetch config item` (non-uuid id) → ask the user for the right slug / id; never guess.

**Read record (camelCase):** `id`, `itemType`, `isDeleted`, `version`, `enabled`, `parentItemId` (always null as far as known), `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`. Feed `id` into update / soft_delete and `cfgData` (sent back as `cfg_data`) into update.

### `list` — search, sort, page
Args: `fetchType`, `page`, `pageSize`, `slugContains`, `search`, `sortModel`, `filterModel`. All conditions AND-combined. Includes disabled picklists unless filtered on `enabled`. Output: `data` = read records; `pagination` = `{ page, page_size, total_records }` (`page`/`page_size` null with `fetchType: "list"`). Errors: 400 bad `fetchType`/`page`/`pageSize`; 500 `Failed to fetch config items` (value the field can't accept).
```json
{
  "operation": "list",
  "args": {
    "search": "status",
    "pageSize": 25,
    "sortModel": [{ "field": "name", "sort": "asc" }],
    "filterModel": { "items": [{ "field": "enabled", "operator": "is", "value": true }] }
  }
}
```

### `create` ⚠️ (confirm first)
Saves version 1; does **not** publish. A `static` picklist resolves from its inline values until its first publish. Args: `data` (`slug`, `item_type`, `cfg_data` required). Output (201): `data` = save row; `meta` = `{ action: "insert", id, slug, version, item_type }`; `message` `success`. Keep `data.id`.

**Save row (snake_case):** `id`, `item_type`, `is_deleted`, `deleted_at`, `version`, `enabled`, `parent_item_id`, `name`, `description`, `slug`, `full_path`, `depth`, `cfg_data`, `created_at`, `created_by`, `modified_at`, `modified_by`.

Errors → next action: 400 `ID should not be provided for creation. Use PATCH for updates.` (remove id); 400 `Item type mismatch: …`; 500 `22023` slug used by another item type, 500 `23505` slug used by another picklist (message gives its id — offer to read and update that one instead, or ask for a new slug); 500 `INVALID` `Validation failed` → fix each `details[]` entry (§11.3 codes below).
```json
{
  "operation": "create",
  "args": {
    "data": {
      "slug": "pkl-order-status",
      "item_type": "picklist",
      "name": "Order status",
      "cfg_data": {
        "source": {
          "type": "static",
          "values": [
            { "value": "open", "label": "Open" },
            { "value": "closed", "label": "Closed", "description": "No further changes allowed" }
          ]
        }
      }
    }
  }
}
```

### `update` ⚠️ (confirm first; read first)
Full resubmission targeted by `args.id`. Required: `args.id`, `data.slug` (stored slug), `data.item_type`, complete `data.cfg_data`. Envelope fields omitted keep their stored values. Version = stored + 1; last write wins. Published values are unchanged until the next publish. Output (200): save row; `meta.action` `update`. **If `meta.action` is `insert`, the id matched nothing and a new picklist was created** — tell the user at once.

Errors: 400 `ID mismatch between URL and body.`; 500 `22023` `Slug mismatch for id <id> (…)` (slug is immutable — resend the stored slug; renaming needs a new picklist); 500 `22023` `Item type conflict for slug …` (id belongs to another type); 500 `23502` (`enabled: null` or blank `full_path`); 500 `INVALID` (`details[]`, incl. `REQUIRED` at `$.name`); 500 opaque `Internal server error` (non-uuid id).

### `soft_delete` ⚠️ (confirm first)
Args: `id` (required); `data` optional — authoring convention: send no `data`. Re-saves the item with `enabled: false`, version +1; `is_deleted` stays false. The stored `cfg_data` is re-validated: a picklist saved under older rules (e.g. top-level `source_type`) fails `INVALID` until a corrected `data.cfg_data` is sent (a new write with its own preview). Output: save row with `enabled: false`. Errors: 404 `Config item not found` / type mismatch; 500 `Failed to fetch config item` (non-uuid); 500 `22023` slug mismatch; 500 `INVALID`.

### `publish` ⚠️ (separate stage — own confirmation)
Args: `slug`. No body. Uses the highest saved version of the slug; `enabled` is **not** checked. By effective source type:
- `static`: **removes all** published values of the slug, then publishes every object entry of `source.values` with a non-empty `value` (`value` as text; `label` = label or the value; `description` or null; `ordinal` = array position). Missing `source`/`values` publishes nothing (and still removes old values).
- `domain_query`, `data_view`, `workflow`, `script`: published values unchanged; only a publication entry (`value_count` 0).

Output: `data` `{}`; `meta` = `{ picklist_slug, source_type, value_count, pub_id }`; `message` `Picklist "<slug>" published successfully (<n> values).` Errors: 500 `PICKLIST_NOT_FOUND`; 500 `INVALID_VALUES` (`source.values` not an array); 500 `23505` (two entries with the same `value` text — old values kept); 500 `MISSING_PARAM` (blank slug). Failed publishes (except blank slug) are recorded with `status` `error`.

### `list_publications` / `list_published_values` — inspect
Args: `slug`. Unknown slug → `[]`.
- `list_publications`: up to 20 entries, newest first: `id`, `picklist_slug`, `source_type` (`static` … `script`, `unknown`, or e.g. `""`), `value_count`, `status` (`complete` \| `error`), `published_at` (format uncertain — accept space or `T`, any offset form), `published_by`, `error_message`.
- `list_published_values`: active values by `ordinal`: `id`, `picklist_slug`, `value`, `label`, `description`, `ordinal` (gaps possible), `is_active`. Values of a last `static` publish stay listed after switching to another source type.

### `resolve` — runtime options
Args: `slug` (required), `parameters`, `record_context` (else `caller_state`), `search`, `limit`, `offset`. Disabled picklists still resolve.
- **Search**: trimmed; matches the **start** of label or description, case-insensitive; `*` = any run (leading `*` = contains; trailing `*` implied); other characters literal.
- **Paging**: with search, `offset`/`limit` page matches (default `limit` 50). Without search, `static` and `domain_query` return all options; `data_view` returns `limit` (default 200) rows from `offset`.
- **`static`**: published values if any exist (`message` … `values, published).`), else inline `source.values` exactly as stored (unnormalized, blank / non-object entries included).
- **`domain_query`**: options from the domain's records (`value_attribute` default `id`, `label_attribute` default `name`, optional `description_attribute`), sorted by label. Filters AND-combined: `filter_criteria.conditions` when non-empty (`${record:<key>}` looked up in record context merged with `parameters`, `parameters` winning; missing key drops the condition); otherwise each `parameters` key = attribute equality (attribute names, not `p_` names); plus `source.filter` equalities; plus search.
- **`data_view`**: for each declared `cfg_data.parameters` entry with a `name`: the caller's value if the key is present (even `null`), else its `default` if not null, else nothing. Undeclared caller keys are dropped. The data view then uses a non-null forwarded value, else its **own** default. `${...}` values are evaluated (`record` = record context; `context` has `user_id`, `tenant_id` always null); a failing expression binds null. Rows map to `{ value, label, description }`, sorted by label, nulls last.
- **`workflow` / `script`**: `data` = `{ "source_type", "slug", "deferred": true }`.

Output: `data` = `{ values: [...], source_type }`; `meta` = `{ picklist_slug, source_type, resolve_current_value_only: false, search_applied }`. Errors: `MISSING_PARAM`, `PICKLIST_NOT_FOUND`, `MISSING_DOMAIN`, `QUERY_FAILED`, `MISSING_VIEW`, `DATA_VIEW_NOT_FOUND`, `NO_READABLE_OUTPUT_COLUMNS`, `UNREADABLE_COLUMN_REFERENCE`, `DATA_VIEW_DISPATCH_FAILED`, `UNKNOWN_SOURCE` (all 500), 403 `READ_ACCESS_DENIED`. Report the cause; a fix to the definition is an `update` (with its own gate).
```json
{
  "operation": "resolve",
  "args": {
    "slug": "pkl-technicians-by-region",
    "parameters": [{ "name": "p_region_id", "value": "5b6c7d8e-9f0a-4b1c-8d2e-3f4a5b6c7d8e" }],
    "search": "al",
    "limit": 20
  }
}
```

## `cfg_data` — the picklist definition (§6)

Top level: `source` (object), `parameters` (array, `null` rejected), `filter_criteria` (object, `domain_query` only), `slug` (optional copy; if non-empty must equal the outer slug → `SLUG_DENORM_MATCH`). **Never send** `source_type` at the top level (retired → `LEGACY_TOP_LEVEL_SOURCE_TYPE`) or `_runtime` (reserved). Other keys are stored unvalidated.

| `source` field | For | Rule |
|---|---|---|
| `type` | all | `static` \| `domain_query` \| `data_view` \| `workflow` \| `script` (case-sensitive); absent/null = `static`. Never `""` (saves, but resolve fails `UNKNOWN_SOURCE`). |
| `values` | static | Array of `{ value, label?, description? }`. Must be an array if present. |
| `domain` | domain_query | Required, non-empty; existence checked only at resolve (`QUERY_FAILED`). |
| `view_slug` | data_view | Required, non-empty; unknown / disabled → `DATA_VIEW_NOT_FOUND` at resolve. |
| `slug` | workflow, script | Required, non-empty; echoed by resolve. |
| `value_attribute` / `label_attribute` / `description_attribute` | domain_query, data_view | Defaults `id` / `name` / none. Not checked at save; unknown attribute → `QUERY_FAILED` (domain_query) or null values (data_view). |
| `filter` | domain_query | `{ <attribute>: value }` equalities. |
| `cache_ttl` | — | Stored only; unused. |

**`values[]`**: a `value` missing / null / `""` is accepted at save but **skipped by publish**. Duplicate `value` text saves fine but makes publish fail `23505`. `label` blank → value used. Order = `ordinal`.

**`parameters[]`** (data_view): `name` must match `^p_[a-z][a-z0-9_]*$` (`INVALID_PARAMETER_NAME_PREFIX`), unique (`DUPLICATE_PARAM_NAME`), and equal the data view parameter it feeds; `type` one of `text`, `integer`, `uuid`, `boolean`, `numeric`, `date`, `timestamptz` (`INVALID_PARAM_TYPE`); `default` string (literal or `${...}`) or null; `required`, `test_value` optional. **Never send** `overridable` (retired → `LEGACY_PARAMETER_OVERRIDABLE`).

**`filter_criteria.conditions[]`** (domain_query): `{ attribute, op?, value? }`; `op` one of `eq` (default), `neq`, `in` (comma-separated, untrimmed items), `contains` (`INVALID_FILTER_OP`). `value` is a literal or exactly `${record:<key>}`; a missing / null value or a failed lookup drops the condition. Never send `conditions: null` (resolve fails 500).

```json
{
  "source": {
    "type": "data_view",
    "view_slug": "dvw-service-technicians",
    "value_attribute": "technician_id",
    "label_attribute": "technician_name"
  },
  "parameters": [
    { "name": "p_region_id", "type": "uuid", "default": "${record:service_region_id}" }
  ]
}
```

## Shared mechanics

- **Mixed case styles, reproduced as the API uses them:** read records, `filter` / `list` args (`itemType`, `fullPath`, `pageSize`, `slugContains`, `sortModel`, `filterModel`) are camelCase; `data` fields, save rows, publication / value rows and resolve args (`record_context`, `caller_state`, `count_mode`) are snake_case. A read's `cfgData` is sent back as `cfg_data`.
- **filterModel**: an array of items or `{ items, logicOperator?, quickFilterValues?, quickFilterLogicOperator? }`. Item = `{ field, operator, value? }`. Fields = the 19 read-record keys. Operators: `contains`, `doesNotContain`, `startsWith`, `endsWith`, `equals`, `is`, `=`, `doesNotEqual`, `not`, `!=`, `>`, `>=`, `<`, `<=`, `after`, `onOrAfter`, `before`, `onOrBefore`, `isEmpty`, `isNotEmpty`, `isAnyOf`. Logic `and` (default) \| `or`. Quick-filter terms match `name`, `slug`, `description`, `fullPath`. Comparison with no value is ignored; a non-full uuid on `id`/`createdBy`/`modifiedBy` matches as substring.
- **Error branching:** platform rejections arrive as **HTTP 500** — branch on `error_code` and `details[].code`, never on status. Request-shape 400s carry `details[]` = `{ field, message, code }` (`invalid_type`, `too_small`, `too_big`, `invalid_format`, `invalid_value`, `invalid_union`).
- **Validation details (500 `INVALID`):** `{ path, code, detail, severity, remediation, current?, proposed? }`, all violations together. Codes: `REQUIRED`, `VALUE`, `RESERVED_PREFIX_SYS`, `TYPE`, `SLUG_DENORM_MATCH`, `LEGACY_TOP_LEVEL_SOURCE_TYPE`, `INVALID_SOURCE_TYPE`, `SOURCE_SHAPE_MATCHES_TYPE`, `INVALID_PARAMETER_NAME_PREFIX`, `INVALID_PARAM_TYPE`, `LEGACY_PARAMETER_OVERRIDABLE`, `DUPLICATE_PARAM_NAME`, `INVALID_FILTER_OP`, `INVALID`. `remediation: "rename_and_retry"` means change the named value; `none` means fix the shape.

## Workflows

### Find a picklist
1. Slug known → `get_by_slug`. Id known → `get`. Words only → `list` with `search` (or `slugContains`). Exact column match → `filter` with `itemType: "picklist"`.
2. Several matches → show slug, name, `enabled`, `version`, `cfgData.source.type` and ask which one.

### Create a picklist
1. Collect: slug (user-given or an accepted `pkl-` suggestion), name, source type and its required field (`values` / `domain` / `view_slug` / `source.slug`), attributes, parameters. Domain names and `view_slug` come from the user (or from `config-item_domain` / `config-item_data-view` lookups if those tools are connected) — never guessed.
2. Optionally `get_by_slug` to check the slug is free (404 = free).
3. ⚠️ Preview `create` (plain summary, options table with count, full JSON). Wait for yes.
4. `create`. Report `data.id`, `slug`, `version` 1, `enabled`. Say it is saved but **not published**.
5. **STOP.** Offer: "Publish a picklist". Do not publish on the create yes.

### Update a picklist (incl. re-enable)
1. `get_by_slug` / `get` → keep `id`, `slug`, `version`, `cfgData`.
2. Build `data` = `{ slug: <stored>, item_type: "picklist", cfg_data: <stored cfgData with the change applied> }` plus only the envelope fields being changed (e.g. `enabled: true` to re-enable).
3. ⚠️ Preview: plain words on what changes (e.g. "adds option on_hold; 4 options total"), options table, full JSON with `args.id`. Wait for yes.
4. `update`. Check `meta.action` is `update` and `version` = old + 1. Report.
5. **STOP.** For `static`, say resolve still returns the old published values until published; offer "Publish a picklist".

### Publish a picklist (its own gate)
1. `get_by_slug` → show the saved version to be published: `id`, `version`, `enabled`, `source.type`, and for `static` the options table (count; note entries with blank `value` will be skipped and duplicate values will fail).
2. For `static`, `list_published_values` → show what is live now; state that publish **replaces all** of it.
3. ⚠️ Preview `publish` with `slug`. Wait for a yes given for this publish.
4. `publish`. Then verify: `list_publications` (newest entry `status` `complete`, `value_count`) and, for `static`, `list_published_values`. Report the verified result, not just the call's success.

### Disable a picklist
1. Read it (`get_by_slug` / `get`) → `id`.
2. ⚠️ Preview `soft_delete` with `args.id` only. Explain: only sets `enabled: false` and bumps the version; still visible, publishable and resolvable; consumers must check `enabled`; re-enable via update.
3. `soft_delete`. Report `enabled: false`, new `version`. If `INVALID` because of retired keys, explain and offer a corrected `cfg_data` as a new preview.

### Inspect / test
- History → `list_publications`. Live static values → `list_published_values`. What a user would see → `resolve` (with `search`, `parameters`, `record_context` the user supplies). "Why are old options showing?" → compare `cfgData.source.values` with `list_published_values`; a newer save was not published.

### Recover from a failed write
1. Read `error_code`, `message`, `details[]`. 2. Explain in plain words. 3. Fix the payload (ask for any missing value). 4. ⚠️ New preview, new yes. Never resend the same payload.

## User phrasing → call

| User says | Call |
|---|---|
| "show me the order status picklist" / "what options does pkl-order-status have" | `get_by_slug` `{ slug }` (+ `resolve` for runtime options) |
| "find picklists about region" | `list` `{ search: "region" }` |
| "list disabled picklists" | `list` `{ filterModel: { items: [{ field: "enabled", operator: "is", value: false }] } }` |
| "make a dropdown with Open / Closed" | ⚠️ `create` static `source.values` |
| "pull options from the customer contacts domain" | ⚠️ `create` / `update` with `source.type: "domain_query"`, `source.domain` |
| "use the technicians data view, filtered by region" | ⚠️ `create` / `update` `data_view` + `view_slug` + `parameters` (`p_...`) |
| "add On hold to the status list" | read → ⚠️ `update` (full `cfg_data`) → offer ⚠️ `publish` |
| "make it live" / "push the new options" | ⚠️ `publish` `{ slug }` (own gate) |
| "delete / remove / turn off that picklist" | ⚠️ `soft_delete` `{ id }` (explain it only disables) |
| "turn it back on" | read → ⚠️ `update` with `enabled: true` |
| "when was it last published?" | `list_publications` `{ slug }` |
| "what's live right now?" | `list_published_values` `{ slug }` |
| "what would this record see?" / "search the dropdown for al" | `resolve` `{ slug, record_context?, parameters?, search? }` |

## Pitfalls

- **Edits invisible until publish** (`static`): resolve prefers published values once any exist. If a publish yields no values (all blank), resolve falls back to inline entries.
- **Update to an unknown id creates** a picklist (200, `meta.action: "insert"`). Only use ids from reads / save responses.
- **`cfg_data` is replaced wholesale** on update and on soft_delete when sent: any key left out is deleted.
- **Slug and item type are immutable**; slug mismatch is a 500 `22023`, not a 400.
- **Slug length**: request layer allows 255, platform 128 — 129–255 fails at save with `VALUE`.
- **Create keeps text untrimmed; update trims** and clears blanks (blank `name` → `REQUIRED`, blank `full_path` → `23502`).
- **`parent_item_id` cannot be cleared**; read records always show `parentItemId` null (use save responses to see it).
- **Soft-deleted ≠ hidden**: reads, publish and resolve ignore `enabled`.
- **Switching away from `static`** leaves the old published values listed; publishing the new type does not remove them.
- **`source.type: ""`** saves but publish records zero values and resolve fails `UNKNOWN_SOURCE`.
- **`data_view` caller `null`** suppresses the picklist default and falls back to the data view's own default.
- **`domain_query` `parameters`** filter only when there are no `filter_criteria.conditions`; with conditions they only feed `${record:...}` lookups.
- **`count_mode`** has no effect; **`sortModel` / `filterModel`** errors are silently ignored — verify results look filtered.
- **Legacy records** with a top-level `source_type` still drive publish / resolve, but cannot be saved (or soft-deleted) until it is removed.
- `filter` pages are one-based, `list` pages zero-based.

### Not documented (read the result or ask; never assume)
- MCP-level failure flag (`isError`) and result wrapping: not documented — read the envelope's `error`, `status`, `error_code`.
- Tool `annotations`: none; side effects above come from the reference doc.
- How tenant / app context (`X-Tenant-Id`, `X-App-Slug`) is supplied through the tool: not documented; not an arg.
- `published_at` exact text format; timezone offset of save-row timestamps; whether a `parentItemId` filter can match.
