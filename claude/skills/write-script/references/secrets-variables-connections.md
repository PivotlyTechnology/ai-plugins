# Secrets, variables and connections

How a script gets a secret, an `env` variable or a connection's credentials through the Runner's capability tokens, and what each call returns and raises. Read it whenever a script needs a credential, a setting or a connection, or fails with `LookupError`, `OAuth2 credentials not configured` or a 401/403 on `/connections/<slug>/resolve` (§4).

## How access is granted

| The script calls (literally) | The Runner sets | Token purpose | The SDK calls |
|---|---|---|---|
| `get_privileged_secret(...)` | `RUNNER_SECRET_TOKEN` | `secret_access` | `GET /api/v3/secrets/{key}` |
| `get_env_variable(...)` | `RUNNER_VARIABLE_TOKEN` | `variable_access` | `GET /api/v3/variables/{slug}` |
| `resolve_connection(...)` or `<Connector>.from_connection(...)` | `RUNNER_CONNECTION_TOKEN` | `connection_resolve` | `POST /api/v3/connections/{slug}/resolve` |

**Call them by these names.** The Runner mints a token only when it finds a call whose function name is literally one of these, bare (`get_privileged_secret("k")`) or as an attribute (`pivotly.get_privileged_secret("k")`, `PostgresConnector.from_connection("con-orders-db")`). An alias (`from pivotly import get_privileged_secret as fetch`), a variable holding the function, or a wrapper function hides the call: the script then runs with no token and the call fails.

**Call them early.** Each token is a signed JWT that expires **60 seconds after it is minted** (the backend allows 5 seconds of clock tolerance). It is minted before the script starts, so the clock is already running. Put every secret, variable and connection call at the top of the script, before slow work (queries, HTTP calls, loops). The SDK sends the token in the `x-python-runner-signed-token` header; the script never handles it.

**What the backend checks as well:**

- The job exists and is running (status `processing`). Otherwise secrets get 400 `Secret access is only permitted for active jobs`, variables 400 `Variable access is only permitted for active jobs`, connections 403 `Job not active`.
- Secrets: the job has an item type and slug; the secret is approved for this script (an approved allowed-secret entry for this key, with this script as the consumer); the run's identity (its Run As account, else its creator) has `secret:view`, otherwise 403 `The run's identity does not have secret:view`.
- Variables: the run's identity has `variable:view`; the variable has type `env` and is active.
- Connections: the run's identity has `connection:view`.
- Too many calls get `429 Too Many Requests`.

**What a script sees when a token is missing or expired:**

| Call | Token missing | Token expired, or a backend check fails |
|---|---|---|
| `get_privileged_secret` | warning `PrivilegedSecretClient: RUNNER_SECRET_TOKEN not set — secret requests will fail with 401`, then `LookupError: Secret '<key>' not found or API error occurred` | `LookupError: Secret '<key>' not found or API error occurred`; the real status is in a log line on stderr |
| `get_env_variable` | warning `VariableClient: RUNNER_VARIABLE_TOKEN not set — variable requests will fail with 401`, then `LookupError: Variable '<slug>' not found or API error occurred` | `LookupError: Variable '<slug>' not found or API error occurred` |
| `resolve_connection`, `from_connection` | `RuntimeError: OAuth2 credentials not configured. Set CLIENT_ID and CLIENT_SECRET environment variables.` (the SDK falls back to `get_api()`) | `requests.exceptions.HTTPError`, e.g. `401 Client Error: Unauthorized for url: <BASE_URL>/api/v3/connections/<slug>/resolve` (expired), `403 Client Error: Forbidden for url: ...` (job not running, or no `connection:view`) |

Stderr reaches the job result only when the script fails. Let the exception propagate.

## `get_privileged_secret`

```python
from pivotly import get_privileged_secret

api_key = get_privileged_secret("weather-api-key")
headers = {"X-Api-Key": api_key.get_raw()}
```

**Signature:** `get_privileged_secret(secret_key: str) -> Secret`. Timeout 30 s; retried 3 times on 429 and 5xx.

| Arg | Type | Req. | Notes |
|---|---|---|---|
| `secret_key` | `str` | yes | The secret's key. Not empty, not only spaces. |

**Returns** a `Secret`. Cached for the rest of the run (a second call with the same key makes no request); the value joins redaction.

**Raises:**

| Error | Cause |
|---|---|
| `ValueError: secret_key must be a non-empty string` | Empty or non-string key |
| `ValueError: secret_key cannot be whitespace only` | Only spaces |
| `LookupError: Secret '<key>' not found or API error occurred` | Any failed request: no token, expired token, not approved, no permission, not found, timeout, network |
| `RuntimeError: Secret '<key>' API returned unexpected payload type: <type>` | Response data is not an object |
| `LookupError: Secret '<key>' has no 'value' in response` | No `value` |
| `RuntimeError: Secret '<key>' value is not a string: got <type>` | `value` is not a string |
| `ValueError: Secret '<key>' is empty. Secrets must have a non-empty value.` | `value` is `''` |

**Finding the real cause of the `LookupError`:** the SDK logs one of these on stderr first, so it is in `resultData.error` when the exception fails the run: `Secret API HTTP error for '<key>': status=<status> body=<body>`, `Secret API envelope error for '<key>': <message>`, `Timeout fetching secret '<key>' after 30s`, `Request failed for secret '<key>': <detail>`.

## `Secret`

```python
from pivotly import get_privileged_secret

