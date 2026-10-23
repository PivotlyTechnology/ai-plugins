---
name: manage-app
description: Find, read, list, create, update, disable (soft-delete), publish and resolve Pivotly apps through the Pivotly MCP tool config-item_app. An app is a config item of item_type app that holds the shell of an application (identity, built runtime package, claims, shell data sources and actions, and its page list). Use it whenever someone talks about a Pivotly app, a native, extended or form app, or an app manifest, even without naming Pivotly, e.g. make a new app for the support team, add an Orders page to app-sales-hub, give the app an upload action, point the app at the v2 build, publish the sales hub, is the app live yet, what do I see in the app, turn off that app, why did saving my app fail, APP_NOT_FOUND on resolve, APP_SLUG_MISMATCH, DATA_SOURCE_UNRESOLVED.
category: core
---

```skill
category: core
```

# Manage Pivotly apps (`config-item_app`)

`§` numbers cite the App REST API reference (doc_revision 2026-10-06). That document is internal and is **not shipped** with this skill. Everything needed to use the tool is in this file.

## Safety / confirmation policy

- **Never run `create`, `update`, `soft_delete` or `publish` without the user's explicit yes to that exact call.** Reads (`filter`, `get_by_slug`, `get`, `list`, `resolve`) need no confirmation.
- **One confirmation covers one call.** Every ⚠️ step renders the Review card with `show_widget` and waits; Markdown only when that tool is unavailable or the call fails.
- **One stage, one gate.** Saving (`create` / `update`) never publishes. Publishing is a separate stage with its own card, shown after the saved result is on screen. "Create and publish X" or "fix it and publish" said in one breath is still two gates: save, report the saved version, then offer publish.
- **Never advance a stage unasked.** After a save, report and *offer* publish. After a publish, report and *offer* a resolve check.
- **Resolve gaps before the card.** If a slug, page, package path or app type is unknown, ask first. The card shows the final payload, never a `<placeholder>`.
- **Verify, don't assume.** After `publish`, report `data.version` and `data.pages_published` from the result; a 200 is the publish record, not proof that a given user can see the app (that is `resolve`).
- Changes requested on a card → rebuild the card and ask again.

## Review card

Every ⚠️ step shows this card and waits for the reply. Never call the tool before it.

