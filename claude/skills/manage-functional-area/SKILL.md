---
name: manage-functional-area
description: Find, read, list, create, update, disable (soft_delete), publish, deactivate and inspect Pivotly functional areas (the multi-parent classification taxonomy; an area's fa- slug identifies the item and its code is the value other items carry in area) through the Pivotly MCP tool config-item_functional-area, including the published hierarchy, item counts per area and the access grants on an area item. Use it whenever someone mentions a functional area, an fa- slug, an area code, the area taxonomy or tagging items by area in Pivotly, even without naming Pivotly, e.g. create a Payroll area under Finance, add workforce as a parent of payroll, publish the area, which areas are live, how many domains are tagged payroll, who has access to fa-payroll, retire that area, deactivate it, FA_PARENT_NOT_PUBLISHED, FA_HAS_CHILDREN, FA_NOT_PUBLISHED, IMMUTABLE_FA_CODE.
category: core
---

```skill
category: core
```

# Manage Pivotly functional areas

`§` numbers cite the Functional Area API reference (revision 2026-10-30-r2). That doc is internal and is **not shipped** with this skill; everything needed is below. `G1`–`G7` are governance rules the maintainers chose for this skill: they are skill policy, not platform facts.

## Safety / confirmation policy

- **Never write without showing the exact payload and getting a yes.** The writes are `create`, `update`, `soft_delete`, `publish` and `publish` with `deactivate: true`. Each needs its own confirmation, given after the user has seen the exact `operation` + `args` in the Review card. One yes covers one call, never a chain.
- **One stage, one gate. Never advance a stage unasked.** Saving never publishes (§8.5, §8.6). "Create X" ends at `create`: report the saved result and *offer* to publish. Even "create and publish X" in one breath is two gates; the publish card shows the saved version, after the save result is on screen.
- **Every ⚠️ step renders the Review card with `show_widget`**, then waits. Markdown only when that tool is unavailable or the call fails.
- **Resolve gaps before the card.** Ask for unknown values (name, slug, parents) first; a card never contains a `<placeholder>`.
- **This tool has no dry-run operation.** Don't invent one; the checks run when the write runs.
- **Hard rules (each repeated where it applies):**
  - **G1 Impact check** before `publish` with `deactivate: true` and before `soft_delete`: run `count_items` for at least `domain`, `data_view`, `form`, `app`, `app_page`, `report`, `script`, `workflow`, `picklist` (say which you checked), and look in `list_published` for active areas listing this code as a parent. Show what is tagged and which children exist, explain the consequences (below), and require an explicit yes that names the impact ("yes, deactivate payroll; 3 domains stay tagged").
  - **G2 Migrated areas.** An area whose `createdBy` or `createdByIdentity` is `00000000-0000-0000-0000-000000000001` (the system identity; the migrated areas) needs a **separate explicit admin confirmation** in chat before any write to it (`update`, `publish`, deactivate, `soft_delete`), on top of the Review card.
  - **G3 Slug and code are permanent.** Before `create`, confirm the slug and code as their own question (code = slug without `fa-`). They can't be renamed later (`Slug mismatch …`, `IMMUTABLE_FA_CODE`, §8.6); the only way out is to deactivate and disable the area and create a new one.
  - **G4 Read before update or disable.** Always take `args.id` from a read (`get_by_slug`, `get`, `list`). `update` on an unknown id **creates** a new area (§8.6). `update` sends the stored slug and code and the complete `cfg_data` (a whole replace).
  - **G5 Pre-publish check.** Before `publish`, check with `list_published` that every parent code is published and active and that the parents don't form a cycle. Publish parents before children.
  - **G7 Ordered cleanup.** When retiring areas: deactivate children before parents (`FA_HAS_CHILDREN` otherwise), clear tags (`area: []`) on anything tagged with a deactivated code before disabling it, then disable. Areas are never deleted.
- **Never present deactivate as a way to cut off access.** Deactivation does not change data-access decisions (§9.1, §14.16).
- **Never tell the user to send `_parameters`.** That name appears in platform error text; through this tool the item id goes in `args.id`.
- Reads (`get_by_slug`, `get`, `list`, `list_published`, `count_items`, `get_access_grants_by_slug`, `get_access_grants`) need no confirmation.
- Never retry a failed write automatically. Report it, propose a fix, and ask.

## Review card

Every ⚠️ step shows this card and waits for the reply. Never call the tool before it.

**Render procedure (required, in this order):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]` (silently).
3. Call `show_widget` with the HTML card below and a specific `title` such as `review_create_fa_payroll`.
4. End the turn. Don't restate the card in prose. Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback. Never put `<details>` or HTML in the fallback.

**Plain words** (visible summary and All settings only; Markdown preview and JSON keep exact names)
| Source value | Say |
|---|---|
| `slug` | Item identity · permanent (§6.1) |
| `cfg_data.code` | Area code · permanent · the value other items use (§6.2, §6.4) |
| `cfg_data.parents[]` | Parent area `<code>` · order `<display_order>` (default 1000) (§6.2) |
| `cfg_data.display_order` | Order among top-level areas (default 1000) (§6.2) |
| `cfg_data.color` | Diagram color `#RRGGBB` (§6.2) |
| `name` / `description` | Display name / Description · copied to the hierarchy at publish (§6.1) |
| `enabled: true` / `false` | Enabled / Disabled · a disabled area can't be published (§6.1) |
| `area` | Classified under areas (codes) (§6.1) |
| `acl_required` | Restricted to access grants · not enforced by these operations (§3.4) |
| `deactivate: true` | Deactivate the published copy (§9.1) |
| anything not above | the doc's term and value unchanged |

