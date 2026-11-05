---
name: manage-app-page
description: Find, read, list, create, update, disable (soft_delete), publish and resolve Pivotly app pages (config items of item_type app_page, each the manifest of one native-app page with identity, security claims, data sources, actions and an optional Form App render layout) through the Pivotly MCP tool config-item_app-page, checking every save with validate_schema first. Form App pages get the apg-form-app- slug prefix and a layout, as the Portal's Form App editor builds them. Use it whenever someone mentions an app page, a page manifest or a native-app page, even without naming Pivotly, e.g. create a page for order intake, add a page to my form app, add an action to the orders page, make this page a table with add and edit forms, put the page in the fa-sales functional area, publish the page in the sales-desk app, is the page live, what can this user do on the page, why does my page fail to save, disable that page, PAGE_VIEW_CLAIM_REQUIRED, FA_NOT_PUBLISHED.
category: core
---

```skill
category: core
```

# Manage Pivotly app pages

`§` numbers cite the internal `app_page` API reference (revision 2026-10-29), `app.md` § the app reference, and `F1`…`F10` this skill's Form App page policies (see "Form App pages"). Neither reference is **shipped** with this plugin; everything you need is in this file.

## Safety / confirmation policy

- **Never write without a yes.** `create`, `update`, `soft_delete`, `publish_in_app` and `publish` each change platform state. Before each one: show the exact change on the Review card, wait, and call only after the user's explicit yes. One yes covers one call with exactly the payload shown, never a chain.
- **Validate before every save approval.** Before the card for `create` or `update`, run `validate_schema` (only if the live tool lists it, see its section) on exactly the args you will send.
- **One stage, one gate.** Saving (`create` / `update`) only changes the draft; publishing makes it live for every app that shows the page (§9). "Create and publish the page" is two gates: create, report the saved result, then *offer* to publish and show a separate card. Never advance a stage unasked. The app update that lists a new Form App page is a separate gate, in the `manage-app` skill (F8).
- **Form App pages always get the prefix and a layout.** A page for a Form app has an `apg-form-app-<suffix>` slug and a `render` layout, checked by this skill before `validate_schema` (F2, F4, F6). These are Portal rules: the platform accepts any slug and no layout, so never present them as platform errors.
- **Every ⚠️ step renders the Review card with `show_widget`; Markdown only when that tool is unavailable.**
- **Resolve gaps before the card.** Ask for unknown values (slug, claims, data sources, form slugs, Functional Areas) first; the card never shows a `<placeholder>`.
- **Never retry a failed write automatically.** Report, propose a fix, validate again, show a new card.
- Reads (`filter`, `get_by_slug`, `get`, `list`, `resolve`) and `validate_schema` need no confirmation.

## Review card

Every ⚠️ step shows this card and waits for the reply. Never call the tool before it.

