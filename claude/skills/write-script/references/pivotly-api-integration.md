# Pivotly API: ingest and egress (doc §6.3)

Read this when a script syncs data in or out of Pivotly incrementally: ingest and egress cursors, ingest batches and staged records, egress batches and records, and egress record status. Methods are called on `api`, act as the run identity and return the envelope. Common errors, timeouts and the list rules (pages, camelCase field names, ignored filters) are in `references/pivotly-api-auth.md`. Methods marked **writes** are side effects to list before any save, test or run. Reading the changes to send (`domain_egress`, which also writes) is in `references/pivotly-api-data.md`. A complete incremental load is in `references/examples.md` §8.

## Ingest cursors

```text
api.get_ingest_cursor(domain, system) -> dict
api.save_ingest_cursor(domain, system, cursor) -> dict            # writes
api.get_all_ingest_cursors(page=0, page_size=25, sort_model=None, filter_model=None) -> dict
```

- `get_ingest_cursor`: no route-level permission. `data` is the stored **row**, not only the cursor: `cursor` (the dict you saved), `last_run_at`, `last_status`, `last_error`, `domain`, `system` and more (print it once to see the rest). **No cursor yet is not an error:** `data` is `{}` and `message` is `cursor not found`. Both slugs are compared exactly, case included.

```python
row = api.get_ingest_cursor('customer', 'crm')['data']
cursor = row.get('cursor') or {}
```

- `save_ingest_cursor`: permission `ingest_cursor.create`. `cursor` is any JSON object and replaces the whole stored one. Core doesn't check that the domain and system exist.
  - **Save it last,** after you know every record was loaded (`ingest_batch_execute` below answers success even when records were refused).
  - **Keep every value you page on in it.** A timestamp alone isn't enough: several source rows can share it, and those past the page limit are then never read. Use the timestamp and the row's id.

```python
api.save_ingest_cursor('customer', 'crm', {'updated_at': '2026-12-01T08:30:00+00:00', 'id': 4711})
```

- `get_all_ingest_cursors`: permission `ingest_cursor.list`. `page_size` is at most 100; `sort_model` and `filter_model` are Python lists (the SDK encodes them). Row keys are camelCase here: `domain`, `system`, `cursor`, `lastRunAt`, `lastStatus`, `lastError`, `createdAt`, `modifiedAt`.

```python
page = api.get_all_ingest_cursors(page_size=100, sort_model=[
    {'field': 'domain', 'sort': 'asc'}, {'field': 'system', 'sort': 'asc'}])
print(len(page['data']), 'of', page['pagination']['total_records'])
```

## Egress cursors

```text
api.get_egress_cursor(domain, system) -> dict
api.save_egress_cursor(domain, system, last_tx_id, last_tx_at=None) -> dict    # writes
api.get_all_egress_cursors(page=0, page_size=25, sort_model=None, filter_model=None) -> dict
```

- `get_egress_cursor`: no route-level permission. `data` is `{'last_tx_id': <UUID>}`; with no cursor yet the value is `None`.
- `save_egress_cursor`: permission `egress_cursor.create`. It sets where the next `incremental` `domain_egress` starts, so a wrong value makes that sync skip changes or send them again.
  - `last_tx_id` is a UUID (`None`: 400 `last_tx_id is required`).
  - Leave `last_tx_at` out: it isn't stored. If sent, it must be ISO 8601 with a UTC offset and exactly 6 fractional digits, else 400.
  - Pass both slugs in lower case: they're stored in lower case but compared exactly.
- `get_all_egress_cursors`: permission `egress_cursor.list`. Row keys: `domain`, `system`, `lastTxId`, `lastTxAt`, `lastRunAt`, `createdAt`, `modifiedAt`.

```python
tx_id = api.get_egress_cursor('customer', 'erp')['data']['last_tx_id']
```

To put a kept cursor back (never `None`):

```python
api.save_egress_cursor('customer', 'erp', tx_id)
```

## Ingest batches

A load has four steps: create a batch, stage the records, execute it, **compare the counts**. Use a new batch for every load; Core counts the total only at a batch's first load.

### `ingest_batch_create` (writes)

```text
api.ingest_batch_create(ingest_type, ingest_mode, domain, system, reference_id,
                        ingest_path='staged', id=None) -> dict
```

