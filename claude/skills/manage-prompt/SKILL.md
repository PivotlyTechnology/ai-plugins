---
name: manage-prompt
description: Find, list, read, create, update, disable and permanently delete Pivotly prompts (config items of item_type prompt whose cfg_data holds a template with ${variable} placeholders, variables, an optional output contract and model settings), run a saved prompt and poll its run, test-run an unsaved draft, and read token, cost and latency metrics through the Pivotly MCP tool operation_prompt. Use it whenever someone mentions a Pivotly prompt, a pmt- slug, a prompt template, an AI prompt run or prompt usage and cost, even without naming Pivotly, e.g. create a prompt that classifies support tickets, change the template of ticket-classifier, add a variable to the prompt, run the ticket classifier on this text, is my prompt run done yet, try this draft before saving it, how much did our prompts cost this week, turn that prompt off, delete it for good, Prompt is disabled not found, Prompt run could not be queued, Output is not valid JSON.
category: core
---

```skill
category: core
```

# Pivotly prompts (`operation_prompt`)

`§` numbers cite the internal prompt API reference (revision 2026-11-13). That doc is **not shipped** with this plugin; everything needed is in this file.

## Safety / confirmation policy

- **Reads run freely:** `filter`, `get_by_slug`, `get`, `list`, `get_run`, `get_metrics`, `get_prompt_metrics` change nothing.
- **⚠️ Writes and runs need a yes on the exact payload.** `create`, `update`, `delete_permanently`, `invoke` and `test_run` each get their own Review card showing the exact `operation` and `args`; call only after the user approves that card. One yes covers one call, never a chain. Every ⚠️ step renders the Review card with `show_widget`; Markdown only when that tool is unavailable or fails.
- **⚠️ `invoke` and `test_run` each queue a new paid run** (AI provider cost, §10). Say so on the card. Never repeat one after a `202` or a `500`: the first run keeps going, so poll it with `get_run` (§14 note 10).
- **⚠️⚠️ `delete_permanently` is permanent and cannot be undone** (§8.7). Its card carries that warning, and after the click ask once more in chat for the user to type the slug. Offer disabling first (`update` with `enabled: false`, the Portal's "Is Active").
- **Irreversible calls carry `confirm_irreversible: true` (server rule).** The server refuses `delete_permanently` unless the call has `confirm_irreversible: true` next to `operation` (never inside `args`). Add it only to the one call the user has just approved on its card; never to any other call, where the server refuses it too. A refusal that names `confirm_irreversible` means nothing was sent: show the card and wait for a yes. Never add the flag just to get past the refusal.
- **No publish step (§1, §9): a save is live at once.** The next `invoke` uses the definition as saved now. So saving and running are two gates: "create it and run it" is a create card, the saved result, then a separate run card. Never advance unasked: "create X" ends at create; *offer* a test run or a run.
- **Data kept with runs.** A run record keeps the variables and file contents sent, and `get_run` returns them (§10, §10.1 step 4). Tell users not to put secrets in variables or files they don't want kept.
- On any error: report it in plain words with the fix from this file; never retry a write or a run unasked.

## Review card

Every ⚠️ step shows this card and waits for the reply. Never call the tool before it.

**Render procedure (required, in this order):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]` (silently).
3. Call `show_widget` with the HTML card below and a specific `title` such as `review_create_prompt_ticket_classifier`.
4. End the turn. Don't restate the card in prose. Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback. Never put `<details>` or HTML in the fallback.

**Resolve gaps before the card:** a missing slug, provider, required variable value or id is asked first; the card shows the final payload, never a `<placeholder>`.

**Plain words** (visible summary and All settings only; Markdown preview and JSON keep exact names)
| Source value | Say |
|---|---|
| variable `type` `string` / `number` / `boolean` | Text / Number / Yes/No |
| `json` / `list` / `file` | JSON object or array / List / File |
| `required: true` | required |
| `default` | default … |
| `enum` | one of a, b, c |
| `enabled: false` | Inactive ("Is Active" cleared): invoke refuses it |
| `outputContract.type: json` | Answer must be JSON |
| `validationMode` `strict` / `warn` / `none` | fails the run on a bad answer / warnings only / no check |
| `retryOnFailure: true` | one retry on a bad answer (paid again) |
| `system.enabled: true` | System Message on |
| `concurrency.single_active_enabled: true` | one run at a time |
| `concurrency.min_seconds_between_jobs: 30` | at least 30 s between runs |
| `area` | Area codes |
| `acl_required: true` | Restricted (access grants apply) |

**Icons** (Tabler outline): create/update → `ti-message-chatbot`; invoke / test_run → `ti-player-play`; delete_permanently → `ti-trash`.

**Summary column headers:** prompt writes → "Setting" | "Value" (Name, Slug, Area, Is Active, Model as `provider · model`, Output, then one row per variable: "Variable ticket_text" | "Text · required"); runs → "Input" | "Value" (one row per variable sent, then "Run as" when `run_as_id` is set); delete → "Setting" | "Value" (Name, Slug, id, version).

**Card lines per operation:** create → subtitle "New prompt · {description}", button "Create prompt ↗". update → "Update · version {n} → {n+1} · live at once", button "Update prompt ↗", warning "Replaces the whole definition; the next run uses it" (and "Turns the prompt off: invoke will refuse it" when `enabled: false`). invoke / test_run → "Run · saved definition" or "Test run · unsaved draft", warning "Queues a new paid run (AI provider cost). Variables and files are kept with the run.", button "Run prompt ↗" / "Test-run draft ↗". delete_permanently → warning "Permanent: cannot be undone. Earlier runs can no longer be polled and drop out of metrics.", button "Delete permanently ↗".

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
    <i class="ti ti-{icon}" style="font-size:20px;margin-top:2px;color:var(--text-secondary)" aria-hidden="true"></i>
    <div>
      <p style="margin:0;font-weight:500">{Target display name}</p>
      <p style="margin:0;font-size:13px;color:var(--text-secondary)">{What happens} · {description}</p>
    </div>
  </div>
  <div style="border-top:0.5px solid var(--border);margin:14px 0 12px"></div>
  <div style="display:grid;grid-template-columns:1fr 1fr;row-gap:8px;font-size:13px">
    <span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">{Column 1 header, e.g. Setting}</span><span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">{Column 2 header, e.g. Value}</span>
    <span style="color:var(--text-secondary)">{Label}</span><span style="font-weight:500">{Plain value} · {flags}</span>
  </div>
  <p style="font-size:13px;color:var(--text-secondary);margin:14px 0 0">{notable settings, joined with ·}</p>
  {only if permanent / paid / affects existing data:}
  <p style="font-size:13px;color:var(--text-warning);margin:6px 0 0">{warning, one line}</p>
  <div style="display:flex;gap:8px;margin-top:14px">
    <button onclick="sendPrompt('Yes, {operation} {target}')">{Verb} {object type} ↗</button>
    <button onclick="sendPrompt('I want to change something in {target}')">Request changes ↗</button>
  </div>
</div>
<details class="rc-panel"><summary>All settings</summary>
  {repeat per group, e.g. Properties, Template, Variables, Model Settings, Output Contract, Few-Shot Examples, Test Cases, Run:}
  <p class="rc-group">{Group}</p>
  <div class="rc-kv"><span class="k">{Label}</span><span>{plain value, or <code>exact_id</code>}</span>{…one label/value pair per setting}</div>
</details>
<details class="rc-panel"><summary>Markdown preview</summary>
  {one table per list in the payload, e.g. one row per variable:}
  <table class="rc-md"><thead><tr><th>{exact key}</th>{…}</tr></thead><tbody><tr><td><code>{exact value}</code></td>{… "—" when unset}</tr></tbody></table>
  {then the remaining scalar keys:}
  <table class="rc-md"><thead><tr><th>args key</th><th>value</th></tr></thead><tbody><tr><td><code>{exact.key.path}</code></td><td><code>{exact value}</code></td></tr></tbody></table>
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
The JSON panel holds the whole `args`, including the complete `cfg_data` / `cfgData` and every variable value. For delete, the typed-slug confirmation is asked in chat after the click, with no button.

**Markdown fallback (only when the render procedure can't run):**
> **{Target display name}**
> {What happens} · {description}
>
> | Setting | Value |
> |---|---|
> | {Label} | **{Plain value} · {flags}** |
>
> {notable settings, joined with ·} · {warning, if any}
>
> Reply **yes** to {verb} {object type}, or **show settings** / **show markdown** / **show JSON** to see more.

On request: settings as a two-column Markdown table, markdown as Markdown tables with exact names in backticks, JSON in a fenced ` ```json ` block.

