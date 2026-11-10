# Endpoints

## Scope

Every call a generated app may make, and the scaffold helper that makes it (P6). Headers, envelopes, errors and the bridge are in `runtime-contract.md`.

## Endpoint and helper index

The `Method & path`, `Required permission` and `Sync or async` cells are copied from the §10 intro table (§10 intro table); the last three rows are the §13 rows 42, 3 and 4, documented with their own references (§13, P6). Helpers live under `src/pivotly/api/` unless another path is given.

| § | Method & path | Required permission | Sync or async | Helper (module: export) |
|---|---|---|---|---|
| 10.1 | `POST /v3/prompts/{slug}/invoke` | `prompt.execute` (on the Run As service account when one is accepted) | Async: the run is queued; by default the call waits up to 45 s and answers inline, else `202` with the run id | `prompts.js`: `invokePrompt` |
| 10.2 | `GET /v3/prompts/runs/{jobId}` | `prompt.execute` | Sync | `prompts.js`: `getPromptRun`, `followPromptRun` |
| 10.3 | `POST /v3/core-data-write` | None (data access is decided during the write) | Sync (`synchronous`, `201`) or async (`asynchronous`, `batch`, `staged`, `seeded`: `202`, followed through §10.5) | `records.js`: `coreDataWrite`; `src/pivotly/hooks.js`: `useRecordWrite` |
| 10.4 | `POST /v3/core-data-read` | None (data access is decided during the read) | Sync | `records.js`: `coreDataRead`; `src/pivotly/hooks.js`: `useDomainList` |
| 10.5 | `GET /v3/transactions/{id}` | `transaction.view` | Sync | `transactions.js`: `getTransaction`, `followTransaction` |
| 10.6 | `GET /v3/files/{fileId}/download/parent-folder/{parentFolderId}` | `folder.download`, plus a folder grant of `read` or higher when the file is in a folder | Sync (streamed) | `reports.js`: `downloadReportFile` (a report run's PDF only, F30) |
| 10.7 | `POST /v3/attachments/{coreRecordId}/{domain}/save` | `attachment.create` | Sync | `attachments.js`: `uploadAttachment`, `uploadAttachmentBase64` |
| 10.8 | `GET /v3/attachments/{domain}/{coreRecordId}` | `attachment.view` | Sync | `attachments.js`: `listAttachments` |
| 10.9 | `GET /v3/attachments/{attachmentId}/download` | `attachment.download` | Sync (streamed) | `attachments.js`: `downloadAttachment` (and `saveBlob`) |
| 10.10 | `POST /v3/python-jobs/run/{script_slug}` | `script_job.execute` (on the Run As service account when one is accepted) | Async: the job is queued; `queue` waits up to 30 s, `queue_nowait` answers at once, `immediate` asks the script runner to start it | `scripts.js`: `runScript` |
| 10.11 | `GET /v3/python-jobs/{job_id}` | `script_job.view` | Sync | `scripts.js`: `getScriptJob`, `followScriptJob` |
| 10.12 | `GET /v3/python-jobs/{job_id}/wait` | `script_job.view` | Sync, blocking until the job completes or `timeout` ends (default 120 s) | `scripts.js`: `waitScriptJob` |
| 10.13 | `POST /v3/workflows/{slug}/run` | `workflow.execute` (on the Run As service account when one is accepted), plus view access to the workflow item | Async: the run is queued; by default the call waits up to 60 s | `workflows.js`: `runWorkflow` |
| 10.14 | `GET /v3/workflows/{slug}/executions/{id}` | `workflow_execution.view`, plus view access to the workflow item | Sync | `workflows.js`: `getWorkflowExecution`, `followWorkflowExecution` |
| 10.15 | `GET /v3/me` | None | Sync | `me.js`: `getMe`; `src/pivotly/useMe.js`: `useMe` |
| 10.16 | `GET /v3/me/permissions/{code}` | None (the endpoint answers the check for `{code}`) | Sync | `permissions.js`: `checkMyPermission` (returns `true` or `false`) |
| 10.17 | `POST /v3/reports/{slug}/execute` | `report.execute` (on the Run As service account when one is accepted) | Async by default (`202`, followed through §10.18); sync with `?wait=true` | `reports.js`: `runReport` (`wait=true`), `startReport` |
| 10.18 | `GET /v3/reports/{slug}/executions/{executionId}/status` | `report.execute` | Sync | `reports.js`: `followReportRun` |
| 10.19 | `GET /v3/process-engine/{domain}/resolve/{recordId}` | `simulator.resolve` or `simulator.view` | Sync | `processEngine.js`: `resolveProcessSpec` |
| 10.20 | `POST /v3/process-engine/{domain}/action/{recordId}` | `action.execute` or `simulator.execute`, plus the action's own claims | Sync; the action's tasks are queued | `processEngine.js`: `runProcessAction` |
| 10.21 | `POST /v3/data-views/{slug}/execute` | `data_view.execute` | Sync | `views.js`: `executeView`; `src/pivotly/hooks.js`: `useView` |
| 10.22 | `GET /v3/picklists/{slug}/values` | `picklist.view` | Sync | `picklists.js`: `getPicklistValues` (through `usePicklist`) |
| §13 row 42 | `POST /v3/process-engine/picklist/resolve` | `picklist.resolve` (`picklist.md` §3) | documented with the picklist reference | `picklists.js`: `resolvePicklist` (through `src/pivotly/options.js` and `src/pivotly/lazyOptions.js`; page and layout code never call it directly, F36) |
| §13 row 3 | `GET /v3/native-apps/{app_slug}/resolve` | documented with the app reference | documented with the app reference | `resolve.js`: `resolveApp` (the shell, `PivotlyProvider.jsx`) |
| §13 row 4 | `GET /v3/native-apps/{app_slug}/pages/{page_slug}/resolve` | documented with the app-page reference | documented with the app-page reference | `resolve.js`: `resolvePage`, `pageActions` |

Helper rules:

1. One module per capability under `src/pivotly/api/` (records, transactions, attachments, scripts, workflows, prompts, processEngine, permissions, views, picklists, reports, resolve, me); each helper is a standalone named export over the bridge, with no load-time side effects (`"sideEffects": false`, so only the imported helpers ship) (P6).
2. `downloadAttachment(fileId)` takes the list row's `fileId`, not its `id`: the attachment link id answers 404 `Attachment not found` (§10.9; §14.26, "Attachment paths and ids").
3. Data views return all rows, with no paging (§10.21, P6).
4. `/me` is called only by the running app: for the default layout's user name, and otherwise only when the design shows or uses the signed-in user; identity never comes from decoding the token (P8).
5. Picklist resolve, app resolve and app-page resolve are documented with the picklist, app and app-page references (§13 rows 42, 3 and 4, in that order); the scaffold keeps their helpers (P6). Page and layout code never call `resolvePicklist` directly: `verify` fails it (F36).
6. A start call is not idempotent (§10 intro table, its Idempotent column): never repeat one to retry; read its job or run instead (P6).

## Async starts

A start returns at once or after a wait; an unfinished one is followed with a `follow…` helper over `pollUntil` (`api/poll.js`), which reads the run until its `status` is `complete`, its outcome then in `result` (§10 intro table, §10.3, P6). Start calls run from an event handler or `useMutation`, never inside `useQuery` (F20).

| Helper | Waits by default (max) | An unfinished start returns | Follow with |
|---|---|---|---|
| `invokePrompt` | 45 s (55 s) | the raw 202 reply `{status: 'processing', job_id}` | `followPromptRun(job_id)` |
| `runScript` | `queue` about 30 s, `immediate` about 30 s more, `queue_nowait` none | `{completed: false, jobId}`; `skipped: true` means no job was created | `followScriptJob(jobId)` |
| `runWorkflow` | 60 s (180 s) | the envelope's `data`, with `status` `running` and `execution_id` | `followWorkflowExecution(slug, execution_id)` |
| `coreDataWrite` | none for a latency other than `synchronous` | 202 with the id in `meta.tx_id` | `followTransaction(tx_id)` |
| `runReport` / `startReport` | `runReport` waits for the run (`wait=true`); `startReport` does not | `startReport`: `{executionId, statusUrl}` (202) | `followReportRun(slug, executionId)`: finished when `status` is `complete`, `failed` or `cancelled`; a failed run is returned with `error`, not thrown (§10.18) |

**Prompts.** A finished `invokePrompt` (HTTP 200) is the run result object `{status: 'complete', jobId, output, usage, validation}`: it has no `result`; read `output` (§10.1). A failed run throws 400, 422 or 502 with that object (`status` `error`) as `body`, or a 502 with `{status: 'error', job_id, message}` (§10.1). A finished `followPromptRun` is `{status: 'complete', result, job_id, response}`: the output is `response.output` (`null` when the run failed before the model answered), and `response` is `null` when the run ended without one (§10.2).

**Workflows.** `runWorkflow` answers HTTP 200 in every success case and returns the envelope's `data` in one of four shapes (§10.13):

| Shape | `data` | Follow? |
|---|---|---|
| Unfinished | `{execution_id, status: 'running'}` | yes, the only one to follow |
| Finished | `{execution_id, status: 'complete', result, message}`; a failed run is not thrown, only `result` (anything but `success`) shows it | no |
| Finished with result `success` and response data the workflow produced (whether and when the engine produces it is not determinable, §10.13) | that response data object as produced, with no `execution_id`; its `statusCode`, else 200, becomes the envelope `status` while `error` stays false | no |
| Schedule-only, armed and not run | `{workflow_slug, scheduled: true, published_version, schedule_sync}`, with no execution (`schedule_sync.skipped` lists the triggers not armed) | no |

**Writes.** A `staged` write is never processed and a `seeded` one is recorded complete with result `error` without running: never follow either (§10.3). (`followTransaction` returns a `staged` transaction as it is.)

**Reports.** `startReport` throws a `PivotlyError` of kind `not-recorded` when `executionId` is `""`: that run cannot be polled (§10.17). `runReport` returns the run's data: `htmlContent` for an `html` output, `downloadUrl` for `pdf` (§10.17, F30). The run and its status reads carry the baked tenant when there is one: see `baked-values.md`, "The tenant" (F30).

**Polling.** `pollUntil` reads every 1,500 ms for up to 120,000 ms (`intervalMs`, `timeoutMs`); on timeout it throws an error with `timedOut: true` and the last read in `last`, and the run goes on on the server. Never repeat a start: none has an idempotency key (§10 intro table, P6).

## Must not call

An app calls no §13 endpoint except rows 3, 4 and 42 (P7). This is the only list of them (§13, P7):

| §13 row | Endpoint | Reason |
|---|---|---|
| 1 | `GET /v3/native-apps/{app_slug}/app` | a serving route: the Portal loads it |
| 2 | `GET /v3/native-apps/{app_slug}/app/assets/*` | a serving route: the Portal loads it |
| 5 | `GET /v3/check-permission/user` | older permission check; §10.16 covers it |
| 6 | `GET /v3/views/{viewName}` | generic view query; view grids use data-view execute (§10.21) |
| 7 | `GET /v3/views/{viewName}/{id}` | generic view query; view grids use data-view execute (§10.21) |
| 8 | `GET /v3/transactions` | transaction list, an administration read |
| 9 | `GET /v3/transactions-archive` | archived-transaction list, an administration read |
| 10 | `GET /v3/transactions-archive/{id}` | archived-transaction read, an administration read |
| 11 | `GET /v3/files/{id}` | a `files` route, documented with the files reference |
| 12 | `POST /v3/files/save/parent-folder/{parentFolderId}` | a `files` route, documented with the files reference |
| 13 | `POST /v3/files/write-base64` | base64 write, outside the native-app runtime surface |
| 14 | `POST /v3/files/read-base64` | base64 read, outside the native-app runtime surface |
| 15 | `GET /v3/files/folders/{folderId}/contents` | a `files` route, documented with the files reference (a report file's download is §10.6) |
| 16 | `DELETE /v3/attachments/file/{file_id}/domain/{domain}/core-record/{core_record_id}` | removes an attachment; outside the native-app runtime scope |
| 17 | `POST /v3/python-jobs` | runs sent code; authoring and administration |
| 18 | `DELETE /v3/python-jobs/{job_id}` | manages script runs; administration |
| 19 | `POST /v3/python-jobs/{job_id}/terminate` | manages script runs; administration |
| 20 | `GET /v3/python-jobs` | manages script runs; administration read |
| 21 | `GET /v3/python-jobs/scripts/{script_slug}/status` | manages script runs; administration read |
| 22 | `GET /v3/workflows/{slug}/executions` | manages workflow runs; outside the native-app runtime scope |
| 23 | `POST /v3/workflows/{slug}/executions/{id}/retry` | manages workflow runs; outside the native-app runtime scope |
| 24 | `POST /v3/workflows/{slug}/executions/{id}/cancel` | manages workflow runs; outside the native-app runtime scope |
| 25 | `GET /v3/workflows/{id}/executions/stream` | manages workflow runs; outside the native-app runtime scope |
| 26 | `GET /v3/me/claims` | lists every claim; outside the native-app runtime scope (check one with §10.16) |
| 27 | `POST /v3/me/acl/check-access` | object-level access check; outside the native-app runtime scope |
| 28 | `POST /v3/reports/{slug}/preview` | an authoring preview |
| 29 | `GET /v3/reports/{slug}/interactive-to-pdf` | the rendering service's own route |
| 30 | `GET /v3/reports/{slug}/interactive` | the interactive data; only §10.17 and §10.18 are called |
| 31 | `POST /v3/reports/{slug}/preview/interactive` | an authoring preview |
| 32 | `POST /v3/reports/{slug}/preview/dataset` | an authoring preview |
| 33 | `POST /v3/reports/{slug}/export-html-to-pdf` | renders the report's unpublished definition |
| 34 | `POST /v3/reports/{slug}/preview/html-report` | an authoring preview |
| 35 | `GET /v3/reports/{slug}/executions/{executionId}/result` | a retired execution route (answers 410) |
| 36 | `DELETE /v3/reports/{slug}/executions/{executionId}` | a retired execution route (answers 410) |
| 37 | `POST /v3/process-engine/{domain}/save/{recordId}` | other process-engine route; outside the native-app runtime scope |
| 38 | `GET /v3/process-engine/{domain}/validate/{recordId}` | other process-engine route; outside the native-app runtime scope |
| 39 | `GET /v3/process-engine/{domain}/render/{recordId}` | other process-engine route; outside the native-app runtime scope |
| 40 | `POST /v3/process-engine/{domain}/resolve/{recordId}` | simulator resolve for authoring; the app's resolve is §10.19 |
| 41 | `POST /v3/process-engine/{domain}/resolve` | resolve for an unsaved record; outside the native-app runtime scope |
| 43 | `GET /v3/process-engine/{domain}/resolve-log/{recordId}` | a record's resolve log; an administration read |
