---
name: manage-app
description: Find, read, list, create, update, permanently delete (soft_delete), publish and resolve Pivotly apps through the MCP tool config-item_app, checking every save with validate_schema first and keeping each app's permission catalog (permission_codes) complete. An app is a config item of item_type app holding an application's shell manifest (identity, built runtime package, claims, data sources, actions, page list) and its Functional Areas; Form apps get their pages and claims built the way the Portal's Form App editor builds them. Use it whenever someone talks about a Pivotly app, a native, extended or form app, or an app manifest, even without naming Pivotly, e.g. make a new app for the support team, add a page to my form app, put the app in the sales functional area, publish the order desk, is the app live yet, which apps can I open, delete that app, the role editor doesn't show my app's permissions, why did saving my app fail, FA_NOT_PUBLISHED, APP_SLUG_MISMATCH, INVALID_PERMISSION_DEFINITION.
category: core
---

```skill
category: core
```

# Manage Pivotly apps

One MCP tool, `config-item_app`. § numbers cite the internal app reference doc (and `app-page.md` for app pages); neither is shipped with this skill. P ids are this skill's own policies (Portal and product rules, not platform facts); where a fact and a policy meet, both are cited.

**Read `references/permission-codes.md` before every `create` or `update`, and when a save fails with `INVALID_PERMISSION_DEFINITION` or `DUPLICATE_PERMISSION_CODE`.**

## Safety / confirmation policy

- **Never write without an explicit yes on the exact payload.** Every `create`, `update`, `publish` and `soft_delete` is ⚠️: build the final payload, resolve every unknown first, show the Review card, wait. A yes covers that one call only, never a chain.
- **Every ⚠️ step renders the Review card with `show_widget`; Markdown only when that tool is unavailable or the call fails.**
- **One stage, one gate.** Saving never publishes (§1). "Create X" ends at `create`: report the saved result and *offer* publish. Even "create and publish it" said in one breath is two gates: the publish card comes after the saved result is on screen, with its own yes. Never advance a stage unasked.
- **Permission codes always sent (P1, strict).** Every `create` and `update` sends `cfg_data.security.permission_codes` as an array built by `references/permission-codes.md`, also when the user never mentioned permissions. Never omit the key, never send `null` (§6.5). The platform keeps it optional (§6.5); this skill does not.
- **Irreversible delete: `confirm_irreversible` (hard rule).** The server refuses `soft_delete` unless `confirm_irreversible: true` sits next to `operation` (at the top level of the call, not in `args`). Put the flag only on the one `soft_delete` call the user approved on its card, never on any other call. A refusal that names `confirm_irreversible` means nothing was sent: show the card if it was not shown, and retry only after the yes.
- **Delete is permanent (P7, §8.6).** Despite its name, `soft_delete` removes the app for good with its published copy and the access settings granted on it; it cannot be restored. Its starter roles and their grants stay. It sends no `data`. Never empty the permission list to "hide" an app's permissions (P7).
- **Never retry a failed write automatically.** Report it, propose a fix, re-validate, new card.

## Review card

Every ⚠️ step shows this card and waits for the reply. Never call the tool before it.