## Mental model

- A **prompt** is a config item of item type `prompt`. Its definition lives in `cfg_data`: a template with `${name}` placeholders, `variables`, an optional output contract, and `model` settings (§1, §6.3).
- **Nothing in `cfg_data` is checked at save.** A broken definition saves fine and fails only when it runs. Use `test_run` to try a definition (§6.3, §14 note 2).
- Identity: `id` (UUID) for `get` / `update` / `delete_permanently`; `slug` for `get_by_slug`, `invoke` and metrics. The slug is unique across all config items and can never change (§8.5, §8.6).
- Lifecycle: **author** (create, update, delete) → **run** (`invoke` a saved prompt or `test_run` a draft; every run is queued, the call waits a bounded time, then answers the result or `202`) → **follow up** (`get_run`, metrics) (§1). No publish step.
- Disabling = `update` with `enabled: false` ("Is Active" cleared). `invoke` then answers `404` `Prompt "<slug>" is disabled not found` (§6.1, §10.1).

## Prerequisites

- The Pivotly MCP server is connected. The tool sends the MCP request's `x-tenant-id` and **no** `x-app-slug`, so permission checks count platform roles plus permissions assigned to the user or the user's groups; app-scoped roles do not count (tool description, §3.3).
- Permissions, all on object type `prompt` (§3.2). Give the codes; in the Portal's Roles → "Assign Permission" dialog, `execute` is labelled "Run" and `edit` "Change".