- `POST /api/v3/ingest/batches`. Permission: `ingest_batch.create`.
- `ingest_type` is `file` or `job`; `ingest_path` is `staged` or `direct`; `reference_id` **must be a UUID**.
- `id`: pass a UUID of your own. A repeated call then changes the same batch; without it, a retry creates a second one.
- **`ingest_mode='replace'` deletes.** After the load it deletes every other record of the domain, whatever system it came from, with its attachments; a staged record Core refused can be deleted too. Use `upsert`, unless the batch holds the whole domain and the user agreed to the deletes.

```python
import uuid

batch_id = str(uuid.uuid4())
api.ingest_batch_create('job', 'upsert', 'customer', 'crm', batch_id, id=batch_id)
```

A multi-tenant domain needs a `tenant_id`, which the method can't send (it fails with a 500). Use `call`:

```python
from pivotly import call

call('/api/v3/ingest/batches', data={
    'parameters': {'id': batch_id, 'tenant_id': tenant_id},
    'data': {'ingest_type': 'job', 'ingest_mode': 'upsert', 'ingest_path': 'staged',
             'domain': 'customer', 'system': 'crm', 'reference_id': batch_id},
})
```

### `ingest_record_stage` (writes)

```text
api.ingest_record_stage(ingest_batch_id, record_data) -> dict
```

- Two requests per call: it stages the records (`ingest_record.create`), then marks the batch `staged` (`ingest_batch.create`). If the second fails, the records are already staged. So **stage many records in one call**, as `{'records': [...]}`.
- Put each record in `raw_record`, and **your key for it in `source_record_ref`, never in `id`**:

```python
api.ingest_record_stage(batch_id, {'records': [
    {'raw_record': {'source_record_ref': 'C-1001', 'name': 'Acme'}},
    {'raw_record': {'source_record_ref': 'C-1002', 'name': 'Bolt'}},
]})
```

- Without `raw_record`, the whole dict is the record, and Core also reads `id`, `ingest_batch_id`, `record_index`, `result`, `status` and `error_message` from it as staging fields. A source column named `status` then breaks the load, or leaves the record staged but never loaded. Always use `raw_record`.
- An `id` **next to** `raw_record` is a UUID of your own for the staged row; with it, a repeated call overwrites that row instead of staging it again.
- The number of staged records is in `data['meta']['processed_count']`.

**Control keys inside the record.** Core reads these and never writes them as attributes:

| Key | Meaning |
|---|---|
| `source_record_ref` | your key for the record in the batch's `system` |
| `core_record_id` or `id` | the **Core record's UUID**, not your source's id. Any other text, an empty one included, fails the whole load |
| `op_type_req` | the operation, as in `data_write`; default `upsert` |
| `is_deleted` | `True` deletes the record, with its attachments; with `hard_delete` also `True`, for good |
| `hard_delete` | see `is_deleted` |
| `source_change_ref`, `force_source_change` | as in `data_write` |

Core also drops, without an error: `version`, `subversion`, `domain`, `superseded_by_id`, `deleted_at`, `version_token`, `last_tx_id`, `created_at`, `modified_at`, `created_by_system`, `modified_by_system`, `tenant_id`, `core`, `source_record_ct` and `has_attachment`. If the source has a column with one of these names, map it to another attribute.

Core finds the record as in `data_write`: `source_record_ref` counts only when the domain has `xref_enabled` and the batch's system isn't `core`; otherwise the record needs a unique attribute, or every load adds new records.

### `ingest_batch_execute` (writes)

```text
api.ingest_batch_execute(ingest_batch_id, timeout=None) -> dict
```

- `POST /api/v3/ingest/batches/{id}/load`. Permission: `ingest_batch.execute`. One call loads the whole batch and answers after the last record, so pass a `timeout` longer than the load, for example 300. A repeated call is safe: a loaded record isn't loaded twice. The run's own time limit still applies.
- **A success doesn't mean every record was written.** Core can refuse records and still answer 200, and the answer holds no counts. Read the batch afterwards (permission `ingest_batch.view`), before you save any cursor:

```python
from pivotly import call

api.ingest_batch_execute(batch_id, timeout=300)
batch = call(f'/api/v3/ingest/batches/{batch_id}', method='GET')['data']
if batch['recordCountSuccess'] != batch['recordCountTotal']:
    raise RuntimeError(f"Loaded {batch['recordCountSuccess']} of {batch['recordCountTotal']} records")
```

| Key of the batch | Counts |
|---|---|
| `recordCountTotal` | the staged records |
| `recordCountSuccess` | written, already up to date, or with changes only in columns the run identity may not write |
| `recordCountError` | refused, or skipped (an old `source_change_ref`, a delete of a deleted record); with `replace`, also refused deletes |