**Render procedure (required, in this order):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]` and platform `desktop` unless the client is mobile (silently).
3. Call `show_widget` with the HTML card below and a specific `title` such as `review_create_app_order_desk`.
4. End the turn. Don't restate the card in prose (one short line at most). Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback. Never put `<details>` or HTML in the fallback.

**Icon:** app → `ti-apps` (outline). **Summary headers:** "Setting" | "Value".

**Visible rows, per operation**

| Operation | Title · subtitle | Rows | Warning line |
|---|---|---|---|
| `create` | app name · "New app · {app type}" | Slug, Type, Pages (each `label` with its `path`), Claims, Actions, Data sources, Functional Areas, **Permission codes** (P5) | S1 `unknown` verdict; pages whose codes are missing (P2) |
| `update` | app name · "Update app · {what changes}" | **Changes** (each changed setting, old → new; `form` apps: claims P9 adds or "no longer used by any page"), Pages, **Permission codes** (P5) | `cfg_data` replaces the stored one whole; codes flagged "no longer checked" |
| `publish` | app name · "Publish · version {saved version}" | Type, Version, Pages going live (`form`), System | "Replaces the live copy users open" |
| `soft_delete` | app name · "Delete permanently" | Slug, Type, Version, Functional Areas | "Permanent: the app, its published copy and its access settings are removed; starter roles stay" |

**Permission codes row (P5):** `create`: the number of codes and the list (`code` — `description`). `update`: added codes, codes flagged "no longer checked" (with the question), "unchanged: N". Always one fixed line: "Saving updates what the role editor offers for this app's roles straight away, without publishing." When the save adds a page view code (`<page_slug>.view`), a second line: "New page codes are also granted to the app's two starter roles in this save." (§6.5, §8.4, §8.5)

**Plain words** (visible summary and All settings only; Markdown preview and JSON keep exact names)

| Source value | Say |
|---|---|
| `app_type` `native` | Native app (built browser app served by the platform) |
| `app_type` `form` | Form app (its pages are published with it) |
| `app_type` `extended` | `extended` (shown as is) |
| `show_in_menu: true` / `false` | in menu / hidden from menu |
| `offline: true` | Pages kept for offline use |
| `multi_tenant: true` | Role editor offers tenant-scoped roles |
| `acl_required: true` | Restricted (access settings required) |
| `area` | Functional Areas |
| `enabled: false` | Disabled (stored only; still publishes and resolves) |
| `runtime_package.path` | Folder id of the built app |
| `source_type` `domain` / `view` / `file_set` | Domain / Data view / File set |
| permission entry `enabled: false` | not offered for new grants |

**HTML card** (the `widget_code` for `show_widget`; theme colors only through CSS variables, font weights 400/500 only). Keep the `<style>` block and the closing `<script>` exactly as written; fill only the `{…}` parts:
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
      <p style="margin:0;font-weight:500">{App name}</p>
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
  {repeat per group: Identity, Runtime package, Security, Runtime services, Pages, Item}
  <p class="rc-group">{Group}</p>
  <div class="rc-kv"><span class="k">{Label}</span><span>{plain value, or <code>exact_id</code>}</span>{…one label/value pair per setting}</div>
</details>
<details class="rc-panel"><summary>Markdown preview</summary>
  {one table per list: pages[], security.permission_codes[], runtime_services.actions[], runtime_services.data[]:}
  <table class="rc-md"><thead><tr><th>{exact key}</th>{…}</tr></thead><tbody><tr><td><code>{exact value}</code></td>{… "—" when unset}</tr></tbody></table>
  {then the remaining scalar keys:}
  <table class="rc-md"><thead><tr><th>app key</th><th>value</th></tr></thead><tbody><tr><td><code>{exact.key.path}</code></td><td><code>{exact value}</code></td></tr></tbody></table>
</details>
<details class="rc-panel"><summary>JSON</summary><pre class="rc-json">{exact operation + args (+ confirm_irreversible for soft_delete), pretty-printed, 2-space indent, < and & escaped}</pre></details>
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
Buttons: "Create app ↗", "Update app ↗", "Publish app ↗", "Delete permanently ↗"; always with "Request changes ↗".

**Markdown fallback (only when the render procedure can't run):**
> **{App name}**
> {What happens} · {description}
>
> | Setting | Value |
> |---|---|
> | {Setting label} | **{Plain value}** |
>
> {notable settings, joined with ·} · {warning, if any}
>
> Reply **yes** to {verb} the app, or **show settings** / **show markdown** / **show JSON** to see more.

On request: settings as a two-column Markdown table, markdown as Markdown tables with exact names in backticks, JSON in a fenced ` ```json ` block.

## Mental model

- An app is a config item of `item_type` `app`; its definition is `cfg_data`: identity, built `runtime_package`, `security` (claims and permission catalog), `runtime_services` (data sources, actions), `pages` (§1, §6). Types: `native`, `extended`, `form` (§6.2).
- Lifecycle in the doc's words: **author** (create, read, list, update, delete; the saved definition) → **publish** (copy the saved definition to the published copy, §9.1) → **open** (`list_mine`, `resolve`: published copy only, §10). A saved change has no runtime effect until published (§1).
- `permission_codes` is the app's catalog of codes the role editor offers for this app's roles (§6.5).
- A save that adds a page view code (`<page_slug>.view`) also grants it to the app's two starter roles in the same save (§6.5, §8.4, §8.5).
- The role editor reads the **saved draft**: a save changes it at once, without publishing (§6.5).
- Creating an app also creates two app roles, `app_<app>_user` (the creator is assigned) and `app_<app>_admin` (full access settings on the app) (§1, §8.4).
- Deleting the app removes it for good, with its published copy and access settings (§8.6, P7).
- Reads return camelCase (`cfgData`, `fullPath`, `aclRequired`); writes take snake_case (`cfg_data`, `full_path`, `acl_required`). Both are reproduced as the doc spells them.

## Prerequisites

- The Pivotly MCP server connected, with `config-item_app` listed. Authentication is the server's (`Authorization: Bearer <JWT>` on the wire); never ask for or send a token.
- The tenant comes from the MCP request's `x-tenant-id` header; request headers (`X-App-Slug`, `X-Tenant-Id`) are not tool inputs, so app-scoped roles never count through `X-App-Slug` here (§3.2).
- Permissions (§3.3): read = `view` on the app; `create` = `app.create` on a platform role, plus `role_permission.create` in the app's context or Manage on the app when the save adds page view codes (only Manage for a restricted app); `update` = `view` + `edit`; `soft_delete` = `view` + `delete`; `publish` = `view` + `publish` (platform roles), and `app_page.publish` on each page of a `form` app; `list_mine` / `resolve` = `app.access`.
- Every `area` code must be a published, active Functional Area (§6.1).

## `config-item_app`

MCP tool `config-item_app` (no server prefix). Input `{ operation, validate_schema_as?, args, confirm_irreversible? }`. Annotations: not read-only, destructive, not idempotent. **The tool publishes no output schema:** results are the raw API response; the shapes below come from the doc. Read the result before chaining.

