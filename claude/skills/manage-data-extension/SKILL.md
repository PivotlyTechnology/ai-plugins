---
name: manage-data-extension
description: Find, read, list, create, update and permanently delete Pivotly data extensions (reusable form fragments of local fields, a form layout and optional client rules, stored in one section of a JSON attribute on a host domain record, config item type data_extension) through the Pivotly MCP tool config-item_data-extension, checking every save with validate_schema first. Use it whenever someone mentions a data extension, a dex- slug, or extra fields or a form section added to a domain record, even without naming Pivotly, e.g. add a loyalty section to the customer form, create a data extension on customer d_data, add an enrolled_on date field to dex-customer-loyalty, put this data extension in the sales functional area, restrict who can see it, why did my data extension save fail, delete dex-old-fields for good, FA_NOT_PUBLISHED, INVALID_FIELD_DATA_TYPE, CFG_ITEM_LOCKED.
category: core
---

```skill
category: core
```

# Manage Pivotly data extensions

`§` numbers cite the data extension API reference doc (revision 2026-11-11). That doc is internal and is **not shipped** with this skill; everything needed is written here.

## Safety / confirmation policy

- **Never write without confirmation.** `create`, `update` and `delete_permanently` each need their own yes, given after the user has seen the exact payload in the Review card. One yes covers one call, never a chain.
- **Validate before every create/update approval.** Only if the live tool lists `validate_schema` (see that section), run it on the exact `args` before showing the card.
- **Every ⚠️ step renders the Review card with `show_widget`**; Markdown only when that tool is unavailable or the call fails.
- **There is no publish step** (§9). A saved data extension is the saved state at once. Processes take a copy of it when the process itself is published, so a change reaches a process only the next time that process is published (§1). Don't promise a review stage that doesn't exist, and never publish anything from this skill.
- **`delete_permanently` is irreversible (⚠️⚠️).** Before it: read the item first (`get` or `get_by_slug`), then get an explicit confirmation that names the slug and says the delete is permanent and frees the slug. One item per confirmation. **Never delete in bulk** (no loops, no "delete all matching"), and **never delete on an inferred match**: the target must be an exact slug or id the user stated or confirmed from a read.
- **Irreversible calls carry `confirm_irreversible: true` (server rule).** The server refuses `delete_permanently` unless the call has `confirm_irreversible: true` next to `operation` (never inside `args`). Add it only to the one call the user has just approved on its card; never to any other call, where the server refuses it too. A refusal that names `confirm_irreversible` means nothing was sent: show the card and wait for a yes. Never add the flag just to get past the refusal.
- **Never advance unasked.** "Create X" ends at create: report the saved result and offer next steps (add areas, restrict it). "Create it and restrict it" is two writes and two gates.
- **Never retry a failed write automatically.** Report it, propose a fix, validate again, show a new card.
- **Never send** request headers, tokens or tenant ids as tool inputs; the tenant comes from the MCP connection.

## Review card

Every ⚠️ step shows this card and waits for the reply. Never call the tool before it.

