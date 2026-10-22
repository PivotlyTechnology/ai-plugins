---
name: manage-template
description: "Find, read, list, create, update and disable (soft-delete) Pivotly templates (reusable text such as emails, notes or messages with ${variable_name} placeholders and a documented variables list, stored as template config items) through the Pivotly MCP tool config-item_template. Use it whenever someone mentions a Pivotly template, a tpl- slug, or message text with placeholders, even without naming Pivotly. Triggers: create a closeout email template, what does tpl-service-closeout say, add ${technician_name} to the closeout template, switch the template to markdown, find templates about invoices, which templates are disabled, disable that template, turn the template back on, why did my template save fail, INVALID_VARIABLE_NAME, DUPLICATE_VARIABLE_NAME, Slug already exists."
category: core
---

```skill
category: core
```

# Manage Pivotly templates

`§` numbers below cite the internal template API reference (revision 2026-10-17). That doc is not shipped with the plugin; everything needed to use the tool is in this file.

## Safety / confirmation policy

- **Never write without confirmation.** Before every `create`, `update` and `soft_delete`, show the exact change on the Review card and wait for an explicit yes (a button click or a reply). One yes covers one call. Never chain two writes on one yes.
- **Every ⚠️ step renders the Review card with `show_widget`.** Markdown only when that tool is unavailable or the call fails.
- **Never guess ids or slugs.** Get every `id` and `slug` from a read (`filter`, `get_by_slug`, `get`, `list`) or from the user verbatim. If a lookup returns several matches, list them and ask. If it returns none, say so; never invent one.
- **Writes take effect immediately.** Templates have no publish step (§1, §9). A saved template is usable by processes at once, so there is no later review point: the card is the only gate.
- **`update` with an unknown id creates a new template** (§8.6). Always `get` the id first, in the same task, so you know it exists.
- **`soft_delete` disables; it does not delete** (§8.7). Say so on the card.
- Resolve unknown values (slug, format, variable types) by asking *before* the card. The card shows the final payload, never a `<placeholder>`.
- Never send `cfg_data._runtime`, `Authorization` or any header as an arg.

## Review card

Every ⚠️ step shows this card and waits for the reply. Never call the tool before it.

