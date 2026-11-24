---
name: manage-system
description: Find, read, list, filter, create, update, disable (update with enabled false) and permanently delete Pivotly systems (config items of item_type system that register a source or target of data, such as an ERP or CRM, under a slug other configuration refers to) through the Pivotly MCP tool config-item_system, showing the exact payload and getting a yes before every write. Use it whenever someone mentions a Pivotly system, a system slug or the systems under Admin → Systems, even without naming Pivotly, e.g. register our Acme ERP as a system, which systems do we have, show me the acme_erp system, add a contact email to the hubspot system, put this system in the finance area, turn off that system, mark it inactive, delete the old ERP system for good, why did my system save fail, FA_NOT_PUBLISHED, Slug mismatch.
category: core
---

```skill
category: core
```

# Manage Pivotly systems

`§` numbers cite the internal system API reference this skill was written from (revision 2026-11-13). That document is not shipped with the plugin; everything needed is in this file.

## Safety / confirmation policy

- **Never write without a yes on the exact payload.** `create`, `update` (including disable and re-enable) and `delete_permanently` each need their own confirmation, given after the user has seen the exact `operation` and `args` in the Review card. A yes covers one call, never a chain.
- **Irreversible calls carry `confirm_irreversible: true` (server rule).** The server refuses `delete_permanently` unless the call has `confirm_irreversible: true` next to `operation` (never inside `args`). Add it only to the one call the user has just approved on its card; never to any other call, where the server refuses it too. A refusal that names `confirm_irreversible` means nothing was sent: show the card and wait for a yes. Never add the flag just to get past the refusal.
- **Every ⚠️ step renders the Review card with `show_widget`; Markdown only when that tool is unavailable or the call fails.** Then stop and wait.
- **Writes take effect immediately.** A system has no draft or publish step (§1, §9): what is saved is what other configuration sees. Say so before the first write; never promise a review step after saving.
- **One request, one write per gate.** "Disable it and then delete it" is two gates: disable, report, then a separate delete card.
- ⚠️⚠️ **`delete_permanently` is permanent and cannot be undone** (§8.7). It always gets its own confirmation, never bundled with another write and never carried over from an earlier yes. The card warns that it is permanent and cannot be undone, and offers disabling (`enabled: false`) as the reversible alternative.
- **Safe-use step before any delete:** a delete by id removes whatever config item that id names, whatever its type (§8.7). So always read the id with `get` first, confirm `itemType` is `system`, and show the user its `slug` and `name` in the card. If `get` fails, or the item is not a system, do not delete.
- **Never retry a failed write unasked.** Report the error and propose a fix.
- Resolve every unknown value (slug, name, area code, id) before the card. A card never contains a `<placeholder>`.

## Review card

Every ⚠️ step shows this card and waits for the reply. Never call the tool before it.

