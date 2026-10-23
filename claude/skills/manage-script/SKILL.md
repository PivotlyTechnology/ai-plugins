---
name: manage-script
description: Find, read, list, create, update, disable (soft_delete), publish, test-run and run Pivotly scripts (config items holding Python code in cfg_data.script), follow, wait for and terminate their jobs, read job history and queue status, and manage their cron schedules through the Pivotly MCP tool config-item_script. Use it whenever someone mentions a Pivotly script, a script job or run, or a script schedule, even without naming Pivotly, e.g. create a script called daily-sales-sync, save this code to the script, test this code before publishing, publish my script, run the sales sync for region emea, did my run finish, stop that job, run it every weekday at 7, is the script stale, disable that script, SCRIPT_JOB_IN_FLIGHT, MAX_QUEUED_EXCEEDED. Writing or fixing the Python itself belongs to the write-script skill.
category: core
---

```skill
category: core
```

# Manage Pivotly scripts, jobs and schedules

Drives one MCP tool, `config-item_script`, through the whole life of a script: author, publish, run, monitor, schedule. `§` numbers cite the internal script API reference (revision 2026-10-12). That document is **not shipped** with this plugin; everything needed is here.

## Safety / confirmation policy

- **Every write needs its own yes.** Writes: `create`, `update`, `soft_delete`, `publish`, `test_run`, `run`, `terminate`, `create_schedule`, `update_schedule`, `delete_schedule`. Before each one, render the Review card with `show_widget` and wait; Markdown only when that tool is unavailable. Reads run without asking.
- **One confirmation covers one call.** Never chain two writes on one yes. "Create and publish it" or "publish and run it" is two or three separate gates, each shown after the previous result is on screen.
- **Never advance a stage unasked.** Create/update ends at the save: report it and *offer* publish. Publish ends at publish: report it and *offer* a run or a schedule. A run ends at the job result.
- **Resolve unknowns before the card.** Slug, code, inputs, cron, timezone: ask first, then show the final payload. No `<placeholder>` in a card, and no reply option that both answers a question and approves.
- **Runs execute real code.** `test_run`, `run` and every schedule fire run the Python for real; whatever it does (writes data, sends mail, calls APIs) happens.
- **Verify every crossing** (publish, run, terminate, schedule changes) with the read named in its workflow, and report that, not the HTTP status.
- **`force: true` on `publish` only on an explicit request**, after the user has seen the in-flight jobs from a 409.
- Never send `Authorization`, `x-tenant-id` or `x-app-slug`: they are not tool inputs.

## Review card

Every ⚠️ step shows this card and waits for the reply. Never call the tool before it.