**Render procedure (required, in this order):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]` (silently; platform `desktop` unless the client is mobile).
3. Call `show_widget` with the HTML card below and a specific `title` such as `review_create_app_page_apg_order_intake`.
4. End the turn. Don't restate the card in prose (one short line at most). Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback. Never put `<details>` or HTML in the fallback.

**Plain words** (visible summary and All settings only; Markdown preview and JSON keep exact names):

| Source value | Say |
|---|---|
| `security.required_claims` | Who can open it (needs every claim) |
| `data[]` `source_type`: `domain` / `view` / `file_set` | Domain / Data view / File set |
| `actions[].required_claim` | Enabled for users holding |
| `render.page_kind`: `form` / `table` / `table_form` | One form / Record list / Record list with Add/Edit forms |
| `form_binding.type`: `standalone` / `pe_selection` | Names a form / A process's active stage picks the form |
| `table.add.enabled: true` / `table.edit.enabled: true` | Add form on / Edit form on |
| `table.record_id_property` | Row property holding the record id |
| `enabled: false` | Disabled |
| `area` | Functional Areas |
| `acl_required: true` | Restricted to resource ACL grants |
| `action_type`, `query_mode_enabled`, other values | show the doc term and value unchanged |

**Icon:** app page → `ti-layout` (Tabler outline). **Summary headers:** "Setting" | "Value"; actions as rows "Action `{action_key}`" | "`{action_type}` · {claim}".

**HTML card** (the `widget_code`; theme colors only via CSS variables, weights 400/500). Keep `<style>` and `<script>` exactly; fill only `{…}`:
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
    <i class="ti ti-layout" style="font-size:20px;margin-top:2px;color:var(--text-secondary)" aria-hidden="true"></i>
    <div>
      <p style="margin:0;font-weight:500">{Page name · version}</p>
      <p style="margin:0;font-size:13px;color:var(--text-secondary)">{What happens} · {description}</p>
    </div>
  </div>
  <div style="border-top:0.5px solid var(--border);margin:14px 0 12px"></div>
  <div style="display:grid;grid-template-columns:1fr 1fr;row-gap:8px;font-size:13px">
    <span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">Setting</span><span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">Value</span>
    <span style="color:var(--text-secondary)">{Setting label}</span><span style="font-weight:500">{plain value}</span>
  </div>
  <p style="font-size:13px;color:var(--text-secondary);margin:14px 0 0">{notable settings, joined with ·}</p>
  {only if permanent / irreversible / affects existing data:}
  <p style="font-size:13px;color:var(--text-warning);margin:6px 0 0">{warning, one line}</p>
  <div style="display:flex;gap:8px;margin-top:14px">
    <button onclick="sendPrompt('Yes, {operation} {target}')">{Verb} page ↗</button>
    <button onclick="sendPrompt('I want to change something in {target}')">Request changes ↗</button>
  </div>
</div>
<details class="rc-panel"><summary>All settings</summary>
  <p class="rc-group">{Group: Identity / Access / Data sources / Actions / Layout / Item}</p>
  <div class="rc-kv"><span class="k">{Label}</span><span>{plain value, or <code>exact_id</code>}</span></div>
</details>
<details class="rc-panel"><summary>Markdown preview</summary>
  <table class="rc-md"><thead><tr><th>{exact key}</th></tr></thead><tbody><tr><td><code>{exact value}</code></td></tr></tbody></table>
  <table class="rc-md"><thead><tr><th>data key</th><th>value</th></tr></thead><tbody><tr><td><code>{exact.key.path}</code></td><td><code>{exact value}</code></td></tr></tbody></table>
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
Card rules: *Markdown preview* has one table each for `data[]`, `actions[]` and `required_claims` ("—" for unset keys) plus a key | value table for the rest; *JSON* is the exact `operation` and `args`. The visible part always shows the slug, every claim in `required_claims`, and each action's claim. Proceed buttons: "Create page ↗", "Update page ↗", "Disable page ↗", "Publish page ↗". Warning lines: update → "Replaces the whole stored manifest" (and "This id matches no page: it will create one" if `get` found nothing); publish → "Goes live for every app that shows this page"; restricting (`acl_required`) → "Changes who may manage the item".

**Form App page (F7):** every card for a Form App page has a visible row **Form App page** → "Yes · app `{app_slug}`" ("Yes" when no app is known yet) next to the Layout row, and one muted line: "Built the way the Portal's Form App editor builds pages, so it opens there."

Example (create): header "Order Intake" · "New app page · Intake queue for new customer orders."; rows Page → `apg-order-intake`, Who can open → `apg-order-intake.view`, Data sources → "Domain orders · Data view dvw-open-orders", Action `create_order` → "`record_insert` · orders.create", Layout → "Record list with Add/Edit forms · form frm-order"; settings "Enabled · Functional Areas fa-sales".

**Markdown fallback (only when the render procedure can't run):**
> **{Page name}**
> {What happens} · {description}
>
> | Setting | Value |
> |---|---|
> | {Setting label} | **{plain value}** |
>
> {notable settings} · {warning, if any}
>
> Reply **yes** to {verb} the page, or **show settings** / **show markdown** / **show JSON** to see more.

On request: settings as a Setting | Value table, markdown as real Markdown tables with exact names in backticks, JSON in a fenced ` ```json ` block.

## Mental model

- An **app page** is a config item of item type `app_page`; its `cfg_data` is the manifest of one native-app page: `identity`, `security` (claims to open it), `data` (data sources), `actions` (each gated by one claim), optional `render` (Form App layout) (§1, §6).
- **Lifecycle (§1):** author the **draft** (create / read / list / update / disable) → **publish** copies the current draft into the page's **live publication**, keyed by page slug and shared by every app that shows it (§9) → **resolve** returns the live page for the calling user inside a published app (§10.1).
- **Identity:** the item `id` (UUID) and the `slug`, which equals `cfg_data.identity.page_slug`, is unique across all config items of every type (deleted ones too) and never changes (§6.7).
- Saving never publishes. Disabling never unpublishes. There is no unpublish and no publication-status read for app pages (§9).
- The app itself (shell, page list, app publish) is a different config item, handled by `config-item_app`.
- **Form App pages** are app pages of an app whose `app_type` is `form`. The Portal opens an app page in its Form App page editor only when the slug starts with `apg-form-app-`, and that editor saves a page only with that prefix and a `render` layout. The platform checks neither (§6.6, §6.7), so this skill does (F1–F6).

## Prerequisites

- The Pivotly MCP server is connected and the user is signed in. Clients see the tool as `config-item_app-page`.
- Request headers are not tool inputs: the server adds `Authorization: Bearer <JWT>` and the content type, and takes the tenant from the MCP request's `x-tenant-id` header (a non-UUID value is refused before any call). Never put headers in `args`.
- The tool sends no `x-app-slug`, so only platform roles and claims granted directly to the user or their groups count; app-scoped or tenant-role grants never count, except on `resolve`, which uses the path `app_slug` as its app context (§3.3).
- Claims checked (§3.2): `app_page.list` (filter, list), `app_page.view` (get, get_by_slug), `app_page.create`, `app_page.change` (update), `app_page.delete` (soft_delete), `app.publish` (both publishes), `app.resolve` then `app.access` + the page's `required_claims` (resolve); `acl.manage` to change `acl_required`.
- ⚠️ `app_page.change` is not among the default `app_page` claims (`create`, `delete`, `edit`, `list`, `view`). Without it or a wildcard that covers it (`app_page.*`, `*.change`, `*.*`), every update is refused with `403` (§14 item 1).
- `area` values must be published, active Functional Areas (`fa-…` slugs).
- Form App pages read the app with `config-item_app` `get_by_slug` to learn its `app_type` (F1); the app update after a save goes through the `manage-app` skill (F8).

## Tool `config-item_app-page`

Input: `{ operation, validate_schema_as?, args }`; `args` omitted = `{}`. Results are the raw API response. No output schema or side-effect annotations are published: shapes below come from the reference doc, side effects are classified here.