| Operation | Endpoint (§) | Side effects | Key `args` |
|---|---|---|---|
| `get_by_slug` | GET by slug (§8.1) | read | `slug` |
| `get` | GET by id (§8.2) | read | `id` |
| `list` | GET list (§8.3, §5) | read | paging, sort, filter |
| `validate_schema` | none (tool-side check) | read, writes nothing | `validate_schema_as` + the args of `create`/`update` |
| `create` | POST (§8.4) | ⚠️ creates the app and its two starter roles | `data` |
| `update` | PATCH (§8.5) | ⚠️ changes the saved app | `id`, `data` |
| `publish` | POST publish (§9.1) | ⚠️ stage crossing: makes the saved app live | `app_slug` |
| `soft_delete` | DELETE (§8.6) | ⚠️⚠️ permanent delete; `confirm_irreversible: true` | `id` |
| `list_mine` | GET mine (§10.1) | read | none |
| `resolve` | GET resolve (§10.2) | read | `app_slug` |

**Top-level inputs** (mirrors `inputSchema`)

| Name | Type | Required | Notes |
|---|---|---|---|
| `operation` | string enum | yes | the ten operations above |
| `validate_schema_as` | `create` \| `update` | `validate_schema` only | not allowed with any other operation |
| `args` | object | no (omitted = `{}`) | below; `additionalProperties: false` |
| `confirm_irreversible` | boolean | `soft_delete` only, must be `true` | refused on every other call |

**`args`**

| Name | Type | Used by | Notes |
|---|---|---|---|
| `id` | string (UUID) | `get`, `update`, `soft_delete` | required there (§8.2, §8.5, §8.6) |
| `slug` | string | `get_by_slug` | 1–100 characters (§8.1) |
| `app_slug` | string | `publish`, `resolve` | 1–100 characters (§9.1, §10.2) |
| `fetchType` | `list` \| `paginated` | `list` | default `paginated` |
| `page` | integer ≥ 0 | `list` | zero-based, default `0` |
| `pageSize` | integer 1–100 | `list` | default `25` |
| `sortModel` | array of `{ field, sort: asc \| desc }` | `list` | structured here, JSON-encoded on the wire (§5) |
| `filterModel` | `{ items?, logicOperator?, quickFilterValues?, quickFilterLogicOperator? }` or a bare items array | `list` | items `{ field, operator, value? }` (§5) |
| `slugContains`, `search` | string | `list` | case-insensitive; `%` and `_` are wildcards |
| `area` | string | `list` | apps whose `area` contains this exact code |
| `unclassified`, `include_locked` | boolean or `true`/`1`/`yes`/`on`/`y`/`enabled`/`false`/`0`/`no`/`off`/`n`/`disabled` | `list` | `include_locked` adds locked rows |
| `parameters` | `{ id? }` (UUID) | `create`, `update`, `soft_delete` | `create`: no id; `update`: equals `args.id`. This skill leaves it out |
| `data` | object | `create`, `update` (required) | below. `soft_delete`: optional, never sent by the tool; this skill leaves it out (P7) |

Sort/filter `field` values: `id`, `itemType`, `isDeleted`, `version`, `enabled`, `parentItemId`, `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`, `area`, `aclRequired`. Operators: `contains`, `doesNotContain`, `startsWith`, `endsWith`, `equals`, `is`, `=`, `doesNotEqual`, `not`, `!=`, `>`, `>=`, `<`, `<=`, `after`, `onOrAfter`, `before`, `onOrBefore`, `isAnyOf`, `isEmpty`, `isNotEmpty` (§5).

**`args.data`** (§6.1)

| Name | Type | Create | Update | Notes |
|---|---|---|---|---|
| `slug` | string | required | required | `^[a-z][a-z0-9_-]{0,127}$`, unused by any item (deleted ones included); equals `cfg_data.identity.app_slug`. Update: the **current** slug; it cannot change. Keep it ≤ 100 characters (§14 item 16) |
| `item_type` | string | required | required | exactly `app` |
| `cfg_data` | object | required | optional | update: absent keeps the stored one; sent replaces it **whole** (no merge) |
| `name` | string ≤ 255 | optional (→ slug) | optional | update: trimmed; blank refused (409) |
| `description` | string ≤ 1000 or null | optional | optional | update: blank or `null` clears it |
| `full_path` | string ≤ 500 | optional (→ slug) | optional | update: blank refused (409) |
| `enabled` | boolean or null | optional (→ `true`) | optional | stored only; update: `null` refused (409) |
| `area` | array of strings | optional (→ `[]`) | optional | published, active Functional Area codes; update: `[]` clears |
| `acl_required` | boolean | `false` or absent | optional | a change needs Manage (§8.5) |
| `acl_grant` | `{ role_id?, view?, execute?, edit?, publish?, delete?, manage? }` | ignored | optional | read only when `acl_required` turns `true`: `role_id` a live platform role, `manage` `allow` |
| `parent_item_id` | string (UUID) | optional | optional | reads back as `parentItemId` `null` |
| `version` | integer | ignored | ignored | never send |
| `id` | string (UUID) | forbidden | optional (= `args.id`) | this skill leaves it out |

**`cfg_data`** (§6.2–§6.7; any other top-level key is refused)

