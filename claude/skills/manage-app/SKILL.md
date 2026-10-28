---
name: manage-app
description: Find, read, list, create, update, disable (soft_delete), publish and resolve Pivotly apps through the Pivotly MCP tool config-item_app, checking every save with validate_schema first. An app is a config item of item_type app that holds the shell manifest of an application (identity, built runtime package, claims, shell data sources and actions, page list) plus its Functional Areas. Use it whenever someone talks about a Pivotly app, a native, extended or form app, or an app manifest, even without naming Pivotly, e.g. make a new app for the support team, add an Orders page to app-order-desk, put the app in the sales functional area, point the app at the v2 build, publish the order desk, is the app live yet, what do I see in the app, turn off that app, why did saving my app fail, FA_NOT_PUBLISHED, APP_SLUG_MISMATCH, APP_NOT_FOUND on resolve, DATA_SOURCE_UNRESOLVED.
category: core
---

```skill
category: core
```

# Manage Pivotly apps

Drives the MCP tool `config-item_app`. The `§` numbers cite the internal app API reference (revision 2026-10-29). That document is not shipped with this skill: everything needed is here.

## Safety / confirmation policy

- **Never create, update, disable (`soft_delete`) or publish without the user's approval of a Review card** for exactly that call. One approval covers one call, never a chain.
- **Every ⚠️ step renders the Review card with `show_widget`; Markdown only when that tool is unavailable or the call fails.** End the turn after the card.
- **One stage, one gate.** Saving (`create`, `update`) never publishes (§8.5, §8.6). "Create X" ends at `create`: report the saved result and *offer* to publish. Even "create and publish it" is two gates, because the user has not yet seen what will go live. Never advance a stage unasked.
- **Validate before every create or update card** with `validate_schema`, only if the live tool lists it (see validate_schema).
- **Never invent a Functional Area slug** (`fa-…`). No MCP tool lists valid Functional Areas. Ask the user for the exact slug, or leave `area` out. On update, leave `area` out to keep the stored value unless the user names a change.
- **Resolve gaps before the card.** A card never shows a `<placeholder>`; ask for unknown values first.
- **Never retry a failed write unasked.** Report, propose a fix, re-validate, show a new card.
- `acl_required` is changed only when the user asks for it explicitly (it needs ACL administration rights, §8.6).

## Review card

Every ⚠️ step shows this card and waits for the reply. Never call the tool before it.

