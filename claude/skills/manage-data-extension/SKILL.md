---
name: manage-data-extension
description: "Find, read, list, create, update and permanently delete Pivotly data extensions (data_extension config items: extra fields stored in one section of a domain record's JSON attribute, a form layout that places them, and client rules that show, hide, require or lock fields) through the Pivotly MCP tool config-item_data-extension, checking every save with validate_schema first and asking for a yes on the exact payload before any write. Use it whenever someone wants extra or custom fields on a Pivotly record or its form, even without saying data extension, e.g. add loyalty fields to the customer record, which data extensions do we have, show me dex-customer-loyalty, add a points_balance field, make override_reason required when the tier is platinum, restrict this extension to one role, delete that extension for good, why did saving fail with Validation failed, INVALID_FIELD_DATA_TYPE, DUPLICATE_LAYOUT_ID."
category: core
---

```skill
category: core
```

# Manage Pivotly data extensions

Drive the MCP tool `config-item_data-extension` to find, read, list, create, update and permanently delete data extensions. `§` numbers cite the internal Data Extension REST reference (revision 2026-12-16). That doc is not shipped; everything needed is in this skill.

## Safety / confirmation policy

Hard rules, in force for every step below:

1. **No write without a yes on the exact payload.** Every `create`, `update` and `delete_permanently` is shown on the Review card first, and runs only after the user approves that card. One yes covers one call with exactly that payload. A requested change means: rebuild, validate again, new card.
2. **Every ⚠️ step renders the Review card with `show_widget`, then waits.** Markdown only when that tool is unavailable or the call fails.
3. **Irreversible calls (`confirm_irreversible`).** The server refuses `delete_permanently` unless `confirm_irreversible: true` sits next to `operation` in the call. Put the flag only on the one `delete_permanently` call the user approved on its card, never on any other call (it is refused where it doesn't apply) and never on a call the user didn't approve. A refusal that names `confirm_irreversible` means nothing was sent: show the card, get the yes, then send the call with the flag.
4. **A save is stored at once, but published processes keep their frozen copy.** Data extensions have no publish step of their own (§1, §9), and every update writes a new `version`. Most readers use the saved item at once; a published process keeps the copy frozen when it was published until it is published again, except for the action-run check (Shared mechanics, "When a save is used"). Say so on the card and in the report; never say that a change is live in every process, and never promise a later review of the save.
5. **One request, one write.** "Create it and then restrict it" is two writes, two cards: finish and report the first, then build the second card from the saved result. Never chain writes on one yes.
6. **Never retry a failed write unasked.** Report the error in plain words, propose a fix, and go back through validation and a new card.
7. **Resolve every unknown before the card.** No `<placeholder>` on a card; ask for missing values first.

## Review card

Every ⚠️ step shows this card and waits for the reply. Never call the tool before it.

**Render procedure (required, in this order):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]` (silently).
3. Call `show_widget` with the HTML card below and a specific `title` such as `review_create_dex_customer_loyalty`.
4. End the turn. Don't restate the card in prose (one short line at most). Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback. Never put `<details>` or HTML in the fallback.

**Plain words** (visible summary and All settings only; Markdown preview and JSON keep exact names)
| Source value | Say |
|---|---|
| `data_type: text` | Text |
| `data_type: integer` / `numeric` | Number |
| `data_type: boolean` | Yes/No |
| `data_type: date` | Date |
| `data_type: timestamptz` | Date & time |
| `data_type: uuid` | `uuid` (shown as is) |
| `required: true` | required |
| `visible: false` | hidden |
| `enabled: false` (on a field) | locked |
| `picklist.slug` | picklist `<slug>` |
| `default_value` | default `<value>` |
| `acl_required: true` | Restricted |
| `area` | Functional areas: `<codes>` |
| layout entity `layout:divider` / `layout:spacer` | divider / spacer |
| client rule | "When `<condition>` → `<field>` shown / required / locked" |

**Icon:** data extension → `ti-puzzle` (Tabler outline, never `-filled`).

**Summary column headers:** create or a definition change → "Field" | "Type · options" (one row per `fields[]` entry: label, then plain type and flags); setting-only update or restrict → "Setting" | "Value"; delete → "Setting" | "Value" (name, slug, target, version, areas).

**Subtitle** (`{what happens} · {description}`): "New data extension · on `<target_domain>`.`<target_attribute>`.`<section_key>`", "Update · version `<n>` → `<n+1>`", "Restrict access · `<role>` manages it", "Delete permanently · `<slug>`".

**Settings line:** create → "In use as soon as it saves · no publish step of its own"; update → "Saved at once · published processes keep their current copy until each is published again"; restrict → "Access changes as soon as it saves"; then notable settings ("2 client rules · 1 section"). Delete has no settings line.

**Warning line:** update with `cfg_data` → "Replaces the whole definition", and when it changes `target_attribute`, `section_key` or `fields`, add "Action runs check the saved version at once, even in published processes: a newly required field can block actions"; restrict → "Only roles with grants can see or change it afterwards; you may lose access"; delete → "Permanent: removes the data extension and its item-level access grants; no restore; nothing checks what uses it. Published processes keep their copy until published again, and that publish fails while their rule sets still name this slug". Add the S1 `unknown` warning when it applies.

**HTML card** (the `widget_code` for `show_widget`; theme colors only through CSS variables, font weights 400/500 only; one header pair, then one summary row pair per field). Keep the `<style>` block and the closing `<script>` exactly as written; fill only the `{…}` parts:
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
    <i class="ti ti-puzzle" style="font-size:20px;margin-top:2px;color:var(--text-secondary)" aria-hidden="true"></i>
    <div>
      <p style="margin:0;font-weight:500">{Target display name}</p>
      <p style="margin:0;font-size:13px;color:var(--text-secondary)">{What happens} · {description}</p>
    </div>
  </div>
  <div style="border-top:0.5px solid var(--border);margin:14px 0 12px"></div>
  <div style="display:grid;grid-template-columns:1fr 1fr;row-gap:8px;font-size:13px">
    <span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">{Column 1 header, e.g. Field}</span><span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">{Column 2 header, e.g. Type · options}</span>
    <span style="color:var(--text-secondary)">{Field label}</span><span style="font-weight:500">{Plain type} · {flags}</span>
  </div>
  <p style="font-size:13px;color:var(--text-secondary);margin:14px 0 0">{notable settings, joined with ·}</p>
  {only if permanent / irreversible / affects existing data:}
  <p style="font-size:13px;color:var(--text-warning);margin:6px 0 0">{warning, one line}</p>
  <div style="display:flex;gap:8px;margin-top:14px">
    <button onclick="sendPrompt('Yes, {operation} {target}')">{Verb} data extension ↗</button>
    <button onclick="sendPrompt('I want to change something in {target}')">Request changes ↗</button>
  </div>
</div>
<details class="rc-panel"><summary>All settings</summary>
  {repeat per group: Identity (slug, name, description, full path, enabled), Target (target_domain, target_attribute, section_key), Layout, Client rules, Access (areas, restricted, grant):}
  <p class="rc-group">{Group}</p>
  <div class="rc-kv"><span class="k">{Label}</span><span>{plain value, or <code>exact_id</code>}</span>{…one label/value pair per setting}</div>
</details>
<details class="rc-panel"><summary>Markdown preview</summary>
  {one table per list: fields (attribute, data_type, label, control, required, visible, enabled, default_value, picklist), layout entities (section id, id, type, attribute), client rules (slug, logic, conditions, output):}
  <table class="rc-md"><thead><tr><th>{exact key}</th>{…}</tr></thead><tbody><tr><td><code>{exact value}</code></td>{… "—" when unset}</tr></tbody></table>
  {then the remaining scalar keys:}
  <table class="rc-md"><thead><tr><th>data key</th><th>value</th></tr></thead><tbody><tr><td><code>{exact.key.path}</code></td><td><code>{exact value}</code></td></tr></tbody></table>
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
Proceed buttons: "Create data extension ↗", "Update data extension ↗", "Restrict data extension ↗", "Delete permanently ↗".

**Markdown fallback (only when the render procedure can't run):**
> **{Target display name}**
> {What happens} · {description}
>
> | Field | Type · options |
> |---|---|
> | {Field label} | **{Plain type} · {flags}** |
>
> {notable settings, joined with ·} · {warning, if any}
>
> Reply **yes** to {verb} the data extension, or **show settings** / **show markdown** / **show JSON** to see more.

On request: settings as a two-column Markdown table (Setting | Value), markdown as Markdown tables with exact names in backticks, JSON in a fenced `json` block.

## Mental model

- A **data extension** is a config item of type `data_extension` (§1). It declares extra **fields** that live inside one section of a JSON attribute of a domain record, a **form layout** that places them, and optional **client rules** that show, hide, require or lock fields while a user fills the form.
- A field's value lives in the record at `<target_attribute>.<section_key>.<attribute>`, e.g. `extensions.loyalty.loyalty_tier` (§1).
- Stored as an outer record (`slug`, `name`, `description`, `full_path`, `enabled`, `area`, `acl_required`, `id`, `version`) plus the definition `cfg_data` (§6.1–§6.2).
- Identity: `id` (UUID) for `get`, `update`, `delete_permanently`; `slug` for `get_by_slug`. The slug never changes (§8.6).
- Lifecycle: save (create / update) → stored at once. No draft, and no publish of its own. Most readers use the saved item at once; a published process uses the copy frozen at its last publish (§1, §9; Shared mechanics, "When a save is used"). Delete is permanent: the item and its item-level access grants go; no restore (§8.7).

## Prerequisites

- The Pivotly MCP server is connected and the user is signed in. The tenant comes from the MCP connection; request headers are not tool inputs.
- Permissions (§3.3): list/read need View on the item; create needs the role permission `data_extension.create`; update needs View and Edit; delete needs View and Delete. Changing `acl_required` needs `acl.manage` or a Manage grant (on a restricted item, a Manage grant or `acl.override`). Restricted functional areas need manage rights to add or leave.
- Values only the user knows: the target domain and JSON attribute, the section key, field names and types, functional-area codes (must be published), and a role id (UUID) for restricting. This skill has no tool to look up domains, areas or roles; ask for them. Saving does not check that `target_domain`, `target_attribute` or a picklist exist (§14 Q2).

## Tool `config-item_data-extension`

Call shape: `{ "operation": "<op>", "validate_schema_as"?: "create" | "update", "args": { … }, "confirm_irreversible"?: true }`. `args` omitted = `{}`. Results are the raw API response envelope (Shared mechanics). Annotations: destructive, not idempotent, so treat every non-read as a write.

| Operation | Purpose | Side effects | REST |
|---|---|---|---|
| `filter` | List by exact column equality | Read | §8.1 |
| `get_by_slug` | Read one by slug, with your rights on it | Read | §8.2 |
| `get` | Read one by id, with your rights on it | Read | §8.3 |
| `list` | Paged list with search, sort and grid filters | Read | §8.4 |
| `create` | Create a data extension | ⚠️ Write, saved at once | §8.5 |
| `update` | Change an existing one (new `version`) | ⚠️ Write, saved at once | §8.6 |
| `delete_permanently` | Delete for good; frozen copies in published processes stay | ⚠️⚠️ Irreversible; needs `confirm_irreversible: true` | §8.7 |
| `validate_schema` | Run `create` / `update` input checks, write nothing | Read | (tool only) |

The tool refuses keys it doesn't list, in `args` and in `args.data` (`additionalProperties: false`), even where the REST layer would drop them. Send only the keys below.

### `filter` (read)

Exact-equality list (§8.1). Locked rows only with `include_locked`.

| Arg | Type | Req | Default | Notes |
|---|---|---|---|---|
| `itemType` | string | ! | — | Exactly `"data_extension"`. |
| `id` | string | ? | — | UUID. |
| `slug`, `name`, `description`, `fullPath` | string | ? | — | Exact, case-sensitive. |
| `version`, `depth` | number | ? | — | |
| `enabled`, `isDeleted` | boolean or text | ? | — | Text, in any letter case: `true`, `1`, `false`, `0`, `yes`, `no`, `on`, `off`, `t`, `f`, `y`, `n`. `isDeleted` is always `false`. |
| `createdBy`, `modifiedBy` | string | ? | — | UUID. |
| `parentItemId` | string | ? | — | Unreliable (§14 Q1). |
| `page` | integer | ? | `1` | **1-based**, at least `1`. |
| `limit` | integer | ? | `25` | `0`–`100`; `0` returns `[]`. |
| `include_locked` | boolean or word | ? | `false` | §5.3. |

Output: `data` = array of read-model rows (camelCase, §6.1), no `pagination`, order not defined. No match → `[]`.
Errors: `400` on bad paging → fix and retry; `500` `Failed to fetch config items by columns` → a filter value the store can't compare; fix the value.
Example: `{ "operation": "filter", "args": { "itemType": "data_extension", "slug": "dex-customer-loyalty" } }`

### `get_by_slug` (read)

| Arg | Type | Req | Notes |
|---|---|---|---|
| `slug` | string | ! | Exact, case-sensitive; no surrounding spaces. |

Output: `data` = read-model row plus `published_area` (always `null`) and `access` `{ acl_required, can_view, can_edit, can_execute, can_publish, can_delete, can_manage }` (§8.2). Use `data.id` for `update` and `delete_permanently`; check `access.can_edit` / `access.can_delete` before offering those.
Errors: `404` `NOT_FOUND` → no such data extension, or you can't view it (also a slug of another type); `403` `ACCESS_DENIED` → restricted; `meta.restricted_by` lists the area or item and its `managing_roles`, `meta.can_override_access` says whether an override would open it. Tell the user who manages it.
Example: `{ "operation": "get_by_slug", "args": { "slug": "dex-customer-loyalty" } }`

### `get` (read)

| Arg | Type | Req | Notes |
|---|---|---|---|
| `id` | string | ! | UUID; a non-UUID fails with `500`. |

Output: as `get_by_slug` (§8.3). Errors: as `get_by_slug`, plus `404` `Config item type mismatch: expected data_extension, got <item_type> not found` → the id is another type's; stop.
Example: `{ "operation": "get", "args": { "id": "3f2b8c1e-7d4a-4e2b-9a61-5c0d2e8f4b17" } }`

### `list` (read)

| Arg | Type | Req | Default | Notes |
|---|---|---|---|---|
| `fetchType` | `list` \| `paginated` | ? | `paginated` | `list` returns every match; `page`/`pageSize` not sent. |
| `page` | integer | ? | `0` | **0-based**. |
| `pageSize` | integer | ? | `25` | `1`–`100`. |
| `slugContains` | string | ? | — | Case-insensitive; `%` and `_` are wildcards. |
| `search` | string | ? | — | Name **or** slug contains (case-insensitive). |
| `area` | string | ? | — | One functional-area code. |
| `unclassified` | boolean or word | ? | — | `true`: only items with no area. |
| `include_locked` | boolean or word | ? | `false` | §5.3. |
| `sortModel` | array | ? | `createdAt` desc | `[{ "field", "sort": "asc" \| "desc" }]`. Structured; the tool JSON-encodes it. |
| `filterModel` | array or object | ? | — | Structured grid filter (Shared mechanics). The tool JSON-encodes it. |

Words for `unclassified` / `include_locked`, in any letter case: `true`, `1`, `yes`, `on`, `y`, `enabled`, `false`, `0`, `no`, `off`, `n`, `disabled`.
Output: `data` = array of read-model rows; `pagination` `{ page, page_size, total_records }` (`page`/`page_size` `null` with `fetchType: "list"`). A page past the end → `[]`.
Errors: `400` on paging values → fix; `500` `Failed to fetch config items` → usually a filter value of the wrong type for its field.
Example: `{ "operation": "list", "args": { "search": "loyalty", "pageSize": 50, "sortModel": [ { "field": "name", "sort": "asc" } ] } }`

### `create` ⚠️ (write, saved at once)

**Slug check before create (S1).** Once the slug is chosen, and before `validate_schema` and the create Review card, call `pivotly_check_slug` with `{ "slug": "<slug>" }`. It is a read: no card, no approval. Slugs are unique across every config item type, and a deleted item keeps its slug, so a `get_by_slug` on this type alone is not enough. `taken` → name each holder (item type, name, deleted or not), propose a free slug and check it again; no create card. `unknown` → say which types could not be checked (`not_checked`) and add that as a warning line on the card. `available` → go on. The create can still be refused as a duplicate; then follow the error table.

`args`: `{ "data": { … }, "parameters"?: {} }`. Never send `data.id` or `parameters.id`.

| `data` key | Type | Req | Default | Notes (§6.1, §8.5) |
|---|---|---|---|---|
| `slug` | string | ! | — | `^[a-z][a-z0-9_-]{0,127}$`, not starting `sys_` (any case), unique across all config items. Stored as sent. |
| `item_type` | string | ! | — | Exactly `"data_extension"`. |
| `cfg_data` | object | ! | — | The definition (Shared mechanics, "Authoring `cfg_data`"). |
| `name` | string | ? | slug | ≤ 255; `""` = the slug. |
| `description` | string \| null | ? | `null` | ≤ 1000. |
| `full_path` | string | ? | slug | ≤ 500; `""` = the slug. |
| `enabled` | boolean \| null | ? | `true` | `null` = `true`. |
| `parent_item_id` | string | ? | — | UUID; don't rely on it (§14 Q1). |
| `area` | string[] | ? | `[]` | Published functional-area codes. |
| `acl_required` | boolean | ? | `false` | `true` is refused: create first, then restrict with `update`. |
| `acl_grant` | object | ? | — | Checked, then ignored (not sent) on create. Leave it out. |
| `version` | integer | ? | — | Ignored, never sent. Leave it out. |

Output (`201`): `data` = stored row, write model (snake_case); `meta` `{ action: "insert", id, slug, version: 1, item_type }`. Report `meta.id`, slug and version.
**When it is used (§8.5):** at once by everything that reads the saved item. If the slug belonged to a deleted data extension, a published process that still holds that frozen copy keeps using it until it is published again; its action-run check reads the new item.

Errors → next action:
| Code / status | Meaning | Next |
|---|---|---|
| `INVALID` 400 `Validation failed` | Definition broken; `details[]` has `path`, `code`, `remediation` | Fix per Shared mechanics, "Validation `details`"; re-validate; new card |
| `22023` 400 | Slug used by another config item type | New slug → S1 check → new card |
| `23505` 409 | A data extension already has this slug | Offer to update that one (id is in the message) or pick another slug |
| `FA_NOT_PUBLISHED` 400 | An `area` code isn't a published functional area | Ask for a valid code |
| `ACL_MANAGE_GRANT_REQUIRED` 400 | `acl_required: true` on create | Drop it; restrict afterwards |
| `ACCESS_DENIED` 403 | No `data_extension.create`, or a restricted area you don't manage | Stop; tell the user which permission is missing |

Example (after S1, validation and a yes):
```json
{ "operation": "create", "args": { "data": {
  "slug": "dex-customer-loyalty", "item_type": "data_extension", "name": "Customer loyalty fields", "area": ["sales"],
  "cfg_data": { "target_domain": "customer", "target_attribute": "extensions", "section_key": "loyalty", "layout_schema_version": "2.0",
    "fields": [ { "attribute": "loyalty_tier", "label": "Loyalty tier", "data_type": "text", "control": "select" } ],
    "layout": { "layout_type": "form", "sections": [ { "id": "sec-loyalty", "name": "Loyalty", "fields": [ { "id": "le-tier", "type": "field", "attribute": "loyalty_tier" } ] } ] } } } } }
