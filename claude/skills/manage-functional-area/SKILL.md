---
name: manage-functional-area
description: Find, read, list, create, update, publish, deactivate and permanently delete Pivotly functional areas (the multi-parent classification taxonomy, where an area's fa- slug identifies the item and its code is what other items carry in area), read their access grants, list the published and classifiable areas and count items per area, through the Pivotly MCP tool config-item_functional-area, with validate_schema before every create and a Review card and a yes before every write. Use it whenever someone mentions functional areas, the area taxonomy, classification areas or area codes in Pivotly, even indirectly, e.g. add a Finance area, put Accounts Payable under Finance, publish the new area, take fa-payroll out of use, which areas can I classify this script into, how many scripts are in each area, who has access to fa-payroll, delete that area for good, FA_NOT_PUBLISHED, FA_PARENT_NOT_PUBLISHED, FA_HAS_CHILDREN.
category: core
---

```skill
category: core
```

# Pivotly functional areas (`config-item_functional-area`)

Facts below cite the functional-area API reference (`doc_revision` 2026-12-14) by `§`. That doc is internal and is **not shipped** with this skill; the `§` numbers are citations only. Everything needed to act is in this file.

## Safety / confirmation policy

- **Every write needs a Review card and an explicit yes first**: `create`, `update`, `publish`, `publish` with `deactivate: true`, and `soft_delete`. One yes covers exactly one call with exactly the payload on the card. A change requested at the card → rebuild, re-validate (create), show a new card.
- **Reads need no card**: `get_by_slug`, `get`, `list`, `get_access_grants_by_slug`, `get_access_grants`, `list_published`, `list_assignable`, `count_items`, `validate_schema`, and the server tool `pivotly_check_slug`.
- **Every ⚠️ step renders the Review card with `show_widget`; Markdown only when that tool is unavailable or the call fails.**
- **One stage, one gate.** Saving (`create`, `update`) never publishes (§1). Publish, deactivate and delete are separate stages, each with its own card, shown after the previous stage's result is on screen. "Create X" ends at create: report the saved area and *offer* to publish. "Create and publish X" said in one breath is still two cards and two yeses. Never advance a stage unasked.
- **Permanent delete, with the irreversible flag (hard rule).** `soft_delete` is, despite its name, a **permanent** delete of the area, its publication and all its grants; there is no restore (§8.7).
  - The server refuses `soft_delete` unless `confirm_irreversible: true` sits next to `operation`, at the top level of the call (not inside `args`).
  - Put the flag only on the one `soft_delete` call the user approved on its card. Never on any other operation (the tool refuses it there), never ahead of the yes, never carried over to a second delete.
  - A refusal that names `confirm_irreversible` means nothing was sent and nothing was deleted: show the card, get the yes, then send the call with the flag.
- **Delete only an id this tool returned as a functional area.** The delete endpoint does not check the item type of the id: it deletes whatever item has that id (§8.7, §14). Use only an `id` that this tool's own `get` or `get_by_slug` returned with `itemType` `functional_area` in this conversation. Never an id from the user, another tool or another item type without that read first.
- **Never retry a write unasked.** On an error, report it in plain words, propose a fix, and wait.
- **The tenant** comes from the MCP request's `x-tenant-id` header; request headers are not tool inputs (tool listing).

## Review card

Every ⚠️ step shows this card and waits for the reply. Never call the tool before it.

**Render procedure (required, in this order):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]` (platform `desktop` unless the client is mobile), silently.
3. Call `show_widget` with the HTML card below and a specific `title` such as `review_create_fa_accounts_payable`.
4. End the turn. Don't restate the card in prose (one short line at most). Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback. Never put `<details>` or HTML in the fallback.

**Header and buttons per step** (icon `ti-sitemap` for every functional-area card, outline only):

| Step | Subtitle | Proceed button | Warning line |
|---|---|---|---|
| `create` | New functional area · saved, not published | Create functional area ↗ | only if `area` names a restricted area |
| `update` | Update · saved, publication unchanged until next publish | Update functional area ↗ | `cfg_data` replaces the stored one whole; turning `acl_required` on |
| `publish` | Publish · version {version} becomes the active publication | Publish functional area ↗ | restricted area, or parents change |
| `publish` + `deactivate: true` | Deactivate · leaves the published taxonomy | Deactivate functional area ↗ | items keep the code; their next save fails `FA_NOT_PUBLISHED` |
| `soft_delete` | Delete permanently · area, publication and grants | Delete permanently ↗ | always: permanent, cannot be undone |

**Summary columns:** "Setting" | "Value", 3–6 rows (Name, Slug, Code, Parent areas, Order, Colour; for delete: Name, Slug, Id, Version).

**Plain words** (visible summary and All settings only; Markdown preview and JSON keep exact names):

| Source value | Say |
|---|---|
| `cfg_data.code` | Code · what other items carry in their area list |
| `cfg_data.parents` | Parent areas (by code) |
| `cfg_data.display_order` / `parents[].display_order` | Order · 1000 when not set |
| `cfg_data.color` | Colour · diagrams only |
| `enabled: false` | Disabled · cannot be published |
| `acl_required: true` | Restricted · applies to other items at the next publish |
| `acl_grant` | Grants this role access on the area and on its code |
| `area` | Classified in (the area item's own classification) |
| `full_path` | Full path · defaults to the slug |
| `deactivate: true` | Taken out of the published taxonomy |

**HTML card** (the `widget_code`; theme colours only through CSS variables, font weights 400/500 only). Keep the `<style>` block and the closing `<script>` exactly as written; fill only the `{…}` parts:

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
    <i class="ti ti-sitemap" style="font-size:20px;margin-top:2px;color:var(--text-secondary)" aria-hidden="true"></i>
    <div>
      <p style="margin:0;font-weight:500">{Area name}</p>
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
    <button onclick="sendPrompt('Yes, {operation} {target}')">{Verb} functional area ↗</button>
    <button onclick="sendPrompt('I want to change something in {target}')">Request changes ↗</button>
  </div>
</div>
<details class="rc-panel"><summary>All settings</summary>
  {repeat per group: Identity, Hierarchy, Display, Access}
  <p class="rc-group">{Group}</p>
  <div class="rc-kv"><span class="k">{Label}</span><span>{plain value, or <code>exact_id</code>}</span>{…one pair per setting}</div>
</details>
<details class="rc-panel"><summary>Markdown preview</summary>
  {one table for cfg_data.parents (code | display_order), then one key | value table for the other keys:}
  <table class="rc-md"><thead><tr><th>{exact key}</th>{…}</tr></thead><tbody><tr><td><code>{exact value}</code></td>{… "—" when unset}</tr></tbody></table>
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

Example of the visible part for a new area: `ti-sitemap` · "Accounts Payable" · "New functional area · saved, not published"; rows Slug → `fa-accounts-payable`, Code → `accounts-payable`, Parent areas → finance (order 20), Colour → #B77A35; buttons "Create functional area ↗" and "Request changes ↗".

For `soft_delete`, the proceed button is "Delete permanently ↗" and the warning line is always shown. A publish/deactivate/delete card summarizes what is **saved** (from a fresh `get_by_slug`/`get`), not an earlier create payload.

**Markdown fallback (only when the render procedure can't run):**
> **{Area name}**
> {What happens} · {description}
>
> | Setting | Value |
> |---|---|
> | {Setting} | **{Plain value}** |
>
> {notable settings} · {warning, if any}
>
> Reply **yes** to {verb} the functional area, or **show settings** / **show markdown** / **show JSON** to see more.

On request: settings as a two-column Markdown table, markdown as Markdown tables with exact names in backticks, JSON in a fenced ` ```json ` block.

