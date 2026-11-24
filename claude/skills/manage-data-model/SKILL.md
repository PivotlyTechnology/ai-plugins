---
name: manage-data-model
description: Find, read, list, create, update, disable and permanently delete Pivotly data models (saved views of the domain model, item_type data_model, dml- slugs) through the MCP tool config-item_data-model, and read the live domain catalog and relationships to draw and explain the ERD, checking every save with validate_schema first. Use it whenever someone wants to see, explain or save part of the Pivotly domain model, even without saying data model, e.g. show me the ERD for the sales area, draw customer and everything around it, open dml-sales-overview, tell me about the order domain, what hasn't been published yet, what breaks if I change customer, how is invoice connected to customer, check the model for problems, export a data dictionary, save this view as a data model.
category: core
---

```skill
category: core
```

# Manage Pivotly data models

`§` numbers cite the Data Model API reference (revision 2026-11-17). That document is internal and is **not shipped** with this skill; everything needed is here. `P1`…`P10` are this skill's own decided policies.

## Safety / confirmation policy

- **Read-only toward domains (P9, P10).** Never add, change or remove a domain, an attribute or a relationship from this skill, and never publish a domain. Hand off: `manage-domain` (attributes, relationships, publish), `manage-data-view` (queries along a relationship path), `manage-functional-area` (area codes).
- **Every write is one call with one yes.** `create`, `update` (including disable and enable) and `delete_permanently` each need their own ⚠️ confirmation on a Review card showing the exact payload. A yes covers that one call, never a chain. "Create it and then disable the old one" is two cards.
- **Irreversible calls carry `confirm_irreversible: true` (server rule).** The server refuses `delete_permanently` unless the call has `confirm_irreversible: true` next to `operation` (never inside `args`). Add it only to the one call the user has just approved on its card; never to any other call, where the server refuses it too. A refusal that names `confirm_irreversible` means nothing was sent: show the card and wait for a yes. Never add the flag just to get past the refusal.
- **Validate before the card** (only if the live tool lists `validate_schema`): every `create` and `update` payload goes through `validate_schema` first (P8).
- **No publish stage.** A data model has no publish step (§1, §9): a successful `create` or `update` is saved and immediately what everyone sees on the Data modeling page. Never promise a review or publish step that doesn't exist.
- **Delete is permanent (§8.7, P8).** Offer disable (`enabled: false`) first. Before the delete card, read the item by id and check its type is `data_model`; refuse otherwise. A deleted model's slug can never be used again.
- **Never invent** attributes, relationships, data types or a Portal host (P9). Never show configured (draft) relationships as live without their status (P9). Never claim to take a screenshot of the Portal: no tool can (P1).
- Every ⚠️ step renders the Review card with `show_widget` where that tool exists; Markdown only when it is unavailable or fails.

## Review card

Every ⚠️ step shows this card and waits for the reply. Never call the tool before it. Unknown values (slug, name, which domains) are asked **before** the card, so the card shows the payload that will be sent.

**Render procedure (required, in this order, in any client that has the `visualize` tools):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]` (silently).
3. Call `show_widget` with the HTML card below and a specific `title` such as `review_create_dml_sales_overview`.
4. End the turn. Don't restate the card in prose. Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred (other clients), or `show_widget` fails, use the Markdown fallback. Never put `<details>` or HTML in the fallback.

**Plain words** (visible summary and All settings only; Markdown preview and JSON keep exact names)

| Source value | Say |
|---|---|
| `selection.mode: "explicit"` + `domains` | Chosen domains · N (names) |
| `selection.mode: "filter"` + `areas` | Domains in areas · codes |
| `selection.include_system: true` | System domains included |
| `display.mode: "erd"` / `"condensed"` | Opens in ERD view / Condensed view |
| `display.show_metadata: true` / `false` | Metadata attributes shown / hidden |
| `layout.erd.positions` with entries / `{}` | Saved positions for N domains / Laid out by the Portal |
| `enabled: true` / `false` | Enabled / Disabled |
| `area` | Functional areas |
| `acl_required: false` | Not restricted |

**Icon:** data model → `ti-sitemap`. **Summary headers:** "Setting" | "Value" (rows: Name, Slug, Shows, Opens in, State).

**HTML card** (the `widget_code` for `show_widget`; theme colors only through CSS variables). Keep the `<style>` block and the closing `<script>` exactly as written; fill only the `{…}` parts:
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
      <p style="margin:0;font-weight:500">{Model name}</p>
      <p style="margin:0;font-size:13px;color:var(--text-secondary)">{New data model | Update · version n | Disable | Delete permanently} · {description}</p>
    </div>
  </div>
  <div style="border-top:0.5px solid var(--border);margin:14px 0 12px"></div>
  <div style="display:grid;grid-template-columns:1fr 1fr;row-gap:8px;font-size:13px">
    <span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">Setting</span><span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">Value</span>
    <span style="color:var(--text-secondary)">{Setting}</span><span style="font-weight:500">{plain value}</span>
  </div>
  <p style="font-size:13px;color:var(--text-secondary);margin:14px 0 0">{notable settings, joined with ·}</p>
  {only if permanent / irreversible / replaces stored data:}
  <p style="font-size:13px;color:var(--text-warning);margin:6px 0 0">{warning, one line}</p>
  <div style="display:flex;gap:8px;margin-top:14px">
    <button onclick="sendPrompt('Yes, {operation} {target}')">{Verb} data model ↗</button>
    <button onclick="sendPrompt('I want to change something in {target}')">Request changes ↗</button>
  </div>
</div>
<details class="rc-panel"><summary>All settings</summary>
  <p class="rc-group">{Group: Identity | Selection | Display | Layout | Access}</p>
  <div class="rc-kv"><span class="k">{Label}</span><span>{plain value, or <code>exact_id</code>}</span></div>
</details>
<details class="rc-panel"><summary>Markdown preview</summary>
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
Example (create): header "Sales overview" · "New data model · Customers, orders and invoices"; rows Slug → `dml-sales-overview`, Shows → "Chosen domains · customer, invoice, order", Opens in → "Condensed view", State → "Enabled"; settings line "Metadata attributes hidden · Laid out by the Portal"; buttons "Create data model ↗", "Request changes ↗". Update warning: "Replaces the stored configuration as a whole". Delete: button "Delete permanently ↗", warning "Permanent · cannot be restored · the slug dml-… can never be used again".

**Markdown fallback (only when the render procedure can't run):**
> **{Model name}**
> {What happens} · {description}
>
> | Setting | Value |
> |---|---|
> | {Setting} | **{plain value}** |
>
> {notable settings} · {warning, if any}
>
> Reply **yes** to {verb} the data model, or **show settings** / **show markdown** / **show JSON** to see more.

On request: settings as a Setting | Value table, markdown as Markdown tables with exact names in backticks, JSON in a fenced ` ```json ` block.