**Render procedure (required, in this order):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]` (silently; platform `desktop` unless the client is mobile).
3. Call `show_widget` with the HTML card below and a specific `title` such as `review_create_system_acme_erp`.
4. End the turn. Don't restate the card in prose (one short line at most). Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback. Never put `<details>` or HTML in the fallback.

**Plain words** (visible summary and All settings only; Markdown preview and JSON keep exact names)

| Source value | Say |
|---|---|
| `enabled: true` / `false` | Is Active on / Is Active off (shows as INACTIVE, "Status: Disabled") |
| `area: ["finance"]` | Area · finance |
| `area: []` | Area · Unassigned |
| `acl_required: false` / `true` | Not restricted / Restricted (needs an access grant on top of the permission, §3.4) |
| `description: null` or `""` | No description |
| `cfg_data` | System Configuration (free-form settings, not validated, §6.2) |
| `full_path` | Path (defaults to `/systems/<slug>`) |

**Icon:** system → `ti-server`.

**Summary column headers:** "Setting" | "Value".

**Visible summary rows:** Name, Slug, Is Active, Area, Description, then one row per `cfg_data` key the user set (label = the key, value as given). Subtitle per operation: create → "New system · {description}"; update → "Update · version {current version} → {next}"; disable → "Disable · Is Active cleared"; delete → "Delete permanently · cannot be undone".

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
    <i class="ti ti-server" style="font-size:20px;margin-top:2px;color:var(--text-secondary)" aria-hidden="true"></i>
    <div>
      <p style="margin:0;font-weight:500">{System name}</p>
      <p style="margin:0;font-size:13px;color:var(--text-secondary)">{What happens} · {description}</p>
    </div>
  </div>
  <div style="border-top:0.5px solid var(--border);margin:14px 0 12px"></div>
  <div style="display:grid;grid-template-columns:1fr 1fr;row-gap:8px;font-size:13px">
    <span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">Setting</span><span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">Value</span>
    <span style="color:var(--text-secondary)">{Setting label}</span><span style="font-weight:500">{Plain value}</span>
  </div>
  <p style="font-size:13px;color:var(--text-secondary);margin:14px 0 0">{notable settings, joined with ·}</p>
  {only for delete, or an update that drops cfg_data keys or clears area:}
  <p style="font-size:13px;color:var(--text-warning);margin:6px 0 0">{warning, one line}</p>
  <div style="display:flex;gap:8px;margin-top:14px">
    <button onclick="sendPrompt('Yes, {operation} {target}')">{Verb} system ↗</button>
    <button onclick="sendPrompt('I want to change something in {target}')">Request changes ↗</button>
  </div>
</div>
<details class="rc-panel"><summary>All settings</summary>
  {repeat per group: Identity (Name, Slug, Item type, Id, Path), Status (Is Active, Restricted), Area, System Configuration (one row per cfg_data key)}
  <p class="rc-group">{Group}</p>
  <div class="rc-kv"><span class="k">{Label}</span><span>{plain value, or <code>exact_id</code>}</span></div>
</details>
<details class="rc-panel"><summary>Markdown preview</summary>
  <table class="rc-md"><thead><tr><th>data key</th><th>value</th></tr></thead><tbody><tr><td><code>{exact.key}</code></td><td><code>{exact value}</code></td></tr></tbody></table>
  <table class="rc-md"><thead><tr><th>cfg_data key</th><th>value</th></tr></thead><tbody><tr><td><code>{key}</code></td><td><code>{value}</code></td></tr></tbody></table>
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
Example (create): `ti-server` · "Acme ERP" · "New system · Acme ERP source system"; rows Name → Acme ERP, Slug → acme_erp, Is Active → On, Area → finance, vendor → Acme; settings line "Not restricted · Path /systems/acme_erp"; buttons "Create system ↗", "Request changes ↗".

Delete card: proceed button "Delete permanently ↗"; warning "Permanent. This cannot be undone. Anything that refers to slug {slug} is not checked or changed."

**Markdown fallback (only when the render procedure can't run):**
> **{System name}**
> {What happens} · {description}
>
> | Setting | Value |
> |---|---|
> | {Setting label} | **{Plain value}** |
>
> {notable settings, joined with ·} · {warning, if any}
>
> Reply **yes** to {verb} system, or **show settings** / **show markdown** / **show JSON** to see more.

On request: settings as a two-column Markdown table (Setting | Value), markdown as Markdown tables with exact names in backticks, JSON in a fenced ` ```json ` block.

## Mental model

- A **system** config item registers a system (a source or target of data, such as an ERP or CRM) under a **slug**. Other configuration refers to it by that slug, e.g. a domain's system access entries or a role's system scope (§1).
- You can find and read systems (by slug, id, exact column values, or a paginated search), create one, update one (a full resubmission), disable one (`enabled: false`), and delete one permanently.
- Identity: `id` (UUID, generated) and `slug` (unique across **all** config items of every type, immutable after create).
- No lifecycle stages: no draft, no publish. Saves are live at once.
- Seeded systems in every deployment: `core`, `sap`, `salesforce`, `ora`, `wd`, `hubspot` (§7.1). They behave like any other system.
- Each item has top-level fields plus `cfg_data`, a free-form object the platform does not validate, into which it writes `system_slug`, `name` and `enabled` on every save (§6.2).

