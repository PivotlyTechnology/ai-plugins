---
name: manage-template
description: Find, read, list, create, update, validate and permanently delete Pivotly templates (named text content with ${...} placeholders that processes resolve by slug, stored as config items of item_type template, with a format, documented variables and functional-area codes) through the Pivotly MCP tool config-item_template, checking every save with validate_schema first. Use it whenever someone mentions a Pivotly template, a tpl- slug, a message or email body with placeholders, or template variables, even without naming Pivotly, e.g. create a service closeout summary template, add a technician_name placeholder to tpl-service-closeout, show me that template, list our templates, put the template in the sales functional area, delete that template for good, why did my template save fail, INVALID_VARIABLE_NAME, FA_NOT_PUBLISHED, CFG_ITEM_LOCKED.
category: core
---

```skill
category: core
```

# Manage Pivotly templates

`§` numbers cite the internal template API reference (revision 2026-11-12). That document is not shipped with this skill; everything needed is here.

## Safety / confirmation policy

- **Writes take effect at once.** A template has no publish step (§1, §9): a saved template is live immediately, and processes that resolve it by slug read the stored item, unless a process carries its own copy from its own publish (§1). Never promise a review or publish step after a save.
- **One confirmation per call.** `create`, `update` and `delete_permanently` each need the user's explicit yes on a Review card showing exactly what will be sent. A yes covers that one call, never a chain. If the user asks for a change, rebuild, validate again and show a new card.
- **Irreversible calls carry `confirm_irreversible: true` (server rule).** The server refuses `delete_permanently` unless the call has `confirm_irreversible: true` next to `operation` (never inside `args`). Add it only to the one call the user has just approved on its card; never to any other call, where the server refuses it too. A refusal that names `confirm_irreversible` means nothing was sent: show the card and wait for a yes. Never add the flag just to get past the refusal.
- **Validate before every create and update.** Run `validate_schema` on the exact `args` first and fix what it reports (only if the live tool lists it; see "validate_schema").
- **Every ⚠️ step renders the Review card with `show_widget`; Markdown only when that tool is unavailable or the call fails.**
- ⚠️⚠️ **`delete_permanently` is permanent.** The template is removed for good; there is no undo, no restore and no soft-delete (§8.7). Say so plainly on the card and in chat. Never call it "disable", "turn off" or "archive", and never offer `enabled: false` as an alternative or undo: `enabled` is stored only, nothing acts on it, and template resolution does not check it (§6.1).
- **Reads need no confirmation**: `filter`, `get_by_slug`, `get`, `list`, `validate_schema`.
- **Ask for unknown values before the card**, never inside it. The card shows the final payload, with no placeholders.
- Never retry a failed write unasked. Never call any operation against a guessed id: get ids from a read.

## Review card

Every ⚠️ step shows this card and waits for the reply. Never call the tool before it.

