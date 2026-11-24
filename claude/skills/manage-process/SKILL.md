---
name: manage-process
description: Find, read, list, create, update, disable and publish Pivotly processes (config items of item_type process that bind one domain to its stage attributes and stages) and read their publication history through the Pivotly MCP tool config-item_process, with a pre-publish checklist, a data.failed check after every publish (a failed publish still answers HTTP 200), the rule that disabling never takes a process offline and that a domain has one published process, and hand-offs to the rule-set, action and form skills. Use it whenever someone mentions a Pivotly process, process stages or a stage attribute, even without naming Pivotly, e.g. create a process for the orders domain, add a review stage, publish the order process, is the process live, my new action doesn't show up, why did the publish fail, turn the process off, Publish-time validation failed, DOMAIN_CONFLICT.
category: core
---

```skill
category: core
```

# Manage Pivotly processes

Section numbers (§) cite the internal Process REST API reference (revision 2026-11-06). `P1`–`P8` are this skill's own policies (rules, not platform facts). The reference is not shipped with this skill; everything needed to act is below.

## Safety / confirmation policy

- **Only the MCP tools.** Processes are read and written only through `config-item_process`. P1 and P6 also read (never write) through `config-item_domain`, `config-item_form`, `config-item_rule-set`, `config-item_action` and `config-item_functional-area`. Never call the REST API, build URLs or use curl; REST paths below are citations only. Never ask for or send tokens, keys or hosts.
- **Confirm every write (P7).** `create`, `update`, `soft_delete` and `publish` each get their own ⚠️ Review card, and the call happens only after the user approves that card. One approval covers one call, never a chain.
- **One stage, one gate; never advance a stage unasked.** Saving (`create`, `update`) and going live (`publish`) are separate stages. "Create a process" ends at the saved result: report it and *offer* publish. Even "create and publish it" said in one breath is two cards: the publish card comes after the save result is on screen, shows what was saved, and runs the P1 checklist first.
- **Saving is not publishing.** A save changes only the draft. The runtime reads the domain's **publication**, which changes only when `publish` succeeds (§9.1). Say so whenever you report a save.
- **Validate before the card (P7).** Only if the live tool lists `validate_schema`: run it on the exact `create` / `update` args before the card (see "validate_schema").
- **A failed publish is not an error result (P2).** `publish` answers HTTP 200 either way: always read `data.failed` before saying anything about the outcome.
- **Never promise to take a process offline (P4).** Nothing in this tool removes a publication.
- **Never guess ids, slugs or area codes.** Use an `id` only when a tool result in this conversation returned it, a slug only when the user stated it or a result returned it, and an `area` code only from `list_published` (P6). If a name matches several processes, or none, ask; never pick one.
- **Read before update.** `get` the id in this conversation before any `update`: an update to an unknown id **creates** a new process with that id (§8.6).
- **Resolve gaps before the card.** Ask for any missing value (slug, domain, stage attribute column, area) first; the card shows the final payload, never a placeholder.
- **Hand off, never restate (P8).** Rules and criteria, actions, forms, picklists, the domain and app pages belong to their own skills.
- **Never retry a failed write unasked.** Fix the payload, validate again, show a new card.
- Every ⚠️ step renders the Review card with `show_widget`; Markdown only when that tool is unavailable or the call fails.

## Review card

Every ⚠️ step shows this card and waits for the reply. Never call the tool before it.

