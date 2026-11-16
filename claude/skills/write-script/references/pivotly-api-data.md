# PivotlyAPI: domain data, data views, reports, transactions, files

The `PivotlyAPI` methods that read and write domain records, run data views and reports, read transactions, and read and save files and attachments. Read it when a script works with Pivotly data or must keep a file. Every method needs a client built as in `pivotly-api-auth.md`, and its errors follow the conventions there (§6.2, §6.4, §6.8, §6.9).

[writes] marks a method that writes or starts work, and [writes, permanent] one whose effect cannot be undone; list it in the side-effect list before any save, `test_run` or `run`.

## Domain data

### [writes] `data_write`

```python
result = api.data_write(
    domain="customer", system="crm", operation="upsert", latency="synchronous",
    source_record_ref="CRM-1001", data={"name": "Acme", "email": "ops@acme.example.com"},
)
```

**Signature:** `data_write(domain: str, system: str, operation: str, latency: str, source_record_ref: str, data: Dict, **kwargs) -> Dict`. Sends `POST /api/v3/core-data-write` with `{"parameters": {"domain", "system", "operation", "latency", "source_record_ref", ...kwargs}, "data": <data>}`; keyword arguments whose value is `None` are not sent. No route permission: Core checks the identity (open question).

| Arg | Type | Req. | Notes |
|---|---|---|---|
| `domain` | `str` | yes | Domain slug. |
| `system` | `str` | yes | System slug. |
| `operation` | `str` | yes | `insert`, `update`, `delete`, `upsert`, `merge`, `link`, `bundle_header`, `no_op`, `undelete`, `purge`. Only non-empty is checked by the backend. |
| `latency` | `str` | yes | `synchronous`, `asynchronous`, `batch`, `staged`, `seeded`. |
| `source_record_ref` | `str` | yes | Your system's id for the record. |
| `data` | `dict` or `list` | yes | The record's fields. A non-empty list of objects sends a bundle. |
| `**kwargs` | | no | Extra `parameters` keys: `tenant_id`, `app_slug`, `core_record_id` (UUID), `hard_delete`, `version_token`, `require_fww_lock`, `force_fww_override`, `source_change_ref`, `force_source_change`, `parent_tx_id` (UUID), `bundle_id` (UUID), `bundle_seq` (int), `group_id` (UUID), `direct_write`, `enforce_not_null`, `enforce_unique`, `suppress_events`, `return_record`. Others are dropped. |

Returns the envelope with Core's result in `data`: status 201 when `latency` is `synchronous`, else 202. With `operation="delete"` and a `core_record_id`, the backend first soft-deletes the record's attachments (and each attached file no other record uses).

Errors: 400 `Schema validation` with `details` (`Domain is required`, `Batch must contain at least one item`); Core's answers such as 404 `Target record not found for update or delete`, 409 `Record already exists for the unique value`, 409 `First-write-wins lock could not be acquired`.

### [writes] `insert`, `update`, `delete`, `upsert`

```python
api.insert(domain="customer", system="crm", latency="synchronous",
           source_record_ref="CRM-1002", data={"name": "Globex"})
```

`insert(domain: str, system: str, latency: str, source_record_ref: str, data: Dict, **kwargs) -> Dict`; `update`, `delete` and `upsert` take the same arguments. Each calls `data_write` with `operation` set to its name. Prefer `upsert` in scripts that may run twice.

### [writes, permanent] `core_hard_delete` (permanent)

```python
api.core_hard_delete(domain="customer", system="crm", latency="synchronous",
                     source_record_ref="CRM-1002")
```

`core_hard_delete(domain: str, system: str, latency: str, source_record_ref: str, **kwargs) -> Dict` calls `data_write` with `operation="purge"` and `data={}`. Core decides whether the identity may purge. Call it out as irreversible in the side-effect list.

### `domain_read`

```python
result = api.domain_read(domain="customer", system="crm", limit=100, sort_col="name")
rows = result.get("data") or []
total = (result.get("pagination") or {}).get("total_records")
```