| `operation` | Endpoint | Side effects |
|---|---|---|
| `filter` | GET /v3/config-items?itemType=app_page (§8.1) | read |
| `get_by_slug` | GET /v3/config-items/app_page/by-slug/{slug} (§8.2) | read |
| `get` | GET /v3/config-items/app_page/{id} (§8.3) | read |
| `list` | GET /v3/config-items/app_page (§8.4) | read |
| `create` | POST /v3/config-items/app_page (§8.5) | ⚠️ writes the draft |
| `update` | PATCH /v3/config-items/app_page/{id} (§8.6) | ⚠️ replaces the draft (or creates, unknown id) |
| `soft_delete` | DELETE /v3/config-items/app_page/{id} (§8.7) | ⚠️ disables the draft |
| `publish_in_app` | POST /v3/native-apps/{app_slug}/pages/{page_slug}/publish (§9.1) | ⚠️ makes the draft live |
| `publish` | POST /v3/native-apps/pages/{page_slug}/publish (§9.2) | ⚠️ makes the draft live |
| `resolve` | GET /v3/native-apps/{app_slug}/pages/{page_slug}/resolve (§10.1) | read |
| `validate_schema` | none (tool-side checks) | read, writes nothing |

### filter (§8.1)
Exact-match column filter, returns a plain array, no sort order, no `pagination`.

| arg | type | req | notes |
|---|---|---|---|
| `itemType` | `"app_page"` (const) | ! | required by the tool schema |
| `id`, `createdBy`, `modifiedBy`, `parentItemId` | string (UUID) | ? | equals |
| `version`, `depth` | number (integer) | ? | equals |
| `enabled`, `isDeleted` | boolean | ? | send JSON booleans, never text |
| `name` (case-sensitive), `description`, `slug`, `fullPath` | string | ? | exact equals |
| `page` | number | ? | 1-based, ≥ 1, default 1 |
| `limit` | number | ? | 0–100, default 25 (`0` returns `[]`) |

Rows marked deleted are included unless `isDeleted: false`. Example: `{"operation":"filter","args":{"itemType":"app_page","enabled":true,"page":1,"limit":25}}`.

### get_by_slug (§8.2) / get (§8.3)
`get_by_slug`: `args.slug` (!), matched exactly. `get`: `args.id` (!, UUID). Both return `data` = one row (camelCase): `id`, `itemType`, `isDeleted`, `version`, `enabled`, `parentItemId` (always `null` on reads), `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`, `area`, `aclRequired`. Fields that feed later calls: `id` (update / soft_delete), `slug` (publish / resolve), `cfgData` (base for an update), `version` (what a publish will make live).
Errors: `404` `app_page with slug "<slug>" not found` · `404` `Config item not found` · `404` `Config item type mismatch: expected app_page, got <item_type> not found` → ask for the right slug or id; offer `list` with `search`.

### list (§8.4, §5.2)
Paged, sortable, filterable; `data` = rows as above, `pagination` = `{ page, page_size, total_records }`. Default order `createdAt` desc.

| arg | type | notes |
|---|---|---|
| `fetchType` | `paginated` (default) \| `list` | `list` returns every match; `page`/`pageSize` ignored, pagination page fields `null` |
| `page` | number | **0-based**, ≥ 0, default 0 |
| `pageSize` | number | 1–100, default 25 |
| `slugContains` | string | case-insensitive substring of `slug` |
| `search` | string | case-insensitive substring of `name` or `slug` |
| `sortModel` | **array** of `{ field, sort: asc \| desc }` | structured input; the tool JSON-encodes it. Never pass a JSON string |
| `filterModel` | **array** of items, or **object** `{ items?, logicOperator?, quickFilterValues?, quickFilterLogicOperator? }` | structured input; the tool JSON-encodes it. Never pass a JSON string. Item = `{ field, operator, value? }` |

Sortable / filterable fields (§5.3): `id`, `itemType`, `isDeleted`, `version`, `enabled`, `parentItemId`, `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`, `area`, `aclRequired`. Operators: `contains`, `doesNotContain`, `startsWith`, `endsWith` (string value); `equals`/`is`/`=`, `doesNotEqual`/`not`/`!=`, `>`/`after`, `>=`/`onOrAfter`, `<`/`before`, `<=`/`onOrBefore` (scalar); `isAnyOf` (non-empty array); `isEmpty`, `isNotEmpty` (no value). Logic operators `and` (default) / `or`. Quick filter terms match `name`, `slug`, `description` or `fullPath`.
Example: `{"operation":"list","args":{"pageSize":25,"sortModel":[{"field":"name","sort":"asc"}],"filterModel":{"items":[{"field":"isDeleted","operator":"is","value":false}],"quickFilterValues":["order"]}}}`.

### create (§8.5) ⚠️ confirm first
Creates a new draft page (`201`). Never publishes. Validate, then Review card, then call.