**Render procedure (required, in this order):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]` (silently; platform `desktop` unless the client is mobile).
3. Call `show_widget` with the HTML card below and a specific `title` such as `review_create_template_tpl_service_closeout`.
4. End the turn. Don't restate the card in prose (one short line at most). Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback. Never put `<details>` or HTML in the fallback.

**Plain words** (visible summary and All settings only; Markdown preview and JSON keep exact names)

| Source value | Say |
|---|---|
| `format: text/plain` | Plain text |
| `format: text/html` | HTML |
| `format: markdown` | Markdown |
| `format: application/json` | JSON |
| variable `type: text` / `number` / `boolean` / `date` | Text / Number / Yes/No / Date |
| variable `type: attribute` | Taken from the record |
| `enabled: true` / `false` | Enabled flag on / off (stored only) |
| `acl_required: true` | Restricted (access grants apply) |
| `acl_required: false` | Not restricted |
| `area` | Functional areas (codes) |
| `full_path` | Path |

**Icon per object type** (Tabler outline): template → `ti-template`; permanent delete → `ti-trash`.

**Summary column headers:** create → "Placeholder" | "Type · notes" (one row per `cfg_data.variables[]` entry; if there are none, "Setting" | "Value" with slug, name, format, functional areas); update → "Change" | "Now → after" (one row per changed value; a `cfg_data.content` change reads "Content" | "Edited · N lines → M lines"); delete → "Setting" | "Value".

**Subtitles:** "New template · {description or name}", "Update · version {n} → {n+1}", "Delete permanently · cannot be undone".

**Settings line:** "Format {plain} · {k} functional areas · Enabled flag {on/off}". **Warning line** (only when it applies): on update "Replaces the whole content and variables" when `cfg_data` changes; on a restricted item "Restricted item · area changes need access-control manage rights"; on delete "Removed for good · no undo · processes resolving this slug get no text".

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
    <i class="ti ti-{icon}" style="font-size:20px;margin-top:2px;color:var(--text-secondary)" aria-hidden="true"></i>
    <div>
      <p style="margin:0;font-weight:500">{Template name}</p>
      <p style="margin:0;font-size:13px;color:var(--text-secondary)">{What happens} · {description}</p>
    </div>
  </div>
  <div style="border-top:0.5px solid var(--border);margin:14px 0 12px"></div>
  <div style="display:grid;grid-template-columns:1fr 1fr;row-gap:8px;font-size:13px">
    <span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">{Column 1 header}</span><span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">{Column 2 header}</span>
    <span style="color:var(--text-secondary)">{Row label}</span><span style="font-weight:500">{Plain value}</span>
  </div>
  <p style="font-size:13px;color:var(--text-secondary);margin:14px 0 0">{settings line}</p>
  {only if a warning applies:}
  <p style="font-size:13px;color:var(--text-warning);margin:6px 0 0">{warning, one line}</p>
  <div style="display:flex;gap:8px;margin-top:14px">
    <button onclick="sendPrompt('Yes, {operation} {target}')">{Create template | Update template | Delete permanently} ↗</button>
    <button onclick="sendPrompt('I want to change something in {target}')">Request changes ↗</button>
  </div>
</div>
<details class="rc-panel"><summary>All settings</summary>
  {groups: Identity (slug, name, description, path, id on update), Content (format, the full content in a <pre>), Placeholders (one row per variable with type, description, default), Access (functional areas, restricted, enabled flag)}
  <p class="rc-group">{Group}</p>
  <div class="rc-kv"><span class="k">{Label}</span><span>{plain value, or <code>exact_id</code>}</span></div>
</details>
<details class="rc-panel"><summary>Markdown preview</summary>
  <table class="rc-md"><thead><tr><th>name</th><th>type</th><th>description</th><th>default_value</th></tr></thead><tbody><tr><td><code>{name}</code></td><td><code>{type}</code></td><td><code>{description}</code></td><td><code>{default_value or —}</code></td></tr></tbody></table>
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
For `delete_permanently` the proceed button reads "Delete permanently ↗" and the warning line is always shown.

**Markdown fallback (only when the render procedure can't run):**
> **{Template name}**
> {What happens} · {description}
>
> | {Column 1 header} | {Column 2 header} |
> |---|---|
> | {Row label} | **{Plain value}** |
>
> {settings line} · {warning, if any}
>
> Reply **yes** to {create template / update template / delete permanently}, or **show settings** / **show markdown** / **show JSON** to see more.

On request: settings as a two-column Markdown table (Setting | Value), markdown as Markdown tables with exact names in backticks, JSON in a fenced ` ```json ` block.

## Mental model

- A **template** is a config item of `item_type` `template`: a named piece of text (`cfg_data.content`) with `${...}` placeholders. Processes resolve it by slug and replace the placeholders with values from the record and context they work on (§1). No operation here resolves a template.
- `cfg_data` holds `content`, `format`, `variables` (documentation of the placeholders) and an optional `slug` copy (§6.2). `{}` is a valid `cfg_data`.
- **Identity:** `id` (uuid, set by the platform) and `slug` (unique across all config items of every type, cannot change; convention `tpl-`) (§6.1).
- **Lifecycle:** create → update (each update stores `version` + 1) → permanent delete. No publish step; saved = live (§1, §9).
- **Functional areas:** `area` holds functional-area **codes** (not slugs), each a published, active functional area (§6.1).
- **Restricted items:** `acl_required: true` makes view/edit/delete also need access grants, on the item or on its functional areas (§3.2).

## Prerequisites