**Render procedure (required, in this order):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]` (platform `desktop` unless the client is mobile), silently.
3. Call `show_widget` with the HTML card below and a specific `title` such as `review_create_app_order_desk`.
4. End the turn. Don't restate the card in prose (one short line at most). Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback. Never put `<details>` or HTML in the fallback.

**Icon:** app → `ti-apps` (Tabler outline). **Summary headers:** "Setting" | "Value".

**Visible summary rows** (in this order, omit a row that has nothing): App type · Slug · Functional areas · Restricted access · Enabled · Pages (count and labels) · Claims (count) · Data sources · Actions · Package (non-form apps) · Changes (update only: what differs from the stored draft). Subtitle: `New app · {description}`, `Update · version {n} → {n+1}`, `Disable · stays published`, `Publish · version {n}`.

**Plain words** (visible summary and All settings only; Markdown preview and JSON keep exact names)
| Source value | Say |
|---|---|
| `area: ["fa-sales","fa-operations"]` | Functional areas: fa-sales, fa-operations |
| `area` absent on create, or `[]` | Functional areas: None (Unassigned) |
| `area` absent on update | Functional areas: unchanged ({stored list, or None (Unassigned)}) |
| `acl_required: false` or absent | Restricted access: No |
| `acl_required: true` | Restricted access: Yes (needs ACL administration rights) |
| `enabled: true` / `false` | Enabled: Yes / No |
| `app_type` `native` / `extended` / `form` | Native / Extended / Form (no package needed; publishing also publishes its pages) |
| `system` missing, `null` or `""` | System: core (default) |
| `multi_tenant` `true` / `false` or absent | Multi-tenant: Yes / No |
| `source_type` `domain` / `view` / `file_set` | Domain / View / File set |
| `show_in_menu: true` / `false` | in menu / hidden from menu |
| permission code `enabled: false` | not offered for new role grants |
| `runtime_package` | Package: {path}{entry_file} ({package_type}) |

Values not in this table (`action_type`, claims, slugs) are shown as the doc spells them, in `<code>`.

**All settings groups:** *Item* (slug, name, description, full path, Enabled, Functional areas, Restricted access, parent item) · *Identity* (app slug, name, description, app type, system, Multi-tenant) · *Package* · *Security* (claims, permission codes) · *Runtime services* (data sources, actions) · *Pages*.

**HTML card** (the `widget_code`; theme colors only through CSS variables, font weights 400/500). Keep the `<style>` block and the closing `<script>` exactly; fill only the `{…}` parts:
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
<h2 class="sr-only">Review card for {operation} {app slug}.</h2>
<div style="border:0.5px solid var(--border);border-radius:12px;padding:1rem 1.25rem">
  <div style="display:flex;gap:12px;align-items:flex-start">
    <i class="ti ti-apps" style="font-size:20px;margin-top:2px;color:var(--text-secondary)" aria-hidden="true"></i>
    <div>
      <p style="margin:0;font-weight:500">{identity.name}</p>
      <p style="margin:0;font-size:13px;color:var(--text-secondary)">{What happens} · {description}</p>
    </div>
  </div>
  <div style="border-top:0.5px solid var(--border);margin:14px 0 12px"></div>
  <div style="display:grid;grid-template-columns:1fr 1fr;row-gap:8px;font-size:13px">
    <span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">Setting</span><span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">Value</span>
    <span style="color:var(--text-secondary)">{Setting, e.g. Functional areas}</span><span style="font-weight:500">{plain value, e.g. fa-sales, fa-operations}</span>
  </div>
  <p style="font-size:13px;color:var(--text-secondary);margin:14px 0 0">{notable settings, joined with ·}</p>
  {only if something affects live or existing data:}
  <p style="font-size:13px;color:var(--text-warning);margin:6px 0 0">{warning, one line}</p>
  <div style="display:flex;gap:8px;margin-top:14px">
    <button onclick="sendPrompt('Yes, {operation} {app slug}')">{Verb} app ↗</button>
    <button onclick="sendPrompt('I want to change something in {app slug}')">Request changes ↗</button>
  </div>
</div>
<details class="rc-panel"><summary>All settings</summary>
  <p class="rc-group">{Group, e.g. Item}</p>
  <div class="rc-kv"><span class="k">{Label}</span><span>{plain value, or <code>exact_id</code>}</span></div>
</details>
<details class="rc-panel"><summary>Markdown preview</summary>
  <table class="rc-md"><thead><tr><th>page_slug</th><th>path</th><th>label</th><th>show_in_menu</th><th>display_order</th></tr></thead><tbody><tr><td><code>{value}</code></td><td><code>{value}</code></td><td><code>{value}</code></td><td><code>{value}</code></td><td><code>{value}</code></td></tr></tbody></table>
  {one table each for runtime_services.data, runtime_services.actions, security.permission_codes; "—" when unset; then:}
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
Buttons: "Create app ↗", "Update app ↗", "Disable app ↗", "Publish app ↗", each with "Request changes ↗". After a passed validation the card may carry one muted line: "Checked before saving · slug uniqueness, Functional Areas and permissions are checked when it saves".

**Markdown fallback (only when the render procedure can't run):**
> **{identity.name}**
> {What happens} · {description}
>
> | Setting | Value |
> |---|---|
> | Functional areas | **fa-sales, fa-operations** |
> | Restricted access | **No** |
>
> {notable settings} · {warning, if any}
>
> Reply **yes** to {verb} the app, or **show settings** / **show markdown** / **show JSON** to see more.

On request: settings as a two-column table (Setting | Value), markdown as Markdown tables with exact names in backticks, JSON in a fenced ` ```json ` block.

## Mental model

- An **app** is a config item of item type `app`. Its `cfg_data` is the shell manifest: identity, type (`native`, `extended`, `form`), DAC `system`, built `runtime_package`, `security.claims[]` and optional `security.permission_codes[]`, shell `runtime_services.data[]` / `runtime_services.actions[]`, and `pages[]` (routing and navigation only) (§1).
- Outside `cfg_data` the item carries `slug`, `name`, `description`, `full_path`, `enabled`, `area` (Functional Area slugs) and `acl_required` (§6.1).
- **Lifecycle:** author the draft (`create`, `update`, `soft_delete`) → **publish** copies the stored draft to the published runtime record → **resolve** reads the published record for the signed-in user (§1). Resolve never reads the draft.
- Identity: `slug` (immutable, unique across all config item types) and `id` (UUID, assigned on create). `update` and `soft_delete` take the `id`; `publish` and `resolve` take the slug as `app_slug`.
- Declaring a claim, data source or action grants nothing; runtime APIs enforce permissions on every call (§1).

## Prerequisites

