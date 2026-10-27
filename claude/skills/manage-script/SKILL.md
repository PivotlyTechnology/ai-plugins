---
name: manage-script
description: Find, read, list, create, update, disable (soft_delete), publish, test-run and run Pivotly scripts (config items holding Python source in cfg_data.script), follow, wait for and terminate their jobs, read job history and queue status, and manage their cron schedules through the Pivotly MCP tool config-item_script, checking every save with validate_schema first. Use it whenever someone mentions a Pivotly script, a script job or run, or a script schedule, even without naming Pivotly, e.g. create a script called daily-sales-sync, save this code to the script, test this code before publishing, publish my script, run the sales sync for region emea, did my run finish, stop that job, run it every weekday at 7, is the script stale, disable that script, SCRIPT_JOB_IN_FLIGHT, MAX_QUEUED_EXCEEDED. Writing or fixing the Python itself belongs to the write-script skill.
category: core
---

```skill
category: core
```

# Manage Pivotly scripts (`config-item_script`)

A **script** is a Pivotly config item (`item_type` `script`) whose `cfg_data.script` holds Python source, plus optional run limits. This skill saves, publishes, runs, follows and schedules it through one MCP tool, `config-item_script`.

**Not this skill: the Python itself.** Writing, fixing or explaining the code belongs to the **write-script** skill. It hands over three things: the finished code, its `param_inputs` payload, and a side-effect list (what the code does when it runs: emails, writes, calls). This skill puts that code into the payload unchanged, shows the side-effect list on the Review card, and makes the call. If the user wants the code changed, hand back to write-script; never edit the Python here, not even a typo.

`§` numbers cite the internal script REST reference (revision 2026-10-27). That document is not shipped with this skill; everything needed is below.

## Safety / confirmation policy

1. **One confirmation per call.** Every write (`create`, `update`, `soft_delete`, `publish`, `test_run`, `run`, `terminate`, `create_schedule`, `update_schedule`, `delete_schedule`) needs the user's explicit yes for that exact call, given after they have seen its Review card. A yes covers one call, never a chain, never a retry.
2. **Every ⚠️ step renders the Review card with `show_widget`; Markdown only when that tool is unavailable or the call fails.** Then the turn ends.
3. **One gate per stage, never advance a stage unasked.** Stages: *save* (`create` / `update`) → *publish* → *run* (`run`, schedules). `test_run` is its own execution gate. "Create and publish it" or "save and run it" is two gates: finish the first call, report its result, then show a new card for the next. Writes take effect immediately; there is no undo for a run.
4. **Validate before the card.** Before any `create` / `update` card, run `validate_schema` (only if the live tool lists it, see its section).
5. **Ask before the card, not in it.** Unknown values (slug, a parameter value, cron time zone) are asked first; the card shows only the final payload, with no placeholders.
6. **Never retry a write unasked.** On an error, report it in plain words, propose a fix, and wait.
7. **Reads need no confirmation:** `filter`, `get_by_slug`, `get`, `list`, `get_publication`, `list_script_jobs`, `list_schedule_jobs`, `get_job`, `get_job_status`, `wait_for_job`, `list_python_jobs`, `get_script_queue_status`, `list_script_schedules`, `validate_schema`.
8. **Never** send headers, tokens or tenant ids in `args`, and never set `force: true` on `publish` unless the user chose it on its own card.

## Review card

Every ⚠️ step shows this card and waits for the reply. Never call the tool before it.

