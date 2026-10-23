How to build an authenticated `PivotlyAPI` client in a user script, and the behaviour, errors and list parameters every `PivotlyAPI` method shares (§5, §6.0, §6.1); read it before any script that calls the Portal API.

# Authenticating PivotlyAPI

## The pattern that works

The Runner gives a user script no Portal API credentials. Use a service-account app:

- its **client secret** stored as a secret with an approved allowed-secret entry for the script → `get_privileged_secret`;
- its **client id**, the identity provider's **token endpoint** and the Portal API's **scope** stored as `env` variables → `get_env_variable`.

Read them with literal calls at the top of the script (runner tokens last 60 seconds), then build the client:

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
    item = api.config_item_get(slug="nightly-sync", item_type="script")["data"]
finally:
    api.close()
```

The slugs are examples; use the deployment's. The client fetches its OAuth2 token on the first call and renews it automatically, independent of the runner tokens.

## Constructor

```text
PivotlyAPI(client_id=None, client_secret=None, api_url=None, token_endpoint=None,
           api_scope=None, timeout=30, access_token=None)
```

| Arg | Type | Default | Notes |
| --- | --- | --- | --- |
| `client_id` | str | `None` | OAuth2 client id of the service-account app. |
| `client_secret` | str | `None` | Pass `Secret.get_raw()`; never a literal. |
| `api_url` | str | `PIVOTLY_API_URL` | Set in the Runner, so leave it out. A trailing `/` is removed. |
| `token_endpoint` | str | `""` | The identity provider's token URL. |
| `api_scope` | str | `api://<client_id>/.default` | Must name the **Portal API's** application (for example `<API_AUDIENCE>/.default`). The default uses the caller's own client id and fits only when that is the API's app. |
| `timeout` | int | `30` | Seconds per request. |
| `access_token` | str | `None` | A ready token, used as is and never refreshed. |

How it behaves:

- **OAuth2 runs only when `client_id`, `client_secret` and `token_endpoint` are all set.** The first request posts a client-credentials form (`grant_type=client_credentials`, `client_id`, `client_secret`, `scope`) to `token_endpoint`, caches the token for `expires_in` seconds (3600 if absent) and renews it 300 seconds early.
- If the token request fails, the SDK logs it and sends the request **without** `Authorization`, so the call fails with 401 `Missing bearer token`.
- With neither OAuth2 settings nor `access_token`, every request goes out without `Authorization` (401 `Missing bearer token`).
- No URL at all: `RuntimeError("Pivotly API URL not configured. Set PIVOTLY_API_URL environment variable or pass api_url parameter.")` (only outside the Runner).
- The session sends `Content-Type` and `Accept` `application/json` and retries up to 3 times on 429, 500, 502, 503, 504 for **every** method, `POST` included (backoff 0.5). A write that got a 5xx may already have been applied.
- It never sends `X-Tenant-Id` or `X-App-Slug`; permissions are evaluated without tenant or app context.

## What the backend accepts

- A signed RS256 token from the configured identity provider whose audience is the Portal API (its configured audience, or its client id plain or as `api://<api client id>`). A wrong `api_scope` gives a 401.
- A client-credentials token has no e-mail, so the backend matches it to an IAM **service-account user** by object id or app id. No match → 401 `Authenticated user was not found in IAM` (`meta.code` `USER_NOT_IN_IAM`). That user's roles decide every permission.
- Other 401 texts: `Missing bearer token`, `Invalid token format`, `Unsecured tokens are not accepted`, `Token validation failed`.

## Never use: `get_api()` and the module shortcuts

**Not working in a user script.** They build a client from `CLIENT_ID`, `CLIENT_SECRET`, `TOKEN_ENDPOINT` and `API_SCOPE`, which the Runner never sets, so they raise `RuntimeError("OAuth2 credentials not configured. Set CLIENT_ID and CLIENT_SECRET environment variables.")`.

| Function | Use instead |
| --- | --- |
| `get_api()` | `PivotlyAPI(...)` as above |
| module-level `call(endpoint, method="POST", data=None, params=None)` | the matching `PivotlyAPI` method |
| module-level `domain_read(domain, system, **kwargs)` | `api.domain_read(...)` |
| module-level `data_write(domain, system, operation, latency, source_record_ref, data, **kwargs)` | `api.data_write(...)` |
| module-level `prompt_invoke(slug, variables=None, timeout=None)` | `api.prompt_invoke(...)` |

## Behaviour every method shares

- **Paths** are relative to `<BASE_URL>` (the value of `PIVOTLY_API_URL`) and start with `/api`. Path segments built from arguments are inserted as given, not URL-encoded (except in `data_attachment_save` and `ingest_batch_execute`).
- **GET** sends only query parameters; `POST`, `PUT`, `PATCH`, `DELETE` send a JSON body. A `None` query value is dropped.
- **Returns** the whole envelope as a dict: `{"data": ..., "meta": {...}, "status": <int>, "error": false}`, plus `message` and `pagination` when set. Read results from `["data"]`. Exceptions are noted per method (`notification_gate_evaluate`, `app_event_log`, `download_file`, `get_secret`, `close`).
- **Standard errors** (written "standard" in the other files), all `requests.exceptions.HTTPError`:
  - `Failed to make API request: API error (<status>): <message> (details: <details>)` for status ≥ 400 or a body with `"error": true`; `<message>` is `Unknown error` when the body has none; ` (details: ...)` only when set.
  - **403 permission denials** have no `message`, so they read `API error (403): Unknown error`.
  - `Failed to make API request: <detail>` for a network failure, timeout, non-JSON response, or 429/5xx still failing after 3 retries.
  - The exception's `response` is `None`: tell cases apart by the message text.
- **Permissions** are written `` `object-type` / `verb` ``; the service-account user's roles must grant them.

### List parameters

`*_list` methods take a `filters` dict, sent as the query string:

| Key | Type | Default | Rule |
| --- | --- | --- | --- |
| `page` | int | `0` | ≥ 0, zero-based |
| `pageSize` | int | `25` | 1 to 100 |
| `sortModel` | JSON **string** of `[{"field": "<name>", "sort": "asc" or "desc"}]` | | An unparsable value is ignored on most routes; egress records reject it. |
| `filterModel` | JSON **string** of `[{"field": "<name>", "operator": "<op>", "value": ...}]` | | Operators `equals`, `contains`, `startsWith`, `endsWith`, `isEmpty`, `isNotEmpty`, `after`, `before`, `onOrAfter`, `onOrBefore` (user-role lists take only the first six). |

Encode both models with `json.dumps(...)` yourself, except in `get_all_ingest_cursors` and `get_all_egress_cursors`, which take lists and encode them.

```python
import json
page = api.transactions_list({"page": 0, "pageSize": 50,
                              "sortModel": json.dumps([{"field": "createdAt", "sort": "desc"}])})
```

## Client lifecycle and constants

| Member | Notes |
| --- | --- |
| `close() -> None` | Closes the HTTP session. No request, no arguments, raises nothing. Call it in `finally`. |
| `PivotlyAPI.TOKEN_REFRESH_BUFFER` | `300`: seconds before expiry at which the OAuth2 token is renewed. |
| `PivotlyAPI.APPLICATION_JSON_CONTENT_TYPE` | `"application/json"`: the session's `Content-Type` and `Accept`. |
