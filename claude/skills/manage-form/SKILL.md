---
name: manage-form
description: "Find, read, list, create, update, disable, publish and resolve Pivotly forms (config items of item_type form that lay out how one domain record renders) through the Pivotly MCP tool config-item_form: design the layout, place data extensions, a record header or an action bar, pick controls and client rules, preview the form, use functional-area codes and check the target domain before every save. Use it whenever someone mentions a Pivotly form, a form layout, sections, fields or controls, or a Form App form, even without naming Pivotly, e.g. create a form for service requests, let me design the layout, put these side by side, add the action buttons, make the status a dropdown, put this form in the Sales area, hide notes unless status is closed, show me the form, which forms do we have, publish the form, is the form live, why does my Form App page show the old form, disable that form, why did my save fail, VALIDATION_FAILED, FA_NOT_PUBLISHED, DUPLICATE_LAYOUT_ID."
category: core
---

```skill
category: core
```

# Manage Pivotly forms

Section numbers (§) cite the internal Form REST API reference (revision 2026-11-04). `P1`–`P9` are this skill's own policies (rules, not platform facts); P6–P9 also say how the Portal's form editor and the Form App behave where the reference is silent. The reference is not shipped with this skill. Everything needed to act is below and in `references/design.md` (layout, components, controls, client rules, preview) and `references/form-preview.html` (the preview template).

## Safety / confirmation policy

