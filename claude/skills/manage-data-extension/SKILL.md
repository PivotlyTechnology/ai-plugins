---
name: manage-data-extension
description: Find, read, list, create, update and disable (soft-delete) Pivotly data extensions (config items that add a section of typed fields, a form layout and client rules to a host domain record) through the Pivotly MCP tool config-item_data-extension. Use it whenever someone mentions a data extension, a dex- slug, extra fields or a form section on a domain record, or show, hide or require rules between fields, even without naming Pivotly, e.g. add a completion checklist section to requests, add a notes field to dex-completion-checklist, make the date required when the inspection is done, bind this field to a picklist, which data extensions extend requests, disable that data extension, re-enable it, why did my save fail with Validation failed, INVALID_FIELD_DATA_TYPE, DUPLICATE_LAYOUT_ID, Slug mismatch.
category: core
---

```skill
category: core
```

# Manage Pivotly data extensions

Section numbers (§) cite the internal Data extension REST API reference (revision 2026-10-16). That document is not shipped with this skill; everything needed to act is below.

## Safety / confirmation policy

- **Only the MCP tool.** Every action goes through `config-item_data-extension`. Never call the REST API directly, build URLs or use curl; REST paths below are citations only.
- **Never handle credentials.** Never ask for, accept or send tokens, hosts, tenant ids or keys. The tenant comes from the MCP connection (`x-tenant-id` request header); request headers are not tool inputs.
- **Confirm every write.** `create`, `update` and `soft_delete` each get their own ⚠️ Review card, and the call happens only after the user approves that card. One approval covers one call, never a chain ("create it and then disable the old one" is two cards, the second shown after the first result).
- **Writes take effect immediately.** There is no draft or publish step for this type (§9): the saved definition is what forms and other surfaces read. Never promise a later review step.
- **Never guess ids or slugs.** Use an `id` only when a tool result in this conversation returned it. Use a slug only when the user stated it or a result returned it. If a name matches several items, or none, ask; never pick one.
- **Read before update.** Call `get` on the id in this conversation before any `update`: an `update` to an id that does not exist **creates** a new item with that id (§8.6).
- **Resolve gaps before the card.** Ask for any missing value (slug, host domain, attribute, section key) first; the card shows the final payload, never a placeholder.
- **Never retry a failed save unchanged.** Save failures are HTTP 500 but not transient (§4.4); fix the payload, show a new card, then call.
- Every ⚠️ step renders the Review card with `show_widget`; Markdown only when that tool is unavailable or the call fails.

## Review card

Every ⚠️ step shows this card and waits for the reply. Never call the tool before it.