**Signature:** `domain_read(domain: str, system: str, tenant_id: Optional[str] = None, filters: Optional[Dict] = None, select_cols: Optional[list] = None, sort_col: Optional[str] = None, sort_dir: str = "asc", limit: int = 25, offset: int = 0, record_status: int = 1, **kwargs) -> Dict`. Sends `POST /api/v3/core-data-read`. No route permission: Core decides what the identity may read.

| Arg | Default | Notes |
|---|---|---|
| `domain`, `system` | | Slugs. Required. |
| `tenant_id` | `None` | Sent only when given. |
| `filters` | `{}` | Passed to Core as is. Its grammar is Core's and not documented here: filter in Python when unsure. |
| `select_cols` | `[]` | Columns to return; empty means all. |
| `sort_col` | backend `id` | Sent only when given. |
| `sort_dir` | `"asc"` | `asc` or `desc`. |
| `limit`, `offset` | `25`, `0` | Not negative. Page with them. |
| `record_status` | `1` | Dropped by the read route. Use `include_deleted_records` or `read_from`. |

Keyword parameters (SDK default → backend accepts): `expands` (`[]` → list of domain slugs or objects), `max_expand_items` (`0` → non-negative int, backend default 8), `max_depth` (`1` → backend default 2), `count_mode` (`"auto"` → `none`, `estimate`, `exact`, `auto`), `read_from` (`"current"` → `current`, `archive`), `include_deleted_records` (`False`), `hard_cap` (`10000`), `force_meta` (`True`), `require_order` (`False`), `app_slug` (not sent). Pass `max_expand_items` whenever you use `expands`. Other keys are dropped.

Returns the envelope: `data` is Core's rows; `pagination` is `{page, page_size, total_records}` when Core returns counts. Errors: 400 for a bad `sort_dir`, negative `limit`/`offset`, a wrong type; Core's answers (for example 403 for a data-access refusal).

Paging loop:

```python
rows, offset, page_size = [], 0, 500
while True:
    batch = api.domain_read(domain="order", system="erp", sort_col="order_no",
                            limit=page_size, offset=offset).get("data") or []
    rows.extend(batch)
    if len(batch) < page_size:
        break
    offset += page_size
```

### [writes] `domain_publish`

```python
result = api.domain_publish("customer")["data"]
print(result["statuses"]["publish"], result["has_warnings"])
```

`domain_publish(slug: str) -> Dict` sends `POST /api/v3/domain-publish/{slug}`. Permission `domain:publish`. Returns `data` `{response, pub_id, slug, statuses: {publish, prune, archive}, step_responses, has_warnings}`. Errors: 403 `Unknown error`; 409 with `details.error_detail` `VERSION_BACKFILL_REQUIRED`; 500 with `VERSION_BACKFILL_FAILED`; other Core answers. It makes a domain live: treat it as a stage change and flag it.

## Data views

### `view_query`

```python
rows = api.view_query("dvw-open-orders").get("data") or []
```

`view_query(view_name: str) -> Dict` sends `GET /api/v3/views/{view_name}` (no parameters; authentication only). `view_name` may hold letters, digits, `_` and `-`. If a data view with this slug is published as a function, the backend calls its latest published function with no arguments; otherwise it reads the database view of that name in the `usdf` schema. Every row, no paging. Errors: 400 `View name must contain only alphanumeric characters, underscores, and dashes`; 404 `View or function '<view_name>' not found`; 500 `Failed to query view`.

### `data_view_execute`

```python
rows = api.data_view_execute(
    "dvw-open-orders",
    parameters={"p_status": "open", "p_since": "2026-01-01"},
)["data"]
```

`data_view_execute(slug: str, parameters: Optional[Dict] = None) -> Dict` sends `POST /api/v3/data-views/{slug}/execute` with `{"parameters": parameters or {}}`. Permission `data_view:execute`. Each parameter name must match `^[a-z][a-z0-9_]*$`; values keep their JSON types. The backend calls the latest `complete` function publication with the parameters as named arguments. Returns status 200, message `Data view executed`, `data` = list of rows keyed by the view's columns.