- **Only the MCP tools.** Forms are read and written only through `config-item_form`. P1, P3 and P7 also read (never write) through `config-item_functional-area`, `config-item_domain`, `config-item_data-extension` and `config-item_action` (`get_by_slug` and `list` only; creating, changing or running an action belongs to the manage-action skill). Never call the REST API, build URLs or use curl; REST paths below are citations only. Never ask for or send tokens, keys or hosts.
- **Confirm every write.** `create`, `update`, `soft_delete` and `publish` each get their own ⚠️ Review card, and the call happens only after the user approves that card. One approval covers one call, never a chain.
- **One stage, one gate; never advance a stage unasked.** Saving (`create`, `update`) and going live (`publish`) are separate stages. "Create a form" ends at the saved result: report it and *offer* publish. Even "create and publish it" said in one breath is two cards: the publish card comes after the save result is on screen and shows what was saved.
- **Saving is not publishing.** A save changes only the draft. Pages and resolve read the **publication**, which changes only when `publish` runs (§1, §9.1). Say so whenever you report a save.
- **Check the domain before the card (P3).** Before every `create` or `update` approval, and whenever the user changes `target_domain`, compare the form with the target domain's attributes and data extensions. **Never drop a field, slot, condition or output without the user's choice.**
- **Layout keys and pre-flight before the card (P6).** Every `create` and `update` writes `layout.layout_type` and a `sections` array (mandatory), and P6's layout pre-flight runs before validation.
- **Validate before the card.** Only if the live tool lists `validate_schema`: run it on the exact `create` / `update` args, after P3 and P6's pre-flight and before the card (see "validate_schema").
- **Never guess ids, slugs or area codes.** Use an `id` only when a tool result in this conversation returned it, a slug only when the user stated it or a result returned it, and an `area` code only from `list_published` (P1). If a name matches several forms, or none, ask; never pick one.
- **Read before update.** `get` the id in this conversation before any `update`: an update to an unknown id **creates** a new form with that id (§8.6).
- **Resolve gaps before the card.** Ask for any missing value (slug, domain, attribute, section, picklist, area) first; the card shows the final payload, never a placeholder.
- **Never retry a failed write unasked** (P5). Fix the payload, validate again, show a new card.
- Every ⚠️ step renders the Review card with `show_widget`; Markdown only when that tool is unavailable or the call fails. Every `create` and `update` card carries the form preview (P9).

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
| entity `type` `field` | field `<label, else attribute>` |
| field `control` | the value as written, e.g. "`select` input" (P4) |
| `pivotly:dex` | data-extension slot `<dex_slug>` |
| `action` / `action_group` | action `<action_slug>` / action group · placeholder (P7) |
| `pivotly:record_header` / `pivotly:action_bar` | record header / action bar · only on a page bound to a process (P7) |
| other `pivotly:` widgets | the widget name in words (related tasks, template display, …) · placeholder (P7) |
| `layout:divider` / `layout:spacer` | divider / spacer · placeholder (P7) |
| `col`, `col_span` (of the section's `cols`) | full width / half width / columns `<col>`–`<col + col_span − 1>` (P6) |
| section `cols`, layout `default_columns` | `<n>` columns (§6.4) |
| field `required: true` | required |
| field `visible: false` | hidden |
| field `enabled: false` | read-only (`enabled` replaces the retired `read_only`, opposite value, §6.5.2) |
| field `picklist.slug` | options from `<slug>` |
| field `default_value` | default `<value>` (stored only) |
| field `source_attribute` | value read from `<source_attribute>` |
| field `format` / `constraints` | display hints / value rules (stored, read by nothing, §6.6) |
| `form_type` `entry` | entry form · opens as a new record |
| `form_type` `edit` / `detail` | edit / detail form · edits the record |
| `data_source.source_type` `domain` / `data_view` | record source: domain `<slug>` / data view `<slug>` |
| `area` | areas `<code>, …` |
| rule `logic` `all` / `any` / `expression` | when all conditions match / when any matches / when the expression matches |
| output `visible` / `required` / `enabled` | show or hide / require / editable or read-only |
| item `enabled: false` | disabled |

`source_locked`, output `clear_value` and output `picklist`, condition `op`, action `variant`, `color` and `ineligible_behavior`, and action group `source` are shown as the doc's term and value: the doc doesn't explain them in plain words.

**Icon:** form → `ti-forms` (Tabler outline).

**Summary column headers:**
- `create` and `update` → "Section · field" | "Type · options". **One row per section and one per entity, in layout order**: a section row first (left: section `title`, else `name`; right: "Section · `<cols>` columns · `<n>` entities"), then one row per entity (left: `label`, else `attribute`, else `name`; right: plain type and flags, e.g. "Field `status` · `select` input · required · options from pkl-request-status", "Data-extension slot dex-completion-checklist", "Action submit_for_approval"). Client rules follow as rows "Rule `<slug>`" | "When status `eq` closed → section Checklist: show".
- On `update`, add ` · new`, ` · changed` or ` · removed` to each row that differs from the stored draft, and list removed sections and entities too.
- `soft_delete` and `publish` → "Setting" | "Value".

**Visible part per operation:**

| Operation | Title · subtitle | Settings line | Warning line | Proceed button |
|---|---|---|---|---|
| `create` | `name` · "New form · {description or slug}" | "{form_type} form · for {target_domain} · {default_columns} columns · {n} sections · {n} client rules{ · areas {codes}}" | "Not published yet. The slug {slug} is permanent: it can't change and stays taken after disable." | Create form ↗ |
| `update` | `name` · "Update · version {v} → {v+1}" | as create | "Replaces the whole saved draft. The publication doesn't change until you publish again." | Update form ↗ |
| `soft_delete` | `name` · "Disable · version {v} → {v+1}" | — | "Only disables the draft. Its publication stays and still resolves; there is no unpublish." | Disable form ↗ |
| `publish` | `name` · "Publish · version {v}" | "Replaces the publication{, now version {p}} with saved version {v}" | "Pages and resolve use this copy at once. There is no unpublish." | Publish form ↗ |

When the user chose to keep references the domain doesn't have (P3), add to the `create` / `update` warning line: "{fields} aren't attributes of {target_domain}: they show no value." When `validate_schema` passed, add one muted line from its `not_checked`, e.g. "Checked before saving · area codes, slug uniqueness and references are checked when it saves".

`soft_delete` rows: Slug, Current version, Enabled now → after (Yes → No). `publish` rows: Slug, Saved version, Published version now (from `get_publication`, or "never published"), Enabled.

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
<details class="rc-panel" open><summary>Form preview</summary>{create and update only: the part of references/form-preview.html between preview:start and preview:end, filled for this payload (P9)}</details>
<details class="rc-panel"><summary>All settings</summary>
  <p class="rc-group">{Group: Identity, Record source, Layout, Client rules, Domain check}</p>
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
- **All settings:** every other value, nothing left out, one label | value row each, grouped: Identity (slug, name, description, full_path, parent_item_id, enabled, area, acl_required, form_type, process_slug), Record source (`target_domain`, `data_source`), Layout (`layout_type`, `default_columns`, `action_bar_position`, then each section and its entities in order with every key they set: control, default, picklist slug, parameters and `record_label_attribute`, grid position, `format` and `constraints` sub-keys, `source_attribute`, `source_locked`, action keys), Client rules (one row per rule and output, `clear_value` and output `picklist` included), Domain check (P3: "every field is an attribute of {domain}", or the references the user chose to keep).
- **Markdown preview:** rendered tables with exact names in `<code>`: one for layout entities (section `id`, then every key any entity in the payload sets, in this order: `id`, `name`, `type`, `attribute`, `dex_slug`, `label`, `control`, `required`, `visible`, `enabled`, `default_value`, `picklist`, `format`, `constraints`, `source_attribute`, `source_locked`, `action_slug`, `variant`, `color`, `ineligible_behavior`, `source`, `col`, `row`, `col_span`, `row_span`, then any other key), one for sections (`id`, `name`, `title`, `cols`), one for `client_rules` (`slug`, `logic`, `expression`, conditions, output with `target_type`, `target_id`, `visible`, `required`, `enabled`, `clear_value`, `picklist`), one key | value table for the remaining keys. "—" for unset.
- **JSON:** the exact `{ "operation", "args" }` that will be sent. It stays folded away until the user opens it.
- **Form preview (P9):** `create` and `update` only, open by default. Read `references/design.md` ("Preview") and fill `references/form-preview.html`: keep its `<style>` block unchanged, repeat only its marked snippets, no URL, font or script.

**Preview only** ("show me the form", P9): `show_widget` with the filled preview part alone (`title` such as `preview_frm_service_request`) and no buttons, after the same render steps 1–2; when the tools are unavailable, the text grid. Nothing is written.

**Markdown fallback (only when the render procedure can't run):**
> **{Target display name}**
> {What happens} · {description}
>
> | Section · field | Type · options |
> |---|---|
> | {Section or entity label} | **{Plain type} · {flags}** |
>
> {create and update only: the text grid (P9), one fenced `text` block, then its legend line}
>
> {settings line} · {warning}
>
> Reply **yes** to {verb} the form, or **show settings** / **show markdown** / **show JSON** to see more.

On request: settings as a two-column Markdown table (Setting | Value), markdown as rendered Markdown tables with exact names in backticks, JSON in a fenced ` ```json ` block.

## Mental model

- A **form** is a versioned config item (`item_type` `form`) whose `cfg_data` lays out one domain record: `layout.sections[].fields[]` places fields, data-extension slots, widgets and actions on a grid; `client_rules[]` show, hide, require or lock sections and fields from other values; `target_domain` names the domain the form edits and `data_source` an optional record source (§6).
- **Identity:** `id` (UUID, platform-generated) or `slug` (unique across every config item of every type, disabled ones included; permanent; convention `frm-`, not enforced) (§6.1).
- **Lifecycle:** create a **draft** (version 1) → update (version +1 on every save) → **publish** (re-validates the last saved draft and writes it as the form's **publication**) → **resolve** (reads only the publication) (§1, §9.1, §10).
- **One publication per form, no history, no unpublish.** A new publish replaces it. Disabling (`soft_delete`) only sets `enabled` false: the publication stays and still resolves (§8.7, §10.1).
- **Who uses a form.** A Form App page names a form by slug (authored with the manage-app-page skill). The form **must be published** first: publishing an app or app page neither publishes nor checks the forms it names, and a page whose form has no publication fails when the form is resolved (§9.1 notes, §14).
- **The platform never checks references** (§6.9): not the target domain, not a field's `attribute`, not picklists, data extensions or actions (format only). P3 does the attribute check before every save.
- **What the Form App draws (P7, P8):** fields as inputs (a dropdown whenever a picklist binding resolves), data-extension slots as that data extension's own fields, a record header, and on a page bound to a process an action bar. Every other widget, single actions, action groups, dividers and spacers are placeholders. Client rules hide their targets until a rule shows them.
- **Not in this tool:**
  - **Submitting a filled form.** No forms endpoint accepts record values; records are written through the core-data record write (the transact-core-data skill), which applies none of the form's `required`, `visible` or `enabled` flags (§1, §14).
  - **Resolving for an existing record** (§10.3). Only a new, empty record can be resolved here (`resolve`).
  - **Changing the domain itself** (its attributes): the manage-domain skill.

## Prerequisites

- The Pivotly MCP connection is set up and authorized. A 401 (`Missing bearer token`, `Token validation failed`, `USER_NOT_IN_IAM`, …) is a connection problem: tell the user to reconnect; don't retry with other inputs.
- Each operation needs one permission (action) on object type `form`, given in its tool section (§3.4); `validate_schema` needs none: it makes no call. A 403 with the bare body `{"error":"Authorization failed. You don't have access to perform this action."}` means that permission is missing: tell the user which `form` permission the call needs (e.g. `form` / `publish`); no retry (P5).

## Tool: `config-item_form` (Pivotly MCP server)

Side effects: `filter`, `get_by_slug`, `get`, `list`, `get_publication`, `resolve` and `validate_schema` are read-only. `create`, `update` and `soft_delete` save ⚠️ (P3, `validate_schema`, then the Review card); `publish` makes the saved draft live ⚠️ (its own Review card, after the save result).

| Input | Type | Required | Notes |
|---|---|---|---|
| `operation` | string enum `filter` \| `get_by_slug` \| `get` \| `list` \| `create` \| `update` \| `soft_delete` \| `publish` \| `get_publication` \| `resolve` \| `validate_schema` | yes | |
| `validate_schema_as` | string enum `create` \| `update` | with `validate_schema` only | Required for `validate_schema`; not allowed with any other operation. |
| `args` | object | no (omitted = `{}`) | The operation's keys below. Unknown keys are refused. |

**Result:** the raw API response (envelope in Shared mechanics). The listing has no output schema: the shapes below come from the reference. A failure comes back flagged as an error with the whole body: read `status`, `message`, `error_code` and `details`. Input the tool refuses before the call names each problem's path (e.g. `args.data.slug`); nothing was sent. The exact wording of those refusals isn't documented: read the text.

### `filter` — exact column filters (§8.1, §5.1)

| `args` key | Type | Required | Notes |
|---|---|---|---|
| `itemType` | const `"form"` | yes | |
| `id`, `parentItemId`, `createdBy`, `modifiedBy` | string (UUID) | no | Exact match; checked as a UUID before the call. |
| `slug`, `name`, `description`, `fullPath` | string | no | Exact, case-sensitive. |
| `version`, `depth` | number (whole) | no | Exact match; checked before the call. |
| `enabled`, `isDeleted` | boolean | no | JSON boolean only; text forms are refused. |
| `page` | number, integer ≥ 1 | no | **1-based**, default `1`. |
| `limit` | number, integer 0–100 | no | Default `25`; `0` returns `[]`; negative refused before the call. |

Output: `data` is a bare array of read records, no `pagination`, no order guarantee; disabled forms included. Errors: 500 `Failed to fetch config items by columns`. Permission: `form` / `list`.

Example: `{ "operation": "filter", "args": { "itemType": "form", "slug": "frm-service-request" } }`

### `get_by_slug` — read the draft by slug (§8.2)

`args.slug` (string, 1–100, exact, required). Output: one read record, `message` `Config item retrieved successfully`. Errors: 404 `form with slug "<slug>" not found`; 500 `Failed to fetch config item by slug`. Permission: `form` / `view`.

### `get` — read the draft by id (§8.3)

`args.id` (UUID, required). Output: one read record. Errors: 404 `Config item not found`; 404 `Config item type mismatch: expected form, got <item type> not found`; 500 `Failed to fetch config item`. Permission: `form` / `view`.

### `list` — paginated, sorted, searchable (§8.4, §5.2)

| `args` key | Type | Required | Default | Notes |
|---|---|---|---|---|
| `fetchType` | `paginated` \| `list` | no | `paginated` | `list` returns every match; `pagination.page` and `page_size` come back `null`. |
| `page` | number, integer ≥ 0 | no | `0` | **0-based** here. |
| `pageSize` | number, integer 1–100 | no | `25` | |
| `slugContains` | string | no | | Case-insensitive substring of `slug`; `%` and `_` are wildcards; `""` = no filter. |
| `search` | string | no | | Case-insensitive substring of `name` or `slug`; same wildcards. |
| `sortModel` | array of `{ "field", "sort": "asc" \| "desc" }` (both required) | no | `createdAt` desc | Applied in order; structured, the tool JSON-encodes it. `field` is a read-record key (list in Shared mechanics). |
| `filterModel` | array of items, or `{ items?, logicOperator?, quickFilterValues?, quickFilterLogicOperator? }` | no | | Structured, the tool JSON-encodes it. Grammar in Shared mechanics. |

Output: `data` array of read records plus `pagination` `{ "page", "page_size", "total_records" }`. Errors: 500 `Failed to fetch config items` (also a filter value of the wrong type for its field). Permission: `form` / `list`.

Example: `{ "operation": "list", "args": { "search": "service", "sortModel": [{ "field": "name", "sort": "asc" }] } }`

### `create` ⚠️ (§8.5)

**Slug check before create (S1).** Once the slug is chosen, and before `validate_schema` and the create Review card, call `pivotly_check_slug` with `{ "slug": "<slug>" }`. It is a read: no card, no approval. Slugs are unique across every config item type, and a deleted item keeps its slug, so a `get_by_slug` on this type alone is not enough. `taken` → name each holder (item type, name, deleted or not), propose a free slug and check it again; no create card. `unknown` → say which types could not be checked (`not_checked`) and add that as a warning line on the card. `available` → go on. The create can still be refused as a duplicate; then follow the error table.

Side effect: inserts a new **draft**; it is **not published**. P3, `validate_schema`, then the Review card. Permission: `form` / `create`.

| `args` key | Type | Required | Notes |
|---|---|---|---|
| `data.slug` | string, 1–255 | yes | Saved only if it matches `^[a-z][a-z0-9_-]{0,127}$` and doesn't start with `sys_`; unused by every config item. Convention `frm-`; keep it ≤ 100 characters (Pitfalls). Permanent. |
| `data.item_type` | string | yes | Exactly `"form"`. |
| `data.cfg_data` | object | yes | `{}` is valid; every key sent must pass "cfg_data rules". New forms carry `layout.layout_type` `"form"`, a `sections` array, `layout.default_columns: 12` (P2) and every section's `cols` (P6). |
| `data.name` | string ≤ 255 | no | Absent or `""` → the slug. |
| `data.description` | string ≤ 1000, or null | no | |
| `data.parent_item_id` | string (UUID) | no | Existence not checked. |
| `data.full_path` | string ≤ 500 | no | Absent or `""` → the slug. |
| `data.enabled` | boolean or null | no | Absent or `null` → `true`. |
| `data.area` | array of strings | no | Functional-area **codes** (P1); stored de-duplicated and sorted, blanks dropped. Absent → `[]`. |
| `data.acl_required` | boolean | no | `false` or absent only: `true` → 400 `ACL_MANAGE_GRANT_REQUIRED`. Leave it out. |
| `data.version` | integer ≥ 1 | no | Ignored (the server writes 1); don't send it. |
| `data.id`, `parameters.id` | string (UUID) | never send | Refused: `ID should not be provided for creation. Use PATCH for updates.` |

Output 201: `data` is the write record (snake_case), `meta` `{ "id", "slug", "action": "insert", "version": 1, "item_type": "form" }`, `message` `success`. Keep `meta.id`. Not idempotent: a repeat fails 409 `23505`.

Example: `{ "operation": "create", "args": { "data": { "slug": "frm-service-request", "item_type": "form", "name": "Service request", "cfg_data": { "target_domain": "service_request", "form_type": "edit", "layout": { "layout_type": "form", "default_columns": 12, "sections": [ { "id": "s_k3v9qa", "name": "section_1", "title": "Details", "cols": 12, "fields": [ { "id": "i_7m2p4x", "name": "status_field", "type": "field", "attribute": "status", "label": "Status", "control": "select", "required": true, "picklist": { "slug": "pkl-request-status", "parameters": [] }, "col": 1, "row": 1, "col_span": 6, "row_span": 1 } ] } ] } } } } }`

### `update` ⚠️ (§8.6)

Side effect: replaces the saved draft, version +1. The publication doesn't change. P3, `validate_schema`, then the Review card. Permission: `form` / `change`, plus the `acl_required` rules when that flag changes.

| `args` key | Type | Required | Notes |
|---|---|---|---|
| `id` | string (UUID) | yes | From a result in this conversation. An unknown id **creates** a form (`meta.action` `insert`). |
| `data.slug` | string | yes | The stored slug (it can't change). |
| `data.item_type` | string | yes | `"form"`. |
| `data.cfg_data` | object | yes | The **complete** definition: it replaces the stored one whole. It always carries a string `layout.layout_type` (`"form"` when the stored one is missing) and a `sections` array (P6). |
| `data.name` | string ≤ 255 | no | Absent keeps; blank fails 400 `INVALID` (`REQUIRED` at `$.name`). |
| `data.description` | string ≤ 1000, or null | no | Absent keeps; `null` or blank clears. |
| `data.parent_item_id` | string (UUID) | no | Absent keeps; can't be cleared. |
| `data.full_path` | string ≤ 500 | no | Absent keeps; blank fails 409 `23502`. |
| `data.enabled` | boolean or null | no | Absent keeps; `true` re-enables; `null` fails 409 `23502`. |
| `data.area` | array of strings | no | Codes (P1). An array replaces the stored list, `[]` clears it, absent keeps it. The stored codes are re-checked on every save. |
| `data.acl_required` | boolean | no | Absent or the stored value changes nothing; a change can be refused with 403. Leave it out unless the user asks. |
| `data.version` | integer ≥ 1 | no | Ignored (no version check, last write wins); don't send it. |
| `data.id`, `parameters.id` | string (UUID) | no | Must equal `args.id` exactly (same letter case). |

Output 200: write record; `meta.action` `update` (`insert` with `version` 1 when the id was unknown).

### `soft_delete` ⚠️ (§8.7)

`args.id` (required); `args.data` optional: `cfg_data` (replaces whole), `slug` (must be the stored one), `name`, `description`, `parent_item_id`, `full_path`, `area` and `acl_required` apply as in update; `enabled`, `item_type`, `version`, `id` and `parameters.id` are ignored. Side effect: `enabled` false, version +1. The form stays readable and listed, its slug stays taken, and **its publication stays**: `publish`, `get_publication` and `resolve` keep working. The save re-validates the stored `cfg_data` and `area`: a form that fails the current rules, or holds an area code no longer published, **can't be disabled** until fixed in the same call (`area: []` or a corrected `cfg_data`). Without `cfg_data`, the call re-saves the copy it read just before, overwriting an update that commits in between. Errors: 404 `Config item not found`; 409 `Config item '<id>' is already deleted`; save errors as in update. Disabling twice succeeds (version +1 each time). Permission: `form` / `delete`, plus the same `acl_required` rules when the body changes the flag.

### `publish` ⚠️ (§9.1)

`args.slug` (required). Publishes the **last saved draft**: unsaved edits are not published, and no older version can be chosen. Re-validates the stored draft with the save rules and replaces the form's single publication. A disabled form publishes too. Nothing it names (domain, picklists, data extensions, data views, actions) is checked. Output 200: `data` `{ form_slug, version, domain, data_source_type, data_source_slug, published_at, component_manifest: { actions, domains, picklists, templates, data_views, data_extensions } }`, `message` `Form "<slug>" published.`. Ignore `meta.publisher`. Warnings don't block it; they are only in the publication's `validation_result` (`get_publication`). Errors: 404 `NOT_FOUND` `Form "<slug>" not found.`; 400 `VALIDATION_FAILED` `Form validation failed.` with every problem in `details[]` (same sub-codes as save). Permission: `form` / `publish`.

### `get_publication` — the publication (§10.1)

`args.slug` (required). Output 200: the publication (`form_slug`, `version`, `cfg_item_version`, `name`, `description`, `domain`, `data_source_type`, `data_source_slug`, `form_type`, `published_at`, `published_by`, `cfg_item_id`, `form_cfg`, `component_manifest`, `validation_result`, …), `message` `Form publication retrieved`; or `data: null`, `message` `Form has no active publication`, when it was never published (or doesn't exist). It keeps returning the last publication after edits or disable. `validation_result.warnings[]` holds publish-time warnings (e.g. `DEX_HAS_ATTRIBUTE`). Errors: 500 `Failed to fetch form publication`. Permission: `form` / `view`.

### `resolve` — what a new record's form looks like (§10.2)

`args.slug` (required). Permission: `form` / `resolve` or `view` (either is enough). Resolves the **publication** against an empty record; no other input is possible. Output 200: `data` `{ form, meta, record: {}, form_slug, field_state, target_domain }`, `message` `Form "<slug>" resolved.`:
- each `field` entity with a non-blank `attribute` gets its effective `visible` (default `true`), `required` (default `false`), `enabled` (default `true`) and `picklist`: its own binding, else the target domain's default picklist for the attribute, else `null`; a resolved binding adds `source_type`, `label_attribute`, `value_attribute`, `description_attribute` and `values` `[{ value, label, description }]`; `field_state` repeats the four by attribute (last field wins);
- `static` picklists list all options; `domain_query` and `data_view` give `[]` for an empty record; `workflow`, `script` give `[]`;
- each `pivotly:dex` slot gains `active`, `visible`, `enabled`, `required` and `resolved_dex`; an unknown, disabled or malformed data extension sets `resolution_status` `unresolved` or `invalid` and never fails the call;
- `client_rules` and every other key come back unchanged (the client evaluates rules);
- `data.meta.warnings[]` lists picklists that couldn't be resolved (`STATIC_PICKLIST_RESOLVE_FAILED`). Ignore the outer `meta.function`.

Errors: 404 `Form "<slug>" has no active publication. Publish the form first. not found`; 400 `22P02` `invalid input syntax for type boolean: "<value>"` when a published field flag isn't a boolean word. Resolving for an **existing record id** is not offered by this tool; say so instead of improvising.

## validate_schema — check a save before the card

Read-only: calls nothing upstream, so it needs no `form` permission; writes nothing, needs no confirmation, crosses no stage. It runs exactly the input checks of the operation named in `validate_schema_as` on the `args` that operation would be sent.

| Input | Type | Required | Notes |
|---|---|---|---|
| `operation` | `"validate_schema"` | yes | |
| `validate_schema_as` | `create` \| `update` | yes | The operation whose checks run. |
| `args` | object | yes | **Exactly** the args `create` / `update` will be sent. |

- **Only if the live tool lists it.** Check the tool's `operation` enum as the client shows it now, never this text. If `validate_schema` isn't there, or a call is refused because `operation` doesn't accept it, skip every validation step for the rest of the conversation and go straight to the Review card. Never report that as a payload problem.
- **Passed** (the result text starts with `validation: passed`): show the Review card for the same args, with one muted line from `not_checked`.
- **Rejected** (an error listing each issue with its path, e.g. `operation "create": args.data.slug: …`): no card. Fix **mechanical** issues yourself (a documented default, your own type or format mistake, a duplicate id you made up). A fix that changes **a value the user gave, or what they asked for** (renaming their slug, dropping a field, changing a control) is asked first: show the issue and the proposed change in plain words and wait. Ask for values only the user knows. Then validate again. After 3 failed rounds, stop and report the remaining issues.
- **The approval stays.** A pass never replaces the user's yes. If the user requests a change at the card, rebuild, run P3 again when fields, slots, rules or `target_domain` changed, validate again, then show a new card.
- **The write can still fail.** It can't see stored state: an area code that isn't published (`FA_NOT_PUBLISHED`), a slug already taken, references. Handle the save's errors (P5); never retry automatically.

Example: `{ "operation": "validate_schema", "validate_schema_as": "create", "args": { …exactly the create args… } }`

## Building a form (P1, P2, P4, P6–P8)

**Read `references/design.md` before** proposing or changing a layout, placing a component, choosing a control, writing a client rule, or drawing a preview. It holds P6's sizes and placement, P7's component table, P8's control mapping and rule recipes, and P9's preview and text-grid rules.

**Areas (`area`) — codes, never slugs (P1).** Each value is the **code** of a published, active functional area (§6.1), e.g. `finance`, never its `fa-` slug (`fa-finance`).
- **Where codes come from:** `config-item_functional-area` `list_published`, each area's `code`. When the user names an area by its display name or slug, find its code there; offer the list when nothing matches. Never derive a code by stripping `fa-` without that check.
- **On update, send the whole list:** the stored codes plus or minus the change (an array replaces the stored list, §8.6).
- An unknown or unpublished code fails the save with 400 `FA_NOT_PUBLISHED` (§8.5–§8.7); `validate_schema` can't see it.

Example: `"area": ["finance"]`

**Grid columns (P2).** On every new form send `layout.default_columns: 12` (P2: as the Portal's form editor does); another value only when the user asks. On an update keep the stored value unless the user asks to change it. The platform doesn't check this key (§6.4): any value is saved, and the Portal's form runtime uses it as the column count of a section without its own `cols`, so a section that sets `cols` keeps it. Grid positions (`col`, `row`, `col_span`, `row_span`) are whole numbers ≥ 1; `col_span` is clamped to the section's columns (§6.5.1).

**Layout keys on every `create` and `update` (P6, mandatory).**
- **`layout.layout_type` is a string:** `"form"` on create, and on an update whose stored layout has none. A stored `form` or `table` (§6.4) is kept.
- **`layout.sections` is an array.** Without the two, the Portal's form editor converts the form on open, drops every field's `format`, `constraints`, `source_attribute`, `source_locked` and `picklist`, turns `expression` rules into `all`, and the next Portal save stores that loss.
- **Every section has `cols`:** a new one gets the form's `default_columns`; a stored one is kept. With neither, the Form App draws 2 columns.
- **New ids and names follow the editor** (`s_` / `i_` plus 6 lowercase letters or digits; `section_<n>`, `<attribute>_field`, …), unique across the layout (`DUPLICATE_LAYOUT_ID`, §6.4).
- **Every new entity gets explicit `col`, `row`, `col_span` and `row_span`.** Untouched items keep their id, name and position.
- Sizes, placement, row renumbering and the pre-flight: `references/design.md`.

**The design question (P6).** Ask once after P3's reads on every `create`, unless the user has already described a layout, and whenever the user asks to redesign or rearrange.
- **A described layout** is positions, widths, columns or sections for the fields, or "your choice". Place it as described; "your choice" means Suggest a layout.
- **Naming the fields is not a layout.** "Form only for now, using the five fields" says which fields, not where, so ask.

The options:
- **Suggest a layout** (recommended, the default): sections by topic, short fields half width two to a row, long ones full width, the record header first and the action bar last;
- **I'll place the fields:** per section, which fields, in which order, at which width (full, half, third, quarter, or a number of columns);
- **Editor defaults:** one section, every item in order at the editor's default size.

Ask through the host's constrained-choice control when it has one (a tool for it loaded or listed to be loaded counts), the recommended option first and marked; otherwise in one line of chat. No answer → Suggest a layout.

**Field controls (P4, P8).**
- **`control`** is one of `text`, `textarea`, `number`, `date`, `datetime`, `select`, `lookup`, `checkbox`, `json`, the values the Portal's form editor writes (§6.6). The platform doesn't check `control`, so another value is saved as sent: never send one, `toggle` and `read_only` included (P8).
- **Choose it from the attribute's `data_type`** (P8, the table in `references/design.md`), which also lists the editor keys each control takes.
- **Options:** a field's options come from its `picklist` binding (§6.5.3), checked at save and publish. **A dropdown is `control` `select` with that binding** (P4). In the Form App, a field whose binding resolves draws a dropdown whatever its `control`, and a `select` without one draws a text box (P8).
- **Inert keys:** `format` and `constraints` are stored and read by nothing on the platform. Never tell the user a value limit is enforced (§6.6, §14).

**Action variants (P4).** `variant` on `action` is `filled`, `outline` or `subtle`: not checked and read by nothing on the platform (§6.6); the user picks the look.

**Entity types (P4, §6.5.1).** Only these 14: `field`, `pivotly:dex`, `action`, `action_group`, `pivotly:record_header`, `pivotly:stage_navigator`, `pivotly:related_tasks`, `pivotly:template_display`, `pivotly:data_extension_host`, `pivotly:stage_readiness_checklist`, `pivotly:action_bar`, `layout:divider`, `layout:spacer`, `pivotly:record_attachments`. The editor also offers `layout:tabs`, which save and publish refuse (`INVALID_FIELD_TYPE`, §6.6): never send it.

**Components (P7).** On every `create`, after the fields, ask once what else the form holds. Offer these first, each with what it does:
- **each data extension P3 read for the domain** (name and slug), as a `pivotly:dex` slot. The Form App draws its own fields and rules there when resolve returns its `resolved_dex` (§6.5.4, §10.2);
- **a record header** (`pivotly:record_header`): the record's title and stage, on an existing record;
- **an action bar** (`pivotly:action_bar`): the record's action buttons, from the process the page is bound to. It shows only on an app page whose form binding is a process selection; elsewhere the Form App removes it.

Then, in one line, the placeholders: stage navigator (real only on a page bound to a process with stages), stage readiness checklist, related tasks, template display, record attachments, data extension host, single actions, action groups, dividers and spacers. Each draws only a dashed "rendered by the host app" placeholder in the Form App. Place one only when asked, and call it a placeholder on the card.

**Actions (P7).** A single `action` draws no button in the Form App. Its non-blank `action_slug` goes into the publication's `component_manifest.actions` (§6.5.5). To fill `action_slug`, read only: `config-item_action` `get_by_slug` for a slug the user names, or `list` with `search` and `fetchType` `list` for a name. Not found → say so. Creating or changing the action belongs to the manage-action skill. The action bar takes no slug.

## Domain check (P3, strict)

Before every `create` or `update` approval, and whenever the user changes `target_domain`. The platform never checks a field's `attribute` against the domain, at save, publish or resolve (§6.5.2, §6.9): this check is the skill's rule, not the platform's.
1. **Read the domain:** `config-item_domain` `get_by_slug` with `target_domain`, as the Portal's "Load Schema" does. Its attribute names are the `name` of each entry in its `cfg_data.schema` (`cfgData` in a read result). Not found, or no `schema` → stop: say the target domain doesn't exist or has no attributes, and ask for another. No save.
2. **Read its data extensions:** `config-item_data-extension` `list` (`fetchType` `list`), keeping the items whose `cfg_data.target_domain` is the form's `target_domain`.
3. **Compare** with the form, and list: every field whose `attribute` isn't one of the domain's attribute names; every `pivotly:dex` slot whose `dex_slug` isn't one of those data extensions; every client rule whose conditions (`attribute`) or outputs (`target_type` `attribute` / `section` with its `target_id`) refer to a missing attribute or section.
4. **Nothing missing** → go on.
5. **Something missing** → show the list and offer, then wait:
   - **drop the references:** remove those fields and slots, the conditions and outputs that refer to them, and any client rule left with no conditions or no outputs, as the Portal's "Load Schema" does;
   - **keep them:** the save succeeds (the platform doesn't check attributes, §6.5, §6.9), but those fields have no value to show or save; the card's warning line says so;
   - **fix the names** the user gives.

   Never drop anything without the user's choice. Then run `validate_schema` on the result.

## cfg_data rules (§6)

Checked on every save and again at publish. No key is required: `{}` is a valid form. **Blank** means absent, `null` or `""`; `" "` is not blank. Every value is compared as its JSON text, so a number satisfies "non-blank" and `5` collides with `"5"` (§6.2). Authoring convention: send ids, names, `attribute`, `dex_slug` and `target_id` as strings.

- **Top level:** `form_type` `entry` | `edit` | `detail` when non-blank; `cfg_data.slug`, when non-blank, must equal the item slug (`SLUG_DENORM_MATCH`); `target_domain`, `domain` (read only by resolve, as a fallback for `target_domain`) and `process_slug` are not checked. `data_source`, `layout`, `layout.sections`, a section's `fields` and `client_rules` sent as JSON `null` fail `TYPE`. **Never send `fields` or `field_defaults`** (retired). Other top-level keys are stored as sent.
- **`data_source`:** `{ source_type?: domain | data_view, slug? }` (publish defaults `source_type` to `domain`; `slug` not checked); `column_mapping` is retired.
- **`layout`:** `{ layout_type?: form | table, default_columns? (P2), action_bar_position?, sections? }`; `action_bar_position` isn't checked (the editor writes `bottom`); `meta` is retired. This skill always sends `layout_type` and `sections` (P6).
- **Section:** `{ id!, name!, title?, cols?, fields? }`; `items`, `rows` and `condition` are retired (use a client rule with `target_type` `section`).
- **Entity** (`sections[].fields[]`): `{ id!, name!, type!, col?, row?, col_span?, row_span? }`; `type` from P4's 14; `type: "dex"` fails `LEGACY_DEX_CONTROL` (use `pivotly:dex`); `kind` is retired.
  - **`field`:** `attribute!` (P3), plus `label?`, `control?` (P4), `visible?`, `required?`, `enabled?`, `default_value?`, `picklist?`, `format?`, `constraints?`, `source_attribute?` (the record key the value is read from; `null` = none), `source_locked?`. Send `visible` / `required` / `enabled` as JSON booleans: save and publish don't check them, and a value that isn't a boolean word (`"maybe"`, `2`) breaks every resolve with 400 `22P02`; the tool accepts only JSON booleans and the words `true`, `false`, `yes`, `no`, `on`, `off`, `1`, `0`. `read_only` and the flat `picklist_slug` / `picklist_parameters` / `picklist_source_type` are retired.
  - **`picklist`:** `null` or `{ slug?: ^[a-z][a-z0-9_-]{0,127}$, record_label_attribute?: a JSON string, an attribute name or dot path, parameters?: [{ name: ^p_[a-z][a-z0-9_]*$, value: string }] }`. A parameter `value` must be a string (`null` fails): fill every parameter or remove the entry. A `value` containing `${` is evaluated at resolve. Existence of the picklist isn't checked.
  - **`pivotly:dex`:** `dex_slug!` (slug pattern, once per form); existence not checked. An `attribute` on it is only a warning (`DEX_HAS_ATTRIBUTE`).
  - **Other types** carry no checked keys. The editor writes `action_slug`, `variant` (P4), `color` and `ineligible_behavior` (`lock` | `hide`) on `action`, and `source` (`auto` | `explicit`) on `action_group`; a non-blank `action_slug` goes into the publication's `component_manifest.actions`.
- **Unique across the layout:** every section id and entity id together (`DUPLICATE_LAYOUT_ID`), and every `dex_slug` (`DUPLICATE_DEX_SLUG`).
- **Client rule:** `{ slug?, logic?: all | any | expression, expression?, conditions?, output? }`; with `logic` `expression`, `expression` is required and non-blank (not parsed). Condition `{ id?: ^c[0-9]+$, attribute?, op?, value? }`, `op` one of `eq`, `neq`, `ne`, `gt`, `gte`, `lt`, `lte`, `in`, `not_in`, `is_null`, `is_not_null`, `contains`, `starts_with`, `exists`, `not_exists`. Output `{ target_type!: section | attribute, target_id!, visible?, required?, enabled?, clear_value?, picklist? }`; a section is targeted by its `id`; `target_id` isn't checked; `clear_value` and output `picklist` are editor keys stored unchecked. The platform never evaluates client rules.
- **Client rules in the Form App (P8):** a rule's target stays hidden until a matching rule shows it, and the last matching rule wins. Write "hide X when Y" as "show X when not Y", never as an output `visible: false`; use the recipes in `references/design.md`.
- **Pre-flight before every validation:** walk this list, then P6's layout pre-flight (no overlap, `col + col_span − 1 ≤ cols`, `row_span ≤ 24`, unique ids, no `layout:tabs`). Fix what you can; ask before changing a position or width the user gave.

## Shared mechanics

- **Key styles are mixed, by layer; copy each as written.** Request bodies are snake_case (`cfg_data`, `item_type`, `full_path`, `acl_required`). Read records (`filter`, `get_by_slug`, `get`, `list`) are camelCase, 21 keys: `id`, `itemType`, `isDeleted`, `version`, `enabled`, `parentItemId`, `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`, `area`, `aclRequired`. Write, publish, publication and resolve records are snake_case (§4, §6.1).
- **Building an update from a read:** take `data.cfgData` from `get`, apply the change, and send it as `data.cfg_data` with `data.slug` from the read. **Keep every key you are not changing**, editor keys and `default_columns` included: the update replaces the whole definition, so a key left out is lost. For a create copied from another form, drop `slug` inside `cfg_data` or set it to the new slug.
- **If the tool refuses a key that came from a read**, show the user the key and its value and ask before removing it; never drop it silently.
- **Read records always show `parentItemId: null`**; write records show the real `parent_item_id`. Don't rely on key order (§4).
- **Envelope:** success `{ data, meta, status, error: false, message?, pagination? }`; error `{ data: null, meta, status, error: true, message, details?, error_code? }`. The 403 denials are a bare `{ "error": "…" }`.
- **filterModel** (`list`): items `{ "field", "operator", "value"? }` combined by `logicOperator` (`and` default, or `or`); `value` is a string, number, boolean, null, string[] or number[]. Fields (also for `sortModel`): the 21 read-record keys above. Operators: `contains`, `doesNotContain`, `equals`, `doesNotEqual`, `startsWith`, `endsWith`, `isEmpty`, `isNotEmpty`, `is`, `not`, `isAnyOf`, `=`, `!=`, `>`, `>=`, `<`, `<=`, `after`, `before`, `onOrAfter`, `onOrBefore`. Text operators need a string `value`; comparisons skip a null or absent value; `isAnyOf` needs a non-empty array; `isEmpty` / `isNotEmpty` ignore `value`. `quickFilterValues` terms match `name`, `slug`, `description` or `fullPath` (`quickFilterLogicOperator` `and` | `or`).
- **Is it live?** `get` (saved `version`) vs `get_publication` (published `version`): different numbers, or `data: null`, mean pages and resolve still show an older copy or nothing.

## Errors (P5, §8.5–§8.7, §9.1, §10.2, §11)

**Save failures are 400, 409 or 403, never a form-rule 500** (P5). Read `error_code`, the code at the end of `message` (`… Code: <CODE>`), and `details[]`.

| What comes back | Meaning | Next action |
|---|---|---|
| Tool refusal before the call (problem paths) | The tool refused the input; nothing was sent | Fix the named path, validate again, new card |
| 400 with `details[]` of `{ field, message, code }` | Request shape | Fix the named field |
| 400 `INVALID` `Validation failed` + `details[]` (save) | The item or `cfg_data` breaks a form rule | P5: each entry's `code` and `path` say what to fix; fix it, run `validate_schema` again, new card |
| 400 `… Code: FA_NOT_PUBLISHED` (`error_code` `22023`) | An `area` value, sent or stored, isn't a published, active code | P1: say which value, offer the published codes; for a code the user didn't send, an area the form already had was unpublished: offer to remove it, or to send `[]` |
| 400 `… Code: ACL_MANAGE_GRANT_REQUIRED` on create | `acl_required: true` sent | Fix that value: leave it out |
| 400 `22023` `Slug "…" already exists with item_type "…"; cannot save as "form".` | Slug used by another item type | Offer another slug |
| 400 `22023` `Slug mismatch …` / `Item type conflict …` | Slug changed on update / id of another type | Send the stored slug / check the id |
| 400 `ID should not be provided for creation. …` / `ID mismatch between URL and body.` / `Item type mismatch: …` | Id sent on create / body id ≠ `args.id` / `item_type` not `form` | Drop it / send ids as returned / send `"form"` |
| 409 `23505` `Slug "…" already exists. …` | The slug is taken by a form | P5: offer another slug, or to update the existing form |
| 409 `23502` (`null value in column …`) | `full_path` blank or `enabled: null` | Send a value / a boolean |
| 403 bare `{ "error": … }` | The call's `form` permission is missing (§3.4) | Tell the user which `form` permission the call needs (its tool section); no retry (P5) |
| 403 `… Code: ACCESS_DENIED` / `… Code: ACL_MANAGE_GRANT_REQUIRED` (`error_code` `42501`) | The change to `acl_required` needs access the user doesn't have | Say so; no retry (P5) |
| 500 on a save | Not a form rule: a malformed id, the connection's request headers, or an unexpected platform failure (§11.1 "4xx versus 5xx") | Say so; don't change the form to work around it (P5) |
| 404 `Config item not found` / `form with slug "…" not found` / `Config item type mismatch: …` | No such form | Re-check with `list` |
| 409 `Config item '<id>' is already deleted` (soft_delete) | Marked deleted elsewhere | Stop; tell the user |
| 404 `NOT_FOUND` `Form "<slug>" not found.` (publish) | No saved form with that slug | Re-check the slug |
| 400 `VALIDATION_FAILED` `Form validation failed.` + `details[]` (publish) | The saved draft breaks a form rule | P5: explain each entry, offer Create or update (its own card), then publish again |
| 404 `… has no active publication. Publish the form first. not found` (resolve) | Never published | P5: publish it first (Publish a form, its own card) |
| 400 `22P02` `invalid input syntax for type boolean: "<value>"` (resolve) | A published field flag isn't a boolean word | Fix the flag with an update, then publish again |

`details[]` entries are `{ path, code, detail, severity, remediation, current?, proposed? }`; `path` is JSON-path style with zero-based indexes (`$.cfg_data.layout.sections[0].fields[2].attribute`); `remediation` is `none`, `rename_and_retry` or `drop_and_recreate`. Sub-codes (§11.2): `REQUIRED`, `VALUE`, `RESERVED_PREFIX_SYS`, `TYPE`, `INVALID`, `SLUG_DENORM_MATCH`, `LEGACY_FIELD_DEFAULTS`, `LEGACY_TOP_LEVEL_FIELDS`, `INVALID_FORM_TYPE`, `INVALID_DATA_SOURCE_TYPE`, `LEGACY_COLUMN_MAPPING`, `LEGACY_META_WRAPPER`, `INVALID_LAYOUT_TYPE`, `LEGACY_ITEMS_ARRAY`, `LEGACY_SECTION_ROWS`, `LEGACY_SECTION_CONDITION`, `LEGACY_DEX_CONTROL`, `INVALID_FIELD_TYPE`, `LEGACY_KIND_DISCRIMINATOR`, `FIELD_TYPE_REQUIRES_ATTRIBUTE`, `LEGACY_READ_ONLY`, `LEGACY_FLAT_PICKLIST_TRIO`, `INVALID_PICKLIST_SLUG`, `INVALID_RECORD_LABEL_ATTRIBUTE`, `INVALID_PICKLIST_PARAMETER_SHAPE`, `DEX_REQUIRES_DEX_SLUG`, `DUPLICATE_LAYOUT_ID`, `DUPLICATE_DEX_SLUG`, `INVALID_CLIENT_RULE_LOGIC`, `EXPRESSION_REQUIRED_FOR_EXPRESSION_LOGIC`, `INVALID_CONDITION_OP`, `INVALID_CONDITION_ID`, `INVALID_TARGET_TYPE`. Each maps to a rule in "cfg_data rules". A publish that passes with warnings publishes; the warnings are in the publication's `validation_result` (P5, §10.1).

## Workflows

**Find a form**
1. A slug → `get_by_slug`. A name or part of one → `list` with `search`. One match → show name, slug, id, version, enabled, form type, areas and sections in plain words; several or none → show them and ask.

**Create or update a form**
1. **Settle the form.** Update: find it and `get` it by id (an update to an unknown id creates, §8.6). Create: the purpose and the slug (suggest `frm-<name>`; confirm it, it is permanent).
2. **Settle the target domain.** Create: ask for or confirm `target_domain`. Update: the stored one, unless the user changes it.
3. **Domain check (P3).** Read the domain and its data extensions and compare. Missing references → show the list, offer drop / keep / fix names, and wait for the choice. Domain not found or without attributes → stop, ask for another domain.
4. **Design (P6).** Create, or a redesign / rearrange: ask the design question (host's choice control when it has one), unless the user already described a layout (positions, widths, columns, sections or "your choice"). Naming the fields is not a layout. Then settle the sections and fields (attribute, label, control from P8, required?), the way the answer says. Read `references/design.md` first.
5. **Components (P7).** Create: ask once about the domain's data extensions, a record header and an action bar, and name the placeholders in one line. An action the user names: look its slug up with `config-item_action` (read only).
6. **Build the payload.**
   - **Create:** a new `cfg_data` with `layout.layout_type` `"form"`, a `sections` array, `layout.default_columns: 12` (P2), every section's `cols`, and every entity's id, name and position (P6).
   - **Update:** the read `cfgData` with only the change applied and every other key kept, plus a string `layout_type` when it was missing (P6). Keep the stored `default_columns` unless asked (P2).
   - **Values:** controls from P8 within P4's list, variants and entity types only from P4. Client rules from P8's recipes. `area` only when an area is asked for, as codes from `list_published` (P1).
   - **Checks:** walk "cfg_data rules", then P6's layout pre-flight.
7. **Validate, only if the live tool lists `validate_schema`** (otherwise go to step 8): `validate_schema` with `validate_schema_as` `"create"` or `"update"` and the exact args. Rejected → fix mechanical issues yourself; a fix that changes a value the user gave or what they asked for: show it and ask first; values you can't know: ask. Validate again; after 3 rounds, stop and report. Passed → step 8.
8. ⚠️ Preview the same payload → Review card with the form preview (P9) (render, then wait). The user requests a change:
   - back to step 3 when fields, slots, rules or `target_domain` changed;
   - step 6 for a layout change;
   - otherwise step 7.
9. Call `create` or `update` with exactly that payload. On error: the Errors table (P5); propose a fix, back to step 7 (step 3 when the fix touches fields). Never retry unasked.
10. Report: create → `meta.id`, slug, version 1; update → the new version (`meta.action` `insert` means a new form was created). Say the publication is unchanged. **STOP here.** Offer: Publish a form.

**Publish a form** (a separate request, or a separate yes after a save result)
1. `get` the form and `get_publication` its slug, to show the saved version and the published one. Publish takes the **last saved draft** (§9.1): unsaved edits are not published.
2. ⚠️ `publish` `{ slug }` → Review card (render, then wait), built from the saved draft, not from an earlier payload.
3. On yes: call. Then `get_publication` and report what is live: `version`, `published_at`, and any `validation_result.warnings`. On `VALIDATION_FAILED`: explain each `details[]` entry and offer Create or update (its own card), then publish again.

**Check what is live / preview what a user sees**
1. "Is it live?" → `get` + `get_publication`, compare versions.
2. "What will the user see?" → `resolve` (new, empty record only); show sections, fields, required / hidden flags, picklist options and slot states in plain words, and the form preview drawn from the result (P9). It shows the **publication**; if the versions differ, say the preview isn't the saved draft.
3. "Show me the form", "what will it look like" → the form preview (P9), no write: of the payload being built, else of the stored draft (`get`), else of the publication (`resolve`). Its note says which one and the column count. Preview only (Review card section); the text grid when the widget tools are unavailable; an `.html` file only on request, or when the host can deliver files but has no widget.

**Get a form onto a Form App page**
1. The form must be **published** (Publish a form); check with `get_publication`.
2. Bind it on the page with the manage-app-page skill, and publish the page or app there. Publishing the page or app doesn't publish or check the form (§9.1 notes).

**Disable a form**
1. `get` it; if already disabled, say so and ask.
2. ⚠️ `soft_delete` `{ id }` → Review card (render, then wait), saying the publication stays and still resolves.
3. On yes: call; report `enabled` false. On `FA_NOT_PUBLISHED` or `INVALID`: the form can't be disabled until fixed; offer the fix in the same call (`area` without the code, or a corrected `cfg_data`), with a new card. There is no unpublish: to stop a page using the form, change the page's binding (manage-app-page skill).

**Re-enable a form** → Create or update a form, with `data.enabled: true` (§8.6 notes).

## User phrasing → call

| User says | Call |
|---|---|
| "show me frm-service-request" | `get_by_slug` `{ slug }` |
| "which forms do we have", "find the request form" | `list` `{}` / `list` `{ search }` |
| "create a form for service requests" | Create or update a form (create): the design question (P6) and the component question (P7) |
| "form only for now, using the five fields" | Create: still ask the design question, since naming fields is not a layout and "form only" is not a layout choice (P6) |
| "let me design the layout myself", "suggest a layout" | The P6 design question's answer: I'll place the fields / Suggest a layout |
| "put these two side by side", "make the notes full width" | Update: widths and positions (P6); the card's form preview shows the result |
| "add a status field", "place the checklist extension" | Create or update a form (update), P3 before the card; a `pivotly:dex` slot for the extension (P7) |
| "add the action buttons", "add a record header" | Update: a `pivotly:action_bar` (shows only on a page bound to a process) / `pivotly:record_header` (P7) |
| "add the Approve action as a button" | `config-item_action` `list` `{ search }` for its slug (P7); say a single action is a placeholder and offer the action bar |
| "make the status a dropdown" | Update: that field's `control` `select` with a `picklist` binding `{ slug }` (P4); ask which picklist if unknown |
| "make it two columns" | Update: `layout.default_columns` `2` (P2); sections with their own `cols` keep them, so offer to change those too |
| "put this form in the Sales area" | `config-item_functional-area` `list_published` → the area's `code` (P1) → Update with `area` = stored codes plus that code |
| "the domain changed, fix the form" | Domain check (P3): list the missing references, offer drop / keep / fix names, then Update |
| "why did my save fail" | Read `error_code`, the code in `message` and `details[]`; explain with the Errors table (P5) |
| "is this valid?", "check it before saving" | `validate_schema` with `validate_schema_as` `create` / `update` (if the live tool lists it) |
| "hide notes unless status is closed" | Update (`client_rules`): condition `status` `eq` `closed`, output `visible: true` on the section or attribute (P8) |
| "hide the notes when the status is open" | Update: condition `status` `neq` `open`, output `visible: true` (P8), never an output `visible: false` |
| "make the date required when it is closed" | Update: two rules, an always-matching show rule first, then the conditional `required: true` rule (P8) |
| "show me the form", "what will it look like" | Check what is live / preview what a user sees, step 3 (P9), no write |
| "limit the title to 120 characters" | Update (`constraints.max_length`), and say nothing enforces it |
| "publish it", "make it live" | Publish a form |
| "is it published", "why does the page show the old form" | `get` + `get_publication`, compare versions |
| "what will the user see" | `resolve` `{ slug }` |
| "resolve it for record 9d2f…" | Not available through this tool; offer `resolve` for a new record |
| "submit / save this filled form" | Not this tool: the transact-core-data skill |
| "unpublish it", "take it offline" | No unpublish; offer to change the page binding (manage-app-page skill) |
| "delete / disable it" | Disable a form; say the publication stays |
| "enable it again" | Re-enable a form |

## Pitfalls

- **The platform never checks a field's `attribute` against the target domain**, at save, publish or resolve (§6.5, §6.9): a missing attribute still resolves and shows no value. Hence P3 before every save.
- **`area` holds codes, not slugs** (§6.1): `finance`, not `fa-finance`. Hence P1. Stored codes are re-checked on every save, so an area unpublished later blocks updates and disable until it is removed (§14).
- **Delete only disables:** `soft_delete` sets `enabled` false; the form stays readable, listed and published, and still resolves (§8.7). There is no unpublish.
- **Saved ≠ published.** Every save leaves the publication as it was; pages and resolve change only after `publish`, which takes the last saved draft.
- **App or page publish doesn't cover forms.** A page bound to an unpublished form saves and publishes, then fails at resolve (404).
- **Update replaces `cfg_data` whole** and an update to an unknown id creates a form. Always `get` first, keep every key.
- **Slugs are permanent** and stay taken after disable. A slug of 101–128 characters saves, but `get_by_slug`, `publish`, `get_publication` and `resolve` take at most 100 (§2): keep slugs ≤ 100.
- **Field flags must be booleans:** `"maybe"` saves and publishes, then breaks every resolve with 400 `22P02`.
- **Editor keys are kept, not enforced.** `format`, `constraints`, `default_value`, `variant`, `color`, `ineligible_behavior`, action group `source` are stored as sent and read by nothing on the platform (§14).
- **`layout:tabs` is refused** (`INVALID_FIELD_TYPE`) although the editor offers it (P4).
- **A layout without a string `layout_type` (or a `sections` array) loses keys** when a Portal user opens and saves it: the editor drops `format`, `constraints`, `source_attribute`, `source_locked`, every `picklist` and `expression` logic. Hence P6's mandatory keys.
- **Without `cols` and `default_columns` the Form App draws 2 columns**, while the editor shows 12 (P6).
- **A client rule hides its target** until a rule matches and shows it, so a "required when" rule alone also hides the field (P8).
- **A single `action` draws no button** in the Form App; the action bar does, and only on a page bound to a process (P7).
- **Two `page` meanings:** 1-based for `filter`, 0-based for `list`.
- **An empty `expression`** with `logic` `expression` fails `EXPRESSION_REQUIRED_FOR_EXPRESSION_LOGIC`.
