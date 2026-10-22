# Errors and pitfalls

Every error a script run can end with, mapped to its cause and fix, plus the pitfalls that cause most of them (§9, §11); read it when a `test_run` or `run` fails, matching `resultData.error` or the last line of the traceback.

**Catchable by name:** the built-ins, `requests.exceptions.HTTPError` (after `import requests`), and from `pivotly`: `NotificationBlockedError`, `FileTooLargeError`. Everything else, `ConnectorError` included, is caught as `Exception`.

## How to use this file

1. Take `resultData.error`. A gate or timeout message is the whole text; otherwise it is a traceback — read its **last line** (`<Exception>: <message>`).
2. Find the message below (placeholders like `<k>` stand for the value).
3. Apply the fix, re-run the self-check (`runtime-and-sandbox.md`), and hand a new `test_run` over to `manage-script` on a new yes.

## SDK exception classes

| Class | Import | Raised by | Attributes | Fix |
| --- | --- | --- | --- | --- |
| `NotificationBlockedError` | `from pivotly import NotificationBlockedError` | `send_email`, `apply_gate` on gate `block` | `.gate_result` (the assessment); `str(e)` is the gate's message | Nothing to retry: the gate refused these recipients here. Report `gate_result["message"]`. |
| `FileTooLargeError` | `from pivotly import FileTooLargeError` | `file_get`: `file '<id>' base64 payload exceeds 8388608 bytes` | — | The file is over the 8 MiB base64 cap (`FILE_READ_MAX_BYTES`); no SDK method reads it in parts. |
| `ConnectorError` | not importable; catch `Exception` | `HttpConnector.request` | `code`, `message`, `retryable`, `detail`; `str(e)` is `<code>: <message>` | `ssrf_blocked`: use a public host. `network_error` with `retryable` true: retry later. `upstream_error`: the target misbehaved. |

## Run-level failures

| `resultData.error` | Cause | Fix |
| --- | --- | --- |
| `Error parsing script: <detail>` | syntax error | Fix the syntax. |
| `Import not allowed: <module>` | a refused import | Use an allowed module (`runtime-and-sandbox.md`), or ask for the package to be added to the job's allowed packages. Never work around it. |
| `Blocked name reference: __builtins__` · `Blocked builtin call: <name>()` · `Blocked attribute access: <attr> (sandbox escape vector)` · `Dynamic import not allowed: <attr>()` · `Blocked method call: <attr>() (sandbox escape vector)` · `Blocked getattr target: ...` · `Blocked getattr attribute: ...` | a blocked name | Remove it; there is no allowed equivalent. |
| `Script execution timed out after <N> seconds` | past the time limit (default 30 s) | Do less per run (smaller `limit`, fewer pages), or have the deployment's `SCRIPT_TIMEOUT` raised. |
| `Script exited with code <N>` | non-zero exit with no standard error | Raise an exception with a message. |
| a Python traceback | an uncaught exception | See the tables below. |

## Inputs, secrets, variables and connections

