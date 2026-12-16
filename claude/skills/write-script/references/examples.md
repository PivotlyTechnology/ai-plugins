# Worked scripts (doc §10)

Read this when drafting a script that resembles one of these jobs, to start from a shape that already passes the gate. Each script is complete and follows the skill's rules: allowed imports only; `api` (and `call` for a route no method covers) for Pivotly; `get_privileged_secret`, `get_env_variable` and `from_connection` called by their literal names near the top; vendor URLs as literals or module constants; run-to-run values through `declare_param`; one JSON summary on stdout, printed with `default=str` where a value can be a date or a decimal. Each comes with the `param_inputs` to send and the side effects to list in the confirmation.

Hosts such as `api.orders.example.com` and `smtp.example.com` stand for the user's vendor hosts; slugs such as `crm`, `warehouse-pg` or `ops-slack` stand for the user's own items. Replace them with the real values; never invent a slug the user didn't give.

**Before you use 2, 3 or 8 (they write records):** the domain needs `xref_enabled` and a system other than `core`, or a unique attribute among the values sent. Without either, Core can't find the record from an earlier run, so **every run adds new records**. Ask the user.

## 1. Read with parameters, return a summary

```python
import json
from pivotly import declare_param, TEXT, INTEGER

region = declare_param('region', TEXT)
limit = declare_param('limit', INTEGER)

page = api.domain_read('customer', 'crm', filters={'region': region}, limit=limit)
rows = page['data']

print(json.dumps({
    'region': region,
    'count': len(rows),
    'more': page['meta']['has_more'],
    'names': [row.get('name') for row in rows],
}))
```

- It reads one page; `more` says whether the region has customers that aren't in the answer. To read every page, use the loop of example 6.
- `param_inputs`: `[{"name": "region", "value": "emea", "data_type": "text"}, {"name": "limit", "value": 50, "data_type": "integer"}]`
- Side effects: none (read only).

## 2. Vendor API into Pivotly, with a secret

```python
import json
from pivotly import get_privileged_secret
from connectors import HttpConnector

VENDOR_URL = 'https://api.orders.example.com'

api_key = get_privileged_secret('orders-api-key')  # first, while the token is fresh

http = HttpConnector(timeout=20)   # below the script's own 30 seconds
resp = http.request('GET', f'{VENDOR_URL}/v1/orders',
                    params={'status': 'open'},
                    headers={'Authorization': f'Bearer {api_key.get_raw()}'})
if not resp.ok:
    raise RuntimeError(f'Orders API answered {resp.status_code}')

written = skipped = partial = 0
for order in resp.body.get('orders', []):
    result = api.upsert('order', 'shop', 'synchronous', str(order['id']), {
        'number': order.get('number'),
        'total': order.get('total'),
        'status': order.get('status'),
    })
    if result['meta'].get('skipped'):
        skipped += 1
    else:
        written += 1
    if 'first write wins' in (result.get('message') or ''):
        partial += 1   # Core left out one of the values

print(json.dumps({'written': written, 'skipped': skipped, 'partial': partial}))
```

- `skipped` counts the orders Core left alone, usually because the record already holds the same values. `partial` counts the orders where Core left out one or more of your values because of a first-write-wins rule; `message` names them.
- `HttpConnector` doesn't raise on a 4xx or 5xx, so the script checks `resp.ok`. Its timeout of 20 seconds stays below the script's own 30.
- It reads one page of the vendor's answer. If the vendor pages its orders, read every page first.
- The gate reads `f'{VENDOR_URL}/v1/orders'` as another host (a module constant plus a path), so the `Authorization` header is allowed there. It would be refused on a URL built from a run-time value.
- `param_inputs`: none. Don't call `declare_param` in a script that takes none.
- Side effects: `api.upsert` on `order` / `shop`, once per vendor order. The secret `orders-api-key` must be approved for this script.

## 3. A database through a connection (a small number of rows)

```python
import json
from datetime import date
from pivotly import declare_param, TEXT
from connectors import PostgresConnector

since = date.fromisoformat(declare_param('since', TEXT))  # a bad date fails here, before any call

db = PostgresConnector.from_connection('warehouse-pg')  # early: the token lasts 60 s
try:
    rows = db.query(
        'SELECT id, name, email FROM customers WHERE updated_at > %s',
        [since],
    )
finally:
    db.close()

written = skipped = partial = 0
for row in rows:
    result = api.upsert('customer', 'warehouse', 'synchronous', str(row['id']),
                        {'name': row['name'], 'email': row['email']})
    if result['meta'].get('skipped'):
        skipped += 1
    else:
        written += 1
    if 'first write wins' in (result.get('message') or ''):
        partial += 1   # Core left out one of the values

print(json.dumps({'since': since.isoformat(), 'read': len(rows),
                  'written': written, 'skipped': skipped, 'partial': partial}))
```

