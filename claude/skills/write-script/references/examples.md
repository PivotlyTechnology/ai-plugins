# Examples

Complete scripts that pass the Runner's gate, each with the inputs it expects and the side effects to list in the confirmation (§10); read it for a starting point that matches the user's goal. They import only `pivotly`, `connectors` and standard-library short-list modules, use no blocked name, and make every capability call first. All slugs are examples: ask the user for the real ones.

## 1. Read parameters, print JSON

Inputs: `region` (`text`), `dry_run` (`boolean`), `ids` (`array`). Side effects: none.

```python
import json
from pivotly import declare_param, TEXT, BOOLEAN, ARRAY

region = declare_param("region", TEXT)
dry_run = declare_param("dry_run", BOOLEAN)
ids = declare_param("ids", ARRAY)

print(json.dumps({"region": region, "dry_run": dry_run, "count": len(ids)}))
```

## 2. Read Portal data with PivotlyAPI

Inputs: `country` (`text`). Needs: the client secret and the three `env` variables of the credential pattern, and a service-account user allowed to read the domain. Side effects: none.

```python
import json
from pivotly import PivotlyAPI, get_privileged_secret, get_env_variable, declare_param, TEXT

client_secret = get_privileged_secret("portal-api-client-secret")
api = PivotlyAPI(
    client_id=get_env_variable("portal-api-client-id"),
    client_secret=client_secret.get_raw(),
    token_endpoint=get_env_variable("portal-api-token-endpoint"),
    api_scope=get_env_variable("portal-api-scope"),
)
country = declare_param("country", TEXT)

try:
    result = api.domain_read("customers", "crm", filters={"country": country}, limit=100)
    print(json.dumps({"rows": result["data"]}, default=str))
finally:
    api.close()
```

## 3. Query a database connection and write a CSV output file

Inputs: `days` (`integer`). Needs: connection `warehouse-postgres`. Side effects: writes `orders.csv` to the output directory (uploaded only when the deployment enables output files; otherwise lost). The rows are also counted in the printed result.

```python
import csv
import json
from connectors import PostgresConnector
from pivotly import declare_param, INTEGER

db = PostgresConnector.from_connection("warehouse-postgres")
days = declare_param("days", INTEGER)

try:
    rows = db.query(
        "SELECT id, customer, total FROM orders WHERE created_at > now() - make_interval(days => %s)",
        [days],
    )
finally:
    db.close()

with open("orders.csv", "w", newline="") as handle:
    writer = csv.DictWriter(handle, fieldnames=["id", "customer", "total"])
    writer.writeheader()
    writer.writerows(rows)

print(json.dumps({"rows": len(rows)}))
```

## 4. Call an external API with HttpConnector

Inputs: `city` (`text`). Needs: secret `crm-api-token`. Side effects: none (a `GET`).

```python
import json
from connectors import HttpConnector
from pivotly import get_privileged_secret, declare_param, TEXT

token = get_privileged_secret("crm-api-token")
city = declare_param("city", TEXT)

http = HttpConnector(timeout=30, default_headers={"Accept": "application/json"})
try:
    resp = http.request("GET", "https://api.example.com/v1/accounts",
                        headers={"Authorization": "Bearer " + token.get_raw()},
                        params={"city": city, "limit": 50})
except Exception as exc:
    # ConnectorError text is "<code>: <message>"
    raise RuntimeError("request failed: " + str(exc))

if not resp.ok:
    raise RuntimeError("upstream answered " + str(resp.status_code))
print(json.dumps({"accounts": resp.body}))
```

## 5. Send a gated e-mail

Needs: the credential pattern, secret `smtp-password`, variables `smtp-host` and `smtp-user`. Side effects: **sends** an e-mail to `ops@example.com` (after the notification gate); logs a gate event on `block` or `restrict`.