**Render procedure (required, in this order):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]` (platform `desktop` unless the client is mobile), silently.
3. Call `show_widget` with the HTML card below and a specific `title` such as `review_create_order_intake`.
4. End the turn. Don't restate the card in prose (one short line at most). Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback. Never put `<details>` or HTML in the fallback.

**Plain words** (visible summary and All settings only; Markdown preview and JSON keep exact names)

| Source value | Say |
|---|---|
| `target_domain` | for domain `<target_domain>` |
| stage attribute `attribute` | column `<attribute>` (the record column that holds the stage, §6.4) |
| stage attribute `primary: true` | main stage attribute |
| stage `ordinal` | order `<n>` |
| stage `terminal: true` | final stage |
| `record_source.type` `domain_read` | records read from the domain (with `expands` joining related records) |
| `record_source.type` `data_view` | records read from data view `<slug>` |
| `record_source.parameters` | data-view parameters `<key>=<value>, …` |
| `related_domains.<alias>.role` `parent` / `child` / `peer` | related domain `<domain_slug>` as parent / child / peer |
| `settings` | settings `<key>=<value>, …` (stored, not checked, §6.6) |
| `area` | areas `<code>, …` |
| item `enabled: false` | disabled |

`expands[].select`, `related_domains.<key>.alias` and `fk_attribute` are shown as the doc's term and value.

**Icon:** process → `ti-route` (Tabler outline).

**Summary column headers:**
- `create` and `update` → "Stage attribute · stage" | "Details". One row per stage attribute (left: its `name`, else `attribute`; right: "column `<attribute>` · main · `<n>` stages"), then one row per stage in order (left: "  stage `<name>`"; right: "slug `<slug>` · order `<ordinal>` · final"). Then one row each for the record source, every related domain and the settings, when present.
- On `update`, add ` · new`, ` · changed` or ` · removed` to each row that differs from the stored draft, and list removed rows too.
- `soft_delete` and `publish` → "Setting" | "Value".

**Visible part per operation:**

| Operation | Title · subtitle | Settings line | Warning line | Proceed button |
|---|---|---|---|---|
| `create` | `name` · "New process · {description or slug}" | "For domain {target_domain} · {n} stage attributes · {n} stages{ · record source {type}}{ · areas {codes}}" | "Not published yet. The slug {slug} is permanent. A domain has one published process: if another process holds {target_domain}, publishing this one fails (P4)." | Create process ↗ |
| `update` | `name` · "Update · version {v} → {v+1}" | as create | "Replaces the whole saved cfg_data. The publication doesn't change until you publish again." Add, when `target_domain` changes: "The publication for {old domain} stays live." | Update process ↗ |
| `soft_delete` | `name` · "Disable · version {v} → {v+1}" | — | "Only disables the item. Its publication stays live, it can still be published, and nothing takes a process offline (P4)." | Disable process ↗ |
| `publish` | `name` · "Publish · saved version {v} for {target_domain}" | "Replaces the domain's current publication{ (version {p})}" | "If a late publish-time check fails, {target_domain} is left with no published process until a publish succeeds (§9.1 row 7)." | Publish process ↗ |

When `validate_schema` passed, add one muted line from its `not_checked`, e.g. "Checked before saving · area codes, slug uniqueness and publish-time rules are checked later".

`soft_delete` rows: Slug, Current version, Enabled now → after (Yes → No), Publication (stays live). `publish` rows: Slug, Saved version, Target domain, Current publication (from `list_publications`, §9.2 rule in Shared mechanics, or "none"), and one row per P1 check: Domain published, Forms published, Rule sets published (as the user confirmed), action_key unique.

**HTML card** (the `widget_code` for `show_widget`; theme colors only through CSS variables, font weights 400/500 only; one header pair, then one summary row pair per row). Keep the `<style>` block and the closing `<script>` exactly as written; fill only the `{…}` parts:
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
    <i class="ti ti-route" style="font-size:20px;margin-top:2px;color:var(--text-secondary)" aria-hidden="true"></i>
    <div>
      <p style="margin:0;font-weight:500">{Target display name}</p>
      <p style="margin:0;font-size:13px;color:var(--text-secondary)">{What happens} · {description}</p>
    </div>
  </div>
  <div style="border-top:0.5px solid var(--border);margin:14px 0 12px"></div>
  <div style="display:grid;grid-template-columns:1fr 1fr;row-gap:8px;font-size:13px">
    <span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">{Stage attribute · stage, or Setting}</span><span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">{Details, or Value}</span>
    <span style="color:var(--text-secondary)">{Row label}</span><span style="font-weight:500">{Plain details}</span>
  </div>
  <p style="font-size:13px;color:var(--text-secondary);margin:14px 0 0">{settings line}</p>
  <p style="font-size:13px;color:var(--text-warning);margin:6px 0 0">{warning, one line}</p>
  <div style="display:flex;gap:8px;margin-top:14px">
    <button onclick="sendPrompt('Yes, {operation} {target}')">{Verb} process ↗</button>
    <button onclick="sendPrompt('I want to change something in {target}')">Request changes ↗</button>
  </div>
</div>
<details class="rc-panel"><summary>All settings</summary>
  <p class="rc-group">{Group: Identity, Domain and stages, Record source, Related domains, Settings, Checklist}</p>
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
- **All settings:** every other value, nothing left out, one label | value row each, grouped: Identity (slug, name, description, full_path, parent_item_id, enabled, area, acl_required), Domain and stages (`target_domain`, each stage attribute with `name`, `attribute`, `primary`, and each stage with every key it sets), Record source (`type`, `slug`, each parameter, each expand with `fk_attribute`, `target_domain`, `alias`, `select`), Related domains (one row per alias with every key), Settings (one row per key), Checklist (publish only: each P1 result).
- **Markdown preview:** rendered tables with exact names in `<code>`: one for `stage_attributes` (`name`, `attribute`, `primary`, then any other key), one for stages (stage attribute `attribute`, `slug`, `name`, `ordinal`, `terminal`, then any other key), one for `related_domains` (alias, `domain_slug`, `fk_attribute`, `role`, `alias`), one for `record_source.expands`, one key | value table for the remaining keys. "—" for unset.
- **JSON:** the exact `{ "operation", "args" }` that will be sent. It stays folded away until the user opens it.

**Markdown fallback (only when the render procedure can't run):**
> **{Target display name}**
> {What happens} · {description}
>
> | Stage attribute · stage | Details |
> |---|---|
> | {Row label} | **{Plain details}** |
>
> {settings line} · {warning}
>
> Reply **yes** to {verb} the process, or **show settings** / **show markdown** / **show JSON** to see more.

On request: settings as a two-column Markdown table (Setting | Value), markdown as rendered Markdown tables with exact names in backticks, JSON in a fenced ` ```json ` block.

## Mental model

- A **process** is a versioned config item (`item_type` `process`) that binds **one domain** (`cfg_data.target_domain`) to the stages its records move through: `stage_attributes[]` names the record columns that hold a stage and the `stages[]` each can take; `record_source`, `related_domains` and `settings` are optional (§6).
- **A process lists no rule sets, forms or actions.** Rule sets attach by their own domain; forms, actions, picklists, data extensions and templates are reached through the rules of those rule sets (§1, §6.8).
- **Identity:** `id` (UUID, platform-generated) or `slug` (unique across every config item of every type, disabled ones included; permanent; no prefix required) (§6.1, §6.12).
- **Lifecycle:** create a **draft** (version 1) → update (version +1 on every save) → **publish** (checks the stored process and what it depends on, then freezes a **publication** for its domain) (§1, §9.1). The publication history lists every attempt, failed ones included (§9.2).
- **Publish reads drafts, the runtime reads publications** (§1, §9.1). Publish reads the saved drafts of the process, its domain's rule sets and the actions, picklists, data extensions and templates they name; forms must already be published. At run time, rules apply only from each rule set's own publication, and forms from their current publication.
- **One published process per domain.** A second process for the same domain saves, but its publish fails while the first holds the domain (§9.1 row 4).
- **Disable only disables.** `soft_delete` sets `enabled` false; the item stays readable and listed, its publication stays live, and it can still be published (§8.7). Nothing in this tool removes a publication.
- **Not in this tool (phase 2):** reading or writing records through a process (resolve, save, actions on records, validate). Say it isn't offered yet (P8, §13).

## Prerequisites

- The Pivotly MCP connection is set up and authorized. A 401 (`Missing bearer token`, `Token validation failed`, `USER_NOT_IN_IAM`, …) is a connection problem: tell the user to reconnect; don't retry with other inputs.
- Each operation needs one permission on object type `process` (§3.6), given in its tool section; `publish` also accepts `form` / `publish` and `list_publications` `form` / `view`. `validate_schema` needs none: it makes no call. A 403 with the bare body `{"error":"Authorization failed. You don't have access to perform this action."}` means that permission is missing: tell the user which permission the call needs; no retry.