## Mental model

- A **functional area** is one node of the platform's classification taxonomy: a config item of item type `functional_area` (§1).
- **Slug vs code.** The slug (`fa-accounts-payable`) identifies the item. `cfg_data.code` is the slug without `fa-` (`accounts-payable`) and is what everything else uses: other items' `area` lists, other areas' `cfg_data.parents`, area access grants, and the area lists and counts (§1, §6.2). Neither can change once saved; to rename, create a new area and delete the old one (§6.2).
- **Hierarchy.** An area can have several parents (by code): a graph without cycles, not a tree (§1).
- **Lifecycle** (§1): Create (saved, not active) → Update (saved only) → Publish (writes the publication and makes it active) → Deactivate (publication inactive, saved item stays) → Delete (item and publication removed permanently).
- **Only an active publication counts**: only active areas appear in `list_published`/`list_assignable`, only their codes are accepted in an item's `area`, only their parent links form the hierarchy, only their `acl_required` restricts anything (§1).
- **Restricted (locked).** An area whose own `acl_required` is `true`, or that a published restricted area covers, is restricted; one the caller may not view is locked and answers 403 `ACCESS_DENIED` (§3.4).

## Prerequisites

- The Pivotly MCP server is connected and lists `config-item_functional-area`.
- Permission codes (§3.2): `functional_area.create` (create), `functional_area.edit` (update), `functional_area.publish` (publish/deactivate), `functional_area.delete` (delete), `functional_area.list` (`list_published`, `list_assignable`), `acl.view` (`get_access_grants*`). `list`, `count_items` need no code; they return only what the caller may view. Changing `acl_required` needs ACL manage on the item (`acl.manage`, or a Manage grant; on a restricted item a Manage grant or `acl.override`).
- Never send headers, tokens or `confirm_irreversible` as arguments (the last only on an approved `soft_delete`).

## Calling the tool

Every call is `{ "operation": "<op>", "args": { … } }`, plus `validate_schema_as` for `validate_schema` and `confirm_irreversible: true` for an approved `soft_delete`. `args` omitted = `{}`. Unknown keys are refused (`additionalProperties: false`).

