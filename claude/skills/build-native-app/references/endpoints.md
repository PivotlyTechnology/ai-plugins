# Endpoints

## Scope

Every call a generated app may make and the scaffold helper that makes it. Headers, envelopes, errors and the
bridge are in `runtime-contract.md`.

## Endpoint and helper index

The 19 calls of §10, then app resolve, app-page resolve and picklist resolve (§13 rows 7–9, documented with their
own references). The `Method & path`, `Required permission` and `Sync / async` cells are copied from the endpoint
index of §10 (§10 index). Helpers are under `src/pivotly/api/` (P6).

| § | Method & path | Required permission | Sync / async | Helper |
|---|---|---|---|---|
| §10.1 | `POST /v3/prompts/{slug}/invoke` | `prompt.run` | async (optionally waits up to 55 s, default 45 s) | `prompts.js` `invokePrompt` |
| §10.2 | `GET /v3/prompts/runs/{jobId}` | `prompt.run` | sync | `prompts.js` `getPromptRun`, `followPromptRun` |
| §10.3 | `POST /v3/core-data-write` | None at the request layer (data access rules at execution) | sync (`synchronous`, 201) or async (other latencies, 202) | `records.js` `coreDataWrite` |
| §10.4 | `POST /v3/core-data-read` | None at the request layer (data access rules at execution) | sync | `records.js` `coreDataRead` |
| §10.5 | `GET /v3/transactions/{id}` | `transaction.view` | sync | `transactions.js` `getTransaction`, `followTransaction` |
| §10.6 | `POST /v3/attachments/{coreRecordId}/{domain}/save` | `attachment.create` | sync | `attachments.js` `uploadAttachment`, `uploadAttachmentBase64` |
| §10.7 | `GET /v3/attachments/{domain}/{coreRecordId}` | `attachment.view` | sync | `attachments.js` `listAttachments` |
| §10.8 | `GET /v3/attachments/{attachmentId}/download` | `attachment.download` | sync (streamed) | `attachments.js` `downloadAttachment`, `saveBlob` |
| §10.9 | `POST /v3/python-jobs/run/{script_slug}` | `script-job.run` | async (`queue` waits up to 30 s; `queue_nowait` returns at once; `immediate` calls the script runner and waits up to about 30 s more) | `scripts.js` `runScript` |
| §10.10 | `GET /v3/python-jobs/{job_id}` | `script-job.view` | sync | `scripts.js` `getScriptJob`, `followScriptJob` |
| §10.11 | `GET /v3/python-jobs/{job_id}/wait` | `script-job.view` | sync (long-poll, up to `timeout` ms: 120000 when absent, max 300000) | `scripts.js` `waitScriptJob` |
| §10.12 | `POST /v3/workflows/{slug}/run` | `workflow.run` | async (optionally waits up to 180 s) | `workflows.js` `runWorkflow` |
| §10.13 | `GET /v3/workflows/{slug}/executions/{id}` | `workflow-execution.view` | sync | `workflows.js` `getWorkflowExecution`, `followWorkflowExecution` |
| §10.14 | `GET /v3/me` | None (any resolved user) | sync | `me.js` `getMe` |
| §10.15 | `GET /v3/me/permissions/{code}` | None (any resolved user) | sync | `permissions.js` `checkMyPermission` |
| §10.16 | `GET /v3/process-engine/{domain}/resolve/{recordId}` | `simulator.resolve` or `simulator.view` | sync | `processEngine.js` `resolveProcessSpec` |
| §10.17 | `POST /v3/process-engine/{domain}/action/{recordId}` | `action.run` or `simulator.run` | sync (follow-up tasks queued as background jobs) | `processEngine.js` `runProcessAction` |
| §10.18 | `POST /v3/data-views/{slug}/execute` | `data_view.run` | sync | `views.js` `executeView` |
| §10.19 | `GET /v3/picklists/{slug}/values` | `picklist.view` | sync | `picklists.js` `getPicklistValues` |
| §13 row 7 | `POST /v3/process-engine/picklist/resolve` | `picklist.resolve` (`picklist.md` §3) | documented with the picklist reference | `picklists.js` `resolvePicklist` |
| §13 row 8 | `GET /v3/native-apps/{app_slug}/resolve` | documented with the app reference | documented with the app reference | `resolve.js` `resolveApp` |
| §13 row 9 | `GET /v3/native-apps/{app_slug}/pages/{page_slug}/resolve` | documented with the app-page reference | documented with the app-page reference | `resolve.js` `resolvePage`, `pageActions` |

