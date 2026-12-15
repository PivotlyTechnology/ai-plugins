---
name: manage-prompt
description: Find, read, list, create, update, publish, permanently delete, invoke and test-run Pivotly prompts (config items of item_type prompt holding a system message, a user-message template with ${variable} placeholders, declared variables, an optional output contract and model settings) through the MCP tool operation_prompt, and follow runs, read run metrics and read the published snapshot. Every save, publish, delete and billed run is shown on a review card first. Use it whenever someone works with a Pivotly prompt or LLM prompt template, even without naming Pivotly, e.g. create a prompt that summarizes support tickets, change the model or temperature of my prompt, test this prompt on a sample ticket, run summarize-ticket on this text, did my prompt run finish, publish the prompt, how much did our prompts cost this week, delete that prompt for good, Prompt is disabled not found, Required variable is missing.
category: core
---

```skill
category: core
```

# Manage Pivotly prompts (`operation_prompt`)

Everything here comes from the Prompt API reference (`§` numbers cite it; the doc itself is internal and not shipped with this skill) and from the tool's listing. Rules marked *convention* are this skill's choices, not platform behaviour.

## Safety / confirmation policy

- **A review card and a yes before every write and every run:** `create`, `update`, `publish`, `delete_permanently`, `invoke` and `test_run`. Every ⚠️ step renders the Review card with `show_widget`; Markdown only when that tool is unavailable. The yes covers exactly the payload on the card, one call. A change at the card → rebuild (re-validate for `create`) and show a new card.
- **`invoke` and `test_run` are billed AI calls** (§10). Each call queues and bills a new run; there is no deduplication key and no cancel endpoint (§10.1, §14.14). Never retry a run unasked, never loop runs over a list without a card for the batch.
- **Irreversible call — hard rule (`confirm_irreversible`).** The server refuses `delete_permanently` unless `confirm_irreversible: true` sits next to `operation` (top level, not inside `args`). Put the flag only on the one call the user approved on its card, never on any other call. A refusal that names `confirm_irreversible` means nothing was sent: fix the call, do not report a delete.
- **One stage, one gate.** The stages are save (`create` / `update`) → publish (snapshot) → run (`invoke`). "Create and publish it", "save and run it" are two or three separate cards, each shown after the previous result is on screen. Never advance a stage unasked: "create X" ends at the saved result, then *offer* the next step.
- **Saving changes what runs at once.** `invoke` runs the **saved** definition, not the published snapshot (§10.1, §14.4). A new prompt can be invoked right after `create` (§8.5), and an `update` changes what every later `invoke` runs immediately (§8.6). Say so on every `update` card.
- **Waiting.** This server waits about 30 s per call, less than the platform's default 45 s run wait (tool listing; §7, §10.1). Always send `wait: "false"` (or a `timeoutMs` below `"30000"`) on `invoke` / `test_run`, then poll `get_run`.
- **Resolve gaps before the card.** Unknown values (provider, model, variable values, an area code) are asked first; a card never shows a placeholder.
- Reads (`filter`, `list`, `get`, `get_by_slug`, `get_run`, `get_metrics`, `get_prompt_metrics`, `get_publication`, `validate_schema`, and `pivotly_check_slug`) need no card.

## Review card

Every ⚠️ step shows this card and waits for the reply. Never call the tool before it.