**In the Portal:** systems are under **Admin → Systems** (and **Automation → Systems** in the workbench), editor "Systems Editor". The list shows ID, Name, Description, Slug, Version and Status (ACTIVE / INACTIVE), with "Add New", and row actions "Edit" and "Delete". The GUI form has sections "System Properties" and "System Configuration" with fields "Name", "Description", "Slug", "Is Active", "Contact Phone" and "Contact Email". **The GUI form has no Area field: "Area" is edited in JSON mode.** The list's "Delete" is permanent ("This action cannot be undone"); to disable, clear "Is Active", which shows as INACTIVE in the list and "Status: Disabled" in the editor header.

## Prerequisites

- The Pivotly MCP server is connected and the user is signed in. The tenant comes from the MCP connection (`x-tenant-id`); request headers are never tool inputs.
- Permission codes are `system.list`, `system.view`, `system.create`, `system.edit`, `system.delete` (§7.3). The access block also reports `execute`, `publish` and `manage`. Name actions by their codes: `execute` and `edit`, never "run" or "change". The Portal's Roles → "Assign Permission" dialog labels them "Run" and "Change"; the stored action codes are `execute` and `edit`.
- Save-time checks ignore app context: a permission granted only within an app passes the first check, then fails at save with `ACCESS_DENIED` (§3.2). The fix is a grant outside the app context.
- A restricted item (`acl_required: true`) also needs an access grant for the action, on the item or one of its areas (§3.4). An item you may not view answers exactly like a missing one (404).
- In the Portal, `system` is not among the object types offered for access grants.

## Tool: `config-item_system`

Input: `{ operation, args }`. `operation` (required) is one of `filter` | `get_by_slug` | `get` | `list` | `create` | `update` | `delete_permanently`. `args` is omitted = `{}`. Results are the raw API response envelope (see Shared mechanics). The listing has no annotations and no output schema; side effects and output shapes below come from the reference doc.

| Operation | § | Side effects | Required args |
|---|---|---|---|
| `filter` | §8.1 | read-only | `itemType: "system"` |
| `get_by_slug` | §8.2 | read-only | `slug` |
| `get` | §8.3 | read-only | `id` |
| `list` | §8.4 | read-only | none |
| `create` | §8.5 | ⚠️ creates, live at once | `data.slug`, `data.item_type`, `data.cfg_data` |
| `update` | §8.6 | ⚠️ modifies, live at once; an unknown id **creates** | `id`, `data.slug`, `data.item_type`, `data.cfg_data` |
| `delete_permanently` | §8.7 | ⚠️⚠️ permanent, cannot be undone | `id` |

### `args` for reads

| Name | Type | Used by | Notes |
|---|---|---|---|
| `itemType` | string, const `"system"` | `filter` (required) | |
| `id` | string, UUID (8-4-4-4-12 hex, any letter case) | `get`, `update`, `delete_permanently` (required); `filter` | Copy it from a read result |
| `slug` | string | `get_by_slug` (required, 1–100 chars, no spaces at the ends); `filter` | A slug over 100 chars can't be read by slug: use `get` |
| `name`, `description`, `fullPath` | string | `filter` | Exact, case-sensitive |
| `version`, `depth` | integer | `filter` | Exact |
| `enabled`, `isDeleted` | boolean, or text `true`/`false`/`1`/`0` | `filter` | `isDeleted: false` leaves out legacy deleted items |
| `createdBy`, `modifiedBy`, `parentItemId` | string, UUID | `filter` | |
| `page` | integer ≥ 0 | `filter` (1-based, default 1), `list` (0-based, default 0) | Different bases per operation |
| `limit` | integer 0–100 | `filter` | Default 25; no defined order |
| `fetchType` | `list` \| `paginated` | `list` | Default `paginated`; `list` returns every match, ignores `page`/`pageSize` |
| `pageSize` | integer 1–100 | `list` | Default 25 |
| `sortModel` | array of `{ field, sort: asc \| desc }` | `list` | Applied in order; default `createdAt` desc |
| `filterModel` | `{ items?, logicOperator?, quickFilterValues?, quickFilterLogicOperator? }` or a bare array of items | `list` | See Shared mechanics |
| `slugContains` | string | `list` | Case-insensitive substring of slug |
| `search` | string | `list` | Case-insensitive substring of `name` or `slug` |

`sortModel` and `filterModel` are passed as structured values; the tool JSON-encodes them on the wire.