| Key | Required | Rule |
|---|---|---|
| `schema_version` | yes | exactly the string `"1.0"` (a number fails) |
| `app_type` | yes | `native`, `extended`, `form` |
| `system` | no | when non-empty, `^[a-z][a-z0-9_-]{0,127}$`; missing → published as `core` |
| `multi_tenant` | no | boolean or null; absent = `false` |
| `offline` | no | boolean or null; `true` keeps the pages for offline use |
| `identity` | yes | `{ app_slug, name, description }`, all non-empty; `app_slug` = `data.slug` (§6.4) |
| `runtime_package` | yes unless `form` | exactly `{ package_type, file_storage_location_slug, path, entry_file }`, each non-empty. `path` must be the **id (UUID) of the file folder holding `entry_file`** to be served (§6.3). Not checked for `form` |
| `security` | yes | `{ claims, permission_codes }`: `claims` array of `<object>.<action>` (may be empty); `permission_codes` always sent (P1, `references/permission-codes.md`). Entry shape `{ code, object, action, description?, enabled? }` (§6.5) |
| `runtime_services` | yes | `{ data, actions }`, both arrays (may be empty). `data[]`: `{ source_type: domain \| view \| file_set, domain }` for `domain`, `{ source_type, source_slug }` otherwise. `actions[]`: exactly `{ action_key (unique), action_type, slug, required_claim }`; `action_type` one of `pe_action`, `workflow`, `prompt`, `script`, `record_insert`, `record_update`, `record_delete`, `file_upload`, `file_download`, `route` (§6.6) |
| `pages` | yes | array (may be empty) of `{ page_slug, path, label, show_in_menu (boolean), display_order (integer) }`; `page_slug` and `path` unique. Never `required_claims`, `claims`, `allowed_roles`, `visible`, `source_ref`, `component`, `layout`, `tabs`, `actions` in an entry (§6.7). For a `form` app, see "Form apps" (P8) |

The save does not check that pages, domains, views, file sets, action targets or the storage location exist, nor that `claims` or `permission_codes` cover the actions or pages (§6.8).

### Reads: `get_by_slug`, `get`, `list`

- `get_by_slug` `{ "slug" }` / `get` `{ "id" }` → `data` with `id`, `itemType`, `version`, `enabled`, `name`, `description`, `slug`, `fullPath`, `cfgData`, `area`, `aclRequired`, `access` (`can_view`, `can_edit`, `can_publish`, `can_delete`, `can_manage`, …), timestamps (§8.1, §8.2). Use `id` for `update`/`soft_delete`, `slug` and `version` for `publish`, `cfgData` as the base of an update.
- `list` → `data` rows (same fields without `access` and `published_area`) and `pagination` `{ page, page_size, total_records }`; locked rows (`include_locked`) carry only `id`, `slug`, `name`, `item_type`, `area`, `access: { can_view: false }` (§5, §8.3).
- Errors: 404 `NOT_FOUND` (no live app, or not viewable and not restricted) → say so, offer `list`; 403 `ACCESS_DENIED` `You don't have access to this item.` (restricted, locked; `meta.restricted_by` names who manages it) → report, stop; `get` 404 `Config item type mismatch: expected app, got <item_type> not found` → the id is another type; 500 on a non-UUID id.

```json
{ "operation": "get_by_slug", "args": { "slug": "app-order-desk" } }
```

### `create`

**Slug check before create (S1).** Once the slug is chosen, and before `validate_schema` and the create Review card, call `pivotly_check_slug` with `{ "slug": "<slug>" }`. It is a read: no card, no approval. Slugs are unique across every config item type, and a deleted item keeps its slug, so a `get_by_slug` on this type alone is not enough. `taken` → name each holder (item type, name, deleted or not), propose a free slug and check it again; no create card. `unknown` → say which types could not be checked (`not_checked`) and add that as a warning line on the card. `available` → go on. The create can still be refused as a duplicate; then follow the error table.

- ⚠️ Creates the app (version 1) and, in the same transaction, its two starter roles; grants new page view codes to them as the caller (§8.4). Review card first.
- `app.access` is appended to the catalog when missing (§6.5); P2 already puts it in.
- Result: 201 `message` `success`, `meta` `{ action: "insert", id, slug, version: 1, item_type }`, `data` the stored item in snake_case (`cfg_data` as stored).

Example (a `native` app whose saved app page `orders` requires only `orders.view` and has no actions; codes by P2: the platform gates, its claim, its action claim and the page view code, each once):

```json
{ "operation": "create", "args": { "data": {
  "slug": "app-order-desk", "item_type": "app", "name": "Order Desk", "description": "Order intake and tracking", "area": [],
  "cfg_data": {
    "schema_version": "1.0", "app_type": "native", "system": "core", "offline": false,
    "identity": { "app_slug": "app-order-desk", "name": "Order Desk", "description": "Order intake and tracking" },
    "runtime_package": { "package_type": "react_vite", "file_storage_location_slug": "file-store-default", "path": "6f1c2d3e-4a5b-4c6d-8e7f-9a0b1c2d3e4f", "entry_file": "index.html" },
    "security": {
      "claims": ["orders.view"],
      "permission_codes": [
        { "code": "app.access", "object": "app", "action": "access", "description": "Open Order Desk" },
        { "code": "app.view", "object": "app", "action": "view", "description": "Load Order Desk's files" },
        { "code": "orders.view", "object": "orders", "action": "view", "description": "See the Orders page" },
        { "code": "orders.create", "object": "orders", "action": "create", "description": "Submit an order" }
      ]
    },
    "runtime_services": {
      "data": [ { "source_type": "domain", "domain": "order" } ],
      "actions": [ { "action_key": "submit_order", "action_type": "record_insert", "slug": "order", "required_claim": "orders.create" } ]
    },
    "pages": [ { "page_slug": "orders", "path": "/orders", "label": "Orders", "show_in_menu": true, "display_order": 10 } ]
  } } } }
```

