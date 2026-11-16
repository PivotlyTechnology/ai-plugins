# PivotlyAPI: ingest and egress

The `PivotlyAPI` methods for syncing a domain with an outside system: cursors that remember how far a sync got, `domain_egress`, egress batches and records, and staged ingest batches. Read it when a script pushes Pivotly data out to another system or loads outside data in through an ingest batch. Every method needs a client built as in `pivotly-api-auth.md`, and its errors follow the conventions there (§6.2, §6.3, §6.5, §6.9).

[writes] marks a method that writes; list it in the side-effect list before any save, `test_run` or `run`. For a simple one-record-at-a-time load, `data_write` / `upsert` in `pivotly-api-data.md` is often enough.

## Cursors

A cursor stores how far a sync has got for one domain and one system. Read it at the start, save it at the end.

| Method | Route | Permission | Notes |
|---|---|---|---|
| `get_ingest_cursor(domain: str, system: str)` | `GET /api/v3/ingest/cursors-get` | authentication only | `data` is the stored cursor; `meta` has `domain`, `system`. What `data` holds before any cursor exists is an open question: handle an empty value. |
| [writes] `save_ingest_cursor(domain: str, system: str, cursor: Dict)` | `POST /api/v3/ingest/cursors-save` | `ingest_cursor:create` | `cursor` is any JSON object; its keys are yours. |
| `get_all_ingest_cursors(page: int = 0, page_size: int = 25, sort_model: Optional[list] = None, filter_model: Optional[list] = None)` | `GET /api/v3/ingest/cursors` | `ingest_cursor:list` | Pass Python lists; the method encodes them. Rows: `domain`, `system`, `cursor`, `lastRunAt`, `lastStatus`, `lastError`, `createdAt`, `modifiedAt`. Newest first by default. |
| `get_egress_cursor(domain: str, system: str)` | `GET /api/v3/egress/cursors-get` | authentication only | As `get_ingest_cursor`. |
| [writes] `save_egress_cursor(domain: str, system: str, last_tx_id: Optional[str], last_tx_at: Optional[str] = None)` | `POST /api/v3/egress/cursors-save` | `egress_cursor:create` | Sends `lastTxId` and `lastTxAt`, as `null` when `None`. |
| `get_all_egress_cursors(page: int = 0, page_size: int = 25, sort_model: Optional[list] = None, filter_model: Optional[list] = None)` | `GET /api/v3/egress/cursors` | `egress_cursor:list` | Rows: `domain`, `system`, `lastTxId`, `lastTxAt`, `lastRunAt`, `createdAt`, `modifiedAt`. |

```python
cursor = api.get_ingest_cursor(domain="customer", system="crm").get("data")
# ... load the changes since the cursor ...
api.save_ingest_cursor(domain="customer", system="crm",
                       cursor={"last_modified": "2026-11-12T08:00:00Z"})

result = api.get_all_ingest_cursors(page_size=100,
                                    sort_model=[{"field": "createdAt", "sort": "desc"}])
```

**`save_egress_cursor` date format.** `last_tx_id` is a UUID or `None`. `last_tx_at` must be ISO 8601 with a time-zone offset or `Z` and **exactly 6** fractional digits: `2026-11-12T08:00:00.000000Z` works, `2026-11-12T08:00:00Z` is refused (400, `details` names the field).

```python
api.save_egress_cursor(domain="customer", system="erp",
                       last_tx_id="6f1c2a52-8a4e-4c1e-9a43-3d2b1f0e7c55",
                       last_tx_at="2026-11-12T08:00:00.000000Z")
```

Errors: 400 `Domain required.` or `System required.`; 400 for a bad `cursor` type, UUID or date-time; 400 for a bad `page` / `page_size`; 403 `Unknown error`; 500 `Failed to fetch ingest cursors` / `Failed to fetch egress cursors`.

## [writes] `domain_egress`

```python
batch = api.domain_egress(domain="customer", system="erp", limit=500,
                          sync_mode="incremental")
```

**Signature:** `domain_egress(domain: str, system: str, tenant_id: Optional[str] = None, filters: Optional[Dict] = None, select_cols: Optional[list] = None, sort_col: Optional[str] = None, sort_dir: str = "asc", limit: int = 25, offset: int = 0, record_status: int = 1, **kwargs) -> Dict`. `POST /api/v3/core-data-egress`. No route permission; Core decides what your identity may read (open question). Returns the envelope with Core's egress result in `data`, status 201.

It takes `domain_read`'s arguments (see `pivotly-api-data.md`), with these differences:

- `record_status` is used here: an int, or `active`, `archived`, `all` (1, 2, 3).
- `expands` items must be objects, not slugs.
- The SDK sends `expands` `[]`, `max_expand_items` `0`, `max_depth` `1`, `include_deleted_records` `False`, `sync_mode` `"incremental"`, `hard_cap` `1100`, `update_egress_record_status` `False`, `lookup_previous_egress_tx_id` `True`. It does not send `count_mode`, `read_from`, `force_meta` or `require_order`.
- More keyword keys accepted: `sync_mode` (`incremental`, `full`, `resume`), `change_detection` (`version`, `hash`, `none`), `resume_after_tx`, `skip_self_updates`, `batch_size_req`, `change_detection_mode`, `previous_ending_tx_id`. No `app_slug`.

Errors as for `domain_read`. It answers 201, and what an egress call records (a batch, records, record statuses when `update_egress_record_status` is `True`) is decided by Core and not documented. Treat every call as starting a sync: list it in the side-effect list.

## Egress batches and records

### `egress_batches_list`, `egress_batch_get`

```python
import json

result = api.egress_batches_list(filters={
    "filterModel": json.dumps([
        {"field": "domain", "operator": "equals", "value": "customer"},
        {"field": "system", "operator": "equals", "value": "erp"},
    ]),
})
batch = api.egress_batch_get("9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d")["data"]
```

| Method | Route | Permission | Notes |
|---|---|---|---|
| `egress_batches_list(filters: Optional[Dict] = None)` | `GET /api/v3/egress/batches/` | `egress_batch:list` | Standard `filters`. Newest first. Rows: `id`, `tenantId`, `createdAt`, `modifiedAt`, `domain`, `system`, `startingTxId`, `endingTxId`, `batchSizeReq`, `batchSizeActual`, `input`, `response`, `log`, `referenceId`, `referenceType`. 500 `Failed to fetch egress batches`. |
| `egress_batch_get(id: str)` | `GET /api/v3/egress/batches/{id}` | `egress:view` (not `egress_batch`) | One row. A non-UUID gives 500; 404 `Egress batch not found`; 500 `Failed to fetch egress batch`. |

### `egress_records_list`

```python
import json

result = api.egress_records_list(filters={
    "domain": "customer",
    "pageSize": 100,
    "filterModel": json.dumps([
        {"field": "batchId", "operator": "equals", "value": "9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d"},
    ]),
})
for rec in result.get("data") or []:
    print(rec["id"], rec["coreRecordId"], rec["targetResult"])
```

`egress_records_list(filters: Optional[Dict] = None) -> Dict`, `GET /api/v3/egress/records/`. Permission `egress_record:list`.

- `filters["domain"]` is **required** (trimmed, lower-cased). It is a query key, not a `filterModel` field.
- Unlike other lists, an invalid `sortModel` / `filterModel` is **refused**, not ignored. An unknown filter field is still skipped.
- Rows: `id`, `tenantId`, `batchId`, `txId`, `previousEgressTxId`, `coreRecordId`, `createdAt`, `modifiedAt`, `domain`, `system`, `version`, `subversion`, `versionToken`, `readResult`, `readMessage`, `targetResult`, `targetMessage`, `currentRecordHash`, `previousRecordHash`, `info`, `sourceChangeRef`. Newest first.

| 400 message | Cause |
|---|---|
| `Domain required.` | `domain` missing or blank |
| `sortModel must be a JSON array.` / `filterModel must be a JSON array.` | Not valid JSON |
| `sortModel must be a JSON array of {field, sort} items.` / `filterModel must be a JSON array of {field, operator, value} items.` | Wrong shape, or an operator outside the standard list |
| `filterModel: "domain" is not a filter; pass it as the domain query parameter.` | A `filterModel` item names `domain` |
| `Schema validation error` | More than one of these |

Also 403 `Unknown error`; 500 `Failed to fetch egress records`.

### `egress_record_get` — never works in a user script

The SDK never sends the `domain` the route needs, so every call fails: `Failed to make API request: API error (400): Domain required. (details: [...])` (403 `Unknown error` first without `egress:view`). Use the list with an `id` filter:

```python
import json

rows = api.egress_records_list(filters={
    "domain": "customer",
    "filterModel": json.dumps([
        {"field": "id", "operator": "equals", "value": "1d2c3b4a-5f6e-4d7c-8b9a-0f1e2d3c4b5a"},
    ]),
}).get("data") or []
record = rows[0] if rows else None
```

### [writes] `set_egress_record_status`

```python
api.set_egress_record_status(
    id="1d2c3b4a-5f6e-4d7c-8b9a-0f1e2d3c4b5a",
    domain="customer",
    result="success",
    info={"target_id": "C-1042"},
    source_change_ref="erp-change-88731",
)
```