**Render procedure (required, in this order):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]` (platform `desktop` unless the client is mobile), silently.
3. Call `show_widget` with the HTML card below and a specific `title` such as `review_create_prompt_summarize_ticket`.
4. End the turn. Don't restate the card in prose. Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback. Never put `<details>` or HTML in the fallback.

**What each card shows** (summary header: "Setting" | "Value"):

| Operation | Icon | Title · subtitle | Summary rows | Warning line |
|---|---|---|---|---|
| `create` | `ti-message-chatbot` | name · "New prompt · {description}" | slug, provider · model, system message on/off, template (first ~200 characters; full text in All settings), output contract, one row per variable | slug check `unknown` (S1) |
| `update` | `ti-message-chatbot` | name · "Change prompt · version {n} → {n+1}" | each changed value, old → new | "Runs use the saved definition: every later run uses this at once" · if `cfg_data` sent: "Replaces the whole definition" |
| `publish` | `ti-world-upload` | name · "Publish · saved version {n}" | slug, saved version, enabled, last modified (from `get`), current published version (from `get_publication`) | disabled: "Disabled: it publishes, but the publication reads as none" |
| `delete_permanently` | `ti-trash` | name · "Delete permanently · {slug}" | id, slug, version, published or not | "Permanent: removes the prompt, its published snapshot and its access grants; past runs and metrics stay" |
| `invoke` | `ti-player-play` | name · "Run · saved version {n}" | each variable value, each file (name, type, size), run as | "Billed AI call · cannot be canceled" |
| `test_run` | `ti-flask` | name · "Test run · definition as sent" | recorded against `promptSlug`, provider · model, each variable value | "Billed AI call · recorded in this prompt's metrics" |

Buttons: "Create prompt ↗", "Update prompt ↗", "Publish prompt ↗", "Delete permanently ↗", "Run prompt ↗", "Run test ↗", always with "Request changes ↗".

**Plain words** (visible summary and All settings only; Markdown preview and JSON keep exact names; §6.2, §6.3)

| Source value | Say |
|---|---|
| variable `type` `string` / `number` / `boolean` | Text / Number / Yes/No |
| `json` / `list` / `file` | JSON object or array / List / File |
| `required: true` | required |
| `default` | default {value} |
| `enum` | one of {values} |
| `components.system.enabled: true` | system message on |
| `outputContract.type` `json` | JSON answer checked |
| `validationMode` `strict` / `warn` / `none` | a failed check fails the run / problems become warnings / no checks |
| `retryOnFailure: true` | one corrective retry |
| `concurrency.single_active_enabled: true` | one run at a time |
| `concurrency.min_seconds_between_jobs: N` | at least N s between runs |
| `enabled: false` | disabled (cannot be run) |
| `acl_required: true` | restricted |
| `area` | functional areas {codes} |
| anything else | the doc's own key and value, unchanged |

**HTML card** (the `widget_code`; theme colors only through CSS variables, font weights 400/500). Keep the `<style>` block and the closing `<script>` exactly as written; fill only the `{…}` parts:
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
    <span style="color:var(--text-secondary)">{Setting label}</span><span style="font-weight:500">{Plain value} · {flags}</span>
  </div>
  <p style="font-size:13px;color:var(--text-secondary);margin:14px 0 0">{notable settings, joined with ·}</p>
  {only if permanent / billed / affects existing runs:}
  <p style="font-size:13px;color:var(--text-warning);margin:6px 0 0">{warning, one line}</p>
  <div style="display:flex;gap:8px;margin-top:14px">
    <button onclick="sendPrompt('Yes, {operation} {target}')">{Verb} {object type} ↗</button>
    <button onclick="sendPrompt('I want to change something in {target}')">Request changes ↗</button>
  </div>
</div>
<details class="rc-panel"><summary>All settings</summary>
  {repeat per group, e.g. Identity, Messages, Variables, Output contract, Model, Concurrency, Access, Run:}
  <p class="rc-group">{Group}</p>
  <div class="rc-kv"><span class="k">{Label}</span><span>{plain value, or <code>exact_id</code>}</span>{…one pair per setting}</div>
</details>
<details class="rc-panel"><summary>Markdown preview</summary>
  {one table per list in the payload, e.g. one row per variable:}
  <table class="rc-md"><thead><tr><th>{exact key}</th>{…}</tr></thead><tbody><tr><td><code>{exact value}</code></td>{… "—" when unset}</tr></tbody></table>
  {then the remaining scalar keys:}
  <table class="rc-md"><thead><tr><th>{object} key</th><th>value</th></tr></thead><tbody><tr><td><code>{exact.key.path}</code></td><td><code>{exact value}</code></td></tr></tbody></table>
</details>
<details class="rc-panel"><summary>JSON</summary><pre class="rc-json">{exact operation + args (+ confirm_irreversible for a delete), pretty-printed, 2-space indent, < and & escaped}</pre></details>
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
The three panels together hold every value of the call; All settings carries the full system message and template text.

**Markdown fallback (only when the render procedure can't run):**
> **{Target display name}**
> {What happens} · {description}
>
> | Setting | Value |
> |---|---|
> | {Setting label} | **{Plain value} · {flags}** |
>
> {notable settings, joined with ·} · {warning, if any}
>
> Reply **yes** to {verb} {object type}, or **show settings** / **show markdown** / **show JSON** to see more.

On request: settings as a two-column Markdown table (Setting | Value), markdown as Markdown tables with exact names in backticks, JSON in a fenced ` ```json ` block.

## Mental model

- A **prompt** is a config item with `item_type` `prompt`; its `cfg_data` holds the system message, the user-message template with `${variable}` placeholders, the declared `variables`, an optional output contract and the `model` settings (§1, §6).
- Identity: `id` (UUID, server-generated) and `slug` (`^[a-z][a-z0-9_-]{0,127}$`, unique across **all** config item types, never changes) (§6.1).
- Lifecycle: create (§8.5) → update (§8.6) → publish (§9.1) → invoke (§10.1) → poll (§10.2) → metrics (§10.4, §10.5). Publish copies the saved prompt into a **published snapshot** for runtime readers; `invoke` does not read it (§14.4).
- Runs are queued: `invoke` / `test_run` either return the run result or `202` with a `job_id` to poll (§10.1).
- **Nothing in `cfg_data` is checked at save or publish**; a broken definition fails only when run (§6.2, §14.2).