```python
import json
from pivotly import (PivotlyAPI, NotificationBlockedError, send_email,
                     get_privileged_secret, get_env_variable)

client_secret = get_privileged_secret("portal-api-client-secret")
smtp_password = get_privileged_secret("smtp-password")
api = PivotlyAPI(
    client_id=get_env_variable("portal-api-client-id"),
    client_secret=client_secret.get_raw(),
    token_endpoint=get_env_variable("portal-api-token-endpoint"),
    api_scope=get_env_variable("portal-api-scope"),
)
smtp = {"host": get_env_variable("smtp-host"), "user": get_env_variable("smtp-user"),
        "pass": smtp_password.get_raw(), "port": 587}

try:
    sent = send_email(api, ["ops@example.com"], "Nightly sync finished",
                      body="All rows synced.", smtp_config=smtp)
    print(json.dumps({"sent": sent["recipients"], "gate": sent["gate"]["action"]}))
except NotificationBlockedError as blocked:
    print(json.dumps({"sent": [], "blocked": blocked.gate_result.get("message")}))
finally:
    api.close()
```

## 6. Copy a Portal file onto a record as an attachment

Inputs: `file_id` (`text`, a file uuid), `record_id` (`text`, a core record uuid). Side effects: **creates** an attachment on the `customers` record.

```python
import json
from pivotly import (PivotlyAPI, FileTooLargeError, declare_param, TEXT,
                     get_privileged_secret, get_env_variable)

client_secret = get_privileged_secret("portal-api-client-secret")
api = PivotlyAPI(
    client_id=get_env_variable("portal-api-client-id"),
    client_secret=client_secret.get_raw(),
    token_endpoint=get_env_variable("portal-api-token-endpoint"),
    api_scope=get_env_variable("portal-api-scope"),
)
file_id = declare_param("file_id", TEXT)
record_id = declare_param("record_id", TEXT)

try:
    f = api.file_get(file_id)["data"]
    api.data_attachment_save("customers", record_id, f["logical_name"],
                             f["content_base64"], f["mime_type"])
    print(json.dumps({"attached": f["logical_name"], "size": f["size"]}))
except FileTooLargeError as exc:
    print(json.dumps({"error": str(exc)}))
finally:
    api.close()
```

## 7. Save an egress cursor with the required timestamp precision

Inputs: `last_tx_id` (`text`, a transaction uuid). Side effects: **writes** the egress cursor for `customers` / `erp`.

```python
import json
from datetime import datetime, timezone
from pivotly import PivotlyAPI, get_privileged_secret, get_env_variable, declare_param, TEXT

client_secret = get_privileged_secret("portal-api-client-secret")
api = PivotlyAPI(
    client_id=get_env_variable("portal-api-client-id"),
    client_secret=client_secret.get_raw(),
    token_endpoint=get_env_variable("portal-api-token-endpoint"),
    api_scope=get_env_variable("portal-api-scope"),
)
last_tx_id = declare_param("last_tx_id", TEXT)

# Six fractional digits and an explicit offset, as the route requires.
stamp = datetime.now(timezone.utc).isoformat(timespec="microseconds")
try:
    api.save_egress_cursor("customers", "erp", last_tx_id, stamp)
    print(json.dumps({"cursor": api.get_egress_cursor("customers", "erp")["data"]}, default=str))
finally:
    api.close()
```

## 8. Upsert database rows into a domain (idempotent write)

Built from the calls above. Inputs: `days` (`integer`). Needs: connection `warehouse-postgres` and the credential pattern. Side effects: **upserts** one `customers` record per row in system `crm`. Using `upsert` with the row's id as `source_record_ref` keeps a repeated run (or a retried request) from creating duplicates. Keep the row count small enough to finish inside the time limit.

```python
import json
from connectors import PostgresConnector
from pivotly import PivotlyAPI, get_privileged_secret, get_env_variable, declare_param, INTEGER

client_secret = get_privileged_secret("portal-api-client-secret")
api = PivotlyAPI(
    client_id=get_env_variable("portal-api-client-id"),
    client_secret=client_secret.get_raw(),
    token_endpoint=get_env_variable("portal-api-token-endpoint"),
    api_scope=get_env_variable("portal-api-scope"),
)
db = PostgresConnector.from_connection("warehouse-postgres")
days = declare_param("days", INTEGER)

written = 0
try:
    rows = db.query(
        "SELECT id, name FROM customers WHERE modified_at > now() - make_interval(days => %s) LIMIT 200",
        [days],
    )
    for row in rows:
        api.upsert("customers", "crm", "synchronous", str(row["id"]), {"name": row["name"]})
        written += 1
finally:
    db.close()
    api.close()

print(json.dumps({"upserted": written}))
```
