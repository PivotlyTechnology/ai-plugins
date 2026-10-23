Every error a script run can report, mapped to its cause and fix, plus the pitfalls that cause most failures (§9, §11); read it whenever a run fails, its output is empty, or before finalizing a script.

# Errors and pitfalls

Take the job's `resultData.error` (or `resultData.output` when the problem is wrong or empty output), find the message below, explain the cause in plain words, and propose the fix. A gate error means nothing ran; a traceback means the script ran until that line.

Exceptions a script can catch by class: the built-ins, `requests.exceptions.HTTPError` (and the other `requests.exceptions` classes; `requests` is an allowed package), and from `pivotly`: `NotificationBlockedError`, `FileTooLargeError`. Everything else, `ConnectorError` and SMTP or driver errors included, is caught as `Exception`.

## SDK exception classes

| Class | Import | Raised by | Details | What to do |
| --- | --- | --- | --- | --- |
| `NotificationBlockedError` | `from pivotly import NotificationBlockedError` | `send_email`, `apply_gate` on gate `block` | `.gate_result` (the assessment); `str(e)` is the gate's message | Nothing to retry: the gate refused these recipients in this environment. Report `gate_result["message"]`. Never route around it. |
| `FileTooLargeError` | `from pivotly import FileTooLargeError` | `file_get`: `file '<id>' base64 payload exceeds 8388608 bytes` | | The file is over the 8 MiB base64 cap; no SDK method reads it in parts. |
| `ConnectorError` | not importable; catch `Exception` | `HttpConnector.request` | `code`, `message`, `retryable`, `detail`; `str(e)` is `<code>: <message>` | `ssrf_blocked`: use a public host. `network_error` with `retryable` true: retry the run later. `upstream_error`: the target misbehaved. |

## Run-level failures (`resultData.error`)

| Message | Cause | Fix |
| --- | --- | --- |
| `Error parsing script: <detail>` | Syntax error. | Fix the syntax. |
| `Import not allowed: <module>` | A refused import (`runtime-and-sandbox.md`). | Use an allowed module or a connector class; or ask an administrator to add the package to the job's allowed packages. Blocked modules can never be re-admitted. |
| `Blocked name reference: __builtins__` · `Blocked builtin call: <name>()` · `Blocked attribute access: <attr> (sandbox escape vector)` · `Dynamic import not allowed: <attr>()` · `Blocked method call: <attr>() (sandbox escape vector)` · `Blocked getattr target: ...` · `Blocked getattr attribute: ...` | A blocked name. | Remove it. There is no allowed equivalent, and no workaround is acceptable. |
| `Script execution timed out after <N> seconds` | Past the time limit (default 30). | Do less per run (smaller pages, fewer records), or ask for the deployment's `SCRIPT_TIMEOUT` to be raised. |
| `Script exited with code <N>` | Non-zero exit with nothing on standard error. | Raise an exception with a clear message. |
| a Python traceback | An uncaught exception. | Match the last line in the tables below. |
| empty output, `result` `success` | The script printed nothing. | `print(json.dumps(...))` the result; standard error is discarded on success. |

## Inputs, secrets, variables and connections

