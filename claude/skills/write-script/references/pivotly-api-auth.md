# PivotlyAPI: authentication and conventions

How to build an authenticated `PivotlyAPI` client in a script, and the rules every `PivotlyAPI` method shares: envelope, errors, list filters, retries, timeouts, closing. Read it before using any method in the other `pivotly-api-*.md` files, and when a call fails with 401, 403 `Unknown error` or `Max retries exceeded` (§5, §6.0, §6.11).

## The Runner gives no Portal credentials

Every `PivotlyAPI` method, and `send_email`, needs a client that holds credentials. The Runner gives a user script none of its own, so the script brings them. The identity behind those credentials (not the job's Run As setting) is the one every call uses and every permission is checked against.

## The credential pattern (the only one to write)

An admin stores the app's client id, token endpoint and scope as `env` variables, and its client secret as a secret approved for this script. Then:

```python
from pivotly import PivotlyAPI, get_env_variable, get_privileged_secret

# Capability calls first: their tokens expire 60 s after the Runner mints them.
client_id = get_env_variable("pivotly-api-client-id")
token_endpoint = get_env_variable("pivotly-api-token-endpoint")
api_scope = get_env_variable("pivotly-api-scope")
client_secret = get_privileged_secret("pivotly-api-client-secret")

api = PivotlyAPI(
    client_id=client_id,
    client_secret=client_secret.get_raw(),
    token_endpoint=token_endpoint,
    api_scope=api_scope,
)
try:
    item = api.config_item_get(slug="daily-sales-sync", item_type="script")["data"]
    print(item["name"])
finally:
    api.close()
```

- The slugs are examples; use the ones the admin created. Ask the user for them rather than guessing.
- Pass `client_secret.get_raw()`, never the `Secret` itself (a `Secret` makes the first call fail with a `TypeError`).
- Set `api_scope` to the Portal API's scope (for example `api://<portal-api-client-id>/.default`). The SDK default, `api://<client_id>/.default`, gets 401 `Token validation failed`.
- Leave `api_url` out: the Runner sets `PIVOTLY_API_URL`.
- Never print the access token, the client's headers or the token endpoint's answer (the fetched token is not redacted).
- `PivotlyAPI(access_token=...)` also works with a ready Portal token, but it is never refreshed and must stay valid for the whole run. It must come from a secret, never from the source.

## Never present these as working

`get_api()`, the module-level `call()`, and the module-level `domain_read`, `data_write` and `prompt_invoke` read `CLIENT_ID`, `CLIENT_SECRET`, `TOKEN_ENDPOINT` and `API_SCOPE`, which the Runner never sets. Each raises on first use:

```text
RuntimeError: OAuth2 credentials not configured. Set CLIENT_ID and CLIENT_SECRET environment variables.
```

Use the client's own methods instead: `api.domain_read(...)`, `api.data_write(...)`, `api.prompt_invoke(...)`. `call()` has no counterpart on a client: use the `PivotlyAPI` method for the route you need.

## The constructor

**Signature:** `PivotlyAPI(client_id: Optional[str] = None, client_secret: Optional[str] = None, api_url: Optional[str] = None, token_endpoint: Optional[str] = None, api_scope: Optional[str] = None, timeout: int = 30, access_token: Optional[str] = None)`. No REST call; the first method call fetches a token.

| Arg | Default | Notes |
|---|---|---|
| `client_id` | `None` | OAuth2 client id of an app that is a Pivotly identity. |
| `client_secret` | `None` | Plain string: `secret.get_raw()`. |
| `api_url` | `PIVOTLY_API_URL` | Leave it out. A trailing `/` is removed. |
| `token_endpoint` | `''` | OAuth2 token URL. Without it no token is fetched. |
| `api_scope` | `api://<client_id>/.default` | Set it to the Portal API's scope. |
| `timeout` | `30` | Seconds per HTTP attempt. |
| `access_token` | `None` | A ready token, sent as is and never refreshed; the client-credentials arguments are then unused. |

Raises `RuntimeError: Pivotly API URL not configured. Set PIVOTLY_API_URL environment variable or pass api_url parameter.` when neither is set (the Runner sets it; report it).

Other members: `TOKEN_REFRESH_BUFFER` (`300`), `APPLICATION_JSON_CONTENT_TYPE` (`'application/json'`), and the attributes `api_url`, `timeout` (change it to change later calls) and `session`.

## How the client authenticates

| Arguments passed | Each call sends |
|---|---|
| `access_token` | `Authorization: Bearer <JWT>` with that token, never refreshed |
| `client_id`, `client_secret` and `token_endpoint` (all three) | `Authorization: Bearer <JWT>` from the client-credentials flow |
| anything else | no `Authorization` header: 401 |

Client-credentials flow: before the first call, and within 300 s of expiry, the client posts `grant_type=client_credentials`, `client_id`, `client_secret` and `scope=<api_scope>` to `token_endpoint` (timeout 30 s, not retried) and reads `access_token` and `expires_in` (default 3600). If that fails it logs `PivotlyAPI: Failed to acquire token: <detail>` (or `PivotlyAPI: Invalid token response: <detail>`) on stderr and sends the call without a token, which fails with `API error (401): Missing bearer token`.

The backend accepts a signed JWT from its OpenID issuer, whose audience is the Portal API (else 401 `Token validation failed`; unsigned: 401 `Unsecured tokens are not accepted`), and which maps to a Pivotly IAM user — for an app, a service account (else 401 `Authenticated user was not found in IAM`).

## Conventions shared by every method

**Return value.** Most methods return the backend's envelope as a `dict`:

```json
{
  "data": {},
  "meta": {},
  "status": 200,
  "error": false,
  "message": "Config item retrieved successfully",
  "pagination": { "page": 0, "page_size": 25, "total_records": 120 }
}
```

- The payload is in `data`. `message` and `pagination` appear on some routes only.
- Row keys from Portal tables are camelCase (`itemType`, `cfgData`, `createdAt`), while method arguments are snake_case (`cfg_data=`). Keep both as written.
- Exceptions: `prompt_invoke` has its own shape; `notification_gate_evaluate` returns only `data`; `app_event_log` and `close` return `None`; `download_file` returns `bytes`.

**Errors.** Every failed call raises `requests.exceptions.HTTPError` whose message starts with `Failed to make API request: ` and continues with:

| Rest of message | Cause |
|---|---|
| `API error (<status>): <message>` (plus ` (details: <details>)` when present) | Status ≥ 400 or `"error": true`. `<message>` is `Unknown error` when the answer has none. |
| `<pool>: Max retries exceeded with url: <path> (Caused by ResponseError('too many <status> error responses'))` | 429, 500, 502, 503 or 504 on every attempt; the backend's message is lost. |
| `... (Caused by ReadTimeoutError(...))` | No answer within `timeout` on every attempt. |
| `... (Caused by NewConnectionError(...))` | Host not reachable. |
| `Expecting value: line 1 column 1 (char 0)` | The answer was not JSON. |

`<pool>` reads like `HTTPSConnectionPool(host='pivotly.example.com', port=443)`. The backend's `error_code` is never shown.

| Status | Message | When |
|---|---|---|
| 400 | the failing field's message, or `Schema validation error` (several); `details` lists `{field, message, code}` | path, query or body fails the route's schema |
| 400 | `Schema validation`, with `details` | a body checked inside the handler (`data_write`) |
| 401 | `Missing bearer token`, `Invalid token format`, `Unsecured tokens are not accepted`, `Token validation failed`, `Authenticated user was not found in IAM` | authentication |
| 403 | `Unknown error` | the identity lacks the method's permission |
| 403 | a database message | a data-level access check |
| 404 | `Route <METHOD>:<path> not found` | the route does not exist |
| 404, 409, 410, 422 | route or database message | not found, conflict, gone, cannot be carried out |
| 429, 500 | retried, then the `Max retries exceeded` form | too many requests, server error |

**Reading the status code.** The raised error's `.response` is `None`; the original error is chained on it:

```python
def status_of(err):
    response = getattr(err.__cause__, "response", None)
    return response.status_code if response is not None else None

try:
    job = api.job_get("00000000-0000-0000-0000-000000000000")
except Exception as err:
    if status_of(err) != 404:
        raise
    job = None
```

**List methods and `filters`.** The `filters` dict goes out as query parameters, unchanged:

- `page` from 0 (default 0); `pageSize` 1 to 100 (default 25; more gives 400).
- `sortModel`: a JSON **string** of `[{"field": "<name>", "sort": "asc" | "desc"}]`.
- `filterModel`: a JSON **string** of `[{"field": "<name>", "operator": "<op>", "value": <value>}]`; every condition must match.
- Operators: `equals`, `contains`, `startsWith`, `endsWith`, `isEmpty`, `isNotEmpty`, and on most lists `after`, `before`, `onOrAfter`, `onOrBefore`.
- Field names are the camelCase row keys. Most lists skip an unknown field (`transactions_list` refuses it).
- Call `json.dumps` yourself. An invalid `sortModel` / `filterModel` is ignored without error and the list comes back unsorted or unfiltered.
- The answer has `pagination: {"page", "page_size", "total_records"}`.
- Exceptions: `config_items_filter` has its own keys; `egress_records_list` needs `domain` and refuses a bad model; the cursor lists take Python lists and encode them for you.

```python
import json

result = api.jobs_list(filters={
    "page": 0,
    "pageSize": 50,
    "sortModel": json.dumps([{"field": "createdAt", "sort": "desc"}]),
    "filterModel": json.dumps([
        {"field": "itemSlug", "operator": "equals", "value": "daily-sales-sync"},
    ]),
})
jobs = result.get("data") or []
```

**Retries.** Every call is retried up to 3 times (4 attempts) on 429, 500, 502, 503 and 504, on connection errors and on read timeouts, with a short back-off (honouring `Retry-After`). This applies to writes too: a write can run more than once (a duplicate record, a second prompt run, a second report run). Write scripts so a repeated write does no harm (upsert by `source_record_ref`, check-then-create, dated file names).

**Timeouts.** `timeout` (default 30 s) applies per attempt, so one call can take about four times as long. `prompt_invoke`, `report_execute` and `ingest_batch_execute` take a per-call `timeout`; for others set `api.timeout`. The job's time limit still applies to the whole script.

**Headers.** The client sends `Content-Type: application/json`, `Accept: application/json` and `Authorization`. It never sends `x-tenant-id` or `x-app-slug` (how Core picks a tenant without them is an open question).

## `close`

`close() -> None` closes the client's HTTP session; no REST call. `PivotlyAPI` has no `with` support, so always close it in `try` / `finally`:

```python
api = PivotlyAPI(client_id=client_id, client_secret=client_secret.get_raw(),
                 token_endpoint=token_endpoint, api_scope=api_scope)
try:
    jobs = api.jobs_list(filters={"pageSize": 5})["data"]
finally:
    api.close()
```
