# Errors and pitfalls

Every error message a script run can show, with its cause and the fix, and the pitfalls that cause silent wrong results. Read it whenever a run failed (match the text in the job's `resultData.error` against the tables below) and before handing over any script (check it against the pitfalls) (§9, §11).

An exception the script does not catch ends the process with a non-zero exit code; its traceback goes to stderr, and stderr becomes `resultData.error`. To handle an error, catch it with `except Exception as err:`, `print` what matters, then fail the run with `raise SystemExit("<reason>")` if it should fail.

## How to diagnose

1. Find the **last line** of `resultData.error` (the exception) and any SDK log line above it (`Secret API HTTP error for ...`, `PivotlyAPI: Failed to acquire token: ...`).
2. Match it in the tables below. Messages are quoted exactly; `<...>` marks the variable part.
3. If `output` is null and `error` has a gate message, the script never started: fix the code first.
4. If nothing matches, quote the message to the user and say it is not documented; do not guess a cause.

## Job-level errors (the Runner)

| Message | Cause | Fix |
|---|---|---|
| `Import not allowed: <name>` | The import gate rejected a module. | Use an allowed module (see `runtime-and-sandbox.md`). Files: `io` + `PivotlyAPI.file_save`; HTTP: `HttpConnector`; environment: the SDK functions. |
| `Blocked builtin call: <name>()` | `exec`, `eval`, `compile`, `__import__`, `breakpoint`, `globals` or `vars` was called. | Remove the call. Use `json.loads` instead of `eval` for data. |
| `Blocked name reference: __builtins__` | The script names `__builtins__`. | Remove it. |
| `Blocked attribute access: <attr> (sandbox escape vector)` | A blocked dunder attribute was read. | Remove it. |
| `Blocked method call: <name>() (sandbox escape vector)` | A method with a blocked dunder name was called. | Remove it. |
| `Dynamic import not allowed: <name>()` | `import_module`, `find_module`, `load_module` or `__loader__` was called. | Use a plain `import` of an allowed module. |
| `Blocked getattr target: getattr(<name>, ...) (potential sandbox escape)` | `getattr` on a blocked target. | Remove it. |
| `Blocked getattr attribute: getattr(..., '<name>') (sandbox escape vector)` or `(potential sandbox escape)` | `getattr` used to reach a blocked attribute or builtin. | Remove it. |
| `Error parsing script: <Python's message>` | A syntax error. | Fix the syntax. |
| `Script execution timed out after <N> seconds` | The script ran past the worker's limit; `output` is null. | Do less per run, page through data, or ask the admin about `SCRIPT_TIMEOUT`. |
| `Script exited with code <N>` | A non-zero exit with nothing on stderr, for example `raise SystemExit(2)`. | Print the reason to stdout, or use `raise SystemExit("<reason>")`, which writes it to stderr. |
| `Execution error: <detail>`, `Subprocess error: <detail>` | The Runner failed around the script. | Run again; if it repeats, report it with the job id. |
| A traceback ending in `MemoryError` | The process passed its address-space limit. | Hold less in memory: page through data. |
| Text ending in `... (truncated)` | `error` was longer than 10000 characters. | Print a short summary before failing. |
| `upload_info.errors`: `Failed to upload <name>: No result returned` | Output files are not uploaded in this release. | Save files with `PivotlyAPI.file_save` (see `pivotly-api-data.md`). |

The gate reports only one violation per run, not always the first by line. After fixing one, re-check the whole script for the rest before running again.

## `declare_param` errors

| Message | Cause | Fix |
|---|---|---|
| `ValueError: Parameter name must be a non-empty string` | Empty or non-string `name` | Pass the param's name. |
| `ValueError: Data type must be a non-empty string` | Empty or non-string `data_type` | Pass a type constant. |
| `ValueError: Invalid data type '<data_type>'. Must be one of: <list>` | Not one of the nine types | Use a constant from `inputs.md`. |
| `RuntimeError: param_inputs not available. Ensure job parameters include 'param_inputs' array.` | The run has no `param_inputs`, or an empty list | Start the run with `param_inputs`, or catch it for optional params. |
| `RuntimeError: Failed to parse PARAM_INPUTS: <detail>`, `RuntimeError: PARAM_INPUTS should be array, got <type>` | The Runner's value is broken | Report it. |
| `ValueError: Parameter '<name>' not found. Available: <names, or none>` | No entry with that exact, case-sensitive `name` | Fix the name, or catch it for an optional param. |
| `ValueError: Parameter '<name>' has no data_type in param_inputs` | The entry has no `data_type` (possible with `test_run`) | Add `data_type`. |
| `ValueError: Type mismatch for '<name>': expected '<requested>', got '<declared>'` | The payload's type differs from the script's | Use the same type on both sides (`string` = `text`, `int` = `integer`; nothing else is aliased). |
| `ValueError: Parameter '<name>' has no 'value' in param_inputs` | No `value` key | Add `value`. |
| `TypeError: Cannot convert parameter '<name>' to <data_type>: <reason>` | The value does not convert | Send a value of the right shape. |
| `AttributeError` from inside `declare_param` | The entry's `data_type` is not a string | Send it as a string. |

## Secret, variable and connection errors

| Message | Cause | Fix |
|---|---|---|
| `ValueError: secret_key must be a non-empty string`, `ValueError: secret_key cannot be whitespace only` | Bad key | Pass the secret's key. |
| `LookupError: Secret '<key>' not found or API error occurred` | Any failed secret request: no token, expired token, not approved for this script, no `secret:view`, not found, network | Read the `Secret API ...` log line on stderr for the status. Call `get_privileged_secret` by that name and early. Ask the admin to approve the secret for this script. |
| `PrivilegedSecretClient: RUNNER_SECRET_TOKEN not set — secret requests will fail with 401` (warning) | No secret token: the call was not written by its literal name | Call `get_privileged_secret(...)` by that name, with no alias or wrapper. |
| `LookupError: Secret '<key>' has no 'value' in response`, `RuntimeError: Secret '<key>' value is not a string: got <type>`, `RuntimeError: Secret '<key>' API returned unexpected payload type: <type>` | Unexpected answer | Report it. |
| `ValueError: Secret '<key>' is empty. Secrets must have a non-empty value.` | The stored value is `''` | Ask the admin to store a value. |
| `RuntimeError: Direct stringification of Secret '<name>' is not allowed. Use .get_raw() for intentional access.` | `str(secret)`, or a library turned it into text | Pass `secret.get_raw()`. |
| `RuntimeError: Formatting Secret '<name>' is not allowed. Use .get_raw() for intentional access.` | `f"{secret}"` or `format(secret)` | Pass `secret.get_raw()`; never print it. |
| `TypeError` from `requests` while fetching a token | A `Secret` passed as `PivotlyAPI(client_secret=...)` | Pass `secret.get_raw()`. |
| `ValueError: slug must be a non-empty string`, `ValueError: slug cannot be whitespace only` | Bad slug for `get_env_variable` | Pass the variable's slug. |
| `LookupError: Variable '<slug>' not found or API error occurred` | Any failed variable request; also a variable that is not type `env` or not active | Read the log line on stderr. Call `get_env_variable` by name and early. |
| `VariableClient: RUNNER_VARIABLE_TOKEN not set — variable requests will fail with 401` (warning) | No variable token | Call `get_env_variable(...)` by that name. |
| `LookupError: Variable '<slug>' has no 'value' in response`, `RuntimeError: Variable '<slug>' value is not a string: got <type>`, `RuntimeError: Variable '<slug>' API returned unexpected payload type: <type>` | Unexpected answer | Report it. |
| `requests.exceptions.HTTPError: 401 Client Error: Unauthorized for url: <BASE_URL>/api/v3/connections/<slug>/resolve` | The connection token expired (60 s) or a backend check failed | Call `resolve_connection` / `from_connection` at the start of the script. |
| `requests.exceptions.HTTPError: <status> Client Error: ... for url: ...` (resolve) | Not found, no `connection:view`, job not active, no stored credentials | Check the slug and the run's identity. |
| `requests.exceptions.HTTPError: resolve_connection envelope error: <message>` | A 2xx answer marked as an error | Report it. |
| `RuntimeError: OAuth2 credentials not configured. Set CLIENT_ID and CLIENT_SECRET environment variables.` | `resolve_connection` / `from_connection` without a connection token (not called by its literal name); or `get_api()`, `call()` or a module-level shortcut | Call them by name. Build your own `PivotlyAPI` client (see `pivotly-api-auth.md`). |
| `RuntimeError: API base URL not configured. Set PIVOTLY_API_URL or API_BASE_URL environment variable.` | No base URL (the Runner sets both) | Report it. |

## `PivotlyAPI` errors

| Message | Cause | Fix |
|---|---|---|
| `RuntimeError: Pivotly API URL not configured. Set PIVOTLY_API_URL environment variable or pass api_url parameter.` | No `api_url` and no `PIVOTLY_API_URL` | Leave `api_url` out; report it if it persists. |
| `requests.exceptions.HTTPError: Failed to make API request: API error (<status>): <message>` | The backend refused the call | Read `<message>` and the method's entry in the `pivotly-api-*.md` files. |
| `... API error (401): Missing bearer token` | No token: no credentials, or the token request failed (look for `PivotlyAPI: Failed to acquire token: <detail>` on stderr) | Build the client with the credential pattern; check the token endpoint, client id and secret. |
| `... API error (401): Token validation failed` | Wrong audience, usually `api_scope` left at its default | Set `api_scope` to the Portal API's scope. |
| `... API error (401): Authenticated user was not found in IAM` | The app is not a Pivotly identity | Ask the admin to add the app as a service account. |
| `... API error (403): Unknown error` | The identity lacks the method's permission | Ask the admin for the permission named in the method's entry. |
| `... Max retries exceeded with url: <path> (Caused by ResponseError('too many <status> error responses'))` | 429 or 5xx on all 4 attempts; the backend's message is hidden | Run again later. A write may have run more than once. |
| `... Max retries exceeded ... (Caused by ReadTimeoutError(...))` | No answer within `timeout` on all attempts | Raise `api.timeout`, or the method's `timeout` argument. |
| `... Max retries exceeded ... (Caused by NewConnectionError(...))` | Backend not reachable | Run again; report it if it repeats. |
| `... Expecting value: line 1 column 1 (char 0)` | The answer was not JSON | Report it. |
| `... API error (404): Route <METHOD>:<path> not found` | A method with no backend route (`iam_role_get`, `iam_user_roles_list`) | Use the replacement named in `pivotly-api-iam.md`. |
| `... API error (410): Execution result retrieval is deprecated. ...`, `... API error (410): Cancellation via DELETE is deprecated. ...` | `report_execution_result`, `report_execution_cancel`, which never work | See `pivotly-api-data.md`. |
| `... API error (400): Domain required. ...` from `egress_record_get` | The SDK never sends the domain; it never works | Use `egress_records_list` with an `id` filter (`pivotly-api-integration.md`). |
| `ValueError: Either 'slug' or 'id' must be provided` | `config_item_get` without either | Pass `slug` or `id`. |
| `ValueError: 'item_type' is required: ...` | `config_item_get` without `item_type` | Pass `item_type`. |
| `ValueError: At least one filter parameter is required` | `config_items_filter()` with no filters | Pass `itemType` at least. |
| `ValueError: channel is required`, `ValueError: recipients must be a non-empty list` | `notification_gate_evaluate` arguments | Pass both. |
| `ValueError: url must be a non-empty string` | `download_file` without a URL | Pass the URL. |
| `requests.exceptions.HTTPError: Failed to download file: <detail>` | `download_file` failed | See `pivotly-api-data.md`. |
| `FileTooLargeError: file '<file_id>' base64 payload exceeds 8388608 bytes` | `file_get` read a file over `FILE_READ_MAX_BYTES` | Download it instead (below). |
| `RuntimeError: Failed to fetch secret '<key>': ...` | `get_secret`, which never works in a user script | Use `get_privileged_secret`. |
| `ValueError: Unsupported HTTP method: <method>` | `call()` with another method | `call()` never works in a user script anyway. |

To read the status code of a raised `HTTPError`, use `err.__cause__` (its own `.response` is `None`); see `pivotly-api-auth.md`.

## Exception classes and limits

**`NotificationBlockedError`** (`from pivotly import NotificationBlockedError`): raised by `send_email` and `apply_gate` when the gate answers `block` or gives no `action`. Nothing was sent. `str(err)` is the gate's `message` (or `Notification blocked by gate`); `err.gate_result` is the whole answer. The gate is set by the admin per environment: send to allowed addresses, or ask the admin about the gate's mode.

```python
from pivotly import NotificationBlockedError, send_email

try:
    send_email(api, to="cfo@example.com", subject="Q3 numbers", body="See the portal.",
               smtp_config=smtp_config)
except NotificationBlockedError as err:
    print("Blocked:", err, err.gate_result.get("mode"))
```

(`api` and `smtp_config` built as in `messaging.md`.)

**`FileTooLargeError`** (`from pivotly import FileTooLargeError`; never from its defining package, which is rejected): raised by `file_get` when `content_base64` is longer than `FILE_READ_MAX_BYTES`. Fix: download the file instead; it needs the same permission (`folder:download` plus read access to the folder) and holds the whole file in memory.

```python
from pivotly import FileTooLargeError

try:
    found = api.file_get(file_id)["data"]
except FileTooLargeError:
    content = api.download_file(f"{api.api_url}/api/v3/files/{file_id}/download")
```

**`FILE_READ_MAX_BYTES`** (`from pivotly import FILE_READ_MAX_BYTES`): `8388608` (8 MiB) of base64, so a file of about 6 MiB.

## Messaging and connector errors

| Message | Raised by | Fix |
|---|---|---|
| `ValueError: to is required`, `ValueError: subject is required`, `ValueError: smtp_config is required`, `ValueError: smtp_config must include host, user, and pass`, `ValueError: at least one recipient (to) is required` | `send_email` | Pass the missing value. |
| `NotificationBlockedError: <message>` | `send_email`, `apply_gate` | See above. |
| `smtplib.SMTPAuthenticationError: (<code>, <text>)` and other SMTP errors | `send_email`, `EmailConnector` | Check the SMTP user and password, and the server's rules. |
| `TypeError: 'NoneType' object is not iterable` | `apply_gate` with `cc` or `bcc` = `None` | Pass `[]`. |
| `NotImplementedError: send_sms is not yet implemented. SMS connector support will be added in a future release.` | `send_sms` | Use `HttpConnector` with the SMS provider. |
| `ssrf_blocked: ...`, `network_error: ...`, `upstream_error: ...`, `config_error: ...` | `HttpConnector`, `CosentialConnector` (`ConnectorError`) | See `connectors.md`. |
| `requests.exceptions.HTTPError: <status> Client Error: <reason> for url: <url>`, `requests.exceptions.RetryError` | REST connectors | See `connectors.md`. |

**`ConnectorError`** members: `str(err)` = `<code>: <message>`; `code` (`ssrf_blocked`, `network_error`, `upstream_error`, `config_error`); `message`; `retryable` (`True` for time-outs, dropped connections and some upstream statuses); `detail`. Its package is rejected for your own imports, so catch it with `except Exception` and read `code`:

```python
from connectors import HttpConnector

http = HttpConnector(timeout=20)
try:
    response = http.request("GET", "https://api.example.com/v1/items")
except Exception as err:
    if getattr(err, "code", None) == "network_error" and getattr(err, "retryable", False):
        response = http.request("GET", "https://api.example.com/v1/items")
    else:
        raise
```

Database drivers, SMTP and `requests` raise their own errors, unchanged. Each connector's own `ValueError`, `RuntimeError`, `KeyError` and `FileNotFoundError` messages are in `connectors.md`.

## Pitfalls (check every script against these)

**Running the script**

- Stderr is dropped when the script succeeds: warnings and SDK log lines reach no one. Print what you need to stdout.
- A timeout loses everything printed (`output` is null).
- A scheduled run with `max_retries` above 0 runs the **whole script again** after a timeout or a network-, OS- or memory-style error. Make such scripts safe to run twice.
- `sys` is blocked, so no `sys.exit()`: use `raise SystemExit(...)`.
- Output files are not uploaded in this release: save files with `PivotlyAPI.file_save`.
- The process has 1 GiB of address space; `download_file` and `file_get` hold the whole file in memory.
- Import the connector, not its driver: `import sqlite3`, `import smtplib` and `import psycopg2` are judged by the gate like any other import.
- `requests` is in the default allowed list, but the deployed list may differ (open question). For HTTP, `HttpConnector` works without it.

**Secrets, variables and connections**

- Call `get_privileged_secret`, `get_env_variable`, `resolve_connection` and `from_connection` by those literal names. An alias, a variable holding the function or a wrapper hides the call, and no token is minted.
- Make those calls first: each token expires 60 seconds after it is minted, and the clock starts before the script runs.
- Connectors that renew their vendor token mid-run call `resolve_connection` again, so they can fail in long runs.
- Don't configure `logging` handlers before the first secret is fetched; such a handler writes without redaction. Prefer `print` of non-secret values.
- Pass `secret.get_raw()` wherever a library wants a string; never print it.
- Variable values are not redacted: keep credentials in secrets, not variables.

**PivotlyAPI**

- `get_api()`, `call()` and the module-level `domain_read`, `data_write` and `prompt_invoke` never work in a user script. Build a client with the credential pattern.
- Leaving `api_scope` at its default gets 401 `Token validation failed`.
- Every method retries 429, 5xx, connection errors and read timeouts, writes included, so a write can run more than once:
  - `prompt_invoke` with the default 30 s timeout queues a new run on each retry: pass `timeout=60`.
  - `report_execute(wait=True)` runs the report again after a 500 or a client timeout.
  - `ingest_batch_execute` sends the load again after a client timeout.
  - `file_save` can answer 409 `File already exist in storage location folder` to its own retry, after the first attempt saved the file.
- After retries on a 5xx the backend's message is lost (`Max retries exceeded ... too many 500 error responses`).
- The raised `HTTPError` has `.response` `None`; read the status from `err.__cause__`.
- Portal rows have camelCase keys (`item["cfgData"]`), but arguments are snake_case (`cfg_data=`).
- On an update, pass `name` and `enabled` to `config_item_save`, or the item is renamed to its slug and a disabled item is enabled again.
- `sortModel` and `filterModel` must be JSON strings; an invalid one is ignored silently.
- `workers_list` takes `includeArchived` / `includeStale` as the strings `"true"` / `"false"`.
- `jobs_by_item` and `iam_role_users` return only the first 25 rows.
- `domain_read` sends `max_expand_items=0` by default: pass it when you use `expands`.
- `ingest_record_stage` makes two requests per record.
- `app_event_log` never raises; a refused event is lost silently.

**Messaging**

- `send_email` ignores unknown keyword arguments such as `reply_to`, `headers` and `attachments`.
- `send_email` needs `setting:view` for the gate check; without it the call fails with 403 and nothing is sent.
- A `restrict` answer changes the subject, bodies and recipients; `result["recipients"]` shows where the mail went.
- `apply_gate` needs lists for `to`, `cc` and `bcc`; a string is split into characters and `None` raises `TypeError`.
- Don't pass `api.app_event_log` as `apply_gate`'s `log_event`.

**Connectors**

- `HttpConnector` refuses private, loopback and other non-public addresses (`ssrf_blocked`).
- `HttpConnector` does not raise on 4xx or 5xx: check `response.ok`.
- The database connectors do not roll back for you: after a failed statement call `rollback()`.
- Close connectors in `finally`; use `SSMTunnelConnector` in `with`; `HttpConnector` has no `close()`.