- The `config-item_app` tool is connected and the user is signed in (Pivotly authenticates the user with `Authorization: Bearer <JWT>`; the tool handles this, never ask for or print a token).
- Permission codes on object `app` (§3.2): `app.list` (filter, list), `app.view` (get, get_by_slug), `app.create`, `app.change` (update), `app.delete` (soft_delete), `app.publish`, `app.resolve`. Resolve also needs `app.access` in the app's scope.
- The tool takes the tenant from the MCP request's `x-tenant-id` header and sends no `x-app-slug`, so app-scoped roles count only on `resolve` (tool description). Headers are not tool inputs.

## The tool: `config-item_app`

Input `{ operation, validate_schema_as?, args }`; only `operation` is required, `args` omitted = `{}`. Results are the raw API response (tool description). No output schema or annotations are published: the response shapes below come from the reference doc, and side effects are classified from it.

| `operation` | API (§) | Permission | Side effects |
|---|---|---|---|
| `filter` | GET /v3/config-items?itemType=app (§8.1) | `app.list` | read-only |
| `get_by_slug` | GET /v3/config-items/app/by-slug/{slug} (§8.2) | `app.view` | read-only |
| `get` | GET /v3/config-items/app/{id} (§8.3) | `app.view` | read-only |
| `list` | GET /v3/config-items/app (§8.4) | `app.list` | read-only |
| `validate_schema` | none (runs `create`/`update` input checks) | none | read-only, writes nothing |
| `create` | POST /v3/config-items/app (§8.5) | `app.create` | ⚠️ creates a draft |
| `update` | PATCH /v3/config-items/app/{id} (§8.6) | `app.change` | ⚠️ replaces the draft; unknown id creates |
| `soft_delete` | DELETE /v3/config-items/app/{id} (§8.7) | `app.delete` | ⚠️ disables the draft only |
| `publish` | POST /v3/native-apps/{app_slug}/publish (§9.1) | `app.publish` | ⚠️ makes the draft live (form apps: pages too) |
| `resolve` | GET /v3/native-apps/{app_slug}/resolve (§10.1) | `app.resolve` | read-only |

### filter — exact-match lookup (read-only)
| `args` | Type | Req. | Notes |
|---|---|---|---|
| `itemType` | string | yes | exactly `app` (missing → 403) |
| `id`, `createdBy`, `modifiedBy`, `parentItemId` | string | no | must be UUIDs, else 500 |
| `slug`, `name`, `description`, `fullPath` | string | no | exact, case-sensitive |
| `version`, `depth` | number | no | whole numbers |
| `enabled`, `isDeleted` | boolean | no | |
| `page` | number | no | ≥ 1, 1-based, default 1 |
| `limit` | number | no | ≤ 100, default 25; negative → 500 |

Returns `data[]` of rows in the camelCase read shape; no sort order, no `pagination` (§5.1). Example: `{ "operation": "filter", "args": { "itemType": "app", "slug": "app-order-desk" } }`.

### get_by_slug / get — one app (read-only)
- `get_by_slug`: `args.slug` (required, exact, case-sensitive). 404 `app with slug "<slug>" not found`.
- `get`: `args.id` (required UUID; non-UUID → 500 `Failed to fetch config item`). 404 `Config item not found`, or `Config item type mismatch: expected app, got <item type> not found`.
- Both return `data` as one row (camelCase): `id`, `itemType`, `isDeleted`, `version`, `enabled`, `parentItemId` (always `null` on reads), `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData` (full), `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`, `area`, `aclRequired`. Disabled apps are returned too.
- Fields that feed later calls: `id` (update, soft_delete), `slug` (all writes, publish, resolve), `version` (publish card), `cfgData` (base for update), `area` and `aclRequired` (kept on update).

### list — search, sort, page (read-only)
| `args` | Type | Notes |
|---|---|---|
| `fetchType` | `list` \| `paginated` | default `paginated`; `list` returns all rows, `page`/`page_size` come back `null` |
| `page` | number | 0-based, default 0 |
| `pageSize` | number | 1–100, default 25 |
| `slugContains` | string | case-insensitive substring of `slug`; `%` `_` are wildcards |
| `search` | string | case-insensitive substring of `name` or `slug` |
| `sortModel` | array `[{ field, sort: asc \| desc }]` | the tool JSON-encodes it; default `createdAt` desc |
| `filterModel` | array of items, or `{ items?, logicOperator?, quickFilterValues?, quickFilterLogicOperator? }` | item `{ field, operator, value? }`; the tool JSON-encodes it |