## Prerequisites

- The Pivotly connector is connected and signed in. The tenant comes from the MCP request's `x-tenant-id` header; request headers are not tool inputs (tool listing).
- Permission codes come only from the caller's platform roles (not app or tenant roles): `prompt.create`, `prompt.view`, `prompt.list`, `prompt.edit`, `prompt.delete`, `prompt.publish`, `prompt.execute` (§3.4, §7). On a restricted prompt (`acl_required: true` or a restricted functional area) the caller also needs the matching grant (`view`, `execute`, `edit`, `publish`, `delete`, `manage`).
- Allowed `model.provider` and `model.model` values are not documented (decided by the AI provider service, §14.1). Ask the user for them; never guess.

## Shared mechanics

- **Call shape:** `{ "operation": "<op>", "validate_schema_as"?: "create", "args": { … }, "confirm_irreversible"?: true }`. `args` holds the operation's API fields; `confirm_irreversible` is top level and only on `delete_permanently`.
- **Results are the raw API response** (tool listing). Config-item endpoints use the envelope `{ data, meta, status, error, message?, pagination? }` (§4.1); errors `{ data: null, meta, status, error: true, message, details?, error_code? }` (§4.2). Run results, `get_run`, `get_metrics` and `get_prompt_metrics` are **not** the envelope (§4.3). How a non-2xx answer is flagged in the tool result is not documented in the listing: read the result text for `status`, `message` and `error_code`.
- **Mixed spelling is real; copy it.** Reads return camelCase rows (`itemType`, `cfgData`, `fullPath`, `aclRequired`); `create` / `update` send and return snake_case (`item_type`, `cfg_data`, `full_path`, `acl_required`) (§8.1, §8.5). `test_run` sends camelCase (`promptSlug`, `promptId`, `promptVersion`, `cfgData`). `get_run` takes `jobId`, while `202` and `get_run` bodies carry `job_id`, and the run result carries `jobId` (§6.5, §10.1, §10.2).
- **Not-found messages end with ` not found`**, even when awkward (`Prompt "x" is disabled not found`) (§4.5).
- Database-style codes (`22023`, `23505`, `23502`, `23514`, `22P02`, `22003`) and `meta.function` / `details` diagnostics are not stable: branch on HTTP status and message (§4.6, §11).
- **Locked-item answer:** `403` `ACCESS_DENIED` `You don't have access to this item.`; `meta.restricted_by[]` names the restricting area or item and its `managing_roles` (§3.4). Tell the user who manages it; don't retry.

### The definition (`cfg_data`, §6.2–§6.5)

| Path | Needed | Meaning |
|---|---|---|
| `components.template.content` | at run | the user message; `${name}` placeholders substituted |
| `components.system` `{ content, enabled }` | optional | sent only when `enabled` is `true` and `content` non-empty |
| `components.outputContract` `{ type, schema, validationMode, retryOnFailure }` | optional | only `type` `json` is checked; only `schema.required` (field names) is checked |
| `components.fewShotExamples` | optional | `[{ "input", "output" }]`, sent before the template, not substituted |
| `variables[]` `{ name, type, required?, default?, enum?, fileConstraints? }` | optional | `type`: `string`, `number`, `boolean`, `json`, `list`, `file`; must be an array when present (else `500` at run) |
| `fileConstraints` `{ maxSizeBytes, allowedMimeTypes }` | `file` only | checked at run |
| `model` `{ provider, model?, temperature?, maxTokens?, topP?, frequencyPenalty?, presencePenalty?, responseFormat? }` | `provider` at run | `responseFormat`: `text`, `json_object`, `markdown` |
| `concurrency` `{ single_active_enabled, min_seconds_between_jobs }` | optional | refuses new runs while one is active / too soon after the last (read from the saved item) |
| `schemaVersion`, `format`, `components.template.format`, `components.exampleOutputFiles`, `testCases`, `tags`, `notes` | optional | stored, not read by the runtime |

