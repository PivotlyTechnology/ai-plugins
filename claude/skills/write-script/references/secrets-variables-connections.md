How a script gets secrets, `env` variables and connection credentials, and how the 60-second runner tokens behind them work (§4); read it whenever a script needs a credential, a configured value or a connection.

# Secrets, variables and connections

All of these are imported from `pivotly`.

## Runner tokens

The Runner mints a token for a capability only when the code contains a **literal call** whose function name, or method name in `x.name(...)`, is a trigger name. The scan is static:

- a call inside an `if` that never runs still mints the token;
- a call through another name (`fetch = get_privileged_secret; fetch("k")`), `getattr`, or a wrapper mints **nothing**.

| Capability | Trigger names | Token variable | Backend route |
| --- | --- | --- | --- |
| Secret access | `get_privileged_secret` | `RUNNER_SECRET_TOKEN` | `GET /api/v3/secrets/{slug}` |
| Variable access | `get_env_variable` | `RUNNER_VARIABLE_TOKEN` | `GET /api/v3/variables/{slug}` |
| Connection resolve | `resolve_connection`, `from_connection` | `RUNNER_CONNECTION_TOKEN` | `POST /api/v3/connections/{slug}/resolve` |

- **Lifetime: 60 seconds** from minting, which happens just before the process starts (the backend allows 5 seconds of clock skew). Fetch every secret, variable and connection **at the top of the script**.
- A secret, once fetched, is cached for the rest of the process and keeps working after the token expires. Variables and connections are fetched again on **every** call, so a later call fails once the token has expired.
- Each token is bound to one job and one purpose. Secrets and connections also require the job to still be running (`processing`); the variable route checks only the token.
- If minting fails, the script starts without that token.

What a missing or expired token looks like:

| Call | No token | Expired or refused token |
| --- | --- | --- |
| `get_privileged_secret` | `LookupError("Secret '<k>' not found or API error occurred")` | same |
| `get_env_variable` | `LookupError("Variable '<slug>' not found or API error occurred")` | same |
| `resolve_connection`, `X.from_connection` | `RuntimeError("OAuth2 credentials not configured. Set CLIENT_ID and CLIENT_SECRET environment variables.")` | `requests.exceptions.HTTPError`: `401 Client Error: ...` (expired) or `403 Client Error: ...` (job no longer running) |

## `get_privileged_secret`

```text
get_privileged_secret(secret_key: str) -> Secret
```

| Arg | Type | Required | Notes |
| --- | --- | --- | --- |
| `secret_key` | str | yes | The secret's slug; surrounding spaces are removed. |

