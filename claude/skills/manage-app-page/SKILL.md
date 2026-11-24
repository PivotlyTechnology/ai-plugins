---
name: manage-app-page
description: Find, read, list, create, update, delete, publish and resolve Pivotly app pages (the manifest of one native-app page, item_type app_page) through the MCP tool config-item_app-page, checking every save with validate_schema first and asking for a yes on the exact payload before any write. Also builds Form App pages the way the Portal's Form App editor does (slug prefix apg-form-app-, a form, table or table-with-forms layout). Use it whenever someone talks about a page of a Pivotly app, even without naming Pivotly, e.g. add a page to my form app, make an orders page with a table and an edit form, which permissions does this page need, put the page in the sales functional area, publish the order intake page, delete that page for good, what does this user see on the page, why won't my page open in the Form App editor, why did saving my page fail, PAGE_VIEW_CLAIM_REQUIRED, FA_NOT_PUBLISHED, DATA_SOURCE_UNRESOLVED.
category: core
---

```skill
category: core
```

# Manage Pivotly app pages

Drives the MCP tool `config-item_app-page` (clients see it under exactly this name). `§` numbers cite the app page API reference (`doc_revision` 2026-11-11-r3), which is internal and not shipped with this skill: everything needed is written here. `F1`…`F10` are this skill's own policies for Form App pages, taken from how the Portal's Form App editor builds pages; they are Portal rules, not platform rules, and are marked as such where they apply.

## Safety / confirmation policy

- **Reads need no confirmation:** `filter`, `get_by_slug`, `get`, `list`, `resolve`, `validate_schema`.
- **Every write needs an explicit yes on the exact payload:** `create`, `update`, `delete`, `publish_in_app`, `publish`. Show the Review card, end the turn, and call only after the user clicks the proceed button or replies yes. One yes covers one call with exactly the card's payload, never a chain. A reply that isn't a clear yes to the card ("use your defaults", "looks fine but…", a new detail, a question) is not approval: apply what it asks and show a new card if the payload changed, otherwise ask once whether to go ahead. Never write on it.
- **Every ⚠️ step renders the Review card with `show_widget`; Markdown only when that tool is unavailable or the call fails.**
- **One stage, one gate. Never advance a stage unasked.** Saving never publishes (§1). "Create X" ends at the saved draft: report it, then *offer* to publish. Even "create and publish the page" in one breath is two gates, because the user has not yet seen what they would publish. The publish card shows the saved draft (slug, version), not the earlier create payload.
- **`delete` is ⚠️⚠️, permanent, with no undo (§8.7).** It removes the draft and its published copy, so the page stops working in the app at once. The page's id and slug can never be used again, not even for a new page. Say all of this on the card and in plain words before the yes.
- **Irreversible calls carry `confirm_irreversible: true` (server rule).** The server refuses `delete` unless the call has `confirm_irreversible: true` next to `operation` (never inside `args`). Add it only to the one call the user has just approved on its card; never to any other call, where the server refuses it too. A refusal that names `confirm_irreversible` means nothing was sent: show the card and wait for a yes. Never add the flag just to get past the refusal.
- **Validate before every save card.** Run `validate_schema` on the exact `create` / `update` args first, when the live tool lists it (see "validate_schema").
- **Form App pages always get the `apg-form-app-` prefix and a `render` layout, checked by the skill before `validate_schema`** (F2, F4, F6). The platform does not check either.
- **Never retry a failed write unasked.** Report the error, propose a fix, and show a new card.
- **Never send** `data.version`, `data.id` or `parameters.id` on create, `acl_required: true` on create, or any key the tool schema does not list.

## Review card

Every ⚠️ step shows this card and waits for the reply. Never call the tool before it.