**Render procedure (required, in this order):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]` (platform `desktop` unless the client is mobile), silently.
3. Call `show_widget` with the HTML card below and a specific `title` such as `review_create_dex_completion_checklist`.
4. End the turn. Don't restate the card in prose (one short line at most). Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback. Never put `<details>` or HTML in the fallback.

**Plain words** (visible summary and All settings only; Markdown preview and JSON keep exact names)

| Source value | Say |
|---|---|
| `data_type` `text` | Text |
| `integer` / `numeric` | Number |
| `boolean` | Yes/No |
| `date` | Date |
| `timestamptz` | Date & time |
| `uuid` | `uuid` (shown as is) |
| field `required: true` | required |
| field `visible: false` | hidden by default |
| field `enabled: false` | locked |
| field `picklist.slug` | picks from `<slug>` |
| field `default_value` | default `<value>` |
| entity `layout:divider` / `layout:spacer` | divider / spacer |
| rule `logic` `all` / `any` / `expression` | when all conditions match / when any condition matches / when the expression matches |
| output `required` / `visible` / `enabled` | make required / show or hide / unlock or lock |
| `enabled: false` on the item | disabled (inactive) |

Condition `op` values (`eq`, `in`, `is_null`, …) are shown as the doc's term.

**Icon:** data extension → `ti-forms` (Tabler outline).

**Summary column headers:** create and update → "Field" | "Type · options", one row per `cfg_data.fields[]` entry (left: `label`, else `attribute`). On update, add ` · new`, ` · changed` or ` · removed` to each row that differs from the stored definition, and list removed fields too. soft_delete → "Setting" | "Value".

**Visible part per operation:**

| Operation | Title · subtitle | Settings line | Warning line | Proceed button |
|---|---|---|---|---|
| `create` | `name` · "New data extension · {description or slug}" | "Stored in {target_domain} → {target_attribute} → {section_key} · {n} sections · {n} client rules" | "The slug {slug} is permanent: it cannot change and stays taken even after disable." | Create data extension ↗ |
| `update` | `name` · "Update · version {v} → {v+1}" | as create | "Replaces the whole stored definition." Add "Re-enables the item." when `enabled: true` is sent to a disabled item. | Update data extension ↗ |
| `soft_delete` | `name` · "Disable · version {v} → {v+1}" | — | "Forms treat it as inactive. It stays readable and listed, its slug stays taken; re-enable with an update." | Disable data extension ↗ |

soft_delete rows: Slug, Current version, Enabled now → after (Yes → No).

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
    <i class="ti ti-forms" style="font-size:20px;margin-top:2px;color:var(--text-secondary)" aria-hidden="true"></i>
    <div>
      <p style="margin:0;font-weight:500">{Target display name}</p>
      <p style="margin:0;font-size:13px;color:var(--text-secondary)">{What happens} · {description}</p>
    </div>
  </div>
  <div style="border-top:0.5px solid var(--border);margin:14px 0 12px"></div>
  <div style="display:grid;grid-template-columns:1fr 1fr;row-gap:8px;font-size:13px">
    <span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">{Field or Setting}</span><span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">{Type · options or Value}</span>
    <span style="color:var(--text-secondary)">{Field label}</span><span style="font-weight:500">{Plain type} · {flags}</span>
  </div>
  <p style="font-size:13px;color:var(--text-secondary);margin:14px 0 0">{settings line}</p>
  <p style="font-size:13px;color:var(--text-warning);margin:6px 0 0">{warning, one line}</p>
  <div style="display:flex;gap:8px;margin-top:14px">
    <button onclick="sendPrompt('Yes, {operation} {target}')">{Verb} data extension ↗</button>
    <button onclick="sendPrompt('I want to change something in {target}')">Request changes ↗</button>
  </div>
</div>
<details class="rc-panel"><summary>All settings</summary>
  <p class="rc-group">{Group: Identity, Storage, Fields, Layout, Client rules}</p>
  <div class="rc-kv"><span class="k">{Label}</span><span>{plain value, or <code>exact_id</code>}</span></div>
</details>
<details class="rc-panel"><summary>Markdown preview</summary>
  <table class="rc-md"><thead><tr><th>{exact key}</th></tr></thead><tbody><tr><td><code>{exact value}</code></td></tr></tbody></table>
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
- **All settings:** every other value, nothing left out, one label | value row each, grouped: Identity (slug, name, description, full_path, parent_item_id, enabled), Storage (`target_domain`, `target_attribute`, `section_key`, `layout_schema_version`), Fields (control, label, picklist parameters, `record_label_attribute`, default), Layout (each section and its entities in order), Client rules (one row per rule, e.g. "When Inspection done `eq` true → Inspection date: make required").
- **Markdown preview:** rendered tables with exact names in `<code>`: one for `fields[]` (`attribute`, `data_type`, `label`, `control`, `visible`, `required`, `enabled`, `picklist.slug`, `default_value`), one for layout entities (section `id`, `id`, `type`, `attribute`, `col`, `row`, `col_span`, `row_span`), one for `client_rules` (`slug`, `logic`, conditions, output), one key | value table for the remaining keys. "—" for unset.
- **JSON:** the exact `{ "operation", "args" }` that will be sent.

Example visible part: `ti-forms` · "Completion checklist" · "New data extension · Inspection checklist stored on the request record."; rows Inspection done → "Yes/No · required", Inspection date → "Date", Inspector → "`uuid` · picks from active-inspectors"; settings "Stored in requests → d_data → completion_checklist · 1 section · 1 client rule"; buttons "Create data extension ↗" and "Request changes ↗".

**Markdown fallback (only when the render procedure can't run):**
> **{Target display name}**
> {What happens} · {description}
>
> | Field | Type · options |
> |---|---|
> | {Field label} | **{Plain type} · {flags}** |
>
> {settings line} · {warning}
>
> Reply **yes** to {verb} the data extension, or **show settings** / **show markdown** / **show JSON** to see more.

On request: settings as a two-column Markdown table (Setting | Value), markdown as Markdown tables with exact names in backticks, JSON in a fenced `json` block.

## Mental model

- A **data extension** is a versioned config item (`item_type` `data_extension`) that defines one form section and where its values are stored on a host domain record: `cfg_data.target_domain` (the domain), `cfg_data.target_attribute` (the record's JSON attribute) and `cfg_data.section_key` (the key inside it). A field's value lives at `<record>.<target_attribute>.<section_key>.<attribute>`.
- `cfg_data.fields[]` declares the fields, `cfg_data.layout` places them in a form (Form Layout v2, `layout_schema_version` `"2.0"`), and optional `cfg_data.client_rules[]` change visibility, requiredness or editability from other field values.
- You can find (`filter`, `list`), read (`get_by_slug`, `get`), create, update and disable (`soft_delete`) them.
- Identity: `id` (UUID, platform-generated) or `slug` (unique across every config item of every type, conventionally `dex-`, permanent). Data extensions are platform-wide, not per tenant.
- Lifecycle: create (version 1, enabled) → update (version +1 each save) → disable (`enabled` false, still readable and listed) → re-enable by update with `enabled: true`. Nothing removes an item or frees its slug.

## Prerequisites

- The Pivotly MCP connection is set up and authorized. The tool's caller needs the `data_extension` permission verb for the call: `list` (filter, list), `view` (get, get_by_slug), `create`, `change` (update), `delete` (soft_delete). A missing verb returns 403 `{"error":"Authorization failed. You don't have access to perform this action."}`.
- A 401 (`Missing bearer token`, `Token validation failed`, `USER_NOT_IN_IAM`, …) or 500 `Failed to check authorization via …` is a connection problem: tell the user to reconnect or check the connection; don't retry with other inputs.

## Tool: `config-item_data-extension`

Side effects: `filter`, `get_by_slug`, `get`, `list` are read-only. `create`, `update`, `soft_delete` write ⚠️ (Review card first). The listing has no `annotations`; this classification comes from the doc.

| Input | Type | Required | Notes |
|---|---|---|---|
| `operation` | string enum `filter` \| `get_by_slug` \| `get` \| `list` \| `create` \| `update` \| `soft_delete` | yes | |
| `args` | object | no (omitted = `{}`) | The operation's fields below. Unknown keys are rejected by the schema. |

**Result:** the raw API response (no `outputSchema` is published; shapes below come from the doc). Whether the tool also flags failures with MCP `isError` is not documented: always read `error`, `status`, `message`, `error_code` and `details` in the result.

### `filter` — exact column filters (§8.1)

| `args` key | Type | Required | Notes |
|---|---|---|---|
| `itemType` | const `"data_extension"` | yes | Missing → 403 `Authorization Failed. Incorrect config or invalid id was provided`. |
| `id`, `createdBy`, `modifiedBy` | string (UUID, any letter case) | no | Exact match. |
| `slug`, `name`, `description`, `fullPath` | string | no | Exact, case-sensitive. `name: ""` matches an empty name. |
| `version`, `depth` | number | no | Exact match. |
| `enabled`, `isDeleted` | boolean, or text `true`/`false` (any letter case) or `1`/`0` | no | `isDeleted: true` always returns `[]`. |
| `parentItemId` | string | no | Matching a stored parent is not assured (§14). |
| `page` | integer ≥ 1 | no | **1-based**, default `1`. |
| `limit` | integer ≤ 100 | no | Default `25`; `0` returns `[]`; negative fails 500. |

Output: `data` is a bare array of read records (no `pagination`, no ordering; pages can overlap). Disabled items included. Errors: 500 `Failed to fetch config items by columns` (an incomparable value or a read failure). Use `list` for sorted, counted pages.

Example: `{ "operation": "filter", "args": { "itemType": "data_extension", "enabled": true, "page": 1, "limit": 25 } }`

### `get_by_slug` — read by slug (§8.2)

`args.slug` (string, ≥ 1 character, required): looked up exactly as sent. Output: `data` is one read record, `message` `Config item retrieved successfully`. Disabled items are returned. Errors: 404 `data_extension with slug "<slug>" not found` (also when the slug belongs to another item type) → tell the user and offer `list` with `search`; 400 `Slug is required`; 500 `Failed to fetch config item by slug`.

Example: `{ "operation": "get_by_slug", "args": { "slug": "dex-completion-checklist" } }`

### `get` — read by id (§8.3)

`args.id` (UUID, required). Output: one read record. Errors: 404 `Config item not found`; 404 `Config item type mismatch: expected data_extension, got <type> not found` (the id is another config item type); 500 `Failed to fetch config item` (not a UUID, or a read failure).

Example: `{ "operation": "get", "args": { "id": "5b7f0c2e-8a41-4c3d-9e6f-1a2b3c4d5e6f" } }`

### `list` — paginated, sorted, searchable (§8.4)

| `args` key | Type | Required | Default | Notes |
|---|---|---|---|---|
| `fetchType` | `paginated` \| `list` | no | `paginated` | `list` returns every match; then don't send `page`/`pageSize`. |
| `page` | integer ≥ 0 | no | `0` | **0-based** here. |
| `pageSize` | integer 1–100 | no | `25` | |
| `slugContains` | string | no | | Case-insensitive substring of `slug`; `%` and `_` are wildcards. |
| `search` | string | no | | Case-insensitive substring of `name` or `slug`; same wildcards. |
| `sortModel` | JSON string, or array of `{ "field", "sort": "asc" \| "desc" }` | no | `createdAt` desc | The tool JSON-encodes an array. |
| `filterModel` | JSON string, array of items, or `{ items?, logicOperator?, quickFilterValues?, quickFilterLogicOperator? }` | no | | Grammar in Shared mechanics. |

Output: `data` array of read records plus `pagination` `{ "page", "page_size", "total_records" }` (`page`/`page_size` are `null` in `list` mode). A malformed `sortModel` or `filterModel` is ignored silently, so build them from the schema's enums. Errors: 400 for bad `fetchType`/`page`/`pageSize`; 500 `Failed to fetch config items` for a value the field can't be compared with (e.g. `"abc"` against `version`).

Example: `{ "operation": "list", "args": { "search": "checklist", "pageSize": 25, "sortModel": [{ "field": "name", "sort": "asc" }] } }`

### `create` ⚠️ (§8.5)

Side effect: inserts a new item, live immediately; the slug is reserved for good. Review card first.

| `args.data` key | Type | Required | Notes |
|---|---|---|---|
| `slug` | string 1–255 | yes | Must match `^[a-z][a-z0-9_-]{0,127}$` (so ≤ 128), not start with `sys_` (any case), and be unused by every config item, disabled ones included. Convention: `dex-`. |
| `item_type` | string | yes | Exactly `"data_extension"`. |
| `cfg_data` | object | yes | Must pass every rule in "cfg_data rules". |
| `name` | string ≤ 255 | no | Absent or `""` → the slug. Stored untrimmed. |
| `description` | string ≤ 1000 or null | no | Absent → `null`. |
| `parent_item_id` | UUID | no | Existence not checked; `null`/`""` rejected. |
| `full_path` | string ≤ 500 | no | Absent or `""` → the slug. |
| `enabled` | boolean or null | no | Absent or `null` → `true`. |
| `version`, `id` | | never send | `version` is ignored; any `id` (or `args.parameters`) → 400 `ID should not be provided for creation. Use PATCH for updates.` |

Output 201: `data` is the save record (snake_case), `meta` `{ "action": "insert", "id", "slug", "version": 1, "item_type" }`, `message` `success`. Keep `meta.id` for later calls. Not idempotent: repeating a successful create fails `23505`. On a failed create, `meta.id` names no stored item.

### `update` ⚠️ (§8.6)

Side effect: replaces the stored definition, version +1, live immediately; last writer wins (no locking). Review card first.

| `args` key | Type | Required | Notes |
|---|---|---|---|
| `id` | UUID | yes | From a `get`/`list`/`filter`/`create` result in this conversation. An unknown id **creates** a new item (`meta.action` `insert`, HTTP 200). |
| `data.slug` | string | yes | The **current** slug, unchanged; otherwise 500 `22023` `Slug mismatch for id …`. |
| `data.item_type` | string | yes | `"data_extension"`. |
| `data.cfg_data` | object | yes | The **complete** definition: it replaces the stored one wholesale, no merge. |
| `data.name` | string ≤ 255 | no | Absent keeps; trimmed; blank fails `REQUIRED` at `$.name`. |
| `data.description` | string ≤ 1000 or null | no | Absent keeps; blank or `null` clears. |
| `data.parent_item_id` | UUID | no | Absent keeps; cannot be cleared. |
| `data.full_path` | string ≤ 500 | no | Absent keeps; blank fails `23502`. |
| `data.enabled` | boolean | no | Absent keeps; `true` re-enables; `null` fails `23502`. |
| `data.id`, `parameters.id` | UUID | no | Must equal `args.id` exactly, else 400 `ID mismatch between URL and body.` Convention: don't send them. |

Output 200: save record, `meta` `{ "action": "update", "id", "slug", "version", "item_type" }`. If `meta.action` is `insert`, a new item was created: tell the user at once.

### `soft_delete` ⚠️ (§8.7)

Side effect: sets `enabled` to `false`, version +1. Reversible (update with `"enabled": true`). The item stays readable, listed (`isDeleted` stays `false`) and its slug stays taken. Review card first.

`args.id` (UUID, required). `args.data` is optional and merged into the save; convention: don't send it, since a sent `cfg_data` replaces the definition. Without it the stored definition is re-validated under the current rules, so an older definition can fail `INVALID`: then offer an update that fixes it (its own card), then the disable again (another card). Errors: 404 `Config item not found`, 404 type mismatch, 500 `Failed to fetch config item`. Repeating it succeeds and bumps `version` again.

## cfg_data rules (§6)

Checked at save on the complete record; every error is returned together in `details[]`. Nothing in `cfg_data` is defaulted or rewritten. Keys not listed here are stored as sent.

**Root**

| Key | Rule |
|---|---|
| `target_domain`, `target_attribute`, `section_key` | Required, non-blank text. Existence of the domain and attribute is **not** checked. |
| `layout_schema_version` | Required, the string `"2.0"` exactly. |
| `fields` | Required array (empty allowed); `attribute` unique, case-insensitive. |
| `layout` | Required object. |
| `client_rules` | Optional array; `null` is rejected. |
| `slug` | Optional; when non-empty must equal the outer `slug`. |
| `_preview_state` | Optional editor state, not validated. `_runtime` is reserved: don't send it. |
| `attribute`, `schema`, `ui_schema` | Never send (use `target_attribute`, `fields`, `layout`). |

**`fields[]` entry:** `attribute` required, trimmed, `^[a-z][a-z0-9_]*$` (no dots); `data_type` required, one of `text`, `integer`, `uuid`, `boolean`, `numeric`, `date`, `timestamptz` (case-sensitive). Optional, not validated: `label`, `control` (any widget hint), `visible` (default `true`), `required` (default `false`; the host record must fill it for the section to count as complete), `enabled` (default `true`; `false` = locked), `default_value`. `picklist`: `null`/absent, or an object `{ slug?, parameters?, record_label_attribute? }`. Never send `name`, `target_attribute`, `type`, `read_only`, `picklist_slug`, `picklist_parameters`, `picklist_source_type`.

**`picklist`:** `slug` matches `^[a-z][a-z0-9_-]{0,127}$` when not `""` (existence not checked); `parameters` is an array of `{ "name": "p_…", "value": "<string>" }` with `name` matching `^p_[a-z][a-z0-9_]*$` and `value` a JSON string (a literal or a `${...}` expression); `record_label_attribute`, when present, is a non-blank field name or dot path matching `^[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*)*$` (where the selected option's label is stored).

**`layout`:** `layout_type` exactly `form`; `sections` an array; optional `default_columns`. Every section `id` and every entity `id` must be unique **together** (exact text).
- Section: `id` required (non-empty), `fields` required array of entities; optional `name`, `title`, `cols`. Never `items`.
- Entity: `type` one of `field`, `layout:divider`, `layout:spacer`; `id` required; when `type` is `field`, `attribute` required, `^[a-z][a-z0-9_]*$`, and should equal a declared `fields[].attribute` (exact case). Optional `name`, `label`, `control`, `col`, `row`, `col_span`, `row_span`. Never `kind`.

**`client_rules[]` entry:** optional `slug`; `logic` `all` (declared default), `any` or `expression`; `expression` required when `logic` is `expression` (content not validated).
- `conditions[]`: `{ "id": "c1", "attribute", "op", "value"? }`. `id` matches `^c[0-9]+$`; `attribute` required and should be a declared field; `op` one of `eq`, `neq`, `ne`, `gt`, `gte`, `lt`, `lte`, `in`, `not_in`, `is_null`, `is_not_null`, `contains`, `starts_with`, `exists`, `not_exists`. `value` must be non-null and not `""` for `eq`…`lte`, `contains`, `starts_with`; a JSON array for `in`, `not_in`; not checked for the other four.
- `output[]`: `{ "target_type": "field", "target_id", "visible"?, "required"?, "enabled"? }` (`attribute` is the fallback for `target_id`). Never `picklist`, `picklist_slug`, `picklist_parameters`, `read_only`.

**Pre-flight check (run before every create/update card).** The platform never returns its two warnings (`UNKNOWN_LAYOUT_FIELD_ATTRIBUTE`, `CLIENT_RULE_TARGETS_REAL_FIELD`), so check yourself and fix or ask: every layout entity of `type` `field`, every condition `attribute` and every output `target_id` names a declared `fields[].attribute`; ids are unique; condition ids are `c1`, `c2`, …; every rule above holds. Also check the slug pattern. You cannot verify that `target_domain`, `target_attribute` or a picklist slug exists; say so if the user hasn't confirmed them.

**Minimal valid `cfg_data`:**
```json
{
  "target_domain": "requests",
  "target_attribute": "d_data",
  "section_key": "completion_checklist",
  "layout_schema_version": "2.0",
  "fields": [
    { "attribute": "inspection_done", "data_type": "boolean", "label": "Inspection done" },
    { "attribute": "inspection_date", "data_type": "date", "label": "Inspection date" }
  ],
  "layout": { "layout_type": "form", "sections": [
    { "id": "sec_main", "name": "Checklist", "fields": [
      { "id": "le_done", "type": "field", "attribute": "inspection_done" },
      { "id": "le_date", "type": "field", "attribute": "inspection_date" } ] } ] },
  "client_rules": [ { "slug": "cr-date-required-when-done", "logic": "all",
    "conditions": [ { "id": "c1", "attribute": "inspection_done", "op": "eq", "value": true } ],
    "output": [ { "target_type": "field", "target_id": "inspection_date", "required": true } ] } ]
}
```

## Shared mechanics

- **Key styles are mixed, by layer; copy each as written.** Request bodies use snake_case (`cfg_data`, `item_type`, `full_path`, `parent_item_id`). Read records (`filter`, `get_by_slug`, `get`, `list`) use camelCase envelope keys (`cfgData`, `itemType`, `fullPath`, `parentItemId`, `isDeleted`, `createdAt`, `createdByIdentity`, …). Save records (results of `create`, `update`, `soft_delete`) use snake_case (`cfg_data`, `is_deleted`, `created_at`, …). Keys **inside** `cfg_data` are snake_case everywhere. `filter` and `list` args are camelCase.
- **Building an update from a read:** take `data.cfgData` from `get`, apply the change, send it as `data.cfg_data`; take `data.slug` as `data.slug`.
- **Read record `parentItemId` is always `null`**, even when a parent is stored; save records show the real `parent_item_id`.
- **Large integers:** integers of 16+ digits inside `cfg_data` come back as strings; if you resend them, they stay strings. Point this out on the card if present.
- **Envelope:** success `{ data, meta, status, error: false, message?, pagination? }`; error `{ data: null, meta, status, error: true, message, details?, error_code? }`. The 403s are a bare `{ "error": "…" }`.
- **filterModel:** items `{ "field", "operator", "value"? }` combined by `logicOperator` (`and` default, or `or`). Fields: `id`, `itemType`, `isDeleted`, `version`, `enabled`, `parentItemId`, `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`. Operators: `equals`/`is`/`=`, `doesNotEqual`/`not`/`!=`, `>`/`after`, `>=`/`onOrAfter`, `<`/`before`, `<=`/`onOrBefore` (need a non-null value); `contains`, `doesNotContain`, `startsWith`, `endsWith` (case-insensitive, string value; they also match the text of `cfgData`); `isEmpty`, `isNotEmpty`; `isAnyOf` (non-empty array). `quickFilterValues` terms each match `name`, `slug`, `description` or `fullPath`.
- **Which data extensions extend a domain:** neither read filters by `target_domain` directly; use `list` with `fetchType` `list` (or pages) and read `cfgData.target_domain` from each record.

## Error codes (§11)

**Branch on `error_code`, not the HTTP status.** Every save rejection is HTTP 500.

| Code / message | Meaning | Next action |
|---|---|---|
| 400 with `details[]` (`invalid_type`, `too_small`, `too_big`, `invalid_format`, `invalid_value`, `invalid_union`) | Request shape broken (`details[].field` names it) | Fix the named arg; new card for writes. |
| 400 `Item type mismatch: URL specifies "data_extension" but body specifies "<value>".` | `data.item_type` wrong | Send `"data_extension"`. |
| 400 `ID should not be provided for creation. Use PATCH for updates.` | id sent on create | Remove it. |
| 400 `ID mismatch between URL and body.` | body id ≠ `args.id` | Drop the body ids. |
| 401 / 403 / 500 `Failed to check authorization via …` | Connection or permission | Tell the user; don't retry. |
| 404 `Config item not found`, `… type mismatch …`, `data_extension with slug "<slug>" not found` | Not found, or another item type | Report; offer `list` with `search`. |
| `22023` `Slug "<slug>" already exists with item_type "<type>"; cannot save as "data_extension".` | Slug used by another config item type | Ask for a different slug. |
| `23505` `Slug "<slug>" already exists. Provide _parameters.id to update the existing record (id=<id>).` | Slug used by another data extension | Offer to `get` that id and update it instead (its own card), or pick a new slug. |
| `22023` `Slug mismatch for id <id> (existing=…, provided=…)` | Slug changed on update/soft_delete | Resend the stored slug; a slug cannot change. |
| `22023` `Item type conflict for slug …` | The id belongs to another config item type | Stop; re-check the id. |
| `23502` | `enabled: null` or blank `full_path` on update/soft_delete | Remove or fix that value. |
| `INVALID` `Validation failed` | One or more §6 rules broken; `details[]` lists all | Fix every entry (below), new card. |
| 500 `Failed to fetch config item(s)…` | Bad id/filter value or read failure | Check the value; else report. |
| 500 `Internal server error` | e.g. non-UUID id on update, empty tenant header on a save | Check the id; if it persists, ask the user to check the connection. |

**`details[]` entries** are `{ path, code, detail, severity, remediation, current?, proposed? }`; match on `code` and `path`, not `detail`. Fix by code:

| `code` | Fix |
|---|---|
| `VALUE`, `RESERVED_PREFIX_SYS` (`$.slug`) | New slug matching the pattern, not `sys_` (create only). |
| `REQUIRED` | `$.name`: send a non-blank name. Layout paths: give the section/entity an `id`, or the section a `fields` array. |
| `TYPE` | Make the entry at `path` an object (or `client_rules` an array, `picklist` an object or `null`). |
| `TARGET_DOMAIN_REQUIRED`, `TARGET_ATTRIBUTE_REQUIRED`, `SECTION_KEY_REQUIRED` | Ask the user for the missing value. |
| `LAYOUT_SCHEMA_VERSION_REQUIRED`, `INVALID_LAYOUT_SCHEMA_VERSION` | Send `"2.0"`. |
| `ROOT_ATTRIBUTE_INVALID`, `LEGACY_TOP_LEVEL_SCHEMA`, `LEGACY_UI_SCHEMA` | Rename root `attribute` → `target_attribute`; replace `schema` with `fields`, `ui_schema` with `layout`. |
| `SLUG_DENORM_MATCH` | Set `cfg_data.slug` to `proposed`, or remove it. |
| `FIELDS_REQUIRED`, `LAYOUT_REQUIRED`, `LAYOUT_SECTIONS_REQUIRED`, `INVALID_LAYOUT_TYPE` | Add `fields` array / `layout` object / `sections` array / `layout_type` `form`. |
| `LEGACY_FIELD_NAME`, `LEGACY_FIELD_TYPE`, `FIELD_TARGET_ATTRIBUTE_INVALID`, `LEGACY_READ_ONLY` | Field uses `attribute`, `data_type`, no `target_attribute`, `enabled` (opposite of `read_only`). |
| `FIELD_ATTRIBUTE_REQUIRED`, `INVALID_FIELD_ATTRIBUTE`, `DUPLICATE_FIELD_ATTRIBUTE` | Give each field a unique `^[a-z][a-z0-9_]*$` attribute (ask before renaming: stored values live under it). |
| `INVALID_FIELD_DATA_TYPE` | Use one of the seven `data_type` values; ask if unclear. |
| `LEGACY_FLAT_PICKLIST_TRIO`, `INVALID_PICKLIST_SLUG`, `INVALID_PICKLIST_PARAMETER_SHAPE`, `INVALID_RECORD_LABEL_ATTRIBUTE` | Use nested `picklist` `{ slug, parameters: [{ name: "p_…", value: "…" }], record_label_attribute }` with valid values. |
| `LEGACY_ITEMS_ARRAY`, `LEGACY_KIND_DISCRIMINATOR` | Sections use `fields`; entities use `type`. |
| `INVALID_DEX_LAYOUT_FIELD_TYPE`, `FIELD_TYPE_REQUIRES_ATTRIBUTE`, `INVALID_LAYOUT_FIELD_ATTRIBUTE` | Entity `type` `field`/`layout:divider`/`layout:spacer`; `field` entities bind a declared attribute. |
| `DUPLICATE_LAYOUT_ID` | Make every section and entity id unique. |
| `INVALID_CLIENT_RULE_LOGIC`, `EXPRESSION_REQUIRED_FOR_EXPRESSION_LOGIC` | `logic` `all`/`any`/`expression`; add `expression` for `expression`. |
| `INVALID_CONDITION_SHAPE`, `CONDITION_ID_REQUIRED`, `INVALID_CONDITION_ID`, `CONDITION_ATTRIBUTE_REQUIRED`, `CONDITION_OP_REQUIRED`, `INVALID_CLIENT_RULE_OP` | Complete or remove the condition: object with `id` `c<n>`, `attribute`, a valid `op`. |
| `VALUE_REQUIRED_FOR_OP`, `VALUE_MUST_BE_ARRAY_FOR_OP` | Supply a non-empty `value`, or an array for `in`/`not_in`. |
| `CLIENT_RULE_OUTPUT_FORBIDS_PICKLIST`, `INVALID_CLIENT_RULE_TARGET_TYPE` | Outputs carry only `visible`/`required`/`enabled`; `target_type` `field`. |

## Workflows

**Find a data extension**
1. User gave a slug → `get_by_slug`. Gave a name or partial → `list` with `search`. Gave a domain → `list` (`fetchType` `list`) and match `cfgData.target_domain`.
2. One match → show name, slug, id, version, enabled, host location and fields in plain words. Several or none → show them and ask; never pick.

**Create a data extension**
1. Collect: purpose, host `target_domain`, `target_attribute`, `section_key`, fields (label, type, required?), layout, rules, and the slug (suggest `dex-<name>`; ask the user to confirm it, since it is permanent).
2. Optionally `get_by_slug` on the slug: a 404 means it is free from data extensions (other item types are only caught at save).
3. Build `cfg_data`, run the pre-flight check, fix or ask.
4. ⚠️ `create` → Review card (render, then wait).
5. On yes: call. Report `meta.id`, slug, version 1. On `INVALID`: explain each `details[]` entry in plain words, fix, and go back to step 4 with a new card.

**Update a data extension**
1. Resolve the item (Find) and call `get` on its id.
2. Apply the change to the full `cfgData`; keep everything else. Run the pre-flight check.
3. ⚠️ `update` with `id`, current `slug`, `item_type`, complete `cfg_data` (plus any changed `name`/`description`) → Review card (render, then wait), rows marked new/changed/removed.
4. On yes: call. Report the new version. If `meta.action` is `insert`, say a new item was created.

**Disable a data extension**
1. Resolve and `get` the item; if `enabled` is already `false`, say so and ask whether to proceed.
2. ⚠️ `soft_delete` with `id` → Review card (render, then wait).
3. On yes: call. Report `enabled` false and the version; mention it can be re-enabled.

**Re-enable a data extension**
1. `get` the item.
2. ⚠️ `update` with its current `slug`, `item_type`, its full `cfg_data` unchanged, and `"enabled": true` → Review card (render, then wait).

**Explain a failed save:** read `error_code` and every `details[]` entry; map each via the Error codes tables; propose the fixed payload as a new card. Never resend unchanged.

## User phrasing → call

| User says | Call |
|---|---|
| "show me dex-completion-checklist" | `get_by_slug` `{ slug }` |
| "list our data extensions", "which ones are disabled" | `list` `{}`; `filter` `{ itemType: "data_extension", enabled: false }` |
| "find the checklist extension" | `list` `{ search: "checklist" }` |
| "which extensions add fields to requests" | `list` `{ fetchType: "list" }`, match `cfgData.target_domain` |
| "add a section/extra fields to <domain> records" | Create workflow |
| "add a notes field", "make X a dropdown from picklist Y" | Update workflow (new `fields[]` entry, layout entity, or `picklist`) |
| "make the date required when inspection is done", "hide X unless Y" | Update workflow (`client_rules` condition + output) |
| "rename it" (display name) | Update workflow with `data.name`; the slug cannot change |
| "delete / remove / turn off that extension" | Disable workflow (`soft_delete`); say it cannot be removed |
| "turn it back on" | Re-enable workflow |
| "why did my save fail" | Explain a failed save |

## Pitfalls

- **Update to an unknown id creates** an item with that id (HTTP 200, `meta.action` `insert`). Always `get` first.
- **`cfg_data` replaces wholesale** on update; a partial `cfg_data` deletes everything you left out.
- **Slugs are permanent:** they cannot change, and disable never frees them. There is no hard delete.
- **Disable doesn't hide:** disabled items are still returned by every read; check `enabled`.
- **Two warnings are never returned**, and domain, attribute and picklist references are shape-checked only; a save that succeeds can still point at fields or domains that don't exist.
- **Two `page` meanings:** 1-based for `filter`, 0-based for `list`.
- **Trimming differs:** create stores `name`/`description`/`full_path` as sent; update trims and clears blanks (`name` blank fails, `full_path` blank fails `23502`, `description` blank becomes `null`).
- **`enabled: null`** means `true` on create but fails `23502` on update.
- **Slug length:** the request layer allows 255 characters, the save allows 128 (`VALUE` at save).
- **UUID case on update:** ids are accepted in any letter case, but on `update` a `data.id` or `parameters.id` must equal `args.id` as exact text (a different case is a 400 `ID mismatch between URL and body.`); send ids exactly as results return them.
- **Ignored list models:** a malformed `sortModel`/`filterModel` is dropped with no error, so a wrong filter silently returns everything.