- Every row is one call. For many rows, or to go on where the last run stopped, use example 8.
- Both values sent here are text. Convert a date or a decimal from the database first, for example with `row['updated_at'].isoformat()` or `str(row['total'])`.
- Use query parameters, never string formatting, for values in SQL. `%s` is right for PostgreSQL (values in a list) and MySQL (values in a tuple). SQL Server, SQLite, Oracle and Snowflake have other placeholders (table in `references/connectors.md`).
- `param_inputs`: `[{"name": "since", "value": "2026-12-01", "data_type": "text"}]`
- Side effects: `api.upsert` on `customer` / `warehouse`, one per row. The database is only read.

## 4. A Slack message through the gate, with a variable and a connection

```python
import json
from pivotly import apply_gate, get_env_variable, NotificationBlockedError
from connectors import SlackConnector

channel = get_env_variable('ops-slack-channel')       # the channel's id; not cached: keep it
slack = SlackConnector.from_connection('ops-slack')   # resolve early

def log_gate(assessment):
    api.app_event_log({
        'eventType': 'notification_gate_evaluated', 'eventCategory': 'notification',
        'severity': 'info', 'sourceService': 'late-orders',
        'message': f"Slack channel {channel}: {assessment.get('action')}",
    })

try:
    page = api.domain_read('order', 'shop', filters={'status': 'late'}, limit=1, count_mode='exact')
    late = page['meta']['total_records']
    summary = {'late_orders': late, 'posted': False}
    _, text, _, to, _, _, gate = apply_gate(
        api.notification_gate_evaluate, log_gate, 'webhook',
        [channel], [], [], '', f'{late} orders are late', None)
except NotificationBlockedError as err:
    summary['reason'] = str(err)
else:
    if channel in to:
        slack.post_message(channel, text=text)
        summary['posted'] = True
    else:
        summary['reason'] = gate.get('message')   # another address took the channel's place
finally:
    slack.close()

print(json.dumps(summary))
```

- **The script asks the gate itself,** because no connector does. A chat channel has no type of its own there, so it goes in as a `webhook` with its id.
- **When the gate blocks,** nothing is posted and the run still succeeds. The output says why: `{"late_orders": 3, "posted": false, "reason": "Notification blocked: NOTIFICATION_MODE is disabled"}`. That is also the answer of an environment where nobody set the mode.
- **When the gate puts another address in its place,** that address may not be a Slack channel, so the script doesn't post either. `reason` then counts the recipients, with `1 global reroute` or `1 per-entry reroute`.
- **In a restricted environment,** the message goes through only when the allow list has a `webhook` entry with exactly this id, and that entry names no other address.
- It posts the text that `apply_gate` returned, never its own.
- The script needs only the number, so it asks for one record and an **exact** count. Counting the rows of one page would stop at `limit`.
- A post that Slack refuses ends the run with a traceback. `references/errors.md` shows how to read the error's code.
- `SlackConnector` resolves its connection again if Slack rejects the token. That fails once the connection token has expired (60 seconds), so post early.
- `param_inputs`: none.
- Permissions: `setting.view` for the gate, and the admin-log create permission for the event (`references/messaging.md`). Without the second one, only the event is missing.
- Side effects: `slack.post_message` (a message to the channel in `ops-slack-channel`), and `app_event_log`, which writes the gate's answer to the event log.

## 5. An e-mail through the notification gate

```python
import json
from pivotly import declare_param, ARRAY, send_email, get_privileged_secret, NotificationBlockedError

recipients = declare_param('recipients', ARRAY)
smtp_password = get_privileged_secret('smtp-password')  # right after the inputs

page = api.domain_read('invoice', 'erp', filters={'status': 'overdue'}, limit=200,
                       count_mode='exact')
rows, total = page['data'], page['meta']['total_records']
lines = [f"{row.get('number')}: {row.get('amount')}" for row in rows]
if total > len(rows):
    lines.append(f'... and {total - len(rows)} more')
body = '\n'.join(lines)

try:
    result = send_email(
        api,
        to=recipients,
        subject=f'{total} overdue invoices',
        body=body or 'No overdue invoices.',
        smtp_config={
            'host': 'smtp.example.com',
            'port': 587,
            'user': 'reports@example.com',
            'pass': smtp_password.get_raw(),
        },
    )
    print(json.dumps({'sent': True, 'recipients': result['recipients'],
                      'gate': result['gate']['action'],
                      'dropped': result['gate']['droppedRecipients']}))
except NotificationBlockedError as e:
    print(json.dumps({'sent': False, 'blocked': str(e)}))
```