**Render procedure (required, in this order):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]` (silently).
3. Call `show_widget` with the HTML card below and a specific `title` such as `review_publish_daily_sales_sync`.
4. End the turn. Don't restate the card in prose (one short line at most). Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback. Never put `<details>` or HTML in the fallback.

**What each card shows (visible part).**

| Operation | Icon | Title · subtitle | Summary rows ("Setting" \| "Value") | Proceed button |
|---|---|---|---|---|
| `create` / `update` | `ti-code` | name · "New script" / "Update · version N → N+1" | Slug, Name, Code (line count), Run limits, Duplicate-run rules, Enabled; on update, mark changed rows | Create script ↗ / Update script ↗ |
| `soft_delete` | `ti-code` | name · "Disable script" | Slug, current version, schedules that will skip | Disable script ↗ |
| `publish` | `ti-rocket` | name · "Publish version N" | Slug, version to publish, currently published version, runs in flight, Run limits | Publish script ↗ (Force publish ↗ only on a force card) |
| `test_run` | `ti-player-play` | name · "Test run of unsaved code" | Script, Code (line count), each parameter, Mode | Test-run script ↗ |
| `run` | `ti-player-play` | name · "Run published version N" | Script, each parameter, Mode | Run script ↗ |
| `terminate` | `ti-player-stop` | job id · "Stop job" | Script, current status, what happens | Stop job ↗ |
| `create_schedule` / `update_schedule` | `ti-clock` | name · "New schedule" / "Change schedule" | When (cron in words + expression), Time zone, Enabled, each parameter | Create schedule ↗ / Update schedule ↗ |
| `delete_schedule` | `ti-clock` | name · "Delete schedule" | When, next fire, parameters | Delete schedule permanently ↗ |

- **Side-effect list.** On `create`, `update`, `test_run`, `run` and `create_schedule` / `update_schedule` cards, show write-script's side-effect list as a visible list under the summary ("When it runs, this script will …"). If the code did not come from write-script, show one muted line: "What this code does when it runs was not reviewed" and offer write-script to explain it.
- **Warning line** (one, only when true): a run executes real code now; `publish` changes what runs by slug and on schedules; a schedule on an unpublished script disables itself at its first due fire; `delete_schedule` has no undo in this tool.

**Plain words** (summary and All settings only; Markdown preview and JSON keep exact names):

| Source value | Say |
|---|---|
| `execution_limits.enabled: true` | Run limits on |
| `execution_limits.max_queued_runs: N` | at most N runs waiting |
| `execution_limits.max_concurrent_runs: N` | at most N running at once |
| `concurrency.single_active_enabled: true` | skip a new run while one is waiting or running |
| `concurrency.min_seconds_between_jobs: N` | skip a new run within N s of the last one |
| item `enabled: false` | Disabled: can't run by slug, schedules skip |
| `mode: queue` | Run and wait up to 30 s |
| `mode: queue_nowait` | Queue and return at once |
| `mode: immediate` | Start now (ignores the waiting-runs limit) |
| `force: true` | Publish even while runs are in flight |
| cron | In words from its fields (5-field: minute hour day month weekday; 6/7-field: seconds first, year last), expression beside it |
| `data_type` values, other keys | shown as the doc term, unchanged |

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
    <span style="color:var(--text-secondary)">{Setting label}</span><span style="font-weight:500">{plain value}</span>
  </div>
  {side-effect list, or the not-reviewed line:}
  <p style="font-size:13px;margin:14px 0 4px">When it runs, this script will:</p>
  <ul style="font-size:13px;margin:0;padding-left:18px"><li>{side effect}</li></ul>
  <p style="font-size:13px;color:var(--text-secondary);margin:14px 0 0">{notable settings, joined with ·}</p>
  {only if one of the warnings above applies:}
  <p style="font-size:13px;color:var(--text-warning);margin:6px 0 0">{warning, one line}</p>
  <div style="display:flex;gap:8px;margin-top:14px">
    <button onclick="sendPrompt('Yes, {operation} {target}')">{Verb} {object type} ↗</button>
    <button onclick="sendPrompt('I want to change something in {target}')">Request changes ↗</button>
  </div>
</div>
<details class="rc-panel"><summary>All settings</summary>
  {repeat per group, e.g. Identity, Code, Limits, Parameters, Schedule:}
  <p class="rc-group">{Group}</p>
  <div class="rc-kv"><span class="k">{Label}</span><span>{plain value, or <code>exact_id</code>}</span></div>
</details>
<details class="rc-panel"><summary>Markdown preview</summary>
  {one table per list, e.g. param_inputs with columns name | value | data_type | description, "—" when unset:}
  <table class="rc-md"><thead><tr><th>{exact key}</th></tr></thead><tbody><tr><td><code>{exact value}</code></td></tr></tbody></table>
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
The full Python source goes only in the JSON panel (and in All settings as a `<code>` block if short); the summary shows its line count. For `delete_schedule` (⚠️⚠️) the proceed button names the risk.

**Markdown fallback (only when the render procedure can't run):**
> **{Target display name}**
> {What happens} · {description}
>
> | Setting | Value |
> |---|---|
> | {Setting label} | **{plain value}** |
>
> When it runs, this script will: {side effects, or "not reviewed"} · {warning, if any}
>
> Reply **yes** to {verb} {object type}, or **show settings** / **show markdown** / **show JSON** to see more.

On request: settings as a two-column Markdown table, markdown as Markdown tables with exact names in backticks, JSON in a fenced ` ```json ` block.

## Mental model

- A script is a config item: `id` (UUID, server-made), `slug` (unique across **all** config item types, immutable, `^[a-z][a-z0-9_-]{0,127}$`), `name`, `version` (+1 on every save, including a disable), `enabled`, and `cfg_data` (§6).
- **Save** (`create` / `update`) stores a draft. Saving checks only that `cfg_data` is an object; nothing inside it is checked (§6.2).
- **Publish** checks `cfg_data` and copies the current version into the script's single publication (§9.1). `get` / `list` report `is_published`, `published_version` and `is_stale` (draft newer than the publication).
- **Run** has two lanes: `run` runs the **published** definition by slug (must be published, enabled, not soft-deleted); `test_run` runs source sent in the call against any existing script slug, published or not (§10.4, §10.5).
- Every run is a **job**: `pending` → `processing` → `complete`, with a `result` (`success`, `error`, `canceled`, `skipped`, `warning`, `cleared`, `not_found`; `not_set` until it finishes). A stop request passes through `cancel_requested` (§7).
- **Schedules** fire the published definition on a cron (§10.12). **Disable** (`soft_delete`) sets `enabled: false`; the item stays readable and listed (§8.7).

## Prerequisites

- The Pivotly MCP server must be connected. It authenticates the caller itself; request headers are not tool inputs, and the tenant comes from the MCP request's `x-tenant-id` header.
- The caller needs the permission of each operation (object type:action, §3): `script` (`list`, `view`, `create`, `change`, `delete`, `publish`), `script-job` (`create`, `run`, `view`, `terminate`), `script-schedule` (`view` or `list`, `create`, `change`, `delete`), `job` (`view`). Missing one → HTTP 403 with a bare body `{"error":"Authorization failed. You don't have access to perform this action."}`; say which permission is missing and stop.

## Calling the tool

`config-item_script` takes `{ "operation": "<op>", "args": { … } }` (`args` omitted = `{}`), plus `validate_schema_as` only for `validate_schema`. `args` rejects unknown keys. Results are the raw API response (the envelope below); the listing has no output schema or side-effect annotations, so shapes and side effects here come from the reference doc.

