---
name: manage-app-page
description: Find, read, list, create, update, disable (soft-delete), publish and resolve Pivotly app pages (config items of item_type app_page, each the manifest of one native-app page with identity, security claims, data sources, actions and an optional Form App render layout) through the Pivotly MCP tool config-item_app-page. Use it whenever someone mentions an app page, a page manifest or a native-app page, even without naming Pivotly, e.g. create a page for order intake, add an action to the orders page, make this page a table with add and edit forms, publish the page, publish it in the sales-desk app, is the page live, what can this user do on the page, why does my page fail to save, disable that page, PAGE_VIEW_CLAIM_REQUIRED, PAGE_NOT_FOUND.
category: core
---

```skill
category: core
```

# Manage Pivotly app pages

Drives the MCP tool `config-item_app-page`. `§` numbers cite the internal app_page API reference (revision 2026-10-06). That document is not shipped with this plugin; everything needed is in this file.

## Safety / confirmation policy

- **Never run a write without the user's explicit yes.** The writes are `create`, `update`, `soft_delete`, `publish` and `publish_in_app`. Every one of them renders the Review card with `show_widget` and waits; Markdown only when that tool is unavailable or fails. One confirmation covers one call, never a chain.
- **One stage, one gate.** Saving (`create` / `update`) never publishes. Publishing is a separate stage with its own card, shown after the saved result is on screen. "Create and publish the page" is two gates: create, report the saved row, then offer publish.
- **Never advance a stage unasked.** "Create X" ends at create. "Update X" ends at update; the live page keeps the old published copy until a publish.
- **Resolve gaps before the card.** If the slug, a claim, a data source or an action target is unknown, ask first. The card shows the exact payload that will be sent, with no `<placeholder>`.
- `filter`, `get_by_slug`, `get`, `list` and `resolve` are read-only: run them without asking.
- Never call the tool with a guessed `id`. `update` to an unknown id **creates a new page** (§8.6); always take `id` from a read.
- Never send tokens or headers; the connection handles authentication.

## Review card

Every ⚠️ step shows this card and waits for the reply. Never call the tool before it.