| Operation | Needs |
|---|---|
| `filter`, `list` | `prompt` `list` |
| `get_by_slug`, `get` | `prompt` `view` (plus item access when restricted) |
| `create` | `prompt` `create` |
| `update` | `prompt` `edit` (plus item edit access when restricted) |
| `delete_permanently` | `prompt` `delete` |
| `invoke`, `get_run`, `test_run` | `prompt` `execute` |
| `get_metrics`, `get_prompt_metrics` | `prompt` `view` or `prompt` `list` |

- Refusal: `403` `You do not have the prompt.<action> permission.` (metrics: `You do not have the prompt.view, prompt.list permissions.`). Ask an admin for the permission; never work around it.
- `area` values are functional-area **codes** (the area slug without `fa-`, e.g. `support`), never `fa-` slugs. If the user gives `fa-support`, send `support` and say so. Published codes: `config-item_functional-area` with `list_published`.

## Portal map

Prompts live under **"Automation → Prompts"** (list columns ID, Name, Description, Slug, Version, Status ACTIVE/INACTIVE; "Add New"; row actions "Edit", "Delete"). The list's **"Delete" is permanent** ("This action cannot be undone"). The Portal has **no screen** for invoking a saved prompt outside a test case, polling a run, or metrics: those exist only through this tool.

| Portal label | Path in the payload (§6.3) |
|---|---|
| Properties: "Name", "Slug", "Description", "Area", "Is Active" | `name`, `slug` (the Portal suggests a `pmt-` prefix, e.g. `pmt-ticket-classifier`), `description`, `area` (codes), `enabled` |
| Template → "System Message" (switch + text) | `cfg_data.components.system.enabled`, `.system.content` |
| Template → "User Template" | `cfg_data.components.template.content` |
| Variables: Name, Type, Req, Default, Description | `cfg_data.variables[].name`, `.type`, `.required`, `.default`, `.description` (also `enum`, `fileConstraints`, §6.3.2) |
| Model Settings: Provider, Model, Temperature, Max Tokens, Response Format, Top P, Frequency Penalty, Presence Penalty | `cfg_data.model.provider`, `.model`, `.temperature`, `.maxTokens`, `.responseFormat`, `.topP`, `.frequencyPenalty`, `.presencePenalty` |
| Output Contract: Output Type, Validation Mode, Retry on Failure, JSON Schema | `cfg_data.components.outputContract.type`, `.validationMode`, `.retryOnFailure`, `.schema` |
| Few-Shot Examples: Input, Output | `cfg_data.components.fewShotExamples[].input`, `.output` |
| Test Cases: Test Name, Variables | `cfg_data.testCases[].name`, `.variables` (stored only; `id` too) |

A test case's "Run" button runs the editor's current, unsaved definition as a test run. The tool's equivalent is `test_run` with that test case's `variables` (§6.3: no endpoint runs stored test cases).

## The tool: `operation_prompt`