**Render procedure (required, in this order):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]` (platform `desktop` unless the client is mobile), silently.
3. Call `show_widget` with the HTML card below and a specific `title` such as `review_create_dex_customer_loyalty`.
4. End the turn. Don't restate the card in prose (one short line at most). Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback. Never put `<details>` or HTML in the fallback.

**Plain words** (visible summary and All settings only; Markdown preview and JSON keep exact names)
| Source value | Say |
|---|---|
| `data_type` `text` | Text |
| `data_type` `integer` / `numeric` | Number |
| `data_type` `boolean` | Yes/No |
| `data_type` `date` | Date |
| `data_type` `timestamptz`, `uuid` | the term unchanged (`timestamptz`, `uuid`) |
| `required: true` | required (host record must fill it) |
| `enabled: false` (field) | locked |
| `visible: false` | hidden at first |
| `picklist.slug` set | picklist `<slug>` |
| `control` | shown as `<control>` |
| item `enabled: false` | Disabled |
| `acl_required: true` | Restricted (access-control grants apply) |
| `area` | Functional areas `<codes>` |
| layout entity `layout:divider` / `layout:spacer` | divider / spacer |

**Icon:** data extension → `ti-forms`; permanent delete → `ti-trash`.

**Summary column headers:** create/update → "Field" | "Type · options" (one row per `fields[]` entry); delete → "Setting" | "Value".

**Visible part:** header = icon, the item `name` (or slug), subtitle `{New data extension | Update · version n → n+1 | Delete permanently} · extends {target_domain}.{target_attribute}.{section_key}`. Settings line: slug, functional areas, Restricted/Disabled if so, layout section count, client rule count. Warning line when: an update changes `acl_required` or `area`, or any delete.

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
    <span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">{Column 1 header, e.g. Field}</span><span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">{Column 2 header, e.g. Type · options}</span>
    <span style="color:var(--text-secondary)">{Field label}</span><span style="font-weight:500">{Plain type} · {flags}</span>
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
  {repeat per group:}
  <p class="rc-group">{Group, e.g. Identity}</p>
  <div class="rc-kv"><span class="k">{Label}</span><span>{plain value, or <code>exact_id</code>}</span>{…one label/value pair per setting}</div>
</details>
<details class="rc-panel"><summary>Markdown preview</summary>
  {one table per list in the payload, e.g. one row per attribute:}
  <table class="rc-md"><thead><tr><th>{exact key}</th>{…}</tr></thead><tbody><tr><td><code>{exact value}</code></td>{… "—" when unset}</tr></tbody></table>
  {then the remaining scalar keys:}
  <table class="rc-md"><thead><tr><th>{object} key</th><th>value</th></tr></thead><tbody><tr><td><code>{exact.key.path}</code></td><td><code>{exact value}</code></td></tr></tbody></table>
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
*All settings* groups: Identity (slug, name, description, full path), Storage binding (`target_domain`, `target_attribute`, `section_key`, `layout_schema_version`), Layout (each section: id, title, entities in order), Client rules (each rule: logic, conditions, outputs), Access (enabled, functional areas, restricted). *Markdown preview*: one table for `fields[]`, one per layout section's `fields[]`, one for `client_rules[]`, then a key | value table for the rest. *JSON*: exactly `{ "operation": …, "validate_schema_as"?: …, "args": … }` as it will be sent.

Example of the visible part for a create: `ti-forms` · "Customer loyalty" · "New data extension · extends customer.d_data.loyalty"; rows Loyalty tier → "Text · required · picklist pkl-loyalty-tier · shown as select", Points balance → "Number · locked"; settings line "dex-customer-loyalty · 1 section · 1 client rule"; buttons "Create data extension ↗" and "Request changes ↗".

**Delete card:** button "Delete permanently ↗" whose `sendPrompt` text is `Yes, permanently delete {slug}. I understand it cannot be restored and the slug {slug} becomes free.` Warning line: "Permanent · cannot be restored · frees the slug · processes or rule sets that use it are not checked". No second write button.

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
> Reply **yes** to {verb} data extension, or **show settings** / **show markdown** / **show JSON** to see more.

For a delete, the fallback asks the user to reply exactly `delete {slug} permanently`. On request: settings as a two-column Markdown table (Setting | Value), markdown as rendered Markdown tables with exact names in backticks, JSON in a fenced ` ```json ` block.

## Mental model

- A **data extension** (`item_type` `data_extension`) is a reusable form fragment with its own storage binding: local `fields`, a form `layout` that places them, and optional `client_rules` (§1).
- Values a user enters are stored at `<record>.<target_attribute>.<section_key>.<attribute>` on a record of the domain named by `target_domain` (§1).
- It is a config item: standard item fields (`slug`, `name`, `description`, `full_path`, `enabled`, `area`, `acl_required`) plus the definition in `cfg_data` (§6).
- Identity: `id` (uuid, server-generated) and `slug` (unique across **every** item type, deleted items still on record included; immutable; convention `dex-`) (§6.1).
- You can: find (filter, list), read (get, get_by_slug), author (create, update) and permanently delete (§8). No publish step, no type-specific operations (§9, §10).
- Saving runs the full data extension validation; reading never validates (§1).

## Prerequisites

- The Pivotly MCP server is connected and lists `config-item_data-extension` (clients see it under exactly that name).
- The caller's roles grant `data_extension.list` / `view` / `create` / `edit` / `delete` for the matching operations (§3.2); `data_extension.*` grants all.
- Restricting an item or changing its restriction needs `acl.manage` and an access-control manage Allow on the item (§3.2, §8.6). Grants themselves are managed outside this skill.
- Tool results are the raw API response (envelope in "Shared mechanics"). The tool has no `outputSchema` and no annotations: side effects below come from the doc.

## Tool `config-item_data-extension`

Input: `{ operation, validate_schema_as?, args }`. `operation` is required; `args` omitted = `{}`. Unknown keys at any level of the tool's schema (top level, `args`, `args.parameters`, `args.data`) are rejected by the tool.

| `operation` | Endpoint (§) | Side effects |
|---|---|---|
| `filter` | GET by column filter (§8.1) | read-only |
| `get_by_slug` | GET by slug (§8.2) | read-only |
| `get` | GET by id (§8.3) | read-only |
| `list` | GET paged, sorted, filtered (§8.4) | read-only |
| `validate_schema` | none (tool-side check) | read-only, writes nothing |
| `create` | POST (§8.5) | ⚠️ creates an item |
| `update` | PATCH (§8.6) | ⚠️ replaces the item's definition; an unknown id **creates** |
| `delete_permanently` | DELETE (§8.7) | ⚠️⚠️ removes the item for good |

### `args` by operation