| `args.data` key | type | req | default / rule |
|---|---|---|---|
| `item_type` | string | ! | exactly `"app_page"` |
| `slug` | string | ! | `^[a-z][a-z0-9_-]{0,127}$`; equals `cfg_data.identity.page_slug`; unique across all config items |
| `cfg_data` | object | ! | complete manifest (see "The cfg_data contract") |
| `name` | string | ? | ≤ 255, not `null`; omitted or `""` → the slug |
| `description` | string \| null | ? | ≤ 1000; default `null` |
| `full_path` | string | ? | ≤ 500; omitted or `""` → the slug |
| `enabled` | boolean \| null | ? | `null`/omitted → `true` |
| `area` | string[] | ? | published, active Functional Area slugs; default `[]` |
| `acl_required` | boolean | ? | **`false` or omitted only**; `true` is rejected (`ACL_MANAGE_GRANT_REQUIRED`). Restrict later with an update |
| `parent_item_id` | string (UUID) | ? | not checked for existence |
| `version` | integer | ? | ignored; never send |
| `id` | — | forbidden | also `args.parameters.id` forbidden |

Output: `data` = stored row in **snake_case** (`cfg_data`, `full_path`, `is_deleted`, `acl_required`, …); `meta` = `{ action: "insert", id, slug, version, item_type }`. Keep `meta.id` and `meta.version`.
Example: `{"operation":"create","args":{"data":{"item_type":"app_page","slug":"apg-order-intake","name":"Order Intake","area":["fa-sales"],"cfg_data":{"schema_version":"1.0","identity":{"page_slug":"apg-order-intake","name":"Order Intake","description":"Intake queue for new customer orders."},"security":{"required_claims":["apg-order-intake.view"]},"data":[{"source_type":"domain","domain":"orders"}],"actions":[{"action_key":"create_order","action_type":"record_insert","slug":"orders","required_claim":"orders.create"}]}}}}`.

### update (§8.6) ⚠️ confirm first
**A full resubmission.** `args.id` (!, UUID) + `args.data` with `item_type` `"app_page"` (!), the **current** `slug` (!, immutable) and the **complete** `cfg_data` (!), which replaces the stored manifest whole (no merge; a key you leave out is gone). Optional; omitted keeps the stored value: `name` (not empty/whitespace), `description` (`null`/`""` clears), `full_path` (not empty/whitespace), `enabled` (boolean; `null` fails), `area` (omitted = kept **and re-checked**; `[]` clears), `acl_required`, `parent_item_id`. `data.id` / `parameters.id`, if sent, must equal `args.id`. `version` is ignored: no optimistic lock, last write wins.
**An unknown id creates a page** with that id (`meta.action` `insert`, HTTP 200, create rules apply). Always `get` the id first; read `meta.action` after.
Restricting (`acl_required`): changing it needs `acl.manage` (plus resource ACL manage when the item is already restricted); turning it on also needs an effective ACL manage Allow for the caller on the item (§6.7). Otherwise `403` `42501` with `Code: ACCESS_DENIED` or `Code: ACL_MANAGE_GRANT_REQUIRED`.
Output: snake_case row; `meta.action` `update` (or `insert`), `version` = stored + 1. A marked-deleted item comes back undeleted. The live page is unchanged until you publish again.

### soft_delete (§8.7) ⚠️ confirm first
**Disables** the page: `args.id` (!) only; send no `data` unless the user also wants an update applied (`data` keys then act as an update; `cfg_data` sent replaces the manifest). Sets `enabled: false`, version + 1; `isDeleted` stays `false`, the item stays readable and listed, the slug stays taken, and the **live publication keeps resolving**. Repeatable. Re-enable with `update` (`enabled: true`). To take a page out of use, also remove it from its apps' page lists or change its claims and publish again.
The stored `cfg_data` and `area` are re-checked, so it can fail with `INVALID` or `FA_NOT_PUBLISHED`. `409` `Config item '<id>' is already deleted` → stop and report.

### publish_in_app (§9.1) / publish (§9.2) ⚠️ confirm first
Copies the current non-deleted draft with that slug into its live publication (created on first publish, replaced later). `publish`: `args.page_slug` (!). `publish_in_app`: `args.app_slug` (!) + `args.page_slug` (!); **`app_slug` is not used**: the publication is per page, shared by every app. Both are identical in effect; use `publish` unless the user names an app. No body. `cfg_data` is **not** re-checked; the draft's `enabled` flag is not checked (a disabled draft is published too).
Live fields: name = `identity.name` (else item `name`), description = `identity.description` (else item `description`), `security` (else `{ "required_claims": [] }`), `data`/`actions` (else `[]`), `render` (else `{}`), version = draft `version`.
Output: `200` `App page published`, `data` = `{ pub_id, page_slug, version }` (`pub_id` is stable across republishes). Errors: `500` `PAGE_NOT_FOUND` (`No app_page config found for slug "<page_slug>".`) → branch on `error_code`, not status; check the slug with `get_by_slug`.

### resolve (§10.1)
`args.app_slug` (!, a published, active app) + `args.page_slug` (!). Read-only; reads only live publications. Returns the **raw resolve envelope** (not the standard one): `result` (`success` \| `error` \| `warning`), `message`, `error_message`, `error_code`, `error_detail`, `meta`, `data`.
Success `data`: `page` (`{ schema_version, identity, visible: true, security, data, actions, render }`), `claims` (claim → boolean for `app.access`, each page claim and each action claim), `data_access[]` (per data source: `read`, `create`, `update`, `delete`, `purge`, attribute lists; `file_set` adds `download`, `upload`), `actions[]` (`{ action_key, enabled }`). It does not check that the app lists the page.