Input `{ "operation": "<op>", "args": { … } }`; `args` omitted = `{}`; unknown keys are refused. The result is the raw API response. Name styles are mixed and must be kept as listed: read records are camelCase (`cfgData`, `fullPath`, `aclRequired`, §6.1); create/update `args.data` and their responses are snake_case (`cfg_data`, `full_path`, `acl_required`, §6.2); `test_run` takes camelCase (`promptSlug`, `promptId`, `cfgData`); the immediate run answer has `jobId` (or `job_id` on `202`), the run record `job_id`; metrics rows are snake_case.

### filter (read) — §8.1
Exact-match filters combined with AND; one page, no total count, no guaranteed order.
| arg | type | notes |
|---|---|---|
| `itemType` | `"prompt"` | **required** for filter |
| `id`, `createdBy`, `modifiedBy`, `parentItemId` | string (UUID) | exact |
| `slug`, `name`, `description`, `fullPath` | string | exact |
| `version`, `depth` | number / integer | exact |
| `enabled`, `isDeleted` | boolean or string | `true`/`false`/`1`/`0`, or `yes`/`no`/`on`/`off`/`t`/`f`/`y`/`n` |
| `page` | integer | ≥ 1, default 1 (the API refuses 0 here) |
| `limit` | integer 0–100 | default 25 |
Returns `data[]` of records (§6.1). Example: `{"operation":"filter","args":{"itemType":"prompt","enabled":true,"limit":25}}`.

### get_by_slug / get (read) — §8.2, §8.3
`get_by_slug`: `slug` (required, exact). `get`: `id` (required, UUID). Returns `data` = the record plus `access` { `can_edit`, `can_execute`, `can_delete`, `can_manage`, … }. `404` `NOT_FOUND` = missing, deleted or not viewable: check the spelling, then the user's access. Example: `{"operation":"get_by_slug","args":{"slug":"ticket-classifier"}}`.

### list (read) — §8.4, §5.2
| arg | type | notes |
|---|---|---|
| `fetchType` | `paginated` \| `list` | `list` returns every row |
| `page` | integer ≥ 0 | zero-based, default 0 |
| `pageSize` | integer 1–100 | default 25 |
| `slugContains` | string | case-insensitive substring of `slug` |
| `search` | string | case-insensitive substring of `name` or `slug` |
| `sortModel` | **string (JSON text)** | e.g. `"[{\"field\":\"modifiedAt\",\"sort\":\"desc\"}]"` |
| `filterModel` | **string (JSON text)** | e.g. `"{\"items\":[{\"field\":\"enabled\",\"operator\":\"is\",\"value\":true}],\"logicOperator\":\"and\"}"` |
Returns `data[]` and `pagination` { `page`, `page_size`, `total_records` }. Default order: `createdAt`, newest first. See Shared mechanics for fields and operators.

### create ⚠️ — §8.5

**Slug check before create (S1).** Once the slug is chosen, and before `validate_schema` and the create Review card, call `pivotly_check_slug` with `{ "slug": "<slug>" }`. It is a read: no card, no approval. Slugs are unique across every config item type, and a deleted item keeps its slug, so a `get_by_slug` on this type alone is not enough. `taken` → name each holder (item type, name, deleted or not), propose a free slug and check it again; no create card. `unknown` → say which types could not be checked (`not_checked`) and add that as a warning line on the card. `available` → go on. The create can still be refused as a duplicate; then follow the error table.

`args.data` (`args.parameters.id` and `data.id` are refused):
| field | type | req | default / rule |
|---|---|---|---|
| `slug` | string | ! | `^[a-z][a-z0-9_-]{0,127}$`, unique across all config items, never changes |
| `item_type` | `"prompt"` | ! | exactly `prompt` |
| `cfg_data` | object | ! | the definition (§6.3); not checked at save |
| `name` | string ≤ 255 | ? | the slug |
| `description` | string ≤ 1000 or null | ? | `null` |
| `full_path` | string ≤ 500 | ? | the slug; sets `depth` |
| `parent_item_id` | string (UUID) | ? | `null` |
| `enabled` | boolean or null | ? | `true` |
| `area` | array of codes | ? | `[]`; each a published, active area code |
| `acl_required` | boolean | ? | `false`; `true` is refused on create |
| `version` | number | ? | ignored; don't send |
Returns `201`, `data` = stored record (snake_case), `meta` { `action: "insert"`, `id`, `slug`, `version`, `item_type` }. Keep `data.id` for update/delete.