## Tool: `config-item_process` (Pivotly MCP server)

Side effects: `filter`, `get_by_slug`, `get`, `list`, `list_publications` and `validate_schema` are read-only. `create`, `update` and `soft_delete` save ⚠️ (`validate_schema` for create and update, then the Review card); `publish` makes the saved process live ⚠️ (P1, then its own Review card, after the save result).

| Input | Type | Required | Notes |
|---|---|---|---|
| `operation` | string enum `filter` \| `get_by_slug` \| `get` \| `list` \| `create` \| `update` \| `soft_delete` \| `publish` \| `list_publications` \| `validate_schema` | yes | |
| `validate_schema_as` | string enum `create` \| `update` | with `validate_schema` only | Required for `validate_schema`; not allowed with any other operation. |
| `args` | object | no (omitted = `{}`) | The operation's keys below. Unknown keys are refused. |

**Result:** the raw API response (envelope in Shared mechanics). The listing has no output schema: the shapes below come from the reference. A failure comes back flagged as an error with the whole body: read `status`, `message`, `error_code` and `details`. **A failed `publish` is not flagged as an error** (P2). Input the tool refuses before the call names each problem's path (e.g. `args.data.slug`); nothing was sent. The exact wording of those refusals isn't documented: read the text.

### `filter` — exact column filters (§8.1)

| `args` key | Type | Required | Notes |
|---|---|---|---|
| `itemType` | const `"process"` | yes | |
| `id`, `parentItemId`, `createdBy`, `modifiedBy` | string (UUID) | no | Exact match; checked as a UUID before the call. |
| `slug`, `name`, `description`, `fullPath` | string | no | Exact, case-sensitive. |
| `version`, `depth` | number (whole) | no | Exact match; checked before the call. |
| `enabled`, `isDeleted` | boolean | no | JSON boolean only; text forms are refused. |
| `page` | number, integer ≥ 1 | no | **1-based**, default `1`. |
| `limit` | number, integer 0–100 | no | Default `25`; `0` returns `[]`; negative refused before the call. |

Output: `data` is a bare array of read records, no `pagination`, no defined order; disabled processes included unless `enabled: true` is sent. Errors: 500 `Failed to fetch config items by columns`. Permission: `process` / `list`.

Example: `{ "operation": "filter", "args": { "itemType": "process", "slug": "order-intake" } }`

### `get_by_slug` — read the draft by slug (§8.2)

`args.slug` (string, 1–100, exact, required). Output: one read record, `message` `Config item retrieved successfully`. Errors: 404 `process with slug "<slug>" not found` (also when another item type uses the slug); 500 `Failed to fetch config item by slug`. Permission: `process` / `view`.

### `get` — read the draft by id (§8.3)

`args.id` (UUID, required). Output: one read record. Errors: 404 `Config item not found`; 404 `Config item type mismatch: expected process, got <item type> not found`; 500 `Failed to fetch config item`. Permission: `process` / `view`.

### `list` — paginated, sorted, searchable (§8.4, §5)

| `args` key | Type | Required | Default | Notes |
|---|---|---|---|---|
| `fetchType` | `paginated` \| `list` | no | `paginated` | `list` returns every match; `pagination.page` and `page_size` come back `null`. |
| `page` | number, integer ≥ 0 | no | `0` | **0-based** here. |
| `pageSize` | number, integer 1–100 | no | `25` | |
| `slugContains` | string | no | | Case-insensitive substring of `slug`; `%` and `_` are wildcards. |
| `search` | string | no | | Case-insensitive substring of `name` or `slug`; same wildcards. |
| `sortModel` | array of `{ "field", "sort": "asc" \| "desc" }` (both required) | no | `createdAt` desc | Applied in order; structured, the tool JSON-encodes it. `field` is a read-record key (list in Shared mechanics). |
| `filterModel` | array of items, or `{ items?, logicOperator?, quickFilterValues?, quickFilterLogicOperator? }` | no | | Structured, the tool JSON-encodes it. Grammar in Shared mechanics. |

Output: `data` array of read records plus `pagination` `{ "page", "page_size", "total_records" }`. Errors: 500 `Failed to fetch config items` (also a filter value of the wrong type for its field). Permission: `process` / `list`.

Example: `{ "operation": "list", "args": { "search": "order", "sortModel": [{ "field": "name", "sort": "asc" }] } }`

### `create` ⚠️ (§8.5)

**Slug check before create (S1).** Once the slug is chosen, and before `validate_schema` and the create Review card, call `pivotly_check_slug` with `{ "slug": "<slug>" }`. It is a read: no card, no approval. Slugs are unique across every config item type, and a deleted item keeps its slug, so a `get_by_slug` on this type alone is not enough. `taken` → name each holder (item type, name, deleted or not), propose a free slug and check it again; no create card. `unknown` → say which types could not be checked (`not_checked`) and add that as a warning line on the card. `available` → go on. The create can still be refused as a duplicate; then follow the error table.

Side effect: inserts a new **draft**; it is **not published**. `validate_schema`, then the Review card. Permission: `process` / `create`.

| `args` key | Type | Required | Notes |
|---|---|---|---|
| `data.slug` | string, 1–255 | yes | Saved only if it matches `^[a-z][a-z0-9_-]{0,127}$` and doesn't start with `sys_`; unused by every config item (P5). Keep it ≤ 100 characters (Pitfalls). Permanent. |
| `data.item_type` | string | yes | Exactly `"process"`. |
| `data.cfg_data` | object | yes | `{}` is valid; every key sent must pass "cfg_data rules". |
| `data.name` | string ≤ 255 | no | Absent or `""` → the slug. |
| `data.description` | string ≤ 1000, or null | no | |
| `data.parent_item_id` | string (UUID) | no | Existence not checked. |
| `data.full_path` | string ≤ 500 | no | Absent or `""` → the slug. |
| `data.enabled` | boolean or null | no | Absent or `null` → `true`. |
| `data.area` | array of strings | no | Functional-area **codes** (P6). Absent → `[]`. |
| `data.acl_required` | boolean | no | `false` or absent only: `true` → 400 `ACL_MANAGE_GRANT_REQUIRED`. Leave it out. |
| `data.version` | integer ≥ 1 | no | Ignored (the server writes 1); don't send it. |
| `data.id`, `parameters.id` | string (UUID) | never send | Refused: `ID should not be provided for creation. Use PATCH for updates.` |