| `error_code` | HTTP | Next action |
|---|---|---|
| `APP_NOT_FOUND` | 404 | the app is not published; check the app slug |
| `PAGE_NOT_FOUND` | 404 | the page is not published; offer to publish |
| `PAGE_ACCESS_DENIED` | 403 | user lacks `app.access` or a page `required_claims` entry |
| `DATA_SOURCE_UNRESOLVED` | 500 | read `data.unresolved[]` (`SOURCE_NOT_RESOLVED` per source, e.g. an unpublished domain) |
| `REQUIRED`, `EMPTY_RESPONSE`, `MALFORMED_RESPONSE`, other | 500 | report; don't retry unasked |

### validate_schema (tool-side check, no doc §)
Read-only; writes nothing; no confirmation. `validate_schema_as` (!): `"create"` \| `"update"`; `args` = **exactly** the args that operation will be sent. Not allowed with any other operation. It runs that operation's input checks only.
- **Only if the live tool lists it:** check the tool's `operation` enum as the client shows it now. If `validate_schema` is missing, or a call is rejected because `operation` does not accept it, skip every validation step for the rest of the conversation and go straight to the card; never report that as a payload problem.
- **Passed** (a non-error result; the result format is not documented in the tool listing, typically text starting `validation: passed`, possibly with a `not_checked` list) → show the card for the same args. The card may carry one muted line, e.g. "Checked before saving · slug uniqueness, Functional Areas and permissions are checked when it saves".
- **Rejected** (an error listing each issue with its path) → no card. Fix mechanical issues yourself (a missing `schema_version` `"1.0"`, `identity.page_slug` = slug, adding `<page_slug>.view`, your own type mistakes). A fix that changes a value the user gave or what they asked for (their slug, a claim, a data source, an action, the layout) is asked first. Validate again; after 3 failed rounds, stop and report.
- A pass never replaces the yes, and the write can still fail on stored-state rules: slug uniqueness, Functional Areas published, `acl_required` permissions.

## The cfg_data contract (§6)

Checked whole at every save (`create`, `update`, `soft_delete`); all errors return together as `400` `INVALID`, `Validation failed`, one `details[]` entry per rule: `{ path, code, detail, severity: "error", remediation, current?, proposed? }`. Not re-checked at publish. Referenced items (domains, views, file sets, forms, processes, action targets) are not checked for existence at save or publish; only `domain` sources are checked, at resolve. Blank = `""`; `null` counts as absent; whitespace-only is not blank. Values are stored as sent.

| Key | Rule | Code |
|---|---|---|
| `schema_version` | ! exactly `"1.0"` | `REQUIRED`, `VALUE` |
| `identity` | ! object: `page_slug` (! pattern `^[a-z][a-z0-9_-]{0,127}$`, must equal item `slug`), `name` (! non-blank), `description` (! non-blank); other keys stored | `REQUIRED`, `VALUE`, `PAGE_SLUG_MISMATCH` |
| `security` | ! object: `required_claims` (! array of `<object>.<action>` strings matching `^[a-z0-9][a-z0-9_-]*\.[a-z0-9][a-z0-9_-]*$`; never `page.view`; must include `<page_slug>.view`; duplicates allowed) | `REQUIRED`, `INVALID_REQUIRED_CLAIM`, `PAGE_VIEW_CLAIM_REQUIRED` |
| `data` | ! array (may be empty) of `{ source_type: domain \| view \| file_set, domain \| source_slug }`: `domain` sources use non-blank `domain`, no `source_slug`; `view`/`file_set` use non-blank `source_slug`, no `domain`; no other keys; no duplicate type + value (exact, case-sensitive) | `INVALID_DATA_SOURCE_SHAPE`, `DUPLICATE_DATA_SOURCE` |
| `actions` | ! array (may be empty) of exactly `{ action_key, action_type, slug, required_claim }`, all non-blank; `action_type` one of `pe_action`, `workflow`, `prompt`, `script`, `record_insert`, `record_update`, `record_delete`, `file_upload`, `file_download`, `route`; `required_claim` matches the claim pattern; never `placement`, `disabled_reason`, `api_endpoint`, `execute`, `enabled`, `domain`; `action_key` unique | `INVALID_ACTION_SHAPE`, `INVALID_REQUIRED_CLAIM`, `DUPLICATE_ACTION_KEY` |
| `render` | ? object, keys only `page_kind`, `form_binding`, `table`, `query_mode_enabled` (rules below) | `INVALID_RENDER_SHAPE`, `RENDER_BINDING_TARGET_REQUIRED`, `RENDER_TABLE_REQUIRED` |
| any other key | rejected at `$.cfg_data.<key>` | `INVALID` |

`render` (§6.6):
- `page_kind` (!): `form` \| `table` \| `table_form`. `form_binding` (! object) with `type` (!): `standalone` \| `pe_selection`.
- `form` / `table_form`: `standalone` needs a valid `form_slug` and no `process_slug`; `pe_selection` needs a valid `process_slug` and no `form_slug` (slug pattern) → `RENDER_BINDING_TARGET_REQUIRED`. Not checked for `table`.
- `table` (! for `table` / `table_form`; must be absent for `form`): `data_source` (! same shape as a `data[]` entry), `record_id_property` (! non-blank), optional `add` / `edit` `{ enabled?, form_slug? }`; send `enabled` as a JSON boolean. On `standalone` pages an enabled `add` / `edit` needs a non-blank `form_slug` → `RENDER_TABLE_REQUIRED`.
- `query_mode_enabled`: boolean or `null` (absent/`null` = `false`); checked only on `form` + `standalone` pages.

