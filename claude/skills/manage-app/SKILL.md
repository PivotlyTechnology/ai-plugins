---
name: manage-app
description: Find, read, list, create, update, permanently delete (soft_delete), publish and resolve Pivotly apps through the MCP tool config-item_app, checking every save with validate_schema first and keeping each app's permission catalog (permission_codes) complete. An app is a config item of item_type app holding an application's shell manifest (identity, built runtime package, claims, data sources, actions, page list); Form apps get their pages and claims built the way the Portal's Form App editor builds them. Use it whenever someone talks about a Pivotly app, a native, extended or form app, or an app manifest, even without naming Pivotly, e.g. make a new app for the support team, add a page to my form app, publish the order desk, is the app live yet, which apps can I open, delete that app, the role editor doesn't show my app's permissions, why did saving my app fail, FA_NOT_PUBLISHED, APP_SLUG_MISMATCH, INVALID_PERMISSION_DEFINITION.
category: core
---

```skill
category: core
```

# Manage Pivotly apps (`config-item_app`)

`§` numbers cite the internal app API reference doc and `app-page.md` § the app page reference doc; neither is shipped with this skill, which stands on its own. `P1`…`P11` are this skill's policies (decided rules, not platform facts); `S1` is a shared skill policy. Where a fact and a policy meet, both are cited.

**Read `references/permission-codes.md` before every `create` or `update`, and when a save fails with `INVALID_PERMISSION_DEFINITION` or `DUPLICATE_PERMISSION_CODE`.**

## Safety / confirmation policy

- **Every write needs a yes on the exact payload:** `create`, `update`, `soft_delete`, `publish`. Every ⚠️ step renders the Review card with `show_widget`; Markdown only when that tool is unavailable. One yes covers one call, never a chain.
- **One stage, one gate. Never advance a stage unasked.** Saving (`create`, `update`) never publishes (§8.4, §8.5); `publish` is its own stage (§9.1). "Create and publish X" in one breath is still two gates: create, show the saved result, then a separate publish card. A Form App page save (through `manage-app-page`), the app update that lists it and the publish are three separate approvals (P10).
- **P1 (strict): always send `cfg_data.security.permission_codes`** as an array on every `create` and `update`, also when the user never mentioned permissions. Never omit it, never send `null` (§6.5). Build it with `references/permission-codes.md`.
- **Validate before the card.** Every `create` and `update` runs `validate_schema` first, only if the live tool lists it (see "validate_schema").
- **Read before update.** A PATCH whose id names no item creates an app (§8.5, §14.2), and a sent `cfg_data` replaces the stored one whole (§6.1). Always take `id` and the stored manifest from a fresh read, and send the complete `cfg_data`.
- **Irreversible call: `confirm_irreversible` (hard rule).** The server refuses `soft_delete` unless `confirm_irreversible: true` sits next to `operation` (tool listing). Put the flag only on the one `soft_delete` call the user approved on its card; never on any other call, never on `validate_schema`, never pre-set. A refusal that names `confirm_irreversible` means nothing was sent: nothing was deleted.
- **P7: delete is permanent.** `soft_delete` removes the app for good (§8.6): no restore. It sends no body. Never empty `permission_codes` to "hide" an app's permissions.
- **Verify a crossing before reporting it.** After `publish`, report the response's `version` and `pages_published`, not "200 OK". Never retry a failed write unasked.

## Review card

Every ⚠️ step shows this card and waits for the reply. Never call the tool before it.