Output 201: `data` is the write record (snake_case), `meta` `{ "action": "insert", "id", "slug", "version": 1, "item_type": "process" }`, `message` `success`. Keep `meta.id`. Not idempotent: a repeat fails 409 `23505`.

Example: `{ "operation": "create", "args": { "data": { "slug": "order-intake", "item_type": "process", "name": "Order intake", "cfg_data": { "target_domain": "orders", "stage_attributes": [ { "name": "Status", "attribute": "status", "primary": true, "stages": [ { "slug": "draft", "name": "Draft", "ordinal": 1 }, { "slug": "done", "name": "Done", "ordinal": 2, "terminal": true } ] } ] } } } }`

### `update` ⚠️ (§8.6)

Side effect: replaces the saved draft, version +1. The publication doesn't change. `validate_schema`, then the Review card. Permission: `process` / `change`, plus the `acl_required` rules when that flag changes.

| `args` key | Type | Required | Notes |
|---|---|---|---|
| `id` | string (UUID) | yes | From a result in this conversation. An unknown id **creates** a process (`meta.action` `insert`). |
| `data.slug` | string | yes | The stored slug (it can't change, P4). |
| `data.item_type` | string | yes | `"process"`. |
| `data.cfg_data` | object | yes | The **complete** definition: it replaces the stored one whole. |
| `data.name` | string ≤ 255 | no | Absent keeps; blank fails 400 `INVALID` (`REQUIRED` at `$.name`) for an existing process. |
| `data.description` | string ≤ 1000, or null | no | Absent keeps; `null` or blank clears. |
| `data.parent_item_id` | string (UUID) | no | Absent keeps. |
| `data.full_path` | string ≤ 500 | no | Absent keeps; blank fails 409 `23502` for an existing process. |
| `data.enabled` | boolean or null | no | Absent keeps; `true` re-enables; `null` fails 409 `23502` for an existing process. |
| `data.area` | array of strings | no | Codes (P6). An array replaces the stored list, `[]` clears it, absent keeps it. The stored codes are re-checked on every save. |
| `data.acl_required` | boolean | no | Absent or the stored value changes nothing; a change can be refused with 403. Leave it out unless the user asks. |
| `data.version` | integer ≥ 1 | no | Ignored (no version check, last write wins); don't send it. |
| `data.id`, `parameters.id` | string (UUID) | no | Must equal `args.id` exactly. |

Output 200: write record; `meta.action` `update` (`insert` with `version` 1 when the id was unknown).

### `soft_delete` ⚠️ (§8.7)

`args.id` (required); `args.data` optional: `cfg_data` (replaces whole), `slug` (must be the stored one), `name`, `description`, `parent_item_id`, `full_path`, `area` and `acl_required` apply as in update (a blank `name` or `full_path` is refused); `enabled`, `item_type`, `version`, `id` and `parameters.id` are ignored. Side effect: `enabled` false, version +1. The process stays readable and listed, its slug stays taken, **its publication stays live** and it can still be published (P4). The save re-validates the stored `cfg_data` and `area`: a process that fails the current rules, or holds an area code no longer published, **can't be disabled** until fixed in the same call. Errors: 404 `Config item not found`; 404 `Config item type mismatch: expected process, got <item type> not found`; 409 `Config item '<id>' is already deleted`; save errors as in update. Permission: `process` / `delete`.

### `publish` ⚠️ (§9.1)

`args.processSlug` (1–100 characters, required). Publishes the **stored** process (unsaved edits are not published), enabled or not, for its `target_domain`. Not idempotent: every success is a new version. P1 first, then the Review card. Permission: `process` / `publish` or `form` / `publish`.

**Always HTTP 200 once the request and permission checks pass (P2).**
- **Success:** `data` `{ status: "valid", component_manifest: { actions, picklists, forms, data_extensions, templates }, rule_sets: [{ slug }], stage_attributes, related_domains, publish_response: { status, publication_id, process_slug, checked_at, duration_ms, summary, issues } }`; `message` `Process "<slug>" published successfully (version <n>).` — the only place the new version appears. `publish_response.status` is `succeeded` or `succeeded_with_warnings`; `issues` holds the late-check **warnings**.
- **Failure:** `data` `{ process_slug, error_message, failed: true, errors? }`, `error: false`; no error code, version or issue list. The failure rows are in Errors.

### `list_publications` — publication history (§9.2)

`args.process_slug` (non-empty, required; exact slug). Output: `data` is every publish attempt of that process, failed ones included, **newest first**, all at once; `message` `Publications retrieved`; an unknown slug gives `[]`. Row keys (snake_case): `id`, `process_slug`, `domain`, `version`, `stage_attributes`, `related_domains`, `component_manifest`, `published_at`, `published_by`, `cfg_snapshot`, `status` (`complete` or `error`), `error_message`, `process_runtime`, `published_status`, `trace`. `published_status` is `current` on **every** successful row, also after a newer publish replaced it: it doesn't tell which one is live (see "Is it live?" in Shared mechanics). Errors: 403 `42501` (the database refused the read); 500 `Internal server error`. Permission: `process` / `view` or `form` / `view`.

## validate_schema — check a save before the card

Read-only: calls nothing upstream, so it needs no permission; writes nothing, needs no confirmation, crosses no stage. It runs exactly the input checks of the operation named in `validate_schema_as` on the `args` that operation would be sent.

| Input | Type | Required | Notes |
|---|---|---|---|
| `operation` | `"validate_schema"` | yes | |
| `validate_schema_as` | `create` \| `update` | yes | The operation whose checks run. |
| `args` | object | yes | **Exactly** the args `create` / `update` will be sent. |

- **Only if the live tool lists it.** Check the tool's `operation` enum as the client shows it now, never this text. If `validate_schema` isn't there, or a call is refused because `operation` doesn't accept it, skip every validation step for the rest of the conversation and go straight to the Review card. Never report that as a payload problem.
- **Passed** (the result text starts with `validation: passed`): show the Review card for the same args, with one muted line from `not_checked`.
- **Rejected** (an error listing each issue with its path, e.g. `operation "create": args.data.slug: …`): no card. Fix **mechanical** issues yourself (a documented default, your own type or format mistake). A fix that changes **a value the user gave, or what they asked for** (renaming their slug, dropping a stage, changing a column) is asked first: show the issue and the proposed change in plain words and wait. Ask for values only the user knows. Then validate again. After 3 failed rounds, stop and report the remaining issues.
- **The approval stays.** A pass never replaces the user's yes. If the user requests a change at the card, rebuild, validate again, then show a new card.
- **The write can still fail.** It can't see stored state (an area code that isn't published, `FA_NOT_PUBLISHED`; a slug already taken) and checks nothing publish checks. Handle the save's errors; never retry automatically.