| Exception | Message | Cause | Fix |
| --- | --- | --- | --- |
| `ValueError`, `RuntimeError`, `TypeError` | `declare_param` messages (`param_inputs not available. ...`, `Parameter '<name>' not found. ...`, `Type mismatch for '<name>': ...`, `Cannot convert parameter '<name>' to <data_type>: ...`) | missing or mistyped `param_inputs` | Send the parameter with the same `data_type` the script declares (`inputs.md`). |
| `AttributeError` | — | a `param_inputs` item whose `data_type` is not a string | Send a string `data_type`. |
| `LookupError` | `Secret '<k>' not found or API error occurred` | no token (call not literal), token expired (after 60 s), job not running, secret not allowed for this script, or not found | Call `get_privileged_secret("<k>")` literally at the top; have an approved allowed-secret entry added for the script. |
| `LookupError` | `Variable '<slug>' not found or API error occurred` | no token, token expired, not found, variable inactive or of type `secret`, network failure | Literal call at the top; an active `env` variable. |
| `LookupError` | `Secret '<k>' has no 'value' in response` · `Variable '<slug>' has no 'value' in response` | stored value empty / `null` | Store a value. |
| `ValueError` | `secret_key must be a non-empty string` · `slug must be a non-empty string` · `... cannot be whitespace only` · `Secret '<k>' is empty. Secrets must have a non-empty value.` | bad argument or empty secret | Pass a real slug; store a value. |
| `RuntimeError` | `Direct stringification of Secret '<name>' is not allowed. ...` · `Formatting Secret '<name>' is not allowed. ...` | `str()`, `print()` or an f-string of a `Secret` | Use `.get_raw()` only where the raw value is handed to a client; never print it. |
| `RuntimeError` | `OAuth2 credentials not configured. Set CLIENT_ID and CLIENT_SECRET environment variables.` | `get_api()` or a module shortcut; or `resolve_connection` / `from_connection` without a connection token | Build `PivotlyAPI` with explicit credentials (`pivotly-api-auth.md`); call `resolve_connection` / `X.from_connection` literally. |
| `requests.exceptions.HTTPError` | `401 Client Error: ...` · `403 Client Error: ...` | `resolve_connection` with an expired token (401) or a job no longer running (403) | Resolve connections at the top. |
| `requests.exceptions.HTTPError` | `404 Client Error: ...` | unknown connection slug | Check the slug. |
| `requests.exceptions.HTTPError` | `resolve_connection envelope error: <message>` | a 2xx body with `"error": true` | Check the connection. |
| `requests.exceptions.RetryError`, `ConnectionError`, `Timeout`, `JSONDecodeError` | from `requests` | `resolve_connection`: 429/5xx after 3 retries, network failure, non-JSON body | Retry the run later. |
| `RuntimeError` | `connection '<slug>' resolved without ...` · `Connection '<slug>' did not return an access_token` | the connection lacks a key the connector needs | Fix the connection's credentials. |
| `KeyError` | `'<key>'` | a required credential key is missing | As above. |

## PivotlyAPI calls

All are `requests.exceptions.HTTPError` with `Failed to make API request: ...` unless stated.

| Message | Cause | Fix |
| --- | --- | --- |
| `RuntimeError: Pivotly API URL not configured. ...` | no base URL (outside the Runner) | Pass `api_url`. |
| `API error (401): Missing bearer token` | no OAuth2 settings and no `access_token`, or the token request failed | Pass `client_id`, `client_secret` **and** `token_endpoint`. |
| `API error (401): Authenticated user was not found in IAM` | the service-account app has no IAM user | Create the service-account user (`isServiceAccount`) for the app. |
| `API error (401): Token validation failed` (or another 401 text) | wrong audience or issuer; often `api_scope` | Set `api_scope` to the Portal API's scope. |
| `API error (403): Unknown error` | permission denied (403 bodies have no `message`) | Give the service-account user a role with the method's permission; for `config_items_filter`, pass `itemType`. |
| `API error (400): <message> (details: ...)` | validation failed | Fix the argument the message names. |
| `API error (404): <message>` | unknown item, or a route that does not exist (`iam_role_get`, `iam_user_roles_list`) | Use the replacement method. |
| `API error (410): ...` | deprecated report routes (`report_execution_result`, `report_execution_cancel`) | `report_execute(..., wait=True)`. |
| `Failed to make API request: <retry error>` | 429/5xx after 3 retries | Retry later; check for duplicate writes (pitfall 9). |
| `Failed to make API request: <timeout or connection error>` | network, or slower than `timeout` | Raise `timeout` (per call where offered). |
| `ValueError` from `config_item_get`, `config_items_filter`, `download_file` | missing arguments | Pass them. |
| `HTTPError: Failed to download file: <detail>` | `download_file` got ≥ 400 or failed | Check the URL and permission. |
| `RuntimeError: Failed to fetch secret '<k>': ...` | `get_secret` | Use `get_privileged_secret`. |

## Messaging and connectors