**Render procedure (required, in this order):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]`, platform `desktop` unless the client is mobile (silently).
3. Call `show_widget` with the HTML card below and a specific `title` such as `review_create_template_tpl_service_closeout`.
4. End the turn. Don't restate the card in prose (one short line at most). Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback. Never put `<details>` or HTML in the fallback.

**Plain words** (visible summary and All settings only; Markdown preview and JSON keep exact names)

| Source value | Say |
|---|---|
| `format` `text/plain` / `text/html` / `markdown` / `application/json` | Plain text / HTML / Markdown / JSON |
| `format` absent, `""` or `null` | No format label |
| variable `type` `text` / `number` / `boolean` / `date` | Text / Number / Yes/No / Date |
| variable `type` `attribute` | From the record |
| variable `type` absent | No type |
| `default_value` | default {value} (used when the value can't be filled) |
| `enabled: true` / `false` | Enabled / Disabled |
| `parent_item_id` | Parent item {id} |
| `full_path` | Path {value} |

**Icon:** template → `ti-template` (Tabler outline).

**Card per operation**

| Operation | Title | Subtitle | Summary header | Rows |
|---|---|---|---|---|
| `create` | the name (or slug) | `New template · {description}` | Placeholder \| Type · options | one per `variables` entry: name → plain type · default |
| `update` | the name | `Update · version {n} → {n+1}` | Change \| Before → after | one per changed value (name, description, format, content, each added/removed/changed variable, enabled) |
| `soft_delete` | the name | `Disable · version {n} → {n+1}` | Setting \| Value | Slug, Status (Enabled → Disabled), Version |

- Below the summary on `create` and `update`, show the content in a `<pre>` block (escape `<` and `&`): all of it up to ~15 lines, else the first 15 lines and "full text in All settings".
- Settings line: format · Enabled/Disabled · slug.
- Warning line when it applies: `update` → "Replaces the whole definition; keys left out are removed." `soft_delete` → "Processes that use this slug still fill it in, and the slug stays taken." Any write → "Placeholder ${x} has no variables entry" or "Variable x is not used in the content" (both are accepted by the platform, §6.3).
- Buttons: "Create template ↗" / "Save changes ↗" / "Disable template ↗", and "Request changes ↗".
- All settings groups: Identity (slug, name, description, full path, parent), Definition (format, full content, every variable with all its keys), Status (enabled, version before/after).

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
    <i class="ti ti-template" style="font-size:20px;margin-top:2px;color:var(--text-secondary)" aria-hidden="true"></i>
    <div>
      <p style="margin:0;font-weight:500">{Template name}</p>
      <p style="margin:0;font-size:13px;color:var(--text-secondary)">{What happens} · {description}</p>
    </div>
  </div>
  <div style="border-top:0.5px solid var(--border);margin:14px 0 12px"></div>
  <div style="display:grid;grid-template-columns:1fr 1fr;row-gap:8px;font-size:13px">
    <span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">{Column 1 header}</span><span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">{Column 2 header}</span>
    <span style="color:var(--text-secondary)">{Row label}</span><span style="font-weight:500">{Plain value} · {notes}</span>
  </div>
  {create / update only:}
  <pre style="font-family:var(--font-mono);font-size:12px;white-space:pre-wrap;margin:12px 0 0;padding:8px 10px;background:var(--surface-1);border-radius:var(--radius)">{content, escaped}</pre>
  <p style="font-size:13px;color:var(--text-secondary);margin:14px 0 0">{format · status · slug}</p>
  {only when a warning applies:}
  <p style="font-size:13px;color:var(--text-warning);margin:6px 0 0">{warning, one line}</p>
  <div style="display:flex;gap:8px;margin-top:14px">
    <button onclick="sendPrompt('Yes, {operation} {slug}')">{Verb} template ↗</button>
    <button onclick="sendPrompt('I want to change something in {slug}')">Request changes ↗</button>
  </div>
</div>
<details class="rc-panel"><summary>All settings</summary>
  {repeat per group:}
  <p class="rc-group">{Group}</p>
  <div class="rc-kv"><span class="k">{Label}</span><span>{plain value, or <code>exact_id</code>}</span>{…one pair per setting}</div>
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

**Markdown fallback (only when the render procedure can't run):**
> **{Template name}**
> {What happens} · {description}
>
> | {Column 1 header} | {Column 2 header} |
> |---|---|
> | {Row label} | **{Plain value} · {notes}** |
>
> {content, in a fenced block}
>
> {format · status · slug} · {warning, if any}
>
> Reply **yes** to {verb} the template, or **show settings** / **show markdown** / **show JSON** to see more.

On request: settings as a two-column Markdown table (Setting | Value), markdown as Markdown tables with exact names in backticks, JSON in a fenced ` ```json ` block.

## Mental model

- A **template** is a config item of type `template`: named text (`cfg_data.content`) with `${variable_name}` placeholders, an optional `format` label and an optional `variables` list that documents the placeholders (§1, §6).
- Processes reference a template by its **slug** and fill the placeholders from the record they are processing when they run. That resolution happens in the process endpoints, outside this skill (§6.5).
- You can find (`filter`, `list`), read (`get_by_slug`, `get`), author (`create`, `update`) and disable (`soft_delete`) templates. There is no publish and no hard delete (§1, §8.7).
- A published process keeps its own copy of the templates it uses; if its copy has no entry for a slug, it reads the current template (§1). So an edit may not reach a process until that process is published again.
- Identity: `id` (UUID, server-generated) and `slug` (unique across **all** config items of every type, including disabled ones; cannot change). The `tpl-` slug prefix is a convention only (§6.1).

## Prerequisites

