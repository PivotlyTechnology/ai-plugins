---
name: manage-system
description: Find, read, list, create, update and disable (soft-delete) Pivotly systems (config items of item_type system that register an external or the platform's own source system, such as a CRM, an ERP or an HR platform, under a short slug) through the Pivotly MCP tool config-item_system. Use it whenever someone mentions a Pivotly system, a source system or a system slug, or wants to register a CRM or ERP, even without naming Pivotly, e.g. register our CRM as a system called acme-crm, which systems do we have, show me the acme-crm system, rename the ERP system, add a region setting to acme-crm, turn off that system, re-enable it, is there a core system, why did my save fail with Slug mismatch, system with slug not found, Slug already exists.
category: core
---

```skill
category: core
```

# Manage Pivotly systems

`§` numbers below cite the internal System API reference (revision 2026-10-20). That doc is **not shipped** with this plugin; everything needed to use the tool is in this file.

## Safety / confirmation policy

- **Confirm before every write.** `create`, `update` and `soft_delete` each need their own explicit yes, given after the user has seen the exact payload. One confirmation covers one call, never a chain ("update it and then disable it" is two cards, two yeses).
- **Every ⚠️ step renders the Review card with `show_widget`; Markdown only when that tool is unavailable or the call fails.** Then end the turn and wait.
- **Writes take effect immediately.** There is no draft or publish step for systems (§1, §9): a saved system is usable as soon as `create` returns. Don't promise a later review step.
- **Never advance unasked.** "Create X" ends at create: report the saved result and offer next steps. Don't chain an update or a `soft_delete` onto it.
- **Resolve gaps before the card.** Ask for a missing slug, name or id first; never show a card that still holds a `<placeholder>`.
- **Read before every update or soft_delete.** Use an `id` that came from a system read (`get`, `get_by_slug`, `list`, `filter`). `update` on an unknown id **creates** a new item (§8.6).
- `filter`, `get_by_slug`, `get` and `list` are read-only and need no confirmation.
- Never send or ask for tokens, the `Authorization` header, `x-tenant-id` or `x-app-slug`. Headers are not tool inputs.

## Review card

Every ⚠️ step shows this card and waits for the reply. Never call the tool before it.

**Render procedure (required, in this order):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]` and platform `desktop` unless the client is mobile (silently).
3. Call `show_widget` with the HTML card below and a specific `title` such as `review_create_system_acme_crm`.
4. End the turn. Don't restate the card in prose (one short line at most). Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback. Never put `<details>` or HTML in the fallback.

**Plain words** (visible summary and All settings only; Markdown preview and JSON keep exact names)
| Source value | Say |
|---|---|
| `enabled: true` | Active |
| `enabled: false` | Disabled (stays readable, keeps its slug) |
| `slug` | Slug (the short id other parts of the platform use; permanent) |
| `full_path` | Path |
| `description: null` | No description |
| `parent_item_id` | Parent item |
| `cfg_data` keys other than `system_slug` / `name` / `enabled` | Extra settings (stored as sent, not checked) |
| `cfg_data.system_slug`, `cfg_data.name`, `cfg_data.enabled` | Set by the platform |

**Icon:** system → `ti-server` (Tabler outline, never `-filled`).

**Summary column headers:** systems have no fields, so use "Setting" | "Value". Rows: Name, Slug, Status, Description, Path, Extra settings (list the keys, or "none").

**Subtitles and buttons per operation:**
| Operation | Subtitle starts with | Proceed button | Warning line |
|---|---|---|---|
| `create` | New system | Create system ↗ | The slug can't be changed later, and disabling the system doesn't free it. |
| `update` | Update system · version {n} → {n+1} | Update system ↗ | Only when `cfg_data` changes: "Extra settings are replaced with exactly what's shown." |
| `soft_delete` | Disable system · version {n} → {n+1} | Disable system ↗ | "The system stays readable and keeps its slug; re-enable it with an update." |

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
    <i class="ti ti-server" style="font-size:20px;margin-top:2px;color:var(--text-secondary)" aria-hidden="true"></i>
    <div>
      <p style="margin:0;font-weight:500">{System name}</p>
      <p style="margin:0;font-size:13px;color:var(--text-secondary)">{What happens} · {description}</p>
    </div>
  </div>
  <div style="border-top:0.5px solid var(--border);margin:14px 0 12px"></div>
  <div style="display:grid;grid-template-columns:1fr 1fr;row-gap:8px;font-size:13px">
    <span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">Setting</span><span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">Value</span>
    <span style="color:var(--text-secondary)">{Setting}</span><span style="font-weight:500">{Plain value}</span>
  </div>
  <p style="font-size:13px;color:var(--text-secondary);margin:14px 0 0">{notable settings, joined with ·}</p>
  {only when the table above lists a warning:}
  <p style="font-size:13px;color:var(--text-warning);margin:6px 0 0">{warning, one line}</p>
  <div style="display:flex;gap:8px;margin-top:14px">
    <button onclick="sendPrompt('Yes, {operation} {target}')">{Verb} system ↗</button>
    <button onclick="sendPrompt('I want to change something in {target}')">Request changes ↗</button>
  </div>
</div>
<details class="rc-panel"><summary>All settings</summary>
  <p class="rc-group">{Group, e.g. Identity}</p>
  <div class="rc-kv"><span class="k">{Label}</span><span>{plain value, or <code>exact_id</code>}</span></div>
</details>
<details class="rc-panel"><summary>Markdown preview</summary>
  <table class="rc-md"><thead><tr><th>data key</th><th>value</th></tr></thead><tbody><tr><td><code>{exact.key.path}</code></td><td><code>{exact value}</code></td></tr></tbody></table>
  {then one key | value table for cfg_data, "—" when a key is not sent}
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
All settings groups: **Identity** (Name, Slug, Item type, Id on update/disable), **Behavior** (Status, Path, Parent item), **Extra settings** (one row per `cfg_data` key sent). The three panels together must show every value in `args`.

Example of the visible part for a create: `ti-server` · "Acme CRM" · "New system · System: Acme CRM"; header "Setting" | "Value"; rows Name → "Acme CRM", Slug → "acme-crm", Status → "Active", Path → "/systems/acme-crm", Extra settings → "none"; warning "The slug can't be changed later, and disabling the system doesn't free it."; buttons "Create system ↗" and "Request changes ↗".

**Markdown fallback (only when the render procedure can't run):**
> **{System name}**
> {What happens} · {description}
>
> | Setting | Value |
> |---|---|
> | {Setting} | **{Plain value}** |
>
> {notable settings} · {warning, if any}
>
> Reply **yes** to {verb} system, or **show settings** / **show markdown** / **show JSON** to see more.

On request: settings as a two-column Markdown table (Setting | Value), markdown as Markdown tables with exact names in backticks, JSON in a fenced ` ```json ` block.