### `args` for writes

| Name | Type | Required | Default (create) | Notes |
|---|---|---|---|---|
| `id` | UUID | `update`, `delete_permanently` | | The target; never sent on `create` |
| `parameters` | `{ id? }` | no | | `create`: `id` forbidden. `update`: `id` must equal `args.id` exactly. Usually leave out |
| `data.slug` | string 1–255 | create, update | | create: `^[a-z][a-z0-9_-]{0,127}$`, unique across all config items. update: the **current** slug (cannot change) |
| `data.item_type` | string | create, update | | Exactly `"system"` |
| `data.cfg_data` | object | create, update | | Free-form, not validated. Update **replaces it whole** |
| `data.name` | string ≤ 255 | no | the slug | update: omitted keeps; blank is refused. Send it on every update |
| `data.description` | string ≤ 1000, or null | no | `null` | update: omitted keeps; `""` or `null` clears |
| `data.enabled` | boolean (create also null) | no | `true` | "Is Active". update: `null` is refused; omitted keeps. Send it on every update |
| `data.parent_item_id` | UUID | no | `null` | Not null; existence not checked; reads always show it as `null` |
| `data.full_path` | string ≤ 500 | no | `/systems/<slug>` | Kept only if it starts with `/systems/`. update: omitted → `/systems/<slug>` |
| `data.area` | array of strings | no | `[]` | Functional-area **codes**. update: omitted keeps, `[]` clears |
| `data.acl_required` | boolean | no | `false` | create: `true` is refused. update: changing it needs ACL administration |
| `data.id` | UUID | no | | create: forbidden. update: must equal `args.id` |
| `data.version` | integer > 0 | no | | Ignored; never send |
| `data.depth`, `data.created_at`, `data.created_by`, `data.modified_at`, `data.modified_by` | any | no | | Set by the platform; accepted and dropped. Never send |

For `delete_permanently`, `data` and `parameters` are optional, validated, then ignored. Send only `id`.

### Output (fields that matter)

- `filter`, `list`: `data` is an array of read-shape records (camelCase: `id`, `slug`, `name`, `description`, `enabled`, `area`, `aclRequired`, `cfgData`, `fullPath`, `version`, `isDeleted`, …). `list` adds `pagination: { page, page_size, total_records }`.
- `get_by_slug`, `get`: `data` is one read-shape record plus `access` (`acl_required`, `can_view`, `can_edit`, `can_execute`, `can_publish`, `can_delete`, `can_manage`). `get` with an id of another type answers 404 `Config item type mismatch: expected system, got <item_type> not found`.
- `create` (201) / `update` (200): `data` is the stored row in write shape (snake_case: `id`, `item_type`, `slug`, `cfg_data`, `full_path`, `acl_required`, …); `meta` is `{ action, id, slug, version, item_type }` with `action` `insert` or `update`; `message` `success`.
- `delete_permanently`: `data` is `{ id, item_type, slug, version }`; `meta.action` `delete`, `meta.cleaned` `{}`; `message` `delete`.

### Errors → next action

