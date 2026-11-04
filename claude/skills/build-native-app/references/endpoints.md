# Endpoints

## Scope

Every call a generated app may make, and the scaffold helper under `src/pivotly/api/` that makes it (P6).
Headers, envelopes, errors and the bridge are in `runtime-contract.md`, "Request rules" and "Portal
bridge". Read this file when writing or reviewing an API call in page code, and for LLD-3.

## Endpoint and helper index

The 22 calls of §10 and the three resolves of §13 rows 4–6. The `Method & path`, `Required permission` and
`Sync or async` cells are copied verbatim from the doc (§10 intro table). Rows 4–6 of §13, in that order, are
picklist resolve, app resolve and app-page resolve, documented with the picklist, app and app-page references;
the scaffold keeps their helpers (P6, P7). Each URL is the API base followed by the versioned path (§2.1;
`runtime-contract.md`, "Request rules").

| § | Method & path | Required permission | Sync or async | Helper (module: export) |
|---|---|---|---|---|
| 10.1 | `POST /v3/prompts/{slug}/invoke` | `prompt.run` | Waits up to 45 s by default, then answers 202 and keeps running | `api/prompts.js`: `invokePrompt` |
| 10.2 | `GET /v3/prompts/runs/{jobId}` | `prompt.run` | Sync | `api/prompts.js`: `getPromptRun`, `followPromptRun` |
| 10.3 | `POST /v3/core-data-write` | none at the request layer | Sync (201) for `synchronous` latency; queued (202) otherwise | `api/records.js`: `coreDataWrite` (hook `useRecordWrite`) |
| 10.4 | `POST /v3/core-data-read` | none at the request layer | Sync | `api/records.js`: `coreDataRead` (hook `useDomainList`) |
| 10.5 | `GET /v3/transactions/{id}` | `transaction.view` | Sync | `api/transactions.js`: `getTransaction`, `followTransaction` |
| 10.6 | `GET /v3/files/{fileId}/download/parent-folder/{parentFolderId}` | `folder.download` + folder grant | Sync (file stream) | `api/reports.js`: `downloadReportFile` |
| 10.7 | `POST /v3/attachments/{coreRecordId}/{domain}/save` | `attachment.create` | Sync | `api/attachments.js`: `uploadAttachment`, `uploadAttachmentBase64` |
| 10.8 | `GET /v3/attachments/{domain}/{coreRecordId}` | `attachment.view` | Sync | `api/attachments.js`: `listAttachments` |
| 10.9 | `GET /v3/attachments/{attachmentId}/download` | `attachment.download` | Sync (file stream) | `api/attachments.js`: `downloadAttachment` (then `saveBlob`) |
| 10.10 | `POST /v3/python-jobs/run/{script_slug}` | `script-job.run` | Waits up to 30 s in the default mode, then answers 202 and keeps running | `api/scripts.js`: `runScript` |
| 10.11 | `GET /v3/python-jobs/{job_id}` | `script-job.view` | Sync | `api/scripts.js`: `getScriptJob`, `followScriptJob` |
| 10.12 | `GET /v3/python-jobs/{job_id}/wait` | `script-job.view` | Blocks until the job ends or the timeout passes | `api/scripts.js`: `waitScriptJob` |
| 10.13 | `POST /v3/workflows/{slug}/run` | `workflow.run` | Waits up to 60 s by default; with `wait` set to anything other than `true` it answers at once with the run still running | `api/workflows.js`: `runWorkflow` |
| 10.14 | `GET /v3/workflows/{slug}/executions/{id}` | `workflow-execution.view` | Sync | `api/workflows.js`: `getWorkflowExecution`, `followWorkflowExecution` |
| 10.15 | `GET /v3/me` | none | Sync | `api/me.js`: `getMe` (hook `useMe`, `src/pivotly/useMe.js`) |
| 10.16 | `GET /v3/me/permissions/{code}` | none | Sync | `api/permissions.js`: `checkMyPermission` |
| 10.17 | `POST /v3/reports/{slug}/execute` | `report.run` | Queued (202) by default; sync with `wait=true` | `api/reports.js`: `runReport`, `startReport` |
| 10.18 | `GET /v3/reports/{slug}/executions/{executionId}/status` | `report.run` | Sync | `api/reports.js`: `followReportRun` |
| 10.19 | `GET /v3/process-engine/{domain}/resolve/{recordId}` | `simulator.resolve` or `simulator.view` | Sync | `api/processEngine.js`: `resolveProcessSpec` |
| 10.20 | `POST /v3/process-engine/{domain}/action/{recordId}` | `action.run` or `simulator.run` | Sync | `api/processEngine.js`: `runProcessAction` |
| 10.21 | `POST /v3/data-views/{slug}/execute` | `data_view.run` | Sync | `api/views.js`: `executeView` (hook `useView`) |
| 10.22 | `GET /v3/picklists/{slug}/values` | `picklist.view` | Sync | `api/picklists.js`: `getPicklistValues` (hook `usePicklist`) |
| §13 row 4 | `POST /v3/process-engine/picklist/resolve` | `picklist.resolve` (`picklist.md` §3) | documented with the picklist reference | `api/picklists.js`: `resolvePicklist` |
| §13 row 5 | `GET /v3/native-apps/{app_slug}/resolve` | documented with the app reference | documented with the app reference | `api/resolve.js`: `resolveApp` |
| §13 row 6 | `GET /v3/native-apps/{app_slug}/pages/{page_slug}/resolve` | documented with the app-page reference | documented with the app-page reference | `api/resolve.js`: `resolvePage` (with `pageActions`) |