**Render procedure (required, in this order):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]` (platform `desktop` unless the client is mobile). Don't mention it.
3. Call `show_widget` with the HTML card below and a specific `title`, e.g. `review_publish_daily_sales_sync`.
4. End the turn. Don't restate the card in prose (one short line at most). Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback. Never put `<details>` or HTML in the fallback.

**What each card shows** (icons are Tabler outline; summary headers "Setting" | "Value", or "Input" | "Value · type" for run inputs):

| Operation | Icon | Title · subtitle | Summary rows | Warning line |
|---|---|---|---|---|
| `create` | `ti-code` | name · "New script · {description}" | Slug, Name, Code, Queue limit, One at a time, Gap between runs, Enabled | "The slug can never change or be reused." |
| `update` | `ti-code` | name · "Save version {v+1} · not live until published" | each changed setting "old → new"; Code changed/unchanged | "The whole cfg_data is replaced." |
| `soft_delete` | `ti-code` | name · "Disable script · {slug}" | Slug, Version, Published | "Runs and scheduled fires stop until it is re-enabled." |
| `publish` | `ti-code` | name · "Publish version {version}" | Version to publish, Live now, Code, limits | "Replaces the live version; there is no publication history." |
| `test_run` | `ti-player-play` | slug · "Test run · code from this chat, not saved" | Code, Parameters, Mode | "Runs real code." |
| `run` | `ti-player-play` | name · "Run published version {n} · {mode}" | one row per input | "Runs real code." |
| `terminate` | `ti-player-stop` | script · "Stop job · now {status}" | Job, Started, Mode | — |
| `create_schedule` | `ti-calendar-time` | slug · "New schedule · {cron in words}" | Cron, Timezone, Enabled, inputs | if not published: "The schedule disables itself at its first due time." |
| `update_schedule` | `ti-calendar-time` | slug · "Change schedule" | changed fields "old → new" | `info`/`parameters` replaced whole; catch-up fire (Pitfalls) |
| `delete_schedule` | `ti-calendar-time` | slug · "Delete schedule · {cron}" | Cron, Timezone, Next fire | "Cannot be restored; create a new one instead." |

Publish, run and schedule cards summarize what was **saved** (read back with `get` / `get_publication`), not the create payload approved earlier.

**Plain words** (visible summary and All settings only; Markdown preview and JSON keep exact names)
| Source value | Say |
|---|---|
| `cfg_data.script` | "Python · {n} lines" (first line as a hint) |
| `execution_limits.enabled: true` + `max_queued_runs: 5` | Queue limit on · at most 5 waiting |
| `execution_limits.max_concurrent_runs: 1` | Max running 1 (reported only) |
| `concurrency.single_active_enabled: true` | One at a time (new run skipped while one waits or runs) |
| `concurrency.min_seconds_between_jobs: 60` | At least 60 s between runs |
| `enabled: false` | Disabled · runs and fires stop |
| `display_name` / `description` in `cfg_data` | Published name / Published description |
| `mode: queue` / `queue_nowait` / `immediate` | Queued, waits up to 30 s / Queued, returns at once / Start now, skips queue limit |
| `force: true` | Publish although runs are in flight |
| `cronExpression` (5 fields) | minute hour day-of-month month day-of-week in words, plus the exact expression |
| `param_inputs[].data_type` | shown unchanged (its meaning to the runner is not documented) |

**HTML card** (the `widget_code`; theme colors only through CSS variables, weights 400/500). Keep `<style>` and the closing `<script>` exactly; fill only the `{…}` parts:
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
    <span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">{Setting}</span><span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">{Value}</span>
    <span style="color:var(--text-secondary)">{Label}</span><span style="font-weight:500">{Plain value}</span>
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
  <p class="rc-group">{Group, e.g. Identity, Code, Limits, Inputs}</p>
  <div class="rc-kv"><span class="k">{Label}</span><span>{plain value, or <code>exact_id</code>}</span></div>
</details>
<details class="rc-panel"><summary>Markdown preview</summary>
  <table class="rc-md"><thead><tr><th>{exact key}</th>{…}</tr></thead><tbody><tr><td><code>{exact value}</code></td>{… "—" when unset}</tr></tbody></table>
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
*All settings* lists every other value in grouped label | value rows. *Markdown preview* is rendered tables (one per list, e.g. `param_inputs`, then a key | value table). *JSON* is exactly the `operation` and `args` that will be sent, including the full `script` text. Together the panels cover every value in the call. ⚠️⚠️ steps name the risk on the button ("Delete schedule permanently ↗").

**Markdown fallback (only when the render procedure can't run):**
> **{Target display name}**
> {What happens} · {description}
>
> | Setting | Value |
> |---|---|
> | {Label} | **{Plain value}** |
>
> {notable settings} · {warning, if any}
>
> Reply **yes** to {verb} {object type}, or **show settings** / **show markdown** / **show JSON** to see more.

On request: settings as a two-column Markdown table, markdown as Markdown tables with exact names in backticks, JSON in a fenced ` ```json ` block.

## Mental model

- A **script** is a config item (`item_type` `script`) with an `id` and a `slug` (unique across every config item type, permanent, never reusable). Its `cfg_data` holds the Python in `script`, plus optional `execution_limits`, `concurrency`, `display_name`, `description`.
- **Stages:** author (`create`/`update`, nothing in `cfg_data` is checked) → **publish** (checks `cfg_data` and copies it, with the item's `version`, into the script's single publication) → **run** (`run`, schedule fires) → **monitor** (jobs) → **schedule** (cron). Runs and schedules use only the publication, so a saved change does nothing until republished; `get`/`list` report `is_stale: true` meanwhile.
- `test_run` runs code sent in the call under an existing script's slug, without publishing.
- A **job** is one run, in the `python` queue: status `pending` → `processing` → `complete` (whatever the result); its `result` (`success`, `error`, `skipped`, `canceled`, …) is the outcome.
- `soft_delete` only **disables** (`enabled: false`): runs return 404 and fires are skipped; `update` with `enabled: true` re-enables.
- To write or fix a script's Python, or explain a failure raised inside the script, use the `write-script` skill.
- Which inputs a script expects is declared in its Python with `declare_param` (see `write-script`); read `cfg_data.script` instead of asking the user how the script reads its parameters.

## Prerequisites