`remediation` values: `none`, `rename_and_retry`, `resolve_conflict`, `provide_missing_reference`. Use `proposed` when present (e.g. the missing view claim).

## Form App pages

These policies make a page open and save in the Portal's Form App page editor. They are **Portal rules**, not platform rules: the platform accepts any valid slug and no `render` (§6.6, §6.7), and `validate_schema` checks only the platform rules.

- **F1 · When it applies.** Any one of: the user says the page is for a Form app; the app the page goes into has `cfgData.app_type` `form` (read it with `config-item_app` `get_by_slug` whenever the user names the app); the slug starts with `apg-form-app-`. Unclear whether the page belongs to a Form app → ask once. Every other page follows the platform rules only.
- **F2 · Slug.** `apg-form-app-<suffix>`. The prefix is fixed; the user chooses only the suffix. Suggest it from the page name as the editor does: trim, lower-case, each run of characters outside `a-z0-9` becomes one `-`, no leading or trailing `-` (`Order Intake` → `apg-form-app-order-intake`). Never an empty suffix; the whole slug still matches `^[a-z][a-z0-9_-]{0,127}$` (§6.7).
- **F3 · An existing page without the prefix.** Its slug can't change (§6.7). Offer a new page with a prefixed slug and the same manifest rebuilt by F5, then the app update (F8) that lists the new page instead of the old one. Never disable or change the old page unasked.
- **F4 · Layout required.** Always send `render`. Agree the kind: one form (`form`), a record list (`table`) or a record list with Add/Edit forms (`table_form`); for `form` and `table_form`, a binding that names a form (`standalone`) or a process (`pe_selection`).
- **F5 · Fill the rest the way the editor does** (table below). Rebuild these fields whenever the layout changes.
- **F6 · Check before `validate_schema`** on every Form App page `create` and `update`: the prefix and a non-empty suffix (F2), `render` present (F4), the F5 fields in step with the layout. Fix an F5 field that is out of step yourself; a change to a value the user gave (their suffix, the kind, a form, a process, a data source) is asked first.
- **F7 · Review card:** the Form App page row (see Review card).
- **F8 · Hand-off to the app.** After a Form App page `create`, and after an `update` that changes its `required_claims`, actions or name, offer the app update in the `manage-app` skill: it adds or refreshes the page's `pages[]` entry, the app's `security.claims` and its permission codes. Separate call, own card, never chained. Why: a page the app doesn't list is not shown in the Form App editor and is not published with the app (`app.md` §9.1). When the page is part of a new Form app that doesn't exist yet, go back to `manage-app`'s **Create a Form app** workflow instead (the next page, or the app create).
- **F9 · Publishing.** Recommend publishing the app (`manage-app`, `config-item_app` `publish`): it publishes every page the app lists, all or nothing (`app.md` §9.1). `publish` / `publish_in_app` stay available for one page on its own.
- **F10 · Reads.** A page with the prefix: say it is a Form App page. A page of a Form app without it: say the Portal opens it in the general page editor and the Form App editor won't save it; offer F3.

**F5 table** (from the agreed layout):

| `cfg_data` field | Value |
|---|---|
| `identity.description` | the user's description, otherwise the page name |
| `data[]` | `table` / `table_form`: one entry, the table's data source. `form`: `[]` |
| `actions[]` | only on a `table_form` page whose table source is a `domain`: Add on → `{ "action_key": "add_<domain>", "action_type": "record_insert", "slug": "<domain>", "required_claim": "<domain>.create" }`; Edit on → `{ "action_key": "edit_<domain>", "action_type": "record_update", "slug": "<domain>", "required_claim": "<domain>.update" }`. Otherwise `[]` |
| `security.required_claims` | `<page_slug>.view`, then each action's `required_claim`, each once |
| `render.form_binding` | `pe_selection` → `{ "type": "pe_selection", "process_slug" }`. `standalone`: `form` page → `form_slug` = its form; `table_form` page → `form_slug` = the Edit form, or the Add form when Edit is off; `table` page → `{ "type": "standalone" }` |
| `render.table` (`table`, `table_form`) | `data_source` as in `data[]`; `record_id_property` the user's value, otherwise `"id"`; `add` and `edit` each `{ "enabled": <JSON boolean> }` plus `form_slug` when set. A `table` page sends both `enabled: false` |
| `table_form` + `standalone` | at least one of Add and Edit on, each naming its form (Portal rule; §6.6 asks only for the `form_slug`) |
| `render.query_mode_enabled` | only on a `form` page with a `standalone` binding, always a JSON boolean (default `false`) |
| `render.table.data_source.inherited` | left out: an editor-only key, read as `false` (a manually chosen source) when absent |

Example (`create`, a `table_form` page over the `orders` domain with Add and Edit forms):
```json
{"operation":"create","args":{"data":{"item_type":"app_page","slug":"apg-form-app-orders","name":"Orders","cfg_data":{
  "schema_version":"1.0",
  "identity":{"page_slug":"apg-form-app-orders","name":"Orders","description":"Open and edit customer orders."},
  "security":{"required_claims":["apg-form-app-orders.view","orders.create","orders.update"]},
  "data":[{"source_type":"domain","domain":"orders"}],
  "actions":[
    {"action_key":"add_orders","action_type":"record_insert","slug":"orders","required_claim":"orders.create"},
    {"action_key":"edit_orders","action_type":"record_update","slug":"orders","required_claim":"orders.update"}],
  "render":{"page_kind":"table_form","form_binding":{"type":"standalone","form_slug":"frm-order-edit"},
    "table":{"data_source":{"source_type":"domain","domain":"orders"},"record_id_property":"id",
      "add":{"enabled":true,"form_slug":"frm-order-new"},"edit":{"enabled":true,"form_slug":"frm-order-edit"}}}}}}}
```

