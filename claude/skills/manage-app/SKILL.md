---
name: manage-app
description: "Find, read, list, create, update, disable (soft-delete), publish and resolve Pivotly apps (the shell of an application: identity, built runtime package, claims, shell data sources and actions, and its pages, stored as an app config item) through the Pivotly MCP tool config-item_app. Use it whenever someone mentions a Pivotly app, a native, extended or form app, or an app manifest, even without naming Pivotly, e.g. create an app for the sales team, add a page to the sales hub app, add a shell action or data source, change where the built package lives, publish the app, is my app live, why does resolve say APP_NOT_FOUND, what can this user see in the app, disable that app, why did my app save fail, APP_SLUG_MISMATCH, INVALID_RUNTIME_PACKAGE."
category: core
---

```skill
category: core
```

# Pivotly apps (`config-item_app`)

`§` numbers cite the internal Pivotly app REST API reference (doc_revision 2026-10-06). That doc is **not shipped** with this skill; everything needed to act is in this file.

## Safety / confirmation policy

- **Use only the MCP tool `config-item_app`.** Never call the Pivotly REST API directly (no curl, fetch or other HTTP client), even when the tool fails. REST paths below only explain what each operation does.
- **No secrets anywhere.** Never ask for, print or pass tokens, hosts, base URLs, tenant ids, keys or headers, in `args` or in replies. Authentication and tenant/app context are the MCP connection's job; the tool has no argument for them.
- **Confirm every write, one call per confirmation.** `create`, `update`, `soft_delete` and `publish` each need their own explicit yes, given after the user has seen the exact payload. A yes covers that one call, never a chain.
- **One stage, one gate. Never advance a stage unasked.** Saving (`create` / `update`) and going live (`publish`) are separate stages. "Create X" ends at create: report the saved result and *offer* to publish. Even "create and publish X" said in one breath is two gates: save, show the saved result, then ask separately for the publish.
- **Never guess an id or a slug for a write.** Take `id` and `slug` / `app_slug` from a read result (`get_by_slug`, `get`, `filter`, `list`) or from the user verbatim. An `update` sent to a wrong id **creates a new app** (§8.6).
- **Never retry a failed write automatically.** Report the failure (`message`, `error_code`, `details[]`), propose a fix, and ask again with the corrected payload.
- **Reads** (`filter`, `get_by_slug`, `get`, `list`, `resolve`) need no confirmation.

**How a confirmation preview looks** (every ⚠️ step follows this):