- `${name}`: letters, digits, `_`. Objects/arrays insert as JSON text; a placeholder without a value stays as written. File variables are attached, not substituted (§6.4).
- Variable values: `default` applies when absent or `null` (required: also `""`, non-null default only); `enum` compares the value as text; undeclared values are ignored (§6.3).
- With a `json` contract and a system message sent, the runtime appends a "respond with valid JSON only" instruction and the schema to the system message (§6.2).
- **Definition check before any card (convention):** `components.template.content` is a string, `model.provider` is non-empty, `variables` is an array, every `${name}` in the messages is declared, every required variable is used. Report anything off as a question; the save itself would not catch it (§14.2).

**Run result** (§6.5): `status` (`complete` / `error`), `promptId`, `promptVersion`, `output` (parsed JSON under a passing JSON contract, else text, `null` if no model answer), `usage` `{ provider, model, tokensInput, tokensOutput, tokensTotal, estimatedCost, latencyMs }`, `validation` `{ outputContractResult: passed | failed | skipped, warnings[] }`, optional `convertedFiles[]` `{ variable, fileId, downloadPath }`, and `jobId` (not inside `get_run`'s `response`).

## Operations (`operation_prompt`)

Annotations: not read-only, destructive, not idempotent, open-world. Per operation below.

### Reads — `filter`, `list`, `get_by_slug`, `get` (read-only)

| Op | args | Notes |
|---|---|---|
| `filter` | `itemType` **required** `"prompt"`; exact-match `id`, `slug`, `version`, `enabled`, `name`, `description`, `fullPath`, `depth`, `createdBy`, `modifiedBy`, `parentItemId`, `isDeleted`; `page` (≥ 1, default 1); `limit` (0–100, default 25); `include_locked` | no sort, no `pagination` (§5.1, §8.1). `enabled` / `isDeleted`: send JSON booleans; `true` / `1` / `false` / `0` text in any letter case also works, and the tool refuses any other text before the call. A non-UUID `id` / `createdBy` / `modifiedBy` fails with `500`. |
| `list` | `fetchType` (`paginated` default / `list`); `page` (≥ 0, zero-based); `pageSize` (1–100, default 25); `slugContains`; `search` (name or slug); `area`; `unclassified`; `include_locked`; `sortModel`, `filterModel` (JSON **text**) | returns `pagination` `{ page, page_size, total_records }`; default order `createdAt` desc (§5.2, §8.4) |
| `get_by_slug` | `slug` **required** | row + `published_area` (`null`) + `access` `{ acl_required, can_view, can_edit, can_execute, can_publish, can_delete, can_manage }` (§8.2) |
| `get` | `id` **required** (UUID) | as `get_by_slug`; another item type's id → `404` `Config item type mismatch: …` (§8.3) |

- Row fields (§8.1): `id`, `itemType`, `isDeleted`, `version`, `enabled`, `parentItemId` (always `null`), `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`, `area`, `aclRequired`. Feed `id` into `update` / `delete_permanently` / `test_run.promptId`, and `version` into cards.
- `include_locked: true` adds **locked rows** `{ id, slug, name, item_type, area, access: { can_view: false } }` for restricted prompts the caller may not view (§5.3).
- `sortModel` example: `"[{\"field\":\"name\",\"sort\":\"asc\"}]"`. `filterModel` example: `"{\"items\":[{\"field\":\"enabled\",\"operator\":\"equals\",\"value\":true}]}"`. Operators: `contains`, `doesNotContain`, `startsWith`, `endsWith`, `equals`, `is`, `=`, `doesNotEqual`, `not`, `!=`, `>`, `after`, `>=`, `onOrAfter`, `<`, `before`, `<=`, `onOrBefore`, `isEmpty`, `isNotEmpty`, `isAnyOf`. Invalid JSON text is ignored silently; a value that does not fit the column type fails with `500` `Failed to fetch config items` (§5.2).

Example: `{ "operation": "get_by_slug", "args": { "slug": "summarize-ticket" } }`

### `create` — ⚠️ writes a new prompt (§8.5)

**Slug check before create (S1).** Once the slug is chosen, and before `validate_schema` and the create Review card, call `pivotly_check_slug` with `{ "slug": "<slug>" }`. It is a read: no card, no approval. Slugs are unique across every config item type, and a deleted item keeps its slug, so a `get_by_slug` on this type alone is not enough. `taken` → name each holder (item type, name, deleted or not), propose a free slug and check it again; no create card. `unknown` → say which types could not be checked (`not_checked`) and add that as a warning line on the card. `available` → go on. The create can still be refused as a duplicate; then follow the error table.

| `args` key | Type | Req. | Notes |
|---|---|---|---|
| `data.item_type` | `"prompt"` | yes | |
| `data.slug` | string | yes | `^[a-z][a-z0-9_-]{0,127}$`, sent exactly (not trimmed) |
| `data.cfg_data` | object | yes | the definition; not checked at save |
| `data.name` | string ≤ 255 | no | omitted or `""` → the slug |
| `data.description` | string ≤ 1000 or `null` | no | |
| `data.full_path` | string ≤ 500 | no | omitted or `""` → the slug |
| `data.parent_item_id` | UUID | no | not checked; reads back as `null` |
| `data.enabled` | boolean or `null` | no | default `true` |
| `data.area` | string[] | no | codes of published, active functional areas, not `fa-` slugs |
| `data.acl_required` | boolean | no | `false` only (`true` → `ACL_MANAGE_GRANT_REQUIRED`) |
| `parameters`, `data.id` | — | — | an `id` is refused on create |

`data.acl_grant` and `data.version` are ignored and never sent. Result: `201`, `data` = saved row (snake_case, `version` `1`), `meta` `{ action: "insert", id, slug, version, item_type }`. The new prompt is not published and can be invoked at once.

Example: `{ "operation": "create", "args": { "data": { "item_type": "prompt", "slug": "summarize-ticket", "name": "Summarize ticket", "cfg_data": { "components": { "template": { "content": "Summarize this ticket: ${ticket_text}" } }, "variables": [ { "name": "ticket_text", "type": "string", "required": true } ], "model": { "provider": "<provider>", "model": "<model>", "temperature": 0.2 } } } } }`

### `update` — ⚠️ patches a saved prompt (§8.6)

| `args` key | Req. | Notes |
|---|---|---|
| `id` | yes | from a read; **an id that names no item creates a prompt with that id** (§8.6), so never type one in |
| `data.item_type` | yes | `"prompt"` |
| `data.slug` | yes | the **current** slug (cannot change) |
| `data.cfg_data` | no | replaces the stored definition **whole**: start from the read's `cfgData`, change it, send all of it |
| `data.name`, `data.full_path` | no | trimmed; blank → `409` `23502` |
| `data.description` | no | blank or `null` clears |
| `data.parent_item_id` | no | |
| `data.enabled` | no | boolean only (`null` refused) |
| `data.area` | no | `[]` clears, an array replaces; every kept code is re-checked (§14.15) |
| `data.acl_required` | no | a change needs ACL manage on the prompt |
| `data.acl_grant` | no | `{ role_id, view, execute, edit, publish, delete, manage }` (`allow` / `deny` / `null`); read only when `acl_required` turns from `false` to `true`, and then `manage` must be `allow` |
| `parameters.id`, `data.id` | no | must equal `id` |

Absent keys keep their value; `version` is ignored (stored + 1); no version check, last write wins. Result: `200`, `meta.action` `update` (`insert` on the unknown-id path). After an access change the caller may get `Saved. You no longer have access to this item.` with `meta.access_lost: true`. The published snapshot is unchanged; runs use the new saved definition at once. A transport-locked item refuses changes to `item_type`, `name`, `description`, `slug`, `cfg_data` (`CFG_ITEM_LOCKED`).

### `delete_permanently` — ⚠️⚠️ irreversible (§8.7)

`args`: `id` **required** only; top level `confirm_irreversible: true` on the approved call only. Removes the prompt, its published snapshot and its access grants; the slug becomes free; past runs and metrics stay. It deletes **by id whatever the item type**, so take the id from a `get` / `get_by_slug` of this prompt. Repeating → `404`. Result: `data` `{ id, item_type, slug, version }`.

Example (after the yes): `{ "operation": "delete_permanently", "confirm_irreversible": true, "args": { "id": "3f1c2a9e-8b7d-4c6e-9a1f-2b3c4d5e6f70" } }`

### `publish` — ⚠️ go-live snapshot (§9.1)

`args`: `slug` **required**. Copies the saved `slug`, `name`, `description`, `cfg_data`, `version`, `enabled` into the snapshot, replacing the previous one. Result: `data` `{ pub_id, item_id, slug, version, enabled }`, `meta.action` `publish` (first time) or `republish`. A disabled prompt publishes too, but `get_publication` then answers `data: null`. Needs `prompt.publish` (and the Publish grant when restricted).

### `get_publication` — read (§10.6)

`args`: `slug` **required**. `data` `{ id, slug, name, description, cfg_data, version, published_at, published_by, pub_id }`, or `data: null` with `Prompt has no active publication` (never published, deleted, or published while disabled). A prompt whose slug is `runs` can't be read here (§10.2).

### `invoke` — ⚠️ billed run of the saved definition (§10.1)

| `args` key | Notes |
|---|---|
| `slug` | **required** |
| `variables` | values by declared name; checked before queuing |
| `fileVariables` | `{ <file variable>: { mimeType, content (Base64, optional `data:<type>;base64,` prefix), fileName? } }` |
| `run_as_id` | a service account UUID, or `null` for the caller; this tool lists no service accounts, so ask the user |
| `wait` | send `"false"` (answers `202` at once) |
| `timeoutMs` | integer text, clamped 0–55000, default 45000; only if not using `wait` |
| `version` | ignored, never sent: the saved version always runs |

Checks before queuing: prompt exists and is enabled, has `components.template` and `model.provider`, variables valid (all problems joined by `; `), Run As accepted, run identity may view and execute, `concurrency` allows a new run. Files at run: `allowedMimeTypes` / `maxSizeBytes`; `application/pdf` and `image/*` are attached; `.docx` (or the docx MIME type) is converted to PDF (≤ 10 MB) and listed in `convertedFiles`; other types fail the run.

| HTTP | Body | Means |
|---|---|---|
| 200 | run result, `status` `complete` | finished; check `validation.warnings` |
| 202 | `{ status: "processing", job_id, poll_url }` | poll `get_run` with `jobId` = `job_id` |
| 400 / 422 / 502 | run result, `status` `error` | input problem at run / `strict` contract failed / provider error (`AI Provider error: …`) |
| 502 | `{ status: "error", job_id, message }` | ended without a result (`Prompt worker failure: …`, `Canceled before execution`, `Canceled during execution`, `Prompt run failed`) |

Example: `{ "operation": "invoke", "args": { "slug": "summarize-ticket", "variables": { "ticket_text": "I reset my password and now I cannot log in." }, "wait": "false" } }`

### `test_run` — ⚠️ billed run of a definition sent in the call (§10.3)

| `args` key | Req. | Notes |
|---|---|---|
| `promptSlug` | yes | an existing prompt's slug; the run, its permission check, concurrency limits and metrics are recorded against it. Use the prompt being edited; never another prompt's slug unasked |
| `promptId` | yes | that prompt's `id` (recorded, not checked); missing → `promptId is required — save the prompt once before testing` |
| `promptVersion` | no | number, default `1`; send the read's `version` |
| `cfgData` | yes | the definition to run; needs `components.template` and `model.provider` |
| `variables`, `fileVariables`, `run_as_id`, `wait`, `timeoutMs` | no | as `invoke`; send `wait: "false"` |

Outcomes as `invoke` (`Prompt test run failed` when a run ends without a message). Nothing in storage changes. Test runs count in the metrics under `promptSlug`.

### `get_run` — read (§10.2)

`args`: `jobId` **required** (UUID). Always `200`. Not finished: `{ status: "processing", job_id, queued_at, started_at, cancel_requested? }`. Finished: `{ status: "complete", result, job_id, started_at, ended_at, message?, response }` with `result` `success` / `warning` / `error` / `canceled` and `response` = the run result (or `null`). A non-UUID or unknown id → `404` `No prompt run found for id "<jobId>" not found`.

### `get_metrics` / `get_prompt_metrics` — reads (§10.4, §10.5)

- `get_metrics` `args`: `days` (integer text, default `"30"`). `{ status: "ok", period_days, data[] }`, one row per `prompt_slug`, `provider`, `model`: `invocation_count`, `success_count`, `error_count`, `total_tokens_input`, `total_tokens_output`, `total_tokens`, `total_cost` (decimal text), `avg_latency_ms`, `max_latency_ms`.
- `get_prompt_metrics` `args`: `slug` **required**, `days`. `{ status: "ok", slug, period_days, summary, executions[] }`; `executions` = latest ≤ 100 finished runs, newest first (`status`, `result`, `tokens_input`, `tokens_output`, `tokens_total`, `estimated_cost`, `latency_ms`, `provider`, `model`, `created_at`); `summary` covers only those.
- `success_count` excludes runs with warnings; `invocation_count` includes warning and canceled runs; test runs are included (§14.13). Both need `prompt.view` and `prompt.list`.

### `validate_schema` — read-only check before a create card

Only for `create`: `validate_schema_as: "create"` and **exactly** the `args` `create` will be sent; it runs the same checks and writes nothing (tool listing). Leave `confirm_irreversible` out. It checks the call's shape (slug pattern, `item_type`, lengths, types), not the definition: nothing in `cfg_data` is checked. **Only if the live tool lists it**: if `operation` has no `validate_schema`, or a call is refused because `operation` does not accept it, skip validation for the rest of the conversation and go straight to the card; never report that as a payload problem.
- **Passed** (text starts `validation: passed`): show the card for the same `args`; it may carry one muted line from `not_checked` (e.g. "Checked before saving · uniqueness, areas and permissions are checked when it saves").
- **Rejected** (issues with their paths, e.g. `operation "create": args.data.slug: …`): no card. Fix mechanical issues yourself (your own type or format mistake); a fix that changes a value the user gave (their slug, a variable) is asked first; values only the user knows are asked. Validate again; after 3 failed rounds, stop and report.
- A pass never replaces the yes, and the save can still fail (uniqueness, areas, permissions).

## Workflows

**Find / read a prompt.** `get_by_slug` when the slug is known; otherwise `list` with `search` (or `filter` for exact columns), then `get_by_slug`. Report name, slug, version, enabled, the template, variables, model, and `access`.

**Create a prompt.**
1. Gather: name, slug, the system message and template, variables (name, type, required, default), output contract if any, provider and model (ask; never guess), description, areas.
2. S1: `pivotly_check_slug` → `taken`: propose another slug; `unknown`: warning line for the card.
3. Definition check (convention, see "The definition"); ask about anything off.
4. Validate, only if the live tool lists `validate_schema` (otherwise go to step 5): `validate_schema` with `validate_schema_as: "create"` and the exact `create` args. Rejected → fix or ask, validate again; after 3 rounds, stop and report. Passed → step 5.
5. ⚠️ Preview the same payload (a requested change → back to step 3) → Review card (render, then wait).
6. `create` with exactly that payload. On error: report, propose a fix, back to step 3. Never retry unasked.
7. Report the saved `id`, slug, version. Offer: "Test-run it" or "Publish it". STOP.

**Update a prompt.**
1. `get_by_slug` (or `get`) to obtain `id`, current `slug`, `version`, `cfgData`.
2. Build `data` with `item_type`, the current `slug` and only the changed keys; if the definition changes, send the whole edited `cfgData` as `cfg_data`. Run the definition check.
3. No `validate_schema` here: the tool validates only `create`. ⚠️ Preview old → new with the "runs use this at once" warning → Review card (render, then wait).
4. `update`. Report the new `version`; on `access_lost` say the caller can no longer see it. Offer test-run / publish. STOP.

**Test-run a definition.**
1. `get_by_slug` the prompt being edited for `id` and `version` (unsaved prompt → create it first).
2. Collect variable values; definition check on the `cfgData` to send.
3. ⚠️ Preview (billed) → Review card (render, then wait).
4. `test_run` with `wait: "false"`, then follow the run (below).

**Run (invoke) a prompt.**
1. `get_by_slug`: confirm `enabled` is `true`, read the declared `variables`, and the saved `version` that will run.
2. Collect every required variable without a non-null default, and files.
3. ⚠️ Preview (billed; "runs saved version {n}, not the published snapshot") → Review card (render, then wait).
4. `invoke` with `wait: "false"`, then follow the run.

**Follow a run.** `get_run` with `jobId` (= `job_id`). `processing` → tell the user it is still running and check again; after about five checks ask whether to keep checking (convention; the doc only says to poll at a modest interval). `complete` → report `result`, `response.output`, `response.validation` (warnings, `outputContractResult`) and `response.usage.estimatedCost`. `result` `error` with `response: null` → report `message`. If a run call itself timed out before answering, a billed run may already be queued: don't re-run; check `get_prompt_metrics` for a new execution and ask the user.

**Publish a prompt.**
1. `get_by_slug` for the saved version, `enabled`, last modified; `get_publication` for what is published now.
2. ⚠️ Preview the saved version (disabled → warning line) → Review card (render, then wait).
3. `publish`. Then verify with `get_publication`: report `version`, `published_at` (or that it reads as none because the prompt is disabled).

**Delete a prompt permanently.**
1. `get_by_slug` (or `get`) to confirm it is a prompt and get its `id`, `version`; `get_publication` to say whether it is published.
2. ⚠️⚠️ Preview with the "Delete permanently ↗" button → Review card (render, then wait).
3. On the yes only: `delete_permanently` with `args.id` and top-level `confirm_irreversible: true`. A refusal naming `confirm_irreversible` means nothing was sent.
4. Report the deleted slug; past runs and metrics remain.

**Restrict access / change areas.** `update` with `acl_required: true` plus `acl_grant` (`role_id` of a live platform role, `manage: "allow"`), or `area`; same card rules as Update. Needs ACL manage rights (§8.6).

## User phrasing → call

| User says | Call |
|---|---|
| "show my prompts", "find the ticket prompt" | `list` `{ search }` |
| "prompts in the hr area", "unclassified prompts" | `list` `{ area }` / `{ unclassified: true }` |
| "open summarize-ticket", "what variables does it take" | `get_by_slug` |
| "is this valid?", "check before saving" | `validate_schema` `validate_schema_as: "create"` (new prompts) |
| "make a prompt that…" | Create workflow |
| "change the model / temperature / template" | Update workflow (whole `cfg_data`) |
| "turn it off" | `update` `{ enabled: false }` |
| "try it with this text", "test my changes" | Test-run workflow |
| "run it on this ticket" | Run workflow (`invoke`) |
| "did it finish?", "what did it answer?" | `get_run` |
| "make it live", "publish it" | Publish workflow |
| "what is published?" | `get_publication` |
| "how much did prompts cost this week" | `get_metrics` `{ days: "7" }` |
| "how is summarize-ticket doing" | `get_prompt_metrics` |
| "delete it for good" | Delete workflow |

## Errors → next action

| Message / code | Next action |
|---|---|
| `22023` `Slug "<slug>" already exists with item_type …` / `23505` `Slug "<slug>" already exists. …` | slug taken: propose another, re-check with `pivotly_check_slug` |
| `23514` (check constraint) | slug breaks `^[a-z][a-z0-9_-]{0,127}$`: fix and re-validate |
| `FA_NOT_PUBLISHED` | an area code is not a published, active functional area (also a stored one, on update): ask for valid codes or drop it |
| `ACL_MANAGE_GRANT_REQUIRED`, `ACL_GRANT_INVALID` | create without `acl_required: true`; to restrict later send `acl_grant` with a live `role_id` and `manage: "allow"` |
| `ACCESS_DENIED` `prompt.create is required …` / `You can't change this prompt. …` / `prompt.publish is required` / `prompt.delete … is required` | missing permission or grant: tell the user which; don't retry |
| `ACCESS_DENIED` `You don't have access to this item.` | restricted: name `meta.restricted_by` and its `managing_roles` |
| `22023` `Slug mismatch for id …` | send the current slug |
| `CFG_ITEM_LOCKED` | transport-locked: change it where it came from, or the lock must be overridden; stop |
| `NOT_FOUND` / `Config item not found` / `"<slug>" is not a prompt …` | check the slug or id with `list` |
| `Prompt "<slug>" is disabled not found` | offer `update` `{ enabled: true }` (its own card) |
| `… has invalid configuration (missing template)` / `… incomplete model settings (need provider)` / `cfgData is missing a template` | fix the definition; offer an `update` |
| `Required variable "<name>" is missing`, `Expected <type> for "<name>", got <type>`, `Value "<value>" not in allowed values: …` | ask for the value; new card |
| `Prompt run could not be queued` / `Prompt test run could not be queued` | `concurrency` limit: wait for the active run or the gap, then ask before running again |
| `22P02` / `22003` on a run | the saved `concurrency` values are malformed: fix them with `update` |
| `You do not have the prompt.execute permission.`, `RUN_AS_*` codes | permission or Run As problem (§3.5): report; ask for another `run_as_id` or run as the caller |
| `ACCESS_DENIED` `The identity the job runs as may not execute this item` / `22023` `item_slug "…" not found in …` | run identity lacks execute / view on the prompt |
| run result `422`, `outputContractResult` `failed` | model output failed the strict JSON check: show `validation.warnings`; suggest `retryOnFailure` or a clearer template |
| run result `502` `AI Provider error: …` | provider refused (often provider/model values): report; ask before re-running |
| `500` `Internal server error` on a run | `variables` not an array, or a server fault: check the definition |

## Pitfalls

- `invoke` never runs the published snapshot; publishing does not change what runs, and an unpublished prompt runs (§14.4).
- `update` with `cfg_data` replaces the whole definition; a fragment wipes the rest (§14.3).
- `update` to an unknown id creates a new prompt (§8.6).
- A strict JSON contract with `retryOnFailure: true` answers `200` even when the retry fails: check `validation.outputContractResult` (§14.10).
- A run whose worker stops responding is queued again and can call the provider twice for one `job_id` (§14.11).
- No cancel in this surface (§14.14).
- Every update re-checks stored `area` codes; an unpublished area blocks all updates until `area` is changed (§14.15).
- `filter` rows come in database order; `list` is the sorted, counted alternative (§5.1).
- Slug `runs`: `get_prompt_metrics` and `get_publication` can't read it (§14.18).
- `filter` `enabled` / `isDeleted` take a JSON boolean (recommended) or `true` / `1` / `false` / `0` text in any letter case; the tool refuses any other text, such as `yes` or `on`, before the call (§8.1). `isDeleted: true` matches nothing, because deleted prompts are removed physically.
- Gaps not documented: allowed `model.provider` / `model.model` values and provider error texts (§14.1); how the tool flags a non-2xx answer; what an `invoke` / `test_run` that outlives the server's ~30 s wait returns (use `wait: "false"` to avoid it); where a `run_as_id` comes from.