## Shared mechanics

- **Envelopes (§4).** Success: `{ data, meta, status, error: false, message?, pagination? }`. Error: `{ data: null, meta, status, error: true, message, details?, error_code? }`. `resolve` uses its own envelope. Missing-claim `403` bodies are raw: `{"error":"Authorization failed. You don't have access to perform this action."}`.
- **Code locations (§4.3).** A code is in `error_code`, in `meta.code` (`USER_NOT_IN_IAM`), in `details[].code`, or embedded at the end of `message` after `Code: ` (`FA_NOT_PUBLISHED`, `ACL_MANAGE_GRANT_REQUIRED`, `ACCESS_DENIED`). Save and publish failures map by class: `P0`/`22` → 400, `23`/`40` → 409, `42501` → 403, other → 500.
- **Mixed naming, kept as the API spells it.** Read rows and `filter` / `list` args are camelCase (`cfgData`, `fullPath`, `itemType`, `aclRequired`); write bodies and write responses are snake_case (`cfg_data`, `full_path`, `item_type`, `acl_required`); `cfg_data` inner keys are snake_case everywhere. For an update, copy the read's `cfgData` object as the new `cfg_data`.
- **Timestamps:** reads `...Z`; write responses `...+00:00` with microseconds.

## Workflows

### Find and read a page
1. Slug known → `get_by_slug`. Otherwise `list` with `search` (or `filterModel`), show matches, let the user pick.
2. Summarize in plain words: name, slug, `version`, enabled, who can open it, data sources, actions, layout, Functional Areas. Remind: this is the draft; the live page may be older (no status read exists; `resolve` shows what is live). Form App pages: F10.

### Create a page
1. Decide F1: if the user names the app, read it with `config-item_app` `get_by_slug`. Collect: slug (suggest one matching `^[a-z][a-z0-9_-]{0,127}$`; Form App page: `apg-form-app-<suffix>` by F2), name, description, data sources, actions (key, type, target slug, claim), layout if any (Form App page: required, F4), Functional Areas. Ask for every unknown.
2. Build args: `item_type` `"app_page"`; `cfg_data` with `schema_version` `"1.0"`, `identity.page_slug` = slug, `required_claims` including `<slug>.view`, `data` / `actions` (`[]` allowed). Form App page: build `data`, `actions`, `required_claims` and `render` by the F5 table, then run the F6 check. Never set `acl_required: true`.
3. Validate, only if the live tool lists `validate_schema` (otherwise go to step 4): `validate_schema` with `validate_schema_as: "create"` and the exact `create` args. Rejected → fix mechanical issues yourself; a fix that changes a value the user gave or what they asked for: show it and ask first; values you can't know: ask. Validate again; after 3 rounds, stop and report. Passed → step 4.
4. ⚠️ Preview the same payload → Review card (render, then wait). The user requests a change → back to step 3.
5. Call `create` with exactly that payload. On error: report, propose a fix, back to step 3. Never retry unasked.
6. Report `meta.id`, slug, `version` 1. Stop. Offer: "Publish a page". Form App page: offer instead "Add the page to the app" (F8, in `manage-app`), and after that the app publish (F9); while a new Form app is being created, continue its workflow instead (F8).

### Update a page
1. `get` (or `get_by_slug`) to get `id`, current `slug`, `version` and `cfgData`. Not found → do **not** update by a guessed id (an unknown id creates a page); ask.
2. Apply the user's change to a copy of `cfgData` and send it whole as `cfg_data`, with `item_type` and the current `slug`. Include only the item fields the user changes. Form App page (F1): when the layout changes, rebuild the F5 fields; keep `render`; run the F6 check.
3. Validate, only if the live tool lists `validate_schema` (otherwise go to step 4): `validate_schema` with `validate_schema_as: "update"` and the exact `update` args. Rejected → fix mechanical issues yourself; a fix that changes a value the user gave or what they asked for: show it and ask first. Validate again; after 3 rounds, stop and report. Passed → step 4.
4. ⚠️ Preview → Review card showing what changes against the stored draft, with the "Replaces the whole stored manifest" warning (render, then wait). Change requested → back to step 3.
5. Call `update`. Check `meta.action` is `update` (if `insert`, say a new page was created). Report the new `version`. Stop. Offer: "Publish a page" (the live page is unchanged). Form App page whose `required_claims`, actions or name changed: offer the app update first (F8).

### Restrict or unrestrict a page (`acl_required`)
Only by `update` on an existing page (never at create). Follow "Update a page" with `acl_required` set, the current `cfg_data` resent whole. Tell the user it needs `acl.manage` (and resource ACL manage on an already restricted item; turning it on also needs an effective ACL manage Allow on the item). On `403` `42501` → report the embedded code; don't retry.

### Disable a page
1. `get` / `get_by_slug` the page; show that disabling keeps it readable, keeps the slug, and does **not** stop the live page from resolving.
2. ⚠️ Review card for `soft_delete` with `args.id` only (render, then wait).
3. Call `soft_delete`. Report `enabled: false` and the new `version`. If the user wants the page out of use, offer to remove it from its apps or change its claims and publish again.

