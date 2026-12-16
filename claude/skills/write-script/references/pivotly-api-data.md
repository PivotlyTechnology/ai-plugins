# Pivotly API: core data, data views, files and attachments (doc §6.2, §6.5)

Read this when a script reads or writes domain records, hands changes to another system, runs a data view or database view, or reads, saves or downloads Pivotly files and record attachments. Every method is called on `api` (or a `PivotlyAPI()`), acts as the run identity, and returns the envelope (result in `['data']`) unless its entry says otherwise. Common errors, retries, timeouts and the answers whose keys you must print first ("Never guess a key") are in `references/pivotly-api-auth.md`. Methods marked **writes** are side effects to list before any save, test or run.

## Core data

### `data_write` (writes)

```text
api.data_write(domain, system, operation, latency, source_record_ref, data, **kwargs) -> dict
```

`POST /api/v3/core-data-write`. Permission: decided by Core.

| Arg | Notes |
|---|---|
| `domain`, `system` | slugs |
| `operation` | `insert`, `update`, `upsert`, `delete`, `purge`, `undelete` (needs `core_record_id`) or `link` (needs `core_record_id` and `source_record_ref`; only connects the two). `delete` with `hard_delete=True` is a `purge` |
| `latency` | `synchronous` writes now (201). `asynchronous` and `batch` queue the write, `staged` parks it, `seeded` only logs it and writes no data (all 202). Anything else, such as `sync`, fails with a 500 whose text is lost. Use `synchronous` unless the user wants a queued write |
| `source_record_ref` | your key for the record in `system`. Must be text: `None` answers 400. `''` and `'0'` mean "no key" |
| `data` | a dict (one write), or a non-empty list (a bundle, below). Case in the keys doesn't matter |
| `**kwargs` | `tenant_id`, `app_slug`, `core_record_id` (UUID), `hard_delete`, `version_token`, `require_fww_lock`, `force_fww_override`, `source_change_ref`, `force_source_change`, `parent_tx_id` (UUID), `bundle_id` (UUID), `bundle_seq`, `group_id` (UUID), `direct_write`, `enforce_not_null`, `enforce_unique`, `suppress_events`, `return_record`. Others are dropped, and so is any whose value is `None` |

`data` must hold JSON values: convert dates and decimals first (`references/pivotly-api-auth.md`, Transport).

```python
result = api.data_write('customer', 'crm', 'upsert', 'synchronous', 'C-1001', {'name': 'Acme'})
message = result.get('message') or ''
if result['meta'].get('skipped'):
    print('Nothing written:', message)
elif 'first write wins' in message:
    print('Some values were left out:', message)
```

**How Core finds the record.** It uses the first of these that applies:

1. `core_record_id`, when given;
2. `source_record_ref`, but **only when the domain has `xref_enabled` and `system` isn't `core`**;
3. the domain's unique attributes in `data` (text ignores case).

When nothing matches, `upsert` inserts; `update`, `delete` and `purge` answer 404 `Target record not found for update or delete`. So on a domain without `xref_enabled`, or with the system `core`, repeating an `upsert` whose `data` holds no unique attribute adds **another** record. Ask the user about this before you call an upsert safe to repeat.

**What comes back:**

- `synchronous`: `data` holds the written columns plus `id` and `core_record_id`. `meta` holds `tx_id`, `core_record_id`, `transaction_type_performed`, `resolved_via`, `skipped`, `version_changed`, `version`, `version_token`, `records_processed` and more.
- `synchronous` with `return_record=True` (single writes only): `data` is `{'record': <as domain_read gives it>, 'read_view': <dict or None>}`. When the run identity can't read the record, or it is deleted now, both are `None` and `meta['return_record_unreadable']` is `True`. If the read fails, `data` stays as above and `meta['return_record_failed']` is `True`. A bundle, any other `latency`, and some skipped writes ignore `return_record`.
- Any other `latency`: `data` is `{}` and `meta['tx_id']` names the transaction. **The 202 only means the write was accepted; it can still be refused.** Check `api.transaction_get(tx_id)` (`references/pivotly-api-platform.md`).

**A success can mean nothing was written.** Then `meta['skipped']` is `True` and `message` says why:

- `No inputs were provided that match the domain schema`: no key of `data` is an attribute of the domain;
- `skipping because no writeable columns were being set`: the record already holds every value, or the run identity may not write those columns;
- `source_change_ref already processed (stored: <ref>, inbound: <ref>)`;
- `No operation: already deleted`. On a domain with `xref_enabled`, a second delete answers 409 instead, unless `system` is `core`.