| Operation | Endpoint (§) | Kind | `args` |
|---|---|---|---|
| `get_by_slug` | §8.2 | read | `slug` |
| `get` | §8.3 | read | `id` |
| `list` | §8.4 | read | `fetchType`, `page`, `pageSize`, `sortModel`, `filterModel`, `slugContains`, `search`, `area`, `unclassified`, `include_locked` |
| `create` | §8.5 | ⚠️ write, authoring | `data`, `parameters` |
| `update` | §8.6 | ⚠️ write, authoring | `id`, `data`, `parameters` |
| `soft_delete` | §8.7 | ⚠️⚠️ permanent delete | `id` only, plus top-level `confirm_irreversible: true` |
| `publish` | §9.1 | ⚠️ go-live / deactivate | `slug`, `deactivate` |
| `get_access_grants_by_slug` | §10.1 | read | `slug` |
| `get_access_grants` | §10.2 | read | `id` |
| `list_published` | §10.3 | read | none |
| `list_assignable` | §10.4 | read | `item_type`, `item_slug` |
| `count_items` | §10.5 | read | `item_type`, `include_locked` |
| `validate_schema` | — | read, writes nothing | `validate_schema_as: "create"` + the exact `create` args |

**Results** are the raw API response envelope (§4): `{ data, meta, status, error, message?, pagination? }`; errors `{ data: null, meta, status, error: true, message, details?, error_code? }`. The tool listing publishes no output schema; the shapes below are the doc's. Read the result before chaining.

**Key spelling is mixed; copy it exactly.** Reads (`get`, `get_by_slug`, `list`) return camelCase (`itemType`, `cfgData`, `fullPath`, `aclRequired`, `parentItemId`); `create`/`update` answers and every write input use snake_case (`cfg_data`, `full_path`, `acl_required`, `item_type`) (§6.5). `list` args are camelCase (`fetchType`, `pageSize`, `sortModel`, `filterModel`, `slugContains`) next to snake_case `include_locked`; `pagination` returns `page_size`, `total_records`.

## Reads

### get_by_slug / get
Purpose: read one saved area. `args.slug` (exact match, `fa-…`) or `args.id` (UUID).
- Output `data`: the stored item in camelCase (§6.5): `id`, `itemType`, `version`, `enabled`, `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData` (`code`, `parents`, `display_order`, `color`), `area`, `aclRequired`, audit fields, plus `published_area` (always `null`) and `access` { `acl_required`, `can_view`, `can_edit`, `can_execute`, `can_publish`, `can_delete`, `can_manage` } (§8.2). `id` feeds `update`/`soft_delete`/`get_access_grants`; `slug` feeds `publish`.
- The saved item is not the publication: use `list_published` to see what is live.
- Errors: 404 `NOT_FOUND` (missing, or not viewable and not restricted) → check the slug with `list`. 403 `ACCESS_DENIED` `You don't have access to this item.` (locked, §3.4; `meta.restricted_by` names the restricting areas and their managing roles) → tell the user who manages it. `get` with an id of another type: 404 `Config item type mismatch: expected functional_area, got <type> not found` → it is not an area; never use that id for a write. A non-UUID id fails with 500.
- Example: `{ "operation": "get_by_slug", "args": { "slug": "fa-accounts-payable" } }`

### list
Purpose: browse saved areas the caller may view (§8.4).

| `args` key | Type | Default | Notes |
|---|---|---|---|
| `fetchType` | `"list"` \| `"paginated"` | `paginated` | `list` returns every match; `pagination.page`/`page_size` are then `null` |
| `page` | integer ≥ 0 | 0 | zero-based |
| `pageSize` | integer 1–100 | 25 | |
| `sortModel` | JSON **string** | `createdAt` desc | `[{"field":"name","sort":"asc"}]`; `field` is a read key of §6.5 |
| `filterModel` | JSON **string** | — | array of `{ field, operator, value? }`, or `{ items, logicOperator, quickFilterValues, quickFilterLogicOperator }` |
| `slugContains` | string | — | case-insensitive |
| `search` | string | — | name or slug contains, case-insensitive |
| `area` | string | — | the area item's own `area` list contains this code |
| `unclassified` | boolean or boolean word | — | `true`: only rows whose `area` is empty |
| `include_locked` | boolean or boolean word | `false` | adds locked rows `{ id, slug, name, item_type, area, access: { can_view: false } }` (§5.3) |

Operators: `contains`, `doesNotContain`, `equals`, `doesNotEqual`, `startsWith`, `endsWith`, `isEmpty`, `isNotEmpty`, `is`, `not`, `isAnyOf`, `=`, `!=`, `>`, `>=`, `<`, `<=`, `after`, `before`, `onOrAfter`, `onOrBefore`. Boolean words: `true`, `false`, `1`, `0`, `yes`, `no`, `on`, `off`, `y`, `n`, `enabled`, `disabled`.
- Output: `data` rows (camelCase, §6.5) and `pagination { page, page_size, total_records }`.
- Pitfall: invalid JSON in `sortModel`/`filterModel`, or an unknown field, is **ignored without an error** (§5.2): if the result looks unfiltered, recheck the JSON.
- Example: `{ "operation": "list", "args": { "search": "pay", "pageSize": 50, "sortModel": "[{\"field\":\"name\",\"sort\":\"asc\"}]" } }`

### list_published
Purpose: the live taxonomy (§10.3). No args. Needs `functional_area.list`.
- Output `data.areas[]`: `slug`, `code`, `name`, `description`, `display_order`, `color`, `parents` [{ `code`, `display_order` }] (active parents only; empty for a root), `published_at`, `published_by_identity`. Ordered by `display_order`, `name`, `slug`. Shows publications only, every active area whatever the caller may view.
- Use it to: check parents are published before a publish; find active children (areas whose `parents` include a code) before deactivate or delete; draw the tree.
- Error: 403 `You do not have the functional_area.list permission.`

