# Endpoints

## Scope

Every call a generated app may make, and the scaffold helper that makes it (P6). Headers, envelopes, errors and the bridge are in `runtime-contract.md`.

## Endpoint and helper index

The `Method & path`, `Permission` and `Sync / async` cells are copied verbatim from the §10 intro table (§10 intro table); the last three rows are the §13 rows 6, 7 and 8, documented with their own references (§13, P6). Every endpoint also needs the Bearer token and a Pivotly user record (§3.1). Helpers live under `src/pivotly/api/` unless another path is given.

| § | Method & path | Permission | Sync / async | Helper (module: export) |
|---|---|---|---|---|
| 10.1 | `POST /v3/prompts/{slug}/invoke` | `prompt.execute`; per-item view and execute when queued | Waits up to a timeout, else 202 and poll §10.2 | `prompts.js`: `invokePrompt` |
| 10.2 | `GET /v3/prompts/runs/{jobId}` | `prompt.execute` | Sync | `prompts.js`: `getPromptRun`, `followPromptRun` |
| 10.3 | `POST /v3/core-data-write` | Data-access rules (§6.6) | Sync, or queued by `latency` | `records.js`: `coreDataWrite`; `src/pivotly/hooks.js`: `useRecordWrite` |
| 10.4 | `POST /v3/core-data-read` | Data-access rules (§6.6) | Sync | `records.js`: `coreDataRead`; `src/pivotly/hooks.js`: `useDomainList` |
| 10.5 | `GET /v3/transactions/{id}` | `transaction.view` | Sync | `transactions.js`: `getTransaction`, `followTransaction` |
| 10.6 | `GET /v3/variables/{slug}` | `variable.view` | Sync | `variables.js`: `getVariable` (an `env` variable the app reads, P17, D-116) |
| 10.7 | `GET /v3/files/{fileId}/download/parent-folder/{parentFolderId}` | `folder.download`; folder access | Sync | `reports.js`: `downloadReportFile` (a report run's PDF only, F30) |
| 10.8 | `POST /v3/attachments/{coreRecordId}/{domain}/save` | `attachment.create` | Sync | `attachments.js`: `uploadAttachment`, `uploadAttachmentBase64` |
| 10.9 | `GET /v3/attachments/{domain}/{coreRecordId}` | `attachment.view` | Sync | `attachments.js`: `listAttachments` |
| 10.10 | `GET /v3/attachments/{attachmentId}/download` | `attachment.download` | Sync | `attachments.js`: `downloadAttachment` (and `saveBlob`) |
| 10.11 | `POST /v3/python-jobs/run/{script_slug}` | Per-item view and execute when queued | By `mode` | `scripts.js`: `runScript` |
| 10.12 | `GET /v3/python-jobs/{job_id}` | `script_job.view` | Sync | `scripts.js`: `getScriptJob`, `followScriptJob` |
| 10.13 | `GET /v3/python-jobs/{job_id}/wait` | `script_job.view` | Blocks up to `timeout` | `scripts.js`: `waitScriptJob` |
| 10.14 | `POST /v3/workflows/{slug}/run` | Per-item view (caller) and view and execute (run identity); `workflow.execute` to arm a schedule | Waits up to a timeout, else poll §10.15 | `workflows.js`: `runWorkflow` |
| 10.15 | `GET /v3/workflows/{slug}/executions/{id}` | `workflow_execution.view`; per-item view | Sync | `workflows.js`: `getWorkflowExecution`, `followWorkflowExecution` |
| 10.16 | `GET /v3/me` | None | Sync | `me.js`: `getMe`; `src/pivotly/useMe.js`: `useMe` |
| 10.17 | `GET /v3/me/permissions/{code}` | None | Sync | `permissions.js`: `checkMyPermission` (returns `true` or `false`) |
| 10.18 | `POST /v3/reports/{slug}/execute` | `report.execute`; per-item view and execute on the report and for script sources | `wait=true` sync, else 202 and poll §10.19 | `reports.js`: `runReport` (`wait=true`), `startReport` |
| 10.19 | `GET /v3/reports/{slug}/executions/{executionId}/status` | `report.execute` | Sync | `reports.js`: `followReportRun` |
| 10.20 | `GET /v3/process-engine/{domain}/resolve/{recordId}` | Per-item view on the process | Sync | `processEngine.js`: `resolveProcessSpec` |
| 10.21 | `POST /v3/process-engine/{domain}/action/{recordId}` | Per-item view and execute on the process; the action's permission codes | Sync (tasks queued) | `processEngine.js`: `runProcessAction` |
| 10.22 | `POST /v3/data-views/{slug}/execute` | `data_view.execute`; data-access rules | Sync | `views.js`: `executeView`; `src/pivotly/hooks.js`: `useView` |
| 10.23 | `GET /v3/picklists/{slug}/values` | `picklist.view` | Sync | `picklists.js`: `getPicklistValues` (through `usePicklist`) |
| §13 row 6 | `POST /v3/process-engine/picklist/resolve` | `picklist.resolve` (`picklist.md` §3) | documented with the picklist reference | `picklists.js`: `resolvePicklist` (through `src/pivotly/options.js` and `src/pivotly/lazyOptions.js`; page and layout code never call it directly, F36) |
| §13 row 7 | `GET /v3/native-apps/{app_slug}/resolve` | documented with the app reference | documented with the app reference | `resolve.js`: `resolveApp` (the shell, `PivotlyProvider.jsx`) |
| §13 row 8 | `GET /v3/native-apps/{app_slug}/pages/{page_slug}/resolve` | documented with the app-page reference | documented with the app-page reference | `resolve.js`: `resolvePage`, `pageActions` |

Helper rules:

1. One module per capability under `src/pivotly/api/` (records, transactions, attachments, scripts, workflows, prompts, processEngine, permissions, views, picklists, reports, resolve, me, variables); each helper is a standalone named export over the bridge, with no load-time side effects (`"sideEffects": false`, so only the imported helpers ship) (P6).
2. `downloadAttachment(fileId)` takes the list row's `fileId`, not its `id`: the attachment link id answers 404 `Attachment not found` (§10.10).
3. A data view returns every row when no `limit` is sent, up to the deployment's whole-view limit (default 100,000 rows; a larger result is refused with `DATA_VIEW_TOO_MANY_ROWS`), and pages with `limit` 1–1000 (§10.22, §5.2); `executeView` and `useView` send `limit` only when the page code passes it, and `offset` and `count_mode` only together with it; without `limit` both are dropped and the whole view is read (§10.22: `offset requires limit`, `count_mode requires limit`) (P6, D-118, D-119).
4. The run helpers (`invokePrompt`, `runScript`, `runWorkflow`) send no `run_as_id`, so a run a page starts runs as the person using the app once its script's or workflow's publication names no default Run As account (§10.1, §10.11, §10.14; P6, F7, F40, D-119).
5. `/me` is called only by the running app: for the default layout's user name, and otherwise only when the design shows or uses the signed-in user; identity never comes from decoding the token (P8).
6. Picklist resolve, app resolve and app-page resolve are documented with the picklist, app and app-page references (§13 rows 6, 7 and 8, in that order); the scaffold keeps their helpers (P6). Page and layout code never call `resolvePicklist` directly: `verify` fails it (F36).
7. A start call is not idempotent (§10 intro table, its Idempotent column): never repeat one to retry; read its job or run instead (P6).

## Async starts

A start returns at once or after a wait; an unfinished one is followed with a `follow…` helper over `pollUntil` (`api/poll.js`), which reads the run until its `status` is `complete`, its outcome then in `result` (§10 intro table, §7.3, §7.5, P6). Start calls run from an event handler or `useMutation`, never inside `useQuery` (F20).

| Helper | Waits by default (max) | An unfinished start returns | Follow with |
|---|---|---|---|
| `invokePrompt` | 45 s (55 s) | the raw 202 reply `{status: 'processing', job_id}` | `followPromptRun(job_id)` |
| `runScript` | `queue` about 30 s, `immediate` about 30 s more, `queue_nowait` none | `{completed: false, jobId}`; `skipped: true` means no job was created | `followScriptJob(jobId)` |
| `runWorkflow` | 60 s (180 s) | the envelope's `data`, with `status` `running` and `execution_id` | `followWorkflowExecution(slug, execution_id)` |
| `coreDataWrite` | none for a latency other than `synchronous` | 202 with the id in `meta.tx_id` | `followTransaction(tx_id)` |
| `runReport` / `startReport` | `runReport` waits for the run (`wait=true`); `startReport` does not | `startReport`: `{executionId, statusUrl}` (202) | `followReportRun(slug, executionId)`: finished when `status` is `complete`, `failed` or `cancelled`; a failed run is returned with `error`, not thrown (§10.19) |

**Prompts.** A finished `invokePrompt` (HTTP 200) is the run result object `{status: 'complete', jobId, output, usage, validation}`: it has no `result`; read `output` (§10.1). A failed run throws 400, 422 or 502 with that object (`status` `error`) as `body`, or a 502 with `{status: 'error', job_id, message}` (§10.1). A finished `followPromptRun` is `{status: 'complete', result, job_id, response}`: the output is `response.output`, and `response` is `null` when the run ended without one (§10.2).

**Workflows.** `runWorkflow` answers HTTP 200 in every success case and returns the envelope's `data` in one of four shapes (§10.14):

| Shape | `data` | Follow? |
|---|---|---|
| Unfinished | `{execution_id, status: 'running'}` | yes, the only one to follow |
| Finished | `{execution_id, status: 'complete', result, message}`; a failed run is not thrown, only `result` (anything but `success`) shows it | no |
| Finished with result `success` and a response set by the workflow (`{statusCode?, headers?, body?}`, §10.14) | that response object as set, with no `execution_id`; its `statusCode`, else 200, becomes the envelope `status` while `error` stays false | no |
| Schedule-only, armed and not run | `{workflow_slug, scheduled: true, published_version, schedule_sync}`, with no execution (`schedule_sync.skipped` lists the triggers not armed); never expected, since a page never runs a schedule-only workflow (F7, D-121): no run started | no |

**Writes.** A `staged` write is never processed and a `seeded` one is recorded complete with result `error` without running: never follow either (§10.3). (`followTransaction` returns a `staged` transaction as it is.)

**Reports.** `startReport` throws a `PivotlyError` of kind `not-recorded` when `executionId` is `""`: that run cannot be polled (§10.18). `runReport` returns the run's data: `htmlContent` for an `html` output, `downloadUrl` for `pdf` (§10.18, F30). The run and its status reads carry the baked tenant when there is one: see `baked-values.md`, "The tenant" (F30).

**Polling.** `pollUntil` reads every 1,500 ms for up to 120,000 ms (`intervalMs`, `timeoutMs`); on timeout it throws an error with `timedOut: true` and the last read in `last`, and the run goes on on the server. Never repeat a start: none has an idempotency key (§10 intro table, P6).

## Must not call

An app calls no §13 endpoint except rows 6, 7 and 8 (P7). This is the only list of them (§13, P7):

| §13 row | Endpoint | Reason |
|---|---|---|
| 1 | `GET /v3/native-apps/{app_slug}/app` | a serving route: the Portal loads it |
| 2 | `GET /v3/native-apps/{app_slug}/app/assets/*` | a serving route: the Portal loads it |
| 3 | `GET /v3/files/{id}` | a `files` route, documented with the files reference |
| 4 | `POST /v3/files/save/parent-folder/{parentFolderId}` | a `files` route, documented with the files reference |
| 5 | `GET /v3/files/folders/{folderId}/contents` | a `files` route, documented with the files reference (a report file's download is §10.7) |
| 9 | `GET /v3/check-permission/user` | older permission check; §10.17 covers it |
| 10 | `GET /v3/views/{viewName}` | generic view read; view grids use data-view execute (§10.22) |
| 11 | `GET /v3/views/{viewName}/{id}` | generic view read; view grids use data-view execute (§10.22) |
| 12 | `POST /v3/domain/{domain}` | a separate record route; an app writes with §10.3 |
| 13 | `GET /v3/domain/{domain}/{id}` | a separate record route; an app reads with §10.4 |
| 14 | `POST /v3/core-data-egress` | a separate record route; an app reads with §10.4 |
| 15 | `GET /v3/transactions` | transaction list, an administration read |
| 16 | `GET /v3/transactions-archive` | archived-transaction list, an administration read |
| 17 | `GET /v3/transactions-archive/{id}` | archived-transaction read, an administration read |
| 18 | `GET /v3/files/{fileId}/download` | the download by file id alone; §10.7 downloads the same content |
| 19 | `POST /v3/files/write-base64` | base64 write, outside the native-app runtime surface |
| 20 | `POST /v3/files/read-base64` | base64 read, outside the native-app runtime surface |
| 21 | `DELETE /v3/attachments/file/{file_id}/domain/{domain}/core-record/{core_record_id}` | removes an attachment; outside the native-app runtime scope |
| 22 | `POST /v3/python-jobs` | creates a script job directly; outside the native-app runtime scope |
| 23 | `DELETE /v3/python-jobs/{job_id}` | manages script runs; outside the native-app runtime scope |
| 24 | `POST /v3/python-jobs/{job_id}/terminate` | manages script runs; outside the native-app runtime scope |
| 25 | `GET /v3/python-jobs` | manages script runs; outside the native-app runtime scope |
| 26 | `GET /v3/python-jobs/scripts/{script_slug}/status` | manages script runs; outside the native-app runtime scope |
| 27 | `GET /v3/workflows/{slug}/executions` | manages workflow runs; outside the native-app runtime scope |
| 28 | `POST /v3/workflows/{slug}/executions/{id}/retry` | manages workflow runs; outside the native-app runtime scope |
| 29 | `POST /v3/workflows/{slug}/executions/{id}/cancel` | manages workflow runs; outside the native-app runtime scope |
| 30 | `GET /v3/workflows/{id}/executions/stream` | manages workflow runs; outside the native-app runtime scope |
| 31 | `GET /v3/me/claims` | the caller's claims; outside the native-app runtime scope (check one with §10.17) |
| 32 | `GET /v3/me/data-groups` | the caller's data groups; outside the native-app runtime scope |
| 33 | `POST /v3/me/acl/check-access` | object-level access check; outside the native-app runtime scope |
| 34 | `POST /v3/reports/{slug}/preview` | an authoring preview |
| 35 | `GET /v3/reports/{slug}/interactive-to-pdf` | the rendering service's own route |
| 36 | `GET /v3/reports/{slug}/interactive` | the interactive page; only §10.18 and §10.19 are called |
| 37 | `POST /v3/reports/{slug}/preview/interactive` | an authoring preview |
| 38 | `POST /v3/reports/{slug}/preview/dataset` | an authoring preview |
| 39 | `POST /v3/reports/{slug}/export-html-to-pdf` | `export-html-to-pdf`; only §10.18 and §10.19 are called |
| 40 | `POST /v3/reports/{slug}/preview/html-report` | an authoring preview |
| 41 | `GET /v3/reports/{slug}/executions/{executionId}/result` | the result read; only §10.18 and §10.19 are called |
| 42 | `DELETE /v3/reports/{slug}/executions/{executionId}` | the run delete; only §10.18 and §10.19 are called |
| 43 | `POST /v3/process-engine/{domain}/save/{recordId}` | other process-engine route; outside the native-app runtime scope |
| 44 | `GET /v3/process-engine/{domain}/validate/{recordId}` | other process-engine route; outside the native-app runtime scope |
| 45 | `GET /v3/process-engine/{domain}/render/{recordId}` | other process-engine route; outside the native-app runtime scope |
| 46 | `POST /v3/process-engine/{domain}/resolve/{recordId}` | other process-engine route; outside the native-app runtime scope (the app's resolve is §10.20) |
| 47 | `POST /v3/process-engine/{domain}/resolve` | other process-engine route; outside the native-app runtime scope |
| 48 | `GET /v3/process-engine/{domain}/resolve-log/{recordId}` | other process-engine route; outside the native-app runtime scope |
