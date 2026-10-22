---
name: manage-form
description: Find, read, list, create, update, disable, publish and resolve Pivotly forms (config items of item_type form that lay out how one domain record renders) through the Pivotly MCP tool config-item_form. Use it whenever someone mentions a Pivotly form, a form layout, form sections or fields, a Form App form, or says things like create a form for service requests, add a status field to frm-service-request, make the client field a dropdown from pkl-clients, hide the notes section unless status is closed, place the checklist data extension on the form, which forms do we have, find the form with slug ..., publish the form, is the form published, what is live for this form, why does my Form App page show the old form, what will the user see on this form, resolve frm-service-request, disable that form, Validation failed INVALID, VALIDATION_FAILED, LEGACY_DEX_CONTROL, DUPLICATE_LAYOUT_ID, has no active publication - even when Pivotly isn't named.
category: core
---

```skill
category: core
```

# Manage Pivotly forms

Section numbers (§) cite the internal Form REST API reference (revision 2026-10-21). That document is not shipped with this skill; everything needed to act is below.

## Safety / confirmation policy

- **Only the MCP tool.** Every action goes through `config-item_form`. Never call the REST API directly, build URLs or use curl; REST paths below are citations only.
- **Never handle credentials.** Never ask for, accept or send tokens, hosts, tenant ids or keys. The tenant comes from the MCP connection (`x-tenant-id` request header); request headers are not tool inputs.
- **Confirm every write.** `create`, `update`, `soft_delete` and `publish` each get their own ⚠️ Review card, and the call happens only after the user approves that card. One approval covers one call, never a chain.
- **One stage, one gate; never advance a stage unasked.** Saving (`create`, `update`) and going live (`publish`) are separate stages. "Create a form" ends at the saved result: report it and *offer* publish. Even "create and publish it" said in one breath is two cards: the publish card comes after the save result is on screen and shows what was saved.
- **Saving is not publishing.** A save changes only the stored definition. Pages and resolve read the **published copy**, which changes only when `publish` runs (§1, §9.1). Say so whenever you report a save.
- **Never guess ids or slugs.** Use an `id` only when a tool result in this conversation returned it, and a slug only when the user stated it or a result returned it. If a name matches several forms, or none, ask; never pick one.
- **Read before update.** Call `get` on the id in this conversation before any `update`: an `update` to an id that does not exist **creates** a new form with that id (§8.6).
- **Resolve gaps before the card.** Ask for any missing value (slug, domain, attribute, section) first; the card shows the final payload, never a placeholder.
- **Never retry a failed save unchanged.** Save failures are HTTP 500 but not transient (§4.4); fix the payload, show a new card, then call.
- Every ⚠️ step renders the Review card with `show_widget`; Markdown only when that tool is unavailable or the call fails.

## Review card

Every ⚠️ step shows this card and waits for the reply. Never call the tool before it.