### Publish a page (separate stage)
0. Form App page: recommend publishing its app instead (F9); go on here only when the user wants this page live on its own.
1. `get_by_slug` to show what will go live: `version`, `enabled`, name, description, claims, data sources, actions, layout. Note a disabled draft would still be published, and the publication is shared by every app showing the page.
2. ⚠️ Review card for `publish` (or `publish_in_app` when the user names an app) showing the saved draft, not an earlier create payload (render, then wait).
3. Call it. Verify by reading the result: `data.page_slug` and `data.version` equal the draft you showed; report `pub_id`. `PAGE_NOT_FOUND` → check the slug. There is no publication-status read; offer `resolve` in a published app to see the live page as a user.

### What can this user do on the page? (resolve)
1. `resolve` with `app_slug` and `page_slug`.
2. `result` `success` → report the `claims` map, each data source's access, and which `actions` are enabled. Error → use the resolve error table. Remember it shows the live publication only, never the draft.

### Fix a failed save
Read `error_code`. `INVALID` → walk `details[]` (`path`, `code`, `detail`, `proposed`) and map each to the cfg_data contract. `FA_NOT_PUBLISHED` → drop or replace the listed Functional Areas (on update/disable, the stored list is re-checked, so send `area` without them). `22023` slug in use by another type / `409` `23505` slug already used → choose another slug (create) or update the existing page. `Slug mismatch` → resend the current slug. `409` `23502` → `name` / `full_path` empty or `enabled: null`. `22P02` → `table.add` / `table.edit` `enabled` not a boolean. `403` raw body → the caller lacks the claim. Then validate again and show a new card.

## User phrasing → call

| User says | Call |
|---|---|
| "show / open page apg-order-intake" | `get_by_slug` `{ slug }` |
| "which pages do we have", "find the order pages" | `list` `{ search: "order" }` |
| "pages that are disabled" | `filter` `{ itemType: "app_page", enabled: false }` or `list` with a `filterModel` item on `enabled` |
| "make a page for order intake" | Create a page workflow |
| "add a page to my form app", "a Form App page for orders" | Create a page workflow as a Form App page (F1–F6), then offer F8 |
| "make this a Form App page", "rename it to apg-form-app-…" | F3: a new prefixed page, then the app update (F8) |
| "why doesn't my page open in the Form App editor?" | `get_by_slug`; F10 (prefix, `render`) |
| "add an action / data source / claim", "make it a table with add and edit forms" | Update a page workflow (`cfg_data.actions` / `data` / `security` / `render`) |
| "put the page in fa-sales" | Update with `data.area` |
| "restrict this page" | Restrict workflow (`acl_required: true`) |
| "check this before saving", "is this valid?" | `validate_schema` with `validate_schema_as: "create"` or `"update"` |
| "turn off / disable / delete that page" | Disable a page workflow (`soft_delete`) |
| "publish the page", "make it live", "publish it in the sales-desk app" | Publish a page workflow (`publish` / `publish_in_app`) |
| "is the page live?", "what does Jane see on the page?" | `resolve` `{ app_slug, page_slug }` |
| "why did saving fail?", "PAGE_VIEW_CLAIM_REQUIRED" | Fix a failed save |

## Pitfalls

- `sortModel` and `filterModel` are structured (array; array or object). The tool encodes them; a JSON string is wrong. Malformed or unusable entries are ignored silently, not rejected (§14 item 11).
- A filter value whose type doesn't fit the field fails with `500` `Failed to fetch config items` (e.g. `equals` on `area`; filter `area` with `contains`). `%` and `_` act as wildcards in `slugContains`, `search`, pattern operators and quick filters.
- `filter` uses 1-based `page`; `list` uses 0-based `page`.
- Reads always return `parentItemId: null`; write responses return the stored `parent_item_id`.
- Update replaces `cfg_data` whole: dropping `render` from the payload deletes the stored layout, and a Form App page without it no longer saves in the Form App editor (F4).
- The `apg-form-app-` prefix is not checked by the platform or by `validate_schema`: a page saved without it works at runtime but opens in the Portal's general page editor (F2, F10).
- A Form App page its app doesn't list in `pages[]` is not shown in the Form App editor and is not published with the app (F8, `app.md` §9.1).
- Update and disable without `area` re-check the stored Functional Areas; one since unpublished fails the call with `FA_NOT_PUBLISHED` until `area` is sent without it.
- Publish not-found is HTTP `500` `PAGE_NOT_FOUND`; resolve not-found is `404` `PAGE_NOT_FOUND`. Branch on `error_code`.
- The tool rejects some values before calling where the platform would fail them (often with `500`): non-UUID ids, non-integer `version` / `depth`, `limit` outside 0–100, text booleans, a numeric `schema_version`, `acl_required: true` on create, `area` elements that aren't Functional Area slugs, a non-boolean `add` / `edit` `enabled`, a padded slug, unknown `data` keys. Fix and resend.
- Doc vs tool layer: the REST doc sends `sortModel` / `filterModel` as JSON-encoded query strings and §8.1 booleans as `true`/`1`/`false`/`0` text; the tool takes structured values and JSON booleans. The doc's conflict message says `Provide _parameters.id`; the tool's field is `args.parameters.id`.
- **Not documented:** the tool publishes no output schema (results are the raw API responses described above) and no side-effect annotations (classified here from the doc); the `validate_schema` result format is not described in the listing.