### update ⚠️ — §8.6
`args.id` (required, UUID) + `args.data`. **Full resubmission:** send the **current** `slug`, `item_type: "prompt"` and the **complete** `cfg_data` (it replaces the stored one whole; keys left out are removed). Other fields: omitted = unchanged; `name` must not be blank; `description` `""`/`null` clears; `enabled` `true`/`false` (not `null`); `area` replaces whole, `[]` clears; `acl_required` changes need ACL administration rights. `args.parameters.id` / `data.id`, if sent, must equal `args.id`. No version check: last write wins; every accepted update adds 1 to `version`. **An unknown id creates a new prompt** (`meta.action: "insert"`), so always take the id from a read.
Returns `data` = stored record, `meta.action: "update"`.

### delete_permanently ⚠️⚠️ — §8.7
`args.id` (required, UUID). Removes the item for good. Returns `data` { `id`, `item_type`, `slug`, `version` }, `message` `delete`. Afterwards earlier runs answer `404` on `get_run` and drop out of metrics; slug references elsewhere (workflows, apps) are not checked; invoking the slug answers `404`. The delete step finds the item by `id` alone and does not check that it is a prompt, so delete only an id just read with `get` / `get_by_slug` whose `itemType` is `prompt`. A second call answers `404`.

### invoke ⚠️ (queues a paid run) — §10.1
| arg | type | notes |
|---|---|---|
| `slug` | string | **required**; the saved, enabled prompt |
| `variables` | object | `{ <name>: value }`, checked against the saved `variables` (§6.6) |
| `fileVariables` | object | `{ <name>: { content (base64), mimeType, fileName? } }`; `content` and `mimeType` required by the tool; `fileName` ignored |
| `run_as_id` | string (UUID) or null | run as a service account you have a delegation to; it needs `prompt` `execute` |
| `wait` | string or boolean | only `"false"` / `false` answers `202` at once |
| `timeoutMs` | **string** | integer text, e.g. `"30000"`; clamped to 0 – max (55 000 by default); default wait 45 000; `"0"` answers `202` at once |
| `version` | number or `"latest"` | ignored, never sent: a run always uses the saved definition |
Answers (not the standard envelope): `200` run result (`status: "complete"`, `jobId`, `output`, `usage`, `validation`); `202` `{ status: "processing", job_id, poll_url }` → poll with `get_run`; `400` / `422` / `502` run result with `status: "error"`; `502` `{ status: "error", job_id, message }` when the run ended without a result. Example: `{"operation":"invoke","args":{"slug":"ticket-classifier","variables":{"ticket_text":"I was charged twice for my October invoice.","language":"en"},"timeoutMs":"30000"}}`.

### get_run (read) — §10.2
`jobId` (required, UUID from `jobId` / `job_id`). Returns the run record: `status` `processing` | `complete`; `job_id`; `queued_at` (while processing); `started_at`; `result` `success` | `warning` | `error` | `canceled`; `ended_at`; `message` (why it ended without a result); `response` = the run result without `jobId`, or `null`. The record also holds the inputs sent. Poll until `status` is `complete` (a re-queued run shows `processing` again); the interval is not documented, so a few seconds apart is this skill's convention. `404` `No prompt run found for id "<jobId>" not found` = wrong id, a deleted prompt, or a test run recorded against a non-prompt item. There is no cancel operation.

### test_run ⚠️ (queues a paid run; draft not saved) — §10.3
| arg | type | notes |
|---|---|---|
| `promptSlug` | string | **required**; an existing prompt's slug. The run is recorded against it (its `concurrency` settings and metrics apply; `enabled` not checked) |
| `promptId` | string | **required**; that prompt's id; echoed, not checked (`promptId is required — save the prompt once before testing`) |
| `cfgData` | object | **required** draft (same shape as `cfg_data`); `components.template` must be an object with string `content`; `model.provider` non-empty |
| `promptVersion` | number | echoed; default 1 |
| `variables`, `fileVariables`, `run_as_id`, `wait`, `timeoutMs` | as for `invoke` | checked against `cfgData.variables` |
Answers exactly like `invoke` (fallback message `Prompt test run failed`). A brand-new definition needs a saved prompt first (create, then test).

### get_metrics (read) — §10.4
`days`: **string**, integer text (e.g. `"7"`), default 30. Returns `status: "ok"`, `period_days`, `data[]` per `prompt_slug` + `provider` + `model`: `invocation_count`, `success_count`, `error_count`, `total_tokens_input`, `total_tokens_output`, `total_tokens`, `total_cost` (decimal **text**, 6 places), `avg_latency_ms`, `max_latency_ms`; most runs first.

