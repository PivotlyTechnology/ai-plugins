---
name: manage-script
description: Find, read, create, update, disable, publish, test-run and run Pivotly scripts (governed, versioned config items holding Python code in cfg_data.script, with optional execution_limits and concurrency), follow, wait for, stop and list their jobs, check a script's queue, and manage its cron schedules, through the Pivotly MCP tool config-item_script. Use it whenever someone mentions a Pivotly script, a script job or run, or a script schedule, even without naming Pivotly - e.g. create a script that exports daily sales, change the code of daily-sales-sync, publish the script, why won't it publish, SCRIPT_REQUIRED, Script has runs in flight, test this code first, run the export for region emea, is my job done yet, stop that run, is the queue full, MAX_QUEUED_EXCEEDED, Script not published not found, run it every weekday at 7, pause the schedule, why did my schedule disable itself, show the job history, disable the script.
category: core
---

```skill
category: core
```

# Pivotly scripts

Drive the whole script lifecycle through one MCP tool, `config-item_script`: author the item, publish it, run it, follow and stop its jobs, read job history, and schedule it.

`§` numbers cite the internal script API reference (revision 2026-10-12). That document is **not shipped** with this plugin; everything you need is below. For the Python *inside* a script (SDK calls, imports, parameters, sandbox errors) use the **write-script** skill; this skill only stores, publishes and runs the code.

## Safety / confirmation policy

**Writes need a yes, every time.** These operations change state and must never be called before the user confirms *that* call: `create`, `update`, `soft_delete`, `publish`, `test_run`, `run`, `terminate`, `create_schedule`, `update_schedule`, `delete_schedule`. Everything else is a read and may be called freely.

**One confirmation per call, one gate per stage.** The stages are: author (`create`, `update`, `soft_delete`) → publish (`publish`) → execute (`test_run`, `run`, and `create_schedule`, which makes the script fire on its own).
- Never advance a stage unasked. "Create X" ends after `create`: report the saved result, then *offer* to publish. "Create and publish X", or "publish and run it", said in one breath is still two gates: the user has not yet seen what will go live.
- Ask for the next stage only after the previous stage's result is on screen. The publish gate shows what the *saved* item holds (read it with `get`), not the payload approved for `update`.
- `force: true` on `publish` is its own decision (⚠️⚠️): only after a 409 `SCRIPT_JOB_IN_FLIGHT` has been shown with its `inFlightJobs`, and only on an explicit yes to publishing over running jobs.
- After a crossing, read back before reporting (see each workflow). "The call returned" is not "it is live" or "it succeeded".

**How a confirmation preview looks.**
1. Resolve every unknown first (slug, id, cron, timezone, parameter values). Ask for them, then build the final payload. A preview never contains a `<placeholder>`, and the approval question never doubles as a question about missing values.
2. Above the block, say in plain words: the operation, the target (slug and id), and what becomes permanent or visible (new version, slug reserved forever, what runs, when it fires).
3. Show the exact `operation` and `args` in a fenced `json` block, 2-space indent, one key per line, one array element per line. Never inline JSON in a sentence. Show `cfg_data` in full on `create`/`update`, and `cfg_data.script` in full (or the full diff of it when it is long and the user asked for a diff).
4. Several writes (for example three schedules) are several calls: give the count, then one block per call, each confirmed.
5. Ask one question: proceed with this payload, yes or no.

**Irreversible or lasting effects to name at the gate:** a created slug can never be reused or freed (§8.5); `publish` overwrites the single publication with no history (§9.1); `run`/`test_run` execute real Python with real side effects and cannot be undone; `delete_schedule` cannot be restored (§10.14); `terminate` cannot be reverted.

## Mental model

- A **script** is a config item with `item_type` `script`, identified by an `id` (UUID) and a `slug` that is unique across every config item of every type and can never change. Its `cfg_data` holds the Python in `script` plus optional `execution_limits`, `concurrency`, `display_name` and `description`.
- Saving (`create`, `update`, `soft_delete`) only stores a new **version**. Nothing in `cfg_data` is checked at save.
- **Publish** validates `cfg_data` and copies it, with the current version, into the script's single **publication**. `run` and schedules use only the publication, so later saves change nothing until you publish again (`get` reports `is_stale: true` meanwhile).
- **Run** creates a **job** in the `python` queue. `test_run` runs code you pass in (not the saved code) under the script's slug, without needing a publication.
- A **schedule** fires the published script on a cron expression.
- `soft_delete` **disables** the script (`enabled: false`); it is not removed. A disabled script cannot be `run` and its schedules skip their fires.