- The Pivotly MCP server is connected; the tool appears as `config-item_template` (no server prefix). The tenant comes from the MCP request's `x-tenant-id` header; request headers are not tool inputs, and no `x-app-slug` or `x-run-identity-token` header is sent (tool listing).
- Role permissions: `template.list` (filter, list), `template.view` (get, get_by_slug), `template.create`, `template.edit`, `template.delete`; `acl.manage` to change `acl_required`, or `area` on a restricted item (§3.2).
- Never send `id` on create, nor read-only keys (`created_at`, `created_by`, `modified_at`, `modified_by`, `depth`, `is_deleted`, `deleted_at`).

## Tool: `config-item_template`

Input: `{ operation, validate_schema_as?, args }`. `operation` is required; `args` omitted = `{}`; `validate_schema_as` only with `validate_schema`. Results are the raw API response (§4): success `{ data, meta, status, error: false, message?, pagination? }`, error `{ data: null, meta, status, error: true, message, details?, error_code? }`.

Not documented in the tool listing: an `outputSchema` and `annotations`, and how the tool marks a failed call (for example an `isError` result). Read the result's `status`, `error`, `error_code`, `message` and `details` before chaining; side effects below come from the doc.

### filter — list by exact column values (§8.1)

Read-only. Exact, case-sensitive equality on each sent filter, combined with AND; no sort, no total. Restricted items are listed.

| args key | Type | Req | Notes |
|---|---|---|---|
| `itemType` | string | ! | exactly `"template"` |
| `id` | string | ? | uuid; a non-uuid fails with 500 |
| `version`, `depth` | number | ? | integers |
| `enabled`, `isDeleted` | boolean or string | ? | `true`/`1`/`false`/`0` |
| `name`, `description`, `slug`, `fullPath` | string | ? | exact |
| `createdBy`, `modifiedBy` | string | ? | uuid |
| `parentItemId` | string | ? | ⚠️ not usable: filtering on it fails with 500, and reads return `parentItemId` as `null` (§8.1, §14) |
| `page` | number | ? | ≥ 1, default 1 |
| `limit` | number | ? | ≤ 100, default 25; no minimum: `0` → empty page, negative → every row when `page` is 1, 500 when `page` ≥ 2 (§5.1) |

Output: `data` = array of read-form records (§6.5), no `pagination`. Page until a page returns fewer than `limit` rows. Send `isDeleted: false` to hide legacy deleted rows.
Errors: 500 `Failed to fetch config items by columns` → a filter value the column can't hold; fix the value.
Example: `{ "operation": "filter", "args": { "itemType": "template", "slug": "tpl-service-closeout", "isDeleted": false, "limit": 25 } }`

### get_by_slug — one template by slug (§8.2)

Read-only. `args.slug` (string, required, exact, case-sensitive; no surrounding spaces). Output: `data` = read-form record plus `access` (§6.6); `message` `Config item retrieved successfully`.
Errors: 404 `NOT_FOUND` `No viewable configuration item matches the request not found` → no such template, or the caller may not view it (same answer); 404 `template with slug "<slug>" not found` → strip spaces from the slug.
Example: `{ "operation": "get_by_slug", "args": { "slug": "tpl-service-closeout" } }`

### get — one template by id (§8.3)

Read-only. `args.id` (uuid, required). Output as `get_by_slug`, without `message`.
Errors: 404 `NOT_FOUND` → not found or not viewable; 404 `Config item type mismatch: expected template, got <type> not found` → the id is another item type; 500 `Internal server error` → the id is not a uuid.

### list — paged list with sort and filter (§8.4, §5.2)

Read-only. Restricted items are listed.

| args key | Type | Notes |
|---|---|---|
| `fetchType` | `"paginated"` \| `"list"` | default `paginated`; `list` returns every row |
| `page` | number | ≥ 0, zero-based, default 0 |
| `pageSize` | number | 1–100, default 25 |
| `slugContains` | string | case-insensitive; `%` and `_` act as wildcards |
| `search` | string | name or slug contains, case-insensitive; `%`/`_` wildcards |
| `sortModel` | array | structured value (not a string): `[{ "field", "sort": "asc" \| "desc" }]`; the tool JSON-encodes it. Default `createdAt` desc |
| `filterModel` | array or object | structured value: a bare array of items, or `{ items?, logicOperator?: "and" \| "or", quickFilterValues?: string[], quickFilterLogicOperator?: "and" \| "or" }`; item `{ field, operator, value? }` |