Helper rules:

- Each helper is a standalone named export over the bridge, one module per capability, with no load-time side
  effects (`"sideEffects": false`), so only imported helpers ship (P6).
- Async calls start, then poll with a timeout through `poll.js` `pollUntil` (P6, §6.6).
- Data views return all rows, with no paging (P6, §10.18).
- `getMe` (`/me`) is called only by the running app, and only when the design shows or uses the signed-in user;
  identity never comes from decoding the token (P8, §10.14).

## Async starts

A run read by a `follow…` helper is finished when its `status` is `complete`, its outcome then in `result` (§6.6,
P6).

| Helper | Waits by default (max) | An unfinished start returns | Follow with |
|---|---|---|---|
| `invokePrompt` | 45 s (55 s) | the raw 202 reply `{status: 'processing', job_id}` | `followPromptRun(job_id)` |
| `runScript` | `queue` about 30 s, `immediate` about 30 s more, `queue_nowait` none | `{completed: false, jobId}`; `skipped: true` means no job was created | `followScriptJob(jobId)` |
| `runWorkflow` | 60 s (180 s) | the envelope's `data`, with `status` `running` and `execution_id` | `followWorkflowExecution(slug, execution_id)` |
| `coreDataWrite` | none for a latency other than `synchronous` | 202 with the id in `meta.tx_id` | `followTransaction(tx_id)` |

- **Prompts:** a finished `invokePrompt` (HTTP 200) is the run result object `{status: 'complete', jobId, output,
  usage, validation}`: it has no `result`; read `output` (§10.1). A failed run throws 400, 422 or 502 with that
  object (`status` `error`) as `body`, or a 502 with `{status: 'error', job_id, message}` (§10.1). A finished
  `followPromptRun` is `{status: 'complete', result, job_id, response}`: the output is `response.output` (`null`
  when the run failed), and `response` is `null` when the run ended without one (§10.2).
- **Workflows:** `runWorkflow` answers HTTP 200 in every success case and returns the envelope's `data` in one of
  four shapes (§10.12):
  - unfinished, `{execution_id, status: 'running'}`, the only one to follow;
  - finished, `{execution_id, status: 'complete', result, message}`: a failed run is not thrown, only `result`
    (anything but `success`) shows it;
  - finished with a response the workflow declared (whether the engine records one is not determinable, §10.12):
    that response `{statusCode, headers, body}` with no `execution_id` (`statusCode` becomes the envelope `status`
    while `error` stays false; the headers are not applied);
  - schedule-only, armed and not run: `{workflow_slug, scheduled: true, published_version, schedule_sync}` with no
    execution (`schedule_sync.skipped` lists the triggers not armed).
- **Writes:** a `staged` write is never processed and a `seeded` one is recorded complete with result `error`
  without running: never follow either (§10.3).
- **Polling:** `pollUntil` reads every 1,500 ms for up to 120,000 ms (`intervalMs`, `timeoutMs`); on timeout it
  throws an error with `timedOut: true` and the last read in `last`, and the run goes on on the server (P6).
- Never repeat a start: none has an idempotency key (§6.6).

## Must not call

An app calls no §13 endpoint except rows 7–9 (P7):

| §13 row | Endpoint | Why not |
|---|---|---|
| 1 | `GET /v3/native-apps/{app_slug}/app` | serving route: the Portal loads it |
| 2 | `GET /v3/native-apps/{app_slug}/app/assets/*` | serving route: the Portal loads it, and it cannot serve a published package's files |
| 3 | `GET /v3/files/{fileId}/download/parent-folder/{parentFolderId}` | file storage; documented with the files reference |
| 4 | `GET /v3/files/{id}` | file storage; documented with the files reference |
| 5 | `POST /v3/files/save/parent-folder/{parentFolderId}` | file storage; documented with the files reference |
| 6 | `GET /v3/files/folders/{folderId}/contents` | file storage; documented with the files reference |
| 10 | `GET /v3/check-permission/user` | older check; §10.15 covers it |
| 11 | `GET /v3/views/{viewName}` | view grids use data-view execute |
| 12 | `POST /v3/files/write-base64` | script-runner token only |
| 13 | `POST /v3/files/read-base64` | script-runner token only |
| 14 | `GET /v3/me/claims` | outside the native app runtime scope |
| 15 | `POST /v3/me/acl/check-access` | outside the native app runtime scope |
| 16 | `POST /v3/process-engine/{domain}/resolve/{recordId}` | outside the native app runtime scope |