## Mental model

- A **system** is a config item (`item_type` `system`) that registers a source system (a CRM, an ERP, an HR platform, or the platform itself) under a short **slug**. Other parts of the platform refer to a system by that slug (§1).
- You can find systems (`filter`, `list`), read one (`get_by_slug`, `get`), create one, update one, and disable one (`soft_delete`).
- Identity: `id` (UUID, set by the platform) and `slug` (set by you at create, then permanent). Slugs are unique **across all config-item types**, not only systems.
- Lifecycle: create → (update)* → disabled (`enabled` `false`) ⇄ re-enabled by `update` with `enabled: true`. There is **no publish step** and **no hard delete**: a disabled system stays readable, stays in lists, and keeps its slug forever (§8.7).
- Every `update` or `soft_delete` adds 1 to `version`. There is no concurrency check: the last write wins.
- Environments may hold pre-seeded systems, for example a `core` system that represents the platform itself; which ones exist differs per environment.

## Prerequisites

- The Pivotly MCP connector is connected and signed in. The server sends the caller's credentials (`Authorization: Bearer <JWT>`) and takes the tenant from the MCP request's `x-tenant-id` header; neither is a tool input.
- The caller needs a claim on object type `system` with the action for the operation: `filter` / `list` → `list`; `get_by_slug` / `get` → `view`; `create` → `create`; `update` → `change`; `soft_delete` → `delete` (§3.2).
- The caller must exist as a user in the platform's identity store, otherwise every call fails with 401 `USER_NOT_IN_IAM`.

## config-item_system