### list_assignable
Purpose: the active areas the caller can classify an item into (§10.4, the doc's classify list; the tool sends `for=classify` itself).
- `args.item_type` (optional; the type of the item being classified, lower-cased it must match `^[a-z][a-z0-9_-]*$`), `args.item_slug` (optional, the item being edited; used only with `item_type`). Neither may be blank.
- Output `data.areas[]`: `code`, `slug`, `name`, `description`, `color`, `display_order`, `restricted`, `parents`, ordered by `code`; `meta` { `action`, `item_type`, `area_count`, `active_area_count`, `item_slug`?, `reason`? }. Areas covered by a restricted area the caller does not manage are left out. `data.areas` `[]` with `meta.reason` → the edited item sits in a restricted area the caller does not manage: relay `meta.reason`.
- Errors: 403 `You do not have the functional_area.list permission.`; 400 `22023` `item_type must be a config item type name; got <value>`.
- Example: `{ "operation": "list_assignable", "args": { "item_type": "script", "item_slug": "scr-nightly-sync" } }`

### count_items
Purpose: how many items of one type sit in each area (§10.5).
- `args.item_type` **required** (not only spaces; an unknown type gives empty counts); `args.include_locked` (also counts restricted items the caller may not view).
- Output `data` { `item_type`, `counts` [{ `area_code`, `item_count` }], `unclassified_count` }. Only active areas with at least one item appear (no zero rows). An item counts under each area it is in **and every published area above** those, so counts do not add up. Functional areas themselves are never counted in `counts`; for `item_type: "functional_area"`, `counts` is `[]` while `unclassified_count` counts areas with an empty `area` list.
- Example: `{ "operation": "count_items", "args": { "item_type": "script" } }`

### get_access_grants_by_slug / get_access_grants
Purpose: who may do what on an area (§10.1, §10.2, the doc's access settings). `args.slug` or `args.id`. Needs `acl.view`, then view on the area or the right to manage its grants. Read-only: this skill changes grants only through `update` with `acl_grant` (see Restrict an area).
- Output `data`: `item` { `id`, `item_type`, `slug`, `name`, `area`, `acl_required`, `ancestor_areas`, `restricted_by_areas`, `effectively_restricted`, `restriction_published`, `restriction_pending_publish` }; `direct_grants` (on the area item); `area_grants` (on published areas covering it, with `target_name`, `source_area`, `area_path`); `area_scope_grants` (on this area's own code: apply to everything classified in it); `inherited_grants` (via included roles: `grant_source`, `inherited_by_role`, `inheritance_path`, `depth`); `effective` (caller's `view`…`manage`: `allow`/`deny`/`null`); `can_manage_grants`; `area_items` (up to 500 viewable items classified with this code) and `area_items_total`.
- A grant: `acl_id`, `role_id`, `source_role`, `target_kind` (`config_item` | `functional_area`), `target_slug`, `object_type`, `actions` { `view`, `execute`, `edit`, `publish`, `delete`, `manage` }, `version`, `modified_at`.
- `restriction_pending_publish: true` → a saved `acl_required` change waits for a publish.
- Errors: 403 `You do not have the acl.view permission.` or `ACCESS_DENIED` `acl.view is required`; 404 `NOT_FOUND` `Configuration item not found`; `get_access_grants` with a non-UUID id: 400 `22P02`.

## Writes

### create
⚠️ Authoring write: saves a new area, **not active**; nothing else can use its code until it is published (§8.5). Review card + yes first. Not idempotent: a repeat fails 409.

**Slug check before create (S1).** Once the slug is chosen, and before `validate_schema` and the create Review card, call `pivotly_check_slug` with `{ "slug": "<slug>" }`. It is a read: no card, no approval. Slugs are unique across every config item type, and a deleted item keeps its slug, so a `get_by_slug` on this type alone is not enough. `taken` → name each holder (item type, name, deleted or not), propose a free slug and check it again; no create card. `unknown` → say which types could not be checked (`not_checked`) and add that as a warning line on the card. `available` → go on. The create can still be refused as a duplicate; then follow the error table.

`args.data` (`args.parameters` may be `{}` or omitted; `parameters.id` and `data.id` are forbidden):

| Key | Type | Req. | Default / rule |
|---|---|---|---|
| `slug` | string | yes | `fa-` + code, `^fa-[a-z0-9][a-z0-9_-]{0,124}$`, unique across all config items |
| `item_type` | string | yes | exactly `"functional_area"` |
| `cfg_data` | object | yes | `{ code, parents?, display_order?, color? }`; no other key (§6.3) |
| `cfg_data.code` | string | yes | exactly the slug without `fa-`, `^[a-z0-9][a-z0-9_-]{0,124}$` |
| `cfg_data.parents` | array | no | `[{ code, display_order? }]`: parent **codes** (not slugs), not the own code, no code twice; leave the key out rather than `null`. Checked against the published hierarchy only at publish |
| `cfg_data.display_order` | integer | no | orders root areas; 1000 at publish; keep within −2147483648…2147483647 |
| `cfg_data.color` | string \| null | no | `#RRGGBB`; diagrams only |
| `name` | string ≤ 255 | no | omitted or `""` → the slug; never `null` |
| `description` | string ≤ 1000 \| null | no | stored as sent |
| `full_path` | string ≤ 500 | no | omitted or `""` → the slug; never `null` |
| `enabled` | boolean \| null | no | `null`/omitted → `true`; a disabled area cannot be published |
| `area` | string[] | no | the area item's own classification: codes of **published, active** areas, exact (no surrounding spaces); `[]` |
| `acl_required` | boolean | no | only `false` or omitted; create it, then restrict it with `update` |
| `acl_grant` | object | no | ignored on create: never send it |
| `parent_item_id` | UUID string | no | stored as sent, not used by functional areas; never `null` |
| `version` | integer | no | ignored (create sets 1): never send it |

- Output: 201, `message` `success`; `data` the saved row in snake_case (`id`, `slug`, `version` 1, `cfg_data`, …); `meta` { `action: "insert"`, `id`, `slug`, `version`, `item_type` }.
- Errors → next action:

| Error | Meaning | Next |
|---|---|---|
| 409 `23505` `Slug "<slug>" already exists. …` | another functional area has it | propose another slug; run S1 again |
| 400 `22023` `Slug "<slug>" already exists with item_type "<type>"; …` | another type holds it | propose another slug |
| 400 `INVALID` `Validation failed` | `details[]` { `path`, `code`, `detail`, `remediation` } (§6.4): `INVALID_FA_SLUG`, `FA_CODE_MISMATCH`, `INVALID_FA_CODE`, `INVALID_FA_PARENT`, `DUPLICATE_FA_PARENT`, `INVALID_FA_COLOR`, `INVALID_FA_DISPLAY_ORDER`, `INVALID` (unknown `cfg_data` key) | fix per `remediation`; validate again |
| 400 `FA_NOT_PUBLISHED` | an `area` code is not a published, active area | pick codes from `list_assignable` |
| 400 `ACL_MANAGE_GRANT_REQUIRED` | `acl_required: true` on create | drop it; restrict later with `update` |
| 403 `ACCESS_DENIED` `functional_area.create is required to create this item` | no create permission | stop; tell the user |
| 403 `ACCESS_DENIED` `Adding an item to the restricted area <code> requires ACL manage on that area` | `area` names a restricted area the caller does not manage | drop that code or ask its manager |

- Example (also the `validate_schema` args):
```json
{ "operation": "create", "args": { "data": { "slug": "fa-accounts-payable", "item_type": "functional_area", "name": "Accounts Payable", "description": "Supplier invoices and payments.", "cfg_data": { "code": "accounts-payable", "parents": [{ "code": "finance", "display_order": 20 }], "display_order": 20, "color": "#B77A35" } } } }
```

### update
⚠️ Authoring write (§8.6): changes the saved area only; the publication is unchanged until the next publish. Review card + yes first. There is no `validate_schema` for update (it accepts only `create`).
- `args.id` (UUID from `get`/`get_by_slug`, required); `args.parameters.id` optional, must equal `args.id`; `args.data` required with:
  - `slug` = the **current** stored slug and `item_type` `"functional_area"`, on every update (neither can change: 400 `22023` `Slug mismatch …` / `Item type conflict …`);
  - any of the create keys above. Absent keys keep their stored value. `cfg_data`, when sent, **replaces the stored one whole**: send all of it, with the unchanged `code` (`IMMUTABLE_FA_CODE` otherwise). `area`, when sent, replaces the list whole.
  - `name`: trimmed; `""` or spaces → `INVALID` (`REQUIRED` at `$.name`). `description`: `null`, `""` or blank clears it. `full_path`: `""` or spaces → 409 `23502`. `enabled`: boolean only (`null` → 409 `23502`). `name`, `full_path`, `parent_item_id`, `acl_grant` never `null`.
  - `acl_required` change needs ACL manage on the item; see Restrict an area for `acl_grant`.
- The **whole resulting record** is checked: a stored value that no longer passes (for example an `area` code that was since deactivated) blocks every update until it is fixed in the same call.
- **Unknown id creates.** An id that names no item creates a new area with that id (200, `meta.action` `insert`, §8.6). Always take `args.id` from a fresh `get`/`get_by_slug`.
- No optimistic lock: `version` is ignored and +1 on each update; the last write wins.
- Output: 200, `message` `success`, `data` the saved row (snake_case), `meta` { `action: "update"`, `id`, `slug`, `version`, `item_type` }. **Access lost:** with `acl_required`, `acl_grant` or `area` in `data`, the answer can be 200 `Saved. You no longer have access to this item.` with only `id`, `slug`, `version` and `meta.access_lost: true`: the save is kept; tell the user they can no longer see the area.
- Errors (besides the create ones): 404 `NOT_FOUND` (deleted, or not viewable); 403 `ACCESS_DENIED` (locked; no Edit grant or edit permission, `meta.required_permission` `functional_area.edit`; `acl_required` change without ACL manage; the four restricted-area messages on `area` changes) → stop and relay the message; 400 `ACL_GRANT_INVALID` / `ACL_MANAGE_GRANT_REQUIRED` → see Restrict an area; 409 `CFG_ITEM_LOCKED` (installed by configuration transport and locked) → relay the message's own instructions, never work around it.
- Example: `{ "operation": "update", "args": { "id": "2d3e4f5a-6b7c-4d8e-9f0a-1b2c3d4e5f6a", "data": { "slug": "fa-accounts-payable", "item_type": "functional_area", "name": "Accounts Payable (AP)", "cfg_data": { "code": "accounts-payable", "parents": [{ "code": "finance", "display_order": 10 }], "display_order": 20, "color": "#2F6FB0" } } } }`

### publish (and deactivate)
⚠️ Go-live (§9.1). `args.slug` (required, exact). `args.deactivate: true` deactivates instead (default `false`). Review card + yes first, showing the **saved** values from a fresh `get_by_slug`.
- Publish copies the saved `name`, `description`, `cfg_data` (code, parents, `display_order` default 1000, colour) and `acl_required` into the area's publication and makes it active; it also reactivates a deactivated area. Then the platform recalculates which data is restricted and the data access that follows from the hierarchy, in the same transaction (§9.1, §6.6).
- Publish checks: the caller may view and publish; `enabled` is true (`ITEM_DISABLED`); the saved item validates (`INVALID` `functional_area item does not validate`); every parent is a published, active area (`FA_PARENT_NOT_PUBLISHED`, `meta.missing_parents`); no cycle (`FA_CYCLE`, `meta.path`); when the parent set changes, ACL manage (area grants for all item types; `acl.override` does not count) on every restricted area the area moves under or out from under, and on the area itself when it is restricted (403 `ACCESS_DENIED`, `meta.area`); `display_order` within 32-bit range (400 `22003`).
- Deactivate: refused while an active area lists this one as a parent (409 `FA_HAS_CHILDREN`, `meta.children`); otherwise the publication goes inactive and the saved item stays. Items keep the code in their `area`, but their next save fails `FA_NOT_PUBLISHED` until the code is removed or the area is published again; a restriction inherited from it stops applying.
- Output: publish → `message` `publish` (first) or `republish`; `data` { `slug`, `code`, `pub_id`, `source_version`, `parents`, `display_order`, `color` }; `meta` { `action`, `checked_at`, `hierarchy_changed`, `reconciled_domains`, `cache_cleared` }. Deactivate → `message` `deactivated`, `data` { `slug`, `code`, `pub_id` } (`pub_id` `null` when it was never published: nothing changed).
- Other errors: 404 `NOT_FOUND` `No functional_area item for the given id/slug not found`; 403 `ACCESS_DENIED` `functional_area.publish is required`; 400 `P0001` (the recalculation failed; nothing is published) → report, don't retry unasked.
- Examples: `{ "operation": "publish", "args": { "slug": "fa-accounts-payable" } }` · `{ "operation": "publish", "args": { "slug": "fa-accounts-payable", "deactivate": true } }`

### soft_delete
⚠️⚠️ **Permanent delete** (§8.7), despite the name. Removes the saved area, its publication, every grant on the area item and every grant on its code, in one transaction. No restore. Not idempotent (a second call answers 404).
- `args.id` only: the UUID that this tool's `get`/`get_by_slug` returned with `itemType` `functional_area`. The endpoint does not check the type of the id.
- **Required top-level `confirm_irreversible: true`**, next to `operation`, only on the call the user approved on its card. Without it the server refuses and sends nothing.
- Not checked by the delete (§8.7): child areas keep the code in their `cfg_data.parents` (a child whose only parent it was shows as a root; its next publish fails `FA_PARENT_NOT_PUBLISHED`); items classified with the code keep it (their next save fails `FA_NOT_PUBLISHED`). The doc recommends deactivating first: deactivate refuses while active children exist.
- Output: 200, `message` `delete`; `data` { `id`, `item_type`, `slug`, `version` }; `meta` { `action: "delete"`, `id`, `cleaned` } (`cleaned` key names are internal: report the two counts as publications removed and grants removed).
- Errors: 404 `NOT_FOUND`; 403 `ACCESS_DENIED` (locked, or `functional_area.delete (and the item's resource ACL delete when restricted) is required`); 409 `CFG_ITEM_LOCKED` (`Override the lock before deleting it.`) → relay, don't work around; 400 `P0001` (grant clean-up failed; nothing deleted).
- Example (only after the yes on its card):
```json
{ "operation": "soft_delete", "args": { "id": "2d3e4f5a-6b7c-4d8e-9f0a-1b2c3d4e5f6a" }, "confirm_irreversible": true }
```

### validate_schema
Read-only; writes nothing, needs no card, crosses no stage. With `validate_schema_as: "create"` and **exactly** the `args` `create` will be sent, it runs create's input checks (tool listing). It accepts only `create`; never use it for any other operation, and send no `confirm_irreversible` with it.
- **Only if the live tool lists it**: the test is the tool's `operation` enum as the client shows it now. If `validate_schema` is missing, or a call is rejected because `operation` does not accept it, skip every validation step for the rest of the conversation and go straight to the Review card; never report that as a payload problem.
- **Passed** (result text starts with `validation: passed`): show the card for the same args; it may carry one muted line from the result's `not_checked`, e.g. "Checked before saving · uniqueness, references and permissions are checked when it saves".
- **Rejected** (an error listing each issue with its path, e.g. `operation "create": args.data.cfg_data.code: …`): no card. Fix mechanical issues yourself (`cfg_data.code` = slug without `fa-`, dropping a `null` `parents`, your own type mistakes). A fix that changes a value the user gave (their slug, a parent, a colour) is asked first in plain words. Values only the user knows are asked. Then validate again; after 3 failed rounds, stop and report the remaining issues.
- A pass never replaces the yes, and the write can still fail on stored-state rules (slug taken, unpublished `area` codes, permissions): keep the error handling.
- Example: `{ "operation": "validate_schema", "validate_schema_as": "create", "args": { "data": { "slug": "fa-payroll", "item_type": "functional_area", "cfg_data": { "code": "payroll" } } } }`

## Workflows

### Find and read an area
1. Slug known → `get_by_slug`. Name or part of it → `list` with `search` (or `list_published` for live areas), then `get_by_slug` on the match.
2. Report name, slug, code, parents, enabled, `aclRequired`, and whether it is published (present in `list_published`). Say that saved and published values can differ until the next publish.

### Create an area
1. Collect the name and the code/slug (derive the slug as `fa-` + code: lowercase letters, digits, `_`, `-`; confirm it with the user), optional parents (codes from `list_published`), description, order, colour. Ask for unknowns now, never in the card.
2. Slug check (S1): `pivotly_check_slug` `{ "slug": "<slug>" }` → `taken`: propose another, repeat; `unknown`: keep a warning line for the card; `available`: go on.
3. Validate, only if the live tool lists `validate_schema` (otherwise go to step 4): `validate_schema` with `validate_schema_as: "create"` and the exact `create` args. Rejected → fix mechanical issues yourself; a fix that changes a value the user gave or what they asked for: show it and ask first; values you can't know: ask. Validate again; after 3 rounds, stop and report. Passed → step 4.
4. ⚠️ Preview the same payload → Review card (render, then wait). The user requests a change → back to step 3.
5. Call `create` with exactly that payload. On error: report, propose a fix, back to step 3 (back to step 2 for a slug clash). Never retry unasked.
6. Report the saved `id`, `slug`, `version`, and that the area is **not active yet**. STOP. Offer: "Publish an area". Do not publish on the create's yes.

### Update an area
1. `get_by_slug` (or `get`) → keep `id`, the current `slug`, and the full `cfgData`; confirm `itemType` is `functional_area`.
2. Build `data`: `slug` (current), `item_type`, and only the keys that change. Changing parents, order or colour → send the **whole** `cfg_data` (stored `code` plus the new values). Changing `area` → send the whole new list (codes from `list_assignable`).
3. ⚠️ Review card showing before → after (render, then wait).
4. Call `update` with exactly that payload. On error: report and propose a fix; never retry unasked. `meta.access_lost` → say so.
5. Report the new `version`; say the publication is unchanged. STOP. Offer: "Publish an area".

### Restrict an area (update with `acl_required`)
1. `get_access_grants_by_slug` → check `can_manage_grants` and existing Manage holders.
2. Ask the user for the role (`role_id`, a UUID of a live, enabled platform role) that will manage the area, unless one already holds Manage Allow on the area and on its code.
3. ⚠️ Review card for `update` with `data` { `slug`, `item_type`, `acl_required: true`, `acl_grant` { `role_id`, `manage: "allow"`, plus any of `view`, `execute`, `edit`, `publish`, `delete` } } (render, then wait). Warning line: the restriction applies to other items at the next publish, and the caller may lose access.
4. Call `update`. `ACL_GRANT_INVALID` (`acl_grant.role_id must be a live platform role.` / `acl_grant.manage must be allow.`) or `ACL_MANAGE_GRANT_REQUIRED` → fix the grant with the user. Sending `acl_grant` writes two grants for the role (on the area item and on its code for every item type), overwriting existing ones for that role.
5. Read `get_access_grants_by_slug` → `restriction_pending_publish: true`. STOP. Offer: "Publish an area".

### Publish an area
1. `get_by_slug` → saved values, `enabled`, `version`. `enabled: false` → stop: it must be enabled first (an `update`, its own card).
2. `list_published` → every `cfgData.parents[].code` must be an active area (else publish those first, each on its own card), and none may be this area or below it (cycle).
3. ⚠️ Review card for `publish` with the saved values (render, then wait). Warning when `aclRequired` is true or the parent set differs from the published one.
4. Call `publish` `{ "slug": "<slug>" }`. Never retry unasked.
5. Verify: `message` `publish`/`republish`, `data.source_version` = the saved `version`; then `list_published` shows the area with the expected parents. Report that, not just "200".

### Deactivate an area
1. `list_published` → find active areas whose `parents` include this code. Any → stop and list them: they must be moved or deactivated first (`FA_HAS_CHILDREN`).
2. Optional impact: `count_items` per relevant item type, or `get_access_grants_by_slug` → `area_items_total`.
3. ⚠️ Review card for `publish` with `deactivate: true` (render, then wait). Warning: classified items keep the code and their next save fails `FA_NOT_PUBLISHED`.
4. Call `publish` `{ "slug": "<slug>", "deactivate": true }`. Verify `message` `deactivated` and that `list_published` no longer shows the area.

### Permanently delete an area
1. `get_by_slug` (or `get`) → the `id`, `itemType` `functional_area`, `name`, `version`. Use no other id.
2. Impact reads: `list_published` (children listing its code), `get_access_grants_by_slug` → `area_items_total` (if `acl.view` is refused, say the classified-item count is unknown). Recommend deactivating first (§8.7); offer it as its own workflow.
3. ⚠️⚠️ Review card for `soft_delete`: name, slug, id, version, children and classified items, warning "Permanent · removes the area, its publication and all its grants · cannot be undone" (render, then wait).
4. Only after that yes: `{ "operation": "soft_delete", "args": { "id": "<id>" }, "confirm_irreversible": true }`. A refusal naming `confirm_irreversible` means nothing was sent: back to step 3.
5. Report `data.slug`, the deleted `version`, and the cleaned counts; remind the user that children and classified items still carry the code.

### Taxonomy, classification and counts
- Tree: `list_published`, roots = empty `parents`, children by `parents[].code`, ordered by `display_order`.
- "Which areas can I put this in?": `list_assignable` with `item_type` (and `item_slug` when editing an item).
- "How many X per area?": `count_items` with `item_type`; say counts roll up to parent areas.

## User phrasing → call

| User says | Call |
|---|---|
| "show fa-payroll", "what's in the Finance area" | `get_by_slug` `{ slug }` |
| "find areas about pay", "list our areas" | `list` `{ search }` / `{ fetchType: "list" }` |
| "which areas are live", "show the area tree" | `list_published` |
| "which areas can this script go in" | `list_assignable` `{ item_type: "script", item_slug }` |
| "how many reports per area" | `count_items` `{ item_type: "report" }` |
| "who can edit fa-payroll", "is it restricted" | `get_access_grants_by_slug` `{ slug }` |
| "is fa-x free", "is this area valid" | `pivotly_check_slug`, then `validate_schema` `validate_schema_as: "create"` |
| "add an Accounts Payable area under Finance" | Create an area workflow |
| "rename it", "change its colour", "move it under Ops" | Update an area (renaming the slug or code is impossible: new area + delete) |
| "lock this area to the finance admins" | Restrict an area |
| "make it live", "publish the area" | Publish an area |
| "retire / hide / take out of use" | Deactivate an area |
| "delete it for good", "remove fa-old" | Permanently delete an area |

## Pitfalls

- **Slug ≠ code.** Parents, `area` lists, grants and counts use the code (`finance`), never the slug (`fa-finance`). `cfg_data.code` must equal the slug without `fa-`.
- **Saved ≠ published.** Updates, including `acl_required`, do nothing for other items until a publish; `list_published`, `list_assignable`, `count_items` and restriction follow the publication.
- **`cfg_data` is replaced whole on update**; a partial `cfg_data` silently drops parents, order or colour.
- **Update with an unknown id inserts** a new area (200, `meta.action` `insert`); delete ignores the item type of the id. Use only ids this tool just read as `functional_area`.
- **Delete and deactivate leave the code behind** in classified items and child areas; their next save or publish fails (`FA_NOT_PUBLISHED`, `FA_PARENT_NOT_PUBLISHED`).
- **Read keys are camelCase, write keys snake_case** (`cfgData` vs `cfg_data`, `aclRequired` vs `acl_required`, `parentItemId` vs `parent_item_id`). `parentItemId` is always `null` in reads and `published_area` always `null`.
- **Invalid `sortModel`/`filterModel` is ignored without an error.** Both are JSON strings.
- **`display_order`** saves any integer, but publish refuses values outside −2147483648…2147483647 (`22003`).
- **`parents: null`** fails `INVALID_FA_PARENT`; leave the key out instead.
- **`area` entries are not trimmed**: `" finance"` fails `FA_NOT_PUBLISHED`.
- **Not-found texts end in ` not found`** (`… matches the request not found`): match on `error_code` `NOT_FOUND`, not the text.
- **A non-UUID id** fails with 500 on `get`, `update` and `soft_delete` (400 `22P02` on `get_access_grants`): pass ids exactly as read.
- **The doc's column-filter list** (`GET /v3/config-items?itemType=functional_area`, §8.1, with `limit` and a 1-based `page`) is not a tool operation; `list` is the doc's paginated list (§8.4, zero-based `page`, `pageSize`).
- **Tool vs doc names:** `soft_delete` = the doc's permanent delete (§8.7); `get_access_grants_by_slug` / `get_access_grants` = the doc's access settings reads (§10.1, §10.2); `list_published` = §10.3; `list_assignable` = the classify list (§10.4, `for=classify`, sent by the tool); `count_items` = item counts (§10.5). `confirm_irreversible` and `validate_schema` exist only in the tool. The tool accepts a parent `code` as a string or number; the doc describes it as a string (a number passes as text).
- **Output shapes are not in the tool listing** (no output schema): they come from the doc's REST responses, which the tool returns raw. Read each result before chaining.
