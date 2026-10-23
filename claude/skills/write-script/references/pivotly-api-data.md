`PivotlyAPI` methods for domain data, views and data views, reports, transactions, and files and attachments (§6.3, §6.6, §6.7, §6.8); read it when a script reads or writes Portal data or files. Every example assumes `api` was built as in `pivotly-api-auth.md`; "standard" errors are defined there.

# PivotlyAPI: data

⚠️ marks calls that write; list them for the confirmation (SKILL.md rule 1). ⚠️⚠️ is permanent.

## Domain data

These call the core-data routes. There is no object-type permission check at the route: the platform's data-access rules for the calling user and the `system` decide what is read or written (not documented here). Response `data` shapes are not documented: print them in a test run before relying on a key.

### `domain_read`

`domain_read(domain, system, tenant_id=None, filters=None, select_cols=None, sort_col=None, sort_dir="asc", limit=25, offset=0, record_status=1, **kwargs) -> dict` → `POST /api/v3/core-data-read`, body `{"parameters": {...}}`.

| Arg | Type | Default | Notes |
| --- | --- | --- | --- |
| `domain`, `system` | str | required | `system` is the system whose access rules apply. |
| `tenant_id` | str | — | Sent only when truthy. |
| `filters` | dict | `{}` | |
| `select_cols` | list | `[]` | |
| `sort_col` | str | — | Sent only when truthy. |
| `sort_dir` | str | `"asc"` | |
| `limit`, `offset` | int | `25`, `0` | |
| `record_status` | int | `1` | |
| keyword `expands` | list | `[]` | |
| keyword `max_expand_items`, `max_depth` | int | `0`, `1` | |
| keyword `count_mode`, `read_from` | str | `"auto"`, `"current"` | |
| keyword `include_deleted_records` | bool | `False` | |
| keyword `hard_cap` | int | `10000` | |
| keyword `force_meta`, `require_order` | bool | `True`, `False` | |
| any other keyword | any | — | Added to `parameters` when not `None`. |

```python
rows = api.domain_read("customers", "crm", filters={"country": "DE"}, limit=100)["data"]
```

### ⚠️ `data_write`

`data_write(domain, system, operation, latency, source_record_ref, data, **kwargs) -> dict` → `POST /api/v3/core-data-write`, body `{"parameters": {"domain", "system", "operation", "latency", "source_record_ref", ...kwargs}, "data": data}`; `None` keywords are dropped. Returns 201 for `synchronous`, 202 otherwise.

| Arg | Type | Notes |
| --- | --- | --- |
| `domain`, `system` | str | Non-empty (`Domain is required`, `System is required`). |
| `operation` | str | `insert`, `update`, `delete`, `upsert`, `link`, `undelete` or `purge` (`purge` is ⚠️⚠️). |
| `latency` | str | `synchronous`, `asynchronous`, `batch`, `staged` or `seeded`. |
| `source_record_ref` | str | Always sent. Pass a **string**: `None` is sent as `null` and refused (400). |
| `data` | dict | The record's fields. |
| keywords `tenant_id`, `app_slug`, `version_token`, `source_change_ref` | str | |
| keywords `core_record_id`, `parent_tx_id`, `bundle_id`, `group_id` | str (uuid) | |
| keyword `bundle_seq` | int | |
| keywords `hard_delete`, `require_fww_lock`, `force_fww_override`, `force_source_change`, `direct_write`, `enforce_not_null`, `enforce_unique`, `suppress_events`, `return_record` | bool | `hard_delete` is ⚠️⚠️. |

The meaning of each `latency` and of the boolean keywords is not described in this skill; use only what the user asks for. Retries can resend a write: prefer `upsert` with a stable `source_record_ref`.

```python
api.data_write("customers", "crm", "upsert", "synchronous", "CRM-1001", {"name": "Acme"})
```

### ⚠️ `insert`, `update`, `delete`, `upsert`

`insert(domain, system, latency, source_record_ref, data, **kwargs) -> dict`, and the same signature for `update`, `delete`, `upsert`: `data_write` with `operation` set to the method name.

```python
api.insert("customers", "crm", "synchronous", "CRM-1002", {"name": "Globex"})
```

### ⚠️⚠️ `core_hard_delete`

`core_hard_delete(domain, system, latency, source_record_ref, **kwargs) -> dict`: `data_write` with `operation="purge"` and `data={}`. Permanent; the domain must allow hard delete. Keywords as `data_write` (for example `core_record_id`). Always call it out separately in the confirmation.

```python
api.core_hard_delete("customers", "crm", "synchronous", "CRM-1002")
```

## Views, data views and reports