```

### `update` ⚠️ (write, saved at once)

`args`: `{ "id": "<uuid>", "data": { … }, "parameters"?: { "id"? } }`. Changes what you send; absent keys keep their stored value (§8.6).

| `data` key | Type | Req | Notes |
|---|---|---|---|
| `slug` | string | ! | The **current** stored slug; it can't change. |
| `item_type` | string | ! | `"data_extension"`. |
| `cfg_data` | object | ? | Replaces the **whole** definition; no merge inside it. Not `null`. |
| `name` | string | ? | ≤ 255; trimmed; must not be blank. |
| `description` | string \| null | ? | Blank or `null` stores `null`. |
| `full_path` | string | ? | ≤ 500; trimmed; must not be blank (`23502`). |
| `enabled` | boolean | ? | Not `null` (`23502`). |
| `area` | string[] | ? | Replaces the areas; `[]` clears. Published codes only. |
| `acl_required` | boolean | ? | `true` restricts, `false` lifts. Needs manage rights. |
| `acl_grant` | object | ? | Used only when this call turns `acl_required` from `false` to `true`: `{ role_id (UUID of a live platform role), manage: "allow", view?, execute?, edit?, publish?, delete?: "allow" \| "deny" \| null }`. |
| `parent_item_id` | string | ? | UUID; unreliable (§14 Q1). |
| `id` | string | ? | If sent, equals `args.id` exactly (same letter case). |
| `version` | integer | ? | Ignored, never sent. Leave it out. |

**When it is used (§8.6):** at once by everything that reads the saved item. A published process keeps its frozen copy, `enabled` included, until it is published again; its action-run check reads the saved item at once.
**Turning it off (`enabled: false`):** where the saved item is read, its section comes back inactive and hidden. The action-run check and record validation don't look at `enabled`, so a required data extension is still checked while it is off (§1).
**ACL-only update:** `data` with only `slug`, `item_type`, a changed `acl_required` and optionally `acl_grant` needs manage rights, not View/Edit. Any other key makes it a normal update (§3.3).
**Restricting:** send `acl_grant` with a role that gets `manage: "allow"`, unless some live role already manages the item; afterwards at least one role must manage it (§8.6).

Output (`200`): `data` = stored row, write model, `version` +1; `meta` `{ action: "update", id, slug, version, item_type }`. **Access lost:** when the call sent `acl_required`, `acl_grant` or `area` and you can no longer view the item, `data` is only `{ id, slug, version }`, `meta.access_lost: true`, `message` `Saved. You no longer have access to this item.` The save worked; say so.
If `meta.action` is `"insert"`, the id was unknown and the call **created** a data extension (§8.6). Tell the user at once.

Errors → next action:
| Code / status | Meaning | Next |
|---|---|---|
| `INVALID` 400 | Resulting item fails definition rules (incl. blank `name`, `REQUIRED` at `$.name`) | Fix; re-validate; new card |
| `22023` 400 | Slug differs from the stored one, or the id is another type's | Re-read with `get`; use its slug; stop if wrong type |
| `FA_NOT_PUBLISHED` 400 | Area code not published | Ask for a valid code |
| `ACL_GRANT_INVALID` 400 | `role_id` not a live platform role, or `manage` not `allow` | Ask for the right role id |
| `ACL_MANAGE_GRANT_REQUIRED` 400 | Restricting would leave no manager | Add `acl_grant` with `manage: "allow"` |
| `ACCESS_DENIED` 403 | No Edit, no manage rights, or a restricted area | Stop; explain from the message (it names the missing right) |
| `NOT_FOUND` 404 | Can't view the item | Stop |
| `CFG_ITEM_LOCKED` 409 | Item came in through a configuration transport and is locked | Stop; it must change at its source or the lock be overridden |
| `23502` 409 | `enabled` `null` or `full_path` blank | Fix the value |

Example: `{ "operation": "update", "args": { "id": "3f2b8c1e-7d4a-4e2b-9a61-5c0d2e8f4b17", "data": { "slug": "dex-customer-loyalty", "item_type": "data_extension", "name": "Customer loyalty" } } }`

### `delete_permanently` ⚠️⚠️ (irreversible)

| Arg | Type | Req | Notes |
|---|---|---|---|
| `id` | string | ! | UUID of the data extension. |
| `parameters`, `data` | object | ? | Type-checked, never sent. Leave them out. |
| `confirm_irreversible` (top level) | boolean | ! | `true`, only on the call the user approved on its card. |

The path type isn't checked: an id of another config item type deletes **that** item if its permission allows (§8.7). Always `get` the id first and confirm `itemType` is `data_extension`. Nothing checks whether anything uses the extension.
**What stays behind (§8.7):** a published process that holds a frozen copy keeps using it until it is published again, and that publish fails while the process's rule sets still name the deleted slug. Its action-run check passes once the item is gone. Every other reader stops finding the data extension at once.
Output (`200`): `data` `{ id, item_type, slug, version }`, `message` `delete`, `meta.cleaned` = counts of access records removed.
Errors: `404` `NOT_FOUND` → already gone or not viewable; `403` `ACCESS_DENIED` → no View or Delete right; `409` `CFG_ITEM_LOCKED` → locked by a configuration transport, the lock must be overridden first; a refusal naming `confirm_irreversible` → nothing was sent (policy rule 3).
Example: `{ "operation": "delete_permanently", "args": { "id": "3f2b8c1e-7d4a-4e2b-9a61-5c0d2e8f4b17" }, "confirm_irreversible": true }`

### `validate_schema` (read, writes nothing)

Runs exactly the input checks of `create` or `update` on the `args` that operation would be sent, and writes nothing. Needs no confirmation and crosses no stage.

| Input | Type | Req | Notes |
|---|---|---|---|
| `validate_schema_as` | `"create"` \| `"update"` | ! | The operation whose checks to run. Not allowed with any other operation. |
| `args` | object | ! | Exactly the args that operation will be sent. |

Leave `confirm_irreversible` out. Outcomes: **passed** (the result text starts with `validation: passed`; it may list `not_checked`) or **rejected** (an error listing each issue with its path, e.g. `operation "create": args.data.slug: …`).
**Only if the live tool lists it:** check the tool's `operation` enum as the client shows it now. If `validate_schema` is missing, or a call is rejected because `operation` doesn't accept it, skip every validation step for the rest of the conversation and go straight to the card; never report that as a payload problem.
A pass is not the save: uniqueness, functional areas, permissions, locks and possibly the §6 definition rules are checked only when the write runs. The tool says it refuses the old keys and a field `visible` / `required` / `enabled` that can't be read as true or false; which other §6 rules `validate_schema` covers is not documented, so check the authoring rules yourself too.
Example: `{ "operation": "validate_schema", "validate_schema_as": "create", "args": { "data": { "slug": "dex-customer-loyalty", "item_type": "data_extension", "cfg_data": { … } } } }`

## Shared mechanics

**Envelope (§4).** Success: `{ data, meta, status, error: false, message? , pagination? }`. Error: `{ data: null, meta, status, error: true, message, details?, error_code? }`. Branch on `status` and `error_code`, never on `message`. Every `404` message ends with `not found`, so some read oddly.

**Name styles are mixed; copy each as shown.** Tool args for `filter`/`list` are camelCase (`itemType`, `fullPath`, `pageSize`, `slugContains`, `fetchType`, `sortModel`, `filterModel`, `createdBy`) except `include_locked`. Write inputs in `data` are snake_case (`item_type`, `cfg_data`, `full_path`, `acl_required`). Read results are camelCase (`itemType`, `cfgData`, `fullPath`, `aclRequired`, `createdAt`), write results snake_case (`item_type`, `cfg_data`, `full_path`). Keys inside `cfg_data` are snake_case both ways. To update from a read, send `cfgData` back as `cfg_data`.

**Grid filter (`list`, §5.2).** `filterModel` = `{ items?: [{ field, operator, value? }], logicOperator?: "and" | "or", quickFilterValues?: string[], quickFilterLogicOperator?: "and" | "or" }` or a bare array of items. `field` and `sortModel[].field`: `id`, `itemType`, `isDeleted`, `version`, `enabled`, `parentItemId`, `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `modifiedAt`, `createdBy`, `modifiedBy`, `createdByIdentity`, `modifiedByIdentity`, `deletedAt`, `area`, `aclRequired`. Operators: `equals`, `is`, `=`, `doesNotEqual`, `not`, `!=`, `>`, `>=`, `<`, `<=`, `after`, `onOrAfter`, `before`, `onOrBefore`, `contains`, `doesNotContain`, `startsWith`, `endsWith` (text values only), `isEmpty`, `isNotEmpty` (no value), `isAnyOf` (non-empty array). A `null` or absent `value` drops the item (except the two empty checks). Quick filters match `name`, `slug`, `description` or `fullPath`.