Core Data read and write (§10.3, §10.4) check the domain's data access rules instead of a permission (§14, "Scope of reads"), and take
the app and the tenant from `parameters.app_slug` / `parameters.tenant_id`, which `records.js` fills (P2,
`runtime-contract.md`, "Request rules"). Which calls carry the baked tenant is in `baked-values.md`, "The tenant" (P3). A process action (§10.20) also needs every claim listed on the action itself, evaluated in the
same app and tenant context (§10.20). The hooks are in `src/pivotly/hooks.js` and `src/pivotly/useMe.js` (F20).

Helper rules:

1. One module per capability under `src/pivotly/api/` (records, transactions, attachments, scripts, workflows,
   prompts, processEngine, permissions, views, picklists, reports, resolve, me), plus `api/poll.js`; each
   helper is a standalone named export over the bridge, with no load-time side effects, and the package sets
   `"sideEffects": false`, so only imported helpers ship (P6). Async calls start, then poll with a timeout
   (`api/poll.js`; §10 intro table, §6.5). Page code never calls `fetch` itself: `verify`
   fails a direct `fetch` in `src/` (P15).
2. Data views return all rows in one answer, with no paging, limit or column metadata; page a long result
   through the view's own `p_` parameters, or in the UI (§10.21, P6). Their rows ignore `X-App-Slug` and
   `X-Tenant-Id` (§14, "Scope of reads").
3. `/me` (§10.15) is called only by the running app: by the default layout, for the signed-in user's name
   (unless `shell.json` sets `"user": false`), and otherwise only where the design shows or uses the signed-in
   user. Identity comes from `/me`, never from decoding the token (P8).
4. `getPicklistValues` (§10.22) returns only options of a static source; a picklist read from a domain or a
   data view resolves through `resolvePicklist` (§13 row 4, §14, "Picklists"). Both return `[]` on a failed
   call and log it, unless called with `{ throwOnError: true }` (the helpers log every failure, F20).
5. `downloadAttachment` (§10.9) takes the list row's `fileId`, not its `id` (§14, "Files").

## Async starts

A start creates a run and hands back its id; the helper then reads the run with `pollUntil` from
`api/poll.js` (§10 intro table, §10.3, P6). A run read by a `follow…` helper is finished when its `status` is
`complete`, its outcome then in `result`.