| Method | Request | Permission | Notes |
| --- | --- | --- | --- |
| `view_query(view_name: str) -> dict` | `GET /api/v3/views/{view_name}` | authentication only | |
| `data_view_execute(slug: str, parameters: dict \| None = None) -> dict` | `POST /api/v3/data-views/{slug}/execute`, body `{"parameters": parameters or {}}` | `` `data_view` / `run` `` | `slug` is a published data view; `parameters` any JSON object. |
| ⚠️ `report_execute(slug, parameters=None, data=None, wait=False, timeout=None) -> dict` | `POST /api/v3/reports/{slug}/execute`, body `{"parameters"?, "data"?}` (each only when not `None`); query `wait=true` when `wait=True` | `` `report` / `run` `` | Without `wait`: runs asynchronously, answers 202 with an execution id and a status URL. With `wait=True`: the rendered output comes back inline. `timeout` overrides the client timeout for this call; raise it for `wait=True`, within the run's time limit. |
| `report_execution_status(slug: str, execution_id: str) -> dict` | `GET /api/v3/reports/{slug}/executions/{execution_id}/status` | `` `report` / `run` `` | `execution_id` from the 202 answer. |
| `download_file(url: str) -> bytes` | `GET <url>` with the client's `Authorization` header | the target route's | Returns raw `bytes`, not an envelope. Pass only Portal API URLs the platform returned (for example `downloadUrl` from `report_execution_status`): the request carries the client's bearer token. Raises `ValueError("url must be a non-empty string")` or `requests.exceptions.HTTPError("Failed to download file: <detail>")`. |

**Not working in a user script:**

- `report_execution_result(slug, execution_id)`: always 410 `Execution result retrieval is deprecated. Use POST /:slug/execute?wait=true to receive the result inline.` Use `report_execute(slug, ..., wait=True)`.
- `report_execution_cancel(slug, execution_id)`: always 410 `Cancellation via DELETE is deprecated. Close the HTTP connection on the sync /execute?wait=true call to abort.` Use `report_execute(..., wait=True, timeout=<seconds>)`; the client timeout ends the wait.

```python
result = api.data_view_execute("open-orders", {"region": "emea"})["data"]
out = api.report_execute("monthly-summary", parameters={"month": "2026-09"}, wait=True, timeout=25)
```

## Transactions

| Method | Request | Permission |
| --- | --- | --- |
| `transactions_list(filters: dict \| None = None) -> dict` | `GET /api/v3/transactions/` | `` `transaction` / `list` `` |
| `transaction_get(id: str) -> dict` | `GET /api/v3/transactions/{id}` | `` `transaction` / `view` `` |
| `transactions_archive_list(filters: dict \| None = None) -> dict` | `GET /api/v3/transactions-archive/` | `` `transaction-archive` / `list` `` |
| `transaction_archive_get(id: str) -> dict` | `GET /api/v3/transactions-archive/{id}` | `` `transaction-archive` / `view` `` |

`filters` takes the list parameters (`pivotly-api-auth.md`). All read-only.

```python
import json
txs = api.transactions_list({"pageSize": 50, "sortModel": json.dumps([{"field": "createdAt", "sort": "desc"}])})["data"]
```

## Files and attachments

### `file_get`

`file_get(file_id: str) -> dict` → `POST /api/v3/files/read-base64`, body `{"file_id": file_id}`. `file_id` must be a uuid. Needs read access to the file's parent folder. `data` is `{"file_id", "logical_name", "mime_type", "size", "content_base64"}`.

Raises `FileTooLargeError("file '<id>' base64 payload exceeds 8388608 bytes")` when `content_base64` is longer than `FILE_READ_MAX_BYTES` (`8388608`, importable from `pivotly`; checked after the download). No SDK method reads a file in parts.

```python
import base64
f = api.file_get(file_id)["data"]
raw = base64.b64decode(f["content_base64"])
```

### ⚠️ `file_save`

`file_save(folder_path, filename, content_base64, content_type, storage_location=None) -> dict` → `POST /api/v3/files/write-base64`. Needs write access to the deepest existing folder of `folder_path`. Request body limit 70 MB.

| Arg | Notes |
| --- | --- |
| `folder_path` | `""` is the root. |
| `filename` | Non-empty. A name already in the folder is **not** overwritten: 409 `File already exist in storage location folder`. Use a unique name per run. |
| `content_base64` | Non-empty valid base64, at most 50 MB decoded. |
| `content_type` | Non-empty MIME type. |
| `storage_location` | Optional slug; backend default `fsl-local`. Must exist and start with `fsl-local` (local storage only). |

400 messages: `content_base64 is not valid base64` · `content_base64 decoded to empty content` · `Decoded content exceeds the 50 MB limit` · `Unknown storage_location: <slug>` · `Only local storage locations are supported by this endpoint`.

```python
import base64
api.file_save("exports/2026", "summary.csv", base64.b64encode(csv_bytes).decode(), "text/csv")
```

### ⚠️ `data_attachment_save`

`data_attachment_save(domain, core_record_id, filename, content_base64, content_type) -> dict` → `POST /api/v3/attachments/{core_record_id}/{domain}/save` (both URL-encoded), body `{"filename", "content_base64", "content_type"}`. Permission `` `attachment` / `create` ``. `domain`: letters, digits and `_` only (`Domain must contain only alphanumeric characters and underscores`); `core_record_id`: a uuid (`Core Record ID must be a valid UUID`).

```python
api.data_attachment_save("customers", record_id, "contract.pdf", pdf_b64, "application/pdf")
```