**Locked rows (§5.3).** With `include_locked`, restricted items you can't view come back as `{ id, slug, name, item_type, area, access: { can_view: false } }`. They match only name, slug and area filters.

**When a save is used (§1, §8.5–§8.7, §9).** It depends on what reads the data extension:
- **A published process** uses the copy of the whole item frozen when the process was published. An update, a disable or a delete reaches it only when the process is published again.
- **The action-run check is the exception.** When an action is run, Pivotly checks that a required data extension's required fields are filled, and refuses the run with `dex_gates_not_met` if they aren't. It always reads the current saved item, even in a published process, so a change to `target_attribute`, `section_key` or `fields` counts at once: a newly required field can block actions right after the save. It ignores `enabled`, and passes once the item is deleted.
- **Everything else** uses the current saved item at once: a form resolved outside a process, or a process whose publication doesn't hold this data extension.
- **Publishing the process again** is the `manage-process` skill's job, with its own confirmation. This tool can't list which processes use a data extension: say so, ask the user which ones do, and never guess.

**Authoring `cfg_data` (§6.2–§6.12).** Build it against these rules before validating. Values are compared exactly (letter case and spaces count); a key that must not be sent fails even when it is `null`. When editing a stored definition, send every value you didn't change exactly as you read it, even one you would write differently:
- Root: `target_domain`, `target_attribute`, `section_key` non-blank; `layout_schema_version` exactly the string `"2.0"`; `fields` an array (may be empty); `layout` an object; `client_rules` an array if present (not `null`; leave it out instead); `slug`, when not `null` or `""`, = the outer slug. Never send `attribute`, `schema`, `ui_schema` at the root, or `_runtime` (reserved; drop it when copying a stored definition). `_preview_state` and other unknown keys are stored as sent.
- `fields[i]`: `attribute` matching `^[a-z][a-z0-9_]*$`, unique regardless of case (keep it ≤ 63 chars); `data_type` one of `text`, `integer`, `uuid`, `boolean`, `numeric`, `date`, `timestamptz`. Optional `label` (default = `attribute`), `control` (e.g. `text`, `number`, `date`, `select`, `lookup`, `textarea`, `toggle`), `visible` (`true`), `required` (`false`), `enabled` (`true`; `false` = locked), each sent as JSON `true` or `false` (see "Field flags"), `default_value` (string or `null`), `picklist` `{ slug?, record_label_attribute?, parameters?: [{ name: "p_…", value: "<string>" }] }` (a `slug` of `null` or `""` counts as not set; leave out `record_label_attribute` and `parameters` rather than sending `null`; a parameter's `value` must be a JSON string, `""` allowed). Old keys `name`, `type`, `read_only`, `target_attribute`, `picklist_slug`, `picklist_parameters`, `picklist_source_type` are refused.
- **Field flags (§6.3).** A field's `visible`, `required` and `enabled` must be readable as true or false; the tool refuses any other value (`""`, `2`, `"maybe"`, an array, an object). Send JSON `true` / `false`, or leave the key out for the default. A stored definition that already has an unreadable flag can't be sent back as it is: show the user that flag and ask which value it should have.
- `layout`: `layout_type` `"form"`; `sections` array; optional `default_columns`. Each section: `id` (non-empty), `fields` array of entities, optional `name`, `title`, `cols`; never `items`. Each entity: `id` (non-empty), `type` `field` | `layout:divider` | `layout:spacer`, `attribute` (required for `field`, should name a declared field; checked without its surrounding spaces but stored with them, so send none), optional `label`, `control`, `col`, `row`, `col_span`, `row_span`; never `kind`. Every section and entity `id` is unique across the layout (case-sensitive).
- `client_rules[r]`: `slug`, `logic` `all` | `any` | `expression` (`null` or `""` counts as not set, and nothing fills in a default), `expression` (non-empty when `logic` is `expression`, otherwise not checked), `conditions[]` `{ id: "c1"… (^c[0-9]+$), attribute, op, value }`, `output[]` `{ target_type: "field", target_id: <field attribute>, visible?, required?, enabled? }` (send these as JSON booleans; here they aren't checked). Ops: `eq`, `neq`, `ne`, `gt`, `gte`, `lt`, `lte`, `in`, `not_in`, `is_null`, `is_not_null`, `contains`, `starts_with`, `exists`, `not_exists`. A `value` (not `null`, not `""`; `false` and `0` are fine) is required for `eq`, `neq`, `ne`, `gt`, `gte`, `lt`, `lte`, `contains`, `starts_with`; an array for `in` / `not_in`; none for the others. Outputs can't set `picklist`, `picklist_slug`, `picklist_parameters` or `read_only`.
- Saving accepts a definition without these, but send them (§14 Q4): a rule's `slug`, `logic`, `conditions`, `output`; an output's `target_type` and `target_id`; a picklist binding's `slug`; a section's `name`; layout numbers (`col`, `row`, `col_span`, `row_span`, `cols`, `default_columns`) at `1` or more; picklist parameter names 3–63 chars.
- Authoring defaults this skill chooses (not platform rules): when the user gives no layout, one section `{ "id": "sec-<section_key>", "name": "<Section label>", "fields": [...] }` with one `field` entity per field, ids `le-<attribute>`; slugs proposed in the doc's `dex-<name>` style.

**Validation `details` (§11.3).** On `INVALID`, each entry has `path` (e.g. `$.cfg_data.fields[2].data_type`), `code`, `detail` (for people; don't match on it), `severity` `error`, `remediation` `none` | `rename_and_retry`, and sometimes `current` (left out when the value found is missing or `null`) / `proposed`. All errors come at once. Common fixes: `LEGACY_FIELD_NAME` → `name` to `attribute`; `LEGACY_FIELD_TYPE` → `type` to `data_type`; `LEGACY_READ_ONLY` → `enabled: false`; `LEGACY_FLAT_PICKLIST_TRIO` → a `picklist` object; `LEGACY_ITEMS_ARRAY` → `fields`; `LEGACY_KIND_DISCRIMINATOR` → `type`; `SLUG_DENORM_MATCH` → set `cfg_data.slug` to `proposed` or drop it; `DUPLICATE_LAYOUT_ID` / `DUPLICATE_FIELD_ATTRIBUTE` → rename (`current` shows the value); `INVALID_LAYOUT_SCHEMA_VERSION` → the string `"2.0"`; `VALUE` / `RESERVED_PREFIX_SYS` on `$.slug` → a new slug (asks the user). Warnings (`UNKNOWN_LAYOUT_FIELD_ATTRIBUTE`, `CLIENT_RULE_TARGETS_REAL_FIELD`) are never returned and don't block.

**Troubleshooting: the section is missing from a form (§1, §6.3).** The data extension comes back inactive and hidden, with `resolution_status` `unresolved`, when the item or frozen copy being read is disabled, when the item is gone, or when one field's `visible`, `required` or `enabled` can't be read as true or false. One such value breaks the whole data extension, not only its field. The save itself accepts it, so an extension saved outside this tool can have one. `get` the item and check `enabled` and every field's flags. Fix it with the Update workflow, then have each published process that uses it published again. A `required` that can't be read also makes every action run fail with an error where the process selects the data extension as active for the record. A section also stays hidden when the process didn't select the data extension for that record; this tool can't show that.

## Workflows

### Find and read
1. Known slug → `get_by_slug`. Known id → `get`. Words only → `list` with `search` (or `slugContains`, `area`, `filterModel`). Exact column match → `filter` with `itemType: "data_extension"`.
2. Several matches → show name, slug, target (`cfgData.target_domain`.`target_attribute`.`section_key`), version and ask which.
3. Explain the definition in plain words: target, each field (label, type, flags), layout sections, client rules ("When tier is platinum → override reason shown and required").

### Create a data extension
1. Gather: target domain, JSON attribute, section key, fields (attribute, type, label, flags, picklist), layout wishes, client rules, name, description, areas. Ask for what's missing.
2. Choose the slug with the user (propose `dex-<name>`); check it locally against `^[a-z][a-z0-9_-]{0,127}$` and no `sys_` prefix.
3. **Slug check before create (S1):** `pivotly_check_slug` `{ "slug": "<slug>" }`. `taken` → name the holders, propose another, repeat; `unknown` → note for the card's warning line; `available` → go on.
4. Build `args.data` with `item_type: "data_extension"` and a complete `cfg_data` (Shared mechanics). No `acl_required: true`, no `id`.
5. Validate, only if the live tool lists `validate_schema` (otherwise go to step 6): `validate_schema` with `validate_schema_as: "create"` and the exact `create` args. Rejected → fix mechanical issues yourself (a missing `layout_schema_version`, an old key name, your own type mistake); a fix that changes a value the user gave or what they asked for (their slug, a field's type, dropping a field): show it and ask first; values you can't know: ask. Validate again; after 3 rounds, stop and report. Passed → step 6.
6. ⚠️ Preview the same payload → Review card (render, then wait). The user requests a change → back to step 5 (step 3 if the slug changed).
7. Call `create` with exactly that payload. On error: report, propose a fix, back to step 5. Never retry unasked.
8. Report from the response: name, slug, `meta.id`, version `1`, saved and in use at once by everything that reads the saved item (it has no publish step of its own). Offer next steps (restrict it, add rules); each is its own workflow and card.

### Update a data extension
1. Resolve the id (`get_by_slug` or `list`). Then `get` it right before building the change: updates don't compare versions, so the last write wins, and an unknown id would **create** a new item (§8.6). Check `access.can_edit`.
2. Build `args`: `id`, `data.slug` = the stored slug, `data.item_type: "data_extension"`, and only the keys that change. A definition change sends the whole `cfg_data`: start from the stored `cfgData`, drop `_runtime`, apply the change, and send every value you didn't change exactly as you read it. Leave out `version`.
3. Validate, only if the live tool lists `validate_schema` (otherwise go to step 4): `validate_schema` with `validate_schema_as: "update"` and the exact `update` args. Rejected → fix mechanical issues yourself; a fix that changes a value the user gave or what they asked for: show it and ask first; values you can't know: ask. Validate again; after 3 rounds, stop and report. Passed → step 4.
4. ⚠️ Preview the same payload → Review card (render, then wait), showing what changes (before → after) and the new version number. The user requests a change → back to step 3.
5. Call `update` with exactly that payload. On error: report, propose a fix, back to step 3. Never retry unasked.
6. Report `meta.version`: saved, and used at once except in published processes. Tell the user to publish again each published process that uses this data extension (the `manage-process` skill does that, with its own confirmation), and that this tool can't list which ones do. If `target_attribute`, `section_key` or `fields` changed, add that action runs already check the saved version, so a newly required field can block actions now. If `meta.action` is `"insert"`, say a new item was created. If `meta.access_lost` is `true`, say the save worked but the user can no longer see the item.

### Restrict or unrestrict access
1. `get` the item. Ask for the role id (UUID) that will manage it and which actions it gets (`view`, `edit`, `delete`, …); `manage` must be `"allow"`.
2. Build an ACL-only update: `{ "id", "data": { "slug", "item_type": "data_extension", "acl_required": true, "acl_grant": { "role_id", "manage": "allow", … } } }`. Lifting: `acl_required: false`, no grant.
3. Validate with `validate_schema_as: "update"`, only if the live tool lists `validate_schema`, as in "Update" step 3.
4. ⚠️ Preview → Review card (render, then wait), with the warning that only roles with grants keep access.
5. Call `update`. Report; handle `access_lost`, `ACL_GRANT_INVALID`, `ACL_MANAGE_GRANT_REQUIRED`, `ACCESS_DENIED`.

### Delete a data extension permanently
1. Resolve and `get` the item by id. Confirm `itemType` is `data_extension` (the delete doesn't check the type) and `access.can_delete` is `true`.
2. ⚠️⚠️ Review card (render, then wait): name, slug, target, version, areas, id; the permanent-delete warning; button "Delete permanently ↗". JSON panel shows the exact call with `"confirm_irreversible": true`.
3. On the yes for that card only: call `delete_permanently` with `args.id` and `confirm_irreversible: true`. A refusal naming the flag → nothing was sent; re-check the card and approval.
4. Verify: `get` the id → `404` `NOT_FOUND` confirms it is gone. Report the deleted slug and version, and say that a published process holding a copy keeps using it until it is published again, and that this publish fails while the process's rule sets still name the slug. This tool can't list those processes or rule sets. Never retry unasked.

## User phrasing → call

| User says | Call |
|---|---|
| "which data extensions do we have?", "find the loyalty one" | `list` with `search` |
| "extensions in the sales area" | `list` with `area: "sales"` |
| "show me dex-customer-loyalty" | `get_by_slug` |
| "is dex-x free?" | `pivotly_check_slug` |
| "add loyalty fields to the customer record" | Create workflow |
| "add a points_balance number field", "make it required", "hide that field" | Update workflow (whole `cfg_data`) |
| "show override_reason only when tier is platinum" | Update: add a `client_rules` entry |
| "rename it" (display name) | Update `name`; the slug can't change |
| "change the slug" | Not possible: create a new one, then delete the old (two cards); rule sets that name the old slug must be changed, or publishing their process fails |
| "turn it off", "disable it" | Update `enabled: false`; published processes keep it on until published again |
| "is my change live?", "the process still shows the old fields" | Shared mechanics, "When a save is used": the process must be published again (`manage-process`) |
| "the section doesn't show on the form" | Shared mechanics, "Troubleshooting" |
| "only the HR admins should see it" | Restrict workflow |
| "is this valid?", "check before saving" | `validate_schema` with `validate_schema_as: "create"` or `"update"` |
| "delete it for good", "remove that extension" | Delete workflow (`delete_permanently` + `confirm_irreversible`) |
| "why did saving fail?" | Read `error_code` and `details[]` (Shared mechanics) |

## Pitfalls

- `filter` `page` is 1-based; `list` `page` is 0-based.
- `update` on an unknown id creates a new data extension (`meta.action: "insert"`); always `get` first.
- `update` with `cfg_data` replaces the whole definition; a partial `cfg_data` deletes the rest.
- No optimistic concurrency: `version` is ignored; re-read right before every update.
- `delete_permanently` deletes whatever config item the id names; `get` and check the type first.
- Data extensions are never "published" on their own; don't offer that. What gets published again is the process that uses them. `access.can_publish` and `published_area` mean nothing here.
- The REST layer drops unknown `data` keys, but the tool refuses them; send only listed keys.
- A saved change doesn't reach a published process until that process is published again, but its action-run check sees the change at once (`dex_gates_not_met`).
- Deleting doesn't remove the copies frozen in published processes, and publishing such a process again fails while its rule sets name the deleted slug.
- `sortModel` / `filterModel` are structured in the tool (the REST API takes JSON strings). The tool's schema refuses a wrong shape or an unknown `field`, which the REST API silently ignores.
- Non-UUID ids return `500`, not `400`.
- `name` and `full_path` `""` mean "the slug" on create, but a blank value fails on update.

## Not documented (marked gaps)

- `parent_item_id` / `parentItemId`: stored but reads don't return it reliably (§14 Q1); don't use it.
- Whether a missing `target_domain`, `target_attribute` or picklist shows up at form render or at record write (§14 Q2).
- Which process fills `cfg_data._runtime`, and when (§14 Q3).
- How forms behave without the "send them" keys in Authoring `cfg_data` (§14 Q4).
- Which processes or rule sets use a data extension: this tool has no operation for it.
- Which §6 definition rules `validate_schema` checks, beyond the old keys and the field flags: a pass can still meet `INVALID` on save.
- The tool publishes no output schema; shapes here come from the REST doc's envelope.