**Render procedure (required, in this order):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]` (platform `desktop` unless the client is mobile), silently.
3. Call `show_widget` with the HTML card below and a specific `title` such as `review_create_frm_service_request`.
4. End the turn. Don't restate the card in prose (one short line at most). Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback. Never put `<details>` or HTML in the fallback.

**Plain words** (visible summary and All settings only; Markdown preview and JSON keep exact names)

| Source value | Say |
|---|---|
| entity `type` `field` | field `<label or attribute>` |
| `pivotly:dex` | data-extension slot `<dex_slug>` |
| `action` / `action_group` | action `<action_slug>` / action group |
| `pivotly:record_header`, `pivotly:action_bar`, other `pivotly:` widgets | the widget name in words (record header, action bar, …) |
| `layout:divider` / `layout:spacer` | divider / spacer |
| section `cols`, layout `default_columns` | `<n>` columns |
| field `required: true` | required |
| field `visible: false` | hidden by default |
| field `enabled: false` | locked |
| field `picklist.slug` | picks from `<slug>` |
| field `source_locked: true` | display-only |
| field `source_attribute` | shows column `<source_attribute>` |
| field `format` | display hints (stored, not applied) |
| field `constraints` | value rules (stored, not enforced) |
| `form_type` `entry` / `edit` / `detail` | the doc's term: entry / edit / detail form |
| `data_source.source_type` `domain` / `data_view` | reads records from domain `<slug>` / from data view `<slug>` |
| rule `logic` `all` / `any` / `expression` | when all conditions match / when any condition matches / when the expression matches |
| output `visible` / `required` / `enabled` | show or hide / make required / unlock or lock |
| output `clear_value: true` | clears the value |
| output `picklist` | switches the picklist to `<slug>` |
| `enabled: false` on the item | disabled |

`control`, condition `op` (`eq`, `in`, `is_null`, …), action `variant` and `ineligible_behavior`, and action group `source` are shown as the doc's term.

**Icon:** form → `ti-forms` (Tabler outline).

**Summary column headers:**
- `create` and `update` → "Section · field" | "Type · options". **One row per section and one row per entity, in layout order**: a section row first (left: section `title`, else `name`; right: "Section · `<cols>` columns · `<n>` entities"), then one row for each of its entities (left: the entity `label`, else `attribute`, else `name`; right: the plain type and flags, e.g. "Field `status` · required · picks from pkl-status", "Data-extension slot dex-completion-checklist", "Action act-close-request"). Client rules follow as rows "Rule `<slug>`" | "When status `eq` closed → section Notes: show".
- On `update`, add ` · new`, ` · changed` or ` · removed` to each row that differs from the stored definition, and list removed sections and entities too.
- `soft_delete` and `publish` → "Setting" | "Value".

**Visible part per operation:**

| Operation | Title · subtitle | Settings line | Warning line | Proceed button |
|---|---|---|---|---|
| `create` | `name` · "New form · {description or slug}" | "{form_type} form · for {target_domain} · {n} sections · {n} client rules" | "Not published yet. The slug {slug} is permanent: it cannot change and stays taken even after disable." | Create form ↗ |
| `update` | `name` · "Update · version {v} → {v+1}" | as create | "Replaces the whole stored definition. The published copy does not change until you publish again." | Update form ↗ |
| `soft_delete` | `name` · "Disable · version {v} → {v+1}" | — | "Only disables the saved form. Its published copy stays live, and there is no unpublish." | Disable form ↗ |
| `publish` | `name` · "Publish · version {v}" | "Replaces the published copy{, published version {p}} with version {v}" | "Pages and resolve use this copy at once. There is no unpublish." | Publish form ↗ |

`soft_delete` rows: Slug, Current version, Enabled now → after (Yes → No). `publish` rows: Slug, Saved version, Currently published version (from `get_publication`, or "never published"), Enabled.

**HTML card** (the `widget_code` for `show_widget`; theme colors only through CSS variables, font weights 400/500 only; one header pair, then one summary row pair per section, entity and rule). Keep the `<style>` block and the closing `<script>` exactly as written; fill only the `{…}` parts:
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
    <span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">{Section · field, or Setting}</span><span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">{Type · options, or Value}</span>
    <span style="color:var(--text-secondary)">{Row label}</span><span style="font-weight:500">{Plain type} · {flags}</span>
  </div>
  <p style="font-size:13px;color:var(--text-secondary);margin:14px 0 0">{settings line}</p>
  <p style="font-size:13px;color:var(--text-warning);margin:6px 0 0">{warning, one line}</p>
  <div style="display:flex;gap:8px;margin-top:14px">
    <button onclick="sendPrompt('Yes, {operation} {target}')">{Verb} form ↗</button>
    <button onclick="sendPrompt('I want to change something in {target}')">Request changes ↗</button>
  </div>
</div>
<details class="rc-panel"><summary>All settings</summary>
  <p class="rc-group">{Group: Identity, Record source, Layout, Client rules}</p>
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
- **All settings:** every other value, nothing left out, one label | value row each, grouped: Identity (slug, name, description, full_path, parent_item_id, enabled, form_type, process_slug), Record source (`target_domain`, `data_source`), Layout (`layout_type`, `default_columns`, `action_bar_position`, then each section and its entities in order with every key they set: control, default, picklist slug, parameters and `record_label_attribute`, grid position, `format` and `constraints` sub-keys, `source_attribute`, `source_locked`, action keys), Client rules (one row per rule and output, `clear_value` and output `picklist` included).
- **Markdown preview:** rendered tables with exact names in `<code>`: one for layout entities (section `id`, then every key any entity in the payload sets, in this order: `id`, `name`, `type`, `attribute`, `dex_slug`, `label`, `control`, `required`, `visible`, `enabled`, `default_value`, `picklist`, `format`, `constraints`, `source_attribute`, `source_locked`, `action_slug`, `variant`, `color`, `ineligible_behavior`, `source`, `col`, `row`, `col_span`, `row_span`, then any other key), one for sections (`id`, `name`, `title`, `cols`), one for `client_rules` (`slug`, `logic`, `expression`, conditions, output with `target_type`, `target_id`, `visible`, `required`, `enabled`, `clear_value`, `picklist`), one key | value table for the remaining keys. "—" for unset.
- **JSON:** the exact `{ "operation", "args" }` that will be sent. It stays folded away until the user opens it.

**Markdown fallback (only when the render procedure can't run):**
> **{Target display name}**
> {What happens} · {description}
>
> | Section · field | Type · options |
> |---|---|
> | {Section or entity label} | **{Plain type} · {flags}** |
>
> {settings line} · {warning}
>
> Reply **yes** to {verb} the form, or **show settings** / **show markdown** / **show JSON** to see more.

On request: settings as a two-column Markdown table (Setting | Value), markdown as rendered Markdown tables with exact names in backticks, JSON in a fenced ` ```json ` block.