- The Pivotly MCP connector is connected and authorized. The server authenticates each call (`Authorization: Bearer <JWT>`) and takes the tenant from the MCP request's `x-tenant-id` header; none of that is a tool input.
- Each operation needs one permission (§3.2): `script` + `list`/`view`/`create`/`change`/`delete`/`publish` (authoring, publish); `job` + `view` (`list_script_jobs`, `list_schedule_jobs`, `get_job`); `script-job` + `create` (`test_run`), `run`, `view`, `terminate`; `script-schedule` + `view` or `list`, `create`, `change`, `delete`. A missing permission returns 403 `{"error":"Authorization failed. You don't have access to perform this action."}` (not the envelope): tell the user which permission is missing; don't retry.
- `run` needs a runnable script: an active publication, the item enabled and not deleted, and non-blank published code.

## Tool: `config-item_script`

Call shape: `{ "operation": <one of 23>, "args": { … } }`. `operation` is required; `args` defaults to `{}`; unknown arg keys are rejected by the schema. Names below are exactly the tool's.

- **Output:** the raw API response envelope (Shared mechanics). The listing has no `outputSchema`; the shapes below come from the reference.
- **Errors:** read every result for `error: true` (envelope with `message`, maybe `details`, `error_code`) or a bare `{"error": …}` (403). Whether a failed call is also flagged `isError` by MCP is **not documented**. Save and publish failures carry `error_code`. Never retry a write automatically; reads are safe to retry.
- **Side effects:** the listing has no `annotations`; the classification below comes from the reference.

### Read operations (no confirmation)

