# Secrets, variables and connections (doc §4)

Read this when a script needs a secret, an environment variable or a connection's credentials, or when it fails with `Secret '<key>' not found`, `Variable '<slug>' not found`, a 401 or 403 from a resolve, or a `Secret` formatting error. It covers capability tokens and their timing, `get_privileged_secret`, `get_env_variable`, `resolve_connection`, the `Secret` object, the cache helpers, and what an admin must set up first.

## Capability tokens: why the literal names and the timing matter

`get_privileged_secret`, `get_env_variable` and `resolve_connection` (with every connector's `from_connection`) need a short-lived token that the Runner mints only when the script asks for it.

| Capability | Literal call names the Runner looks for | Token |
|---|---|---|
| secret access | `get_privileged_secret` | `RUNNER_SECRET_TOKEN` |
| connection resolve | `resolve_connection`, `from_connection` | `RUNNER_CONNECTION_TOKEN` |
| variable access | `get_env_variable` | `RUNNER_VARIABLE_TOKEN` |

- **Detection is static.** Before the run, the Runner scans the source (and imported scripts) for calls with those names, as `f(...)` or `x.f(...)`. A call in a branch that never runs still counts.
- **A call through another name is not detected**, for example `f = resolve_connection; f('x')` or a `getattr` lookup. The token is then missing. Always write the call with the function's own name.
- **Lifetime: 60 seconds** from when the Runner builds the environment, just before the process starts. The backend allows 5 seconds of clock skew.
- The backend serves these calls only while the job is `processing`.

**So:** call these functions at the top of the script, before any slow work (big reads, loops, vendor calls). A secret is cached after its first fetch; a variable isn't, so keep its value in a Python variable. Connectors that resolve their connection again later (`references/connectors.md`) fail once the 60 seconds are over.

What a script sees when the token is missing or expired:

| Function | Token missing | Token expired or refused (401) | 429/5xx after 3 retries |
|---|---|---|---|
| `get_privileged_secret` | a WARNING on stderr when the client is built, then `LookupError: Secret '<key>' not found or API error occurred` | the same `LookupError`, after the ERROR line `Secret API HTTP error for '<key>': status=401 body={'error': 'Unauthorized'}` | the same `LookupError`, after `Request failed for secret '<key>': <text>` |
| `get_env_variable` | WARNING, then `LookupError: Variable '<slug>' not found or API error occurred` | the same, after `Variable API HTTP error for '<slug>': status=401 ...` | the same, after `Request failed for variable '<slug>': <text>` |
| `resolve_connection` / `from_connection` | falls back to the run identity, which then needs `connection.view` | `requests.exceptions.HTTPError: 401 Client Error: Unauthorized for url: ...` | `requests.exceptions.RetryError`, unchanged |

The warnings are `PrivilegedSecretClient: RUNNER_SECRET_TOKEN not set — secret requests will fail with 401` and `VariableClient: RUNNER_VARIABLE_TOKEN not set — variable requests will fail with 401`. stderr is dropped when the run succeeds, so these lines show only in failed runs.

## `get_privileged_secret(secret_key: str) -> Secret`

```python
from pivotly import get_privileged_secret

api_key = get_privileged_secret('vendor-api-key')
headers = {'X-Api-Key': api_key.get_raw()}
```

- `secret_key` is the secret's slug; surrounding spaces are stripped.
- It sends `GET /api/v3/secrets/{secret_key}` with the runner token (3 retries on 429/500/502/503/504, 30-second timeout).
- The backend checks, in order:
  1. the token is valid for secret access (else 401, or 429 when rate-limited);
  2. the job is `processing` (else 400 `Secret access is only permitted for active jobs`);
  3. an **approved** allowed-secret row exists for this script's slug (else 400 `Secret is not allowed to be used`). The secret must be approved for the script in the Portal before the script can read it; the script can't do that itself (What an admin must set up, below). The same approval covers a `test_run` of that script;
  4. the run identity has `secret.view` (else 403 `The run's identity does not have secret:view`).
- Returns a `Secret`. It is cached under its key for the rest of the run, and its value is redacted from stdout and stderr from then on.
- Every backend failure, timeout or network error becomes the same `LookupError`; the real reason is only in the ERROR line on stderr.

| Exception | Message |
|---|---|
| `ValueError` | `secret_key must be a non-empty string` / `secret_key cannot be whitespace only` |
| `LookupError` | `Secret '<key>' not found or API error occurred` |
| `RuntimeError` | `Secret '<key>' API returned unexpected payload type: <type>` |
| `LookupError` | `Secret '<key>' has no 'value' in response` |
| `RuntimeError` | `Secret '<key>' value is not a string: got <type>` |
| `ValueError` | `Secret '<key>' is empty. Secrets must have a non-empty value.` |

ERROR lines before the `LookupError`: `Secret API HTTP error for '<key>': status=<status> body=<body>`, `Secret API envelope error for '<key>': <message>`, `Timeout fetching secret '<key>' after 30s`, `Request failed for secret '<key>': <error>`.

Don't use `PivotlyAPI.get_secret`: it works only for a key already cached by `get_privileged_secret` (`references/pivotly-api-platform.md`).

## `get_env_variable(slug: str) -> str`

```python
from pivotly import get_env_variable

region = get_env_variable('default-region')
```

- Sends `GET /api/v3/variables/{slug}` with the runner token; retries and timeout as above.
- The backend needs the job `processing` (else 400 `Variable access is only permitted for active jobs`) and `variable.view` on the run identity (else 403 `The run's identity does not have variable:view`). It returns only an **active** variable of type **`env`**; anything else is 404 `Variable with slug '<slug>' not found`.
- Returns the value as a `str`. It is **not cached and not redacted**, so never put a credential in a variable. Keep settings there, such as host names, ids and scopes; a credential belongs in a secret.

| Exception | Message |
|---|---|
| `ValueError` | `slug must be a non-empty string` / `slug cannot be whitespace only` |
| `LookupError` | `Variable '<slug>' not found or API error occurred` (any HTTP error, 404 included, envelope error, timeout or network failure) |
| `RuntimeError` | `Variable '<slug>' API returned unexpected payload type: <type>` |
| `LookupError` | `Variable '<slug>' has no 'value' in response` (also when the stored value is `null`) |
| `RuntimeError` | `Variable '<slug>' value is not a string: got <type>` |

## `resolve_connection(slug: str, force_refresh: bool = False) -> dict`

```python
from pivotly import resolve_connection

creds = resolve_connection('crm-prod')
base_url = creds.get('base_url')
```

- Prefer a connector's `X.from_connection(slug)`, which calls this for you (`references/connectors.md`). Call `resolve_connection` directly only when no connector class fits.
- `force_refresh=True` asks the backend to refresh the credentials, for example an OAuth access token.
- **The connection must exist and be finished,** else 404:
  - `Connection '<slug>' not found`: check the slug;
  - `Connection '<slug>' has no connectorName in cfg_data not found`, `Connection '<slug>' has no secret_key — credentials not stored in Vault not found` (the texts really end that way) or `Vault secret '<key>' is empty or not found`: nobody finished connecting it. The user does that in the Portal.
- **An OAuth token that can't be renewed** answers 500, so you see `RetryError` without the reason. Some connection types answer 400 instead, with a text such as `... Sign in to Mailchimp again.` In both cases, the user connects it again in the Portal.
- **With the connection token:** `POST /api/v3/connections/{slug}/resolve` with body `{"force_refresh": <bool>}` (POST retried on 429/5xx, 30-second timeout). The backend needs the job `processing` (else 403 `Job not active`) and `connection.view` on the run identity (else 403 `The run's identity does not have connection:view`).
- **Without the token:** the same POST through `get_api()` as the run identity, which needs `connection.view` (else 403 `You do not have the connection.view permission.`). If the run identity token is also missing, this raises `RuntimeError: OAuth2 credentials not configured. ...` (`references/pivotly-api-auth.md`).
- **Returns** `data.credentials` (or `data` when there is no `credentials` key) as a dict of **raw strings**, not `Secret` objects. Which keys come back depends on the connection's connector type, and isn't documented per type (gap). Never guess a key: print only the **names** once in a test run, `print(sorted(creds))`, and read them with `.get(...)`.
- As a side effect, the values of the keys `password`, `secret`, `access_token`, `token`, `api_key`, `client_secret` and `security_token` (4+ characters), and any private-key material, are cached so they're redacted from output. **Every other key prints in clear text,** for example `apiKey`, `refresh_token` or a connection string. Never print or log the dict.

| Exception | When |
|---|---|
| `RuntimeError: API base URL not configured. Set PIVOTLY_API_URL or API_BASE_URL environment variable.` | token path, and the Runner has no API base URL |
| `requests.exceptions.HTTPError`, requests' own text (`403 Client Error: Forbidden for url: <BASE_URL>/api/v3/connections/<slug>/resolve`) | token path, HTTP 400 or higher |
| `requests.exceptions.HTTPError: resolve_connection envelope error: <message>` (plus ` (details: ...)`) | token path, error envelope |
| `requests.exceptions.HTTPError: Failed to make API request: API error (<status>): <message>` | run-identity path |
| `ConnectionError`, `Timeout`, `RetryError` from `requests`, unwrapped | token path |

On the token path the status is `err.response.status_code`, and the backend's message is only in `err.response.json()['message']`:

```python
import requests
from pivotly import resolve_connection

try:
    creds = resolve_connection('crm-prod')
except requests.exceptions.HTTPError as err:
    answer = err.response.json() if err.response is not None else {}
    raise SystemExit(f"Could not resolve crm-prod: {answer.get('message') or err}")
```

`set_connection_token_provider` is a hook for the connector lane. A script has no other source of a valid connection token, so don't use it.

## The `Secret` object

`get_privileged_secret` returns a `Secret`, which keeps the value from being printed by accident.

| Member | Behaviour |
|---|---|
| `get_raw()` | the raw string. Use it only where the value is sent: a header, a driver's password argument, a connector constructor. Never print it |
| `name` | the key it was fetched with |
| `token` | a random UUID made at construction; not the secret and not an auth token |
| `str(s)`, `print(s)`, `'%s' % s` | `RuntimeError: Direct stringification of Secret '<name>' is not allowed. Use .get_raw() for intentional access.` |
| `f'{s}'`, `format(s)`, `'{}'.format(s)` | `RuntimeError: Formatting Secret '<name>' is not allowed. Use .get_raw() for intentional access.` |
| `repr(s)` | `<Secret:<name> [REDACTED]>` |
| `bool(s)` | always `True` |
| `s == other` | compares raw values with another `Secret` or a `str` |
| `hash(s)` | hashes `token`, so equal secrets hash differently: never use a secret as a dict key or set member |
| `len(s)` | length of the raw value |

Building `Secret(raw, name)` yourself neither caches nor redacts it (`None` raises `ValueError: Secret '<name>' has None value`, a non-string `TypeError: Secret '<name>' must be a string, got <type>`, `''` `ValueError: Secret '<name>' is empty string`).

Fix for the formatting errors: pass `s.get_raw()` where the value is needed, and never print it. In an f-string the call goes inside the braces: `f'Bearer {s.get_raw()}'`.

## The cache and redaction helpers

A script rarely needs these:

- `clear_cache() -> int` empties the SDK's secret cache and returns the count. Cleared values are **no longer redacted**, and fetching them again needs a token that's still valid. Don't call it.
- `SecretCache` (`get`, `set`, `clear`, `size`, `get_all_raw_values`) is a name-to-`Secret` map. Redaction reads only the SDK's own cache, so values in your own instance aren't redacted.
- `RedactingStream(stream, get_secrets_fn)` is what wraps stdout and stderr, from the first cached secret on. What it misses, an earlier log handler above all, is listed under Redaction in `references/runtime-and-sandbox.md`.
- `key_material_secrets(credentials) -> list` returns the private-key strings in a credentials dict; it caches nothing.

## What an admin must set up

A script can't create any of this for itself, and must never try, not even with `variable_save` or `config_item_save`. When the code needs one of these, say so to the user in the hand-over, and name who sets it up:

- **each secret** the script reads: stored, and approved for this script;
- **each variable:** type `env`, active;
- **each connection:** created and finished connecting;
- **each package** outside the default list: approved, or added to the Runner's list;
- **the permissions of the run identity** (the script's Run As account, or whoever starts the run): `secret.view`, `variable.view` and `connection.view` as needed, plus those of the Pivotly calls the script makes (`references/pivotly-api-auth.md`).
