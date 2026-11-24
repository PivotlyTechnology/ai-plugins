---
name: manage-app
description: Find, read, list, create, update, disable (soft_delete), publish and resolve Pivotly apps through the Pivotly MCP tool config-item_app, checking every save with validate_schema first and keeping each app's permission catalog (permission_codes) complete. An app is a config item of item_type app that holds an application's shell manifest (identity, built runtime package, claims, data sources, actions, page list) plus its Functional Areas. Use it whenever someone talks about a Pivotly app, a native, extended or form app, or an app manifest, even without naming Pivotly, e.g. make a new app for the support team, add an Orders page to app-order-desk, add a page to my form app, put the app in the sales functional area, publish the order desk, is the app live yet, what do I see in the app, turn off that app, the role editor doesn't show my app's permissions, the app says Access denied, why did saving my app fail, FA_NOT_PUBLISHED, APP_SLUG_MISMATCH, INVALID_PERMISSION_DEFINITION.
category: core
---

```skill
category: core
```

# Manage Pivotly apps

Drives the MCP tool `config-item_app`. `§` numbers cite the internal app API reference (revision 2026-11-04), `app-page.md` § the app page reference, `P1`…`P7` this skill's permission-code policies and `P8`…`P11` its Form app policies (see "Form apps"). Neither reference ships with this skill: everything needed is here and in `references/permission-codes.md`.

**Read `references/permission-codes.md` before every `create` or `update`, and when a save fails with `INVALID_PERMISSION_DEFINITION` or `DUPLICATE_PERMISSION_CODE`.**

## Safety / confirmation policy

- **Never `create`, `update`, `soft_delete` or `publish` without the user's approval of a Review card** for exactly that call. One approval covers one call, never a chain.
- **Every ⚠️ step renders the Review card with `show_widget`; Markdown only when that tool is unavailable or the call fails.** End the turn after the card.
- **One stage, one gate.** Saves (`create`, `update`, `soft_delete`) never change the published app (§1, §8); only `publish` does (§9.1). "Create X" ends at `create`: report the saved result and *offer* to publish. "Create and publish it" is still two gates, because the user has not yet seen what will go live. Never advance a stage unasked.
- **Validate before every `create` or `update` card** with `validate_schema`, only if the live tool lists it (see validate_schema).
- **Always send `security.permission_codes` (P1, strict).** Every `create` and every `update` sends `cfg_data.security.permission_codes` as an array built by `references/permission-codes.md`, also when the user never mentioned permissions. Never omit the key, never send `null` (§6.5). Never remove, fix or re-enable a stored entry without the user's yes (P4).
- **`soft_delete` sends no `cfg_data` (P7).** Never empty the permission list to "hide" an app.
- **Never invent a Functional Area code.** `area` holds codes, not `fa-` slugs (a Functional Area's code is its slug without `fa-`: `fa-sales` → `sales`). Take codes from the user or from `config-item_functional-area` `list_published` (the published, active areas). None → leave `area` out.
- **Resolve gaps before the card.** A card never shows a `<placeholder>`; ask for unknown values first.
- **Never retry a failed write unasked.** Report, propose a fix, validate again, show a new card.
- **`acl_required` changes only when the user asks** for it (a change needs `acl.manage`, §6.1.1).

## Review card

Every ⚠️ step shows this card and waits for the reply. Never call the tool before it.

**Render procedure (required, in this order):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]` (platform `desktop` unless the client is mobile), silently.
3. Call `show_widget` with the HTML card below and a specific `title` such as `review_create_app_order_desk`.
4. End the turn. Don't restate the card in prose (one short line at most). Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback. Never put `<details>` or HTML in the fallback.

**Icon:** app → `ti-apps` (Tabler outline). **Summary headers:** "Setting" | "Value".

**Subtitle:** `New app · {description}`, `Update · version {n} → {n+1}`, `Disable · stays published`, `Publish · version {n}`.

**Visible rows** (in this order; leave out a row with nothing in it): App type · Slug · Functional areas · Restricted access · Enabled · Pages (count and labels) · Claims (count) · **Permission codes** (every `create` and `update` card, P5) · Data sources · Actions · Package (non-`form` apps) · Changes (`update` only: what differs from the stored draft).

**`form` apps:** the Pages row names each page with its `path` (P8), and flags a page without the `apg-form-app-` prefix (P10); on `update`, the Changes row lists the claims P9 adds and those "no longer used by any page"; the `publish` card lists every page that goes live with the app (P11).

**Permission codes row (P5):**
- `create`: the number of codes and the list (`code` — `description`);
- `update`: added codes; codes flagged "no longer checked", with the question whether to remove them; any stored entry the platform rejects, with its proposed fix; "unchanged: N". An app read without a list: "added: N (the app had no permission codes)" (P6);
- always one fixed line under the row: "Saving updates what the role editor offers for this app's roles straight away, without publishing. It grants nothing."

**Plain words** (visible summary and All settings only; Markdown preview and JSON keep exact names)
| Source value | Say |
|---|---|
| `area: ["sales","operations"]` | Functional areas: sales, operations |
| `area` absent on create, or `[]` | Functional areas: None |
| `area` absent on update | Functional areas: unchanged ({stored list, or None}) |
| `acl_required` `false` or absent | Restricted access: No |
| `acl_required: true` | Restricted access: Yes (needs `acl.manage`) |
| `enabled` `true` / `false` | Enabled: Yes / No |
| `app_type` `native` / `extended` / `form` | Native / Extended / Form (no package; publishing also publishes its pages) |
| `system` missing, `null` or `""` | System: core (default at publish) |
| `multi_tenant` `true` / `false` or absent | Multi-tenant: Yes / No (kept in the draft, not published) |
| `source_type` `domain` / `view` / `file_set` | Domain / View / File set |
| `show_in_menu` `true` / `false` | in menu / hidden from menu |
| permission code `enabled: false` | not offered for new role grants |
| `runtime_package` | Package: folder {path} · {entry_file} ({package_type}) |

Values not in this table (`action_type`, claims, codes, slugs) are shown as spelled, in `<code>`.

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
    <span style="color:var(--text-secondary)">{Setting, e.g. Permission codes}</span><span style="font-weight:500">{plain value, e.g. 5 codes: app.resolve, app.access, …}</span>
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
  {one table each for security.permission_codes (code, object, action, description, enabled), runtime_services.data, runtime_services.actions; "—" when unset; then:}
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
Buttons: "Create app ↗", "Update app ↗", "Disable app ↗", "Publish app ↗", each with "Request changes ↗". After a passed validation the card may carry one muted line: "Checked before saving · slug uniqueness, Functional Areas and permissions are checked when it saves". Warning lines: `update` of an app marked deleted ("Saving clears the deleted mark"); `soft_delete` ("Stays published and keeps resolving; the slug and the permission catalog stay"); `publish` of a disabled app or of a `form` app (its pages are published too).

**Markdown fallback (only when the render procedure can't run):**
> **{identity.name}**
> {What happens} · {description}
>
> | Setting | Value |
> |---|---|
> | Functional areas | **sales** |
> | Permission codes | **5 codes: app.resolve, app.access, app.view, orders.approve, order-inbox.view** |
>
> Saving updates what the role editor offers for this app's roles straight away, without publishing. It grants nothing. · {warning, if any}
>
> Reply **yes** to {verb} the app, or **show settings** / **show markdown** / **show JSON** to see more.

On request: settings as a two-column table (Setting | Value), markdown as Markdown tables with exact names in backticks, JSON in a fenced ` ```json ` block.