### get_prompt_metrics (read) — §10.5
`slug` (required; the tool refuses `"runs"`, which this endpoint cannot serve), `days` as above. Returns `slug`, `period_days`, `summary` { `invocation_count`, `success_count`, `error_count`, `total_tokens`, `total_cost` (a **number**), `avg_latency_ms` } and `executions[]` (at most 100, newest first: `result`, `tokens_input`, `tokens_output`, `tokens_total`, `estimated_cost` (text), `latency_ms`, `provider`, `model`, `created_at`). **The summary covers only the returned rows, not the whole period.** An unknown slug returns an empty result.

Metrics count only finished runs of existing prompts created in the last `days` days, test runs included, across every tenant and caller; `warning` and `canceled` runs count only in `invocation_count`; runs of deleted prompts drop out (§10.4, §14 note 13).

## The definition (`cfg_data`, §6.3)

| Path | Needed | What it does |
|---|---|---|
| `components.template.content` | to run | The user message; `${name}` filled in. Missing `template` → `400`; a `template` without string `content` is queued and the run fails (`502`, `Prompt worker failure: …`) |
| `components.system` { `enabled`, `content` } | no | System message, sent only when `enabled` is truthy and `content` non-empty |
| `components.outputContract` { `type`, `schema`, `validationMode`, `retryOnFailure` } | no | Checks the answer (table below); `schema`: only its top-level `required` array is checked |
| `components.fewShotExamples[]` { `input`, `output` } | no | Sent in order as user/assistant pairs; placeholders **not** filled in |
| `variables[]` { `name`, `type`, `required`, `default`, `enum`, `description`, `example`, `fileConstraints` { `allowedMimeTypes`, `maxSizeBytes` } } | no | `type`: `string` \| `number` \| `boolean` \| `json` \| `list` \| `file`. A truthy non-array `variables` fails runs with `500` |
| `model` { `provider`, `model`, `temperature`, `maxTokens`, `topP`, `frequencyPenalty`, `presencePenalty`, `responseFormat` } | `provider` to run | Passed unchanged to the AI provider service; accepted providers, models and ranges are not documented: a rejected value fails the run with `502` `AI Provider error: …`. `responseFormat`: `text` \| `json_object` \| `markdown` |
| `concurrency` { `single_active_enabled`, `min_seconds_between_jobs` } | no | Read from the **saved** prompt when a run is queued: one run at a time, or a minimum gap; refusal `400` `Prompt run could not be queued` / `Prompt test run could not be queued`. Use `true`/`false` and a whole number; other values make runs fail with `400` |
| `testCases[]` { `id`, `name`, `variables` }, `tags`, `notes`, `schemaVersion`, `format`, `exampleOutputFiles[]` | no | Stored only |

Placeholders (§6.3.5): `${name}` with letters, digits, `_`; objects/arrays inserted as JSON text; an unresolved placeholder stays as is; file variables are attachments, never inserted.

**Output contract outcomes (§6.3.6):**
| Contract | Result |
|---|---|
| none | `outputContractResult: "skipped"`, `complete` |
| `validationMode: "none"` or type not `json` | `passed`, answer text |
| `json`, parses, `required` keys present | `passed`, parsed JSON |
| `json` + `strict`, bad JSON or missing key, no retry | `failed`, run `status: "error"`, HTTP `422` |
| `json` + `warn` (or other mode), bad answer | `passed` with warnings |
| `json` + `strict` + `retryOnFailure` | second answer checked; always `complete` (HTTP `200`), warnings end with `Retry attempted`. **Check `validation.outputContractResult`**, it can be `failed` |
Warnings: `Output is not valid JSON`, `Output is not valid JSON (even after fence extraction)`, `Missing required field: <name>`.

## Run inputs and outcomes (§6.6, §7)

Variable checks before queueing, all joined with `; ` into one `400`: `Required variable "<name>" is missing` (required, no value, no `default`), `Expected string for "<name>", got <type>` (likewise `number`, `boolean`, `object` for `json`, `array` for `list`), `Value "<value>" not in allowed values: <a, b, c>`, `Required file variable "<name>" is missing`. Undeclared keys are ignored. File type/size are checked when the run executes (run `status: "error"`, HTTP `400`).

