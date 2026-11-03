---
name: manage-data-view
description: Find, read, list, create, update, soft-delete, publish, unpublish, inspect and execute Pivotly data views (named, parameterized, read-only SELECT queries over published domains, stored as data_view config items) through the Pivotly MCP tool config-item_data-view, checking every save with validate_schema first. Use it whenever someone mentions a Pivotly data view, a dvw- slug, a saved parameterized query or a published usdf.dvw_ function, even without naming Pivotly, e.g. write a data view that lists open orders by status, add a p_since parameter to this view, is this data view valid, publish the view, is it live and what parameters does it take, run the open orders view for status open, why did my data view save fail, unpublish it completely, disable that view, INVALID_SQL_DDL_KEYWORD, PUBLISH_FAILED.
category: core
---

```skill
category: core
```

# Manage Pivotly data views

Everything goes through one MCP tool, `config-item_data-view`. `§` numbers cite the internal data_view API reference (revision 2026-10-29). That document is **not shipped** with this plugin; this skill stands on its own.

## Safety / confirmation policy

- **Writes need an explicit yes, one call per yes.** `create`, `update`, `soft_delete`, `publish` and `unpublish` (⚠️) run only after the Review card for that exact call has been shown and the user answered yes. Every ⚠️ step renders the Review card with `show_widget`; Markdown only when that tool is unavailable or the call fails.
- **Validate before every save.** Before the card for `create` or `update`, run `validate_schema` on the exact args (only if the live tool lists it, see "validate_schema").
- **Never advance a stage unasked.** Saving (create/update) never publishes. "Create X" ends at create: report the saved result, then *offer* publish. "Create and publish X" is two gates: STOP after the save, show what was saved, ask again for publish.
- **Never retry a rejected write automatically.** Report the error in plain words, propose a fix, rebuild, re-validate, show a new card.
- **Read-only, no confirmation:** `get_by_slug`, `get`, `list`, `list_published`, `list_publications`, `get_definition`, `validate_schema`, `execute` (a read-only query; nothing is written, §10).
- Resolve every unknown value (slug, functional area, parameter value) **before** the card. A card never contains a placeholder.

## Review card

Every ⚠️ step shows this card and waits for the reply. Never call the tool before it.