## Mental model

- An **app** is a config item of item type `app` with two parts: the **record envelope** (`slug`, `name`, `description`, `full_path`, `parent_item_id`, `enabled`, `area`, `acl_required`, `version`, audit fields, §6.1) and the **app manifest** in `cfg_data`: `schema_version`, `app_type` (`native`, `extended`, `form`), data-access `system`, `multi_tenant`, `offline`, `identity`, built `runtime_package`, `security` (`claims`, `permission_codes`), `runtime_services` (`data`, `actions`) and `pages` (§1, §6.2–§6.6).
- The app's pages are separate config items of item type `app_page`; `pages[]` only lists them for routing and navigation (§1, §6.6).
- **Lifecycle:** author the saved draft (`create`, `update`, `soft_delete`) → **publish** copies the current saved record into the app's single published record → **resolve** builds the signed-in user's view of the published record. Resolve never reads the draft (§1, §9.1, §10.1).
- **Identity:** `slug` is immutable and unique across every config item type; `id` (UUID) is assigned on create. `get`, `update` and `soft_delete` take `id`; `get_by_slug` takes `slug`; `publish` and `resolve` take the slug as `app_slug`.
- Declaring a claim, permission code, data source or action grants nothing: every runtime endpoint the app later calls checks the caller's own permissions (§10.1).
- **`permission_codes` is the app's catalog** of codes the role editor offers for this app's roles of scope `app` and `tenant`. It grants nothing and is never compared with claims, pages, actions or existing grants (§6.5.1, §6.5.2).
- **The role editor reads the saved record** (the latest save, published or not, of an app not marked deleted), so a `create` or `update` changes the catalog at once, without publishing. Disabling the app does not remove it (§6.5.2, §8.6).
- **Which grants count in the app.** Resolve evaluates `app.access`, the claims map, actions and page visibility in the app's context **with no tenant**. Counted: roles of scope `app` for this app assigned without a tenant (directly or through a group), platform roles whose assignment names no app and no tenant, and grants made directly to the user or one of their groups. **Roles of scope `tenant` never count there**, although the role editor offers them this app's codes (§6.5.2, §10.1).
- `multi_tenant` is read only by the Portal's role administration, to decide whether to offer tenant-specific roles for the app; no operation of this tool reads it, and publish does not copy it (§1, §6.5.2).

## Prerequisites

- The `config-item_app` tool is connected and the user is signed in. The platform authenticates with `Authorization: Bearer <JWT>` (§3.1); the tool handles it. Never ask for or print a token.
- Claims checked (§3.3, §10.1): `app.view` (`get_by_slug`, `get`), `app.list` (`list`), `app.create` (`create`), `app.change` (`update`), `app.delete` (`soft_delete`), `app.publish` (`publish`), `app.resolve` then `app.access` (`resolve`). Changing `acl_required` also needs `acl.manage` (§6.1).
- Headers are not tool inputs. The tool takes the tenant from the MCP request's `x-tenant-id` header (tool description); a non-UUID value is refused by the server before any call, as `downstream call failed: invalid_tenant_id` (the API itself would answer 500, §3.3), and a blank one is dropped. Without `x-app-slug` the claim check runs in the platform context: platform roles assigned with no app and no tenant, plus direct grants. `resolve` checks `app.resolve` in its own app's context; `publish` does not, so `app.publish` granted only through one of the app's own roles doesn't count there (§3.3, §9.1, §10.1).
- Building the permission list reads app pages with `config-item_app-page` `get_by_slug` (P2, `references/permission-codes.md`).
- `form` apps also read their app pages with `config-item_app-page` `get_by_slug` (P8, P9, P11) and the forms their pages name with `config-item_form` `get_by_slug` (`form_type`, P8). New Form App pages are created through the `manage-app-page` skill (P10).

## The tool: `config-item_app`

Input `{ operation, validate_schema_as?, args }`; only `operation` is required. `args` (omitted = `{}`) is a closed object: unknown keys are rejected, also inside `data`, where the platform would drop them silently (§6.1). `id` must be a UUID and path slugs (`slug`, `app_slug`) at most 100 characters; the tool rejects other values before calling (the API answers a non-UUID id with 500 and a longer path segment with its router 404, §2.2, §8.2). Results are the raw API response (tool description). No output schema or annotations are published: response shapes come from the API reference, side effects are classified from it.

| `operation` | API (§) | Claim | Side effects |
|---|---|---|---|
| `get_by_slug` | GET /v3/config-items/app/by-slug/{slug} (§8.1) | `app.view` | read-only |
| `get` | GET /v3/config-items/app/{id} (§8.2) | `app.view` | read-only |
| `list` | GET /v3/config-items/app (§8.3) | `app.list` | read-only |
| `validate_schema` | none: runs the `create` / `update` input checks | none | read-only, writes nothing |
| `create` | POST /v3/config-items/app (§8.4) | `app.create` | ⚠️ creates a draft; changes the role editor's catalog |
| `update` | PATCH /v3/config-items/app/{id} (§8.5) | `app.change` | ⚠️ replaces the draft; an unknown id creates an app; changes the catalog |
| `soft_delete` | DELETE /v3/config-items/app/{id} (§8.6) | `app.delete` | ⚠️ disables the draft only |
| `publish` | POST /v3/native-apps/{app_slug}/publish (§9.1) | `app.publish` | ⚠️ makes the saved draft live (`form` apps: their pages too) |
| `resolve` | GET /v3/native-apps/{app_slug}/resolve (§10.1) | `app.resolve`, `app.access` | read-only |

### get_by_slug / get — one app (read-only)

| `args` | Type | For | Notes |
|---|---|---|---|
| `slug` | string | `get_by_slug` (required) | matched exactly, case-sensitive, at most 100 characters; 404 `app with slug "<slug>" not found` |
| `id` | string | `get` (required) | UUID; 404 `Config item not found`, or `Config item type mismatch: expected app, got <item type> not found` |