**Render procedure (required, in this order):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]` (platform `desktop` unless the client is mobile). Don't mention it.
3. Call `show_widget` with the HTML card below and a specific `title` such as `review_create_apg_order_intake` or `review_publish_apg_order_intake`.
4. End the turn. Don't restate the card in prose (one short line at most). Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback. Never put `<details>` or HTML in the fallback.

**What the card shows per operation**

| Operation | Title · subtitle | Summary rows (Setting · Value) | Warning line |
|---|---|---|---|
| `create` | `identity.name` · "New app page · {identity.description}" | Page slug, Who can see it, Data sources, Actions, Layout | none |
| `update` | `identity.name` · "Update app page · version {stored}→{stored+1}" | same rows, marking what changed | "Replaces the whole manifest. The live page is unchanged until you publish." |
| `soft_delete` | name · "Disable app page" | Page slug, id, current version, Enabled → Disabled | "The page stays published and keeps resolving; re-enable with an update." |
| `publish` / `publish_in_app` | name · "Publish · saved version {version}" | Page slug, Saved version, Enabled, Who can see it, Data sources, Actions, Layout (from the **saved** record) | "Replaces the live copy. There is no unpublish." (+ "This page is disabled; publish ignores that." when `enabled` is `false`) |

**Plain words** (visible summary and All settings only; Markdown preview and JSON keep exact names)

| Source value | Say |
|---|---|
| `security.required_claims` | Who can see it (each `<object>.<action>` claim) |
| `source_type: domain` / `view` / `file_set` | Domain / View / File set |
| `page_kind: form` | One form |
| `page_kind: table` | Record list |
| `page_kind: table_form` | Record list with Add / Edit dialogs |
| `form_binding.type: standalone` | Fixed form (`form_slug`) |
| `form_binding.type: pe_selection` | Form chosen by the process stage (`process_slug`) |
| `table.record_id_property` | Row id field |
| `table.add` / `table.edit` with `enabled: true` | Add button / Edit button · form `{form_slug}` |
| `query_mode_enabled: true` | Query mode on |
| `enabled: true` / `false` | Enabled / Disabled |
| `action_type` values | shown unchanged (the API gives no plain meaning) · "needs `{required_claim}`" |

**Icon:** app page → `ti-layout` (Tabler outline). **Summary headers:** "Setting" | "Value".

**HTML card** (the `widget_code`; theme colors only through CSS variables, weights 400/500). Keep the `<style>` block and the closing `<script>` exactly as written; fill only the `{…}` parts:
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
<h2 class="sr-only">Review card for {operation} {page slug}.</h2>
<div style="border:0.5px solid var(--border);border-radius:12px;padding:1rem 1.25rem">
  <div style="display:flex;gap:12px;align-items:flex-start">
    <i class="ti ti-layout" style="font-size:20px;margin-top:2px;color:var(--text-secondary)" aria-hidden="true"></i>
    <div>
      <p style="margin:0;font-weight:500">{identity.name}</p>
      <p style="margin:0;font-size:13px;color:var(--text-secondary)">{What happens} · {description}</p>
    </div>
  </div>
  <div style="border-top:0.5px solid var(--border);margin:14px 0 12px"></div>
  <div style="display:grid;grid-template-columns:1fr 1fr;row-gap:8px;font-size:13px">
    <span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">Setting</span><span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">Value</span>
    <span style="color:var(--text-secondary)">{Setting label}</span><span style="font-weight:500">{plain value}</span>
  </div>
  <p style="font-size:13px;color:var(--text-secondary);margin:14px 0 0">{notable settings, joined with ·}</p>
  {only when the table above lists a warning:}
  <p style="font-size:13px;color:var(--text-warning);margin:6px 0 0">{warning, one line}</p>
  <div style="display:flex;gap:8px;margin-top:14px">
    <button onclick="sendPrompt('Yes, {operation} {page slug}')">{Create / Update / Disable / Publish} app page ↗</button>
    <button onclick="sendPrompt('I want to change something in {page slug}')">Request changes ↗</button>
  </div>
</div>
<details class="rc-panel"><summary>All settings</summary>
  {repeat per group: Identity, Item, Access, Data sources, Actions, Layout}
  <p class="rc-group">{Group}</p>
  <div class="rc-kv"><span class="k">{Label}</span><span>{plain value, or <code>exact_id</code>}</span>{…one pair per value}</div>
</details>
<details class="rc-panel"><summary>Markdown preview</summary>
  {one table for data[] (source_type | domain | source_slug), one for actions[] (action_key | action_type | slug | required_claim), "—" when unset; then:}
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
Example (create): `ti-layout` · "Order intake" · "New app page · Capture new sales orders"; rows Page slug → `apg-order-intake`, Who can see it → `apg-order-intake.view`, Data sources → "Domain sales_order · View dvw-open-orders", Actions → "submit_order · record_insert · needs sales_order.create", Layout → "One form · fixed form frm-order-intake"; settings line "Enabled · not live until published"; buttons "Create app page ↗" and "Request changes ↗". *All settings* and the three panels together hold every value in `args`.

**Markdown fallback (only when the render procedure can't run):**
> **{identity.name}**
> {What happens} · {description}
>
> | Setting | Value |
> |---|---|
> | {Setting label} | **{plain value}** |
>
> {notable settings} · {warning, if any}
>
> Reply **yes** to {create / update / disable / publish} the app page, or **show settings** / **show markdown** / **show JSON** to see more.

On request: settings as a Setting | Value table, markdown as Markdown tables with exact names in backticks, JSON in a fenced ` ```json ` block.

## Mental model