**Render procedure (required, in this order):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]`, platform `desktop` unless the client is mobile (silently).
3. Call `show_widget` with the HTML card below and a specific `title`, e.g. `review_create_app_order_desk`.
4. End the turn. Don't restate the card in prose. Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback. Never put `<details>` or HTML in the fallback.

**Rows this skill always shows** (visible summary, "Setting" | "Value"): App (name, slug), Type, Pages (`form` apps: each page with its `path`, P8), Claims, Data sources, Actions, and:
- **Permission codes (P5).** `create`: the number of codes and the list (`code` — `description`). `update`: added codes, codes flagged "no longer checked" (with the question), and "unchanged: N"; an app read with no list shows "added: N (the app had no permission codes)" (P6). Always the line "Saving updates what the role editor offers for this app's roles straight away, without publishing." When the save adds a `<page_slug>.view` code, also "New page codes are also granted to the app's two starter roles in this save." (§6.5, §8.4, §8.5)
- **Changes** (`update`): what differs from the stored draft; for a `form` app also the claims P9 adds or no longer finds ("no longer used by any page").
- A warning line for: an S1 `unknown` verdict; a page whose codes or claims could not be read (P2, P9); a listed `form` page without the `apg-form-app-` prefix (P10); a permanent delete.

**Plain words** (visible summary and All settings only; Markdown preview and JSON keep exact names)
| Source value | Say |
|---|---|
| `app_type` `native` / `extended` | Native app / Extended app · built package (§6.3) |
| `app_type` `form` | Form app · built from app pages (§1) |
| `app_type` `hosted` | Hosted app · hosting settings (§6.4) |
| `show_in_menu: true` / `false` | in menu / hidden from menu |
| `multi_tenant: true` | tenant roles offered in the role editor (§6.2) |
| `acl_required: true` | restricted |
| `enabled: false` (permission code) | stays in the catalog, can't be granted (§6.5) |
| `source_type` `domain` / `view` / `file_set` | domain / data view / file set |
| `offline`, `system` and anything else | the doc's term and value, unchanged |

**Icon per object type** (Tabler outline): app → `ti-apps`; delete → `ti-trash`; publish → `ti-rocket`.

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
    <span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">Setting</span><span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">Value</span>
    <span style="color:var(--text-secondary)">{Setting}</span><span style="font-weight:500">{Plain value}</span>
  </div>
  <p style="font-size:13px;color:var(--text-secondary);margin:14px 0 0">{notable settings, joined with ·}</p>
  {only if permanent / irreversible / affects existing data:}
  <p style="font-size:13px;color:var(--text-warning);margin:6px 0 0">{warning, one line}</p>
  <div style="display:flex;gap:8px;margin-top:14px">
    <button onclick="sendPrompt('Yes, {operation} {target}')">{Verb} {object type} ↗</button>
    <button onclick="sendPrompt('I want to change something in {target}')">Request changes ↗</button>
  </div>
</div>
<details class="rc-panel"><summary>All settings</summary>
  {repeat per group, e.g. Identity, Package, Security, Services, Pages, Item:}
  <p class="rc-group">{Group}</p>
  <div class="rc-kv"><span class="k">{Label}</span><span>{plain value, or <code>exact_id</code>}</span></div>
</details>
<details class="rc-panel"><summary>Markdown preview</summary>
  {one table per list: pages, permission_codes, runtime_services.data, runtime_services.actions:}
  <table class="rc-md"><thead><tr><th>{exact key}</th></tr></thead><tbody><tr><td><code>{exact value}</code></td></tr></tbody></table>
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
Buttons: "Create app ↗", "Update app ↗", "Publish app ↗", "Delete permanently ↗"; always "Request changes ↗". Unknown values are asked before the card, so the card shows the payload that is sent.

**Markdown fallback (only when the render procedure can't run):**
> **{Target display name}**
> {What happens} · {description}
>
> | Setting | Value |
> |---|---|
> | {Setting} | **{Plain value}** |
>
> {notable settings, joined with ·} · {warning, if any}
>
> Reply **yes** to {verb} app, or **show settings** / **show markdown** / **show JSON** to see more.

On request: settings as a two-column Markdown table, markdown as Markdown tables with exact names in backticks, JSON in a fenced ` ```json ` block.

## Mental model

- An **app** is a config item of `item_type` `app`; its `cfg_data` is the shell manifest: identity, built runtime package, claims and permission catalog, data sources, actions, pages (§1). Types: `native`, `extended`, `form`, `hosted` (§7).
- Lifecycle: **saved draft** (`create` / `update`) → **published** (`publish`, a separate stage). Users only ever see the published record (§10); nothing they open reads the draft (§1).
- Creating an app also creates two app-scoped starter roles, `app_<s>_user` and `app_<s>_admin`, and assigns the creator `app_<s>_user` (§8.4).
- `permission_codes` is the app's catalog of codes the role editor offers for this app's roles (§6.5).
- A save that adds a page view code (`<page_slug>.view`) also grants it to the app's two starter roles in the same save (§6.5, §8.4).
- The role editor reads the **saved draft**, so a save changes it at once, without publishing (§6.5).
- Deleting the app removes it for good, with its catalog (§8.6, P7).
- Opening an app needs the app's own code `app.access` (§10.2); `app.view` is the item-read code for authoring reads (§3.3).

## Prerequisites

- The Pivotly MCP server connected; the tool appears as `config-item_app` (no server prefix). The tenant comes from the MCP request's `x-tenant-id` header; request headers are not tool inputs.
- Permissions (§3.3): `app.view` to read drafts, `app.create`, `app.edit`, `app.delete`, `app.publish` for the writes (unless an item grant decides). A save that adds an enabled `<page_slug>.view` code for a listed page also needs `role_permission.create` or ACL manage on the app (§6.5, §14.6).
- `native` / `extended` apps need a built package already uploaded: `runtime_package.path` is the id (UUID) of the Files folder holding `entry_file` (§6.3).
- `form` apps need their app pages saved first (§8.4 Notes), through the `manage-app-page` skill.
- Never send `version`, an `id` on create, or `acl_required: true` on create (§6.1).