Both return `data` as one row in the camelCase read shape (§8.1, §8.2): `id`, `itemType`, `isDeleted`, `version`, `enabled`, `parentItemId` (always `null` on reads), `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`, `area`, `aclRequired`. A disabled app and an app marked deleted are returned like any other; `isDeleted` is `true` only for an app marked deleted outside this tool, since saves always store `false`. Fields for later calls: `id` (update, soft_delete), `slug` (writes, publish, resolve), `version` (publish card), `cfgData` (the base of every update, with the stored `security.permission_codes` for P4), `area`, `aclRequired`, `isDeleted`.

Example: `{ "operation": "get_by_slug", "args": { "slug": "app-order-desk" } }`.

### list — search, sort, page (read-only)

| `args` | Type | Notes |
|---|---|---|
| `fetchType` | `list` \| `paginated` | default `paginated`; `list` returns every match; `page` / `pageSize` are still checked, then ignored |
| `page` | number | integer ≥ 0, zero-based, default 0 |
| `pageSize` | number | integer 1–100, default 25 |
| `slugContains` | string | case-insensitive substring of `slug`; `%` and `_` are wildcards |
| `search` | string | case-insensitive substring of `name` or `slug`; `%` and `_` are wildcards |
| `sortModel` | array of `{ field, sort: asc \| desc }` | sent JSON-encoded by the tool; default `createdAt` desc |
| `filterModel` | array of items, or `{ items, logicOperator?: and \| or, quickFilterValues?: string[], quickFilterLogicOperator?: and \| or }` | item `{ field, operator, value? }`; `items` defaults to `[]`; sent JSON-encoded |

Fields for sort and filter: `id`, `itemType`, `isDeleted`, `version`, `enabled`, `parentItemId`, `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`, `area`, `aclRequired`. Operators: `contains`, `doesNotContain`, `startsWith`, `endsWith` (string value), `equals`, `is`, `=`, `doesNotEqual`, `not`, `!=`, `>`, `>=`, `<`, `<=`, `after`, `onOrAfter`, `before`, `onOrBefore` (non-null value), `isAnyOf` (non-empty array), `isEmpty`, `isNotEmpty` (no value). Quick-filter terms match `name`, `slug`, `description`, `fullPath`. Unknown fields are skipped. The tool checks the shape of both models before sending (the API would silently ignore a malformed one, §5.2, §5.3). A value the field can't be compared with (e.g. `version` `=` `"abc"`) fails the call with 500 `Failed to fetch config items`; how `area` and `cfgData` behave under each operator is not documented (§5.3, §8.3). Returns `data[]` (every app, enabled or not, marked deleted or not) and `pagination { page, page_size, total_records }`; `page` and `page_size` are `null` with `fetchType: "list"`.

Example: `{ "operation": "list", "args": { "search": "order", "sortModel": [{ "field": "name", "sort": "asc" }], "filterModel": { "items": [{ "field": "enabled", "operator": "is", "value": true }] } } }`.

## validate_schema

Read-only, writes nothing, needs no confirmation, crosses no stage. It runs the input checks of the operation named in `validate_schema_as` (`create` or `update`) on the `args` that operation would be sent (tool description).

- **Only if the live tool lists it.** Check the tool's `operation` enum as the client shows it now. If `validate_schema` is missing, or a call is rejected because `operation` doesn't accept it, skip every validation step for the rest of the conversation and go straight to the Review card. Never report that as a payload problem.
- Call: `{ "operation": "validate_schema", "validate_schema_as": "create", "args": { …exactly the create args… } }`; for `update`, `args` holds `id` and `data`.
- **Passed** (the result text starts with `validation: passed`): show the card for the same `args`.
- **Rejected** (an error listing each issue with its path, e.g. `operation "create": args.data.slug: …`): no card. Fix mechanical issues yourself: a missing key with a documented default, `identity.app_slug` = `slug`, `schema_version` as the string `"1.0"`, your own type mistake, a code `references/permission-codes.md` derives. A fix that changes a value the user gave or what they asked for (their slug, a page, a claim, the app type, removing or rewriting a stored permission code) is shown in plain words and asked first. Validate again; after 3 failed rounds, stop and report the remaining issues.
- The tool also rejects `create` and `update` when `security.claims` has entries but `permission_codes` is missing or empty (tool description). P1 avoids it.
- A pass never replaces the user's approval, and the write can still fail: slug uniqueness, Functional Areas, `acl_required` rights and permissions are checked only when the write runs.

## Item fields (`args.data`, §6.1)

Save fields are snake_case; reads return camelCase; save responses return snake_case.

| `data.` | Type | `create` | `update` (existing app) |
|---|---|---|---|
| `slug` | string | required; `^[a-z][a-z0-9_-]{0,127}$`, equal to `cfg_data.identity.app_slug`, unique across every config item type; keep it to 100 characters, or it can't be read by slug, published or resolved (§2.2) | required; trimmed, must equal the stored slug (it never changes) |
| `item_type` | string | required, `app` | required, `app` |
| `cfg_data` | object | required (below) | required; **replaces the stored `cfg_data` whole**, no merge at any depth |
| `name` | string ≤ 255 | absent or `""` → the slug; `null` rejected | absent: kept; trimmed; empty → 409 `23502` |
| `description` | string ≤ 1000 or null | stored as sent | absent: kept; `null`, `""` or spaces → `null`; trimmed |
| `full_path` | string ≤ 500 | absent or `""` → the slug | absent: kept; trimmed; empty → 409 `23502` |
| `parent_item_id` | UUID | not checked against items; `null` rejected | absent: kept |
| `enabled` | boolean or null | absent or `null` → `true` | absent: kept; `null` → 409 `23502` |
| `area` | string[] | absent → `[]` | absent: **kept and checked again**; `[]` clears; a list replaces |
| `acl_required` | boolean | `false` or absent only | a change needs `acl.manage` (below) |
| `version` | integer | ignored (never send) | ignored; every save adds 1, last write wins |
| `id` | UUID | forbidden | optional, must equal `args.id` |

`args.parameters` is `{ id? }`: forbidden on `create`, equal to `args.id` on `update`; leave it out.

The tool applies the existing-app rules to every `update`: it refuses a blank `name` or `full_path` and `enabled: null`, and compares `identity.app_slug` with the trimmed slug, although an `update` whose `id` matches nothing (which creates the app, §6.1.4) would accept them (tool contract).

**`area` (Functional Areas).** Outside `cfg_data`. The **codes** (not the `fa-` slugs) of published, active Functional Areas; stored with blank entries dropped, duplicates removed, sorted (other entries are not trimmed). Any other value fails with 400 `Unknown or unpublished Functional Area code(s): <codes>. Code: FA_NOT_PUBLISHED` (`error_code` `22023`). Valid codes: ask the user, or `config-item_functional-area` `list_published`.

**The stored `area` is checked again when `area` is left out** of an `update` or a `soft_delete`. If one of its Functional Areas was unpublished or deactivated since the last save, the call fails with `FA_NOT_PUBLISHED` although the user never touched `area`. Show the failing codes and ask: send `area` without them (a new card), or have the Functional Area published and active again first (§6.1.2, §14).