- The Pivotly MCP connector is connected and the user is signed in. The server sends the user's identity; never pass a token or header as an arg.
- The tenant comes from the MCP request's `x-tenant-id` header, set by the connection, not by you.
- The user needs a permission on object type `template` per operation (§3.4): `filter` / `list` → `list`; `get_by_slug` / `get` → `view`; `create` → `create`; `update` → `change`; `soft_delete` → `delete`.

## The tool: `config-item_template`

Input `{ operation, args }`. `operation` is required, one of `filter` | `get_by_slug` | `get` | `list` | `create` | `update` | `soft_delete`. `args` omitted = `{}`. The schema rejects keys it doesn't list.

### `args` (exactly the schema's properties)

| Arg | Type | Used by | Notes |
|---|---|---|---|
| `itemType` | string, const `"template"` | `filter` (required) | Always `"template"`. |
| `id` | string | `get` / `update` / `soft_delete` (required); `filter` (optional) | A UUID. On `filter`, a full UUID only (§8.1). |
| `version` | number | `filter` | Exact match, an integer. |
| `enabled` | boolean or string | `filter` | `true` / `false` (also `"true"`, `"false"`, `"1"`, `"0"`, any case). Disabled templates are included unless given. |
| `isDeleted` | boolean or string | `filter` | Same spellings; every template reads `false`. |
| `name` | string | `filter` | Exact, case-sensitive. |
| `description` | string | `filter` | Exact. |
| `slug` | string | `get_by_slug` (required); `filter` | Exact, case-sensitive. |
| `fullPath` | string | `filter` | Exact. |
| `depth` | number | `filter` | Exact, an integer. |
| `createdBy` / `modifiedBy` | string | `filter` | A full user UUID. |
| `parentItemId` | string | `filter` | A full UUID; matches the stored parent. |
| `page` | integer ≥ 0 | `filter` (1-based, ≥ 1, default 1); `list` (0-based, default 0) | Different bases per operation. |
| `limit` | integer ≤ 100 | `filter` | Default 25. `0` returns `[]`; negative fails with 500. |
| `fetchType` | `"list"` \| `"paginated"` | `list` | Default `paginated`; `list` returns every match and ignores `page` / `pageSize`. |
| `pageSize` | integer 1–100 | `list` | Default 25. |
| `slugContains` | string | `list` | Slug contains this, ignoring case. |
| `search` | string | `list` | Name or slug contains this, ignoring case. |
| `sortModel` | string, array or object | `list` | `[{ field, sort: "asc" \| "desc" }]`, camelCase read field names. Default `createdAt` desc. |
| `filterModel` | string, array or object | `list` | See Shared mechanics. |
| `parameters` | object `{ id? }` | `create` / `update` / `soft_delete` | `id`: forbidden on `create`, must equal `args.id` on `update`, ignored on `soft_delete`. Never sent. Leave it out. |
| `data` | object | `create` / `update` (required); `soft_delete` (optional) | snake_case keys, below. |

### `args.data` — snake_case write keys

| Key | Type | `create` | `update` | Notes |
|---|---|---|---|---|
| `slug` | string | required | required, the current slug | 1–128 chars matching `^[a-z][a-z0-9_-]{0,127}$`, not starting with `sys_`, unused by any config item. The tool accepts up to 255; 129–255 fails at save (`VALUE` twice). Cannot change. |
| `item_type` | string | required, `"template"` | required, `"template"` | |
| `cfg_data` | object | required (`{}` is accepted) | required, **complete** | Replaces the stored `cfg_data` whole. See `cfg_data` below. |
| `name` | string ≤ 255 | optional, defaults to the slug | optional, kept if omitted | Not `null`. On update, blank fails (`REQUIRED`). |
| `description` | string ≤ 1000 or `null` | optional, default `null` | optional, kept if omitted | On update, `""` or blank stores `null`. |
| `parent_item_id` | UUID string | optional | optional | Not `null`; cannot be cleared once set; existence not checked. |
| `full_path` | string ≤ 500 | optional, defaults to the slug | optional, kept if omitted | Not `null`. On update, blank fails (`23502`). |
| `enabled` | boolean or `null` | optional, `null`/omitted → `true` | optional; `null` fails (`23502`) | `soft_delete` forces `false`. |
| `version` | positive integer | ignored | ignored | Server-set. Never send. |
| `id` | UUID string | forbidden | optional, must equal `args.id` | Never send. |