Fields (sort and filter): `id`, `itemType`, `isDeleted`, `version`, `enabled`, `parentItemId` (⚠️ not usable), `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`, `area`, `aclRequired`.
Operators: `contains`, `doesNotContain`, `startsWith`, `endsWith` (string value, case-insensitive), `equals`/`is`/`=`, `doesNotEqual`/`not`/`!=`, `>`/`after`, `>=`/`onOrAfter`, `<`/`before`, `<=`/`onOrBefore`, `isEmpty`, `isNotEmpty`, `isAnyOf` (non-empty array). A comparison item with a null or missing `value` is skipped; an unknown field is skipped (§5.2).
Output: `data` array of read-form records, `pagination` `{ page, page_size, total_records }` (`page`/`page_size` null with `fetchType: "list"`).
Errors: 500 `Failed to fetch config items` → a value the field can't hold (for example text against `version`).
Example: `{ "operation": "list", "args": { "page": 0, "pageSize": 10, "search": "closeout", "sortModel": [{ "field": "createdAt", "sort": "desc" }], "filterModel": { "items": [{ "field": "isDeleted", "operator": "is", "value": false }], "logicOperator": "and" } } }`

### create — new template (§8.5) ⚠️ writes; live at once

**Slug check before create (S1).** Once the slug is chosen, and before `validate_schema` and the create Review card, call `pivotly_check_slug` with `{ "slug": "<slug>" }`. It is a read: no card, no approval. Slugs are unique across every config item type, and a deleted item keeps its slug, so a `get_by_slug` on this type alone is not enough. `taken` → name each holder (item type, name, deleted or not), propose a free slug and check it again; no create card. `unknown` → say which types could not be checked (`not_checked`) and add that as a warning line on the card. `available` → go on. The create can still be refused as a duplicate; then follow the error table.

Confirm first (Review card). `args`: `data` (required), `parameters` (optional, `{}` only; `id` forbidden).

| `data` key | Type | Req | Default / rule |
|---|---|---|---|
| `slug` | string | ! | `^[a-z][a-z0-9_-]{0,127}$`, not starting with `sys_`, unique across all config items; convention `tpl-` |
| `item_type` | string | ! | exactly `"template"` |
| `cfg_data` | object | ! | see "cfg_data"; `{}` is valid |
| `name` | string | ? | ≤ 255; missing or `""` → the slug |
| `description` | string \| null | ? | ≤ 1000; default `null` |
| `full_path` | string | ? | ≤ 500; missing or `""` → the slug |
| `parent_item_id` | string (uuid) | ? | existence not checked; `null` refused |
| `enabled` | boolean \| null | ? | `null` or missing → `true`; stored only |
| `area` | string[] | ? | functional-area codes, each published and active; default `[]` |
| `acl_required` | boolean | ? | default `false`; `true` is rejected on create |
| `version` | integer | ? | ignored, never sent |
| `id` | — | forbidden | |

Output (201): `data` = stored row in write form (snake_case, §6.5); `meta` `{ action: "insert", id, slug, version: 1, item_type }`; `message` `success`.
Errors → next action:
- 400 `INVALID` `Validation failed` → fix each `details[]` entry (§6.4 table under "cfg_data"), validate, new card.
- 409 `23505` `Slug "<slug>" already exists. Provide _parameters.id to update the existing record (id=<id>).` → a template already has this slug: offer to update that one, or pick another slug. If the id belongs to a legacy deleted row, no operation here frees the slug (§14).
- 400 `22023` `Slug "<slug>" already exists with item_type "<other type>"; cannot save as "template".` → choose another slug.
- 400 `22023` with `… Code: FA_NOT_PUBLISHED` → a code in `area` is not a published, active functional area; ask for the right code.
- 400 `22023` with `… Code: ACL_MANAGE_GRANT_REQUIRED` → `acl_required: true` on create; create unrestricted first.
- 403 `ACCESS_DENIED` `template.create is required to create this item` → the user lacks the right; stop.
Not idempotent: a retried successful create fails with 409.

### update — change a template (§8.6) ⚠️ writes; live at once

Confirm first (Review card). `args`: `id` (uuid, required), `data` (required), `parameters` (optional; `id` must equal `args.id`, never sent).

**A full resubmission.** `data` must carry `slug` (the CURRENT slug), `item_type: "template"` and the **complete** `cfg_data`, which replaces the stored one as a whole: any key left out is removed. Read the item first and resend its full `cfgData` with the change applied.

