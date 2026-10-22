# PivotlyAPI: integration (ingest and egress)

`PivotlyAPI` methods for egress (data leaving Pivotly: egress reads, cursors, batches, records and their status) and ingest (data entering: cursors, batches, staged records, loading) (§6.4–§6.5); read it when a script syncs data in or out of a system. Build `api` as in `pivotly-api-auth.md`; "standard" errors, the envelope and the list query keys are described there.

**WRITES** marks a method to list in the confirmation (SKILL.md Rule 3).

## Egress (§6.4)

### `domain_egress` — read

```text
domain_egress(domain, system, tenant_id=None, filters=None, select_cols=None, sort_col=None,
              sort_dir="asc", limit=25, offset=0, record_status=1, **kwargs) -> dict
```

`POST /api/v3/core-data-egress`, body `{"parameters": {...}}`. No object-type permission at the route. Positional arguments and defaults as `domain_read` (`pivotly-api-data.md`). Keywords:

| Keyword | Type | Default |
| --- | --- | --- |
| `expands` | list | `[]` |
| `max_expand_items` | int | `0` |
| `max_depth` | int | `1` |
| `include_deleted_records` | bool | `False` |
| `sync_mode` | str | `"incremental"` |
| `hard_cap` | int | `1100` |
| `update_egress_record_status` | bool | `False` |
| `lookup_previous_egress_tx_id` | bool | `True` |
| any other | any | added when not `None` |

What `update_egress_record_status=True` changes is not documented; treat a call that sets it as a write in the confirmation. The shape of `data` is not documented.

```python
batch = api.domain_egress("customers", "erp", limit=100)["data"]
```

### Egress cursors

| Method | REST | Permission | Side effect |
| --- | --- | --- | --- |
| `get_egress_cursor(domain: str, system: str)` | `GET /api/v3/egress/cursors-get?domain=&system=` | authentication only | read |
| `save_egress_cursor(domain: str, system: str, last_tx_id: str \| None, last_tx_at: str \| None = None)` | `POST /api/v3/egress/cursors-save`, body `{"domain", "system", "lastTxId", "lastTxAt"}` (both last keys always sent) | `egress-cursor` / `create` | WRITES |
| `get_all_egress_cursors(page=0, page_size=25, sort_model=None, filter_model=None)` | `GET /api/v3/egress/cursors?page=&pageSize=&sortModel=&filterModel=` (models JSON-encoded for you, sent only when truthy) | `egress-cursor` / `list` | read |

- Missing `domain` / `system` → 400 `Domain required.` / `System required.`
- `last_tx_id`: the uuid of the last transaction sent, or `None`.
- **`last_tx_at` needs ISO 8601 with a UTC offset and exactly 6 fractional-second digits**, e.g. `2026-10-08T09:30:00.000000+00:00`. `datetime.now(timezone.utc).isoformat(timespec="microseconds")` produces it.
- `page_size` is sent as `pageSize` (1–100).

```python
from datetime import datetime, timezone

stamp = datetime.now(timezone.utc).isoformat(timespec="microseconds")
api.save_egress_cursor("customers", "erp", last_tx_id, stamp)
cursor = api.get_egress_cursor("customers", "erp")["data"]
```

### Egress batches and records

| Method | REST | Permission | Side effect |
| --- | --- | --- | --- |
| `egress_batches_list(filters: dict \| None = None)` | `GET /api/v3/egress/batches/` | `egress-batch` / `list` | read |
| `egress_batch_get(id: str)` | `GET /api/v3/egress/batches/{id}` | `egress` / `view` | read |
| `egress_records_list(filters: dict \| None = None)` | `GET /api/v3/egress/records/` | `egress-record` / `list` | read |
| `set_egress_record_status(id, domain, result, info=None, source_change_ref=None)` | `PATCH /api/v3/egress/records/{id}/status`, body `{"domain", "result", "info"?, "source_change_ref"?}` | `egress-record` / `change` | WRITES |

**`egress_records_list` filters** (stricter than other lists):