**Values can be left out of a write that succeeds:**

- Keys the domain doesn't have, and columns the run identity may not write, are dropped without an error.
- An empty text (`''`) is stored as null. In an insert, a required attribute with `''` counts as missing.
- A first-write-wins attribute (conflict rule `fww`, on a domain with `track_versions`) is changed by an `update` or `upsert` only when you pass the record's current `version_token` from `domain_read`; or, on a domain with `xref_enabled`, when `system` (not `core`) wrote the newest version or confirmed it with `set_egress_record_status`; or when `system` is `core` and you pass `force_fww_override=True`. Otherwise the other values are written, and `message` ends with `first write wins columns dropped from update: <names>`. With `require_fww_lock=True` nothing is written: 409 `First-write-wins lock could not be acquired`.

**Bundles.** A list `data` is one unit of at most 1000 elements: one refused element undoes all. The 400 then says only `... err_msg: BUNDLE_FAILED. ...`, not which element; write them one by one to find out. The answer has no result per element, so a skipped one doesn't show. A plain dict element uses the call's own `source_record_ref`, so several plain elements all name the **same** record. Give each element its own key:

```python
api.data_write('customer', 'crm', 'upsert', 'synchronous', '', [
    {'_parameters': {'source_record_ref': 'C-1001'}, '_data': {'name': 'Acme'}},
    {'_parameters': {'source_record_ref': 'C-1002'}, '_data': {'name': 'Bolt'}},
])
```

**Related records in the same call.** The key `_expands` in `data` is a dict of related domain slug to a **list** of records (anything but a list is ignored without an error). With a published relationship that points to the main domain, Core fills in the link. Related records use the call's own parameters too, so give each its own key, and don't pass `core_record_id` in such a call:

```python
api.data_write('order', 'crm', 'upsert', 'synchronous', 'SO-1', {
    'status': 'open',
    '_expands': {'order_line': [
        {'_parameters': {'source_record_ref': 'SO-1-1'}, '_data': {'sku': 'A-1', 'quantity': 2}},
        {'_parameters': {'source_record_ref': 'SO-1-2'}, '_data': {'sku': 'B-7', 'quantity': 1}},
    ]},
})
```

- One refused related record undoes everything (400 `... err_msg: COMPOUND_FAILED. ...`, without saying which). But when the **main** record is refused, the related records can still have been written, with an empty or broken link. To avoid that, write the main record in its own call first.
- The answer is about the main record only: `meta['skipped']` can be `True` although related records were written.

**Errors to expect:**

| Text | Cause |
|---|---|
| 400 `Schema validation` with details | a parameter of the wrong shape |
| 400 `NOT_NULL: <attribute> is required` | an insert without a required attribute |
| 400 `... err_code: <code>. err_msg: <text>. err_detail: <detail>` | Core refused the write; read `err_msg`: `CONFIG_NOT_FOUND: domain` (not published), `TENANT_REQUIRED` (pass `tenant_id`), `AMBIGUOUS_UNIQUE_TARGET` (unique attributes point to different records) |
| 403 `You don't have permission to add records to <domain>` (or `change records in`, `delete records from`, ...) | a permission to grant |
| 403 `... err_msg: ROW_SCOPE_DENIED. err_detail: <operation>:<before or after>` | the run identity's row rules don't cover the record as stored (`before`) or as it would become (`after`); nothing is written |
| 403 `event suppression requested but not authorized (suppress_events_access)` | `suppress_events=True` without that right; nothing is written |
| 409 `Record already exists for the unique value` | a duplicate |
| `... too many 500 error responses` | often a rule set that blocks the write. To read its message, send the write once with latency `asynchronous` and look at its transaction |

### `insert`, `update`, `delete`, `upsert` (writes)

```text
api.insert(domain, system, latency, source_record_ref, data, **kwargs) -> dict
api.update(domain, system, latency, source_record_ref, data, **kwargs) -> dict
api.delete(domain, system, latency, source_record_ref, data, **kwargs) -> dict
api.upsert(domain, system, latency, source_record_ref, data, **kwargs) -> dict
```

Each is `data_write` with `operation` set to its own name; everything above applies, skipped writes included.

```python
api.upsert('customer', 'crm', 'synchronous', 'C-1001', {'name': 'Acme Ltd'})
```