- Needs the runner token, a running job, and an **approved allowed-secret entry** for that secret and this script (consumer type `script`, consumer slug = the script's slug). Without the entry the backend refuses (`Secret is not allowed to be used`), which the script sees as the `LookupError` below.
- Returns a `Secret`, caches it for the process (a second call with the same key makes no request), and redacts its value from output.

| Raises | Message |
| --- | --- |
| `ValueError` | `secret_key must be a non-empty string` · `secret_key cannot be whitespace only` · `Secret '<k>' is empty. Secrets must have a non-empty value.` |
| `LookupError` | `Secret '<k>' not found or API error occurred` (no token, expired token, not allowed, not found, network failure) · `Secret '<k>' has no 'value' in response` |
| `RuntimeError` | `Secret '<k>' API returned unexpected payload type: <type>` · `Secret '<k>' value is not a string: got <type>` |

```python
from pivotly import get_privileged_secret
db_password = get_privileged_secret("warehouse-db-password")
```

## `get_env_variable`

```text
get_env_variable(slug: str) -> str
```

| Arg | Type | Required | Notes |
| --- | --- | --- | --- |
| `slug` | str | yes | Surrounding spaces are removed. |

- Finds only an **active** variable of type `env`; a `secret`-type variable is not found (read it with `get_privileged_secret`).
- Returns the value as `str` (an empty string is returned as is). **Not cached and not redacted**: never use it for anything sensitive, and do not print values you would not show.

| Raises | Message |
| --- | --- |
| `ValueError` | `slug must be a non-empty string` · `slug cannot be whitespace only` |
| `LookupError` | `Variable '<slug>' not found or API error occurred` · `Variable '<slug>' has no 'value' in response` (stored value is `null`) |
| `RuntimeError` | `Variable '<slug>' API returned unexpected payload type: <type>` · `Variable '<slug>' value is not a string: got <type>` |

```python
from pivotly import get_env_variable
region = get_env_variable("default-region")
```

## `resolve_connection`

```text
resolve_connection(slug: str, force_refresh: bool = False) -> dict
```

| Arg | Type | Required | Default | Notes |
| --- | --- | --- | --- | --- |
| `slug` | str | yes | | The connection's slug. |
| `force_refresh` | bool | no | `False` | Ask the backend to refresh an OAuth token even if it has not expired. |

- Sends `{"force_refresh": ...}` with the connection token; 30-second timeout; retried up to 3 times on 429, 500, 502, 503, 504. The job must still be running.
- Returns the connection's `credentials` dict (keys depend on the connection type), or the whole `data` when there is no `credentials` key.
- These keys, when 4 or more characters long, are cached as secrets and redacted: `password`, `secret`, `access_token`, `token`, `api_key`, `client_secret`, `security_token`. Others (for example `refresh_token` or a service-account JSON) are **not** redacted.
- Most connector classes offer `X.from_connection(slug)`, which calls this for you and is a trigger name too (`references/connectors.md`).

| Raises | Cause |
| --- | --- |
| `RuntimeError` | `API base URL not configured. Set PIVOTLY_API_URL or API_BASE_URL environment variable.` (outside the Runner) |
| `RuntimeError` | No connection token (no literal call): the `OAuth2 credentials not configured. ...` message |
| `requests.exceptions.HTTPError` | `404 Client Error: ...` (unknown slug), `403 Client Error: ...` (job no longer running), `401 Client Error: ...` (expired or refused token) |
| `requests.exceptions.HTTPError` | `resolve_connection envelope error: <message>` (plus ` (details: ...)`): a 2xx body with `"error": true` |
| `requests.exceptions.RetryError` | 429 or 5xx still failing after 3 retries |
| `requests.exceptions.ConnectionError`, `requests.exceptions.Timeout` | Network failure or no answer within 30 seconds |
| `requests.exceptions.JSONDecodeError` | The body is not JSON |

```python
from pivotly import resolve_connection
creds = resolve_connection("warehouse-postgres")
host = creds["host"]
```

## `clear_cache`

```text
clear_cache() -> int
```

No arguments, no request. Empties the process's secret cache and returns how many entries it held. Afterwards `get_privileged_secret` must fetch again (needs a live token), and the cleared values are **no longer redacted**. The cache is cleared at process exit anyway, so a script rarely needs this.

## `Secret`

What `get_privileged_secret` returns. A script does not build one.

| Member | Behaviour |
| --- | --- |
| `get_raw()` | The raw string. Use it only to hand the value to a client, driver or header. |
| `name` | The secret key it was fetched with. |
| `token` | A random UUID string, unique per instance. |
| `str(s)`, `print(s)`, `"%s" % s` | `RuntimeError("Direct stringification of Secret '<name>' is not allowed. Use .get_raw() for intentional access.")` |
| `f"{s}"`, `format(s)` | `RuntimeError("Formatting Secret '<name>' is not allowed. Use .get_raw() for intentional access.")` |
| `repr(s)` | `<Secret:<name> [REDACTED]>` |
| `bool(s)` | Always `True`. |
| `s == other` | Compares raw values with another `Secret` or a `str`. |
| `hash(s)`, `len(s)` | Hash of `token`; length of the raw value. |

Constructing one by hand (`Secret(raw, name)`) raises `ValueError("Secret '<name>' has None value")`, `TypeError("Secret '<name>' must be a string, got <type>")` or `ValueError("Secret '<name>' is empty string")` for bad input.

```python
from pivotly import get_privileged_secret
api_key = get_privileged_secret("crm-api-key")
headers = {"X-Api-Key": api_key.get_raw()}
```

## Internal classes

`SecretCache` and `RedactingStream` are importable but internal; a script never needs them. A new `SecretCache()` is a separate empty cache, and redaction reads only the SDK's own cache, so values put in a new instance are not redacted. Do not use these to inspect or print cached secrets (`get_all_raw_values()` returns raw values).
