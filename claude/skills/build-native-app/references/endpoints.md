# Endpoints a generated app calls

## Scope

Every call a generated app may make and the scaffold helper (`src/pivotly/api/<module>.js`) that makes it. Headers, envelopes, errors and the bridge are in `runtime-contract.md`.

## Endpoint and helper index

`Method & path` and `Sync / async` come from the §10 intro table, `Permission` from each section's **Permission** line (§10.20 has none: its classification says no permission code is needed to ask). "Headers" means the code is decided with `X-App-Slug` and `X-Tenant-Id`.

| § | Method & path | Permission | Sync / async | Helper (module: export) |
|---|---|---|---|---|
| (§10.1) | `POST /v3/prompts/{slug}/invoke` | `prompt.execute` (headers; the Run As account when given), then item access on the prompt for the run's identity, no app | sync 200 waited, or async 202 | `prompts.js`: `invokePrompt` |
| (§10.2) | `GET /v3/prompts/runs/{jobId}` | `prompt.execute` (headers), the only check | sync 200 | `prompts.js`: `getPromptRun`, `followPromptRun` |
| (§10.3) | `POST /v3/core-data-write` | no permission code; data access on the domain for the system, app and tenant named in the body; headers not read | sync 201, or async 202 queued (`seeded`: 202, nothing written) | `records.js`: `coreDataWrite` |
| (§10.4) | `POST /v3/core-data-read` | no permission code; read access on the domain for the body's system, app and tenant; headers not read | sync 200 | `records.js`: `coreDataRead`, `wasSaved` |
| (§10.5) | `GET /v3/transactions/{id}` | `transaction.view` (headers), the only check | sync 200 | `transactions.js`: `getTransaction`, `followTransaction` |
| (§10.6) | `GET /v3/iam/groups` | `group.list` (headers); no item or data access | sync 200 | `roles.js`: `listUserGroupMembers`, only when the design gate chose reading a user group's members in the app |
| (§10.7) | `GET /v3/iam/groups/{groupId}/users` | `user_group.list` (headers); no item or data access | sync 200 | `roles.js`: `listUserGroupMembers`, same condition |
| (§10.8) | `GET /v3/variables/{slug}` | `variable.view` (headers) | sync 200 | `variables.js`: `getVariable`, `getRunAsId` |
| (§10.9) | `GET /v3/files/{fileId}/download/parent-folder/{parentFolderId}` | `folder.download` (headers), then read access on the file's folder (level `read`) | sync 200 stream | `reports.js`: `downloadReportFile` |
| (§10.10) | `POST /v3/attachments/{coreRecordId}/{domain}/save` | `attachment.create` (headers); no item access, no data access check on the record | sync 200 | `attachments.js`: `uploadAttachment`, `uploadAttachmentBase64` |
| (§10.11) | `GET /v3/attachments/{domain}/{coreRecordId}` | `attachment.view` (headers); the list is not narrowed by record access, app or tenant | sync 200 | `attachments.js`: `listAttachments`, `attachmentNames` |
| (§10.12) | `GET /v3/attachments/{attachmentId}/download` | `attachment.download` (headers); no folder or record check | sync 200 stream | `attachments.js`: `downloadAttachment` |
| (§10.13) | `DELETE /v3/attachments/file/{file_id}/domain/{domain}/core-record/{core_record_id}` | `attachment.delete` (headers); no data access check on the record | sync 200 | `attachments.js`: `removeAttachment`, `replaceAttachment` |
| (§10.14) | `POST /v3/python-jobs/run/{script_slug}` | no permission code at the request; item access on the script for the job's identity (`run_as_id`, else the script's default service account, else the caller), no app; `X-App-Slug` not read | sync 200 waited, async 202 or 201 | `scripts.js`: `runScript` |
| (§10.15) | `GET /v3/python-jobs/{job_id}` | `script_job.view` (headers), the only check | sync 200 | `scripts.js`: `getScriptJob`, `followScriptJob` |
| (§10.16) | `GET /v3/python-jobs/{job_id}/wait` | `script_job.view` (headers), the only check | sync 200, held up to `timeout` | `scripts.js`: `waitScriptJob` |
| (§10.17) | `POST /v3/workflows/{slug}/run` | no permission code for an ordinary workflow; item access: the caller views it (headers), then the run's identity views and runs it, no app; a schedule-only workflow needs `workflow.execute` (headers) and is not run | sync, or async (envelope 202), always HTTP 200 | `workflows.js`: `runWorkflow` |
| (§10.18) | `GET /v3/workflows/{slug}/executions/{id}` | `workflow_execution.view` (headers), then item access: the caller views the item named by `slug` | sync 200 | `workflows.js`: `getWorkflowExecution`, `followWorkflowExecution` |
| (§10.19) | `GET /v3/me` | none beyond a valid token for a known user; headers not read | sync 200 | `me.js`: `getMe` |
| (§10.20) | `GET /v3/me/permissions/{code}` | none needed to ask; answers for the headers' context | sync 200 | `permissions.js`: `checkMyPermission` |
| (§10.21) | `POST /v3/reports/{slug}/execute` | `report.execute` (headers; the Run As account when given), then item access on the report for the run's identity, no app | sync 200 waited, or async 202 queued | `reports.js`: `runReport`, `startReport` |
| (§10.22) | `GET /v3/reports/{slug}/executions/{executionId}/status` | `report.execute` (headers), the only check | sync 200 | `reports.js`: `followReportRun` |
| (§10.23) | `GET /v3/process-engine/{domain}/resolve/{recordId}` | no permission code at the request; item access `view` on the published process (headers; `core` or none = no app); each action's `authorized` from its own codes, same context | sync 200 | `processEngine.js`: `resolveProcessSpec` |
| (§10.24) | `POST /v3/process-engine/{domain}/action/{recordId}` | no permission code at the request; item access on the process, `view` then `execute` (headers), then each code the action declares; the record is saved with the `X-Tenant-Id` tenant and no app | sync 200 | `processEngine.js`: `runProcessAction` |
| (§10.25) | `POST /v3/data-views/{slug}/execute` | no permission code; data access on the data view, app from `X-App-Slug` as sent, no tenant, system `core` | sync 200 | `views.js`: `executeView` |
| (§10.26) | `GET /v3/picklists/{slug}/values` | `picklist.view` (headers), then item access: only a restricted picklist the caller may not view is refused | sync 200 | `picklists.js`: `getPicklistValues`, only in an app that kept the published-values read (D-304) |
| (§13 row 15) | `POST /v3/process-engine/picklist/resolve` | the claim `picklist.resolve` (`picklist.md` §3) | documented with the picklist reference | `picklists.js`: `resolvePicklist` |
| (§13 row 16) | `GET /v3/native-apps/{app_slug}/resolve` | documented with the app reference | documented with the app reference | `resolve.js`: `resolveApp` |
| (§13 row 17) | `GET /v3/native-apps/{app_slug}/pages/{page_slug}/resolve` | documented with the app-page reference | documented with the app-page reference | `resolve.js`: `resolvePage` |