**What is left (total less success and error) got the result `warning`.** The record's `errorMessage` says why: `No inputs were provided that match the domain schema` (nothing written); `... first write wins columns dropped from update: <names>` (the rest was written); any other text, such as `updated` (written, and a rule set gave a warning). When such warnings come back on every run, the strict check above stops the script on the same page each time; `references/examples.md` §8 has the looser check and what it risks.

The refused records with Core's reason (permission `ingest_record.view`, at most 100 per page; use the value `warning` for the warnings):

```python
import json

from pivotly import call

refused = call('/api/v3/ingest/records', method='GET', params={
    'domain': 'customer',
    'ingestBatchId': batch_id,
    'pageSize': 100,
    'filterModel': json.dumps([{'field': 'result', 'operator': 'equals', 'value': 'error'}]),
})
for row in refused['data']:
    print(row['recordIndex'], row['errorMessage'])
print(refused['pagination']['total_records'], 'refused')
```

Errors: 400 `Batch <id> is in status <status>; expected staged|loading|complete` (nothing was staged); 400 with the database's own text (a control key of the wrong type, such as an `id` that isn't a UUID: nothing of that pass of 1000 is loaded, earlier passes stay, and a repeat fails in the same place); 404 `Ingest batch not found`; `... too many 500 error responses` on a batch of many millions of records (one request stops after 5,000 passes, and the SDK has sent it four times; what is loaded stays, so call it again for the rest).

## Egress batches and records

```text
api.egress_batches_list(filters=None) -> dict
api.egress_batch_get(id) -> dict
api.egress_records_list(filters=None) -> dict
api.set_egress_record_status(id, domain, result, info=None, source_change_ref=None) -> dict   # writes
```

- `egress_batches_list`: permission `egress_batch.list`. `filters`: `page`, `pageSize`, and `sortModel` / `filterModel` as JSON strings. Row keys: `id`, `tenantId`, `domain`, `system`, `startingTxId`, `endingTxId`, `batchSizeReq`, `batchSizeActual`, `input`, `response`, `log`, `referenceId`, `referenceType`, `createdAt`, `modifiedAt`.
- `egress_batch_get`: permission `egress.view`; the same keys. Unknown id: 404 `Egress batch not found`. An id that isn't a UUID: a 500, so you only see `... too many 500 error responses`.
- `egress_records_list`: permission `egress_record.list`. `filters` **must hold `domain`** (else 400 `Domain required.`). Unlike the other lists, a model the backend can't read answers 400, for example `sortModel must be a JSON array.` or `filterModel must be a JSON array of {field, operator, value} items.` A `filterModel` entry on `domain` answers 400 `filterModel: "domain" is not a filter; pass it as the domain query parameter.` Row keys: `id`, `batchId`, `txId`, `coreRecordId`, `domain`, `system`, `version`, `readResult`, `readMessage`, `targetResult`, `targetMessage`, `info`, `sourceChangeRef`, `createdAt`, `modifiedAt` and others.

```python
page = api.egress_records_list({'domain': 'customer', 'pageSize': 100})
print(len(page['data']), 'of', page['pagination']['total_records'])
```

### `set_egress_record_status` (writes)

- `PATCH /api/v3/egress/records/{id}/status`. Permission: `egress_record.edit`. It writes the egress record and the link between the record and the system. It doesn't make `domain_egress` send the record again.
- `result` is `success`, `warning`, `error`, `skipped` or `canceled`. `info` (a dict) replaces the stored one; without it, `info` becomes empty. An unknown `id`, or one from another domain: 404 `Egress record not found`.
- **Read `message`: a success can leave the link as it was.** The link was written when it starts `Egress record updated; xref update result: xref status updated` or `... xref inserted (b) and archived (c)`. It wasn't when it says `xref exists but does not match (version/subversion)`, `xref appeared during egress; insert skipped` or `xref update skipped (missing keys).`

```python
done = api.set_egress_record_status(rec_id, 'customer', 'success', info={'erp_id': 'E-77'})
print(done.get('message'))
```

### `egress_record_get` doesn't work

The route needs a `domain` query parameter the method can't send, so it always fails with `API error (400): Domain required.` (or 403 without `egress.view`). Use `call`:

```python
from pivotly import call

rec = call(f'/api/v3/egress/records/{record_id}', method='GET', params={'domain': 'customer'})
```
