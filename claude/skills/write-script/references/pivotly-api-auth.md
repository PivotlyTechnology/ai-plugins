# PivotlyAPI: authentication and shared behaviour

How to build an authenticated `PivotlyAPI` client, why `get_api()` fails, and what every `PivotlyAPI` method shares (returns, errors, list query keys, `close()`) (§5, §6.0–§6.1); read it before any script that calls the Portal API.

## The constructor

```text
PivotlyAPI(client_id=None, client_secret=None, api_url=None, token_endpoint=None,
           api_scope=None, timeout=30, access_token=None)
```

| Arg | Type | Default | Notes |
| --- | --- | --- | --- |
| `client_id` | str | `None` | OAuth2 client id of a service-account app. |
| `client_secret` | str | `None` | Its client secret: pass `get_privileged_secret(...).get_raw()`. |
| `api_url` | str | `PIVOTLY_API_URL` | Base URL; trailing `/` removed. Set by the Runner, so leave it out. |
| `token_endpoint` | str | `""` | The identity provider's token URL. |
| `api_scope` | str | `api://<client_id>/.default` | Scope for the client-credentials grant. Must name the **Portal API's** app (see below). |
| `timeout` | int | `30` | Seconds per HTTP request. |
| `access_token` | str | `None` | A ready bearer token, used as is and never refreshed. |

- **OAuth2 happens only when `client_id`, `client_secret` and `token_endpoint` are all set.** The first request posts `grant_type=client_credentials`, `client_id`, `client_secret`, `scope=<api_scope>` to `token_endpoint` (timeout 30 s), caches the token for `expires_in` seconds (3600 if absent) and renews it 300 seconds early (`PivotlyAPI.TOKEN_REFRESH_BUFFER`). This token does **not** depend on the 60-second runner tokens.
- If the token request fails, the SDK logs it and sends the request **without** `Authorization`. With neither OAuth2 nor `access_token`, no `Authorization` header is sent: the backend answers 401 `Missing bearer token`.
- No URL at all: `RuntimeError("Pivotly API URL not configured. Set PIVOTLY_API_URL environment variable or pass api_url parameter.")` (does not happen inside the Runner).
- The session sends `Content-Type` / `Accept` `application/json` (`PivotlyAPI.APPLICATION_JSON_CONTENT_TYPE`) and retries up to 3 times on 429, 500, 502, 503, 504 for **every** method, POST included (backoff factor 0.5).
- It never sends `X-Tenant-Id` or `X-App-Slug`: permissions are evaluated without a tenant or app context.

## What the backend accepts

- A signed (RS256) token from the configured identity provider whose audience is the Portal API's (its configured audience, or its client id, plain or as `api://<api client id>`). So `api_scope` is typically `<API_AUDIENCE>/.default`. The SDK default uses the caller's own client id and fits only when that is the API's app.
- A client-credentials token carries no e-mail, so the backend matches it to an IAM **service-account user** by object id (`oid`/`sub`) or app id (`appid`/`azp`). No match → 401 `Authenticated user was not found in IAM` (`meta.code` `USER_NOT_IN_IAM`). That user's roles decide every permission.
- Other 401 texts: `Missing bearer token`, `Invalid token format`, `Unsecured tokens are not accepted`, `Token validation failed`.

## Why `get_api()` and the module shortcuts fail

`get_api()` builds a client from `CLIENT_ID`, `CLIENT_SECRET`, `TOKEN_ENDPOINT` and `API_SCOPE`, which the Runner never sets. It raises `RuntimeError("OAuth2 credentials not configured. Set CLIENT_ID and CLIENT_SECRET environment variables.")`. The module-level functions built on it fail the same way:

| Module function | Use instead |
| --- | --- |
| `get_api() -> PivotlyAPI` | `PivotlyAPI(...)` with explicit credentials |
| `call(endpoint, method="POST", data=None, params=None)` | the matching `PivotlyAPI` method |
| `domain_read(domain, system, **kwargs)` | `api.domain_read(...)` |
| `data_write(domain, system, operation, latency, source_record_ref, data, **kwargs)` | `api.data_write(...)` |
| `prompt_invoke(slug, variables=None, timeout=None)` | `api.prompt_invoke(...)` |

Never write these as working code in a user script.

## The credential pattern that works