| Helper | Waits by default (max) | An unfinished start returns | Follow with |
|---|---|---|---|
| `invokePrompt` | 45 s (55 s) | the raw 202 reply `{status: 'processing', job_id}` | `followPromptRun(job_id)` |
| `runScript` | `queue` about 30 s, `immediate` about 30 s more, `queue_nowait` none | `{completed: false, jobId}`; `skipped: true` means no job was created | `followScriptJob(jobId)` |
| `runWorkflow` | 60 s (180 s) | the envelope's `data`, with `status` `running` and `execution_id` | `followWorkflowExecution(slug, execution_id)` |
| `coreDataWrite` | none for a latency other than `synchronous` | 202 with the id in `meta.tx_id` | `followTransaction(tx_id)` |
| `runReport` / `startReport` | `runReport` waits for the run (`wait=true`); `startReport` does not | `startReport`: `{executionId, statusUrl}` (202) | `followReportRun(slug, executionId)`: finished when `status` is `complete`, `failed` or `cancelled`; a failed run is returned with `error`, not thrown (§10.18) |

What each answer holds:

- **`invokePrompt`** (§10.1): a finished run (HTTP 200) is the run result object `{status: 'complete', jobId,
  output, usage, validation}`; it has no `result`: read `output`. A failed run throws 400, 422 or 502 with
  that object (`status` `error`) as `body`, or a 502 with `{status: 'error', job_id, message}`.
- **`followPromptRun`** (§10.2): finished is `{status: 'complete', result, job_id, response}`; the output is
  `response.output` (`null` when the run failed before the model answered), and `response` is `null` when the
  run ended without one.
- **`runWorkflow`** (§10.13): HTTP 200 in every success case; it returns the envelope's `data` in one of four
  shapes:
  1. unfinished, `{execution_id, status: 'running'}`: the only one to follow;
  2. finished, `{execution_id, status: 'complete', result, message}`: a failed run is not thrown, only
     `result` (anything but `success`) shows it;
  3. finished with result `success` and response data the workflow produced (whether and when the engine
     produces it is not determinable, §10.13): that response data object as produced, with no
     `execution_id`; its `statusCode`, else 200, becomes the envelope `status` while `error` stays false;
  4. schedule-only, armed and not run: `{workflow_slug, scheduled: true, published_version, schedule_sync}`,
     with no execution (`schedule_sync.skipped` lists the triggers not armed).
- **`coreDataWrite`** (§10.3): a `staged` write is never processed and a `seeded` one is recorded complete with
  result `error` without running: never follow either.
- **Reports** (§10.17, §10.18, F30): `startReport` throws when `executionId` is `""` (the run could not be
  recorded and cannot be polled); `statusUrl` is a path without a host, so the helpers build every URL from the
  baked base.

`pollUntil` reads every 1,500 ms for up to 120,000 ms (`intervalMs`, `timeoutMs`); on timeout it throws an
error with `timedOut: true` and the last read in `last`, and the run goes on on the server. Never repeat a
start to retry: none has an idempotency key (§10 intro table, its Idempotent column; P6); read its job or run
instead, and never start a run inside a query hook that refetches (F20).

## Must not call

An app calls no §13 endpoint except rows 4–6 (P7, P6). This is the only list of them; each reason condenses
§13's, grouped as P7 groups them: rows 1–3 the `files` routes, 7–8 the serving routes, 9 an older check,
10–11 raw views, 12–14 transaction lists and the archived-transaction read, 15–16 base64 file routes, 17–28
and 38–43 outside the native app runtime scope, 29–37 the report routes other than §10.17 and §10.18.