| Status · code (where) | Message (excerpt) | Next action |
|---|---|---|
| 400 · `details[].code` (`too_small`, `too_big`, `invalid_type`, …) | per field, e.g. `Slug is required` | Fix the named `details[].field`; ask the user if it is their value |
| 400 · `22023` + `FA_NOT_PUBLISHED` (in message) | `Unknown or unpublished Functional Area code(s): <codes>` | Check it's a code, not an fa- slug, and that the area is published and active. On update it can be a **stored** code: propose sending `area` without it, ask first |
| 400 · `22023` | `Slug "<slug>" already exists with item_type "<item_type>"` | Slug taken by another type; ask for another slug |
| 409 · `23505` | `Slug "<slug>" already exists. Provide _parameters.id …` | A system already uses it; offer to read and update that one, or pick another slug |
| 409 · `23514` | slug format check | Slug must match `^[a-z][a-z0-9_-]{0,127}$`; propose a valid one, ask |
| 400 · `22023` | `Slug mismatch for id …` | Slugs can't change; resend the stored slug, or create a new system |
| 400 · `22023` | `Item type conflict for slug …` | The id is not a system; stop |
| 400 · `22023` + `ACL_MANAGE_GRANT_REQUIRED` | `A new item cannot be created with acl_required=true …` | Create with `acl_required` false; restricting is a later ACL step |
| 403 · `42501` + `ACCESS_DENIED` / `ACL_MANAGE_GRANT_REQUIRED` | `Changing acl_required requires acl.manage …` | Caller lacks ACL administration; tell the user |
| 403 · `ACCESS_DENIED` | `system.create is required …` / `system.edit (…) is required` / `Changing the area of a restricted item …` | Permission missing at save (possibly granted only in an app context); tell the user |
| 403 | `You do not have the system.<action> permission.` | Name the missing permission code |
| 404 · `NOT_FOUND` | `No viewable configuration item …` / `No live configuration item …` | Missing, legacy deleted, or not viewable; verify the slug or id with `list` |
| 409 · `23502` | names column `name` or `enabled` | `name` blank or `enabled` null on update; send real values |
| 409 · `CFG_ITEM_LOCKED` | `… is locked …` | Not expected for systems; report it, don't override |
| 500 | `Internal server error` / `Failed to fetch config items` | Usually a bad id or a list filter value the field can't compare (§5.4); fix the input, quote `meta.traceId` if it persists |

### Examples

```json
{ "operation": "get_by_slug", "args": { "slug": "acme_erp" } }
```
→ `data.id` `6d2f4c1a-…`, `data.cfgData` `{ "vendor": "Acme", "system_slug": "acme_erp", "name": "Acme ERP", "enabled": true }`, `data.access.can_edit` `true`.

```json
{ "operation": "create", "args": { "data": { "slug": "acme_erp", "item_type": "system", "name": "Acme ERP", "description": "Acme ERP source system", "enabled": true, "area": ["finance"], "cfg_data": { "vendor": "Acme" } } } }
```
→ 201, `meta.action` `insert`, `data.version` `1`, `data.full_path` `/systems/acme_erp`.

## Shared mechanics

- **Envelope.** Success: `data`, `meta`, `status`, `error: false`, sometimes `message`, and `pagination` on `list`. Error: `data: null`, `error: true`, `message`, optional `error_code`, optional `details` (an array of `{ field, message, code }` for request validation), `meta.traceId` (quote it when reporting). Some codes sit inside `message` as `... Code: <CODE>` (`FA_NOT_PUBLISHED`, `ACL_MANAGE_GRANT_REQUIRED`) with `error_code` `22023` or `42501` (§4).
- **Two case styles, stated once.** Reads return camelCase (`cfgData`, `fullPath`, `aclRequired`, `isDeleted`, `parentItemId`); writes take and return snake_case (`cfg_data`, `full_path`, `acl_required`, `parent_item_id`, `item_type`). `filter` and `list` args are camelCase (`itemType`, `pageSize`, `fetchType`, `sortModel`, `filterModel`, `slugContains`). When building an update from a read, map each read key to its write key; never send camelCase keys inside `data` (the tool rejects unknown keys).
- **Area codes.** `area` holds functional-area **codes**: the area's slug without `fa-` (send `finance`, never `fa-finance`). If the user gives an fa- slug, convert it to the code and say so ("using area code `finance` for `fa-finance`"). Every code must be a published, active functional area, checked on every save, stored codes included. Codes are case-sensitive; stored lists are deduplicated and sorted. To look codes up, use the functional-area tool (`config-item_functional-area`) when connected; the Portal's "Area" picker shows codes too.
- **`cfg_data` rules (§6.2).** Not validated. On every save the platform overwrites `cfg_data.system_slug` (= `data.slug`), `cfg_data.name` (= `data.name` if sent, else the slug) and `cfg_data.enabled` (`false` only when `data.enabled` is `false`). These follow the request, not the stored record, so send `name` and `enabled` on every update. Update replaces `cfg_data` whole: keys not sent are dropped.
- **Portal "Contact Phone" / "Contact Email".** The GUI form shows these under "System Configuration". The reference doc does not say which `cfg_data` keys hold them: read an existing system's `cfgData` to see the keys in use, and if none shows them, ask the user rather than invent a key.
- **Paging.** `filter`: `page` 1-based, `limit` ≤ 100, no defined order, no `pagination`. `list`: `page` 0-based, `pageSize` 1–100, `pagination.total_records` counts all matches; prefer `list` for stable paging.
- **`filterModel` (§5.4).** Items `{ field, operator, value? }`; fields: `id`, `itemType`, `isDeleted`, `version`, `enabled`, `parentItemId`, `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`, `area`, `aclRequired`. Operators: `contains`, `doesNotContain`, `equals`, `doesNotEqual`, `startsWith`, `endsWith`, `isEmpty`, `isNotEmpty`, `is`, `not`, `isAnyOf`, `=`, `!=`, `>`, `>=`, `<`, `<=`, `after`, `before`, `onOrAfter`, `onOrBefore`. `quickFilterValues` match `name`, `slug`, `description`, `fullPath`. A malformed `filterModel` or `sortModel` is ignored silently (all rows, default order), so check the result looks filtered.
- **Filtering by area.** Use `{ "field": "area", "operator": "contains", "value": "finance" }` (substring of the text form `{finance,hr}`, so a code inside a longer code also matches). `equals` with a list literal like `{finance}` matches the whole list exactly. `equals`/`isAnyOf` with a plain code answers 500. `isEmpty` never matches.
- **Legacy deleted items** (`isDeleted: true`) still appear in both lists but answer 404 to reads, updates and deletes. Add `isDeleted: false` (filter) or `{ "field": "isDeleted", "operator": "is", "value": false }` (list).

