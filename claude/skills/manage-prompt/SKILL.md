---
name: manage-prompt
description: Find, read, list, create, update and disable (soft_delete) Pivotly prompts (configuration items of item_type prompt whose cfg_data holds a template, variables, an optional output contract and model settings), invoke a saved prompt and poll its run, test-run an unsaved draft, and read token, cost and latency metrics through the Pivotly MCP tool operation_prompt. Use it whenever someone mentions a Pivotly prompt, a prompt template, an AI prompt run or prompt usage and cost, even without naming Pivotly, e.g. create a prompt that classifies support tickets, change the template of ticket-classifier, add a variable to the prompt, run the ticket classifier on this text, is my prompt run done yet, try this draft before saving it, add a test case, run the saved test cases, how much did our prompts cost this week, disable that prompt, Prompt is disabled not found, missing template, Prompt run could not be queued, Output is not valid JSON, Expected number got string.
category: core
---

```skill
category: core
```

# Manage Pivotly prompts

Drive the whole prompt lifecycle through one MCP tool, `operation_prompt`: author prompts, run them, test-run drafts, poll runs and read usage metrics.

`§` numbers cite the internal Prompt API reference (revision 2026-10-21). That document is **not shipped** with this plugin; everything needed to act is below.

## Safety / confirmation policy

- **Only the MCP tool.** Every action goes through `operation_prompt`. Never call the REST API directly, build URLs or use curl; REST paths below are citations only.
- **Never handle credentials.** Never ask for, accept or send tokens, hosts, tenant ids or keys. The tenant comes from the MCP connection (`x-tenant-id` request header); request headers are not tool inputs.
- **Confirm every write and every run.** `create`, `update`, `soft_delete`, `invoke` and `test_run` each get their own ⚠️ Review card, and the call happens only after the user approves that card. All other operations are reads and may be called freely.
- **One approval covers one call, never a chain.** The stages are: author (`create`, `update`, `soft_delete`) → run (`test_run`, `invoke`). "Create it and run it" or "fix the template and test it" is two cards; the second is shown only after the first result is on screen. "Create X" ends after `create`: report the saved result, then *offer* a run with a sample input.
- **The one exception: a batch of saved test cases.** When the user asks to run several saved test cases, one batch card may list every run (case name, the exact variables after conversion, the definition and version used) and the number of paid runs. A yes covers exactly those listed runs, in that order, and nothing else. Never extend a batch on your own; a user's "don't ask me again" applies only to a batch card they have seen.
- **Send exactly what the card shows.** Build the payload before the card and send that payload unchanged after the yes. Never re-read and rebuild after approval. If you must re-read (for example, before the next card of a series) and the stored prompt changed (`version` moved), say so and show a new card.
- **Writes take effect immediately.** Prompts have **no publish step** (§9): the next run uses the current stored `cfg_data`. Never promise a later review step. A run already queued keeps the `cfg_data` it was queued with.
- **Every run costs money and is never retried blindly.** `invoke` and `test_run` each queue a **new paid AI run**; there is no idempotency key and no cancel operation. After a `202`, poll `get_run` with the returned `job_id`; never call `invoke` or `test_run` again for the same request. A failed run is re-run only on a new card and a new yes.
- **Never let a run outlive the connection.** Always send `timeoutMs` `"25000"` or less, or `wait` `"false"`, on `invoke` and `test_run` (see Shared mechanics).
- **Never guess ids or slugs.** Use an `id` or `jobId` only when a tool result in this conversation returned it; use a slug only when the user stated it or a result returned it. Ids must be UUIDs; `itemType` and `item_type` are always `"prompt"`. If a name matches several prompts, or none, ask.
- **Read before update.** Read the prompt (`get` by id, or `get_by_slug`) in this conversation before any `update`, and use the `id` that read returned: an `update` to an unknown id **creates** a new prompt with that id (§8.6).
- **Resolve gaps before the card.** Ask for any missing value (slug, provider, model, variable values) first; the card shows the final payload, never a placeholder.
- **Never retry a failed save unchanged.** Save rejections come back as HTTP 500 with a literal message but are not transient (§11); fix the payload, show a new card, then call.
- Every ⚠️ step renders the Review card with `show_widget`; Markdown only when that tool is unavailable or the call fails.

## Review card

Every ⚠️ step shows this card and waits for the reply. Never call the tool before it.