**Render procedure (required, in this order):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]` and platform `desktop` unless the client is mobile (silently).
3. Call `show_widget` with the HTML card below and a specific `title` such as `review_create_apg_order_intake`.
4. End the turn. Don't restate the card in prose (one short line at most). Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback. Never put `<details>` or HTML in the fallback.

**Card content per operation.** Header icon `ti-layout` for an app page (`ti-trash` for delete, `ti-upload` for publish). Summary header "Setting" | "Value", rows:
- create / update: Page (name and `slug`), Opens for (the required claims), Data sources, Actions, Layout, Form App page (F7, Form App pages only), Functional Areas, Status (on/off). For update, mark each changed row "was → now".
- delete: Page, id, version, and the warning line "Permanent: no undo; the published copy goes too; this id and slug can never be used again."
- publish / publish_in_app: Page, saved version to publish (from a fresh read), what goes live (claims, data sources, actions, layout, name and description from `identity`), and "Replaces the page's current published copy". Add "This page is turned off, but publishing ignores that" when `enabled` is `false` (§9).
- Form App pages: the visible row **Form App page** = `Yes · app <app_slug>` (or `Yes` when no app is known yet), the Layout row, and the muted line "Built the way the Portal's Form App editor builds pages, so it opens there." (F7)
- After a passed validation, one muted line: "Checked before saving · uniqueness, Functional Areas and permissions are checked when it saves".

**Plain words** (visible summary and All settings only; Markdown preview and JSON keep exact names)
| Source value | Say |
|---|---|
| `security.required_claims` | Permissions needed to open the page |
| `data[]` `source_type` `domain` / `view` / `file_set` | Domain / Data view / File set |
| `render.page_kind` `form` / `table` / `table_form` | One form / Record list / Record list with Add/Edit forms |
| `form_binding.type` `standalone` / `pe_selection` | Uses form `<form_slug>` / Uses process `<process_slug>` |
| `table.record_id_property` | Row id field |
| `table.add.enabled` / `table.edit.enabled` `true` | Add on / Edit on |
| `enabled` `true` / `false` | On / Off (publish and resolve ignore it, §9) |
| `acl_required` `true` | Restricted (its access settings also apply, §3.3) |
| `area` | Functional Areas |
| `actions[].action_type`, `query_mode_enabled` | the doc term and value unchanged |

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
      <p style="margin:0;font-weight:500">{Page name}</p>
      <p style="margin:0;font-size:13px;color:var(--text-secondary)">{New app page | Update app page · version n → n+1 | Delete permanently | Publish} · {description}</p>
    </div>
  </div>
  <div style="border-top:0.5px solid var(--border);margin:14px 0 12px"></div>
  <div style="display:grid;grid-template-columns:1fr 1fr;row-gap:8px;font-size:13px">
    <span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">Setting</span><span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">Value</span>
    <span style="color:var(--text-secondary)">{Setting}</span><span style="font-weight:500">{plain value}</span>
  </div>
  <p style="font-size:13px;color:var(--text-secondary);margin:14px 0 0">{notable settings, joined with ·}</p>
  {only if permanent / irreversible / affects existing data:}
  <p style="font-size:13px;color:var(--text-warning);margin:6px 0 0">{warning, one line}</p>
  <div style="display:flex;gap:8px;margin-top:14px">
    <button onclick="sendPrompt('Yes, {operation} {target}')">{Create app page | Update app page | Delete permanently | Publish app page} ↗</button>
    <button onclick="sendPrompt('I want to change something in {target}')">Request changes ↗</button>
  </div>
</div>
<details class="rc-panel"><summary>All settings</summary>
  {repeat per group: Identity, Access, Data sources, Actions, Layout, Record}
  <p class="rc-group">{Group}</p>
  <div class="rc-kv"><span class="k">{Label}</span><span>{plain value, or <code>exact_id</code>}</span>{…one pair per value}</div>
</details>
<details class="rc-panel"><summary>Markdown preview</summary>
  {one table per list: data[], actions[], required_claims; then one key | value table for the remaining keys}
  <table class="rc-md"><thead><tr><th>{exact key}</th>{…}</tr></thead><tbody><tr><td><code>{exact value}</code></td>{… "—" when unset}</tr></tbody></table>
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
> **{Page name}**
> {What happens} · {description}
>
> | Setting | Value |
> |---|---|
> | {Setting} | **{plain value}** |
>
> {notable settings} · {warning, if any}
>
> Reply **yes** to {create / update / delete / publish} the app page, or **show settings** / **show markdown** / **show JSON** to see more.

On request: settings as a two-column Markdown table, markdown as Markdown tables with exact names in backticks, JSON in a fenced `json` block.

## Mental model

- An **app page** is a config item of item type `app_page`, identified by its `slug`. Its `cfg_data` is the manifest of one page of a native app: `identity`, `security` (claims needed to open it), `data` (domains, data views, file sets), `actions` (each with its claim), and an optional `render` layout for a Form App page (§1).
- Two states (§1): the **draft** (the config item; every save raises `version` by one) and the **published copy**, which the running app reads. Saving never changes what users see until the page is published again.
- Lifecycle (§1): create → update as often as needed → publish (§9.1 or §9.2) → resolve for a user at run time (§10.1) → delete when no longer needed (§8.7, permanent).
- There is one published copy per page slug, shared by every app that lists the page (§9). A page resolves only inside a published app (§10.1).
- A user can open a page only when they hold `app.access` and every claim in `security.required_claims` (§6.4, §10.1). Claims are matched as written, so write them with the platform's verbs: `edit`, not `change`; `execute`, not `run` (§6.4).
- **Form App pages** (Portal rule, F1, F2, F4): the Portal opens a page in its Form App page editor only when the slug starts with `apg-form-app-`, and that editor won't save a page without a `render` layout. The platform accepts any valid slug and treats `render` as optional (§6.1, §6.2), so the skill enforces both itself.

## Prerequisites

- The Pivotly MCP connector is connected and signed in. The tenant comes from the MCP connection; request headers (`x-app-slug`, `x-tenant-id`) are not tool inputs.
- Permissions (§3.3): `app_page.list` (`filter`, `list`), `app_page.view` (`get_by_slug`, `get`), `app_page.create`, `app_page.edit`, `app_page.delete`, and `app.publish` plus `app_page.publish` (publish). Save and publish item checks count only platform-wide roles, so rights that come only from an app or tenant role give `403` `ACCESS_DENIED` (or `404` on update).
- Resolve needs `app.resolve`, a published app, and the page published.
- `area` takes **Functional Area codes** of published, active Functional Areas: the Functional Area slug without its `fa-` prefix (`sales` for `fa-sales`) (§6.1). Never send a `fa-` slug. Ask the user, or look codes up with the `manage-functional-area` skill.

## Tool `config-item_app-page`

Call shape: `{ "operation": "<op>", "args": { … } }`, plus `validate_schema_as` only with `validate_schema`. Only `operation` is required at the top level; `args` omitted means `{}`. The tool rejects keys its schema does not list, in `args`, `args.data` and `args.parameters`. Results are the raw API response (§4); the tool has no output schema, so read the shapes below.

| Operation | Doc § | `args` | Side effects |
|---|---|---|---|
| `filter` | §8.1 | `itemType` `"app_page"` (required); optional exact filters below | read-only |
| `get_by_slug` | §8.2 | `slug` (required) | read-only |
| `get` | §8.3 | `id` (required, UUID) | read-only |
| `list` | §8.4 | optional `fetchType`, `page`, `pageSize`, `slugContains`, `search`, `sortModel`, `filterModel` | read-only |
| `create` | §8.5 | `data` (required); `parameters` without `id` | ⚠️ saves a new draft, version 1; not published |
| `update` | §8.6 | `id` (required), `data` (required); optional `parameters.id` equal to `id` | ⚠️ saves a new draft version; an unknown id **creates** a page |
| `delete` | §8.7 | `id` (required) only | ⚠️⚠️ permanent; removes the published copy too; id and slug never reusable |
| `publish_in_app` | §9.1 | `app_slug` (required, not used to find the page), `page_slug` (required) | ⚠️ goes live: replaces the published copy |
| `publish` | §9.2 | `page_slug` (required) | ⚠️ goes live: same effect as `publish_in_app` |
| `resolve` | §10.1 | `app_slug` (required, a published app), `page_slug` (required) | read-only |
| `validate_schema` | — | `validate_schema_as` `"create"` \| `"update"` + that operation's exact `args` | read-only, writes nothing |

### Reads: `filter`, `get_by_slug`, `get`, `list`

| `args` key | Type | Ops | Notes |
|---|---|---|---|
| `itemType` | `"app_page"` | filter | Required for `filter` |
| `page` | number | filter, list | `filter`: integer ≥ 1, default 1. `list`: integer ≥ 0, default 0 |
| `limit` | number | filter | integer 0–100, default 25; `0` returns `[]`; no sort order |
| `name`, `description`, `slug`, `fullPath` | string | filter | Exact, case-sensitive equality |
| `id`, `createdBy`, `modifiedBy`, `parentItemId` | string | filter | Full UUIDs only; anything else fails with `500` |
| `version`, `depth` | number | filter | Exact |
| `enabled`, `isDeleted` | boolean | filter | `isDeleted: true` matches only legacy deleted rows |
| `slug` | string | get_by_slug | Required; matched exactly, not blank |
| `id` | string | get | Required UUID; a non-UUID fails with `500` |
| `fetchType` | `paginated` \| `list` | list | `list` returns every match and ignores paging |
| `pageSize` | number | list | 1–100, default 25 |
| `slugContains`, `search` | string | list | Case-insensitive contains (`search`: name or slug); `%` and `_` are wildcards |
| `sortModel` | array | list | `[{ "field", "sort": "asc" \| "desc" }]`; default newest `createdAt` first |
| `filterModel` | array or object | list | Items `{ field, operator, value? }`, or `{ items, logicOperator, quickFilterValues, quickFilterLogicOperator }` (§5.4) |

Results (§6.8): rows in **camelCase**: `id`, `itemType`, `isDeleted`, `version`, `enabled`, `parentItemId` (always `null`), `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`, `area`, `aclRequired`. `get_by_slug` and `get` return one row plus `access` (`acl_required`, `can_view`, `can_edit`, `can_execute`, `can_publish`, `can_delete`, `can_manage`). `filter` returns an array, no total. `list` returns an array plus `pagination` `{page, page_size, total_records}`. Fields that feed later calls: `id` (update, delete), `slug` and `cfgData` (update), `version` (publish check).

Errors: `404` `NOT_FOUND` (no such page, or the caller can't view it; the two can't be told apart) → check the slug or id and the caller's rights. `get` with the id of another item type → `404` `Config item type mismatch: expected app_page, got <type> not found`. `403` plain body → the caller lacks the request permission. `500` `Failed to fetch config items` on `list` → a filter value of the wrong type (§5.4).

Example: `{ "operation": "get_by_slug", "args": { "slug": "apg-order-intake" } }` → `data.id`, `data.version`, `data.cfgData`, `data.access`.

### `create` (§8.5)

**Slug check before create (S1).** Once the slug is chosen, and before `validate_schema` and the create Review card, call `pivotly_check_slug` with `{ "slug": "<slug>" }`. It is a read: no card, no approval. Slugs are unique across every config item type, and a deleted item keeps its slug, so a `get_by_slug` on this type alone is not enough. `taken` → name each holder (item type, name, deleted or not), propose a free slug and check it again; no create card. `unknown` → say which types could not be checked (`not_checked`) and add that as a warning line on the card. `available` → go on. The create can still be refused as a duplicate; then follow the error table.

`args.data` keys (§6.1; only these are accepted):

| Key | Type | Required | Default when omitted | Notes |
|---|---|---|---|---|
| `slug` | string | yes | — | Matches `^[a-z][a-z0-9_-]{0,127}$`; equals `cfg_data.identity.page_slug`; not used by any config item of any type, including a deleted one; can never change |
| `item_type` | string | yes | — | Exactly `app_page` |
| `cfg_data` | object | yes | — | The complete manifest, see "The page manifest" |
| `name` | string | no | the slug | ≤ 255 characters; not `null` |
| `description` | string or null | no | none | ≤ 1000 characters |
| `enabled` | boolean or null | no | `true` | `null` also gives `true` |
| `area` | string[] | no | `[]` | Functional Area codes (no `fa-` prefix); blanks dropped, de-duplicated, sorted |
| `acl_required` | boolean | no | `false` | `true` is refused on create |
| `full_path` | string | no | the slug | ≤ 500 characters; `depth` = 1 + number of `/` |
| `parent_item_id` | string | no | none | UUID; never `null`; reads return `parentItemId` `null` |
| `version`, `id` | — | never send | — | `version` is ignored; `id` is refused on create |

Result `201`: `data` is the saved row in **snake_case** (`id`, `item_type`, `is_deleted`, `deleted_at`, `version` 1, `enabled`, `parent_item_id`, `name`, `description`, `slug`, `full_path`, `depth`, `cfg_data`, `area`, `acl_required`, `created_at`, `created_by`, `modified_at`, `modified_by`); `meta` `{action: "insert", id, slug, version, item_type}`; `message` `success`.

Smallest valid `args`:
```json
{ "data": { "slug": "apg-minimal", "item_type": "app_page", "cfg_data": {
  "schema_version": "1.0",
  "identity": { "page_slug": "apg-minimal", "name": "Minimal", "description": "A page with no data or actions." },
  "security": { "required_claims": ["apg-minimal.view"] },
  "data": [], "actions": [] } } }