| Script state | `run` | Scheduled fires | `test_run` | `publish` |
|---|---|---|---|---|
| Never published | 404 `Script not published not found` | schedule disables itself at its next due time | allowed; limits from live `cfg_data` | allowed |
| Published, enabled | runs the publication | run the publication | allowed; limits from publication | allowed (republish) |
| Published, disabled | 404 `Script not published not found` | skipped; next fire time still advances | allowed; limits from publication | allowed |

## Prerequisites and permissions

- The Pivotly MCP connector must be connected and signed in. The tool takes the tenant from the MCP request's `x-tenant-id` header; request headers are **not** tool inputs, and you never send or ask for tokens. How the server authenticates to Pivotly is not documented in the tool listing: on any 401 (for example `meta.code` `USER_NOT_IN_IAM`), ask the user to reconnect or re-authorize the connector.
- **Permissions are checked per area, separately.** A user can be allowed to edit scripts and still get 403 on runs, job history or schedules:

| Area | Object type | Verbs | Operations |
|---|---|---|---|
| Script items and publish | `script` | `list`, `view`, `create`, `change`, `delete`, `publish` | `filter`, `get_by_slug`, `get`, `list`, `create`, `update`, `soft_delete`, `publish`, `get_publication` |
| Runs and job control | `script-job` | `create` (`test_run`), `run`, `view`, `terminate` | `test_run`, `run`, `get_job_status`, `wait_for_job`, `terminate`, `list_python_jobs`, `get_script_queue_status` |
| Job history | `job` | `view` | `list_script_jobs`, `list_schedule_jobs`, `get_job` |
| Schedules | `script-schedule` | `view` or `list`, `create`, `change`, `delete` | `list_script_schedules`, `create_schedule`, `update_schedule`, `delete_schedule` |

- A permission failure is a bare body `{"error":"Authorization failed. You don't have access to perform this action."}`, not the usual envelope. Tell the user which object type and verb is missing (from the table) and stop; do not retry. On `script-job` operations this 403 comes back even for a malformed request.

## Tool: `config-item_script`

Call shape: `{ "operation": "<one of 23>", "args": { ... } }`. `operation` is required; `args` defaults to `{}` and accepts only the keys listed per operation below (the schema rejects unknown keys). Side-effect classification comes from the reference doc; the listing carries no `annotations` and no `outputSchema`. Results are the raw API response.

| Operation | Effect | Stage |
|---|---|---|
| `filter`, `get_by_slug`, `get`, `list`, `get_publication` | read | - |
| `list_script_jobs`, `list_schedule_jobs`, `get_job`, `get_job_status`, `wait_for_job`, `list_python_jobs`, `get_script_queue_status`, `list_script_schedules` | read (`wait_for_job` holds the call open) | - |
| `create` ⚠️ (slug reserved forever), `update` ⚠️, `soft_delete` ⚠️ | new item version | author |
| `publish` ⚠️ (⚠️⚠️ with `force`) | overwrites the publication | publish |
| `test_run` ⚠️, `run` ⚠️ | executes Python | execute |
| `terminate` ⚠️ | cancels/stops a job | teardown |
| `create_schedule` ⚠️, `update_schedule` ⚠️ | recurring execution | execute |
| `delete_schedule` ⚠️⚠️ | schedule gone for good | teardown |

## Shared mechanics

**Envelope.** Success: `{ data, meta, status, error: false, message?, pagination? }`. Error: `{ data: null, meta, status, error: true, message, details?, error_code? }`. How the MCP layer flags a failed call (an `isError` result or a normal result carrying the error envelope) and whether the HTTP status is visible are **not documented**: read `error`, `message`, `error_code`, `details` and `details.reasonCode` from whatever comes back.