**Render procedure (required, in this order):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]` (platform `desktop` unless the client is mobile), silently.
3. Call `show_widget` with the HTML card below and a specific `title` such as `review_create_prompt_ticket_classifier` or `review_invoke_ticket_classifier`.
4. End the turn. Don't restate the card in prose (one short line at most). Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback. Never put `<details>` or HTML in the fallback.

**Plain words** (visible summary and All settings only; Markdown preview and JSON keep exact names)

| Source value | Say |
|---|---|
| variable `type` `string` / `number` / `boolean` | Text / Number / Yes/No |
| `json` / `list` / `file` | JSON object or array / List / File |
| variable `required: true` | required |
| variable `default` | default `<value>` |
| variable `enum` | one of `<values>` |
| `fileConstraints.allowedMimeTypes` / `maxSizeBytes` | only `<types>` / up to `<n>` bytes |
| `outputContract.type` `text` / `markdown` / `json` | Output text / Markdown / JSON |
| `validationMode` `strict` / `warn` / `none` | strict check / warnings only / not checked |
| `retryOnFailure: true` | retry once on a strict failure |
| `components.system` enabled with content | System message on |
| `fewShotExamples` with n items | n examples |
| `concurrency.single_active_enabled: true` | one run at a time |
| `concurrency.min_seconds_between_jobs: n` | at least n s between runs |
| `execution_limits.enabled` + `max_concurrent_runs: n` | at most n runs at once |
| `enabled: false` on the prompt | disabled |
| `wait` `"false"` / `timeoutMs` `"25000"` | return at once, then poll / wait up to 25 s, then poll |

`model.provider` and `model.model` are shown as written; the doc does not explain their values.

**Icon:** prompt → `ti-message-chatbot` (Tabler outline), for every operation.

**Visible part per operation:**

| Operation | Title · subtitle | Summary (header row) | Settings line | Warning line | Proceed button |
|---|---|---|---|---|---|
| `create` | `name` (else slug) · "New prompt · {description or slug}" | "Field" \| "Type · options", one row per `variables[]` entry | "Model {provider} / {model} · {output contract} · {system message, examples, queue settings}" | "The slug {slug} is permanent: it cannot change and stays taken even after disable." | Create prompt ↗ |
| `update` | `name` · "Update · version {v} → {v+1}" | as create; mark rows ` · new`, ` · changed`, ` · removed` against the stored `cfgData` | as create, then "Changed: {template, system message, output contract, model, test cases, …}" naming every changed part outside `variables` | "Replaces the whole stored definition; the next run uses it at once." Add "Re-enables the prompt." when `enabled: true` is sent to a disabled prompt. | Update prompt ↗ |
| `soft_delete` | `name` · "Disable · version {v} → {v+1}" | "Setting" \| "Value": Slug, Current version, Enabled now → after (Yes → No) | — | "Runs are refused while disabled. It stays readable and listed, its slug stays taken; re-enable with an update." | Disable prompt ↗ |
| `invoke` | `name` (else slug) · "Run · version {v} as stored now" | "Setting" \| "Value": one row per variable and file sent (text values shortened to ~80 characters; files as type and size) | "Model {provider} / {model} · {wait plain words}" | "Starts a new paid AI run that cannot be cancelled here." | Run prompt ↗ |
| `test_run` | `{promptSlug}` · "Test run · draft, not saved" (or "Test run · stored version {v}" when the draft is the unchanged stored definition) | as invoke | "Model {provider} / {model} from the draft · {wait plain words} · queue settings of the stored {promptSlug}" | "Starts a new paid AI run; it counts in metrics." | Test prompt ↗ |
| test-case batch (`test_run` × n) | `{promptSlug}` · "Run {n} test cases · version {v}" | "Case" \| "Variables sent": one row per case, values shortened, converted values marked ` · converted`, skipped cases marked ` · skipped: {reason}` | "Model {provider} / {model} · {output contract} · {wait plain words} · up to {n} paid runs, one after another (a case refused with 400 is not charged)" | "Starts up to {n} paid AI runs that cannot be cancelled here." | Run {n} tests ↗ |

On `create`, `update` and `test_run` the full template text (and system message) goes in All settings under "Prompt text", unshortened. On `invoke`/`test_run` the full variable values go in All settings.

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
    <i class="ti ti-message-chatbot" style="font-size:20px;margin-top:2px;color:var(--text-secondary)" aria-hidden="true"></i>
    <div>
      <p style="margin:0;font-weight:500">{Target display name}</p>
      <p style="margin:0;font-size:13px;color:var(--text-secondary)">{What happens} · {description}</p>
    </div>
  </div>
  <div style="border-top:0.5px solid var(--border);margin:14px 0 12px"></div>
  <div style="display:grid;grid-template-columns:1fr 1fr;row-gap:8px;font-size:13px">
    <span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">{Field or Setting}</span><span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">{Type · options or Value}</span>
    <span style="color:var(--text-secondary)">{Label}</span><span style="font-weight:500">{Plain type · flags, or value}</span>
  </div>
  <p style="font-size:13px;color:var(--text-secondary);margin:14px 0 0">{settings line}</p>
  <p style="font-size:13px;color:var(--text-warning);margin:6px 0 0">{warning, one line}</p>
  <div style="display:flex;gap:8px;margin-top:14px">
    <button onclick="sendPrompt('Yes, {operation} {target}')">{Verb} prompt ↗</button>
    <button onclick="sendPrompt('I want to change something in {target}')">Request changes ↗</button>
  </div>
</div>
<details class="rc-panel"><summary>All settings</summary>
  <p class="rc-group">{Group: Identity, Prompt text, Variables, Output contract, Model, Queue settings, Run options}</p>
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
- **All settings:** every other value, nothing left out, one label | value row each, grouped: Identity (slug, name, description, full_path, parent_item_id, enabled, id), Prompt text (template, system message, few-shot examples), Variables (one row per variable with every property), Output contract, Model (every `model` key), Queue settings (`concurrency`, `execution_limits`), Run options (`wait`, `timeoutMs`, each variable value, each file's `mimeType` and size). Keys the run never reads (`schemaVersion`, `format`, `testCases`, `tags`, `notes`, `exampleOutputFiles`) go in Identity under "Stored only".
- **Markdown preview:** rendered tables with exact names in `<code>`: one for `variables[]` (`name`, `type`, `required`, `default`, `enum`, `fileConstraints`), one for `model`, one key | value table for the remaining keys (`components.template.content` in full). "—" for unset.
- **JSON:** the exact `{ "operation", "args" }` that will be sent.

Example visible part (create): `ti-message-chatbot` · "Ticket classifier" · "New prompt · Classifies support tickets"; rows ticket_text → "Text · required", categories → "Text · default bug, question, feature-request"; settings "Model example-provider / example-model · Output JSON, strict check, retry once on a strict failure · System message on"; warning about the permanent slug; buttons "Create prompt ↗" and "Request changes ↗".

**Markdown fallback (only when the render procedure can't run):**
> **{Target display name}**
> {What happens} · {description}
>
> | Field | Type · options |
> |---|---|
> | {Label} | **{Plain type · flags, or value}** |
>
> {settings line} · {warning}
>
> Reply **yes** to {verb} the prompt, **change** to adjust something first, or **show settings** / **show markdown** / **show JSON** to see more.

On request: settings as a two-column Markdown table (Setting | Value), markdown as Markdown tables with exact names in backticks, JSON in a fenced `json` block.

## Mental model

- A **prompt** is a configuration item with `item_type` `prompt`, an `id` (UUID) and a `slug` unique across **all** configuration items of every type. Its `cfg_data` holds `components` (template, optional system message, output contract, few-shot examples), `variables`, `model` settings and optional queue settings.
- Saving (`create`, `update`, `soft_delete`) stores a new **version** (1 on create, +1 on every save, the disable included). Nothing inside `cfg_data` is checked at save: a prompt that cannot run still saves, and problems show up only on `invoke` or `test_run` (§6.3).
- **Run** (`invoke`) renders the stored template with the caller's `variables`, sends it to an AI provider, checks the output contract and records the run. It is a queued job: the call waits up to `timeoutMs`, then returns `202` with a `job_id` to poll with `get_run`.
- **Test** (`test_run`) runs a draft `cfgData` without saving it, but needs an existing stored prompt (`promptSlug`, `promptId`) whose queue settings apply.
- **Measure** (`get_metrics`, `get_prompt_metrics`) reads tokens, cost and latency of finished runs, test runs included.
- `soft_delete` only **disables** (`enabled: false`): the prompt stays readable, listed, and keeps its slug; `invoke` is refused; `update` with `enabled: true` re-enables it. Nothing removes a prompt.

## Prerequisites

- The Pivotly MCP connector must be connected and signed in. On a 401 (for example `meta.code` `USER_NOT_IN_IAM`, "Authenticated user was not found in IAM"), ask the user to reconnect or re-authorize the connector; never retry with other credentials.
- Permissions, object type `prompt` (§7.1): `list` (`filter`, `list`), `view` (`get_by_slug`, `get`), `view` or `list` (`get_metrics`, `get_prompt_metrics`), `create`, `change` (`update`), `delete` (`soft_delete`), `run` (`invoke`, `get_run`, `test_run`). A 403 body is `{"error":"Authorization failed. You don't have access to perform this action."}`: name the missing verb and stop.
- Allowed `model.provider` and `model.model` values come from the AI provider service and are **not documented**. Take them from the user or from an existing prompt's `cfgData.model`; never invent them. When suggesting one, prefer a model with recent successful runs: `get_metrics` rows with `success_count` > 0 (parse their `model` text, see Usage). A model the service cannot serve still saves, then fails every run with 502 `AI Provider error: … [HTTP_502]` and zero tokens.

## Tool: `operation_prompt`

Call shape: `{ "operation": "<one of 12>", "args": { ... } }`. `operation` is required; `args` defaults to `{}` and accepts only the keys listed per operation (unknown keys are refused). The listing carries no `annotations` and no `outputSchema`: side effects below come from the reference doc, and results are the raw API response (`upstream_status`, then the body) with the body shapes given per operation. `isError` is set on a non-2xx status or an envelope with `error: true`.

| Operation | Effect | Stage |
|---|---|---|
| `filter`, `get_by_slug`, `get`, `list`, `get_run`, `get_metrics`, `get_prompt_metrics` | read | — |
| `create` ⚠️ (slug taken for good), `update` ⚠️, `soft_delete` ⚠️ | new version, live at once | author |
| `invoke` ⚠️, `test_run` ⚠️ | new paid AI run | run |

### `filter` — exact column filter (§8.1)
| Arg | Type | Req. | Notes |
|---|---|---|---|
| `itemType` | `"prompt"` | yes | Only `"prompt"` is accepted. |
| `id`, `createdBy`, `modifiedBy`, `parentItemId` | string (UUID) | no | Exact match. |
| `slug`, `name`, `description`, `fullPath` | string | no | Exact match. |
| `version`, `depth` | number | no | Exact match (`version` also accepts `"latest"` in the schema; use a number here). |
| `enabled`, `isDeleted` | boolean or text (`true`/`false`/`1`/`0` any case, `yes`/`no`/`on`/`off`/`t`/`f`/`y`/`n`) | no | `isDeleted` is always `false` for prompts. |
| `page` | integer ≥ 1 | no | Default 1. |
| `limit` | integer ≤ 100 | no | Default 25; `0` returns nothing; negative removes the cap but fails with `page` ≥ 2. |

Output: `data` = array of prompt records (camelCase, §6.1); no total, no defined order. Example: `{ "operation": "filter", "args": { "itemType": "prompt", "slug": "ticket-classifier" } }`.

### `get_by_slug` / `get` — read one prompt (§8.2, §8.3)
Args: `get_by_slug` → `slug` (required); `get` → `id` (required, UUID). Output: `data` = one prompt record. Errors: 404 `prompt with slug "<slug>" not found`; 404 `Config item not found`; 404 `Config item type mismatch: expected prompt, got <type> not found` (the id is another type).

### `list` — paginated, sorted, searchable (§8.4, §5.2)
| Arg | Type | Notes |
|---|---|---|
| `fetchType` | `"paginated"` \| `"list"` | Default `paginated`; `list` returns every row and ignores `page`/`pageSize`. |
| `page` | integer ≥ 0 | **0-based**, default 0. |
| `pageSize` | integer 1–100 | Default 25. |
| `slugContains` | string | Case-insensitive substring of `slug`. |
| `search` | string | Case-insensitive substring of `name` or `slug`. |
| `sortModel` | `[{ "field", "sort": "asc" \| "desc" }]` or its JSON text | Default order `createdAt` descending. |
| `filterModel` | `{ items?, logicOperator?, quickFilterValues?, quickFilterLogicOperator? }`, a bare array of items, or its JSON text | Item `{ "field", "operator", "value"? }`. |

Fields for sort and filter: `id`, `itemType`, `isDeleted`, `version`, `enabled`, `parentItemId`, `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`. Operators: `contains`, `doesNotContain`, `startsWith`, `endsWith`, `equals`/`is`/`=`, `doesNotEqual`/`not`/`!=`, `>`, `>=`, `<`, `<=`, `after`, `onOrAfter`, `before`, `onOrBefore`, `isEmpty`, `isNotEmpty`, `isAnyOf`. Logic operators `and` | `or` (default `and`).

Output: `data` array plus `pagination` `{ page, page_size, total_records }`. Example: `{ "operation": "list", "args": { "search": "ticket", "sortModel": [{ "field": "modifiedAt", "sort": "desc" }] } }`.

### `create` ⚠️ (§8.5)
Confirm with the Review card first. Args: `data` (required), `parameters` (optional `{}`; never send an `id`).

| `data` key | Type | Req. | Notes |
|---|---|---|---|
| `slug` | string | yes | `^[a-z][a-z0-9_-]{0,127}$`, unique across all configuration items; permanent. By convention prompts use a `pmt-` prefix (agent prompts `agt-`): suggest `pmt-<name>` unless the user gives a slug. A `get_by_slug` 404 only rules out a prompt; another item type can still hold the slug (create then fails with 500). |
| `item_type` | string | yes | `"prompt"`. |
| `cfg_data` | object | yes | The full definition (see cfg_data below). Not validated at save. |
| `name` | string ≤ 255 | no | Omitted or `""` → the slug. |
| `description` | string ≤ 1000 \| null | no | |
| `parent_item_id` | string (UUID) | no | Existence not checked; cannot be cleared later. |
| `full_path` | string ≤ 500 | no | Omitted or `""` → the slug. |
| `enabled` | boolean \| null | no | `null` → `true`. |
| `version` | integer > 0 | no | Ignored (new prompts get version 1). |
| `id` | — | never | Refused on create. |

Output (201): `data` = saved record in **snake_case** (§6.2); `meta` `{ "action": "insert", "id", "slug", "version": 1, "item_type": "prompt" }`. Errors: 500 `Slug "<slug>" already exists with item_type "<existing type>"; cannot save as "<item_type>".`; 500 `Slug "<slug>" already exists. Provide _parameters.id to update the existing record (id=<existing id>).` (suggest `get` + `update` of that id instead); 500 naming a slug-format constraint; 400 with `details[]` (`invalid_type`, `too_small`, `too_big`, `invalid_format`, `invalid_value`).

### `update` ⚠️ (§8.6)
A **full resubmission**. Confirm with the Review card first. Args: `id` (required, UUID), `data` (required), `parameters` (optional `{ id }`, must equal `id`).
- `data.slug` = the **current** slug; `data.item_type` = `"prompt"`; `data.cfg_data` = the **complete** definition, which replaces the stored one as a whole (no merge). Build it from the stored `cfgData` returned by `get` plus the user's change.
- Optional, omit to keep: `name` (not blank), `description` (`null` or blank clears it), `parent_item_id`, `full_path` (not blank), `enabled` (boolean; `null` fails; `true` re-enables). `version` is ignored; `data.id`, if sent, must equal `id`.
- No version check: last write wins. An unknown `id` creates a new prompt (`meta.action` `insert`).

Output (200): saved record (snake_case); `meta` `{ "action": "update", "id", "slug", "version", "item_type": "prompt" }`. Errors: 400 `ID mismatch between URL and body.`; 500 `Slug mismatch for id <id> (existing="<slug>", provided="<slug>")`; 500 `Item type conflict for slug "<slug>" (existing="<type>", provided="<type>")`; 500 naming a not-null constraint (blank `name`/`full_path` or `enabled` `null`); the 400 rows of create.

### `soft_delete` ⚠️ (§8.7)
Disables the prompt. Confirm with the Review card first. Args: `id` (required, UUID); `data` optional and normally omitted (if sent: `slug` must equal the stored slug; `cfg_data` replaces the stored one; `name`, `description`, `parent_item_id`, `full_path` apply as on update; `item_type`, `enabled`, `version`, `id` are ignored). Output (200): saved record with `enabled: false`, `is_deleted: false`, version +1. Errors: 404 `Config item not found`; 404 type mismatch as `get`; 500 `Slug mismatch for id …`.

### `invoke` ⚠️ (§10.1)
Runs the **stored** prompt. Confirm with the Review card first; one card = one run.

| Arg | Type | Req. | Notes |
|---|---|---|---|
| `slug` | string | yes | Prompt to run. |
| `variables` | object | per prompt | Values for non-file variables, keyed by variable `name`. |
| `fileVariables` | `{ <name>: { content, mimeType, fileName? } }` | per prompt | `content` base64 (a `data:<type>;base64,` prefix is tolerated), `mimeType` required; `fileName` is not sent. `application/pdf` and `image/*` go as attachments, others as text. |
| `timeoutMs` | integer text | no | Always send `"25000"` or less (default 45000 would outlast the connection). `"0"` returns `202` at once. |
| `wait` | text | no | `"false"` returns `202` at once. |
| `version` | number \| `"latest"` | no | Ignored and not sent: the current stored definition always runs. |

Output: 200 run result `{ status: "complete" | "error", promptId, promptVersion, output, usage { provider, model, tokensInput, tokensOutput, tokensTotal, estimatedCost, latencyMs }, validation { outputContractResult: "passed" | "failed" | "skipped", warnings[] }, jobId }`; or 202 `{ "status": "processing", "job_id", "poll_url" }` → poll `get_run` with `jobId` = `job_id`. With a `json` output contract, `output` is the **parsed** JSON value, not text. `estimatedCost` comes from the AI provider service and is `0` when it has no price for the model: report "cost not recorded", never "free".

Errors → next action (never re-invoke on your own):

| Status · message | Meaning → next action |
|---|---|
| 404 `Config item not found` / `"<slug>" is not a prompt (found <type>) not found` | Wrong slug → find the prompt with `list`. |
| 404 `Prompt "<slug>" is disabled not found` | Disabled → offer an `update` with `enabled: true` (own card). |
| 400 `Prompt "<slug>" has invalid configuration (missing template)` / `… has incomplete model settings (need provider)` | Fix `cfg_data` with `update`. Nothing was queued. |
| 400 variable messages joined by `; ` (e.g. `Required variable "<name>" is missing`, `Expected number for "<name>", got string`, `Value "<value>" not in allowed values: …`, `Required file variable "<name>" is missing`) | Ask for the right values; nothing was queued. Values are never converted: `"3"` for a Number, `"true"` for Yes/No or `"a, b"` for a List is refused; `""` counts as missing. |
| 400 `Prompt run could not be queued` | Queue settings refused it (one run at a time, or too soon). Tell the user; nothing was queued. |
| 400 run-result body, `status` `error` | File type/size constraint failed during the run (`File type "<mimeType>" is not allowed for "<name>". Allowed: …`, `File "<name>" exceeds the maximum size of <n> bytes`). |
| 422 run-result body | Strict output contract failed (`Output is not valid JSON`, `Missing required field: <name>`). The run was paid; show the warnings, suggest fixing the template or contract. |
| 502 warning `AI Provider error: …` | Provider error, timeout or unreachable. `[HTTP_502]` with zero tokens usually means the service cannot serve this `model`: suggest a model with recent successful runs (Prerequisites). Report it; ask before running again. |
| 502 `{ status: "error", job_id, message }` | `Canceled before execution`, `Canceled during execution`, `Job is missing its cfg_data snapshot`, `Prompt worker failure: <text>` (e.g. `components.template.content` missing), `Prompt run failed`. Report; ask. |
| 500 `Internal server error` | E.g. `cfg_data.variables` is not an array, or a malformed `concurrency` value → fix with `update`. |

Example: `{ "operation": "invoke", "args": { "slug": "ticket-classifier", "variables": { "ticket_text": "The login button does nothing on Safari." }, "timeoutMs": "25000" } }`.

### `get_run` — poll a run (§10.2)
Args: `jobId` (required, UUID; the `job_id` from `invoke`/`test_run`, or `jobId` of a finished result). Output (always 200): unfinished → `{ status: "processing", job_id, queued_at, started_at }` (`started_at` `null` until picked up; `cancel_requested: true` may appear); finished → `{ status: "complete", result: "success" | "warning" | "error" | "canceled", job_id, started_at, ended_at, message?, response }`, where `response` is the run result of `invoke` without `jobId` (or `null`). A finished `result: "error"` is still HTTP 200: read `response.validation.warnings` and `message`. `queued_at`, `started_at` and `ended_at` are UTC text like `2026-10-20 23:38:59.943176+00`, not ISO 8601. Error: 404 `No prompt run found for id "<jobId>" not found`.

### `test_run` ⚠️ (§10.3)
Runs a **draft**, nothing saved. Confirm with the Review card first.

| Arg | Type | Req. | Notes |
|---|---|---|---|
| `promptSlug` | string | yes | Slug of an **existing stored** prompt; its queue settings apply. Its `enabled` flag is not checked. |
| `promptId` | string | yes | Normally the stored prompt's `id`; echoed back. |
| `cfgData` | object | yes | The draft, shaped like `cfg_data`; needs `components.template` and `model.provider`. Variables are checked against `cfgData.variables`. |
| `promptVersion` | number | no | Echoed back; default 1. |
| `variables`, `fileVariables`, `wait`, `timeoutMs` | as `invoke` | no | Same `timeoutMs` rule: `"25000"` or less, or `wait` `"false"`. |

Output and finished-run errors: as `invoke` (fallback message `Prompt test run failed`); the run counts in metrics. Errors: 400 `promptSlug is required`; 400 `promptId is required — save the prompt once before testing` (create first, on its own card); 400 `cfgData is missing a template`; 400 `cfgData has incomplete model settings (need provider)`; 400 `Prompt test run could not be queued`; 500 starting `item_slug "<promptSlug>" not found in` (no such item). If `promptSlug` names a non-prompt item the run never starts and `get_run` returns 404.

### `get_metrics` / `get_prompt_metrics` — usage (§10.4, §10.5)
Args: `days` (integer text, default `"30"`; `"0"` or negative → empty); `get_prompt_metrics` also needs `slug` (an unknown slug returns zero counts; a prompt whose slug is `runs` cannot be addressed).
- `get_metrics` → `{ status: "ok", period_days, data: [{ prompt_slug, invocation_count, success_count, error_count, total_tokens_input, total_tokens_output, total_tokens, total_cost, avg_latency_ms, max_latency_ms, provider, model }] }`, most runs first. `total_cost` is a 6-decimal string.
- `get_prompt_metrics` → `{ status: "ok", slug, period_days, summary { invocation_count, success_count, error_count, total_tokens, total_cost, avg_latency_ms }, executions: [{ status, result, tokens_input, tokens_output, tokens_total, estimated_cost, latency_ms, provider, model, created_at }] }` — only the **100 most recent** finished runs, newest first, and the summary covers only those. `summary.total_cost` is a **number**; `estimated_cost` is text. `created_at` is UTC text like `2026-10-15 15:27:27.760892+00`.
- **`provider` is always `null` and `model` is the run's whole model settings as JSON text** (e.g. `"{\"model\": \"gpt-5-chat\", \"provider\": \"azure_openai\", \"maxTokens\": 8000, …}"`): parse `model` to get the provider and model name. `get_metrics` rows are split per distinct settings object, so one prompt can have several rows (a changed `maxTokens` starts a new one).
- **Per-prompt figures:** add rows up by `prompt_slug` (counts and tokens summed; average latency weighted by `invocation_count`; max latency = the largest) before ranking or totalling.
- **Cost `0` means not priced** by the AI provider service, not free. When every cost is 0, say "cost not recorded" and report tokens instead.
- `invocation_count` includes `warning` and `canceled` runs, which are in neither `success_count` nor `error_count`. Test runs are included.

## cfg_data (§6.3)

Checked only at run time, never at save. Keys the run never reads (`schemaVersion`, `format`, `testCases`, `tags`, `notes`, `components.template.format`, `components.exampleOutputFiles`, variable `description`/`example`) are stored only.

| Key | Needed to run | Rules |
|---|---|---|
| `components.template.content` | yes | Text with `${name}` placeholders (letters, digits, `_`); objects/arrays are inserted as JSON text; unresolved placeholders stay as written. Missing or not text → worker failure (502). |
| `components.system` `{ enabled, content }` | no | Used only when `enabled` is truthy and `content` is non-empty. Placeholders work here too. |
| `components.outputContract` `{ type, schema, validationMode, retryOnFailure }` | no | `type` `text` \| `markdown` \| `json`; only `schema.required` (top-level names) is checked; `validationMode` `strict` \| `warn` \| `none` (any other value acts as `warn`). |
| `components.fewShotExamples` `[{ input, output }]` | no | Sent as user/assistant pairs before the template. |
| `variables[]` `{ name, type, required?, default?, enum?, fileConstraints? }` | if declared | `type` `string` \| `number` \| `boolean` \| `json` \| `list` \| `file`. Must be an array (otherwise every run fails with 500). |
| `model` `{ provider, model, temperature?, maxTokens?, topP?, frequencyPenalty?, presencePenalty?, responseFormat? }` | `provider` yes | `responseFormat` `text` \| `json_object` \| `markdown`. Other keys are stored, not sent. |
| `testCases[]` `{ _id, name, variables }` | no | Stored only (see Test cases). |
| `concurrency` `{ single_active_enabled, min_seconds_between_jobs }` | no | Must be a boolean / an integer, or every run fails with 500. |
| `execution_limits` `{ enabled, max_concurrent_runs }` | no | Malformed values can leave runs queued forever (calls only return 202). |

**Defaults on create** when the user does not say (show them on the card; they are not invented values):
- Copy `model` from an existing prompt with recent successful runs on the chosen model (its `temperature`, `maxTokens`, `responseFormat`), after the user picks the model.
- With a `json` output contract, set `model.responseFormat` to `"json_object"`, as the JSON prompts in the workspace do.
- Output contract: `json` → `validationMode` `"strict"`, `retryOnFailure` `true`; plain text → no contract.

The contract only checks that each `schema.required` name is present, not its value. When the user asks for a field with fixed values (e.g. urgency low or high), say that the check cannot enforce the allowed values and put them in the template text.

Output contract outcomes: no contract → `skipped`; `none`, `text`, `markdown` → `passed`; `json` failure in `warn` mode → run `complete`, `passed`, messages in `warnings`; `strict` without retry → `error`, `failed`, HTTP 422; `strict` with `retryOnFailure` → one retry, always HTTP 200 (`failed` if the retry also fails), warnings end with `Retry attempted`, tokens and cost summed over both attempts.

## Test cases (§6.3.6)

- Stored in `cfg_data.testCases` as `[{ "_id", "name", "variables" }]`; the Portal editor makes `_id` like `_1786700000001_1` (`_` + milliseconds + `_` + position). No operation runs them: each case is one `test_run`.
- **Add or change test cases** with `update`, sending the complete `cfg_data` with the new `testCases` array. Store values with their declared types (`3`, `true`, `["a","b"]`), not text.
- **Run a case:** `test_run` with `promptSlug` / `promptId` = the stored prompt, `promptVersion` = its `version`, `cfgData` = its stored `cfgData` unchanged, and the case's variables **after conversion**. Running works while the prompt is disabled.
- **Convert before running.** The Portal stores typed values as text and blanks as `""`, and the run never converts them (a stored `"3"` for a Number is refused with 400). Per declared type:
  - Number: `Number(text)`.
  - Yes/No: `true` / `false`.
  - List: a JSON array, or the text split on commas with each item trimmed.
  - A value outside the variable's `enum` is not converted: run it as stored (the platform refuses it with a free 400) and mark it ` · not an allowed value` on the card.
  - JSON: the parsed JSON text.
  - A blank optional value is left out. A blank required value, or text that cannot be converted, means: ask the user, or mark the case skipped with the reason.
  - File variables store `""`: ask for the file (base64 + `mimeType`) or skip the case.

  Show every converted value on the card.
- **Pass / fail.** Test cases store no expected output. A case **passes** when the run completes and `outputContractResult` is `passed` (or `skipped` with no contract), and **fails** on a 400 (refused, nothing queued), a 422, a 502 or `result: "error"`. Show the output of each case so the user can judge correctness.

## Shared mechanics

- **Name styles are mixed, by layer — copy them as shown.** Read results (`filter`, `get_by_slug`, `get`, `list`) are camelCase (`cfgData`, `fullPath`, `parentItemId`); save bodies and save responses are snake_case (`cfg_data`, `full_path`, `parent_item_id`, `item_type`); `test_run` args are camelCase (`promptSlug`, `cfgData`); run bodies mix `jobId` (200 result) with `job_id` (202 and `get_run`); metrics are snake_case. Converting a read record into an `update` means renaming `cfgData` → `cfg_data`, `fullPath` → `full_path`.
- **`parentItemId` reads back as `null`** even when a parent is stored; the save responses show the real `parent_item_id`.
- **Waiting and polling (§10, §7.4).** The server stops waiting for the platform after 30 s, while a run may wait up to 55 s. So: send `timeoutMs` `"25000"` (my default) or `wait` `"false"` for long runs. On `202`, poll `get_run` with `job_id` every few seconds (my convention), telling the user it is still running. Real prompts often take 15–60 s and sometimes about 2 minutes, so keep polling for about 3 minutes, then stop and offer to check again later. If an `invoke`/`test_run` call fails with a connection timeout and no `job_id`, the run may still be queued and billed: do not call again; check `get_prompt_metrics` for it later.
- **Envelope (§4).** Authoring results: `{ data, meta, status, error, message?, pagination? }`; errors `{ data: null, meta, status, error: true, message, details? }` with `details[]` `{ field, message, code }`. Run and metrics operations return their own bodies (above). 403s are a bare `{ "error": … }`.
- **Save rejections are 500** with the literal message (slug in use, slug format, slug or type change, blank required columns): branch on the message text, fix, re-card.

## Workflows

**Find a prompt.** `get_by_slug` when the slug is known; otherwise `list` with `search` (name or slug) and show matches (slug, name, version, enabled, modifiedAt). Ask when several match.

**Create a prompt.** (1) Gather the template text, variables and model `provider`/`model` (Prerequisites), and suggest a `pmt-` slug and a name. Check the slug is free with `get_by_slug`. Apply the Defaults on create for anything the user leaves open and show them on the card instead of asking about each one. (2) ⚠️ `create` → Review card (render, then wait). (3) Report `meta.id`, slug and version 1. **STOP.** Offer: "Run it with a sample input?" (costs a run). On yes, ask for the sample, then go to Run a prompt (`invoke` runs the saved definition).

**Change a prompt.** (1) `get` (or `get_by_slug`) to load the stored record. (2) Apply the change to the full stored `cfgData`; keep the current slug and every stored-only key (`testCases`, `schemaVersion`, variable `_id`). A request that also says "turn it back on" can send `enabled: true` in the same `update`. (3) ⚠️ `update` with the complete `cfg_data` → Review card (render, then wait), marking what changed. (4) Report the new version. **STOP.** Offer a run; the next real run already uses the new definition. If the user already asked for a run, show its card now (a new card after the update result).

**Test a draft.** Needs a stored prompt (create one first if none). (1) Build `cfgData` (the draft) and sample `variables`. (2) ⚠️ `test_run` with `promptSlug`, `promptId` = the stored `id`, `timeoutMs` `"25000"` → Review card (render, then wait). (3) On 200 show `output`, `validation` and `usage.estimatedCost`; on 202 poll `get_run`. (4) **STOP.** If the user likes it, offer to save the draft → Change a prompt (own card).

**Run a prompt.** (1) `get_by_slug` to check `enabled` and read the declared `variables`. If it is disabled, say so and offer either re-enabling it (`update` with `enabled: true`, its own card) or a `test_run` of the stored definition, which works while disabled. (2) Ask for each required variable without a default (and files as base64 with `mimeType`). (3) ⚠️ `invoke` with `timeoutMs` `"25000"` → Review card (render, then wait). (4) On 200 report `output`, `validation.outputContractResult`, any `warnings`, and cost; on 202 tell the user it is running and poll `get_run` with `job_id`. Never call `invoke` again for the same request.

**Check a run.** `get_run` with the `jobId`. Report `status`, then `result` and `response` once `complete`.

**Add test cases.** (1) `get` the prompt. (2) Append `{ "_id", "name", "variables" }` entries (typed values, see Test cases) to the stored `testCases`. (3) ⚠️ `update` with the complete `cfg_data` → Review card, listing the new cases. **STOP.** Offer to run them.

**Run saved test cases.** (1) `get_by_slug` and list the cases (name, variables). (2) Convert each case's values (see Test cases); ask for files and blank required values, or mark the case skipped. (3) ⚠️ One batch card for the cases the user asked for (render, then wait). (4) Run them one by one with the payloads on the card, polling any 202. (5) Report a table: case · pass/fail/skipped · output or error · tokens, listing skipped cases with their reason. A case whose name says it should be refused (for example an enum or blank-value check) is reported as "refused as expected". Never re-run a failed case without a new card.

**Disable / re-enable.** ⚠️ `soft_delete` with `id` → Review card (render, then wait); confirm `enabled: false` in the result. Re-enable: `get`, then ⚠️ `update` with the current slug, full `cfg_data` and `enabled: true` → Review card (render, then wait).

**Usage and cost.** `get_metrics` with `days` for all prompts; `get_prompt_metrics` with `slug` and `days` for one. Parse `model`, add the rows up per prompt, then answer ("which is slowest" → highest weighted average latency, with the max). Report a 0 cost as "not recorded". Say that the per-prompt figures cover only the latest 100 runs and that test runs are included.

## User phrasing → call

| User says | Call |
|---|---|
| "show me the ticket-classifier prompt" | `get_by_slug` `slug` |
| "which prompts do we have about tickets" | `list` `search: "ticket"` |
| "list disabled prompts" | `list` `filterModel: { "items": [{ "field": "enabled", "operator": "is", "value": false }] }` |
| "make a prompt that summarises emails" | gather → ⚠️ `create` |
| "change the template / add a variable / switch the model" | `get` → ⚠️ `update` (full `cfg_data`) |
| "make it return JSON with a category field" | ⚠️ `update`: `outputContract` `{ "type": "json", "schema": { "required": ["category"] }, "validationMode": "strict" }` |
| "try this draft before saving" | ⚠️ `test_run` |
| "test it" (the saved, enabled prompt) | ⚠️ `invoke` with a sample input |
| "run it on this text" | ⚠️ `invoke` `variables`, `timeoutMs: "25000"` |
| "add a test case" | `get` → ⚠️ `update` (`testCases`) |
| "run the saved test cases" | `get_by_slug` → convert → ⚠️ batch card → `test_run` per case |
| "is my run done yet" | `get_run` `jobId` |
| "turn that prompt off" / "turn it back on" | ⚠️ `soft_delete` / `get` → ⚠️ `update` `enabled: true` |
| "how much did prompts cost this week" | `get_metrics` `days: "7"` |
| "how is ticket-classifier doing" | `get_prompt_metrics` `slug` |

## Pitfalls

- A saved prompt may not run: `cfg_data` is never validated at save. Offer a `test_run` after every create or update.
- `update` replaces `cfg_data` whole: sending only the changed key wipes the rest. An unknown `id` creates a new prompt.
- `soft_delete` keeps the prompt listed and its slug taken; there is no way to remove a prompt or free a slug.
- `invoke` ignores `version`: there are no pinned-version runs.
- Default `timeoutMs` (45000) outlasts the 30 s connection; always pass it.
- Retrying a `202` or a timed-out call starts another paid run; a run can also be re-executed by the platform if a worker stops responding.
- A strict contract with `retryOnFailure` never returns 422; check `outputContractResult` on every 200.
- `get_run` returns 200 for failed runs; read `result`.
- `test_run` uses the queue settings of the stored `promptSlug`, not the draft's, and a disabled stored prompt can still be test-run.
- Values are never converted: Portal-saved test cases hold text for numbers, booleans and lists, and blanks as `""`; convert them before a run.
- Metrics `provider` is always `null` and `model` is JSON text; one prompt can have several metrics rows.
- A cost of `0` means the model is not priced, not that the run was free.
- The output contract checks that required fields exist, not their values.
- Another session can change a prompt between your read and your call: send exactly what the card shows, and re-card if the version moved.
- Undocumented: the tool's exact result wrapping beyond "`upstream_status`, then the body" (read the result before chaining), and the allowed `model.provider` / `model.model` values.