```

### `update` (§8.6)

A **full resubmission**: `args.id` (the page's UUID, from a read), and `args.data` with the **current** `slug`, `item_type` `app_page`, and the **complete** new `cfg_data`, which replaces the stored one whole. Read the page first, change what is needed, send the whole object back. Optional `data` keys keep their stored value when omitted: `name` and `full_path` (never blank), `description` (`null` or blank clears it), `enabled` (never `null`), `area` (`[]` clears it; every kept code is checked again on every save), `acl_required`, `parent_item_id` (never `null`), `id` (equal to `args.id`). No version check: the last save wins.

- Changing `acl_required`, or `area` on a restricted page, needs access-administration rights (`403` `42501` or `ACCESS_DENIED`). Turning `acl_required` on also needs manage access on the page first.
- **Unknown id** → creates a new page with that id (`200`, `meta.action` `insert`, version 1). The id of a page deleted with `delete` fails with `409` `23505`. So always take `id` from a fresh read of the page.
- **Locked pages** (brought in by promotion): changing `cfg_data`, `name`, `description` fails with `409` `CFG_ITEM_LOCKED`; only `enabled`, `area`, `full_path`, `parent_item_id`, `acl_required` can change (send `cfg_data`, `name`, `description` unchanged).

Result `200`: the saved row (snake_case, as for create), `meta.action` `update`, new `version`.

### `delete` (§8.7) ⚠️⚠️

`args`: `{ "id": "<page UUID>" }` only (take it from a `get_by_slug` or `get` of the page the user named; send nothing else). Deletes the page for good: the draft and its published copy are removed and resolve then answers `404` `PAGE_NOT_FOUND`. The page's id and slug can never be used again: a new page with that slug, or an `update` to that id, fails with `409` `23505`. Nothing restores it. To take a page out of use without deleting it, there is no "disable" that hides it: publish and resolve ignore `enabled` (§9).

Result `200`: `data` `{id, item_type, slug, version}` (the last version), `meta.action` `delete`, `message` `delete`. Errors: `404` `NOT_FOUND` (no such id, already deleted, or not viewable); `403` `ACCESS_DENIED` (may view, not delete); `409` `CFG_ITEM_LOCKED` (override the lock first).

### `publish_in_app` (§9.1) and `publish` (§9.2)

Same effect: copy the page's current draft (found by `page_slug`) into its published copy. `publish_in_app` also takes `app_slug`, which is not used. The published copy takes `security`, `data`, `actions` and `render` from `cfg_data`, the name and description from `cfg_data.identity`, and the draft's `version`. Publishing again replaces the published copy and keeps its `pub_id`. It does not re-validate `cfg_data` and ignores `enabled`.

Result `200`: `data` `{pub_id, page_slug, version}`, `message` `App page published`, `meta.checked_at`. Errors: `500` `PAGE_NOT_FOUND` (no page with this slug, or not viewable; matched exactly, no trimming); `403` `ACCESS_DENIED` (needs platform-wide `app_page.publish`).

Example: `{ "operation": "publish", "args": { "page_slug": "apg-order-intake" } }`.

### `resolve` (§10.1)

Reads the **published** copy (never the draft) for the calling user. Result is not the standard envelope: `{result, message, error_message, error_code, error_detail, meta, data}`. On success `data` is `{page, claims, data_access, actions}`: `page` (with `visible: true`; `render` is `{}` when none), `claims` (each claim → `true`/`false`), `data_access` (one entry per data source: `read`, `create`, `update`, `delete`, `purge`, attribute lists; file sets add `download`, `upload`), `actions` (`{action_key, enabled}`). A claim or action missing from the result counts as not granted.

| `error_code` | HTTP | Next action |
|---|---|---|
| `PAGE_ACCESS_DENIED` | 403 | The user lacks `app.access` or a required claim; compare with `security.required_claims`, and check for old verbs (`change`, `run`) that no grant matches |
| `APP_NOT_FOUND` | 404 | The app has no published version: publish the app (`manage-app` skill) |
| `PAGE_NOT_FOUND` | 404 | The page was never published, or was deleted |
| `DATA_SOURCE_UNRESOLVED` | 500 | `data.unresolved` lists each source: publish the named domain, or fix the page's `data` and publish again |

### validate_schema

Read-only, writes nothing, needs no confirmation, crosses no stage. With `validate_schema_as` `"create"` or `"update"` and **exactly** the `args` that operation will be sent, it runs that operation's input checks.

- **Only if the live tool lists it**: check the tool's `operation` enum as the client shows it now. If `validate_schema` is missing, or a call is refused because `operation` doesn't accept it, skip every validation step for the rest of the conversation and go straight to the Review card. Never report that as a payload problem.
- **Passed** (the result says `validation: passed`): show the card for the same `args`, with the muted "Checked before saving" line.
- **Rejected** (each issue with its path, e.g. `args.data.slug: …`): don't show the card. Fix **mechanical** issues yourself (`identity.page_slug` ≠ `slug`, a missing `<page_slug>.view` claim, `schema_version` not `"1.0"`, your own type mistakes). A fix that changes **a value the user gave, or what they asked for** (their slug, a data source, an action, a claim, the layout) is shown and asked first. Values only the user knows are asked. Then validate again. After 3 failed rounds, stop and report the remaining issues.
- **A pass never replaces the yes.** A requested change at the card → rebuild, validate again, new card.
- **The save can still fail**: slug uniqueness, Functional Area codes (`FA_NOT_PUBLISHED`), permissions and locks are checked only when the write runs.

Example: `{ "operation": "validate_schema", "validate_schema_as": "create", "args": { "data": { … } } }`.

## The page manifest (`cfg_data`, §6.2–§6.7)

Checked on every save; a broken rule gives `400` `INVALID` with one `details` entry per problem. Publishing doesn't check again. Allowed top-level keys only: `schema_version`, `identity`, `security`, `data`, `actions`, `render`.

| Part | Rule |
|---|---|
| `schema_version` | Required, the string `"1.0"` |
| `identity` | Required object: `page_slug` (matches `^[a-z][a-z0-9_-]{0,127}$`, equals `slug`), `name`, `description` (not missing, `null` or `""`; send strings). Extra keys kept, unchecked |
| `security.required_claims` | Required array of claims `<object>.<action>` matching `^[a-z0-9][a-z0-9_-]*\.[a-z0-9][a-z0-9_-]*$`; must include `<page_slug>.view` exactly (hyphens kept: `apg-order-intake.view`); never the generic `page.view`. **Claim verbs (§6.4):** use the platform's verbs (`view`, `list`, `create`, `edit`, `delete`, `execute`, `publish`, `manage`): `edit`, not `change`; `execute`, not `run`. Old verbs still save, but normally match no grant at resolve, so the page is denied (`PAGE_ACCESS_DENIED`). Only `edit` implies `view` |
| `data` | Required array (may be `[]`). Each entry has only `source_type` (`domain`, `view`, `file_set`) and its target: `domain` for a domain, `source_slug` for a view or file set (the other key absent, `null` or `""`). No duplicates. Not checked against existing items until resolve |
| `actions` | Required array (may be `[]`). Each entry has exactly `action_key` (unique), `action_type` (`pe_action`, `workflow`, `prompt`, `script`, `record_insert`, `record_update`, `record_delete`, `file_upload`, `file_download`, `route`), `slug` (the target), `required_claim` (only the claim pattern is checked, so the generic `page.view` is accepted here; the `page.view` ban applies to `security.required_claims` only, §6.4; still use a specific claim such as `<domain>.<action>`, with the platform's verbs: `edit`, not `change`; `execute`, not `run`. Old verbs still save, but normally match no grant at resolve, so the action stays not enabled, §6.6). Never `placement`, `disabled_reason`, `api_endpoint`, `execute`, `enabled`, `domain` |
| `render` | Optional object with only `page_kind` (`form`, `table`, `table_form`), `form_binding`, `table`, `query_mode_enabled` |
| `render.form_binding` | Required object, `type` `standalone` or `pe_selection`. For `form` and `table_form`: `standalone` needs `form_slug`, `pe_selection` needs `process_slug` (slug pattern; the other key absent) |
| `render.table` | Required for `table` and `table_form`, absent for `form`: `data_source` (as a `data` entry), `record_id_property` (not empty), optional `add` / `edit` `{ enabled, form_slug }`. On a `standalone` binding an enabled `add` / `edit` needs its `form_slug`; `enabled` must be a JSON boolean (else `22P02`) |
| `render.query_mode_enabled` | Boolean or `null`; checked only on a `form` page with a `standalone` binding |

## Form App pages (F1–F10, Portal rules)

- **F1 When.** A page is a Form App page when the user says it is for a Form app, or the app it goes into has `cfgData.app_type` `form` (read with `config-item_app` `get_by_slug` whenever the user names the app), or its slug starts with `apg-form-app-`. If unclear, ask once. Other pages follow the platform rules only.
- **F2 Slug.** `apg-form-app-<suffix>`; the user chooses only the suffix. Suggest it from the page name: trim, lower-case, each run of characters outside `a-z0-9` becomes one `-`, strip leading/trailing `-` (`Order Intake` → `apg-form-app-order-intake`). The suffix is never empty and the whole slug matches `^[a-z][a-z0-9_-]{0,127}$` (§6.1).
- **F3 Existing page without the prefix.** Its slug can't change (§6.1). Offer a new prefixed page with the same manifest rebuilt by F5, then the app update (F8) listing the new page instead of the old one. Never change, disable or delete the old page unasked.
- **F4 Layout required.** Always send `render` (the platform treats it as optional, §6.2). Agree the kind: one form (`form`), a record list (`table`), or a record list with Add/Edit forms (`table_form`); for `form` and `table_form`, a binding to a form (`standalone`) or a process (`pe_selection`).
- **F5 Fields, filled the way the editor fills them:**

| `cfg_data` field | Value |
|---|---|
| `identity.description` | The user's description; otherwise the page name |
| `data[]` | `table` / `table_form`: one entry, the table's data source. `form`: `[]` |
| `actions[]` | Only on a `table_form` page whose table source is a `domain`: Add on → `{ "action_key": "add_<domain>", "action_type": "record_insert", "slug": "<domain>", "required_claim": "<domain>.create" }`; Edit on → `{ "action_key": "edit_<domain>", "action_type": "record_update", "slug": "<domain>", "required_claim": "<domain>.update" }`. Otherwise `[]` |
| `security.required_claims` | `<page_slug>.view`, then each action's `required_claim`, each once |
| `render.page_kind` | The agreed kind |
| `render.form_binding` | `pe_selection` → `{ "type": "pe_selection", "process_slug": … }`. `standalone` on `form` → `{ "type": "standalone", "form_slug": <the form> }`; on `table_form` → `form_slug` = the Edit form, or the Add form when Edit is off. `table` → `{ "type": "standalone" }` |
| `render.table` (`table`, `table_form`) | `data_source` as in `data[]`; `record_id_property` the user's value, else `"id"`; `add` and `edit` each `{ "enabled": <JSON boolean> }` plus `form_slug` when set. A `table` page sends both `enabled: false` |
| `table_form` + `standalone` | At least one of Add and Edit is on, and each one that is on names its form (editor rule; the platform only asks for the `form_slug`) |
| `render.query_mode_enabled` | Only on a `form` page with a `standalone` binding, a JSON boolean (default `false`); never on other pages |
| `render.table.data_source.inherited` | Left out |

- **F5 caveat, the Edit claim (§14 item 16).** `<domain>.update` is the Portal editor's spelling, and the skill keeps it so the page matches what the editor builds. But `update` isn't a platform verb (§6.4), so the Edit action resolves as not enabled unless the user holds `<domain>.update` itself or a wildcard grant that covers it. Whenever you build a page with an Edit action, tell the user this in one plain line, before the Review card. Whether it should be `<domain>.edit` is an open question for the platform team; don't change the rule unasked.

- **F6 Skill check before `validate_schema`**, on every Form App `create` and `update`: the prefix and a non-empty suffix, `render` present, and the F5 fields in step with the layout. Fix F5 mismatches yourself; a change to a value the user gave (suffix, kind, form, process, data source) is asked first.
- **F7 Review card**: the Form App page row and the muted line (see Review card).
- **F8 Hand-off to the app.** After a Form App `create`, and after an `update` that changes `required_claims`, actions or the name, offer the app update through the `manage-app` skill (it adds or refreshes the page's `pages[]` entry, the app's `security.claims` and its permission codes). Separate call, own card, never chained. Why: a page the app does not list is not shown in the Form App editor and is not published with the app. If the page belongs to a new Form app that doesn't exist yet, return to `manage-app`'s Create a Form app workflow instead.
- **F9 Publishing.** For a Form App page, recommend publishing the app (`manage-app`, `config-item_app` `publish`): it publishes every page the app lists, all or nothing. `publish` / `publish_in_app` stay available for one page on its own.
- **F10 Reads.** A page with the prefix: say it is a Form App page. A page of a Form app without the prefix: say the Portal opens it in the general page editor and the Form App editor won't save it, and offer F3.

Example `create` args, a `table_form` page on a domain with Add and Edit on (F5):
```json
{ "data": { "slug": "apg-form-app-order-intake", "item_type": "app_page", "name": "Order intake", "area": ["sales"],
  "cfg_data": {
    "schema_version": "1.0",
    "identity": { "page_slug": "apg-form-app-order-intake", "name": "Order intake", "description": "Capture and review incoming sales orders." },
    "security": { "required_claims": ["apg-form-app-order-intake.view", "sales_orders.create", "sales_orders.update"] },
    "data": [ { "source_type": "domain", "domain": "sales_orders" } ],
    "actions": [
      { "action_key": "add_sales_orders", "action_type": "record_insert", "slug": "sales_orders", "required_claim": "sales_orders.create" },
      { "action_key": "edit_sales_orders", "action_type": "record_update", "slug": "sales_orders", "required_claim": "sales_orders.update" } ],
    "render": {
      "page_kind": "table_form",
      "form_binding": { "type": "standalone", "form_slug": "frm-order-intake" },
      "table": { "data_source": { "source_type": "domain", "domain": "sales_orders" }, "record_id_property": "id",
        "add": { "enabled": true, "form_slug": "frm-order-intake" },
        "edit": { "enabled": true, "form_slug": "frm-order-intake" } } } } } }
