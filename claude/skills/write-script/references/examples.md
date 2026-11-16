# Worked examples

Six complete scripts that pass the Runner's gate, each with the `param_inputs` payload and the side-effect list to hand to the manage-script skill. Read it when starting a new script, to copy the closest pattern rather than writing from scratch (§10).

The slugs, hosts and names are examples: ask the user for the real ones. Every example that uses `PivotlyAPI` needs the admin setup in `pivotly-api-auth.md` (an app that is a Pivotly service account, its client id, token endpoint and scope as `env` variables, and its client secret as a secret approved for this script).

## 1. Read params and print JSON

```python
import json

from pivotly import BOOLEAN, INTEGER, TEXT, declare_param

region = declare_param("region", TEXT)
dry_run = declare_param("dry_run", BOOLEAN)
try:
    days = declare_param("days", INTEGER)
except (RuntimeError, ValueError):
    days = 7

print(json.dumps({"region": region, "days": days, "dry_run": dry_run}))
```

`run` payload:

```json
{
  "param_inputs": [
    { "name": "region", "data_type": "text", "value": "emea" },
    { "name": "dry_run", "data_type": "boolean", "value": "yes" }
  ]
}
```

`resultData.output` is then `{"region": "emea", "days": 7, "dry_run": true}` and a new line. Side effects: none.

## 2. Read a domain and save a CSV file to Pivotly

```python
import base64
import csv
import datetime
import io
import json

from pivotly import PivotlyAPI, TEXT, declare_param, get_env_variable, get_privileged_secret

# Capability calls first: their tokens expire 60 s after the Runner mints them.
client_id = get_env_variable("pivotly-api-client-id")
token_endpoint = get_env_variable("pivotly-api-token-endpoint")
api_scope = get_env_variable("pivotly-api-scope")
client_secret = get_privileged_secret("pivotly-api-client-secret")

wanted_status = declare_param("status", TEXT)
run_date = datetime.date.today().isoformat()
columns = ["order_no", "customer", "status", "total"]
page_size = 500

api = PivotlyAPI(client_id=client_id, client_secret=client_secret.get_raw(),
                 token_endpoint=token_endpoint, api_scope=api_scope)
rows = []
try:
    offset = 0
    while True:
        page = api.domain_read(domain="order", system="erp", select_cols=columns,
                               sort_col="order_no", limit=page_size, offset=offset)
        batch = page.get("data") or []
        rows.extend(r for r in batch if r.get("status") == wanted_status)
        if len(batch) < page_size:
            break
        offset += page_size

    buffer = io.StringIO()
    writer = csv.DictWriter(buffer, fieldnames=columns, extrasaction="ignore")
    writer.writeheader()
    writer.writerows(rows)
    saved = api.file_save(
        folder_path="Reports/Orders",
        filename=f"orders-{wanted_status}-{run_date}.csv",
        content_base64=base64.b64encode(buffer.getvalue().encode("utf-8")).decode("ascii"),
        content_type="text/csv",
    )["data"]
finally:
    api.close()

print(json.dumps({"status": wanted_status, "rows": len(rows), "file_id": saved["file_id"]}))
```

`run` payload: `{"param_inputs": [{"name": "status", "data_type": "text", "value": "open"}]}`.

Side effects: `file_save` creates `Reports/Orders/orders-<status>-<YYYY-MM-DD>.csv` (and missing folders).

- The file is built in memory and saved with `file_save`; output files do not reach Pivotly in this release.
- The run date in `filename` keeps daily runs apart. A second run on the same day with the same `status` still gets 409 `File already exist in storage location folder`; add the time or catch the error if the script runs more than once a day.
- `file_save` is retried after a client timeout, and that retry can also get this 409 because the first attempt already saved the file. Treat a 409 as "maybe saved" and check the folder before calling it a failure.
- Reading the whole domain and filtering in Python is fine for small domains. On a large one it can pass the script's time limit (`SCRIPT_TIMEOUT`, 30 s by default) or the 1 GiB memory limit. Keep `select_cols` to the columns you need, and where a published data view already filters server-side, call `data_view_execute` instead (see `pivotly-api-data.md`).
- The app's identity needs `folder:create`, write access to the deepest existing folder of `Reports/Orders`, and whatever Core requires to read the domain.
- The status filter runs in Python because the `filters` grammar of `domain_read` is Core's and not documented.

## 3. Query PostgreSQL through a connection

```python
import json

from connectors import PostgresConnector
from pivotly import INTEGER, declare_param

db = PostgresConnector.from_connection("con-orders-db")   # early: the token lasts 60 s
try:
    days = declare_param("days", INTEGER)
    rows = db.query(
        "SELECT status, count(*) AS n, sum(total) AS amount "
        "FROM orders WHERE created_at >= now() - make_interval(days => %s) "
        "GROUP BY status ORDER BY status",
        [days],
    )
finally:
    db.close()

print(json.dumps(rows, default=str))
```

`run` payload: `{"param_inputs": [{"name": "days", "data_type": "integer", "value": 7}]}`.

Side effects: none (read only). `default=str` turns dates and decimals into text. The run's identity needs `connection:view`. No `PivotlyAPI` client is needed.

## 4. Send an e-mail through the notification gate