| Operation | § | Does | Side effects |
|---|---|---|---|
| `filter` | 8.1 | List scripts by exact column values | read |
| `get_by_slug` | 8.2 | One script by slug | read |
| `get` | 8.3 | One script by id, with publication state | read |
| `list` | 8.4 | Paged, sorted, filtered list with publication state | read |
| `create` | 8.5 | Save a new script | ⚠️ write |
| `update` | 8.6 | Resubmit a script by id (unknown id creates one) | ⚠️ write |
| `soft_delete` | 8.7 | Disable a script | ⚠️ write |
| `validate_schema` | — | Check `create` / `update` args, write nothing | read |
| `publish` | 9.1 | Make the current version the one that runs | ⚠️ stage: publish |
| `get_publication` | 9.2 | Read the publication | read |
| `list_script_jobs` | 10.1 | Runs of a script (by item id) | read |
| `list_schedule_jobs` | 10.2 | Runs of a schedule | read |
| `get_job` | 10.3 | One job with payloads | read |
| `test_run` | 10.4 | Run inline source (draft lane) | ⚠️ stage: run |
| `run` | 10.5 | Run the published script | ⚠️ stage: run |
| `get_job_status` | 10.6 | One job's status, single read | read |
| `wait_for_job` | 10.7 | Block until a job completes | read |
| `terminate` | 10.8 | Cancel or terminate a job | ⚠️ write |
| `list_python_jobs` | 10.9 | Script jobs of every script by status | read |
| `get_script_queue_status` | 10.10 | A script's active and queued runs and limits | read |
| `list_script_schedules` | 10.11 | A script's schedules | read |
| `create_schedule` | 10.12 | Add a cron schedule | ⚠️ stage: run (recurring) |
| `update_schedule` | 10.13 | Change a schedule | ⚠️ write |
| `delete_schedule` | 10.14 | Delete a schedule | ⚠️⚠️ no undo here |

## Shared mechanics

- **Envelope** (§4). Success: `{ data, meta, status, error: false, message?, pagination? }`. Error: `{ data: null, meta, status, error: true, message, details?, error_code? }`. Request-validation 400s list issues in `details: [{ field, message, code }]`. The 403 body is bare `{ "error": … }`.
- **HTTP vs envelope status.** Equal everywhere except `run`: an unfinished run returns HTTP **202** with envelope `"status": 200`. Branch on the HTTP status / `data.completed`, not the envelope.
- **Many request-caused errors are HTTP 500** with a readable `message` and an `error_code` (save rules, time zone, non-UUID ids, fractional `min_seconds_between_jobs`). Read `message` and `error_code`; don't treat them as transient (§11).
- **Two spellings of the item** (§6.1): reads (`filter`, `get_by_slug`, `get`, `list`) return camelCase (`itemType`, `cfgData`, `fullPath`, `isDeleted`, `parentItemId`, `createdAt` …); writes take and return snake_case (`item_type`, `cfg_data`, `full_path`, `parent_item_id`, `created_at` …). Copy each spelling as shown; when moving a read into an `update`, map `cfgData` → `cfg_data`, `fullPath` → `full_path`.
- **Paging styles** (§5): `filter` uses `page` (1-based, default 1) + `limit` (≤ 100, default 25). `list`, `list_script_jobs`, `list_schedule_jobs`, `list_script_schedules` use `page` (0-based, default 0) + `pageSize` (1–100, default 25); `list_script_schedules` returns `{ rows, rowCount }`. `list_python_jobs` uses `start` (≥ 0, default 0) / `end` (≥ 1, default 100).
- **`sortModel` / `filterModel` are structured JSON in `args`** (arrays / objects); the tool JSON-encodes them. Never pass a pre-encoded string. `sortModel`: `[{ "field", "sort": "asc" | "desc" }]`, default `createdAt` descending. `filterModel` item: `{ "field", "operator", "value"? }`. Sort/filter fields are the camelCase row fields of that operation. Operators: `list` — `contains`, `doesNotContain`, `equals`, `doesNotEqual`, `startsWith`, `endsWith`, `isEmpty`, `isNotEmpty`, `is`, `not`, `isAnyOf`, `=`, `!=`, `>`, `>=`, `<`, `<=`, `after`, `before`, `onOrAfter`, `onOrBefore`, and also the object form `{ items, logicOperator: and|or, quickFilterValues, quickFilterLogicOperator: and|or }`; `list_script_jobs` / `list_schedule_jobs` — `equals`, `contains`, `startsWith`, `endsWith`, `isEmpty`, `isNotEmpty`, `after`, `before`, `onOrAfter`, `onOrBefore`; `list_script_schedules` — `equals`, `contains`, `startsWith`, `endsWith`, `isEmpty`, `isNotEmpty` (value not an array). The platform silently ignores an invalid model; a value of the wrong type for a field fails with 500 (§5.2).
- **Job row** (camelCase, §10): `id`, `status`, `result`, `itemId`, `itemSlug`, `itemName`, `itemVersion`, `queueName` (`python`), `scheduleId`, `createdAt`, `requestedToStartAt`, `startedAt`, `endedAt`, `duration`, `message`, `retryCount`, `maxRetries`, `retryOfRunId`, `retryReason`, plus `tenantId`, `modifiedAt`, `createdBy`, `modifiedBy`, `createdByIdentity`, `modifiedByIdentity`, `itemType`, `itemDescription`, `priority`, `workerName`, `dbPid`, `osPid`, `systemSlug`. Payload reads add `inputData`, `resultData` (runner writes `status_code`, `result_code`, `result_data`, `error`), `metaData`; `get_job` also adds `configData`.
- **`param_inputs`** (run parameters): `[{ "name": "<non-empty>", "value": <any JSON, null allowed; the key is required>, "data_type": <one of array ARRAY object OBJECT text TEXT string STRING integer INTEGER float FLOAT number NUMBER boolean BOOLEAN>, "description"?: "<≤ 500>" }]`. `run` takes it at `args.param_inputs`; `test_run` at `args.parameters.param_inputs`; schedules at `args.parameters.param_inputs`. Use the payload write-script handed over unchanged.
- **`cfg_data`** (§6.2): `script` (string, Python), `execution_limits` (`{ enabled, max_queued_runs, max_concurrent_runs }`), `concurrency` (`{ single_active_enabled, min_seconds_between_jobs }`), `display_name`, `description` (copied into the publication), any other key stored verbatim.