Fields for sort/filter: the camelCase read fields above (`area`, `aclRequired` included). Operators: `contains`, `doesNotContain`, `startsWith`, `endsWith` (string value), `equals`, `is`, `=`, `doesNotEqual`, `not`, `!=`, `>`, `>=`, `<`, `<=`, `after`, `onOrAfter`, `before`, `onOrBefore`, `isEmpty`, `isNotEmpty`, `isAnyOf` (non-empty array). `quickFilterValues` match `name`, `slug`, `description`, `fullPath`. Unknown fields, or an invalid model, are ignored silently; a value of the wrong type for its field fails with 500 `Failed to fetch config items` (§5.2). Returns `data[]` plus `pagination { page, page_size, total_records }`.

Example: `{ "operation": "list", "args": { "search": "order", "sortModel": [{ "field": "name", "sort": "asc" }], "filterModel": { "items": [{ "field": "enabled", "operator": "is", "value": true }] } } }`.

## validate_schema

Read-only, writes nothing, needs no confirmation, crosses no stage. It runs the input checks of the operation named in `validate_schema_as` (`create` or `update`) on the `args` that operation would be sent.

- **Only if the live tool lists it.** Check the tool's `operation` enum as the client shows it now. If `validate_schema` is missing, or a call is rejected because `operation` does not accept it, skip every validation step for the rest of the conversation and go straight to the Review card. Never report that as a payload problem.
- Call: `{ "operation": "validate_schema", "validate_schema_as": "create", "args": { …exactly the create args… } }` (for update, `args` includes `id`).
- **Passed** (result text starts with `validation: passed`): show the card for the same `args`.
- **Rejected** (an error listing each issue with its path): no card. Fix mechanical issues yourself (a missing key with a documented default, `identity.app_slug` = `slug`, your own type mistake such as `display_order: 10.0` → `10`). A fix that changes a value the user gave or what they asked for (their slug, a page, a claim, the app type) is shown in plain words and asked first. Validate again; after 3 failed rounds, stop and report the remaining issues.
- A pass never replaces the user's approval, and the write can still fail: slug uniqueness, Functional Area publication, `acl_required` rights and permissions are checked only when the write runs.

## Item fields (`args.data`, §6.1)

Save fields are snake_case; reads return camelCase; save responses return snake_case.

| `data.` | Type | Create | Update |
|---|---|---|---|
| `slug` | string | required; `^[a-z][a-z0-9_-]{0,127}$`, equals `cfg_data.identity.app_slug`, unique across every config item type | required; must equal the stored slug (slugs never change) |
| `item_type` | string | required, `app` | required, `app` |
| `cfg_data` | object | required (below) | required; **replaces the stored `cfg_data` whole** |
| `name` | string ≤ 255 | absent or `""` → the slug; `null` rejected | absent: unchanged; blank → 409 `23502` |
| `description` | string ≤ 1000 or null | default `null` | absent: unchanged; `null` or blank clears |
| `full_path` | string ≤ 500 | absent or `""` → the slug | absent: unchanged; blank → 409 `23502` |
| `parent_item_id` | UUID | default `null` | absent: unchanged |
| `enabled` | boolean or null | default `true` | absent: unchanged; `null` → 409 `23502` |
| `area` | string[] | default `[]` | absent: **keeps the stored value**; `[]` clears; a list replaces |
| `acl_required` | boolean | `false` or absent only | absent or unchanged: no check; a change needs ACL administration |
| `version` | integer | ignored (never send) | ignored; every save adds 1, last write wins |
| `id` | UUID | forbidden | optional, must equal `args.id` |

**`area` (Functional Areas).** An array of published, active Functional Area slugs (`fa-…`), outside `cfg_data`. Stored de-duplicated, sorted, blanks dropped. A slug that is not a published, active Functional Area fails with 400 `22023` and `Unknown or unpublished Functional Area(s): <slugs>. Code: FA_NOT_PUBLISHED`, naming the bad slugs. On `update` and `soft_delete` the **stored** `area` is re-checked even when the request leaves `area` out (§8.6 step 6). No MCP tool lists the valid slugs: ask the user, never invent one.

**`acl_required`.** Defaults to `false`. On `create`, `true` fails with 400 `ACL_MANAGE_GRANT_REQUIRED` (`A new item cannot be created with acl_required=true; grant manage on it first, then restrict it.`). On `update`, a change needs `acl.manage` (and manage access on the item when it is already restricted); turning it on also needs an effective manage Allow on the item, else 403 `42501` with `ACCESS_DENIED` or `ACL_MANAGE_GRANT_REQUIRED` (§8.6).

## cfg_data (§6.2–§6.7)