| `data` key | Rule on update |
|---|---|
| `slug` | ! must equal the stored slug (cannot change) |
| `item_type` | ! `"template"` |
| `cfg_data` | ! complete; replaces the stored `cfg_data` |
| `name` | omitted → kept; trimmed; blank → `INVALID` `REQUIRED` at `$.name` |
| `description` | omitted → kept; `null`, `""` or blank → cleared |
| `full_path` | omitted → kept; blank → 409 `23502` |
| `parent_item_id` | omitted → kept |
| `enabled` | omitted → kept; `null` → 409 `23502` |
| `area` | omitted → stored list kept (and re-checked); a list replaces it; `[]` clears it |
| `acl_required` | omitted → kept; a change needs `acl.manage` (plus an effective manage Allow when restricted) |
| `id` | optional, must equal `args.id`; never sent |
| `version`, `created_at`, `created_by`, `modified_at`, `modified_by`, `depth` | `version`/`modified_*`/`depth` ignored; `created_at`/`created_by` refused |

Output (200): write-form row; `meta` `{ action: "update", id, slug, version, item_type }`. ⚠️ An unknown `args.id` **creates** a template with that id (`meta.action` `insert`, `version` 1): always take the id from a read, and check `meta.action`.
Errors → next action:
- 400 `INVALID` → fix `details[]`, validate, new card.
- 400 `22023` `Slug mismatch for id <id> (existing="…", provided="…")` → send the stored slug; a slug cannot be renamed.
- 400 `22023` with `… Code: FA_NOT_PUBLISHED` → a sent **or kept** area code is no longer published/active; ask which codes to keep.
- 403 `ACCESS_DENIED` `Changing the area of a restricted item requires acl.manage and resource ACL manage on it` → stop; the user needs access-control manage rights.
- 403 `42501` with `… Code: ACCESS_DENIED` or `… Code: ACL_MANAGE_GRANT_REQUIRED` → `acl_required` change without the rights; stop.
- 403 `ACCESS_DENIED` `template.edit (and the item's resource ACL edit when restricted) is required` → stop.
- 404 `NOT_FOUND` → not viewable, or a legacy deleted row.
- 409 `CFG_ITEM_LOCKED` → the item came from a configuration release and is locked: `name`, `description` and `cfg_data` can't change here (the message names where to change it); `enabled`, `full_path`, `area`, `parent_item_id`, `acl_required` stay writable with the stored `cfg_data` resent unchanged.
- 409 `23502` → `full_path` blank or `enabled: null`.
No version check: the last write wins.

### delete_permanently — remove a template for good (§8.7) ⚠️⚠️ irreversible

Confirm first (Review card, "Delete permanently ↗"). `args.id` (uuid, required). The item is found **by id alone, not by type**: only send an id you just read as a template.
Effect: the template is removed permanently; its slug becomes free; its change history is kept; access grants recorded for it are not removed. Processes resolving the slug then get no text, unless they carry their own copy (§8.7). No undo.
Output: `data` `{ id, item_type, slug, version }`; `meta` `{ action: "delete", id, cleaned: {} }`; `message` `delete`.
Errors: 404 `NOT_FOUND` `No live configuration item matches the request not found` → already gone (repeating the call gives this); 404 `… viewable …` → not viewable; 403 `ACCESS_DENIED` → no delete right; 409 `CFG_ITEM_LOCKED` → locked by a configuration release; the lock must be overridden first, which this tool cannot do.

## validate_schema

Read-only, writes nothing, needs no confirmation (tool listing). `validate_schema_as`: `"create"` | `"update"` (required here, not allowed with any other operation) and `args` = exactly the `args` that operation will be sent.
- **Only if the live tool lists it**: check the tool's `operation` enum as the client shows it now. If `validate_schema` is missing, or a call is rejected because `operation` doesn't accept it, skip every validation step for the rest of the conversation and go straight to the card. That is not a payload problem.
- **Passed** (result text starts with `validation: passed`): show the card for the same `args`; the card may carry one muted line from the result's `not_checked`.
- **Rejected** (an error listing each issue with its path, e.g. `operation "create": args.data.slug: …`): no card. Fix mechanical issues yourself (`item_type` missing, a `cfg_data.slug` that differs from `slug`, your own type mistakes). A fix that changes a value the user gave (their slug, a variable name, a format, an area code) is shown and asked first. Validate again; after 3 failed rounds, stop and report.
- Which save-time checks it covers is not documented. Slug uniqueness, area codes, permissions, the release lock and possibly the §6.4 content checks run only when the write runs; keep the write's error handling.

