---
name: manage-app-page
description: Find, read, list, create, update, permanently delete, publish and resolve Pivotly app pages (the manifest of one app page, item_type app_page) through the MCP tool config-item_app-page, checking every save with validate_schema first and asking for a yes on the exact payload before any write. Also builds Form App pages the way the Portal's Form App editor does (slug prefix apg-form-app-, a form, table or table-with-forms layout). Use it whenever someone talks about a page of a Pivotly app, even without naming Pivotly, e.g. add a page to my form app, make an orders page with a table and an edit form, which permissions does this page need, put the page in the sales functional area, publish the order intake page, delete that page for good, what does this user see on the page, why won't my page open in the Form App editor, why did saving my page fail, PAGE_VIEW_CLAIM_REQUIRED, FA_NOT_PUBLISHED, DATA_SOURCE_UNRESOLVED.
category: core
---

```skill
category: core
```

# Manage Pivotly app pages

Citations: `§n` is a section of the internal App page REST reference (`app_page`, revision 2026-12-11-r2), which does **not** ship with this skill; everything needed is written here. `F1`…`F12` are this skill's own policies (Portal Form App editor rules and authoring choices, not platform rules); `S1` is a shared policy. `app.md §n` cites the internal App reference, also not shipped.

## Safety / confirmation policy

- **Never write without an explicit yes on the exact payload.** Every write (`create`, `update`, `delete`, `publish`, `publish_in_app`) shows the Review card first and waits. One yes covers one call with exactly the card's payload, never a chain. If the user asks for a change, rebuild, validate again and show a new card.
- **Every ⚠️ step renders the Review card with `show_widget`; Markdown only when that tool is unavailable or the call fails.**
- **One stage, one gate; never advance a stage unasked.** Saving (`create` / `update`) never publishes (§8.5, §8.6). "Create and publish the page" is two gates: create, report the saved result, then offer publishing with its own card showing the saved draft. Publishing a page does not update any app, and an app update (F8) is a separate call through the `manage-app` skill.
- **Permanent delete gets its own confirmation (⚠️⚠️).** `delete` removes the page, its published copy and its access grants for good, and its slug can never be used again (§8.7). It always gets its own card with a "Delete permanently" button, never combined with another write.
- **Irreversible calls: `confirm_irreversible`.** The server refuses `delete` unless `confirm_irreversible: true` sits next to `operation` (top level, beside `operation`, not inside `args`). Put the flag only on the one `delete` call the user approved on its card; leave it out of every other call (the tool refuses it where it does not apply). A refusal that names `confirm_irreversible` means nothing was sent: nothing was deleted.
- **Validate before the card** (only if the live tool lists `validate_schema`): every `create` and `update` payload goes through `validate_schema` first (see that section).
- **Form App pages (F2, F4, F6):** a Form App page always gets the `apg-form-app-` slug prefix and a `render` layout, checked by the skill before `validate_schema`. These are Portal rules; the platform checks neither (§6.1, §6.7).
- **Unknown values are asked before the card**, never shown as placeholders in it.
- **Never retry a failed write automatically.** Report the error, propose a fix, and go back through validation and a new card.

## Review card

Every ⚠️ step shows this card and waits for the reply. Never call the tool before it.

**Render procedure (required, in this order):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]` and platform `desktop` unless the client is mobile (silently).
3. Call `show_widget` with the HTML card below and a specific `title` such as `review_create_app_page_apg_order_intake`.
4. End the turn. Don't restate the card in prose (one short line at most). Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback. Never put `<details>` or HTML in the fallback.

**Visible summary for an app page** ("Setting" | "Value"): Slug, Name, **Form App page** (F7, only for Form App pages: `Yes · app <app_slug>`, or `Yes` when no app is known yet), Layout, Who may open it (`required_claims`), Data sources, Actions, Functional Areas. For a Form App page add the muted line "Built the way the Portal's Form App editor builds pages, so it opens there." (F7). Publish card: page slug, the draft `version` being published, and what becomes visible to resolve (name, claims, data, actions, render; §9). Delete card: name, slug, id, `version`, and the warning line.

**Plain words** (visible summary and All settings only; Markdown preview and JSON keep exact names)
| Source value | Say |
|---|---|
| `render.page_kind` `form` | One form |
| `render.page_kind` `table` | Record list |
| `render.page_kind` `table_form` | Record list with Add/Edit forms |
| `form_binding.type` `standalone` | Shows the form `<form_slug>` |
| `form_binding.type` `pe_selection` | A stage of process `<process_slug>` picks the form |
| `table.add` / `table.edit` `enabled: true` | Add on / Edit on |
| `query_mode_enabled: true` | Query mode on |
| `required_claims` | Who may open it (users must hold every claim) |
| `data[]` entry | Data source · `<source_type>` `<domain or source_slug>` |
| `actions[]` entry | Action `<action_key>` · `<action_type>` · needs `<required_claim>` |
| `area` | Functional Areas |
| `acl_required: true` | Restricted (only roles granted on the page) |
| `enabled: false` | Disabled (stored only; publish and resolve ignore it, §6.1) |
| no `render` | No Form App layout |

Other values (`action_type`, `source_type`) are shown as the doc spells them.

**Icon per object type** (Tabler outline, never `-filled`): app page → `ti-layout`; delete → `ti-trash`; publish → `ti-upload`.

**Summary column headers:** "Setting" | "Value".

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
      <p style="margin:0;font-weight:500">{Target display name}</p>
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
    <button onclick="sendPrompt('Yes, {operation} {target}')">{Verb} {object type} ↗</button>
    <button onclick="sendPrompt('I want to change something in {target}')">Request changes ↗</button>
  </div>
</div>
<details class="rc-panel"><summary>All settings</summary>
  {repeat per group, e.g. Identity, Access, Data sources, Actions, Layout:}
  <p class="rc-group">{Group}</p>
  <div class="rc-kv"><span class="k">{Label}</span><span>{plain value, or <code>exact_id</code>}</span>{…one label/value pair per setting}</div>
</details>
<details class="rc-panel"><summary>Markdown preview</summary>
  {one table per list in the payload (data, actions, required_claims):}
  <table class="rc-md"><thead><tr><th>{exact key}</th>{…}</tr></thead><tbody><tr><td><code>{exact value}</code></td>{… "—" when unset}</tr></tbody></table>
  {then the remaining scalar keys:}
  <table class="rc-md"><thead><tr><th>app_page key</th><th>value</th></tr></thead><tbody><tr><td><code>{exact.key.path}</code></td><td><code>{exact value}</code></td></tr></tbody></table>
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
Example visible part: `ti-layout` · "Order intake" · "New app page · Queue of new orders"; rows Slug → `apg-form-app-order-intake`, Form App page → "Yes · app app-order-desk", Layout → "Record list with Add/Edit forms", Who may open it → 3 claims; muted line F7; buttons "Create app page ↗" and "Request changes ↗". Delete: button "Delete permanently ↗", warning "Permanent: the page, its published copy and its access grants are removed; the slug can never be used again."

**Markdown fallback (only when the render procedure can't run):**
> **{Target display name}**
> {What happens} · {description}
>
> | Setting | Value |
> |---|---|
> | {Setting label} | **{Plain value}** |
>
> {notable settings, joined with ·} · {warning, if any}
>
> Reply **yes** to {verb} {object type}, or **show settings** / **show markdown** / **show JSON** to see more.

On request: settings as a two-column Markdown table (Setting | Value), markdown as rendered Markdown tables with exact names in backticks, JSON in a fenced ` ```json ` block.