Checked on every create, update and soft_delete; all problems come back together (400 `Validation failed`, `error_code` `INVALID`, `details[]` with `path`, `code`, `detail`, `severity`, `remediation`, sometimes `current`/`proposed`). "Blank" means `null` or `""`; whitespace-only passes unless stated. Send strings for text values.

| Key | Req. | Rule | Code on failure |
|---|---|---|---|
| `schema_version` | yes | exactly `1.0` | `REQUIRED`, `VALUE` |
| `app_type` | yes | `native`, `extended`, `form` | `REQUIRED`, `INVALID_APP_TYPE` |
| `system` | no | `^[a-z][a-z0-9_-]{0,127}$` when non-blank (whitespace-only fails); blank → publish/resolve use `core` | `INVALID_SYSTEM` |
| `multi_tenant` | no | boolean or null; absent/null means `false`; stored with the draft, **not published** | `INVALID_MULTI_TENANT` |
| `identity` | yes | `{ app_slug, name, description }`, all non-blank; `app_slug` matches the slug pattern and equals `data.slug`; other keys stored, not published | `REQUIRED`, `VALUE`, `APP_SLUG_MISMATCH` |
| `runtime_package` | yes unless `form` | exactly `package_type`, `file_storage_location_slug`, `path`, `entry_file`, each non-blank; points at the **built** package; any other key rejected; not checked at all for `form` | `INVALID_RUNTIME_PACKAGE` |
| `security` | yes | `claims`: array (may be empty) of `<object>.<action>` strings, pattern `^[a-z0-9][a-z0-9_-]*\.[a-z0-9][a-z0-9_-]*$`; optional `permission_codes` (below); other keys kept | `REQUIRED`, `INVALID_CLAIM_FORMAT` |
| `runtime_services` | yes | `data` and `actions` arrays (may be empty); other keys kept | `REQUIRED` |
| `pages` | yes | array (may be empty) | `REQUIRED` |
| any other key | — | rejected | `INVALID` |