## Tool `config-item_app`

Input `{ operation, validate_schema_as?, args, confirm_irreversible? }`. Annotations: not read-only, destructive. Results are the raw API response (§4); no output schema is published, so read the result before chaining.

| Property | Type | Required | Notes |
|---|---|---|---|
| `operation` | string enum | yes | `get_by_slug` \| `get` \| `list` \| `create` \| `update` \| `soft_delete` \| `publish` \| `list_mine` \| `resolve` \| `validate_schema` |
| `validate_schema_as` | `create` \| `update` | with `validate_schema` only | refused with any other operation |
| `args` | object | — (omitted = `{}`) | the fields below, per operation |
| `confirm_irreversible` | boolean | `soft_delete`: yes, `true` | refused on every other call |

| Operation | Endpoint | Side effects | `args` |
|---|---|---|---|
| `get_by_slug` | §8.1 | read | `slug` (exact) |
| `get` | §8.2 | read | `id` (UUID) |
| `list` | §8.3 | read | `fetchType`, `page`, `pageSize`, `slugContains`, `search`, `area`, `unclassified`, `include_locked`, `sortModel`, `filterModel` |
| `create` | §8.4 | ⚠️ writes draft, creates starter roles | `data` (`parameters.id` forbidden) |
| `update` | §8.5 | ⚠️ replaces draft fields | `id`, `data`, `parameters?` (`id` = `args.id`) |
| `soft_delete` | §8.6 | ⚠️⚠️ permanent delete | `id` only (+ `confirm_irreversible: true`) |
| `publish` | §9.1 | ⚠️ makes the draft live | `app_slug` |
| `list_mine` | §10.1 | read | none |
| `resolve` | §10.2 | read | `app_slug` |
| `validate_schema` | none | read, writes nothing | the `args` of `create` / `update` |

### Reads: `get_by_slug`, `get`, `list`

- `get_by_slug` / `get` return the draft row in **camelCase** (`id`, `version`, `slug`, `cfgData`, `area`, `aclRequired`, `access { can_view, can_edit, can_publish, can_delete, … }`). `id` feeds `update` / `soft_delete`; `cfgData` is the base of an update's `cfg_data`. `get` checks view access before the type: an id of another viewable type answers `404` `Config item type mismatch…` (§8.2).
- `list`: `fetchType` `paginated` (default) or `list` (every match); `page` ≥ 0 (default 0), `pageSize` 1–100 (default 25); `sortModel` `[{ field, sort: asc|desc }]`; `filterModel` `{ items: [{ field, operator, value? }], logicOperator?, quickFilterValues?, quickFilterLogicOperator? }` or a bare items array. The tool takes them structured and JSON-encodes them on the wire (§5.2, §5.3). Rows carry no `access`; `pagination { page, page_size, total_records }`. `include_locked: true` adds restricted apps as locked rows `{ id, slug, name, item_type, area, access: { can_view: false } }` (§5.4). Default order `createdAt` desc.
- Errors: `404` `NOT_FOUND` (missing, or not viewable) → check the slug, offer `list`; `403` `ACCESS_DENIED` on a restricted app → name `meta.restricted_by` managing roles; `500` on a non-UUID `id` (§14.17).

```json
{ "operation": "get_by_slug", "args": { "slug": "app-order-desk" } }
```

### `create` ⚠️

**Slug check before create (S1).** Once the slug is chosen, and before `validate_schema` and the create Review card, call `pivotly_check_slug` with `{ "slug": "<slug>" }`. It is a read: no card, no approval. Slugs are unique across every config item type, and a deleted item keeps its slug, so a `get_by_slug` on this type alone is not enough. `taken` → name each holder (item type, name, deleted or not), propose a free slug and check it again; no create card. `unknown` → say which types could not be checked (`not_checked`) and add that as a warning line on the card. `available` → go on. The create can still be refused as a duplicate; then follow the error table.

- `args.data`: `slug` (= `cfg_data.identity.app_slug`, pattern `^[a-z][a-z0-9_-]{0,127}$`, no prefix required, §7), `item_type: "app"`, `cfg_data` (see "The manifest"), optional `name` (→ slug), `description`, `enabled` (→ `true`), `area` (published, active Functional Area codes), `acl_required` (only `false`), `parent_item_id`, `full_path` (→ slug) (§6.1).
- The platform appends `{ code: "app.access", … }` to `permission_codes` when missing (§6.5); this skill sends it anyway (P1, P2). The tool requires a non-empty `permission_codes` when `claims` has entries (tool listing).
- Result `201`, `message` `success`, `meta { action: "insert", id, slug, version: 1 }`, `data` the stored row in **snake_case** (`cfg_data`, `is_deleted`, …). Starter roles are created in the same transaction; nothing is published (§8.4).