Example: `{ "operation": "validate_schema", "validate_schema_as": "create", "args": { …exactly the create args… } }`

## Building a process (P5, P6)

**Slugs (P5).** Follow the slug rule (§6.1): `^[a-z][a-z0-9_-]{0,127}$`, at most 128 characters, not starting with `sys_`, unique across every config item. Keep it ≤ 100 so `get_by_slug` and `publish` can use it (§2). `prc-` is only a suggestion of the Portal's create dialog: no rule tests a prefix (§6.12). Don't add or require it. A slug can't be renamed: to change it, create a new process, which can't be published while the old one holds the domain (§6.12).

**Areas (`area`) — codes, never slugs (P6).** Each value is the **code** of a published, active functional area (§6.11), e.g. `finance`, never its `fa-` slug (`fa-finance`). Take the codes from `config-item_functional-area` `list_published`, each area's `code`; offer the list when nothing matches. On update, send the whole list (an array replaces the stored one). An unknown code fails the save with 400 `FA_NOT_PUBLISHED`; `validate_schema` can't see it. Publish ignores `area` (§6.11).

**Stage attributes.** `attribute` is the **record column** that holds the stage (`^[a-z][a-z0-9_]*$`); `name` is a display name only (§6.4). Whether the domain has that column is not checked at save or publish. At most one entry has `primary: true`. Stage slugs match `^[a-z][a-z0-9_]*$` and are unique within one stage attribute, case-insensitively. `ordinal` and `terminal` are not checked (§6.4). A process with no stage attributes is allowed.

**Stage-specific rule sets.** A rule set's `stage_attribute` must hold the stage attribute's `attribute` (the record column), not its `name`: a rule set naming the display name matches no stage attribute that has an `attribute`, and its rules never apply. (Neither reference states this match; it was confirmed from the code on 2026-11-04.) Writing the rule set is the manage-rule-set skill's (P8).

**Record source, related domains, settings.** `record_source` is optional (absent = the domain itself); `related_domains` is keyed by alias; `settings` is a free map (§6.3–§6.6). Rules in "cfg_data rules".

## cfg_data rules (§6.2–§6.6)

Checked on every save. Nothing inside `cfg_data` is required at save: `{}` is valid. The tool refuses a non-string value in the checked string keys (`record_source.type`, a stage attribute's `attribute`, a stage `slug`, a related domain's `role`, `cfg_data.slug`); `null` or `""` there counts as absent.

