---
name: manage-picklist
description: Find, read, create, update, publish, resolve and permanently delete Pivotly picklists (named lists of options, each with a value, label and description, fed by static values, a domain query, a data view, a workflow or a script) through the config-item_picklist MCP tool, and read a picklist's published values and publication history. Use it whenever someone says make a dropdown list of order statuses, add an option to the status picklist, why does my dropdown still show the old values, publish the picklist, what options does pkl-order-status return, show the publish history, list our picklists, or delete this picklist.
category: core
---

```skill
category: core
```

# Manage Pivotly picklists

Drives the `config-item_picklist` MCP tool. `§` numbers cite the internal picklist REST reference (revision 2026-12-14). That document is **not shipped** with this skill; everything needed to act is written here.

## Safety / confirmation policy

- **Confirm before every write.** `create`, `update`, `publish` and `delete_permanently` each need their own yes, given on that call's Review card. Reads (`filter`, `get_by_slug`, `get`, `list`, `list_publications`, `list_published_values`, `resolve`, `validate_schema`) and `pivotly_check_slug` need none.
- **Every ⚠️ step renders the Review card with `show_widget`; Markdown only when that tool is unavailable or the call fails.** Wait for the reply; never call the write before it.
- **One confirmation per call, one gate per stage.** The stages are author (create / update) → publish → runtime (resolve). Saving never reaches runtime (§1, §9.1). "Create X" ends at create: report the saved result and *offer* to publish. "Create and publish X" is still two gates: the publish card is shown only after the save result is on screen, and it summarizes what was saved.
- **Never advance a stage unasked.** No publish after a save, no delete after a read, unless the user asks for that call and approves its card.
- **Irreversible calls (`confirm_irreversible`).** The server refuses `delete_permanently` unless `confirm_irreversible: true` sits next to `operation`. Put the flag only on the one call the user approved on its card, never on any other call (it is refused where it does not apply). A refusal that names the flag means nothing was sent: show the card, get the yes, then call again with the flag.
- **Never retry a failed write automatically.** Report it, propose a fix, and go back through validation and the card.

## Review card

Every ⚠️ step shows this card and waits for the reply. Never call the tool before it.