## Workflows

### Find or read systems
1. By slug → `get_by_slug`. By id → `get`. Several → `list` (`search`, `slugContains`, `filterModel`) or `filter` (exact columns). Add the legacy-deleted exclusion.
2. Report name, slug, Is Active (`enabled`), Area codes, description, `cfgData` keys, and from `access` what the caller may do.

### Create a system

**Slug check before create (S1).** Once the slug is chosen, and before `validate_schema` and the create Review card, call `pivotly_check_slug` with `{ "slug": "<slug>" }`. It is a read: no card, no approval. Slugs are unique across every config item type, and a deleted item keeps its slug, so a `get_by_slug` on this type alone is not enough. `taken` → name each holder (item type, name, deleted or not), propose a free slug and check it again; no create card. `unknown` → say which types could not be checked (`not_checked`) and add that as a warning line on the card. `available` → go on. The create can still be refused as a duplicate; then follow the error table.

1. Collect: `slug` (must match `^[a-z][a-z0-9_-]{0,127}$`, no prefix needed), name, description, Is Active (default on), area codes (convert fa- slugs and say so), `cfg_data` (`{}` is enough). Ask for anything missing. Leave `acl_required` out.
2. Slug check (S1, above): `pivotly_check_slug` on the slug; `taken` → another slug, no card.
3. ⚠️ Build `{ "operation": "create", "args": { "data": { … } } }` → Review card (render, then wait).
4. On yes, call `create` with exactly that payload. Report `data.id`, `data.slug`, `data.version`. On error: report, propose a fix, new card. Never retry unasked.

### Update a system
1. Read it: `get_by_slug` or `get`. Note `id`, `slug`, `name`, `enabled`, `area`, `fullPath`, `cfgData`, `access.can_edit`. If `can_edit` is `false`, say so and stop.
2. Build the full resubmission: `args.id` = the item's id; `data.slug` = the current slug; `data.item_type` = `"system"`; `data.cfg_data` = the stored `cfgData` with the user's changes applied (the three platform keys may stay; they are rewritten anyway); `data.name` and `data.enabled` = current or new values, always sent; `data.area` only if it changes (codes); `data.full_path` = the stored `fullPath` if it isn't `/systems/<slug>` (otherwise it resets); `data.description` only if it changes.
3. If the change drops `cfg_data` keys or clears `area`, say so in the card's warning line.
4. ⚠️ Review card (render, then wait). Subtitle shows the version change.
5. On yes, call `update`. Check `meta.action`: `update` is the expected result; `insert` means the id matched nothing and a **new** system was created; tell the user plainly. Report the new `version`.