| Key | Rule |
| --- | --- |
| `domain` | **required** (400 `Domain required.`); a plain query key, not a `filterModel` field |
| `page`, `pageSize` | defaults `0`, `25` |
| `sortModel` | JSON string, one field only: `createdAt` or `modifiedAt` |
| `filterModel` | JSON string; `equals` on `system`, `coreRecordId`, `batchId`, `txId`, `targetResult`, `readResult`; `after` / `onOrAfter` / `before` / `onOrBefore` on `createdAt`, `modifiedAt`; each field and operator at most once. Anything else → 400 with a `filterModel: ...` message. |

**`set_egress_record_status` arguments:** `id` (uuid); `domain` (non-empty, `Domain required.`); `result` one of `success`, `warning`, `error`, `skipped`, `canceled`; `info` (dict) and `source_change_ref` (str) sent only when not `None`.

**Not working:** `egress_record_get(id)` always fails with `API error (400): Domain required.` (it cannot send the required `domain`). Use `egress_records_list` with `domain` and a `filterModel` on `coreRecordId`, `batchId` or `txId`.

```python
import json

recs = api.egress_records_list({
    "domain": "customers",
    "filterModel": json.dumps([{"field": "batchId", "operator": "equals", "value": batch_id}]),
})["data"]
api.set_egress_record_status(record_id, "customers", "success", info={"target_id": "ERP-77"})
```

## Ingest (§6.5)

### Ingest cursors

| Method | REST | Permission | Side effect |
| --- | --- | --- | --- |
| `get_ingest_cursor(domain: str, system: str)` | `GET /api/v3/ingest/cursors-get?domain=&system=` | authentication only | read |
| `save_ingest_cursor(domain: str, system: str, cursor: dict)` | `POST /api/v3/ingest/cursors-save`, body `{"domain", "system", "cursor"}` | `ingest-cursor` / `create` | WRITES |
| `get_all_ingest_cursors(page=0, page_size=25, sort_model=None, filter_model=None)` | `GET /api/v3/ingest/cursors?...` (models JSON-encoded for you) | `ingest-cursor` / `list` | read |

`cursor` is any JSON object (e.g. `{"modified_after": "..."}`), not a list or string.

```python
cursor = api.get_ingest_cursor("customers", "crm")["data"]
api.save_ingest_cursor("customers", "crm", {"modified_after": "2026-10-08T00:00:00Z"})
```

### Ingest batches and records

| Method | REST | Permission | Side effect |
| --- | --- | --- | --- |
| `ingest_batch_create(ingest_type, ingest_mode, domain, system, reference_id, ingest_path="staged", id=None)` | `POST /api/v3/ingest/batches`, body `{"data": {"ingest_type", "ingest_mode", "ingest_path", "domain", "system", "reference_id"}, "parameters": {"id"}?}` | `ingest-batch` / `create` | WRITES |
| `ingest_record_stage(ingest_batch_id: str, record_data: dict)` | two requests, see below | `ingest-record` / `create`, then `ingest-batch` / `create` | WRITES |
| `ingest_batch_execute(ingest_batch_id: str, timeout: int \| None = None)` | `POST /api/v3/ingest/batches/{ingest_batch_id}/load`, body `{}` (id URL-encoded) | `ingest-batch` / `run` | WRITES (loads the batch) |

- `ingest_batch_create`: `ingest_type` `file` or `job`; `ingest_mode` `upsert` or `replace`; `reference_id` **must be a uuid**; `ingest_path` `direct` or `staged`; `id` sent as `parameters.id` when given. The new batch's id is in `data` (its exact shape is not documented — inspect it in a `test_run`).
- `ingest_record_stage` makes **two** requests: `POST /api/v3/ingest/records` with `{"_parameters": {"ingest_batch_id"}, "_data": record_data}`, then `POST /api/v3/ingest/batches` with `{"data": {"id": ingest_batch_id, "status": "staged"}}`. It returns the **first** response. If the second fails, the record is staged but the batch status is not.
- `ingest_batch_execute`: `timeout` overrides the client timeout for this call; loading can outlast the run's time limit (default 30 s).
- There is no SDK method to list or read ingest batches or records.

```python
import uuid

created = api.ingest_batch_create("job", "upsert", "customers", "crm", str(uuid.uuid4()))
api.ingest_record_stage(batch_id, {"source_record_ref": "CRM-1001", "name": "Acme"})
api.ingest_batch_execute(batch_id, timeout=120)
```