**Render procedure (required, in this order):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]` and platform `desktop` unless the client is mobile (silently).
3. Call `show_widget` with the HTML card below and a specific `title` such as `review_create_pkl_order_status`.
4. End the turn. Don't restate the card in prose (one short line at most). Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback. Never put `<details>` or HTML in the fallback.

**Resolve gaps before the card.** Unknown values (slug, source, domain, view slug) are asked first; a card never contains a `<placeholder>`. A yes approves exactly the payload in the card, one call. A requested change → rebuild, validate again, new card.

**Plain words** (visible summary and All settings only; Markdown preview and JSON keep exact names)
| Source value | Say |
|---|---|
| `source.type` `static` (or absent) | Fixed list of options |
| `domain_query` | Live records of domain `<domain>` |
| `data_view` | Live rows of data view `<view_slug>` |
| `workflow` / `script` | Options come from workflow / script `<slug>` |
| `value` / `label` / `description` of an option | Stored value / shown as / description |
| `label` absent | shown as the value |
| `value_attribute` / `label_attribute` (defaults `id` / `name`) | value from / label from |
| `enabled: true` / `false` | Enabled / Disabled (takes effect after publish) |
| `area: [...]` | Functional areas: codes |
| `acl_required: true` | Restricted |
| `op` `eq` / `neq` / `in` / `contains` | equals / not equal / one of (comma-separated) / contains |
| `${record:<field>}` | the record's `<field>` |

Parameter `type` values (`text`, `integer`, `uuid`, `boolean`, `numeric`, `date`, `timestamptz`) are shown as the doc spells them.

**Icon:** picklist → `ti-list` (Tabler outline, never `-filled`).

**Summary column headers:** a fixed list → "Option" | "Label · description" (one row per entry of `source.values`); any other source, publish and delete → "Setting" | "Value".

**Per operation:** title = the picklist name (or slug); subtitle `{what happens} · {description}` ("New picklist · Statuses an order can be in", "Update · adds 1 option", "Publish · makes this version live", "Delete permanently · cannot be undone"). Proceed buttons: "Create picklist ↗", "Update picklist ↗", "Publish picklist ↗", "Delete permanently ↗". The publish card summarizes the saved picklist read back with `get` (slug, version, source, option count, enabled), not the earlier save payload.

**HTML card** (the `widget_code` for `show_widget`; theme colors only through CSS variables, font weights 400/500 only; one header pair, then one summary row pair per item). Keep the `<style>` block and the closing `<script>` exactly as written; fill only the `{…}` parts:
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
      <p style="margin:0;font-weight:500">{Target display name}</p>
      <p style="margin:0;font-size:13px;color:var(--text-secondary)">{What happens} · {description}</p>
    </div>
  </div>
  <div style="border-top:0.5px solid var(--border);margin:14px 0 12px"></div>
  <div style="display:grid;grid-template-columns:1fr 1fr;row-gap:8px;font-size:13px">
    <span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">{Column 1 header, e.g. Option}</span><span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">{Column 2 header, e.g. Label · description}</span>
    <span style="color:var(--text-secondary)">{Item}</span><span style="font-weight:500">{Plain value} · {flags}</span>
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
  {repeat per group, e.g. Identity, Source, Parameters, Filter, Access:}
  <p class="rc-group">{Group}</p>
  <div class="rc-kv"><span class="k">{Label}</span><span>{plain value, or <code>exact_id</code>}</span>{…one label/value pair per setting}</div>
</details>
<details class="rc-panel"><summary>Markdown preview</summary>
  {one table per list in the payload, e.g. one row per source.values entry or parameters entry:}
  <table class="rc-md"><thead><tr><th>{exact key}</th>{…}</tr></thead><tbody><tr><td><code>{exact value}</code></td>{… "—" when unset}</tr></tbody></table>
  {then the remaining scalar keys:}
  <table class="rc-md"><thead><tr><th>picklist key</th><th>value</th></tr></thead><tbody><tr><td><code>{exact.key.path}</code></td><td><code>{exact value}</code></td></tr></tbody></table>
</details>
<details class="rc-panel"><summary>JSON</summary><pre class="rc-json">{exact operation + args (+ confirm_irreversible for delete), pretty-printed, 2-space indent, < and & escaped}</pre></details>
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
The collapsed panels are complete: together they hold every value of the call. The delete card's warning: "Permanent. Published values are removed; resolve then answers not found; forms and rules using it are not checked."

**Markdown fallback (only when the render procedure can't run):**
> **{Target display name}**
> {What happens} · {description}
>
> | Option | Label · description |
> |---|---|
> | {value} | **{label} · {description}** |
>
> {notable settings, joined with ·} · {warning, if any}
>
> Reply **yes** to {verb} picklist, or **show settings** / **show markdown** / **show JSON** to see more.

On request: settings as a two-column Markdown table (Setting | Value), markdown as Markdown tables with exact names in backticks, JSON in a fenced ` ```json ` block.

## Mental model