Because `orders.view` names the page `orders`, this create also grants it to both starter roles (§8.4).

| Error | Next action |
|---|---|
| 409 `23505` `Slug "<slug>" already exists. …` / 400 `22023` `… already exists with item_type "<type>" …` | Slug taken (S1 missed it or a race): propose another slug, check, new card |
| 400 `INVALID` `Validation failed` | `details[]` `{ path, code, detail }` (§6.9): fix as in `validate_schema` |
| 400 `FA_NOT_PUBLISHED` | An `area` code is not a published, active Functional Area: ask for a valid code or `[]` |
| 400 `ACL_MANAGE_GRANT_REQUIRED` | `acl_required` `true` on create: create unrestricted, restrict later by update |
| 403 `ACCESS_DENIED` `app.create is required to create this item` | Caller lacks `app.create`: stop, report |
| 403 `ACCESS_DENIED` `role_permission.create in the caller's session scope, or ACL manage on the app that owns the role, is required` | Page view codes can't be granted; nothing stored. Report; the user needs that permission (or Manage) |
| 403 `ACCESS_DENIED` `Platform permissions can't be added to an app role. …` | A page slug equals a platform object type: report; ask a platform administrator |
| 400 `22023` `Default app role "<code>" could not be created: <reason>` | Report, stop |

### `update`