**Key casing differs by layer; copy each exactly.**
- Tool args mix styles: camelCase `itemType`, `fullPath`, `parentItemId`, `isDeleted`, `createdBy`, `modifiedBy`, `pageSize`, `fetchType`, `slugContains`, `sortModel`, `filterModel`, `itemId`, `scheduleId`, `tenantId`, `scriptSlug`, `cronExpression`; snake_case `script_slug`, `script_content`, `script_id`, `param_inputs`, `job_id`, `requested_by`, and everything inside `data`.
- The script slug arg has three spellings: `slug` (`get_by_slug`, `publish`, `get_publication`, `list_script_schedules`), `script_slug` (`test_run`, `run`, `get_script_queue_status`), `scriptSlug` (`create_schedule`).
- Read responses (`filter`, `get_by_slug`, `get`, `list`) are camelCase (`cfgData`, `fullPath`); write responses (`create`, `update`, `soft_delete`) are snake_case (`cfg_data`, `full_path`). `get`/`list` add `is_published`, `published_version`, `is_stale`; `publish` returns `published_version`; `get_publication` returns `publishedVersion`.
- Job records are camelCase; `get_job_status` is snake_case (`job_id`, `result_data`). Schedule writes are snake_case (`next_fire_at`); `list_script_schedules` rows are camelCase (`nextFireAt`).

**Pagination.** `filter`: `page` 1-based (default 1), `limit` ≤ 100 (default 25), no total, no ordering. `list`, `list_script_jobs`, `list_schedule_jobs`, `list_script_schedules`: `page` 0-based (default 0), `pageSize` 1-100 (default 25); `list` also takes `fetchType: "list"` for every row. `list_python_jobs`: `start`/`end` window (approximate, §5.5).

**`sortModel` / `filterModel`** are JSON **text** (a string), sent as given. `sortModel`: `[{"field":"modifiedAt","sort":"desc"}]`; default `createdAt` descending. `filterModel` items are `{"field","operator","value"}`:
- `list`: an array or `{"items":[...],"logicOperator":"and"|"or","quickFilterValues":[...]}`; 21 operators (`contains`, `doesNotContain`, `equals`, `doesNotEqual`, `startsWith`, `endsWith`, `isEmpty`, `isNotEmpty`, `is`, `not`, `isAnyOf`, `=`, `!=`, `>`, `>=`, `<`, `<=`, `after`, `before`, `onOrAfter`, `onOrBefore`).
- Job lists: array only; `equals`, `contains`, `startsWith`, `endsWith`, `isEmpty`, `isNotEmpty`, `after`, `before`, `onOrAfter`, `onOrBefore`; fields are job record keys.
- `list_script_schedules`: array only; `equals`, `contains`, `startsWith`, `endsWith`, `isEmpty`, `isNotEmpty`.
- Malformed text is **ignored silently** (unfiltered result). Unknown fields are skipped. A value the field can't compare (`"abc"` vs `version`) fails with 500.

**`cfg_data`** (publish rules; nothing is checked at save):

| Key | Publish rule | Run-time effect |
|---|---|---|
| `script` | non-empty string after trimming spaces, else 400 `SCRIPT_REQUIRED` | `run` also needs it non-blank after trimming all whitespace (tabs/newlines-only code publishes but never runs) |
| `execution_limits` | object or null; `enabled` boolean, `max_queued_runs` and `max_concurrent_runs` integers ≥ 1, else 400 `EXECUTION_LIMITS_INVALID` | queue limit: when `enabled` is true and `max_queued_runs` set, a new `queue`/`queue_nowait` job is refused once that many are `pending` (409 `MAX_QUEUED_EXCEEDED`, a `complete`/`skipped` record is written). `immediate` skips it. `max_concurrent_runs` is reported only; enforcement is not determinable |
| `concurrency` | object or null; `single_active_enabled` boolean, `min_seconds_between_jobs` number ≥ 0, else 400 `CONCURRENCY_INVALID` | `single_active_enabled: true` skips a new job while one is `pending`/`processing`; `min_seconds_between_jobs` > 0 skips one created too soon after the newest. A fraction passes publish but makes every job creation fail with 500 `Failed to queue Python job` |
| `display_name`, `description` | any; become the publication's `displayName`/`description` (fallback: item `name` then slug / item `description`) | - |