One tool, seven operations. Input is always `{ "operation": <name>, "args": { … } }`; `operation` is required, `args` defaults to `{}`, and unknown keys in `args` are rejected by the schema.

- `operation` enum: `filter` | `get_by_slug` | `get` | `list` | `create` | `update` | `soft_delete`.
- **Result:** the raw API response envelope (see Shared mechanics). `outputSchema` is not provided by the tool listing; the shapes below come from the reference doc.
- **Side-effect annotations:** not provided by the tool listing. Reads are read-only per the doc; treat `create`, `update` and `soft_delete` as mutating (⚠️).
- **Errors over MCP:** the result text starts with `upstream_status: <HTTP code>`, then the API response JSON; a failed API call is flagged `isError`. Still read `error` / `status` / `message` before reporting success.
- **Input checked before the call:** the tool rejects some bad inputs itself, with MCP error `-32602` and a message naming the arg, before anything is sent: a non-UUID `id`, `name` `""` or blanks on `update` / `soft_delete`, `data.id` not equal to `id`, unknown `args` keys, out-of-range paging, and `itemType` / `item_type` other than `"system"`. Fix the named arg and retry; nothing was saved.

### filter — exact-match list (§8.1)

Read-only. Lists systems whose columns equal every given value. Equality only; no sort order, no totals.

| Arg | Type | Required | Default | Notes |
|---|---|---|---|---|
| `itemType` | string, const `"system"` | yes | — | Missing → 403 `Authorization Failed. Incorrect config or invalid id was provided`. |
| `id` | string (UUID) | no | — | Exact match. |
| `slug` | string | no | — | Exact, case-sensitive. |
| `name` | string | no | — | Exact, case-sensitive. |
| `description` | string | no | — | Exact, case-sensitive. |
| `fullPath` | string | no | — | Exact, case-sensitive. |
| `version` | number | no | — | Exact. |
| `depth` | number | no | — | Exact. |
| `enabled` | boolean, or text `true`/`false`/`1`/`0` (any case) | no | — | Disabled systems are returned unless `enabled` `true` is sent. |
| `isDeleted` | boolean, or text as `enabled` | no | — | Always `false` for systems written through this API. |
| `createdBy` | string (UUID) | no | — | Exact. |
| `modifiedBy` | string (UUID) | no | — | Exact. |
| `parentItemId` | string (UUID) | no | — | Exact. |
| `page` | integer | no | `1` | **1-based**, ≥ 1. |
| `limit` | integer | no | `25` | 0–100; `0` returns `[]`; negative → 500. |

**Output:** `data` = array of records in the read shape (camelCase); `meta` `{}`; no `pagination`. Use `id` and `slug` for the next call.

**Errors → next action:** 400 with `details` → fix the arg named in `details[].field`; 500 `Failed to fetch config items by columns` → a value the column can't compare (bad boolean text, negative `limit`), fix it; a non-UUID `id` / `createdBy` / `modifiedBy` / `parentItemId` is rejected by the tool first (`-32602`); 403 → the user lacks `system`/`list`, stop and tell them.

Example: `{"operation":"filter","args":{"itemType":"system","enabled":true,"limit":50}}`

### get_by_slug — read one by slug (§8.2)

Read-only. Returns one system, disabled ones included.

| Arg | Type | Required | Default | Notes |
|---|---|---|---|---|
| `slug` | string | yes | — | ≥ 1 character; exact, case-sensitive. |

**Output:** `data` = one read-shape record; `message` `"Config item retrieved successfully"`. Fields that matter: `id` (for `update` / `soft_delete`), `version`, `enabled`, `cfgData`.

**Errors → next action:** 404 `system with slug "<slug>" not found` → no system has that slug (a slug used by another item type gives the same 404); offer `list` with `search`. 400 `Slug is required` → ask for the slug. 403 → lacks `system`/`view`.

Example: `{"operation":"get_by_slug","args":{"slug":"acme-crm"}}`

### get — read one by id (§8.3)

Read-only.

| Arg | Type | Required | Default | Notes |
|---|---|---|---|---|
| `id` | string (UUID) | yes | — | Any letter case. |

**Output:** `data` = one read-shape record (no `message`).