- An **app page** is a governed, versioned config item (`item_type` `app_page`) that is the manifest of one page of a native app, identified by a globally unique `slug` that never changes.
- Its `cfg_data` declares **identity** (`page_slug` = the slug, name, description), **security** (claims needed to see the page, always including `<page_slug>.view`), page-level **data** sources and **actions**, and an optional Form App **render** layout.
- Lifecycle (§1): **Author** (create / read / list / update / soft-delete; saving runs the validator) → **Publish** (copies the latest saved definition into the page's published copy) → **Resolve** (for the calling user, the published page with claims, data access and action availability).
- Reads show the **saved** definition only; resolve shows the **published** copy. Edits are invisible to resolve until the next publish.
- Soft-delete only sets `enabled` to `false`. The page stays readable, publishable and resolvable. There is no hard delete, undelete or unpublish.
- An app page is a UI permission-resolution surface, **not a security boundary**. Resolve output is advisory and grants nothing.

## Prerequisites

- The Pivotly MCP connector is connected and signed in. The skill never handles tokens.
- Permissions are object type + action verb (§3): `list`, `view`, `create`, `change`, `delete` on `app_page`; `publish` and `resolve` on `app`. A denial is a 403 whose body is only `{ "error": "..." }`.
- Resolve needs the **app** to be published as well (`APP_NOT_FOUND` otherwise). Publishing the app is outside this skill (see the manage-app skill).
- **Gaps in the tool listing (marked, not guessed):**
  - No `outputSchema`. The listing says results are the raw API response, so the shapes below come from the API reference. Read the result before chaining.
  - No `annotations`. Side effects below are classified from the API reference.
  - The tool takes no header inputs. How it sets `X-Tenant-Id` / `X-App-Slug` (the authorization context, §3) is not documented, including whether `publish_in_app`'s `app_slug` is used as `X-App-Slug`.
  - Whether a failed HTTP call is also flagged as an MCP `isError` result is not documented. Always inspect `error`, `status`, `error_code` (or `result` on resolve) in the returned body.

## Tool `config-item_app-page`

Call shape: `{ "operation": <op>, "args": { … } }`. `operation` is required; `args` omitted = `{}`; `args` rejects unknown keys.

| `operation` | API (§) | Side effects |
|---|---|---|
| `filter` | GET /v3/config-items (§8.1) | read-only |
| `get_by_slug` | GET …/app_page/by-slug/{slug} (§8.2) | read-only |
| `get` | GET …/app_page/{id} (§8.3) | read-only |
| `list` | GET …/app_page (§8.4) | read-only |
| `create` | POST …/app_page (§8.5) | ⚠️ creates version 1; does not publish |
| `update` | PATCH …/app_page/{id} (§8.6) | ⚠️ replaces `cfg_data`, version +1; unknown id creates a page |
| `soft_delete` | DELETE …/app_page/{id} (§8.7) | ⚠️ `enabled` → `false`, version +1; stays published |
| `publish_in_app` | POST /v3/native-apps/{app_slug}/pages/{page_slug}/publish (§9.1) | ⚠️ creates or replaces the published copy |
| `publish` | POST /v3/native-apps/pages/{page_slug}/publish (§9.2) | ⚠️ same as `publish_in_app` |
| `resolve` | GET /v3/native-apps/{app_slug}/pages/{page_slug}/resolve (§10.1) | read-only |

**`args` properties** (exactly the schema; all optional at schema level, "REQUIRED" means required by that operation):

| Name | Type | Used by | Notes |
|---|---|---|---|
| `itemType` | string, const `app_page` | filter | REQUIRED for filter |
| `id` | string | get, update, soft_delete (REQUIRED); filter | uuid; non-uuid → 500; > 100 chars → 404 |
| `slug` | string | get_by_slug (REQUIRED); filter | exact, case-sensitive, ≤ 100 chars |
| `name`, `description`, `fullPath` | string | filter | exact-match |
| `version`, `depth` | number | filter | whole number |
| `enabled`, `isDeleted` | boolean \| string | filter | `true`/`false`/`"1"`/`"0"`; `isDeleted` always false for app pages |
| `createdBy`, `modifiedBy` | string | filter | full uuid, else 500 |
| `parentItemId` | string | filter | may never match (read field is always `null`) |
| `page` | number | filter (≥ 1, default 1); list (≥ 0, default 0) | one-based on filter, zero-based on list |
| `limit` | number | filter | ≤ 100, default 25 |
| `fetchType` | string enum `list` \| `paginated` | list | default `paginated`; `list` returns every row |
| `pageSize` | number | list | 1–100, default 25 |
| `slugContains` | string | list | case-insensitive substring on slug; `%` `_` are wildcards |
| `search` | string | list | substring on name or slug |
| `sortModel` | untyped | list | `[{ field, sort: asc \| desc }]`, structured or JSON string; invalid → ignored; default `createdAt` desc |
| `filterModel` | untyped | list | see Shared mechanics; invalid → ignored |
| `parameters` | object `{ id? }` | create (`id` FORBIDDEN), update (`id` = path id), soft_delete (ignored) | |
| `data` | object | create, update (REQUIRED); soft_delete (optional) | keys `slug`, `item_type`, `cfg_data`, `name`, `description`, `full_path`, `parent_item_id`, `enabled`, `version` (ignored), `id` |
| `app_slug` | string | publish_in_app, resolve (REQUIRED) | ≤ 100 chars |
| `page_slug` | string | publish_in_app, publish, resolve (REQUIRED) | exact, case-sensitive, ≤ 100 chars |

### filter (§8.1)
- Purpose: exact-match lookup by columns, AND-combined. Needs `itemType: "app_page"`. No sorting, no guaranteed order, includes disabled pages.
- Output: `data` = array of read records (see Shared mechanics); `[]` on no match; no `pagination`.
- Errors: 403 when `itemType` is missing; 400 on bad `page`/`limit`/`version`/`depth`; 500 `Failed to fetch config items by columns` on a non-uuid `id`/`createdBy`/`modifiedBy`.
- Example: `{ "operation": "filter", "args": { "itemType": "app_page", "enabled": true, "limit": 50 } }`

### get_by_slug (§8.2)
- Purpose: fetch one page by slug, the usual first read. Returns disabled pages too.
- Output: `data` = one read record; `message` `Config item retrieved successfully`. Keep `data.id`, `data.version`, `data.enabled`, `data.cfgData`.
- Errors: 404 `app_page with slug "<slug>" not found` → check spelling, then `list` with `search`.
- Example: `{ "operation": "get_by_slug", "args": { "slug": "apg-order-intake" } }`

### get (§8.3)
- Purpose: fetch one page by id.
- Output: as get_by_slug, without `message`.
- Errors: 404 `Config item not found`; 404 `Config item type mismatch: expected app_page, got <type> not found`; 500 `Failed to fetch config item` (id not a uuid).
- Example: `{ "operation": "get", "args": { "id": "9a4c2e71-3b5d-4f68-8e1a-6c2d7b9f0e35" } }`

### list (§8.4)
- Purpose: search, filter, sort and page app pages. Includes disabled pages unless filtered on `enabled`.
- Output: `data` = array of read records; `pagination` = `{ page, page_size, total_records }` (`page`/`page_size` `null` with `fetchType: "list"`).
- Errors: 400 on bad `fetchType`/`page`/`pageSize`; 500 `Failed to fetch config items` on a filter value the field cannot accept.
- Example: `{ "operation": "list", "args": { "search": "order", "pageSize": 25, "sortModel": [{ "field": "name", "sort": "asc" }] } }`

### create (§8.5) ⚠️
- Purpose: create a new app page (version 1). **Confirm first → Review card.** Does not publish; resolve answers `PAGE_NOT_FOUND` until published.
- Inputs: `data.slug` (REQUIRED, = `cfg_data.identity.page_slug`, globally unused, keep ≤ 100 chars; convention `apg-`), `data.item_type` (REQUIRED, `"app_page"`), `data.cfg_data` (REQUIRED, complete manifest). Optional: `name` (default the slug), `description`, `full_path` (default the slug), `parent_item_id` (uuid), `enabled` (default `true`). Never send `data.id` or `parameters.id`.
- Output: 201; `data` = save row (snake_case) with `id`, `version` 1, `cfg_data`; `meta` = `{ id, slug, action: "insert", version, item_type }`. Keep `data.id`.
- Errors: 500 `INVALID` `Validation failed` + `details[]` (fix every entry, see Manifest); 500 `22023` slug used by another item type (pick another slug); 500 `23505` slug used by another app page (message gives its id; offer to update that page instead); 500 `22P02` unreadable `add`/`edit` `enabled` (send a JSON boolean); 400 `ID should not be provided for creation. Use PATCH for updates.`
- Example: `{ "operation": "create", "args": { "data": { "slug": "apg-order-intake", "item_type": "app_page", "name": "Order intake", "cfg_data": { "schema_version": "1.0", "identity": { "page_slug": "apg-order-intake", "name": "Order intake", "description": "Capture new sales orders" }, "security": { "required_claims": ["apg-order-intake.view"] }, "data": [], "actions": [] } } } }`

### update (§8.6) ⚠️
- Purpose: replace the manifest and patch envelope fields. **Confirm first → Review card.** Full resubmission: send `id`, the **stored** `slug`, `item_type`, and the **complete** `cfg_data` every time; any section left out is removed. No optimistic lock (last write wins; `data.version` ignored). Published copy unchanged until the next publish.
- Inputs: `id` (REQUIRED, from a read), `data.slug` (stored slug), `data.item_type`, `data.cfg_data`. Optional `name`, `description`, `full_path`, `parent_item_id`, `enabled` (each omitted keeps its value; `name`/`full_path` must not be blank; `enabled` must not be `null`), `data.id` / `parameters.id` (must equal `id`).
- Output: 200; save row with `version` = stored + 1; `meta.action` `"update"`. If `meta.action` is `"insert"` with `version` 1, the id was unknown and a **new page was created**: tell the user.
- Errors: 500 `22023` `Slug mismatch for id …` (slug is immutable); 500 `22023` `Item type conflict …` (id belongs to another type); 500 `23502` blank `name`/`full_path` or `enabled: null`; 500 `INVALID` / `22P02` as on create; 400 `ID mismatch between URL and body.`; 500 `Internal server error` on a non-uuid `id`.
- Example: `{ "operation": "update", "args": { "id": "9a4c2e71-3b5d-4f68-8e1a-6c2d7b9f0e35", "data": { "slug": "apg-order-intake", "item_type": "app_page", "cfg_data": { …complete… } } } }`

### soft_delete (§8.7) ⚠️
- Purpose: disable a page. **Confirm first → Review card**, with the warning that it stays published and keeps resolving. Re-enable with `update` and `data.enabled: true` (also ⚠️).
- Inputs: `id` (REQUIRED). `data` optional; a sent `data.cfg_data` replaces the manifest; omitted, the stored manifest is re-validated against current rules, so a page saved under older rules fails until a corrected `data.cfg_data` is sent. `enabled`, `item_type`, `id` are overwritten.
- Output: save row with `enabled` `false`, `version` + 1, `is_deleted` `false`.
- Errors: 404 `Config item not found` / type mismatch; 500 `INVALID` (stored manifest no longer valid; show `details[]`, offer a corrected manifest); 500 `22023` slug mismatch; 500 `23502`.
- Example: `{ "operation": "soft_delete", "args": { "id": "9a4c2e71-3b5d-4f68-8e1a-6c2d7b9f0e35" } }`

### publish (§9.2) and publish_in_app (§9.1) ⚠️
- Purpose: copy the latest **saved** definition into the page's published copy so resolve returns it. **Confirm first → Review card built from a fresh read of the saved page**, never from an earlier payload. The two operations behave identically; `publish_in_app`'s `app_slug` is not used by publish (≤ 100 chars, still required). Use `publish_in_app` when the user names the app, otherwise `publish`.
- Behaviour: no re-validation, `enabled` not checked (disabled pages publish), referenced domains/views/forms not checked. `identity.name`/`description` fall back to the item `name`/`description` when empty. Republishing keeps the same `pub_id`. Publishing a Form App (outside this skill) also republishes every page in its `pages[]`.
- Inputs: `page_slug` (REQUIRED); `app_slug` (REQUIRED for `publish_in_app`).
- Output: `data` = `{ pub_id, version, page_slug }`; `message` `App page published`. Verify `data.version` equals the saved `version` and `data.page_slug` the slug before reporting it live.
- Errors: 500 `PAGE_NOT_FOUND` `No app_page config found for slug "<page_slug>".` (not saved, or slug typo); 400 `REQUIRED` (empty `page_slug`); 403 lacks `publish` on `app`; 500 with a platform state code (report, ask before retrying).
- Example: `{ "operation": "publish_in_app", "args": { "app_slug": "sales-desk", "page_slug": "apg-order-intake" } }`

### resolve (§10.1)
- Purpose: for the **calling** user, the published page with claims evaluated, data access per source, and which actions are enabled. Read-only, advisory. It cannot answer for another user.
- Inputs: `app_slug` (a published app; claims are evaluated in its scope, without a tenant), `page_slug` (a published page).
- Output (platform envelope, no `status`/`error`; HTTP status is the signal): `data.page` (published copy: `data`, `render`, `actions`, `visible` always true, `identity`, `security`, `schema_version` `"1.0"`); `data.claims` (`{ "<claim>": true|false }` incl. `app.access`); `data.actions` (`[{ enabled, action_key }]`); `data.data_access` (per source: `read`, `create`, `update`, `delete`, `purge`; domains add `read_attributes`, `write_attributes`, `unmask_attributes`; file sets add `upload`, `download`; `system`, default `core`).
- Reading it: `view` entries are fixed (`read: true`, rest `false`, not evaluated per user). `file_set` entries are the user's general `file.*` permissions in the app, not per file set. Domain rights may lag up to 15 minutes. `claims` `{}` or a short `actions` list on a 200 means evaluation failed silently.
- Errors → next action: 404 `APP_NOT_FOUND` (app not published, see manage-app); 404 `PAGE_NOT_FOUND` (page never published, offer Publish); 403 `PAGE_ACCESS_DENIED` (caller lacks `app.access` or a page claim); 500 `DATA_SOURCE_UNRESOLVED` (list `data.unresolved[]`; `SOURCE_NOT_RESOLVED` = domain without a published runtime); 500 `REQUIRED` (empty slug); 500 `EMPTY_RESPONSE` / `MALFORMED_RESPONSE` or a platform state code (report, ask before retrying).
- Example: `{ "operation": "resolve", "args": { "app_slug": "sales-desk", "page_slug": "apg-order-intake" } }`

## Manifest (`cfg_data`) rules (§6)

Checked at save (`create`, `update`, `soft_delete`); every violation comes back together as 500 `Validation failed`, `error_code` `INVALID`, `details[] = { code, path, detail, current?, proposed?, severity, remediation }`. Publish does not re-check. Check these before showing the card.

| Part | Rule | Code on failure |
|---|---|---|
| top level | only `schema_version`, `identity`, `security`, `data`, `actions`, `render` | `INVALID` |
| `schema_version` | the **string** `"1.0"` (a number `1.0` arrives as `1` and fails) | `REQUIRED`, `VALUE` |
| `identity.page_slug` | matches `^[a-z][a-z0-9_-]{0,127}$` and equals the item `slug` exactly | `REQUIRED`, `VALUE`, `PAGE_SLUG_MISMATCH` |
| `identity.name`, `identity.description` | non-empty | `REQUIRED` |
| `security.required_claims` | array of JSON strings matching `^[a-z0-9][a-z0-9_-]*\.[a-z0-9][a-z0-9_-]*$`; never `page.view` | `INVALID_REQUIRED_CLAIM` |
| (claims collection) | must include `<page_slug>.view`; extra claims allowed | `PAGE_VIEW_CLAIM_REQUIRED` |
| `data[]` (may be empty) | `{ source_type: domain \| view \| file_set, domain }` for domain, `{ source_type, source_slug }` for view / file_set; no other keys | `INVALID_DATA_SOURCE_SHAPE` |
| (data collection) | no two entries with the same `<source_type>\|<value>` | `DUPLICATE_DATA_SOURCE` |
| `actions[]` (may be empty) | exactly `action_key`, `action_type`, `slug`, `required_claim`, all non-empty; `action_type` one of `pe_action`, `workflow`, `prompt`, `script`, `record_insert`, `record_update`, `record_delete`, `file_upload`, `file_download`, `route`; never `placement`, `disabled_reason`, `api_endpoint`, `execute`, `enabled`, `domain` | `INVALID_ACTION_SHAPE` |
| `actions[].required_claim` | claim pattern (`page.view` allowed here; need not be in `security`) | `INVALID_REQUIRED_CLAIM` |
| (actions collection) | `action_key` unique (case-sensitive) | `DUPLICATE_ACTION_KEY` |
| `render` (optional) | an object (not `null`) with only `page_kind`, `form_binding`, `table`, `query_mode_enabled` | `INVALID_RENDER_SHAPE` |
| `render.page_kind` | `form`, `table` or `table_form` | `INVALID_RENDER_SHAPE` |
| `render.form_binding` | object, required for every page kind; `type` `standalone` or `pe_selection` | `INVALID_RENDER_SHAPE` |
| binding target (`form` / `table_form`) | `standalone` → valid `form_slug`, no `process_slug` key; `pe_selection` → valid `process_slug`, no `form_slug` key | `RENDER_BINDING_TARGET_REQUIRED` |
| `render.table` | required for `table` / `table_form` with `data_source` (valid source) and `record_id_property`; must be absent for `form` | `RENDER_TABLE_REQUIRED` |
| `table.add` / `table.edit` | with a `standalone` binding, `enabled: true` needs a `form_slug`; send `enabled` as a JSON boolean (an unreadable value gives `22P02`, which hides every other error) | `RENDER_TABLE_REQUIRED`, `22P02` |
| `render.query_mode_enabled` | boolean or `null` (checked on `form` + `standalone` only) | `INVALID_RENDER_SHAPE` |

A page that displays a view but writes to a domain declares both sources. Save does not check that referenced domains, views, file sets, forms, processes or action targets exist; resolve fails later on a domain without a published runtime.

## Shared mechanics

- **Mixed key styles, reproduced as the API uses them.** Read records (filter, get_by_slug, get, list) are camelCase: `id`, `itemType`, `isDeleted`, `version`, `enabled`, `parentItemId` (always `null`), `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`. Write inputs and save rows are snake_case: `cfg_data`, `full_path`, `item_type`, `parent_item_id`, `is_deleted`, `created_at`, `modified_at`. When updating from a read, send `cfgData` back as `cfg_data` and `fullPath` as `full_path`. Filter args are camelCase; publish/resolve args are `app_slug` / `page_slug`.
- **Success envelope** (all but resolve): `{ data, meta, status, error: false, message?, pagination? }`. Save `meta` = `{ id, slug, action, version, item_type }`.
- **Error envelope**: `{ data: null, meta, status, error: true, message, details?, error_code? }`. Branch on `error_code` and `details[].code`, not on HTTP status: every platform save rejection is a 500, even client mistakes. 400 request-shape `details[]` = `{ field, message, code }` (`invalid_type`, `too_small`, `too_big`, `invalid_format`, `invalid_value`).
- **403 denials** carry only `{ "error": "Authorization failed. You don't have access to perform this action." }`: stop and name the missing verb.
- **filterModel** (list): an array of items or `{ items: [{ field, operator, value? }], logicOperator?: and | or, quickFilterValues?: [..], quickFilterLogicOperator? }`. Operators: `contains`, `doesNotContain`, `equals`, `doesNotEqual`, `startsWith`, `endsWith`, `isEmpty`, `isNotEmpty`, `is`, `not`, `isAnyOf`, `=`, `!=`, `>`, `>=`, `<`, `<=`, `after`, `before`, `onOrAfter`, `onOrBefore`. Fields are the read-record keys. Invalid models are silently ignored, so check results look filtered.
- Integers of 16+ digits in returned objects arrive as strings. Key order in returned objects carries no meaning.
- 500 `Internal server error` and the generic authorization-check failure are opaque: report and ask before retrying.

## Workflows

### Find or inspect a page (read-only)
1. Known slug → `get_by_slug`. Vague name → `list` with `search` (or `slugContains`), then `get_by_slug`.
2. Summarize: name, slug, `version`, `enabled`, claims, data sources, actions, layout. Say this is the saved definition; "is it live?" needs resolve (needs an app slug).

### Create an app page
1. Collect: slug (suggest `apg-<words>`, ≤ 100 chars), name, description, extra claims, data sources, actions (each with `action_type`, `slug`, `required_claim`), layout (`page_kind`, binding, table). Ask for anything missing.
2. Optionally `get_by_slug` to confirm the slug is free (404 = free).
3. Build `cfg_data`: `schema_version` `"1.0"`, `identity.page_slug` = slug, `required_claims` including `<slug>.view`. Check against the Manifest table.
4. ⚠️ `create` → Review card (render, then wait).
5. Report `data.id`, `version` 1, and that the page is saved but not live. **STOP.** Offer: Publish an app page.

### Update an app page
1. `get_by_slug` → keep `data.id`, `data.version`, `data.cfgData`.
2. Apply the requested change to the full `cfgData`; resend everything else unchanged as `cfg_data`. Never change the slug or `page_slug`.
3. ⚠️ `update` → Review card (render, then wait), marking what changed.
4. Report the new `version`; check `meta.action` is `"update"`. Say the live copy is unchanged. **STOP.** Offer: Publish an app page.

### Publish an app page
1. `get_by_slug` → the saved `version`, `enabled`, `cfgData` (the card shows this, not an earlier payload).
2. ⚠️ `publish` (or `publish_in_app` when the user names an app) → Review card (render, then wait), with the "no unpublish" warning and the disabled note when `enabled` is `false`.
3. Verify `data.version` = saved `version` and `data.page_slug` = slug; report `pub_id`.
4. If the user named a published app, offer resolve (read-only) to show what the current user sees.

### Check what the current user can see or do (read-only)
1. Need `app_slug` and `page_slug`; ask for the app if unknown.
2. `resolve`; report access (`claims`), enabled vs disabled actions, and data rights per source, with the `view` / `file_set` caveats. On `PAGE_NOT_FOUND` offer Publish; on `APP_NOT_FOUND` point to manage-app.

### Disable or re-enable an app page
1. `get_by_slug` → `id`, `version`, `enabled`.
2. ⚠️ `soft_delete` → Review card (render, then wait), warning that the page stays published and resolvable.
3. Report `enabled` `false` and the new `version`. If it failed with `INVALID`, show `details[]` and offer a corrected manifest (new card).
4. Re-enable: ⚠️ `update` with the stored slug, full `cfg_data` and `data.enabled: true` → Review card (render, then wait).

### Fix a failed save
1. Read `error_code`. `INVALID` → list every `details[]` entry as `path` + `detail` in plain words; `22P02` → fix the `add`/`edit` `enabled` value first (it hides the rest); `22023` / `23505` / `23502` → see the operation's errors.
2. Propose the corrected payload, then a new Review card (render, then wait). Never retry silently.

## User phrasing → call

| User says | Call |
|---|---|
| "show me the order intake page", "what's on apg-order-intake" | `get_by_slug` `{ slug }` |
| "which pages do we have", "find pages about orders" | `list` `{ search: "order" }` |
| "which pages are disabled" | `list` `{ filterModel: { items: [{ field: "enabled", operator: "is", value: false }] } }` |
| "make a new page for X" | Create workflow → `create` |
| "add an action / data source to the page", "make it a table with add and edit forms" | Update workflow → `update` (full `cfg_data`) |
| "publish the page", "make it live" | Publish workflow → `publish` |
| "publish it in the sales-desk app" | `publish_in_app` `{ app_slug: "sales-desk", page_slug }` |
| "is the page live", "what can I do on this page" | `resolve` `{ app_slug, page_slug }` |
| "remove / delete / turn off that page" | Disable workflow → `soft_delete` (explain it only disables) |
| "turn it back on" | `update` with `data.enabled: true` |
| "why did saving fail", "PAGE_VIEW_CLAIM_REQUIRED" | Fix a failed save |

## Pitfalls

- Saving never publishes, and resolve reads only the published copy: an edited page looks unchanged until republished.
- `update` with an unknown id creates a new page (200, `meta.action` `"insert"`). Always take `id` from a read.
- `update` replaces `cfg_data` wholesale; omitting `render` removes it, omitting a required section fails.
- Soft-delete does not hide a page from reads, publish or resolve; consumers must check `enabled` themselves. There is no hard delete, undelete or unpublish.
- Slugs of 101–128 characters save but cannot be read by slug, published or resolved (path segments max 100).
- `schema_version` must be the string `"1.0"`.
- `page.view` is rejected in `security.required_claims` but accepted as an action `required_claim`.
- Resolve evaluates the **calling** user, in the app's scope, without a tenant; tenant-scoped direct roles don't count. It cannot preview another user.
- Status codes differ by stage (save 500, publish 400/500, resolve 403/404/500); branch on `error_code`.
- Publishing a Form App republishes its pages, so a page's published copy can change without a page publish.
- Not determinable per the API reference: whether `parentItemId` is ever non-null or filterable; the result of `limit` 0 or negative on filter; whether an empty slug reaches the endpoint; the exact 404 text for a path segment over 100 characters; the time-zone offset of save timestamps and `checked_at`.
- The API reference and `tools.json` spell every shared name the same way; the only layer difference is that the tool accepts `sortModel` / `filterModel` structured and JSON-encodes them, where the API takes JSON strings.