| Key | Type | Used by | Notes |
|---|---|---|---|
| `itemType` | string | `filter` | REQUIRED, exactly `"data_extension"`. Missing or blank → 403 `Authorization Failed. Incorrect config or invalid id was provided`. |
| `id` | string (uuid) | `get`, `update`, `delete_permanently` (REQUIRED); `filter` (exact) | Non-uuid → 500 `Internal server error` (filter: 500 `Failed to fetch config items by columns`). |
| `slug` | string | `get_by_slug` (REQUIRED, exact); `filter` (exact) | |
| `version`, `depth` | number | `filter` | exact match |
| `enabled`, `isDeleted` | boolean or `"true"`/`"false"`/`"1"`/`"0"` | `filter` | exact match |
| `name`, `description`, `fullPath`, `parentItemId` | string | `filter` | exact; `name` case-sensitive |
| `createdBy`, `modifiedBy` | string (uuid) | `filter` | non-uuid → 500 |
| `page` | number | `filter` (integer ≥ 1, default 1); `list` (integer ≥ 0, **zero-based**, default 0) | |
| `limit` | number | `filter` | integer, max 100, default 25; no sort order is applied |
| `fetchType` | `"paginated"` \| `"list"` | `list` | `list` returns every match; `page`/`pageSize` still bound-checked |
| `pageSize` | number | `list` | integer 1–100, default 25 |
| `slugContains` | string | `list` | case-insensitive substring on slug |
| `search` | string | `list` | case-insensitive substring on name or slug |
| `sortModel` | array of `{ field, sort: "asc"\|"desc" }` | `list` | default `createdAt` desc; the tool JSON-encodes it |
| `filterModel` | array of items, or `{ items?, logicOperator?, quickFilterValues?, quickFilterLogicOperator? }` | `list` | item `{ field, operator, value? }`; the tool JSON-encodes it |
| `parameters` | `{ id? }` | `create` (id FORBIDDEN), `update` (id must equal `args.id`), `delete_permanently` (ignored) | |
| `data` | object | `create`, `update` (REQUIRED); `delete_permanently` (optional, ignored, still type-checked) | see below |

`sortModel` / `filterModel` `field` values (camelCase record keys): `id`, `itemType`, `isDeleted`, `version`, `enabled`, `parentItemId`, `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`, `area`, `aclRequired`.

### `args.data` (create / update) (§6.1)

| Key | Type | Req | Default | Notes |
|---|---|---|---|---|
| `slug` | string | ! | — | 1–128 chars, `^[a-z][a-z0-9_-]{0,127}$`, not starting `sys_` (case-insensitive), unique across every type. The tool accepts up to 255; 129–255 fail at save. Update: the **current** slug. Convention `dex-`. |
| `item_type` | string | ! | — | exactly `data_extension` |
| `cfg_data` | object | ! | — | the **complete** definition; update replaces the stored one wholesale |
| `name` | string | ? | create: the slug | ≤ 255, not `null`. Update: trimmed; omitted keeps; blank → `REQUIRED` at `$.name`. |
| `description` | string or null | ? | `null` | ≤ 1000. Update: blank or `null` clears; omitted keeps. |
| `full_path` | string | ? | create: the slug | ≤ 500, not `null`. Update: omitted keeps; blank → 409 `23502`. |
| `enabled` | boolean or null | ? | `true` | Update: omitted keeps; `null` → 409 `23502`. |
| `area` | string[] | ? | `[]` | functional-area **codes** (see "Functional areas"). Update: omitted keeps (and re-checks); `[]` clears. |
| `acl_required` | boolean | ? | `false` | create: must not be `true`. Update: a change needs manage rights (see "Restricted items"). |
| `parent_item_id` | string (uuid) | ? | `null` | existence not checked; `null` rejected; always `null` on reads, so never copy it from a read |
| `id` | string (uuid) | ? | — | create: FORBIDDEN. update: must equal `args.id` |
| `version`, `created_at`, `created_by`, `modified_at`, `modified_by`, `depth` | — | — | — | ignored, never sent; leave them out |

### `cfg_data` (§6.2–§6.10)