### Helper rules

1. Each helper is a standalone named export over the bridge, one module per capability, with no load-time side effects (`"sideEffects": false`), so only imported helpers ship (P6).
2. `downloadAttachment` takes the list row's `fileId`, not its `id`: the attachment link id answers 404 `Attachment not found` (§10.12).
3. `removeAttachment` takes the list row's `fileId` and `domain` exactly: another domain answers 200 and removes nothing (§10.13). `replaceAttachment` removes first, then uploads (D-129).
4. Data views return every row when no `limit` is sent, up to the deployment's whole-view limit (`DATA_VIEW_TOO_MANY_ROWS`), and pages with `limit` 1–1000. The helper sends `limit` only when the page code passes it, and `offset` and `count_mode` only together with it; without `limit` both are dropped and the whole view is read (§10.25: `offset requires limit`, `count_mode requires limit`) (P6, D-118, D-119). It sends `filters` only when the page code passes them: a view-backed view only; a function-backed one answers 400 `DATA_VIEW_FILTERS_NOT_SUPPORTED` (§10.25, D-281).
5. The run helpers (`invokePrompt`, `runScript`, `runWorkflow`) send no `run_as_id` unless `runScript` or `runWorkflow` gets a `runAsVariable` (F7, D-348), so any other run a page starts runs as the person using the app once its script's or workflow's publication names no default Run As account (P6, F7, F40, D-119). With `runAsVariable`, the helper reads the account's id from that Pivotly variable at each run and fails when it can't, never running as the person (`variables.js` `getRunAsId`).
6. `runWorkflow(slug, data, options)` sends `data`'s keys as the run's trigger data and refuses `_meta`, `max_steps` and `run_as_id` in it (§10.17, D-282); a `data` made only of option names is refused as a `config` error.
7. `/me` is called only by the running app: for the default layout's user name and otherwise only when the design shows or uses the signed-in user; identity comes from `/me`, never from decoding the token (P8, §10.19).
8. `listUserGroupMembers(code)` (`api/roles.js`), only when the design gate chose reading a user group's members in the app (F7 "People pickers and team directories", D-130): it finds the one user group with that code (§10.6; `user-groups.md` §10.1) and reads every page of its members sorted on `id` (§10.7; `user-groups.md` §10.13), keeping those valid now, one row per user, with no `X-Tenant-Id`; each code is declared as a page read `{ "kind": "user_group", "code" }` (D-241).
9. A start is never repeated to retry: none has an idempotency key (the §10 intro table's "Idempotent" column, P6); read its job or run instead (see "Async starts" below).

## Async starts

A start returns a run id; the helper or the page then reads the run with `pollUntil` (`api/poll.js`) until it is finished (§10 intro table, §7, P6). A run read by a `follow…` helper is finished when its `status` is `complete`, its outcome then in `result`.

| Helper | Waits by default (max) | An unfinished start returns | Follow with |
|---|---|---|---|
| `invokePrompt` | 45 s (55 s) | the raw 202 reply `{status: 'processing', job_id}` | `followPromptRun(job_id)` |
| `runScript` | `queue` about 30 s, `immediate` about 30 s more, `queue_nowait` none | `{completed: false, jobId}`; `skipped: true` means no job was created | `followScriptJob(jobId)` |
| `runWorkflow` | 60 s (180 s) | the envelope's `data`, with `status` `running` and `execution_id` | `followWorkflowExecution(slug, execution_id)` |
| `coreDataWrite` | none for a latency other than `synchronous` | 202 with the id in `meta.tx_id` | `followTransaction(tx_id)` |
| `runReport` / `startReport` | `runReport` waits for the run (`wait=true`); `startReport` does not | `startReport`: `{executionId, statusUrl}` (202) | `followReportRun(slug, executionId)`: finished when `status` is `complete`, `failed` or `cancelled`; a failed run is returned with `error`, not thrown (§10.22) |

- **Prompts.** A finished `invokePrompt` (HTTP 200) is the run result object `{status: 'complete', jobId, output, usage, validation}`: it has no `result`; read `output` (§10.1). A failed run throws 400, 422 or 502 with that object (`status` `error`) as `body`, or a 502 with `{status: 'error', job_id, message}`. A finished `followPromptRun` is `{status: 'complete', result, job_id, response}`: the output is `response.output`, and `response` is `null` when the run ended without one (§10.2).
- **Workflows.** `runWorkflow` answers HTTP 200 in every success case and returns the envelope's `data` in one of four shapes (§10.17): unfinished, `{execution_id, status: 'running'}`, the only one to follow; finished, `{execution_id, status: 'complete', result, message}`, where a failed run is not thrown and only `result` (anything but `success`) shows it; finished with result `success` and a response set by the workflow (the response object the workflow saved, its shape the workflow's, §10.17), that response object as set, with no `execution_id` (its `statusCode`, else 200, becomes the envelope `status` while `error` stays false); schedule-only, armed and not run, `{workflow_slug, scheduled: true, published_version, schedule_sync}` with no execution, never expected, since a page never runs a schedule-only workflow (F7): no run started.
- **Writes.** A `staged` write is never processed and a `seeded` one is recorded complete with result `error` without running: never follow either (§10.3). `followTransaction` stops on a `staged` one and returns it as it is.
- **Reports.** `startReport` and `followReportRun` throw a `not-recorded` error when `executionId` is `""`: that run cannot be polled (§10.21, F30).
- **Polling.** `pollUntil` reads every 1,500 ms for up to 120,000 ms (`intervalMs`, `timeoutMs`); on timeout it throws an error with `timedOut: true` and the last read in `last`, and the run goes on on the server. Never repeat a start: none has an idempotency key (§10 intro table, P6).