Authoring convention (ours, not the platform's): use a whole number for `min_seconds_between_jobs`, and build an update's `cfg_data` from the current `cfgData` returned by `get`, changing only what the user asked.

**`param_inputs`** (for `run` and `parameters.param_inputs` on schedules): array of `{ name! (≥1 char), value? (any JSON, unchecked), data_type!, description? (≤500) }`. `data_type` is one of `array`, `ARRAY`, `object`, `OBJECT`, `text`, `TEXT`, `string`, `STRING`, `integer`, `INTEGER`, `float`, `FLOAT`, `number`, `NUMBER`, `boolean`, `BOOLEAN`. `test_run` instead takes a free-form `parameters` object.

**`mode`** (`test_run`, `run`, `terminate`): `queue` (default), `queue_nowait`, `immediate` (§7.3; behaviour per operation below).

**Job status** (`status`): script jobs use `pending`, `processing`, `cancel_requested`, `complete` (the platform also defines `not_set`, `staged`, `preprocessing`). **Result** (`result`): `not_set` until the end, then `success`, `warning`, `error`, `skipped`, `cleared`, `canceled`, `not_found`. Every finished job is `complete`; read `result` for the outcome.

## Authoring operations

**`filter`** - exact-match column filter (§8.1). Args: `itemType` (required, exactly `"script"`), optional `id`, `slug`, `name`, `description`, `fullPath`, `version`, `depth`, `enabled`, `isDeleted`, `createdBy`, `modifiedBy`, `parentItemId`, `page`, `limit`. Returns `data` = array of 19-key records (camelCase, no publication fields, no total). Deleted items included unless `isDeleted: false`. Non-UUID `id`/`createdBy`/`modifiedBy`/`parentItemId`, fractional `version`/`depth`, or negative `limit` → 500 `Failed to fetch config items by columns`.

**`get_by_slug`** - Args: `slug` (required, exact, case-sensitive). Returns one 19-key record; `data.id` feeds `get`/`update`/`soft_delete`/`list_script_jobs`. 404 `script with slug "<slug>" not found`. Deleted items are returned too.

**`get`** - Args: `id` (required, UUID). Returns the record plus `is_published`, `published_version`, `is_stale`. 404 `Config item not found`; 404 `Config item type mismatch: expected script, got <item_type> not found`; non-UUID → 500 `Failed to fetch config item`.

**`list`** - paginated search with total (§8.4). Args: `fetchType`, `page`, `pageSize`, `slugContains`, `search` (name or slug, case-insensitive), `sortModel`, `filterModel`. Returns rows (`id`, `itemType`, `version`, `enabled`, `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `createdBy`, `modifiedAt`, `modifiedBy`, `parentItemId`, `is_published`, `published_version`, `is_stale`) and `pagination` `{ page, page_size, total_records }`. Publication fields can't be sorted or filtered.

```json
{ "operation": "list", "args": { "search": "sales", "pageSize": 10 } }
```

**`create`** ⚠️ (§8.5) - confirm first; the slug is reserved forever.

| Arg | Type | Req | Notes |
|---|---|---|---|
| `data.slug` | string | yes | `^[a-z][a-z0-9_-]{0,127}$`, unused by any config item (deleted ones included), never changes |
| `data.item_type` | string | yes | exactly `"script"` |
| `data.cfg_data` | object | yes | stored as sent; validated only at publish |
| `data.name` | string | no | ≤255; absent or `""` → the slug |
| `data.description` | string/null | no | ≤1000 |
| `data.parent_item_id` | UUID | no | cannot be cleared later |
| `data.full_path` | string | no | ≤500; absent → the slug |
| `data.enabled` | boolean/null | no | default `true` |

Never send `data.id` or `parameters.id` (400 `ID should not be provided for creation. Use PATCH for updates.`); `data.version` is ignored. Returns 201, snake_case record with `version` 1 and `meta.action` `insert`. Errors: 400 `Item type mismatch: URL specifies "script" but body specifies "<value>".`; 500 `error_code` `23514` (bad slug pattern), `23505` (slug used by another script), `22023` (slug used by another item type). Not idempotent: a retry fails with `23505`.

```json
{
  "operation": "create",
  "args": {
    "data": {
      "slug": "daily-sales-sync",
      "item_type": "script",
      "name": "Daily sales sync",
      "cfg_data": { "script": "print(1 + 1)" }
    }
  }
}
```

**`update`** ⚠️ (§8.6) - confirm first. Args: `id` (required), `data.slug` (required, the stored slug), `data.item_type` (required, `"script"`), `data.cfg_data` (required, the **complete** object; it replaces the stored one wholesale), optional `data.name`, `data.description`, `data.parent_item_id`, `data.full_path`, `data.enabled`, `data.id`/`parameters.id` (must equal `id`). Absent optional fields keep their stored values. Returns 200, snake_case record, `version` +1 (every call, even unchanged), `meta.action` `update`. No version check: last write wins.
- **An unknown `id` creates a new script with that id** (`meta.action` `insert`). Always `get` the id first and confirm it exists.
- Errors: 400 `ID mismatch between URL and body.`; 500 `22023` `Slug mismatch for id ...` or `Item type conflict for slug ...`; 500 `23502` (blank `name`/`full_path`, or `enabled: null`); non-UUID `id` → 500 `Internal server error`.
- `enabled: true` re-enables a disabled script. Saving never changes what runs: publish afterwards.

**`soft_delete`** ⚠️ (§8.7) - disables the script: saves a new version with `enabled: false`. Args: `id` (required); optional `data.slug` (must equal stored), `data.cfg_data` (replaces), `data.name`, `data.description`, `data.parent_item_id`, `data.full_path`. The item stays readable, its slug stays reserved, its publication stays active; `run` then answers 404 `Script not published not found` and scheduled fires are skipped. Errors: 404 `Config item not found` / type mismatch; 500 `22023`, `23502`. Undo with `update` and `enabled: true`.

## Publish operations

**`publish`** ⚠️ (§9.1) - its own gate, after the saved item has been shown. Args: `slug` (required), `force` (boolean, default false; ⚠️⚠️ see policy). Order of checks: in-flight jobs → script exists and is not deleted → `script` → `execution_limits` → `concurrency`; the first failure is returned and nothing is written.
- Success: `data` `{ "slug", "published_version" }`, `message` `Script published`; with `force`, `meta.forced: true` and `meta.inFlightAtPublish`.
- 409 `details.reasonCode` `SCRIPT_JOB_IN_FLIGHT`, `message` `Script has runs in flight; nothing was published`, `details.inFlightCount`, `details.inFlightJobs` (≤10: `jobId`, `status`, `startedAt`, ...). Next: show them; offer to wait (`wait_for_job`), stop them (`terminate`, its own gate), or publish with `force` (its own gate).
- 400 `error_code` `SCRIPT_REQUIRED` / `EXECUTION_LIMITS_INVALID` / `CONCURRENCY_INVALID` (`details` gives the expected shape): fix `cfg_data` with `update` (gate), then publish again (gate).
- 404 `error_code` `NOT_FOUND` `Script not found`: wrong slug or the item is marked deleted.
- A disabled item publishes fine but still can't run until re-enabled.

**`get_publication`** - Args: `slug` (required). Returns `{ slug, active, displayName, description, cfgData, publishedVersion, publishedAt, publishedBy }`, or `data: null` with `message` `Script has no active publication` (also for an unknown slug).

## Run and job-control operations

**`test_run`** ⚠️ (§10.4) - runs the code in `script_content` (not the saved code) as a real job. Confirm first: it executes for real and counts toward the queue limit and the publish in-flight check.

| Arg | Type | Req | Notes |
|---|---|---|---|
| `script_slug` | string | yes | a published script, or a script item not marked deleted; need not be enabled |
| `script_content` | string | yes | non-blank Python to run |
| `parameters` | object | no | default `{}`, passed to the script unchanged |
| `script_id` | UUID | no | recorded in the job input only |
| `mode` | enum | no | `queue` (default) = `queue_nowait`; `immediate` skips the queue limit and asks the runner to start now |

Never waits. Returns 201 `data` `{ "kind": "created", "jobId" }` or `{ "kind": "skipped", "reason": "single_active" | "min_seconds_between_jobs", "existingJobId" }`. Follow `jobId` with `get_job_status` or `wait_for_job`. Errors: 404 `Script with slug <slug> not found`; 400 `script_content is required and cannot be empty`; 409 `MAX_QUEUED_EXCEEDED` (`details.jobId` is the skipped record, `details.limitSnapshot` the counts); 500 `Failed to queue Python job`. Limits come from the publication if one exists, otherwise from the never-validated live `cfg_data`.

**`run`** ⚠️ (§10.5) - runs the **published** code. Args: `script_slug` (required; must be published, enabled, not deleted, with non-blank code), `param_inputs` (default `[]`), `mode`:
- `queue` (default): waits up to 30 s. `data.completed: true` + `data.row` (full job record) when it finished with a result other than `error`; otherwise `data.completed: false`, `data.save` (`kind`, `jobId`) and `data.message` (still running, finished with `error`, or `Job skipped at enqueue time (reason: <reason>).`). On `completed: false`, read `get_job_status` to tell them apart.
- `queue_nowait`: returns at once with `data.kind` `created` (+ `jobId`) or `skipped`.
- `immediate`: no queue limit; waits up to about 60 s. `completed: true` even when `row.result` is `error`, so always check `row.result`. Runner failures surface as 400/403/404/500/503 with `meta.runnerStatus`; the job may still exist.
- Errors: 404 `Script not published not found` (diagnose with `get` + `get_publication`); 409 `MAX_QUEUED_EXCEEDED`; 500 `Failed to queue Python job` (fractional `min_seconds_between_jobs`).

```json
{
  "operation": "run",
  "args": {
    "script_slug": "daily-sales-sync",
    "param_inputs": [
      { "name": "region", "value": "emea", "data_type": "string" }
    ],
    "mode": "queue_nowait"
  }
}
```

**`get_job_status`** - Args: `job_id` (required). Returns `{ job_id, status, result, result_data, created_at, started_at, ended_at, retry_count, max_retries, message, error? }`; `error` appears when `result` is `error`. Unknown job → 400 `Job with ID <job_id> not found`.

**`wait_for_job`** - Args: `job_id` (required), `timeout` (ms, 1000-300000, default 30000). Returns the full job record when it ends with any result other than `error`. 500 `Job <job_id> failed: <error text>` when it failed (read `get_job_status` for details); 500 `Job <job_id> did not complete within timeout` when still running **or the id does not exist**. Waiting never cancels. Convention: keep `timeout` ≤ 60000 and call again, since the client's own tool timeout is not documented.

**`terminate`** ⚠️ (§10.8) - Args: `job_id` (required), `reason` (echoed only, default `user_requested`), `requested_by` (echoed only), `mode` (`queue` default; `immediate` signals the runner first). Returns `data` `{ action, success, message, details? }`: `action` `cancelled` (a pending job), `terminated` (stop requested from a running job), or `none` with `success: false` (already `complete` or already `cancel_requested`; still HTTP 200). Then read `get_job_status` to see when it ends (result `canceled`). Unknown job → 400.

**`get_script_queue_status`** - Args: `script_slug` (required). Returns `{ scriptSlug, active[], queued[], counts{active, queued}, limits{enabled, maxConcurrentRuns, maxQueuedRuns}, atCapacity }`; items carry `jobId`, `startedAt`. `atCapacity: true` means `run` in `queue`/`queue_nowait` would get 409 now (a snapshot). `cancel_requested` jobs appear in neither list. 404 `Script with slug <script_slug> not found`.

**`list_python_jobs`** - jobs of the whole `python` queue, all scripts, newest first. Args: `statuses` (comma-separated, no spaces, from `pending`, `processing`, `cancel_requested`, `complete`; default `pending,processing`), `start` (default 0), `end` (default 100). Returns `{ jobs, count }`; `count` is this page's length, not a total. Filter by `itemSlug` yourself.

## Job history operations (permission `job` / `view`)

**`list_script_jobs`** - Args: `itemId` (required, the script's `id` from `get_by_slug`), `page`, `pageSize`, `sortModel`, `filterModel` (e.g. `[{"field":"status","operator":"equals","value":"complete"}]`). Returns 32-key job records and `pagination`. Covers runs, test runs, scheduled fires and skipped refusal records. Any UUID is accepted; a wrong id just returns an empty page. `tenantId` is ignored by the server and not sent.

**`list_schedule_jobs`** - Args: `scheduleId` (required), same paging. The platform does not set `scheduleId` on script jobs, so this can return nothing for a script schedule. Reliable path: `list_script_jobs`, then `get_job` and read `inputData.data.schedule_data.schedule_id`.

**`get_job`** - Args: `id` (required, job UUID). Returns the job record plus `inputData` (code, `parameters`, `data.schedule_data`, ...), `configData` (the `cfg_data` that applied), `metaData` (queue-limit refusal details) and `resultData` (`status_code`, `result_code`, `result_data`, `error`; other keys not determinable). 404 `Job not found`.

## Schedule operations (permission `script-schedule`)

**`list_script_schedules`** - Args: `slug` (required), `page`, `pageSize`, `sortModel`, `filterModel`. Returns `data` `{ rows, rowCount }` (no `pagination`). Rows: `id`, `cronExpression`, `timezone`, `enabled`, `parameters`, `nextFireAt`, `lastFireAt`, `executionCount`, `info`, ... Deleted schedules never appear. An auto-disabled schedule shows `enabled: false` with `info.disabled_reason` `item_resolution_failed`.

**`create_schedule`** ⚠️ (§10.12) - Args: `scriptSlug` (required; a script item not marked deleted; cannot change later), `cronExpression` (required; 5-field cron such as `0 6 * * *`; a 6+ field cron needs ≥10 s between fires), `timezone` (IANA, default `UTC`), `enabled` (default true), `info` (object), `parameters` `{ max_retries?, param_inputs? }`. Returns **200** with the snake_case record, including `next_fire_at` and `published`.
- `published: false` does not block creation, but at the first due time the schedule **disables itself**. Publish first, or warn the user.
- Errors: 400 `Cron expression is required`; 400 `Invalid cron expression: "<cronExpression>". <reason>`; 400 `Config item <scriptSlug> not found` (deleted or not a script); 404 `Config item not found`; 500 `Failed to create script schedule`, which can happen *after* the save, so `list_script_schedules` before retrying.
- Several schedules for one script are allowed, even identical ones.

At each due time: published and enabled → fires a job (`execution_count` +1); published but disabled → skipped, `next_fire_at` advances; anything else → schedule set `enabled: false` with `info.disabled_reason` `item_resolution_failed`. A fire happens at most once; if its job creation fails, that fire is lost.

**`update_schedule`** ⚠️ (§10.13) - partial update. Args: `id` (required), optional `cronExpression`, `timezone`, `enabled`, `info` (replaces wholesale; `{}` empties it), `parameters` (replaces wholesale). `next_fire_at` is recomputed only when `cronExpression` or `timezone` is sent. Re-enabling with only `enabled: true` after the next fire time has passed **fires once immediately** to catch up; send `cronExpression` too to avoid it, and say so at the gate. Errors: 404 `Script schedule not found`; 500 `Failed to update script schedule`; the cron errors above.

**`delete_schedule`** ⚠️⚠️ (§10.14) - Args: `id` (required). Returns `{ deleted: true, id }`. Cannot be restored or listed again; already-created jobs are unaffected. To pause instead, offer `update_schedule` with `enabled: false`.

## Workflows

**Find a script.** `get_by_slug` when the slug is known; else `list` with `search`. Use `get` for publication state (`is_published`, `is_stale`).

**Create a script.**
1. Gather slug, name, and the code (write-script helps with the code). Check the slug pattern; `get_by_slug` to see whether it is taken.
2. ⚠️ Preview the full `create` payload, confirm, call `create`.
3. Report `id`, `version`, and that it is saved but **not live**. Offer: test-run it, or publish it. Stop.

**Update a script.**
1. `get` (or `get_by_slug`) to read the current `cfgData`, `slug`, `version`.
2. Build the complete `cfg_data` from it with only the requested change. ⚠️ Preview, confirm, call `update`.
3. Report the new `version`; note runs still use the old publication. Offer: publish. Stop.

**Test-run draft code.**
1. Settle `script_slug`, the code and any `parameters`. ⚠️ Preview, confirm, call `test_run`.
2. Follow `jobId` with `wait_for_job` (or poll `get_job_status`); report `result` and `result_data`. On `error`, hand the error text to write-script. Stop.

**Publish a script.**
1. `get` the item: show slug, `version`, `published_version`, and the full `cfgData` that will go live.
2. Optional read: `get_script_queue_status` to warn about jobs in flight.
3. ⚠️ Confirm, call `publish`.
4. Verify with `get_publication` (`publishedVersion` equals the item version) or `get` (`is_stale: false`). If `enabled` is false, say runs stay blocked until re-enabled. Offer: run it. Stop.

**Run a published script and follow the job.**
1. Settle `param_inputs` and `mode`. Optional reads: `get` (enabled? `is_stale`?), `get_script_queue_status` (`atCapacity`).
2. ⚠️ Preview, confirm, call `run`.
3. Report by `data.completed` / `row.result`, or `data.kind`. If not finished, offer `wait_for_job` or `get_job_status`; never re-run to "check".

**Stop a job.** `get_job_status` to show its state → ⚠️ confirm → `terminate` → `get_job_status` to confirm the end.

**Schedule a script.**
1. `get` + `get_publication`: if not published or disabled, say the schedule would disable itself or skip; offer the Publish workflow first (separate gate).
2. Settle cron, timezone (ask; don't assume `UTC`), parameters. ⚠️ Preview, confirm, call `create_schedule`.
3. Report `id`, `next_fire_at` (with its timezone), `published`. Verify with `list_script_schedules`.

**Pause, change or delete a schedule.** `list_script_schedules` to find the `id` → ⚠️ preview → `update_schedule` (or ⚠️⚠️ `delete_schedule`) → read back with `list_script_schedules`.

**Disable or re-enable a script.** ⚠️ `soft_delete` (disable) or ⚠️ `update` with `enabled: true` and the current `cfg_data` (re-enable); read back with `get`.

**Why won't it run?** `get` (`enabled`, `is_published`, `is_stale`) → `get_publication` (code non-blank?) → `get_script_queue_status` (`atCapacity`) → `list_script_jobs` / `get_job` on the latest job (`result`, `message`, `metaData`, `resultData.error`).

## User phrasing → call

| User says | Call |
|---|---|
| "which scripts do we have", "find the sales script" | `list` with `search` |
| "show me daily-sales-sync", "what's the code" | `get_by_slug`, then `get` for publication state |
| "is the published version stale", "was it published" | `get` (`is_stale`, `published_version`), `get_publication` |
| "create a script that ..." | Create a script workflow (`create`) |
| "change the code", "set max queued runs to 5" | Update a script workflow (`update`) |
| "test this before I publish" | `test_run` |
| "publish it", "make it live" | Publish workflow (`publish`) |
| "force publish" | `publish` with `force: true`, after showing the in-flight jobs |
| "run it for region emea" | `run` with `param_inputs` |
| "is my job done yet" | `get_job_status`; "wait for it" → `wait_for_job` |
| "stop that run", "cancel the queued job" | `terminate` |
| "what's running for this script", "is the queue full" | `get_script_queue_status` |
| "what's running on the Python queue" | `list_python_jobs` |
| "show the job history", "why did last night's run fail" | `list_script_jobs`, then `get_job` |
| "run it every weekday at 7" | Schedule workflow (`create_schedule`) |
| "pause the schedule", "change it to 8am" | `update_schedule` |
| "why did my schedule disable itself" | `list_script_schedules` (`info.disabled_reason`), then `get_publication` |
| "delete the schedule" | `delete_schedule` (offer pause instead) |
| "disable the script" / "turn it back on" | `soft_delete` / `update` with `enabled: true` |
| "how do I read a parameter in my script" | the write-script skill |

## Pitfalls

- **Save is not publish.** `create`/`update` never change what runs; `run` and schedules use the publication only.
- **`update` with a wrong `id` silently creates a new script** with that id. Always `get` first.
- **`cfg_data` is replaced wholesale** on `update`; omitting a key deletes it. Nothing is validated until `publish`.
- **Storage rule breaks come back as HTTP 500** with `error_code` `22023`, `23502`, `23505`, `23514`: treat them as request errors and fix the input, don't retry.
- **Slugs are forever:** never reusable, even after `soft_delete`; no operation removes a script.
- **`soft_delete` only disables.** `filter` and `list` still show deleted/disabled items; filter with `isDeleted: false` or `enabled`.
- **Read keys hide `parentItemId`:** reads always return it as `null`; only write responses show `parent_item_id`.
- **`test_run` jobs block `publish`** while in flight (409), and count toward the queue limit.
- **`run` in `queue` mode returns `completed: false` for a job that finished with `error`**; `immediate` returns `completed: true` for one. Always read `result`.
- **Unknown job ids:** `get_job_status` and `terminate` answer 400; `wait_for_job` waits the full timeout, then 500.
- **`terminate`** spells the action `cancelled`; the job result is `canceled`. `success: false` still means the call itself worked.
- **Queue limit is approximate** (unlocked count). A concurrency rule can turn a 409 into a `skipped` outcome.
- **`list_schedule_jobs` may be empty** for script schedules (see above).
- **Malformed `sortModel`/`filterModel` are ignored silently**; if results look unfiltered, check the JSON.
- **`filter` is 1-based**, every other list is 0-based.
- **Schedules**: `create_schedule` answers 200, not 201; `info`/`parameters` on `update_schedule` replace the whole object; an auto-disable leaves `info.disabled_*` keys until you send a new `info`; a cron with no future fire time fails with 500.
- **Not documented in the tool listing** (read the result instead of assuming): output schemas; side-effect annotations (classified here from the reference doc); how a failed call is flagged at the MCP layer and whether the HTTP status is visible; how the server authenticates to Pivotly; the client's tool-call timeout for long `wait_for_job` or `immediate` runs.
- **Not determinable even in the reference doc:** whether anything enforces `max_concurrent_runs`; the `duration` text format; `resultData`/`metaData` keys beyond those listed; how the runner uses `data_type`; the full cron grammar and how an unknown or empty `timezone` behaves; whether the runner ever sets a job's `scheduleId`; whether anything reads `parameters.max_retries`.
