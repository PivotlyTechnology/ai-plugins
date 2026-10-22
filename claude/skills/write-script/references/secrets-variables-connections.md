# Secrets, variables and connections

How a script gets secrets, `env` variables and connection credentials through runner tokens, and the `Secret` wrapper (§4); read it before any script that needs a password, key, setting value or connection.

## Runner tokens (capabilities)

The Runner hands the script a token only when the code contains a **literal call** whose function name, or attribute name in `x.name(...)`, is a trigger name:

| Capability | Trigger names | Token variable | Purpose | Route it opens |
| --- | --- | --- | --- | --- |
| Secret access | `get_privileged_secret` | `RUNNER_SECRET_TOKEN` | `secret_access` | `GET /api/v3/secrets/{slug}` |
| Variable access | `get_env_variable` | `RUNNER_VARIABLE_TOKEN` | `variable_access` | `GET /api/v3/variables/{slug}` |
| Connection resolve | `resolve_connection`, `from_connection` | `RUNNER_CONNECTION_TOKEN` | `connection_resolve` | `POST /api/v3/connections/{slug}/resolve` |

- **Static scan.** Control flow is ignored: a call inside an `if` that never runs still mints the token. A call made under another name mints nothing — e.g. assigning `get_privileged_secret` to a variable and calling that, calling it through `getattr`, or wrapping it in your own helper that is called instead.
- **Lifetime: 60 seconds** from minting, just before the process starts; the backend allows 5 seconds of clock skew. Fetch every secret, variable and connection **at the top of the script**, before slow work.
- A cached secret keeps working after the token expires. Variables and connections are fetched again on every call, so a late call fails.
- Each token is bound to one job and one purpose. For **secrets and connections** the job must also still be running (`processing`); the variable route checks only the token.
- If minting fails, the script starts without that token.

**When the token is missing or expired:**

| Call | No token | Expired or refused token |
| --- | --- | --- |
| `get_privileged_secret` | `LookupError("Secret '<k>' not found or API error occurred")` | the same |
| `get_env_variable` | `LookupError("Variable '<slug>' not found or API error occurred")` | the same |
| `resolve_connection` / `from_connection` | falls back to `get_api()` → `RuntimeError("OAuth2 credentials not configured. Set CLIENT_ID and CLIENT_SECRET environment variables.")` | `requests.exceptions.HTTPError`: `401 Client Error: ...` (expired) or `403 Client Error: ...` (job no longer running) |

## `get_privileged_secret`

```text
get_privileged_secret(secret_key: str) -> Secret
```

| Arg | Type | Req. | Notes |
| --- | --- | --- | --- |
| `secret_key` | str | yes | The secret's slug; surrounding spaces removed. |