## Must not call

An app calls no §13 endpoint except rows 15, 16 and 17 (P7). This file is the only one that lists them; numbers are the reference's §13 rows.

| §13 row | Endpoint | Reason |
|---|---|---|
| 1 | `GET /v3/native-apps/mine` | the Portal's app list |
| 2 | `GET /v3/native-apps/{app_slug}/app` | a serving route: the Portal loads it (§2.2) |
| 3 | `GET /v3/native-apps/{app_slug}/app/assets/*` | a serving route: the Portal loads it (§2.2) |
| 4 | `GET /v3/iam/groups/{id}` | other user-group route: §10.6 and §10.7 already return what an app needs |
| 5 | `GET /v3/iam/groups/{groupId}/roles` | other user-group route (as row 4) |
| 6 | `GET /v3/iam/groups/{groupId}/roles/{id}` | other user-group route (as row 4) |
| 7 | `GET /v3/iam/groups/{groupId}/users/{id}` | other user-group route (as row 4) |
| 8 | `GET /v3/iam/roles` | role read: a people picker reads a user group's members instead (§10.6, §10.7, F7, D-241) |
| 9 | `GET /v3/iam/roles/except-admin` | the role list for role pickers, owned by the roles and permissions reference |
| 10 | `GET /v3/iam/user-roles/role/{roleId}/users` | role read (as row 8) |
| 11 | `GET /v3/iam/user-roles/user/{userId}/roles` | one user's role assignments, owned by the roles and permissions reference |
| 12 | `GET /v3/files/{id}` | documented with the files reference |
| 13 | `POST /v3/files/save/parent-folder/{parentFolderId}` | documented with the files reference |
| 14 | `GET /v3/files/folders/{folderId}/contents` | documented with the files reference (a report's file downloads through §10.9) |
| 18 | `GET /v3/check-permission/user` | older check: §10.20 covers it |
| 19 | `GET /v3/views/{viewName}` | view grids use data-view execute (§10.25) |
| 20 | `GET /v3/views/{viewName}/{id}` | view grids use data-view execute (§10.25) |
| 21 | `POST /v3/domain/{domain}` | separate record route: an app writes with §10.3 |
| 22 | `GET /v3/domain/{domain}/{id}` | separate record route: an app reads with §10.4 |
| 23 | `POST /v3/core-data-egress` | separate record route: an app reads with §10.4 |
| 24 | `GET /v3/transactions` | transaction list: an app reads one transaction (§10.5) |
| 25 | `GET /v3/transactions-archive` | transaction list |
| 26 | `GET /v3/transactions-archive/{id}` | archived-transaction read |
| 27 | `GET /v3/jobs` | job list: an app follows its own runs through §10.2, §10.15 and §10.18 |
| 28 | `GET /v3/jobs/item/{itemId}` | job read (as row 27) |
| 29 | `GET /v3/jobs/{id}` | job read (as row 27) |
| 30 | `GET /v3/files/{fileId}/download` | the download by file id alone: §10.9 downloads the same content |
| 31 | `POST /v3/files/write-base64` | not part of the native-app runtime |
| 32 | `POST /v3/files/read-base64` | not part of the native-app runtime |
| 33 | `POST /v3/python-jobs` | creating a script job directly: outside the native app runtime scope |
| 34 | `DELETE /v3/python-jobs/{job_id}` | managing script runs: outside the native app runtime scope |
| 35 | `POST /v3/python-jobs/{job_id}/terminate` | managing script runs (as row 34) |
| 36 | `GET /v3/python-jobs` | managing script runs (as row 34) |
| 37 | `GET /v3/python-jobs/scripts/{script_slug}/status` | managing script runs (as row 34) |
| 38 | `GET /v3/workflows/{slug}/executions` | managing workflow runs: outside the native app runtime scope |
| 39 | `POST /v3/workflows/{slug}/executions/{id}/retry` | managing workflow runs (as row 38) |
| 40 | `POST /v3/workflows/{slug}/executions/{id}/cancel` | managing workflow runs (as row 38) |
| 41 | `GET /v3/workflows/{id}/executions/stream` | managing workflow runs (as row 38) |
| 42 | `GET /v3/me/claims` | outside the native app runtime scope |
| 43 | `GET /v3/me/data-groups` | outside the native app runtime scope |
| 44 | `POST /v3/me/acl/check-access` | outside the native app runtime scope |
| 45 | `POST /v3/reports/{slug}/preview` | an authoring preview: only §10.21 and §10.22 are an app's report routes |
| 46 | `GET /v3/reports/{slug}/interactive-to-pdf` | the rendering service's own route |
| 47 | `GET /v3/reports/{slug}/interactive` | the interactive page |
| 48 | `POST /v3/reports/{slug}/preview/interactive` | an authoring preview (as row 45) |
| 49 | `POST /v3/reports/{slug}/preview/dataset` | an authoring preview (as row 45) |
| 50 | `POST /v3/reports/{slug}/export-html-to-pdf` | `export-html-to-pdf`: not an app's report route |
| 51 | `POST /v3/reports/{slug}/preview/html-report` | an authoring preview (as row 45) |
| 52 | `GET /v3/reports/{slug}/executions/{executionId}/result` | the result read: retired, answers 410 |
| 53 | `DELETE /v3/reports/{slug}/executions/{executionId}` | the run delete: retired, answers 410 |
| 54 | `POST /v3/process-engine/{domain}/save/{recordId}` | other process-engine route: outside the native app runtime scope |
| 55 | `GET /v3/process-engine/{domain}/validate/{recordId}` | other process-engine route (as row 54) |
| 56 | `GET /v3/process-engine/{domain}/render/{recordId}` | other process-engine route (as row 54) |
| 57 | `POST /v3/process-engine/{domain}/resolve/{recordId}` | simulator resolve: §10.23 is the runtime resolve |
| 58 | `POST /v3/process-engine/{domain}/resolve` | other process-engine route (as row 54) |
| 59 | `GET /v3/process-engine/{domain}/resolve-log/{recordId}` | other process-engine route (as row 54) |