- A **picklist** is a config item (`item_type` `picklist`): a named list of options `{value, label, description}`. Forms, data extensions and process rules bind it to a field; at runtime the field's options come from **resolving** it (§1).
- Options come from one **source**, `cfg_data.source.type` (§6.3): `static` (default; the inline `source.values`), `domain_query` (live records of a domain), `data_view` (live rows of a published data view, read with the caller's data access), `workflow` / `script` (deferred: resolve returns a `deferred: true` marker, no options).
- Identity: `id` (UUID, server-set) and `slug` (unique across **all** config item types, immutable).
- Lifecycle (§1): **author** (`create`, `update`, `delete_permanently`) → **publish** (captures the saved `cfg_data` and `enabled`; for `static` also replaces the published values) → **use at runtime** (`resolve`, `list_published_values`). Resolve uses only the last successful publish made since the picklist was created.

## Prerequisites

- The Pivotly MCP server is connected and signed in. The tenant comes from the MCP request's `x-tenant-id` header; request headers are not tool inputs.
- Permission codes, held through **platform roles only** (§3.3, §3.4): `picklist.view` (reads; `list_publications` and `list_published_values` check it directly), `picklist.create`, `picklist.edit`, `picklist.delete`, `picklist.publish`, `picklist.resolve`; `acl.manage` / `acl.override` for restriction changes (§6.8). The two list operations check no permission code; they return only picklists the caller may view.
- Per-item access (§3.3): a grant on the picklist (or a functional area covering it) that allows or denies the action decides first; a **restricted** picklist (`acl_required: true`, or a restricted area covers it) refuses without an allowing grant; otherwise the permission code decides. A restricted picklist the caller can't view is answered 403 `ACCESS_DENIED` `You don't have access to this item.` (locked, not hidden), with `meta` `id`, `slug`, `name`, `restricted_by`, `can_override_access`.
- The tool sends no `x-app-slug` and no run identity token, so the Form App app-user path of resolve (§3.5) does not apply here: resolve needs platform `picklist.resolve`.

## Tool: `config-item_picklist`

Input `{ operation, validate_schema_as?, args, confirm_irreversible? }`; only `operation` is required, `args` omitted = `{}`. Unknown keys are refused at every level of `args` (and of `args.data`, `sortModel` / `filterModel` items).

| Input | Type | Required | Notes |
|---|---|---|---|
| `operation` | enum | yes | One of the operations below. |
| `validate_schema_as` | `create` \| `update` | with `validate_schema` only | Refused with any other operation. |
| `args` | object | per operation | Tables below. |
| `confirm_irreversible` | boolean | `true` for `delete_permanently` only | Refused on every other call. |

| Operation | § | Does | Side effects |
|---|---|---|---|
| `filter` | §8.1 | Column-equality list | Read |
| `get_by_slug` | §8.2 | One picklist by slug, with `access` | Read |
| `get` | §8.3 | One picklist by id, with `access` | Read |
| `list` | §8.4 | Paged list with search, filters, sort, total | Read |
| `create` | §8.5 | New picklist (saved, not live) | ⚠️ writes |
| `update` | §8.6 | Change a picklist (saved, not live) | ⚠️ writes; an unknown id creates |
| `validate_schema` | — | Runs `create`/`update` input checks, writes nothing | Read |
| `publish` | §9.1 | Makes the saved configuration live | ⚠️ stage crossing |
| `list_publications` | §9.2 | 20 newest publish attempts for a slug | Read |
| `resolve` | §10.1 | Runtime options from the last publish | Read |
| `list_published_values` | §10.2 | Values written by the last `static` publish | Read |
| `delete_permanently` | §8.7 | Permanent delete | ⚠️⚠️ irreversible |

**Output (gap):** the tool publishes no output schema; its description says results are the raw API response. The shapes below are the REST contract's; read the actual result before chaining a value. How an upstream error is surfaced through MCP (error text vs envelope) is not documented: read the result and match on `error_code` and status, never on message text.

### filter — §8.1
Exact column equality, AND-combined. No total, order not guaranteed.

| Arg | Type | Notes |
|---|---|---|
| `itemType` | string | **Required**: `"picklist"`. |
| `id`, `createdBy`, `modifiedBy`, `parentItemId` | string | Full UUIDs (others fail with 500). `parentItemId` matches the stored value though rows read `parentItemId: null`. |
| `name`, `description`, `slug`, `fullPath` | string | Exact, case-sensitive. |
| `version`, `depth` | number | Exact. |
| `enabled`, `isDeleted` | boolean \| `1` \| word | Words the tool accepts: `true 1 false 0 t f yes no on off y n` (lowercase). |
| `page` | integer | ≥ 1, default 1 (the schema allows 0; the API refuses it). |
| `limit` | integer | 0–100, default 25 (`0` returns no rows). |
| `include_locked` | boolean \| word | `true` adds locked rows (only with filters on `itemType`, `name`, `slug`). |

Output: `data` = rows in read form (Shared mechanics), or locked rows `{id, slug, name, item_type, area, access: {can_view: false}}`. Errors: 400 request-layer texts → fix the arg; 500 `Failed to fetch config items by columns` → a UUID/boolean value the store can't compare. Example: `{ "operation": "filter", "args": { "itemType": "picklist", "slug": "pkl-order-status" } }`

### get_by_slug — §8.2 / get — §8.3
Args: `slug` (exact, case-sensitive) or `id` (UUID). Output `data`: read form plus `published_area` (always `null`) and `access` {`acl_required`, `can_view`, `can_edit`, `can_execute`, `can_publish`, `can_delete`, `can_manage`}. `access` says which actions to offer; each action still decides itself.
Errors: 404 `NOT_FOUND` → no live picklist, or not viewable: say so, offer `list`; 403 `ACCESS_DENIED` locked → name `meta.restricted_by`, stop; `get` on another item type: 404 `Config item type mismatch: expected picklist, got <item_type> not found`.

### list — §8.4

| Arg | Type | Notes |
|---|---|---|
| `fetchType` | `paginated` (default) \| `list` | `list` returns every match; `page` / `pageSize` ignored. |
| `page` | integer | ≥ 0, **zero-based**, default 0. |
| `pageSize` | integer | 1–100, default 25. |
| `search` | string | Case-insensitive substring of `name` or `slug`; `%` and `_` are wildcards. |
| `slugContains` | string | Substring of `slug`, same rules. |
| `area` | string | Rows whose `area` contains this exact code. |
| `unclassified` | boolean \| word | `true`: rows with no area. |
| `include_locked` | boolean \| word | `true` adds locked rows (counted in `total_records`). |
| `sortModel` | array \| JSON text | `[{ "field", "sort": "asc" \| "desc" }]`; default newest first. |
| `filterModel` | array \| object \| JSON text | See Shared mechanics. |

Output: `data` rows + `pagination` `{page, page_size, total_records}`. An invalid `sortModel`/`filterModel` is ignored silently by the API (default order / no filter). Example: `{ "operation": "list", "args": { "search": "order", "sortModel": [{ "field": "name", "sort": "asc" }] } }`

### create — §8.5 ⚠️

**Slug check before create (S1).** Once the slug is chosen, and before `validate_schema` and the create Review card, call `pivotly_check_slug` with `{ "slug": "<slug>" }`. It is a read: no card, no approval. Slugs are unique across every config item type, and a deleted item keeps its slug, so a `get_by_slug` on this type alone is not enough. `taken` → name each holder (item type, name, deleted or not), propose a free slug and check it again; no create card. `unknown` → say which types could not be checked (`not_checked`) and add that as a warning line on the card. `available` → go on. The create can still be refused as a duplicate; then follow the error table.

Side effects: writes a new picklist (version 1); not usable at runtime until published. All-or-nothing; not idempotent (repeat → 409). Confirm first → Review card.

| `args.data` key | Type | Req | Notes |
|---|---|---|---|
| `slug` | string | yes | `^[a-z][a-z0-9_-]{0,127}$`, not `sys_…`; unique across all config items. |
| `item_type` | string | yes | Exactly `"picklist"`. |
| `cfg_data` | object | yes | Shared mechanics. |
| `name` | string ≤ 255 | no | Default: the slug. |
| `description` | string ≤ 1000 \| null | no | Default `null`. |
| `full_path` | string ≤ 500 | no | Default: the slug; `depth` = 1 + its `/` count. |
| `parent_item_id` | UUID | no | Stored; reads show `null`. |
| `enabled` | boolean \| null | no | Default `true`. |
| `area` | string[] | no | Published, active functional area codes; default `[]`. |
| `acl_required` | boolean | no | Only `false` accepted on create. |
| `acl_grant` | object | no | Ignored on create; don't send. |
| `id`, `version` | — | — | Don't send (`id` forbidden, `version` ignored). |

`args.parameters`: don't send (its `id` is forbidden on create).
Output: 201 `message` `success`; `data` = save form (snake_case) with `id`, `version`; `meta` `{action: "insert", id, slug, version, item_type}`.

| Error | Next action |
|---|---|
| 400 `INVALID` (`details[]` `{path, code, detail}`) | Fix per sub-code (Shared mechanics); validate again. |
| 409 `23505` slug exists / 400 `22023` slug held by another type | Propose another slug; check it with `pivotly_check_slug`. |
| 400 `FA_NOT_PUBLISHED` | Ask for a published area code. |
| 400 `ACL_MANAGE_GRANT_REQUIRED` | Create unrestricted; restrict later by update. |
| 403 `ACCESS_DENIED` `picklist.create is required…` / restricted area | Stop; the user needs the permission or area Manage. |

Example: `{ "operation": "create", "args": { "data": { "slug": "pkl-order-status", "item_type": "picklist", "name": "Order status", "cfg_data": { "source": { "type": "static", "values": [{ "value": "open", "label": "Open" }, { "value": "closed", "label": "Closed" }] } } } } }`

### update — §8.6 ⚠️
Side effects: writes; version +1; no version check (last write wins); not live until published. **An id with no picklist creates one with that id** — always `get` it first. Confirm first → Review card.

| Arg | Notes |
|---|---|
| `id` | **Required** UUID. |
| `data.slug` | **Required**: the CURRENT stored slug (immutable). |
| `data.item_type` | **Required**: `"picklist"`. |
| `data.cfg_data` | Optional; when sent it **replaces the stored `cfg_data` whole**: send the complete definition (start from `cfgData` of `get`). |
| `data.name` | Trimmed; must not end up empty. |
| `data.description` | `""` or `null` clears it. |
| `data.full_path` | Must not be empty (409 `23502`). |
| `data.enabled` | Boolean only (`null` → 409 `23502`). Takes effect after the next publish. |
| `data.area` | Replaces the list (§6.8 rules apply). |
| `data.acl_required`, `data.acl_grant` | Restricting needs `acl.manage` or a Manage grant; `acl_grant` `{role_id, view, execute, edit, publish, delete, manage}` with `manage: "allow"` is read only when `acl_required` goes `false` → `true`. |
| `data.parent_item_id`, `data.id`, `data.version` | `data.id` must equal `id`; `version` is ignored, don't send. |
| `parameters` | Optional `{ "id" }` equal to `args.id`; usually omit. |

Absent fields keep their stored values. Output: 200 `success`, save form, `meta.action` `update` (`insert` if the id was unknown). A save that changed access and left the caller unable to view returns `Saved. You no longer have access to this item.` with `meta.access_lost` `true`.

| Error | Next action |
|---|---|
| 400 `22023` `Slug mismatch…` / `Item type conflict…` | Re-read with `get`; use the stored slug. |
| 400 `INVALID`, `FA_NOT_PUBLISHED`, `ACL_GRANT_INVALID`, `ACL_MANAGE_GRANT_REQUIRED` | Fix the named value; validate again. |
| 403 `ACCESS_DENIED` (edit, restriction, area rules) | Stop; quote the message. |
| 404 `NOT_FOUND` | Not viewable or deleted; stop. |
| 409 `CFG_ITEM_LOCKED` | Promoted from another environment; change it there. Stop. |

### validate_schema (read-only)
Only if the live tool's `operation` enum lists `validate_schema`; otherwise (or if a call is rejected because `operation` does not accept it) skip every validation step for the rest of the conversation and go straight to the Review card — never report that as a payload problem. Call with `validate_schema_as: "create"` or `validate_schema_as: "update"` and **exactly** the `args` that operation will be sent; no `confirm_irreversible`. Writes nothing, crosses no stage, needs no confirmation.
- **Passed** (result text starts with `validation: passed`): show the card for the same `args`; it may carry one muted line from the result's `not_checked` ("Checked before saving · uniqueness, references and permissions are checked when it saves").
- **Rejected** (each issue with its path, e.g. `args.data.slug: …`): no card. Fix mechanical issues yourself (a documented default, your own type or format mistake). A fix that changes a value the user gave or what they asked for (their slug, an option, the source) is shown and asked first; values only the user knows are asked. Validate again; after 3 failed rounds, stop and report.
- A pass never replaces the yes, and the write can still fail (slug uniqueness, area codes, permissions): keep the normal error handling.

### publish — §9.1 ⚠️ stage crossing
Arg: `slug`. No body. Captures the saved `cfg_data` and `enabled` as what resolve uses. `static`: replaces the published values with the current `source.values` (entries with empty `value` and non-objects skipped; `label` defaults to `value`; order kept). Other sources write no values (earlier `static` values stay in `list_published_values`). A failed publish leaves the previous publication in force. Each attempt past the access checks adds a history entry. Confirm first → Review card showing the saved picklist.
Output: `message` `Picklist "<slug>" published successfully (<n> values).`; `meta` `{picklist_slug, source_type, value_count, pub_id, enabled}`.

| Error | Next action |
|---|---|
| 409 `23505` | Two `static` options share a `value`: update to make them unique, then publish again (new cards). |
| 500 `INVALID_VALUES` `source.values must be a JSON array.` | Fix `source.values` by update. |
| 404 `PICKLIST_NOT_FOUND` | No live picklist with that slug (or not viewable). |
| 403 `ACCESS_DENIED` `picklist.publish…` / locked | Stop. |

Example: `{ "operation": "publish", "args": { "slug": "pkl-order-status" } }`

### list_publications — §9.2
Arg: `slug`. At most 20 entries, newest first: `id` (= `pub_id`), `picklist_slug`, `source_type` (or `unknown`), `value_count`, `status` (`complete` \| `error`), `published_at`, `published_by`, `error_message`. Kept by slug: includes attempts on a missing slug and entries of a deleted picklist with the same slug. 403 `You do not have the picklist.view permission.` → stop.

### resolve — §10.1 (read)

| Arg | Type | Notes |
|---|---|---|
| `slug` | string | **Required**, not blank. |
| `parameters` | object \| `[{ "name", "value" }]` | Values by parameter name (`p_…` for `data_view`). |
| `record_context` | object | The record being edited; fills `${record:<field>}`. |
| `caller_state` | object | Used only without `record_context`. |
| `search` | string | Type-ahead, case-insensitive, anchored at the start; `*` matches anything. |
| `limit` | integer 1–200 \| digits string | Default 50 with `search`; `data_view` without search 200; ignored for `static`/`domain_query` without search. |
| `offset` | integer ≥ 0 \| digits string | Default 0; same applicability as `limit`. |
| `count_mode` | `none` \| `exact` \| `estimate` \| `auto` | Passed to a `data_view` read; no count returned. |

Output: `data` `{values: [{value, label, description}], source_type}` (`static` in published order; `domain_query` / `data_view` sorted by label), or `{source_type, slug, deferred: true}` for `workflow` / `script`; `meta.search_applied`.

| Error | Next action |
|---|---|
| 404 `PICKLIST_NOT_PUBLISHED` | Offer to publish (separate card). |
| 409 `PICKLIST_DISABLED` | The publication captured `enabled: false`: offer update `enabled: true`, then publish. |
| 404 `PICKLIST_NOT_FOUND` / `DATA_VIEW_NOT_FOUND` | Check the slug / the source's `view_slug`. |
| 403 `You do not have the picklist.resolve permission.` | Stop; needs the platform permission. |
| 403 `READ_ACCESS_DENIED`, `NO_READABLE_OUTPUT_COLUMNS`, 400 `UNREADABLE_COLUMN_REFERENCE` | The caller's data access to the view; stop. |
| 400 `DATA_VIEW_OUTER_FILTER_SORT_NOT_ALLOWED` | Drop `search` for that view. |
| 500 `QUERY_FAILED` / `UNKNOWN_SOURCE` / `MISSING_DOMAIN` / `MISSING_VIEW`; 400 `22004` / `22023` | Configuration problem: fix the source or conditions by update, publish again. |

Example: `{ "operation": "resolve", "args": { "slug": "pkl-active-regions", "parameters": { "p_country": "AU" }, "limit": 50 } }`

### list_published_values — §10.2
Arg: `slug`. `data` ordered by `ordinal`: `id`, `picklist_slug`, `value`, `label`, `description`, `ordinal` (array position at publish, gaps where entries were skipped), `is_active`. Only `static` publishes write values; doesn't reflect unpublished edits or `enabled`. For runtime options of any source, use `resolve`.

### delete_permanently — §8.7 ⚠️⚠️ irreversible
Arg: `id`; `confirm_irreversible: true` on the approved call only. Don't send `args.data` / `args.parameters` (checked, never sent). Permanent: the published values are removed (`list_published_values` → `[]`, resolve → 404 `PICKLIST_NOT_FOUND`), grants removed, publication history kept. Forms, data extensions and rules using it aren't checked or changed. The id alone selects the item. Repeat → 404.
Output: `message` `delete`; `data` `{id, item_type, slug, version}`.
Errors: 403 `ACCESS_DENIED` `picklist.delete…` → stop; 409 `CFG_ITEM_LOCKED` → change it in the source environment; 404 `NOT_FOUND` → already gone.
Example (after the yes): `{ "operation": "delete_permanently", "args": { "id": "6f1c2a9e-3b7d-4c55-9a1e-2d8f0b4e7c11" }, "confirm_irreversible": true }`

## Shared mechanics

**Name styles are mixed; copy them as written.** Writes (`args.data`) and saves return snake_case (`item_type`, `cfg_data`, `full_path`, `acl_required`); reads return camelCase rows (`itemType`, `cfgData`, `fullPath`, `aclRequired`, `createdByIdentity`); query args are camelCase (`itemType`, `fetchType`, `pageSize`, `slugContains`) except `include_locked`. Read `cfgData` from `get`, send it back as `cfg_data`.

**Read form** (rows, §6.1): `id`, `itemType`, `isDeleted`, `version`, `enabled`, `parentItemId` (always `null`), `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`, `area`, `aclRequired`. The `…Identity` labels can change; match on `createdBy` / `modifiedBy`.

**`cfg_data`** (§6.2–§6.6; unknown keys are stored as sent):
- `source`: `type` (`static` \| `domain_query` \| `data_view` \| `workflow` \| `script`; absent = `static`; `""` passes the save but resolve fails with `UNKNOWN_SOURCE`, so never send it); `values` (`static`: `[{value, label?, description?}]`, values unique, empty `value` skipped at publish); `domain` (required, `domain_query`); `view_slug` (required, `data_view`); `slug` (required, `workflow` / `script`); `value_attribute` (default `id`), `label_attribute` (default `name`), `description_attribute`; `filter` (`domain_query`: object of attribute = value); `cache_ttl` (not used). Domain, view and attributes aren't checked at save; a wrong one fails at resolve.
- `parameters` (for `data_view`): `[{ name (^p_[a-z][a-z0-9_]*$, unique), type, default (string or null; literal or `${...}`), required, test_value }]`. `overridable` is refused. `required` is not enforced by resolve.
- `filter_criteria` (for `domain_query`): `{ conditions: [{ attribute, op (eq | neq | in | contains, default eq), value }] }`, AND-combined; `${record:<field>}` comes from resolve's `record_context` overlaid with `parameters`; a condition with no value is skipped (more records come back). With no conditions, each resolve `parameters` entry becomes an equality on that attribute.
- `slug`: optional copy; when non-empty it must equal the outer slug. A top-level `source_type` is refused.

**`INVALID` sub-codes** (§11.2, in `details[].code`): `VALUE` / `RESERVED_PREFIX_SYS` (slug), `REQUIRED` (`$.name`), `SLUG_DENORM_MATCH` (use `proposed`), `LEGACY_TOP_LEVEL_SOURCE_TYPE` (remove it), `INVALID_SOURCE_TYPE`, `SOURCE_SHAPE_MATCHES_TYPE` (add `domain` / `view_slug` / `slug`), `TYPE`, `INVALID_PARAMETER_NAME_PREFIX`, `INVALID_PARAM_TYPE`, `LEGACY_PARAMETER_OVERRIDABLE` (remove it), `DUPLICATE_PARAM_NAME`, `INVALID_FILTER_OP`.

**`filterModel`** (§5.2): a bare array of items, or `{ items, logicOperator: and | or, quickFilterValues: [string], quickFilterLogicOperator: and | or }` (both operators default `and`). Item `{ field, operator, value? }`; fields as `sortModel` (the read-form names above); operators `contains doesNotContain equals doesNotEqual startsWith endsWith isEmpty isNotEmpty is not isAnyOf = != > >= < <= after before onOrAfter onOrBefore`. `isEmpty` / `isNotEmpty` take no value; `isAnyOf` a non-empty array. Quick filter values match `name`, `slug`, `description`, `fullPath`. With `include_locked`, locked rows match only on `name`, `slug`, `area`. Give `sortModel` / `filterModel` structured or as JSON text; the tool sends JSON text.

**Areas and restriction** (§6.8): `area` codes must be published, active functional areas. Adding or removing an area covered by a restricted area needs Manage on it (`acl.override` doesn't count). Changing `area` of a restricted picklist needs a Manage grant on it or `acl.override`.

**Common failures:** 401 (`Missing bearer token`, `Token validation failed`, `USER_NOT_IN_IAM`) → the connection's sign-in; ask the user to reconnect. 400 request-layer `details[]` `{field, message, code}` → fix that arg. Some messages carry internal diagnostic text (`23502`, `23505`, `QUERY_FAILED`): show only the code and a plain summary.

## Workflows

### Find a picklist
1. `list` with `search` (or `get_by_slug` when the slug is exact). Several matches → show name, slug, source type, version; ask which.
2. `get` / `get_by_slug` for the full row and `access`.

### Create a picklist
1. Ask what's missing: name, slug (suggest a kebab or snake form, `^[a-z][a-z0-9_-]{0,127}$`), source type and its required key, the options or attributes. Default convention chosen by this skill: `name` = what the user called it.
2. `pivotly_check_slug` `{ "slug": "<slug>" }` (S1). `taken` → propose another; `unknown` → warning line on the card.
3. Validate, only if the live tool lists `validate_schema` (otherwise go to step 4): `validate_schema` with `validate_schema_as: "create"` and the exact `create` args. Rejected → fix mechanical issues yourself; a fix that changes a value the user gave: show it and ask first. Validate again; after 3 rounds, stop and report. Passed → step 4.
4. ⚠️ Preview the same payload → Review card (render, then wait). The user requests a change → back to step 3.
5. `create` with exactly that payload. On error: report, propose a fix, back to step 3. Never retry unasked.
6. Report `id`, `slug`, version 1, and that it isn't usable yet. **Offer:** Publish a picklist. Stop.

### Update a picklist
1. `get` (or `get_by_slug`) the picklist; keep `id`, `slug`, `cfgData`. Never update an id you haven't read (an unknown id creates).
2. Build `data`: `slug` (stored), `item_type` `"picklist"`, and only the changed fields; when options or the source change, send the whole `cfg_data` (stored `cfgData` with the change applied).
3. Validate, only if the live tool lists `validate_schema` (otherwise go to step 4): `validate_schema_as: "update"` with the exact `update` args (`id` + `data`). Same fix rules and 3-round limit.
4. ⚠️ Review card showing what changes (render, then wait). Change requested → step 3.
5. `update` with exactly that payload. On error: report, fix, back to step 3.
6. Report the new version; say runtime is unchanged until publish. **Offer:** Publish a picklist. Stop.

### Publish a picklist
1. `get_by_slug` to read what is saved now (version, source type, options, `enabled`). For `static`, check that option values are unique and non-empty; warn about entries that would be skipped.
2. ⚠️ Review card of the saved picklist ("Publish · makes this version live"; warning for `static`: replaces the published values) (render, then wait).
3. `publish` `{ "slug" }`.
4. Verify: `list_publications`; the newest entry should be `status` `complete` with `id` = `meta.pub_id`. Optionally `resolve` to show the live options. Report that, not just the call's success.

### See what a field will show
`resolve` with `slug` (+ `parameters` / `record_context` when the source uses them). `PICKLIST_NOT_PUBLISHED` or `PICKLIST_DISABLED` → explain and offer Publish (or Update `enabled`, then Publish), each with its own card. Compare with saved `cfgData` to explain "still shows old values" (not published since the change).

### Delete a picklist permanently
1. `get` the picklist; show name, slug, version, and that forms and rules using it are not checked.
2. ⚠️⚠️ Review card, button "Delete permanently ↗", warning line (render, then wait).
3. `delete_permanently` with `args.id` and `confirm_irreversible: true`, on this approved call only. A refusal naming the flag → nothing was sent; back to step 2.
4. Report `data` of the result; the publication history stays readable by slug.

## User phrasing → call

| User says | Call |
|---|---|
| "what picklists do we have", "find the status list" | `list` with `search` |
| "show pkl-order-status" | `get_by_slug` `{ "slug": "pkl-order-status" }` |
| "make a dropdown of order statuses" | Create workflow, `source.type` `static` |
| "dropdown of contacts for this customer" | Create, `domain_query` + `filter_criteria` `${record:customer_id}` |
| "options from the regions view" | Create, `data_view` + `view_slug` |
| "add / rename / remove an option" | Update workflow (whole `cfg_data`) |
| "check this before saving", "is this valid?" | `validate_schema` with `validate_schema_as` `create` or `update` |
| "make it live", "push the changes" | Publish workflow |
| "what will the dropdown show", "test it with country AU" | `resolve` |
| "published values", "what got published" | `list_published_values` / `list_publications` |
| "turn it off" | Update `enabled: false`, then Publish |
| "delete it for good" | Delete workflow (`delete_permanently`) |

## Pitfalls

- **Saved ≠ live.** Resolve uses the last publish; edits and `enabled` changes do nothing until published. `list_published_values` keeps old `static` values after a source change.
- **`cfg_data` is whole-replace on update**; a partial `cfg_data` drops the rest. `area` is replaced too.
- **Update on an unknown id creates a picklist**; read the id first.
- **Paging is uneven** in resolve: without `search`, `limit` / `offset` apply only to `data_view`.
- **`list` is zero-based (`page` 0); `filter` starts at 1.**
- **Doc vs tool differences** (use the tool's form): `args.data` refuses unknown keys (the REST API drops them); `enabled` / `isDeleted` / `include_locked` / `unclassified` words are lowercase-only in the tool (the API accepts any case); the schema's `page` minimum 0 and `limit` maximum 200 are shared bounds, while `filter` needs `page` ≥ 1 and `limit` ≤ 100; `sortModel` / `filterModel` may be structured here (JSON text on the wire); resolve `limit` / `offset` also take digit strings; `data.version`, create's `acl_grant`, and delete's `data` / `parameters` are never sent.
- **Not determinable from the doc:** the shape of a `managing_roles` entry in lock details.
- **Error texts with internal details** (`23502`, `23505`, `QUERY_FAILED`, `DATA_VIEW_DISPATCH_FAILED`) aren't stable: match on `error_code` and status.