```python
import json

from pivotly import (NotificationBlockedError, PivotlyAPI, get_env_variable,
                     get_privileged_secret, send_email)

client_id = get_env_variable("pivotly-api-client-id")
token_endpoint = get_env_variable("pivotly-api-token-endpoint")
api_scope = get_env_variable("pivotly-api-scope")
smtp_host = get_env_variable("smtp-host")
client_secret = get_privileged_secret("pivotly-api-client-secret")
smtp_password = get_privileged_secret("smtp-password")

api = PivotlyAPI(client_id=client_id, client_secret=client_secret.get_raw(),
                 token_endpoint=token_endpoint, api_scope=api_scope)
try:
    result = send_email(
        api,
        to=["ops@example.com"],
        cc="finance@example.com",
        subject="Daily sales sync finished",
        body="120 orders were exported.",
        html="<p><b>120</b> orders were exported.</p>",
        smtp_config={"host": smtp_host, "port": 587,
                     "user": "reports@example.com", "pass": smtp_password.get_raw()},
    )
    print(json.dumps({"sent": result["sent"], "to": result["recipients"],
                      "gate": result["gate"]["action"]}))
except NotificationBlockedError as err:
    print(json.dumps({"sent": False, "blocked": str(err)}))
finally:
    api.close()
```

Side effects: `send_email` to `ops@example.com`, cc `finance@example.com` (and a gate event logged on `restrict` or `block`).

- The app's identity needs `setting:view` for the gate check.
- A `restrict` answer changes the subject, bodies and recipients; `result["recipients"]` shows where the mail went.

## 5. Pull from an outside API and upsert into a domain

```python
import json

from connectors import HttpConnector
from pivotly import PivotlyAPI, get_env_variable, get_privileged_secret

client_id = get_env_variable("pivotly-api-client-id")
token_endpoint = get_env_variable("pivotly-api-token-endpoint")
api_scope = get_env_variable("pivotly-api-scope")
vendor_url = get_env_variable("crm-vendor-base-url")
client_secret = get_privileged_secret("pivotly-api-client-secret")
vendor_key = get_privileged_secret("crm-vendor-api-key")

http = HttpConnector(timeout=30)
response = http.request("GET", f"{vendor_url}/v1/customers",
                        headers={"X-Api-Key": vendor_key.get_raw()},
                        params={"updated_since": "2026-11-01"})
if not response.ok:
    raise SystemExit(f"Vendor API answered {response.status_code}")

api = PivotlyAPI(client_id=client_id, client_secret=client_secret.get_raw(),
                 token_endpoint=token_endpoint, api_scope=api_scope)
written = 0
failed = []
try:
    for customer in response.body.get("items", []):
        try:
            api.upsert(domain="customer", system="crm", latency="synchronous",
                       source_record_ref=str(customer["id"]),
                       data={"name": customer["name"], "email": customer["email"]})
            written += 1
        except Exception as err:
            failed.append({"id": customer.get("id"), "error": str(err)[:300]})
finally:
    api.close()

print(json.dumps({"written": written, "failed": failed}))
if failed:
    raise SystemExit(1)
```

Side effects: `upsert` into domain `customer` (system `crm`), one per vendor record.

- The vendor's base URL comes from an `env` variable (for example `https://crm.example.com`), its key from a secret.
- `upsert` by `source_record_ref` is safe to repeat, which matters because writes can be retried.
- `HttpConnector` refuses private and internal addresses. Whether the Runner's network reaches the vendor is a deployment question.
- `raise SystemExit(1)` fails the run after the summary is printed (`error`: `Script exited with code 1`).

## 6. Build an Excel file with pandas and save it to Pivotly

Needs `pandas` among the allowed packages (it is in the default list).

```python
import base64
import datetime
import io
import json

import pandas as pd

from connectors import PostgresConnector
from pivotly import PivotlyAPI, get_env_variable, get_privileged_secret

client_id = get_env_variable("pivotly-api-client-id")
token_endpoint = get_env_variable("pivotly-api-token-endpoint")
api_scope = get_env_variable("pivotly-api-scope")
client_secret = get_privileged_secret("pivotly-api-client-secret")
db = PostgresConnector.from_connection("con-orders-db")
run_date = datetime.date.today().isoformat()

try:
    rows = db.query("SELECT region, status, total FROM orders WHERE created_at >= current_date - 7")
finally:
    db.close()

frame = pd.DataFrame(rows, columns=["region", "status", "total"])
summary = frame.groupby(["region", "status"], as_index=False)["total"].sum()

buffer = io.BytesIO()
summary.to_excel(buffer, index=False)
content = buffer.getvalue()

api = PivotlyAPI(client_id=client_id, client_secret=client_secret.get_raw(),
                 token_endpoint=token_endpoint, api_scope=api_scope)
try:
    saved = api.file_save(
        folder_path="Reports/Weekly",
        filename=f"weekly-orders-{run_date}.xlsx",
        content_base64=base64.b64encode(content).decode("ascii"),
        content_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    )["data"]
finally:
    api.close()

print(json.dumps({"rows": len(summary), "file_id": saved["file_id"]}))
```

Side effects: `file_save` creates `Reports/Weekly/weekly-orders-<YYYY-MM-DD>.xlsx`.

- `to_excel` writes `.xlsx` through `openpyxl`, which the image installs; the script does not import `openpyxl` itself (it is not an allowed import).
- The run date in `filename` keeps each run's file. A second run on the same day still fails with 409 `File already exist in storage location folder`; a 409 after a client timeout can also mean the first attempt already saved the file.
- The app's identity needs `folder:create` plus write access to the deepest existing folder of `Reports/Weekly`.
