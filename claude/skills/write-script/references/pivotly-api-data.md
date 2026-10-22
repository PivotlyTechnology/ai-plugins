# PivotlyAPI: data

`PivotlyAPI` methods for domain data, data views, views, reports, files and attachments, and transactions (§6.3, §6.6–§6.8); read it when a script reads or writes Portal records, runs a report or data view, or moves files. Build `api` as in `pivotly-api-auth.md`. "Standard" errors and the envelope are described there; read results from `["data"]`.

**WRITES** marks a method to list in the confirmation (SKILL.md Rule 3).

## Domain data (§6.3)

These call the core-data routes. There is no object-type permission at the route: the platform's data-access rules for the service-account user and the `system` decide what may be read or written (not documented further).

### `domain_read` — read

```text
domain_read(domain, system, tenant_id=None, filters=None, select_cols=None, sort_col=None,
            sort_dir="asc", limit=25, offset=0, record_status=1, **kwargs) -> dict
```

`POST /api/v3/core-data-read`, body `{"parameters": {...}}`.

| Arg | Type | Default | Notes |
| --- | --- | --- | --- |
| `domain` | str | — | required |
| `system` | str | — | required; the system whose access rules apply |
| `tenant_id` | str | — | sent only when truthy |
| `filters` | dict | `{}` | |
| `select_cols` | list | `[]` | |
| `sort_col` | str | — | sent only when truthy |
| `sort_dir` | str | `"asc"` | |
| `limit` | int | `25` | |
| `offset` | int | `0` | |
| `record_status` | int | `1` | |
| `expands` | list | `[]` | keyword |
| `max_expand_items` | int | `0` | keyword |
| `max_depth` | int | `1` | keyword |
| `count_mode` | str | `"auto"` | keyword |
| `read_from` | str | `"current"` | keyword |
| `include_deleted_records` | bool | `False` | keyword |
| `hard_cap` | int | `10000` | keyword |
| `force_meta` | bool | `True` | keyword |
| `require_order` | bool | `False` | keyword |
| other keywords | any | — | added to `parameters` when not `None` |

The shape of `data` is not documented: inspect it in a `test_run` first.

```python
rows = api.domain_read("customers", "crm", filters={"country": "DE"}, limit=100)["data"]
```

### `data_write` — WRITES

```text
data_write(domain, system, operation, latency, source_record_ref, data, **kwargs) -> dict
```

`POST /api/v3/core-data-write`, body `{"parameters": {"domain", "system", "operation", "latency", "source_record_ref", ...kwargs}, "data": data}`; keywords whose value is `None` are dropped. Returns 201 for `synchronous`, 202 otherwise.

| Arg | Type | Notes |
| --- | --- | --- |
| `domain` | str | non-empty (`Domain is required`) |
| `system` | str | non-empty (`System is required`) |
| `operation` | str | `insert`, `update`, `delete`, `upsert`, `link`, `undelete` or `purge` |
| `latency` | str | `synchronous`, `asynchronous`, `batch`, `staged` or `seeded` |
| `source_record_ref` | str | always sent; **must be a string** — `None` is sent as `null` and refused (400) |
| `data` | dict | the record's fields |
| `tenant_id`, `app_slug`, `version_token`, `source_change_ref` | str | keyword |
| `core_record_id`, `parent_tx_id`, `bundle_id`, `group_id` | str (uuid) | keyword |
| `bundle_seq` | int | keyword |
| `hard_delete`, `require_fww_lock`, `force_fww_override`, `force_source_change`, `direct_write`, `enforce_not_null`, `enforce_unique`, `suppress_events`, `return_record` | bool | keyword |

```python
api.data_write("customers", "crm", "upsert", "synchronous", "CRM-1001", {"name": "Acme"})
```

### `insert`, `update`, `delete`, `upsert` — WRITES

```text
insert(domain, system, latency, source_record_ref, data, **kwargs) -> dict
```

Same for `update`, `delete`, `upsert`: `data_write` with `operation` set to the method name. Arguments and keywords as `data_write`. `delete` removes a record — say so in the confirmation.

```python
api.upsert("customers", "crm", "synchronous", "CRM-1002", {"name": "Globex"})
```

### `core_hard_delete` — WRITES, irreversible

```text
core_hard_delete(domain, system, latency, source_record_ref, **kwargs) -> dict
```

`data_write` with `operation="purge"` and `data={}`. The domain must also allow hard delete. Keywords as `data_write` (e.g. `core_record_id`). Flag it in the confirmation as a permanent delete.

```python
api.core_hard_delete("customers", "crm", "synchronous", "CRM-1002")
```

## Data views, views and reports (§6.6)

| Method | REST | Permission | Side effect |
| --- | --- | --- | --- |
| `view_query(view_name: str)` | `GET /api/v3/views/{view_name}` | authentication only | read |
| `data_view_execute(slug: str, parameters: dict \| None = None)` | `POST /api/v3/data-views/{slug}/execute`, body `{"parameters": parameters or {}}` | `data_view` / `run` | RUNS a published data view |
| `report_execute(slug, parameters=None, data=None, wait=False, timeout=None)` | `POST /api/v3/reports/{slug}/execute`, body `{"parameters"?, "data"?}` (each only when not `None`); query `wait=true` when `wait=True` | `report` / `run` | RUNS a report |
| `report_execution_status(slug: str, execution_id: str)` | `GET /api/v3/reports/{slug}/executions/{execution_id}/status` | `report` / `run` | read |
| `download_file(url: str) -> bytes` | `GET <url>` with the client's `Authorization` and timeout | the target route's | read |