| `operation` (§) | `args` (! required) | Returns in `data` | Notes |
|---|---|---|---|
| `filter` (8.1) | `itemType`! = `"script"`; exact-match filters `id`, `slug`, `name`, `description`, `fullPath`, `version`, `depth`, `enabled`, `isDeleted`, `createdBy`, `modifiedBy`, `parentItemId`; `page` (≥1, default 1), `limit` (≤100, default 25) | array of camelCase records (`id`, `slug`, `name`, `version`, `enabled`, `cfgData`, …), no publication fields, no total | Unordered. Deleted items included unless `isDeleted: false`. Non-UUID `id`/`createdBy`/`modifiedBy`/`parentItemId`, fractional `version`/`depth` → 500 `Failed to fetch config items by columns`. |
| `get_by_slug` (8.2) | `slug`! (exact, case-sensitive) | one camelCase record | 404 `script with slug "<slug>" not found`. No publication fields. |
| `get` (8.3) | `id`! | record + `is_published`, `published_version`, `is_stale` | 404 `Config item not found`, or `Config item type mismatch: expected script, got <item_type> not found`; non-UUID → 500 `Failed to fetch config item`. |
| `list` (8.4) | `fetchType` (`paginated` default \| `list` = all rows), `page` (0-based), `pageSize` (1–100, default 25), `slugContains`, `search` (name or slug, case-insensitive), `sortModel`, `filterModel` | rows (`id`, `slug`, `name`, `version`, `enabled`, `cfgData`, `is_published`, `published_version`, `is_stale`, …) + `pagination.total_records` | Default sort `createdAt` desc. Publication fields can't be sorted or filtered. |
| `get_publication` (9.2) | `slug`! | `slug`, `active`, `displayName`, `description`, `cfgData`, `publishedVersion`, `publishedAt`, `publishedBy` | `data: null` + `Script has no active publication` when none (also for an unknown slug). |
| `list_script_jobs` (10.1) | `itemId`! (the script's `id`), `page`, `pageSize`, `sortModel`, `filterModel` (array form only); `tenantId` is ignored, don't send | job records (32 keys, no payloads) + `pagination` | Every job of the script: runs, test runs, fires, refusal records. |
| `list_schedule_jobs` (10.2) | `scheduleId`!, same paging args | job records + `pagination` | Often empty for script schedules (Pitfalls). |
| `get_job` (10.3) | `id`! (job id) | job record + `inputData`, `configData`, `metaData`, `resultData` | 404 `Job not found`. Use it for inputs, the code that ran, and output. |
| `get_job_status` (10.6) | `job_id`! | `job_id`, `status`, `result`, `result_data`, `created_at`, `started_at`, `ended_at`, `retry_count`, `max_retries`, `message`, `error` (only on result `error`) | Unknown job → 400 `Job with ID <job_id> not found`. |
| `wait_for_job` (10.7) | `job_id`!, `timeout` (ms, 1000–300000, default 30000) | full job record with payloads, when it ends with any result but `error` | 500 `Job <job_id> failed: <error text>` and 500 `Job <job_id> did not complete within timeout` are job outcomes, not tool faults; a timeout cancels nothing. |
| `list_python_jobs` (10.9) | `statuses` (comma list of `pending`, `processing`, `cancel_requested`, `complete`, no spaces; default `pending,processing`), `start` (≥0, default 0), `end` (≥1, default 100) | `jobs` (all scripts, newest first, payloads `null`), `count` (= length, not a total) | Window is approximate: page size `max(1, end − start)`, page `floor(start / size)`. |
| `get_script_queue_status` (10.10) | `script_slug`! | `scriptSlug`, `active` (processing), `queued` (pending), `counts`, `limits` {`enabled`, `maxConcurrentRuns`, `maxQueuedRuns`}, `atCapacity` | Snapshot. `cancel_requested` jobs appear in neither list. 404 `Script with slug <script_slug> not found`. |
| `list_script_schedules` (10.11) | `slug`!, `page`, `pageSize`, `sortModel`, `filterModel` (array; `equals`, `contains`, `startsWith`, `endsWith`, `isEmpty`, `isNotEmpty`) | `rows` (camelCase: `id`, `cronExpression`, `timezone`, `enabled`, `parameters`, `nextFireAt`, `lastFireAt`, `executionCount`, `info`, …), `rowCount` | Deleted schedules never appear. |

### `create` — create a script (§8.5) ⚠️ confirm → Review card

Saves a new item at `version` 1. Does not publish. Not idempotent.

| `args` key | Type | Req | Default | Notes |
|---|---|---|---|---|
| `data.slug` | string | yes | — | `^[a-z][a-z0-9_-]{0,127}$`; unused by any config item, deleted ones included; permanent |
| `data.item_type` | string | yes | — | exactly `"script"` |
| `data.cfg_data` | object | yes | — | `script` (Python), `execution_limits` {`enabled`, `max_queued_runs` ≥1, `max_concurrent_runs` ≥1}, `concurrency` {`single_active_enabled`, `min_seconds_between_jobs` ≥0, whole number}, `display_name`, `description`; not checked until publish |
| `data.name` | string ≤255 | no | the slug | `null` rejected |
| `data.description` | string ≤1000 or null | no | `null` | |
| `data.parent_item_id` | UUID | no | `null` | can't be cleared later |
| `data.full_path` | string ≤500 | no | the slug | |
| `data.enabled` | boolean or null | no | `true` | |
| `data.version`, `data.id`, `parameters.id` | — | never send | — | `version` ignored; an id → 400 `ID should not be provided for creation. Use PATCH for updates.` |

Output 201: `data` snake_case record (`id`, `slug`, `version`, `enabled`, `cfg_data`, `created_at`, …); keep `data.id`. Errors: 400 + `details[]` (validation); 400 `Item type mismatch: URL specifies "script" but body specifies "<value>".`; 500 `error_code` `23505` (slug used by a script), `22023` (slug used by another item type), `23514` (slug pattern). On a slug clash, propose a new slug.

```json
{"operation":"create","args":{"data":{"slug":"daily-sales-sync","item_type":"script","name":"Daily sales sync","cfg_data":{"script":"print(1 + 1)","execution_limits":{"enabled":true,"max_queued_runs":5,"max_concurrent_runs":1}}}}}
```

### `update` — save a new version (§8.6) ⚠️ confirm → Review card

Full resubmission of `slug`, `item_type` and **complete** `cfg_data` (replaced wholesale, never merged); other fields patched. `version` +1 on every call, no optimistic lock (last write wins). Does not change what runs until `publish`.

| `args` key | Req | Notes |
|---|---|---|
| `id` | yes | the item id from `get`/`list`/`create`. **An unknown id creates a new script with that id** (`meta.action` `insert`), so always take it from a read |
| `data.slug` | yes | the stored slug; a different one → 500 `22023` `Slug mismatch for id …` |
| `data.item_type` | yes | `"script"` |
| `data.cfg_data` | yes | the complete object: start from the current `cfgData` and change only what was asked |
| `data.name`, `data.full_path` | no | trimmed; blank → 500 `23502` |
| `data.description` | no | `""` or `null` stores `null` |
| `data.parent_item_id` | no | UUID, can't be cleared |
| `data.enabled` | no | boolean; `null` → 500 `23502`; `true` re-enables a disabled script |
| `data.id`, `parameters.id` | no | must equal `id` (else 400 `ID mismatch between URL and body.`) |

Output 200: snake_case record; report the new `version` and that it is not live until published. Example: `{"operation":"update","args":{"id":"3f2b8c1e-4d5a-4b6c-8d7e-9f0a1b2c3d4e","data":{"slug":"daily-sales-sync","item_type":"script","cfg_data":{"script":"print(2 + 2)"}}}}`

### `soft_delete` — disable a script (§8.7) ⚠️ confirm → Review card

Saves a new version with `enabled: false`; nothing is removed, the slug stays reserved, the publication stays active. Args: `id` (required); optional `data` (`slug` must equal the stored one; `cfg_data` replaces it; `name`, `description`, `parent_item_id`, `full_path` saved with the disable; `item_type`, `enabled`, `version`, `id`, `parameters` ignored). Send only `id`. Output 200: record with `enabled: false`. Errors: 404 `Config item not found`; 500 `Failed to fetch config item` (non-UUID). Undo: `update` with `enabled: true`.

### `publish` — make the saved version live (§9.1) ⚠️ stage gate → Review card

Args: `slug` (required), `force` (boolean, default `false`). Checks the **stored** item in this order, writes nothing on failure:
1. in-flight jobs (any job of the slug whose status isn't `complete`) → 409, `details.reasonCode` `SCRIPT_JOB_IN_FLIGHT`, `details.inFlightCount`, `details.inFlightJobs` (≤10: `jobId`, `status`, `startedAt`, …); skipped with `force: true` (then `meta.forced`, `meta.inFlightAtPublish`);
2. script item exists, not deleted → else 404 `NOT_FOUND`;
3. `cfg_data.script` non-blank string → else 400 `SCRIPT_REQUIRED` (`Script has no content`);
4. `execution_limits` (if present, not null): object, `enabled` boolean, `max_queued_runs`/`max_concurrent_runs` whole numbers ≥1 → else 400 `EXECUTION_LIMITS_INVALID`;
5. `concurrency` (if present, not null): object, `single_active_enabled` boolean, `min_seconds_between_jobs` number ≥0 → else 400 `CONCURRENCY_INVALID`.

Output 200: `data` `{ "slug", "published_version" }`, message `Script published`. Overwrites the single publication (no history). A disabled item can be published but still won't run. On 400 codes: fix `cfg_data` via `update`, then a new publish card. On 409: show the in-flight jobs; offer to wait (`wait_for_job`), stop them (`terminate`, own card), or `force` (own card, only if asked).

### `test_run` — run unsaved code (§10.4) ⚠️ execution → Review card

| `args` key | Req | Default | Notes |
|---|---|---|---|
| `script_slug` | yes | — | a published script or a live, non-deleted item; needn't be published or enabled |
| `script_content` | yes | — | the Python that runs (non-blank); the saved/published code is not used |
| `parameters` | no | `{}` | any object, passed to the script unchanged |
| `script_id` | no | — | UUID, recorded only |
| `mode` | no | `queue` | `queue` = `queue_nowait` here; `immediate` skips the queue limit and asks the runner to start now |

Never waits. 201 `data`: `{ "kind": "created", "jobId" }` or `{ "kind": "skipped", "reason": "single_active" \| "min_seconds_between_jobs", "existingJobId" }`. Limits come from the publication if any, else the never-checked live `cfg_data`. Errors: 404 `Script with slug <slug> not found`; 400 `script_content is required and cannot be empty`; 409 `MAX_QUEUED_EXCEEDED` (`details.jobId` = refusal record); 500 `Failed to queue Python job`. Follow with `wait_for_job`.

### `run` — run the published script (§10.5) ⚠️ execution → Review card

| `args` key | Req | Default | Notes |
|---|---|---|---|
| `script_slug` | yes | — | must be runnable (Prerequisites) |
| `param_inputs` | no | `[]` | array of `{ name (required, ≥1 char), value (any JSON), data_type (required), description (≤500) }`; `data_type` ∈ `array`, `ARRAY`, `object`, `OBJECT`, `text`, `TEXT`, `string`, `STRING`, `integer`, `INTEGER`, `float`, `FLOAT`, `number`, `NUMBER`, `boolean`, `BOOLEAN`; `value` is not checked against it |
| `mode` | no | `queue` | `queue`: wait ≤30 s; `queue_nowait`: return at once; `immediate`: no queue limit, runner starts now, wait ≤30 s |

Responses (job id location in brackets):
- **200** `data.completed: true`, `data.row` = full job record [`data.row.id`]. Check `row.result`: in `immediate` mode a failed run is 200 with `result` `error`.
- **201** (`queue_nowait`) `data.kind` `created` [`data.jobId`] or `skipped` [`data.existingJobId`].
- **202** (body `status` 200) `data.completed: false`, `data.save` [`data.save.jobId`], `data.message`: still running after 30 s, **or finished with result `error`** (queue mode), or skipped by a concurrency rule (`Job skipped at enqueue time (reason: …)`). Always read the job.
- **409** `details.reasonCode` `MAX_QUEUED_EXCEEDED` [`details.jobId` = refusal record], `details.limitSnapshot`.
- **404** `Script not published not found`: no publication, item disabled or deleted, or blank published code. Diagnose with `get` + `get_publication`.
- **500** `Failed to queue Python job` (e.g. fractional `min_seconds_between_jobs`); `immediate` only: runner errors with `meta.runnerStatus` (503 may add `retry after <n>s`); the job still exists.

Example: `{"operation":"run","args":{"script_slug":"daily-sales-sync","param_inputs":[{"name":"region","value":"emea","data_type":"string"}],"mode":"queue"}}`

### `terminate` — cancel or stop a job (§10.8) ⚠️ confirm → Review card

Args: `job_id` (required); `reason` (default `user_requested`, echoed only), `requested_by` (echoed only), `mode` (`queue` default = `queue_nowait`; `immediate` signals the runner first). 200 `data` `{ action, success, message, details? }`: `cancelled` (was `pending`), `terminated` (stop requested/signalled), `none` with `success: false` (already `complete` or `cancel_requested`). HTTP is 200 even for `none`: check `action`. Unknown job → 400 `Job with ID <job_id> not found`. Nothing resumes a stopped job. Verify with `get_job_status` (result `canceled`; the action is spelled `cancelled`).

### `create_schedule` — fire the published script on cron (§10.12) ⚠️ confirm → Review card

| `args` key | Req | Default | Notes |
|---|---|---|---|
| `scriptSlug` | yes | — | a non-deleted script item; can't change later. Unknown → 404 `Config item not found`; deleted/other type → 400 `Config item <scriptSlug> not found` |
| `cronExpression` | yes | — | 5-field cron (minute hour day-of-month month day-of-week); with a seconds field (6+ fields) ≥10 s between fires; invalid → 400 `Invalid cron expression: "<cronExpression>". <reason>` |
| `timezone` | no | `UTC` | IANA name, e.g. `Europe/Paris` |
| `enabled` | no | `true` | `false` stores it without firing |
| `info` | no | `null` | free-form object |
| `parameters` | no | `null` | `{ max_retries (int ≥0), param_inputs [same item shape as run] }`, passed to every fire |

Output **200** (not 201): snake_case record (`id`, `item_slug`, `cron_expression`, `timezone`, `enabled`, `next_fire_at`, `execution_count` 0, …) plus `published`. `published: false` → warn: at the first due time the schedule disables itself (`info.disabled_reason` `item_resolution_failed`); offer to publish first. 500 `Failed to create script schedule` (no future fire time, storage; may exist anyway: check with `list_script_schedules`).

### `update_schedule` (§10.13) ⚠️ and `delete_schedule` (§10.14) ⚠️⚠️ → Review card

- `update_schedule`: `id` (required) plus any of `cronExpression`, `timezone`, `enabled`, `info`, `parameters`; unsent fields are kept, but `info` and `parameters` are **replaced whole** when sent. `next_fire_at` is recomputed only when `cronExpression` or `timezone` is sent. 200 snake_case record. 404 `Script schedule not found`; 500 `Failed to update script schedule`.
- `delete_schedule`: `id` (required). Marks it deleted; past jobs unaffected; repeatable. **Cannot be restored through this tool**: create a new schedule instead. 200 `{ "deleted": true, "id" }`; 404 `Script schedule not found`.
- Schedule ids come from `list_script_schedules` (`rows[].id`) or `create_schedule` (`data.id`).

## Shared mechanics

- **Envelope:** success `{ data, meta, status, error: false, message?, pagination? }`; error `{ data: null, meta: { traceId? }, status, error: true, message, details?, error_code? }`. Validation 400s carry `details[]` of `{ field, message, code }`. 403 is a bare `{"error": …}`.
- **Mixed casing, as the API spells it:** write bodies and write responses are snake_case (`cfg_data`, `item_type`, `full_path`, `item_slug`, `next_fire_at`); config-item reads are camelCase (`cfgData`, `itemType`, `fullPath`) with snake_case computed fields (`is_published`, `published_version`, `is_stale`); schedule list rows are camelCase. Args mix too: `scriptSlug`, `cronExpression`, `itemId`, `pageSize` beside `script_slug`, `job_id`, `param_inputs`.
- **Paging:** `filter` 1-based `page` + `limit`; `list`, `list_script_jobs`, `list_schedule_jobs`, `list_script_schedules` 0-based `page` + `pageSize` (≤100); `list_python_jobs` `start`/`end`.
- **`sortModel` / `filterModel`** are JSON **text** (strings). Sort: `[{"field":"modifiedAt","sort":"desc"}]`. Filter items `{ "field", "operator", "value"? }`; `list` also takes the object form `{ items, logicOperator, quickFilterValues, quickFilterLogicOperator }` and 21 operators (`contains`, `equals`, `is`, `isAnyOf`, `>`, `after`, …); job lists take an array with `equals`, `contains`, `startsWith`, `endsWith`, `isEmpty`, `isNotEmpty`, `after`, `before`, `onOrAfter`, `onOrBefore`. Malformed text is **ignored silently** (unfiltered result); a value the field can't compare with → 500.
- **Job record keys** used most: `id`, `itemId`, `itemSlug`, `itemVersion`, `status`, `result`, `createdAt`, `startedAt`, `endedAt`, `duration`, `message`; payloads `inputData.parameters`, `inputData.script_content`, `resultData` (`status_code`, `result_code`, `result_data`, `error`), `metaData` (refusals).
- **Values:** status `pending`, `processing`, `cancel_requested`, `complete`; result `not_set`, `success`, `warning`, `error`, `skipped`, `cleared`, `canceled`, `not_found`.

## Workflows

**Find or inspect a script.** `list` with `search` (or `get_by_slug`) → `get` by `id` for `is_published` / `is_stale` → `get_publication` for what is live.

**Create a script.** 1. Get slug, name and code (code from the user or `write-script`). 2. ⚠️ `create` → Review card (render, then wait). 3. Report `id`, `version`. Offer a test run or "Publish a script". STOP.

**Change a script.** 1. `get` by `id` (current `cfgData`, `version`). 2. Build the complete `cfg_data` with only the asked change. 3. ⚠️ `update` → Review card (render, then wait). 4. Report the new `version`, not live yet; offer "Publish a script". STOP.

**Test code before publishing.** 1. ⚠️ `test_run` → Review card (render, then wait). 2. `wait_for_job` on `data.jobId` (or `get_job_status`). 3. Report `result` and output from `resultData`; for an error inside the code, hand over to `write-script`. Offer to save the code with `update`.

**Publish a script.** 1. `get` (`version`, `cfgData`, `is_published`, `published_version`) and `get_publication`. 2. Pre-check publish rules 3–5 locally; if one fails, offer an `update` instead. 3. Optionally `get_script_queue_status` to spot running/waiting jobs. 4. ⚠️ `publish` → Review card (render, then wait), showing the saved version and what is live now. 5. Verify: `get_publication` `publishedVersion` equals the item `version` (or `get` shows `is_stale: false`). Offer a run or a schedule. STOP.
On 409 `SCRIPT_JOB_IN_FLIGHT`: show `inFlightJobs`; each next step (wait, ⚠️ `terminate`, ⚠️ `publish` with `force: true`) is its own card.

**Run a script.** 1. `get` + `get_publication`: enabled, published, not stale (if stale, say runs use version `publishedVersion` and offer publish first). 2. Collect inputs: names and types from the script's `declare_param` calls in `cfg_data.script` (see `write-script`), values from the user. 3. Optional: `get_script_queue_status`; if `atCapacity`, warn before a 409. 4. ⚠️ `run` → Review card (render, then wait). Use `queue_nowait` when the user expects a long run. 5. Read the job: `wait_for_job` (raise `timeout` up to 300000 for long jobs) or `get_job_status`. 6. Report `status`, `result`, output or `error`; code errors → `write-script`.

**Stop a job.** 1. `get_job_status`. 2. ⚠️ `terminate` → Review card (render, then wait). 3. Report `action`; verify with `get_job_status` until `complete` / `canceled`.

**Schedule a script.** 1. `list_script_schedules` for existing ones (duplicates are allowed). 2. `get` + `get_publication`; if not runnable, say the schedule would disable itself and offer "Publish a script" first. 3. Agree cron and timezone in words. 4. ⚠️ `create_schedule` → Review card (render, then wait). 5. Report `published`, `next_fire_at` (in the schedule's timezone). Changes: ⚠️ `update_schedule` / ⚠️⚠️ `delete_schedule`, each → Review card (render, then wait), verified with `list_script_schedules`.

**Disable a script.** 1. `get`. 2. ⚠️ `soft_delete` → Review card (render, then wait). 3. Verify `enabled: false`; mention its schedules now skip fires.

**Diagnose a past run.** `get` (for `id`) → `list_script_jobs` (`itemId`, sort `createdAt` desc, or filter `result` equals `error`) → `get_job` for `inputData`, `configData`, `resultData`. Platform errors (404 not runnable, 409 limits, publish codes) are explained here; Python errors go to `write-script`.

## User phrasing → call

| User says | Call |
|---|---|
| "what scripts do we have", "find the sales script" | `list` with `search` |
| "show me daily-sales-sync" | `get_by_slug`, then `get` |
| "is it live / stale?", "what version is published?" | `get` (`is_stale`) + `get_publication` |
| "create a script called X" | ⚠️ `create` |
| "save this code", "change the limit to 3" | `get` → ⚠️ `update` |
| "test this code", "try it before publishing" | ⚠️ `test_run` |
| "publish it", "make it live" | ⚠️ `publish` |
| "run it for region emea" | ⚠️ `run` with `param_inputs` |
| "did my run finish?", "what did it print?" | `get_job_status` / `wait_for_job` / `get_job` |
| "stop that job", "cancel the run" | ⚠️ `terminate` |
| "what's running right now?" | `list_python_jobs` or `get_script_queue_status` |
| "is the queue full?" | `get_script_queue_status` (`atCapacity`) |
| "show past runs", "why did last night's run fail?" | `list_script_jobs` → `get_job` |
| "run it every weekday at 7" | ⚠️ `create_schedule` (`0 7 * * 1-5` + timezone) |
| "what schedules does it have?" | `list_script_schedules` |
| "pause the schedule", "move it to 8" | ⚠️ `update_schedule` |
| "remove the schedule" | ⚠️⚠️ `delete_schedule` |
| "turn the script off" / "back on" | ⚠️ `soft_delete` / ⚠️ `update` `enabled: true` |
| "fix my script", "why NameError?" | `write-script` skill |

## Pitfalls

- **Saved ≠ live.** Runs and fires use the publication; after `update`, `is_stale` is `true` until `publish`.
- **Blank-ish code:** a `script` of only tabs or line breaks passes publish but `run` answers 404 `Script not published not found` and fires disable the schedule.
- **Fractional `min_seconds_between_jobs`** passes publish but every job creation fails with 500 `Failed to queue Python job`.
- **`max_concurrent_runs` is reported only**; whether anything enforces it is not documented.
- **Queue limit** applies to `queue`/`queue_nowait` and fires, not `immediate`; it counts only `pending` jobs and is approximate. A refusal is a finished job with result `skipped`.
- **A concurrency skip creates nothing** (`kind: "skipped"`, `existingJobId`): report the blocking job.
- **`run` 202 in `queue` mode can mean the job failed**: always read the job.
- **`wait_for_job` 500s** are outcomes; an unknown `job_id` waits the full timeout, while `get_job_status`/`terminate` answer 400.
- **Client timeouts:** `wait_for_job` can hold up to `timeout` + one poll (about 300 s max); whether the MCP client allows that is not documented, so prefer ≤60000 and poll again.
- **Storage errors are 500s** that are caller mistakes (`22023`, `23502`, `23505`, `23514`): fix the input, don't retry.
- **`update` with a wrong `id` creates a new script.** **`cfg_data` is replaced whole** on `update` (and on `soft_delete` if sent).
- **Slugs are forever:** they can't change and stay taken after disable.
- **Deleted items show up** in `filter`, `list`, `get`, `get_by_slug` unless filtered (`isDeleted`).
- **`parentItemId` reads `null`** in reads even when set; only write responses show `parent_item_id`.
- **`list_schedule_jobs` is unreliable for script schedules:** jobs are created without `scheduleId` (the schedule id is in `inputData.data.schedule_data.schedule_id`). Use `list_script_jobs` + `get_job`.
- **Re-enabling a schedule** with `enabled: true` alone fires once at once if `next_fire_at` passed (after an auto-disable or a pause); send `cronExpression` or `timezone` too to recompute it. A new `info` also clears the `disabled_*` keys.
- **Schedules disable themselves** at a due time when the script is unpublished, deleted or has blank code; a disabled script only skips fires.
- **`create_schedule` 500 after save** can leave the schedule created: check the list before retrying.
- **Doc vs tool naming:** the tool's `soft_delete` is the reference's "Disable a script" (DELETE). `parameters` means different things per operation (`{ id }` on create/update, free object on `test_run`, `{ max_retries, param_inputs }` on schedules). The tool schema rejects unknown keys in `args`, `data` and `param_inputs` items, where the API would drop them.
- **Not documented (don't guess):** MCP `isError` behavior; whether the runner reads other `cfg_data` keys; how the runner uses `data_type`; `duration` format; `resultData`/`metaData` keys beyond those listed; the full set of still-running reasons; the full cron grammar; how an unknown or `""` timezone behaves; whether `max_retries` is read; whether the runner sets `scheduleId` later.