| Finished run | HTTP |
|---|---|
| `status: "complete"` (with or without warnings) | 200 |
| `error` with a warning starting `AI Provider error` | 502 |
| `error`, `outputContractResult: "failed"` | 422 |
| `error`, run-time input refusal | 400 |
| ended without a result (canceled, worker failure) | 502 |
| not finished in the wait window | 202 → `get_run` |

`usage` { `provider`, `model`, `tokensInput`, `tokensOutput`, `tokensTotal`, `estimatedCost`, `latencyMs` } adds both calls when the contract retry ran.

## Shared mechanics

- **`area` (§6.4):** codes, sorted and de-duplicated on save; every code must be a published, active area, else `400` `Unknown or unpublished Functional Area code(s): <codes>. Code: FA_NOT_PUBLISHED`. On update, an omitted `area` re-checks the stored codes; once one is unpublished, every update fails until you send a corrected `area` (e.g. the remaining valid codes or `[]`).
- **`list` fields** for `sortModel` / `filterModel` (read names): `id`, `itemType`, `isDeleted`, `version`, `enabled`, `parentItemId`, `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`, `area`, `aclRequired`. Other fields are skipped.
- **Filter item** `{ "field", "operator", "value"? }`; operators: `contains`, `doesNotContain`, `startsWith`, `endsWith` (string value), `equals`/`is`/`=`, `doesNotEqual`/`not`/`!=`, `>`/`after`, `>=`/`onOrAfter`, `<`/`before`, `<=`/`onOrBefore`, `isEmpty`, `isNotEmpty`, `isAnyOf` (non-empty array). `logicOperator` `and`|`or`; `quickFilterValues` match `name`, `slug`, `description` or `fullPath`. `%` and `_` act as wildcards in text matching.
- **Invalid `sortModel` / `filterModel` JSON is ignored silently**: the list comes back unsorted or unfiltered. Build the JSON text carefully and check that the result looks filtered.
- **Error envelope (§4.2):** `message`, optional `error_code` (`NOT_FOUND`, `ACCESS_DENIED`, `CFG_ITEM_LOCKED`, `22023`, `23505`, …), `details[]` for request-shape failures. Several `404` messages end with ` not found` appended; match on status and `error_code`.

## Workflows

**Find a prompt.** `get_by_slug` when the slug is known; else `list` with `search` (name or slug) or `filter` with exact values. Show name, slug, version, Is Active (`enabled`), area, and a short summary of the template and variables.

**Create a prompt.**
1. Gather: name, slug (suggest `pmt-<name>` as the Portal does; must match `^[a-z][a-z0-9_-]{0,127}$`), template text, variables (name, type, required, default, enum), provider and model, optional System Message, Output Contract, area codes. Ask for anything missing; never guess a provider or model name.
2. Check every `${name}` in the template has a variable and vice versa; convert any `fa-` area slug to its code and say so.
3. ⚠️ Review card for `create` → Review card (render, then wait).
4. Call `create` with exactly that payload. Report id, slug, version 1. On `409` `23505` the slug exists (offer update); `22023` slug used by another item type; `23514` slug pattern; `FA_NOT_PUBLISHED` fix the codes. Back to step 3.
5. STOP. Offer: "Test-run it" (Test-run a draft, paid) — never run unasked.

**Update a prompt** (template, variables, model settings, name, area, …).
1. `get` or `get_by_slug`; keep `id`, `slug` and the full `cfgData`.
2. Apply the change to a copy of the full definition; resend it as `cfg_data` with the current `slug` and `item_type: "prompt"`. Leave out top-level fields that don't change.
3. ⚠️ Review card for `update` (show what changes, version n → n+1, "live at once") → Review card (render, then wait).
4. Call `update`. If `meta.action` is `insert`, the id was wrong and a new prompt was created: tell the user at once. `CFG_ITEM_LOCKED`: the item came from configuration transport; only `enabled`, `full_path`, `parent_item_id`, `area`, `acl_required` can change here. `ACCESS_DENIED`: the user needs `prompt` `edit` from a platform role or a direct/group permission.
5. STOP. Offer a test run.

**Disable or re-enable a prompt.** Same as Update with only `enabled: false` (or `true`) changed, plus the required `slug`, `item_type` and the complete current `cfg_data`. Card warning: "Turns the prompt off: invoke will refuse it." This is the Portal's "Is Active" checkbox.