- Sends `GET /api/v3/secrets/{secret_key}` with the runner token (header `x-python-runner-signed-token`).
- **Allowed-secret rule:** the job must be `processing`, must name a config item, and there must be an **approved allowed-secret entry** for that secret and this script (consumer type `script`, consumer slug the script's slug). Otherwise the backend says `Secret is not allowed to be used`, which the script sees as the `LookupError` below.
- On success the value is wrapped in a `Secret`, cached for the process (a second call with the same key makes no request), and redacted from output.

| Raises | Message |
| --- | --- |
| `ValueError` | `secret_key must be a non-empty string` · `secret_key cannot be whitespace only` · `Secret '<k>' is empty. Secrets must have a non-empty value.` |
| `LookupError` | `Secret '<k>' not found or API error occurred` (no token, expired, not allowed, not found, network) · `Secret '<k>' has no 'value' in response` |
| `RuntimeError` | `Secret '<k>' API returned unexpected payload type: <type>` · `Secret '<k>' value is not a string: got <type>` |

```python
from pivotly import get_privileged_secret

db_password = get_privileged_secret("warehouse-db-password")
```

## `get_env_variable`

```text
get_env_variable(slug: str) -> str
```

| Arg | Type | Req. | Notes |
| --- | --- | --- | --- |
| `slug` | str | yes | Surrounding spaces removed. |

- Sends `GET /api/v3/variables/{slug}` with the runner token. Finds only an **active** variable of type `env`; a `secret`-type variable is not found.
- Returns the value as `str` (an empty string as is). **Not cached and not redacted**: never print a sensitive variable; store sensitive values as secrets.

| Raises | Message |
| --- | --- |
| `ValueError` | `slug must be a non-empty string` · `slug cannot be whitespace only` |
| `LookupError` | `Variable '<slug>' not found or API error occurred` · `Variable '<slug>' has no 'value' in response` (stored value `null`) |
| `RuntimeError` | `Variable '<slug>' API returned unexpected payload type: <type>` · `Variable '<slug>' value is not a string: got <type>` |

```python
from pivotly import get_env_variable

region = get_env_variable("default-region")
```

## `resolve_connection`

```text
resolve_connection(slug: str, force_refresh: bool = False) -> dict
```

| Arg | Type | Req. | Default | Notes |
| --- | --- | --- | --- | --- |
| `slug` | str | yes | — | The connection's slug. |
| `force_refresh` | bool | no | `False` | Ask the backend to refresh an OAuth token even if not expired. |

- Sends `POST /api/v3/connections/{slug}/resolve` with body `{"force_refresh": <bool>}` and the runner token; timeout 30 s; retried up to 3 times on 429/500/502/503/504. The job must be `processing` (`Job not active` otherwise).
- Returns the `credentials` dict of the response (`data` = `{"type": "<connector name>", "credentials": {...}}`), or `data` itself if there is no `credentials` key. The keys depend on the connection.
- Values of `password`, `secret`, `access_token`, `token`, `api_key`, `client_secret`, `security_token` with 4 or more characters are cached as secrets named `connection:<slug>:<key>`, so they are redacted. Other keys (e.g. `refresh_token`, a service-account JSON) are **not**; don't print the dict.
- Usually you call `<Connector>.from_connection(slug)` instead (`connectors.md`); it calls this for you and is itself a trigger name.

| Raises | Cause |
| --- | --- |
| `RuntimeError` | `API base URL not configured. Set PIVOTLY_API_URL or API_BASE_URL environment variable.` |
| `RuntimeError` | no connection token: the `get_api()` message above |
| `requests.exceptions.HTTPError` | `404 Client Error: ...` (unknown slug), `403 Client Error: ...` (job not running), `401 Client Error: ...` (expired or refused token) |
| `requests.exceptions.HTTPError` | `resolve_connection envelope error: <message>` (plus ` (details: ...)`): a 2xx body with `"error": true` |
| `requests.exceptions.RetryError` | 429/5xx after 3 retries |
| `requests.exceptions.ConnectionError`, `requests.exceptions.Timeout` | network failure or no answer in 30 s |
| `requests.exceptions.JSONDecodeError` | a body that is not JSON |

```python
from pivotly import resolve_connection

creds = resolve_connection("warehouse-postgres")
host = creds["host"]
```

## `clear_cache`

```text
clear_cache() -> int
```

No arguments, no network call. Empties the process's secret cache and returns how many entries it held. Afterwards `get_privileged_secret` fetches again (needs a live token) and the cleared values are **no longer redacted**. The cache is cleared at exit anyway; a script rarely needs this.

## `Secret`

`Secret(raw: str, name: str)` wraps a secret so it cannot be printed by accident. Scripts get one from `get_privileged_secret`; they do not build it.

| Member | Behaviour |
| --- | --- |
| `get_raw()` | the raw string. Use it only to hand the value to a client, driver or header. |
| `name` | property: the secret key |
| `token` | property: a random UUID string per instance |
| `str(s)`, `print(s)`, `"%s" % s` | `RuntimeError("Direct stringification of Secret '<name>' is not allowed. Use .get_raw() for intentional access.")` |
| `f"{s}"`, `format(s)` | `RuntimeError("Formatting Secret '<name>' is not allowed. Use .get_raw() for intentional access.")` |
| `repr(s)` | `<Secret:<name> [REDACTED]>` |
| `bool(s)` | always `True` |
| `s == other` | compares raw values with another `Secret` or a `str` |
| `hash(s)`, `len(s)` | hash of `token`; length of the raw value |

Constructor errors: `None` → `ValueError("Secret '<name>' has None value")`; not a `str` → `TypeError("Secret '<name>' must be a string, got <type>")`; `""` → `ValueError("Secret '<name>' is empty string")`.

```python
from pivotly import get_privileged_secret

api_key = get_privileged_secret("crm-api-key")
headers = {"X-Api-Key": api_key.get_raw()}
```

## Internals a script never needs

`SecretCache` (methods `get`, `set`, `clear`, `size`, `get_all_raw_values`) and `RedactingStream` (`write`, `flush`) are importable but internal. A new `SecretCache()` is a separate, empty cache whose values are **not** redacted (redaction reads only the module's own cache), so do not use it to store secrets. None of them makes a network call.

## Pattern

```python
from pivotly import get_privileged_secret, get_env_variable, resolve_connection

# 1. Every capability call first, by its literal name.
smtp_password = get_privileged_secret("smtp-password")
smtp_host = get_env_variable("smtp-host")
creds = resolve_connection("warehouse-postgres")

# 2. Slow work afterwards.
```
