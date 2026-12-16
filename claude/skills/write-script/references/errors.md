# Errors and pitfalls (doc §9, §11)

Read this when a run failed, or a user pastes an error from a script run, to find the cause and the fix. Match the message (the job's `error`, or the last line of the traceback) against the tables below, in order: before the script starts, Runner errors, Pivotly API errors, secrets/variables/connections, inputs, messaging and files, connectors. The pitfalls list at the end is the checklist for a draft.

## How an error reaches the job

- A gate failure stops the run before the process starts; its message is the job's `error` and `output` is null. So with no output and a gate message, the script never started: fix the code first.
- An uncaught exception prints a traceback to stderr and exits 1; the cleaned stderr (cut at 10 000 characters) becomes `error`. The useful line is usually the **last** one; a log line of the SDK above it often has the real reason.
- A caught exception leaves no trace unless the script prints it, and stderr is dropped when the run succeeds. A script that swallows errors and exits normally "succeeds" with nothing to show.
- To end a run on purpose, write `raise SystemExit('No customers found for region emea')`: `error` is then your text, without a traceback. Warnings and errors logged earlier in the run come before it. Any other exception works too, and adds its traceback.

**If nothing here matches, quote the message to the user and say that it isn't documented. Don't guess a cause.**

## Before the script starts (gate and imports)

The gate reports one problem per run, and not always the first one by line. After you fix it, check the whole script again before the next run.

| Message | Cause | Fix |
|---|---|---|
| `Import not allowed: <module>` | blocked module, or not on the allow lists | use an allowed module (`references/runtime-and-sandbox.md` lists them and the usual replacements); a third-party package must be on the Runner's list or approved in Pivotly. Never reach the module another way |
| `Blocked builtin call: <name>()` | `exec`, `eval`, `compile`, `__import__`, `breakpoint`, `globals`, `vars` | rewrite without it; use `json.loads` to read data |
| `Blocked name reference: __builtins__` | the source names `__builtins__` | remove it |
| `Dynamic import not allowed: <name>()` | `.import_module()`, `.find_module()`, `.load_module()`, `.__loader__()` | use a plain `import` |
| `Blocked attribute access: <attr> (sandbox escape vector)` / `Blocked method call: <attr>() (sandbox escape vector)` | a blocked dunder attribute | remove it; there is no allowed substitute |
| `Blocked getattr target: ...` / `Blocked getattr attribute: ...` | `getattr` on a protected target or name | use ordinary attribute access |
| `Error parsing script: <error>` | not valid Python | fix the syntax |
| `PivotlyAPI(<arg>=...) is not allowed: ...`, `PivotlyAPI() takes no positional arguments here: ...`, `PivotlyAPI(**...) needs its arguments written out ...` | login, positional or built `**` arguments to `PivotlyAPI` | use `api`, `PivotlyAPI()` or `PivotlyAPI(timeout=...)` |
| `A script cannot choose the identity it uses for the Pivotly API. Found ...` | a `headers=` argument the gate refuses | write the vendor URL as a literal or module constant and the headers as a literal dict; never send `Authorization` to Pivotly or `x-run-identity-token` anywhere |
| `SCRIPT_IMPORT_INVALID: ...`, `SCRIPT_MODULE_NOT_FOUND: ...`, `SCRIPT_MODULE_NOT_RUNNABLE: ...`, `SCRIPT_IMPORT_AREA_DENIED`, `SCRIPT_IMPORT_CYCLE: ...`, `SCRIPT_BUNDLE_TOO_LARGE: ...`, `SCRIPT_IMPORT_CATALOG_UNAVAILABLE: ...` | an import of another script couldn't be resolved | fix the import form, publish the imported script, share a Functional Area, break the cycle, or retry (table in `references/runtime-and-sandbox.md`) |
| `<slug>: <gate message>` | an imported script failed the gate | fix and republish that script |
| `Script not published` (404 on `run`) | `run` needs the published script | publish it, or use `test_run` for the draft |

## Runner errors during and after the run

| Message | Cause | Fix |
|---|---|---|
| `Script execution timed out after <n> seconds` | the time limit (default 30 s) passed; stdout is lost | do less per run (page, cursor), keep vendor timeouts below the limit, end waiting loops before it with `raise SystemExit('<reason>')`, or ask an admin to raise `SCRIPT_TIMEOUT` (prompts, reports with `wait` and ingest loads often need that) |
| `Script exited with code <n>` | non-zero exit with empty stderr, for example `raise SystemExit(2)` | end the script with a text, not a number: `raise SystemExit('<reason>')` |
| `Failed to upload <filename>: No result returned` in `upload_info.errors` | output files can't reach Pivotly at these versions | save the file with `file_save` (`references/pivotly-api-data.md`) |
| `Subprocess error: <error>` / `Execution error: <error>` | the Runner failed, not the script | run again, or report it |
| `Run skipped because max concurrent runs is exceeded for this script.` | too many runs of this script at once | wait, or change the script's execution limits |
| 409 `Run skipped because max queued runs is exceeded for this script.` | the backend refused to queue another run | wait for queued runs to finish |
| `MemoryError` in the traceback | the 1 GiB address-space limit | read in pages; keep less in memory; avoid loading whole tables into `pandas`. `file_get` and `download_file` hold the whole file in memory |
| `error` ends with `\n... (truncated)` | stderr over 10 000 characters | print less to stderr. End the run with one short text: `raise SystemExit('<reason>')`. The end of a long traceback, with the real error, can be cut off |
| `unknown error` | no message at all | end the script with `raise SystemExit('<reason>')` at the failing step |

## Pivotly API errors

Every failed `PivotlyAPI` method or `call` raises `requests.exceptions.HTTPError('Failed to make API request: <reason>')`. The reason is `API error (<status>): <message>` (plus ` (details: ...)`) when the backend answered, or `requests`' own text for a timeout, connection failure, retries used up or a body that isn't JSON. An ERROR line `API request failed: <error>` also goes to stderr. **The SDK already sent the call up to four times** after a timeout, a lost connection, a 429 or a 5xx, so check whether a write went through before you run it again.

**Read the status and the reason from `err.__cause__.response`.** `err.response` itself is always `None`. The response on the cause holds the status code and the backend's whole answer, so it is safer than searching the text:

```python
import requests

def failure(err):
    response = getattr(err.__cause__, 'response', None)
    if response is None:   # no answer came, or the retries lost it
        return None, None, str(err)
    answer = response.json()
    return response.status_code, answer.get('error_code'), answer.get('message')

try:
    api.domain_publish('customer')
except requests.exceptions.HTTPError as err:
    status, code, message = failure(err)
    if code != 'DATA_LOSS_UNCONFIRMED':
        raise
    print('Nothing was published:', message)
```

- Compare with `None`, as above. A plain `if response:` is false for every 4xx and 5xx answer.
- `error_code` is there only when the backend or Core names the error, for example `CFG_ITEM_LOCKED`. The fields that a refused body got wrong are in `details`.
- **There is no response** after a 429, 500, 502, 503 or 504 (all four attempts failed), a timeout, a lost connection, or an answer that isn't JSON. Then the text of the error is all you have.
- `download_file` works the same way, but its answer may not be JSON. With the connection token, `resolve_connection` puts the answer in `err.response` itself.

| Status | Typical message | Cause | Fix |
|---|---|---|---|
| 400 | the schema problem, or `Schema validation error` with details | the body or query was refused | fix the arguments (rules per method in the `pivotly-api-*` references) |
| 400 | `... err_code: <code>. err_msg: <text>. err_detail: <detail>`, or a short code such as `NOT_NULL: <attribute> is required` | Core refused the read or write | read the `err_msg` part (`references/pivotly-api-data.md` lists them); for `BUNDLE_FAILED` or `COMPOUND_FAILED`, write the records one by one to find the bad one |
| 400 | `READ_ACCESS_DENIED`, `READ_COL_NOT_AUTHORIZED: ...` | `domain_read`: no read access to the domain, or an unknown or unreadable attribute in `filters`, `select_cols` or `sort_col` | grant access, or fix the attribute's name |
| 400 | `Too many expansions (max 0)` | `expands` with the SDK's defaults | pass `max_expand_items` and `max_depth=2` |
| 400 | `... is tenant-scoped and p_auth.tenant_id is missing` | `transactions_list`: a script can't send a tenant | use `transaction_get` with the write's `meta['tx_id']` |
| 400 | `TENANT_REQUIRED` | a multi-tenant domain | pass `tenant_id` |
| 400 | `Batch <id> is in status <status>; expected staged\|loading\|complete` | `ingest_batch_execute` with nothing staged | stage the records first |
| 400 | `Domain required.` | `egress_record_get`, or `egress_records_list` without `domain` | use `call` with `params={'domain': ...}`, or add `domain` |
| 401 | `Missing bearer token` | IAM or AI-assist route; the run identity is refused there | not possible in a script (`references/pivotly-api-iam.md`) |
| 401 | `Unknown error` | the run identity token was refused: the job is no longer running, or the token expired (lifetime = time limit + 60 s) | not expected during an active run; check the job state |
| 403 | `You do not have the <type>.<verb> permission.` | the run identity lacks the permission (`... on this resource.` = a per-item access rule) | grant the permission to the script's Run As account, or to whoever starts the run; don't change the code |
| 403 | `You don't have permission to change records in <domain>` (or add, delete), `... err_msg: ROW_SCOPE_DENIED. ...` | Core refused the write for the run identity; the second is its row rules | grant the access; nothing was written |
| 403 | `You do not have access to this folder` | file call without folder access | grant folder access |
| 404 | the route's message (`Job not found`, `File not found`, `Execution not found`, `View or function '<name>' not found`, `Target record not found for update or delete`, `Report has not been published not found`) | not found, not published, or no such route | check the slug, id or name |
| 409 | `File already exist in storage location folder` | `file_save` with an existing name, or the first attempt saved it and its answer was lost | look in the folder, then use a new name (add a date or time) |
| 409 | `duplicate key value violates unique constraint "..."` | `variable_save` or `setting_save` without `parameters`, for a slug that exists | name the item in `parameters` to change it |
| 409 | `Slug "<slug>" already exists. Provide _parameters.id ...` | `config_item_save` without `id` | pass `id`, with the current `name` and `enabled` |
| 409 | the data-loss message ending `Confirm in the Portal, or send confirm_data_loss: true.` | `domain_publish` would lose data | confirm with the user before setting `confirm_data_loss=True` |
| 409 | `"<slug>" came from <source> and is locked. ...` (`error_code` `CFG_ITEM_LOCKED`) | the config item came from another environment | change it there, as the message says (`references/pivotly-api-platform.md`) |
| 409 | `VERSION_BACKFILL_REQUIRED: ...` | `domain_publish` on a domain with many old rows | an admin must run the repair first (`references/pivotly-api-platform.md`) |
| 410 | `Execution result retrieval is deprecated. ...` / `Cancellation via DELETE is deprecated. ...` | retired report routes | use `report_execution_status`, or `report_execute(..., wait=True, timeout=<longer than the report>)` |
| none | `... Max retries exceeded with url: ... too many 500 error responses` (or 429, 502, 503, 504) | the backend gave that status on all four attempts; its own message is lost. For a write, usually a field Core requires and didn't get, or a rule set that blocks it | compare the fields with the method's entry, which lists the usual causes. For a core data write, send it once with latency `asynchronous` and read its transaction |
| none | `... Max retries exceeded with url: ... Read timed out. (read timeout=<n>)` | all four attempts took longer than `timeout`; the server may have done the work anyway | check whether it did, then pass a longer `timeout` (table in `references/pivotly-api-auth.md`) |

Other client errors:

| Message | Cause | Fix |
|---|---|---|
| `RuntimeError: Pivotly API URL not configured. Set PIVOTLY_API_URL environment variable or pass api_url parameter.` | the Runner has no API base URL | an environment problem for an administrator; never pass `api_url` |
| `RuntimeError: The ready '<client alias>' client is not available in this run: <ExceptionType>: <message>` | the ready client failed to build (usually the missing URL above) | as the inner message says |
| `RuntimeError: OAuth2 credentials not configured. Set CLIENT_ID and CLIENT_SECRET environment variables.` | `get_api()`, a module shortcut, or `resolve_connection` without a token, in a run with no run identity token (the job id isn't a UUID, or minting failed) | run the script through `config-item_script` `test_run` or `run`; never set credentials in the script. Prefer `api` |
| `RuntimeError: PivotlyAPI() cannot be given <names> inside a user script run: ...` | login arguments at run time | `PivotlyAPI()` or `PivotlyAPI(timeout=...)` |
| `RuntimeError: A request inside a user script run cannot carry the <names> header: ...` | `Authorization` or `x-run-identity-token` passed to a Pivotly call | remove the header |
| `ValueError: Unsupported HTTP method: <method>` | `call` with another method | `GET`, `POST`, `PUT`, `PATCH` or `DELETE` |
| `ValueError: ...` raised before the call | a method's own argument check (`'item_type' is required`, `At least one filter parameter is required`, `'page_size' must be between 1 and 200`, ...) | fix the argument as the message says |
| `TypeError: Object of type <type> is not JSON serializable` | a date or a decimal in `data`, or in `json.dumps` | convert it first (`.isoformat()`, `str(...)`); print with `json.dumps(..., default=str)` |
| `RuntimeError: Failed to fetch secret '<key>': ...` | `api.get_secret` | use `get_privileged_secret` |

## Secrets, variables and connections

| Message | Cause | Fix |
|---|---|---|
| `LookupError: Secret '<key>' not found or API error occurred` | any failure: missing or expired token, no such secret, secret not approved for this script (400 `Secret is not allowed to be used`), no `secret.view`, job not active, network | call `get_privileged_secret('<key>')` literally at the top; check the key; check stderr in the failed run for the real status; have the secret approved for the script |
| `LookupError: Variable '<slug>' not found or API error occurred` | the same for `get_env_variable`; also a variable that isn't active or isn't of type `env` | call it literally at the top; check the slug and type; grant `variable.view` |
| WARNING `PrivilegedSecretClient: RUNNER_SECRET_TOKEN not set — ...` / `VariableClient: RUNNER_VARIABLE_TOKEN not set — ...` | no token was minted: the call isn't literal (alias, `getattr`, wrapper) | write the literal call |
| `requests.exceptions.HTTPError: 401 Client Error: ...` from `resolve_connection` / `from_connection` | the connection token expired (60 s) or was refused, or a re-resolving connector refreshed too late | resolve at the top; do connector work early |
| `requests.exceptions.HTTPError: 403 Client Error: ...` from `resolve_connection` | `Job not active`, or no `connection.view` (message in `e.response.json()['message']`) | grant `connection.view` |
| `requests.exceptions.HTTPError: 404 Client Error: ...` from `resolve_connection` / `from_connection` | no connection has that slug, or nobody finished connecting it | check the slug, and have it connected in the Portal |
| `requests.exceptions.RetryError` from `resolve_connection` / `from_connection` | the backend still answered 429, 500, 502, 503 or 504 after 3 retries. A 500 can also mean that the connection's OAuth token can't be renewed | run again later; if the error stays, have the connection connected again in the Portal |
| `RuntimeError: API base URL not configured. Set PIVOTLY_API_URL or API_BASE_URL environment variable.` | no API base URL on the Runner | environment problem for an administrator |
| `RuntimeError: Direct stringification of Secret '<name>' is not allowed. Use .get_raw() for intentional access.` | `str()`, `print()` or `%` on a `Secret` | pass `.get_raw()` where the value is sent; never print it |
| `RuntimeError: Formatting Secret '<name>' is not allowed. Use .get_raw() for intentional access.` | an f-string or `format()` with a `Secret` | `f'... {s.get_raw()} ...'` only where the value is sent |
| `ValueError: Secret '<key>' is empty. ...`, `ValueError: secret_key must be a non-empty string`, other messages | listed in `references/secrets-variables-connections.md` | |

## Inputs (`declare_param`)

All raised at the first `declare_param` call, before any work. Full table in `references/inputs.md`. The common ones:

| Message | Fix |
|---|---|
| `RuntimeError: param_inputs not available. Ensure job parameters include 'param_inputs' array.` | send `param_inputs` with the run, or remove `declare_param` from a script that takes none |
| `ValueError: Parameter '<name>' not found. Available: ...` | align the name (case-sensitive) between script and payload |
| `ValueError: Type mismatch for '<name>': expected '<requested>', got '<declared>'` | make the payload's `data_type` match the `declare_param` type (`string`=`text`, `float`≠`number`) |
| `TypeError: Cannot convert parameter '<name>' to <type>: <inner>` | send a value of the right shape (for `BOOLEAN`, one of `true/false/1/0/yes/no/on/off`) |
| 400 on `run` or a schedule, although the test run worked | the payload sends `int` (send `integer`), a mixed-case type, or `file_storage_location` (refused by `run`, schedules and workflow steps) |

## Messaging and files

| Message | Cause | Fix |
|---|---|---|
| `NotificationBlockedError: <gate message>` (or `Notification blocked by gate`) | the gate blocked the message, or answered without an `action` | nothing in the script can unblock it. `NOTIFICATION_MODE is disabled` in the message means notifications are off (or not set up) in this environment, for an admin to change. Catch it if a block is an expected outcome (`e.gate_result` has the answer) |
| `... API error (403): You do not have the setting.view permission.` from `send_email` or `apply_gate` | the gate check needs `setting.view` | grant it to the run identity |
| `ValueError: smtp_config is required` / `smtp_config must include host, user, and pass` / `to is required` / `subject is required` / `at least one recipient (to) is required` | `send_email` inputs | pass them; `pass` from `get_privileged_secret(...).get_raw()` |
| SMTP or socket errors | SMTP login, TLS, connection or delivery | a script can't import `smtplib`, so catch them with `except Exception as e` and print `type(e).__name__`. Check host, port, `secure` and credentials; whether the process can reach outside hosts isn't documented |
| `NotImplementedError: send_sms is not yet implemented. ...` | `send_sms` never works | `TwilioConnector` plus `apply_gate` |
| `FileTooLargeError: file '<id>' base64 payload exceeds 8388608 bytes` | `file_get` over 8 MiB of base64, a file of about 6 MiB | `download_file` with the file's download URL; import the error from `pivotly` |
| `requests.exceptions.HTTPError: Failed to download file: ...` | `download_file` failed (403 without folder access) | grant `folder.download` and folder read access; Pivotly file URLs only |

## Connectors

`ConnectorError(code, message, *, retryable=False, detail=None)`: `str(e)` is `<code>: <message>`; attributes `code`, `message`, `retryable`, `detail`. A script can't import it; catch `Exception` and test the code:

```python
import json

try:
    channels = slack.list_conversations()['channels']
except Exception as e:
    code = getattr(e, 'code', None)
    if code is None:
        raise
    print(json.dumps({'ok': False, 'code': code, 'retryable': getattr(e, 'retryable', False)}))
```

(`slack`: a `SlackConnector` built at the top of the script.)

| Code | Meaning |
|---|---|
| `config_error` | bad arguments or connection settings, or a write the connection doesn't allow (`detail['reason'] == 'writes_disabled'`) |
| `upstream_error` | the vendor answered with an error, the answer was too large, or too many redirects |
| `network_error` | timeout, connection or TLS failure |
| `ssrf_blocked` | the URL was refused before connecting |
| `unsupported_operation`, `not_implemented`, `operation_not_permitted` | the operation can't run with this connector or connection |
| `file_too_large` | a file over the operation's size cap |
| `canceled`, `internal_error` | cancelled, or an unexpected failure |

`SafeHttpClient` messages:

| `str(e)` | Retryable | Cause |
|---|---|---|
| `ssrf_blocked: malformed URL` / `unsupported URL scheme: '<scheme>'` / `URL has no host` | no | fix the URL (`http` or `https` only) |
| `ssrf_blocked: blocked non-global address: <host>` | no | a private, loopback, link-local, multicast or reserved address: not reachable from these classes. Never try to get around it |
| `ssrf_blocked: DNS resolution failed for <host>` / `no addresses resolved for <host>` | no | the name doesn't resolve |
| `upstream_error: too many redirects (>5)` | no | |
| `upstream_error: response exceeds <n> bytes (declared)` / `... exceeds <n> bytes` | no | ask for less (paging, filters) |
| `network_error: request timed out (<Type>)` / `connection failed (<Type>)` | yes | retry later; timeouts cap at 120 s |
| `network_error: TLS failure (<Type>)` / `request failed (<Type>)` | no | |

Other connector errors:

- `PermissionError: writes are refused: this connection does not allow writes` from `MongoDBConnector` and `RabbitMQConnector`: the connection doesn't allow writes; change the connection (with the user's agreement), not the code.
- `TypeError` from the `ZohoCrmConnector` and `ServiceNowConnector` constructors: use `from_connection`.
- `RuntimeError` / `ValueError` from a class, usually a missing connection key or a bad argument. `KeyError: '<key>'` from `from_connection` of seven classes means the same: the connection lacks that key and doesn't fit the class.
- `requests.exceptions.HTTPError` from classes that use `requests` directly: here `e.response` is set, unlike in `PivotlyAPI` errors.
- `requests.exceptions.RetryError` and `requests.exceptions.ConnectionError` from most of these classes, after their own retries: the vendor's reason is lost, and **a POST may have worked, even more than once.** Look in the outside system before you run it again.
- Driver exceptions (such as `psycopg2` errors) and SMTP errors from `EmailConnector` pass through unchanged.
- `ImportError` on `from connectors import X`: the class name is wrong, or the class isn't in 1.0.133.
- `RuntimeError: SSM tunnel to <host>:<port> failed to open within <timeout>s (...)` or `... aws ssm start-session exited before the tunnel opened:`: check the AWS keys, region, instance id and the StartSession permission.

## Pitfalls checklist (review every draft against it)

**Tokens and timing**

1. Fetch credentials first: `get_privileged_secret`, `get_env_variable`, `resolve_connection`, `from_connection` at the top; their tokens last 60 seconds.
2. Call those four by their own names: aliases, `getattr` and wrappers get no token.
3. Connectors that re-resolve (24 classes) fail after 60 seconds: do that work early.
4. `get_env_variable` isn't cached: keep the value.
5. A timeout loses everything printed. Give every loop that waits an end before the limit, and leave it with `raise SystemExit('<text>')`: that text is kept.

**Output**

6. stderr is dropped on success: print the result to stdout, once, as JSON.
7. Logging prints nothing below WARNING, and what it prints goes to stderr. Configure it only after the secrets are fetched: an earlier handler writes them in clear text.
8. Output files never reach Pivotly, with uploads on or off. Save a file with `file_save`.
9. Redaction has gaps: what was printed before the first secret, a changed value (such as base64), connection keys that aren't on its list, and everything after `clear_cache()`. Never print a credential, or the dict of `resolve_connection`.

**The Pivotly API**

10. `err.response` is `None`: read `err.__cause__.response`, which is missing after a timeout, a lost connection or a 5xx.
11. Every call can be sent up to four times, writes included, after a timeout, a dropped connection, a 429 or a 5xx. Use `upsert` with a stable `source_record_ref`; that helps only on a domain with `xref_enabled` and a system other than `core`, or with a unique attribute in `data`.
12. Every call acts as the run identity: a 403 is a permission to grant, not code to change. No login arguments, no `Authorization` to Pivotly.
13. Don't use `get_secret`, the nine IAM methods, `report_execution_result`, `report_execution_cancel`, `transactions_list` (use `transaction_get`), or `egress_record_get` (use `call` with `domain`).
14. `domain_read` ignores `record_status`: use `include_deleted_records`.
15. `config_items_filter` needs `itemType` (camelCase); its `page` is 1-based, other lists are zero-based.
16. `data_view_execute` returns every row: page with `call`.
17. An ingest batch's `reference_id` must be a UUID. Leave an egress cursor's `last_tx_at` out.
18. `file_save` refuses an existing name (409), works only with `fsl-local` locations, takes up to 50 MB, and wants standard base64, not the URL-safe kind.
19. `file_get` stops at 8 MiB of base64, a file of about 6 MiB.

**Secrets**

20. A `Secret` refuses `str()`, `print()` and f-strings: `.get_raw()` only where the value is sent.
21. Equal secrets hash differently: never use them as dict keys or set members.

**HTTP and connectors**

22. Vendor URLs as literals or module constants when sending `Authorization`.
23. `SafeHttpClient` classes (`HttpConnector` included) can't reach private addresses or an SSM tunnel's local port.
24. Exact class names only; classes after 1.0.133 (`PostHogConnector`, `CircleCIConnector`) don't exist.
25. Some constructors can't be used (`OpenAIConnector`, `AzureOpenAIConnector`, `GoogleNaturalLanguageConnector`, `RabbitMQConnector`, `ZohoCrmConnector`, `ServiceNowConnector`): use `from_connection`.
26. Catch connector errors as `Exception` and read `code`.

**Messaging**

27. `send_email` takes `api` first and needs `setting.view`. It ignores `attachments`, `reply_to`, `headers`, `priority` and every misspelled name, without an error.
28. `send_email` has no SMTP timeout.
29. No connector asks the notification gate, neither `EmailConnector` nor the chat and SMS classes: use `send_email`, or call `apply_gate` first.
30. Send what `apply_gate` returns, never your own values. It needs lists for `to`, `cc` and `bcc`.
31. `send_sms` always raises.

**Inputs and imports**

32. `declare_param` fails when the run has no parameters, and has no default. `references/inputs.md` shows how to read a parameter that may be left out.
33. `run`, workflow steps and schedules refuse a `file_storage_location` parameter, and `int` too: always send `integer`.
34. Installed isn't importable: only the gate's lists count. Import the connector, never its driver.
35. Relative imports are refused, and imported scripts must be published.
36. Never assign to `api`.

**Answers that hide a problem**

37. `config_item_save` renames the item and turns it on when an update leaves out `name` and `enabled`. Read the item first and send its current values back:

    ```python
    item = api.config_item_get(slug='tpl-weekly', item_type='template')['data']
    cfg = item['cfgData']
    cfg['content'] = 'Hello again'
    api.config_item_save(item['slug'], 'template', cfg, id=item['id'],
                         name=item['name'], enabled=item['enabled'])
    ```

38. `domain_egress` isn't a plain read: it stores a batch and, unless `sync_mode` is `full`, moves the cursor, so the next real sync skips those changes. It leaves deletions out unless you pass `include_deleted_records=True`. To look at data, use `domain_read`.
39. An ingest load answers success although Core refused records: compare the batch's counts before you save the cursor.
40. An ingest batch with the mode `replace` deletes every record of the domain that isn't in the batch, with its attachments.
41. In an ingest record, `id` means the UUID of Core's own record. The source's id goes in `source_record_ref`.
42. A write can answer success and write nothing: check `meta['skipped']`. Unknown keys are dropped and a first-write-wins attribute can be left out: read `message`.
43. Plain dict elements of a bundle all name the same record: give each its own `source_record_ref`.
44. A slow call is started again: pass the `timeout` for prompts, reports with `wait`, ingest loads and egress.
45. A 5xx hides the reason: compare your fields with the method's entry first.
46. Unknown filters are ignored, so you get everything: an unknown `field` in a list, an unknown operator in `domain_read`, an unknown parameter in `data_view_execute`.
47. `sortModel` and `filterModel` fields are camelCase: `createdAt`, not `created_at`.
48. One call is one page: `domain_read` gives 25 records unless you pass `limit`, a list at most 100 rows, `folder_contents` at most 200 entries. Most connector lists do the same, and so do the queries of MongoDB, Redis, Supabase, Databricks, BigQuery and Metabase (`references/connectors.md`). Read on, or print that there is more.
49. `expands` needs `max_expand_items` and `max_depth=2`, and one entry brings back at most 50 related records for the whole page.
50. `prompt_invoke` has no `data` key, and can answer `processing`.
51. `send_email` can leave people out without an error: print `gate['droppedRecipients']`. `EmailConnector.send` does it too, when the mail server refuses an address: check `rejected`.
52. `query` on a SQL connector never commits; `execute` commits at once.
53. Attachments of one domain share one folder: put the record's id in the file name.
54. `variable_save` and `setting_save` find an existing item only through `parameters`; a create of a variable also needs `scope`.
55. A delete takes the record's attachments with it, and the files no other record uses. `undelete` doesn't bring them back.
56. `input`, `response`, `changes` and `log` of a transaction are JSON text: use `json.loads`.

**Connectors that repeat, replace or lose something** (`references/connectors.md`; the entry of each class is in `references/connectors-catalog.md`)

57. 15 connector classes send a POST again by themselves, so one call can create a record, post a message or run a Lambda function more than once.
58. The keys of an attachment differ from class to class. With the wrong ones, `EmailConnector` sends an empty file without an error.
59. OneDrive `upload_file` replaces a file with the same name, and Drive `delete_file` deletes for good.
60. SharePoint `upload_file` takes base64 text only. Plain text that happens to be valid base64 is saved as a broken file, without an error.
61. `HttpConnector` returns a 4xx or 5xx answer instead of raising, and sends nothing again: check `response.ok`.