```

## Shared mechanics

- **Envelope (§4):** success `{data, meta, status, error: false, message?}`; errors `{data: null, meta, status, error: true, message, details?, error_code?}`. Branch on `error_code`, show `message` to the user, don't parse it. Ignore `meta` keys not named here. `resolve` uses its own result object (above).
- **Mixed case styles, kept as the platform spells them:** reads return camelCase (`cfgData`, `fullPath`, `aclRequired`, `itemType`); saves send and return snake_case (`cfg_data`, `full_path`, `acl_required`, `item_type`). Read `cfgData`, send it back as `cfg_data`. `filter` / `list` query keys are camelCase (`itemType`, `pageSize`, `slugContains`).
- **`sortModel` / `filterModel`:** the REST layer takes them as JSON strings (§5.3); the tool takes an array / object and encodes it. A value that doesn't match the shape is ignored as a whole.
- **Filter operators (§5.4):** `contains`, `doesNotContain`, `startsWith`, `endsWith`; `equals`, `is`, `=`; `doesNotEqual`, `not`, `!=`; `>`, `>=`, `<`, `<=`; `after`, `onOrAfter`, `before`, `onOrBefore`; `isEmpty`, `isNotEmpty`; `isAnyOf` (non-empty array). Fields: the read-row fields of §6.8.

**Error codes (§11.1) → next action**

| `error_code` | HTTP | Meaning → next action |
|---|---|---|
| (none) | 400 | Request shape (§4.5): `details[]` `{field, message, code}` → fix the named field |
| `INVALID` | 400 | `cfg_data` rules broken; `details[]` `{path, code, detail, severity, remediation, current?, proposed?}` → fix every path, validate again, new card |
| `22P02` | 400 | `render.table.add.enabled` / `edit.enabled` not a boolean → send `true` / `false` |
| `22023` | 400 | `FA_NOT_PUBLISHED` (use published Functional Area codes, no `fa-`), slug used by another item type, slug changed on update, item type conflict, `acl_required: true` on create → read `message`, fix, ask |
| `23505` | 409 | Slug already used by another app page (update that page by its id instead), or used by a deleted item, or the id of a deleted page → choose a slug no config item has used |
| `23502` | 409 | `name` / `full_path` blanked or `enabled: null` on update → leave the field out or send a value |
| `42501` / `ACCESS_DENIED` | 403 | Missing right (platform-wide for saves and publish) → tell the user which permission is needed |
| `NOT_FOUND` | 404 | No live page with this slug / id, or not viewable |
| `CFG_ITEM_LOCKED` | 409 | Locked by promotion → change it in the source environment and promote again, or override the lock |
| `PAGE_NOT_FOUND` | 500 publish / 404 resolve | Check the slug; create or publish the page first |

**`INVALID` sub-codes (§11.2):** `REQUIRED`, `VALUE`, `INVALID` (unknown top-level key), `PAGE_SLUG_MISMATCH` (fix this first: the view-claim check uses `identity.page_slug`), `INVALID_REQUIRED_CLAIM` (a claim off the pattern, or `page.view` in `security.required_claims`), `PAGE_VIEW_CLAIM_REQUIRED` (add the `proposed` claim), `INVALID_DATA_SOURCE_SHAPE`, `DUPLICATE_DATA_SOURCE`, `INVALID_ACTION_SHAPE`, `DUPLICATE_ACTION_KEY`, `INVALID_RENDER_SHAPE`, `RENDER_BINDING_TARGET_REQUIRED`, `RENDER_TABLE_REQUIRED`.

## Workflows

### Find and read a page
1. Slug known → `get_by_slug`. Id known → `get`. Otherwise `list` with `search` (or `slugContains`) and the filter item `{"field": "isDeleted", "operator": "is", "value": false}`; ask the user to pick when several match.
2. Report in plain words: name, `slug`, `version`, on/off, Functional Areas, claims, data sources, actions, layout, and what the caller may do (`access`). Apply F10.

### List or search pages
`list` for search, sorting and totals (`pagination.total_records`); `filter` for exact column matches (no order, no total). Leave out legacy deleted rows (`isDeleted` `false`).

### Create a page
1. Gather: slug, name, description, data sources, actions and their claims, layout, Functional Area codes. Decide F1 (read the app with `config-item_app` `get_by_slug` when the user names it). Form App page → F2 slug and F4 layout. Ask for every unknown value now, not at the card.
2. Build `args.data`: `item_type` `app_page`; `identity.page_slug` = `slug`; `required_claims` with `<slug>.view` plus only the claims the user wants for opening the page (action claims stay on their actions, except on Form App pages, F5); every claim with the platform's verbs (`edit`, not `change`; `execute`, not `run`). Form App page → F5; with an Edit action, tell the user the F5 caveat.
3. Form App page → F6 check.
4. Validate, only if the live tool lists `validate_schema` (otherwise go to step 5): `validate_schema` with `validate_schema_as: "create"` and the exact `create` args. Rejected → fix mechanical issues yourself; a fix that changes a value the user gave or what they asked for: show it and ask first; values you can't know: ask. Validate again; after 3 rounds, stop and report. Passed → step 5.
5. ⚠️ Preview the same payload → Review card (render, then wait). The user requests a change → back to step 2.
6. Call `create` with exactly that payload. On error: report, propose a fix, back to step 4. Never retry unasked.
7. Report the saved `id`, `slug`, `version` 1, and that it is **not published**. Offer: "Publish the page" (separate workflow). Form App page → also offer F8 (its own card, never chained).

### Update a page
1. Read the page (`get_by_slug` or `get`). Take `id`, `slug` and `cfgData` from that read; never guess an id (an unknown id creates a page).
2. Change only what the user asked in the full `cfg_data`. Keep `render` unless asked (dropping it deletes the layout). Keep `<slug>.view` in `required_claims`. Adding or changing an action → put its claim in the action's `required_claim`, which alone decides whether the action is enabled (§6.6). On a page that isn't a Form App page, don't also add it to `security.required_claims` unless the user wants the whole page closed to people without it: every claim there is needed to open the page (§6.4). Form App pages follow F5. Form App page → rebuild the F5 fields when the layout changes, then F6.
3. Build `args`: `{ "id": …, "data": { "slug": <current>, "item_type": "app_page", "cfg_data": <complete>, …only the changed optional fields } }`.
4. Validate, only if the live tool lists `validate_schema` (otherwise go to step 5): `validate_schema` with `validate_schema_as: "update"` and the exact `update` args. Rejected → fix mechanical issues yourself; ask before changing a value the user gave; after 3 rounds, stop and report. Passed → step 5.
5. ⚠️ Preview with each changed row as "was → now" → Review card (render, then wait). A requested change → back to step 2.
6. Call `update` with exactly that payload. On error: report, propose a fix, back to step 4. Never retry unasked.
7. Report the new `version`; the published copy is unchanged. Offer "Publish the page". Form App page whose claims, actions or name changed → offer F8.

### Delete a page permanently
1. Read the page by slug (`get_by_slug`); confirm with the user it is the right one (name, `slug`, `id`, `version`).
2. ⚠️⚠️ Review card with the button "Delete permanently ↗" and the warning: no undo; the published copy is removed and the page stops working in apps at once; this id and slug can never be used again, not even for a new page (render, then wait).
3. On an explicit yes, call `delete` with `{ "id": … }` only, plus `confirm_irreversible: true`. Report the returned `slug` and `version`. Never retry unasked.

### Publish a page
1. Form App page → F9 first: recommend publishing the app with the `manage-app` skill. Continue only if the user wants this page alone.
2. Read the page (`get_by_slug`) for the current draft `version` and contents.
3. ⚠️ Review card showing the saved draft that will go live, and that it replaces the current published copy (render, then wait).
4. On a yes, call `publish` with `page_slug` (or `publish_in_app` with `app_slug` and `page_slug` when working from an app). One call.
5. Verify: the result's `page_slug` and `version` must equal the draft just read. Report `pub_id` and `version`. Offer `resolve` to check what a user sees (needs a published app).

### Check what a user sees (resolve)
`resolve` with `app_slug` and `page_slug` → explain `claims`, `data_access` and enabled `actions` in plain words; on error use the resolve table above. Remind: resolve shows the published copy, not the draft.

## User phrasing → call

| User says | Call |
|---|---|
| "show me the order intake page" | `get_by_slug` `{slug}` |
| "find pages about orders", "how many pages do we have" | `list` `{search: "order"}` → `pagination.total_records` |
| "pages that are off" | `filter` `{itemType: "app_page", enabled: false, isDeleted: false}` |
| "make a new page", "add a page to my form app" | Create a page (F1, F2, F4, F5) |
| "make this a Form App page" | F3: new prefixed page, then F8 |
| "why doesn't my page open in the Form App editor" | Read, then F10 / F3 |
| "add a cancel button", "change the claims", "turn off adding from the table" | Update a page |
| "put it in the sales area" | Update with `area: ["sales"]` (code, not `fa-sales`) |
| "is this valid?", "check this before saving" | `validate_schema` with `validate_schema_as` `"create"` or `"update"` |
| "go live", "publish the page" | Publish a page (`publish` / `publish_in_app`; F9 for Form App pages) |
| "what can this user do on the page", "why Access denied" | `resolve` `{app_slug, page_slug}` |
| "delete / remove this page" | Delete a page permanently (⚠️⚠️) |
| "disable the page" | Explain `enabled: false` is kept but publish and resolve ignore it; ask what they want |

## Pitfalls

- `delete` is permanent: the slug and id are burned for good. There is no soft delete and no undo.
- `area` takes codes (`sales`), not Functional Area slugs (`fa-sales`). A code that isn't a published, active Functional Area fails the save with `FA_NOT_PUBLISHED`, and stored codes are checked again on every save.
- `update` replaces `cfg_data` whole: read first, send everything back. Dropping `render` deletes the layout and makes a Form App page unusable in the Form App editor.
- `update` with an unknown id creates a page; take the id from a read.
- The view claim is `<page_slug>.view` spelled exactly, hyphens included; `page.view` is refused in `security.required_claims` (§6.4). An action's `required_claim` is checked only against the claim pattern, so `page.view` passes there, but give actions a specific claim such as `<domain>.<action>`.
- Claim verbs (§6.4, §6.6): use `edit`, not `change`; `execute`, not `run`. Old verbs still save, but claims are matched as written at resolve, with no translation, so the page is denied (`PAGE_ACCESS_DENIED`) or the action stays disabled. Only `edit` implies `view`. When reading or updating a page whose claims use `change` or `run`, point this out and offer the fix.
- A Form App Edit action carries `<domain>.update` (Portal spelling, F5 caveat, §14 item 16): it resolves as not enabled unless the user holds that exact claim or a covering wildcard.
- The `apg-form-app-` prefix is a Portal rule the platform doesn't check; an unprefixed page opens in the general page editor (F2, F10).
- Data sources, forms and processes aren't checked on save or publish; a domain that isn't published fails only at resolve (`DATA_SOURCE_UNRESOLVED`).
- Publish ignores `enabled` and the `app_slug` of `publish_in_app`; publish reports a missing page as `500` `PAGE_NOT_FOUND` (branch on `error_code`).
- `filter` / `list` can return legacy rows with `isDeleted: true`; exclude them.
- No version check on update: the last save wins.

## Not documented

- No output schema or annotations in the tool listing: result shapes come from the API reference above, and side effects are classified from it (reads read-only; `create`, `update`, `publish`, `publish_in_app` mutating; `delete` irreversible).
- The exact text of a `validate_schema` result beyond "passed" or a list of issues: read it before acting.
- Whether the published copy can be read directly: only `resolve` reads it, and only inside a published app.