| Exception | Message | Cause | Fix |
| --- | --- | --- | --- |
| `RuntimeError` | `param_inputs not available. Ensure job parameters include 'param_inputs' array.` | No or empty `param_inputs`. | For `test_run` send `parameters: {"param_inputs": [...]}`; for `run` send `param_inputs` (`inputs.md`). |
| `ValueError` | `Parameter '<name>' not found. Available: ...` | Name missing or different case. | Send the parameter with the exact name. |
| `ValueError` | `Type mismatch for '<name>': expected '<requested>', got '<declared>'` | Payload `data_type` differs from the `declare_param` type. | Make them match (`string` = `text`; payload `int` = `integer`). |
| `ValueError`, `RuntimeError`, `TypeError` | other `declare_param` messages | Missing `data_type` or `value`, bad JSON, value that does not convert | See `inputs.md`. |
| `AttributeError` | | A `param_inputs` item whose `data_type` is not a string. | Send a string `data_type`. |
| `LookupError` | `Secret '<k>' not found or API error occurred` | No token (no literal call), token expired (after 60 s), job not running, secret not allowed for this script, not found, or network failure. | Call `get_privileged_secret("<k>")` literally at the top; have an approved allowed-secret entry for the script; check the slug. |
| `LookupError` | `Variable '<slug>' not found or API error occurred` | No token, token expired, not found, inactive, of type `secret`, or network failure. | Literal call at the top; an active `env` variable. A `secret`-type value is read with `get_privileged_secret`. |
| `LookupError` | `Secret '<k>' has no 'value' in response` · `Variable '<slug>' has no 'value' in response` | The stored value is empty or `null`. | Store a value. |
| `ValueError` | `secret_key must be a non-empty string` · `slug must be a non-empty string` · `... cannot be whitespace only` · `Secret '<k>' is empty. Secrets must have a non-empty value.` | Bad argument or empty secret. | Pass a real slug; store a value. |
| `RuntimeError` | `Direct stringification of Secret '<name>' is not allowed. ...` · `Formatting Secret '<name>' is not allowed. ...` | `str()`, `print()`, `%`, `format` or an f-string on a `Secret`. | Pass `.get_raw()` to the client, driver or header that needs it; never print it. |
| `RuntimeError` | `OAuth2 credentials not configured. Set CLIENT_ID and CLIENT_SECRET environment variables.` | `get_api()` or a module-level shortcut; or `resolve_connection` / `from_connection` without a connection token (not a literal call). | Build `PivotlyAPI(...)` explicitly (`pivotly-api-auth.md`); call `resolve_connection` / `X.from_connection` literally. |
| `requests.exceptions.HTTPError` | `401 Client Error: ...` · `403 Client Error: ...` | `resolve_connection` with an expired connection token (401), or the job is no longer running (403). | Resolve connections at the top of the script. |
| `requests.exceptions.HTTPError` | `404 Client Error: ...` | `resolve_connection` with an unknown slug. | Check the slug. |
| `requests.exceptions.HTTPError` | `resolve_connection envelope error: <message>` | A 2xx answer carrying `"error": true`. | Check the connection's configuration. |
| `requests.exceptions.RetryError`, `ConnectionError`, `Timeout`, `JSONDecodeError` | from `requests` | `resolve_connection`: 429/5xx after 3 retries, network failure, non-JSON body. | Retry the run later. |
| `RuntimeError` | `connection '<slug>' resolved without ...` · `Connection '<slug>' did not return an access_token` | The connection lacks a key the connector needs. | Fix the connection's credentials. |
| `KeyError` | `'<key>'` | A required credential key is missing. | As above (`connectors.md` lists the keys). |

## PivotlyAPI calls

All `requests.exceptions.HTTPError` starting `Failed to make API request: ` unless stated.

| Message | Cause | Fix |
| --- | --- | --- |
| `RuntimeError: Pivotly API URL not configured. ...` | No base URL (only outside the Runner). | Pass `api_url`. |
| `API error (401): Missing bearer token` | No OAuth2 settings and no `access_token`, or the token request failed. | Pass `client_id`, `client_secret` **and** `token_endpoint`; check them. |
| `API error (401): Authenticated user was not found in IAM` | The service-account app has no IAM user. | Create an IAM service-account user (`isServiceAccount`) for the app. |
| `API error (401): Token validation failed` (or `Invalid token format`, `Unsecured tokens are not accepted`) | Wrong audience or issuer, usually `api_scope`. | Set `api_scope` to the Portal API's scope. |
| `API error (403): Unknown error` | Permission denied (403 bodies carry no message). | Give the service-account user a role with the method's permission (each method lists it). For `config_items_filter`, pass `itemType`. |
| `API error (400): <message> (details: ...)` | Validation failed. | Fix the argument the message names. |
| `API error (404): <message>` | Unknown item, or a route the backend does not have (`iam_role_get`, `iam_user_roles_list`). | Use the replacement named in the API files. |
| `API error (400): Domain required.` | `egress_record_get`, or `egress_records_list` without `domain`. | `egress_records_list` with `domain`. |
| `API error (410): ...` | `report_execution_result` or `report_execution_cancel`. | `report_execute(..., wait=True)`. |
| `API error (409): File already exist in storage location folder` | `file_save` with an existing name. | Use a unique file name. |
| `Failed to make API request: <retry error>` | 429/5xx still failing after 3 retries. | Retry later; check whether a write was applied twice. |
| `Failed to make API request: <timeout or connection error>` | Network, or slower than `timeout`. | Raise `timeout` where the method offers it, within the run's time limit. |
| `ValueError` from `config_item_get`, `config_items_filter`, `download_file` | Missing arguments. | Pass them (`item_type` is required for `config_item_get`). |
| `HTTPError: Failed to download file: <detail>` | `download_file` got ≥ 400 or failed. | Check the URL and permission. |
| `RuntimeError: Failed to fetch secret '<k>': ...` | `get_secret`. | Use `get_privileged_secret`. |