- The mail lists at most 200 invoices and says how many more there are. `dropped` names the people the gate left out: `sent` is `true` for them too.
- `param_inputs`: `[{"name": "recipients", "value": ["finance@example.com"], "data_type": "array"}]`
- The run identity needs `setting.view` for the gate check.
- The SMTP host and user here are literals to keep the sample short. Keep them in `env` variables (`get_env_variable`, at the top) when they differ per environment. The password always comes from a secret.
- Side effects: `send_email` to the given recipients (possibly restricted or blocked by the gate, which also logs an event).

## 6. A CSV report of every record, saved to Pivotly files

```python
import base64
import csv
import io
import json
from datetime import date
from pivotly import declare_param, TEXT

folder = declare_param('folder', TEXT)

buf = io.StringIO()
writer = csv.writer(buf)
writer.writerow(['id', 'name', 'email'])

count, offset, size = 0, 0, 500
while True:
    page = api.domain_read('customer', 'crm', sort_col='id', limit=size, offset=offset)
    for row in page['data']:
        writer.writerow([row.get('id'), row.get('name'), row.get('email')])
    count += len(page['data'])
    if not page['meta']['has_more']:
        break
    offset += size
text = buf.getvalue()

filename = f'customers-{date.today().isoformat()}.csv'
content = base64.b64encode(text.encode('utf-8')).decode('ascii')
saved = api.file_save(folder, filename, content, 'text/csv')['data']

print(json.dumps({'file_id': saved['file_id'], 'rows': count}))
```

- The loop sorts on `id`, so the pages don't overlap. One read with a high `limit` would drop the rest without an error.
- The date in the name avoids 409 `File already exist in storage location folder` on a daily run; a second run on the same day still hits it.
- `param_inputs`: `[{"name": "folder", "value": "reports/customers", "data_type": "text"}]` (empty saves to the root).
- The script builds the file in memory. A file written to the working directory would be lost.
- Side effects: `api.file_save` creates a new file `customers-<date>.csv` in the given Pivotly folder, and the folder itself when it doesn't exist yet.

## 7. Reading the status of a failed Pivotly call

A `PivotlyAPI` error has no response of its own. The backend's answer is on the error's cause (`references/errors.md`):

```python
import json
import requests
from pivotly import declare_param, TEXT

target_job_id = declare_param('target_job_id', TEXT)

try:
    job = api.job_get(target_job_id)['data']
except requests.exceptions.HTTPError as err:
    response = getattr(err.__cause__, 'response', None)
    if response is None or response.status_code != 404:
        raise
    print(json.dumps({'found': False, 'reason': response.json().get('message')}))
else:
    print(json.dumps({'found': True, 'status': job.get('status'), 'result': job.get('result')}))
```

- `param_inputs`: `[{"name": "target_job_id", "value": "<job UUID>", "data_type": "text"}]`. The id must be a UUID; an unknown one answers 404 `Job not found`.
- `result` says whether the job worked. A `status` of `complete` only says that it ended.
- Side effects: none.

## 8. Loading the changes since the last run

Reads the rows that changed since the last run from Postgres and loads them in batches of 500. A stored cursor remembers how far the script came.

```python
import json
import uuid
from pivotly import call
from connectors import PostgresConnector

DOMAIN, SYSTEM = 'customer', 'crm'
SIZE = 500

db = PostgresConnector.from_connection('crm-db')  # early: the token lasts 60 s
try:
    row = api.get_ingest_cursor(DOMAIN, SYSTEM)['data']
    cursor = row.get('cursor') or {}  # empty on the first run
    after = [cursor.get('updated_at', '1970-01-01T00:00:00+00:00'), cursor.get('id', 0)]

    loaded = 0
    while True:
        rows = db.query(
            'SELECT id, name, email, updated_at FROM customers '
            'WHERE (updated_at, id) > (%s, %s) ORDER BY updated_at, id LIMIT %s',
            after + [SIZE],
        )
        if not rows:
            break

        batch_id = str(uuid.uuid4())
        api.ingest_batch_create('job', 'upsert', DOMAIN, SYSTEM, batch_id, id=batch_id)
        api.ingest_record_stage(batch_id, {'records': [
            {'raw_record': {'source_record_ref': str(r['id']),
                            'name': r['name'], 'email': r['email']}}
            for r in rows
        ]})
        api.ingest_batch_execute(batch_id, timeout=300)

        batch = call(f'/api/v3/ingest/batches/{batch_id}', method='GET')['data']
        if batch['recordCountSuccess'] != batch['recordCountTotal']:
            raise RuntimeError(f"Batch {batch_id}: loaded {batch['recordCountSuccess']} "
                               f"of {batch['recordCountTotal']} records")

        after = [rows[-1]['updated_at'].isoformat(), rows[-1]['id']]
        api.save_ingest_cursor(DOMAIN, SYSTEM, {'updated_at': after[0], 'id': after[1]})
        loaded += len(rows)
finally:
    db.close()

print(json.dumps({'loaded': loaded, 'cursor': after}, default=str))
```