Errors: 400 `Invalid parameter name: "<name>"`, or a non-object `parameters`; 403 `Unknown error`; 404 `No published function data view found for slug "<slug>". Publish the data view first.`; 500 `Failed to execute data view "<slug>"` (for example a parameter the function does not have), seen as `Max retries exceeded`.

## Reports

### [writes] `report_execute`

```python
rendered = api.report_execute(
    "rpt-sales-summary",
    parameters={"year": 2026, "region": "NA"},
    wait=True,
    timeout=120,
)["data"]
html = rendered.get("htmlContent")
file_url = rendered.get("downloadUrl")
```

**Signature:** `report_execute(slug: str, parameters: Optional[Dict] = None, data: Optional[Dict] = None, wait: bool = False, timeout: Optional[int] = None) -> Dict`. Sends `POST /api/v3/reports/{slug}/execute` (`?wait=true` when `wait`). Permission `report:execute`. Each run is recorded as a job.

| Arg | Default | Notes |
|---|---|---|
| `slug` | | The published report's slug. |
| `parameters` | `None` | Checked against the published parameter list. |
| `data` | `None` | Extra data for the report's data context. |
| `wait` | `False` | `True`: run now and return the output. `False`: start and return at once (202). |
| `timeout` | client's (30 s) | Per-attempt seconds for this call. With `wait=True`, make it longer than the report takes. |

- Supported type/format pairs: `interactive` with `interactive` or `pdf`; `html` with `html` or `pdf`; `dataset` with `csv` or `xlsx`.
- `wait=True` returns status 200, message `Report executed successfully`; `data` has `jobId`, `slug`, `outputFormat`, `sources`, `warnings` (when any), and the output: `resolvedSections` + `resultInBlob: false` (interactive; over `REPORT_MAX_INTERACTIVE_PAYLOAD_MB`, default 25 gzipped: `resultInBlob: true`, `fileKey`, `downloadUrl`), `htmlContent` (html), or `fileKey` + `downloadUrl` (a file). `downloadUrl` is absolute; fetch it with `download_file`.
- `wait=False` returns 202, message `Report execution accepted`, `data` `{"executionId": "<uuid>", "statusUrl": "<path>"}`.
- With `wait=True`, if the connection closes first (a client timeout) the backend cancels the run, and then the SDK retries it. A 500 (data source, render or storage failure) is retried too, so the report can run up to 4 times. Choose `timeout` with room to spare, or use `wait=False` and poll.

Errors: 400 `Unsupported render combination: reportType="<type>" + outputFormat="<format>"`; 400 `Parameter validation failed` with `details` `{"parameterErrors": [...]}`; 403 `Unknown error`; 404 `Report has not been published`; 413 `Request body is too large` (over 55 MB).

### `report_execution_status`

```python
import time

started = api.report_execute("rpt-sales-summary", parameters={"year": 2026})
execution_id = started["data"]["executionId"]
status = {}
for _ in range(15):
    time.sleep(2)
    status = api.report_execution_status("rpt-sales-summary", execution_id)["data"]
    if status["status"] in ("complete", "failed", "cancelled"):
        break
if status.get("status") == "complete" and status.get("downloadUrl"):
    pdf_bytes = api.download_file(status["downloadUrl"])
```

`report_execution_status(slug: str, execution_id: str) -> Dict` sends `GET /api/v3/reports/{slug}/executions/{execution_id}/status`. Permission `report:execute`. `data`: `executionId`, `slug`, `status` (`pending`, `running`, `complete`, `failed`, `cancelled`), `outputFormat`, `createdAt`, `startedAt`, `completedAt`, `sources`, `error` (when failed), `downloadUrl` / `htmlContent` / `resolvedSections` / `resultInBlob` (once complete), `warnings`. Errors: 403 `Unknown error`; 404 `Execution not found`; 500 for a non-UUID `execution_id`. Keep the poll loop inside the job's time limit.

### `download_file`

```python
pdf_bytes = api.download_file(status["downloadUrl"])
```

`download_file(url: str) -> bytes` sends `GET <url>` with the client's token, timeout and retries. `url` is an absolute Pivotly download URL: a report's `downloadUrl`, or `f"{api.api_url}/api/v3/files/{file_id}/download"`. For a report file it needs `folder:download` plus read access to the file's folder. The whole file is held in memory (1 GiB limit).