password = get_privileged_secret("smtp-password")
print(repr(password))          # <Secret:smtp-password [REDACTED]>
raw = password.get_raw()       # pass this where a string is needed; never print it
```

| Member | Behaviour |
|---|---|
| `get_raw()` | The raw `str`. Use it only where the value is really needed: a header, a password argument, `PivotlyAPI(client_secret=...)`. |
| `name` | The label (the secret key). |
| `token` | A random UUID made for this object. Not the secret. |
| `str(secret)` | Raises `RuntimeError: Direct stringification of Secret '<name>' is not allowed. Use .get_raw() for intentional access.` |
| `f"{secret}"`, `format(secret)` | Raises `RuntimeError: Formatting Secret '<name>' is not allowed. Use .get_raw() for intentional access.` |
| `repr(secret)` | `<Secret:<name> [REDACTED]>` |
| `secret == other` | Compares the raw value with another `Secret` or a `str`. |
| `hash(secret)` | Based on the random `token`; never use secrets as dict keys or in sets. |
| `len(secret)` | The raw value's length. |
| `bool(secret)` | Always `True`. |

Scripts get a `Secret` from `get_privileged_secret`; the constructor `Secret(raw: str, name: str)` refuses `None` (`ValueError: Secret '<name>' has None value`), a non-string (`TypeError: Secret '<name>' must be a string, got <type>`) and `''` (`ValueError: Secret '<name>' is empty string`).

## `get_env_variable`

```python
from pivotly import get_env_variable

region = get_env_variable("default-region")
```

**Signature:** `get_env_variable(slug: str) -> str`. Timeout 30 s; retried 3 times on 429 and 5xx.

- The variable must have type `env` and be active; otherwise the backend answers 404 `Variable with slug '<slug>' not found`, which the script sees as the `LookupError` below.
- The value is a `str`, **not cached and not redacted**. Use variables for settings (ids, URLs, scopes, host names), never for secrets.

**Raises:** `ValueError: slug must be a non-empty string`; `ValueError: slug cannot be whitespace only`; `LookupError: Variable '<slug>' not found or API error occurred` (cause logged as `Variable API HTTP error for '<slug>': status=<status> body=<body>` and similar); `RuntimeError: Variable '<slug>' API returned unexpected payload type: <type>`; `LookupError: Variable '<slug>' has no 'value' in response`; `RuntimeError: Variable '<slug>' value is not a string: got <type>`.

## `resolve_connection`

```python
from pivotly import resolve_connection

creds = resolve_connection("con-crm-api")
token = creds["access_token"]          # never print creds or token
```

**Signature:** `resolve_connection(slug: str, force_refresh: bool = False) -> dict`. Sends `{"force_refresh": <bool>}`. Timeout 30 s; retried 3 times on 429 and 5xx (POST included).

| Arg | Type | Req. | Default | Notes |
|---|---|---|---|---|
| `slug` | `str` | yes | | The connection's slug. |
| `force_refresh` | `bool` | no | `False` | Ask the backend for fresh credentials. |

**Returns** the connection's credentials as a plain `dict` (the backend's `credentials`; its keys depend on the connection type). The values of `password`, `secret`, `access_token`, `token`, `api_key`, `client_secret` and `security_token` join redaction; other keys do not. Never print the dict.

Prefer `<Connector>.from_connection(slug)` (see `connectors.md`) when a connector class fits; use `resolve_connection` when you call the vendor yourself, for example with `HttpConnector`.

**Raises:**

| Error | Cause |
|---|---|
| `requests.exceptions.HTTPError: <status> Client Error: ... for url: ...` | Non-2xx answer (not wrapped). Backend causes: `Connection '<slug>' not found`, `Connection '<slug>' has no connectorName in cfg_data`, `Connection '<slug>' has no secret_key — credentials not stored in Vault`, `Job not active` (403), missing `connection:view`. |
| `requests.exceptions.HTTPError: resolve_connection envelope error: <message>` | A 2xx answer whose envelope says `error: true`. |
| `RuntimeError: API base URL not configured. Set PIVOTLY_API_URL or API_BASE_URL environment variable.` | Neither variable set (the Runner sets both: report it). |
| `RuntimeError: OAuth2 credentials not configured. ...` | No connection token: the call was not written by its literal name. |

## Functions a script should not use

| Name | Why |
|---|---|
| `set_connection_token_provider` | A hook for the worker process. A script cannot make a valid runner token. Call `resolve_connection` / `from_connection` by name instead. |
| `clear_cache()` | Empties the secret cache (returns the count). Afterwards cached secrets are **no longer redacted**, and a new `get_privileged_secret` needs a token still inside its 60 s. Don't use it. |
| `SecretCache`, `RedactingStream` | Internals of caching and redaction. The SDK installs redaction itself; values put in your own `SecretCache` are not redacted. |
| `PivotlyAPI.get_secret` | Fails in every user script (see `pivotly-api-platform.md`). Use `get_privileged_secret`. |

## What an admin must set up

Say so to the user when a script needs it; a script cannot create these for itself.

- Each secret the script reads: stored, and approved for this script (allowed-secret entry with this script as consumer).
- Each variable: type `env`, active.
- The run's identity: `secret:view`, `variable:view`, `connection:view` as needed.
- For `PivotlyAPI`: an app registration that is a Pivotly service account, with its client id, token endpoint and scope stored as `env` variables and its client secret as an approved secret (see `pivotly-api-auth.md`).