**Delete a prompt permanently.**
1. `get` / `get_by_slug`; confirm `itemType` is `prompt`; show name, slug, id, version. Suggest disabling instead.
2. ⚠️⚠️ Review card with the permanent warning, button "Delete permanently ↗" → Review card (render, then wait).
3. After the click, ask the user to type the slug; continue only on an exact match.
4. Call `delete_permanently` with that `id` and `confirm_irreversible: true`. Report the returned `data`.

**Test-run a draft** (before saving, or to run a stored test case).
1. Needs a saved prompt for `promptSlug` / `promptId` (`get_by_slug`). Build `cfgData` (the draft, or the saved `cfgData` with the user's edits); take `variables` from the user or from `cfgData.testCases[].variables`.
2. ⚠️ Review card: draft summary, variables, "Queues a new paid run" → Review card (render, then wait).
3. Call `test_run` once. Report `output`, `validation.outputContractResult`, warnings, and `usage` (provider · model · tokens · cost · ms). On `202`, poll (step below), never call again.
4. STOP. If the user likes it, offer "Update a prompt" with this definition (its own card).

**Run a saved prompt.**
1. `get_by_slug`: check `enabled` and the variables it declares; collect values for required ones (ask; no secrets).
2. ⚠️ Review card: slug, variables, files (name and type only in the summary), `run_as_id` if any, "Queues a new paid run" → Review card (render, then wait).
3. Call `invoke` once. `200`: show the output and usage. `202`: tell the user it is still running and poll with `get_run` using `job_id`. `4xx`/`502`: explain from "Run inputs and outcomes" and the errors below.

**Poll a run.** `get_run` with the `jobId`; while `processing`, wait a few seconds and poll again (offer to keep checking). When `complete`, report `result` and `response` (or `message`).

**Usage and cost.** `get_metrics` with `days` for all prompts; `get_prompt_metrics` for one slug (mention the 100-run cap of its summary). Present tokens, cost (texts are decimals), latency and success/error counts.

## User phrasing → call

| User says | Call |
|---|---|
| "which prompts do we have", "find the ticket prompt" | `list` with `search`, or `filter` `{itemType:"prompt"}` |
| "show me pmt-ticket-classifier" | `get_by_slug` |
| "only active prompts", "newest first" | `list` with `filterModel` (`enabled` `is` `true`) / `sortModel` (`modifiedAt` `desc`) as JSON text |
| "create a prompt that…" | Create workflow → `create` |
| "change the template / add a variable / lower the temperature" | Update workflow → `get` then `update` with full `cfg_data` |
| "put it in the support area" | `update` with `area: ["support"]` |
| "turn it off", "deactivate", "uncheck Is Active" | `update` with `enabled: false` |
| "delete it for good" | Delete workflow → `delete_permanently` |
| "try this draft", "run test case X" | `test_run` |
| "run the classifier on this text" | `invoke` |
| "is my run done?" | `get_run` |
| "how much did prompts cost this week" | `get_metrics` `days: "7"` |
| "usage of ticket-classifier" | `get_prompt_metrics` |

## Pitfalls

- **Saved is live:** no publish step; an `update` changes the next `invoke` at once (queued runs keep their snapshot).
- **`update` replaces `cfg_data` whole** and creates a prompt when the id is unknown. Always read first, always resend everything.
- **Broken definitions save fine.** Errors appear only at run time (`400` missing template/provider, `500` non-array variables, `502` worker failure). Test-run before relying on a change.
- **Paid twice:** the contract retry calls the provider again; a stalled run is re-queued and runs again; calling again after `202`/`500` starts another run.
- **Disabled vs test run:** `invoke` refuses a disabled prompt (`404` `Prompt "<slug>" is disabled not found`), `test_run` does not check `enabled`.
- **Metrics:** `total_cost` / `estimated_cost` are text, `summary.total_cost` is a number; per-prompt summary covers only the newest 100 runs.
- **App roles don't count through this tool** (no `x-app-slug` is sent; §3.3).
- **Slug** ≤ 128 characters by pattern even though up to 255 pass the first check (`409` `23514`).
- **Tool vs doc input layer:** `sortModel`, `filterModel`, `timeoutMs` and `days` are strings; `days` must be integer text (the API would read `"7.5"` as 7, the tool refuses it); `test_run` needs `components.template` as an object with string `content` (the API only needs a truthy template); `fileVariables.<name>.mimeType` is required by the tool for every file; `get_prompt_metrics` refuses slug `runs`; `filter` `page` must be ≥ 1 although the tool's shared schema allows 0.