## Reads

### `config-item_script` → `filter` (§8.1)
Exact-match list of scripts; the tool always sends `itemType=script` (there is no `itemType` arg). Read-only.

| Arg | Type | Notes |
|---|---|---|
| `id`, `slug`, `name`, `description`, `fullPath`, `createdBy`, `modifiedBy`, `parentItemId` | string | Exact equality; `name` / `description` case-sensitive; a non-UUID id filter fails with 500 |
| `version`, `depth` | number | Equality |
| `enabled`, `isDeleted` | boolean | Equality; disabled scripts are included unless `enabled` is given |
| `page` | number | 1-based, ≥ 1, default 1 |
| `limit` | number | ≤ 100, default 25 (`0` → empty list; negative → 500) |

Returns `data`: array of camelCase rows; no `pagination`, no total. Errors: 400 bad `page`/`limit` → fix and re-read; 500 `Failed to fetch config items by columns` → check filter values. Example: `{ "operation": "filter", "args": { "slug": "daily-sales-sync" } }`.

### `config-item_script` → `get_by_slug` (§8.2) · `get` (§8.3)
`get_by_slug`: `args.slug` (required). `get`: `args.id` (required, the config item id). Read-only.
- `get_by_slug` returns the camelCase row. `get` also returns `is_published`, `published_version` (null when unpublished), `is_stale`. Use `get` whenever publication state matters.
- Errors: 404 `script with slug "<slug>" not found` / `Config item not found` → the script doesn't exist; 404 `Config item type mismatch: expected script, got <item_type> not found` → the id is another item type; 500 `Failed to fetch config item` → id not a UUID.
- Example: `{ "operation": "get", "args": { "id": "0192f1a2-7c3e-7d10-9a4b-3c5d6e7f8a90" } }`.

### `config-item_script` → `list` (§8.4)
Paged list with sorting, filtering and publication state. Read-only.

| Arg | Type | Notes |
|---|---|---|
| `fetchType` | `list` \| `paginated` | Default `paginated`; `list` returns every match |
| `page`, `pageSize` | number | 0-based; 1–100, default 25 |
| `sortModel`, `filterModel` | array / object | Shared mechanics; fields `id`, `itemType`, `isDeleted`, `version`, `enabled`, `parentItemId`, `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt` |
| `slugContains` | string | Case-insensitive substring of slug |
| `search` | string | Case-insensitive substring of name or slug |

Returns rows (no `isDeleted`, identities or `deletedAt`) with `is_published`, `published_version`, `is_stale`, and `pagination: { page, page_size, total_records }`. Example: `{ "operation": "list", "args": { "search": "sales", "filterModel": [{ "field": "enabled", "operator": "equals", "value": true }] } }`.

### `config-item_script` → `get_publication` (§9.2)
`args.slug` (required). Read-only. Returns `{ slug, active, displayName, description, cfgData, publishedVersion, publishedAt, publishedBy }`, or `data: null` with `message` `Script has no active publication`. Check `active`; it does not reflect the item's `enabled` (use `get`).

## Save

### `config-item_script` → `create` (§8.5) ⚠️
Saves a new, unpublished script. Confirm first → Review card. Not idempotent.

| Arg | Type | Req. | Notes |
|---|---|---|---|
| `data.slug` | string | ! | `^[a-z][a-z0-9_-]{0,127}$`; unique across all config item types; immutable afterwards |
| `data.item_type` | string | ! | Exactly `script` |
| `data.cfg_data` | object | ! | `{ script, execution_limits?, concurrency?, display_name?, description? }`; stored as sent, checked only at publish |
| `data.name` | string | ? | ≤ 255; empty or omitted → the slug |
| `data.description` | string \| null | ? | ≤ 1000 |
| `data.parent_item_id` | string | ? | UUID (lowercase pattern in the tool); `null` rejected |
| `data.full_path` | string | ? | ≤ 500; default the slug |
| `data.enabled` | boolean \| null | ? | Default `true` |
| `data.version` | integer | ? | Ignored, never sent |
| `data.id`, `parameters.id` | string | — | Forbidden on create |

Returns HTTP 201, snake_case row in `data`, `meta: { action: "insert", id, slug, version, item_type }`. Keep `data.id` for later calls.
Errors → next action: 500 `23505` `Slug "<slug>" already exists…` → the script exists; offer `update` instead (message names its id). 500 `22023` `…already exists with item_type "<other type>"…` → another item type owns the slug; ask for a new slug. 500 `23514` → slug breaks the pattern; ask. 400 `ID should not be provided for creation…` → remove the id.
Example: `{ "operation": "create", "args": { "data": { "slug": "daily-sales-sync", "item_type": "script", "name": "Daily sales sync", "cfg_data": { "script": "print(\"sync started\")" } } } }`.

### `config-item_script` → `update` (§8.6) ⚠️
Full resubmission by id. Confirm first → Review card. Each call bumps `version`; last writer wins.

