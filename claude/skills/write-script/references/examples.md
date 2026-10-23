Complete scripts that pass the Runner's gate, one per common task (§10); read it to start a draft from the closest match. Slugs, domains and systems are placeholders: replace them with the user's.

# Examples

Each script imports only `pivotly`, `connectors` and standard-library short-list modules, calls capabilities literally at the top, and uses no blocked name. Each lists its payload and its side effects, which go into the manage-script confirmation before a `test_run` or `run`.

## 1. Read parameters, print JSON

Payload (`param_inputs`): `[{"name": "region", "data_type": "text", "value": "emea"}, {"name": "dry_run", "data_type": "boolean", "value": true}, {"name": "ids", "data_type": "array", "value": [1, 2]}]`. Side effects: none.

```python
import json
from pivotly import declare_param, TEXT, BOOLEAN, ARRAY

region = declare_param("region", TEXT)
dry_run = declare_param("dry_run", BOOLEAN)
ids = declare_param("ids", ARRAY)

print(json.dumps({"region": region, "dry_run": dry_run, "count": len(ids)}))
```

## 2. Read Portal data with PivotlyAPI

Needs the service-account secret and variables (`pivotly-api-auth.md`) and a service-account user allowed to read the domain. Payload: `country` (text). Side effects: none.

```python
import json
from pivotly import PivotlyAPI, get_privileged_secret, get_env_variable, declare_param, TEXT

client_secret = get_privileged_secret("portal-api-client-secret")
client_id = get_env_variable("portal-api-client-id")
token_endpoint = get_env_variable("portal-api-token-endpoint")
api_scope = get_env_variable("portal-api-scope")
country = declare_param("country", TEXT)

api = PivotlyAPI(client_id=client_id, client_secret=client_secret.get_raw(),
                 token_endpoint=token_endpoint, api_scope=api_scope)
try:
    result = api.domain_read("customers", "crm", filters={"country": country}, limit=100)
    print(json.dumps({"rows": result["data"]}, default=str))
finally:
    api.close()
```

## 3. Query a database connection and write a CSV output file

Payload: `days` (integer). Side effects: none in the database (read-only query); writes `orders.csv`, uploaded only when the deployment enables output files, so the count is printed too.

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

print(json.dumps({"rows": len(rows)}, default=str))
```

## 4. Call an external API with HttpConnector

Payload: `city` (text). Side effects: none (a `GET`).

```python
import json
from connectors import HttpConnector
from pivotly import get_privileged_secret, declare_param, TEXT

token = get_privileged_secret("crm-api-token")
city = declare_param("city", TEXT)

http = HttpConnector(timeout=20, default_headers={"Accept": "application/json"})
try:
    resp = http.request("GET", "https://api.example.com/v1/accounts",
                        headers={"Authorization": "Bearer " + token.get_raw()},
                        params={"city": city, "limit": 50})
except Exception as exc:
    # ConnectorError arrives here as "<code>: <message>".
    raise RuntimeError("request failed: " + str(exc))

if not resp.ok:
    raise RuntimeError("upstream answered " + str(resp.status_code))
print(json.dumps({"accounts": resp.body}, default=str))
```

## 5. Send a gated e-mail

Payload: none. Side effects: ⚠️ `send_email` sends mail to `ops@example.com` (subject to the gate); on `block` or `restrict` the SDK also writes an event-log entry.

```python
import json
from pivotly import (PivotlyAPI, NotificationBlockedError, send_email,
                     get_privileged_secret, get_env_variable)

client_secret = get_privileged_secret("portal-api-client-secret")
smtp_password = get_privileged_secret("smtp-password")
client_id = get_env_variable("portal-api-client-id")
token_endpoint = get_env_variable("portal-api-token-endpoint")
api_scope = get_env_variable("portal-api-scope")
smtp = {"host": get_env_variable("smtp-host"), "user": get_env_variable("smtp-user"),
        "pass": smtp_password.get_raw(), "port": 587}

api = PivotlyAPI(client_id=client_id, client_secret=client_secret.get_raw(),
                 token_endpoint=token_endpoint, api_scope=api_scope)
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

Payload: `file_id` (text, a file uuid), `record_id` (text, a core record uuid). Side effects: ⚠️ `data_attachment_save` adds an attachment to the record in `customers`.

```python
import json
from pivotly import (PivotlyAPI, FileTooLargeError, declare_param, TEXT,
                     get_privileged_secret, get_env_variable)

client_secret = get_privileged_secret("portal-api-client-secret")
client_id = get_env_variable("portal-api-client-id")
token_endpoint = get_env_variable("portal-api-token-endpoint")
api_scope = get_env_variable("portal-api-scope")
file_id = declare_param("file_id", TEXT)
record_id = declare_param("record_id", TEXT)

api = PivotlyAPI(client_id=client_id, client_secret=client_secret.get_raw(),
                 token_endpoint=token_endpoint, api_scope=api_scope)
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

Payload: `last_tx_id` (text, a transaction uuid). Side effects: ⚠️ `save_egress_cursor` moves the `customers` / `erp` egress cursor.

```python
import json
from datetime import datetime, timezone
from pivotly import PivotlyAPI, get_privileged_secret, get_env_variable, declare_param, TEXT

client_secret = get_privileged_secret("portal-api-client-secret")
client_id = get_env_variable("portal-api-client-id")
token_endpoint = get_env_variable("portal-api-token-endpoint")
api_scope = get_env_variable("portal-api-scope")
last_tx_id = declare_param("last_tx_id", TEXT)

api = PivotlyAPI(client_id=client_id, client_secret=client_secret.get_raw(),
                 token_endpoint=token_endpoint, api_scope=api_scope)
# Exactly six fractional digits and an explicit offset, as the route requires.
stamp = datetime.now(timezone.utc).isoformat(timespec="microseconds")
try:
    api.save_egress_cursor("customers", "erp", last_tx_id, stamp)
    print(json.dumps({"cursor": api.get_egress_cursor("customers", "erp")["data"]}, default=str))
finally:
    api.close()
```

## 8. Idempotent upsert from a database into a domain

Payload: none. Side effects: ⚠️ `upsert` writes one record per row into `customers` (system `crm`); safe to repeat because each row uses a stable `source_record_ref`. Keep the row count small enough for the time limit.

```python
import json
from connectors import PostgresConnector
from pivotly import PivotlyAPI, get_privileged_secret, get_env_variable

db = PostgresConnector.from_connection("warehouse-postgres")
client_secret = get_privileged_secret("portal-api-client-secret")
client_id = get_env_variable("portal-api-client-id")
token_endpoint = get_env_variable("portal-api-token-endpoint")
api_scope = get_env_variable("portal-api-scope")

try:
    rows = db.query("SELECT id, name FROM customers WHERE updated_at > now() - interval '1 day' LIMIT 50")
finally:
    db.close()

api = PivotlyAPI(client_id=client_id, client_secret=client_secret.get_raw(),
                 token_endpoint=token_endpoint, api_scope=api_scope)
written = 0
try:
    for row in rows:
        api.upsert("customers", "crm", "synchronous", "CRM-" + str(row["id"]), {"name": row["name"]})
        written += 1
finally:
    api.close()
print(json.dumps({"written": written}))
```