| §13 row | Endpoint | Reason |
|---|---|---|
| 1 | `GET /v3/files/{id}` | a `files` route, documented with the files reference |
| 2 | `POST /v3/files/save/parent-folder/{parentFolderId}` | a `files` route (uploading into a folder); the files reference |
| 3 | `GET /v3/files/folders/{folderId}/contents` | a `files` route (listing a folder); the files reference. A report's file is downloaded through §10.6 |
| 7 | `GET /v3/native-apps/{app_slug}/app` | serving route: the Portal loads the entry HTML, the app's code never calls it |
| 8 | `GET /v3/native-apps/{app_slug}/app/assets/*` | serving route: loaded by the Portal, never by the app's code |
| 9 | `GET /v3/check-permission/user` | an older permission check; §10.16 answers the same question |
| 10 | `GET /v3/views/{viewName}` | a raw view query outside the runtime; view grids use data-view execute (§10.21) |
| 11 | `GET /v3/views/{viewName}/{id}` | one row of a raw view; use §10.21 |
| 12 | `GET /v3/transactions` | transaction list, for operators |
| 13 | `GET /v3/transactions-archive` | archived transaction list, for operators |
| 14 | `GET /v3/transactions-archive/{id}` | one archived transaction, for operators |
| 15 | `POST /v3/files/write-base64` | base64 file write meant for scripts |
| 16 | `POST /v3/files/read-base64` | base64 file read meant for scripts |
| 17 | `DELETE /v3/attachments/file/{file_id}/domain/{domain}/core-record/{core_record_id}` | removing a file from a record: outside the native app runtime scope |
| 18 | `POST /v3/python-jobs` | runs code sent in the request, not a runtime call of an app |
| 19 | `DELETE /v3/python-jobs/{job_id}` | cancelling a queued script run: outside the runtime scope |
| 20 | `POST /v3/python-jobs/{job_id}/terminate` | stopping a running script job: outside the runtime scope |
| 21 | `GET /v3/python-jobs` | script run list, for operators: outside the runtime scope |
| 22 | `GET /v3/python-jobs/scripts/{script_slug}/status` | a script's queue state, for operators: outside the runtime scope |
| 23 | `GET /v3/workflows/{slug}/executions` | workflow run list, for operators: outside the runtime scope |
| 24 | `POST /v3/workflows/{slug}/executions/{id}/retry` | retrying a workflow run: outside the runtime scope |
| 25 | `POST /v3/workflows/{slug}/executions/{id}/cancel` | cancelling a workflow run: outside the runtime scope |
| 26 | `GET /v3/workflows/{id}/executions/stream` | live run updates as a stream: outside the runtime scope |
| 27 | `GET /v3/me/claims` | lists all the caller's permissions: outside the runtime scope; check one with §10.16 |
| 28 | `POST /v3/me/acl/check-access` | checks access to several resources: outside the runtime scope |
| 29 | `POST /v3/reports/{slug}/preview` | authoring preview of a report definition (F30) |
| 30 | `GET /v3/reports/{slug}/interactive-to-pdf` | the rendering service's own route, with its own credential |
| 31 | `GET /v3/reports/{slug}/interactive` | interactive report data; §10.17 runs reports |
| 32 | `POST /v3/reports/{slug}/preview/interactive` | authoring preview of an interactive report |
| 33 | `POST /v3/reports/{slug}/preview/dataset` | authoring preview of a dataset report |
| 34 | `POST /v3/reports/{slug}/export-html-to-pdf` | renders the report's saved, unpublished definition; §10.17 runs reports |
| 35 | `POST /v3/reports/{slug}/preview/html-report` | authoring preview of an HTML report sent in the request |
| 36 | `GET /v3/reports/{slug}/executions/{executionId}/result` | the retired execution result read; answers 410 (P7) |
| 37 | `DELETE /v3/reports/{slug}/executions/{executionId}` | the retired execution delete; answers 410 (P7) |
| 38 | `POST /v3/process-engine/{domain}/save/{recordId}` | saving form state: another process-engine route, outside the runtime scope |
| 39 | `GET /v3/process-engine/{domain}/validate/{recordId}` | validation without saving: outside the runtime scope |
| 40 | `GET /v3/process-engine/{domain}/render/{recordId}` | rendering payload for the Portal's own forms: outside the runtime scope |
| 41 | `POST /v3/process-engine/{domain}/resolve/{recordId}` | simulator variant of §10.19: outside the runtime scope |
| 42 | `POST /v3/process-engine/{domain}/resolve` | resolution for a new, unsaved record: outside the runtime scope |
| 43 | `GET /v3/process-engine/{domain}/resolve-log/{recordId}` | resolution log, for operators: outside the runtime scope |

Rows 10, 11, 15 and 16 are still registered and answer a signed-in caller (§14, "Excluded endpoints that remain
reachable"): that they work is no reason to call them.