- ⚠️ `args.id` (from a read in this conversation) + `data` with the **current** `slug` and `item_type` `app`. Send `cfg_data` whole (built from the read's `cfgData`) whenever it changes; leave it out to keep it. Leave out `version`, `id`, `parameters`.
- A PATCH to an id with no item **creates** an app with that id (§8.5, §14 item 3): always take `id` from a read.
- Result: 200 `success`, `meta.action` `update`. `message` `Saved. You no longer have access to this item.` with `meta.access_lost: true` → the save happened; say the caller can no longer view the app. `meta.action` `insert` → it created an app: report that.

Example: add a `returns` page (its saved app page requires only `returns.view`) to the app created above. `cfg_data` is the read's `cfgData` with the new page; P4 keeps the four stored codes and adds one:

```json
{ "operation": "update", "args": { "id": "0b6f6c2e-8a1d-4f3e-9c55-2d7e1a9b4c10", "data": {
  "slug": "app-order-desk", "item_type": "app", "description": "Order intake, tracking and returns",
  "cfg_data": {
    "schema_version": "1.0", "app_type": "native", "system": "core", "offline": false,
    "identity": { "app_slug": "app-order-desk", "name": "Order Desk", "description": "Order intake and tracking" },
    "runtime_package": { "package_type": "react_vite", "file_storage_location_slug": "file-store-default", "path": "6f1c2d3e-4a5b-4c6d-8e7f-9a0b1c2d3e4f", "entry_file": "index.html" },
    "security": {
      "claims": ["orders.view"],
      "permission_codes": [
        { "code": "app.access", "object": "app", "action": "access", "description": "Open Order Desk" },
        { "code": "app.view", "object": "app", "action": "view", "description": "Load Order Desk's files" },
        { "code": "orders.view", "object": "orders", "action": "view", "description": "See the Orders page" },
        { "code": "orders.create", "object": "orders", "action": "create", "description": "Submit an order" },
        { "code": "returns.view", "object": "returns", "action": "view", "description": "See the Returns page" }
      ]
    },
    "runtime_services": {
      "data": [ { "source_type": "domain", "domain": "order" } ],
      "actions": [ { "action_key": "submit_order", "action_type": "record_insert", "slug": "order", "required_claim": "orders.create" } ]
    },
    "pages": [
      { "page_slug": "orders", "path": "/orders", "label": "Orders", "show_in_menu": true, "display_order": 10 },
      { "page_slug": "returns", "path": "/returns", "label": "Returns", "show_in_menu": true, "display_order": 20 }
    ]
  } } } }
```
`returns.view` is a new page view code, so this save also grants it to both starter roles (§8.5). Card: Permission codes "added: `returns.view` · unchanged: 4" plus both P5 lines.

| Error | Next action |
|---|---|
| 400 `22023` `Slug mismatch for id <id> …` | Send the stored slug; slugs never change |
| 400 `22023` `Item type conflict for slug …` | The id is another item type: stop |
| 404 `NOT_FOUND` `No live configuration item with this id not found` | Deleted: stop |
| 403 `ACCESS_DENIED` `You can't change this app. …` (`meta.required_permission` `app.edit`) | No edit right: report |
| 400 `FA_NOT_PUBLISHED` | A stored or sent area is no longer published (re-checked on every save, §14 item 4): ask whether to send `area` with valid codes or `[]` |
| 403 on `acl_required` / area moves | Needs Manage: report the message |
| 400 `ACL_GRANT_INVALID` / `ACL_MANAGE_GRANT_REQUIRED` | Restricting needs an `acl_grant` with a live platform `role_id` and `manage` `allow` |
| 409 `CFG_ITEM_LOCKED` | Transported item: change it in its source environment |
| 409 `23502` | Blank `name`/`full_path` or `null` `enabled`: fix |
| 400 `INVALID`, page-code 403s | As for `create` |

### `publish`

- ⚠️ Stage crossing. `{ "app_slug" }`. Copies the saved definition as it is (no re-validation; `enabled` not consulted) to the single published copy (§9.1). A `form` app also publishes every listed page in the same call, all-or-nothing; `native`/`extended` pages are published on their own.
- Result: 200 `App published`, `data` `{ pub_id, app_slug, system, version, pages_published }`. Verify `version` equals the saved version and, for a `form` app, `pages_published` equals the number of distinct listed pages; report that, not just "200".
- Errors: 500 `APP_NOT_FOUND` (no app, or not viewable) → check the slug with `get_by_slug`; 403 `ACCESS_DENIED` `app.publish …` → report; 409 `23514` `page publish failed for "<page_slug>": …` → nothing published; report the page (P11).

```json
{ "operation": "publish", "args": { "app_slug": "app-order-desk" } }
```

### `soft_delete`

- ⚠️⚠️ Permanent (§8.6, P7): the item with `args.id`, **of any type**, under that type's delete permission (§14 item 2). The app's published copy and access settings go too; starter roles and their grants stay; referenced pages, domains, … are untouched. Requires `confirm_irreversible: true`.
- Result: 200 `message` `delete`, `data` `{ id, item_type, slug, version }`. Ignore `meta.cleaned` and `meta.function`.
- Errors: 404 `NOT_FOUND` → already gone; 403 `ACCESS_DENIED` `app.delete …` → report; 409 `CFG_ITEM_LOCKED` → override the lock first (report); refusal naming `confirm_irreversible` → nothing sent.

```json
{ "operation": "soft_delete", "args": { "id": "0b6f6c2e-8a1d-4f3e-9c55-2d7e1a9b4c10" }, "confirm_irreversible": true }
```

### `list_mine` and `resolve` (published copy only)

- `list_mine` (no args) → `data` `[{ slug, name, description, first_page_slug }]`: published apps the caller holds `app.access` on, in the app's context with no tenant (§10.1).
- `resolve` `{ "app_slug" }` → the platform's own envelope `{ result, message, error_message, error_code, error_detail, meta, data }`; `data` `{ app, runtime_config, claims, data_access, actions }`: `app.pages[]` gain `visible`; `claims` maps each published claim to `true`/`false`; `actions[]` `{ action_key, enabled }` (§10.2).
- Errors: 403 `APP_ACCESS_DENIED` (no `app.access`) → the caller's roles in the app's context lack it; 404 `APP_NOT_FOUND` (`App not published`) → offer Publish; 500 `DATA_SOURCE_UNRESOLVED` → `data.unresolved[]` names each source (`SOURCE_NOT_RESOLVED`: domain not published).
- Codes granted only on tenant-scoped roles never count here (§6.5, §14 item 11).

### `validate_schema`

Read-only, writes nothing, needs no confirmation, crosses no stage. `{ "operation": "validate_schema", "validate_schema_as": "create" | "update", "args": <exactly the args that operation will be sent> }`. Leave `confirm_irreversible` out.

1. **Only if the live tool lists it**: check the tool's `operation` enum as the client shows it now. If `validate_schema` is missing, or a call is rejected because `operation` does not accept it, skip every validation step for the rest of the conversation and go straight to the Review card; never report that as a payload problem.
2. **Passed** (result text starts with `validation: passed`) → show the card for the same args; it may carry one muted line from the result's `not_checked`, e.g. "Checked before saving · uniqueness, references and permissions are checked when it saves".
3. **Rejected** (issues with paths, e.g. `operation "create": args.data.cfg_data.security.permission_codes: …`) → no card. Fix **mechanical** issues yourself (a documented default, `identity.app_slug` = `slug`, your own type or format mistake, a permission code entry this skill built). A fix that changes a value the user gave or what they asked for (their slug, a page, claim, action or data source, the app type, a stored permission entry) is shown in plain words and asked first. Values only the user knows are asked. Validate again; after 3 failed rounds, stop and report the remaining issues.
4. A pass never replaces the yes. Stored-state rules (slug uniqueness, area codes, permissions, starter-role grants) are checked only when the write runs.

## Form apps (P8–P11)

Portal rules (from the Portal's Form App editor and runtime), not platform checks: the platform checks neither `pages[]` nor `security.claims` of a `form` app against its pages at save (§6.5, §6.7, §6.8); publish only checks that each listed page exists as an app page the caller may view and publish (§9.1).

- **`pages[]` entry (P8)**, built from the app page read with `config-item_app-page` `get_by_slug`:

  | Key | Value |
  |---|---|
  | `page_slug` | the app page's slug, `apg-form-app-<suffix>` (P10) |
  | `label` | the page's `identity.name` (`app-page.md` §6.3) |
  | `show_in_menu` | `true`, unless the user wants it hidden |
  | `display_order` | `10`, `20`, `30`… in page order; a new page gets the highest stored value + `10` |
  | `path` | `/<page_slug>`; `/<page_slug>/:recordId` for a `form` page (`render.page_kind`, `app-page.md` §6.7) bound to a process (`pe_selection`), or to a form whose `form_type` is `edit` or `detail` (read with `config-item_form` `get_by_slug`). Never a record part on `table` / `table_form` pages. A user-chosen parameter name (e.g. `:orderId`) is kept |

  The Form App runtime links pages by `page_slug`; only the Portal editor reads the record part of `path`. Only entries for pages the user adds or changes are rebuilt; other stored entries stay as they are, `display_order` included.
- **`security.claims` (P9)**: `app.access` plus every entry of each listed page's saved `security.required_claims` (`app-page.md` §6.4), each once, in page order; rebuilt on every `create` and `update` of a `form` app. On `update`, a stored claim no listed page requires any more is shown in the Changes row as "no longer used by any page" and dropped (the Portal editor drops it too; a claim grants nothing, §6.5). A page that can't be read contributes `<page_slug>.view` only, and the card says which page's claims are missing. The permission codes are then built from these claims (P2).
- **Prefix (P10)**: every `page_slug` a `form` app lists starts with `apg-form-app-`; the Portal opens a page in its Form App page editor only with that prefix, and that editor refuses to save without it. The app slug takes no prefix. A listed page without it: say so on reads and on any card (the Portal opens it in the general page editor), and offer a replacement through the `manage-app-page` skill (a new prefixed page, then an update listing it instead). Never remove or replace a listed page without a yes.
- **Publish check (P11)**: before the publish card, read every distinct `page_slug` with `config-item_app-page` `get_by_slug`. A missing page makes publish fail and publish nothing (§9.1): show it, and offer no card until the user creates the page or removes the entry. The card lists every page that goes live with the app.

## Workflows

Every ⚠️ step ends with "→ Review card (render, then wait)". A stage boundary is a hard stop.

### Find / read an app
1. `get_by_slug` (or `list` with `search`; `get` when only the id is known). Summarize name, type, version, pages, claims, Functional Areas, `access`.
2. No `permission_codes` in `cfgData.security` → say once that its roles' permission catalog is empty and offer an update (P6). Never save without a yes.
3. `form` app with a listed page lacking `apg-form-app-` → flag it (P10).

### Create an app (`native` / `extended`)
1. Collect: slug, name, description, `app_type`, `runtime_package` (four keys; `path` = the folder id holding the built entry file), claims, data sources, actions, pages, Functional Areas. Ask for anything missing; never invent a folder id, slug or claim. (`form` app → "Create a Form app".)
2. Build the manifest (`identity.app_slug` = slug, `schema_version` `"1.0"`).
3. Build `security.permission_codes` (`references/permission-codes.md`): read each listed page with `config-item_app-page` `get_by_slug` for its claims and action claims.
4. Slug check (S1): `pivotly_check_slug`.
5. Validate, only if the live tool lists `validate_schema` (otherwise go to step 6): `validate_schema_as: "create"` with the exact `create` args. Rejected → mechanical fixes yourself; a fix that changes a user value: show and ask; validate again; 3 rounds max. Passed → step 6.
6. ⚠️ Preview the same payload with the Permission codes row → Review card (render, then wait). Change requested → back to step 2.
7. Call `create` with exactly that payload. Error → report, propose a fix, back to step 5. Never retry unasked.
8. Report `id`, `slug`, `version` 1, the starter roles, the stored codes. **STOP.** Offer: "Publish an app".

### Create a Form app
1. Collect the app slug (no prefix), name, description, and the pages the user names. Plan one `apg-form-app-<suffix>` slug per page, the suffix made from the page name, shown as one list the user can change (P10). No pages named → `pages: []`; offer "Add a page"; never invent a page.
2. Pages first: each through the `manage-app-page` skill, with its own card and approval.
3. Read each saved page (`config-item_app-page` `get_by_slug`); build `pages[]` by P8, `security.claims` by P9, then `permission_codes` by P2 (`references/permission-codes.md`). No `runtime_package` needed.
4. Slug check (S1), then validate as in "Create an app" step 5 (only if the live tool lists `validate_schema`).
5. ⚠️ Preview: Pages row with each path, Permission codes row → Review card (render, then wait).
6. `create`. **STOP.** Offer: "Publish an app" (P11).

### Update an app
1. `get_by_slug` → `id`, current `slug`, `cfgData`, `version`. Never update an id you did not read.
2. Apply the user's change to a copy of `cfgData` (all of it, since `cfg_data` replaces the stored one whole). `form` app: rebuild entries for added/changed pages by P8 and `security.claims` by P9.
3. Refresh `security.permission_codes` by P4 (`references/permission-codes.md`): keep, add, flag; disabled entries stay disabled; nothing removed without a yes.
4. Validate, only if the live tool lists `validate_schema` (otherwise go to step 5): `validate_schema_as: "update"` with the exact `update` args (`id` + `data`). Same fix rules, 3 rounds max.
5. ⚠️ Preview: Changes row (old → new), Permission codes row (added / no longer checked / unchanged: N) → Review card (render, then wait).
6. `update`. Report the new `version`; a saved change is not live until published. **STOP.** Offer: "Publish an app".

### Add a page to a Form app
1. Create the page through the `manage-app-page` skill (its Form App page rules), with its own card. **STOP** after its result.
2. On a separate yes: this skill's "Update an app" adds the P8 entry, rebuilds `security.claims` by P9, refreshes codes by P4, on a new card.
3. **STOP.** Offer: "Publish an app" (P11). Each step is its own approval; none is chained.

### Publish an app
1. `get_by_slug`: show what is saved (version, type, pages). `form` app → P11 page check; a missing page stops here.
2. ⚠️ Publish card from the saved result (not an earlier create payload): version, pages going live → Review card (render, then wait).
3. `publish` `{ "app_slug" }`. Verify `version` and `pages_published`; optionally `resolve` to confirm the caller can open it.

### Delete an app
1. `get` by id (or `get_by_slug`): confirm `itemType` is `app` (delete acts on any type, §14 item 2) and show name, slug, version.
2. ⚠️⚠️ Delete card: "Delete permanently ↗"; warning that the app, its published copy and access settings go for good and starter roles stay (P7) → Review card (render, then wait).
3. On the yes: `soft_delete` with `args.id` only and `confirm_irreversible: true` next to `operation`, on this call only. Report `data`.

### Open an app (published copy)
`list_mine` for "what can I open"; `resolve` `{ "app_slug" }` for "what do I see in app X": report visible pages, claims, enabled actions, data access.

## User phrasing → call

| User says | Call |
|---|---|
| "show me app-order-desk", "what's in the order desk app" | `get_by_slug` `{ slug }` |
| "list our apps", "apps in the sales area" | `list` (`search` / `area`) |
| "make a new app for support" | Create an app (S1, P1) |
| "make a form app with an intake page" | Create a Form app (P10) |
| "add a page to my form app" | Add a page to a Form app (P10) |
| "add an Orders page to app-order-desk" (native) | Update an app (`pages[]`, P4) |
| "put the app in the sales functional area" | Update an app (`area`) |
| "which permissions can I grant for this app", "what's in the app's permission catalog" | `get_by_slug`, show `cfgData.security.permission_codes` |
| "add a permission to the app", "the role editor doesn't show X" | Update an app with P2/P4 |
| "the role editor says this application defines no Permission Codes yet" | Update an app (P6) |
| "the page doesn't show in the Form App editor" | Find / read, then P10 |
| "is this app valid?", "check before saving" | `validate_schema` (`validate_schema_as` `create` / `update`) |
| "publish the order desk", "make it live" | Publish an app |
| "is the app live yet", "which apps can I open" | `list_mine` |
| "what do I see in the app", "the app says Access denied" | `resolve` `{ app_slug }` |
| "delete / remove / turn off that app" | Delete an app (permanent; `confirm_irreversible`). `enabled: false` is stored only and does not stop the app (§6.1) |

## Pitfalls

- **A `null` permission list is rejected**: send an array or nothing; this skill always sends an array (§6.5, P1).
- **Removing or disabling a code does not revoke it** from roles that hold it (§6.5); hence P4 never removes silently.
- **`runtime_package.path` must be the folder id** (a UUID) for the entry file to be served; a non-UUID makes serving fail with 500 (§6.3, §13, §14 item 12).
- **A Form app page the app doesn't list** is not shown in the Form App editor and not published with the app (§9.1, P10).
- **The Form App runtime links pages by `page_slug`**; only the Portal editor reads `path` (P8).
- **`soft_delete` is a permanent delete** of whatever item the id names (§8.6); the tool's name says soft, the doc says permanent.
- **Saved ≠ live**: `list_mine`/`resolve` show the published copy until `publish` runs again (§1).
- **Publish copies without re-validating**, and `native`/`extended` pages are not published with the app; unpublished pages resolve `visible: false` (§14 item 9).
- **The stored `area` is re-checked on every save** (`FA_NOT_PUBLISHED`) (§14 item 4).
- **No concurrency check**: `version` is ignored, last save wins (§8.5); read right before updating.
- **Slugs over 100 characters** can be created but not read by slug, published or resolved (§14 item 16).
- **`enabled`** is stored only: a disabled app still publishes and resolves (§6.1).
- **Wire vs tool:** `sortModel`/`filterModel` are structured in the tool and JSON-encoded on the wire (§5); the tool refuses a `create`/`update` with `claims` entries and missing or empty `permission_codes` (tool check; P1 already prevents it); the tool's `data.enabled` accepts `null` on `update`, but the platform refuses it there (409, §6.1).
- **Not documented in the tool listing:** the shape of tool-level error results (beyond the raw API response) and the full `validate_schema` result text; read the result before chaining.
- **Diagnostic text** in `details` and labels in `meta` (`function`, `cleaned`) are not stable: never parse them (§14 item 8).