**Icon**: functional area → `ti-sitemap` (Tabler outline, never `-filled`).

**Summary column headers**: "Setting" | "Value". Rows: Name, Slug, Code, one row per parent, Order, Color, Enabled. Publish and deactivate cards show the saved item (`version`, code, parents) and, for deactivate, the G1 impact.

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
    <i class="ti ti-sitemap" style="font-size:20px;margin-top:2px;color:var(--text-secondary)" aria-hidden="true"></i>
    <div>
      <p style="margin:0;font-weight:500">{Area name}</p>
      <p style="margin:0;font-size:13px;color:var(--text-secondary)">{What happens} · {description}</p>
    </div>
  </div>
  <div style="border-top:0.5px solid var(--border);margin:14px 0 12px"></div>
  <div style="display:grid;grid-template-columns:1fr 1fr;row-gap:8px;font-size:13px">
    <span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">Setting</span><span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">Value</span>
    <span style="color:var(--text-secondary)">{Setting}</span><span style="font-weight:500">{plain value}</span>
  </div>
  <p style="font-size:13px;color:var(--text-secondary);margin:14px 0 0">{notable settings, joined with ·}</p>
  {only if permanent / affects existing data:}
  <p style="font-size:13px;color:var(--text-warning);margin:6px 0 0">{warning, one line}</p>
  <div style="display:flex;gap:8px;margin-top:14px">
    <button onclick="sendPrompt('Yes, {operation} {target}')">{Verb} area ↗</button>
    <button onclick="sendPrompt('I want to change something in {target}')">Request changes ↗</button>
  </div>
</div>
<details class="rc-panel"><summary>All settings</summary>
  <p class="rc-group">{Group, e.g. Identity}</p>
  <div class="rc-kv"><span class="k">{Label}</span><span>{plain value, or <code>exact_id</code>}</span></div>
</details>
<details class="rc-panel"><summary>Markdown preview</summary>
  <table class="rc-md"><thead><tr><th>code</th><th>display_order</th></tr></thead><tbody><tr><td><code>{parent code}</code></td><td><code>{n or —}</code></td></tr></tbody></table>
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
Visible part for a new area: header `ti-sitemap` · "Payroll" · "New functional area · saved as a draft, not published"; rows Slug → `fa-payroll` · permanent, Code → `payroll` · permanent, Parent → finance · order 20, Order → 20, Color → #B77A35; warning "Slug and code can't be changed after saving"; buttons "Create area ↗" and "Request changes ↗". A deactivate card's warning names the G1 impact; its button is "Deactivate area ↗".

