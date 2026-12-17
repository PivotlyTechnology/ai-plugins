# Endpoints

## Scope

Every call a generated app may make, and the scaffold helper that makes it (P6). Headers, envelopes, errors and the bridge are in `runtime-contract.md`.

## Endpoint and helper index

Each row's `Method & path` is from the §10 intro table, its `Permission` from that section's **Permission** line and its `Sync / async` from the §10 intro table, each cited by the row's § (§10.<n>; rows 10.6 and 10.7 are the user-group reads, D-241); the last three rows are the §13 rows 15, 16 and 17, documented with their own references (§13, P6). Every endpoint also needs the Bearer token and a Pivotly user record (§3.1). Helpers live under `src/pivotly/api/` unless another path is given.

| § | Method & path | Permission | Sync / async | Helper (module: export) |
|---|---|---|---|---|
| 10.1 | `POST /v3/prompts/{slug}/invoke` | `prompt.execute`; §3.3 | queued; waits by default | `prompts.js`: `invokePrompt` |
| 10.2 | `GET /v3/prompts/runs/{jobId}` | `prompt.execute` | sync | `prompts.js`: `getPromptRun`, `followPromptRun` |
| 10.3 | `POST /v3/core-data-write` | data access | sync, or queued per `latency` | `records.js`: `coreDataWrite`; `src/pivotly/hooks.js`: `useRecordWrite` |
| 10.4 | `POST /v3/core-data-read` | data access | sync | `records.js`: `coreDataRead`; `src/pivotly/hooks.js`: `useDomainList` |
| 10.5 | `GET /v3/transactions/{id}` | `transaction.view` | sync | `transactions.js`: `getTransaction`, `followTransaction` |
| 10.6 | `GET /v3/iam/groups` | `group.list` | sync | `roles.js`: `listUserGroupMembers` (only when the design gate chose reading a user group's members in the app, D-241) |
| 10.7 | `GET /v3/iam/groups/{groupId}/users` | `user_group.list` | sync | `roles.js`: `listUserGroupMembers` (as above) |
| 10.8 | `GET /v3/variables/{slug}` | `variable.view` | sync | `variables.js`: `getVariable` (an `env` variable the app reads, P17, D-116), `getRunAsId` (the id of a run's service account, D-348) |
| 10.9 | `GET /v3/files/{fileId}/download/parent-folder/{parentFolderId}` | `folder.download` and folder `read` | sync | `reports.js`: `downloadReportFile` (a report run's PDF only, F30) |
| 10.10 | `POST /v3/attachments/{coreRecordId}/{domain}/save` | `attachment.create` | sync | `attachments.js`: `uploadAttachment`, `uploadAttachmentBase64` |
| 10.11 | `GET /v3/attachments/{domain}/{coreRecordId}` | `attachment.view` | sync | `attachments.js`: `listAttachments` |
| 10.12 | `GET /v3/attachments/{attachmentId}/download` | `attachment.download` | sync | `attachments.js`: `downloadAttachment` (and `saveBlob`) |
| 10.13 | `DELETE /v3/attachments/file/{file_id}/domain/{domain}/core-record/{core_record_id}` | `attachment.delete` | sync | `attachments.js`: `removeAttachment` (and `replaceAttachment`, D-129) |
| 10.14 | `POST /v3/python-jobs/run/{script_slug}` | §3.3 | queued; waits per `mode` | `scripts.js`: `runScript`, `scriptOutput` (what a finished script printed, D-356) |
| 10.15 | `GET /v3/python-jobs/{job_id}` | `script_job.view` | sync | `scripts.js`: `getScriptJob`, `followScriptJob` |
| 10.16 | `GET /v3/python-jobs/{job_id}/wait` | `script_job.view` | waits for the job | `scripts.js`: `waitScriptJob` |
| 10.17 | `POST /v3/workflows/{slug}/run` | §3.3 | queued; waits by default | `workflows.js`: `runWorkflow` |
| 10.18 | `GET /v3/workflows/{slug}/executions/{id}` | `workflow_execution.view` | sync | `workflows.js`: `getWorkflowExecution`, `followWorkflowExecution` |
| 10.19 | `GET /v3/me` | none | sync | `me.js`: `getMe`; `src/pivotly/useMe.js`: `useMe` |
| 10.20 | `GET /v3/me/permissions/{code}` | none | sync | `permissions.js`: `checkMyPermission` (returns `true` or `false`) |
| 10.21 | `POST /v3/reports/{slug}/execute` | `report.execute`; §3.3 | queued unless `wait=true` | `reports.js`: `runReport` (`wait=true`), `startReport` |
| 10.22 | `GET /v3/reports/{slug}/executions/{executionId}/status` | `report.execute` | sync | `reports.js`: `followReportRun` |
| 10.23 | `GET /v3/process-engine/{domain}/resolve/{recordId}` | `view` on the process | sync | `processEngine.js`: `resolveProcessSpec` |
| 10.24 | `POST /v3/process-engine/{domain}/action/{recordId}` | `view` and `execute` on the process, and the action's claims | sync; tasks queued | `processEngine.js`: `runProcessAction` |
| 10.25 | `POST /v3/data-views/{slug}/execute` | data access on the view (no permission code) | sync | `views.js`: `executeView`; `src/pivotly/hooks.js`: `useView` |
| 10.26 | `GET /v3/picklists/{slug}/values` | `picklist.view` | sync | `picklists.js`: `getPicklistValues` (through `usePicklist`, only in an app that kept the published-values read, D-304) |
| §13 row 15 | `POST /v3/process-engine/picklist/resolve` | `picklist.resolve` (`picklist.md` §3) | documented with the picklist reference | `picklists.js`: `resolvePicklist` (through `src/pivotly/options.js` and `src/pivotly/lazyOptions.js`; page and layout code never call it directly, F36) |
| §13 row 16 | `GET /v3/native-apps/{app_slug}/resolve` | documented with the app reference | documented with the app reference | `resolve.js`: `resolveApp` (the shell, `PivotlyProvider.jsx`) |
| §13 row 17 | `GET /v3/native-apps/{app_slug}/pages/{page_slug}/resolve` | documented with the app-page reference | documented with the app-page reference | `resolve.js`: `resolvePage`, `pageActions` |

Helper rules:

1. One module per capability under `src/pivotly/api/` (records, transactions, attachments, scripts, workflows, prompts, processEngine, permissions, views, picklists, reports, resolve, me, variables, roles); each helper is a standalone named export over the bridge, with no load-time side effects (`"sideEffects": false`, so only the imported helpers ship) (P6).
2. `downloadAttachment(fileId)` takes the list row's `fileId`, not its `id`: the attachment link id answers 404 `Attachment not found` (§10.12). `removeAttachment` takes the list row's `fileId` and `domain` exactly: another domain answers 200 and removes nothing (§10.13). `replaceAttachment` removes first, then uploads (D-129).
3. A data view returns every row when no `limit` is sent, up to the deployment's whole-view limit (default 100,000 rows; a larger result is refused with `DATA_VIEW_TOO_MANY_ROWS`), and pages with `limit` 1–1000 (§10.25, §5); `executeView` and `useView` send `limit` only when the page code passes it, and `offset` and `count_mode` only together with it; without `limit` both are dropped and the whole view is read (§10.25: `offset requires limit`, `count_mode requires limit`) (P6, D-118, D-119). They send `filters` only when the page code passes them, for a view-backed view only: a function-backed one answers 400 `DATA_VIEW_FILTERS_NOT_SUPPORTED` (§10.25, D-281).
4. The run helpers (`invokePrompt`, `runScript`, `runWorkflow`) send no `run_as_id`, unless page code passes `runScript` or `runWorkflow` a `runAsVariable` (F7, D-348; `data-layer.md`, "Scripts and workflows a page starts"), so any other run a page starts runs as the person using the app once its script's or workflow's publication names no default Run As account (§10.1, §10.14, §10.17; P6, F7, F40, D-119). `runWorkflow(slug, data, options)` sends `data`'s keys as the run's trigger data and refuses `_meta`, `max_steps` and `run_as_id` in it (§10.17, D-282); page code written for the earlier `runWorkflow(slug, options)` moves its options to the third argument when an amend's step-0 refresh brings this helper (F19); a `data` made only of option names is refused with a config error, so such a call fails loudly.
5. `/me` is called only by the running app: for the default layout's user name, and otherwise only when the design shows or uses the signed-in user; identity never comes from decoding the token (P8). `listUserGroupMembers(code)` (`api/roles.js`) is used only when the design gate chose reading a user group's members in the app (`selection-and-gaps.md`, "People pickers and team directories"): it finds the one user group with that code (§10.6) and reads every page of its members sorted on `id` (§10.7), keeping those valid now, one row per user, with no `X-Tenant-Id`; each code is declared as a page read `{ "kind": "user_group", "code" }` in `surface.json` (D-130, D-241).
6. Picklist resolve, app resolve and app-page resolve are documented with the picklist, app and app-page references (§13 rows 15, 16 and 17, in that order); the scaffold keeps their helpers (P6). Page and layout code never call `resolvePicklist` directly: `verify` fails it (F36).
7. A start call is not idempotent (the §10 intro table's "Idempotent" column and each section's *Idempotency.* line, for example §10.21 "None: each call is a new run."): never repeat one to retry; read its job or run instead (P6).

## Async starts

A start returns at once or after a wait; an unfinished one is followed with a `follow…` helper over `pollUntil` (`api/poll.js`), which reads the run until its `status` is `complete`, its outcome then in `result` (the §10 intro table's "Sync / async" column, §7, P6). Start calls run from an event handler or `useMutation`, never inside `useQuery` (F20).

| Helper | Waits by default (max) | An unfinished start returns | Follow with |
|---|---|---|---|
| `invokePrompt` | 45 s (55 s) | the raw 202 reply `{status: 'processing', job_id}` | `followPromptRun(job_id)` |
| `runScript` | `queue` about 30 s, `immediate` about 30 s more, `queue_nowait` none | `{completed: false, jobId}`; `skipped: true` means no job was created | `followScriptJob(jobId)`; read either result with `scriptOutput(job)` (D-356) |
| `runWorkflow` | 60 s (180 s) | the envelope's `data`, with `status` `running` and `execution_id` | `followWorkflowExecution(slug, execution_id)` |
| `coreDataWrite` | none for a latency other than `synchronous` | 202 with the id in `meta.tx_id` | `followTransaction(tx_id)` |
| `runReport` / `startReport` | `runReport` waits for the run (`wait=true`); `startReport` does not | `startReport`: `{executionId, statusUrl}` (202) | `followReportRun(slug, executionId)`: finished when `status` is `complete`, `failed` or `cancelled`; a failed run is returned with `error`, not thrown (§10.22) |

**Prompts.** A finished `invokePrompt` (HTTP 200) is the run result object `{status: 'complete', jobId, output, usage, validation}`: it has no `result`; read `output` (§10.1). A failed run throws 400, 422 or 502 with that object (`status` `error`) as `body`, or a 502 with `{status: 'error', job_id, message}` (§10.1). A finished `followPromptRun` is `{status: 'complete', result, job_id, response}`: the output is `response.output`, and `response` is `null` when the run ended without one (§10.2).

**Workflows.** `runWorkflow` answers HTTP 200 in every success case and returns the envelope's `data` in one of four shapes (§10.17):

| Shape | `data` | Follow? |
|---|---|---|
| Unfinished | `{execution_id, status: 'running'}` | yes, the only one to follow |
| Finished | `{execution_id, status: 'complete', result, message}`; a failed run is not thrown, only `result` (anything but `success`) shows it | no |
| Finished with result `success` and a response set by the workflow (the response object the workflow saved, its shape the workflow's, §10.17) | that response object as set, with no `execution_id`; its `statusCode`, else 200, becomes the envelope `status` while `error` stays false | no |
| Schedule-only, armed and not run | `{workflow_slug, scheduled: true, published_version, schedule_sync}`, with no execution; never expected, since a page never runs a schedule-only workflow (F7, D-121): no run started | no |

**Writes.** A `staged` write is never processed and a `seeded` one is recorded complete with result `error` without running: never follow either (§10.3). (`followTransaction` returns a `staged` transaction as it is.)

**Reports.** `startReport` throws a `PivotlyError` of kind `not-recorded` when `executionId` is `""`: that run cannot be polled (§10.21). `runReport` returns the run's data: `htmlContent` for an `html` output, `downloadUrl` for `pdf` (§10.21, F30). The run and its status reads carry the baked tenant when there is one: see `baked-values.md`, "The tenant" (F30).

**Polling.** `pollUntil` reads every 1,500 ms for up to 120,000 ms (`intervalMs`, `timeoutMs`); on timeout it throws an error with `timedOut: true` and the last read in `last`, and the run goes on on the server. Never repeat a start: none has an idempotency key (the §10 intro table's "Idempotent" column and each section's *Idempotency.* line, P6).

## Must not call

An app calls no §13 endpoint except rows 15, 16 and 17 (P7). This is the only list of them (§13, P7):

| §13 row | Endpoint | Reason |
|---|---|---|
| 1 | `GET /v3/native-apps/mine` | the Portal's app list |
| 2 | `GET /v3/native-apps/{app_slug}/app` | a serving route: the Portal loads it |
| 3 | `GET /v3/native-apps/{app_slug}/app/assets/*` | a serving route: the Portal loads it |
| 4 | `GET /v3/iam/groups/{id}` | another user-group route; §10.6 and §10.7 already return what an app needs |
| 5 | `GET /v3/iam/groups/{groupId}/roles` | another user-group route; §10.6 and §10.7 already return what an app needs |
| 6 | `GET /v3/iam/groups/{groupId}/roles/{id}` | another user-group route; §10.6 and §10.7 already return what an app needs |
| 7 | `GET /v3/iam/groups/{groupId}/users/{id}` | another user-group route; §10.6 and §10.7 already return what an app needs |
| 8 | `GET /v3/iam/roles` | a role read; a people picker reads a user group's members instead (§10.6, §10.7, F7, D-241) |
| 9 | `GET /v3/iam/roles/except-admin` | the role list for role pickers; owned by the roles and permissions reference |
| 10 | `GET /v3/iam/user-roles/role/{roleId}/users` | a role read; a people picker reads a user group's members instead (§10.6, §10.7, F7, D-241) |
| 11 | `GET /v3/iam/user-roles/user/{userId}/roles` | one user's role assignments; owned by the roles and permissions reference |
| 12 | `GET /v3/files/{id}` | a `files` route, documented with the files reference |
| 13 | `POST /v3/files/save/parent-folder/{parentFolderId}` | a `files` route, documented with the files reference |
| 14 | `GET /v3/files/folders/{folderId}/contents` | a `files` route, documented with the files reference (a report file's download is §10.9) |
| 18 | `GET /v3/check-permission/user` | older permission check; §10.20 covers it |
| 19 | `GET /v3/views/{viewName}` | generic view read; view grids use data-view execute (§10.25) |
| 20 | `GET /v3/views/{viewName}/{id}` | generic view read; view grids use data-view execute (§10.25) |
| 21 | `POST /v3/domain/{domain}` | a separate record route; an app writes with §10.3 |
| 22 | `GET /v3/domain/{domain}/{id}` | a separate record route; an app reads with §10.4 |
| 23 | `POST /v3/core-data-egress` | a separate record route; an app reads with §10.4 |
| 24 | `GET /v3/transactions` | transaction list, an administration read |
| 25 | `GET /v3/transactions-archive` | archived-transaction list, an administration read |
| 26 | `GET /v3/transactions-archive/{id}` | archived-transaction read, an administration read |
| 27 | `GET /v3/jobs` | the job list; an app follows its own runs through §10.2, §10.15 and §10.18 |
| 28 | `GET /v3/jobs/item/{itemId}` | a job read; an app follows its own runs through §10.2, §10.15 and §10.18 |
| 29 | `GET /v3/jobs/{id}` | a job read; an app follows its own runs through §10.2, §10.15 and §10.18 |
| 30 | `GET /v3/files/{fileId}/download` | the download by file id alone; §10.9 downloads the same content |
| 31 | `POST /v3/files/write-base64` | base64 write, outside the native-app runtime surface |
| 32 | `POST /v3/files/read-base64` | base64 read, outside the native-app runtime surface |
| 33 | `POST /v3/python-jobs` | creates a script job directly; outside the native-app runtime scope |
| 34 | `DELETE /v3/python-jobs/{job_id}` | manages script runs; outside the native-app runtime scope |
| 35 | `POST /v3/python-jobs/{job_id}/terminate` | manages script runs; outside the native-app runtime scope |
| 36 | `GET /v3/python-jobs` | manages script runs; outside the native-app runtime scope |
| 37 | `GET /v3/python-jobs/scripts/{script_slug}/status` | manages script runs; outside the native-app runtime scope |
| 38 | `GET /v3/workflows/{slug}/executions` | manages workflow runs; outside the native-app runtime scope |
| 39 | `POST /v3/workflows/{slug}/executions/{id}/retry` | manages workflow runs; outside the native-app runtime scope |
| 40 | `POST /v3/workflows/{slug}/executions/{id}/cancel` | manages workflow runs; outside the native-app runtime scope |
| 41 | `GET /v3/workflows/{id}/executions/stream` | manages workflow runs; outside the native-app runtime scope |
| 42 | `GET /v3/me/claims` | the caller's claims; outside the native-app runtime scope (check one with §10.20) |
| 43 | `GET /v3/me/data-groups` | the caller's data groups; outside the native-app runtime scope |
| 44 | `POST /v3/me/acl/check-access` | object-level access check; outside the native-app runtime scope |
| 45 | `POST /v3/reports/{slug}/preview` | an authoring preview |
| 46 | `GET /v3/reports/{slug}/interactive-to-pdf` | the rendering service's own route |
| 47 | `GET /v3/reports/{slug}/interactive` | the interactive page; only §10.21 and §10.22 are called |
| 48 | `POST /v3/reports/{slug}/preview/interactive` | an authoring preview |
| 49 | `POST /v3/reports/{slug}/preview/dataset` | an authoring preview |
| 50 | `POST /v3/reports/{slug}/export-html-to-pdf` | `export-html-to-pdf`; only §10.21 and §10.22 are called |
| 51 | `POST /v3/reports/{slug}/preview/html-report` | an authoring preview |
| 52 | `GET /v3/reports/{slug}/executions/{executionId}/result` | the result read; only §10.21 and §10.22 are called |
| 53 | `DELETE /v3/reports/{slug}/executions/{executionId}` | the run delete; only §10.21 and §10.22 are called |
| 54 | `POST /v3/process-engine/{domain}/save/{recordId}` | other process-engine route; outside the native-app runtime scope |
| 55 | `GET /v3/process-engine/{domain}/validate/{recordId}` | other process-engine route; outside the native-app runtime scope |
| 56 | `GET /v3/process-engine/{domain}/render/{recordId}` | other process-engine route; outside the native-app runtime scope |
| 57 | `POST /v3/process-engine/{domain}/resolve/{recordId}` | other process-engine route; outside the native-app runtime scope (the app's resolve is §10.23) |
| 58 | `POST /v3/process-engine/{domain}/resolve` | other process-engine route; outside the native-app runtime scope |
| 59 | `GET /v3/process-engine/{domain}/resolve-log/{recordId}` | other process-engine route; outside the native-app runtime scope |
