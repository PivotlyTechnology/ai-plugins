`PivotlyAPI` methods for egress (sending domain changes out to another system) and ingest (loading records in through batches), with their cursors (§6.4, §6.5); read it when a script syncs data with an external system. Every example assumes `api` was built as in `pivotly-api-auth.md`; "standard" errors are defined there.

# PivotlyAPI: integration (egress and ingest)

⚠️ marks calls that write; list them for the confirmation (SKILL.md rule 1). Response `data` shapes of `domain_egress`, `ingest_batch_create` and `ingest_batch_execute` are not documented beyond what is stated: print them in a test run first.

## Egress

### `domain_egress`

`domain_egress(domain, system, tenant_id=None, filters=None, select_cols=None, sort_col=None, sort_dir="asc", limit=25, offset=0, record_status=1, **kwargs) -> dict` → `POST /api/v3/core-data-egress`, body `{"parameters": {...}}`. No object-type permission check at the route.

Positional arguments and defaults are those of `domain_read` (`pivotly-api-data.md`). Keywords:

| Keyword | Type | Default |
| --- | --- | --- |
| `expands` | list | `[]` |
| `max_expand_items`, `max_depth` | int | `0`, `1` |
| `include_deleted_records` | bool | `False` |
| `sync_mode` | str | `"incremental"` |
| `hard_cap` | int | `1100` |
| `update_egress_record_status` | bool | `False`. What `True` changes is not documented: treat it as a write (⚠️) and set it only when the user asks. |
| `lookup_previous_egress_tx_id` | bool | `True` |
| any other keyword | any | added when not `None` |

```python
batch = api.domain_egress("customers", "erp", limit=100)["data"]
```

### Egress cursors

| Method | Request | Permission | Notes |
| --- | --- | --- | --- |
| `get_egress_cursor(domain: str, system: str) -> dict` | `GET /api/v3/egress/cursors-get?domain=&system=` | authentication only | Missing → 400 `Domain required.` / `System required.` |
| ⚠️ `save_egress_cursor(domain: str, system: str, last_tx_id: str \| None, last_tx_at: str \| None = None) -> dict` | `POST /api/v3/egress/cursors-save`, body `{"domain", "system", "lastTxId", "lastTxAt"}` (both last keys always sent) | `` `egress-cursor` / `create` `` | `last_tx_id`: uuid of the last transaction sent, or `None`. `last_tx_at`: ISO 8601 with a UTC offset and **exactly 6** fractional digits, e.g. `2026-10-08T09:30:00.000000+00:00`. Build it with `datetime.now(timezone.utc).isoformat(timespec="microseconds")`. |
| `get_all_egress_cursors(page=0, page_size=25, sort_model=None, filter_model=None) -> dict` | `GET /api/v3/egress/cursors` | `` `egress-cursor` / `list` `` | `page_size` is sent as `pageSize` (1 to 100); pass the models as **lists**, the method JSON-encodes them (sent only when truthy). |

### Egress batches and records

| Method | Request | Permission | Notes |
| --- | --- | --- | --- |
| `egress_batches_list(filters: dict \| None = None) -> dict` | `GET /api/v3/egress/batches/` | `` `egress-batch` / `list` `` | List parameters. |
| `egress_batch_get(id: str) -> dict` | `GET /api/v3/egress/batches/{id}` | `` `egress` / `view` `` | |
| `egress_records_list(filters: dict \| None = None) -> dict` | `GET /api/v3/egress/records/` | `` `egress-record` / `list` `` | See filters below. |
| ⚠️ `set_egress_record_status(id, domain, result, info=None, source_change_ref=None) -> dict` | `PATCH /api/v3/egress/records/{id}/status`, body `{"domain", "result", "info"?, "source_change_ref"?}` | `` `egress-record` / `change` `` | `id` a uuid; `domain` non-empty (`Domain required.`); `result` one of `success`, `warning`, `error`, `skipped`, `canceled`; `info` a dict and `source_change_ref` a str, each sent only when not `None`. |

`egress_records_list` filters:

| Key | Rule |
| --- | --- |
| `domain` | **Required** (400 `Domain required.`); a plain key, not a `filterModel` field. |
| `page`, `pageSize` | Defaults `0`, `25`. |
| `sortModel` | JSON string, one field only: `createdAt` or `modifiedAt`. |
| `filterModel` | JSON string. `equals` on `system`, `coreRecordId`, `batchId`, `txId`, `targetResult`, `readResult`; `after`, `onOrAfter`, `before`, `onOrBefore` on `createdAt`, `modifiedAt`; each field and operator at most once. Anything else → 400 with a `filterModel: ...` message. |

**Not working in a user script:** `egress_record_get(id)`. The route needs a `domain` query the method cannot send, so every call fails with `API error (400): Domain required.` (or 403 without `` `egress` / `view` ``). Use `egress_records_list` with `domain` and a `filterModel` on `coreRecordId`, `batchId` or `txId`.

```python
import json
recs = api.egress_records_list({
    "domain": "customers",
    "filterModel": json.dumps([{"field": "batchId", "operator": "equals", "value": batch_id}]),
})["data"]
api.set_egress_record_status(recs[0]["id"], "customers", "success", info={"target_id": "ERP-77"})
```

## Ingest

### Ingest cursors

| Method | Request | Permission | Notes |
| --- | --- | --- | --- |
| `get_ingest_cursor(domain: str, system: str) -> dict` | `GET /api/v3/ingest/cursors-get?domain=&system=` | authentication only | Missing → 400 `Domain required.` / `System required.` |
| ⚠️ `save_ingest_cursor(domain: str, system: str, cursor: dict) -> dict` | `POST /api/v3/ingest/cursors-save`, body `{"domain", "system", "cursor"}` | `` `ingest-cursor` / `create` `` | `cursor` is any JSON object (for example `{"modified_after": "..."}`), not a list or string. |
| `get_all_ingest_cursors(page=0, page_size=25, sort_model=None, filter_model=None) -> dict` | `GET /api/v3/ingest/cursors` | `` `ingest-cursor` / `list` `` | As `get_all_egress_cursors`. |

### Ingest batches

A batch is created, records are staged into it, then it is executed (loaded).

| Method | Request | Permission | Notes |
| --- | --- | --- | --- |
| ⚠️ `ingest_batch_create(ingest_type, ingest_mode, domain, system, reference_id, ingest_path="staged", id=None) -> dict` | `POST /api/v3/ingest/batches`, body `{"data": {"ingest_type", "ingest_mode", "ingest_path", "domain", "system", "reference_id"}, "parameters": {"id"}?}` | `` `ingest-batch` / `create` `` | `ingest_type` `file` or `job`; `ingest_mode` `upsert` or `replace`; `reference_id` must be a uuid; `ingest_path` `direct` or `staged`; `id` (uuid) sent as `parameters.id` when given. The new batch's id is in `data`. |
| ⚠️ `ingest_record_stage(ingest_batch_id: str, record_data: dict) -> dict` | Two requests: `POST /api/v3/ingest/records`, body `{"_parameters": {"ingest_batch_id"}, "_data": record_data}`; then `POST /api/v3/ingest/batches`, body `{"data": {"id": ingest_batch_id, "status": "staged"}}` | `` `ingest-record` / `create` ``, then `` `ingest-batch` / `create` `` | One record per call. Returns the **first** response. If the second request fails, the record is staged but the batch status is not. |
| ⚠️ `ingest_batch_execute(ingest_batch_id: str, timeout: int \| None = None) -> dict` | `POST /api/v3/ingest/batches/{ingest_batch_id}/load`, body `{}` (id URL-encoded) | `` `ingest-batch` / `run` `` | Loads the batch into the domain. `timeout` (seconds) overrides the client timeout for this call; the run's time limit still applies. |

The SDK has no method to list or read ingest batches or ingest records: say so rather than building a request.

```python
import uuid
batch = api.ingest_batch_create("job", "upsert", "customers", "crm", str(uuid.uuid4()))["data"]
print(batch)  # read the batch id key from a test run before using it
```