| Arg | Type | Req. | Notes |
|---|---|---|---|
| `id` | string | ! | Config item id |
| `data.slug` | string | ! | The **current** slug (immutable; a different value fails `22023` `Slug mismatch …`) |
| `data.item_type` | string | ! | `script` |
| `data.cfg_data` | object | ! | **Complete** definition; replaces the stored one wholesale |
| `data.name`, `data.description`, `data.parent_item_id`, `data.full_path`, `data.enabled` | as create | ? | Omitted = keep. Empty `name` / `full_path` or `enabled: null` fails `23502`; `description` `null`/`""` clears it |
| `data.id`, `parameters.id` | string | ? | Must equal `id` if sent |

Returns HTTP 200, snake_case row, `meta.action` `update`. **An unknown id creates a new script** (`meta.action` `insert`), so always `get` the id first. Saving never changes the publication: a published script becomes `is_stale` until republished.
Errors: 400 `ID mismatch between URL and body.` → drop the body id; 500 `22023` slug mismatch → resend the stored slug; 500 `23502` → restore the missing field; 500 `Internal server error` with a non-UUID `id` → fix the id.

### `config-item_script` → `soft_delete` (§8.7) ⚠️
Disables the script: `enabled: false`, `version` +1. The item stays readable and listed, its slug stays taken, `isDeleted` stays `false`. Confirm first → Review card.
- Args: `id` (required); optional `data` fields (`slug` = current, `cfg_data` (replaces), `name`, `description`, `parent_item_id`, `full_path`) are saved in the same call; normally send none.
- Effect: `run` now returns 404 `Script not published`; schedules skip their fires but stay enabled; the publication is unchanged; `test_run` still works. Re-enable with `update` and `data.enabled: true`.
- Errors: 404 `Config item not found` / type mismatch → wrong id; 409 `Config item '<id>' is already deleted` → soft-deleted elsewhere, report it.

### `config-item_script` → `validate_schema` (no doc §; derived by the tool)
Runs exactly the input checks of `create` or `update` on the given `args` and writes nothing. Read-only, needs no confirmation, crosses no stage.
- **Only if the live tool lists it**: check the `operation` enum of `config-item_script` as the client shows it now. If `validate_schema` is missing, or a call is rejected because `operation` does not accept it, skip every validation step for the rest of the conversation and go straight to the Review card; never report that as a payload problem.
- Input: `{ "operation": "validate_schema", "validate_schema_as": "create" | "update", "args": <exactly the args that operation will be sent> }`. `validate_schema_as` is required here and not allowed with any other operation.
- **Passed** (the result text starts with `validation: passed`): show the card for the same `args`; it may carry one muted line from the result's `not_checked`, e.g. "Checked before saving · slug uniqueness is checked when it saves".
- **Rejected** (each issue with its path, e.g. `args.data.slug: …`): fix mechanical issues yourself (missing `item_type: "script"`, a forbidden `data.id` on create, your own type mistake). A fix that changes a value the user gave (their slug, name, enabled flag) is shown and asked first. Never touch `cfg_data.script`: code problems go back to write-script. Validate again; after 3 failed rounds, stop and report.
- `cfg_data` contents are not checked (they are not checked at save either), so a pass says nothing about publish; see the publish readiness check.

## Publish

### `config-item_script` → `publish` (§9.1) ⚠️ stage
Validates the saved `cfg_data` and makes the current version the one `run` and schedules use. Confirm on its own card, after showing the saved version.
- Args: `slug` (required); `force` (boolean, default `false`; `true` publishes even while runs are in flight; only on a separate force card).
- Checks in order: in-flight guard (unless `force`) → script exists, not soft-deleted (`enabled` is **not** checked) → `script` non-blank string → `execution_limits` shape → `concurrency` shape.
- Returns `data: { slug, published_version }`, `message` `Script published`; with `force`, `meta.forced` and `meta.inFlightAtPublish`. Jobs already queued keep their old definition. Republishing an unchanged version succeeds.
- Errors → next action: 409 `SCRIPT_JOB_IN_FLIGHT` (`details.inFlightCount`, `details.inFlightJobs[]` of `{ jobId, status, startedAt, … }`) → nothing published; show the jobs, offer: wait (`wait_for_job`), stop them (`terminate`, own gate), or force publish (own card). 400 `SCRIPT_REQUIRED` (`Script has no content`) → the code is empty: back to write-script. 400 `EXECUTION_LIMITS_INVALID` / `CONCURRENCY_INVALID` → fix the limits via `update`, then publish again. 404 `NOT_FOUND` → wrong slug.
- **Readiness check before the card** (from §6.2, no call): `cfg_data.script` is a string with non-space content; `execution_limits`, if present and not null, is an object with boolean `enabled` and whole-number `max_*` ≥ 1; `concurrency`, if present and not null, is an object with boolean `single_active_enabled` and `min_seconds_between_jobs` a **whole** number ≥ 0 (a fraction publishes but makes every later run fail with 500 `Failed to queue Python job`). Report problems instead of showing the card.

## Run

### `config-item_script` → `test_run` (§10.4) ⚠️ stage
Queues a run of source sent in the call, attributed to an existing script slug (published or not, `enabled` not checked). The code really runs: its side effects happen. Confirm first → Review card with the side-effect list.

| Arg | Type | Req. | Notes |
|---|---|---|---|
| `script_content` | string | ! | Python source, not blank (from write-script, unchanged) |
| `script_slug` | string | ! | Must resolve to a script; its limits and concurrency apply (published definition if any, else the draft) |
| `parameters` | object | ? | Default `{}`; use `{ "param_inputs": [ … ] }` |
| `script_id` | string | ? | UUID recorded as `data.item_id`; not checked |
| `mode` | `queue` \| `queue_nowait` \| `immediate` | ? | Default `queue`; `queue` and `queue_nowait` behave the same here; `immediate` also asks the runner to start now |