**Render procedure (required, in this order):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]`, platform `desktop` unless the client is mobile (silently).
3. Call `show_widget` with the HTML card below and a specific `title` such as `review_create_app_sales_hub` or `review_publish_app_sales_hub`.
4. End the turn. Don't restate the card in prose (one line at most). Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback. Never put `<details>` or HTML in the fallback.

**Card content per operation**

| Operation | Title · subtitle | Summary rows ("Setting" \| "Value") | Warning line |
|---|---|---|---|
| `create` | `identity.name` · "New app · {identity.description}" | Slug, Type, Package, one row per page, per data source, per action, Claims | — |
| `update` | `identity.name` · "Update app · version {stored} → {stored+1}" | Only what changes (before → after), then "Everything else unchanged" | "Replaces the whole saved definition" when `cfg_data` sections are dropped |
| `publish` | `identity.name` · "Publish app · saved version {version}" | Slug, Type, Saved version, Pages, Pages also published (form only) | Form app: "Also publishes every listed app page; all-or-nothing". Always: "Replaces the live version; the previous one is not kept" |
| `soft_delete` | `identity.name` · "Disable app" | Slug, Current version, Enabled → Disabled | "Stays published: users who open it keep getting it (resolve still serves it)" |

Buttons: "Create app ↗", "Update app ↗", "Publish app ↗", "Disable app ↗", plus "Request changes ↗". Icon for every app card: `ti-apps`.

**Plain words** (visible summary and All settings only; Markdown preview and JSON keep exact names)

| Source value | Say |
|---|---|
| `app_type: native` | Native · served by Pivotly, no own backend |
| `app_type: extended` | Extended · has its own backend |
| `app_type: form` | Form App · shared form runtime, no package |
| `runtime_package` | Built package · {file_storage_location_slug} / {path}{entry_file} |
| `show_in_menu: true` / `false` | in menu / hidden from menu |
| `display_order: 10` | order 10 |
| `source_type: domain` / `view` / `file_set` | Domain records / Data view / File set |
| `action_type`, `required_claim` | shown unchanged ("file_upload · needs file.write") |
| `security.claims` | "{n} claims" (list them in All settings) |
| `system` missing, `null` or `""` | System core (applied at publish) |
| `enabled: false` | Disabled |

**HTML card** (the `widget_code` for `show_widget`; theme colors only through CSS variables, font weights 400/500 only; one header pair, then one summary row pair per setting). Keep the `<style>` block and the closing `<script>` exactly as written; fill only the `{…}` parts:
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
    <i class="ti ti-apps" style="font-size:20px;margin-top:2px;color:var(--text-secondary)" aria-hidden="true"></i>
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
    <button onclick="sendPrompt('Yes, {operation} {target}')">{Verb} app ↗</button>
    <button onclick="sendPrompt('I want to change something in {target}')">Request changes ↗</button>
  </div>
</div>
<details class="rc-panel"><summary>All settings</summary>
  {repeat per group: Identity, Package, Security, Data sources, Actions, Pages, Item}
  <p class="rc-group">{Group}</p>
  <div class="rc-kv"><span class="k">{Label}</span><span>{plain value, or <code>exact_id</code>}</span>{…one label/value pair per setting}</div>
</details>
<details class="rc-panel"><summary>Markdown preview</summary>
  {one table per list: pages (page_slug, path, label, show_in_menu, display_order), runtime_services.data, runtime_services.actions, security.claims:}
  <table class="rc-md"><thead><tr><th>{exact key}</th>{…}</tr></thead><tbody><tr><td><code>{exact value}</code></td>{… "—" when unset}</tr></tbody></table>
  {then the remaining scalar keys:}
  <table class="rc-md"><thead><tr><th>app key</th><th>value</th></tr></thead><tbody><tr><td><code>{exact.key.path}</code></td><td><code>{exact value}</code></td></tr></tbody></table>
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
Example (create): `ti-apps` · "Sales Hub" · "New app · Pipeline and account workspace for the sales team."; rows Slug → `app-sales-hub`, Type → "Native · served by Pivotly, no own backend", Package → "Built package · file-store-default / apps/app-sales-hub/v1/index.html", Page · Home → "/home · in menu · order 10", Data view → `dvw-sales-counts`, Action · upload_document → "file_upload · needs file.write", Claims → "3 claims"; buttons "Create app ↗" / "Request changes ↗".

**Markdown fallback (only when the render procedure can't run):**
> **{Target display name}**
> {What happens} · {description}
>
> | Setting | Value |
> |---|---|
> | {Setting label} | **{Plain value}** |
>
> {notable settings} · {warning, if any}
>
> Reply **yes** to {verb} the app, or **show settings** / **show markdown** / **show JSON** to see more.

On request: settings as a two-column Markdown table (Setting | Value), markdown as Markdown tables with exact names in backticks, JSON in a fenced ` ```json ` block.

## Mental model