Prerequisites the user (or an admin) sets up; ask for the real slugs:

- the service-account app's **client secret** stored as a secret, with an approved allowed-secret entry for this script;
- its **client id**, **token endpoint** and **API scope** stored as active `env` variables;
- an IAM service-account user for the app, with roles granting each method's permission.

```python
from pivotly import PivotlyAPI, get_privileged_secret, get_env_variable

client_secret = get_privileged_secret("portal-api-client-secret")
api = PivotlyAPI(
    client_id=get_env_variable("portal-api-client-id"),
    client_secret=client_secret.get_raw(),
    token_endpoint=get_env_variable("portal-api-token-endpoint"),
    api_scope=get_env_variable("portal-api-scope"),
)
try:
    pass  # API calls go here
finally:
    api.close()
```

The slugs are examples. Keep these calls at the top so the runner tokens are still valid.

## Behaviour every method shares

- **URL:** `<BASE_URL>` + the path, which starts with `/api`. Path segments built from arguments are inserted as given, **not** URL-encoded (except in `data_attachment_save` and `ingest_batch_execute`).
- **Body and query:** `GET` sends query parameters only; `POST`, `PUT`, `PATCH`, `DELETE` send a JSON body (plus query parameters when given). A `None` query value is dropped.
- **Returns:** the whole response envelope as a `dict`: `{"data": ..., "meta": {...}, "status": <int>, "error": false}`, plus `message` and `pagination` when set. **Read results from `["data"]`.** Exceptions: `notification_gate_evaluate`, `app_event_log`, `download_file`, `get_secret`, `close` (see their sections).
- **Standard errors** (written "standard" in the other references):
  - `requests.exceptions.HTTPError("Failed to make API request: API error (<status>): <message> (details: <details>)")` for status ≥ 400 or a body with `"error": true`. `<message>` is the envelope's `message`, or `Unknown error`; ` (details: ...)` only when set.
  - **403 permission denials** carry no `message`, so they read `API error (403): Unknown error`.
  - `requests.exceptions.HTTPError("Failed to make API request: <detail>")` for a network failure, timeout, non-JSON response, or a 429/5xx still failing after 3 retries.
  - The exception's `response` is `None`: tell cases apart by the message text.
- **Retries repeat writes.** A write that got a 5xx may already be applied and is sent again. Make writes idempotent: prefer `upsert` with a stable `source_record_ref`.

## List query keys

The `filters` dict of every `*_list` method is sent as the query string. The list routes read:

| Key | Type | Default | Rule |
| --- | --- | --- | --- |
| `page` | int | `0` | ≥ 0, zero-based |
| `pageSize` | int | `25` | 1–100 |
| `sortModel` | JSON **string** of `[{"field": "<name>", "sort": "asc" or "desc"}]` | — | Unparsable values are ignored on most routes; egress records reject them. |
| `filterModel` | JSON **string** of `[{"field": "<name>", "operator": "<op>", "value": <str, number, bool or null>}]` | — | Operators `equals`, `contains`, `startsWith`, `endsWith`, `isEmpty`, `isNotEmpty`, `after`, `before`, `onOrAfter`, `onOrBefore` (user-role lists: only the first six). |

Encode both models yourself with `json.dumps(...)`; only `get_all_ingest_cursors` and `get_all_egress_cursors` do it for you (and take `page_size`, `sort_model`, `filter_model` as Python arguments). Note the mix: query keys are camelCase (`pageSize`, `filterModel`), Python arguments snake_case — copy each as shown.

```python
import json

filters = {
    "page": 0,
    "pageSize": 50,
    "sortModel": json.dumps([{"field": "createdAt", "sort": "desc"}]),
}
```

## Client lifecycle and constants

| Member | What it is |
| --- | --- |
| `close() -> None` | Closes the HTTP session. No network call, no arguments, raises nothing. Put it in `finally`. |
| `PivotlyAPI.TOKEN_REFRESH_BUFFER` | `300`: seconds before expiry at which the OAuth2 token is renewed. |
| `PivotlyAPI.APPLICATION_JSON_CONTENT_TYPE` | `"application/json"`. |

## Permissions

Each method's permission is written `object-type` / `verb` (for example `job` / `view`). The service-account user needs a role granting it; a denial shows as `API error (403): Unknown error`.