Returns HTTP 201 `data: { kind: "created", jobId }` → follow with `wait_for_job` / `get_job_status`; or `{ kind: "skipped", reason: "single_active" | "min_seconds_between_jobs", existingJobId }` → no job, explain the rule and point to the existing run. A script error does not fail the call; it shows as `result: error` on the job.
Errors: 404 `Script with slug <script_slug> not found`; 409 `MAX_QUEUED_EXCEEDED` (`details.limitSnapshot`) → too many waiting runs, a skipped job row was written; 500 `Failed to queue Python job` → often a fractional `min_seconds_between_jobs`.
Example: `{ "operation": "test_run", "args": { "script_slug": "daily-sales-sync", "script_content": "print(\"draft test\")", "parameters": { "param_inputs": [{ "name": "region", "value": "emea", "data_type": "string" }] } } }`.

### `config-item_script` → `run` (§10.5) ⚠️ stage
Runs the **published** definition. Confirm first → Review card (published version, parameters, mode, side-effect list).

| Arg | Type | Req. | Notes |
|---|---|---|---|
| `script_slug` | string | ! | Must be runnable: active publication, item enabled and not soft-deleted, published `script` not blank |
| `param_inputs` | array | ? | Default `[]`; items as Shared mechanics (`value` key required) |
| `mode` | `queue` \| `queue_nowait` \| `immediate` | ? | Default `queue` |

Results by mode (check the HTTP status and `data`):
- `queue`: finished within 30 s → 200 `{ completed: true, row }`; check `row.result` (`completed` is not success). Not finished → 202 `{ completed: false, save: { kind: "created", jobId }, message }` → `wait_for_job`. **A run that failed with `error` inside the 30 s is also reported as 202 still running**: read the real state with `get_job_status`.
- `queue_nowait`: 201 `{ kind: "created", jobId }` at once.
- `immediate`: like `queue` (200 finished / 202 with a `reason` such as `wait_expired`); skips the waiting-runs limit.
- Skipped by a concurrency rule: `save.kind` / `kind` `skipped` with `reason` and `existingJobId`.
Errors → next action: 404 `Script not published` → check `get`: unpublished, disabled or blank; offer publish or re-enable (own gates). 409 `MAX_QUEUED_EXCEEDED` → explain `limitSnapshot`. `immediate` runner errors carry `meta.runnerStatus` / `meta.operation` `execute`; 503 may include `meta.retryAfterSeconds` → report it, retry only on a new yes. Don't use `queue` for a script that queues another run of itself while `max_concurrent_runs` is 1; use `queue_nowait`.
Example: `{ "operation": "run", "args": { "script_slug": "daily-sales-sync", "param_inputs": [{ "name": "region", "value": "emea", "data_type": "string" }], "mode": "queue_nowait" } }`.

## Jobs

