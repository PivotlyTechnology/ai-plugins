---
name: manage-picklist
description: Find, read, list, create, update, disable (soft_delete), publish, inspect and resolve Pivotly picklists (option lists of value, label and description, written in as a static list or read live from a domain or a data view, with workflow and script sources deferred) through the Pivotly MCP tool config-item_picklist, checking every save with validate_schema first. Use it whenever someone mentions a picklist, dropdown or select options, an option list or a lookup list in Pivotly, even indirectly, e.g. add a picklist for order status, what options does pkl-order-status have, add On hold to the status dropdown, make this picklist pull technicians from a data view, publish the picklist, why does the dropdown still show the old values, show the publish history, resolve the picklist for this record, disable that picklist, PICKLIST_NOT_FOUND, SLUG_DENORM_MATCH.
category: core
---

```skill
category: core
```

# Manage Pivotly picklists

`§` numbers cite the Picklist API reference (revision 2026-10-27). That doc is internal and is **not shipped** with this skill; everything needed is below.

## Safety / confirmation policy

- **Never write without an explicit yes to the exact payload.** `create`, `update`, `soft_delete` and `publish` each need their own confirmation, given after the user has seen the exact `args` in the Review card. One yes covers one call.
- **Validate before every save card.** Before asking to approve a `create` or `update`, run `validate_schema` on the exact `args` (only if the live tool lists it; see [validate_schema](#validate_schema)).
- **One stage, one gate. Never advance a stage unasked.** Saving never publishes (§8.5, §8.6). "Create X" ends at `create`: report the saved result and *offer* to publish. Even "create and publish X" in one breath is two gates: the publish card shows the saved version, after the save result is on screen.
- **Every ⚠️ step renders the Review card with `show_widget`**, then waits. Markdown only when that tool is unavailable or the call fails.
- **Resolve gaps before the card.** Ask for unknown values (slug, source, values) first; a card never contains a `<placeholder>`.
- Reads (`filter`, `get_by_slug`, `get`, `list`, `list_publications`, `resolve`, `list_published_values`) and `validate_schema` need no confirmation.
- Never retry a failed write automatically. Report it, propose a fix, and ask.

## Review card

Every ⚠️ step shows this card and waits for the reply. Never call the tool before it.

**Render procedure (required, in this order):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]` (silently).
3. Call `show_widget` with the HTML card below and a specific `title` such as `review_create_pkl_order_status`.
4. End the turn. Don't restate the card in prose. Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback. Never put `<details>` or HTML in the fallback.

**Plain words** (visible summary and All settings only; Markdown preview and JSON keep exact names)
| Source value | Say |
|---|---|
| `source.type` `static` (or absent) | Fixed list · values written in the picklist (§1) |
| `source.type` `domain_query` | Read live from domain `<domain>` (§1) |
| `source.type` `data_view` | Read live from data view `<view_slug>`, with the user's access rules (§1) |
| `source.type` `workflow` / `script` | Deferred · resolve returns a marker, no options (§1) |
| `value_attribute` / `label_attribute` / `description_attribute` | Value column (default `id`) / Label column (default `name`) / Description column (§6.3) |
| `source.filter` | Always only rows where … equals … (§6.3) |
| `filter_criteria.conditions[].op` `eq` / `neq` / `in` / `contains` | equals / not equal / one of (comma-separated) / contains, case-insensitive (§6.5) |
| `${record:<key>}` | the record's `<key>` value (§6.5, §10.1) |
| `parameters[]` | Data view input `<name>`, default `<default>` (§6.4) |
| `enabled: true` / `false` | Enabled / Disabled · still lists, publishes and resolves (§8.7) |
| `parameters[].type` and anything not above | the doc's term and value unchanged |

**Icon**: picklist → `ti-list` (Tabler outline, never `-filled`).

**Summary column headers**: static values → "Option" | "Label · description" (one row per entry, label shown as the value when none); other sources and publish/disable → "Setting" | "Value".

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
    <i class="ti ti-list" style="font-size:20px;margin-top:2px;color:var(--text-secondary)" aria-hidden="true"></i>
    <div>
      <p style="margin:0;font-weight:500">{Picklist name · slug}</p>
      <p style="margin:0;font-size:13px;color:var(--text-secondary)">{What happens} · {description}</p>
    </div>
  </div>
  <div style="border-top:0.5px solid var(--border);margin:14px 0 12px"></div>
  <div style="display:grid;grid-template-columns:1fr 1fr;row-gap:8px;font-size:13px">
    <span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">{Option | Setting}</span><span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">{Label · description | Value}</span>
    <span style="color:var(--text-secondary)">{value or setting}</span><span style="font-weight:500">{label · description, or plain value}</span>
  </div>
  <p style="font-size:13px;color:var(--text-secondary);margin:14px 0 0">{notable settings, joined with ·}</p>
  {only if permanent / irreversible / affects existing data:}
  <p style="font-size:13px;color:var(--text-warning);margin:6px 0 0">{warning, one line}</p>
  <div style="display:flex;gap:8px;margin-top:14px">
    <button onclick="sendPrompt('Yes, {operation} {target}')">{Verb} picklist ↗</button>
    <button onclick="sendPrompt('I want to change something in {target}')">Request changes ↗</button>
  </div>
</div>
<details class="rc-panel"><summary>All settings</summary>
  {repeat per group: Identity, Source, Parameters, Filters, Other}
  <p class="rc-group">{Group}</p>
  <div class="rc-kv"><span class="k">{Label}</span><span>{plain value, or <code>exact_id</code>}</span>{…one pair per setting}</div>
</details>
<details class="rc-panel"><summary>Markdown preview</summary>
  {one table per list: source.values, parameters, filter_criteria.conditions}
  <table class="rc-md"><thead><tr><th>{exact key}</th>{…}</tr></thead><tbody><tr><td><code>{exact value}</code></td>{… "—" when unset}</tr></tbody></table>
  {then the remaining scalar keys:}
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
Visible part per operation:
- **create**: "Order status · pkl-order-status" · "New picklist · Fixed list"; one row per option; settings line e.g. "Enabled · not published until you publish it". Button "Create picklist ↗".
- **update**: "… · version {n} → {n+1}" · "Change picklist · {source}"; rows show the full new option list, marking added/removed options against the stored one; warning "Replaces the whole definition" when something the user didn't mention would be dropped. Button "Update picklist ↗".
- **publish**: the *saved* item (from `get_by_slug`): slug, version, source, options to publish (count of entries with a non-empty `value`). Static warning "Replaces the published values; resolve returns these until the next publish". Other sources: "Records a publication only; no values are stored". Button "Publish picklist ↗".
- **soft_delete**: slug, version, current state. Warning "Disabled picklists still list, publish and resolve; undo with an update setting enabled true". Button "Disable picklist ↗".

**Markdown fallback (only when the render procedure can't run):**
> **{Picklist name · slug}**
> {What happens} · {description}
>
> | Option | Label · description |
> |---|---|
> | {value} | **{label} · {description}** |
>
> {notable settings} · {warning, if any}
>
> Reply **yes** to {verb} the picklist, or **show settings** / **show markdown** / **show JSON** to see more.

On request: settings as a two-column table (Setting | Value), markdown as Markdown tables with exact names in backticks, JSON in a fenced ` ```json ` block.

## Mental model

- A picklist is a config item with `item_type` `picklist`; its `cfg_data` holds `source` (where options come from), optional `parameters` (data view inputs) and optional `filter_criteria` (domain filters) (§1, §6).
- Each option is `{ value, label, description }`.
- Identity: `id` (uuid, server-generated) and `slug` (unique across **every** config item type, deleted ones included, never freed, cannot change). `pkl-` is the naming convention (§6.1, §7).
- Lifecycle in the doc's words: **author** (create, update, delete = disable) → **publish** → **use** (resolve, published values) (§1).
- Publish matters for `static` only: it copies `source.values` into the published values. Other sources just record a publication (§9.1).
- After a static publish, resolve returns the **published** values until the next publish, whatever the saved `source.values` say. Before any publish, resolve returns the saved entries as stored (§10.1, §14.4).
- "Delete" (`soft_delete`) only sets `enabled: false`. The picklist still lists, publishes and resolves; no operation stops it resolving (§8.7, §14.1).

## Prerequisites

- The Pivotly MCP server is connected and exposes `config-item_picklist`. The tool takes no headers or tokens; the tenant comes from the MCP request's `x-tenant-id` header, and it scopes authorization only (picklists are not tenant-specific) (§3.3).
- The user needs the `picklist` claim for the action: `list` (filter, list), `view` (get_by_slug, get, list_publications, list_published_values), `create`, `change` (update), `delete` (soft_delete), `publish`, `resolve`. Platform administrators pass every check (§3.2).
- Never put credentials in `args`.

## config-item_picklist

One tool, input `{ operation, validate_schema_as?, args }`; `operation` is required, `args` defaults to `{}`. `validate_schema_as` is allowed only with `validate_schema`. Unknown keys are rejected by the tool. Results are the raw API response (§4).

| `operation` | Endpoint | Side effects |
|---|---|---|
| `filter` | `GET /v3/config-items?itemType=picklist` (§8.1) | read |
| `get_by_slug` | `GET /v3/config-items/picklist/by-slug/{slug}` (§8.2) | read |
| `get` | `GET /v3/config-items/picklist/{id}` (§8.3) | read |
| `list` | `GET /v3/config-items/picklist` (§8.4) | read |
| `create` | `POST /v3/config-items/picklist` (§8.5) | ⚠️ inserts a picklist |
| `update` | `PATCH /v3/config-items/picklist/{id}` (§8.6) | ⚠️ new version; **unknown id creates** |
| `soft_delete` | `DELETE /v3/config-items/picklist/{id}` (§8.7) | ⚠️ sets `enabled: false`, new version |
| `publish` | `POST /v3/picklists/{slug}/publish` (§9.1) | ⚠️ stage crossing: replaces published values (static), appends a publication record |
| `list_publications` | `GET /v3/picklists/{slug}/publications` (§9.2) | read |
| `resolve` | `POST /v3/process-engine/picklist/resolve` (§10.1) | read |
| `list_published_values` | `GET /v3/picklists/{slug}/values` (§10.2) | read |
| `validate_schema` | none; runs the input checks of `create` or `update` | read-only, writes nothing |

### filter — exact-match column filter (§8.1, §5.1)

| arg | type | req | notes |
|---|---|---|---|
| `itemType` | `"picklist"` | yes | constant |
| `id`, `createdBy`, `modifiedBy`, `parentItemId` | string | no | exact; a non-uuid fails with 500 |
| `slug`, `name`, `description`, `fullPath` | string | no | exact, case-sensitive |
| `version`, `depth` | number | no | exact |
| `enabled`, `isDeleted` | boolean | no | exact |
| `page` | number | no | ≥ 1, default 1 |
| `limit` | number | no | ≤ 100, default 25; `0` returns nothing, negative fails 500 |

Output: `data` is an array of read-model rows (below); no total, undefined order. Disabled and deleted rows are included unless filtered.

### get_by_slug / get — one picklist (§8.2, §8.3)

`get_by_slug`: `args.slug` (exact, case-sensitive). `get`: `args.id` (uuid). Output: `data` is one read-model row. Errors: 404 `picklist with slug "<slug>" not found`; 404 `Config item not found` / `Config item type mismatch: expected picklist, got <item_type>`; non-uuid id → 500 `Failed to fetch config item`.

**Read model** (filter, get_by_slug, get, list; camelCase): `id`, `itemType`, `isDeleted`, `version`, `enabled`, `parentItemId` (always `null` on reads, §14.5), `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`. The fields that feed later calls: `id` (update, soft_delete), `slug` (publish, resolve, update), `cfgData` (base for the full `cfg_data` an update must send), `version`.

### list — paged search (§8.4, §5.2)

| arg | type | default | notes |
|---|---|---|---|
| `fetchType` | `paginated` \| `list` | `paginated` | `list` returns every match; `page`/`pageSize` not sent |
| `page` | number | 0 | zero-based |
| `pageSize` | number | 25 | 1–100 |
| `slugContains` | string | — | case-insensitive contains on `slug`; `%` and `_` are wildcards |
| `search` | string | — | case-insensitive contains on `name` or `slug`; `%`, `_` wildcards |
| `sortModel` | array \| string | `createdAt` desc | `[{ field, sort: asc \| desc }]` |
| `filterModel` | array \| object \| string | — | items `{ field, operator, value? }`, or `{ items?, logicOperator?, quickFilterValues?, quickFilterLogicOperator? }` |

Row fields for `field`: `id`, `itemType`, `isDeleted`, `version`, `enabled`, `parentItemId`, `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`. Operators: `contains`, `doesNotContain`, `startsWith`, `endsWith` (string); `equals`/`is`/`=`, `doesNotEqual`/`not`/`!=`, `>`/`after`, `>=`/`onOrAfter`, `<`/`before`, `<=`/`onOrBefore` (non-null scalar); `isEmpty`, `isNotEmpty` (no value); `isAnyOf` (non-empty array). An item missing the value it needs is skipped; a string `sortModel`/`filterModel` that is invalid JSON or shape is **silently ignored**; a value of the wrong type for its field fails with 500 `Failed to fetch config items`.

Output: `data` rows plus `pagination` `{ page, page_size, total_records }` (`page`, `page_size` are `null` with `fetchType` `list`).

Example: `{ "operation": "list", "args": { "search": "status", "pageSize": 25, "sortModel": [{ "field": "name", "sort": "asc" }] } }`

### create — ⚠️ save a new picklist (§8.5, §6)

Confirm first: validate, then Review card, then one call. Does not publish.

| `args.data` key | type | req | default | rule |
|---|---|---|---|---|
| `slug` | string | yes | — | 1–128 chars, `^[a-z][a-z0-9_-]{0,127}$`, not `sys_…`, unused by any config item of any type (the tool accepts up to 255, the platform 128) |
| `item_type` | string | yes | — | exactly `"picklist"` |
| `cfg_data` | object | yes | — | complete definition (below); `{}` is a static picklist with no values |
| `name` | string | no | the slug | ≤ 255; not `null` |
| `description` | string \| null | no | `null` | ≤ 1000 |
| `full_path` | string | no | the slug | ≤ 500; not `null` |
| `parent_item_id` | uuid | no | — | not checked against items; `null` rejected |
| `enabled` | boolean \| null | no | `true` | `null` → `true` |
| `id` | — | **forbidden** | — | also `args.parameters.id` forbidden |
| `version` | integer | no | — | ignored, never sent |

`args.parameters` (request options `{ id? }`) is not needed on create.

Output: 201, `data` in **storage form** (snake_case: `id`, `item_type`, `version` 1, `enabled`, `slug`, `full_path`, `cfg_data`, …), `meta` `{ action: "insert", id, slug, version, item_type }`.

Errors → next action:
- 400 request validation (`details[]` `{ field, message, code }`) → fix the arg, validate again.
- 500 `23505` `Slug "<slug>" already exists. Provide _parameters.id …` → the slug is another picklist's (maybe deleted); offer to update that one by id, or pick a new slug.
- 500 `22023` `Slug "<slug>" already exists with item_type "<other_type>"…` → slug owned by another config item type; ask for a new slug.
- 500 `INVALID` + `details[]` (§11.2 codes below) → fix and re-validate; ask before changing user-given values.
- 403 `{ "error": … }` → user lacks `picklist` / `create`; stop.

### update — ⚠️ save a new version (§8.6)

A **full resubmission**, not a patch of `cfg_data`. Confirm first.

| arg | req | rule |
|---|---|---|
| `args.id` | yes | uuid of the picklist (from `get`/`get_by_slug`). **An id no item has creates a new picklist** (200, `meta.action` `insert`) — always read the item first |
| `data.slug` | yes | the **current** slug; it cannot change (trimmed) |
| `data.item_type` | yes | `"picklist"` |
| `data.cfg_data` | yes | the **complete** definition; replaces the stored one whole. Carry over `source.values`, `parameters`, `filter_criteria` you keep |
| `data.name` | no | absent = unchanged; blank fails `REQUIRED`; `null` 400 |
| `data.description` | no | absent = unchanged; `null` or blank clears it |
| `data.full_path` | no | absent = unchanged; blank → 500 `23502`; `null` 400 |
| `data.parent_item_id` | no | uuid; `null` 400 |
| `data.enabled` | no | boolean; `null` → 500 `23502`. `true` re-enables a disabled picklist |
| `data.id`, `args.parameters.id` | no | must equal `args.id` (`ID mismatch between URL and body.`) |
| `data.version` | no | ignored; no optimistic lock, last write wins |

Output: 200, storage form, `meta` `{ action: "update", id, slug, version, item_type }`; `version` +1. A successful update also clears a deleted flag. Updating does **not** change published values: a static picklist keeps resolving the old ones until published again.

Errors: 500 `22023` `Slug mismatch for id …` (slug changed) → resend the stored slug; `22023` `Item type conflict …` → the id is another item type; `INVALID` → fix and re-validate; non-uuid `args.id` → 500 `Internal server error`.

### soft_delete — ⚠️ disable (§8.7)

`args.id` (required, uuid). `args.data` optional and normally omitted; if sent, `slug` must equal the stored one and `cfg_data` replaces the stored definition (validated again). `enabled`, `item_type`, `id` in `data` are replaced by the server, not sent.

Output: storage form with `enabled: false`, `is_deleted: false`, `version` +1. Afterwards the picklist still lists, publishes, resolves, and keeps its published values. Repeating succeeds again (+1 version). Undo: `update` with `enabled: true`.

Errors: 404 `Config item not found` / type mismatch; 409 `Config item '<id>' is already deleted`; 500 `INVALID` when the stored definition no longer validates → fix it with `update` first.

### publish — ⚠️ stage crossing (§9.1)

`args.slug` (required). No body. Publishes the stored picklist with that slug (not deleted, highest version); `enabled` is not checked.

| `source.type` | Effect |
|---|---|
| `static` | Deletes this slug's published values, then stores each `source.values` entry that is an object with a non-empty `value`: `{ value, label (default value), description, ordinal, is_active: true }` |
| `domain_query`, `data_view`, `workflow`, `script` | Published values unchanged (earlier static ones stay); publication record only |
| `""` | Publication record with `source_type` `""`, nothing stored |

Output: `data` `{}`, `meta` `{ picklist_slug, source_type, value_count, pub_id }`, `message` `Picklist "<slug>" published successfully (<n> values).`

Errors (all carry `meta.picklist_slug`; all but `MISSING_PARAM` write an `error` publication record and leave old values in place):
- `PICKLIST_NOT_FOUND` → wrong slug, or only deleted items; check with `get_by_slug`.
- `INVALID_VALUES` → `source.values` is not an array; fix with `update`.
- `23505` → the same `value` appears twice; fix with `update`.
- `MISSING_PARAM` → slug was only spaces.
- other five-character codes → report the message; don't retry unasked.

Verify after every publish: `list_publications` (newest row `status` `complete`, `value_count`) and, for static, `list_published_values`. Report what those show, not just the call's success.

### list_publications — publish history (§9.2)

`args.slug`. Output: the 20 most recent attempts, newest first, failures included: `id` (= `pub_id`), `picklist_slug`, `source_type` (`unknown` when not found), `value_count`, `status` (`complete` \| `error`), `published_at`, `published_by`, `error_message`. Its `error_message` can differ from the publish call's `message`.

### resolve — the options a user would see (§10.1, §5.3)

| arg | type | notes |
|---|---|---|
| `slug` | string | required; empty or spaces → 500 `MISSING_PARAM` |
| `parameters` | object \| `[{ name, value? }]` | `{ p_name: value }`; array entries with `null`/missing `value` are dropped. Feed `domain_query` filters and `data_view` parameters |
| `record_context` | object | read by `${record:<key>}` tokens |
| `caller_state` | object | used as `record_context` only when that is absent |
| `search` | string | starts-with on label or description (never value); `*` wildcard; leading `*` = contains; case-insensitive |
| `limit` | number | 1–200. Searching: default 50. Not searching: `data_view` only (default 200); `static` and `domain_query` return every option |
| `offset` | number | ≥ 0; same scope as `limit` |
| `count_mode` | `none` \| `exact` \| `estimate` \| `auto` | no visible effect |

Output by source: `static`/`domain_query`/`data_view` → `data` `{ values: [{ value, label, description }], source_type }`, `meta` `{ picklist_slug, source_type, resolve_current_value_only: false, search_applied }`; message ends `(<n> values, published).` when published static values were used. `workflow`/`script` → `data` `{ source_type, slug, deferred: true }`, no `values`. An empty `values` array is a normal result. Disabled picklists resolve.

How sources resolve:
- `static`: published values if any exist, else the saved `source.values` exactly as stored (labels not defaulted).
- `domain_query`: rows of the published domain `source.domain`. Non-empty `filter_criteria.conditions` apply (`${record:<key>}` read from `record_context` merged with `parameters`, `parameters` winning; a condition resolving to `null` is skipped); otherwise each `parameters` key adds "column equals value". `source.filter` always applies. Ordered by label.
- `data_view`: each declared `parameters` entry takes the caller's value, else its non-null `default`; undeclared caller keys are dropped. `${context:user_id}` is the caller; `${context:tenant_id}` is `null`. The user's data-access rules apply; unreadable columns come back `null`.

Errors (`meta.picklist_slug`): `PICKLIST_NOT_FOUND`; `MISSING_DOMAIN`, `MISSING_VIEW`; `QUERY_FAILED` (unknown column, unpublished domain, type mismatch); `DATA_VIEW_NOT_FOUND` (missing, unpublished or disabled view); 403 `READ_ACCESS_DENIED` (`details` `"DAC_DENY"`); `NO_READABLE_OUTPUT_COLUMNS`; `UNREADABLE_COLUMN_REFERENCE` (searching on an unreadable label/description column); `DATA_VIEW_DISPATCH_FAILED` (e.g. wrong parameter type); `UNKNOWN_SOURCE` (`source.type` saved as `""`); `22023` (never-published static with non-array `values`, or non-array `conditions`); `22004` (an applied condition without `attribute`). Each points to a definition fix through `update` or to the user's access; report it plainly.

Example: `{ "operation": "resolve", "args": { "slug": "pkl-order-status", "search": "*hold", "limit": 20 } }` → `values: [{ "value": "on_hold", "label": "On hold", "description": "Waiting on the customer" }]`.

### list_published_values — what is published (§10.2)

`args.slug`. Output: active published values ordered by `ordinal`: `id`, `picklist_slug`, `value`, `label`, `description`, `ordinal` (position in the authored array, counting skipped entries), `is_active` (`true`). Empty when never published as static or the slug doesn't exist. Values survive disable and source-type switches until the next static publish.

## validate_schema

Read-only: calls no endpoint, writes nothing, needs no confirmation, crosses no stage. It runs the input checks of the operation named in `validate_schema_as` (`"create"` \| `"update"`, required) on `args` exactly as that operation would receive them.

- **Only if the live tool lists it.** Check the tool's `operation` enum as the client shows it now. If `validate_schema` is missing, or a call is rejected because `operation` doesn't accept it, skip every validation step for the rest of the conversation and go straight to the card. Never report that as a payload problem.
- Call: `{ "operation": "validate_schema", "validate_schema_as": "create", "args": { "data": { … } } }`. Same `args` as the write, nothing added.
- **Passed** (the result text starts with `validation: passed`): show the Review card for the same `args`. It may carry one muted line from the result's `not_checked`, e.g. "Checked before saving · slug uniqueness and platform rules are checked when it saves".
- **Rejected** (an error listing each issue with its path, e.g. `operation "create": args.data.slug: …`): no card. Fix mechanical issues yourself (`item_type` not `"picklist"`, a missing `cfg_data`, an `id` on create, `null` where a string is required, your own type mistakes). A fix that changes a value the user gave or what they asked for (their slug, an option, a source) is shown in plain words and asked first; values only the user knows are asked. Then validate again. After 3 failed rounds, stop and report the remaining issues.
- A pass never replaces the user's yes. If the user requests a change at the card, rebuild, validate again, show a new card.
- The write can still fail on what only the save checks: slug uniqueness across all types, slug immutability, the unknown-id insert on `update`, and the platform rules below (`INVALID`). Keep the normal error handling.

## Shared mechanics

**Two spellings by layer.** Reads return camelCase (`cfgData`, `fullPath`, `itemType`, `isDeleted`, `parentItemId`); writes take and save responses return snake_case (`cfg_data`, `full_path`, `item_type`, `is_deleted`, `parent_item_id`). Copy `cfgData` from a read into `data.cfg_data` for an update. Tool args for reads are camelCase (`itemType`, `pageSize`, `sortModel`), resolve args snake_case (`record_context`, `count_mode`).

**`cfg_data`** (§6.2–§6.5):

| key | rule |
|---|---|
| `source` | object; absent or not an object = static with no values |
| `source.type` | `static` \| `domain_query` \| `data_view` \| `workflow` \| `script`; absent/`null` = static. **Never `""`** (saves, but publish stores nothing and resolve fails `UNKNOWN_SOURCE`) — omit it instead |
| `source.values` | static: array of `{ value, label?, description? }`; `value` non-empty and unique (duplicate fails publish `23505`); not checked at save (non-array fails publish `INVALID_VALUES`) |
| `source.domain` | `domain_query`: required non-empty slug of a published domain; existence checked only at resolve |
| `source.view_slug` | `data_view`: required non-empty data view slug; existence checked only at resolve |
| `source.slug` | `workflow`/`script`: required non-empty slug |
| `source.value_attribute` / `label_attribute` / `description_attribute` | columns; defaults `id` / `name` / none; not checked at save |
| `source.filter` | `domain_query`: object of scalars, each "column equals value" |
| `parameters` | array (for `data_view`) of `{ name, type?, default?, required?, test_value? }`; `name` matches `^p_[a-z][a-z0-9_]*$`, unique; `type` in `text`, `integer`, `uuid`, `boolean`, `numeric`, `date`, `timestamptz`; `default` string or `null` (literal or `${...}`, e.g. `${record:region}`); **no `overridable`** |
| `filter_criteria.conditions` | `domain_query`: array of `{ attribute, op?, value? }`; `op` `eq` (default) \| `neq` \| `in` \| `contains`; `value` a literal or exactly one `${record:<key>}` token |
| `slug` | if set and non-empty, must equal the outer slug |
| `source_type` | **must be absent** (use `source.type`) |

Other keys are stored as sent and unused.

**Save validation codes** (`error_code` `INVALID`, `message` `Validation failed`, each problem in `details[]` as `{ path, code, detail, severity, remediation, current?, proposed? }`; §11.2): `REQUIRED` (`$.slug`, `$.item_type`, `$.name`), `VALUE` (slug > 128 chars or pattern), `RESERVED_PREFIX_SYS`, `TYPE` (`cfg_data`, `parameters`, an entry, a `default`), `SLUG_DENORM_MATCH`, `LEGACY_TOP_LEVEL_SOURCE_TYPE`, `INVALID_SOURCE_TYPE`, `SOURCE_SHAPE_MATCHES_TYPE`, `INVALID_PARAMETER_NAME_PREFIX`, `INVALID_PARAM_TYPE`, `LEGACY_PARAMETER_OVERRIDABLE`, `DUPLICATE_PARAM_NAME`, `INVALID_FILTER_OP`. `STATIC_VALUE_REQUIRED` (an option without a value) is a warning only: not returned, the save succeeds, publish skips the entry.

**Errors in general** (§4.2, §11.1): failures use `{ data: null, meta, status, error: true, message, details?, error_code? }`. Almost all platform failures are **status 500 with a code in `error_code`**: branch on `error_code`, never treat a 500 as an outage. 403 denials are `{ "error": "Authorization failed. You don't have access to perform this action." }`. 401 `USER_NOT_IN_IAM` is in `meta.code`.

## Workflows

### Find or inspect a picklist
1. By slug: `get_by_slug`. By words: `list` with `search`. Exact columns: `filter` with `itemType: "picklist"`.
2. Report name, slug, `enabled`, `version`, source in plain words, and the options. For a static picklist also call `list_published_values` and say whether the saved values differ from the published ones.

### Create a picklist
1. Collect: name, slug (suggest `pkl-<words>`), source. Static: the options (value, label, description). `domain_query`: `domain`, columns, filters. `data_view`: `view_slug`, columns, `parameters`. Ask for anything missing.
2. Optional check: `get_by_slug` — a 404 means no picklist has the slug (another item type still could).
3. Build `args` `{ "data": { "slug", "item_type": "picklist", "name", "description"?, "cfg_data" } }`.
4. Validate, only if the live tool lists `validate_schema` (otherwise go to step 5): `validate_schema` with `validate_schema_as: "create"` and the exact `create` args. Rejected → fix mechanical issues yourself; a fix that changes a value the user gave or what they asked for: show it and ask first; values you can't know: ask. Validate again; after 3 rounds, stop and report. Passed → step 5.
5. ⚠️ Preview the same payload → Review card (render, then wait). The user requests a change → back to step 4.
6. Call `create` with exactly that payload. On error: report, propose a fix, back to step 4. Never retry unasked.
7. Report `id`, `slug`, `version` 1, and that it is **not published**. **STOP.** Offer: "Publish a picklist". Continue only on a separate yes.

### Change a picklist (add/remove/rename options, change source)
1. `get_by_slug` (or `get`) → `id`, `slug`, `cfgData`, `enabled`. Never update an id you have not just read: an unknown id creates a new picklist.
2. Build the **complete** new `cfg_data` from `cfgData` plus the change; keep everything the user didn't ask to change. `args` `{ "id", "data": { "slug": <current>, "item_type": "picklist", "cfg_data" } }` (+ `name`/`description` only if changing).
3. Validate, only if the live tool lists `validate_schema` (otherwise go to step 4): `validate_schema` with `validate_schema_as: "update"` and the exact `update` args. Rejected → same fix rules as above; after 3 rounds, stop and report. Passed → step 4.
4. ⚠️ Preview → Review card showing added/removed options (render, then wait). Change requested → back to step 3.
5. Call `update` with exactly that payload. Check `meta.action` is `update` (if `insert`, say a new picklist was created). On error: report, propose a fix, back to step 3.
6. Report the new `version`. For static: the dropdown keeps showing the old published values until publish. **STOP.** Offer: "Publish a picklist".

### Publish a picklist
1. `get_by_slug` → the saved version: `version`, source, and for static the entries with a non-empty `value` (warn about duplicates or a non-array `values` now; they would fail the publish).
2. ⚠️ Review card for `{ "operation": "publish", "args": { "slug" } }` showing that saved version (render, then wait).
3. Call `publish`. On error: report the `error_code` with its fix; never retry unasked.
4. Verify: `list_publications` (newest row `complete`, `value_count`) and for static `list_published_values`. Report those results.

### Disable a picklist
1. `get_by_slug` → `id`, `version`, `enabled`.
2. ⚠️ Review card for `{ "operation": "soft_delete", "args": { "id" } }`, with the warning that it still lists, publishes and resolves (render, then wait).
3. Call `soft_delete`. Report `enabled: false` and the new `version`. If the user wanted it gone from dropdowns: no operation does that (§14.1).

### Re-enable a picklist
Read it, then follow "Change a picklist" with `data.enabled: true` and the current `cfg_data` unchanged.

### Why does the dropdown show old or no values?
1. `get_by_slug` → saved `cfgData.source`. 2. `list_published_values` → what is published. 3. `list_publications` → last attempt and its `error_message`. 4. `resolve` with the user's `parameters`/`record_context`.
Typical answers: saved values changed but not published (offer "Publish a picklist"); last publish `error`; source switched away from static; `domain_query` filter resolves to no rows; data view access denied.

## User phrasing → call

| User says | Call |
|---|---|
| "what options does pkl-order-status have?" | `resolve` `{ slug }` (and `list_published_values` for static) |
| "show me the order status picklist" | `get_by_slug` `{ slug }` |
| "find picklists about status" | `list` `{ search: "status" }` |
| "which picklists are disabled?" | `filter` `{ itemType: "picklist", enabled: false }` |
| "add a picklist for order status" | Create a picklist workflow |
| "add On hold to the status dropdown" | Change a picklist → `update` with the full `source.values` + new entry, then offer publish |
| "make this picklist pull technicians from a data view" | Change a picklist → `source.type: "data_view"`, `view_slug` |
| "only show customers in the record's region" | `filter_criteria.conditions: [{ attribute: "region", op: "eq", value: "${record:region}" }]` |
| "is this picklist valid?", "check this before saving" | `validate_schema` with `validate_schema_as` `create` or `update` |
| "publish the picklist", "make it live" | Publish a picklist workflow |
| "did the publish work?", "publish history" | `list_publications` `{ slug }` |
| "what's published right now?" | `list_published_values` `{ slug }` |
| "resolve the picklist for this record" | `resolve` `{ slug, record_context, parameters }` |
| "search the options for smith" | `resolve` `{ slug, search: "*smith" }` |
| "delete / turn off that picklist" | Disable a picklist workflow (`soft_delete`) |

## Pitfalls

- `update` with an unknown `args.id` **creates** a picklist with status 200 (`meta.action` `insert`). Always read first (§14.2).
- `update` replaces `cfg_data` whole: an update with only the new option drops all others.
- Saving never publishes; static resolves keep the last published values (§14.4).
- `soft_delete` does not stop resolving; `isDeleted` stays `false` (§14.1).
- Slugs are unique across all config item types and never freed; the platform caps them at 128 chars though the tool accepts 255 (§14.6).
- The `23505` save message says `Provide _parameters.id to update`; in this tool that means calling `update` with `args.id` (`args.parameters.id` is optional and must equal it).
- `source.type: ""` passes save but breaks publish and resolve: omit the key.
- `parentItemId` reads as `null` even when set; read `parent_item_id` from a save response (§14.5).
- `domain_query` without `search` returns every row; `limit`/`offset` apply only while searching (§14.9).
- `${context:tenant_id}` is `null` during resolve (§14.8). `count_mode` has no visible effect (§14.7).
- Invalid string `sortModel`/`filterModel` is ignored without an error; prefer the structured form.
- Not documented in the tool listing: an `outputSchema` and `annotations`. Output shapes and side effects above come from the doc; the listing only says results are the raw API response. How the tool marks a failed call beyond the response's `error: true` is not documented: read `error` and `error_code` on every result before chaining.