## Messaging and connectors

| Exception | Message | Cause | Fix |
| --- | --- | --- | --- |
| `ValueError` | `channel is required` · `recipients must be a non-empty list` | `notification_gate_evaluate` arguments. | Pass both. |
| `ValueError` | `to is required` · `subject is required` · `smtp_config is required` · `smtp_config must include host, user, and pass` · `at least one recipient (to) is required` | `send_email` arguments. | Pass them. |
| `NotificationBlockedError` | the gate's message | Gate `block`. | Report it; do not retry or bypass. |
| `NotImplementedError` | `send_sms is not yet implemented. ...` | `send_sms`. | Use e-mail or Teams. |
| SMTP error (catch `Exception`) | from the mail server | Login or delivery refused. | Check the SMTP settings. |
| `ValueError` | connector constructor or argument messages | Missing argument, Salesforce relative path or job state, HubSpot batch size or list arguments. | As the message says (`connectors.md`). |
| `RuntimeError` | `SSM tunnel to ... failed to open ...` · `... exited before the tunnel opened ...` | AWS CLI, credentials or permissions. | As the message says. |
| `ModuleNotFoundError` | the driver's name | Connector whose driver is not installed. | Use a connector whose driver the Runner has. |
| driver exception (catch `Exception`) | from the database driver | SQL or connection error. | Fix the SQL or the connection. |
| `requests.exceptions.HTTPError` | `<status> Client Error: ...` | A vendor connector call failed (Outlook, Salesforce, HubSpot, drives, Teams). | Check the token's scopes and the arguments. |
| `ConnectorError` (catch `Exception`) | `<code>: <message>` | `HttpConnector`. | See the class table above. |

## Pitfalls

1. **Capability calls must be literal.** An alias, `getattr` or a call built at run time gets no token.
2. **Runner tokens last 60 seconds.** Fetch secrets, variables and connections first. Variables and connections are fetched again on every call; Google Drive, OneDrive and Teams connectors that re-resolve later fail after the window. The `PivotlyAPI` OAuth2 token is not affected.
3. **Only standard output is returned.** Print the result (JSON when parsed); standard error shows only on failure.
4. **No `sys.exit`, no `os`.** Raise to fail; read inputs with `declare_param`.
5. **The standard library is a short-list.** `dataclasses`, `contextlib`, `pathlib`, `tempfile`, `subprocess`, `urllib`, `http` and others are refused. Use `HttpConnector` for HTTP.
6. **`get_api()` and the module shortcuts never work** in a user script.
7. **`api_scope` must target the Portal API**, not the caller's own app.
8. **A 403 shows as `Unknown error`.**
9. **Writes can repeat.** `PivotlyAPI` retries writes on 429 and 5xx, and a scheduled run can be re-run in full after a retryable failure, up to the schedule's `parameters.max_retries` (ad-hoc runs: 0). Prefer `upsert` with a stable `source_record_ref`.
10. **`source_record_ref` must be a string**; `None` is refused.
11. **`egress_record_get` always fails**; filter `egress_records_list` instead.
12. **`save_egress_cursor` needs exactly six fractional digits and an offset.**
13. **`config_items_filter` without `itemType` is a 403.**
14. **`apply_gate` needs lists**; a string is split into characters.
15. **`EmailConnector` skips the notification gate**; `send_email` applies it.
16. **`get_env_variable` values are not redacted**, nor values under 4 characters or cleared by `clear_cache()`. Do not print them.
17. **`file_storage_location` parameters only arrive through `test_run`**; `run` refuses that type.
18. **`file_get` stops at 8 MiB of base64.**
19. **`ingest_record_stage` makes two calls**; if the second fails the record is staged but the batch status is not.
20. **Output files need `FILE_UPLOAD_ENABLED`**; otherwise they are deleted with the workspace.
21. **`HttpConnector` errors cannot be caught by class**; catch `Exception`. A 4xx/5xx is returned, not raised.
22. **Default time limit is 30 seconds**; `ingest_batch_execute`, `report_execute(wait=True)` and `prompt_invoke` can take longer.
23. **`file_save` never overwrites**: 409 on an existing name.