### Disable (or re-enable) a system
1. Read it as in Update step 1.
2. Build the update with `data.enabled: false` (or `true`), plus the required `slug`, `item_type`, the stored `cfg_data`, and the current `name`.
3. ⚠️ Review card: "Disable · Is Active cleared"; note it shows as INACTIVE / "Status: Disabled" in the Portal and is reversible. Render, then wait.
4. On yes, call `update`; confirm `data.enabled` in the result.

### Delete a system permanently
1. Get the id (from the user, or `get_by_slug`). **Safe-use step:** call `get` with that id and confirm `data.itemType` is `system`. If `get` answers `Config item type mismatch` or any error, stop and tell the user; never delete an id you could not confirm as a system.
2. Show the user the `slug` and `name` from that read. Offer disabling as the reversible alternative.
3. ⚠️⚠️ Delete card: header = the system's name, subtitle "Delete permanently · cannot be undone", rows Name, Slug, Id, Is Active, Area; warning "Permanent. This cannot be undone. Anything that refers to slug {slug} is not checked or changed."; button "Delete permanently ↗". This is its own confirmation: an earlier yes does not count. Render, then wait.
4. On yes, call `delete_permanently` with `{ "id": "<id>" }` only, plus `confirm_irreversible: true`. Confirm the result's `data.item_type` is `system` and `data.slug` matches, then report it deleted. History snapshots and access grants on the item are not removed (§8.7).

## User phrasing → call

| User says | Call |
|---|---|
| "which systems do we have", "list systems" | `list` with `filterModel` `[{ "field": "isDeleted", "operator": "is", "value": false }]` |
| "find the SAP system", "systems with erp in the name" | `list` with `search` |
| "show me acme_erp" | `get_by_slug` `{ slug }` |
| "which systems are inactive / turned off" | `filter` `{ itemType: "system", enabled: false, isDeleted: false }` |
| "systems in finance", "systems in fa-finance" | `list` with `filterModel` `area contains "finance"` (code, converted from fa-) |
| "register / add / create a system" | Create workflow |
| "rename it", "change the description", "add a contact email" | Update workflow |
| "put it in the finance area", "remove the area" | Update with `data.area` `["finance"]` / `[]` |
| "turn off", "deactivate", "disable", "uncheck Is Active" | Disable workflow (`enabled: false`) |
| "turn it back on" | Disable workflow with `enabled: true` |
| "delete it", "remove it for good" | Delete workflow (`get` first, then `delete_permanently`) |
| "can I edit this system?" | `get_by_slug`, then read `access` |

## Pitfalls

- **Update to an unknown id creates a system** with that id (200, `meta.action` `insert`, `version` 1). Always read first; check `meta.action` after.
- **Update is a full resubmission**: `slug`, `item_type` and the complete `cfg_data` every time; missing `cfg_data` keys are dropped.
- **Omitting `name` or `enabled` on update** keeps the top-level value but resets `cfg_data.name` to the slug and `cfg_data.enabled` to `true`. Always send both.
- **Omitting `full_path` on update** resets it to `/systems/<slug>`.
- **Stored area codes are re-checked on every save.** If an area was unpublished, every update fails with `FA_NOT_PUBLISHED` until the code is removed.
- **Slug limits differ.** The request accepts 1–255 chars, the record only `^[a-z][a-z0-9_-]{0,127}$` (a bad slug answers 409, not 400). Slugs of 101–128 chars can't be read with `get_by_slug`; use `get`.
- **Some mistakes answer 409 or 500**, not 400: bad slug format, blank name, null enabled, non-UUID id, list filter values a field can't compare.
- **`enabled`/`isDeleted` in `filter`.** The doc's endpoint also reads `yes`/`no`/`on`/`off`; the tool accepts only a boolean or `true`/`false`/`1`/`0`. Use booleans.
- **`parentItemId` reads are always `null`**, even when a parent is stored; it shows only in write results.
- **`filter` has no defined order**; pages may repeat or skip. Use `list` to page.
- **Malformed `sortModel`/`filterModel` are ignored silently**; a "filtered" list that returns everything is the sign.
- **Delete does not check references.** Configuration that names the slug is left as is, and the slug becomes free for reuse.
- **Portal Area editing** is in JSON mode only; the GUI system form has no Area field.