**`security.permission_codes[]`** entry: `code` (claim pattern, lowercase, two segments, no wildcard, unique in the array), `object` and `action` (equal to the code's segments), optional `description` (string or null), optional `enabled` (boolean, absent = `true`); any other key rejected. Codes: `INVALID_PERMISSION_DEFINITION`, `DUPLICATE_PERMISSION_CODE`. Defining a code grants nothing; `enabled: false` only stops it being offered for new role grants (§6.5).

**`runtime_services.data[]`** (shell data source): only `source_type` (`domain`, `view`, `file_set`), plus `domain` for `domain` sources or `source_slug` for `view`/`file_set` (the other key must be blank). No two entries with the same type and target. Codes: `INVALID_DATA_SOURCE_SHAPE`, `DUPLICATE_DATA_SOURCE`.

**`runtime_services.actions[]`**: exactly `action_key` (unique), `action_type` (`pe_action`, `workflow`, `prompt`, `script`, `record_insert`, `record_update`, `record_delete`, `file_upload`, `file_download`, `route`), `slug` (the target; for record actions the domain name), `required_claim` (claim pattern). `placement`, `disabled_reason`, `api_endpoint`, `execute`, `enabled`, `domain` and any other key are rejected. Codes: `INVALID_ACTION_SHAPE`, `INVALID_CLAIM_FORMAT`, `DUPLICATE_ACTION_KEY`.

**`pages[]`**: `page_slug` and `path` (non-blank, each unique), `label` (non-blank), `show_in_menu` (JSON boolean), `display_order` (integer written as `10`, not `10.0`; lower first). `required_claims`, `claims`, `allowed_roles`, `visible`, `source_ref`, `component`, `layout`, `tabs`, `actions` are rejected: page claims belong to the app page, and `visible` is calculated at resolve. Other keys are kept. Codes: `INVALID_PAGE_SHAPE`, `DUPLICATE_PAGE_SLUG`, `DUPLICATE_PAGE_PATH`.

Not checked at save: whether referenced pages, domains, views, file sets, storage locations or action targets exist, or whether `security.claims[]` covers the claims pages and actions use (§6.8).

Minimal `form` app `cfg_data`: `{ "schema_version": "1.0", "app_type": "form", "identity": { "app_slug": "app-intake-forms", "name": "Intake Forms", "description": "Forms for new customer intake." }, "security": { "claims": ["app.access"] }, "runtime_services": { "data": [], "actions": [] }, "pages": [] }`.

## create ⚠️

Creates one draft (version 1). Nothing is published. Not idempotent: repeating it fails with 409. Confirm with a Review card first.

```json
{ "operation": "create", "args": { "data": {
  "slug": "app-order-desk", "item_type": "app", "name": "Order Desk",
  "description": "Review and route incoming orders.", "area": ["fa-sales"],
  "cfg_data": { "schema_version": "1.0", "app_type": "native", "system": "core", "multi_tenant": false,
    "identity": { "app_slug": "app-order-desk", "name": "Order Desk", "description": "Review and route incoming orders." },
    "runtime_package": { "package_type": "react_vite", "file_storage_location_slug": "file-store-default", "path": "apps/app-order-desk/v1/", "entry_file": "index.html" },
    "security": { "claims": ["app.access", "apg-order-inbox.view", "file.write"] },
    "runtime_services": { "data": [{ "source_type": "domain", "domain": "order" }],
      "actions": [{ "action_key": "upload_document", "action_type": "file_upload", "slug": "order-documents", "required_claim": "file.write" }] },
    "pages": [{ "page_slug": "apg-order-inbox", "path": "/inbox", "label": "Inbox", "show_in_menu": true, "display_order": 10 }] } } } }
```
(`fa-sales` only if the user named it as a published Functional Area.) Success: HTTP 201, `data` is the stored row (snake_case), `meta { action: "insert", id, slug, version, item_type }`. Keep `data.id`.

Errors → next action:
| Error | Next action |
|---|---|
| 409 `23505` `Slug "<slug>" already exists. Provide _parameters.id …` | An app has this slug (maybe disabled). Offer to update it instead (`update` with that id). |
| 400 `22023` `Slug "<slug>" already exists with item_type "<item type>"; cannot save as "app".` | Slug belongs to another config item type; ask for another slug. |
| 400 `FA_NOT_PUBLISHED` | Show the named slugs; ask the user for corrected slugs or to leave `area` out. |
| 400 `ACL_MANAGE_GRANT_REQUIRED` | Drop `acl_required: true`; restrict later with `update`. |
| 400 `INVALID` | Read `details[]`; fix as in validate_schema; re-validate; new card. |
| 400 request validation (`Schema validation error`, field messages) | Fix the field named in `details[].field`. |

## update ⚠️

Replaces the stored draft (`args.id` + `args.data`), adds 1 to the version, and never changes the published app. Always take `args.id` from a read: **an `id` no item has creates a new app** with that id (HTTP 200, `meta.action: "insert"`). Send the stored `slug`, `item_type: "app"` and the **complete** `cfg_data` (start from the stored `cfgData`, apply the change). Leave `area` and `acl_required` out unless the user asked to change them. A disabled app stays disabled unless `enabled: true` is sent. Success: HTTP 200, `meta.action: "update"`.

Errors (besides the create ones): 400 `Slug mismatch for id <id> (…)` → send the stored slug; 400 `Item type conflict for slug …` → the id is not an app; 400 `ID mismatch between URL and body.` → `parameters.id`/`data.id` must equal `args.id`; 400 `FA_NOT_PUBLISHED` → see Troubleshooting; 403 `42501` `ACCESS_DENIED` / `ACL_MANAGE_GRANT_REQUIRED` → the user lacks ACL administration rights for an `acl_required` change, leave it out or ask an administrator; 409 `23502` → `name`/`full_path` blank or `enabled: null`; 500 `Internal server error` → `args.id` is not a UUID.

## soft_delete ⚠️

Saves the app again with `enabled: false` (§8.7). The app stays stored, readable and listed (`isDeleted: false`), the slug stays taken, and **the published app keeps resolving**. Nothing in this tool removes or unpublishes an app. `args.id` required; `args.data` optional (defaults to the stored slug and `cfg_data`; any `area`/`acl_required` sent follow the update rules). Success: HTTP 200, `data.enabled: false`, version + 1. The full validation runs on the stored `cfg_data`, and the stored `area` is re-checked, so an invalid stored app cannot be disabled until fixed. Errors: 404 `Config item not found`, 409 `Config item '<id>' is already deleted`, plus the update errors. To turn it back on: `update` with `enabled: true`.

## publish ⚠️

`{ "operation": "publish", "args": { "app_slug": "app-order-desk" } }`. Copies the stored draft, as it is now, to the app's published record (one per slug, replaced on every publish). Not validated again; referenced items are not checked; a disabled app is published like any other. Published: `app_type`, `system` (`core` when blank), name and description (from `identity`), `runtime_package`, `security`, `runtime_services`, `pages`. `multi_tenant` and the other draft fields are not published. **`form` apps also publish every distinct `page_slug` in `pages[]`**; if one page fails, nothing is published (409 `23514` `page publish failed for "<page_slug>": …`). `native`/`extended` apps do not publish their pages; publish each app page on its own (`config-item_app-page`).

Success: `data { pub_id, app_slug, system, version, pages_published }`, `message: "App published"`. Errors: 500 `APP_NOT_FOUND` `No app config found for slug "<app_slug>".` (treat as not found: check the slug); 409 `23514` (fix or create the named app page, then publish again).

## resolve (read-only)

`{ "operation": "resolve", "args": { "app_slug": "app-order-desk" } }`. Reads the **published** record for the signed-in user; the body is the platform envelope `{ result, message, error_message, error_code, error_detail, meta, data }`. On success `data` holds `app` (published fields; `pages[]` each with a calculated `visible`), `runtime_config { api_base_url: "/api/v3", app_slug, runtime_config_key }`, `claims` (one boolean per declared claim), `data_access[]` (per shell data source: `read`, `create`, `update`, `delete`, `purge`, plus `read_attributes`/`write_attributes`/`unmask_attributes` for `domain` and `download`/`upload` for `file_set`; `view` sources are fixed read-only values) and `actions[]` (`{ action_key, enabled }`). A page is `visible: false` when it has no published app page record. Evaluation uses the app's scope with no tenant, even when a tenant is set (§10.1). Ignore `meta`.

| `error_code` | HTTP | Meaning → next action |
|---|---|---|
| `APP_NOT_FOUND` | 404 | Never published or unknown slug → offer to publish. |
| `APP_ACCESS_DENIED` | 403 | The user lacks `app.access` in this app's scope → an administrator must grant it. |
| `DATA_SOURCE_UNRESOLVED` | 500 | `data.unresolved[]` names the source (`SOURCE_NOT_RESOLVED`), e.g. an unpublished domain → publish that domain or remove the source, then publish the app again. |
| `EMPTY_RESPONSE`, `MALFORMED_RESPONSE`, five-character code | 500 | Platform failure → report; don't retry in a loop. |

## Shared mechanics

- **Envelopes.** Reads and saves: `{ data, meta, status, error, message?, pagination? }`; errors add `error_code` and `details`. Authorization denial is a plain `{"error":"Authorization failed. You don't have access to perform this action."}` with 403. Resolve uses the platform envelope (§4.3).
- **Where codes appear.** `error_code` holds `INVALID`, `APP_NOT_FOUND` or a five-character status code (`22023` → 400, `23502`/`23505`/`23514` → 409, `42501` → 403). Named codes `FA_NOT_PUBLISHED`, `ACL_MANAGE_GRANT_REQUIRED`, `ACCESS_DENIED` are embedded in `message` as `… Code: <CODE>`. For other 400/403/409 save errors `details` is a diagnostic string: read `error_code` and `message`, don't parse it (§4.2, §4.6).
- **Case styles are mixed on purpose:** save fields snake_case (`full_path`, `acl_required`), read rows and list/filter args camelCase (`fullPath`, `aclRequired`, `pageSize`, `itemType`), `cfg_data` snake_case everywhere.
- **Paging:** `filter` is 1-based (`page`, `limit`); `list` is 0-based (`page`, `pageSize`).

## Workflows

**Find / read an app.** Slug known → `get_by_slug`. Words only → `list` with `search`. Show name, slug, type, enabled, version, Functional areas, Restricted access, page labels.

**Create an app.**
1. Collect: slug (suggest from the name; must match `^[a-z][a-z0-9_-]{0,127}$`), name, description, app type, package location (non-`form`), claims, pages, data sources, actions. Ask for Functional Area slugs (`fa-…`); none given → leave `area` out (None (Unassigned)). Never invent a slug or set `acl_required: true`.
2. Build `args.data` with `identity.app_slug` = `slug` and `schema_version: "1.0"`.
3. Validate, only if the live tool lists `validate_schema` (otherwise go to step 4): `validate_schema` with `validate_schema_as: "create"` and the exact `create` args. Rejected → fix mechanical issues; ask before changing a value the user gave; validate again; after 3 rounds stop and report. Passed → step 4.
4. ⚠️ Show the same payload → Review card (render, then wait). Change requested → back to step 3.
5. Call `create` with exactly that payload. On error: report, propose a fix, back to step 3. Never retry unasked.
6. Report the saved `id`, `version`, Functional areas. **STOP. Offer: "Publish the app".**

**Update an app.**
1. `get_by_slug` (or `get`) → `id`, `slug`, `cfgData`, `area`, `aclRequired`, `version`.
2. Apply the change to the full stored `cfgData`. Keep `slug`. Leave `area` out unless the user changes it (then ask for exact slugs); leave `acl_required` out unless asked.
3. Validate, only if the live tool lists `validate_schema` (otherwise go to step 4): `validate_schema_as: "update"` with the exact `update` args (`id` + `data`). Same fix rules and 3-round limit.
4. ⚠️ Show the payload with a Changes row (before → after) → Review card (render, then wait). Change requested → back to step 3.
5. Call `update` with exactly that payload. On error: report, propose a fix, back to step 3.
6. Report the new version; say the live app is unchanged. **STOP. Offer: "Publish the app".**

**Disable an app.**
1. Read it → `id`, `enabled`, whether it is published (try `resolve` only if the user wants to know).
2. ⚠️ Review card with the warning "Stays published and keeps resolving; the slug stays taken" (render, then wait).
3. `soft_delete` with `args.id`. Report `enabled: false` and the new version. Re-enable later with `update` `enabled: true`.

**Publish an app.**
1. `get_by_slug` → show what is saved now: `version`, `app_type`, `enabled`, pages (for `form`, the pages that will be published too), `multi_tenant` not published.
2. ⚠️ Review card for `publish` built from the **saved draft**, not an earlier create payload; warn when `enabled` is false or when it is a `form` app (render, then wait).
3. `publish` with `args.app_slug`.
4. Verify: `data.version` equals the draft `version`; for `form`, `pages_published` equals the distinct page count. Report that. Offer `resolve` to see it as the user.

**Resolve an app** (no confirmation): `resolve` → summarise visible pages, claims held, data access and enabled actions; on error use the resolve table.

## User phrasing → call

| User says | Call |
|---|---|
| "show me app-order-desk", "what's in the order desk app" | `get_by_slug` `{ slug }` |
| "find apps about orders", "list my apps" | `list` `{ search }` / `{}` |
| "which apps are disabled" | `list` `filterModel` `enabled` `is` `false` |
| "apps in the sales area" | `list` `filterModel` `{ field: "area", operator: "contains", value: "<fa slug>" }` |
| "is this app valid?", "check before saving" | `validate_schema` with `validate_schema_as` `create` or `update` |
| "make a new app" | Create workflow |
| "add a page / action / data source / claim", "point it at the v2 build" | Update workflow (`cfg_data` sent whole) |
| "put it in Functional Area X", "remove its areas" | Update with `area: [..]` / `area: []` (user-given slugs only) |
| "restrict access to this app" | Update with `acl_required: true` (needs ACL administration) |
| "turn off / delete the app" | Disable workflow (`soft_delete`) |
| "turn it back on" | Update with `enabled: true` |
| "publish it", "make it live" | Publish workflow |
| "is it live?", "what do I see in the app" | `resolve` `{ app_slug }` |

## Troubleshooting and pitfalls

- **Every save fails with `FA_NOT_PUBLISHED`, even edits that don't touch `area`.** The stored `area` holds a Functional Area that is no longer published or active, and every `update` and `soft_delete` re-checks it. Show the slugs named in the message, then ask the user to remove them or replace them with published ones, and send that corrected `area` (or `[]` if they agree) with the update. Never guess a replacement slug.
- **Saved but nothing changed in the app:** saves never publish. Publish again; resolve reads only the published record.
- **Disabled but users still open it:** `soft_delete` doesn't unpublish or stop resolve. Nothing here removes an app.
- **`APP_SLUG_MISMATCH`:** `identity.app_slug` must equal `slug`; on update the slug can't change.
- **Update created a second app:** the `id` was not an existing item. Always read the `id` first.
- **`cfg_data` keys vanished:** update replaces `cfg_data` whole; always start from the stored `cfgData`.
- **Publish `APP_NOT_FOUND` comes back as HTTP 500;** resolve's comes back as 404 (§14).
- **`DATA_SOURCE_UNRESOLVED`** fails the whole resolve when one shell data source can't be resolved.
- **Page `visible: false`:** the app page has no published record, or the user lacks a claim it requires; `native`/`extended` publishes don't publish pages.
- **`version` is not a concurrency check:** two concurrent updates both succeed and the later one wins.
- **A non-UUID tenant id** gives HTTP 500 from the permission check.
- **Not documented** by the tool listing: an output schema and side-effect annotations (shapes above come from the API reference), and the exact form a failed call takes in the MCP result beyond "the raw API response". Read the result before chaining.
- **Layer spellings:** `sortModel`/`filterModel` are JSON strings in the API but arrays/objects in the tool (it encodes them). The 409 slug message says `_parameters.id`; with this tool, use `update` with `args.id`.