- `delete` still needs `data`. `{}` is enough with `core_record_id`, or when the domain has `xref_enabled` and `system` isn't `core`. Otherwise put the domain's unique attributes in it, or Core finds no record.
- A deleted record stays in the domain as deleted; `undelete` brings it back.
- **A delete also removes the record's attachments,** and every file that no other record uses. `undelete` doesn't bring those back. `meta['attachment_cleanup']` holds the counts. Say this in the side-effect list.

### `core_hard_delete` (writes, permanent)

```text
api.core_hard_delete(domain, system, latency, source_record_ref, **kwargs) -> dict
```

`data_write` with `operation='purge'` and `data={}`. It removes the record for good, with its links to other systems, its attachments, and the files no other record uses. `undelete` can't bring it back. Call it out in the confirmation.

- Core can find the record only by `core_record_id`, or by `source_record_ref` when the domain has `xref_enabled` and `system` isn't `core`. Otherwise 404 `Target record not found for update or delete`.
- Without the right to delete permanently: 403 `You don't have permission to permanently delete records from <domain>`.

```python
api.core_hard_delete('customer', 'crm', 'synchronous', 'C-1001')
```

### `domain_read`

```text
api.domain_read(domain, system, tenant_id=None, filters=None, select_cols=None, sort_col=None,
                sort_dir='asc', limit=25, offset=0, record_status=1, **kwargs) -> dict
```

`POST /api/v3/core-data-read`. Permission: decided by Core for the run identity.

- **`limit` is the size of one page, 25 by default.** It has no maximum, and `hard_cap` doesn't limit it. One call is one page: anything past it is left out with no error.
- `sort_col` is one column (default `id`); `sort_dir` is `asc` or `desc`. `select_cols` empty means all columns the run identity may read. A multi-tenant domain needs `tenant_id`.
- **`record_status` is dropped by the backend.** Use `include_deleted_records=True`.
- Other keyword arguments it accepts: `app_slug`, `read_view`, `read_view_join` (`left`, `inner`), `expands`, `max_expand_items`, `max_depth`, `count_mode` (`none`, `estimate`, `exact`, `auto`), `read_from` (`current`, `archive`), `include_deleted_records`, `hard_cap`, `force_meta`, `require_order`. SDK defaults: `expands=[]`, `max_expand_items=0`, `max_depth=1`, `count_mode='auto'`, `read_from='current'`, `include_deleted_records=False`, `hard_cap=10000`, `force_meta=True`, `require_order=False`.
- Returns: `data` is the list of rows; `meta` holds `has_more`, `total_records`, `count_mode`, `page` (starts at 1), `page_size` and `message`. **`total_records` can be an estimate** above about 1000 records; pass `count_mode='exact'` when the number matters.

**Filters** are `{attribute: value}`; a record must match every entry. Names and text ignore case.

| Value | Matches |
|---|---|
| text, a number or a bool | that value. Text with `*` or `?` is a pattern: `'Ac*'` finds `Acme` |
| `None` | an empty (null) attribute |
| a list | any value in it. Never send an empty list: the read fails with a 500 |
| a dict of operators | every operator in it: `eq`, `neq`, `gt`, `gte`, `lt`, `lte`, `between` (`[low, high]`, both ends count), `like` (`*` and `?`), `not_in` (a list), `is_null` / `is_not_null` (`True`), `contains` (JSON and list attributes only), `contained_by` (JSON only) |

- **An unknown operator is ignored, so the read comes back unfiltered.** There is no `in`: write `{'status': ['open', 'new']}`, not `{'status': {'in': [...]}}`. `contains` on a text attribute is ignored too; use `like`.
- `neq` and `not_in` leave out records where the attribute is empty.
- Deleted records are left out, unless you pass `include_deleted_records=True` or filter on `is_deleted` or `deleted_at`.

```python
page = api.domain_read('customer', 'crm', limit=100,
                       filters={'status': ['active', 'new'], 'amount': {'gte': 100}})
rows = page['data']
```

**Every record, page by page.** Sort on `id`, raise `offset` by the page size, and stop on `meta['has_more']`:

```python
offset, size = 0, 500
while True:
    page = api.domain_read('customer', 'crm', sort_col='id', limit=size, offset=offset)
    for row in page['data']:
        print(row['id'])
    if not page['meta']['has_more']:
        break
    offset += size
```

Sorting on a column with equal values can make pages repeat or miss records. When records can be deleted while you read, leave `offset` out and send `filters={'id': {'gt': <the last id>}}` for the next page. If you stop early on purpose, print that more records exist.