Example (a `native` app with one action and one page; the page's saved `security.required_claims` is assumed to hold only its view code and it has no actions, so P2 gives exactly these three codes):
```json
{ "operation": "create", "args": { "data": {
  "slug": "app-order-desk", "item_type": "app", "name": "Order Desk",
  "description": "Order intake and tracking.", "area": ["sales"],
  "cfg_data": {
    "schema_version": "1.0", "app_type": "native",
    "identity": { "app_slug": "app-order-desk", "name": "Order Desk", "description": "Order intake and tracking." },
    "runtime_package": { "package_type": "spa", "file_storage_location_slug": "default", "path": "3f1c2b7e-5a4d-4e8f-9b21-6c0d7e9a1f35", "entry_file": "index.html" },
    "security": {
      "claims": ["app.access", "orders.approve"],
      "permission_codes": [
        { "code": "app.access", "object": "app", "action": "access", "description": "Open Order Desk" },
        { "code": "orders.approve", "object": "orders", "action": "approve", "description": "Approve an order" },
        { "code": "apg-order-list.view", "object": "apg-order-list", "action": "view", "description": "See the Orders page" }
      ]
    },
    "runtime_services": {
      "data": [{ "source_type": "domain", "domain": "customer" }],
      "actions": [{ "action_key": "approve_order", "action_type": "workflow", "slug": "wfl-approve-order", "required_claim": "orders.approve" }]
    },
    "pages": [{ "page_slug": "apg-order-list", "path": "/orders", "label": "Orders", "show_in_menu": true, "display_order": 10 }]
  } } } }
```
`apg-order-list.view` is a page view code for a listed page, so this save also grants it to the starter roles and needs `role_permission.create` or ACL manage on the app (§8.4, §6.5).

### `update` ⚠️

- `args.id` (from a read) + `args.data` with `slug` (the **stored** slug; it never changes) and `item_type: "app"` on every call (§8.5). Other fields optional: left out = kept; `null` empties a nullable field; `cfg_data` and `area` are replaced whole (§6.1). When `cfg_data` is left out the stored one is re-validated; this skill always sends it complete (P1).
- `name` / `full_path` are trimmed and must not be blank; `enabled` must not be `null` (`409` `23502`). `area: []` clears areas. The stored area list is re-checked on every update (`FA_NOT_PUBLISHED`, §6.1).
- Result `200`, `meta.action` `update` (`insert` if the id named nothing and the app was created). `version` +1 on every call, no concurrency check (§14.7). "Saved, access lost": `meta.access_lost: true` when an `acl_required` / `acl_grant` / `area` change took away the caller's view (§8.5).
- Turning `acl_required` on needs manage and an `acl_grant { role_id, view, execute, edit, publish, delete, manage: "allow" }` (or a role already holding manage) (§6.1, §8.5 rows 32–34).

```json
{ "operation": "update", "args": { "id": "6b0f4f1e-2c3d-4a5b-8c7d-9e0f1a2b3c4d", "data": { "slug": "app-order-desk", "item_type": "app", "cfg_data": { "…": "the complete manifest, permission_codes included" } } } }
```

### `soft_delete` ⚠️⚠️ (permanent)

- Despite its name it **permanently** deletes the item with `args.id`, its published record and every grant on it; history, the app's roles (starter roles included, with their claims and assignments) and its app pages stay (§8.6, P7). No restore.
- **The path's item type is not checked**: any item with that id is deleted (§8.6, §14.4). Take the id only from an app read of this conversation.
- Sends no `data` or `parameters` (a body is checked and then ignored, §8.6, P7). Needs `confirm_irreversible: true` on the approved call only.
- Result `message` `delete`, `data { id, item_type, slug, version }`. A second call answers `404`. A later app with the same slug gets no new starter roles (codes taken) and the old roles apply to it (§8.6).

```json
{ "operation": "soft_delete", "confirm_irreversible": true, "args": { "id": "6b0f4f1e-2c3d-4a5b-8c7d-9e0f1a2b3c4d" } }
```

### `publish` ⚠️

- `args.app_slug`. Copies the saved draft to the published record as it is: no re-validation, claims not compared with the catalog (§9.1). Published: `app_type`, `system`, name, description, `runtime_package`, `security`, `runtime_services`, `pages`, `offline`, `version`; not `multi_tenant` or `hosting`.
- `form` apps: every listed page is published as an app page in the same transaction; one missing or unpublishable page fails the whole publish with `409` `23514` `page publish failed for "<page_slug>": <reason>` and nothing is published (§9.1, P11).
- `hosted` apps are always refused here (`400` `REQUIRED` `publication_id is required to publish a hosted app`, §14.11): say so instead of calling.
- Result `message` `App published`, `data { pub_id, app_slug, system, version, pages_published }`. Unknown or unviewable slug → `500` `APP_NOT_FOUND` (§14.10).

```json
{ "operation": "publish", "args": { "app_slug": "app-order-desk" } }
```

### Runtime reads: `list_mine`, `resolve`

- `list_mine`: published apps whose `app.access` the caller holds, ordered by `name`: `[{ slug, name, description, first_page_slug }]`; drafts never appear (§10.1).
- `resolve` (`args.app_slug`): the published app as the caller sees it, in the raw envelope `{ result, message, error_message, error_code, error_detail, meta, data }` (§4.4). `data`: `app { schema_version, app_type, system, identity, runtime_package, offline, pages[] + visible }`, `runtime_config`, `claims { "<code>": true|false }`, `data_access[]`, `actions [{ action_key, enabled }]` (§10.2). Errors: `APP_NOT_FOUND` (404, not published), `APP_ACCESS_DENIED` (403, no `app.access`), `DATA_SOURCE_UNRESOLVED` (500, e.g. an unpublished domain; `data.unresolved` names it).
- Both decide with no tenant: codes on tenant-scoped roles never count here (§14.12). A page is `visible` only when its app page is published and every published `required_claims` entry is granted (§10.2).

### `validate_schema`

Read-only, writes nothing, needs no card, crosses no stage. Runs exactly the input checks of `create` or `update` on the `args` that operation would get.
- **Only if the live tool lists it** (its `operation` enum at run time). If not, or a call is rejected because `operation` doesn't accept it, skip every validation step for the rest of the conversation and go straight to the card; never report that as a payload problem.
- Call `{ "operation": "validate_schema", "validate_schema_as": "create", "args": { … exact create args … } }`. Leave `confirm_irreversible` out.
- **Passed** (result text starts with `validation: passed`): show the card for the same `args`, optionally with one muted line from `not_checked` ("Checked before saving · uniqueness, references and permissions are checked when it saves").
- **Rejected** (each issue with its path, e.g. `args.data.cfg_data.identity.app_slug: …`): no card. Fix mechanical issues yourself (a documented default, `identity.app_slug` = `slug`, `schema_version` as the string `"1.0"`, your own type mistake). A fix that changes a value the user gave or what they asked for (their slug, a page, a claim, a data source): show it and ask first. Validate again; after 3 failed rounds, stop and report.
- A pass never replaces the yes, and the write can still fail on stored-state rules (slug uniqueness, area publication, permissions, starter roles).

## The manifest (`cfg_data`)

Allowed top-level keys only: `schema_version`, `app_type`, `system`, `multi_tenant`, `offline`, `identity`, `runtime_package`, `security`, `runtime_services`, `pages`, `hosting` (§6.2).

| Key | Rule |
|---|---|
| `schema_version` | the string `"1.0"` (a number fails, §14.14) |
| `app_type` | `native` \| `extended` \| `form` \| `hosted` |
| `system` | optional, `^[a-z][a-z0-9_-]{0,127}$`; empty → `core` |
| `multi_tenant`, `offline` | optional boolean or `null` (→ `false`). `multi_tenant: true` makes the Portal role editor offer tenant-scoped roles (§6.2) |
| `identity` | `{ app_slug (= slug), name, description }`, all non-empty (§6.2.1) |
| `runtime_package` | `native` / `extended` only: exactly `{ package_type, file_storage_location_slug, path, entry_file }`, non-empty; `path` = Files folder id (UUID) (§6.3) |
| `hosting` | `hosted` only (refused otherwise, `null` included): `{ auth_mode, shape, api_port?, spa_fallback?, runtime?, start_command?, app_files?, ui_files?, variables? }` (§6.4) |
| `security` | `{ claims, permission_codes }`. `claims`: `<object>.<action>` strings (may be empty). **`permission_codes` always sent (P1)**: entries `{ code, object, action, description?, enabled? }`; build it by P2–P4 with `references/permission-codes.md` (§6.5, §6.8) |
| `runtime_services` | `{ data, actions }`, both arrays. Data source `{ source_type: domain\|view\|file_set, domain }` (domain) or `{ source_type, source_slug }` (view, file_set), unique. Action `{ action_key (unique), action_type, slug, required_claim }`; `action_type` one of `pe_action`, `workflow`, `prompt`, `script`, `record_insert`, `record_update`, `record_delete`, `file_upload`, `file_download`, `route`; keys `placement`, `disabled_reason`, `api_endpoint`, `execute`, `enabled`, `domain` refused (§6.6) |
| `pages` | array (may be empty) of `{ page_slug (unique), path (unique), label, show_in_menu, display_order (integer) }`; `required_claims`, `claims`, `allowed_roles`, `visible`, `source_ref`, `component`, `layout`, `tabs`, `actions` refused (claims live in the app page). Not checked against app pages at save (§6.7). For `form` apps, build entries by the Form apps section (P8) |

Minimal `form` app manifest (no pages yet): `{ "schema_version": "1.0", "app_type": "form", "identity": { "app_slug": "app-order-desk", "name": "Order Desk", "description": "Order intake and tracking." }, "security": { "claims": ["app.access"], "permission_codes": [{ "code": "app.access", "object": "app", "action": "access", "description": "Open Order Desk" }] }, "runtime_services": { "data": [], "actions": [] }, "pages": [] }`.

## Form apps (Portal rules, P8–P11)

These are the Portal's Form App editor and runtime rules, decided as skill policy. The platform checks neither `pages[]` nor `claims` against the app pages at save (§6.5, §6.7); publish runs the app-page publish, as the caller, for every listed page and fails as a whole when one fails (§9.1).
- **P10 · Prefix.** Every `page_slug` a `form` app lists starts with `apg-form-app-`: the Portal opens a page in its Form App page editor only with that prefix. The app slug takes no prefix. A listed page without it: say so on reads and cards (the Portal opens it in the general page editor) and offer a prefixed replacement through `manage-app-page`, then an update that lists it instead. Never remove or replace a listed page without a yes.
- **P8 · A `pages[]` entry**, from the app page read with `config-item_app-page` `get_by_slug`: `page_slug` = the page's slug; `label` = its `identity.name`; `show_in_menu` `true` unless the user wants it hidden; `display_order` `10`, `20`, `30`… in page order (a new page: highest stored + `10`); `path` `/<page_slug>`, or `/<page_slug>/:recordId` for a `form` page bound to a process (`pe_selection`) or to a form whose `form_type` is `edit` or `detail` (read with `config-item_form` `get_by_slug`); never a record part on `table` / `table_form` pages. A user-chosen record parameter (e.g. `:orderId`) is kept. Only entries for pages the user adds or changes are rebuilt; others stay as stored. The Form App runtime links pages by `page_slug`; only the Portal editor reads `path`.
- **P9 · `security.claims`** = `app.access` plus every entry of each listed page's saved `security.required_claims`, each once, in page order; rebuilt on every `create` and `update` of a `form` app. On `update`, a stored claim no listed page requires any more is shown in the Changes row as "no longer used by any page" and dropped. A page that can't be read gets `<page_slug>.view` only, and the card says whose claims are missing. The permission codes are then built from these claims (P2).
- **P11 · Before publishing**, read every distinct `page_slug` with `config-item_app-page` `get_by_slug`. A missing page is shown and the card is not offered until the user creates the page or removes the entry. The card lists every page that goes live with the app.

## Shared mechanics

- **Case mix (copy as is).** Saves take snake_case `data` (`cfg_data`, `full_path`, `acl_required`); reads (`get_by_slug`, `get`, `list`) return camelCase rows (`cfgData`, `fullPath`, `aclRequired`) while save results return snake_case rows; `list` query keys are camelCase (`fetchType`, `pageSize`, `slugContains`, `sortModel`, `filterModel`) beside snake_case `include_locked`. When updating from a read, put `cfgData`'s content under `cfg_data`.
- **Envelope** (all but `resolve`): `{ data, meta, status, error, message?, pagination? }`; errors `{ data: null, meta, status, error: true, message, details, error_code }` (§4). `resolve` uses the raw envelope (§4.4).
- **App validation failure:** `400` `INVALID`, `message` `Validation failed`, `details[]` `{ path, code, detail, severity, remediation, current?, proposed? }`, every error at once (§6.8). Fix all listed paths in one round.
- **Filters:** `%` and `_` in `search`, `slugContains`, pattern values and quick-filter values are wildcards (§14.16).

## Workflows

### Find / read an app
1. `get_by_slug` (exact slug) or `list` with `search` / `slugContains`. Show name, slug, type, version, pages, areas, `access`.
2. No `permission_codes` in `cfgData.security`: say once that its roles' permission catalog is empty and offer the Update workflow; no save without a yes (P6).
3. `form` app: flag listed pages without the `apg-form-app-` prefix (P10).
4. Draft vs live: the read is the draft; for what users see, `resolve` (needs the caller's `app.access`).

### Create an app (`native`, `extended`, `hosted`, or `form` with pages already saved)
1. Gather: slug, name, description, `app_type`, package (`native` / `extended`: folder id + entry file) or `hosting` (`hosted`), claims, data sources, actions, pages, areas. Ask for missing values now, never on the card. `form` app with new pages: use "Create a Form app".
2. `form` app: build `pages[]` by P8 and `security.claims` by P9 from the saved pages.
3. Slug check (S1): `pivotly_check_slug` `{ "slug": "<slug>" }`; `taken` → propose another, check again.
4. Build `security.permission_codes` (`references/permission-codes.md`).
5. Validate, only if the live tool lists `validate_schema` (otherwise step 6): `validate_schema_as: "create"` with the exact `create` args. Rejected → fix mechanical issues; ask before changing user values; validate again; after 3 rounds stop. Passed → step 6.
6. ⚠️ Preview the same payload, with the Permission codes row (P5) → Review card (render, then wait). Change requested → back to step 4.
7. `create` with exactly that payload. On error: report, propose a fix, back to step 5. Never retry unasked.
8. Report the saved `id`, `version` 1, the starter roles (§8.4). Stop. Offer: "Publish an app".

### Create a Form app (P10)
1. Plan the pages: each page the user names gets `apg-form-app-<suffix>` (suffix from the page name) without being asked; show the planned list and let the user change it. The app slug takes no prefix. No pages named → the app gets `pages: []` and "Add a page" is offered; never invent a page.
2. Create each page through the `manage-app-page` skill, each with its own card. Stop after each; continue on the next yes.
3. Run "Create an app" steps 2–8 (pages by P8, claims by P9, codes by P2). Then offer "Publish an app" (P11).

### Update an app
1. Read it (`get_by_slug`) for `id` and the stored `cfgData`. Never update an id you didn't just read (§14.2).
2. Apply the change to a full copy of the stored manifest. `form` app: rebuild entries for added or changed pages (P8) and `security.claims` (P9).
3. Refresh `security.permission_codes` (`references/permission-codes.md`): keep, add, flag; never remove without a yes (P4).
4. Validate, only if the live tool lists `validate_schema` (otherwise step 5): `validate_schema_as: "update"` with the exact `update` args (`id`, `data`). Rejected → fix / ask / validate again; after 3 rounds stop. Passed → step 5.
5. ⚠️ Preview → Review card (render, then wait), with the Changes and Permission codes rows (P5). Change requested → back to step 3.
6. `update` with exactly that payload. On error: report, propose a fix, back to step 4. Never retry unasked.
7. Report the new `version`. Stop. Offer: "Publish an app" (the live app is unchanged until then, §8.5).

### Add a page to a Form app (P10)
1. Create the page first through the `manage-app-page` skill (its Form App page rules), with its own card. Stop.
2. On a new yes, run "Update an app": add the P8 entry, rebuild `security.claims` by P9, refresh the codes by P4, new card. Stop.
3. Offer "Publish an app" (P11). Each step is its own approval; none is chained.

### Publish an app
1. `get_by_slug` the draft. `hosted` → explain it can't be published here (§14.11) and stop.
2. `form` app: read every distinct listed `page_slug` with `config-item_app-page` `get_by_slug` (P11). A missing page → show it, no card, offer to create it or remove the entry.
3. ⚠️ Card from the **saved draft**: version, type, pages going live (each, with `path` for `form` apps), claims, action count → Review card (render, then wait).
4. `publish` with `{ "app_slug": "<slug>" }`. Report `version` and `pages_published`. Offer `resolve` to see the app as the caller sees it.

### Delete an app (P7)
1. `get_by_slug` to get the `id`, and check `itemType` is `app` (delete doesn't check the type, §14.4).
2. ⚠️⚠️ Card: name, slug, id; warning "Permanent: removes the app, its published copy and the access settings granted on it. Roles, role grants and app pages stay." Button "Delete permanently ↗" → Review card (render, then wait).
3. `soft_delete` with `args: { "id": "<id>" }` and `confirm_irreversible: true`, nothing else. A refusal naming `confirm_irreversible` means nothing was sent: re-check and ask again; never add the flag unapproved.
4. Report `data.slug` and `version` from the result.

### Which apps can I open / why can't a user open it
`list_mine` for the caller's apps. For one app, `resolve`: `APP_ACCESS_DENIED` → the caller lacks `app.access` (app-scoped role with no tenant, or platform role with no app and no tenant, §3.3); `APP_NOT_FOUND` → not published; a page `visible: false` → page not published or a page claim missing.

## User phrasing → call

| User says | Call |
|---|---|
| "show me app X", "what's in the order desk app" | `get_by_slug` `{ slug }` |
| "find apps about orders", "list our apps" | `list` `{ search }` / `{ fetchType: "list" }` |
| "which permissions can I grant for this app", "what's in the app's permission catalog" | `get_by_slug`, show `cfgData.security.permission_codes` |
| "make a new app for the support team" | Create an app (or Create a Form app) |
| "add a permission to the app", "the role editor doesn't show X" | Update an app, codes by P2 / P4 |
| "the role editor says this application defines no Permission Codes yet" | Update an app (P6) |
| "add a page to my form app" | Add a page to a Form app |
| "the page doesn't show in the Form App editor" | Find / read, then P10 |
| "put the app in the sales functional area" | Update an app with `area` |
| "check this before saving", "is this app valid?" | `validate_schema` with `validate_schema_as` `create` / `update` |
| "publish the order desk", "make it live" | Publish an app |
| "is the app live yet", "what do users see" | `resolve` `{ app_slug }` |
| "which apps can I open" | `list_mine` |
| "delete that app" | Delete an app (`soft_delete`, ⚠️⚠️) |

## Errors → next action

| Error | Next action |
|---|---|
| `400` `INVALID` + `details[]` | Fix every listed path; `APP_SLUG_MISMATCH` → `identity.app_slug` = `slug`; permission-code sub-codes → `references/permission-codes.md` |
| `400` `22023` `Slug … already exists with item_type …` / `409` `23505` | Slug taken: propose another, S1 check again |
| `400` `22023` `Slug mismatch for id …` | Update sent a new slug: send the stored one (slugs never change) |
| `400` `FA_NOT_PUBLISHED` | An area code (sent or stored) is not a published, active Functional Area: drop it or publish the area (§14.1) |
| `403` `ACCESS_DENIED` (create / edit / delete / publish) | Name the missing code (`app.create`, `app.edit`, `app.delete`, `app.publish`) or grant; stop |
| `403` `ACCESS_DENIED` `role_permission.create … is required` | A new page view code needs `role_permission.create` or ACL manage on the app; the whole save rolled back (§6.5) |
| `400` `22023` `Default app role "<code>" could not be created…` | Starter role failed; report, stop |
| `409` `CFG_ITEM_LOCKED` | Transported, locked app: change it in the source environment or override the lock; stop |
| `409` `23502` | Blank `name` / `full_path` or `enabled: null` on update: fix and revalidate |
| `500` `APP_NOT_FOUND` (publish) | No draft with that slug, or not viewable: check the slug |
| `409` `23514` (publish) | A `form` page failed to publish: fix that page (`manage-app-page`), nothing went live |
| `400` `REQUIRED` (publish) | `hosted` app: can't be published here |
| `404` `NOT_FOUND` | Missing or not viewable: check slug / id |
| `500` `Internal server error` | Often a non-UUID `id` or `x-tenant-id` (§14.17) |

## Pitfalls

- **A `null` list is rejected:** send an array or nothing; this skill always sends an array (§6.5, P1).
- **Removing or disabling a code does not revoke it** from roles that hold it (backend-confirmed 2026-12-15: an update never touches the claims roles hold, and the app checks never read the catalog); hence P4 never removes silently.
- **`runtime_package.path` must be the folder id** (UUID) for the app's entry file to be served; assets are read from `<path>/assets/<file>` as a storage path (§6.3, §14.13).
- **A Form app page the app doesn't list** is not shown in the Form App editor and not published with the app (§9.1, P10).
- **The Form App runtime links pages by `page_slug`**; only the Portal editor reads `path` (P8).
- **PATCH to an unknown id creates an app** (§14.2); `cfg_data` on update replaces the stored one whole, with no deep merge (§6.1).
- **`app.view` doesn't open an app.** Opening needs `app.access`; `app.view` is the authoring read code and is checked at runtime only by the two browser-serving routes (§3.3).
- **Starter role codes can collide** (`app-orders` and `orders` map to the same code): the new app then gets no starter roles, no creator assignment and no admin grant (§14.5).
- **Tenant-scoped roles never count** for `list_mine` / `resolve` (§14.12).
- **Publishing doesn't re-validate** and, for non-`form` apps, doesn't check pages: an unpublished page just resolves `visible: false` (§14.9).
- **Numbers are parsed first:** `schema_version` must be the string `"1.0"`; `display_order: 10.0` passes as `10` (§14.14).
- **Reads show `parentItemId: null`** whatever was stored (§14.8).
- **`soft_delete` is a permanent delete** despite its name, and deletes any item type with that id (§8.6, §14.4).