| Exception | Message | Cause | Fix |
| --- | --- | --- | --- |
| `ValueError` | `channel is required` · `recipients must be a non-empty list` | `notification_gate_evaluate` arguments | Pass both. |
| `ValueError` | `send_email` messages (`to is required`, `smtp_config must include host, user, and pass`, ...) | missing `to`, `subject` or SMTP settings | Pass them. |
| `NotificationBlockedError` | the gate's message | gate `block` | Report it; don't retry. |
| `NotImplementedError` | `send_sms is not yet implemented. ...` | `send_sms` | Use e-mail. |
| SMTP errors (catch `Exception`) | from the mail server | login or delivery refused | Check the SMTP settings. |
| `ValueError` | connector constructor messages | missing constructor argument | Pass it. |
| `ValueError` | Salesforce relative-path / job-state messages; HubSpot batch and list messages | bad method argument | As the message says. |
| `RuntimeError` | `SSM tunnel to ... failed to open ...` | AWS CLI, credentials or permissions | As the message says. |
| `ModuleNotFoundError` | the driver's name | a connector whose driver is not installed | Use a connector whose driver is installed. |
| driver exceptions (catch `Exception`) | from the database driver | SQL or connection errors | Fix the SQL or connection. |
| `requests.exceptions.HTTPError` | `<status> Client Error: ...` | a vendor connector's API call failed | Check the token's scopes and the arguments. |
| `ConnectorError` (catch `Exception`) | `<code>: <message>` | `HttpConnector` | See the class table above. |

## Pitfalls

1. **Capability calls must be literal.** `get_privileged_secret(...)`, `get_env_variable(...)`, `resolve_connection(...)`, `X.from_connection(...)` by those names; an alias or a call built at run time gets no token.
2. **Runner tokens last 60 seconds.** Fetch secrets, variables and connections first. Connectors that re-resolve later (Google Drive, OneDrive, Teams) fail after the window; `PivotlyAPI`'s own OAuth2 token is unaffected.
3. **Only standard output is returned.** `print` the result (JSON when parsed); standard error appears only on failure.
4. **No `sys.exit`, no `os`.** Raise an exception to fail; read inputs with `declare_param`.
5. **The standard library is a short-list.** `dataclasses`, `contextlib`, `pathlib`, `tempfile`, `subprocess`, `urllib`, `http` and others are refused. Use `HttpConnector` for HTTP.
6. **`get_api()` and the module shortcuts never work** in a user script.
7. **`api_scope` must target the Portal API**, not the caller's own app.
8. **A 403 shows as `Unknown error`.**
9. **Writes can be repeated.** `PivotlyAPI` retries `POST` / `PUT` / `PATCH` / `DELETE` on 429 and 5xx, so a write that failed with a 5xx may already be applied. A scheduled run can also be re-run **in full** after a retryable failure, up to the schedule's `parameters.max_retries` (ad-hoc runs: 0). Make writes idempotent: prefer `upsert` with a stable `source_record_ref`.
10. **`source_record_ref` must be a string**; `None` is refused.
11. **`egress_record_get` always fails** (`Domain required.`); filter `egress_records_list` instead.
12. **`save_egress_cursor` timestamps need exactly six fractional digits and an offset.**
13. **`config_items_filter` without `itemType` is a 403.**
14. **`apply_gate` needs lists**; a string `to` is split into characters.
15. **`EmailConnector` skips the notification gate**; `send_email` applies it.
16. **`get_env_variable` values are not redacted**, nor values under 4 characters, nor values removed by `clear_cache()`. Don't print them.
17. **`file_storage_location` parameters only arrive through `test_run`**; `run` refuses that type.
18. **`file_get` stops at 8 MiB of base64.**
19. **`ingest_record_stage` makes two calls**; if the second fails, the record is staged but the batch status is not.
20. **Output files need `FILE_UPLOAD_ENABLED`**; otherwise they are deleted with the workspace.
21. **`HttpConnector` errors can't be caught by class**; catch `Exception`.
22. **The default time limit is 30 seconds**; `ingest_batch_execute`, `report_execute(wait=True)` and `prompt_invoke` can take longer than a run allows.
23. **`file_save` never overwrites**: an existing name fails 409 `File already exist in storage location folder`. Use a unique name per run.