- **Top level:** `target_domain` (not checked at save; publish requires a published domain, §9.1); `cfg_data.slug`, when set, must equal the item slug (`SLUG_DENORM_MATCH`); `settings` not checked; **never send `_runtime`** (the tool refuses it); other keys are stored as sent.
- **`record_source`:** an object when present (`null` fails `TYPE`). `type` `domain_read` \| `data_view` when set (`INVALID_RECORD_SOURCE_TYPE`). With `type` `data_view`, `slug` is required, any non-empty value (`RECORD_SOURCE_SHAPE_MATCHES_TYPE`). `parameters`: an object of `{ "p_<name>": "<string>" }`, only with `type` absent or `data_view` (`RECORD_SOURCE_PARAMETERS_REQUIRES_DATA_VIEW`); keys match `^p_[a-z][a-z0-9_]*$` (`INVALID_PICKLIST_PARAMETER_KEY`); values are strings (`TYPE`); a `${record:<name>}` reference may name only `id` (`INVALID_RECORD_SOURCE_EXPRESSION`). `expands[]` `{ fk_attribute, target_domain, alias, select[] }` is not checked at save; at publish it only adds information entries.
- **`stage_attributes`:** an array when present (`null` fails `TYPE`); each entry an object (`TYPE`); `attribute` (`INVALID_STAGE_ATTRIBUTE_NAME`); at most one `primary: true` (`MULTIPLE_PRIMARY_STAGE_ATTRIBUTES`); stage `slug` (`INVALID_STAGE_SLUG`) unique within the attribute (`DUPLICATE_STAGE_SLUG_WITHIN_ATTRIBUTE`). A non-array `stages` and non-object stages are ignored.
- **`related_domains`:** an object when present (`null` fails `TYPE`); every key matches `^[a-z][a-z0-9_]*$` (`INVALID_RELATED_DOMAIN_ALIAS`); on an object value, `role` `parent` \| `child` \| `peer` when set (`INVALID_RELATED_DOMAIN_ROLE`); `domain_slug`, `fk_attribute` and `alias` are not checked. At publish, only entries keyed by a foreign-key attribute name of the domain are read (`<key>.alias` replaces that key's alias).
- **Pre-flight before every validation:** walk this list; fix what you can, ask about the rest.

## Pre-publish checklist (P1)

Before every `publish` approval, read and check, then show the results on the publish card:
1. **The domain is published:** `config-item_domain` `list_published` with `search` = `target_domain`; published when a row of `data.domainInfoList` has `domain` equal to it. Otherwise the publish fails (§9.1 row 5).
2. **The domain's rule sets:** `config-item_rule-set` `list` with `fetchType` `list`, keeping the items whose `cfgData.domain` is `target_domain` and that aren't deleted (§6.8). Publish checks each one's **saved draft**, disabled ones included, but the runtime applies only each rule set's **own publication** (§9.1). **`config-item_rule-set` can't read whether a rule set is published:** list them, ask the user which are published, and hand publishing to the manage-rule-set skill (P8). Never claim a rule set is published.
3. **Forms are published:** every form a `form_selection` rule names (`output.form_slug`, §6.8) → `config-item_form` `get_publication` `{ slug }`; `data: null` means no publication, and the publish fails (§9.1 step 7). Publishing it is the manage-form skill's (P8).
4. **`action_key` is unique:** every action an `action_selection` rule names (`output[]`: a slug, or `{ slug }`) → `config-item_action` `get_by_slug`, read `cfgData.action_key`. Two actions with the same key fail the publish (`DUPLICATE_ACTION_KEY`, §9.1 step 11).

Only rules with an `output` name items; rules in the canonical shape (`outputs` / `operations`) are skipped (§6.8). Show every item that fails, and publish only after the user's choice.

## After every publish (P2)

1. **Read `data.failed`.** Not true → success: report the version from `message` and `publish_response.status`; list any `publish_response.issues` warnings.
2. **On a failure**, read `list_publications` `{ process_slug }` and say plainly whether `target_domain` still has a published process (rule in Shared mechanics).
3. **A late failure leaves none** (row 7, `data.error_message` `Publish-time validation failed; see data.publish_response.issues for details.`). Say so. The reply carries no issue list: find the cause with the late-check table in Errors, fix it (in this process, or through the skill that owns the item, P8), then re-publish. The next good publish restarts at version 1.
4. **Every other failure** (rows 1–6, 8, 9) leaves the previous publication in place.

## Shared mechanics

- **Key styles are mixed, by layer; copy each as written.** Request bodies are snake_case (`cfg_data`, `item_type`, `full_path`, `acl_required`). Read records (`filter`, `get_by_slug`, `get`, `list`) are camelCase, 21 keys: `id`, `itemType`, `isDeleted`, `version`, `enabled`, `parentItemId`, `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`, `area`, `aclRequired`. Write records and publication rows are snake_case (§6.10, §9.2).
- **Building an update from a read:** take `data.cfgData` from `get`, apply the change, and send it as `data.cfg_data` with `data.slug` from the read. **Keep every key you are not changing**: the update replaces the whole `cfg_data`, so a key left out is lost (§6.7, §8.6). Read records always show `parentItemId: null` (§6.10).
- **If the tool refuses a key that came from a read** (for example `_runtime`), show the user the key and its value and ask before removing it; never drop it silently.
- **Envelope:** success `{ data, meta, status, error: false, message?, pagination? }`; error `{ data: null, meta, status, error: true, message, details?, error_code? }`. The 403 denials are a bare `{ "error": "…" }`.
- **filterModel** (`list`): items `{ "field", "operator", "value"? }` combined by `logicOperator` (`and` default, or `or`); `value` is a string, number, boolean, null, string[] or number[]. Fields (also for `sortModel`): the 21 read-record keys above. Operators: `contains`, `doesNotContain`, `equals`, `doesNotEqual`, `startsWith`, `endsWith`, `isEmpty`, `isNotEmpty`, `is`, `not`, `isAnyOf`, `=`, `!=`, `>`, `>=`, `<`, `<=`, `after`, `before`, `onOrAfter`, `onOrBefore`. Text operators need a string `value`; comparisons skip a null or absent value; `isAnyOf` needs a non-empty array. `quickFilterValues` terms match `name`, `slug`, `description` or `fullPath`.
- **Is it live?** (§9.2) Work per `domain`. The newest row with `status` `complete` is the last successful publish; it is live unless a newer `error` row carries `Publish-time validation failed; see data.publish_response.issues for details.`, in which case the domain has had no published process since. `version` is not a reliable order (it restarts at 1). After a `target_domain` change the old domain's publication stays live, and a failed row may name the old domain, so this rule is reliable only while the process has had one domain. A publication can also be removed outside this tool, leaving no row.

## Errors (§8.5–§8.7, §9.1, §9.2, §11)

**Save failures** (`create`, `update`, `soft_delete`). Read `error_code`, the code at the end of `message` (`… Code: <CODE>`), and `details[]`.

| What comes back | Meaning | Next action |
|---|---|---|
| Tool refusal before the call (problem paths) | The tool refused the input; nothing was sent | Fix the named path, validate again, new card |
| 400 with `details[]` of `{ field, message, code }` | Request shape | Fix the named field |
| 400 `INVALID` `Validation failed` + `details[]` | The item or `cfg_data` breaks a process rule | Each entry's `code` and `path` say what to fix (`REQUIRED`, `VALUE`, `RESERVED_PREFIX_SYS`, `TYPE`, `SLUG_DENORM_MATCH` and the codes in "cfg_data rules"); fix, validate again, new card |
| 400 `… Code: FA_NOT_PUBLISHED` (`error_code` `22023`) | An `area` code, sent or stored, isn't published and active | P6: offer the published codes; for a code the user didn't send, offer to remove it or send `[]` |
| 400 `… Code: ACL_MANAGE_GRANT_REQUIRED` on create | `acl_required: true` sent | Leave it out |
| 400 `22023` `Slug "…" already exists with item_type "…"; cannot save as "process".` | Slug used by another item type | Offer another slug |
| 400 `22023` `Slug mismatch …` / `Item type conflict …` | Slug changed on update / id of another type | Send the stored slug / check the id |
| 400 `ID should not be provided for creation. …` / `ID mismatch between URL and body.` / `Item type mismatch: …` | Id sent on create / body id ≠ `args.id` / `item_type` not `process` | Drop it / send ids as returned / send `"process"` |
| 409 `23505` `Slug "…" already exists. …` | The slug is taken by another process | Offer another slug, or to update the existing process |
| 409 `23502` (`null value in column …`) | `full_path` blank or `enabled: null` on an existing process | Send a value / a boolean |
| 403 bare `{ "error": … }` | The call's permission is missing | Tell the user which permission; no retry |
| 403 `… Code: ACCESS_DENIED` / `… Code: ACL_MANAGE_GRANT_REQUIRED` (`error_code` `42501`) | The `acl_required` change needs access the user doesn't have | Say so; no retry |
| 500 on a save | Not a process rule: a malformed id, the connection's request headers, or a platform failure (§11) | Say so; don't change the process to work around it |
| 404 `Config item not found` / `process with slug "…" not found` / `Config item type mismatch: …` | No such process | Re-check with `list` |
| 409 `Config item '<id>' is already deleted` (soft_delete) | Marked deleted elsewhere | Stop; tell the user |

**Publish failures** (HTTP 200, `data.failed: true`; match on `data.error_message`, §9.1):

| # | `data.error_message` | Publication afterwards | Next action |
|---|---|---|---|
| 1 | `process_slug is required to publish a process.` | unchanged | Send the slug |
| 2 | starts `Process definition not found in` (the rest names an internal store) | unchanged | Re-check the slug with `list` |
| 3 | `target_domain is required.` | unchanged | Update with `target_domain`, then publish again |
| 4 | `One process per domain constraint violated.` (`DOMAIN_CONFLICT`) | unchanged; the other process stays published | P4: update the process that holds the domain instead |
| 5 | `Domain must be published before its process.` | unchanged | Publish the domain (manage-domain skill), then publish again |
| 6 | `Cross-reference validation failed.` + `data.errors[]` | unchanged | Explain each entry with `severity` `error` (below); fix through the owning skill (P8); `info` entries never block |
| 7 | `Publish-time validation failed; see data.publish_response.issues for details.` | **removed: the domain has no published process** | P2: say so; find the cause in the late-check table; fix; publish again (version 1) |
| 8 | the database's message (sometimes with ` — One or more rule conditions is missing a field. …` appended) | unchanged | Explain; often rule-set content (manage-rule-set skill) |
| 9 | `Failed query: …` | unchanged | Report; retry only when the user asks |

Every attempt adds a row to `list_publications`. Before the publish runs, the HTTP errors are a 400 request-shape error, a 403 bare denial (`process` / `publish` or `form` / `publish` missing), or a connection 401.

**Cross-reference entries** (row 6, `data.errors[]`, each with `code` or only a message): `CONDITION_CANONICAL_SHAPE_UNSUPPORTED`, `CONDITION_ATTRIBUTE_REQUIRED`, `INVALID_ALIAS`, an invalid condition id, a criteria or output attribute not found on the domain (rule sets: manage-rule-set skill); `Referenced action / picklist / data extension / template slug "<slug>" not found …` (the owning skill); `Referenced form slug "<slug>" is not published …` (manage-form skill); a picklist whose data view isn't published; `FK alias collision …` (`related_domains`, this skill); `MODAL_ACTION_MISSING_MODAL`, `MODAL_ACTION_MISSING_DOMAIN` (manage-action skill); `DUPLICATE_ACTION_KEY` (P1). Info only: `RECORD_SOURCE_DVW_NOT_PUBLISHED`, `RECORD_SOURCE_FK_NOT_FOUND`, `RECORD_SOURCE_TARGET_NOT_FOUND`, `RECORD_SOURCE_DUPLICATE_ALIAS`, `MODAL_ACTION_DOMAIN_NOT_FOUND`, `MODAL_ACTION_EXEC_FIELDS_POPULATED`, `CUSTOM_ACTION_EXEC_FIELDS_POPULATED`, `DISPLAY_ATTR_NOT_FOUND`, `DISPLAY_ATTR_SAME_AS_BOUND`, `DISPLAY_ATTR_DOT_NO_EXPANDS`.

**Late publish-time checks** (row 7 when one fails; never returned; a warning appears in `publish_response.issues` on success):

| Source | Errors (`rule_id`) | Where to look |
|---|---|---|
| `expression_syntax` | `UNBALANCED_BRACES`, `NESTED_INTERPOLATION`, `INVALID_CAST_TARGET`, `UNKNOWN_FUNCTION`, `UNKNOWN_REFERENCE_NAMESPACE`, `FORBIDDEN_TOKEN`, `SYNTAX_ERROR` | `${…}` expressions in rule outputs and condition values (manage-rule-set skill). Allowed: casts `text`, `numeric`, `integer`, `bigint`, `boolean`, `uuid`, `date`, `timestamptz`, `timestamp`, `interval`; functions `coalesce`, `round`, `lower`, `date_part`, `date_trunc`, `to_char`, `now`, `current_user_id`; namespaces `record`, `context`, `stage`, `env`, `settings`, `process`, `template`; never `;`, `--`, `/*`, `$$` |
| `picklist_parameter_binding` | `PICKLIST_NOT_FOUND`, `UNKNOWN_PICKLIST_PARAMETER`, `OVERRIDE_OF_LOCKED_PARAMETER` (warning: `MISSING_REQUIRED_PICKLIST_PARAMETER`) | picklist parameters passed by forms and data extensions (manage-picklist / manage-form skills) |
| `dvw_parameter_binding` | `DVW_NOT_FOUND`, `DVW_PARAMETER_NAME_PREFIX`, `UNKNOWN_DVW_PARAMETER`, `MISSING_REQUIRED_DVW_PARAMETER` | the record-source data view and its `record_source.parameters` (this skill), or a data view behind a picklist |
| `regression_payload` | `INVALIDATE_PAYLOAD_SHAPE`, `TEMPLATE_PAYLOAD_SHAPE` (warnings: `INVALIDATE_TARGET_ATTRIBUTE_UNKNOWN`, `TEMPLATE_TARGET_ATTRIBUTE_UNKNOWN`) | `related_records` rule outputs (manage-rule-set skill) |

## Workflows

**Find a process**
1. A slug → `get_by_slug`. A name or part of one → `list` with `search`. One match → show name, slug, id, version, enabled, `target_domain` and stage attributes in plain words; several or none → show them and ask.

**Create or update a process**
1. **Settle the process.** Update: find it and `get` it by id (an update to an unknown id creates, §8.6). Create: collect the purpose, `target_domain`, stage attributes (the record column for each) and their stages, and the slug (P5; confirm it, it is permanent).
2. **Build the payload.** Create: a new `cfg_data`. Update: the read `cfgData` with only the change applied, every other key kept. `area` only when an area is asked for, as codes from `list_published` (P6). Walk "cfg_data rules".
3. **Validate, only if the live tool lists `validate_schema`** (otherwise go to step 4): `validate_schema` with `validate_schema_as` `"create"` or `"update"` and the exact args. Rejected → fix mechanical issues yourself; a fix that changes a value the user gave or what they asked for: show it and ask first; values you can't know: ask. Validate again; after 3 rounds, stop and report. Passed → step 4.
4. ⚠️ Preview the same payload → Review card (render, then wait). The user requests a change → back to step 2.
5. Call `create` or `update` with exactly that payload. On error: the Errors table; propose a fix, back to step 3. Never retry unasked.
6. Report: create → `meta.id`, slug, version 1; update → the new version (`meta.action` `insert` means a new process was created). Say the publication is unchanged. **STOP here.** Offer: Publish a process.

**Publish a process** (a separate request, or a separate yes after a save result)
1. `get_by_slug` the process (saved version, `target_domain`) and `list_publications` `{ process_slug }` (what is live now). Publish takes the **stored** process: unsaved edits are not published.
2. Run the pre-publish checklist (P1) and show every failing item; continue only on the user's choice.
3. ⚠️ `publish` `{ processSlug }` → Review card (render, then wait), built from the stored process and the checklist, not from an earlier payload.
4. On yes: call. Then "After every publish" (P2): read `data.failed`, then `list_publications`, and report what is live.

**"My change has no effect" (P3, §9.1 "Which change needs which publish")**
- A rule-set change (criteria, outputs) → publish the rule set (manage-rule-set skill); no process publish is needed.
- A new or edited action → re-publish the process: the runtime uses only the actions frozen in its publication. A rule set that starts naming an action needs both.
- A form change → publish the form (manage-form skill); no process publish is needed.
- A picklist, data extension or template already named, the domain's columns, the record-source data view, or the process itself → re-publish the process.

**Disable a process (P4)**
1. `get` it; if already disabled, say so and ask.
2. ⚠️ `soft_delete` `{ id }` → Review card (render, then wait), saying the publication stays live and the process can still be published.
3. On yes: call; report `enabled` false. On `FA_NOT_PUBLISHED` or `INVALID`: it can't be disabled until fixed; offer the fix in the same call with a new card. Never offer to take the process offline: nothing in this tool does that.

**Re-enable a process** → Create or update a process, with `data.enabled: true`.

**Is it live? / why did it fail?** → `list_publications` `{ process_slug }`; apply "Is it live?" (Shared mechanics); for a failed row, explain `error_message` with the publish failure table.

## Hand-offs (P8)

Never restate these; name the skill and stop:
- **Rules and criteria** (rule sets, their stage scope, expressions): manage-rule-set.
- **Action definitions and dry runs:** manage-action.
- **Form layouts and publishing a form:** manage-form.
- **Picklist options:** manage-picklist.
- **The domain** (columns, publishing it): manage-domain.
- **`pe_selection` pages:** manage-app-page.
- **Not offered yet (phase 2):** record resolve, save and actions on records (§13).

## User phrasing → call

| User says | Call |
|---|---|
| "show me order-intake", "which processes do we have" | `get_by_slug` `{ slug }` / `list` `{}` |
| "create a process for the orders domain" | Create or update a process (create) |
| "add a review stage", "rename the Done stage" | Create or update a process (update) |
| "publish the order process", "make it live" | Publish a process (P1, then its card, then P2) |
| "is the process live?", "what version is published" | `list_publications` `{ process_slug }`; "Is it live?" |
| "my new action doesn't show up" | P3: re-publish the process (and the rule set, if it newly names the action) |
| "the rule change isn't working" | P3: publish the rule set (manage-rule-set skill) |
| "turn the process off", "delete it" | Disable a process; say the publication stays live (P4) |
| "take it offline", "unpublish it" | Not possible through this tool (P4); say so |
| "rename the process slug" | Not possible (P4, §6.12); offer a new process, which can't publish while the old one holds the domain |
| "add a second process for orders" | P4: one published process per domain; offer to update the existing one |
| "why did the publish fail" | Read `data.error_message` (Errors); row 7 → P2 |
| "put this process in the Sales area" | `config-item_functional-area` `list_published` → the `code` (P6) → Update with `area` |
| "is this valid?", "check it before saving" | `validate_schema` with `validate_schema_as` `create` / `update` (if the live tool lists it) |
| "run the approve action on this record", "resolve this record" | Not offered yet (phase 2, P8) |

## Pitfalls

- **A rule set's `stage_attribute` is the record column, not the stage attribute's name.** A rule set that names the display name never applies (see "Stage-specific rule sets").
- **A failed publish is HTTP 200** (P2): `error: false`, `data.failed: true`, no error code. Always read `data.failed`.
- **A late failure unpublishes** (row 7): the domain has no published process until a publish succeeds, and that publish is version 1.
- **Publish reads drafts, the runtime reads publications** (P1): a process publishes while its rule sets are unpublished, and their rules then do nothing.
- **Delete only disables** (P4): the publication stays live and the process can still be published; no endpoint removes a publication.
- **One process per domain** (P4): a second process saves but fails to publish with `DOMAIN_CONFLICT` while the first holds the domain, also when the first is disabled.
- **Update replaces `cfg_data` whole** and an update to an unknown id creates a process. Always `get` first, keep every key.
- **Slugs are permanent.** A slug of 101–128 characters saves, but `get_by_slug` and `publish` take at most 100 (§2).
- **`prc-` is not a rule** (P5): don't add or require it.
- **`area` holds codes, not slugs** (P6).
- **`related_domains` is keyed by alias at save, but publish reads entries keyed by foreign-key attribute name** (§6.5): other entries have no effect at publish.
- **Two `page` meanings:** 1-based for `filter`, 0-based for `list`.