**`acl_required`.** On `create`, `true` fails with 400 `A new item cannot be created with acl_required=true; grant manage on it first, then restrict it. Code: ACL_MANAGE_GRANT_REQUIRED` (`error_code` `22023`). On `update`, a change needs `acl.manage` (plus an item-level manage allow when the app is already restricted); turning it on also needs an effective item-level manage allow; otherwise 403 (`error_code` `42501`) with `… Code: ACCESS_DENIED` or `… Code: ACL_MANAGE_GRANT_REQUIRED`. These checks ignore `x-app-slug` (§6.1.1, §8.6). None of this tool's operations consults `acl_required` when deciding access (§3.3, §14).

## cfg_data (§6.2–§6.7)

Checked on every `create`, `update` and `soft_delete`, never at publish. All problems come back together: 400 `Validation failed`, `error_code` `INVALID`, `details[]` entries `{ path, code, detail, severity, remediation, current?, proposed? }` (§6.7). "Empty" means missing, `null` or `""`; a value of only spaces passes.

| Key | Req. | Rule | Issue `code` |
|---|---|---|---|
| `schema_version` | yes | the **string** `"1.0"`; a number `1.0` is the same as `1` and fails, at the platform and in this tool (§6.2) | `REQUIRED`, `VALUE` |
| `app_type` | yes | `native`, `extended`, `form` | `REQUIRED`, `INVALID_APP_TYPE` |
| `system` | no | when not empty, matches `^[a-z][a-z0-9_-]{0,127}$`; empty is stored as sent and published as `core` | `INVALID_SYSTEM` |
| `multi_tenant` | no | boolean or `null` (absent / `null` = `false`); read by the Portal's role administration only, **not published** | `INVALID_MULTI_TENANT` |
| `offline` | no | boolean or `null` (absent / `null` = `false`); published and returned by resolve as `app.offline` | `INVALID_OFFLINE` |
| `identity` | yes | `{ app_slug, name, description }`, none empty; `app_slug` matches the slug pattern and equals `data.slug`; other keys stored, not published (§6.2, §9.1) | `REQUIRED`, `VALUE`, `APP_SLUG_MISMATCH` |
| `runtime_package` | yes unless `form` | exactly `package_type`, `file_storage_location_slug`, `path`, `entry_file`, none empty; any other key rejected. **`path` is the id (UUID) of the file folder that holds `entry_file`**: the entry page is looked up as `entry_file` in that folder (a non-UUID `path` makes it fail with 500, a folder without the file with 404); static assets are read from storage at `<path>/assets/<asset>`, not from the folder. The save and publish check no format (§6.3, §14). Not checked at all for `form` | `INVALID_RUNTIME_PACKAGE` |
| `security` | yes | `claims`: array (may be empty) of strings matching `^[a-z0-9][a-z0-9_-]*\.[a-z0-9][a-z0-9_-]*$`, duplicates allowed; `permission_codes`: **always sent by this skill** (P1), below; other keys not checked (§6.4.1, §6.5.1) | `REQUIRED`, `INVALID_CLAIM_FORMAT`, `INVALID_PERMISSION_DEFINITION`, `DUPLICATE_PERMISSION_CODE` |
| `runtime_services` | yes | `data` and `actions` arrays (may be empty); other keys not checked (§6.4.2, §6.4.3) | `REQUIRED` + the entry codes below |
| `pages` | yes | array (may be empty) (§6.6) | `REQUIRED` + the entry codes below |
| any other key | — | rejected | `INVALID` |

**`security.permission_codes`** (§6.5.1): how to build it is in `references/permission-codes.md`. When present it must be an array (`null` is rejected). Each entry is `{ code, object, action, description?, enabled? }`: `code` matches the claim pattern and is unique in the list; `object` and `action` equal its two halves; `description` is a string or `null`; `enabled` a boolean (absent = `true`, `null` rejected); any other key rejected. A code with `enabled: false` is not offered for new grants. Publish copies it with `security`; resolve doesn't return it (§9.1, §10.1).

**`runtime_services.data[]`** (shell data sources, §6.4.2): only `source_type` (`domain`, `view`, `file_set`), plus `domain` for a `domain` source or `source_slug` for `view` / `file_set` (the other key absent or empty). No two entries with the same type and target (two entries without `source_type` also count as duplicates). Existence isn't checked at save. Codes: `INVALID_DATA_SOURCE_SHAPE`, `DUPLICATE_DATA_SOURCE`.

