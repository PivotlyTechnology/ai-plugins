---
name: manage-app-page
description: Find, read, list, create, update, soft-delete (disable), publish and resolve Pivotly app pages (config items of item_type app_page, each holding one native-app page manifest with identity, security claims, data sources, actions and an optional Form App render layout) through the Pivotly MCP tool config-item_app-page. Use it whenever someone mentions an app page, a page manifest or a native-app page, even without naming Pivotly, e.g. create a page for order intake, add an action to the orders page, make this page a table with add and edit forms, publish the page, publish it in the sales-desk app, is the page live, why does my page fail to save, what can this user do on the page, disable that page, PAGE_VIEW_CLAIM_REQUIRED, PAGE_NOT_FOUND.
category: core
---

```skill
category: core
```

# Manage Pivotly app pages

Drives the MCP tool `config-item_app-page`. Everything here comes from the Pivotly app page REST API reference (revision 2026-10-06) and the tool's listing. That reference doc is internal and is **not shipped** with this skill; `§` numbers below are citations only.

## Safety / confirmation policy

- **Only the tool.** Never call the Pivotly REST API directly (no HTTP requests, no curl), even when a REST path is mentioned below.
- **Reads run freely:** `filter`, `get_by_slug`, `get`, `list`, `resolve`.
- **Every write needs its own explicit yes, per call:** `create`, `update`, `soft_delete`, `publish`, `publish_in_app`. A yes covers one call, never a chain, a retry or a "fixed" resend.
- **One gate per lifecycle stage. Never advance a stage unasked.** Saving (`create`, `update`, `soft_delete`) and going live (`publish`, `publish_in_app`) are separate stages. "Create X" ends at create: report the saved result and *offer* to publish. "Create and publish X", said in one breath, is still two gates: the publish gate comes after the saved result is on screen.
- **Previews must be readable, and final.** Before each write:
  1. Say in plain words what will change: the operation, the page (slug, and id when known), and anything that cannot be undone.
  2. Show the exact `operation` and `args` in a fenced ```` ```json ```` block, pretty-printed: 2-space indent, one key per line, one array element per line. Never inline JSON in a sentence or collapse it to one line. Keep key names and order exactly as sent; formatting changes whitespace only.
  3. Show the full `cfg_data` whenever the call sends one. Never trim a write preview to "the interesting fields".
  4. Ask one question: send *this* payload, or not.
  
  Resolve every unknown value (id, slug, claim, form slug, app slug) **before** the preview. A preview that still has a `<placeholder>`, or a reply option that both answers a question and approves the write, is not a valid gate.
- **No auto-retry.** If a write fails, report the error (Errors sections and Shared mechanics), propose a fix, and wait. A corrected resend is a new write with a new preview and a new yes.
- **Never guess ids or slugs.** Take them from the user or from a read result. A guessed id on `update` can silently create a new page (see `update`).
- **Never imply what does not exist.** There is no hard-delete, undelete or unpublish. `soft_delete` only sets `enabled` to `false`; the page stays readable, publishable and resolvable. Re-enabling is an `update` with `enabled: true`.
- **No secrets.** Never put tokens, tenant ids, passwords or other secrets in `args` or in replies. `args` has no header fields, and sign-in is the connector's job.

## Mental model

- An **app page** is a governed, versioned config item (`item_type` `app_page`) identified by a globally unique, immutable `slug`. Its `cfg_data` is the manifest of one page of a native app: `identity`, `security` (claims a user must hold), page-level `data` sources (domains, views, file sets), `actions`, and an optional Form App `render` descriptor.
- An app page is a UI permission-resolution surface, **not a security boundary**: the runtime APIs a page calls enforce their own permissions. Resolve output is advisory and grants nothing.
- **Lifecycle (§1):**
  1. **Author**: `create`, `update`, `soft_delete`. Saving runs the app_page validator (§6). Saving does not publish, and does not check that referenced domains, views, file sets, forms or processes exist.
  2. **Publish**: `publish` or `publish_in_app` (identical). Copies the latest saved definition into the page's published copy, replacing any earlier one. No re-validation, `enabled` not checked.
  3. **Resolve**: `resolve` returns the *published* copy for the calling user, with claims, data access and action availability evaluated.
- Reads (`filter`, `get_by_slug`, `get`, `list`) show the **saved** definition only and never say whether, or which version, is published. Only `resolve` shows the published copy.

## Prerequisites

- The Pivotly MCP server must be connected in the client, so the tool `config-item_app-page` is available. Sign-in is handled by the connector, never through `args`. How the server chooses the tenant and app context (`X-Tenant-Id` / `X-App-Slug`) is **not documented** in the tool listing; `args` cannot set them.
- Permissions are by object type and action verb (§3): `filter` and `list` need `list` on `app_page`; `get_by_slug` and `get` need `view`; `create` needs `create`; `update` needs `change`; `soft_delete` needs `delete`; `publish` and `publish_in_app` need `publish` on `app`; `resolve` needs `resolve` on `app`, then page access.
- `resolve` needs an app with an active published record. Publishing apps is outside this skill.

## The tool: `config-item_app-page`

One tool, one call shape. `args` accepts **only** the keys listed in this skill (the schema sets `additionalProperties: false`); any other key fails.

| Input | Type | Required | Notes |
|---|---|---|---|
| `operation` | string | yes | One of `filter`, `get_by_slug`, `get`, `list`, `create`, `update`, `soft_delete`, `publish_in_app`, `publish`, `resolve` |
| `args` | object | no (omitted = `{}`) | The API-level fields of that operation, below |

**Side effects** (the listing has no `annotations`; classified from the reference doc): `filter`, `get_by_slug`, `get`, `list`, `resolve` are read-only. ⚠️ `create`, `update`, `soft_delete` write the saved record. ⚠️ `publish`, `publish_in_app` change what users get from resolve.

**Output:** the listing has no `outputSchema`; the tool returns the raw API response (shapes per operation below, envelopes in Shared mechanics). Whether a failure is also flagged as an MCP `isError` result is **not documented**: read the returned body (`error`, `error_code`, `details`, or `result` on `resolve`) before reporting success.

### `filter` — exact-match lookup (§8.1)

Use for "find the page whose X is exactly Y". Read-only. AND-combined, exact, case-sensitive; one page of rows, no guaranteed order, no `pagination`.

| `args` key | Type | Required | Default | Notes |
|---|---|---|---|---|
| `itemType` | string, const `app_page` | yes | — | Missing → 403 |
| `id` | string | no | — | Must be a complete uuid, else 500 |
| `slug`, `name`, `description`, `fullPath` | string | no | — | Exact match |
| `version`, `depth` | number | no | — | Whole number, else 400 / 500 |
| `enabled`, `isDeleted` | boolean or string | no | — | `true`/`false`/`"1"`/`"0"`; `isDeleted` is always `false` for app pages |
| `createdBy`, `modifiedBy` | string | no | — | Full uuid, else 500 |
| `parentItemId` | string | no | — | May never match (read field is always `null`) |
| `page` | number | no | `1` | One-based here |
| `limit` | number | no | `25` | ≤ 100; result of `0` or negative not documented |

**Output:** `data` = array of read records (Shared mechanics); `[]` when nothing matches. Includes disabled pages unless you filter on `enabled`.
**Errors:** 400 bad query shape; 403 missing `itemType` or no permission; 500 `Failed to fetch config items by columns` (non-uuid id, bad boolean text).

```json
{
  "operation": "filter",
  "args": {
    "itemType": "app_page",
    "enabled": true,
    "limit": 50
  }
}
```

### `get_by_slug` — one page by slug (§8.2)

Read-only. `args.slug` (string, **required**): exact, case-sensitive, ≤ 100 characters.
**Output:** `data` = one read record; `message` `Config item retrieved successfully`. Disabled pages are returned too.
**Errors:** 404 `app_page with slug "<slug>" not found` (also when the slug belongs to another item type) → ask the user to check the slug, or `list` with `search`; 404 non-standard body for a slug over 100 characters; 500 `Failed to fetch config item by slug`.

```json
{
  "operation": "get_by_slug",
  "args": {
    "slug": "apg-order-intake"
  }
}
```

### `get` — one page by id (§8.3)

Read-only. `args.id` (string, **required**): a uuid, ≤ 100 characters.
**Output:** `data` = one read record.
**Errors:** 404 `Config item not found`; 404 `Config item type mismatch: expected app_page, got <type> not found`; 500 `Failed to fetch config item` (id not a uuid).

### `list` — search, sort, page (§8.4)

Read-only. All conditions are AND-combined. Includes disabled pages unless filtered on `enabled`.

| `args` key | Type | Required | Default | Notes |
|---|---|---|---|---|
| `fetchType` | `list` \| `paginated` | no | `paginated` | `list` returns every row; `page`/`pageSize` ignored |
| `page` | number | no | `0` | **Zero-based** here |
| `pageSize` | number | no | `25` | 1–100 |
| `slugContains` | string | no | — | Case-insensitive substring on `slug`; `%` and `_` are wildcards |
| `search` | string | no | — | Case-insensitive substring on `name` or `slug`; `%` and `_` are wildcards |
| `sortModel` | array or JSON string | no | `createdAt` desc | `[{ field, sort: asc \| desc }]`; invalid values silently ignored |
| `filterModel` | array, object or JSON string | no | none | See Shared mechanics; invalid values silently ignored |

**Output:** `data` = array of read records; `pagination` = `{ page, page_size, total_records }` (`page` and `page_size` are `null` with `fetchType` `list`).
**Errors:** 400 bad `fetchType`/`page`/`pageSize`; 500 `Failed to fetch config items` (a filter value the field cannot accept, for example text on `version`).

```json
{
  "operation": "list",
  "args": {
    "search": "order",
    "sortModel": [
      {
        "field": "name",
        "sort": "asc"
      }
    ]
  }
}
```

### `create` — new app page (§8.5) ⚠️

⚠️ Writes a new saved page (version 1). Does **not** publish. Confirm first, with the full preview.

| `args` key | Type | Required | Default | Notes |
|---|---|---|---|---|
| `data.slug` | string | yes | — | 1–128 chars matching `^[a-z][a-z0-9_-]{0,127}$`, equal to `cfg_data.identity.page_slug`, unused by **any** config item; keep ≤ 100 (see Pitfalls). Convention `apg-` (not enforced). Immutable |
| `data.item_type` | string | yes | — | Exactly `app_page` |
| `data.cfg_data` | object | yes | — | Complete manifest (see "The page manifest") |
| `data.name` | string | no | the slug | ≤ 255; `null` rejected. Item display name only |
| `data.description` | string \| null | no | `null` | ≤ 1000 |
| `data.full_path` | string | no | the slug | ≤ 500; `null` rejected; `depth` = 1 + number of `/` |
| `data.parent_item_id` | string | no | `null` | uuid; existence not checked; cannot be cleared later |
| `data.enabled` | boolean \| null | no | `true` | |
| `data.version`, `data.id`, `parameters.id` | — | — | — | Don't send. `id` is server-generated; sending `data.id` or `parameters.id` → 400 |

**Output (201):** `data` = save row (snake_case); `meta` = `{ id, slug, action: "insert", version, item_type }`. Keep `data.id` for `update` / `soft_delete`.
**Errors → next action:**
- 500 `INVALID` `Validation failed` + `details[]` → list every `details[].code` / `path` / `detail` (all violations come together), propose the fix, re-confirm.
- 500 `22P02` → an unreadable `render.table.add.enabled` / `edit.enabled`; this single error hides all others. Fix it, then expect more errors on the next try.
- 500 `22023` slug used by another item type; 500 `23505` slug used by another app page (message gives that page's id) → choose another slug, or offer to `update` the existing page.
- 400 `Item type mismatch ...`, `ID should not be provided for creation. Use PATCH for updates.`, or a request-shape issue → fix `args`.

### `update` — full resubmission (§8.6) ⚠️

⚠️ Overwrites the saved page. Confirm first. The published copy is unchanged until the next publish.

| `args` key | Type | Required | Notes |
|---|---|---|---|
| `id` | string | yes | The page's uuid, from a read. **An id that matches nothing creates a new page** (200, `meta.action` `insert`, version 1) |
| `data.slug` | string | yes | The **stored** slug (immutable) |
| `data.item_type` | string | yes | `app_page` |
| `data.cfg_data` | object | yes | The **complete** manifest. Replaced wholesale: any section left out is removed |
| `data.name`, `data.full_path` | string | no | Omitted = kept. Blank → 500 `23502` |
| `data.description` | string \| null | no | Omitted = kept; blank or `null` → `null` |
| `data.parent_item_id` | string | no | uuid; `null` rejected |
| `data.enabled` | boolean | no | Omitted = kept; `null` → 500 `23502` |
| `data.id`, `parameters.id` | string | no | If sent, must equal `id` exactly, else 400 `ID mismatch between URL and body.` |
| `data.version` | — | — | Ignored; no optimistic lock, last write wins |

Always read the page first (`get_by_slug` / `get`), take its `id`, `slug` and `cfgData`, apply the change, and resend the whole manifest under the key `cfg_data`.
**Output (200):** save row; `meta.action` `update` (or `insert` if the id was unknown: tell the user a new page was created). `version` = stored + 1.
**Errors → next action:** 500 `22023` `Slug mismatch for id ...` or `Item type conflict ...` → re-read, use the stored values; 500 `INVALID` / `22P02` as on `create`; 500 `23502` → don't blank `name`/`full_path`, don't send `enabled: null`; 500 opaque `Internal server error` → the id was not a uuid.

### `soft_delete` — disable (§8.7) ⚠️

⚠️ Re-saves the page with `enabled: false` and version + 1. Confirm first, and say plainly: **not deleted, not unpublished**; the page stays in every read, can still be published, and its published copy keeps resolving.

| `args` key | Type | Required | Notes |
|---|---|---|---|
| `id` | string | yes | uuid from a read |
| `data` | object | no | Optional. Default: send nothing else |
| `data.cfg_data` | object | no | Replaces the stored manifest wholesale. Send only when the stored one no longer passes validation |
| `data.slug` | string | no | Must equal the stored slug |
| `data.name`, `data.description`, `data.full_path`, `data.parent_item_id` | — | no | Patched as on `update` |
| `data.enabled`, `data.item_type`, `data.id`, `parameters.id` | — | no | Overwritten (`false`, `app_page`, the path id) |

**Output (200):** save row with `enabled: false`; `meta.action` `update`.
**Errors → next action:** 404 `Config item not found` / type mismatch → re-check the id; 500 `INVALID` → the *stored* manifest fails current rules: show the `details[]`, offer a corrected `data.cfg_data` (new preview, new yes); 500 `22023` / `23502` as on `update`.

### `publish` — make the saved definition live (§9.2) ⚠️

⚠️ Stage crossing: creates or replaces the page's published copy, which `resolve` returns from then on. No unpublish exists. Its own gate, always after the saved result is on screen.

| `args` key | Type | Required | Notes |
|---|---|---|---|
| `page_slug` | string | yes | Exact, case-sensitive slug of a saved app page, ≤ 100 chars |

Publish copies the saved record **as is**: no re-validation, `enabled` not checked (a disabled page publishes), referenced sources not checked. It copies `identity.name` / `identity.description` (the item `name` / `description` when empty), and `security`, `data`, `actions`, `render` whole (`{ "required_claims": [] }`, `[]`, `[]`, `{}` when absent). Publishing again without saving rewrites the same copy.
**Output (200):** `data` = `{ pub_id, version, page_slug }`; `message` `App page published`. `pub_id` stays the same on every republish; `version` is the item version that was published.
**Errors → next action:** 500 `PAGE_NOT_FOUND` `No app_page config found for slug "<page_slug>".` → re-check the slug with a read; 400 `REQUIRED` `page_slug required`; 403 → the user lacks `publish` on `app`; 500 with a platform state code → report, don't retry.

### `publish_in_app` — same publish, app path (§9.1) ⚠️

⚠️ Identical to `publish`, with the same gate. `args`: `app_slug` (string, **required**, ≤ 100) and `page_slug` (string, **required**). The `app_slug` value is **not used** by publish: it does not publish the app, does not limit the page to that app, and does not change what is published. Use it when the user asks to publish "in" an app, and say so; otherwise prefer `publish`. Same output and errors.

### `resolve` — what the calling user gets (§10.1)

Read-only and advisory. Reads only the **published** copy, for the identity the tool is signed in as. `args`: `app_slug` (string, **required**: an app with an active published record; claims and data access are evaluated in this app, without a tenant) and `page_slug` (string, **required**: a published page). Ask the user for the app slug; never guess it.

**Output (200, platform envelope, no `status`/`error` fields):** `result` `success`; `data` =
- `page`: the published `data`, `render`, `actions`, `identity`, `security`, `visible` (always `true`), `schema_version` (`"1.0"`);
- `claims`: `{ "<claim>": true|false }` for `app.access`, each page claim and each action `required_claim`;
- `actions`: `[{ enabled, action_key }]` in page order;
- `data_access`: one entry per data source. `domain` entries carry `read`, `create`, `update`, `delete`, `purge` and the lists `read_attributes`, `write_attributes`, `unmask_attributes`. `view` entries are fixed: `read` `true`, the rest `false`, empty lists, nothing evaluated. `file_set` entries carry the user's general file permissions in the app (`read`, `create`, `update`, `delete`, `purge`, `upload`, `download`), not permissions on that file set. `system` is the app's system or `core`.

If evaluation fails unexpectedly the call can still return 200 with `claims` `{}` or a shortened `actions` list: say so instead of reading it as "no access". Domain rights may lag up to 15 minutes.
**Errors → next action** (branch on `error_code`):
- 404 `APP_NOT_FOUND` → the app has no active published record (outside this skill).
- 404 `PAGE_NOT_FOUND` → the page was never published: offer `publish`.
- 403 `PAGE_ACCESS_DENIED` → the user lacks `app.access` or a claim in `security.required_claims`.
- 500 `DATA_SOURCE_UNRESOLVED` → read `data.unresolved[]` (`SOURCE_NOT_RESOLVED` = a domain without a published runtime).
- 500 `REQUIRED`, `EMPTY_RESPONSE`, `MALFORMED_RESPONSE`, or a platform state code → report it.

## The page manifest (`cfg_data`, §6)

Enforced at save (`create`, `update`, `soft_delete`), all violations reported together in one 500 `Validation failed` (`error_code` `INVALID`). Send strings where a string is expected. Smallest valid manifest:

```json
{
  "schema_version": "1.0",
  "identity": {
    "page_slug": "apg-order-intake",
    "name": "Order intake",
    "description": "Capture new sales orders"
  },
  "security": {
    "required_claims": [
      "apg-order-intake.view"
    ]
  },
  "data": [],
  "actions": []
}
```

| Section | Rule | Code on failure |
|---|---|---|
| top level | Only `schema_version`, `identity`, `security`, `data`, `actions`, `render` | `INVALID` |
| `schema_version` | The **string** `"1.0"` (a JSON number `1.0` arrives as `1` and fails) | `REQUIRED`, `VALUE` |
| `identity` | Object `{ page_slug, name, description }`. `page_slug` matches `^[a-z][a-z0-9_-]{0,127}$` and equals the item `slug` exactly; `name`, `description` non-empty | `REQUIRED`, `VALUE`, `PAGE_SLUG_MISMATCH` |
| `security.required_claims` | Array of JSON strings, each matching `^[a-z0-9][a-z0-9_-]*\.[a-z0-9][a-z0-9_-]*$` (`<object>.<action>`), never `page.view`, and must include `<page_slug>.view`. More claims allowed | `REQUIRED`, `INVALID_REQUIRED_CLAIM`, `PAGE_VIEW_CLAIM_REQUIRED` |
| `data[]` | Array (may be empty) of `{ source_type, domain \| source_slug }`, no other keys. `source_type` `domain` uses `domain`; `view` / `file_set` use `source_slug`. No two entries with the same `<source_type>\|<value>` | `REQUIRED`, `INVALID_DATA_SOURCE_SHAPE`, `DUPLICATE_DATA_SOURCE` |
| `actions[]` | Array (may be empty) of exactly `{ action_key, action_type, slug, required_claim }`. `action_key` non-empty and unique; `slug` = the target's generic slug (for a record action, the domain); `required_claim` matches the claim pattern (`page.view` allowed here; need not be in `security`). Never `placement`, `disabled_reason`, `api_endpoint`, `execute`, `enabled`, `domain` | `REQUIRED`, `INVALID_ACTION_SHAPE`, `INVALID_REQUIRED_CLAIM`, `DUPLICATE_ACTION_KEY` |
| `render` | Optional; if the key is present (even `null`) it must be an object with only `page_kind`, `form_binding`, `table`, `query_mode_enabled` | `INVALID_RENDER_SHAPE` |

`action_type` values: `pe_action`, `workflow`, `prompt`, `script`, `record_insert`, `record_update`, `record_delete`, `file_upload`, `file_download`, `route`.

**`render` by page kind** (§6.7). `render.form_binding` is a required object for every kind, with `type` `standalone` (names a form by `form_slug`) or `pe_selection` (names a process by `process_slug`, whose active stage picks the form).

| `page_kind` | `form_binding` target | `render.table` | `query_mode_enabled` |
|---|---|---|---|
| `form` | `standalone`: valid `form_slug`, no `process_slug` key. `pe_selection`: valid `process_slug`, no `form_slug` key | Must be absent (even `null` fails) | `true`, `false` or `null` when `standalone` |
| `table` | Not checked (only `type`) | Required | Unchecked |
| `table_form` | As for `form` | Required | Unchecked |

`render.table` = `{ data_source, record_id_property, add?, edit? }`: `data_source` follows the `data[]` entry rule; `record_id_property` is non-empty (the row property holding the record id used to open Edit). `add` / `edit` = `{ enabled, form_slug? }`; with a `standalone` binding, an `enabled` that reads as true needs a `form_slug`. **Send `enabled` as a JSON boolean**: a value like `"maybe"`, `2` or `""` makes the validator itself fail with `22P02`, which replaces every other error. Table codes: `RENDER_TABLE_REQUIRED`; binding codes: `RENDER_BINDING_TARGET_REQUIRED`.

Not checked at save: whether the referenced domains, views, file sets, forms, processes or action targets exist. At resolve, a domain without a published runtime fails with `DATA_SOURCE_UNRESOLVED`. A page that displays a view but writes to a domain declares both sources.

## Shared mechanics

- **Mixed key styles, as the platform returns them.** Read records (`filter`, `get_by_slug`, `get`, `list`) are **camelCase**: `id`, `itemType`, `isDeleted`, `version`, `enabled`, `parentItemId` (always `null`), `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`. Write inputs and save rows (`create`, `update`, `soft_delete`) are **snake_case**: `id`, `name`, `slug`, `depth`, `enabled`, `version`, `cfg_data`, `full_path`, `item_type`, `created_at`, `created_by`, `deleted_at`, `is_deleted`, `description`, `modified_at`, `modified_by`, `parent_item_id` (the real stored value). `filter` / `list` args are camelCase (`itemType`, `fullPath`, `pageSize`, `slugContains`); publish/resolve args are snake_case (`app_slug`, `page_slug`). When re-sending a read record, move `cfgData` to `cfg_data`; don't rename anything else.
- **Success envelope** (all but `resolve`): `{ data, meta, status, error: false, message?, pagination? }`.
- **Error envelope:** `{ data: null, meta, status, error: true, message, details?, error_code? }`. Save failures put `{ id, slug, action, item_type }` in `meta`; publish failures put `{ function, checked_at }`. **Branch on `error_code`** and, for validation, on `details[].code`, not on the HTTP status: every save rejection is a 500, even client mistakes.
- **Validation `details[]` entry:** `{ code, path, detail, current?, proposed?, severity, remediation }`. `path` is like `$.cfg_data.actions[<i>].action_type`, with `<i>` 0-based; `proposed` often holds the fix (for example the missing `<page_slug>.view`); `remediation` is `none`, `rename_and_retry`, `resolve_conflict` or `provide_missing_reference`.
- **Request-shape 400s:** `details[]` = `[{ field, message, code }]` with `code` `invalid_type`, `too_small`, `too_big`, `invalid_format`, `invalid_value`.
- **403 authorization denials** carry only `{ "error": "..." }`. Tell the user which permission is missing (Prerequisites).
- **Resolve envelope:** `{ data, meta, result, message, error_code, error_detail, error_message }`; failures have `data` = `{ errors, warnings }` (+ `unresolved`).
- **`filterModel`** (for `list`): an array of items or `{ items, logicOperator?, quickFilterValues?, quickFilterLogicOperator? }`. Item = `{ field, operator, value? }` on a read-record key. Operators: `contains`, `doesNotContain`, `equals`, `doesNotEqual`, `startsWith`, `endsWith`, `isEmpty`, `isNotEmpty`, `is`, `not`, `isAnyOf`, `=`, `!=`, `>`, `>=`, `<`, `<=`, `after`, `before`, `onOrAfter`, `onOrBefore`. Logic `and` (default) or `or`. `quickFilterValues` match across `name`, `slug`, `description`, `fullPath`. The tool JSON-encodes a structured value; an already-encoded string is sent as is.
- **Large integers:** any integer of 16+ digits in returned objects arrives as a string. Key order in returned objects carries no meaning.

## Workflows

### Find a page
1. Slug known → `get_by_slug`. Id known → `get`. Otherwise `list` with `search` (or `slugContains`), or `filter` for exact values.
2. Several matches → show slug, name, `enabled`, `version`, and let the user pick. Never pick for them.

### Create an app page
1. Collect: slug (suggest the `apg-` convention, ≤ 100 chars), display name, description, data sources, actions with their claims, and the layout (`render`) if it is a Form App page. Ask for anything missing, such as form slugs.
2. Build `cfg_data` with `"schema_version": "1.0"`, `identity.page_slug` = slug, and `<slug>.view` in `security.required_claims`.
3. ⚠️ Preview: plain-words summary, then the full `create` call pretty-printed. Wait for yes.
4. `create`. On failure, report it and stop (no auto-retry).
5. Report the saved `id`, `slug`, `version`, `enabled`. Say it is **not live yet**. Offer: "Publish an app page". Stop.

### Update an app page
1. Read it (`get_by_slug` / `get`). Keep `id`, `slug`, `cfgData`.
2. Apply the change to a copy of the whole manifest. Changing the slug is impossible: offer a new page instead.
3. ⚠️ Preview the full `update` call, including the complete `cfg_data`. Wait for yes.
4. `update`. If `meta.action` is `insert`, warn that a new page was created.
5. Report the new `version`. Say resolve still returns the old published copy. Offer: "Publish an app page". Stop.

### Publish an app page
1. Read the saved page (`get_by_slug`) and show it: `id`, `slug`, `version`, `enabled`, and the full `cfgData` as it will go live. If `enabled` is `false`, say publishing still makes it live. If the slug is over 100 characters, stop: it cannot be published.
2. ⚠️ Preview: "Publish version N of `<slug>`; this replaces any earlier published copy and cannot be unpublished", then the `publish` (or `publish_in_app`) call pretty-printed. Wait for a separate yes, even if the user asked to "create and publish" earlier.
3. Call it once.
4. Verify: the returned `data.version` must equal the version you showed. Report `pub_id`, `version`, `page_slug`. If they differ, say a save happened in between.
5. Offer `resolve` to check what a user gets (needs a published app slug from the user).

### Check what a user sees (resolve)
1. Ask for the app slug. `resolve` with `app_slug` and `page_slug`.
2. Report page access, each `claims` entry, which `actions` are enabled, and `data_access` per source. Remind the user it is advisory.
3. On `PAGE_NOT_FOUND`, offer "Publish an app page"; on `PAGE_ACCESS_DENIED`, list the page's required claims.

### Disable an app page (soft_delete)
1. Read it to get the `id`. Show slug, `version`, `enabled`.
2. ⚠️ Preview the `soft_delete` call (normally just `id`), stating it is not deleted, not unpublished, and still resolves. Wait for yes.
3. Call it once. Report `enabled: false` and the new `version`.

### Re-enable an app page
Run "Update an app page" with `data.enabled: true` and the complete current `cfg_data`. It is a normal ⚠️ update.

### Fix a failed save
1. List each `details[]` entry: `code`, `path`, `detail`, and `proposed` when present.
2. Propose concrete edits (for example add `<page_slug>.view`, send `"1.0"` as a string, swap `domain` / `source_slug`).
3. Resend only after a new ⚠️ preview and a new yes.

## User phrasing → call

| User says | Call |
|---|---|
| "show me the order intake page" | `get_by_slug` `{ "slug": "apg-order-intake" }` |
| "which pages do we have", "find pages about orders" | `list` `{ "search": "order" }` |
| "list the enabled pages" | `filter` `{ "itemType": "app_page", "enabled": true }` |
| "make a new page for …" | Create an app page workflow → ⚠️ `create` |
| "add an action / data source / claim to the page" | Update workflow → ⚠️ `update` with full `cfg_data` |
| "make it a table with add and edit forms" | ⚠️ `update`: `render.page_kind` `table_form` + `render.table` |
| "push it live", "publish the page", "go live" | Publish workflow → ⚠️ `publish` `{ "page_slug": … }` |
| "publish it in the sales-desk app" | ⚠️ `publish_in_app` `{ "app_slug": "sales-desk", "page_slug": … }` (app slug unused) |
| "is it live?", "what can I do on this page?" | `resolve` (evaluated only for the signed-in identity; it cannot check another user) |
| "delete / remove / hide the page" | ⚠️ `soft_delete`; explain it only disables |
| "undelete / restore the page" | ⚠️ `update` with `enabled: true` |
| "unpublish it", "delete it for good" | No operation exists; say so |

## Pitfalls

- **Keep slugs ≤ 100 characters.** A 101–128-character slug saves but cannot be read by slug, published or resolved (path segments over 100 match no route, 404 non-standard body).
- **Slugs are globally unique across all config item types**, and immutable; `identity.page_slug` can never change either.
- **`update` to an unknown id creates a page.** Always take the id from a read.
- **`update` replaces `cfg_data` wholesale.** Sending only the changed section deletes the rest (and usually fails validation).
- **`soft_delete` re-validates the stored manifest**: a page saved under older rules cannot be disabled until a corrected `data.cfg_data` is sent.
- **Publish does not validate.** It publishes whatever was saved, even a disabled page. A Form App's own publish (outside this skill) also publishes every page in its `pages[]`, so a page's published copy can change without `publish`.
- **Reads show the saved definition**, never publish status. Use `resolve` for the published copy.
- **`page` is one-based on `filter`, zero-based on `list`.**
- **Status codes are unreliable signals**: save rejections are 500; publish `REQUIRED` is 400 but `PAGE_NOT_FOUND` is 500; resolve `REQUIRED` is 500. Use `error_code`.
- **Messages described, not quoted** (`23505`, `23502`, `22P02`, raw platform texts) may name internals: match on `error_code`, and don't promise exact wording.
- **Claims are evaluated without a tenant** in the path app's scope; tenant-scoped direct role assignments do not count.
- **Doc vs tool layer:** the REST doc takes `sortModel` / `filterModel` as JSON-encoded strings; the tool also accepts structured values and encodes them. The tool exposes no header fields. Operation names (`get_by_slug`, `soft_delete`, `publish_in_app`, …) exist only in the tool; the doc names endpoints.
- **Not documented** (don't assume): whether the tool flags failures as MCP `isError`; how the server sets tenant and app context; whether `parentItemId` is ever non-null or its filter can match; `filter` with `limit` `0` or negative; the exact text of the over-100-character 404; the time-zone offset in save timestamps and `meta.checked_at`.