**Render procedure (required, in this order):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]` (platform `desktop` unless mobile), silently.
3. Call `show_widget` with the HTML card below and a specific `title` such as `review_create_dvw_open_orders`.
4. End the turn. Don't restate the card in prose (one short line at most). Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback. Never put `<details>` or HTML in the fallback.

**Full args are always shown.** The user asked to see the complete args before every write, so the JSON panel is **open** by default (`<details … open>`), and the Markdown fallback always includes the JSON block.

**Plain words** (visible summary and All settings only; Markdown preview and JSON keep exact names)
| Source value | Say |
|---|---|
| `authoring_mode: direct_sql` | Written SQL query |
| `authoring_mode: builder` | Built from sources, columns and filters |
| `implementation: function` (or absent) | Published as a function |
| parameter `type` `text` / `integer` / `numeric` | Text / Whole number / Number |
| `boolean` / `date` / `timestamptz` / `uuid` | Yes/No / Date / Date & time / ID (UUID) |
| parameter `required: true`, no `default` | required on every run |
| parameter with `default` | optional · default {value} |
| parameter `required: false`, no `default` | optional (empty when not given) |
| `enabled: true` / `false` | Enabled / Disabled |
| `area: ["fa-sales"]` | Filed under fa-sales |
| `acl_required: false` / `true` | Not restricted / Restricted to access grants |
| builder `role: primary` / `joined` | main source / joined source |
| filter `op` `equals`, `not equals`, `greater than`, `less than`, `is null`, `is not null` | is, is not, greater than, less than, is empty, is not empty |

**Icon:** data view → `ti-database-search` (Tabler outline).

**Summary columns:** "Setting" | "Value". Rows, in order: Slug, Mode, Query (the `direct_sql` text in `<code>`, or for builder "Reads {domain} · {n} columns · {n} filters"), one row per parameter (label = the `p_…` name in `<code>`, value = plain type · required/default), Functional areas. For publish/unpublish/soft_delete: Slug, Saved version, Function name, Parameters, and what changes.

**Proceed button labels:** "Create data view ↗", "Save changes ↗", "Disable data view ↗", "Publish data view ↗", "Unpublish data view ↗".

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
    <i class="ti ti-database-search" style="font-size:20px;margin-top:2px;color:var(--text-secondary)" aria-hidden="true"></i>
    <div>
      <p style="margin:0;font-weight:500">{Data view name}</p>
      <p style="margin:0;font-size:13px;color:var(--text-secondary)">{What happens} · {description}</p>
    </div>
  </div>
  <div style="border-top:0.5px solid var(--border);margin:14px 0 12px"></div>
  <div style="display:grid;grid-template-columns:1fr 1fr;row-gap:8px;font-size:13px">
    <span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">Setting</span><span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">Value</span>
    <span style="color:var(--text-secondary)">{Setting label}</span><span style="font-weight:500">{Plain value}</span>
  </div>
  <p style="font-size:13px;color:var(--text-secondary);margin:14px 0 0">{notable settings, joined with ·}</p>
  {only if permanent / irreversible / affects existing data:}
  <p style="font-size:13px;color:var(--text-warning);margin:6px 0 0">{warning, one line}</p>
  <div style="display:flex;gap:8px;margin-top:14px">
    <button onclick="sendPrompt('Yes, {operation} {target}')">{Verb} data view ↗</button>
    <button onclick="sendPrompt('I want to change something in {target}')">Request changes ↗</button>
  </div>
</div>
<details class="rc-panel"><summary>All settings</summary>
  {repeat per group: Identity, Query, Parameters, Filing & access}
  <p class="rc-group">{Group}</p>
  <div class="rc-kv"><span class="k">{Label}</span><span>{plain value, or <code>exact_id</code>}</span>{…one label/value pair per setting}</div>
</details>
<details class="rc-panel"><summary>Markdown preview</summary>
  {one table for cfg_data.parameters (columns name, type, required, default), one per builder list if any; "—" when unset}
  <table class="rc-md"><thead><tr><th>{exact key}</th>{…}</tr></thead><tbody><tr><td><code>{exact value}</code></td>{…}</tr></tbody></table>
  {then the remaining scalar keys:}
  <table class="rc-md"><thead><tr><th>key</th><th>value</th></tr></thead><tbody><tr><td><code>{exact.key.path}</code></td><td><code>{exact value}</code></td></tr></tbody></table>
</details>
<details class="rc-panel" open><summary>JSON</summary><pre class="rc-json">{exact operation + args, pretty-printed, 2-space indent, < and & escaped}</pre></details>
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
Example visible part for a new data view: `ti-database-search` · "Open orders" · "New data view · Orders in a given status"; rows Slug → `dvw-open-orders`, Mode → "Written SQL query", Query → `SELECT id, status … FROM usdf.orders WHERE status = p_status`, `p_status` → "Text · required on every run", Functional areas → "fa-sales"; settings line "Enabled · Not restricted · Not published yet"; buttons "Create data view ↗", "Request changes ↗".

**Markdown fallback (only when the render procedure can't run):**
> **{Data view name}**
> {What happens} · {description}
>
> | Setting | Value |
> |---|---|
> | {Setting label} | **{Plain value}** |
>
> {notable settings} · {warning, if any}
>
> ```json
> {exact operation + args}
> ```
> Reply **yes** to {verb} the data view, or **show settings** / **show markdown** to see more.

## Mental model

- A **data view** is a named, parameterized, read-only `SELECT` over published domain data, stored as a config item with `item_type` `data_view`; the query and parameters live in `cfg_data` (§1, §6).
- Two **authoring modes**: `direct_sql` (you write the `SELECT`, reading `usdf.<domain>`) or `builder` (sources, columns and filters as JSON, compiled at publish).
- Identity: `id` (UUID, used by `get`, `update`, `soft_delete`) and `slug` (immutable, used by everything else).
- **Lifecycle (§1):** **Author** (create, update, soft_delete; saving validates but makes nothing callable) → **Publish** (compiles the stored item into a function `usdf.dvw_<name>` and records a publication; unpublish drops it) → **Use** (`get_definition`, `execute`). A saved change reaches callers only after the next publish.
- Item-level `area` (functional area slugs, `fa-…`) and `acl_required` sit next to `cfg_data` (§6.1).

## Prerequisites

- The Pivotly MCP server is connected. The tenant comes from the MCP connection; request headers are not tool inputs, and there are no tool-level parameters.
- The user needs the `data_view` permission per action (§3.2): `view` (get_by_slug, get, list_published, list_publications, get_definition), `list` (list), `create`, `change` (update, unpublish), `delete` (soft_delete), `publish`, `run` (execute). A missing permission returns 403 `{"error":"Authorization failed. You don't have access to perform this action."}`; tell the user which action they lack. Don't retry.
- Functional area slugs must name **published, active** functional areas. This tool cannot list them: ask the user for the `fa-…` slug.

## Tool input: `config-item_data-view`

Results are the raw API response (§4). Input envelope:

| Name | Type | Required | Notes |
|---|---|---|---|
| `operation` | string enum | yes | `get_by_slug` · `get` · `list` · `create` · `update` · `soft_delete` · `publish` · `unpublish` · `list_published` · `list_publications` · `get_definition` · `execute` · `validate_schema` |
| `validate_schema_as` | `create` \| `update` | only for `validate_schema` | Not allowed with any other operation. |
| `args` | object | no (omitted = `{}`) | The operation's fields, below. Unknown keys are rejected by the tool. |

`args` keys: `id`, `slug`, `fetchType`, `page`, `pageSize`, `slugContains`, `search`, `sortModel`, `filterModel`, `parameters`, `data`. Each operation uses only those listed in its section.

## Read operations (no confirmation)

| Operation | args | Endpoint | Returns (`data`) |
|---|---|---|---|
| `get_by_slug` | `slug` (required, exact) | §8.1 | item read shape; also disabled items. 404 `data_view with slug "<slug>" not found` |
| `get` | `id` (required UUID; a non-UUID fails 500 `Failed to fetch config item`) | §8.2 | item read shape. 404 `Config item not found` / `Config item type mismatch: expected data_view, got <item_type> not found` |
| `list` | `fetchType?` (`paginated` default \| `list` = all rows), `page?` (≥0, default 0), `pageSize?` (**1–100**, default 25), `slugContains?`, `search?` (name or slug), `sortModel?`, `filterModel?` | §8.3 | array of read shapes + `pagination`; default sort `createdAt` desc; includes disabled items |
| `list_published` | `page?`, `pageSize?` (1–500, default 20), `slugContains?`, `search?` (name or `view_slug`), `sortModel?`, `filterModel?` | §9.3 | one row per slug, its **latest** publication: `view_slug`, `name`, `description`, `parameter_signature`, `db_object_name`, `published_at` (database timestamp text, e.g. `2026-10-29 10:10:00.123456+00`), `published_by`; default sort `view_slug` asc |
| `list_publications` | `slug` (required), `page?`, `pageSize?` (1–500, default 20), `sortModel?`, `filterModel?` | §9.4 | every publication record of the slug: `id` (= `pub_id`), `view_slug`, `status` (`complete`), `implementation` (`function`), `parameter_signature`, `db_object_name`, `published_at` (ISO 8601), `published_by`; default sort `published_at` desc; unknown slug → `[]` |
| `get_definition` | `slug` (required) | §10.1 | from the **latest publication snapshot**, not the current item: `parameters[]` {`name`, `type`, `required`, `default`?}, `columns[]` {`name`, `type`}. 404 `No published function data view found for slug "<slug>". not found` = not published |

**Item read shape** (camelCase, §8.1): `id`, `itemType`, `isDeleted`, `version`, `enabled`, `parentItemId`, `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`, `area`, `aclRequired`. Fields that feed later calls: `id` (update, soft_delete), `slug`, `cfgData` (resend as `cfg_data` on update), `version`, `enabled`, `area`.

Example: `{ "operation": "get_by_slug", "args": { "slug": "dvw-open-orders" } }` → `data.id` `3f2b8c1e-…`, `data.version` `1`, `data.cfgData.authoring_mode` `direct_sql`.

## validate_schema (read-only, writes nothing)

- **Only if the live tool lists it**: check the `operation` enum of `config-item_data-view` as the client shows it now. If `validate_schema` is missing, or a call is rejected because `operation` does not accept it, skip every validation step for the rest of the conversation and go straight to the Review card. Never report that as a payload problem.
- Input: `{ "operation": "validate_schema", "validate_schema_as": "create" | "update", "args": <exactly the args that operation will be sent> }`. It runs that operation's input checks and calls no endpoint.
- **Passed** (a non-error result; it starts with `validation: passed`): show the Review card for the same args. If the result lists `not_checked`, the card may carry one muted line, e.g. "Checked before saving · slug uniqueness, functional areas and permissions are checked when it saves".
- **Rejected** (an error listing each issue with its path, e.g. `args.data.cfg_data.parameters[0].name: …`): no card. Fix mechanical issues yourself (`item_type` → `data_view`; drop `data.id`/`parameters.id` on create; `cfg_data.slug` set to `slug` or removed; a trailing `;` you wrote; your own type or format mistakes). A fix that changes a value the user gave or what they asked for (renaming their slug or a parameter, changing a type, editing their SQL, dropping a functional area): show the issue and the proposed change in plain words and ask first. Then validate again. After 3 failed rounds, stop and report the remaining issues.
- A pass never replaces the yes. Stored-state rules (slug uniqueness, published functional areas, `acl_required` rights, after-publication rules) and publish-time rules are checked only when the write or publish runs.

## ⚠️ create (§8.4)

Saves a new item; does **not** publish. Confirm via Review card first.

| args key | Type | Required | Notes |
|---|---|---|---|
| `data` | object | yes | Item fields, see "Item fields" below. `data.slug`, `data.item_type` (`data_view`), `data.cfg_data` required. |
| `parameters` | object | no | `{ id? }`: `id` is **forbidden** on create. Leave it out. |

Output: `data` in storage form (snake_case: `id`, `item_type`, `is_deleted`, `version` = 1, `enabled`, `parent_item_id`, `name`, `description`, `slug`, `full_path`, `depth`, `cfg_data`, `created_at`, `created_by`, `modified_at`, `modified_by`, `deleted_at`, `area`, `acl_required`); `meta` `{ action: "insert", id, slug, version, item_type }`; `message` `success`. Keep `meta.id` for later calls.

Errors → next action:
- 400 `error_code` `INVALID` `Validation failed`: `details[]` lists each rule (`path`, `code`, `detail`) → explain each, fix (see "Save-validation codes"), re-validate, new card.
- 409 `23505` `Slug "<slug>" already exists. …` → a data view with that slug exists: offer to `get_by_slug` and update it instead, or pick another slug (ask).
- 400 `22023` `Slug "<slug>" already exists with item_type "<other type>"…` → slug used by another config item type: ask for another slug.
- 400 message ending `Code: FA_NOT_PUBLISHED` → a listed `area` slug is not a published, active functional area: ask which to use or drop.
- 400 `Code: ACL_MANAGE_GRANT_REQUIRED` → `acl_required: true` on create: send `false` or omit (mechanical; tell the user it can only be turned on later).
- 400 `ID should not be provided for creation. Use PATCH for updates.` → remove `id`.

Example args: see Workflow A.

## ⚠️ update (§8.5)

**Full resubmission.** Required: `args.id` (path id), `data.slug` = the **current** slug (immutable), `data.item_type` `data_view`, and the **complete** `data.cfg_data`, which **replaces** the stored one (no key merge). Other item fields patch-merge: absent keeps the stored value. To change one `cfg_data` key: `get`, change the key in `cfgData`, send the whole object back as `cfg_data`. Confirm via Review card first.

| args key | Type | Required | Notes |
|---|---|---|---|
| `id` | string (UUID) | yes | From `get_by_slug` / `list`. |
| `data` | object | yes | Item fields; see table below for update behaviour. |
| `parameters` | object | no | `{ id? }`: if sent, must equal `args.id`. Normally omit. |

Output: like create, `meta.action` `update`, `version` +1 (no optimistic lock: last writer wins). The change reaches `execute` only after the next publish.

Errors → next action: `INVALID` (as create; also `REQUIRED` on `$.name` for a blank name, and after a publication `IMMUTABLE_SLUG_DENORM`, `IMMUTABLE_IMPLEMENTATION`); 400 `22023` `Slug mismatch for id <id> …` → the slug must stay as stored (send the current slug; a new slug means a new data view); 400 `22023` `Item type conflict …` → wrong id; 400 `ID mismatch between URL and body.` → align ids; `FA_NOT_PUBLISHED` → the resulting area list (sent, or stored when not sent) holds an unpublished area: ask whether to send `area` without it; 403 message ending `Code: ACCESS_DENIED` or `Code: ACL_MANAGE_GRANT_REQUIRED` → changing `acl_required` needs access-control manage rights the user lacks: report, offer to keep the stored value; 409 `23502` `null value in column "enabled" …` / `"full_path"` → don't send `enabled: null` or a blank `full_path`; 500 `Internal server error` → `id` is not a UUID.

## ⚠️ soft_delete (§8.6)

**Only disables**: saves the item with `enabled: false`. The item is not removed, stays readable and listed (`isDeleted: false`), its slug stays taken, and **its publication keeps running**: `get_definition` and `execute` keep working. To stop runs, unpublish. To re-enable, `update` with `enabled: true`. Confirm via Review card first; the card's warning line says it stays published.

| args key | Type | Required | Notes |
|---|---|---|---|
| `id` | string (UUID) | yes | |
| `data` | object | no | Normally omit. If sent: `slug` must equal the current slug; `cfg_data` replaces the stored one; `name`, `description`, `parent_item_id`, `full_path`, `area`, `acl_required` are saved with it; `item_type`, `enabled`, `version`, `id` ignored. |

Output: storage-form item with `enabled: false`, `version` +1, `meta.action` `update`. Re-disabling succeeds again. Errors: 404 `Config item not found`; 409 `Config item '<id>' is already deleted`; `FA_NOT_PUBLISHED` (the stored area list holds an unpublished area: ask whether to send `data.area` without it); `INVALID` (the stored `cfg_data` no longer passes, e.g. `implementation: "view"` after a publication: fix it with `update` first).

Example: `{ "operation": "soft_delete", "args": { "id": "3f2b8c1e-6d4a-4f7e-9b2c-1a5e7d9c0b42" } }`.

## ⚠️ publish (§9.1)

Stage crossing: compiles the **stored** item into the function `usdf.dvw_<name>` and records a publication. Callable as soon as it returns. Re-publishing replaces the function and adds another record. All-or-nothing: on failure the previous function and publication stay. A disabled item can still be published. Confirm via Review card first; the card shows the **saved** item (from `get_by_slug`: version, mode, query, parameters) and the derived function name, not an earlier create payload.

Args: `slug` (required). Nothing else is sent.

**Function name (§7.3):** drop a leading `dvw-` or `dvw_` (any case), replace `-` with `_`, prefix `usdf.dvw_`: `dvw-open-orders` → `usdf.dvw_open_orders`. Slugs mapping to the same name share one function. Before the card, run `list_published` with `filterModel` `{"items":[{"field":"db_object_name","operator":"equals","value":"<derived name>"}]}`; if a **different** `view_slug` already owns that name, stop and tell the user, because publishing would replace that data view's function.

Output: `data` `{}`, `meta` `{ slug, db_object_name, pub_id }`, `message` `Data view "<slug>" published as function <db_object_name>.`

**Verify before reporting:** `list_publications` (slug) → the first row's `id` equals `meta.pub_id`; then `get_definition` (slug) and show its parameters and columns. Report that, not just the 200.

Errors (500 with `error_code` unless noted) → next action:
| `error_code` | Meaning | Next |
|---|---|---|
| `MISSING_PARAM` (400) | empty slug | supply the slug |
| `NOT_FOUND` (404) | no `data_view` with this slug | check the slug with `list` |
| `INVALID_CFG_DATA` | empty or invalid `authoring_mode` / `implementation`, empty `direct_sql`, missing `builder.sources`, a parameter without a name, an invalid or `""` parameter `type` | fix with `update`, then publish again (new gate) |
| `INVALID_PARAMETER_NAME_PREFIX` | a parameter name not matching `^p_[a-z][a-z0-9_]*$` | rename (ask), update, republish |
| `INVALID_SQL_DDL_KEYWORD`, `INVALID_SQL_BASE_TABLE_REFERENCE` | forbidden keyword / `usdf.<domain>_b`/`_c` reference | edit the SQL (ask), update |
| `INVALID_FILTER_OP` | builder filter `op` not in the list (or `""`) | fix the filter |
| `PUBLISH_FAILED` | the query doesn't run or the function can't be created: SQL syntax error, trailing `;`, unknown domain or column, duplicate result column names, builder `in` filter, dotted filter column, incomplete `join_type`, primary source without `domain`, a required parameter after one with a default, a non-boolean `required`, a `default` that doesn't convert | show the message, propose the fix, update, publish again (each its own gate) |

## ⚠️ unpublish (§9.2)

Removes **one** publication record per call: the latest one, dropping the function it names. Older records stay, and then `execute` finds an older record whose function is gone and fails. The item itself is untouched. Args: `slug` (required).

Output: `data` `{}`; either `message` `Data view "<slug>" unpublished.` with `meta.dropped` (the function name), or `message` `Data view "<slug>" has no active publication.` with no `dropped` (nothing left; also for unknown slugs). Branch on `meta.dropped`.

**Fully unpublishing** (the usual intent of "unpublish it"): first `list_publications` (slug, `pageSize` 500) to count the records N. The card says "N publication records · N unpublish calls" and the warning "Runs stop as soon as the first call succeeds; this cannot be undone except by publishing again". That one yes covers exactly those N identical calls; stop at the first error or as soon as the message reads `… has no active publication.` Afterwards confirm with `list_publications` (→ `[]`) and `get_definition` (→ 404). Error: 500 `UNPUBLISH_FAILED` → nothing changed; report and stop.

## execute (§10.2, read-only)

Runs the function of the **latest publication**. The item is not read: its `enabled` flag and unpublished edits have no effect. Returns **every** row (no paging or limit).

| args key | Type | Required | Notes |
|---|---|---|---|
| `slug` | string | yes | |
| `parameters` | object | when the view has parameters without a default | `{ "<p_name>": value }`; keys must match `^[a-z][a-z0-9_]*$` and be parameters of the published view (from `get_definition`). |

Value rules: `text` → a string; `integer`/`numeric`/`uuid` → a string or number valid for the type; `boolean` → JSON `true`/`false` (only JSON `true` is true; `"true"` or `1` silently become false); `date`/`timestamptz` → a string (`"2026-01-01"`, `"2026-01-01T09:00:00Z"`); `null` = no value. Scalars only, no arrays or objects.

Output: `data` array of row objects keyed by result column; `message` `Data view executed`. Date/time columns come back as database text (e.g. `2026-10-20 14:02:11+00`), not ISO 8601 with `T`. For many rows, summarize and show a sample.

Errors: 404 `No published function data view found for slug "<slug>". Publish the data view first. not found` → offer to publish (its own gate); 400 `Invalid parameter name: "<key>"`; 500 `Failed to execute data view "<slug>"` → unknown or missing parameter, a value the type rejects, a partially unpublished view, or the query fails against a changed domain (republish).

Example: `{ "operation": "execute", "args": { "slug": "dvw-open-orders", "parameters": { "p_status": "open", "p_since": "2026-01-01" } } }`.

## Item fields (`args.data`, §6.1)

| Key | Type | create | update | Notes |
|---|---|---|---|---|
| `slug` | string | required | required, = current | `^[a-z][a-z0-9_-]{0,127}$` (1–128 chars); not starting `sys_`, `dtm_`, `dtm-`, `dtv_`, `dtv-`; unique across **all** config items. Immutable. e.g. `dvw-open-orders`. |
| `item_type` | string | required | required | exactly `data_view` |
| `cfg_data` | object | required | required, complete | see below; replaced wholesale |
| `name` | string | default = slug | absent keeps; blank rejected | ≤ 255; `null` rejected |
| `description` | string \| null | default null | absent keeps; `null`/`""` clears | ≤ 1000 |
| `parent_item_id` | string (UUID) | optional | absent keeps | `null` rejected; reads back as `null` in `get`/`list` (never copy `parentItemId` back) |
| `full_path` | string | default = slug | absent keeps; blank rejected | ≤ 500 |
| `enabled` | boolean \| null | default `true` | absent keeps; `null` rejected | forced `false` by soft_delete |
| `area` | string[] | default `[]` | absent keeps; `[]` clears | published, active functional area slugs (`fa-…`); blanks dropped, de-duplicated, sorted; re-checked on every save |
| `acl_required` | boolean | `false` or absent only | absent keeps | changing it needs access-control manage rights |
| `version`, `id` | | don't send | don't send | `version` ignored; `id` forbidden on create |

## `cfg_data` (§6.2–§6.4)

| Key | Rule |
|---|---|
| `authoring_mode` | `direct_sql` \| `builder`. Always send it (`""` passes save, fails publish). |
| `implementation` | omit or `function` (`view` never produces a view; after a publication only `function` is accepted). |
| `direct_sql` | required in `direct_sql` mode; see "Writing direct_sql". |
| `builder` | required in `builder` mode: `{ sources (non-empty), columns?, filters? }`. |
| `parameters` | array, default `[]`; elements below. |
| `columns` | optional output metadata `[{ name, source, type, … }]`; `name` unique. Prefer omitting it: publish then stores the discovered columns and `get_definition` reports real names. |
| `slug` | optional; if set, must equal `data.slug` (`SLUG_DENORM_MATCH`). Simplest: omit. |
| `area` | **legacy**: omit; use item-level `data.area`. |
| `description` | free text, stored only. |

**`parameters[]`**: `name` (required at publish, `^p_[a-z][a-z0-9_]*$`, `p_` mandatory, unique, case-sensitive) · `type` (`text` default, `integer`, `uuid`, `boolean`, `numeric`, `date`, `timestamptz`) · `required` (boolean, default `false`; `true` = must be supplied on every execute) · `default` (any; when set and not null, the parameter is optional with that default) · `description` · `data_type` (read only when `type` is absent; prefer `type`). **Order rule:** every parameter without a default must come before every parameter with one, or publish fails.

**`builder`**: `sources[]` {`role` `primary`|`joined` (the last primary is the FROM source), `domain` (exact published domain name; required for publish), `view_slug`/`data_view_slug` (satisfy save only), `alias`, `join_type` (a complete phrase: `INNER JOIN`, `LEFT JOIN`, `RIGHT JOIN`, `FULL JOIN`; default `LEFT JOIN`), `join_on` (e.g. `o.customer_id = c.id`)} · `columns[]` {`attribute` (required), `source` (alias), `alias`, `included` (`false` excludes)}; absent → all columns · `filters[]` {`column` (a bare name like `status`, never `o.status`), `op` (`equals` default, `not equals`, `greater than`, `less than`, `is null`, `is not null`; `in` fails publish), `value` (a fixed text value, not a parameter), `logic` (`AND` default \| `OR`)} · `sort`, `limit` are stored and ignored. Builder filters cannot take execute-time parameters: use `direct_sql` for parameterized views.

**Writing `direct_sql` (§6.4, §7.6):**
- One `SELECT` over `usdf.<domain>`; never `usdf.<domain>_b` or `usdf.<domain>_c`. **No trailing `;`.**
- None of these words anywhere, as whole words in any case, even in literals, comments or column names: `CREATE`, `DROP`, `ALTER`, `TRUNCATE`, `GRANT`, `REVOKE`, `COMMENT`, `COPY`, `REINDEX`, `VACUUM`, `ANALYZE`, `CLUSTER`, `LOCK`, `INSERT`, `UPDATE`, `DELETE`, `MERGE` (`created_at`, `last_update` are fine; a column named `comment` is not).
- Reference parameters by bare name (`p_status`) or position (`$1` = first parameter). Don't give a column, alias or literal the same name as a parameter. Optional filters: `(p_since IS NULL OR created_at >= p_since)`.
- Distinct result column names; prefer an explicit column list over `*`.
- Never put `${…}` text in the query or a default to pass values: such text is resolved once at publish, not per run.

## Shared mechanics

- **Response envelope:** `{ data, meta, status, error, message?, pagination? }`; errors `{ data: null, meta, status, error: true, message, details?, error_code? }`. Exception: the 403 permission denial is `{"error":"…"}`.
- **Two key styles, kept as the API spells them:** reads return camelCase (`cfgData`, `fullPath`, `aclRequired`); saves take and return snake_case (`cfg_data`, `full_path`, `acl_required`); `list_published`/`list_publications` rows are snake_case (`view_slug`, `db_object_name`); list query args are camelCase (`pageSize`, `sortModel`).
- **Status meaning:** save rejections are 4xx; publish/unpublish rejections other than not-found and empty slug are **500 with an `error_code`**. Branch on `error_code` and on a `Code: …` suffix in `message`, not on the status. For save errors whose `error_code` is a five-character code (`22023`, `23505`, `23502`, `42501`), `details` is diagnostic text: don't parse or show it.
- **Request-validation 400:** `details[]` `{ field, message, code }` with `code` in `invalid_type`, `too_small`, `too_big`, `invalid_format`, `invalid_value`; `message` `Schema validation error` when several.
- **Paging:** `page` 0-based; `pagination` `{ page, page_size, total_records }`.
- **`sortModel`** (structured array; the tool JSON-encodes it, never pass a string): `[{ "field": "name", "sort": "asc" }]`. **`filterModel`** (structured object or bare array of items): `{ "items": [{ "field", "operator", "value"? }], "logicOperator"?: "and"|"or", "quickFilterValues"?: [..], "quickFilterLogicOperator"? }`. An invalid model is ignored silently (default order / no filter), so check results.
- **Fields per list** (§5.5; the tool's enum merges all three, so pick from the right row): `list` → read-shape fields (`name`, `slug`, `createdAt`, `enabled`, `area`, …); quick filter on `name`, `slug`, `description`, `fullPath`. `list_published` → `view_slug`, `name`, `published_at`, `published_by`, `db_object_name`. `list_publications` → `status`, `implementation`, `published_at`, `published_by`, `parameter_signature`, `db_object_name`.
- **Operators:** `contains`, `doesNotContain`, `startsWith`, `endsWith` (string value); `equals`/`is`/`=`, `doesNotEqual`/`not`/`!=`, `>`/`after`, `>=`/`onOrAfter`, `<`/`before`, `<=`/`onOrBefore` (non-null value); `isAnyOf` (non-empty array); `isEmpty`, `isNotEmpty` (no value). `%` and `_` act as wildcards in text matches.
- **Filtering on `area` (list):** use `contains` with the slug (`{"field":"area","operator":"contains","value":"fa-sales"}`); `equals` needs the list text form `{fa-sales}` and a plain slug fails with 500.

## Save-validation codes (`INVALID` → `details[].code`, §11.2)

| Code | Fix |
|---|---|
| `VALUE` (`$.slug`) | slug must match `^[a-z][a-z0-9_-]{0,127}$` (ask for a new slug) |
| `RESERVED_PREFIX_SYS`, `RESERVED_PREFIX_DTM_DTV` | slug uses a reserved prefix (ask) |
| `VALUE` (`$.cfg_data.authoring_mode` / `implementation`) | use `direct_sql`/`builder`; `function` |
| `REQUIRED` (`$.name`) | name blank on update: omit `name` or give one |
| `TYPE` | `parameters` must be an array |
| `INVALID_DATA_VIEW_AREA` | remove legacy `cfg_data.area`; use `data.area` (ask if it held values) |
| `SLUG_DENORM_MATCH`, `IMMUTABLE_SLUG_DENORM` | `cfg_data.slug` must equal `slug`: remove it or set it to `slug` |
| `AUTHORING_MODE_REQUIRES_BODY` | add `direct_sql` or a non-empty `builder.sources` |
| `INVALID_SQL_DDL_KEYWORD` (one per word) | remove/rename the word (ask) |
| `INVALID_SQL_BASE_TABLE_REFERENCE` | read `usdf.<domain>`, not `_b`/`_c` |
| `INVALID_SOURCE_DOMAIN` | each source needs a `domain` |
| `INVALID_FILTER_OP` | use one of the 7 `op` values (not `in`) |
| `INVALID_PARAMETER_NAME_PREFIX` | name must be `p_…` lowercase (ask; update the SQL too) |
| `INVALID_PARAMETER_TYPE` | use one of the 7 types |
| `DUPLICATE_PARAMETER_NAME`, `DUPLICATE_COLUMN_NAME` | make names unique (ask) |
| `IMMUTABLE_IMPLEMENTATION` | send `function` or omit |

## Workflows

**A. Create a data view**
1. Gather: what it should return, the domain(s), parameters, a slug (`dvw-…`), a name, functional areas (ask for `fa-…` slugs). Check the slug is free: `get_by_slug` → 404 expected.
2. Build `args`, e.g.:
   ```json
   { "data": { "slug": "dvw-open-orders", "item_type": "data_view", "name": "Open orders",
     "description": "Orders in a given status, optionally since a date.", "area": ["fa-sales"],
     "cfg_data": { "authoring_mode": "direct_sql",
       "direct_sql": "SELECT id, status, amount, created_at FROM usdf.orders WHERE status = p_status AND (p_since IS NULL OR created_at >= p_since)",
       "parameters": [ { "name": "p_status", "type": "text", "required": true }, { "name": "p_since", "type": "date", "required": false } ] } } }
   ```
3. Validate, only if the live tool lists `validate_schema` (otherwise go to step 4): `validate_schema` with `validate_schema_as: "create"` and exactly these args. Rejected → fix mechanical issues yourself; a fix that changes a value the user gave: show it and ask first; values you can't know: ask. Validate again; after 3 rounds, stop and report. Passed → step 4.
4. ⚠️ Preview the same args → Review card (render, then wait). The user requests a change → back to step 3.
5. Call `create` with exactly those args. On error: report, propose a fix, back to step 3. Never retry unasked.
6. Report `meta.id`, `slug`, `version`. **Stop.** Offer: "Publish it so it can be run?" (Workflow C).

**B. Change a data view**
1. `get_by_slug` (or `get`) → `id`, `slug`, `cfgData`, `version`.
2. Build `update` args: `id`; `data.slug` (current), `data.item_type` `data_view`, `data.cfg_data` = the full `cfgData` with the change applied; add only the item fields being changed (`name`, `description`, `area`, `enabled`, …). Never copy `parentItemId`, `version` or `id` into `data`.
3. Validate, only if the live tool lists `validate_schema` (otherwise go to step 4): `validate_schema_as: "update"` with exactly these args; same fix rules and 3-round limit as A.3.
4. ⚠️ Preview → Review card (render, then wait); show what changed versus the stored version in the subtitle. Change requested → back to step 3.
5. Call `update` with exactly those args. On error: report, propose a fix, back to step 3. Never retry unasked.
6. Report the new `version`. If the view is published (`list_publications` non-empty), say runs still use the old version until republished. **Stop.** Offer: Workflow C.

**C. Publish a data view** (always its own request or its own yes)
1. `get_by_slug` → show the saved state; derive the function name; check `list_published` for a different slug owning that name (stop if so); `list_publications` for the current state.
2. ⚠️ Review card with the saved item (version, mode, query, parameters, function name; "Publish · replaces the current function" when already published) → render, then wait.
3. Call `publish` (`slug`). On error: table in "publish"; fix via Workflow B, then a new publish gate. Never retry unasked.
4. Verify: `list_publications` first row `id` = `meta.pub_id`; `get_definition` → report parameters and columns. Offer: run it (Workflow E).

**D. Unpublish or disable**
- "Stop it running" / "unpublish" → `list_publications` count N → ⚠️ Review card (N calls) → render, then wait → `unpublish` repeatedly as described → verify `get_definition` 404.
- "Disable / delete" → explain that `soft_delete` only disables and the view keeps running while published; ask whether to unpublish too (a separate gate). ⚠️ Review card for `soft_delete` → render, then wait → call → `get` shows `enabled: false`.

**E. Run a data view**
1. `get_definition` (slug) → parameters (which are `required`, which have a `default`) and columns. 404 → not published: offer Workflow C.
2. Ask for every required parameter value; convert per the value rules.
3. `execute`; show rows (count + a table; summarize large results).

**F. Inspect**: "what's published" → `list_published`; "history" → `list_publications`; "what parameters" → `get_definition`; "is it live" → `get_definition` (200 = published) plus the latest `published_at`; "find" → `list` with `search` or `slugContains`.

## User phrasing → call

| User says | Call |
|---|---|
| "show me the open orders view", "what does dvw-x do" | `get_by_slug` `{slug}` |
| "list my data views", "views in sales" | `list` (`search`, or `filterModel` area `contains` `fa-sales`) |
| "which views are published / live" | `list_published` |
| "publish history of X", "when was X published" | `list_publications` `{slug}` |
| "what parameters does X take", "is X live" | `get_definition` `{slug}` |
| "run X for status open", "query X" | `get_definition` then `execute` `{slug, parameters}` |
| "make a view that …", "save this query as a data view" | Workflow A (`validate_schema` as `create` → `create`) |
| "is this data view valid", "check this before saving" | `validate_schema` with `validate_schema_as` `create` (new) or `update` (existing) |
| "add p_since to X", "change the SQL of X", "rename X" (name only) | Workflow B |
| "publish X", "make it live", "republish after the domain change" | Workflow C |
| "unpublish X", "stop X running" | Workflow D (`unpublish`, repeated) |
| "delete / disable / turn off X" | Workflow D (`soft_delete`, explain it keeps running) |
| "why did my save fail", "INVALID_SQL_DDL_KEYWORD" | read the error; "Save-validation codes" |
| "PUBLISH_FAILED" | publish error table |

## Pitfalls

- **Saving ≠ publishing.** `execute` and `get_definition` use the latest publication snapshot; edits need a republish.
- **soft_delete doesn't stop runs**; only unpublish does. Unpublish removes one record per call; a partial unpublish leaves `execute` failing with 500.
- **Republish after domain changes** (§14): the function is compiled once; a removed, renamed or retyped column (or any new column with `*`) makes `execute` fail until republished.
- **Update needs the complete `cfg_data`**; a partial `cfg_data` erases the rest. `slug` can never change (create a new data view instead).
- **Checks that pass save but fail publish:** empty `authoring_mode`, `implementation`, parameter `name` or `type`; empty filter `op`; `in` filter; trailing `;`; parameter order; bad `default`. Review these before the publish gate.
- **Functional areas re-checked on every save**, even when `area` is not sent: an item filed under an area that was later unpublished cannot be updated or disabled until `area` drops it.
- **`get_definition` column names** come from `cfg_data.columns[].source` when authored columns exist (`""` without `source`); omit `columns` to get the real result names.
- **Boolean parameters:** only JSON `true` is true.
- **`list` `pageSize` max is 100** (the tool schema allows up to 500 for all lists; the API rejects >100 for `list` with 400 `Too big: expected number to be <=100`).
- **Timestamps:** `list_published.published_at` and `execute` date columns are database text; `list_publications.published_at` is ISO 8601.
- **Not documented:** the exact result shape of `validate_schema` beyond "passed" / an error listing issues; how to list published functional areas with this tool (ask the user for `fa-…` slugs); tool annotations (side effects here come from the API behaviour above).