## cfg_data (§6.2–§6.4)

| Key | Rule | Failure (`details[].code` at path) |
|---|---|---|
| `content` | string; `${...}` placeholders stored as written, not checked | `TYPE` at `$.cfg_data.content` |
| `format` | `text/plain` \| `text/html` \| `markdown` \| `application/json` when set; display metadata only | `INVALID_FORMAT` at `$.cfg_data.format` |
| `variables` | array of objects when present | `TYPE` at `$.cfg_data.variables` / `$.cfg_data.variables[<n>]` |
| `variables[].name` | `^[a-z][a-z0-9_]*$` when non-empty; unique case-insensitively | `INVALID_VARIABLE_NAME`, `DUPLICATE_VARIABLE_NAME` |
| `variables[].type` | `text` \| `number` \| `boolean` \| `date` \| `attribute` when set | `INVALID_VARIABLE_TYPE` |
| `variables[].description`, `default_value` | any, not checked | — |
| `slug` | when set, equals the outer `slug` | `SLUG_DENORM_MATCH` at `$.cfg_data.slug` |
| any other key | stored as sent | — |

Slug failures: `VALUE` (pattern or > 128 characters) and `RESERVED_PREFIX_SYS` at `$.slug`. All failures come back together in one 400 `INVALID` with `details[]` entries `{ path, code, detail, severity, remediation, current?, proposed? }` (§6.4).

## Shared mechanics

- **Mixed key styles, on purpose.** Reads return camelCase keys (`itemType`, `cfgData`, `fullPath`, `parentItemId`, `aclRequired`); writes take and return snake_case (`item_type`, `cfg_data`, `full_path`, `parent_item_id`, `acl_required`) (§6.5). Tool `args` for `filter` and `list` are camelCase like the query parameters. When building an update from a read, map each key through §6.5 (for example `cfgData` → `cfg_data`); never send read keys or read-only keys in `data`.
- **`access` block** on `get` / `get_by_slug`: `can_edit`, `can_delete`, `can_manage` tell what this caller may do (§6.6). `can_publish` and `can_execute` have no use for templates.
- **Functional-area codes.** `config-item_functional-area` (its `list_published` operation) lists published, active areas; an area's code is its slug without `fa-` (tool listing). The platform removes duplicates and blanks and sorts the list (§6.1).
- **Restricted items** (`aclRequired: true`): view needs an effective Allow (else 404), edit/delete an Allow (else 403). The `area` codes decide which functional-area grants apply, which is why changing them needs `acl.manage` plus an effective manage Allow (§3.2).

## Workflows

### Find and read a template
1. Slug known → `get_by_slug`. Id known → `get`. Otherwise `list` with `search` (and the `isDeleted` filter item `is false`), then read the chosen one.
2. Show name, slug, format, the content, the variables, the functional areas and what the caller may do (`access`).

### Create a template
1. Gather: slug (suggest `tpl-…`), name, content with `${...}` placeholders, format, one variable entry per placeholder the user wants documented, functional-area codes. Ask for anything only the user knows.
2. Build `args.data` (`item_type: "template"`). Leave out `acl_required` (it cannot be `true` here) and `id`.
3. Validate, only if the live tool lists `validate_schema` (otherwise step 4): `validate_schema` with `validate_schema_as: "create"` and the exact `create` args. Rejected → fix mechanical issues; a fix that changes a value the user gave: show it and ask first. Validate again; after 3 rounds, stop and report. Passed → step 4.
4. ⚠️ Preview the same payload → Review card (render, then wait). The user requests a change → back to step 3.
5. Call `create` with exactly that payload. On error: report it, propose a fix, back to step 3. Never retry unasked.
6. Report the saved `id`, `slug` and `version` from the result, and that it is live now.