## Mental model

- A **data model** is a config item (`item_type` `data_model`, slug prefix `dml-` by convention, §6.1) that saves a **view** of the domain model: which domains it shows, how they are displayed, and where boxes sit in the ERD view. Its `cfg_data` holds only `selection`, `display`, `layout` and an optional free-form `schema_version` string (§1, §6.2). The Data modeling page keeps box positions in `layout.erd.positions` as `{slug: {x, y}}` and area order in `layout.condensed.order_by_area` (P8; the platform treats `layout` as free-form and doesn't check it).
- It **never** holds domain configuration or relationships. Those are always read live with `get_catalog` and `list_relationships`, and the saved selection and positions are laid over them. A saved position for a domain no longer returned is ignored, not an error.
- Domains and relationships change only through domains (`manage-domain`).
- Lifecycle (§1): create → read / list → update (disable = `enabled: false`) → delete permanently. **No publish step.** Domains and relationships, by contrast, carry a publication status (Published, Modified · unpublished, Unpublished, Removed · unpublished).
- Words (Portal wording): say *data model*, *the Data modeling page*, *Condensed view* / *ERD view*, *domain* ("in the model"), *attribute*, *data type*, *FK*, *relationship*, *enabled* / *disabled*. Never say entity, table, node, column, field, edge, link, diagram file, schema, ERD editor, active or archived.

## Prerequisites

- The Pivotly MCP server connected, exposing `config-item_data-model` (tool name exactly as shown, no server prefix). Headers are not tool inputs: the tenant comes from the MCP connection; no app or run-identity header is sent.
- Permissions (§3.3): reads `data_model.view`; `list` `data_model.list`; `create` `data_model.create`; `update` `data_model.edit`; `delete_permanently` `data_model.delete`. Saves are re-checked **without app scope**: `create`/`update` need those permissions from a platform-scope role or a direct user/group grant, else 403 `ACCESS_DENIED` (or 404 on update). `get_catalog` / `list_relationships` need `domain.list` **and** a platform-scope `domain.view` (an Allow on `domain.edit` counts), else 403 `PERMISSION_DENIED` `Permission denied: domain.view claim required`.
- Portal links need `portal_url` from `pivotly_server_info` (no inputs). Absent → no link; never guess a host.

## Tool `config-item_data-model`

Input: `{ operation, validate_schema_as?, args }`; `operation` is required; `args` omitted = `{}`. Results are the raw API response envelope (§4): success `{ data, meta, status, error: false, message?, pagination? }`. No `outputSchema` or annotations are published; the side effects below come from the doc. Error shape through MCP is not documented beyond the API error envelope (§4: `message`, `error_code`, `details`, `meta`): surface the error message and stop; never retry a write unasked.

| `operation` | Endpoint | Side effects |
|---|---|---|
| `get_by_slug` | GET `/v3/config-items/data_model/by-slug/{slug}` §8.2 | read-only |
| `get` | GET `/v3/config-items/data_model/{id}` §8.3 | read-only |
| `list` | GET `/v3/config-items/data_model` §8.4 | read-only |
| `get_catalog` | POST `/v3/data-model/catalog` §10.1 | read-only |
| `list_relationships` | GET `/v3/data-model/relationships` §10.2 | read-only |
| `validate_schema` | none (tool-side checks) | read-only, writes nothing |
| `create` | POST `/v3/config-items/data_model` §8.5 | ⚠️ creates an item |
| `update` | PATCH `/v3/config-items/data_model/{id}` §8.6 | ⚠️ replaces the item; an unknown id **creates** one |
| `delete_permanently` | DELETE `/v3/config-items/data_model/{id}` §8.7 | ⚠️⚠️ permanent; deletes whatever item has that id |

The doc's column-filter list (§8.1, `GET /v3/config-items?itemType=data_model`) is **not exposed** by the tool; use `list`.

### get_by_slug / get
| arg | type | required | notes |
|---|---|---|---|
| `slug` | string, 1–100 | `get_by_slug` | exact, case-sensitive, not trimmed. Slugs of 101–128 chars can't be read this way: use `list` with `slugContains`, then `get` |
| `id` | string uuid | `get` | |

Output `data`: **camelCase** keys `id`, `itemType`, `version`, `enabled`, `name`, `description`, `slug`, `fullPath`, `cfgData`, `area`, `aclRequired`, `createdByIdentity`, `modifiedAt`, `modifiedByIdentity`, … plus `access` { `can_edit`, `can_delete`, … }. `parentItemId` is always `null` in reads (§14). Feed `id` into `update` / `delete_permanently`, `cfgData` into `get_catalog`.
Errors: 404 `NOT_FOUND` `No viewable configuration item matches the request not found` (missing or not viewable) → say it wasn't found or isn't visible to them; `get`: 404 `Config item type mismatch: expected data_model, got <item_type> not found` → the id is another item type.
Example: `{ "operation": "get_by_slug", "args": { "slug": "dml-sales-overview" } }`.

### list
| arg | type | required | default | notes |
|---|---|---|---|---|
| `fetchType` | `list` \| `paginated` | no | `paginated` | `list` returns every row, page and pageSize not sent |
| `page` | integer ≥ 0 | no | 0 | **zero-based** |
| `pageSize` | integer 1–100 | no | 25 | |
| `slugContains` | string | no | | case-insensitive; `%` and `_` are wildcards |
| `search` | string | no | | name or slug, case-insensitive; same wildcards |
| `sortModel` | array of `{ field, sort: asc\|desc }` | no | newest `createdAt` first | |
| `filterModel` | array of items, or `{ items?, logicOperator?, quickFilterValues?, quickFilterLogicOperator? }` | no | | item `{ field, operator, value? }` |

`field` (sort and filter): `id`, `itemType`, `isDeleted`, `version`, `enabled`, `parentItemId`, `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`, `area`, `aclRequired`. `operator`: `contains`, `doesNotContain`, `equals`, `doesNotEqual`, `startsWith`, `endsWith`, `isEmpty`, `isNotEmpty`, `is`, `not`, `isAnyOf`, `=`, `!=`, `>`, `>=`, `<`, `<=`, `after`, `before`, `onOrAfter`, `onOrBefore`. The tool takes these as JSON values (the HTTP layer sends them JSON-encoded, §5.2). Invalid shapes are ignored silently by the server, not refused.
Output: `data` rows (camelCase, as above, no `access`) and `pagination` `{ page, page_size, total_records }`.
Example: `{ "operation": "list", "args": { "search": "sales", "filterModel": { "items": [{ "field": "enabled", "operator": "is", "value": true }] } } }`.

### get_catalog
| arg | type | default | notes |
|---|---|---|---|
| `selection_mode` | `union` \| `explicit` \| `filter` | `union` | see below |
| `domains` | string[] (each ≥ 1 char) | `[]` | trimmed, lower-cased; unknown ones land in `meta.missing_domains` |
| `areas` | string[] (each ≥ 1 char) | `[]` | Functional Area codes, not checked |
| `include_system` | boolean | `false` | system = slug starts `sys_` or published `implementation` `view` |
| `source` | `all` \| `configured` \| `published` | `all` | `all` uses the authoring configuration when it exists, else the published one |
| `detail` | `full` \| `lightweight` | `full` | `full` adds `cfg_data` and `read_view` per domain |
| `include_relationships` | boolean | `true` | |

Selection (§10.1): `explicit` = exactly the listed `domains` (system ones too), none if `domains` is empty, `areas` ignored. `filter` = `domains` ignored; every candidate, or those with an area in `areas`; system only with `include_system`. `union` = listed `domains` plus domains in `areas`; with neither, every candidate.
Output `data.domains[]`: `id` (null for published-only), `slug`, `name`, `areas`, `enabled`, `implementation`, `is_system`, `publication_status` (`published` \| `modified_unpublished` \| `unpublished`), `configured_version`, `published_version`, `counts` { `attributes`, `configured_relationships`, `published_relationships` }; with `full` also `cfg_data` (the domain configuration as stored) and `read_view` { `bound`, `binding_status` (`none` \| `configured_unbound` \| `bound`), `slug`, `db_object_name`, `version`, `outputs`, `output_count` }. `data.relationships[]` as in `list_relationships`, **never narrowed by the selection**. `meta`: `domain_count`, `relationship_count`, `selection_mode`, `source`, `detail`, `requested_domains`, `missing_domains`. No ordering guarantee.
Errors: 403 `PERMISSION_DENIED` (see Prerequisites); 400 `22P02` `invalid input syntax for type boolean: "<value>"` = a domain's stored relationship has an unreadable `required` value → retry once with `include_relationships: false` to still show domains, say relationships can't be read and that `manage-domain` must fix the domain.
Example: `{ "operation": "get_catalog", "args": { "selection_mode": "explicit", "domains": ["customer","order","shipment"], "detail": "lightweight" } }` → `meta.missing_domains: ["shipment"]`.

### list_relationships
No args. Output `data.relationships[]`, `meta.relationship_count`. Each relationship: `relationship_key` (`<source domain>.<source attribute>`), `status` (`published` \| `modified_unpublished` \| `unpublished` = configured only \| `removed_unpublished` = published only), `source` { `domain`, `attribute` }, `target` { `domain`?, `attribute`? }, `alias`?, `cardinality`? (`N:1`, `1:1`, `N:M`), `required`?, `navigable`? (`child_to_parent`, `parent_to_children`, `bi_directional`, `none`), `resolution_policy`? (`auto_create`, `strict`, `do_nothing`, `lookup_only`), `configured` and `published` snapshots (`{}` when absent; keys `relationship_key`, `from_domain`, `from_attr`, `from_srr_attr`?, `to_domain`, `to_attr`, `alias`, `cardinality`, `required`, `resolution_policy`, `navigable`, `unique_col_lookup`?, `unique_col_lookup_target`?, `notes`?), `configured_domain_version`?, `published_domain_version`?. Keys whose value would be null are **omitted**. Configured snapshots may carry values outside the published sets (written as configured). Same errors as `get_catalog`.

### create ⚠️

**Slug check before create (S1).** Once the slug is chosen, and before `validate_schema` and the create Review card, call `pivotly_check_slug` with `{ "slug": "<slug>" }`. It is a read: no card, no approval. Slugs are unique across every config item type, and a deleted item keeps its slug, so a `get_by_slug` on this type alone is not enough. `taken` → name each holder (item type, name, deleted or not), propose a free slug and check it again; no create card. `unknown` → say which types could not be checked (`not_checked`) and add that as a warning line on the card. `available` → go on. The create can still be refused as a duplicate; then follow the error table.

`args`: `data` (required) and optional `parameters` (`id` **forbidden** on create).
| `data` key | type | required | notes |
|---|---|---|---|
| `slug` | string | yes | `^[a-z][a-z0-9_-]{0,127}$`; unique across all config items of every type; never a slug any item has ever had; start with `dml-` (P8) |
| `item_type` | string | yes | exactly `data_model` |
| `cfg_data` | object | yes | `{ schema_version?, selection?, display?, layout? }`; `{}` is valid |
| `name` | string ≤ 255 | no | empty → the slug |
| `description` | string ≤ 1000 or null | no | |
| `full_path` | string ≤ 500 | no | empty → the slug |
| `parent_item_id` | uuid | no | not checked |
| `enabled` | boolean or null | no | null/omitted → `true` |
| `area` | string[] | no | codes of published, active Functional Areas, else `FA_NOT_PUBLISHED` |
| `acl_required` | boolean | no | only `false`; `true` → `ACL_MANAGE_GRANT_REQUIRED` |
| `id`, `version` | | never send | `id` forbidden on create; `version` ignored |

`cfg_data` rules (§6.2, checked at save, all failures reported together): `selection` object or null; `selection.mode` `explicit` \| `filter` (or empty/null); `selection.domains` non-blank strings, unique ignoring case (existence **not** checked); `selection.areas` non-blank strings (not checked); `selection.include_system` boolean, not null; `display` object or null; `display.mode` `condensed` \| `erd` (or empty/null); `display.show_metadata` boolean, not null; `layout` object or null, content free.
Output: 201, `data` with **snake_case** keys (`id`, `item_type`, `version` 1, `cfg_data`, `full_path`, …), `meta` `{ action: "insert", id, slug, version, item_type }`.
Errors → next action: 409 `23505` slug exists or was used before → ask for a new slug; 400 `22023` slug used by another type → new slug; 409 `23514` slug pattern → fix the slug (lower-case, letter first); 400 `INVALID` `Validation failed` with `details[]` `{ path, code: REQUIRED|TYPE|VALUE, detail }` → fix and re-validate; 400 `FA_NOT_PUBLISHED` → hand off to `manage-functional-area` or drop the code (ask); 403 `ACCESS_DENIED` `data_model.create is required to create this item` → the user needs a platform-scope grant.

### update ⚠️ (also disable / enable)
`args`: `id` (required), `data` (required), optional `parameters.id` (must equal `args.id`). **Full resubmission** (§8.6): `data.slug` = the **stored** slug (immutable), `data.item_type` = `data_model`, `data.cfg_data` = the **complete** object (replaces the stored one; no merge). Optional keys as in create; omitted = kept. `name` blank → `INVALID` `$.name` `REQUIRED`; `full_path` blank or `enabled: null` → 409 `23502`. `data.id`, if sent, must equal `args.id`. `version` is ignored: no concurrency check, last write wins, every call adds 1.
**Unknown id creates a new data model** (200, `meta.action` `insert`), so always `get` the item first (P8).
Output: 200, snake_case `data`, `meta` `{ action: "update", id, slug, version, item_type }`.
Errors → next action: 400 `22023` `Slug mismatch for id …` → resend the stored slug; 400 `22023` `Item type conflict…` → the id is not a data model, stop; 409 `CFG_ITEM_LOCKED` → the item came from Configuration Transport: change `name`, `description`, `slug`, `cfg_data` at the source and promote again (only `enabled`, `full_path`, `parent_item_id`, `area`, `acl_required` can change here); 403 `ACCESS_DENIED` → platform-scope edit needed; 403 `42501` (embedded `ACCESS_DENIED` / `ACL_MANAGE_GRANT_REQUIRED`) changing `acl_required` → needs ACL administration rights; validation errors as in create.

### delete_permanently ⚠️⚠️
`args.id` (required). `parameters` and `data` are optional, shape-checked and never sent. Removes the stored row: it cannot be read or restored, and its slug can never be used again. **The type is not checked**: the item at that id is deleted whatever its type (§8.7, §14). Output: 200, `data` `{ id, item_type, slug, version }` as before deletion, `meta.action` `delete`.
Errors: 404 `NOT_FOUND` (missing or not viewable); 403 `ACCESS_DENIED`; 409 `CFG_ITEM_LOCKED` → the lock must be overridden first; a second delete of the same id gives 404.

### validate_schema
Read-only, writes nothing, needs no confirmation. Only if the live tool's `operation` enum lists it; if not, or the call is rejected because `operation` doesn't accept it, skip validation for the rest of the conversation and go straight to the Review card (never report that as a payload problem).
Inputs: `validate_schema_as` `"create"` \| `"update"` (required) and **exactly** the `args` that operation will be sent (`update`: `id` + `data`).
- **Passed** (result text starts `validation: passed`): show the Review card for the same `args`; it may carry one muted line from `not_checked`, e.g. "Checked before saving · uniqueness, references and permissions are checked when it saves".
- **Rejected** (issues with paths, e.g. `operation "create": args.data.slug: …`, **or** an MCP input validation error naming a path, e.g. `Invalid input at args.data.cfg_data.selection.mode`; P8): no card. Fix mechanical issues yourself (`item_type` spelling, a type mistake of yours, a missing required key with a known value). A fix that changes a value the user gave (their slug, the domains they chose) is shown and asked first. Validate again; after 3 failed rounds, stop and report.
- A pass never replaces the yes, and the save can still fail on stored-state rules (slug uniqueness, area codes, permissions, locks).

## Output choice (P1, once per conversation)

The first time the user asks to see a model, an ERD or part of the domain model, ask **once** how they want to see it (AskUserQuestion where the client has it, otherwise one short question), and reuse the answer for the rest of the conversation unless they ask for another. Offer only what the current client can deliver, one marked Recommended:

| Client | Offer | Recommended |
|---|---|---|
| Claude.ai, Claude Desktop, Cowork | 1 (as an artifact) to 6 | 1 |
| Claude Code and IDE clients (Codex, Cursor, Windsurf) | 1 (as a self-contained HTML file), 2, 3, 4, 5, 6 | 2 |
| A client that can do none of these | 5 plus 3 | 5 |
| Can't tell | 2, 3, 5 (say the others need a client that renders them) | 2 |

1. **Interactive page.** In Claude.ai, Desktop and Cowork, an artifact. In Claude Code and IDE clients, one self-contained `.html` file written to the workspace (or a scratch folder the user names) for them to open in a browser: inline SVG and plain JavaScript, no network fetches. Content: a pan-and-zoom ERD (drag to pan, wheel to zoom, a "Fit to screen" button) with one box per domain drawn as in "Domain boxes" (P11), relationship lines with crow's-foot ends styled by status (table below), a legend, clicking a line opens its Relationship detail (Alias, Cardinality, Required, Navigable, Resolution policy, Domain version, Status), and a Condensed tab listing domains grouped by area. Positions come from `layout.erd.positions` when drawn from a saved data model; otherwise a deterministic auto-layout: most-connected domains first, related domains adjacent. Under the drawing, the not-shown and left-out notes of the drawing rules.
2. **Quick preview:** a Mermaid `erDiagram` in the reply (renders in Markdown previews), with a status legend under it. Best for up to about 30 domains.
3. **Open in the Portal:** `<portal_url>/tools/data-modeling?id=<id>` (`portal_url` from `pivotly_server_info`, `id` of a saved data model). A view not saved yet: offer to save it first (Workflow D). No `portal_url`: give the model's name and slug and say to open it on the Data modeling page.
4. **Image:** (a) in a client that can run local commands, and only when a local renderer is actually installed (check, e.g. a Mermaid or Graphviz command-line renderer; never assume), a PNG or SVG drawn from the same data; (b) everywhere: the Portal link of option 3 plus "switch to ◇ ERD, click Fit to screen, then take the screenshot". Never claim to screenshot the Portal.
5. **Text:** a Domains table (domain, status, versions, areas, attribute count, property tags), an attribute table per domain (P11 rows, with `detail: "full"`), and a Relationships table (source.attribute → target.attribute, Cardinality, Required, Status), then the drawing rules' notes.
6. **Data dictionary:** Markdown, PDF or Excel (where the client can make the file), one section per domain: its property tags, its attributes as P11 rows (name, data type, PK / UQ / required / picklist / FK) and its outgoing and incoming relationships.

**Drawing rules (P2, every visual option):**
- Relationships are never filtered by the selection. Draw only those whose source **and** target domain are in the drawn set; under the drawing write "N relationships to domains not shown" and name those domains.
- A relationship with no `target.domain` (e.g. a `removed_unpublished` one whose `configured` and `published` snapshots are both `{}`) or no `cardinality` can't be drawn: leave it out of every drawing and write "N relationships have no definition and were left out", naming their `relationship_key`s.
- A relationship to a system domain (`sys_` slug, e.g. `sys_users`) points outside the default catalog, which leaves system domains out: list it as "N relationships to system domains not shown" and offer to include them (`include_system: true`). Never call these missing.
- Every line shows its status and cardinality, crow's foot on the many side: `N:1` many at the source, one at the target; `1:1` one at both; `N:M` many at both.
- Mark attributes that hold a relationship (a relationship's `source.attribute` in that domain) as FK.
- Say which `source` was drawn when it isn't `all`.
- Status labels and styles (show the label, never the code), used in every drawing and legend:

| `status` / `publication_status` | Label | Line |
|---|---|---|
| `published` | Published | green `#2f9e44`, solid |
| `modified_unpublished` | Modified · unpublished | orange `#f08c00`, solid |
| `unpublished` | Unpublished | grey `#847e73`, dashed |
| `removed_unpublished` | Removed · unpublished | red `#e03131` |

**Mermaid recipe:** one entity per domain slug, its rows from "Domain boxes" (P11) as `<data type> <name> <keys> "<marks>"`: first `uuid id PK`, then each attribute with key `UK` for UQ and `FK` for FK (both → `UK, FK`) and a comment for `required` / the picklist name / property tags on the `id` row, e.g. `text email UK "required"`. Data types with spaces get `_`. With `lightweight` detail, an entity with no rows and the attribute count in the legend. One line per drawn relationship (never one left out by the drawing rules), written source then target, label `"<source attribute> · <status label>"`: `N:1` → `order }o--|| customer` when `required` is true, `}o--o|` when false; `1:1` → `|o--||` / `|o--o|`; `N:M` → `}o--o{`. Use `..` instead of `--` for Unpublished so it draws dashed. Mermaid can't colour single lines: the legend carries the colours. The not-shown and left-out notes go under the diagram.

**Large models (P3):** with no domains or areas named, first call `get_catalog` with `detail: "lightweight"`. Read `detail: "full"` only for the domains the user picks or the drawing needs attributes for. Over about 40 domains, offer to scope by area before drawing.

**Domain boxes (P11, as the Portal draws them).** Used by every drawing, the text option, the data dictionary and the domain card:
- First row: `id`, `uuid`, PK.
- Then one row per entry of the domain's `cfg_data.schema` array (its length is `counts.attributes`), in order: name = `column_name`, else `name`; data type = `data_type`; marks: `unique: true` → UQ, `nullable: false` → required, `picklist.slug` → that picklist, FK when the attribute is the `source.attribute` of a relationship of that domain (the attribute's own `fk_config` holds the same relationship as configured).
- Metadata attributes, only when `display.show_metadata` is `true` (the Portal's "Show metadata columns"; off by default for an unsaved view): `created_by` uuid, `created_at` timestamptz, `modified_by` uuid, `modified_at` timestamptz, `last_tx_id` uuid, `is_deleted` boolean; plus `version` int, `subversion` int, `version_token` uuid when the domain's `cfg_data.track_versions` is true; plus `source_record_ref` text when `cfg_data.xref_enabled` is true.
- Property tags on the box, from the domain's `cfg_data`: `archive` → archive, `xref_enabled` → xref, `track_versions` → versioned, `multi_tenant` → multi-tenant.
- Attributes need `detail: "full"`. With `lightweight`, draw boxes with the domain name, status and attribute count only, and say so.

## Workflows

### A. Find and open a data model (read-only)
1. Slug known → `get_by_slug`; id known → `get`; otherwise `list` with `search`. Several matches → show name, slug, enabled, modified, and ask.
2. "Open dml-…": read it, then build a `get_catalog` call from `cfgData.selection`: `mode` `explicit` → `selection_mode: "explicit"`, `domains`; `filter` → `selection_mode: "filter"`, `areas`, `include_system`; empty → `union` with whatever `domains`/`areas` it has. Apply P3.
3. Draw it with the output choice (P1), starting in the view `cfgData.display.mode` names, using `layout.erd.positions`. Report `meta.missing_domains` as "in the model but not found".
4. Mention a disabled model (`enabled: false`) in one line.

### B. Draw part of the domain model (read-only)
1. Output choice (P1), once.
2. Area named → `get_catalog` `selection_mode: "filter"`, `areas`. Domains named → `explicit`. "X and everything around it" → `list_relationships`, collect every domain one hop from X (either end), then `get_catalog` `explicit` with that set.
3. Draw by the drawing rules. Offer: save this view as a data model (Workflow D), or open a saved one in the Portal.

### C. Explain the model (read-only)
- **Domain card (P4)** "tell me about order": `get_catalog` `explicit` `[order]`, `detail: "full"` (relationships included). Show its property tags and attributes as P11 rows (name, data type, PK / UQ / required / picklist / FK), outgoing relationships (source is order) and incoming (target is order) with Alias, Cardinality, Required, Navigable, Resolution policy, Status, publication status and `configured_version` / `published_version`, and the read-view binding. `binding_status` `configured_unbound` → warn: reads of that domain fail until its read view is published (`manage-domain`).
- **Pending changes (P5):** domains with `publication_status` `modified_unpublished` or `unpublished`; relationships whose `status` is not `published`, each with a field-by-field diff of `configured` vs `published` (a missing snapshot = whole side "none"). The platform ignores `notes` when comparing; if only notes differ, say so. Hand off to `manage-domain` to publish.
- **Impact (P6)** "what breaks if I change customer": every relationship whose `target.domain` is customer, with `source.domain`.`source.attribute`, Required, and Status; required ones first.
- **Path finder (P6)** "how is invoice connected to customer": the shortest chains of relationships between the two, walking a relationship from source to target or back. Show each chain as `invoice.order_id → order.customer_id → customer.id`, each hop with its Navigable value and Status; mark hops whose Navigable value (`child_to_parent`, `parent_to_children`, `bi_directional`, `none`) does not name the walking direction, since the doc lists these values without defining them further. Hand off to `manage-data-view` to turn a chain into a query.
- **Health check (P7).** Read `get_catalog` with `include_system: true` and `source: "all"` (so system and unpublished domains count as existing), plus `detail: "full"` only where read views are checked. On a large tenant, scope it to an area or a data model first. Give the counts per finding first, then the details, each with one line on what to do and which skill does it:

| Finding | From | Do |
|---|---|---|
| Relationship whose target domain doesn't exist at all (e.g. a deleted domain, a misspelt slug) | `target.domain` not among the catalog domains | fix or remove the relationship on the source domain (`manage-domain`) |
| Relationship whose target is unpublished or disabled | target's `publication_status` `unpublished`, or `enabled: false` | publish or enable the target (`manage-domain`) |
| `required` relationship to an unpublished target | as above with `required: true` | publish the target first (`manage-domain`) |
| `removed_unpublished` relationship | `status`, with a `target.domain` | gone from the configuration but still published: publish the source domain or restore it (`manage-domain`) |
| Leftover published relationship with no definition | `removed_unpublished` with no `target.domain` or `cardinality` (P2) | publish the source domain to clear it (`manage-domain`) |
| Domain with no relationships | no relationship has it at either end | review it (`manage-domain`) |
| Read view `configured_unbound` | `read_view.binding_status` | publish the read view (`manage-domain`) |
| Named domain reported missing | `meta.missing_domains` | fix the data model's selection (Workflow E) |

### D. Save a view as a data model (create)
1. Collect: slug (`dml-…`, lower-case letter first, letters, digits, `_`, `-`, ≤ 128), name, description, and the selection (domains or areas, include_system), display mode, show_metadata. Ask for anything unknown now. `area` only if the user names Functional Areas for the item itself.
2. Build `args.data`: `slug`, `item_type: "data_model"`, `name`, `description`, and `cfg_data` in the Data modeling page's exact shape (P8), so the model opens there like one saved in the Portal:
   ```json
   { "schema_version": "1.0",
     "selection": { "mode": "explicit", "domains": ["customer", "invoice", "order"], "areas": [], "include_system": false },
     "display": { "mode": "condensed", "show_metadata": false },
     "layout": { "erd": { "positions": {} }, "condensed": { "order_by_area": {} } } }
   ```
   `explicit` carries the domains and `areas: []`; `filter` carries the areas (`[]` = all areas) and `domains: []`. Sort both lists. Default display `condensed`, `show_metadata: false` unless the user asks otherwise. **Positions:** always `{}` (the Portal lays the model out); never write positions this skill made for its own drawing. Never put domain configuration or relationships in `cfg_data` (P8).
3. Validate, only if the live tool lists `validate_schema` (otherwise go to step 4): `validate_schema` with `validate_schema_as: "create"` and the exact `create` args. Rejected → fix mechanical issues yourself; a fix that changes a value the user gave: show it and ask first. Validate again; after 3 rounds, stop and report. Passed → step 4.
4. ⚠️ Preview the same payload → Review card (render, then wait). The user requests a change → back to step 3.
5. Call `create` with exactly that payload. On error: report it with its next action (tool section), back to step 1 or 3. Never retry unasked.
6. Report name, slug, id, version 1 and, with `portal_url`, the link `<portal_url>/tools/data-modeling?id=<id>`.

### E. Change, disable or enable a data model (update)
1. `get` by id (or `get_by_slug`, then use its `id`). Not found → stop: an `update` to an unknown id would create a new model (P8).
2. Build `args`: `id`, `data` with the stored `slug`, `item_type: "data_model"`, and the **complete** `cfg_data` = stored `cfgData` with only the requested changes (keep `schema_version`, `layout` and unknown keys exactly as stored; P8). Selection changes keep the P8 shape (both arrays, sorted). Positions change only when the user asks to reset them: then `layout.erd.positions: {}`, like the Portal's "Reset saved positions to auto-layout". Never write positions this skill invented. Disable → add `enabled: false`; enable → `enabled: true`. Leave out keys the user isn't changing.
3. Validate, only if the live tool lists `validate_schema` (otherwise step 4): `validate_schema_as: "update"` with the exact `update` args. Rejected → fix as in D3, validate again, 3 rounds max. Passed → step 4.
4. ⚠️ Review card showing the changed values against the stored ones, with the warning "Replaces the stored configuration as a whole" (render, then wait). A change requested → back to step 3.
5. Call `update` with exactly that payload. `meta.action` `insert` means it created an item instead: report that plainly. On error: report, never retry unasked.
6. Report the new `version` and the state (Enabled / Disabled).

### F. Delete a data model permanently
1. Offer disable first (Workflow E): it keeps the model and its slug.
2. If the user still wants delete: `get` by id. Its `itemType` must be `data_model`; otherwise refuse (the delete removes any item type at that id). Not found → stop.
3. ⚠️⚠️ Review card: name, slug, id, version, button "Delete permanently ↗", warning "Permanent · cannot be restored · the slug can never be used again" (render, then wait).
4. Call `delete_permanently` with `args.id` only, plus `confirm_irreversible: true`. Report the returned `data` (`id`, `item_type`, `slug`, `version`). Never retry unasked.

## User phrasing → call

| User says | Do |
|---|---|
| "show me the ERD for the sales area" | P1 choice → `get_catalog` `filter`, `areas: ["sales"]`, lightweight first (P3) → draw (P2) |
| "draw customer and everything around it" | `list_relationships` → one hop around customer → `get_catalog` `explicit` → draw |
| "open dml-sales-overview" | `get_by_slug` → `get_catalog` from its selection → P1 with saved positions |
| "tell me about the order domain" | Domain card (P4) |
| "what hasn't been published yet in the model?" | Pending changes (P5) |
| "what breaks if I change customer?" | Impact: incoming relationships (P6) |
| "how is invoice connected to customer?" | Path finder (P6) → offer `manage-data-view` |
| "check the model for problems" | Health check (P7) |
| "which data models do we have?" | `list` (`search` when a word is given) |
| "check this before saving", "is this valid?" | `validate_schema` with `validate_schema_as` `create` or `update` |
| "save this view as a data model for the finance team" | Workflow D (P8) |
| "rename it", "switch it to the condensed view" | Workflow E |
| "turn that model off", "disable dml-old-view" | Workflow E with `enabled: false` |
| "reset the layout of dml-sales-overview" | Workflow E with `layout.erd.positions: {}` |
| "delete dml-old-view for good" | Workflow F (offer disable first) |
| "export a data dictionary" | P1 option 6 |
| "give me a picture of it" | P1 option 4 |
| "add a relationship from order to customer" | Refuse here (P9) → `manage-domain` (P10) |
| "which area codes can I use?" | `manage-functional-area` (P10) |

## Pitfalls

- **Two key styles (§14):** reads return camelCase (`cfgData`, `itemType`, `fullPath`); `create`/`update` take and return snake_case (`cfg_data`, `item_type`, `full_path`). Build update payloads in snake_case from camelCase reads.
- **Update is a full resubmission:** forgetting a `cfg_data` key deletes it. An unknown id creates a model. No version check: last write wins.
- **Slugs are forever:** a slug any config item ever had (deleted ones included) can't be reused (409 `23505`). The `dml-` prefix is not enforced by the platform; this skill always uses it (P8).
- **Saved selections aren't checked:** domains and area codes in `cfg_data` are stored as sent; a deleted domain shows up only as `meta.missing_domains` when read.
- **`enabled` changes nothing in the API (§14):** a disabled model is still listed, readable, updatable and deletable.
- **Relationships are global:** `get_catalog` returns every relationship whatever the selection; filter before drawing (P2). Some have no definition (no `target.domain` or `cardinality`) and some point at `sys_` domains the default catalog leaves out: name them under the drawing, never call the system ones missing.
- **Positions belong to the Portal:** this skill's boxes are sized differently, so positions from its own drawings would look wrong on the Data modeling page. It writes `positions: {}` and keeps stored layouts (P8).
- **Configured ≠ live:** a relationship with status Unpublished or Modified · unpublished is a draft in a domain's configuration; always show its status (P9).
- **Catalog needs platform-scope `domain.view`:** an app- or tenant-scoped role isn't enough; 403 `PERMISSION_DENIED`.
- **Not in the tool:** the doc's column-filter list (§8.1) is not exposed; `list` covers it.