- `report_execute`: without `wait`, the report runs asynchronously and the response (202) carries an execution id and a status URL; with `wait=True` the rendered output comes back inline. `timeout` overrides the client timeout for this call; raise it for `wait=True`, and remember the run's own time limit (default 30 s).
- `download_file` returns raw `bytes`, not an envelope. Pass only Portal API URLs the platform returned to you (e.g. the `downloadUrl` from `report_execution_status` for a finished report): the request carries the client's bearer token. Raises `ValueError("url must be a non-empty string")`, or `requests.exceptions.HTTPError("Failed to download file: <detail>")` for status ≥ 400 or a network failure.
- **Not working in a user script:**
  - `report_execution_result(slug, execution_id)` — always 410 `Execution result retrieval is deprecated. Use POST /:slug/execute?wait=true to receive the result inline.` Use `report_execute(slug, ..., wait=True)`.
  - `report_execution_cancel(slug, execution_id)` — always 410 `Cancellation via DELETE is deprecated. Close the HTTP connection on the sync /execute?wait=true call to abort.` Use `report_execute(..., wait=True, timeout=<seconds>)`; the client timeout ends the wait.

```python
rows = api.view_query("customers_current")["data"]
result = api.data_view_execute("open-orders", {"region": "emea"})["data"]
out = api.report_execute("monthly-summary", parameters={"month": "2026-09"}, wait=True, timeout=120)
```

## Files and attachments (§6.7)

### `file_get` — read

```text
file_get(file_id: str) -> dict
```

`POST /api/v3/files/read-base64`, body `{"file_id": file_id}`. Permission: read access to the file's folder. `file_id` must be a uuid. `data` is `{"file_id", "logical_name", "mime_type", "size", "content_base64"}`. Raises `FileTooLargeError("file '<id>' base64 payload exceeds 8388608 bytes")` when `content_base64` is longer than `FILE_READ_MAX_BYTES` (`8388608`, importable from `pivotly`); the check runs after the download, and no method reads a file in parts.

```python
import base64

f = api.file_get(file_id)["data"]
raw = base64.b64decode(f["content_base64"])
```

### `file_save` — WRITES

```text
file_save(folder_path, filename, content_base64, content_type, storage_location=None) -> dict
```

`POST /api/v3/files/write-base64`. Permission: write access to the deepest existing folder of `folder_path`. Body limit 70 MB.

| Arg | Notes |
| --- | --- |
| `folder_path` | `""` is the root |
| `filename` | non-empty |
| `content_base64` | non-empty, valid base64; decoded at most 50 MB |
| `content_type` | non-empty MIME type |
| `storage_location` | file storage location slug, sent only when given; must exist and start with `fsl-local` (backend default `fsl-local`) |

**Never overwrites:** a name already in the folder fails 409 `File already exist in storage location folder` — use a unique name per run. 400 messages: `content_base64 is not valid base64` · `content_base64 decoded to empty content` · `Decoded content exceeds the 50 MB limit` · `Unknown storage_location: <slug>` · `Only local storage locations are supported by this endpoint`.

```python
import base64

api.file_save("exports/2026", "summary.csv", base64.b64encode(csv_bytes).decode(), "text/csv")
```

### `data_attachment_save` — WRITES

```text
data_attachment_save(domain, core_record_id, filename, content_base64, content_type) -> dict
```

`POST /api/v3/attachments/{core_record_id}/{domain}/save` (both URL-encoded), body `{"filename", "content_base64", "content_type"}`. Permission `attachment` / `create`. `domain`: letters, digits and `_` only (`Domain must contain only alphanumeric characters and underscores`); `core_record_id`: a uuid (`Core Record ID must be a valid UUID`).

```python
api.data_attachment_save("customers", record_id, "contract.pdf", pdf_b64, "application/pdf")
```

## Transactions (§6.8) — read

| Method | REST | Permission |
| --- | --- | --- |
| `transactions_list(filters: dict \| None = None)` | `GET /api/v3/transactions/` | `transaction` / `list` |
| `transaction_get(id: str)` | `GET /api/v3/transactions/{id}` | `transaction` / `view` |
| `transactions_archive_list(filters: dict \| None = None)` | `GET /api/v3/transactions-archive/` | `transaction-archive` / `list` |
| `transaction_archive_get(id: str)` | `GET /api/v3/transactions-archive/{id}` | `transaction-archive` / `view` |

`filters` uses the list query keys (`pivotly-api-auth.md`).

```python
import json

txs = api.transactions_list({"pageSize": 50, "sortModel": json.dumps([{"field": "createdAt", "sort": "desc"}])})["data"]
tx = api.transaction_get(txs[0]["id"])["data"]
```