### Update a template (content, variables, name, functional areas)
1. Read it (`get_by_slug` or `get`). Note `id`, `slug`, `version`, `cfgData`, `area`, `aclRequired` and `access`. If `access.can_edit` is false, stop and say so. On a restricted item, an `area` change needs `access.can_manage` true.
2. Build `args`: `id`; `data.slug` = stored slug, `data.item_type: "template"`, `data.cfg_data` = the complete stored `cfgData` with the user's change applied. Add only the optional keys that change (`name`, `description`, `full_path`, `enabled`, `area`, `acl_required`). Never send `parent_item_id: null`: reads always return null (§14), so leave it out.
3. `area`: codes, not slugs. Sending a list replaces the stored one; `[]` clears it; leaving it out keeps it.
4. Validate, only if the live tool lists `validate_schema` (otherwise step 5): `validate_schema` with `validate_schema_as: "update"` and the exact `update` args. Rejected → fix mechanical issues; a fix that changes a value the user gave: show it and ask first. Validate again; after 3 rounds, stop and report. Passed → step 5.
5. ⚠️ Preview: "Now → after" for every changed value → Review card (render, then wait). The user requests a change → back to step 4.
6. Call `update` with exactly that payload. Check `meta.action` is `update` (an `insert` means the id was unknown and a new template was made: report it). On error: report, propose a fix, back to step 4. Never retry unasked.
7. Report the new `version`; the change is live now.

### Delete a template permanently
1. Read it by id or slug; confirm `itemType` is `template`; note `access.can_delete`.
2. Tell the user plainly: this removes the template for good, with no undo, and processes that resolve its slug will get no text.
3. ⚠️⚠️ Preview → Review card with "Delete permanently ↗" and the warning line (render, then wait).
4. Call `delete_permanently` with `{ "id": "<id>" }` and `confirm_irreversible: true`.
5. Verify with `get` on the same id: 404 `NOT_FOUND` confirms it is gone. Report that, and that the slug is free again.

## User phrasing → call

| User says | Call |
|---|---|
| "show me tpl-service-closeout", "what's in that template" | `get_by_slug` `{ slug }` |
| "list our templates", "find the closeout template" | `list` `{ search: "closeout", filterModel: { items: [{ field: "isDeleted", operator: "is", value: false }] } }` |
| "templates created by this user", "exact name match" | `filter` `{ itemType: "template", createdBy \| name, isDeleted: false }` |
| "newest templates first" | `list` `{ sortModel: [{ field: "createdAt", sort: "desc" }] }` |
| "templates in the sales area" | `list` `{ filterModel: [{ field: "area", operator: "contains", value: "sales" }] }` |
| "make a template for …" | Create workflow → `create` |
| "add a placeholder / variable", "change the wording" | Update workflow → `update` with the full `cfg_data` |
| "put it in the sales functional area", "remove its areas" | Update workflow → `data.area: ["sales"]` / `[]` |
| "check this before saving", "is this valid?" | `validate_schema` with `validate_schema_as: "create"` or `"update"` |
| "delete it", "remove it for good" | Delete workflow → `delete_permanently` |
| "disable / turn off the template" | Explain: `enabled` changes nothing that resolves templates (§6.1); the only removal is permanent delete. Ask what they want. |

## Pitfalls

- **Unknown keys:** the REST layer drops unknown `data` keys silently (§6.1), but the tool refuses keys outside its list (for example `is_deleted`, `deleted_at`) before sending.
- **Legacy deleted rows:** rows deleted under an earlier platform behaviour can appear in `filter`/`list` with `isDeleted: true`; they can't be read, updated or deleted (404) and keep their slug taken (§14).
- **`parentItemId`** is always `null` on reads and unusable in filters and sorts (§14).
- **Placeholders aren't checked** at save and need not match `variables`; a typo shows only when a process resolves the template (§14).
- **Non-uuid ids give 500**, not 400 (§14). Check ids before calling.
- **`sortModel` / `filterModel`** are passed as structured values; the platform silently ignores a malformed one, and skips items with unknown fields or unsuitable values (§5.2).
- **Kept area codes are re-checked** on every update: a code whose area was unpublished blocks any update until it is removed from `area`.
- **Date-times** differ by layer: reads `2026-11-12T08:15:30.123Z`, writes `2026-11-12T08:15:30.123456+00:00` (§6.5).
- **Errors with a database state code** (`22023`, `23502`, `23505`, `42501`): branch on `error_code`, the embedded `Code: …` suffix and `message`, never on `details` (§14).