**Related records (`expands`).** Each entry adds a key with the related records to every row.

- The SDK's defaults switch it off: any entry fails with 400 `Too many expansions (max 0)`, and `max_depth=1` adds nothing. Pass both `max_expand_items` (at least the number of entries) and `max_depth=2`.
- **One entry brings back at most 50 related records for the whole page, not per row.** The rest are left out with no error, and no argument raises the number. So use it only when each row has one related record (an order's customer), with `limit` 50 or less.
- Keep the attribute that links the two domains in `select_cols` and in the entry's `select`, or the key comes back empty.
- An entry is a domain name, or a dict with `alias` (required; the key in the row), `domain`, and optionally `select`, `order` (`{'by': ..., 'dir': ...}`), `cardinality` (`one` or `many`) and `join` (`{'on': {'target_col': ..., 'base_col': ...}}`). Without `join` the domains need a published relationship, else 400 `Expansion '<name>': no published relationship found and no join condition specified.`
- When the run identity may not read the related domain, the key holds `[]` or `None`, with no error.

```python
page = api.domain_read('order', 'crm', limit=50,
                       expands=['customer'], max_expand_items=1, max_depth=2)
```

For many related records per row, read the related domain itself with the ids of the page:

```python
page = api.domain_read('customer', 'crm', limit=100)
ids = [row['id'] for row in page['data']]

contacts, offset = [], 0
while ids:
    part = api.domain_read('contact', 'crm', filters={'customer_id': ids},
                           limit=500, offset=offset)
    contacts.extend(part['data'])
    if not part['meta']['has_more']:
        break
    offset += 500
print(len(contacts), 'contacts of', len(ids), 'customers')
```

**Errors to expect:** 400 `READ_ACCESS_DENIED` (no read access to the domain; a 400, not a 403); 400 `READ_COL_NOT_AUTHORIZED: filters reference unreadable column "<column>" on domain "<domain>"` (unknown or unreadable attribute; the same check covers `select_cols` and `sort_col`); 400 `TENANT_REQUIRED`; 400 with the database's own text (a filter value of the wrong type); 403 `domain disabled`. A domain that doesn't exist or isn't published fails with a 500, so the text is lost.

### `domain_egress` (writes)

```text
api.domain_egress(domain, system, tenant_id=None, filters=None, select_cols=None, sort_col=None,
                  sort_dir='asc', limit=25, offset=0, record_status=1, **kwargs) -> dict
```

`POST /api/v3/core-data-egress`. Permission: decided by Core. Use it **only** to hand changes to another system; `system` is the one that receives them (`core` is refused: 400 `EGRESS_CORE_BLOCKED`). To look at data, use `domain_read`.

**Every call writes.** It stores a batch and one egress record for every record it reads, and it can move the stored cursor of that domain and system:

| `sync_mode` | Starts | Moves the cursor |
|---|---|---|
| `incremental` (the SDK's default) | after the stored cursor | yes, to the last change it read |
| `resume` | after `resume_after_tx` (a UUID; without it 400 `EGRESS_MISSING_WATERMARK`) | yes, to the last change it read |
| `full` | at the first record, every time | no |

- An exploratory `incremental` or `resume` call makes the next real sync skip those changes. `full` leaves the cursor alone but still stores each record's version, so a later `change_detection='version'` call leaves those versions out. To go on after a first `full` batch, send `sync_mode='resume'` with `resume_after_tx=meta['ending_tx_id']` and the same `change_detection`; that moves the cursor.
- **The cursor moves before the script has used the records.** To be able to read a batch again, take the cursor with `get_egress_cursor` before the call, then send `sync_mode='resume'`, `resume_after_tx=<that cursor>`, `change_detection='none'` and `skip_self_updates=False`.
- There is one cursor per domain and system. A call with `filters` moves it past the changes the filter left out.
- **Deletions aren't sent by default,** and the cursor still moves past them, so the other system keeps records that are gone here. Pass `include_deleted_records=True` from the first call on and look at `is_deleted` in every record. A deleted record can arrive that was never sent before. With `change_detection='hash'` the deletion of a record sent before is left out even then, and a record deleted for good is never sent. To find missed deletions: `domain_read` with `filters={'is_deleted': True}`.
- **A retry gives the next batch:** after a timeout the SDK calls again, and the script never sees the first batch. The method takes no `timeout`, so call it on `PivotlyAPI(timeout=120)`.

Other arguments: `limit` is the batch size (`batch_size_req` wins). `change_detection` is `version`, `hash` or `none` (default `none` for `full`, else `version`). `skip_self_updates` leaves out records only `system` itself changed (default `False` for `full`, else `True`). `hard_cap` is the most records one call reads (default 1100). `update_egress_record_status=True` marks every sent record `success` at once. `sort_col`, `sort_dir`, `offset`, `record_status` and `expands` have no effect.

`meta` holds `egress_count`, `egress_skipped_count`, `starting_tx_id`, `ending_tx_id`, `batch_id`, `batch_size_req`, `sync_mode`, `change_detection` and `hard_cap_reached`. One call is one batch, and `data` can be empty while more changes wait. Call again until `data` is empty **and** `hard_cap_reached` is `False`:

```python
from pivotly import PivotlyAPI

client = PivotlyAPI(timeout=120)
while True:
    batch = client.domain_egress('customer', 'erp', limit=200, include_deleted_records=True)
    for record in batch['data']:
        if record['is_deleted']:
            print('delete', record['id'])
        else:
            print('send', record['id'])
    if not batch['data'] and not batch['meta']['hard_cap_reached']:
        break
```

Cursors, batches and record status: `references/pivotly-api-integration.md`.

### `view_query`

```text
api.view_query(view_name) -> dict
```

- `GET /api/v3/views/{view_name}`. Letters, digits, `_` and `-` only, else 400 `View name must contain only alphanumeric characters, underscores, and dashes`. No route-level permission.
- With the slug of a published data view, it runs that view with no arguments (Core decides access). Otherwise it reads the database view of that name; none gives 404 `View or function '<view_name>' not found`.
- `data` is **all** rows, with no page and no count; the columns are the view's own, so print one row in a test run first. A database view comes back whole, whatever its size.

```python
rows = api.view_query('vw_open_orders')['data']
```

### `data_view_execute`

```text
api.data_view_execute(slug, parameters=None) -> dict
```

- `POST /api/v3/data-views/{slug}/execute`. Permission: decided by Core.
- `slug` is exactly as stored. New data views start with `dvw_`; older ones can start with `dvw-`. Ask for it; don't convert one into the other.
- It returns **every row** in `data`; `meta` is empty. The columns are the view's own: print one row in a test run first.
- **A parameter the view doesn't declare is ignored without an error,** so a misspelled name gives rows nobody asked for. A view published as a plain view ignores all parameters. A missing required parameter, or a value of the wrong type, fails with a 500.
- Errors: 400 `Data view "<slug>" returns more than <n> rows, ...` (100,000 by default); 403 `user lacks read_access on data_set "<slug>"` or `user has no readable output columns on data_set "<slug>"`; 404 `No published data view found for slug "<slug>". Publish the data view first.`

```python
rows = api.data_view_execute('dvw_open_orders', {'p_status': 'open'})['data']
```

To read one page, use `call`. The route takes `limit` (1–1000), `offset`, `count_mode` and `filters`; `offset` and `count_mode` need `limit`. Pages can repeat or miss rows unless the view sorts its own rows.

```python
from pivotly import call

page = call('/api/v3/data-views/dvw_open_orders/execute',
            data={'parameters': {'p_status': 'open'}, 'limit': 500, 'offset': 0})
print(len(page['data']), page['meta']['has_more'])
```

## Files and attachments

### `folder_contents`

```text
api.folder_contents(folder_id, storage_location=None, search_keyword=None, folders_only=False,
                    page=0, page_size=50) -> dict
```

- `GET /api/v3/files/folders/{folder_id}/contents`. Permission: `folder.list` plus READ access on the folder.
- `folder_id` is the folder's UUID, or `root`. `search_keyword` matches part of the name, in this folder only.
- `data` is a list of entries: `id`, `recordType` (`folder` or `file`), `logicalName`, `folderId`, `folderPath`, `mimeType`, `size`, `storageLocation`, `createdAt`, `modifiedAt` and others. Folders come first.
- **No `pagination` and no total; at most 200 entries per call.** Read on until a page has fewer than `page_size`:

```python
files, page = [], 0
while True:
    entries = api.folder_contents(folder_id, page=page, page_size=200)['data']
    files.extend(e for e in entries if e['recordType'] == 'file')
    if len(entries) < 200:
        break
    page += 1
print(len(files), 'files')
```

SDK errors: `ValueError: 'folder_id' is required`, `ValueError: 'page' is zero-based and cannot be negative, got <page>`, `ValueError: 'page_size' must be between 1 and 200, got <page_size>`.

### `file_get`

```text
api.file_get(file_id) -> dict
```

- `POST /api/v3/files/read-base64`. Permission: `folder.download` with READ access on the file's folder (else 403 `You do not have access to this folder`). A missing file: 404 `File not found`.
- `data` is `{file_id, logical_name, mime_type, size, content_base64}`.
- Raises `FileTooLargeError: file '<id>' base64 payload exceeds 8388608 bytes` when the base64 text is over `FILE_READ_MAX_BYTES` (8 MiB, a file of about 6 MiB). The file was already downloaded by then. `from pivotly import FileTooLargeError`. For a larger file, use `download_file`.

```python
import base64

env = api.file_get(file_id)
raw = base64.b64decode(env['data']['content_base64'])
```

### `file_save` (writes)

```text
api.file_save(folder_path, filename, content_base64, content_type, storage_location=None) -> dict
```

- `POST /api/v3/files/write-base64`. Permission: `folder.create` with WRITE access on the deepest existing folder of `folder_path` (else 403 `You do not have access to this folder`). Missing folders are created.
- An empty `folder_path` is the root. `storage_location` defaults to `fsl-local`; only slugs starting with `fsl-local` work. Decoded content up to 50 MB.
- `content_base64` is standard base64 with its `=` padding. The URL-safe kind (`base64.urlsafe_b64encode`, with `-` and `_`) is refused.
- `data` is `{file_id, logical_name, mime_type, size, folder_id, folder_path, storage_location}`.
- **It never replaces a file:** a name the folder already has answers 409 `File already exist in storage location folder`. Put a date or time in the name. After a lost answer, that 409 can also mean the first attempt saved the file: look with `folder_contents` before saving under another name.
- 400: `content_base64 is not valid base64`, `Decoded content exceeds the 50 MB limit`, `content_base64 decoded to empty content`, `Unknown storage_location: <slug>`, `Only local storage locations are supported by this endpoint`. 413 `Request body is too large`: the whole request is over 70 MB.

```python
import base64

data = base64.b64encode(csv_text.encode('utf-8')).decode('ascii')
saved = api.file_save('exports/daily', 'customers.csv', data, 'text/csv')['data']
```

### `download_file` (returns `bytes`, not the envelope)

```text
api.download_file(url) -> bytes
```

- `GET <url>` exactly as given, with the run identity header. **Only for Pivotly file URLs,** such as a report's `downloadUrl` or the URL in the sample. For any other host use `HttpConnector` or `requests`.
- Permission: `folder.download` plus READ access on the file's folder.
- No size limit, but **the whole file is in memory**, so keep it well below the run's 1 GiB. `file_get` holds the whole file too.
- Raises `ValueError: url must be a non-empty string`, or `requests.exceptions.HTTPError: Failed to download file: <requests message>`.

```python
content = api.download_file(f'{api.api_url}/api/v3/files/{file_id}/download')
```

### `data_attachment_save` (writes)

```text
api.data_attachment_save(domain, core_record_id, filename, content_base64, content_type) -> dict
```

- `POST /api/v3/attachments/{core_record_id}/{domain}/save`. Permission: `attachment.create`. It stores the file, then attaches it to the record.
- The domain must be published, and the record must exist and not be deleted. `core_record_id` is a UUID (else 400 `Core Record ID must be a valid UUID`).
- **All attachments of a domain share one folder, so a file name works only once, even for different records.** Put the record's id in the name.
- The content isn't checked: text that isn't valid base64 is stored as a broken file.
- `data` is `{message, fileId, coreRecordId, domain}`.
- **A used name, a missing or deleted record and an unpublished domain all answer 500,** so the script sees only `... too many 500 error responses`. A failed call can also leave the file behind. Use a new name when you call again.

```python
name = f'{record_id}-contract.pdf'
saved = api.data_attachment_save('customer', record_id, name, pdf_b64, 'application/pdf')['data']
print(saved['fileId'])
```

The route also takes `parent_folder` and `sub_folder`, which the method can't send. With `call`, each record can have its own folder, so names repeat only within one record:

```python
from pivotly import call

call(f'/api/v3/attachments/{record_id}/customer/save', data={
    'filename': 'contract.pdf',
    'content_base64': pdf_b64,
    'content_type': 'application/pdf',
    'sub_folder': record_id,
})
```