### Output (all operations)

The raw API response envelope (§4): `{ data, meta, status, error, message?, pagination?, details?, error_code? }`.
- **Reads** (`filter`, `get_by_slug`, `get`, `list`) return **camelCase** keys: `id`, `itemType`, `slug`, `name`, `description`, `fullPath`, `parentItemId`, `enabled`, `isDeleted`, `version`, `depth`, `cfgData`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`.
- **Writes** return the saved record with **snake_case** keys (`cfg_data`, `full_path`, `parent_item_id`, `is_deleted`, `deleted_at`, `created_at`, `modified_by`, …) and `meta` `{ action: "insert" | "update", id, slug, version, item_type }`.
- Fields that feed the next call: `data.id`, `data.slug`, `data.version`, `data.enabled`, `data.cfgData`; on `list`, `pagination.total_records`.

## Operations

### `filter` — exact-match lookup (§8.1)
Read only. Required: `itemType: "template"`. Every other filter is an exact, case-sensitive equality, combined with AND. Returns a plain array in `data`, no order, no total, no `pagination`. Paging (`page` ≥ 1, `limit` ≤ 100) is not stable between calls; use `list` to page.
```json
{ "operation": "filter", "args": { "itemType": "template", "slug": "tpl-service-closeout" } }
```

### `get_by_slug` — one template by slug (§8.2)
Read only. Required: `slug`, exact and case-sensitive. A slug held by another config-item type returns 404. A disabled template is returned with `enabled: false`.
```json
{ "operation": "get_by_slug", "args": { "slug": "tpl-service-closeout" } }
```

### `get` — one template by id (§8.3)
Read only. Required: `id` (a UUID; a non-UUID fails with 500 `Failed to fetch config item`). An id of another type returns 404 `Config item type mismatch: expected template, got <stored type> not found`.
```json
{ "operation": "get", "args": { "id": "9d2f4a6e-3b1c-4e8f-a7d5-0c6b2e9f1a34" } }
```

### `list` — search, sort, page (§8.4)
Read only. Partial-match search (`search`, `slugContains`), structured `filterModel`, `sortModel`, and a total in `pagination.total_records`. Disabled templates are included; filter on `enabled` to leave them out. A page past the end returns `[]` with the real total.
```json
{ "operation": "list", "args": { "search": "closeout", "pageSize": 25, "sortModel": [{ "field": "name", "sort": "asc" }] } }
```

### `create` ⚠️ (confirm first) (§8.5)
Inserts a new template, `version` 1. Takes effect immediately. Not idempotent: repeating it fails with `23505`. Required: `data.slug`, `data.item_type`, `data.cfg_data`. → Review card (render, then wait).
```json
{ "operation": "create", "args": { "data": {
  "slug": "tpl-service-closeout", "item_type": "template", "name": "Service closeout",
  "description": "Closing note sent when a service job completes.",
  "cfg_data": { "format": "markdown",
    "content": "# Service closeout for ${customer_name}\n\nWork performed: ${work_summary}",
    "variables": [
      { "name": "customer_name", "type": "attribute", "description": "Customer name from the record" },
      { "name": "work_summary", "type": "text", "description": "Summary of the work performed" } ] } } } }