Root: `target_domain` ! (non-blank; the domain slug; existence not checked), `target_attribute` ! (non-blank; the domain's JSON attribute holding the section; not checked), `section_key` ! (non-blank; the key inside `target_attribute` this extension owns), `layout_schema_version` ! (exactly `"2.0"`, send a string), `fields` ! (array, may be empty), `layout` ! (object), `client_rules` ? (array; `null` fails with `TYPE`), `slug` ? (when non-empty must equal the item slug, `SLUG_DENORM_MATCH`), `_preview_state` ? (opaque). Never add `_runtime` (reserved). Retired root keys `attribute`, `schema`, `ui_schema` are refused. Unknown keys are stored as sent.

`fields[]`: `attribute` ! (`^[a-z][a-z0-9_]*$` after trim; unique case-insensitive, `DUPLICATE_FIELD_ATTRIBUTE`), `data_type` ! (exactly one of `text`, `integer`, `uuid`, `boolean`, `numeric`, `date`, `timestamptz`), and unchecked `label`, `control`, `visible` (default true), `required` (default false), `enabled` (default true, false = locked), `default_value`, plus `picklist` (object or null). Refused: `name`, `target_attribute`, `type`, `read_only`, `picklist_slug`, `picklist_parameters`, `picklist_source_type`.

`fields[].picklist`: `slug` (empty = not bound; else `^[a-z][a-z0-9_-]{0,127}$`; existence not checked), `record_label_attribute` (`^[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*)*$`), `parameters` (array or omitted; never `null`) of `{ name: ^p_[a-z][a-z0-9_]*$, value: string }`.

`layout`: `layout_type` ! exactly `form`; `sections` ! array; `default_columns` unchecked. Section and entity `id`s are pooled and must be unique (case-sensitive, `DUPLICATE_LAYOUT_ID`).
- `sections[]`: `id` ! non-empty, `fields` ! array of entities; unchecked `name`, `title`, `cols`; retired `items` refused.
- entity: `type` ! one of `field`, `layout:divider`, `layout:spacer`; `id` ! non-empty; `attribute` ! when `type` is `field` (`^[a-z][a-z0-9_]*$`; should name a `fields[].attribute`, an unknown one is silently accepted); unchecked `name`, `label`, `control`, `col`, `row`, `col_span`, `row_span`; retired `kind` refused.

`client_rules[]`: `slug` (unchecked), `logic` (`all` default, `any`, `expression`), `expression` (required when `logic` is `expression`, e.g. `(c1 AND c2) OR c3`; syntax not checked), `conditions[]` of `{ id: ^c[0-9]+$, attribute, op, value? }`, `output[]` of `{ target_type?: field, target_id?, visible?, required?, enabled? }` (no picklist keys, no `read_only`).
- `op`: `eq`, `neq`, `ne`, `gt`, `gte`, `lt`, `lte`, `contains`, `starts_with` need a non-empty `value`; `in`, `not_in` need an array `value`; `is_null`, `is_not_null`, `exists`, `not_exists` need none.

Valid example (§6.13), used below:
```json
{ "target_domain": "customer", "target_attribute": "d_data", "section_key": "loyalty", "layout_schema_version": "2.0",
  "fields": [
    { "attribute": "tier", "data_type": "text", "label": "Loyalty tier", "control": "select", "required": true, "picklist": { "slug": "pkl-loyalty-tier", "parameters": [] } },
    { "attribute": "points", "data_type": "integer", "label": "Points balance", "enabled": false } ],
  "layout": { "layout_type": "form", "default_columns": 2, "sections": [ { "id": "sec_main", "title": "Loyalty", "cols": 2, "fields": [
    { "id": "ent_tier", "type": "field", "attribute": "tier", "col": 1, "row": 1 },
    { "id": "ent_points", "type": "field", "attribute": "points", "col": 2, "row": 1 } ] } ] },
  "client_rules": [ { "slug": "cr-points-when-tiered", "logic": "all",
    "conditions": [ { "id": "c1", "attribute": "tier", "op": "is_not_null" } ],
    "output": [ { "target_type": "field", "target_id": "points", "visible": true } ] } ] }
```

### Outputs (which fields matter)

- `get` / `get_by_slug`: `data` is one camelCase record (§8.3): `id`, `slug`, `name`, `version`, `enabled`, `cfgData`, `area`, `aclRequired`, `fullPath`, `modifiedAt`, `modifiedByIdentity`, plus `access` `{ acl_required, can_view, can_edit, can_execute, can_publish, can_delete, can_manage }` for the calling user. Never returns a deleted item.
- `filter` / `list`: `data` is an array of the same records **without** `access`, and **including deleted items still on record**: check `isDeleted`. `list` adds `pagination { page, page_size, total_records }`. `filter` has no total and no order.
- `create` / `update`: `data` is the saved row in **snake_case** (`id`, `slug`, `version`, `cfg_data`, `area` de-duplicated and sorted, `acl_required`, …); `meta { action: "insert" | "update", id, slug, version, item_type }`.
- `delete_permanently`: `data { id, item_type, slug, version }`, `meta { action: "delete", id, cleaned: {} }`, `message` `delete`.

## validate_schema

Read-only; writes nothing; needs no confirmation. Runs the input checks of `create` or `update` on the `args` that operation would be sent.

- **Only if the live tool lists it.** Check the tool's `operation` enum as the client shows it now. If `validate_schema` is missing, or a call is rejected because `operation` does not accept it, skip every validation step for the rest of the conversation and go straight to the Review card. Never report that as a payload problem.
- Inputs: `operation: "validate_schema"`, `validate_schema_as: "create"` or `"update"` (required here, not allowed with any other operation), and **exactly** the `args` the write will send.
- **Passed** (the result text starts with `validation: passed`): show the Review card for the same `args`. The card may carry one muted line from the result's `not_checked`.
- **Rejected** (issues listed with their paths, e.g. `operation "create": args.data.slug: …`): no card. Fix mechanical issues yourself (a missing key with a documented default, `layout_schema_version` sent as a number, a retired key renamed as the doc says: `type` → `data_type`, `read_only` → `enabled: false`, `kind` → `type`, `items` → `fields`). A fix that changes a value the user gave or what they asked for (their slug, a field attribute, a data type, dropping a field) is shown in plain words and asked first. Then validate again. After 3 failed rounds, stop and report the remaining issues.
- **A pass never replaces the yes**, and the write can still fail: slug uniqueness, functional-area codes, permissions, the transport lock and the stored-item merge are checked only when the write runs (§8.5, §8.6). Not documented: which of the save-time checks `validate_schema` also runs. Treat it as covering the request shape and `cfg_data` content only.

## Shared mechanics

- **Envelope** (§4): success `{ data, meta, status, error: false, message?, pagination? }`; error `{ data: null, meta, status, error: true, message, details?, error_code? }`. Match on `error_code`, not on `message` (several 404 messages end in a doubled "… not found").
- **Validation failure** (§6.13): 400, `message` `Validation failed`, `error_code` `INVALID`, `details[]` of `{ path, code, detail, severity: "error", remediation: "none" | "rename_and_retry", current?, proposed? }`. Every problem is listed at once. Warnings (`UNKNOWN_LAYOUT_FIELD_ATTRIBUTE`, `CLIENT_RULE_TARGETS_REAL_FIELD`) are never returned: a layout entity or rule naming an unknown attribute saves silently, so check that yourself.
- **Embedded codes**: some codes sit inside `message` as `… Code: <CODE>` (`FA_NOT_PUBLISHED`, `ACL_MANAGE_GRANT_REQUIRED`, `ACCESS_DENIED` in a `42501`).
- **Mixed spellings, kept as is**: tool keys are snake_case (`validate_schema_as`); `filter` args, `sortModel`/`filterModel` fields and read records are camelCase (`fullPath`, `cfgData`, `aclRequired`); write `data` and write responses are snake_case (`full_path`, `cfg_data`, `acl_required`); the `access` block is snake_case. Converting a read into an update means mapping `cfgData` → `cfg_data`, `fullPath` → `full_path`, `aclRequired` → `acl_required`.
- **filterModel operators**: `equals`/`is`/`=`, `doesNotEqual`/`not`/`!=`, `>`/`after`, `>=`/`onOrAfter`, `<`/`before`, `<=`/`onOrBefore`, `contains`, `doesNotContain`, `startsWith`, `endsWith` (string values), `isEmpty`, `isNotEmpty` (no value), `isAnyOf` (non-empty array). `logicOperator` `and` (default) / `or`; `quickFilterValues` terms match `name`, `slug`, `description` or `fullPath`. `%` and `_` act as wildcards. A null value skips a comparison item; an invalid model is ignored without error (§5.2).

## Functional areas (`area`)

- `area` holds functional-area **codes**, not the area's `fa-` slug (§6.1). Per the `config-item_functional-area` tool listing, an area's code is its slug without `fa-` (slug `fa-sales` → code `sales`); `list_published` on that tool lists the published, active areas.
- Every code must belong to a **published, active** functional area. Otherwise the save fails with 400, `error_code` `22023`, message `Unknown or unpublished Functional Area code(s): <codes>. Code: FA_NOT_PUBLISHED` (§8.5, §8.6).
- The platform removes duplicates and blank entries and sorts the list; entries are **not trimmed** (`" sales"` is a different code).
- **Stored codes are re-checked on every update**, also when `area` is omitted (§8.6 rule 7, §14 item 7). If an area the item uses was later unpublished or deactivated, every update fails with `FA_NOT_PUBLISHED` until that code is removed from `area`: tell the user which code, and offer an update that sends `area` without it (their decision, own gate).
- On a restricted item (`acl_required: true`), changing `area` needs `acl.manage` and an access-control manage Allow on the item, else 403 `ACCESS_DENIED` `Changing the area of a restricted item requires acl.manage and resource ACL manage on it`. On an unrestricted item it needs nothing extra.
- Codes are checked at save, not documented as part of `validate_schema`: a pass doesn't prove the codes are published. Check them with `list_published` before the card when you can.

## Restricted items (`acl_required`)

`acl_required: true` makes the item **restricted** (§3.2): every item-level action (`view`, `edit`, `delete`) then needs both the role permission and an effective access-control Allow on the item (grants on the item and on its functional areas combine, the more specific winning).

| Operation | Effect of `acl_required: true` |
|---|---|
| `get`, `get_by_slug` | Without an access-control view Allow → 404 `NOT_FOUND`, the same answer as a missing or deleted item. Don't tell the user it doesn't exist; say it is not found or not viewable. |
| `filter`, `list` | No item-level check: restricted items are listed (with `aclRequired: true`) even when `get` would 404. |
| `create` | `acl_required: true` is refused: 400 `22023`, `A new item cannot be created with acl_required=true; grant manage on it first, then restrict it. Code: ACL_MANAGE_GRANT_REQUIRED`. Create unrestricted, have manage granted on it, then restrict with an update (separate gate). |
| `update` (content only) | Item view (else 404), then item edit with an access-control Allow (else 403 `ACCESS_DENIED`). |
| `update` (changing the restriction flag) | Changing `acl_required` also needs `acl.manage` plus an access-control manage Allow → else 403 `42501` (`… Code: ACCESS_DENIED`, or `… Code: ACL_MANAGE_GRANT_REQUIRED` when turning it on). Applies in both directions. |
| `update` (changing functional areas) | On a restricted item, changing `area` also needs manage (above). |
| `delete_permanently` | Item view (else 404), then item delete with an access-control Allow (else 403 `ACCESS_DENIED`). |

Read `access` from `get` before offering a write: `can_edit`, `can_delete`, `can_manage` tell you whether it can succeed. Save-time checks run without the app context (§14 item 6): a permission held only through an app- or tenant-scoped role can pass the request check and still be refused at save with `ACCESS_DENIED` or a 404 "No viewable…".

## Workflows

### Find and read a data extension

1. Exact slug → `get_by_slug` `{ slug }`. Exact id → `get` `{ id }`.
2. Partial name or slug → `list` `{ search, pageSize: 25 }` (or `slugContains`); drop rows with `isDeleted: true` unless the user asks for them, or filter them out with `filterModel: [{ "field": "isDeleted", "operator": "is", "value": false }]`.
3. Exact column match → `filter` `{ itemType: "data_extension", … }` (no order, no total).
4. By host domain → `list` and read `cfgData.target_domain` from each row (the doc gives no filter on a `cfg_data` key).
5. Report in plain words: name, slug, where it stores data (`target_domain`.`target_attribute`.`section_key`), fields with types, areas, restricted or not, version, last modified by.

### Create a data extension

**Slug check before create (S1).** Once the slug is chosen, and before `validate_schema` and the create Review card, call `pivotly_check_slug` with `{ "slug": "<slug>" }`. It is a read: no card, no approval. Slugs are unique across every config item type, and a deleted item keeps its slug, so a `get_by_slug` on this type alone is not enough. `taken` → name each holder (item type, name, deleted or not), propose a free slug and check it again; no create card. `unknown` → say which types could not be checked (`not_checked`) and add that as a warning line on the card. `available` → go on. The create can still be refused as a duplicate; then follow the error table.

1. Gather: `target_domain`, `target_attribute`, `section_key`, the fields (attribute, type, label, required, picklist), and the layout. Ask for anything missing; never guess the storage binding. Propose a slug with the `dex-` prefix and confirm it.
2. Build `args.data`: `slug`, `item_type: "data_extension"`, `name`, optional `description`, `area` (codes only, from step 1 or `list_published`), the complete `cfg_data` with `layout_schema_version: "2.0"` and one layout entity per field (`type: "field"`, unique ids). Never send `acl_required: true`, `id`, `parameters.id` or `_runtime`.
3. Validate, only if the live tool lists `validate_schema` (otherwise go to step 4): `validate_schema` with `validate_schema_as: "create"` and the exact `create` args. Rejected → fix mechanical issues yourself; a fix that changes a value the user gave or what they asked for: show it and ask first; values you can't know: ask. Validate again; after 3 rounds, stop and report. Passed → step 4.
4. ⚠️ Preview the same payload → Review card (render, then wait). The user requests a change → back to step 3.
5. Call `create` with exactly that payload. On error: report, propose a fix, back to step 3. Never retry unasked.
6. Report from the response: `meta.action` `insert`, `id`, `slug`, `version` 1, areas as stored. Say there is no publish step and that a process using it picks it up the next time that process is published. Offer: restrict it, add areas, or nothing.

### Update a data extension

1. Read the item (`get` by id, or `get_by_slug` then use its `id`). Check `access.can_edit`. Never update from memory or from a `list` row alone if you need the full `cfgData`.
2. Build a **full resubmission**: `args.id` = the read `id`; `data.slug` = the current slug; `data.item_type: "data_extension"`; `data.cfg_data` = the read `cfgData` with only the requested change applied (it replaces the stored one wholesale, so never send a partial `cfg_data`). Send `name`, `description`, `full_path`, `enabled`, `area`, `acl_required` only when changing them (omitted keeps). Don't send `parent_item_id`, `version` or other server-set keys.
3. If the stored `area` holds a code that is no longer published and active, the update will fail with `FA_NOT_PUBLISHED` even if you don't touch `area`: say so and ask whether to drop that code in this update.
4. Validate, only if the live tool lists `validate_schema` (otherwise go to step 5): `validate_schema` with `validate_schema_as: "update"` and the exact `update` args. Rejected → fix mechanical issues yourself; a fix that changes a value the user gave or what they asked for: show it and ask first; values you can't know: ask. Validate again; after 3 rounds, stop and report. Passed → step 5.
5. ⚠️ Preview the same payload → Review card (render, then wait), with "Update · version n → n+1" and the changed fields named in the subtitle or settings line. The user requests a change → back to step 4.
6. Call `update` with exactly that payload. On error: report, propose a fix, back to step 4. Never retry unasked.
7. Check `meta.action`: `update` is expected. `insert` means the id did not exist and a new item was created: tell the user at once. Report the new `version`.

### Change functional areas or restriction

Same as "Update a data extension", with the change in `data.area` (the full new list of codes; `[]` clears) or `data.acl_required`. Before the card, check `access.can_manage` when the change needs manage rights (see "Restricted items"); without it, say the save will be refused and why. The card's warning line states the access effect ("Restricted · only users with access-control grants can view, edit or delete it"). Restricting a just-created item is its own update and its own gate. **STOP after create; continue only on a separate yes.**

### Permanently delete a data extension

1. Identify **one** item by an exact slug or id the user stated. A vague description ("the old loyalty one") → `list` the candidates, show them, and ask the user to name the exact slug. Never pick one yourself. Several items requested → handle them one at a time, each with its own read and confirmation; never in one step.
2. Read it: `get_by_slug` (or `get`). 404 → report "not found or not viewable" and stop. Check `access.can_delete`; if false, say the delete will be refused.
3. ⚠️⚠️ Review card (render, then wait) with the read values: name, slug, version, `target_domain`.`target_attribute`.`section_key`, field count, areas, restricted or not. Warning: the delete is **permanent** (cannot be restored through this API), it **frees the slug** for reuse, and processes or rule sets that use this slug are **not checked or updated** and keep referring to a slug that no longer exists (§8.7). Values already stored in host records are not mentioned by the doc; don't promise anything about them.
4. Proceed only on an explicit confirmation that names the slug and accepts the permanent delete (the card button's text, or a reply like `delete dex-customer-loyalty permanently`). A plain "yes", "ok", or a confirmation naming another slug is not enough: ask again.
5. Call `delete_permanently` with `{ "args": { "id": "<read id>" }, "confirm_irreversible": true }` only. Never retry unasked.
6. Verify: `get` by the same id → expect 404 `NOT_FOUND`. Report the deleted `slug`, its last `version`, and that the slug is now free.

## User phrasing → call

| User says | Call |
|---|---|
| "show me dex-customer-loyalty" | `get_by_slug` `{ slug: "dex-customer-loyalty" }` |
| "which data extensions do we have", "find the loyalty one" | `list` `{ search: "loyalty" }` |
| "data extensions changed most recently" | `list` `{ sortModel: [{ field: "modifiedAt", sort: "desc" }] }` |
| "disabled data extensions" | `filter` `{ itemType: "data_extension", enabled: false, isDeleted: false }` |
| "add a loyalty section to the customer form" | Create workflow (`target_domain` `customer`) |
| "add an enrolled_on date field" | Update workflow (append to `cfg_data.fields` and a layout entity) |
| "is this valid?", "check this before saving" | `validate_schema` with `validate_schema_as` `create` (new) or `update` (existing) |
| "put it in the sales area" | Update with `area: ["sales"]` (code, not `fa-sales`) |
| "only some people should see it", "restrict it" | Update with `acl_required: true` (needs manage) |
| "turn it off" | Update with `enabled: false` |
| "delete dex-old-fields for good" | Permanent delete workflow |
| "why did my save fail?" | Read `error_code` and `details[]`; explain each `code` and `path` |

## Errors → next action

| Error | Meaning | Next action |
|---|---|---|
| 400 `INVALID` `Validation failed` | `cfg_data` or item fields break §6 rules; all issues in `details[]` | Fix per `details[].code`/`path`; ask for user values; validate; new card |
| 400 `22023` `… Code: FA_NOT_PUBLISHED` | an `area` code (sent or kept) is not a published, active area | Show the codes; offer to remove them or use a published code |
| 400 `22023` `… Code: ACL_MANAGE_GRANT_REQUIRED` | create (or update of an unknown id) with `acl_required: true` | Create unrestricted; restrict later |
| 400 `22023` `Slug "<slug>" already exists with item_type "<other type>"…` | slug taken by another item type | Ask for a new slug |
| 409 `23505` `Slug "<slug>" already exists…` | slug taken by another data extension | Offer to read and update that one, or pick a new slug |
| 400 `22023` `Slug mismatch for id …` | update changed the slug | Send the current slug; slugs are immutable |
| 400 `ID should not be provided for creation. Use PATCH for updates.` | create got an id | Remove `data.id` / `parameters.id` |
| 403 `ACCESS_DENIED` | save- or delete-time permission refusal (see "Restricted items") | Explain the missing right; stop |
| 403 `42501` | `acl_required` change without manage rights | Explain; stop |
| 403 `Authorization failed. You don't have access to perform this action.` | missing `data_extension.<action>` role permission | Explain; stop |
| 404 `NOT_FOUND` | missing, deleted, or not viewable | Say "not found or not viewable"; don't infer which |
| 409 `CFG_ITEM_LOCKED` | the item is locked by configuration transport | Report the message (it names the source); this skill cannot override the lock. Updates touching only `enabled`, `full_path`, `parent_item_id`, `area` or `acl_required` still go through |
| 409 `23502` | update sent blank `full_path` or `enabled: null` | Omit the key instead |
| 500 | non-uuid id, a filter value the field cannot hold, server failure | Check ids and filter values; otherwise report and stop |

Common `details[].code` fixes: `INVALID_FIELD_DATA_TYPE` (use one of the seven types exactly), `INVALID_FIELD_ATTRIBUTE` / `INVALID_LAYOUT_FIELD_ATTRIBUTE` (lowercase, start with a letter, `[a-z0-9_]`), `DUPLICATE_FIELD_ATTRIBUTE`, `DUPLICATE_LAYOUT_ID`, `FIELD_TYPE_REQUIRES_ATTRIBUTE`, `INVALID_LAYOUT_SCHEMA_VERSION` (`"2.0"`), `INVALID_LAYOUT_TYPE` (`form`), `INVALID_DEX_LAYOUT_FIELD_TYPE`, `SLUG_DENORM_MATCH`, `VALUE` / `RESERVED_PREFIX_SYS` (slug), `REQUIRED` (`$.name` or a layout id), `INVALID_PICKLIST_PARAMETER_SHAPE`, `INVALID_CLIENT_RULE_OP`, `VALUE_REQUIRED_FOR_OP`, `VALUE_MUST_BE_ARRAY_FOR_OP`, `EXPRESSION_REQUIRED_FOR_EXPRESSION_LOGIC`, and the retired-key codes `LEGACY_FIELD_NAME`, `LEGACY_FIELD_TYPE`, `LEGACY_READ_ONLY`, `LEGACY_FLAT_PICKLIST_TRIO`, `LEGACY_ITEMS_ARRAY`, `LEGACY_KIND_DISCRIMINATOR`, `LEGACY_TOP_LEVEL_SCHEMA`, `LEGACY_UI_SCHEMA`, `ROOT_ATTRIBUTE_INVALID`, `FIELD_TARGET_ATTRIBUTE_INVALID`.

## Example call

Shape (`<cfg_data>` stands for the complete valid example above; `sales` must be a published, active area's code):
```
{ "operation": "create",
  "args": { "data": { "slug": "dex-customer-loyalty", "item_type": "data_extension", "name": "Customer loyalty",
    "description": "Loyalty tier and points on the customer record", "area": ["sales"],
    "cfg_data": <cfg_data> } } }
```
Response (key part): `"meta": { "action": "insert", "id": "7c9e6679-7425-40de-944b-e07fc1f90ae7", "slug": "dex-customer-loyalty", "version": 1, "item_type": "data_extension" }`, `"status": 201`.

## Pitfalls

- **Update on an unknown id creates** an item with that id (200, `meta.action` `insert`), and an id removed by `delete_permanently` is unknown, so an update on it creates a new item rather than restoring the old one. Only a deleted item still on record (`isDeleted: true`) answers 404 and is not revived (§8.6). Always read first, and stop on 404.
- **Every update adds 1 to `version`**, even with no change; there is no optimistic lock: last writer wins.
- **Create keeps surrounding whitespace in `name`; update trims** text fields, and a blank value clears (`name` → `REQUIRED`, `full_path` → 409, `description` → cleared).
- **`target_domain`, `target_attribute` and picklist slugs are not checked for existence** at save: a typo saves fine and breaks later. Confirm them with the user.
- **Several `cfg_data` parts are stored without checks** (labels, controls, flags, grid placement, section names, rule slugs, unknown keys); check them yourself.
- **Lists include deleted items still on record** (`isDeleted: true`) and restricted items; `get` never returns deleted ones.
- **`parentItemId` is always `null` on reads**, whatever is stored.
- **Strict tool input**: the doc says the server drops unknown `data` keys, but this tool rejects unknown keys in `args`, `args.data` and `args.parameters`. Send only listed keys.
- **`sortModel` / `filterModel`**: the doc describes JSON strings on the wire; this tool takes them as an array/object and encodes them itself. Don't pre-encode.
- **The 409 slug message says `Provide _parameters.id to update`**: with this tool, update means `operation: "update"` with `args.id`.
- **Delete does not check references** (§8.7): processes or rule sets using the slug keep a dangling reference.