Errors: `ValueError: url must be a non-empty string`; `requests.exceptions.HTTPError: Failed to download file: <detail>` (for example `404 Client Error: Not Found for url: <url>`, or `Max retries exceeded`; the backend's message is not shown; `.response` is `None`, read the cause). Backend: 404 `File not found`; 403 when the permission or folder access is missing.

### Report methods that never work

| Method | What happens | Use instead |
|---|---|---|
| `report_execution_result` | Always 410 `Execution result retrieval is deprecated. Use POST /:slug/execute?wait=true to receive the result inline.` | `report_execute(..., wait=True)`, or `report_execution_status` once `complete` |
| `report_execution_cancel` | Always 410 `Cancellation via DELETE is deprecated. Close the HTTP connection on the sync /execute?wait=true call to abort.` | Nothing: a script cannot cancel a report run. Keep reports short, or stop polling. |

## Transactions (read only)

### `transactions_list`

```python
import json

result = api.transactions_list(filters={
    "pageSize": 50,
    "filterModel": json.dumps([
        {"field": "domain", "operator": "equals", "value": "customer"},
        {"field": "result", "operator": "equals", "value": "error"},
    ]),
})
for tx in result.get("data") or []:
    print(tx["id"], tx["opTypeReq"], tx["status"], tx["result"])
```

`transactions_list(filters: Optional[Dict] = None) -> Dict`, `GET /api/v3/transactions/`. Permission `transaction:list`. `filters`: `page`, `pageSize`, `sortModel`, `filterModel`; other keys dropped. Newest first by default; `pagination` may also carry `count_mode`.

- Row keys: `id`, `tenantId`, `transactionTargetType`, `opTypeReq`, `opTypePerf`, `latency`, `domain`, `system`, `coreRecordId`, `jobSlug`, `jobId`, `createdBy`, `createdAt`, `modifiedAt`, `status`, `result`, `skipped`, `versionChanged`, `attemptCount`, `maxAttempts`, `bundleId`, `bundleSeq`, `groupId`, `parentTxId`, `input`, `response`, `changedCols`, `changes`, `log`.
- `status`: `not_set`, `staged`, `preprocessing`, `pending`, `processing`, `complete`. `result`: `not_set`, `success`, `warning`, `error`, `skipped`, `cleared`, `canceled`.
- Here and in `transaction_get`, `opTypePerf` holds the requested operation (same as `opTypeReq`); archive rows hold the performed one.
- Strict filters: an unknown field gives 400 `Unknown filter field "<field>"`; `%`, `_`, `\` match literally in `contains` / `startsWith` / `endsWith`; numbers and booleans there match as text.
- The database picks the tenants the caller sees and can refuse the call (400); the SDK sends no tenant headers.

Errors: 400 bad `page`/`pageSize`, unknown field, or a database refusal; 403 `Unknown error`; 500 `Failed to fetch transactions`.

### `transaction_get`, `transactions_archive_list`, `transaction_archive_get`

| Method | Route | Permission | Notes |
|---|---|---|---|
| `transaction_get(id: str)` | `GET /api/v3/transactions/{id}` | `transaction:view` | One row with the keys above. 400 non-UUID; 404 `Transaction not found`; 500 `Failed to fetch transaction`. |
| `transactions_archive_list(filters: Optional[Dict] = None)` | `GET /api/v3/transactions-archive/` | `transaction_archive:list` | Rows without `input`, `response`, `changes`, `log`; `opTypePerf` is the performed operation; unknown filter fields are skipped. 500 `Failed to fetch transactions archive`. |
| `transaction_archive_get(id: str)` | `GET /api/v3/transactions-archive/{id}` | `transaction_archive:view` | 404 `Transaction archive not found`; 500 `Failed to fetch transaction archive`. |

## Files and attachments

### `file_get`

```python
import base64

found = api.file_get("6f1e2d3c-4b5a-4f6e-8d7c-9b0a1f2e3d4c")["data"]
text = base64.b64decode(found["content_base64"]).decode("utf-8")
```

`file_get(file_id: str) -> Dict` sends `POST /api/v3/files/read-base64` with `{"file_id": file_id}`. Permission `folder:download` plus read access to the file's folder (root: the permission only). `data`: `{"file_id", "logical_name", "mime_type", "size", "content_base64"}`.

Errors: `FileTooLargeError: file '<file_id>' base64 payload exceeds 8388608 bytes` when `content_base64` is longer than `FILE_READ_MAX_BYTES` (8 MiB of base64, about 6 MiB of file; checked after the whole answer arrived). Import both from `pivotly`. Then download instead: `api.download_file(f"{api.api_url}/api/v3/files/{file_id}/download")` (same permission). Backend: 400 non-UUID; 403 `You do not have access to this folder`; 404 `File not found`; 500 `Storage path not found in file record`.

### [writes] `file_save` — how a script keeps a file

```python
import base64
import csv
import io

buf = io.StringIO()
writer = csv.writer(buf)
writer.writerow(["region", "total"])
writer.writerow(["NA", 1200])
saved = api.file_save(
    folder_path="Reports/2026",
    filename="sales-na.csv",
    content_base64=base64.b64encode(buf.getvalue().encode("utf-8")).decode("ascii"),
    content_type="text/csv",
)["data"]
print(saved["file_id"], saved["folder_path"])
```

**Signature:** `file_save(folder_path: str, filename: str, content_base64: str, content_type: str, storage_location: Optional[str] = None) -> Dict`. Sends `POST /api/v3/files/write-base64`. Permission `folder:create`, plus write access to the deepest existing folder of `folder_path` (root: the permission only).

| Arg | Req. | Notes |
|---|---|---|
| `folder_path` | yes | Folder names separated by `/`, trimmed; empty names skipped; `""` is the root. Missing folders are created. |
| `filename` | yes | At least 1 character. |
| `content_base64` | yes | Standard base64 (`+`, `/`, `=` padding; whitespace ignored). URL-safe base64 is refused. At most 50 MB decoded. |
| `content_type` | yes | The MIME type stored with the file. |
| `storage_location` | no | Default `fsl-local`. Must exist and start with `fsl-local`. |

Returns message `File saved successfully`, `data` `{"file_id", "logical_name", "mime_type", "size", "folder_id", "folder_path", "storage_location"}` (`folder_id` is `None` at the root).

Errors: 400 `content_base64 is not valid base64`, `Decoded content exceeds the 50 MB limit`, `content_base64 decoded to empty content`, `Unknown storage_location: <slug>`, `Only local storage locations are supported by this endpoint`, or an empty `filename`/`content_base64`; 403 `You do not have access to this folder`; **409 `File already exist in storage location folder`** when the name is taken — also possible on the SDK's own retry after a timeout, when the first attempt saved the file; 413 `Request body is too large` (over 70 MB). Put a date or run id in `filename` for scripts that run more than once, or catch the 409.

Common MIME types: `text/csv`, `application/json`, `text/plain`, `application/pdf`, `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` (`.xlsx`).

### [writes] `data_attachment_save`

```python
import base64

note = "Customer approved the quote on 2026-11-12."
saved = api.data_attachment_save(
    domain="customer",
    core_record_id="2a3b4c5d-6e7f-4a8b-9c0d-1e2f3a4b5c6d",
    filename="approval-note.txt",
    content_base64=base64.b64encode(note.encode("utf-8")).decode("ascii"),
    content_type="text/plain",
)["data"]
print(saved["fileId"])
```

`data_attachment_save(domain: str, core_record_id: str, filename: str, content_base64: str, content_type: str) -> Dict` sends `POST /api/v3/attachments/{core_record_id}/{domain}/save`. Permission `attachment:create`. `domain`: letters, digits and `_` only; `core_record_id`: the record's UUID. The backend stores the file locally, saves a file record and links it, both through Core as the caller. Returns `data` `{"message": "Attachment saved successfully", "fileId", "coreRecordId", "domain"}`. Errors: 403 `Unknown error`; 400 `Core Record ID must be a valid UUID`, `Domain is required`, `Domain must contain only alphanumeric characters and underscores`; Core's refusals.