```
Success: `status` 201, `meta.action` `insert`, `data.id`.

### `update` ⚠️ (confirm first; read first) (§8.6)
A **full resubmission**: send `args.id`, `data.slug` (the current slug), `data.item_type` `"template"` and the **complete** `cfg_data`. Omitted `name`, `description`, `parent_item_id`, `full_path`, `enabled` keep their stored values. Keys missing from `cfg_data` are removed. No version check: the last write wins. Every successful call increments `version`, even with no change. **An unknown id inserts a new template** (`meta.action` `insert`). → Review card (render, then wait).
```json
{ "operation": "update", "args": { "id": "9d2f4a6e-3b1c-4e8f-a7d5-0c6b2e9f1a34", "data": {
  "slug": "tpl-service-closeout", "item_type": "template",
  "cfg_data": { "format": "markdown", "content": "…complete content…", "variables": [ "…every entry…" ] } } } }
```
Success: `status` 200, `meta.action` `update`, `meta.version` = previous + 1. If `meta.action` is `insert`, tell the user a new template was created.

### `soft_delete` ⚠️ (confirm first) (§8.7)
Sets `enabled` to `false` and saves a new version. The template stays readable and listed (`isDeleted: false`), processes still resolve it (resolution does not check `enabled`), and the slug stays taken. Required: `args.id`. Send no `data` (any `data.cfg_data` sent replaces the definition). Calling it again on a disabled template succeeds and bumps `version` again. Re-enable with `update` and `"enabled": true`. → Review card (render, then wait).
```json
{ "operation": "soft_delete", "args": { "id": "9d2f4a6e-3b1c-4e8f-a7d5-0c6b2e9f1a34" } }
```

## `cfg_data` — the template definition (§6.2–§6.6)

An object; no key is required. Checked at save by the platform (`create`, `update` and `soft_delete`); all failures are reported together.

| Key | Type | Rule | Code on failure |
|---|---|---|---|
| `content` | string | When present, a string; `null` rejected; `""` accepted; no length limit beyond the body size. Placeholders are not checked at save. | `TYPE` |
| `format` | string | When present and not `""`/`null`: `text/plain`, `text/html`, `markdown` or `application/json`. A label for consumers; resolution doesn't use it. | `INVALID_FORMAT` |
| `variables` | array of objects | When present, an array; `null` rejected; each entry an object. | `TYPE` |
| `slug` | string | Optional copy of the record slug; when non-empty must equal `data.slug` exactly. | `SLUG_DENORM_MATCH` |
| `_runtime` | any | Reserved for the platform. **Never send it**, and drop it from a read before `update`. | — |
| any other key | any | Stored as sent. Keep it on `update` unless the user asks to remove it. | — |

`variables[]` entry (no key required):

| Key | Rule | Code on failure |
|---|---|---|
| `name` | When non-empty: `^[a-z][a-z0-9_]*$` (lowercase letter first; lowercase, digits, `_`; **no `-`**). Unique ignoring case. `""` / `null` accepted for work in progress. | `INVALID_VARIABLE_NAME`, `DUPLICATE_VARIABLE_NAME` |
| `type` | When non-empty: `text`, `number`, `boolean`, `date` or `attribute` (`attribute` = the value comes straight from the record being processed). | `INVALID_VARIABLE_TYPE` |
| `description` | Not validated. | — |
| `default_value` | Not validated; used when the variable cannot be resolved. | — |

**Placeholders.** Write `${name}` in `content`. `variables` documents the content; it does not limit substitution. A placeholder without an entry still resolves, and an entry without a placeholder is accepted (§6.3, §6.5). A template whose `content` is missing, empty or only whitespace resolves to nothing.

**Authoring conventions this skill applies** (not platform rules; tell the user, and drop any they decline):
- Suggest a `tpl-` slug derived from the name (e.g. `tpl-service-closeout`).
- Add one `variables` entry per distinct `${…}` placeholder, with a `type` and a short `description`; ask for any type you can't tell from context.
- Set `format` when the user says what the text is (email HTML → `text/html`, a note → `markdown`); otherwise ask or leave it out.
- Don't set `cfg_data.slug`; it is optional and can only cause `SLUG_DENORM_MATCH`.

## Shared mechanics

- **Mixed case styles, by layer:** filter and list args and every read result are camelCase (`itemType`, `fullPath`, `cfgData`); `args.data` and write results are snake_case (`item_type`, `full_path`, `cfg_data`). Copy keys from the right layer: never put a read key into `data`.
- **`filterModel`** (`list`): `{ items?: [{ field, operator, value? }], logicOperator?: "and" | "or", quickFilterValues?: string[], quickFilterLogicOperator?: "and" | "or" }` or a bare array of items. `field` is a camelCase read field name. Operators: `contains`, `doesNotContain`, `startsWith`, `endsWith`, `isEmpty`, `isNotEmpty`, `isAnyOf`, `equals` / `is` / `=`, `doesNotEqual` / `not` / `!=`, `>` / `after`, `>=` / `onOrAfter`, `<` / `before`, `<=` / `onOrBefore`. Quick-filter terms match name, slug, description or full path, ignoring case.
- Invalid `sortModel` or `filterModel` content is **ignored silently**, not rejected. If results look unfiltered, check the model. A value of the wrong type for its field (e.g. `"abc"` against `version`) fails with 500 `Failed to fetch config items`.
- `%` and `_` act as wildcards in `search`, `slugContains`, the text operators and quick filters; they are not escaped. A slug search for `tpl_x` also matches `tpl-x`.
- On `id`, `createdBy`, `modifiedBy`, a `filterModel` value that is not a full UUID is matched as "contains".

## Errors → next action (§4, §11)

**Branch on `error_code` and `details`, not on the status alone.** Every refusal at save is HTTP **500** with `error_code` set, even though the request caused it. A 500 without `error_code` is a server or read failure.

| Result | Meaning | Next action |
|---|---|---|
| 400, `details[]` `{ field, message, code }` | Request shape problem (`invalid_type`, `too_small`, `too_big`, `invalid_format`, `invalid_value`, `invalid_union`); `message` is `Schema validation error` when several | Fix the named `field`; show a new card if the payload changes. |
| 400 `Item type mismatch: URL specifies "template" but body specifies "<item_type>".` | `data.item_type` isn't `template` | Set `"template"`. |
| 400 `ID should not be provided for creation. Use PATCH for updates.` | An id was sent on `create` | Remove it. |
| 400 `ID mismatch between URL and body.` | `data.id` differs from `args.id` | Remove `data.id`. |
| 401 `Missing bearer token`, `Invalid token format`, `Unsecured tokens are not accepted`, `Token validation failed` | Sign-in problem | Ask the user to reconnect or sign in again. Stop. |
| 401 `meta.code` `USER_NOT_IN_IAM` | Signed in but not a registered platform user | Tell the user; an admin must register them. Stop. |
| 403 `{"error":"Authorization failed. You don't have access to perform this action."}` | Missing permission (see Prerequisites) | Name the action needed. Stop. |
| 404 `Config item not found` / `template with slug "<slug>" not found` / `Config item type mismatch: …` | Nothing matches, or the id/slug belongs to another type | Re-find with `list` or `filter`; never guess. |
| 500 `error_code` `INVALID`, `message` `Validation failed` | Save-time rule failures in `details[]` (table below) | Explain each entry in plain words; fix; new card. |
| 500 `22023` `Slug "<slug>" already exists with item_type "<other type>"; cannot save as "template".` | Slug used by another config-item type | Pick another slug. |
| 500 `23505` `Slug "<slug>" already exists. Provide _parameters.id to update the existing record (id=<existing id>).` | Another template has the slug | Offer to `get` that id and `update` it instead (new card), or pick another slug. |
| 500 `23505` `duplicate key value violates unique constraint "…"` | A concurrent create took the slug | Re-check with `get_by_slug`. |
| 500 `22023` `Slug mismatch for id <id> (…)` | `update` / `soft_delete` sent a slug different from the stored one | Slugs can't change; resend the stored slug. |
| 500 `22023` `Item type conflict for slug "…" (…)` | The id belongs to another config-item type | Wrong id; re-find the template. |
| 500 `23502` `null value in column "full_path" …` / `… "enabled" …` | Blank `full_path` or `null` `enabled` on update | Omit the key or send a value. |
| 500 `Failed to fetch config items by columns` | A `filter` value the platform can't compare (non-UUID id, non-integer version, negative `limit`) | Fix the filter. |
| 500 `Failed to fetch config item` | `get` / `soft_delete` with a non-UUID id, or a read failure | Use a real UUID from a read. |
| 500 `Failed to check authorization via …` | The connection's tenant setting is not a UUID, or the permission check failed | Report it; don't retry blindly. |
| 413 `Request body is too large` | Body over the deployment's limit | Shorten the content. |
| 500 `Internal server error` | Unexpected failure (on `update`, also a non-UUID id) | Report it; ask before retrying. |

A failed save changes nothing (§4.4).

**Save-time `details[]` entries** (`error_code` `INVALID`): each is `{ path, code, detail, severity: "error", remediation: "rename_and_retry" | "none", current?, proposed? }`.

| `code` | `path` | Plain meaning |
|---|---|---|
| `REQUIRED` | `$.name` | The name is blank (update and disable only). |
| `VALUE` | `$.slug` | Slug longer than 128, or not matching `^[a-z][a-z0-9_-]{0,127}$`. |
| `RESERVED_PREFIX_SYS` | `$.slug` | Slug starts with `sys_`, which is reserved. |
| `SLUG_DENORM_MATCH` | `$.cfg_data.slug` | `cfg_data.slug` differs from the slug; `proposed` holds the value that passes (or remove the key). |
| `TYPE` | `$.cfg_data.content` | `content` is not a string (`null` included). |
| `TYPE` | `$.cfg_data.variables` | `variables` is not an array (`null` included). |
| `TYPE` | `$.cfg_data.variables[i]` | Entry `i` (0-based) is not an object. |
| `INVALID_FORMAT` | `$.cfg_data.format` | `format` is not one of the four values. |
| `INVALID_VARIABLE_NAME` | `$.cfg_data.variables[i].name` | Name breaks `^[a-z][a-z0-9_]*$` (e.g. `Work_Summary`, `work-summary`); `current` shows it. |
| `INVALID_VARIABLE_TYPE` | `$.cfg_data.variables[i].type` | Type is not `text`, `number`, `boolean`, `date` or `attribute`. |
| `DUPLICATE_VARIABLE_NAME` | `$.cfg_data.variables` | Two entries share a name ignoring case; `current` is the name in lowercase. |
| `INVALID` | `$` | The validator itself failed; `detail` holds the platform text. Report it. |

When renaming a variable to fix `INVALID_VARIABLE_NAME`, rename the matching `${…}` placeholder in `content` too, and show both on the card.

## Workflows

### Find a template
1. Slug given exactly → `get_by_slug`. Otherwise `list` with `search` (and `filterModel` `enabled` `is` `true` for active only).
2. Several matches → show name, slug, enabled, modified; ask which. None → say so.

### Read / explain a template
`get_by_slug` or `get` → show name, slug, format, enabled, version, the content, and the variables (plain types). Point out placeholders with no `variables` entry and entries not used in the content.

### Create a template
1. Collect the name, the text and what each placeholder means. Ask for anything missing.
2. Check the slug is free: `get_by_slug`; a 404 means no template holds it (another type still might: `22023` at save).
3. Build `data` with the conventions above. ⚠️ **`create`** → Review card (render, then wait).
4. On yes, call `create`. Report `data.id`, slug, version 1. Mention processes can use it at once.

### Update a template (content, variables, name, format, re-enable)
1. Find it and `get` it now (never reuse an old read or a guessed id).
2. Build `data` from the read: `slug` = `data.slug`; `item_type` `"template"`; `cfg_data` = the read's `cfgData` with the requested change applied (keep every other key; drop `_runtime`). Send `name`, `description`, `full_path`, `enabled` only when they change. Never copy `parentItemId` from a read: reads always show it as `null`.
3. ⚠️ **`update`** → Review card showing before → after (render, then wait).
4. On yes, call `update`. Report `meta.version`. If `meta.action` is `insert`, say a new template was created. Mention a published process may keep its own copy until it is published again.

### Disable a template
1. Find it and `get` it.
2. ⚠️ **`soft_delete`** → Review card with the warning that processes still fill it in and the slug stays taken (render, then wait).
3. On yes, call it with `args.id` only. Report `enabled: false` and the new version. Offer: re-enable later with `update`.

### Explain a failed save
Read `error_code`, then each `details[]` entry (`path`, `code`, `current`, `proposed`, `remediation`) and say in plain words what to change. `remediation` `rename_and_retry` means change the value and send again. Propose the fixed payload on a new card; never resend without a new yes.

## User phrasing → call

| User says | Call |
|---|---|
| "show me tpl-service-closeout", "what does the closeout template say" | `get_by_slug` `{ slug }` (exact slug) or `list` `{ search }` first |
| "find templates about invoices", "list my templates" | `list` `{ search: "invoice" }` / `list` `{}` |
| "which templates are disabled" | `list` `{ filterModel: { items: [{ field: "enabled", operator: "is", value: false }] } }` |
| "the template called Service closeout" | `filter` `{ itemType: "template", name: "Service closeout" }` (exact, case-sensitive; fall back to `list` `{ search }`) |
| "create a closeout email template" | Create workflow → ⚠️ `create` |
| "add ${technician_name} to the closeout template" | Update workflow: add the placeholder to `content` and a `variables` entry → ⚠️ `update` |
| "make it markdown", "rename the template" | Update workflow (`cfg_data.format` / `data.name`) → ⚠️ `update` |
| "disable / delete / retire that template" | Disable workflow → ⚠️ `soft_delete` (say it disables, not deletes) |
| "turn the template back on" | Update workflow with `enabled: true` → ⚠️ `update` |
| "why did my template save fail", "INVALID_VARIABLE_NAME" | Explain a failed save |
| "change the slug" | Not possible: the slug can't change. Offer a new template with the new slug, then disabling the old one (two separate gates). |

## Pitfalls

- `update` replaces `cfg_data` whole. Sending only the changed key wipes the content or variables.
- `update` with an id that doesn't exist creates a template with that id. Always `get` first.
- `soft_delete` does not stop processes from using the template and does not free the slug. No operation removes a template.
- Variable names can't contain `-`, unlike slugs. `tpl-service-closeout` is a valid slug; `service-date` is not a valid variable name.
- Duplicate variable names are compared ignoring case.
- `filter` matches are exact and case-sensitive and unordered; use `list` for partial matches, sorting and stable paging.
- `filter` `page` is 1-based; `list` `page` is 0-based.
- Reads return `parentItemId: null` even when a parent is set; write results show the stored `parent_item_id` (§14).
- `create` stores `name` and `description` as sent; `update` trims them, and a blank `description` becomes `null`.
- The `23505` message says `_parameters.id`; with this tool, update an existing template through `update` with `args.id`.
- `soft_delete` re-validates the stored `cfg_data` (§8.7): a template whose stored definition breaks a rule fails with `INVALID` until it is fixed with `update`.
- Placeholders are never checked at save, so a typo in `${…}` saves fine and only shows up when a process runs.

### Not documented (read the result or ask; never assume)

- Whether a failed call is flagged as an MCP error (`isError`) is not documented. Read `status`, `error`, `error_code` and `details` in the result.
- The tool listing carries no side-effect annotations. This skill treats `create`, `update` and `soft_delete` as writes per the API reference.
- Whether the connection sends an app scope (`x-app-slug`) is not documented; it can change which permissions apply, not which templates are visible.
- The body size limit behind 413 depends on the deployment.
- How a process fills placeholders (and what happens to an unresolved one beyond `default_value`) is outside this skill.