**Signature:** `set_egress_record_status(id: str, domain: str, result: str, info: Optional[Dict] = None, source_change_ref: Optional[str] = None) -> Dict`. `PATCH /api/v3/egress/records/{id}/status`. Permission `egress_record:edit`.

| Arg | Notes |
|---|---|
| `id` | The record's UUID. |
| `domain` | The record's domain; a domain and id that don't match give 404. |
| `result` | `success`, `warning`, `error`, `skipped` or `canceled`. |
| `info` | Any JSON object; sent only when not `None`. |
| `source_change_ref` | The target system's reference for the change; left out when `None`, so you cannot send `null`. |

Errors: 400 `Domain required.`; 400 for a bad `result` or `id` (`details` names the field); 403 `Unknown error`; 404, 400 or 403 from the database.

## Ingest batches (staged load)

The order is: create a batch, stage each record, then execute the batch.

### [writes] `ingest_batch_create`

```python
import json
import uuid

created = api.ingest_batch_create(
    ingest_type="job",
    ingest_mode="upsert",
    domain="customer",
    system="erp",
    reference_id=str(uuid.uuid4()),
)
print(json.dumps(created["data"]))
```

**Signature:** `ingest_batch_create(ingest_type: str, ingest_mode: str, domain: str, system: str, reference_id: str, ingest_path: str = "staged", id: Optional[str] = None) -> Dict`. `POST /api/v3/ingest/batches`. Permission `ingest_batch:create`.

| Arg | Notes |
|---|---|
| `ingest_type` | `file` or `job`. |
| `ingest_mode` | `upsert` or `replace`. |
| `domain`, `system` | Target domain; source system slug. |
| `reference_id` | A UUID that ties the batch to what started it. |
| `ingest_path` | `direct` or `staged` (default). Use `staged` for a batch you load with `ingest_batch_execute`. |
| `id` | A batch UUID sent as `parameters.id`; what the database does with it is an open question. |

Returns the envelope with the database's `data`, `meta` and `message`. **Which key holds the new batch's id is an open question:** print `created["data"]` in a `test_run` first, or pass your own `id` and use it. Errors: 400 for a value outside the lists or a non-UUID `reference_id` / `id`; 403 `Unknown error`.

### [writes] `ingest_record_stage`

```python
batch_id = "5e6f7a8b-9c0d-4e1f-a2b3-c4d5e6f7a8b9"
for row in [{"customer_no": "C-1042", "name": "Acme Ltd"},
            {"customer_no": "C-1043", "name": "Globex"}]:
    api.ingest_record_stage(ingest_batch_id=batch_id, record_data=row)
```

**Signature:** `ingest_record_stage(ingest_batch_id: str, record_data: Dict) -> Dict`. Two requests per record: `POST /api/v3/ingest/records` (permission `ingest_record:create`), then `POST /api/v3/ingest/batches` with `{"data": {"id": ingest_batch_id, "status": "staged"}}` (permission `ingest_batch:create`).

- N records cost 2N requests; mind the job's time limit.
- If the second request fails, the record is already staged and the error is still raised.
- Returns the first request's envelope (message `Record staged successfully`); its `data` is `{"data": ..., "meta": ..., "message": ...}`.
- Errors: 400 for a non-UUID batch id or a non-object `record_data`; 403 `Unknown error`.

### [writes] `ingest_batch_execute`

```python
loaded = api.ingest_batch_execute("5e6f7a8b-9c0d-4e1f-a2b3-c4d5e6f7a8b9", timeout=120)["data"]
print(loaded["ingest_batch_id"], loaded["ticks"])
```

**Signature:** `ingest_batch_execute(ingest_batch_id: str, timeout: Optional[int] = None) -> Dict`. `POST /api/v3/ingest/batches/{ingest_batch_id}/load`. Permission `ingest_batch:execute`.

- The backend loads up to 1,000 records per round until the batch is `complete`; data access is checked per record as the caller.
- Returns `data` `{"ingest_batch_id": "<uuid>", "ticks": <rounds>}`, message `ingest batch records loaded`.
- `timeout` applies to this call only. **Set it above the expected load time**: if the load outlasts it, the SDK sends the request again while the first load may still run. Keep the job's time limit above that too.
- Errors: 400 non-UUID; 403 `Unknown error`; 404 `Ingest batch not found`; Core's answers; 500 after 5,000 rounds without `complete`, which is retried and shows as `Max retries exceeded`.
- What state the batch must be in before a load is decided in the database (open question).