**Markdown fallback (only when the render procedure can't run):**
> **{Area name}**
> {What happens} · {description}
>
> | Setting | Value |
> |---|---|
> | {Setting} | **{plain value}** |
>
> {notable settings} · {warning, if any}
>
> Reply **yes** to {verb} the area, or **show settings** / **show markdown** / **show JSON** to see more.

On request: settings as a two-column table, markdown as tables with exact names in backticks, JSON in a fenced ` ```json ` block.

## Mental model

- A **functional area** is a config item of `item_type` `functional_area`: a node in a multi-parent classification taxonomy (§1). Other config items are tagged with areas; access grants and data-access policies can target an area.
- **Two identifiers** (§6.4): the **slug** (`fa-payroll`) is the item's identity, used by `get_by_slug`, `publish` and `get_access_grants_by_slug`. The **code** (`payroll`, the slug without `fa-`, in `cfg_data.code`) is the area value everywhere else: other items' `area[]`, `parents[].code`, `list_published`, `count_items`, grant targets. Both are permanent once saved.
- **Lifecycle** (§1): author the draft (`create`, `update`, `soft_delete` = disable) → **publish** (copies the draft into the published hierarchy) or **deactivate** (`publish` with `deactivate: true`, marks the published copy inactive). Only published, active areas appear in `list_published`, are counted by `count_items`, and are accepted as `area` values or parent codes.
- **Disable is not deactivate** (§8.7): disabling sets `enabled: false` and keeps the published copy active. Deactivating removes the area from the published hierarchy. Nothing deletes an area.
- Areas are one global library: every read returns the same items in every context (§3.1).

## Prerequisites

- The Pivotly MCP connector is connected. The tenant comes from the MCP request's `x-tenant-id` header; request headers and tokens are never tool inputs.
- Claims (§3.2): `functional_area.list` (`list`, `list_published`, `count_items`), `functional_area.view` (`get_by_slug`, `get`), `functional_area.create`, `functional_area.change` for `update` (holding only `functional_area.edit` is **not** enough), `functional_area.delete` for `soft_delete`, `functional_area.publish` held through a **platform-scope** role for `publish` and deactivate (app- or tenant-scoped roles get 403 `ACCESS_DENIED`), `acl.view` for the access-grant reads. Changing `acl_required` also needs `acl.manage` (§8.6).

## config-item_functional-area

Input `{ operation, args }`; `operation` is required, `args` defaults to `{}`. Results are the raw API response (§4): success `{ data, meta, status, error: false, message?, pagination? }`; failure `{ data: null, meta, status, error: true, message, details?, error_code? }`. No `outputSchema` or annotations are published for this tool; the result shapes and side effects below come from the reference doc.

**Tool-side refusals.** The tool checks `args` before sending. A refusal arrives as MCP error `-32602` "Input validation error … at args.…" with a code such as `INVALID_FA_SLUG`, `FA_CODE_MISMATCH` or `INVALID_FA_PARENT`. **Nothing was sent**; say so, fix the value (asking first if it is one the user gave), and show a new card.

| operation | Side effects | args |
|---|---|---|
| `get_by_slug` | read | `slug` ! |
| `get` | read | `id` ! |
| `list` | read | `fetchType`, `page`, `pageSize`, `slugContains`, `search`, `sortModel`, `filterModel` |
| `create` | ⚠️ saves a draft (not published) | `data` !, `parameters` (`{}` only) |
| `update` | ⚠️ saves a new version; unknown id creates | `id` !, `data` !, `parameters` |
| `soft_delete` | ⚠️ disables (`enabled: false`); published copy stays active | `id` !, `data` (optional) |
| `publish` | ⚠️ stage crossing: publishes or (with `deactivate: true`) deactivates | `slug` !, `deactivate` |
| `list_published` | read | none |
| `count_items` | read | `item_type` ! |
| `get_access_grants_by_slug` | read | `slug` ! |
| `get_access_grants` | read | `id` ! |

### `args` properties (mirror the tool's `inputSchema`; unknown keys are refused)

| Name | Type | Used by | Notes |
|---|---|---|---|
| `id` | string (UUID) | `get`, `update`, `soft_delete`, `get_access_grants` | From a read (G4) |
| `slug` | string | `get_by_slug`, `publish`, `get_access_grants_by_slug` | The `fa-` slug, **not** the code |
| `fetchType` | `list` \| `paginated` | `list` | Default `paginated`; `list` returns every match |
| `page` | number | `list` | ≥ 0, zero-based, default 0 |
| `pageSize` | number | `list` | 1–100, default 25 |
| `slugContains` | string | `list` | Case-insensitive substring on slug; `%` and `_` are wildcards |
| `search` | string | `list` | Case-insensitive substring on name or slug |
| `sortModel` | string (JSON) | `list` | `[{"field":…,"sort":"asc"\|"desc"}]`; default `createdAt` desc |
| `filterModel` | string (JSON) | `list` | Array of `{field, operator, value?}`, or `{items, logicOperator?, quickFilterValues?, quickFilterLogicOperator?}` (§5.2) |
| `deactivate` | boolean | `publish` | `true` deactivates; omit or `false` publishes |
| `item_type` | string | `count_items` | e.g. `domain`; an unknown type returns empty counts |
| `parameters` | object `{ id? }` | `create`, `update`, `soft_delete` | create: `{}` only; update: `id` must equal `args.id`; soft_delete: ignored. Normally omit it |
| `data` | object | `create`, `update` (required), `soft_delete` (optional) | Below |

### `args.data` (write shape, snake_case; §6.1)

| Field | Type | Create | Update | Notes |
|---|---|---|---|---|
| `slug` | string | ! | ! the stored slug | `^fa-[a-z0-9][a-z0-9_-]{0,124}$`; unique across **all** config items, disabled and deleted included; immutable |
| `item_type` | string | ! | ! | Always `functional_area` |
| `cfg_data` | object | ! | ! complete | Replaced wholesale on update: a key left out is removed |
| `name` | string ≤ 255 | default: the slug | absent keeps; `""` fails `REQUIRED` | Copied to the hierarchy at publish |
| `description` | string ≤ 1000 or null | default `null` | absent keeps; `null` clears | |
| `full_path` | string ≤ 500 | default: the slug | absent keeps; blank → 409 `23502` | |
| `enabled` | boolean | default `true` | absent keeps; `null` → 409 `23502` | Re-enable with `true` |
| `area` | string[] | default `[]` | absent keeps; `[]` clears | **Codes** this area item is itself tagged with; each must be published and active (`FA_NOT_PUBLISHED`) |
| `parent_item_id` | string (UUID) | optional | absent keeps | Library parent link, not the area hierarchy. Reads always return `null`, so omit it on update |
| `acl_required` | boolean | `false` only | a change needs `acl.manage` | Not enforced by these operations (§3.4) |
| `id` | string (UUID) | forbidden | optional, = `args.id` | Normally omit |
| `version`, `is_deleted` | — | ignored | ignored | Never send |

### `args.data.cfg_data` (§6.2; exactly these four keys)

| Field | Type | Req. | Rule |
|---|---|---|---|
| `code` | string | ! | `^[a-z0-9][a-z0-9_-]{0,124}$`, exactly the slug without `fa-`; the tool never fills it in; immutable once saved |
| `parents` | array of `{ code !, display_order? }` | | Parent **codes**, no code twice, not its own code. Need not exist at save; must be published and active at publish |
| `display_order` | integer | | Order among top-level areas; −2147483648…2147483647; `1000` at publish when absent |
| `color` | string or null | | `#RRGGBB` |

`parents[].display_order`: integer in the same range, `1000` when absent. Keep it in range: an out-of-range value would publish and then break `list_published` for everyone (§6.2).

### Read shape vs write shape (§6.5)

`get_by_slug`, `get` and `list` return **camelCase** keys; `create`, `update`, `soft_delete` return **snake_case**. To build an update from a read: `cfgData` → `cfg_data`, `fullPath` → `full_path`, `aclRequired` → `acl_required`, `itemType` → `item_type`; copy `slug`, `name`, `description`, `enabled`, `area`; leave out `id`, `version`, `isDeleted`, `depth`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`, `parentItemId` (always `null` in reads).

### Reads

- **`get_by_slug`** `{ slug }` → `data` = one item (read shape), `message` `Config item retrieved successfully`. Disabled and deleted items are returned too. 404 `functional_area with slug "<slug>" not found` → no such area (a create can use the slug, unless another item type holds it).
- **`get`** `{ id }` → `data` = one item. 404 `Config item not found`, or `Config item type mismatch: …` when the id is another type's.
- **`list`** → `data[]` (read shape) + `pagination { page, page_size, total_records }`. Disabled **and deleted** items are included: add `filterModel` `[{"field":"isDeleted","operator":"is","value":false}]` for live ones. Exact-column lookups also go through `filterModel` (for example `{"field":"enabled","operator":"is","value":false}`, `{"field":"createdBy","operator":"equals","value":"00000000-0000-0000-0000-000000000001"}` for migrated areas). A malformed `sortModel`/`filterModel`, an unknown field or operator is **silently ignored**: if the result looks unfiltered, check the JSON.
- **`list_published`** → `data.areas[]`, every published, active area: `slug`, `code`, `name`, `description`, `display_order`, `color`, `parents[]` (active published parents only, `{code, display_order}`), `published_at`, `published_by_identity`. Ordered by `display_order`, `name`, `slug`. Shows published copies, not drafts. Use it for area pickers, the G5 checks and G1 child lookups.
- **`count_items`** `{ item_type }` → `data.item_type`, `data.counts[] { area_code, item_count }`, `data.unclassified_count`. A count includes items tagged with the area **or any active descendant**; areas with zero items are omitted; disabled items are counted, deleted ones not; items tagged only with inactive codes appear nowhere (§10.2).
- **`get_access_grants_by_slug`** `{ slug }` / **`get_access_grants`** `{ id }` (needs `acl.view`) → `data.item { id, item_type, slug, name, area, acl_required, ancestor_areas }`, `direct_grants[]` (grants on this area item), `area_grants[]` (grants on areas this item is itself tagged under), `inherited_grants[]`, `effective { view, execute, edit, publish, delete, manage }` (each `allow`, `deny` or `null`), `can_manage_grants`. Grant rows carry `source_role`, `target_kind` (`config_item` or `functional_area`), `target_slug`, `actions`, `app_slug`, `tenant_id`. **Grants whose target is this area's code** (the ones that reach items tagged with it) are **not** listed here (§10.3, §14.15); say so when the user asks "who has access through this area". 404 `NOT_FOUND` `Configuration item not found` also covers deleted items.

### Writes

- **`create`** ⚠️ (§8.5) → 201, `data` = stored record (write shape), `meta { action: "insert", id, slug, version: 1, item_type }`. Not published; parents not checked yet.
- **`update`** ⚠️ (§8.6) → 200, `meta.action` `update` with the new `version`. **`meta.action` `insert` means the id matched nothing and a new area was created**: report it plainly. The published copy is unchanged until the next publish. Updating restores a deleted item.
- **`soft_delete`** ⚠️ (§8.7) → 200, `data.enabled: false`, `is_deleted: false`, version + 1. The item stays readable and listed; its published copy **stays active** and usable. Send `data` only to change something at the same time (for example `area: []`, G7); a sent `cfg_data` replaces the stored one.
- **`publish`** ⚠️ (§9.1) `{ slug }` → `data { slug, code, pub_id, source_version, parents, display_order, color }`, `message` = `meta.action` = `publish` (first) or `republish`. Copies the current draft; later draft edits need another publish. Requires the item enabled, valid, parents published and active, no cycle.
- **`publish` with `deactivate: true`** ⚠️ → `message` `deactivated`, `meta.action` `deactivate`, `data { slug, code, pub_id }` (`pub_id` `null` if never published). Works on a disabled item. Refused while an active area lists this code as a parent.

**Consequences of deactivation** (§9.1, explain these at the G1 gate):
- the area leaves `list_published` and `count_items` and stops being an accepted `area` value or parent code;
- items still tagged with the code keep it, and **any save or disable of such an item fails with `FA_NOT_PUBLISHED`** until the code is removed from its `area` or the area is republished;
- access grants that target the area stop reaching items through it;
- **data-access decisions do not change**: area-targeted data-access policies keep matching the code a data set carries. Never offer deactivate as a way to cut off access.

### Errors → next action

| Error (where) | Meaning | Next action |
|---|---|---|
| `-32602` Input validation error at `args.…` | Tool refused; nothing sent | Fix the named value; ask if it is the user's |
| 409 `23505` `Slug "<slug>" already exists. Provide _parameters.id …(id=…)` | Slug taken by another functional area, including a disabled or deleted one | Read it (`get_by_slug` or `get` with that id), show it, and offer `update` with `args.id` (G4) or a different slug. Never mention `_parameters` |
| 400 `22023` `Slug "<slug>" already exists with item_type …` | Slug held by another item type | Choose another slug (G3) |
| 400 `INVALID` `Validation failed` / `functional_area item does not validate`; `details[].code` | §6.3 rules: `REQUIRED`, `INVALID_FA_SLUG`, `INVALID`, `INVALID_FA_CODE`, `FA_CODE_MISMATCH`, `IMMUTABLE_FA_CODE`, `INVALID_FA_DISPLAY_ORDER`, `INVALID_FA_COLOR`, `INVALID_FA_PARENT`, `DUPLICATE_FA_PARENT` | Show each `path` + `detail`; fix and re-confirm |
| 400 `22023` `Slug mismatch for id …` | Update/disable sent a different slug | Send the stored slug; renaming is impossible (G3) |
| `IMMUTABLE_FA_CODE` (details on save; 409 on publish with `meta.current`/`meta.proposed`) | The code differs from the stored or published one | Keep the stored code; to rename, retire and recreate (G3, G7) |
| 400 `22023` `… Code: FA_NOT_PUBLISHED` | An `area` code (sent, or stored and kept) is not published and active; the message lists the codes | Remove those codes (`area` without them, or `[]`), or republish the area |
| 400 `FA_PARENT_NOT_PUBLISHED`, `meta.missing_parents` | A parent is not published and active | Publish the parents first (G5) or remove them |
| 400 `FA_CYCLE`, `meta.path` | The parents would close a cycle | Show the path; change the parents |
| 409 `FA_HAS_CHILDREN`, `meta.children` | Deactivate while active areas list this code as a parent | Deactivate the children first, or republish them without this parent (G7) |
| 409 `ITEM_DISABLED` | Publishing a disabled area | Re-enable (`update` with `enabled: true`), then publish |
| 400 `22003` `value "…" is out of range for type integer` | Root `display_order` out of range at publish | Update with an in-range value |
| 403 `ACCESS_DENIED` `functional_area.publish is required` | No platform-scope publish claim | Stop; an admin must grant it |
| 403 `{"error":"Authorization failed. …"}` | Missing the operation's claim (§3.2) | Stop; name the claim (`functional_area.change` for update) |
| 403 `… Code: ACCESS_DENIED` / `ACL_MANAGE_GRANT_REQUIRED`; 400 `ACL_MANAGE_GRANT_REQUIRED` | `acl_required` change without rights, or `true` on create | Leave `acl_required` unchanged |
| 404 `NOT_FOUND` `No functional_area item for the given id/slug not found` | Unknown or deleted slug on publish | Check the slug (not the code) |
| 409 `Config item '<id>' is already deleted` | `soft_delete` on a deleted item | Nothing to disable |
| 409 `23502` | `enabled: null` or blank `full_path` on update | Send a boolean / keep the stored path |
| 500 `Internal server error` on `list_published` | Possibly an out-of-range `parents[].display_order` in a published copy (§6.2) | Report; don't retry in a loop |

## Workflows

### Find or inspect an area (read-only)
1. By slug → `get_by_slug`; by name or part of a slug → `list` with `search` and the `isDeleted` filter; by code → `get_by_slug` with `fa-<code>`.
2. Report name, slug, code, parents, `enabled`, `version`, and whether it is live: look for its code in `list_published`. Flag a migrated area (G2).

### Create an area

**Slug check before create (S1).** Once the slug is chosen, and before `validate_schema` and the create Review card, call `pivotly_check_slug` with `{ "slug": "<slug>" }`. It is a read: no card, no approval. Slugs are unique across every config item type, and a deleted item keeps its slug, so a `get_by_slug` on this type alone is not enough. `taken` → name each holder (item type, name, deleted or not), propose a free slug and check it again; no create card. `unknown` → say which types could not be checked (`not_checked`) and add that as a warning line on the card. `available` → go on. The create can still be refused as a duplicate; then follow the error table.

1. Collect the name, the parents (codes; show which exist in `list_published`), and optional description, order and color. Propose the slug `fa-<lowercase-hyphenated name>` and code = slug without `fa-`.
2. **G3:** ask the slug and code as their own question ("Slug `fa-payroll` and code `payroll` are permanent. Use them?"). Wait.
3. `get_by_slug` with the slug. Found → show it and offer `update` instead (G4); stop here.
4. Build `{ operation: "create", args: { data: { slug, item_type: "functional_area", name, description?, cfg_data: { code, parents?, display_order?, color? } } } }`. Leave out `id`, `version`, `parameters.id`; `acl_required` only `false`.
5. ⚠️ Preview the exact payload; the warning says slug and code are permanent and that saving does not publish → Review card (render, then wait).
6. `create`. On error: report with the table above, propose a fix, back to step 5. Never retry unasked.
7. Report `meta.id`, `version` 1, and that it is not published yet. **Stop.** Offer: Publish an area.

### Update an area
1. **G4:** read the area (`get_by_slug`/`get`/`list`); take `args.id` from the result. **G2:** if `createdBy`/`createdByIdentity` is `00000000-0000-0000-0000-000000000001`, ask for the separate admin confirmation now; no answer → stop.
2. Build `data` from the read (field mapping above) with the user's change applied: the **stored** `slug` and `cfg_data.code`, the **complete** `cfg_data`, `item_type: "functional_area"`.
3. ⚠️ Preview → Review card (render, then wait). Show what changes against the stored version; say the published copy changes only on the next publish.
4. `update` with `args.id` and that `data`. Check `meta.action`: `update` is the expected result; `insert` means a new area was created: report it.
5. Report the new `version`. **Stop.** Offer: Publish an area (if it was published before, its published copy is now behind).

### Publish an area
1. Read the item (`get_by_slug`): it must be enabled (otherwise re-enable first). **G2** admin confirmation if migrated.
2. **G5:** `list_published`. Every `cfgData.parents[].code` must appear there; list missing ones and offer to publish them first (parents before children; each its own gate). Cycle check: walk up from each proposed parent through the published `parents[]`; reaching this area's code means a cycle: stop and show the path.
3. ⚠️ Preview the saved version (`version`, code, name, parents, order, color) and `{ operation: "publish", args: { slug } }`; say whether it is a first publish or a republish → Review card (render, then wait).
4. `publish`. Verify with `list_published` that the code is there with the expected parents; report `message` (`publish`/`republish`) and `source_version`.

### Deactivate an area
1. Read the item; **G2** admin confirmation if migrated.
2. **G1 impact check:** `count_items` for `domain`, `data_view`, `form`, `app`, `app_page`, `report`, `script`, `workflow`, `picklist` (list the types checked; a parent's count includes its descendants' items); `list_published` for active areas whose `parents[]` include this code.
3. Children found → deactivate them first or republish them without this parent (G7); each is its own gate.
4. Show the impact and the consequences of deactivation (above), including that data-access decisions do not change. Require an explicit yes that names the impact.
5. ⚠️ Preview `{ operation: "publish", args: { slug, deactivate: true } }` with the impact in the warning line → Review card (render, then wait).
6. Call it; verify the code is gone from `list_published`. Report `message` `deactivated` (`pub_id` `null` = was never published). Remind: items still tagged fail to save until their tag is removed.

### Disable an area (soft_delete)
1. **G4:** read the item for `args.id`; **G2** admin confirmation if migrated.
2. **G1 impact check** as in Deactivate step 2. Explain that disabling **does not** unpublish: the area stays in `list_published`, stays usable as an `area` value and parent, and can't be republished until re-enabled. To take it out of the hierarchy, deactivate (separate workflow).
3. If the item's own `area` holds a deactivated code, the disable fails with `FA_NOT_PUBLISHED`: include `data: { area: [] }` (G7), shown in the card.
4. ⚠️ Preview `{ operation: "soft_delete", args: { id } }` → Review card (render, then wait).
5. Call it; report `enabled: false`, `is_deleted: false` and the new `version`.

### Retire areas (G7 order)
1. Map the subtree from `list_published` (children of each code). Run the G1 impact check for every code; one confirmation names the whole impact.
2. Deactivate children before parents, one gate each (Deactivate an area).
3. For anything still tagged with a deactivated code, remove the code from its `area` (`area: []` or the list without it) **before** disabling it; for other item types that is done through their own tool (for example `config-item_domain` for a domain), each its own gate.
4. Disable each area (Disable an area). Never describe this as deleting; areas are never deleted.
5. A replacement area (new slug and code) is a normal Create, then Publish.

### Re-enable an area
Update with `enabled: true` (Update an area, full resubmission), then offer Publish an area if it should be live again.

### Counts, hierarchy and access (read-only)
- "What's live / show the tree" → `list_published`; nest by `parents[].code` (an area with several parents appears under each).
- "How many X per area" → `count_items` with that `item_type`.
- "Who has access to fa-x" → `get_access_grants_by_slug`; explain `effective` and that grants targeting the area's code are not in this read.

## User phrasing → call

| User says | Call |
|---|---|
| "show / find the payroll area" | `get_by_slug` `{ slug: "fa-payroll" }`, or `list` `{ search: "payroll" }` |
| "list all areas", "which are disabled" | `list` with `filterModel` on `isDeleted` / `enabled` |
| "which areas are live", "area tree", "areas for a picker" | `list_published` |
| "create a Payroll area under Finance" | Create an area (G3), `parents: [{ "code": "finance" }]` |
| "add workforce as a parent", "rename the area", "change its color" | Update an area (`name` for renames; slug and code never change) |
| "publish / make it live" | Publish an area (G5) |
| "deactivate / unpublish / remove from the hierarchy" | Deactivate an area (G1) |
| "delete / disable / turn off the area" | Disable an area (G1); explain it is not a delete and does not unpublish |
| "retire these areas" | Retire areas (G7) |
| "how many domains per area", "what's tagged payroll" | `count_items` `{ item_type: "domain" }` |
| "who can see fa-payroll", "grants on this area" | `get_access_grants_by_slug` `{ slug: "fa-payroll" }` |
| "block access to payroll data" | Explain deactivation does not change data-access decisions; this tool has no access-policy write |
| "turn it back on" | Re-enable an area |

## Pitfalls

- **Slug vs code.** `get_by_slug`, `publish`, `get_access_grants_by_slug` take `fa-payroll`; `parents[].code`, `area[]`, `count_items` results and `list_published` codes are `payroll`.
- **Update is a full resubmission.** A key left out of `cfg_data` is removed (for example dropping `parents` unparents the area). Always start from a fresh read.
- **Unknown id creates** (§8.6, §14.3): a guessed or stale id makes a new area with only `functional_area.change` checked. Check `meta.action`.
- **Saving checks no parents** (§6.3): a save with a misspelled parent succeeds and only fails at publish with `FA_PARENT_NOT_PUBLISHED`.
- **Disable ≠ deactivate.** Disabled areas stay published and usable; deactivated areas leave the hierarchy but stay readable as items.
- **Deactivation breaks saves of tagged items** (`FA_NOT_PUBLISHED`), including saves that don't touch `area`, because stored codes are re-checked (§14.7).
- **Deactivation does not change data-access decisions** (§14.16). Access grants, in contrast, follow the published, active hierarchy.
- **Reads include deleted items** (`list`, `get_by_slug`, `get`); publish and the grant reads treat them as not found.
- **Mixed key styles:** read results are camelCase (`cfgData`, `fullPath`), write results and `args.data` are snake_case (`cfg_data`, `full_path`); `list` uses `pageSize` in, `page_size` out. Copy each as shown.
- **Silent list fallbacks:** invalid `sortModel`/`filterModel` JSON or unknown fields/operators are ignored without an error (§5.2).
- **`functional_area.change`** is not on the platform's permission-code list; roles built only from that list can't update areas (§14.5).
- **Tool vs doc:** the tool refuses keys outside its schema (`-32602`), where the HTTP layer would drop unknown `data` keys silently (§4.4); the platform's 409 text says `_parameters.id`, which corresponds to `args.id` here.
- **Undocumented in the tool listing:** no `outputSchema` and no annotations; result shapes and side effects in this skill come from the reference doc. Read the result before chaining.
