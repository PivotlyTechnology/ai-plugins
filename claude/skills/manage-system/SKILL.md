---
name: manage-system
description: Find, read, list, create, update, publish and permanently delete Pivotly systems (system config items that register one system under a unique slug, with a display name, an enabled flag, functional-area codes and a free-form cfg_data object) through the MCP tool config-item_system, checking every create with validate_schema first, and read a system's active publication. Use it whenever someone mentions a Pivotly system, a system slug or a system's settings, even without naming Pivotly, e.g. register our ERP as a system, which systems do we have, show me the sys-erp config, change the vendor in the ERP system, publish the system, is the system live, take the ERP system out of runtime, delete that system for good, FA_NOT_PUBLISHED, slug already exists 23505.
category: core
---

```skill
category: core
```

# Manage Pivotly systems

Drives the MCP tool `config-item_system` for **system** config items (`item_type` `system`). `§` numbers cite the internal system API reference (revision 2026-12-15), which is **not shipped** with this skill: everything needed is here.

## Safety / confirmation policy

- **Never create, update, publish or delete without the user's yes on the exact payload.** One yes covers one call, shown on its Review card, nothing else.
- **One stage, one gate.** Saving (`create`, `update`) changes only the draft; `publish` makes it the published snapshot runtime reads (§1, §9.1). "Create X" ends at create: report the saved result and *offer* publishing. "Create and publish X" is two gates: STOP after the save, show what was saved, and ask again before `publish`. Never advance a stage unasked.
- **Every ⚠️ step renders the Review card with `show_widget`; Markdown only when that tool is unavailable or the call fails.** Unknown values are asked for before the card, never inside it.
- **Irreversible calls (`confirm_irreversible`).** `delete_permanently` is irreversible (it removes the item, its publication and its access grants, §8.7). The server refuses it unless `confirm_irreversible: true` sits next to `operation` in the call. Put the flag only on the one `delete_permanently` call the user approved on its card, never on any other call (it is refused where it does not apply). A refusal that names the flag means nothing was sent: show the card, get the yes, then send the call with the flag.
- Reads need no confirmation: `filter`, `get_by_slug`, `get`, `list`, `get_publication`, `validate_schema`, and the server tool `pivotly_check_slug`.
- Never retry a failed write unasked. Report the `message` and `error_code`, propose a fix, and go back through the card.
- Request headers are not tool inputs: the tenant comes from the MCP request's `x-tenant-id` header (tool listing).

## Review card

Every ⚠️ step shows this card and waits for the reply. Never call the tool before it.

**Render procedure (required, in this order):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]` and platform `desktop` unless the client is mobile (silently).
3. Call `show_widget` with the HTML card below and a specific snake_case `title` such as `review_create_system_sys_erp`.
4. End the turn. Don't restate the card in prose (one short line at most). Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback. Never put `<details>` or HTML in the fallback.

**Plain words** (visible summary and All settings only; Markdown preview and JSON keep exact names)

| Source value | Say |
|---|---|
| `enabled: true` / `false` | Enabled / Disabled (a disabled system published has no active publication, §9.1) |
| `enabled` absent or `null` on create | Enabled (default, §6.1) |
| `area: [...]` | Functional areas: the codes, as given |
| `area: []` on update | Functional areas cleared |
| `acl_required: true` | Restricted (only grants decide access, §3.3) |
| `acl_required: false` | Not restricted |
| `acl_grant.<action>: allow` / `deny` | Grant on the role: <action> allowed / denied |
| `description: null` on update | Description cleared |
| `cfg_data` keys | Shown under their own key names with their values unchanged: the doc gives them no meaning (§6.2) |

**Icon:** system → `ti-server` (Tabler outline). Delete cards use the same icon with the warning line.

**Summary column headers:** "Setting" | "Value". Rows: Slug, Name, Description, Enabled, Functional areas, then one row per `cfg_data` key (up to about 10; the rest in All settings).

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
    <button onclick="sendPrompt('Yes, {operation} {target}')">{Verb} system ↗</button>
    <button onclick="sendPrompt('I want to change something in {target}')">Request changes ↗</button>
  </div>
</div>
<details class="rc-panel"><summary>All settings</summary>
  {repeat per group: Identity (slug, name, description, full_path, parent_item_id), Behavior (enabled), Classification (area), Access (acl_required, acl_grant), cfg_data (one row per key)}
  <p class="rc-group">{Group}</p>
  <div class="rc-kv"><span class="k">{Label}</span><span>{plain value, or <code>exact_id</code>}</span>{…one label/value pair per setting}</div>
</details>
<details class="rc-panel"><summary>Markdown preview</summary>
  <table class="rc-md"><thead><tr><th>data key</th><th>value</th></tr></thead><tbody><tr><td><code>{exact.key.path}</code></td><td><code>{exact value}</code></td></tr></tbody></table>
  {then one key | value table for cfg_data, "—" for a key not set}
</details>
<details class="rc-panel"><summary>JSON</summary><pre class="rc-json">{exact operation + args (+ confirm_irreversible for a delete), pretty-printed, 2-space indent, < and & escaped}</pre></details>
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

Example visible part for a new system: `ti-server` · "ERP" · "New system · Enterprise resource planning"; rows Slug → `sys-erp`, Enabled → Enabled, Functional areas → none, vendor → Acme; settings line "Not restricted · draft only, not published"; buttons "Create system ↗" and "Request changes ↗".

Card per operation: create → "New system · {description}", button "Create system ↗"; update → "Update draft · version {n} → {n+1}", rows show only what changes (old → new), button "Update system ↗"; publish → "Publish · replaces the active publication" with the **saved draft** (slug, name, description, enabled, `cfg_data`, version) as rows, button "Publish system ↗"; delete → "Delete permanently · cannot be undone", warning line "Removes the system, its publication and its access grants; references to its slug are not checked", button "Delete permanently ↗".

**Markdown fallback (only when the render procedure can't run):**
> **{Target display name}**
> {What happens} · {description}
>
> | Setting | Value |
> |---|---|
> | {Setting label} | **{Plain value}** |
>
> {notable settings, joined with ·} · {warning, if any}
>
> Reply **yes** to {verb} the system, or **show settings** / **show markdown** / **show JSON** to see more.

On request: settings as a two-column Markdown table (Setting | Value), markdown as rendered Markdown tables with exact names in backticks, JSON in a fenced ` ```json ` block.