**`runtime_services.actions[]`** (shell actions, §6.4.3): exactly `action_key` (unique), `action_type` (`pe_action`, `workflow`, `prompt`, `script`, `record_insert`, `record_update`, `record_delete`, `file_upload`, `file_download`, `route`), `slug` (the target; for record actions the domain) and `required_claim` (claim pattern; it decides the action's `enabled` flag at resolve). `placement`, `disabled_reason`, `api_endpoint`, `execute`, `enabled`, `domain` and any other key are rejected. Codes: `INVALID_ACTION_SHAPE`, `INVALID_CLAIM_FORMAT`, `DUPLICATE_ACTION_KEY`.

**`pages[]`** (§6.6): `page_slug` and `path` (not empty, each unique), `label` (not empty), `show_in_menu` (JSON boolean), `display_order` (integer: `10` passes, and so does `10.0`, which is the same as `10`; `10.5` fails; pages keep the array order; keep it under 16 digits, see Pitfalls). `required_claims`, `claims`, `allowed_roles`, `visible`, `source_ref`, `component`, `layout`, `tabs`, `actions` are rejected: page claims belong to the app page, and `visible` is calculated at resolve. Other keys are stored, published and returned by resolve. Codes: `INVALID_PAGE_SHAPE`, `DUPLICATE_PAGE_SLUG`, `DUPLICATE_PAGE_PATH`. For a `form` app, build each entry by P8 (Form apps).

Not checked at save (§6.7): whether referenced pages, domains, views, file sets, storage locations or action targets exist; whether claims or `permission_codes` cover what pages and actions use; the format of `runtime_package.path`.

Minimal `form` app `cfg_data` (no package; the list holds the three P2 platform gates): `{ "schema_version": "1.0", "app_type": "form", "identity": { "app_slug": "app-intake-forms", "name": "Intake Forms", "description": "Forms for new customer intake." }, "security": { "claims": [], "permission_codes": [ { "code": "app.resolve", "object": "app", "action": "resolve", "description": "Resolve Intake Forms and its pages" }, { "code": "app.access", "object": "app", "action": "access", "description": "Open Intake Forms" }, { "code": "app.view", "object": "app", "action": "view", "description": "Load Intake Forms" } ] }, "runtime_services": { "data": [], "actions": [] }, "pages": [] }`.

## Form apps (P8–P11)

For a `form` app, `pages[]` and `security.claims` are built the way the Portal's Form App editor builds them, from the app pages the app lists. These are **Portal rules**: the platform checks neither against the pages (§6.4, §6.6, §6.7).

**P8 · A `pages[]` entry**, built from its app page (read with `config-item_app-page` `get_by_slug`):

| Key | Value |
|---|---|
| `page_slug` | the app page's slug, `apg-form-app-<suffix>` (P10) |
| `label` | the page's `identity.name` |
| `show_in_menu` | `true`, unless the user wants the page hidden from the menu |
| `display_order` | `10`, `20`, `30`… in page order; a new page gets the highest stored value plus `10` |
| `path` | `/<page_slug>`; `/<page_slug>/:recordId` for a `form` page bound to a process (`render.form_binding.type` `pe_selection`) or to a form whose `form_type` is `edit` or `detail` (`config-item_form` `get_by_slug`). Never a record part on `table` / `table_form` pages |

The Form App runtime builds its menu links from `page_slug`; the Portal editor reads the record part of `path` to show the page's record context. A record parameter name the user chose (for example `:orderId`) is kept. Only entries for pages the user adds or changes are rebuilt; the others stay as stored.

**P9 · `security.claims`** = `app.access` plus every entry of each listed page's saved `security.required_claims`, each once, in page order. Rebuilt on every `create` and `update` of a `form` app. A stored claim no listed page requires any more is dropped and shown in the Changes row as "no longer used by any page" (it grants nothing, §6.4). A page that can't be read adds `<page_slug>.view` only, and the card says whose claims are missing. The permission codes then follow P2 / P4 as for any app.

**P10 · Pages of a Form app** all start with `apg-form-app-`: the Portal opens an app page in its Form App page editor only with that prefix, and that editor won't save without it.
- **Create a Form app** (workflow below): the app slug takes no prefix; every page the user names gets `apg-form-app-<suffix>` without being asked. The pages are created first through `manage-app-page`, then the app, then publish is offered. Each step has its own card; none is chained.
- **Add a page to a Form app** (workflow below): the page is created first through the `manage-app-page` skill, then this skill updates the app, then it offers to publish. Each step has its own card; none is chained.
- **A listed page without the prefix:** say so on reads and on any card, and that the Portal opens it in the general page editor. Offer the replacement through `manage-app-page` (a new prefixed page, then an update listing it instead). Never remove or replace a listed page without a yes.

**P11 · Before publishing a `form` app**, read every distinct `page_slug` in `pages[]` with `config-item_app-page` `get_by_slug`. One missing page makes publish fail and publish nothing (§9.1): show it, and offer no publish card until the page is created or its entry removed.

## create ⚠️

**Slug check before create (S1).** Once the slug is chosen, and before `validate_schema` and the create Review card, call `pivotly_check_slug` with `{ "slug": "<slug>" }`. It is a read: no card, no approval. Slugs are unique across every config item type, and a deleted item keeps its slug, so a `get_by_slug` on this type alone is not enough. `taken` → name each holder (item type, name, deleted or not), propose a free slug and check it again; no create card. `unknown` → say which types could not be checked (`not_checked`) and add that as a warning line on the card. `available` → go on. The create can still be refused as a duplicate; then follow the error table.

Creates one draft, version 1. Nothing is published, but the role editor's catalog for this app's roles changes at once (§6.5, §8.4). Not idempotent: repeating it fails with 409. Review card first.

Example. The `permission_codes` list is built by P2 from this manifest: the platform gates `app.resolve`, `app.access`, `app.view`; the claim and action claim `orders.approve`; `order-inbox.view` for the one page (its saved app page requiring nothing else and having no actions). Each entry is shaped by P3:
```json
{ "operation": "create", "args": { "data": {
  "slug": "app-order-desk", "item_type": "app", "name": "Order Desk",
  "description": "Review and route incoming orders.",
  "cfg_data": { "schema_version": "1.0", "app_type": "native", "system": "core",
    "identity": { "app_slug": "app-order-desk", "name": "Order Desk", "description": "Review and route incoming orders." },
    "runtime_package": { "package_type": "react_vite", "file_storage_location_slug": "fsl-default", "path": "7d3f1c2a-5b6e-4f80-9a1b-2c3d4e5f6a7b", "entry_file": "index.html" },
    "security": { "claims": ["orders.approve"],
      "permission_codes": [
        { "code": "app.resolve", "object": "app", "action": "resolve", "description": "Resolve Order Desk and its pages" },
        { "code": "app.access", "object": "app", "action": "access", "description": "Open Order Desk" },
        { "code": "app.view", "object": "app", "action": "view", "description": "Load the Order Desk files" },
        { "code": "orders.approve", "object": "orders", "action": "approve", "description": "Approve an order" },
        { "code": "order-inbox.view", "object": "order-inbox", "action": "view", "description": "See the Inbox page" } ] },
    "runtime_services": { "data": [{ "source_type": "domain", "domain": "order" }],
      "actions": [{ "action_key": "approve", "action_type": "workflow", "slug": "wf-order-approval", "required_claim": "orders.approve" }] },
    "pages": [{ "page_slug": "order-inbox", "path": "/inbox", "label": "Inbox", "show_in_menu": true, "display_order": 1 }] } } } }
```
Add `area` only with codes the user gave or `list_published` returned. Success: HTTP 201, `data` is the stored row (snake_case), `meta { action: "insert", id, slug, version: 1, item_type: "app" }`, `message: "success"`. Keep `data.id`.

| Error | Next action |
|---|---|
| 409 `23505` `Slug "<slug>" already exists. Provide _parameters.id to update the existing record (id=<existing id>).` | An app has this slug (maybe disabled). Offer to change that app instead through the **Update workflow**: read it, apply the change to its stored `cfgData`, refresh its codes by P4, new card. Never resend this create payload as an update. |
| 409 `23505` `duplicate key value violates unique constraint …` | The same slug was created at the same moment. Read it with `get_by_slug` and report. |
| 400 `22023` `Slug "<slug>" already exists with item_type "<type>"; cannot save as "app".` | The slug belongs to another config item type; ask for another slug. |
| 400 `… Code: FA_NOT_PUBLISHED` (`22023`) | Show the named codes; ask for corrected codes or to leave `area` out. |
| 400 `… Code: ACL_MANAGE_GRANT_REQUIRED` (`22023`) | Drop `acl_required: true`; restrict later with `update`. |
| 400 `INVALID` (`Validation failed`) | Read every `details[]` entry (§6.7); fix as in validate_schema (`INVALID_PERMISSION_DEFINITION`, `DUPLICATE_PERMISSION_CODE`: `references/permission-codes.md`); validate again; new card. |
| 400 request check (`details[].field` names the field; `Schema validation error` when several) | Fix the named field. |
| 400 `ID should not be provided for creation. Use PATCH for updates.` | Remove `data.id` / `parameters.id`. |

## update ⚠️

Replaces the stored draft (`args.id` + `args.data`), adds 1 to the version, never changes the published app, and changes the role editor's catalog at once (§6.5, §8.5). Send the stored `slug`, `item_type: "app"` and the **complete** `cfg_data`: start from the stored `cfgData`, apply the change, then refresh `security.permission_codes` by P4. Leave `area` and `acl_required` out unless the user asked to change them (a left-out `area` is kept and checked again). A disabled app stays disabled unless `enabled: true` is sent. Updating an app marked deleted clears the mark (§8.5). Success: HTTP 200, `meta.action: "update"`, `meta.version` the new version.

**Always take `args.id` from a read.** An `id` no item has **creates a new app** with that id under the create rules (no trimming, `area` `[]`, slug uniqueness checked, `acl_required: true` refused), with HTTP 200 and `meta.action: "insert"`; the claim checked is still `app.change` (§6.1.4, §14).

Errors besides the create ones: 400 `Slug mismatch for id <id> (…)` (`22023`) → send the stored slug; 400 `Item type conflict for slug …` (`22023`) → the id is not an app; 400 `ID mismatch between URL and body.` → `parameters.id` / `data.id` must equal `args.id`; 400 `FA_NOT_PUBLISHED` with `area` left out → a stored code (see `area`); 403 `… Code: ACCESS_DENIED` / `… Code: ACL_MANAGE_GRANT_REQUIRED` (`42501`) → no rights for the `acl_required` change: leave it out or ask an administrator; 409 `23502` → `name` / `full_path` blank or `enabled: null` (§8.5, §11).

## soft_delete ⚠️

`{ "operation": "soft_delete", "args": { "id": "<id>" } }`. Send **no `cfg_data`** (P7); the only `data` this skill sends here is `area`, to get past `FA_NOT_PUBLISHED` (below). The platform saves the app again with `enabled: false` and a new version (§8.6). The record is **not** marked deleted: it stays readable and listed, its slug stays taken, it can still be published, **an already published app keeps resolving**, and the permission catalog stays (§6.5, §8.6, §14). Nothing in this tool removes or unpublishes an app. Repeating the call succeeds again.

The stored `cfg_data` is validated again, so a stored manifest that no longer passes blocks the call until an `update` fixes it. The stored `area` is checked again too: a code no longer published and active fails with `FA_NOT_PUBLISHED`; with the user's yes, show a new card for `soft_delete` with `data: { "area": [<stored codes without the failing ones>] }` (§6.1.2, §8.6). A stored `display_order` of 16 or more digits is read back as a string and fails the check too; an `update` with the number restored fixes it (§6.6, §8.6).

Success: HTTP 200, `data.enabled: false`, `data.is_deleted: false`, `meta.action: "update"`. Errors: 404 `Config item not found` / `Config item type mismatch: …`; 409 `Config item '<id>' is already deleted` (marked deleted outside this tool; an `update` clears the mark); 400 `INVALID`; 400 `FA_NOT_PUBLISHED`. Turn it back on with the Update workflow (`enabled: true`).

## publish ⚠️

`{ "operation": "publish", "args": { "app_slug": "app-order-desk" } }`. Copies the saved record, as it is now, into the app's single published record, replacing any earlier one; `pub_id` stays the same on republish (§9.1). The manifest isn't validated again and referenced items aren't checked; a disabled app is published like any other; an app **marked deleted** is not found.

Published: `app_type` (`native` when empty), `system` (`core` when empty), name and description (from `identity`, else the record's), `runtime_package` (`{}` when absent), the whole `security` (with `permission_codes`), `runtime_services`, `pages`, `offline` (`false` when absent or `null`) and the version. `multi_tenant`, other `identity` keys, `enabled` and `area` are not published.

**`form` apps also publish the app page of every distinct `page_slug` in `pages[]`**, all or nothing: the only check is that each page record exists; one failure publishes nothing. For `native` and `extended` apps nothing about the pages is checked: publish each app page with `config-item_app-page`, or it resolves with `visible: false` (§9.1).

Success: `data { pub_id, app_slug, system, version, pages_published }` (`pages_published` is `0` for `native` / `extended`), `message: "App published"`.

| Error | Next action |
|---|---|
| 500 `APP_NOT_FOUND` `No app config found for slug "<app_slug>".` | A caller error despite the 500: check the slug. If the read shows `isDeleted: true`, an `update` clears the mark first. |
| 409 `23514` `page publish failed for "<page_slug>": <reason>` (`details[0].code` `INVALID`) | `form` app: create or fix that app page, then publish again. Nothing was published. |
| 400 `REQUIRED` `app_slug required` | Pass the slug. |
| another five-character code | Report it; nothing was published (§11). |

## resolve (read-only)

`{ "operation": "resolve", "args": { "app_slug": "app-order-desk" } }`. Builds the signed-in user's view of the **published** record; the saved draft and its `enabled` flag are never read (§10.1). The body is the raw resolve envelope `{ result, message, error_message, error_code, error_detail, meta, data }` (ignore `meta`).

On success `data` holds:
- `app`: `schema_version` (`1.0`), `app_type`, `system`, `identity { app_slug, name, description }`, `runtime_package`, `offline`, and `pages[]` as authored plus a calculated `visible`;
- `runtime_config { api_base_url: "/api/v3", app_slug, runtime_config_key: "__PIVOTLY_RUNTIME_CONFIG__" }`;
- `claims`: one boolean per published claim;
- `data_access[]`: per shell data source, `read`, `create`, `update`, `delete`, `purge`, plus `read_attributes` / `write_attributes` / `unmask_attributes` for `domain` and `view`, `download` / `upload` for `file_set`. `view` sources are always `read: true` and nothing else; `domain` values may be up to 15 minutes old;
- `actions[]`: `{ action_key, enabled }`, `enabled` meaning the user holds its `required_claim`.

A page is `visible: false` when no published app page has its `page_slug`; otherwise `visible: true` only when the user holds every entry of that page's published `security.required_claims` (whether the page belongs to this app, or is enabled, is not checked). Every value is evaluated in the app's context **with no tenant** (Mental model, §6.5.2, §10.1). If the claims evaluation fails, `claims` is `{}`; if the actions evaluation fails, `actions` stops early; both still return HTTP 200. `permission_codes` is not returned.

| `error_code` | HTTP | Meaning → next action |
|---|---|---|
| `APP_NOT_FOUND` | 404 | No active published record → offer to publish. |
| `APP_ACCESS_DENIED` | 403 | The user lacks `app.access` in this app's context without a tenant → an administrator grants it on a role of scope `app` for this app assigned without a tenant, on a platform role assigned with no app and no tenant, or directly to the user or one of their groups. A grant on a tenant-scoped role never counts here (§6.5.2, §10.1). The role editor offers `app.access` for this app's roles only when it is in the catalog (P2). |
| `DATA_SOURCE_UNRESOLVED` | 500 | `data.unresolved[]` names each failing source: `SOURCE_NOT_RESOLVED` (its domain isn't published, or it names no `domain` / `source_slug`) → publish that domain or remove the source, then publish the app again; a five-character code → report. |
| `REQUIRED` | 500 | Empty `app_slug` → pass the slug. |
| five-character code | 500 | `App resolve exception` → report; don't retry in a loop. |

A plain 403 `{"error":"Authorization failed. …"}` means the user lacks `app.resolve`. A 500 standard envelope `Internal server error` means the resolve couldn't run; report it.

## Shared mechanics

- **Envelopes.** Reads and saves: `{ data, meta, status, error, message?, pagination? }`; errors: `data: null`, `error: true`, `message`, plus `details?` and `error_code?` (§4.1, §4.2). The claim denial is a plain `{"error":"Authorization failed. You don't have access to perform this action."}` with 403; an unknown path gets the router's 404 body (§3.3, §4.3). Resolve uses its raw envelope (§10.1).
- **Where codes appear (§4.5, §11).** `error_code` holds `INVALID`, `APP_NOT_FOUND`, `REQUIRED`, or a five-character database state code (`22023` → 400, `23502` / `23505` / `23514` → 409, `42501` → 403). `FA_NOT_PUBLISHED`, `ACL_MANAGE_GRANT_REQUIRED` and `ACCESS_DENIED` sit at the end of `message` as `Code: <CODE>`. Validation issues are in `details[].code`. On the other save errors, read `error_code` and `message`; never parse `details`.
- **`22023` and `42501` are shared codes.** `22023` covers a slug taken by another type, a slug mismatch, an item-type conflict, `FA_NOT_PUBLISHED` and `ACL_MANAGE_GRANT_REQUIRED` on create; `42501` covers `ACCESS_DENIED` and `ACL_MANAGE_GRANT_REQUIRED` on restrict. Read `message` to tell them apart (§11).
- **Branch on `error_code`, not the status:** publish `APP_NOT_FOUND`, resolve `REQUIRED` and `DATA_SOURCE_UNRESOLVED` are caller errors sent as 500 (§11, §14).
- **Case styles are mixed on purpose:** save fields snake_case (`full_path`, `acl_required`), read rows and `list` args camelCase (`fullPath`, `aclRequired`, `cfgData`, `pageSize`), `cfg_data` contents snake_case everywhere, `pagination.page_size` snake_case.

## Workflows

**Find / read an app.** Slug known → `get_by_slug`. Words only → `list` with `search`. Show name, slug, type, enabled, version, Functional areas, Restricted access, page labels and the number of permission codes, and say so when `isDeleted` is `true`. `form` app: flag listed pages without the `apg-form-app-` prefix (P10). No `permission_codes` stored → say once that the role editor offers no codes for this app's roles and offer an update; never save without a yes (P6).

**Create an app.**
1. Collect: slug (suggest one from the name; `^[a-z][a-z0-9_-]{0,127}$`, at most 100 characters in practice), name, description, app type, package (non-`form`: the id of the folder holding the built files, and the entry file), claims, pages, data sources, actions. Functional Area codes: from the user or `config-item_functional-area` `list_published`; none → leave `area` out. Never set `acl_required: true`.
2. Build `args.data` with `identity.app_slug` = `slug` and `schema_version: "1.0"`. A `form` app follows **Create a Form app** below instead.
3. Build `security.permission_codes` (`references/permission-codes.md`).
4. Validate, only if the live tool lists `validate_schema` (otherwise go to step 5): `validate_schema` with `validate_schema_as: "create"` and the exact `create` args. Rejected → fix mechanical issues; ask before changing a value the user gave; validate again; after 3 rounds stop and report. Passed → step 5.
5. ⚠️ Show the same payload, with the Permission codes row → Review card (render, then wait). Change requested → back to step 3.
6. Call `create` with exactly that payload. On error: report, propose a fix, back to step 3. Never retry unasked.
7. Report the saved `id`, `version`, Functional areas and permission-code count. **STOP. Offer: "Publish the app".**

**Update an app.**
1. `get_by_slug` (or `get`) → `id`, `slug`, `cfgData`, `area`, `aclRequired`, `version`, `isDeleted`.
2. Apply the change to the full stored `cfgData`. Keep `slug`. Leave `area` out unless the user changes it (then exact codes only); leave `acl_required` out unless asked. `isDeleted: true` → the card warns that saving clears the mark. `form` app: build added or changed `pages[]` entries by P8 and rebuild `security.claims` by P9.
3. Build or refresh `security.permission_codes` (`references/permission-codes.md`): keep (disabled entries stay disabled), add, flag; never remove or fix a stored entry without a yes (P4, P6).
4. Validate, only if the live tool lists `validate_schema` (otherwise go to step 5): `validate_schema_as: "update"` with the exact `update` args (`id` + `data`). Same fix rules and 3-round limit.
5. ⚠️ Show the payload with a Changes row (before → after) and the Permission codes row → Review card (render, then wait). Change requested → back to step 3.
6. Call `update` with exactly that payload. On error: report, propose a fix, back to step 3.
7. Report the new version; say the live app is unchanged but the role editor's catalog already changed. **STOP. Offer: "Publish the app".**

**Create a Form app** (P10). Pages first, then the app, so P9 can read their claims.
1. Collect the app: slug (from the name, e.g. `app-intake-forms`; the app slug takes **no** `apg-form-app-` prefix, only its pages do), name, description, Functional Areas. Then its pages: each one's name and layout. Show the planned page slugs in one list, each `apg-form-app-<suffix>` with the suffix made from the page name (`manage-app-page` F2), and let the user change the suffixes. No pages named → create the app with `pages: []` and offer "Add a page to a Form app" after it; never invent a page.
2. Create each page through the `manage-app-page` skill as a Form App page, one card each. Report each save before the next.
3. Create the app: `app_type: "form"`, no `runtime_package`, `pages[]` by P8, `security.claims` by P9, `security.permission_codes` by P2 → validate → Review card (render, then wait) → `create`.
4. **STOP. Offer: "Publish the app"** (it publishes every page with it, P11).

**Add a page to a Form app** (P10).
1. `get_by_slug` the app; confirm `app_type` is `form`.
2. The page doesn't exist yet → create it through the `manage-app-page` skill (its Form App page rules and its own card). Report the saved page, then go on only when the user says so.
3. Update the app by the Update workflow: add the P8 entry, rebuild `security.claims` by P9, refresh the permission codes by P4 → its own card.
4. **STOP. Offer: "Publish the app"** (it publishes the new page with the others, P11).

**Disable an app.**
1. Read it → `id`, `enabled`.
2. ⚠️ Show `soft_delete` with `args.id` and the warning "Stays published and keeps resolving; the slug and the permission catalog stay" → Review card (render, then wait).
3. `soft_delete` with `args.id` only, no `cfg_data` (P7). On `FA_NOT_PUBLISHED`: show the failing stored codes; with the user's yes, show `soft_delete` with `data: { "area": [...] }` without them → Review card (render, then wait). Report `enabled: false` and the new version. Re-enable later with the Update workflow (`enabled: true`).

**Publish an app.**
1. `get_by_slug` → show what is saved now: `version`, `app_type`, `enabled`, pages (for `form`, the app pages published with it, each read first by P11). `multi_tenant` and `area` are not published. `isDeleted: true` → publish would fail with `APP_NOT_FOUND`; offer the Update workflow first.
2. ⚠️ Show `publish` built from the **saved record**, not an earlier create payload; warn when `enabled` is false or it is a `form` app → Review card (render, then wait).
3. `publish` with `args.app_slug`.
4. Verify: `data.version` equals the saved `version`; for `form`, `pages_published` equals the distinct page count. Report that, and offer `resolve` to see the app as the user does.

**Resolve an app** (no confirmation): `resolve` → summarise visible pages, claims held, data access and enabled actions; on an error use the resolve table.

## User phrasing → call

| User says | Call |
|---|---|
| "show me app-order-desk", "what's in the order desk app" | `get_by_slug` `{ slug }` |
| "find apps about orders", "list my apps" | `list` `{ search }` / `{}` |
| "which apps are disabled" | `list` `filterModel` `{ items: [{ field: "enabled", operator: "is", value: false }] }` |
| "is this app valid?", "check it before saving" | `validate_schema` with `validate_schema_as` `create` or `update` |
| "make a new app" | Create workflow |
| "make a form app for intake with an Orders and a Customers page" | Create a Form app workflow (P10) |
| "add a page to my form app" | Add a page to a Form app workflow (P10) |
| "the page doesn't show in the Form App editor" | Find / read; then P10 (page not listed, or no `apg-form-app-` prefix) |
| "add a page / action / data source / claim", "point it at the v2 build" | Update workflow (`cfg_data` sent whole, permission codes refreshed) |
| "which permissions can I grant for this app", "what's in the app's permission catalog" | `get_by_slug`; show `cfgData.security.permission_codes` (`code` — `description`, disabled ones marked) |
| "add a permission to the app", "the role editor doesn't show X" | Update workflow with P2 / P4 |
| "the role editor says this application defines no Permission Codes yet" | Update workflow (P6: full list added) |
| "stop offering permission X" | Update workflow; that entry gets `enabled: false` (P3, P4) |
| "which Functional Areas can I use" | `config-item_functional-area` `list_published` (codes, not `fa-` slugs) |
| "put it in Functional Area X", "remove its areas" | Update workflow with `area: [..]` / `area: []` (codes only) |
| "restrict access to this app" | Update workflow with `acl_required: true` (needs `acl.manage`) |
| "turn off / delete the app" | Disable workflow (`soft_delete`) |
| "turn it back on" | Update workflow with `enabled: true` |
| "publish it", "make it live" | Publish workflow |
| "is it live?", "what do I see in the app" | `resolve` `{ app_slug }` |
| "the app says Access denied", `APP_ACCESS_DENIED` | `resolve`; then the `APP_ACCESS_DENIED` row (which grants count) |

## Pitfalls

- **Saved but nothing changed in the app:** saves never publish; resolve reads only the published record. Publish again.
- **…but the role editor changed at once:** `permission_codes` is read from the saved record, not the published one (§6.5.2).
- **A `null` permission list is rejected:** send an array or nothing; this skill always sends an array (§6.5.1, P1).
- **Removing or disabling a code does not revoke it** from roles that already hold it (§6.5.2); that is why P4 never removes one silently.
- **Granted, but the app still denies it:** a grant on a tenant-scoped role never counts at resolve, although the role editor offers the code there (§6.5.2, §10.1).
- **`runtime_package.path` must be the folder id** (UUID) that holds the entry file, or the app's entry file can't be served; the save and publish accept any text. The assets route reads `<path>/assets/…` straight from storage, so files uploaded into that folder are not served as assets (§6.3, §14).
- **`schema_version` must be the string `"1.0"`:** a number `1.0` is the same as `1` and fails with `VALUE` (§6.2, §14).
- **Stored Functional Area went away:** `update` and `soft_delete` fail with `FA_NOT_PUBLISHED` although `area` wasn't sent; send `area` without the failing codes (§6.1.2, §14).
- **Disabled but users still open it:** `soft_delete` doesn't unpublish or stop resolve. Nothing here removes an app.
- **Publish says `APP_NOT_FOUND` for an app you can read:** it is marked deleted (`isDeleted: true`); an `update` clears the mark (§8.5, §9.1).
- **`APP_SLUG_MISMATCH`:** `identity.app_slug` must equal `slug`; on update the slug can't change.
- **Update created a second app:** the `id` matched no item (HTTP 200, `meta.action: "insert"`). Always read the `id` first.
- **`cfg_data` keys vanished:** `update` replaces `cfg_data` whole; always start from the stored `cfgData`.
- **Slug longer than 100 characters:** it saves (up to 128), but `get_by_slug`, `publish` and `resolve` can't address it (§2.2).
- **`DATA_SOURCE_UNRESOLVED`** fails the whole resolve when one shell data source can't be resolved.
- **Page `visible: false`:** no active published app page record, or the user lacks a claim it requires. Only `form` app publishes publish pages.
- **A Form App page the app doesn't list** is not shown in the Form App editor and is not published with the app (§9.1, P10).
- **`path` is not how a Form app links pages:** the Form App runtime builds its menu links from `page_slug`; only the Portal editor reads `path` (P8).
- **`version` is not a concurrency check:** two concurrent updates both succeed and the later one wins (§6.1.1).
- **A non-UUID tenant id** is refused before any call with `downstream call failed: invalid_tenant_id`, and a blank one is dropped; the API's 500 for either never happens through this tool (§3.3).
- **Huge `display_order`:** 16 or more digits is stored but read back as a string, after which a `soft_delete` (and an `update` that resends the read `cfgData`) fails with `INVALID_PAGE_SHAPE` (§6.6).
- **Not documented** by the tool listing: an output schema and side-effect annotations (shapes here come from the API reference), and the exact form a failed call takes in the MCP result beyond "the raw API response". Read the result before chaining.
- **Layer differences:** `sortModel` / `filterModel` are JSON strings in the API but an array / object in the tool, which encodes them. The 409 slug message says `_parameters.id`; with this tool, use `update` with `args.id`. The platform drops unknown `data` keys silently; the tool rejects them. The tool refuses blank `name` / `full_path` and `enabled: null` on every `update`, although an update that creates the app would accept them (§6.1.4).