## Mental model

- An **app page** is a config item of type `app_page` whose `cfg_data` is the manifest of one app page: `identity` (page slug, name, description), `security.required_claims` (claims a user must hold to open it, always including `<page_slug>.view`), `data` (page data sources), `actions` (page actions with the claim each needs) and an optional `render` (the Form App layout) (§1).
- **Lifecycle:** author the draft (`create` / `update`, checked against §6 on every save) → **publish** (copies the draft into the page's single published record, replacing any earlier one; §9) → **resolve** (reads only the published record, for the calling user; §10.1). Saving never publishes; there is no unpublish (delete removes the published record; §9).
- **Identity:** `slug` (equal to `cfg_data.identity.page_slug`, immutable) and `id` (UUID, needed by `get`, `update`, `delete`). Publish and resolve go by slug.
- The manifest drives the user interface; it is not a security boundary: every runtime API the page calls checks permissions again (§1).
- **Form App pages (F1, F2, F4):** the Portal opens an app page in its Form App page editor only when the slug starts with `apg-form-app-`, and that editor refuses to save a page without the prefix or without a `render` layout. The platform checks neither (§6.1 enforces no prefix; §6.7 makes `render` optional), so the skill does. Other pages follow the doc's rules only.

## Prerequisites

- The Pivotly MCP server is connected and lists `config-item_app-page`. The tenant comes from the MCP request's `x-tenant-id` header; request headers are not tool inputs, and the tool sends no `x-app-slug` or `x-run-identity-token`, so reads, lists and delete count only platform roles (§3.3).
- Permissions (§3.3): `app_page.view`, `app_page.create`, `app_page.edit`, `app_page.publish`, `app_page.delete` (or `app_page.*`); a page's own access settings and restricted Functional Areas can override them. Changing `acl_required` or a restricted area needs ACL manage rights (§8.6).
- Functional Area codes in `area` must be codes of published, active Functional Areas (§6.1); ask the user for them.
- Resolve needs a **published** app and a **published** page (§10.1).
- Never send a token, a header or a base URL through the tool.

## Tool `config-item_app-page`

Input: `{ operation, validate_schema_as?, args, confirm_irreversible? }`. Only `operation` is required at the top level. `args` holds the operation's API-level fields (omitted = `{}`); unknown keys are refused (`additionalProperties: false`). Output: the raw API response (no `outputSchema`; shapes below come from the doc). Annotations: destructive, not idempotent.

| Top-level property | Type | Notes |
|---|---|---|
| `operation` | string, required | `filter` \| `get_by_slug` \| `get` \| `list` \| `create` \| `update` \| `delete` \| `publish_in_app` \| `publish` \| `resolve` \| `validate_schema` |
| `validate_schema_as` | `create` \| `update` | only with `validate_schema`, required there |
| `args` | object | per operation, below |
| `confirm_irreversible` | boolean | `delete` only, must be `true`; refused on every other operation |

### filter — list by exact column match (§8.1) · read

| `args` key | Type | Req | Notes |
|---|---|---|---|
| `itemType` | `"app_page"` (const) | ! | |
| `id`, `createdBy`, `modifiedBy`, `parentItemId` | string | | exact match; must be a UUID (anything else fails with 500 `Failed to fetch config items by columns`) |
| `slug`, `name`, `description`, `fullPath` | string | | exact, case-sensitive |
| `version`, `depth` | integer | | exact |
| `enabled`, `isDeleted` | boolean | | `isDeleted: true` returns `[]` (only live pages are listed) |
| `page` | integer | | **F12:** send `page` 1 or more on `filter`, or leave it out for the first page (default `1`, §8.1); `list` pages start at 0 (§5.2). The published schema allows 0 because `filter` and `list` share one `page` field, and the tool itself refuses a `filter` `page` below 1 before sending, so the call never reaches the API. |
| `limit` | integer 0–100 | | default `25`; `0` returns no rows (§5.1) |
| `include_locked` | boolean or listed word | | adds locked rows (§5.4) |

Output: `data` = array of read rows (§6.10, camelCase keys), no `pagination`, no sort order; rows skipped as `(page − 1) × limit`. Pages the caller may not view are left out silently, never a 403. Example: `{ "operation": "filter", "args": { "itemType": "app_page", "enabled": true, "limit": 50 } }`.

### get_by_slug — read one page by slug (§8.2) · read

`args.slug` (string, 1–100, required). Output `data`: read row plus `published_area` (always `null`) and `access` `{ acl_required, can_view, can_edit, can_execute, can_publish, can_delete, can_manage }` for the caller. Fields that feed the next call: `id` (for `update` / `delete`), `version`, `cfgData`.
Errors: 404 `NOT_FOUND` (missing, or unrestricted and not viewable) → say no such page you can see; 403 `ACCESS_DENIED` `You don't have access to this item.` (restricted; `meta.restricted_by`, `meta.can_override_access`) → name who restricts it; 404 `app_page with slug "<slug>" not found` → the slug had surrounding spaces: trim it (F11) and read again; 400 `REQUIRED` → the slug was only spaces.
Example: `{ "operation": "get_by_slug", "args": { "slug": "apg-order-intake" } }`.

### get — read one page by id (§8.3) · read

`args.id` (UUID, required). Same `data` as `get_by_slug`, no `message`. A viewable item of another type answers 404 `Config item type mismatch: expected app_page, got <item_type> not found`. A non-UUID `id` fails with 500 `Internal server error`: check the format first (§14.6).

### list — paginated list with sort and filters (§8.4, §5.2–§5.4) · read

| `args` key | Type | Notes |
|---|---|---|
| `fetchType` | `paginated` (default) \| `list` | `list` returns every row; `pagination.page` / `page_size` are `null` |
| `page` | integer ≥ 0 | zero-based, default `0` |
| `pageSize` | integer 1–100 | default `25` |
| `sortModel` | array of `{ field, sort: asc \| desc }` | the tool JSON-encodes it (the REST query takes JSON text); default `createdAt` descending |
| `filterModel` | array of `{ field, operator, value? }`, or `{ items?, logicOperator?, quickFilterValues?, quickFilterLogicOperator? }` | JSON-encoded by the tool; grammar in Shared mechanics |
| `slugContains` | string | slug contains, case-insensitive |
| `search` | string | name or slug contains, case-insensitive |
| `area` | string | tagged with this Functional Area code |
| `unclassified` | boolean or listed word | `true`: only pages with no Functional Area |
| `include_locked` | boolean or listed word | adds locked rows (§5.4) |

Output: `data` rows (read rows, plus locked rows `{ id, slug, name, item_type, area, access: { can_view: false } }` when requested) and `pagination` `{ page, page_size, total_records }`. Bad `sortModel`/`filterModel` content is ignored without an error; a value of the wrong type for its field fails with 500 `Failed to fetch config items`.
Example: `{ "operation": "list", "args": { "pageSize": 25, "sortModel": [{ "field": "name", "sort": "asc" }], "filterModel": { "items": [{ "field": "slug", "operator": "startsWith", "value": "apg-order" }] } } }`.

### create — create a draft page (§8.5) · ⚠️ writes

**Slug check before create (S1).** Once the slug is chosen, and before `validate_schema` and the create Review card, call `pivotly_check_slug` with `{ "slug": "<slug>" }`. It is a read: no card, no approval. Slugs are unique across every config item type, and a deleted item keeps its slug, so a `get_by_slug` on this type alone is not enough. `taken` → name each holder (item type, name, deleted or not), propose a free slug and check it again; no create card. `unknown` → say which types could not be checked (`not_checked`) and add that as a warning line on the card. `available` → go on. The create can still be refused as a duplicate; then follow the error table.

Side effects: stores a new draft (version 1); not visible to resolve until published; not idempotent (a repeat fails with 409). Confirm with the Review card first.

| `args.data` key | Type | Req | Notes |
|---|---|---|---|
| `slug` | string | ! | `^[a-z][a-z0-9_-]{0,127}$` (keep it ≤ 100 so it can be published and resolved, §14.15); equals `cfg_data.identity.page_slug`; send it trimmed (F11: the tool refuses a padded slug on create) |
| `item_type` | `"app_page"` | ! | |
| `cfg_data` | object | ! | complete manifest, §6.2–§6.7 (Shared mechanics) |
| `name` | string ≤ 255 | | absent or `""` → the slug |
| `description` | string ≤ 1000 or null | | absent → `null` |
| `full_path` | string ≤ 500 | | absent or `""` → the slug |
| `enabled` | boolean or null | | absent/`null` → `true` |
| `area` | string[] | | Functional Area codes; absent → `[]` |
| `acl_required` | boolean | | only `false`; `true` is refused (`ACL_MANAGE_GRANT_REQUIRED`) |
| `parent_item_id` | UUID | | stored; reads show `parentItemId: null` |
| `acl_grant`, `version` | | | ignored on create: don't send |
| `id` | | | forbidden on create (also `args.parameters.id`) |

Output (201): `data` = saved row (snake_case keys, §6.10) with `id`, `version: 1`; `meta.action: "insert"`. Report the `id` and slug.

Example (doc §8.5): `{ "operation": "create", "args": { "data": { "slug": "apg-order-intake", "item_type": "app_page", "name": "Order intake", "description": "Queue of new orders waiting for review.", "area": ["sales"], "cfg_data": { "schema_version": "1.0", "identity": { "page_slug": "apg-order-intake", "name": "Order intake", "description": "Queue of new orders waiting for review." }, "security": { "required_claims": ["apg-order-intake.view"] }, "data": [{ "source_type": "domain", "domain": "orders" }], "actions": [] } } } }`. A Form App page example is in "Form App pages".

### update — change a page (§8.6) · ⚠️ writes

Side effects: patches the draft, `version` + 1, last write wins (no version check). Saving does not change the published page. Confirm with the Review card first.

| `args` key | Type | Req | Notes |
|---|---|---|---|
| `id` | UUID | ! | the page id from a read |
| `data.slug` | string | ! | the CURRENT slug (immutable); F11: trim it; the tool trims it too and checks the trimmed slug against the pattern (§6.1, §8.6) |
| `data.item_type` | `"app_page"` | ! | immutable |
| `data.cfg_data` | object | | when sent it **replaces** the stored one whole: always send the complete object, built from the current `cfgData` |
| `data.name`, `data.full_path` | string | | trimmed; blank fails with 409 `23502` |
| `data.description` | string or null | | blank or `null` stores `null` |
| `data.enabled` | boolean | | `null` fails with 409 |
| `data.area` | string[] | | replaces the list; `[]` clears |
| `data.acl_required` | boolean | | a change needs ACL manage rights |
| `data.acl_grant` | `{ role_id?, view?, execute?, edit?, publish?, delete?, manage? }`, each `allow` \| `deny` \| `null` | | used only when this request turns `acl_required` from `false` to `true`; then `role_id` must be a live platform role and `manage` must be `allow` |
| `data.id`, `parameters.id` | UUID | | optional; must equal `args.id` |

Absent keys keep their stored values; the whole resulting record is re-checked against §6 even when `cfg_data` is not sent. **An unknown `id` creates a new page** with that id (answered 200, `meta.action: "insert"`): always read the page first and check `meta.action` after the call (§14.1).
Outputs: 200 `meta.action: "update"`, saved row; or, when the request sent `area`, `acl_required` or `acl_grant` and the caller can no longer view the page: `data` `{ id, slug, version }`, `meta.access_lost: true`, message `Saved. You no longer have access to this item.` → report it as saved but now hidden from the user.
Example (restrict, ACL-only update, §8.6): `{ "operation": "update", "args": { "id": "6a0f3c52-8d1e-4b7a-9c2f-1e5d7b3a9f40", "data": { "slug": "apg-order-intake", "item_type": "app_page", "acl_required": true, "acl_grant": { "role_id": "5d9c1b7e-3a2f-4e8d-b6c0-1f4a7e9d2c35", "view": "allow", "edit": "allow", "publish": "allow", "delete": "allow", "manage": "allow" } } } }`.

### delete — delete a page for good (§8.7) · ⚠️⚠️ irreversible

`args.id` (UUID, required) plus top-level `confirm_irreversible: true`. No body is sent (`args.data` / `args.parameters` are never sent). Removes, in one transaction, the page's published record, the access grants that target it and the page itself; resolve then answers `PAGE_NOT_FOUND`. The slug stays taken for every item type, for good. Apps that list the page are **not** changed. The path type is not checked: an id of another item type would be deleted too, so always read the id with `get` first and confirm `itemType` is `app_page` (§14.7).
Output (200): `data` `{ id, item_type, slug, version }`; `meta.cleaned` counts (read only the counts). A second call answers 404.
Example (only after the user approved this exact call on its card): `{ "operation": "delete", "args": { "id": "6a0f3c52-8d1e-4b7a-9c2f-1e5d7b3a9f40" }, "confirm_irreversible": true }`.

### publish / publish_in_app — make the draft live (§9) · ⚠️ stage crossing

- `publish`: `args.page_slug` (1–100, required).
- `publish_in_app`: `args.app_slug` (required but **not read**: any value works and need not name an app) and `args.page_slug`.

Both copy the draft into the page's single published record: `page_slug`, name (`cfg_data.identity.name`, else the item name), description, `security`, `data`, `actions`, `render` (`{}` when absent), the draft `version`. The draft is not re-checked against §6; `enabled` is ignored; no app has to list the page. Visible to resolve immediately. Repeating re-publishes the same draft.
Output (200): `data` `{ pub_id, page_slug, version }` (`version` = the draft version published), message `App page published`.
Errors: 500 `PAGE_NOT_FOUND` (no live page with this slug, or not viewable; a 5xx, not a 404: branch on `error_code`) → check the slug; 403 `ACCESS_DENIED` `app_page.publish (and the item's resource ACL publish when restricted) is required` → the user lacks publish; 403 `You don't have access to this item.` → restricted page; other five-character codes → report the platform text.
Example: `{ "operation": "publish", "args": { "page_slug": "apg-order-intake" } }`.

### resolve — what the calling user sees (§10.1) · read

`args.app_slug` and `args.page_slug` (both required, both must be **published**). Returns the platform envelope (`result`, `message`, `error_code`, `data`) with `data.page` (published copy, `visible: true`), `data.claims` (claim → held?), `data.data_access` (per source: `read`/`create`/`update`/`delete`/`purge` and attribute lists; `file_set` adds `download`/`upload`), `data.actions` (`{ action_key, enabled }`). Access needs the app's `app.access` and every required claim, in the app's context.
Errors (in the body's `error_code`): 404 `APP_NOT_FOUND` (app not published → offer publishing the app via `manage-app`); 404 `PAGE_NOT_FOUND` (page not published → offer Publish); 403 `PAGE_ACCESS_DENIED` (caller lacks `app.access` or a required claim); 500 `DATA_SOURCE_UNRESOLVED` (`data.unresolved[]` lists each source, `SOURCE_NOT_RESOLVED` = a `domain` with no published runtime record → publish that domain or fix `data`).
Caveats: a `view` source always reports `read: true` without any check; a `file_set` source reports general file permissions (§14.9).
Example: `{ "operation": "resolve", "args": { "app_slug": "app-order-desk", "page_slug": "apg-order-intake" } }`.

## validate_schema

Read-only: runs the input checks of `create` or `update` on `args` and writes nothing. No confirmation, no stage. Inputs: `operation: "validate_schema"`, `validate_schema_as: "create" | "update"`, and **exactly** the `args` that operation will be sent. Leave tool-level parameters (`confirm_irreversible`) out: `validate_schema` rejects them.
- **Only if the live tool lists it:** check the tool's `operation` enum as the client shows it now. If `validate_schema` is missing, or a call is refused because `operation` does not accept it, skip every validation step for the rest of the conversation and go straight to the Review card. Never report that as a payload problem.
- **Passed** (result text starts with `validation: passed`): show the card for the same `args`; it may carry one muted line from the result's `not_checked`, e.g. "Checked before saving · the slug's uniqueness, published Functional Areas and permissions are checked when it saves".
- **Rejected** (each issue with its path, e.g. `operation "create": args.data.slug: …`): no card. Fix mechanical issues yourself (`identity.page_slug` = `slug`, the own `<page_slug>.view` claim, `schema_version` `"1.0"`, a missing empty `data` / `actions` array, an F5 field out of step with the layout). A fix that changes a value the user gave or what they asked for (their slug or suffix, a claim, a data source, an action, the layout, a form or process) is shown in plain words and asked first; values only the user knows are asked. Then validate again. After 3 failed rounds, stop and report the remaining issues.
- A pass never replaces the user's yes. The write can still fail on stored state (slug uniqueness, published Functional Areas, ACL rights, a transport lock): keep the normal error handling and never retry unasked.

## Form App pages (F1–F10)

- **When (F1):** the user says the page is for a Form app; or the app it goes into has `cfgData.app_type` `form` (read it with `config-item_app` `get_by_slug` whenever the user names the app); or the slug starts with `apg-form-app-`. If unclear, ask once. Otherwise the doc's rules only.
- **Slug (F2, Portal rule):** `apg-form-app-<suffix>`; the user chooses only the suffix. Suggest it from the page name: trim, lower-case, every run of characters outside `a-z0-9` becomes one `-`, leading/trailing `-` removed (`Order Intake` → `apg-form-app-order-intake`). The suffix is never empty and the whole slug still matches `^[a-z][a-z0-9_-]{0,127}$` (§6.1).
- **Existing page without the prefix (F3):** the slug cannot change (§6.1). Offer a new page with a prefixed slug and the same manifest rebuilt by F5 (Create workflow), then the app update (F8) that lists the new page instead of the old one. Never disable or change the old page unasked.
- **Layout required (F4, Portal rule):** always send `render`. Agree the kind: one form (`form`), a record list (`table`) or a record list with Add/Edit forms (`table_form`); for `form` and `table_form`, a binding naming a form (`standalone`) or a process (`pe_selection`).
- **Fields (F5)**, built from the agreed layout:

| `cfg_data` field | Value |
|---|---|
| `identity.description` | the user's description, otherwise the page name |
| `data[]` | `table` / `table_form`: one entry, the table's data source. `form`: `[]` |
| `actions[]` | only on a `table_form` page whose table source is a `domain`: Add on → `{ "action_key": "add_<domain>", "action_type": "record_insert", "slug": "<domain>", "required_claim": "<domain>.create" }`; Edit on → `{ "action_key": "edit_<domain>", "action_type": "record_update", "slug": "<domain>", "required_claim": "<domain>.update" }`. Otherwise `[]` |
| `security.required_claims` | `<page_slug>.view`, then each action's `required_claim`, each once |
| `render.page_kind` | the agreed kind |
| `render.form_binding` | `pe_selection` → `{ "type": "pe_selection", "process_slug": … }`. `standalone` on a `form` page → `{ "type": "standalone", "form_slug": <the form> }`; on a `table_form` page → `form_slug` = the Edit form, or the Add form when Edit is off. `table` page → `{ "type": "standalone" }` |
| `render.table` (`table`, `table_form`) | `data_source` as in `data[]`; `record_id_property` the user's value, otherwise `"id"`; `add` and `edit` each `{ "enabled": <JSON boolean> }`, plus `form_slug` when one is set. A `table` page sends both `enabled: false` |
| `table_form` + `standalone` | at least one of Add and Edit is on (a Portal editor rule; §6.7 makes both optional). Each one that is on names its form (§6.7: else `RENDER_TABLE_REQUIRED`) |
| `render.query_mode_enabled` | only on a `form` page with a `standalone` binding, always a JSON boolean (default `false`); never sent on other pages |
| `render.table.data_source.inherited` | left out (an editor-only key; the platform stores extra keys there unchecked, §6.7) |

- **Skill-side check (F6):** before `validate_schema` on every Form App page `create` and `update`, check the prefix and a non-empty suffix, `render` present, and the F5 fields matching the layout. `validate_schema` does not know these rules. Fix F5 mismatches yourself; a change to a value the user gave (suffix, kind, form, process, data source) is asked first.
- **Card (F7):** the Form App page row and the muted line (Review card).
- **Hand-off to the app (F8):** after a Form App page `create`, and after an `update` that changes its `required_claims`, actions or name, offer the app update through the `manage-app` skill: it adds or refreshes the page's `pages[]` entry, the app's `security.claims` and its permission codes (`manage-app` P2, P8, P9). A separate call with its own card, never chained. Why: a page the app does not list is not shown in the Form App editor and is not published with the app (`app.md` §9.1). When the page belongs to a new Form app that does not exist yet, return to `manage-app`'s Create a Form app workflow instead (`manage-app` P10).
- **Publishing (F9):** for a Form App page, recommend publishing the app (`manage-app`, `config-item_app` `publish`): it publishes every page the app lists, all or nothing (`app.md` §9.1). `publish` / `publish_in_app` stay available for one page on its own.
- **Reads (F10):** a page with the prefix is a Form App page: say so. A page of a Form app without the prefix opens in the Portal's general page editor and the Form App editor will not save it: say so and offer F3.

Example `create` of a `table_form` page (F5, domain `orders`, Add and Edit on, form `frm-order`):
```json
{ "operation": "create", "args": { "data": {
  "slug": "apg-form-app-order-intake", "item_type": "app_page", "name": "Order intake",
  "description": "Queue of new orders waiting for review.",
  "cfg_data": {
    "schema_version": "1.0",
    "identity": { "page_slug": "apg-form-app-order-intake", "name": "Order intake", "description": "Queue of new orders waiting for review." },
    "security": { "required_claims": ["apg-form-app-order-intake.view", "orders.create", "orders.update"] },
    "data": [{ "source_type": "domain", "domain": "orders" }],
    "actions": [
      { "action_key": "add_orders", "action_type": "record_insert", "slug": "orders", "required_claim": "orders.create" },
      { "action_key": "edit_orders", "action_type": "record_update", "slug": "orders", "required_claim": "orders.update" }
    ],
    "render": {
      "page_kind": "table_form",
      "form_binding": { "type": "standalone", "form_slug": "frm-order" },
      "table": {
        "data_source": { "source_type": "domain", "domain": "orders" },
        "record_id_property": "id",
        "add": { "enabled": true, "form_slug": "frm-order" },
        "edit": { "enabled": true, "form_slug": "frm-order" }
      }
    }
  } } } }
```

## Shared mechanics

- **Key styles (as the doc spells them):** read rows use camelCase (`itemType`, `cfgData`, `fullPath`, `aclRequired`); save bodies and saved rows use snake_case (`item_type`, `cfg_data`, `full_path`, `acl_required`); `filter` args are camelCase column names (`itemType`, `fullPath`, `createdBy`); `list` args mix `pageSize`, `sortModel`, `filterModel`, `slugContains` with `include_locked`. When updating from a read, copy `cfgData` into `data.cfg_data`.
- **Envelopes (§4):** success `{ data, meta, status, error: false, message? }`; error `{ data: null, meta, status, error: true, message, details?, error_code? }`. Resolve returns the platform envelope (`result`, `error_code`, `error_message`, `error_detail`, `data`). Request-validation errors (400) have no `error_code`; `details[]` = `{ field, message, code }`.
- **`cfg_data` rules (§6.2–§6.7):** only keys `schema_version` (the string `"1.0"`), `identity`, `security`, `data`, `actions`, `render`.
  - `identity`: `page_slug` (= `slug`), `name`, `description`, each present and not `""`.
  - `security.required_claims`: each `^[a-z0-9][a-z0-9_-]*\.[a-z0-9][a-z0-9_-]*$` (`<object>.<action>`), never `page.view`, and including `<page_slug>.view`. A user must hold every listed claim.
  - `data[]`: `{ source_type: domain | view | file_set, domain }` for `domain`, `{ source_type, source_slug }` for `view` / `file_set`; no other key; no duplicate type + target.
  - `actions[]`: exactly `action_key` (unique), `action_type` (`pe_action`, `workflow`, `prompt`, `script`, `record_insert`, `record_update`, `record_delete`, `file_upload`, `file_download`, `route`), `slug` (the target; for record actions the domain name), `required_claim` (claim pattern; `page.view` allowed). `placement`, `disabled_reason`, `api_endpoint`, `execute`, `enabled`, `domain` are refused.
  - `render` (optional for the platform): keys `page_kind` (`form` | `table` | `table_form`), `form_binding` (required, also for `table`; `standalone` with `form_slug` or `pe_selection` with `process_slug`, required on `form` / `table_form`, matching the slug pattern; the other key must be absent entirely), `table` (required on `table` / `table_form`, absent otherwise: `data_source`, nonblank `record_id_property`, optional `add` / `edit` `{ enabled, form_slug }`; with `standalone`, an enabled one needs a nonblank `form_slug`), `query_mode_enabled` (boolean or `null`, checked only on `form` + `standalone`).
  - Existence of domains, views, file sets, forms, processes and action targets is not checked at save or publish; only `domain` sources are checked, at resolve (§14.8).
- **Page check failure (§6.9):** 400 `error_code` `INVALID`, `message` `Validation failed`, every failed rule in `details[]` `{ path, code, detail, severity, remediation, current?, proposed? }`. Codes: `INVALID`, `REQUIRED`, `VALUE`, `PAGE_SLUG_MISMATCH`, `INVALID_REQUIRED_CLAIM`, `PAGE_VIEW_CLAIM_REQUIRED`, `INVALID_DATA_SOURCE_SHAPE`, `DUPLICATE_DATA_SOURCE`, `INVALID_ACTION_SHAPE`, `DUPLICATE_ACTION_KEY`, `INVALID_RENDER_SHAPE`, `RENDER_BINDING_TARGET_REQUIRED`, `RENDER_TABLE_REQUIRED`. Use `proposed` where given (e.g. the missing view claim). An `enabled` in `table.add` / `table.edit` that cannot be read as a boolean fails with 400 `22P02`: always send a JSON boolean.
- **`list` filter grammar (§5.2, §5.3):** item `{ field, operator, value? }`. Operators: `contains`, `doesNotContain`, `startsWith`, `endsWith` (text, case-insensitive; `%` and `_` act as wildcards), `equals` / `is` / `=`, `doesNotEqual` / `not` / `!=`, `>` / `after`, `>=` / `onOrAfter`, `<` / `before`, `<=` / `onOrBefore`, `isEmpty`, `isNotEmpty`, `isAnyOf` (array). Fields (case-sensitive): `id`, `itemType`, `isDeleted`, `version`, `enabled`, `parentItemId`, `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`, `area`, `aclRequired`. Unknown fields are ignored. Quick filter: each value must appear in `name`, `slug`, `description` or `fullPath`.
- **Locked rows (§5.4):** with `include_locked`, restricted pages the caller may not view appear as `{ id, slug, name, item_type, area, access: { can_view: false } }`. Say they exist but are locked.
- **Write errors → next action** (§8.5, §8.6, §11):

| Error | Meaning | Next action |
|---|---|---|
| 409 `23505` `Slug "<slug>" already exists…` | another app page has the slug | S1 again, propose another slug |
| 409 `23505` `duplicate key value violates unique constraint…` | the slug belonged to an item deleted for good | choose a new slug (§14.14) |
| 400 `22023` `…already exists with item_type…` | another item type holds the slug | choose a new slug |
| 400 `22023` `Slug mismatch…` / `Item type conflict…` | update sent another slug, or the id is another type | re-read; send the current slug |
| 400 `22023` `Missing required fields…` | update with an unknown id and no `cfg_data` | the id is wrong: re-read |
| 400 `FA_NOT_PUBLISHED` | an `area` code (sent or stored) is not a published, active Functional Area | ask for a valid code; on update send `area` without the bad stored code (§14.11) |
| 400 `ACL_MANAGE_GRANT_REQUIRED` / `ACL_GRANT_INVALID` | create with `acl_required: true`, or restricting without a valid Manage grant | create unrestricted first; send `acl_grant` with a live role and `manage: "allow"` |
| 403 `ACCESS_DENIED` | missing create / edit / delete / publish, or ACL administration refused | report the message; never retry |
| 404 `NOT_FOUND` | deleted, missing or unviewable page | re-read |
| 400 `INVALID` / `22P02` | page check failed | fix by the details, validate again, new card |
| 409 `CFG_ITEM_LOCKED` | transport-locked page: `slug`, `item_type`, `name`, `description`, `cfg_data` (and delete) blocked | report the message; it must change at its source or have its lock overridden, which this tool cannot do |
| 409 `23502` | blank `name` / `full_path`, or `null` `enabled` on update | send real values |
| 500 `Internal server error` | non-UUID `id` | fix the id |

## Workflows

### Find and read a page
1. Slug known → `get_by_slug` (trim it first, F11). Else `list` with `search` / `slugContains` / `filterModel`, or `filter` with exact columns (F12 for `page`).
2. Report name, slug, id, version, claims, data sources, actions, layout, areas, and `access`. F10: say whether it is a Form App page; for a Form app's page without the prefix, say it won't save in the Form App editor and offer F3.

### Create a page
1. Gather: page name, purpose, claims, data sources, actions, areas. Decide F1 (read the app with `config-item_app` `get_by_slug` when the user names it). Choose the slug: F2 for a Form App page (suggest the suffix), otherwise ask or suggest; trim it (F11).
2. **Slug check before create (S1):** `pivotly_check_slug` `{ "slug": "<slug>" }`. `taken` → propose another and check again; `unknown` → warning line on the card.
3. Build the full `args.data`: `identity.page_slug` = `slug`; `required_claims` includes `<slug>.view`; Form App page → build by F5 and agree the layout first (F4).
4. Form App page: F6 check; fix mechanical mismatches, ask about user values.
5. Validate, only if the live tool lists `validate_schema` (otherwise go to step 6): `validate_schema` with `validate_schema_as: "create"` and the exact `create` args. Rejected → fix mechanical issues yourself; a fix that changes a value the user gave or what they asked for: show it and ask first; values you can't know: ask. Validate again; after 3 rounds, stop and report. Passed → step 6.
6. ⚠️ Preview the same payload; a requested change → back to step 3 → Review card (render, then wait).
7. Call `create` with exactly that payload. On error: report, propose a fix (write error table), back to step 3. Never retry unasked.
8. Report the saved `id`, slug, `version` 1. **STOP.** Offer, each as a separate step with its own card: Form App page → the app update via `manage-app` (F8); then publishing (Publish a page).

### Update a page
1. Read it (`get_by_slug` or `get`) for `id`, current slug and `cfgData`.
2. Apply the change to a full copy of `cfgData` (never a partial `cfg_data`: it replaces the stored one whole). Form App page: rebuild the F5 fields when the layout changes; dropping `render` deletes the layout. Trim the slug (F11).
3. Form App page: F6 check.
4. Validate, only if the live tool lists `validate_schema` (otherwise go to step 5): `validate_schema` with `validate_schema_as: "update"` and the exact `update` args (`id` + `data`). Rejected → fix mechanical issues yourself; changes to user values are asked first; validate again; after 3 rounds, stop and report. Passed → step 5.
5. ⚠️ Preview the same payload; changes requested → back to step 2 → Review card (render, then wait).
6. Call `update` with exactly that payload. Check `meta.action`: `insert` means the id was unknown and a new page was created: say so. `meta.access_lost: true` → saved, but the user can no longer see it. Never retry unasked.
7. Report the new `version` and that the published page is unchanged until published. Offer publishing; Form App page whose claims, actions or name changed → also offer the app update via `manage-app` (F8), separately.

### Restrict or unrestrict a page
Same as Update with an ACL-only `data` (`slug`, `item_type`, `acl_required`, and `acl_grant` when restricting; §8.6). Ask the user for the role id that will manage the page (this skill has no way to list roles). Report `access_lost` if returned. ⚠️ The card carries the warning line "Access to this page changes" → Review card (render, then wait).

### Make an existing page a Form App page (F3)
1. Read the old page. Its slug cannot change.
2. Run Create a page with an `apg-form-app-<suffix>` slug and the manifest rebuilt by F5.
3. STOP, then offer the app update via `manage-app` (F8) that lists the new page instead of the old one. Never disable, change or delete the old page unasked.

### Publish a page
1. Form App page → recommend publishing the app instead via `manage-app` (F9). Continue only if the user wants this page alone.
2. Read the page (`get_by_slug`) to show what is saved: draft `version`, name, claims, data, actions, layout. A page whose slug is longer than 100 characters cannot be published (§14.15).
3. ⚠️ Publish card: the saved draft and "Becomes visible to users of the page immediately" → Review card (render, then wait).
4. Call `publish` (`page_slug`), or `publish_in_app` when the user names the app (its `app_slug` is not read). On 500 `PAGE_NOT_FOUND`: check the slug and the user's view rights.
5. Verify: the result's `data.version` equals the draft version read in step 2; report `pub_id` and version. Offer `resolve` to check what a user sees (needs a published app).

### Delete a page for good
1. Read the page with `get` (or `get_by_slug`, then use its `id`) and confirm `itemType` is `app_page` (delete does not check the type).
2. ⚠️⚠️ Delete card of its own: name, slug, id, version; warning "Permanent: the page, its published copy and its access grants are removed; the slug can never be used again. Apps listing it are not changed." Button "Delete permanently ↗"; never combined with another write → Review card (render, then wait).
3. On that one approval only: `{ "operation": "delete", "args": { "id": "<id>" }, "confirm_irreversible": true }`. A refusal naming `confirm_irreversible` → nothing was deleted.
4. Report `data` (`slug`, last `version`). Offer to remove the page from apps that list it via `manage-app` (a separate write).

### Check what a user sees on a page
`resolve` with `app_slug` and `page_slug`. Explain `claims`, `data_access` and `actions[].enabled`. `PAGE_NOT_FOUND` → offer Publish a page; `APP_NOT_FOUND` → the app must be published (`manage-app`); `PAGE_ACCESS_DENIED` → name the claims the user lacks; `DATA_SOURCE_UNRESOLVED` → list `data.unresolved`.

## User phrasing → call

| User says | Call |
|---|---|
| "show me the order intake page", "what's in apg-order-intake" | `get_by_slug` `{ slug }` |
| "list app pages", "pages in the sales area", "pages named order…" | `list` (`search`, `area`, `filterModel`) |
| "pages with exactly this name", "disabled pages" | `filter` `{ itemType: "app_page", name \| enabled }` (F12 for `page`) |
| "is this page valid?", "check this before saving" | `validate_schema` `validate_schema_as: "create"` or `"update"` |
| "is the slug free?" | `pivotly_check_slug` (S1) |
| "add a page to my form app", "make an orders page with a table and an edit form" | Create a page, Form App mode (F1, F2, F4, F5) |
| "make this a Form App page" | Make an existing page a Form App page (F3) |
| "why doesn't my page open in the Form App editor?" | `get_by_slug`, then F10 (prefix, `render`), offer F3 |
| "which permissions does this page need?" | `get_by_slug` → `cfgData.security.required_claims` and actions' `required_claim` |
| "add a workflow button", "add an approve action" | Update a page (`actions[]` + its claim) |
| "put the page in the sales functional area" | Update a page (`data.area`) |
| "restrict this page to role X" | Restrict or unrestrict a page |
| "publish the order intake page", "make it live" | Publish a page (F9 first for Form App pages) |
| "delete that page for good" | Delete a page for good (`confirm_irreversible: true`) |
| "what does this user see on the page?", "why Access denied on the page?" | `resolve` `{ app_slug, page_slug }` |
| "PAGE_VIEW_CLAIM_REQUIRED" | add `<page_slug>.view` to `required_claims` |
| "FA_NOT_PUBLISHED" | fix `area` (write error table) |
| "DATA_SOURCE_UNRESOLVED" | `resolve` → `data.unresolved`; publish the domain or fix `data` |

## Pitfalls

- **Prefix not checked by the platform (F2, F10):** a page without `apg-form-app-` saves fine but opens in the Portal's general page editor, and the Form App editor won't save it.
- **Dropping `render` on an update deletes the layout** (`cfg_data` is replaced whole), making the page unusable in the Form App editor (F4, §6.7).
- **`cfg_data` is replaced whole on update:** always start from the current `cfgData`.
- **Update with an unknown id creates a page** (`meta.action: "insert"`, §14.1).
- **Delete does not check the item type** and is permanent; the slug is never freed (§14.7, §14.14).
- **Publish answers a missing page with 500 `PAGE_NOT_FOUND`**, not 404 (§14.3); `publish_in_app` ignores `app_slug`; publishing doesn't check that any app lists the page (§14.2).
- **Saving never changes the published page;** resolve reads only published records.
- **Permission context:** create, update and the publish step count platform roles only; this tool sends no `x-app-slug`, so reads, lists and delete also count platform roles only; resolve counts the app's roles (§3.3, §14.4). A right granted only through an app role may work in resolve and not here.
- **Stored area codes are re-checked on every update** (§14.11).
- **Slugs over 100 characters** can be saved but not read by slug, published or resolved (§14.15).
- **Weak checks:** whitespace-only names and "nonblank" fields pass; references (forms, processes, domains, action targets) are not checked until resolve, and only for domains (§14.8).
- **`view` sources always resolve as readable;** `file_set` shows general file rights (§14.9).
- **No concurrency check:** the last write wins (§14.10).
- **Layer differences between the doc and the tool:** `list` `sortModel` / `filterModel` are JSON text in the REST query but structured values in `args` (the tool encodes them); `filter` `version` / `depth` are numbers in the doc and integers in the tool; `filter` `limit` has no lower bound in the doc but the tool accepts 0–100; `filter` `enabled` / `isDeleted` take text forms in the doc but JSON booleans in the tool; `filter` and `list` share one `page` field (F12).
- **Not documented / gaps:** the tool publishes no `outputSchema` (shapes above are the doc's raw API responses: read the result before chaining); no way here to list role ids for `acl_grant.role_id` or Functional Area codes (ask the user); overriding a transport lock (`CFG_ITEM_LOCKED`) is not offered by this tool.