- **The cursor holds `updated_at` and `id`.** Several rows can share one `updated_at`: with the timestamp alone, `>` skips the ones past the page limit, and `>=` can read the same page forever.
- **The cursor is saved only after the counts were compared,** because `ingest_batch_execute` answers success even when Core refused records. When the counts differ, the run fails and the next run starts with the same page. A warning stops it too. `references/pivotly-api-integration.md` shows how to list the refused records and the reasons. Values the run identity may not write don't show in the counts.
- **The source's id goes in `source_record_ref`.** Core reads a key named `id` as the UUID of its own record.
- **Every page is a new batch with an id made by the script,** so a repeated create changes the same batch and the counts stay right.
- **The source needs** an `updated_at` that changes with every change and is never empty, and here an `id` column of the type `integer` or `bigint`. Another kind, such as a UUID or a `numeric`, must go into the cursor as text, with `str(...)`, and needs its own start value instead of 0.
- **Another database than PostgreSQL:** MySQL also uses `%s`, but with a tuple. SQL Server, Oracle and SQLite need other placeholders. Expect more differences, and test them: SQL Server and Oracle normally know neither the row comparison `(updated_at, id) > (...)` nor `LIMIT`, and SQLite usually returns `updated_at` as text, which has no `.isoformat()`. Adapt the query and test it.
- **Never read:** a row the source commits late with an older `updated_at`, and a row deleted at the source. For the first, start each run a few minutes before the stored `updated_at` with the `id` 0 (some rows load twice, and the source's values overwrite a change someone made in Pivotly meanwhile). For the second, compare the ids from time to time and stage the missing ones with `is_deleted`.
- **Time limit:** every page counts toward it (30 seconds by default). A stopped run goes on after the last saved cursor, and a page loaded twice adds no records.
- `param_inputs`: none.
- Permissions: `ingest_batch.create`, `ingest_record.create`, `ingest_batch.execute`, `ingest_batch.view`, `ingest_cursor.create`; Core decides about the domain's records.
- Side effects: `ingest_batch_create`, `ingest_record_stage` and `ingest_batch_execute` for every page (a batch, its staged records, and the domain's records), and `save_ingest_cursor`.

**When warnings keep stopping the script on the same page.** Some come back on every load: a first-write-wins value that Core leaves out, or a rule set that warns and also replaces a value the script sends. On such a domain, and with the user's agreement, stop only on refused records and print the number of warnings. Put this in place of the check:

```python
if batch['recordCountError']:
    raise RuntimeError(f"Batch {batch_id}: {batch['recordCountError']} records refused")
print('warnings:', batch['recordCountTotal'] - batch['recordCountSuccess'])
```

The risk: a warning can also mean Core wrote nothing, for example when no key matches an attribute of the domain. The cursor still moves past those rows. So read the reasons of the warnings first.

## 9. An Excel file built with pandas, saved to Pivotly

```python
import base64
import io
import json
from datetime import date

import pandas as pd

from connectors import PostgresConnector

db = PostgresConnector.from_connection('orders-db')  # early: the token lasts 60 s
try:
    rows = db.query('SELECT region, status, total FROM orders '
                    'WHERE created_at >= current_date - 7')
finally:
    db.close()

frame = pd.DataFrame(rows, columns=['region', 'status', 'total'])
frame['total'] = frame['total'].astype(float)   # the database can return decimals
summary = frame.groupby(['region', 'status'], as_index=False, dropna=False)['total'].sum()

buffer = io.BytesIO()
summary.to_excel(buffer, index=False)

filename = f'weekly-orders-{date.today().isoformat()}.xlsx'
content = base64.b64encode(buffer.getvalue()).decode('ascii')
saved = api.file_save(
    'Reports/Weekly', filename, content,
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')['data']

print(json.dumps({'file_id': saved['file_id'], 'rows': len(summary)}))
```

- It needs `pandas` among the allowed packages (it is in the default list). `to_excel` writes through `openpyxl`, which the Runner has. Don't import `openpyxl` in the script: it isn't on the default allowed list.
- `pandas` and the whole result sit in memory, and the limit is 1 GiB. Whether `pandas` fits in that limit on your Runner isn't confirmed, so test it first. Let the database do the filtering, and the adding up too when there are many rows.
- The date in the name keeps each day's file. A second run on the same day fails with 409 `File already exist in storage location folder`. After a lost answer, a 409 can also mean that the first attempt saved the file.
- `param_inputs`: none.
- The run identity needs the permissions of `file_save`, and write access to the folder (`references/pivotly-api-data.md`).
- Side effects: `api.file_save` creates `Reports/Weekly/weekly-orders-<date>.xlsx`, and the folders when they don't exist yet. The database is only read.