### `config-item_script` → `get_job_status` (§10.6) · `wait_for_job` (§10.7)
Read-only. `get_job_status`: `args.job_id` (UUID), one read → `{ job_id, status, result, result_data, created_at, started_at, ended_at, retry_count, max_retries, message, error? }` (`error` only when `result` is `error`). 400 `Job with ID <job_id> not found` → wrong id.
`wait_for_job`: `args.job_id`, `args.timeout` (ms, 1000–300000, default 30000). Returns the job row with payloads once `complete`. **Fails with 500 when the job ends with `error`** (`Job <job_id> failed: <error text>`: report that text as the run's error) **or on timeout or an unknown id** (`Job <job_id> did not complete within timeout`: check with `get_job_status` before concluding anything).

### `config-item_script` → `terminate` (§10.8) ⚠️
Cancels a pending job or asks a running one to stop. Read `get_job_status` first; confirm → Review card.
- Args: `job_id` (required); `reason` (default `user_requested`); `requested_by` (default `api_user`); `mode` (`immediate` signals the runner directly, else the queue path).
- Returns `{ action: "none" | "cancelled" | "terminated", success, message, details? }`. `none` → already complete or already stopping. Verify the final state with `get_job_status` (lands `complete`, usually `canceled`).

### `config-item_script` → `get_job` (§10.3) · `list_script_jobs` (§10.1) · `list_schedule_jobs` (§10.2)
Read-only.
- `get_job`: `args.id` (job UUID) → job row + `inputData`, `configData` (the definition when queued), `metaData`, `resultData`. 404 `Job not found`.
- `list_script_jobs`: `args.itemId` (the script's config item id, required), `page`, `pageSize`, `sortModel`, `filterModel` (job row fields). Every status, every caller; `pagination` included. Use this for a script's run history.
- `list_schedule_jobs`: `args.scheduleId` (required), same paging. Runs fired by schedules may not carry `scheduleId`, so this can be empty; fall back to `list_script_jobs`.
- `tenantId` is accepted and has no effect.

### `config-item_script` → `list_python_jobs` (§10.9) · `get_script_queue_status` (§10.10)
Read-only.
- `list_python_jobs`: `args.statuses` = **one comma-separated string, no spaces**, of `pending`, `processing`, `cancel_requested`, `complete` (default `pending,processing`); `start` / `end` window. Returns `{ jobs, count }` across every script and caller, newest first.
- `get_script_queue_status`: `args.script_slug` → `{ scriptSlug, active[], queued[], counts: { active, queued }, limits: { enabled, maxConcurrentRuns, maxQueuedRuns }, atCapacity }`. Use before publishing (in-flight runs) and when runs pile up.

## Schedules

### `config-item_script` → `list_script_schedules` (§10.11)
Read-only. `args.slug` (required), `page`, `pageSize`, `sortModel`, `filterModel` (schedule row fields). Returns `{ rows, rowCount }`; rows: `id`, `cronExpression`, `timezone`, `enabled`, `parameters`, `nextFireAt`, `lastFireAt`, `executionCount`, `version`, `info` (auto-disable markers: `disabled_reason` `item_resolution_failed`), and more. Unknown slug → empty list.

### `config-item_script` → `create_schedule` (§10.12) ⚠️ stage
Adds a cron schedule that fires the **published** definition. Confirm first → Review card. Not idempotent (a repeat creates another schedule).

| Arg | Type | Req. | Notes |
|---|---|---|---|
| `scriptSlug` | string | ! | Existing, not soft-deleted script; need not be published yet |
| `cronExpression` | string | ! | 5 fields (minute hour day month weekday), 6 (seconds first), 7 (seconds first, year last) or an `@` shortcut such as `@daily`; ≥ 10 s between fires |
| `timezone` | string | ? | IANA name, default `UTC`; an invalid name fails with 500 |
| `enabled` | boolean | ? | Default `true` |
| `info` | object | ? | Caller metadata |
| `parameters` | object | ? | `{ max_retries?: integer ≥ 0, param_inputs?: [ … ] }` |

Returns the snake_case schedule (`id`, `cron_expression`, `next_fire_at`, …) plus `published`. If `published` is `false`, warn: at its first due fire the schedule disables itself (`info.disabled_reason` `item_resolution_failed`); publish first. A published but disabled script makes fires skip.
Errors: 400 `Invalid cron expression: "<expr>". …` → fix the cron with the user; 404 `Config item not found` / 400 `Config item <scriptSlug> not found` → wrong slug; 500 `Failed to create script schedule` → invalid time zone or a cron that never fires again.
Example: `{ "operation": "create_schedule", "args": { "scriptSlug": "daily-sales-sync", "cronExpression": "0 7 * * 1-5", "timezone": "America/New_York" } }`.

### `config-item_script` → `update_schedule` (§10.13) ⚠️ · `delete_schedule` (§10.14) ⚠️⚠️
- `update_schedule`: `args.id` (schedule UUID, required); optional `cronExpression`, `timezone`, `enabled` (also re-enables an auto-disabled schedule), `info` and `parameters` — **both replace the stored object**, so read the row with `list_script_schedules` and resend everything to keep. The script can't change. Returns the schedule without `published`. 404 `Script schedule not found`; 500 `Failed to update script schedule` → invalid time zone, dead cron, or a schedule with a tenant.
- `delete_schedule`: `args.id`. Soft-deletes: stops future fires, disappears from lists; queued runs unaffected; no restore operation exists in this tool. Returns `{ deleted: true, id }`; a repeat → 409 `Schedule '<id>' is already deleted`. Suggest `update_schedule` with `enabled: false` if the user may want it back.

## Workflows

**Find or inspect a script.** Name/slug known → `get_by_slug`, then `get` with its `id` for `is_published` / `is_stale`. Vague → `list` with `search`. Show name, slug, version, enabled, published version, stale.

**Create a script** (code from write-script, or from the user).
1. Ask for what's missing: slug (suggest one matching `^[a-z][a-z0-9_-]{0,127}$`), name. `get_by_slug`: if found, offer **Update a script** instead.
2. Build `args.data` (`item_type: "script"`, `cfg_data` with the code unchanged, limits only if asked).
3. Validate, only if the live tool lists `validate_schema` (otherwise go to step 4): `validate_schema_as: "create"` with the exact `create` args. Rejected → fix mechanical issues; ask before changing a user value; never touch the code; again; after 3 rounds stop and report. Passed → step 4.
4. ⚠️ Review card with the side-effect list (render, then wait). Change requested → back to step 3.
5. `create` with exactly that payload. Error → report, propose, back to step 3; never retry unasked.
6. Report id, slug, version 1, unpublished. Offer: test it (**Test-run code**) or **Publish a script**. STOP.

**Update a script.**
1. `get` (by id, or `get_by_slug` → `get`) to confirm it exists and to copy the current `slug` and full `cfgData`.
2. Build `update` args: `id`, `data.slug` (current), `data.item_type: "script"`, `data.cfg_data` = stored definition with only the requested change (new code from write-script replaces `script`).
3. Validate, only if the live tool lists `validate_schema`: `validate_schema_as: "update"` with the exact args (rules as in Create step 3).
4. ⚠️ Review card showing what changes (render, then wait).
5. `update`. Check `meta.action` is `update`; `insert` means a new script was made: tell the user.
6. Report the new version; if published, it is now stale. Offer **Publish a script**. STOP.

**Test-run code** (draft lane, nothing published).
1. Need: script slug (must exist), code, `param_inputs` (from write-script; ask for values only the user knows), mode (default `queue`).
2. ⚠️ Review card: "Test run of unsaved code", parameters, side-effect list (render, then wait).
3. `test_run`. `skipped` → explain the rule, stop. `created` → `wait_for_job` (e.g. `timeout` 120000) and report `result` and `resultData`, or the error text. Script errors go to write-script to fix. STOP.

**Publish a script.**
1. `get` → version, `published_version`, `is_stale`, `enabled`. `get_script_queue_status` → runs in flight.
2. Readiness check (publish section). Problems → report; code problems go to write-script.
3. ⚠️ Review card: "Publish version N" (was N-1 or never), what changes (runs by slug and schedules use it), runs in flight, and a note if `enabled` is false (it publishes but can't run until re-enabled) (render, then wait).
4. `publish` with `force: false`. 409 `SCRIPT_JOB_IN_FLIGHT` → show jobs, offer wait / stop / force publish; force needs its own card.
5. Verify: `get_publication` (`active: true`, `publishedVersion` = version) and report that. Offer **Run a published script** or a schedule. STOP.

**Run a published script.**
1. `get` → must be `is_published` and `enabled`; if `is_stale`, tell the user the run uses published version N, not the newer draft, and offer to publish first (own gate).
2. Collect `param_inputs` values; choose mode (default `queue`; `queue_nowait` for long runs).
3. ⚠️ Review card with the side-effect list (render, then wait).
4. `run`. Report by result: `completed: true` → `row.result`; still running / 202 → `wait_for_job` or `get_job_status` (a 202 can hide an `error`); skipped → reason and `existingJobId`.

**Follow or stop a run.** "Did it finish?" → `get_job_status` (or `list_script_jobs` with the script's `id` for recent runs). "Wait for it" → `wait_for_job`. "Stop it" → `get_job_status`, ⚠️ Review card (render, then wait), `terminate`, then `get_job_status` to confirm.

**Schedule a script.**
1. `get` → if not published, warn and offer **Publish a script** first (own gate).
2. Agree cron, time zone (ask; default `UTC`), parameters. `list_script_schedules` to avoid a duplicate.
3. ⚠️ Review card: when in words + expression, time zone, parameters, side-effect list (render, then wait).
4. `create_schedule`; report `next_fire_at` and `published`.
To change: `list_script_schedules` → build full `parameters` / `info` → ⚠️ Review card (render, then wait) → `update_schedule`. To delete: ⚠️⚠️ Review card (render, then wait) → `delete_schedule`.

**Disable or re-enable.** Disable: `get`, `list_script_schedules` (schedules will skip), ⚠️ Review card (render, then wait), `soft_delete`, report `enabled: false`. Re-enable: **Update a script** with `data.enabled: true`.

## User phrasing → call

| User says | Call |
|---|---|
| show / find my script X | `get_by_slug` `{ slug }` → `get` `{ id }` |
| which scripts do we have, scripts about sales | `list` `{ search: "sales" }` |
| save this code as a new script | Create workflow → `create` |
| change the code / limits of X | Update workflow → `update` |
| check this before saving, is this valid? | `validate_schema` with `validate_schema_as` `create` / `update` |
| test this code, try it before publishing | `test_run` |
| publish / go live / is it live? | `publish` / `get_publication` + `get` |
| is the script stale? | `get` → `is_stale` |
| run X for region emea | `run` `{ script_slug, param_inputs }` |
| did my run finish, why did it fail | `get_job_status` `{ job_id }`, `get_job` for payloads |
| wait for it | `wait_for_job` `{ job_id, timeout }` |
| stop / cancel that job | `terminate` `{ job_id }` |
| what's running / queued right now | `list_python_jobs` `{ statuses: "pending,processing" }` or `get_script_queue_status` |
| run history of X | `list_script_jobs` `{ itemId }` |
| run it every weekday at 7 | `create_schedule` `{ scriptSlug, cronExpression: "0 7 * * 1-5", timezone }` |
| pause / change / remove the schedule | `update_schedule` `{ id, enabled: false }` / `update_schedule` / `delete_schedule` |
| turn off / delete the script | `soft_delete` (disables only) |
| fix the code, why is my Python wrong | hand over to the write-script skill |

## Pitfalls

- **`soft_delete` only disables.** `isDeleted` stays `false`, the item stays listed, the slug stays taken; there is no unpublish operation.
- **`update` creates on an unknown id** and needs the complete `cfg_data` and the current slug every time.
- **Save checks nothing in `cfg_data`**; publish does. A save (and a `validate_schema` pass) does not mean it will publish.
- **`run` in `queue` mode reports a run that failed within 30 s as still running (202)**; always confirm with `get_job_status`. `completed: true` does not mean success either.
- **`wait_for_job` returns 500 for a failed job and for a timeout or unknown id**; read the message.
- **Publish ignores `enabled`**; `run` and schedules still refuse a disabled script. `get_publication` does not show `enabled`.
- **A schedule on an unpublished script disables itself** at its first due fire; re-enable it with `update_schedule` after publishing.
- **`update_schedule` replaces `info` and `parameters` wholesale.**
- **Fractional `min_seconds_between_jobs`** publishes, then every run fails with 500 `Failed to queue Python job`. Use whole seconds.
- **`max_queued_runs` refusals write a skipped job row**; the check takes no lock, so concurrent calls can both pass. `immediate` mode skips it.
- **`list_schedule_jobs` may miss schedule-fired runs**; use `list_script_jobs`.
- **In-flight details** (`inFlightJobs`, `get_script_queue_status`): `triggeredBy` is always `manual` and `userId` `null`; don't use them to tell scheduled runs from manual ones.
- **Reads always show `parentItemId: null`**, even when a parent is stored.
- **Many request mistakes come back as 500** (slug rules, time zone, non-UUID ids). They are not transient: fix, don't retry.
- **Not documented** (say so rather than guess): the text format of `duration`; keys the runner writes into `resultData` beyond `status_code`, `result_code`, `result_data`, `error`; how the runner checks `value` against `data_type`; how the runner uses `parameters.max_retries`; whether other `cfg_data` keys are read by the runner; whether `immediate` runs bypass `max_concurrent_runs`; whether a script job ever carries the statuses `not_set`, `staged` or `preprocessing`.