**Errors → next action:** 404 `Config item not found` → wrong id, look it up with `get_by_slug` or `list`; 404 `Config item type mismatch: expected system, got <item_type> not found` → the id is another type's item, stop; MCP error `-32602` `Invalid UUID format at args.id` → the id is not a UUID, look it up with `get_by_slug` or `list`.

Example: `{"operation":"get","args":{"id":"6f1c2a9e-3b7d-4c51-9a2e-0d4b8e7f1a23"}}`

### list — paginated, sortable, searchable list (§8.4)

Read-only. Only systems are returned. Use it for "which systems do we have", substring search, sorting and totals.

| Arg | Type | Required | Default | Notes |
|---|---|---|---|---|
| `fetchType` | `"list"` \| `"paginated"` | no | `paginated` | `list` returns every matching row; `page`/`pageSize` are then not applied (don't send them). |
| `page` | integer | no | `0` | **0-based**, ≥ 0. |
| `pageSize` | integer | no | `25` | 1–100. |
| `sortModel` | JSON string, or array of `{ field, sort }` | no | `createdAt` descending | `sort` is `asc` \| `desc`. The tool JSON-encodes an array. |
| `filterModel` | JSON string, array of items, or `{ items?, logicOperator?, quickFilterValues?, quickFilterLogicOperator? }` | no | — | Item = `{ field, operator, value? }`. Both logic operators are `and` \| `or`, default `and`. |
| `slugContains` | string | no | — | Case-insensitive substring of `slug`. |
| `search` | string | no | — | Case-insensitive substring of `name` or `slug`. |

**Output:** `data` = array of read-shape records; `pagination` `{ page, page_size, total_records }` (`page` and `page_size` are `null` with `fetchType` `list`).

**Errors → next action:** 400 `Invalid option: expected one of "list"|"paginated"` / `Too small…` / `Too big: expected number to be <=100` → fix the paging arg; 500 `Failed to fetch config items` → a `filterModel` value the column can't compare (e.g. `version` `>` `"abc"`), fix the value. A non-boolean `enabled` value does **not** fail: see Pitfalls.

Example: `{"operation":"list","args":{"page":0,"pageSize":25,"sortModel":[{"field":"name","sort":"asc"}],"filterModel":{"items":[{"field":"enabled","operator":"is","value":true}],"quickFilterValues":["crm"]}}}`

### create — register a new system (§8.5) ⚠️

**Side effects:** ⚠️ creates a live system immediately; the slug becomes permanent and can never be reused (no hard delete). Not idempotent. Confirm with the Review card first.

| Arg | Type | Required | Default | Notes |
|---|---|---|---|---|
| `data` | object | yes | — | The fields below. |
| `data.slug` | string, 1–255 | yes | — | Must match `^[a-z][a-z0-9_-]{0,127}$` and be unused by every config item. |
| `data.item_type` | string | yes | — | Exactly `"system"`. |
| `data.cfg_data` | object | yes | — | `{}` is fine. Any key except `system_slug` / `name` / `enabled` is stored as sent; those three are set by the platform, don't send them. |
| `data.name` | string, ≤ 255, not null | no | the slug | `""` → the slug. |
| `data.description` | string ≤ 1000, or null | no | `null` | |
| `data.full_path` | string, ≤ 500 | no | `/systems/<slug>` | Kept only if it starts with `/systems/`. |
| `data.enabled` | boolean or null | no | `true` | `null` → `true`. |
| `data.parent_item_id` | string (UUID) | no | `null` | Existence not checked; can never be cleared later. |
| `data.version` | integer > 0 | no | — | Ignored (stored as 1). Don't send. |
| `data.id`, `parameters.id` | string (UUID) | **forbidden** | — | → 400 `ID should not be provided for creation. Use PATCH for updates.` |

Authoring defaults this skill chooses: send `name` and `description` when the user gives them; leave `full_path`, `parent_item_id` and `version` out unless asked.

**Output (201):** `data` = saved record in the write shape (snake_case); `meta` `{ "action": "insert", "id", "slug", "version": 1, "item_type": "system" }`. Keep `meta.id`.

**Errors → next action:** all save-step failures are **HTTP 500 with only a `message`**:
- `Slug "<slug>" already exists. Provide _parameters.id to update the existing record (id=<existing id>).` → another system has it; offer to open that one or pick a new slug. Don't retry.
- `Slug "<slug>" already exists with item_type "<other type>"; cannot save as "system".` → another config-item type owns it; ask for a new slug.
- A message naming an internal slug-format check → slug breaks the pattern; propose a fixed slug and show a new card.
- 400 with `details` → fix the named field and show a new card.

Example: `{"operation":"create","args":{"data":{"slug":"acme-crm","item_type":"system","name":"Acme CRM","description":"System: Acme CRM","cfg_data":{}}}}`

### update — change a system (§8.6) ⚠️

**Side effects:** ⚠️ overwrites the stored system immediately and adds 1 to `version`; no concurrency check. An `id` that matches no config item **creates a new system** with that id. Confirm with the Review card first.

**It is a full resubmission:** send the current `slug`, `item_type` `"system"` and the **complete** `cfg_data` every time (it replaces the stored one, no merge). Other columns left out keep their value.

| Arg | Type | Required | Default | Notes |
|---|---|---|---|---|
| `id` | string (UUID) | yes | — | From a system read. |
| `data.slug` | string | yes | — | The **current** slug; can't change. |
| `data.item_type` | string | yes | — | `"system"`; can't change. |
| `data.cfg_data` | object | yes | — | Complete object; replaces the stored one. Leave out `system_slug` / `name` / `enabled`. |
| `data.name` | string, ≤ 255 | no (send it) | unchanged | `""` or blanks → rejected by the tool (`-32602`). Send it every time (see Pitfalls). |
| `data.description` | string ≤ 1000, or null | no | unchanged | `null`, `""` or blanks clear it. |
| `data.full_path` | string, ≤ 500 | no | `/systems/<slug>` | A value not starting with `/systems/`, or none, resets it. |
| `data.enabled` | boolean | no (send it) | unchanged | `null` → 500. `true` re-enables a disabled system. Send it every time (see Pitfalls). |
| `data.parent_item_id` | string (UUID) | no | unchanged | Can't be cleared. |
| `data.id`, `parameters.id` | string (UUID) | no | — | Must equal `id` (else the tool rejects it with `-32602` `ID mismatch between URL and body.`). Leave out. |
| `data.version` | integer > 0 | no | — | Ignored. Don't send. |

**Output (200):** `data` = saved record (snake_case write shape); `meta` `{ "action": "update", "id", "slug", "version", "item_type": "system" }`. If `meta.action` is `insert`, the id was unknown and a new system was created: tell the user.

**Errors → next action:**
- 500 `Slug mismatch for id <id> (existing="<stored slug>", provided="<sent slug>")` → resend with the stored slug; slugs never change.
- 500 `Item type conflict for slug "<stored slug>" (existing="<stored type>", provided="<sent type>")` → the id is not a system, or `item_type` was wrong; stop and re-read.
- `enabled` `null`, or `name` blank → rejected (by the tool with `-32602`, or a 500 not-null message for column `name` / `enabled`); fix and show a new card.
- MCP error `-32602` `Invalid UUID format at args.id` → `id` not a UUID; re-read the system.

Example: `{"operation":"update","args":{"id":"6f1c2a9e-3b7d-4c51-9a2e-0d4b8e7f1a23","data":{"slug":"acme-crm","item_type":"system","name":"Acme CRM (EU)","description":"System: Acme CRM, EU tenant","enabled":true,"cfg_data":{"region":"eu"}}}}`

### soft_delete — disable a system (§8.7) ⚠️

**Side effects:** ⚠️ sets `enabled` to `false` (column and `cfg_data.enabled`) and adds 1 to `version`. The system is **not** deleted: `isDeleted` stays `false`, it stays in every read and list, and it keeps its slug. Reversible with `update` and `data.enabled: true`. Repeating it just bumps `version`. Confirm with the Review card first.

| Arg | Type | Required | Default | Notes |
|---|---|---|---|---|
| `id` | string (UUID) | yes | — | Must be a system's id (404 otherwise). |
| `data` | object | no | — | Optional fields applied as an update; omitted ones keep their stored value. |
| `data.name` | string, ≤ 255 | no (send it) | unchanged | Send the current name, otherwise `cfg_data.name` becomes the slug. |
| `data.slug` | string | no | stored slug | If sent, must equal the stored slug. |
| `data.cfg_data` | object | no | stored `cfg_data` | If sent, **replaces** it. Leave out. |
| `data.description`, `data.full_path`, `data.parent_item_id` | as in `update` | no | unchanged | `full_path` resets to `/systems/<slug>` unless a `/systems/...` value is sent. |
| `data.enabled`, `data.item_type`, `data.version`, `data.id`, `parameters.id` | — | no | — | Overwritten by the platform. Don't send. |

**Output (200):** saved record (snake_case write shape) with `enabled` `false`; `meta.action` `update`.

**Errors → next action:** 404 `Config item not found` / `Config item type mismatch: expected system, got <item_type> not found` → re-read and use a system id; MCP error `-32602` `Invalid UUID format at args.id` → id not a UUID; 500 `Slug mismatch…` → drop `data.slug`.

Example: `{"operation":"soft_delete","args":{"id":"6f1c2a9e-3b7d-4c51-9a2e-0d4b8e7f1a23","data":{"name":"Acme CRM (EU)"}}}`

## Shared mechanics

**Envelope** (every result): success `{ data, meta, status, error: false, message?, pagination? }`; error `{ data: null, meta, status, error: true, message, details? }`. `details[]` entries are `{ field, message, code }` with `code` one of `invalid_type`, `too_small`, `too_big`, `invalid_format`, `invalid_value`. Several failed rules → `message` `Schema validation error`. A permission denial is **not** an envelope: 403 `{ "error": "Authorization failed. You don't have access to perform this action." }`.

**Two key styles, by layer — keep both as spelled:**
- Reads (`filter`, `get_by_slug`, `get`, `list`) return **camelCase** records: `id`, `itemType`, `isDeleted`, `version`, `enabled`, `parentItemId`, `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`.
- Writes take and return **snake_case**: `item_type`, `is_deleted`, `deleted_at`, `parent_item_id`, `full_path`, `cfg_data`, `created_at`, `created_by`, `modified_at`, `modified_by` (no `*Identity` labels).
- `filter` args and `list` columns are camelCase (`itemType`, `fullPath`, `parentItemId`); write args under `data` are snake_case. When building an update from a read, map `cfgData` → `cfg_data`, `fullPath` → `full_path`.

**Two paging models:** `filter` uses `page` (1-based) + `limit`; `list` uses `page` (0-based) + `pageSize`.

**`list` sort/filter columns:** `id`, `itemType`, `isDeleted`, `version`, `enabled`, `parentItemId`, `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`.

**`filterModel` operators:** `contains`, `doesNotContain`, `startsWith`, `endsWith` (case-insensitive text match, string `value`); `equals` / `is` / `=`; `doesNotEqual` / `not` / `!=`; `>`, `>=`, `<`, `<=`; `after`, `onOrAfter`, `before`, `onOrBefore`; `isEmpty` / `isNotEmpty` (no `value`); `isAnyOf` (non-empty array `value`). `quickFilterValues` terms each match `name`, `slug`, `description` or `fullPath`. In `slugContains`, `search`, `quickFilterValues` and the text operators, `%` and `_` act as wildcards.

**`cfg_data` server-set keys:** `system_slug` ← `data.slug`; `name` ← `data.name` if sent, else the slug; `enabled` ← `false` only when `data.enabled` is `false` (always `false` on `soft_delete`), else `true`. They are derived from the request, not from the stored record.

**Slug pattern:** `^[a-z][a-z0-9_-]{0,127}$` — lowercase letter first, then lowercase letters, digits, `_`, `-`; 1–128 characters.

## Workflows

**Find a system**
1. Known slug → `get_by_slug`. Known id → `get`.
2. Otherwise `list` with `search` (name or slug substring) or `filterModel`; for exact column matches use `filter` with `itemType` `"system"`.
3. Show name, slug, status (`enabled`), `version` and any extra `cfgData` keys. Mention that disabled systems are included unless filtered out.

**Create a system**
1. Collect the slug (or propose one from the name) and the name; description and extra settings are optional.
2. Check the slug against `^[a-z][a-z0-9_-]{0,127}$`; if it fails, propose a fixed one.
3. `get_by_slug` with that slug. Found → stop and offer to open or update the existing system. 404 → continue (this can't detect a slug held by another config-item type; that shows up as a 500 at save).
4. ⚠️ Build the final `create` payload → Review card (render, then wait).
5. On yes, call `create`. Then `get` with `meta.id` and report name, slug, status, `version`. Offer: update it.

**Update a system**
1. `get` or `get_by_slug` to load the current record.
2. Build the full payload: `slug` = stored slug, `item_type` `"system"`, `cfg_data` = stored `cfgData` minus `system_slug` / `name` / `enabled`, with the user's change applied; `name` = the new or current name; `enabled` = the new or current value; plus any changed `description` / `full_path`.
3. ⚠️ Show the card with version n → n+1 → Review card (render, then wait).
4. On yes, call `update` with the read's `id`. Check `meta.action` is `update` (not `insert`), then `get` and report what changed and the new `version`.

**Disable a system**
1. `get` or `get_by_slug`; if it is already disabled, say so and ask whether to continue.
2. ⚠️ `soft_delete` card showing the system, its slug and that it stays readable and keeps its slug → Review card (render, then wait).
3. On yes, call `soft_delete` with `id` and `data.name` = the current name. Then `get` and report `enabled` `false` and the new `version`.

**Re-enable a system** — run "Update a system" with `enabled: true` (a separate card and yes).

## User phrasing → call

| User says | Call |
|---|---|
| which systems do we have / show all systems | `list` (`sortModel` by `name` `asc`) |
| find the CRM system / anything with "erp" | `list` with `search` |
| only active systems | `filter` `{itemType:"system", enabled:true}` or `list` with `filterModel` `enabled` `is` `true` |
| show me acme-crm | `get_by_slug` `{slug:"acme-crm"}` |
| register our CRM as acme-crm | Create a system workflow → `create` ⚠️ |
| rename it / change the description | Update a system workflow → `update` ⚠️ |
| add a region setting to acme-crm | `update` with complete `cfg_data` incl. `region` ⚠️ |
| turn off / delete / remove that system | Disable a system workflow → `soft_delete` ⚠️ (explain it only disables) |
| turn it back on | `update` with `enabled: true` ⚠️ |
| change the slug | Not possible; slugs are permanent. Offer to create a new system. |
| is there a core system | `get_by_slug` `{slug:"core"}` (environment-specific) |

## Pitfalls

- **"Delete" only disables.** `soft_delete` never removes a system or frees its slug. Tell users this before the card.
- **Save mistakes return HTTP 500, not 4xx**, with no structured code: duplicate slug, bad slug format, slug or type change. Branch on `status` plus `message`, and pre-check slug format before `create`.
- **`enabled` in `filterModel` must be a JSON boolean.** Only `true` matches active systems; `"true"`, `1`, `"yes"` or any other non-boolean is read as `false` and silently returns the **disabled** systems with no error. `filter` is different: there the text `true` / `1` works.
- **Request layer vs platform on `slug`:** the schema accepts 1–255 characters of anything; the platform accepts only the pattern above (max 128). Validate before sending.
- **`cfg_data` drift:** an update or `soft_delete` without `data.name` sets `cfg_data.name` to the slug; an update without `data.enabled` sets `cfg_data.enabled` to `true` even when the system stays disabled. Always send `name` (and `enabled` on update).
- **`cfg_data` is replaced, not merged**, on `update` (and on `soft_delete` if sent). Always start from the stored `cfgData`.
- **`update` with an unknown id creates** a new system (`meta.action` `insert`, `version` 1). Only use ids from system reads.
- **`parentItemId` is always `null` in reads** even when a parent is stored; the write response's `parent_item_id` shows the stored value. `parent_item_id` can't be cleared once set.
- **Trimming:** on update and `soft_delete` the platform trims `slug`, `item_type`, `name`, `description`, `full_path`; on create they are stored exactly as sent. Don't send padded values.
- **Unrecognized `sortModel` / `filterModel`** (bad JSON, bad item) is silently ignored, so results come back unsorted or unfiltered with no error. If results look wrong, check them.
- **Earlier versions are not readable**; each update just records a new `version`.
- **The duplicate-slug message mentions `_parameters.id`.** With this tool, change an existing system through `update` with its `id`; don't add a `_parameters` key (the schema rejects it).