- An **app** is a governed, versioned config item (`item_type = "app"`, globally unique `slug`) describing an application's **shell**. Its `cfg_data` is a manifest of eight sections: `schema_version`, `app_type`, `system`, `identity`, `runtime_package`, `security`, `runtime_services`, `pages`.
- **App types:** `native` (served by Pivotly, no dedicated backend), `extended` (dedicated backend), `form` (Form App on the shared form runtime; no package of its own).
- **Pages** are separate `app_page` config items referenced by `page_slug`; they are managed with `config-item_app-page`, not here.
- **Lifecycle (doc terms):** **author** (create, read, list, update, soft-delete) → **publish** (copy the latest saved definition into the app's one **published record**) → **resolve** (the published manifest projected for the calling user).
- **Resolve serves only the published record.** Saved changes are invisible until the next publish; a never-published app resolves to 404 `APP_NOT_FOUND`.
- **Soft-delete only disables**: `enabled` becomes `false`, the item stays readable and publishable, and its published record is untouched, so resolve keeps serving it. There is no unpublish, hard delete or undelete.
- Identity: `id` (uuid, from any read or save) for `get` / `update` / `soft_delete`; `slug` for `get_by_slug`; `app_slug` (= the slug) for `publish` / `resolve`.

## Prerequisites

- The Pivotly MCP connection must be connected and authorized. The tool takes no header inputs: the REST layer's `Authorization: Bearer <JWT>`, `X-Tenant-Id` and `X-App-Slug` are not tool arguments. **Not documented in the tool listing:** whether or how the tool sends `X-Tenant-Id` / `X-App-Slug`.
- The caller's roles must grant the verb on object type `app`: `list` (filter, list), `view` (get, get_by_slug), `create`, `change` (update), `delete` (soft_delete), `publish`, `resolve` (§3). Resolve also requires the claim `app.access` in the app's context.
- Never send secrets or tokens in `args`.

## Tool `config-item_app`

The client sees it under exactly this name. Input: `{ operation, args }`; `args` omitted = `{}`. `args` accepts only the keys below (unknown keys are rejected by the tool's schema). **Side effects (no annotations in the listing; classified from the doc):** `filter`, `get_by_slug`, `get`, `list`, `resolve` are read-only; ⚠️ `create`, `update`, `soft_delete` modify the saved app; ⚠️ `publish` changes what users get (live). Confirm every ⚠️ call with the Review card.

| Input | Type | Required | Default | Notes |
|---|---|---|---|---|
| `operation` | string enum | yes | — | `filter` \| `get_by_slug` \| `get` \| `list` \| `create` \| `update` \| `soft_delete` \| `publish` \| `resolve` |
| `args` | object | no | `{}` | The operation's API fields (below) |

**`args` properties** (exact schema spellings; filter fields are camelCase, `data` fields snake_case, as in the doc):

| `args.` | Type | Used by | Notes |
|---|---|---|---|
| `itemType` | string const `"app"` | filter | REQUIRED for filter |
| `id` | string | get, update, soft_delete (REQUIRED); filter | uuid; a non-uuid fails with 500 |
| `slug` | string | get_by_slug (REQUIRED); filter | exact, case-sensitive |
| `name`, `description`, `fullPath` | string | filter | exact-match; `name` is the item name, not `cfg_data.identity.name` |
| `version`, `depth` | number | filter | whole number; anything else fails (500) |
| `enabled`, `isDeleted` | boolean \| string | filter | `true`/`false`/`"1"`/`"0"`; any other value counts as false; `isDeleted` is always false for apps |
| `createdBy`, `modifiedBy`, `parentItemId` | string | filter | full uuid or the query fails (500) |
| `page` | number | filter (≥ 1, one-based, default 1); list (≥ 0, zero-based, default 0) | |
| `limit` | number | filter | ≤ 100, default 25; `0` returns `[]`, negative fails (500) |
| `fetchType` | `list` \| `paginated` | list | `list` = every row; `page` / `pageSize` validated then ignored |
| `pageSize` | number | list | 1–100, default 25 |
| `slugContains` | string | list | case-insensitive substring on `slug` |
| `search` | string | list | case-insensitive substring on `name` or `slug` |
| `sortModel` | any | list | `[{ field, sort: asc \| desc }]`, structured or already JSON-encoded; invalid → silently ignored (default `createdAt` desc) |
| `filterModel` | any | list | array of `{ field, operator, value? }` or `{ items, logicOperator?, quickFilterValues?, quickFilterLogicOperator? }`; invalid → silently ignored |
| `parameters` | object `{ id? }` | create, update, soft_delete | create: `id` FORBIDDEN; update: `id` must equal `args.id`; soft_delete: ignored |
| `data` | object | create, update (REQUIRED); soft_delete (optional) | the item, below |
| `app_slug` | string | publish, resolve (REQUIRED) | exact, case-sensitive |

**`args.data`**

| `data.` | Type | create | update | Notes |
|---|---|---|---|---|
| `slug` | string, 1–255 | REQUIRED | REQUIRED, the STORED slug | Effective: 1–128 chars matching `^[a-z][a-z0-9_-]{0,127}$`, equal to `cfg_data.identity.app_slug`, unused by any config item of any type. Immutable. Convention `app-` |
| `item_type` | string | REQUIRED `"app"` | REQUIRED `"app"` | anything else → 400 |
| `cfg_data` | object | REQUIRED | REQUIRED, complete | replaced wholesale on update (and on soft_delete when sent) |
| `name` | string ≤ 255 | optional (→ slug) | optional (kept); blank fails `23502` | `null` rejected |
| `description` | string ≤ 1000 \| null | optional (→ `null`) | optional (kept); blank → `null` | |
| `full_path` | string ≤ 500 | optional (→ slug) | optional (kept); blank fails `23502` | `null` rejected |
| `parent_item_id` | uuid string | optional | optional (kept) | `null` rejected, so it can't be cleared; existence not checked |
| `enabled` | boolean \| null | optional (`null` → `true`) | optional (kept); `null` fails `23502` | soft_delete forces `false` |
| `version` | integer > 0 | ignored | ignored | never send; no optimistic lock |
| `id` | string | FORBIDDEN | optional, must equal `args.id` | |

### `cfg_data` rules (checked at save; all violations reported at once)

Send exactly these top-level keys; any other key fails `INVALID` (e.g. `shell`, `theme`, `source`, `build_command`, `publish`).

| Section | Rule |
|---|---|
| `schema_version` | REQUIRED, the JSON **string** `"1.0"` (number `1.0` arrives as `1` and fails `VALUE`) |
| `app_type` | REQUIRED: `native` \| `extended` \| `form` (case-sensitive) → else `INVALID_APP_TYPE` |
| `system` | optional; matches `^[a-z][a-z0-9_-]{0,127}$` → else `INVALID_SYSTEM`; missing / `null` / `""` stored as sent, publish and resolve use `core` |
| `identity` | REQUIRED `{ app_slug, name, description }`, all non-empty; `app_slug` = `data.slug` (`APP_SLUG_MISMATCH`) and matches the slug pattern (`VALUE`) |
| `runtime_package` | REQUIRED unless `app_type` is `form`: exactly `package_type`, `file_storage_location_slug`, `path`, `entry_file`, each non-empty; no other key (`INVALID_RUNTIME_PACKAGE`). Points at the **built** package only. For `form`, optional and not checked |
| `security` | REQUIRED `{ claims: [] }`; each claim a two-segment string matching `^[a-z0-9][a-z0-9_-]*\.[a-z0-9][a-z0-9_-]*$` (`INVALID_CLAIM_FORMAT`). Prefer `<page_slug>.view` over a generic `page.view` |
| `runtime_services.data[]` | REQUIRED array (may be empty) of `{ source_type: domain \| view \| file_set, domain }` (domain sources) or `{ source_type, source_slug }` (view / file_set); no other key (`INVALID_DATA_SOURCE_SHAPE`); no duplicate source (`DUPLICATE_DATA_SOURCE`) |
| `runtime_services.actions[]` | REQUIRED array (may be empty) of exactly `{ action_key, action_type, slug, required_claim }`, all non-empty; `action_type` one of `pe_action`, `workflow`, `prompt`, `script`, `record_insert`, `record_update`, `record_delete`, `file_upload`, `file_download`, `route`; `required_claim` two-segment; `action_key` unique (`DUPLICATE_ACTION_KEY`). Never `placement`, `disabled_reason`, `api_endpoint`, `execute`, `enabled`, `domain` (`INVALID_ACTION_SHAPE`). Record actions on a domain still use `slug` |
| `pages[]` | REQUIRED array (may be empty) of `{ page_slug, path, label, show_in_menu (boolean), display_order (integer) }`; `page_slug` and `path` unique (`DUPLICATE_PAGE_SLUG`, `DUPLICATE_PAGE_PATH`). Never `required_claims`, `claims`, `allowed_roles`, `visible`, `source_ref`, `component`, `layout`, `tabs`, `actions` (`INVALID_PAGE_SHAPE`) |

Save does **not** check that pages, data sources, the storage location or claims exist.

### Results (tool listing: "the raw API response"; no output schema — shapes below are from the doc)

| Operation | Success | Fields that matter |
|---|---|---|
| `filter` | 200 `{ data: [read record], meta: {} }`, unpaginated, no order | `id`, `slug`, `version`, `enabled` |
| `get_by_slug` / `get` | 200 `{ data: read record }` | `id`, `version`, `enabled`, `cfgData` (the full saved manifest) |
| `list` | 200 `{ data: [read record], pagination: { page, page_size, total_records } }` | as above, plus `total_records` |
| `create` | **201** `{ data: save row, meta: { action: "insert", id, slug, version, item_type }, message: "success" }` | `data.id`, `data.version` (1) |
| `update` | 200, same shape; `meta.action` `"update"` (or `"insert"` if the id was unknown) | `meta.action`, `data.version` |
| `soft_delete` | 200, same shape; `data.enabled` `false` | `data.version`, `data.enabled` |
| `publish` | 200 `{ data: { pub_id, app_slug, system, version, pages_published }, message: "App published" }` | `version` (the published item version), `pages_published` |
| `resolve` | 200 **raw platform envelope** `{ result: "success", message: "App resolved", error_code: null, data: { app, runtime_config, claims, data_access, actions } }` | `data.app.pages[].visible`, `data.claims`, `data.actions[].enabled`, `data.data_access` |

- **Read record** (reads; camelCase): `id`, `itemType`, `isDeleted`, `version`, `enabled`, `parentItemId` (always `null`), `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`.
- **Save row** (writes; snake_case): `id`, `item_type`, `is_deleted`, `deleted_at`, `version`, `enabled`, `parent_item_id`, `name`, `description`, `slug`, `full_path`, `depth`, `cfg_data`, `created_at`, `created_by`, `modified_at`, `modified_by`.
- Reads return the **saved** definition, including disabled apps. What users get is the published one (`resolve`).
- **Not documented in the tool listing:** how the tool marks a non-2xx response to the client (for example as an `isError` result). Read the result's `error` / `status` / `error_code` (standard envelope), `result` / `error_code` (resolve), or a lone `error` string (403) before chaining.

### Errors → next action

Platform rejections are **HTTP 500** even when they are client mistakes; branch on `error_code` and `details[].code`, not the status (§11).

| Signal | Meaning | Next action |
|---|---|---|
| 400 with `details[{ field, message, code }]` | request shape (missing `data.slug` / `item_type` / `cfg_data`, length, uuid format, `page`/`pageSize` out of range) | fix the named field, re-card if it is a write |
| 400 `Item type mismatch…` / `ID should not be provided for creation…` / `ID mismatch between URL and body.` | wrong `item_type`, id on create, id mismatch | fix and retry after a new card |
| 403 `{ "error": "Authorization failed…" }` | caller's roles lack the verb | stop; tell the user which permission is missing |
| 404 `app with slug "<slug>" not found` / `Config item not found` | no such app | check the slug or id with `list` |
| 500 `error_code` `INVALID`, `message` `Validation failed` | `details[]` lists **every** violation `{ path, code, detail, remediation, current?, proposed? }` | explain each in plain words, fix all at once, new card |
| 500 `22023` `Slug "<slug>" already exists with item_type…` / `23505` | slug taken (another type / another app) | pick another slug; for `23505` the existing app's id is in the message — offer update instead |
| 500 `22023` `Slug mismatch for id…` | update/soft_delete sent a slug ≠ stored | resend the stored slug (slugs are immutable) |
| 500 `23502` | blank `name` / `full_path` or `enabled: null` on update | send a value or omit the field |
| 500 `APP_NOT_FOUND` (publish) | no saved app with that slug | check the slug; create first |
| 500 `23514` `page publish failed for "<page_slug>"…` (publish, form) | a listed app page is missing; **nothing was published** | create/fix that app page with `config-item_app-page`, then a new publish card |
| 404 `APP_NOT_FOUND` (resolve) | never published, or unknown slug | offer the publish workflow |
| 403 `APP_ACCESS_DENIED` (resolve, raw envelope) | caller lacks `app.access` | stop; a role or claim grant is needed |
| 500 `DATA_SOURCE_UNRESOLVED` (resolve) | a `domain` source's domain is not published; see `data.unresolved[]` (`SOURCE_NOT_RESOLVED`) | publish that domain (`config-item_domain`) or remove the source via update + publish |
| 500 `EMPTY_RESPONSE` / `MALFORMED_RESPONSE`, other platform codes | platform failure | report `message` (and `meta.traceId` if present); ask before retrying |

**Validation codes in plain words:** `REQUIRED` missing section/field · `VALUE` wrong value (e.g. `schema_version` not `"1.0"`, bad slug pattern) · `APP_SLUG_MISMATCH` `identity.app_slug` ≠ slug (`proposed` = the right value) · `INVALID_APP_TYPE` · `INVALID_SYSTEM` · `INVALID_RUNTIME_PACKAGE` missing package field or extra key (`proposed` = the key to remove) · `INVALID_CLAIM_FORMAT` not `<object>.<action>` · `INVALID_DATA_SOURCE_SHAPE` (use `domain` for domain sources, `source_slug` for view/file_set) · `DUPLICATE_DATA_SOURCE` · `INVALID_ACTION_SHAPE` · `DUPLICATE_ACTION_KEY` · `INVALID_PAGE_SHAPE` · `DUPLICATE_PAGE_SLUG` · `DUPLICATE_PAGE_PATH` · `INVALID` at `$.cfg_data.<key>` unknown section.

### Examples

```json
{ "operation": "get_by_slug", "args": { "slug": "app-sales-hub" } }
{ "operation": "list", "args": { "search": "sales", "pageSize": 25, "sortModel": [{ "field": "name", "sort": "asc" }] } }
{ "operation": "filter", "args": { "itemType": "app", "enabled": true, "limit": 50 } }
{ "operation": "publish", "args": { "app_slug": "app-sales-hub" } }
{ "operation": "resolve", "args": { "app_slug": "app-sales-hub" } }
{ "operation": "soft_delete", "args": { "id": "3f1c2d4e-5a6b-4c7d-8e9f-0a1b2c3d4e5f" } }
```

`create` (a native app; for `update` send the same shape plus `"id"` at `args` level, with the stored slug):
```json
{ "operation": "create", "args": { "data": {
  "slug": "app-sales-hub", "item_type": "app", "name": "Sales Hub",
  "description": "Pipeline and account workspace for the sales team.",
  "cfg_data": {
    "schema_version": "1.0", "app_type": "native", "system": "core",
    "identity": { "app_slug": "app-sales-hub", "name": "Sales Hub", "description": "Pipeline and account workspace for the sales team." },
    "runtime_package": { "package_type": "react_vite", "file_storage_location_slug": "file-store-default", "path": "apps/app-sales-hub/v1/", "entry_file": "index.html" },
    "security": { "claims": ["app.access", "apg-sales-home.view", "file.write"] },
    "runtime_services": {
      "data": [{ "source_type": "view", "source_slug": "dvw-sales-counts" }],
      "actions": [{ "action_key": "upload_document", "action_type": "file_upload", "slug": "sales-documents", "required_claim": "file.write" }]
    },
    "pages": [{ "page_slug": "apg-sales-home", "path": "/home", "label": "Home", "show_in_menu": true, "display_order": 10 }]
  } } } }
```
A minimal `form` app `cfg_data` omits `runtime_package` and may have empty `claims`, `data` and `actions`, e.g. pages `[{ "page_slug": "apg-intake-start", "path": "/start", "label": "Start", "show_in_menu": true, "display_order": 10 }]`. A domain source is `{ "source_type": "domain", "domain": "crm_opportunity" }`; a file set is `{ "source_type": "file_set", "source_slug": "sales-documents" }`.

## Shared mechanics

- **Mixed case styles are the API's own:** filter/list arguments and read records are camelCase (`itemType`, `fullPath`, `cfgData`); `data`, save rows, `cfg_data` contents, publish and resolve are snake_case (`item_type`, `full_path`, `app_slug`). Copy each as shown.
- **Two pagination models:** `filter` uses one-based `page` + `limit`, exact-match columns, no sort; `list` uses zero-based `page` + `pageSize`, substring search, `sortModel`, `filterModel`.
- **`filterModel` operators:** `contains`, `doesNotContain`, `startsWith`, `endsWith`, `equals`, `is`, `=`, `doesNotEqual`, `not`, `!=`, `>`, `>=`, `<`, `<=`, `after`, `onOrAfter`, `before`, `onOrBefore`, `isEmpty`, `isNotEmpty`, `isAnyOf`; `logicOperator` `and` (default) \| `or`. Fields are the read-record keys. On `enabled` use the JSON boolean `true` (every other value compares as false). `quickFilterValues` match `name`, `slug`, `description`, `fullPath`.
- **Pattern characters** in `slugContains`, `search` and text operators: `%` any run, `_` any one character, `\` escapes. Escape them to match literally (`\_`).
- Integers of 16+ digits inside returned JSON arrive as strings.
- **Publish copies** (§6.9): `app_type` (`native` if missing), `system` (`core` if missing), `identity.name` / `.description` (fallback: item `name` / `description`), `runtime_package` (`{}` if missing), `security`, `runtime_services`, `pages`, and the item `version`. It does not re-validate and ignores `enabled`. `pub_id` stays the same across republishes; the previous published content is not kept.
- **Resolve evaluates for the calling user only**, in the app's context and without a tenant: `claims` (claim → true/false), `actions` (`{ action_key, enabled }`, enabled = caller holds `required_claim`), `data_access` (per source; `view` entries are a constant `read: true`; `file_set` booleans come from `file.read`, `file.write`, `file.delete`, `file.purge`, `file.download`, `file.upload`), and each page with `visible` (false until an app page with that `page_slug` is published, or when the caller lacks one of that page's required claims). The menu shows a page only when `show_in_menu` and `visible` are both true. There is no argument to resolve as another user.

## Workflows

**Find or read an app** (no confirmation)
1. Unknown slug → `list` with `search` (or `slugContains`). Exact columns → `filter` with `itemType: "app"`.
2. `get_by_slug` (or `get` by `id`) for the full saved `cfgData`. Say it is the **saved** version; for what users get, run `resolve`.

**Create an app**
1. Gather: slug (suggest `app-` + kebab name), `app_type`, `identity.name` / `.description`, package location (unless `form`), pages, data sources, actions, claims. Ask for anything missing; don't invent page slugs or package paths.
2. Check against the `cfg_data` rules (slug = `identity.app_slug`, `schema_version` `"1.0"`, required arrays present).
3. ⚠️ `create` → Review card (render, then wait).
4. Report `data.id`, `data.version`, and that it is saved but not live (resolve answers 404 until published). **Offer:** Publish an app. Stop.

**Update an app**
1. `get_by_slug` → take `id`, stored `slug`, and the full `cfgData`.
2. Apply the change to a copy of the **complete** `cfgData` (anything left out is deleted). Keep `slug` and `identity.app_slug` unchanged.
3. ⚠️ `update` with `args.id`, `data.slug` (stored), `data.item_type` `"app"`, `data.cfg_data` (complete) → Review card showing only what changes (render, then wait).
4. Check `meta.action` is `"update"` (`"insert"` means the id was wrong and a new app was created — tell the user). Report the new `version`; say users won't see it until publish. **Offer:** Publish an app. Stop.

**Publish an app**
1. `get_by_slug` → show the saved `version`, `app_type`, pages. For a `form` app, list the `page_slug`s that will also be published; for `native` / `extended`, note app pages must be published separately (`config-item_app-page`) to be visible.
2. ⚠️ `publish` with `app_slug` → Review card from the saved result (render, then wait).
3. Report `data.version` and `data.pages_published`. **Offer:** check with `resolve`. On `23514`, nothing changed: name the failing page.

**Check what the app looks like for me** (no confirmation)
1. `resolve` with `app_slug`. Report pages with `visible`, `claims` that are false, actions with `enabled: false`, and `data_access`. Explain that results are for the calling user only.
2. 404 → never published (offer publish). 403 `APP_ACCESS_DENIED` → missing `app.access`. 500 `DATA_SOURCE_UNRESOLVED` → name the unpublished domain(s).

**Disable an app**
1. `get_by_slug` → `id`, `version`.
2. ⚠️ `soft_delete` with `args.id` (no `data` needed) → Review card with the warning that it stays published (render, then wait).
3. Report `enabled: false` and new `version`. Re-enable later with an update that sends `enabled: true`.

**Fix a failed save**
1. Read `error_code` and every `details[]` entry; explain each by `path` and `code` in plain words; use `proposed` when given.
2. Fix all at once, then ⚠️ a fresh card for the retried write.

## User phrasing → call

| User says | Call |
|---|---|
| "what apps do we have", "find the sales app" | `list` with `search` |
| "show app-sales-hub", "what pages does it have" | `get_by_slug` `{ slug }` → `cfgData.pages` |
| "only enabled apps" | `filter` `{ itemType: "app", enabled: true }` |
| "make a new app for X" | Create workflow → `create` |
| "add an Orders page", "give it an upload action", "point it at the v2 build" | Update workflow (edit `pages` / `runtime_services.actions` / `runtime_package.path`) |
| "rename the app" (display) | update `cfg_data.identity.name` (published name) and optionally `data.name`; the slug cannot change |
| "publish it", "make it live", "push the changes" | Publish workflow → `publish` `{ app_slug }` |
| "is it live", "what will I see", "why is a page hidden" | `resolve` `{ app_slug }` |
| "turn off / delete that app" | Disable workflow → `soft_delete` (explain it stays published) |
| "turn it back on" | update with `data.enabled: true` |
| "why did saving fail" | read `details[]` → Fix a failed save |

## Pitfalls

- **Update is a full resubmission**: `slug`, `item_type` and the complete `cfg_data` every time; omitted `cfg_data` keys are deleted. An unknown `id` **creates** a new app (200, `meta.action: "insert"`).
- **No concurrency control**: `version` is ignored; last write wins. Read right before updating.
- **Saving ≠ live**: resolve shows the published record only. After every save, users still get the old version until publish.
- **Soft-delete does not hide the app**: it stays published and resolvable; consumers must check `enabled`. Soft-delete re-validates the stored `cfg_data`, so an app saved under older rules can fail to disable until a corrected `data.cfg_data` is sent.
- **Form app publish cascades** to every listed app page, all-or-nothing (`23514`). Non-form apps never publish their pages.
- **Publish doesn't re-validate or check references**; a `domain` source whose domain isn't published only fails at resolve (`DATA_SOURCE_UNRESOLVED`).
- **`identity.name` is what users see** after publish; `data.name` is only the config item's name (and the `filter` `name` match).
- Slug: request layer accepts up to 255 chars, but more than 128 fails at save (`VALUE`).
- `schema_version` must be the string `"1.0"`; `display_order` must be an integer (`10.0` arrives as `10` and passes; `"10"` fails).
- `parent_item_id` can't be cleared (`null` rejected). On update, `description` `""` becomes `null`.
- `sortModel` / `filterModel` that don't fit the shape are silently ignored, so an unexpected full list means the filter was dropped.
- Resolve degrades silently: if claim or action evaluation fails it can still succeed with `claims: {}` or partial `actions`.
- Platform timestamps (save rows, `checked_at`) carry an offset that depends on the platform session time zone.
- Not determinable from the doc: what happens with an empty `app_slug` on publish (400 `REQUIRED`) vs resolve (500 `REQUIRED`). Always send a non-empty slug.
- Layering: the tool accepts `sortModel` / `filterModel` structured or as JSON strings and encodes them; the REST layer takes JSON-encoded strings. Spellings are the same in both.