1. Resolve gaps first. If a required value is unknown (a slug, a storage location, a page path), ask for it *before* the preview. A preview never contains a `<placeholder>`; the payload shown is the payload sent.
2. One or two plain sentences above the block: the operation, the target app (slug and id), what changes, and anything permanent or visible (for example "this replaces the stored cfg_data", "this makes version 3 live", "this also publishes 2 app pages").
3. The exact `operation` and `args` in a fenced ` ```json ` block, 2-space indent, one key per line, one array element per line. Never inline JSON in a sentence, never collapse it to one line, never trim it: a save shows the full `data` including the complete `cfg_data`. Key names and order stay exactly as sent.
4. When a call writes several records (a `form` app's publish also publishes its app pages), state the count and list each one.
5. Ask one question: proceed with this payload, yes or no. Do not offer replies that both answer a question and approve the write.

## Mental model

- An **app** is a config item (`item_type` = `"app"`, globally unique `slug`) describing the **shell** of an application: identity, where its built front-end package is stored, its claims, shell-level data sources and actions, and the pages it is composed of. Its `cfg_data` is a manifest of eight sections (see "cfg_data rules").
- Three `app_type` values: `native` (served by Pivotly, uses Pivotly runtime APIs, no dedicated backend), `extended` (has a dedicated backend), `form` (a Form App on the shared form runtime: no package of its own, `runtime_package` optional and not checked).
- Pages are separate `app_page` config items referenced by `page_slug`; this tool does not create or edit them.
- **Lifecycle (doc terms):**
  1. **Author** (§8): `create`, `update`, `soft_delete`, plus reads. Saving runs the app validator but does not check that referenced pages, data sources, storage location or claims exist.
  2. **Publish** (§9.1): copies the latest saved definition into the app's **published record** (one per slug, replaced on every publish). A `form` app's publish also publishes every app page it lists.
  3. **Resolve** (§10.1): returns the **published** manifest projected for the calling user (claims `true`/`false`, data-access entries, actions with `enabled`, pages with `visible`). Saved changes are invisible to resolve until the next publish.
- Identity: `id` (uuid) addresses `get`, `update`, `soft_delete`; `slug` addresses `get_by_slug`; `app_slug` (the same value) addresses `publish` and `resolve`.

## Prerequisites

- The Pivotly MCP connection is enabled and authorized for the user. Nothing else is configured by the skill.
- The user's roles must grant the action verb on object type `app`: `list` (filter, list), `view` (get, get_by_slug), `create`, `change` (update), `delete` (soft_delete), `publish`, `resolve`. A denial is a 403 with a body of a single `error` string.
- Resolve additionally needs the claim `app.access` for that app (403 `APP_ACCESS_DENIED`).
- The tool's listing has no output schema and no side-effect annotations. Result shapes below come from the reference doc ("Results are the raw API response"); side effects are classified from the doc.

## Calling the tool

`config-item_app` takes `{ "operation": <enum>, "args": { ... } }`. `operation` is required: `filter` | `get_by_slug` | `get` | `list` | `create` | `update` | `soft_delete` | `publish` | `resolve`. Read examples below are one-line call shapes; write payloads are always previewed pretty-printed. `args` defaults to `{}`, accepts **only** the keys below (no extra keys), and the schema has no per-operation `required` list: requiredness per operation is given in each section.

| `args` key | Type | Used by |
|---|---|---|
| `itemType` | string, const `"app"` | filter (required) |
| `id` | string | get / update / soft_delete (required, uuid); filter (exact match) |
| `slug` | string | get_by_slug (required, exact, case-sensitive); filter (exact match) |
| `name`, `description`, `fullPath` | string | filter (exact match; `name` is the item name, not `cfg_data.identity.name`) |
| `version`, `depth` | number | filter (whole number) |
| `enabled`, `isDeleted` | boolean or string | filter |
| `createdBy`, `modifiedBy`, `parentItemId` | string | filter (full uuid) |
| `page` | number | filter (≥ 1, default 1); list (≥ 0, default 0) |
| `limit` | number | filter (≤ 100, default 25) |
| `fetchType` | `list` \| `paginated` | list (default `paginated`) |
| `pageSize` | number | list (1–100, default 25) |
| `slugContains`, `search` | string | list |
| `sortModel`, `filterModel` | untyped: structured value or a JSON-encoded string | list |
| `parameters` | object `{ id? }` | create (`id` forbidden) / update (`id` must equal `args.id`) / soft_delete (`id` ignored) |
| `data` | object (below) | create / update (required); soft_delete (optional) |
| `app_slug` | string | publish / resolve (required, exact, case-sensitive) |

`args.data` keys (snake_case; other keys are accepted by the schema but dropped by the API):

| `data` key | Type | create | update | soft_delete |
|---|---|---|---|---|
| `slug` | string, 1–255 (effective 1–128, `^[a-z][a-z0-9_-]{0,127}$`) | required; equal to `cfg_data.identity.app_slug`; globally unused | required; the **stored** slug | optional; must equal the stored slug |
| `item_type` | string | required, exactly `"app"` | required, exactly `"app"` | ignored (forced `app`) |
| `cfg_data` | object | required, complete manifest | required, complete manifest (replaces the stored one) | optional; replaces the stored one; omitted → stored one re-saved and re-validated |
| `name` | string ≤ 255, not null | absent or `""` → the slug | omitted keeps; blank fails `23502` | omitted keeps; blank fails `23502` |
| `description` | string ≤ 1000 or null | stored as sent | `null` / blank → `null` | `null` / blank → `null` |
| `full_path` | string ≤ 500, not null | absent or `""` → the slug | omitted keeps; blank fails `23502` | omitted keeps; blank fails `23502` |
| `parent_item_id` | uuid string; null rejected | optional | optional (cannot be cleared) | optional |
| `enabled` | boolean or null | absent / null → `true` | boolean only (`null` fails `23502`) | ignored (forced `false`) |
| `version` | positive integer | ignored (always 1) | ignored (stored + 1) | ignored (stored + 1) |
| `id` | string | **forbidden** (400) | optional, must equal `args.id` | ignored |

## filter (§8.1, GET /v3/config-items) — read-only

- **Purpose:** exact-match lookup by one or more columns (AND-combined). One unpaginated page, no guaranteed order. Use it to find an app by exact `slug`, `name` or `enabled`.
- **Inputs:** `itemType: "app"` (always send; missing → 403); any of `id`, `slug`, `name`, `description`, `fullPath`, `version`, `depth`, `enabled`, `isDeleted`, `createdBy`, `modifiedBy`, `parentItemId`; `page` (one-based), `limit` (≤ 100; `0` returns `[]`).
- **Output:** `data` = array of read records (camelCase; see Shared mechanics). Fields that matter: `id`, `slug`, `enabled`, `version`, `cfgData`.
- **Errors:** 403 `itemType` missing / repeated, or verb denied → stop and report. 400 bad numbers (`page` < 1, `limit` > 100) → fix args. 500 `Failed to fetch config items by columns` (non-uuid `id` / `createdBy` / `modifiedBy` / `parentItemId`, non-whole `version` / `depth`, negative `limit`) → fix the value.
- **Example:** `{ "operation": "filter", "args": { "itemType": "app", "enabled": true, "limit": 50 } }`
- Includes disabled apps unless `enabled: true` is sent. Text matches are exact and case-sensitive; use `list` for search.

## get_by_slug (§8.2, GET /v3/config-items/app/by-slug/{slug}) — read-only

- **Purpose:** fetch one app's **saved** definition by slug.
- **Inputs:** `slug` (required, exact, case-sensitive).
- **Output:** `data` = one read record; `message` = `Config item retrieved successfully`. Feeds `update` / `soft_delete` (`id`, `slug`, `cfgData`) and `publish` (`slug`).
- **Errors:** 404 `app with slug "<slug>" not found` (also when the slug belongs to another item type) → tell the user; do not guess alternatives. 400 `Slug is required` → ask for the slug.
- **Example:** `{ "operation": "get_by_slug", "args": { "slug": "app-sales-hub" } }`
- Returns disabled apps too. Shows the saved definition, not what resolve serves.

## get (§8.3, GET /v3/config-items/app/{id}) — read-only

- **Purpose:** fetch one app by id.
- **Inputs:** `id` (required, uuid).
- **Output:** `data` = one read record (no `message`).
- **Errors:** 404 `Config item not found`; 404 `Config item type mismatch: expected app, got <type> not found`; 500 `Failed to fetch config item` (id not a uuid) → ask for the right id or look it up by slug.
- **Example:** `{ "operation": "get", "args": { "id": "3f1c2d4e-5a6b-4c7d-8e9f-0a1b2c3d4e5f" } }`

## list (§8.4, GET /v3/config-items/app) — read-only

- **Purpose:** search, filter, sort and page the apps.
- **Inputs:** `fetchType` (`paginated` default, or `list` = every row), `page` (zero-based, default 0), `pageSize` (1–100, default 25), `slugContains` (case-insensitive substring on `slug`), `search` (case-insensitive substring on `name` or `slug`), `sortModel`, `filterModel` (grammar in Shared mechanics).
- **Output:** `data` = array of read records; `pagination` = `{ page, page_size, total_records }` (`page` / `page_size` are `null` with `fetchType: "list"`).
- **Errors:** 400 bad `fetchType` / `page` / `pageSize` → fix args. 500 `Failed to fetch config items` (a filter value the field cannot accept, non-uuid `parentItemId`, `endsWith` value ending in an unpaired `\`) → fix the filter.
- **Example:** `{ "operation": "list", "args": { "search": "sales", "sortModel": [{ "field": "name", "sort": "asc" }] } }`
- Default order `createdAt` desc. Includes disabled apps unless filtered on `enabled`.

## create (§8.5, POST /v3/config-items/app) — ⚠️ writes, confirm first

- **Purpose:** create a new app (version 1). Does **not** publish; resolve answers 404 `APP_NOT_FOUND` until the first publish.
- **Inputs:** `data.slug`, `data.item_type` (`"app"`), `data.cfg_data` (complete, see cfg_data rules); optional `data.name`, `data.description`, `data.full_path`, `data.parent_item_id`, `data.enabled`. Never send `data.id` or `parameters.id`.
- **Output (201):** `data` = save response row (snake_case); `meta` = `{ action: "insert", id, slug, version, item_type }`; `message` = `success`. Report `id`, `slug`, `version`, `enabled`.
- **Errors:**

| `error_code` / status | Meaning | Next action |
|---|---|---|
| 500 `INVALID`, `message` `Validation failed` | One or more cfg_data rules broken; **all** listed in `details[]` (`path`, `code`, `detail`, `current`, `proposed`) | Show every entry, fix, re-preview, ask again |
| 500 `22023` | Slug used by another item type | Ask for a different slug |
| 500 `23505` | Slug used by another app (message gives that app's id) | Offer to update that app instead, or pick another slug |
| 400 `Item type mismatch: ...` | `item_type` not `app` | Fix |
| 400 `ID should not be provided for creation. Use PATCH for updates.` | `id` sent | Remove it |
| 400 with `details[]` (`invalid_type`, `too_small`, `too_big`, `invalid_format`) | Request shape | Fix the named `field` |

- **Example preview** (also the shape of a complete `native` manifest):

```json
{
  "operation": "create",
  "args": {
    "data": {
      "slug": "app-sales-hub",
      "item_type": "app",
      "name": "Sales Hub",
      "description": "Pipeline and account workspace for the sales team.",
      "cfg_data": {
        "schema_version": "1.0",
        "app_type": "native",
        "system": "core",
        "identity": {
          "app_slug": "app-sales-hub",
          "name": "Sales Hub",
          "description": "Pipeline and account workspace for the sales team."
        },
        "runtime_package": {
          "package_type": "react_vite",
          "file_storage_location_slug": "file-store-default",
          "path": "apps/app-sales-hub/v1/",
          "entry_file": "index.html"
        },
        "security": {
          "claims": [
            "app.access",
            "apg-sales-home.view",
            "file.write"
          ]
        },
        "runtime_services": {
          "data": [
            {
              "source_type": "view",
              "source_slug": "dvw-sales-counts"
            }
          ],
          "actions": [
            {
              "action_key": "upload_document",
              "action_type": "file_upload",
              "slug": "sales-documents",
              "required_claim": "file.write"
            }
          ]
        },
        "pages": [
          {
            "page_slug": "apg-sales-home",
            "path": "/home",
            "label": "Home",
            "show_in_menu": true,
            "display_order": 10
          }
        ]
      }
    }
  }
}
```

A minimal `form` app omits `runtime_package`; `security.claims`, `runtime_services.data` and `runtime_services.actions` may be `[]`.

## update (§8.6, PATCH /v3/config-items/app/{id}) — ⚠️ writes, confirm first

- **Purpose:** replace an app's definition and patch its envelope fields. **A full resubmission**: `cfg_data` is replaced wholesale; any key left out is removed.
- **Inputs:** `args.id` (required, from a read); `data.slug` (the stored slug), `data.item_type` (`"app"`), `data.cfg_data` (the complete manifest, `identity.app_slug` = slug) every time; optional `data.name`, `data.description`, `data.full_path`, `data.parent_item_id`, `data.enabled` (omitted ones keep their stored values). `data.version` is ignored: no optimistic lock, last write wins.
- **Output (200):** save response row; `meta.action` = `"update"`, `version` = stored + 1. **If `meta.action` is `"insert"` and `version` is 1, the id matched nothing and a new app was created** (same HTTP 200): report it plainly and stop.
- **Errors:** 500 `INVALID` (as on create); 500 `22023` `Slug mismatch for id ...` (slug is immutable) or `Item type conflict ...` (id belongs to another type) → re-read and use stored values; 500 `23502` (blank `name` / `full_path`, or `enabled: null`) → fix; 400 `ID mismatch between URL and body.` → align ids; 500 unhandled server error when `args.id` is not a uuid.
- **Example preview:** the create preview's layout with `"id": "3f1c2d4e-5a6b-4c7d-8e9f-0a1b2c3d4e5f"` as the first key of `args` and `"operation": "update"`. `data` carries `slug`, `item_type`, the **complete** `cfg_data` written out in full (never abbreviated, never `{}`), and only the envelope fields being changed.
- The published record is unchanged until the app is published again.

## soft_delete (§8.7, DELETE /v3/config-items/app/{id}) — ⚠️ writes, confirm first

- **Purpose:** **disable** an app. It re-saves the app with `enabled: false` and bumps the version. The item is **not** marked deleted: it still appears in every read, can still be published, and its **published record is not changed, so resolve keeps serving it**. There is no hard delete, no undelete and no unpublish. Re-enable with `update` and `data.enabled: true`.
- **Inputs:** `args.id` (required, from a read). `data` is optional; normally send none. When `data.cfg_data` is omitted the stored definition is re-validated; if it fails (saved under older rules, or a 16+-digit integer re-saved as a string), soft-delete needs a corrected `data.cfg_data` (show it in full at the gate).
- **Output (200):** save response row with `enabled: false`; `meta.action` = `"update"`.
- **Errors:** 404 `Config item not found` / `Config item type mismatch: ...`; 500 `Failed to fetch config item` (id not a uuid); 500 `INVALID` (stored or sent definition fails validation); 500 `22023` slug mismatch; 500 `23502` blank `name` / `full_path`.
- **Example preview:**

```json
{
  "operation": "soft_delete",
  "args": {
    "id": "3f1c2d4e-5a6b-4c7d-8e9f-0a1b2c3d4e5f"
  }
}
```

## publish (§9.1, POST /v3/native-apps/{app_slug}/publish) — ⚠️ stage-crossing: makes the app live

- **Purpose:** copy the **latest saved** definition into the app's published record (replaced in place; the previous published content is not kept). For a `form` app, also publish every distinct non-empty `pages[].page_slug` as an app page, **all-or-nothing**.
- **Not checked:** the definition is not re-validated; `enabled` is ignored (a disabled app publishes); for non-`form` apps referenced pages, data sources, storage location and claims are not checked. Publishing a `native` or `extended` app does **not** publish its app pages.
- **What becomes live:** `app_type` (`native` when missing), `system` (`core` when missing / null / `""`), name and description from `cfg_data.identity` (fallback: the item's `name` / `description`), `runtime_package`, `security`, `runtime_services`, `pages`, and the item `version`.
- **Inputs:** `app_slug` (required, exact; take it from a read). Never send it empty.
- **Output (200):** `data` = `{ pub_id, app_slug, system, version, pages_published }`; `message` = `App published`. `pub_id` stays the same across republishes. `pages_published` is `0` for `native` / `extended`.
- **Errors:** 500 `APP_NOT_FOUND` `No app config found for slug "<slug>".` → re-check the slug with a read; 500 `23514` `page publish failed for "<page_slug>": <reason>` (form app page missing; nothing changed) → report the page slug; 400 `REQUIRED` `app_slug required`; 500 other platform state code → report as is.
- **Example preview:**

```json
{
  "operation": "publish",
  "args": {
    "app_slug": "app-sales-hub"
  }
}
```

## resolve (§10.1, GET /v3/native-apps/{app_slug}/resolve) — read-only

- **Purpose:** what the **calling user** gets from the **published** app. Use it to verify a publish and to answer "what can this user see".
- **Inputs:** `app_slug` (required, exact).
- **Output:** the **raw platform envelope**: `{ result: "success" | "error", message, error_message, error_code, error_detail, meta, data }` (no `status` / `error` fields). On success `data` =
  - `app`: `{ schema_version, app_type, system, identity { app_slug, name, description }, runtime_package, pages[] }`, each page with `visible` added;
  - `runtime_config`: `{ api_base_url, app_slug, runtime_config_key }` (constants);
  - `claims`: claim string → boolean for this user;
  - `data_access`: one entry per shell data source (`domain`: `read`, `create`, `update`, `delete`, `purge`, `read_attributes`, `write_attributes`, `unmask_attributes`; `view`: constant `read: true`, the rest `false` / `[]`; `file_set`: `read`, `create`, `update`, `delete`, `purge`, `download`, `upload` from the user's `file.*` claims);
  - `actions`: `[{ action_key, enabled }]`.
- A page is `visible: false` when no app page with that `page_slug` is published, or the user lacks one of that app page's `required_claims`. The menu shows a page only when `show_in_menu` and `visible` are both `true`.
- **Errors (raw envelope `error_code`):** `APP_NOT_FOUND` (404: never published or unknown slug) → offer to publish; `APP_ACCESS_DENIED` (403: user lacks `app.access`) → a permissions matter, not a publish failure; `DATA_SOURCE_UNRESOLVED` (500: a `domain` source whose domain is not published; `data.unresolved[]` lists them with `SOURCE_NOT_RESOLVED`) → report the domains; `REQUIRED` (empty `app_slug`); `EMPTY_RESPONSE` / `MALFORMED_RESPONSE`. A route-level 403 uses the `{ "error": ... }` body instead.
- **Example:** `{ "operation": "resolve", "args": { "app_slug": "app-sales-hub" } }`
- If claim or action evaluation fails unexpectedly, resolve still succeeds with `claims` = `{}` or a partial `actions` list; say so if you see it. Results depend on the user and are evaluated without a tenant.

## cfg_data rules (validated at save; all violations reported at once in `details[]`)

Exactly these top-level keys; any other key → `INVALID` at `$.cfg_data.<key>` (for example `shell`, `theme`, `source`, `build_command`, `publish`).

| Section | Rule | Codes |
|---|---|---|
| `schema_version` | required; the JSON **string** `"1.0"` (the number `1.0` arrives as `1` and fails) | `REQUIRED`, `VALUE` |
| `app_type` | required; `native` \| `extended` \| `form` (case-sensitive) | `REQUIRED`, `INVALID_APP_TYPE` |
| `system` | optional; when set, `^[a-z][a-z0-9_-]{0,127}$`; stored as sent, `core` applied at publish / resolve | `INVALID_SYSTEM` |
| `identity` | required object: `app_slug` (= the outer `slug`, slug pattern), `name` and `description` non-empty | `REQUIRED`, `VALUE`, `APP_SLUG_MISMATCH` |
| `runtime_package` | required unless `app_type` is `form`: exactly `package_type`, `file_storage_location_slug`, `path`, `entry_file`, each non-empty; points at the **built** package only (no `source_root`, `build_command`, `dev_command`, `dist_path` or any other key) | `INVALID_RUNTIME_PACKAGE` |
| `security` | required object with `claims`: array (may be empty) of two-segment strings `<object>.<action>` matching `^[a-z0-9][a-z0-9_-]*\.[a-z0-9][a-z0-9_-]*$` (e.g. `app.access`, `<page_slug>.view`) | `REQUIRED`, `INVALID_CLAIM_FORMAT` |
| `runtime_services` | required object with `data` and `actions` arrays (may be empty) | `REQUIRED` |
| `runtime_services.data[]` | only `source_type` (`domain` \| `view` \| `file_set`) plus `domain` (domain sources only) or `source_slug` (`view` / `file_set` only); no duplicate identity `<source_type>|<domain, else source_slug, else "">` | `INVALID_DATA_SOURCE_SHAPE`, `DUPLICATE_DATA_SOURCE` |
| `runtime_services.actions[]` | only `action_key` (unique), `action_type` (`pe_action`, `workflow`, `prompt`, `script`, `record_insert`, `record_update`, `record_delete`, `file_upload`, `file_download`, `route`), `slug` (generic target, also for record actions on a domain), `required_claim` (two-segment claim); never `placement`, `disabled_reason`, `api_endpoint`, `execute`, `enabled`, `domain` | `INVALID_ACTION_SHAPE`, `INVALID_CLAIM_FORMAT`, `DUPLICATE_ACTION_KEY` |
| `pages[]` | required array (may be empty); each `{ page_slug, path, label, show_in_menu, display_order }`: non-empty strings, `show_in_menu` a JSON boolean, `display_order` a JSON integer; `page_slug` and `path` unique; never `required_claims`, `claims`, `allowed_roles`, `visible`, `source_ref`, `component`, `layout`, `tabs`, `actions` | `INVALID_PAGE_SHAPE`, `DUPLICATE_PAGE_SLUG`, `DUPLICATE_PAGE_PATH` |

Conventions (not enforced): app slugs start `app-`, app page slugs `apg-`. Use page-specific claims (`<page_slug>.view`) rather than a generic `page.view`. Save checks none of the references (pages, views, file sets, domains, storage location) for existence.

## Shared mechanics

- **Two case styles, by layer; copy each as shown.** Read records (`filter`, `get_by_slug`, `get`, `list`) use camelCase: `id`, `itemType`, `isDeleted`, `version`, `enabled`, `parentItemId` (always `null` here), `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`. Write `data` and save response rows use snake_case: `item_type`, `is_deleted`, `deleted_at`, `parent_item_id`, `full_path`, `cfg_data`, `created_at`, `created_by`, `modified_at`, `modified_by`. Filter `args` are camelCase (`fullPath`, `parentItemId`); write `args.data` is snake_case (`full_path`, `parent_item_id`). To update, take the read record's `cfgData` and send it as `data.cfg_data`. Keys inside `cfg_data` are always snake_case.
- **Standard envelope** (all but resolve): success `{ data, meta, status, error: false, message?, pagination? }`; failure `{ data: null, meta, status, error: true, message, details?, error_code? }`. Save failures carry `meta` = `{ action, id, slug, item_type }`; publish carries `meta` = `{ function, checked_at }` (`function` is opaque).
- **Branch on `error_code`, not status.** Most client mistakes (duplicate or immutable slug, validation failure, unknown app on publish, missing app page, unpublished domain on resolve) come back as **500**. `error_code` values: `INVALID`, `REQUIRED`, `APP_NOT_FOUND`, or a platform state code (`22023`, `23502`, `23505`, `23514`). Validation detail is in `details[].code`.
- **Large integers:** any integer of 16+ digits the platform returns (inside `cfgData` / `cfg_data`, publish or resolve output) arrives as a string. Do not resend such a value unchanged where an integer is required (e.g. `display_order`).
- **list grammar:** `sortModel` = `[{ "field", "sort": "asc" | "desc" }]`. `filterModel` = an array of items or `{ items: [{ field, operator, value? }], logicOperator?: and | or, quickFilterValues?: [string], quickFilterLogicOperator?: and | or }`. Fields: the 19 read-record keys above. Operators: `contains`, `doesNotContain`, `startsWith`, `endsWith`, `equals`, `is`, `=`, `doesNotEqual`, `not`, `!=`, `>`, `>=`, `<`, `<=`, `after`, `onOrAfter`, `before`, `onOrBefore`, `isEmpty`, `isNotEmpty`, `isAnyOf`. A non-conforming `sortModel` / `filterModel` is **silently ignored** (default order / no filter), so check the result looks filtered. On `enabled` / `isDeleted` only the JSON boolean `true` compares as true. In `slugContains`, `search`, the pattern operators and quick-filter terms, `%`, `_` and `\` are pattern characters (escape as `\%`, `\_`, `\\`).
- **Timestamps:** read records are UTC ISO-8601 with milliseconds; save rows and `checked_at` carry a numeric offset that depends on the platform session time zone.

## Workflows

### Find an app
1. Known exact slug → `get_by_slug`. Known id → `get`. Partial name or slug → `list` with `search` (or `slugContains`). Exact column match → `filter` with `itemType: "app"`.
2. Several matches → show `slug`, `name`, `enabled`, `version` and let the user pick. None → say so; never invent a slug.

### Create an app (ends at create)
1. Collect: `slug`, `app_type`, `identity.name`, `identity.description`, the four `runtime_package` fields (unless `form`), claims, shell data sources, shell actions, pages. Ask for anything missing; never invent storage locations, paths or page slugs. `identity.app_slug` = `slug`.
2. Optional check: `get_by_slug` on the slug; 404 means no app has it (another item type may still own it, which surfaces as `22023` at save).
3. ⚠️ Preview the full `create` payload per the policy; wait for yes.
4. Call `create`. On error: show every `details[]` entry, fix, go back to step 3. Never retry unasked.
5. Report `id`, `slug`, `version` (1), `enabled`. Say the app is saved but **not live** (resolve answers `APP_NOT_FOUND` until published). **Offer: Publish an app.** Stop.

### Update an app (ends at update)
1. `get_by_slug` / `get` → take `id`, `slug`, `cfgData`, `version`.
2. Build the new complete `cfg_data` = stored `cfgData` with only the requested change. Keep every other section and key.
3. ⚠️ Preview: plain-words summary of the change (old → new for each changed value), then the full `update` payload. Wait for yes.
4. Call `update`. Check `meta.action` is `"update"` and `version` = old + 1; if `"insert"`, a new app was created: report and stop.
5. Report the new version. Say the change is not live until published. **Offer: Publish an app.** Stop.

### Publish an app (separate gate)
1. Get the exact slug from a read and re-read the saved app (`get_by_slug`) **now**, so the gate shows what is actually saved.
2. ⚠️ Preview: slug, `id`, saved `version`, `app_type`, `identity.name`, page list; whether `enabled` is `false` (publish ignores it); that this replaces the current published version and cannot be undone by an unpublish. For a `form` app, state the count and list every distinct `page_slug` that will also be published (all-or-nothing). Then the `publish` payload. Wait for yes.
3. Call `publish`. Check `data.version` equals the saved version shown; report `pub_id`, `version`, `pages_published`.
4. Verify: call `resolve` and report `result`, `data.app.identity`, and each page's `visible`. `APP_ACCESS_DENIED` or `DATA_SOURCE_UNRESOLVED` here is a resolve problem for this user, not a failed publish; say which. For `native` / `extended` apps, pages stay `visible: false` until their app pages are published separately.

### Disable (soft-delete) or re-enable an app
1. Read the app → `id`, `slug`, `enabled`, `version`.
2. ⚠️ Preview the `soft_delete` payload and say plainly: sets `enabled` to `false`, bumps the version, does **not** unpublish (resolve keeps serving the app) and does not remove it from reads. Wait for yes.
3. Call `soft_delete`; report `enabled: false` and the new version. If the user wants it unreachable at runtime, say this tool has no unpublish.
4. Re-enable = the Update workflow with `data.enabled: true` (still a full resubmission).

### See what a user gets from an app
1. `resolve` with the slug. Summarize claims (`true` / `false`), actions with `enabled`, pages with `visible`, and data access per source.
2. Explain `false` values: a missing claim, an unpublished app page, or (for data) the platform's access rules.

## User phrasing → call

| User says | Call |
|---|---|
| "show me the sales hub app", "what's in app-sales-hub" | `get_by_slug` `{ slug: "app-sales-hub" }` |
| "which apps do we have", "find apps with sales in the name" | `list` `{ search: "sales" }` |
| "which apps are disabled" | `filter` `{ itemType: "app", enabled: false }` |
| "make a new app", "set up a form app for intake" | Create workflow → `create` |
| "add a page / claim / action / data source to the app", "change the package path" | Update workflow → `update` with the complete `cfg_data` |
| "rename the app" | Update workflow: change `cfg_data.identity.name` (what publish uses) and, if asked, `data.name` |
| "turn the app off", "delete the app" | Disable workflow → `soft_delete` (explain it only disables) |
| "turn it back on" | Update workflow with `data.enabled: true` |
| "publish it", "make it live", "push my changes" | Publish workflow → `publish` (separate gate) |
| "is it live?", "did the publish work?" | `resolve` (and compare with the saved `version`) |
| "why can't I see page X", "what can this user do in the app" | `resolve` → `visible`, `claims`, `actions[].enabled` |
| "why did the save fail" | Read `error_code` and every `details[]` entry; map codes via cfg_data rules |

## Pitfalls

- **`update` to an unknown id creates a new app** (200, `meta.action: "insert"`). Always take `id` from a read.
- **`cfg_data` is replaced wholesale** on update and on soft_delete when sent. Start from the stored `cfgData`.
- **Soft-delete is not unpublish.** Resolve keeps serving a disabled app; publish ignores `enabled`. No hard delete exists here.
- **Saved ≠ published.** Reads show the saved definition; resolve shows the published one. Every change needs a publish to be visible.
- **Publish does not validate references.** Missing pages, views, file sets or storage locations surface only at runtime (`visible: false`, or `DATA_SOURCE_UNRESOLVED` for unpublished domains).
- **Item `name` vs `cfg_data.identity.name`:** `filter` `name` matches the item name; publish and resolve use `identity.name`. Same for `description`.
- **Slug:** the schema allows 255 characters but the effective limit is 128 (`^[a-z][a-z0-9_-]{0,127}$`); immutable after create; must equal `identity.app_slug`; unique across all config item types, including disabled ones.
- **Trimming differs:** create stores text untrimmed (`description` `""` stays `""`); update trims and turns blank `description` into `null` and blank `name` / `full_path` into a `23502` failure. `parent_item_id` cannot be cleared.
- **filter** text matches are exact and case-sensitive; a non-uuid `id` / `createdBy` / `modifiedBy` / `parentItemId` is a 500, not a 400. Its `page` is one-based; `list`'s is zero-based.
- **Two 403 shapes on resolve:** the route-level denial (`{ "error": ... }`) and `APP_ACCESS_DENIED` in the raw envelope.
- **`runtime_config.api_base_url`** is the literal `/api/v3` regardless of deployment.
- **Doc vs tool layer:** the REST doc sends `sortModel` / `filterModel` as JSON-encoded query strings; the tool also accepts them as structured values (it encodes them). Operation names (`get_by_slug`, `soft_delete`, ...) exist only in the tool; the doc names endpoints, with the term "soft-delete". No field or code is spelled differently between the two.

**Gaps (not documented; do not assume):**
- No `outputSchema`: result shapes above come from the reference doc, which the tool returns raw. Read the actual result before chaining.
- No `annotations`: side effects are classified from the doc (reads: filter, get_by_slug, get, list, resolve; writes: create, update, soft_delete; go-live: publish).
- Whether a failed call is also flagged `isError` at the MCP layer, and whether the HTTP status is visible, is not documented. Detect failure from the body: `error: true`, or `result: "error"` on resolve, or a lone `error` string (403).
- How the connection supplies tenant and app context (`X-Tenant-Id`, `X-App-Slug`) is not documented; the tool has no argument for it. Never try to add one.
- An empty `app_slug` on publish / resolve has undetermined behaviour; never send it empty.