## Mental model

- A **system** config item registers one system under a unique slug: display `name`, optional `description`, an `enabled` flag, functional-area codes (`area`), an access-restriction switch (`acl_required`) and a free-form `cfg_data` object (§1, §6.1).
- **Two stages** (§1): the **draft** (create, update, delete change it; list and get read it) and the **publication** (`publish` copies the saved draft into the system's single published snapshot, replacing any earlier one; `get_publication` returns it). Saving never changes the publication.
- **Identity:** `id` (UUID, set by the platform) and `slug` (chosen once, never changes). `get`, `update`, `delete_permanently` take the `id`; `get_by_slug`, `publish`, `get_publication` take the `slug`.
- `cfg_data` is not validated anywhere except that it must be a JSON object; the platform overwrites its `system_slug`, `name` and `enabled` keys on every save that sends it (§6.2).
- Taking a system out of runtime = save `enabled: false`, then publish: `get_publication` then reports no active publication (§9.1, §8.6 note).
- There are no type-specific operations for systems (§10).

## Prerequisites

- The Pivotly MCP server is connected and the user is signed in. The caller's roles need the permission codes for what they do: `system.view`, `system.create`, `system.edit`, `system.delete`, `system.publish` (§3.3). Per-item grants (`allow` / `deny` per action) can override roles; a **restricted** item (`acl_required: true`, or in a restricted functional area) is refused unless a grant allows it.
- A **locked** item (restricted, and you may not view it) answers 403 `ACCESS_DENIED` `You don't have access to this item.` with a lock description in `meta` (`restricted_by`, `can_override_access`, §6.4). A non-restricted item you may not view answers 404 instead.
- Functional-area values are **codes** of published, active functional areas, not `fa-` slugs (tool listing, §6.1). This tool doesn't list areas: ask the user for the codes.
- Gap: whether the tool sends an app scope (`x-app-slug`, which makes app role assignments count, §3.2) is not documented; the tool takes no input for it.

## Tool `config-item_system`

Call shape: `{ "operation": "<op>", "validate_schema_as"?: "create", "args": { … }, "confirm_irreversible"?: true }`. Only `operation` is required; `args` omitted = `{}`. Results are the raw API response (the §4 envelope). Annotations: not read-only, destructive, not idempotent.

| Operation | Stage | Side effects | Takes | § |
|---|---|---|---|---|
| `filter` | read | none | `args.itemType` + exact-match column filters | §8.1 |
| `get_by_slug` | read | none | `args.slug` | §8.2 |
| `get` | read | none | `args.id` | §8.3 |
| `list` | read | none | paging, sort, filter, search | §8.4 |
| `validate_schema` | read (dry run) | none, writes nothing | `validate_schema_as: "create"` + the create `args` | tool listing |
| `create` | authoring | ⚠️ creates a draft | `args.data` | §8.5 |
| `update` | authoring | ⚠️ changes the draft (unknown id creates one) | `args.id` + `args.data` | §8.6 |
| `publish` | go-live | ⚠️ replaces the published snapshot | `args.slug` | §9.1 |
| `get_publication` | read | none | `args.slug` | §9.2 |
| `delete_permanently` | teardown | ⚠️⚠️ irreversible | `args.id` + `confirm_irreversible: true` | §8.7 |

Top-level inputs:

| Name | Type | Required | Notes |
|---|---|---|---|
| `operation` | string enum | yes | `filter`, `get_by_slug`, `get`, `list`, `create`, `update`, `delete_permanently`, `publish`, `get_publication`, `validate_schema` |
| `validate_schema_as` | string enum `create` | with `validate_schema` only | Not allowed with any other operation |
| `args` | object | no | The operation's fields, below. No other keys are accepted |
| `confirm_irreversible` | boolean | `delete_permanently`: must be `true` | Leave it out of every other call: it is refused there |

### filter (§8.1)

Exact column match; filters combine with AND; no sorting and no defined order (paging can repeat or skip rows); no `pagination` object (§5.1).

| `args` key | Type | Required | Default | Notes |
|---|---|---|---|---|
| `itemType` | string | yes | — | Exactly `system` |
| `id` | string | no | — | Exact UUID; a non-UUID answers 500 |
| `slug`, `name`, `description`, `fullPath` | string | no | — | Exact, case-sensitive |
| `version`, `depth` | integer | no | — | Exact |
| `enabled`, `isDeleted` | boolean, or text `true`/`false`/`1`/`0` | no | — | `isDeleted`: only `false` (or absent) can return rows |
| `createdBy`, `modifiedBy`, `parentItemId` | string (UUID pattern) | no | — | Exact |
| `page` | integer | no | 1 | 1-based, ≥ 1 (doc); the schema allows 0, which the API refuses (400) |
| `limit` | integer 0–100 | no | 25 | `0` returns no rows |
| `include_locked` | boolean | no | `false` | Adds locked rows (Shared mechanics) |

Output: `data` = array of camelCase rows (§6.3), `meta` `{}`. No match → `data: []`. Errors: 500 `Failed to fetch config items by columns` (a value the platform cannot compare) → fix the value. For search, sorting or counts use `list`.

Example: `{ "operation": "filter", "args": { "itemType": "system", "slug": "sys-erp" } }`

### get_by_slug (§8.2)

| `args` key | Type | Required | Notes |
|---|---|---|---|
| `slug` | string | yes | ≤ 100 characters, no surrounding spaces |

Output: the row (§6.3) plus `published_area` (always `null`) and `access` `{ acl_required, can_view, can_edit, can_execute, can_publish, can_delete, can_manage }` for the caller; `message` `Config item retrieved successfully`.

| Error | Next action |
|---|---|
| 404 `NOT_FOUND` `No viewable configuration item matches the request not found` | No live system with this slug, or not viewable: say so; offer `list` with `search` |
| 404 `system with slug "<slug>" not found` | The slug had leading or trailing spaces: trim and retry |
| 403 `ACCESS_DENIED` `You don't have access to this item.` | Locked: name `meta.restricted_by` (area or item, and its `managing_roles`); stop |
| 400 `REQUIRED` | The slug was only spaces: ask for it |

Example: `{ "operation": "get_by_slug", "args": { "slug": "sys-erp" } }`

### get (§8.3)

| `args` key | Type | Required | Notes |
|---|---|---|---|
| `id` | string | yes | A UUID (a non-UUID answers 500 `Internal server error`) |

Output: as `get_by_slug`, no `message`. Errors: 404 `Config item type mismatch: expected system, got <type> not found` → the id is another type's item, not a system; 404 `NOT_FOUND`; 403 `ACCESS_DENIED` (locked, any type) → as above.

### list (§8.4)

| `args` key | Type | Required | Default | Notes |
|---|---|---|---|---|
| `fetchType` | `list` \| `paginated` | no | `paginated` | `list` returns every matching row (`page` / `page_size` then `null`) |
| `page` | integer ≥ 0 | no | 0 | 0-based |
| `pageSize` | integer 1–100 | no | 25 | |
| `sortModel` | array of `{ field, sort: asc \| desc }` | no | `createdAt` descending | `field` is a camelCase row field (`name`, `slug`, `createdAt`, `modifiedAt`, `version`); an unknown field is ignored |
| `filterModel` | array of filter items, or `{ items?, logicOperator?, quickFilterValues?, quickFilterLogicOperator? }` | no | — | Filter item `{ field, operator, value? }`; operators in Shared mechanics |
| `search` | string | no | — | Name or slug contains it, case-insensitive |
| `slugContains` | string | no | — | Slug contains it |
| `area` | string | no | — | A functional-area code the item carries |
| `unclassified` | boolean | no | — | `true`: only items with no functional area |
| `include_locked` | boolean | no | `false` | Adds locked rows |

`sortModel` and `filterModel` are structured values here; the tool JSON-encodes them on the wire (REST doc: JSON sent as text). Output: rows (§6.3) plus `pagination` `{ page, page_size, total_records }`. No match → `data: []`, `total_records: 0`. Errors: 500 `Failed to fetch config items` → a filter value of the wrong type for its field; fix it.

Example: `{ "operation": "list", "args": { "search": "erp", "pageSize": 25, "sortModel": [{ "field": "name", "sort": "asc" }] } }`

### validate_schema (tool listing; no doc §)

Read-only dry run: runs exactly the input checks of `create` on the `args` `create` would be sent, and writes nothing. Its only source is `create` (`validate_schema_as` accepts `create` and nothing else), so **an `update` has no dry run**: it goes straight to its card.

- **Only if the live tool lists it.** Check the tool's `operation` enum as the client shows it now. If `validate_schema` is missing, or a call is refused because `operation` does not accept it, skip every validation step for the rest of the conversation and go to the card. Never report that as a payload problem.
- Send `validate_schema_as: "create"` and **exactly** the `create` `args`; leave `confirm_irreversible` out.
- **Passed** (the result starts with `validation: passed`): show the card for the same `args`. The card may carry one muted line from the result's `not_checked` (for example "Checked before saving · uniqueness, references and permissions are checked when it saves").
- **Rejected** (issues listed with their paths, e.g. `args.data.slug: …`): no card. Fix mechanical issues yourself (your own type or format mistake, `item_type` not `system`, a stray `id`). A fix that changes a value the user gave or what they asked for (their slug, an area code, a `cfg_data` value) is shown and asked first. Values only the user knows are asked. Validate again; after 3 failed rounds, stop and report the remaining issues.
- A pass never replaces the yes, and the create can still fail on stored-state rules (slug taken, area unpublished, permissions).

Example: `{ "operation": "validate_schema", "validate_schema_as": "create", "args": { "data": { "slug": "sys-erp", "item_type": "system", "cfg_data": { "vendor": "Acme" } } } }`

### create (§8.5) ⚠️

**Slug check before create (S1).** Once the slug is chosen, and before `validate_schema` and the create Review card, call `pivotly_check_slug` with `{ "slug": "<slug>" }`. It is a read: no card, no approval. Slugs are unique across every config item type, and a deleted item keeps its slug, so a `get_by_slug` on this type alone is not enough. `taken` → name each holder (item type, name, deleted or not), propose a free slug and check it again; no create card. `unknown` → say which types could not be checked (`not_checked`) and add that as a warning line on the card. `available` → go on. The create can still be refused as a duplicate; then follow the error table.

Creates a draft only; nothing is published (§8.5 note). Needs `system.create`. Confirm on the card first.

| `args.data` key | Type | Required | Default | Notes |
|---|---|---|---|---|
| `slug` | string | yes | — | Must match `^[a-z][a-z0-9_-]{0,127}$` (no prefix required); unique across all config items; not trimmed. Keep it ≤ 100 characters so `get_by_slug` / `publish` can reach it (§2, §14 note 5) |
| `item_type` | string | yes | — | Exactly `system` |
| `cfg_data` | object | yes | — | Free-form JSON object; `system_slug`, `name`, `enabled` are overwritten (§6.2). `{}` is valid |
| `name` | string ≤ 255 | no | the slug | |
| `description` | string ≤ 1000 or `null` | no | `null` | |
| `enabled` | boolean or `null` | no | `true` | `null` gives `true` |
| `area` | array of strings | no | `[]` | Codes of published, active functional areas; blanks dropped, duplicates removed, sorted |
| `acl_required` | boolean | no | `false` | `true` is refused on create (400 `ACL_MANAGE_GRANT_REQUIRED`): restrict later with `update` |
| `full_path` | string ≤ 500 | no | `/systems/<slug>` | Replaced unless it starts with `/systems/`. Authoring convention: leave it out |
| `parent_item_id` | string (UUID) | no | `null` | Stored, not checked |
| `acl_grant`, `version`, `depth`, `created_at`, `created_by`, `modified_at`, `modified_by` | — | no | — | Ignored or platform-set: never send |
| `id` | — | — | — | Refused on create (also `args.parameters.id`) |

Output: 201, `data` = saved record in **snake_case** (§6.3), `meta` `{ action: "insert", id, slug, version, item_type }`, `message` `success`. Keep `meta.id` for later `get` / `update` / `delete_permanently`.

| Error | Next action |
|---|---|
| 409 `23505` `Slug "<slug>" already exists. …` | Another system holds the slug: propose another, run S1 again |
| 400 `22023` `Slug "<slug>" already exists with item_type "<type>"; cannot save as "system".` | Another type holds it: as above |
| 409 `23514` (names an internal check constraint) | Slug breaks the pattern: fix (ask if it changes the user's slug) |
| 400 `FA_NOT_PUBLISHED` `Unknown or unpublished Functional Area code(s): <codes>.` | Ask for valid codes, or drop them |
| 403 `ACCESS_DENIED` `system.create is required to create this item` | The user lacks `system.create`: stop |
| 403 `ACCESS_DENIED` `Adding an item to the restricted area <code> requires ACL manage on that area` | Drop that area or ask someone who manages it |
| 400 `ACL_MANAGE_GRANT_REQUIRED` | `acl_required: true` sent: remove it |
| 400 request-validation (`Invalid input: …`, `Schema validation error`, `ID should not be provided for creation. Use PATCH for updates.`) | Fix the named field (`details[].field`) |

Example: `{ "operation": "create", "args": { "data": { "slug": "sys-erp", "item_type": "system", "name": "ERP", "description": "Enterprise resource planning", "enabled": true, "cfg_data": { "vendor": "Acme" } } } }`

### update (§8.6) ⚠️

Changes the draft by id; the publication is untouched until `publish`. Needs `view` and `edit` on the item (manage for `acl_required` and some area changes). No version check: the last write wins. Confirm on the card first.

| `args` key | Type | Required | Notes |
|---|---|---|---|
| `id` | string (UUID) | yes | The item id. **An id no item has creates a new system with that id** (needs `system.create` and `cfg_data`; answers `meta.action` `insert`) |
| `data.slug` | string | yes | The **current** slug, unchanged (it cannot change; compared after trimming) |
| `data.item_type` | string | yes | `system` |
| `data.cfg_data` | object | no | Absent keeps the stored one; sent **replaces it whole** (no merge) |
| `data.name` | string ≤ 255 | no | Absent keeps; blank answers 409 `23502` |
| `data.description` | string ≤ 1000 or `null` | no | Absent keeps; `null` or blank clears |
| `data.enabled` | boolean | no | Absent keeps; `null` answers 409 `23502` (the schema accepts `null`, the platform refuses it) |
| `data.area` | array of strings | no | Absent keeps (stored codes are still re-checked); `[]` clears |
| `data.acl_required` | boolean | no | Changing it needs manage rights |
| `data.acl_grant` | `{ role_id?, view?, execute?, edit?, publish?, delete?, manage? }` (actions `allow` \| `deny` \| `null`) | no | Read only when `acl_required` turns from `false` to `true`; then `role_id` (a live platform role's UUID, which the user must supply: this tool returns none) and `manage: "allow"` are needed |
| `data.full_path`, `data.parent_item_id` | string | no | As on create; absent keeps |
| `data.id`, `parameters.id` | string (UUID) | no | If sent, must equal `args.id`; better left out |
| `data.version` and platform fields | — | no | Ignored: never send |

**When sending `cfg_data`, also send `name` and `enabled`**: otherwise `cfg_data.name` becomes the slug and `cfg_data.enabled` becomes `true`, out of step with the item (§6.2, §14 note 3).

Output: 200, saved record (snake_case), `meta` `{ action: "update" | "insert", id, slug, version, item_type }`. Branch on `meta.action` (`insert` = the id was unknown and a system was created) and on `meta.access_lost` = `true` (`Saved. You no longer have access to this item.`: the save went through but the user can no longer view it; `data` is only `{ id, slug, version }`).

| Error | Next action |
|---|---|
| 400 `22023` `Slug mismatch for id <id> …` | Send the stored slug (slugs never change) |
| 400 `22023` `Item type conflict …` | The id is another type's item: stop |
| 400 `22023` `Missing required fields: item_type and/or cfg_data` | Unknown id, so this was a create: confirm the id; don't create by accident |
| 409 `23502` | Blank `name` or `enabled: null`: fix |
| 400 `FA_NOT_PUBLISHED` | A sent **or stored** area code is unpublished: ask for valid codes or remove it from `area` (§14 note 10) |
| 403 `ACCESS_DENIED` `You can't change this system. …` (three variants) | No edit right (restricted without Edit grant, an Edit Deny grant, or roles lack `system.edit`): stop and say which |
| 403 `ACCESS_DENIED` on `acl_required` or area changes | Manage rights missing: stop |
| 400 `ACL_GRANT_INVALID` / `ACL_MANAGE_GRANT_REQUIRED` | Restricting: fix `acl_grant` (`role_id` a live role, `manage: "allow"`); nothing was saved |
| 409 `CFG_ITEM_LOCKED` `"<slug>" came from <environment> … and is locked. …` | Transport-locked: `name`, `description`, `slug`, `item_type`, `cfg_data` can't change here. Relay the message; this tool has no lock override |
| 404 `NOT_FOUND` / 403 `ACCESS_DENIED` (locked) | As for `get` |

Example: `{ "operation": "update", "args": { "id": "3f6c1e2a-8b4d-4e9a-9c1f-5d2b7a8e4c10", "data": { "slug": "sys-erp", "item_type": "system", "name": "ERP (production)", "enabled": true, "cfg_data": { "vendor": "Acme", "region": "emea" } } } }`

### publish (§9.1) ⚠️

Copies the **stored draft** (`slug`, `name`, `description`, `cfg_data`, `version`, `enabled` at the time of the call) into the system's single published snapshot, replacing the previous one. Needs `publish` on the item. Confirm on its own card, showing the saved draft.

| `args` key | Type | Required | Notes |
|---|---|---|---|
| `slug` | string | yes | ≤ 100 characters; trimmed |

Output: `data` `{ pub_id, item_id, slug, version, enabled }`, `meta.action` `publish` (first publication) or `republish`, `message` `System published`. A disabled system publishes too; its snapshot then counts as no active publication. Republishing an unchanged draft rewrites the snapshot with a new `published_at`. A refused publish leaves the previous snapshot active.

| Error | Next action |
|---|---|
| 404 `NOT_FOUND` `No live system item for the given id/slug not found` | No such system, or not viewable |
| 403 `ACCESS_DENIED` `system.publish is required` | The user lacks publish: stop |
| 403 `ACCESS_DENIED` `You don't have access to this item.` | Locked: as for `get` |
| 409 `23505` (names an internal unique index) | Another item's snapshot holds this slug: report; stop |
| 400 `INVALID` `cfg_data must be a JSON object` | Stored `cfg_data` is not an object: fix it with `update` first |

Example: `{ "operation": "publish", "args": { "slug": "sys-erp" } }`

### get_publication (§9.2)

| `args` key | Type | Required | Notes |
|---|---|---|---|
| `slug` | string | yes | ≤ 100 characters |

Output: with an active publication, `data` = snapshot `{ id, slug, name, description, cfg_data, version, published_at, published_by, pub_id }` and `message` `System publication retrieved`; with none, `data: null` and `message` `System has no active publication` (never published, deleted, or last published while disabled). Needs the `system.view` permission code (per-item grants don't count): 403 `You do not have the system.view permission.` → stop. Locked → 403 `ACCESS_DENIED`.

### delete_permanently (§8.7) ⚠️⚠️

Removes the item, its published snapshot and its access grants; **cannot be undone**. References to the slug from other items or data are **not checked**. The `system` type is **not checked**: an id of another type's item deletes that item (under that type's delete permission). Always `get` the id first and confirm `itemType` is `system`.

| Input | Type | Required | Notes |
|---|---|---|---|
| `args.id` | string (UUID) | yes | |
| `confirm_irreversible` | boolean | yes, `true` | Only on the one call the user approved on its card |
| `args.data`, `args.parameters` | object | no | Checked and never sent: leave them out |

Output: `data` `{ id, item_type, slug, version }` of the deleted item, `meta.action` `delete`, `message` `delete` (`meta.function` and `meta.cleaned` are internal: don't rely on them).

| Error | Next action |
|---|---|
| 404 `NOT_FOUND` `No live configuration item matches the request not found` | Already gone (a second delete answers this) |
| 404 `NOT_FOUND` `No viewable configuration item …` / 403 locked | As for `get` |
| 403 `ACCESS_DENIED` `system.delete (and the item's resource ACL delete when restricted) is required` | The user lacks delete: stop |
| 409 `CFG_ITEM_LOCKED` `… Override the lock before deleting it.` | Transport-locked: relay; this tool has no override |
| 400 `P0001` | Grant cleanup failed; nothing was deleted: report |
| Refusal naming `confirm_irreversible` | Nothing was sent: show the card, get the yes, resend with the flag |

Example (only after the yes on its card): `{ "operation": "delete_permanently", "args": { "id": "3f6c1e2a-8b4d-4e9a-9c1f-5d2b7a8e4c10" }, "confirm_irreversible": true }`

## Shared mechanics

- **Envelope (§4).** Success: `data`, `meta`, `status`, `error: false`, sometimes `message`, `pagination` on `list` only. Error: `data: null`, `error: true`, `message` (the literal text), `error_code` when the platform names the refusal (branch on it), `details` (request-validation issues `{ field, message, code }`, or a diagnostic text for support only: don't parse it). Gap: how a failed call surfaces through the MCP tool (e.g. an error result wrapping this envelope) is not documented; read the `message` and `error_code`.
- **Key styles are mixed; copy them as shown.** Reads (`filter`, `get_by_slug`, `get`, `list`) return **camelCase** rows (`itemType`, `cfgData`, `fullPath`, `aclRequired`, `createdAt`); `create` / `update` return **snake_case** records (`item_type`, `cfg_data`, `full_path`, `acl_required`). Writes take snake_case `data` keys. `filter` args are camelCase (`itemType`, `fullPath`, `parentItemId`), `list` mixes (`pageSize`, `fetchType`, `slugContains`, `include_locked`). Read rows `cfgData` → send as `data.cfg_data`.
- **Row fields (§6.3):** `id`, `itemType`, `isDeleted`, `version` (1 on create, +1 per update), `enabled`, `parentItemId` (always `null` in reads, even when stored), `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `modifiedAt`, `createdBy`, `modifiedBy`, `createdByIdentity`, `modifiedByIdentity`, `deletedAt`, `area`, `aclRequired`.
- **Paging.** `filter`: `page` 1-based + `limit`; `list`: `page` 0-based + `pageSize`, with `total_records`. A `list` page past the end gives `data: []` with the full count.
- **Filter operators** (`filterModel`): `contains`, `doesNotContain`, `startsWith`, `endsWith` (case-insensitive text; `%` and `_` are wildcards); `equals` / `is` / `=`; `doesNotEqual` / `not` / `!=`; `>` / `after`; `>=` / `onOrAfter`; `<` / `before`; `<=` / `onOrBefore`; `isEmpty`, `isNotEmpty` (no value); `isAnyOf` (non-empty array). `logicOperator` `and` (default) or `or`. `quickFilterValues` match `name`, `slug`, `description`, `fullPath`. A filter item on an unknown field is skipped; malformed models are ignored silently (§5.2).
- **Locked rows** (`include_locked: true`, §5.3): restricted items you may not view appear as `{ id, slug, name, item_type, area, access: { can_view: false } }`. They match only `name`, `slug` and `area` filters (and `search`, `slugContains`, quick-filter terms); `total_records` counts them. Never present them as readable.
- **Platform-managed `cfg_data` keys (§6.2):** `system_slug` (= `data.slug`), `name` (= `data.name`, else the slug), `enabled` (`false` only when `data.enabled` is `false`). An update without `cfg_data` leaves the stored copies as they were.

## Workflows

### Find or read a system
1. By name or part of a name: `list` with `search` (or `slugContains`, `area`, `filterModel`). Exact slug: `get_by_slug`. Known id: `get`.
2. Show name, slug, enabled, areas, `cfgData`, version, and `access` when it matters ("can I edit this?" → `access.can_edit`).
3. Is it live? `get_publication`: compare its `version` with the draft's `version` to say whether the draft has unpublished changes.

### Create a system
1. Gather: slug (suggest one from the name matching `^[a-z][a-z0-9_-]{0,127}$`), name, description, enabled, area codes, `cfg_data` contents. Ask for anything missing; `cfg_data` may be `{}` only if the user says there is nothing to store.
2. Slug check (S1): `pivotly_check_slug` `{ "slug": "<slug>" }`. `taken` → propose another and repeat; `unknown` → carry a warning line to the card.
3. Validate, only if the live tool lists `validate_schema` (otherwise go to step 4): `validate_schema` with `validate_schema_as: "create"` and the exact `create` args. Rejected → fix mechanical issues yourself; a fix that changes a value the user gave: show it and ask first; values you can't know: ask. Validate again; after 3 rounds, stop and report. Passed → step 4.
4. ⚠️ Preview the same payload → Review card (render, then wait). The user requests a change → back to step 3.
5. Call `create` with exactly that payload. On error: report, propose a fix, back to step 2 or 3. Never retry unasked.
6. Report the saved record (id, slug, version 1) and that it is a draft. **STOP.** Offer: "Publish a system".

### Update a system
1. `get` (or `get_by_slug`) the current draft. Note `id`, `slug`, `version`, `enabled`, `name`, `cfgData`.
2. Build `data`: current `slug`, `item_type: "system"`, and only the keys that change. To change `cfg_data`, start from the current `cfgData`, apply the change, and send the whole object with `name` and `enabled` (current or new values). There is no `validate_schema` for update: check bounds yourself (name ≤ 255 and not blank, description ≤ 1000, `enabled` not `null`).
3. ⚠️ Preview → Review card showing old → new for each changed value (render, then wait).
4. Call `update` with exactly that payload. Check `meta.action` (`insert` means the id was unknown: tell the user a new system was created) and `meta.access_lost`. Never retry unasked.
5. Report the new version. **STOP.** The publication is unchanged; offer: "Publish a system".

Restricting a system (`acl_required` `false` → `true`) is an update: needs manage rights; send `acl_grant` with the user's `role_id` and `manage: "allow"` unless a role already holds manage on the item. Warn on the card that the user can lose access (`meta.access_lost`).

### Publish a system
1. `get_by_slug` the saved draft (a separate read, after any save).
2. ⚠️ Review card with the saved draft (slug, name, description, enabled, `cfg_data`, version) and "replaces the active publication" (render, then wait). If `enabled` is `false`, say that publishing takes the system out of runtime.
3. Call `publish` with `args.slug`.
4. Verify: `get_publication`. Report `meta.action` (`publish` / `republish`), the published `version` and `published_at`. With `enabled: false`, `data: null` (`System has no active publication`) is the expected result.

### Take a system out of runtime (or back in)
1. Update workflow with `data.enabled: false` (or `true`) → its own card → `update`. **STOP:** report; the publication is unchanged.
2. On a separate yes: Publish workflow. `get_publication` then returns `data: null` (out) or the snapshot (back in).

### Permanently delete a system
1. `get` the id (or `get_by_slug` to find it). Confirm `itemType` is `system`; a type mismatch → stop. Optionally `get_publication` to tell the user whether it is live.
2. ⚠️⚠️ Review card: "Delete permanently · cannot be undone", warning line (publication and access grants go too; references to the slug are not checked), button "Delete permanently ↗" (render, then wait).
3. Call `delete_permanently` with `args.id` and `confirm_irreversible: true` on this one approved call.
4. Verify: `get` the id → 404 `NOT_FOUND`. Report the deleted `slug` and `version`.

## User phrasing → call

| User says | Call |
|---|---|
| "which systems do we have", "show all systems" | `list` (`fetchType: "list"` for everything) |
| "find the ERP system", "systems with erp in the name" | `list` `search: "erp"` |
| "systems in the finance area" / "with no area" | `list` `area: "<code>"` / `unclassified: true` |
| "show sys-erp", "what's in the ERP system config" | `get_by_slug` `slug: "sys-erp"` |
| "which systems are disabled" | `list` `filterModel: { "items": [{ "field": "enabled", "operator": "is", "value": false }] }` |
| "is the system live", "what's published" | `get_publication` `slug` |
| "can I edit / publish this system" | `get_by_slug` → `access` |
| "is this slug free" | `pivotly_check_slug` `{ "slug": "<slug>" }` |
| "check this before saving", "is this valid?" | `validate_schema` `validate_schema_as: "create"` |
| "register X as a system", "add a system" | Create a system workflow |
| "change the vendor", "rename the system", "move it to area X" | Update a system workflow |
| "publish it", "make it live", "push the change" | Publish a system workflow |
| "turn the system off", "take it out of runtime" | Take a system out of runtime |
| "delete the system for good", "remove it" | Permanently delete a system |

## Pitfalls

- **`update` to an unknown id creates a system** (§14 note 1). Always take the id from a read; check `meta.action`.
- **`cfg_data` on update replaces the whole object.** Merge from the current `cfgData` first, and send `name` and `enabled` with it (§14 note 3).
- **Saving does not publish** (§14 note 14): `get_publication` keeps returning the earlier snapshot until `publish`.
- **`delete_permanently` doesn't check the item type** and doesn't check references (§14 notes 6–7): read the id first.
- **Slug limits differ by layer** (§14 note 5): the schema allows 255 characters, the platform 128 (pattern), and slug-based operations reach only slugs ≤ 100 characters. A pattern break answers 409 `23514`, not 400.
- **Some caller mistakes answer 409 or 500** (§14 note 4): blank `name` or `enabled: null` on update (409 `23502`); a non-UUID `id` or a filter value the platform can't compare (500). Check values before sending.
- **A stored, now-unpublished area code blocks every update** with `FA_NOT_PUBLISHED` until the area is published again or removed (§14 note 10).
- **Permission scope differs** (§14 note 11): create and update ignore app scope; the publish decision ignores tenant and app scope; `get_publication` needs the `system.view` code, not an item grant.
- **Read vs write key styles differ** (camelCase reads, snake_case writes, §14 note 9); `parentItemId` in reads is always `null` (§14 note 8).
- **Doc vs tool layer:** `sortModel` / `filterModel` are JSON text in the REST doc but structured values in the tool (it encodes them). `filter` `page` is ≥ 1 in the doc while the schema allows 0; `filter` `limit` has no minimum in the doc (negative → 500) while the schema's minimum is 0. `data.enabled` accepts `null` in the schema on update, which the platform refuses (409 `23502`).
- **Items deleted under an earlier contract** keep their slugs taken (§14 note 15): `pivotly_check_slug` may report a holder that `list` never shows.