## Mental model

- A **form** is a versioned config item (`item_type` `form`) that lays out how one domain record renders: `cfg_data.layout.sections[].fields[]` places fields, widgets and data-extension slots on a grid; `cfg_data.client_rules[]` show, hide, require, lock or clear sections and fields from other values; `cfg_data.data_source` and `cfg_data.target_domain` say where an existing record is read from and which domain the form belongs to.
- Identity: `id` (UUID, platform-generated) or `slug` (unique across every config item of every type, permanent; convention `frm-`, not enforced).
- Lifecycle: create (version 1) → update (version +1 each save) → **publish** (validates the saved definition and copies it into the form's single published copy) → resolve (reads only the published copy). Disable (`soft_delete`) sets `enabled` false and nothing else.
- **There is one published copy per form, no publication history and no unpublish.** Publishing again replaces it. Disabling the form does **not** withdraw its published copy: pages and resolve keep using it (§8.7, §10.1).
- **Who uses a form.** A Form App page names a form by slug in its render settings, authored with the app page skill (`config-item_app-page`). The form **must be published** before a page uses it: a page whose form is not published fails at resolve with 404. **Publishing an app or an app page neither publishes nor checks the forms it names**; publish each form with this tool (§1, §9.1, §14).
- **The Portal form editor** writes keys the platform stores without checking: `format`, `constraints`, `source_attribute` and `source_locked` on fields, and `clear_value` and `picklist` on client-rule outputs. They are accepted and stored as sent, and returned by every read (§6.6, §6.7.2, §14).
- **Not in this tool:**
  - **Submitting a filled form.** Records are written through the transact-core-data skill, not here (§1, §14).
  - **Resolving for an existing record id.** Only a new, empty record can be resolved here (`resolve`).
  - **Process-bound forms** (page bindings of type `pe_selection`, resolved per process stage): out of scope for now. Say so and stop.

## Prerequisites

- The Pivotly MCP connection is set up and authorized. The caller needs the `form` permission verb for the call: `list` (filter, list), `view` (get, get_by_slug, get_publication), `create`, `change` (update), `delete` (soft_delete), `publish`, and `resolve` or `view` (resolve). A missing verb returns 403 `{"error":"Authorization failed. You don't have access to perform this action."}` (§3.2).
- A 401 (`Missing bearer token`, `Token validation failed`, `USER_NOT_IN_IAM`, …) or 500 `Failed to check authorization via …` is a connection problem: tell the user to reconnect or check the connection; don't retry with other inputs.

## Tool: `config-item_form` (Pivotly MCP server)

Side effects: `filter`, `get_by_slug`, `get`, `list`, `get_publication` and `resolve` are read-only. `create`, `update` and `soft_delete` save ⚠️ (Review card first); `publish` makes the saved definition live ⚠️ (its own Review card, after the save result). There is no dry-run operation.

| Input | Type | Required | Notes |
|---|---|---|---|
| `operation` | string enum `filter` \| `get_by_slug` \| `get` \| `list` \| `create` \| `update` \| `soft_delete` \| `publish` \| `get_publication` \| `resolve` | yes | |
| `args` | object | no (omitted = `{}`) | The operation's fields below. Unknown keys are rejected. |

**Result:** the raw API response, prefixed by `upstream_status: <n>`. A failure comes back flagged as an error with the whole body: always read `error`, `status`, `message`, `error_code` and `details`. Input the tool itself refuses comes back as an error starting `invalid input:` with each problem's path and rule (e.g. `args.data.cfg_data.layout.sections.0.fields.0.type: LEGACY_DEX_CONTROL: …`); nothing was sent. Fix it and show a new card.

### `filter` — exact column filters (§8.1)

| `args` key | Type | Required | Notes |
|---|---|---|---|
| `itemType` | const `"form"` | yes | |
| `id`, `createdBy`, `modifiedBy`, `parentItemId` | string | no | Exact match; a non-UUID fails 500. |
| `slug`, `name`, `description`, `fullPath` | string | no | Exact, case-sensitive. |
| `version`, `depth` | number | no | Exact match. |
| `enabled`, `isDeleted` | boolean, or `"true"` / `"false"` / `"1"` / `"0"` (any case) | no | |
| `page` | integer ≥ 1 | no | **1-based**, default `1`. |
| `limit` | integer ≤ 100 | no | Default `25`; `0` returns `[]`; negative fails 500. |

Output: `data` is a bare array of read records (no `pagination`, no ordering). Disabled forms included. Errors: 500 `Failed to fetch config items by columns`.

Example: `{ "operation": "filter", "args": { "itemType": "form", "slug": "frm-service-request" } }`

### `get_by_slug` — read by slug (§8.2)

`args.slug` (string, required). Output: one read record, `message` `Config item retrieved successfully`. Errors: 404 `form with slug "<slug>" not found`; 500 `Failed to fetch config item by slug`.

### `get` — read by id (§8.3)

`args.id` (UUID, required). Output: one read record. Errors: 404 `Config item not found`; 404 `Config item type mismatch: expected form, got <type> not found`; 500 `Failed to fetch config item` (not a UUID, or a read failure).

### `list` — paginated, sorted, searchable (§8.4)

| `args` key | Type | Required | Default | Notes |
|---|---|---|---|---|
| `fetchType` | `paginated` \| `list` | no | `paginated` | `list` returns every match; `page` / `pageSize` are then not sent. |
| `page` | integer ≥ 0 | no | `0` | **0-based** here. |
| `pageSize` | integer 1–100 | no | `25` | |
| `slugContains` | string | no | | Case-insensitive substring of `slug`; `%` and `_` are wildcards. |
| `search` | string | no | | Case-insensitive substring of `name` or `slug`; same wildcards. |
| `sortModel` | array of `{ "field", "sort": "asc" \| "desc" }` | no | `createdAt` desc | Structured, not a JSON string; the tool JSON-encodes it. |
| `filterModel` | array of `{ "field", "operator", "value"? }`, or `{ items?, logicOperator?, quickFilterValues?, quickFilterLogicOperator? }` | no | | Structured, not a JSON string; the tool JSON-encodes it. Grammar in Shared mechanics. |

Output: `data` array of read records plus `pagination` `{ "page", "page_size", "total_records" }`. Errors: 500 `Failed to fetch config items`.

Example: `{ "operation": "list", "args": { "search": "service", "sortModel": [{ "field": "name", "sort": "asc" }] } }`

### `create` ⚠️ (§8.5)

Side effect: inserts a new form; it is **not published**. Review card first.

| `args.data` key | Type | Required | Notes |
|---|---|---|---|
| `slug` | string | yes | `^[a-z][a-z0-9_-]{0,127}$` (≤ 128), not starting with `sys_`, unused by every config item. Convention `frm-`. Permanent. |
| `item_type` | string | yes | Exactly `"form"`. |
| `cfg_data` | object | yes | `{}` is valid; every key sent must pass "cfg_data rules". |
| `name` | string ≤ 255 | no | Absent or `""` → the slug. |
| `description` | string ≤ 1000 or null | no | |
| `parent_item_id` | UUID | no | Existence not checked. |
| `full_path` | string ≤ 500 | no | Absent or `""` → the slug. |
| `enabled` | boolean or null | no | Absent or `null` → `true`. |
| `version` | positive integer | no | Ignored (server-set); don't send it. |
| `id` (and `args.parameters.id`) | | never send | Refused: `ID should not be provided for creation. Use PATCH for updates.` |

Output 201: `data` is the save record (snake_case), `meta` `{ "action": "insert", "id", "slug", "version": 1, "item_type": "form" }`, `message` `success`. Keep `meta.id`. Not idempotent: a repeat fails `23505`.

Example: `{ "operation": "create", "args": { "data": { "slug": "frm-service-request", "item_type": "form", "name": "Service request", "cfg_data": { "target_domain": "service_requests", "form_type": "edit", "layout": { "layout_type": "form", "sections": [ { "id": "s_main", "name": "main_section", "fields": [ { "id": "f_title", "name": "title_field", "type": "field", "attribute": "title", "label": "Title", "required": true } ] } ] } } } } }`

### `update` ⚠️ (§8.6)

Side effect: replaces the stored definition, version +1. The published copy does not change. Review card first.

| `args` key | Type | Required | Notes |
|---|---|---|---|
| `id` | string (UUID) | yes | From a result in this conversation. |
| `data.slug` | string | yes | The stored slug (it cannot change). |
| `data.item_type` | string | yes | `"form"`. |
| `data.cfg_data` | object | yes | The **complete** definition: it replaces the stored one wholesale. |
| `data.name` | string ≤ 255 | no | Absent keeps; blank fails `REQUIRED` at `$.name`. |
| `data.description` | string ≤ 1000 or null | no | Absent keeps; blank or `null` clears. |
| `data.parent_item_id` | UUID | no | Absent keeps; cannot be cleared. |
| `data.full_path` | string ≤ 500 | no | Absent keeps; blank fails `23502`. |
| `data.enabled` | boolean | no | Absent keeps; `true` re-enables; `null` fails `23502`. |
| `data.version` | positive integer | no | Ignored (no version check); don't send it. |
| `data.id`, `parameters.id` | UUID | no | Must equal `args.id` exactly (same letter case). |

Output 200: save record; `meta.action` `update`, or `insert` when the id was unknown (a new form was created). Last writer wins; no version check.

### `soft_delete` ⚠️ (§8.7)

`args.id` (required); `args.data` optional (`cfg_data`, `slug`, `name`, `description`, `parent_item_id`, `full_path` are merged as in update; `item_type`, `id`, `enabled`, `version` and `parameters.id` are ignored). Side effect: `enabled` false, version +1. The form stays readable and listed, its slug stays taken, and **its published copy stays live**: `publish`, `get_publication` and `resolve` keep working. Without `cfg_data`, the stored definition is validated again and can fail `INVALID`. Errors: 404 `Config item not found`; 409 `Config item '<id>' is already deleted`.

### `publish` ⚠️ (§9.1)

`args.slug` (required). Validates the **saved** definition again and replaces the form's single published copy. A disabled form publishes too. Output 200: `data` `{ form_slug, version, domain, data_source_type, data_source_slug, published_at, component_manifest: { domains, data_views, picklists, data_extensions, actions, templates } }`, `message` `Form "<slug>" published.`. Ignore `meta.publisher`. Errors: 404 `NOT_FOUND` `Form "<slug>" not found.`; 400 `VALIDATION_FAILED` `Form validation failed.` with every problem in `details[]` (same sub-codes as save).

### `get_publication` — the published copy (§10.1)

`args.slug` (required). Output 200: the published record (`form_slug`, `version`, `cfg_item_version`, `published_at`, `published_by`, `form_cfg`, `component_manifest`, `validation_result`, …), `message` `Form publication retrieved`; or `data: null`, `message` `Form has no active publication`, when the form was never published (or does not exist). Compare `version` with the saved form's `version` to tell whether saved changes are unpublished. `validation_result.warnings[]` holds publish-time warnings (`DEX_HAS_ATTRIBUTE`).

### `resolve` — what a new record's form looks like (§10.2)

`args.slug` (required). Resolves the **published** copy against an empty record; no other input is possible (the tool sends no body). Output 200: `data` `{ form_slug, target_domain, record: {}, form, field_state, meta }`:
- each `field` entity in `form` gains `visible` (default `true`), `required` (default `false`), `enabled` (default `true`) and `picklist` (the binding plus `source_type`, `label_attribute`, `value_attribute`, `description_attribute`, `parameters`, `values`, or `null`); its other keys (`format`, `constraints`, `source_attribute`, `source_locked`, …) come back unchanged; `field_state` repeats the four by attribute;
- static picklists list all options; dynamic ones (`domain_query`, `data_view`) give none for an empty record;
- each `pivotly:dex` slot gains `active`, `visible`, `enabled`, `required` and `resolved_dex`; an unresolvable data extension sets `resolution_status` `unresolved` or `invalid` and never fails the call;
- `client_rules` come back unchanged (resolve does not evaluate them);
- `data.meta.warnings[]` lists picklists that could not be resolved (`STATIC_PICKLIST_RESOLVE_FAILED`, `PICKLIST_CURRENT_VALUE_RESOLVE_FAILED`). Ignore `meta.function`.

Errors: 404 `Form "<slug>" has no active publication. Publish the form first. not found` (never published); 500 with a storage `error_code` when a published `visible`/`required`/`enabled` value is not a boolean.

Resolving against an **existing record id** is not offered by this tool; say so instead of improvising.

## cfg_data rules (§6)

Checked on every save and again on publish. No key is required: `{}` is a valid form. Unlisted top-level keys are stored as sent.

- **Top level:** `form_type` `entry` | `edit` | `detail`; `cfg_data.slug`, when set, must equal the item slug; `target_domain` and `process_slug` are not checked. **Never send `fields`, `field_defaults` or `_runtime`.** A key sent as JSON `null` counts as present: `null` for `data_source`, `layout`, `layout.sections`, a section's `fields`, `client_rules` or `picklist.parameters` fails `TYPE`.
- **`data_source`:** `{ source_type?: domain | data_view, slug? }` only (blank `source_type` means `domain`); `column_mapping` is retired.
- **`layout`:** `{ layout_type?: form | table, default_columns?, action_bar_position?, sections? }`; `meta` is retired. The Form App uses the section's `cols`, else `default_columns`, else 2 columns.
- **Section:** `{ id!, name!, title?, cols?, fields? }`; `items`, `rows` and `condition` are retired.
- **Entity** (`sections[].fields[]`): `{ id!, name!, type!, col?, row?, col_span?, row_span? }` (grid position, 1-based; spans default to 1; an entity without `col`/`row` flows left to right). `type` is one of `field`, `pivotly:dex`, `action`, `action_group`, `pivotly:record_header`, `pivotly:stage_navigator`, `pivotly:related_tasks`, `pivotly:template_display`, `pivotly:data_extension_host`, `pivotly:stage_readiness_checklist`, `pivotly:action_bar`, `layout:divider`, `layout:spacer`, `pivotly:record_attachments`. `type: "dex"` is retired (use `pivotly:dex`); `kind` is retired.
  - `field`: `attribute!`, plus `label?`, `control?`, `visible?`, `required?`, `enabled?`, `default_value?`, `picklist?`, `format?`, `constraints?`, `source_attribute?`, `source_locked?`. These are all the keys a field carries. Send `visible`/`required`/`enabled` as JSON booleans: they are not checked at save, and a non-boolean breaks resolve. `read_only` and the flat `picklist_slug` / `picklist_parameters` / `picklist_source_type` are retired.
  - **Editor keys on a field** (not validated, stored as sent): `format` (presentation hints: `min_rows`, `max_rows`, `trim`, `transform` `upper` | `lower` | `title`, `step`, `decimal_places`, `currency_code`, `percent`, `default_to_today`, `display_format`, `allow_clear`, `multiple`); `constraints` (`min`, `max`, `max_length`, `pattern`), which **nothing enforces**, neither the platform nor the Form App; `source_attribute` (the record column the Form App shows or pre-fills from instead of `attribute`; `null` = no source value); `source_locked` (`true` = display-only in the Form App).
  - `picklist`: `null` or `{ slug?: ^[a-z][a-z0-9_-]{0,127}$, record_label_attribute?: an attribute name or dot path, parameters?: [{ name: ^p_[a-z][a-z0-9_]*$, value: string }] }`. A parameter `value` must be a string; `null` fails.
  - `pivotly:dex`: `dex_slug!` (slug pattern; once per form); the data extension's existence is not checked. An `attribute` on it is only a warning.
  - Other entity types are open: extra keys are stored and returned as sent. The editor writes `action_slug`, `variant`, `color` and `ineligible_behavior` (`lock` | `hide`) on `action`, and `source` (`auto` | `explicit`) on `action_group`; a non-empty `action_slug` goes into the published copy's component manifest. The Form App shows actions as placeholders.
- **These values are strings.** Section `id`/`name`, entity `id`/`name`, field `attribute`, `dex_slug`, `picklist.slug`, `cfg_data.slug` and output `target_id` must be **strings** (`"s_main"`, not `5`); the required ones must be non-empty.
- **Unique across the layout:** every section id and entity id together (`DUPLICATE_LAYOUT_ID`), and every `dex_slug` (`DUPLICATE_DEX_SLUG`).
- **Client rule:** `{ slug?, logic?: all | any | expression, expression?, conditions?, output? }`; with `logic` `expression`, `expression` is required and must be non-empty. Condition `{ id?: ^c[0-9]+$, attribute?, op?, value? }` with `op` one of `eq`, `neq`, `ne`, `gt`, `gte`, `lt`, `lte`, `in`, `not_in`, `is_null`, `is_not_null`, `contains`, `starts_with`, `exists`, `not_exists`. Output `{ target_type!: section | attribute, target_id!, visible?, required?, enabled?, clear_value?, picklist? }`; `clear_value` (the Form App clears the target's value) and `picklist` (`{ slug?, parameters? }`, used instead of the target's own) are editor keys, not validated, stored as sent. Client rules are evaluated by no endpoint here.
- **Unknown keys** are rejected in `data_source`, `layout`, sections, `field` and `pivotly:dex` entities, picklist parameters, client rules, conditions and outputs.
- Not checked anywhere: whether `target_domain`, data views, picklists, data extensions, attributes or action targets exist.

**Pre-flight check before every create/update card:** walk the list above; fix what you can, ask about the rest.

## Shared mechanics

- **Key styles are mixed, by layer; copy each as written.** Request bodies are snake_case (`cfg_data`, `item_type`, `full_path`). Read records (`filter`, `get_by_slug`, `get`, `list`) are camelCase (`cfgData`, `itemType`, `isDeleted`, `fullPath`). Save and publication records are snake_case.
- **Building an update from a read:** take `data.cfgData` from `get`, **delete `_runtime` from it if present**, apply the change, and send it as `data.cfg_data` with `data.slug` from the read. **Keep every key you are not changing**, the editor keys included (`format`, `constraints`, `source_attribute`, `source_locked` on fields; `clear_value` and `picklist` on outputs; the action keys): the update replaces the whole definition, so a key left out is lost. The same goes for a create copied from another form (also drop `slug` inside `cfg_data` or set it to the new slug).
- **If the tool refuses a key that came from the read** (an unknown key on a field entity, say), show the user the key and its value and ask before removing it; never drop it silently.
- **Read record `parentItemId` is always `null`**, even when a parent is stored; save records show the real `parent_item_id`.
- **Large integers:** integers of 16+ digits inside `cfg_data` come back as strings.
- **Envelope:** success `{ data, meta, status, error: false, message?, pagination? }`; error `{ data: null, meta, status, error: true, message, details?, error_code? }`. The 403s are a bare `{ "error": "…" }`.
- **filterModel:** items `{ "field", "operator", "value"? }` combined by `logicOperator` (`and` default, or `or`); `value` is a string, number, boolean, null, string[] or number[]. Fields: `id`, `itemType`, `isDeleted`, `version`, `enabled`, `parentItemId`, `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`. Operators: `equals`, `is`, `=`, `doesNotEqual`, `not`, `!=`, `>`, `after`, `>=`, `onOrAfter`, `<`, `before`, `<=`, `onOrBefore`, `contains`, `doesNotContain`, `startsWith`, `endsWith`, `isEmpty`, `isNotEmpty`, `isAnyOf`. Quick filter terms match `name`, `slug`, `description` or `fullPath`.
- **Is it live?** `get` (saved `version`) vs `get_publication` (published `version`): different numbers, or `data: null`, mean the page still shows an older copy or nothing.

## Error codes (§11)

**Branch on `error_code`, not the HTTP status.** Every save rejection is HTTP 500; publish validation is 400.

| Code / message | Meaning | Next action |
|---|---|---|
| `invalid input: …` (from the tool) | The tool refused the input; nothing was sent | Fix the named path, new card |
| 400 request validation (`details[]` with `field`) | A field breaks the request shape | Fix the named field |
| 400 `ID should not be provided for creation. Use PATCH for updates.` | An id was sent on create | Drop it |
| 400 `ID mismatch between URL and body.` | A body id differs from `args.id` | Send ids exactly as returned |
| 403 bare `{ "error": … }` | Missing permission verb | Tell the user; don't retry |
| 404 `Config item not found` / `form with slug "…" not found` | No such form | Re-check with `list` |
| 404 `NOT_FOUND` `Form "<slug>" not found.` (publish) | No saved form with that slug | Re-check the slug |
| 404 `… has no active publication. Publish the form first. not found` (resolve) | Never published | Offer Publish a form (its own card) |
| 409 `Config item '<id>' is already deleted` | The item was deleted elsewhere | Stop; tell the user |
| 400 `VALIDATION_FAILED` + `details[]` (publish) | The saved definition breaks §6 | Explain each entry, fix with `update`, then publish again |
| 500 `INVALID` + `details[]` (save) | The definition breaks §6 | Explain each entry, fix, new card |
| 500 `22023` `Slug "…" already exists with item_type "…"` / `Slug mismatch …` / `Item type conflict …` | Slug taken by another type; slug changed; id of another type | Choose another slug / keep the stored slug / check the id |
| 500 `23505` `Slug "…" already exists. …` | Slug taken by another form | Choose another slug, or update that form |
| 500 `23502` | `enabled: null` or blank `full_path` on update | Send a boolean / a value |

`details[]` entries are `{ path, code, detail, severity, remediation, current?, proposed? }`. Sub-codes: `REQUIRED`, `VALUE`, `RESERVED_PREFIX_SYS`, `TYPE`, `INVALID`, `SLUG_DENORM_MATCH`, `LEGACY_TOP_LEVEL_FIELDS`, `LEGACY_FIELD_DEFAULTS`, `INVALID_FORM_TYPE`, `INVALID_DATA_SOURCE_TYPE`, `LEGACY_COLUMN_MAPPING`, `LEGACY_META_WRAPPER`, `INVALID_LAYOUT_TYPE`, `DUPLICATE_LAYOUT_ID`, `DUPLICATE_DEX_SLUG`, `LEGACY_ITEMS_ARRAY`, `LEGACY_SECTION_ROWS`, `LEGACY_SECTION_CONDITION`, `INVALID_FIELD_TYPE`, `LEGACY_DEX_CONTROL`, `LEGACY_KIND_DISCRIMINATOR`, `FIELD_TYPE_REQUIRES_ATTRIBUTE`, `LEGACY_READ_ONLY`, `LEGACY_FLAT_PICKLIST_TRIO`, `INVALID_PICKLIST_SLUG`, `INVALID_RECORD_LABEL_ATTRIBUTE`, `INVALID_PICKLIST_PARAMETER_SHAPE`, `DEX_REQUIRES_DEX_SLUG`, `INVALID_CLIENT_RULE_LOGIC`, `EXPRESSION_REQUIRED_FOR_EXPRESSION_LOGIC`, `INVALID_CONDITION_OP`, `INVALID_CONDITION_ID`, `INVALID_TARGET_TYPE`. Each maps to a rule in "cfg_data rules".

## Workflows

**Find a form**
1. A slug → `get_by_slug`. A name or part of one → `list` with `search`. One match → show name, slug, id, version, enabled, form type and sections in plain words; several or none → show them and ask.

**Create a form**
1. Collect: purpose, `target_domain`, form type, record source, sections and fields (attribute, label, required?), widgets and data-extension slots, rules, and the slug (suggest `frm-<name>`; confirm it, it is permanent).
2. Build `cfg_data` with string ids and names, run the pre-flight check, fix or ask.
3. ⚠️ `create` → Review card (render, then wait).
4. On yes: call; report `meta.id`, slug, version 1, and that it is **not published yet**. STOP here. Offer: Publish a form.

**Update a form**
1. Resolve the form and `get` it by id.
2. Take the full `cfgData`, **drop `_runtime`**, apply the change and keep everything else as read (editor keys included), then run the pre-flight check.
3. ⚠️ `update` (id, stored slug, `item_type`, complete `cfg_data`) → Review card (render, then wait), with each changed row marked.
4. On yes: call; report the new version and that the published copy is unchanged until `publish`. STOP here. Offer: Publish a form.

**Publish a form** (a separate request, or a separate yes after a save result)
1. `get` the form and `get_publication` its slug, to show the saved version and the currently published one.
2. ⚠️ `publish` → Review card (render, then wait), built from the saved form, not from an earlier draft.
3. On yes: call. Then `get_publication` and report what is live: its `version` and `published_at`. On `VALIDATION_FAILED`: explain each `details[]` entry and offer an update (its own card), then publish again.

**Get a form onto a Form App page**
1. The form must be **published** (Publish a form). Check with `get_publication`.
2. Bind it on the page with the app page skill (`config-item_app-page`), and publish the page or app there. Publishing the page or app does not publish or check the form.

**Disable a form**
1. `get` it; if already disabled, say so and ask.
2. ⚠️ `soft_delete` → Review card (render, then wait), saying the published copy stays live.
3. On yes: call; report `enabled` false. There is no unpublish; to stop a page using the form, change the page's binding (app page skill).

**Preview what a user sees** → `resolve` (new, empty record only); show sections, fields, required/hidden flags, picklist options and slot states in plain words. It shows the **published** copy; if `get` and `get_publication` versions differ, say the preview is not the saved draft.

## User phrasing → call

| User says | Call |
|---|---|
| "show me frm-service-request" | `get_by_slug` `{ slug }` |
| "which forms do we have", "find the request form" | `list` `{}` / `list` `{ search }` |
| "create a form for service requests" | Create a form |
| "add a status field", "make client a dropdown from pkl-clients", "place the checklist extension" | Update a form |
| "hide notes unless status is closed", "clear the reason when status changes" | Update a form (`client_rules`, output `clear_value`) |
| "make the client name display-only from the view" | Update a form (field `source_attribute`, `source_locked`) |
| "limit title to 120 characters" | Update a form (`constraints.max_length`), and say nothing enforces it |
| "publish it", "make it live" | Publish a form |
| "is it published", "what is live", "why does the page show the old form" | `get` + `get_publication`, compare versions |
| "what will the user see" | `resolve` `{ slug }` |
| "resolve it for record 9d2f…" | Say it is not available through this tool; offer `resolve` for a new record |
| "submit / save this filled form" | Not this tool: use the transact-core-data skill |
| "unpublish it", "take it offline" | Explain there is no unpublish; offer to change the page binding (app page skill) |
| "delete / disable it" | Disable a form; say the published copy stays live |
| "the page uses a process (pe_selection)" | Out of scope for now; say so |

## Pitfalls

- **Saved ≠ published.** Every save leaves the published copy as it was; pages and resolve change only after `publish`.
- **App or page publish doesn't cover forms.** A page bound to an unpublished form saves and publishes, then fails to resolve (404).
- **No unpublish; disable doesn't withdraw.** A disabled form keeps its published copy, and resolve still serves it.
- **`_runtime` from a read** must be removed before you resend `cfg_data`; the tool refuses it.
- **Editor keys are kept, not enforced.** `format`, `constraints`, `source_attribute`, `source_locked`, `clear_value` and output `picklist` are stored as sent; keep them on update. `constraints` are checked by nothing, so never tell the user a value limit is enforced.
- **Numbers where strings belong are refused:** section/entity `id` and `name`, `attribute`, `dex_slug`, `picklist.slug`, `cfg_data.slug` and output `target_id` are strings.
- **Update to an unknown id creates** a form with that id (`meta.action` `insert`). Always `get` first.
- **`cfg_data` replaces wholesale** on update.
- **Slugs are permanent** and stay taken after disable.
- **Two `page` meanings:** 1-based for `filter`, 0-based for `list`.
- **Field flags must be booleans:** `"maybe"` saves and publishes, then breaks resolve with a 500.
- **An empty `expression`** with `logic` `expression` fails `EXPRESSION_REQUIRED_FOR_EXPRESSION_LOGIC`.
