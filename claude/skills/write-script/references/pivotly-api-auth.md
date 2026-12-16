# Calling the Pivotly API: authentication and common rules (doc §5, §6 common behaviour)

Read this before any script that calls the Pivotly API, and when a run fails with a `PivotlyAPI(...)` gate error, `OAuth2 credentials not configured`, `Pivotly API URL not configured`, a 401 or 403. It covers the run identity, the ready client `api`, `PivotlyAPI()`, `get_api()`, `call()` and the module shortcuts, retries and timeouts, what a call returns, the list rules (pages, sorting, filtering) and the error format. Which calls write is in `SKILL.md`, rule 1.

## The run identity

A script calls the Pivotly API as its **run identity**: the script's Run As account, or the person who started the run. The Runner mints a run identity token for every run whose job id is a UUID (test runs included), unless minting fails, and the SDK sends it on every call. A script never handles logins, client ids or bearer tokens.

- Every call is allowed or refused by the run identity's permissions. When a call returns 403 `You do not have the <type>.<verb> permission.`, the fix is to give the run identity that permission (a Portal task), not to change the code.
- Inside a run the token's lifetime is the script's time limit plus 60 seconds; once the job ends, calls answer 401 `Unknown error`.

## The pattern to use

```python
from pivotly import PivotlyAPI

customers = api.domain_read('customer', 'crm', limit=100)   # the ready client

client = PivotlyAPI(timeout=60)   # your own client: same identity, its own timeout
orders = client.domain_read('order', 'crm', limit=100)
```

- **Prefer the ready client `api`**, or `PivotlyAPI()` / `PivotlyAPI(timeout=<seconds>)` when you need another timeout.
- `get_api()` and the module-level shortcuts (`call`, `domain_read`, `data_write`, `prompt_invoke`) also work in a run, as the same identity. This skill prefers `api` and `PivotlyAPI()` because they don't depend on the fallback logic below.
- Never pass login arguments, an `Authorization` header or an `x-run-identity-token` header.
- To reach another system, use a connector with `from_connection`, or `get_privileged_secret` plus `HttpConnector` or `requests` (`references/connectors.md`). Never put vendor tokens in Pivotly API calls.

## `api`: the ready client

- The launcher builds one `PivotlyAPI()` before your code runs and binds it to `api` (it also binds a second, longer alias to the same object; use `api`).
- It is in your globals and in builtins, so imported scripts see it too. No import is needed.
- If building it failed, the run still starts, and the first attribute use of `api` raises `RuntimeError: The ready '<client alias>' client is not available in this run: <ExceptionType>: <message>`. The usual cause is a missing API URL (see below).
- Assigning to `api` hides the ready client. Never name your own variable `api`.

## `PivotlyAPI(...)`

Signature (for reference, not a call to copy):

```text
PivotlyAPI(client_id=None, client_secret=None, api_url=None, token_endpoint=None,
           api_scope=None, timeout=30, access_token=None)
```

- **A script may pass only `timeout`** (seconds per attempt, default 30; one call can make up to four attempts). `PivotlyAPI()` and `PivotlyAPI(timeout=60)` are the only forms that pass the gate.
- Every other argument (`client_id`, `client_secret`, `api_url`, `token_endpoint`, `api_scope`, `access_token`), any positional argument and any non-literal `**mapping` are refused by the gate before the run (messages in `references/runtime-and-sandbox.md`).
- At run time, with the run identity token set, a login argument raises `RuntimeError: PivotlyAPI() cannot be given <names> inside a user script run: the run's identity comes from the Run As pick, not from the script. Use PivotlyAPI() with no arguments; only timeout is still accepted.`
- The API URL comes from `PIVOTLY_API_URL`, which the Runner sets when it has an API base URL. If it is missing: `RuntimeError: Pivotly API URL not configured. Set PIVOTLY_API_URL environment variable or pass api_url parameter.` This is an environment problem for an administrator; the script must not pass `api_url`.
- The constructor makes no network call. `close()` exists but isn't needed: the process ends with the run. A `PivotlyAPI` can't be used in a `with` block (`TypeError`).
- The class constants `TOKEN_REFRESH_BUFFER` and `APPLICATION_JSON_CONTENT_TYPE` belong to a login flow a script can't use.

## Transport (every method)

- URL: the API URL plus the method's path. Header `x-run-identity-token` is added by the SDK.
- An extra header named `Authorization` or `x-run-identity-token` raises `RuntimeError: A request inside a user script run cannot carry the <names> header: the run's identity comes from the Run As pick, not from the script. Every other header is passed through.`
- GET sends `params` as the query string; POST, PUT, PATCH and DELETE send `data` as a JSON body.
- **A `date`, `datetime` or `Decimal` in `data` raises `TypeError: Object of type <type> is not JSON serializable`,** and nothing is sent. SQL connectors return such values: convert them first, with `.isoformat()`, `str(...)` or `float(...)`.
- **A `NaN`,** which `pandas` uses for an empty cell, fails with `Out of range float values are not JSON compliant` in an `HTTPError`. Send `None` instead.

**Retries.** Up to 3 retries, so 4 attempts in all, after waits of 0, 1 and 2 seconds (or the answer's `Retry-After`). The SDK retries on 429, 500, 502, 503 and 504, **on a timeout, and on a failed or dropped connection**, for **every** method, POST and PATCH included. An answer that breaks off halfway isn't retried: the call fails. The server may already have done the work of an attempt the SDK gave up on, so **a write or a paid run can happen more than once**. Make writes safe to repeat: an `upsert` Core can match again (`references/pivotly-api-data.md`), an ingest batch with your own `id`.

**Lost error texts.** When a 429 or a 5xx is still there after the last retry, the script sees only `... Max retries exceeded with url: <path> (Caused by ResponseError('too many 500 error responses'))`; the backend's message is gone. Core answers many refusals, such as a missing required field, in a way that becomes a 500. So first check that the call sends the fields its entry lists.

### Timeouts for slow calls

A call that times out every time takes about four times its `timeout`. Give a slow call enough for its first attempt to finish:

| Slow call | Timeout to use | Why |
|---|---|---|
| `prompt_invoke` | `timeout=60` or more | the server answers after 45 seconds by default, 55 at most; each new attempt is another paid run |
| `report_execute(..., wait=True)` | longer than the whole report (`references/pivotly-api-platform.md`) | when the SDK gives up, the server stops the run and the next attempt starts from the beginning |
| `ingest_batch_execute` | longer than the whole load, for example `timeout=300` | the server answers when every record is loaded |
| `domain_egress`, `domain_publish` | they take no `timeout`: call them on `PivotlyAPI(timeout=120)` | a repeated egress call answers with the **next** changes, so the script never sees the first ones; a repeated publish publishes again |

A timeout above the run's own limit (30 seconds by default) can't help: the Runner stops the script first. Then tell the user that an admin must raise `SCRIPT_TIMEOUT`. Whether a proxy ends long requests sooner isn't documented (gap); for a report, starting it without `wait` and asking for its status is safer.

## What a call returns

Most methods return the parsed envelope `{data, meta, status, error, message?, pagination?}`, with the result in `data`. These don't:

| Method | Returns |
|---|---|
| `prompt_invoke` | the prompt's own answer, with **no `data` key** |
| `notification_gate_evaluate` | only the envelope's `data` |
| `app_event_log` | always `None` |
| `download_file` | the file as `bytes` |
| `get_secret` | a `Secret` (doesn't work in a script) |

**Success doesn't always mean everything was written.** Some calls answer 200 or 201 although the write was skipped or records were refused. `SKILL.md` rule 1 lists what to check for each.

### Never guess a key

Some answers hold keys that depend on the user's own installation, so these files can't list them:

- `cfg_data` or `cfgData`, per item type;
- the rows of `view_query` and `data_view_execute`;
- a report's `resolvedSections` and `sources`, and a prompt's `output`;
- a job's `inputData`, `configData`, `metaData`, `resultData` and `stepLogs`;
- a connection's credentials (print only the names: `references/secrets-variables-connections.md`), and a vendor's answer to a connector method;
- what a key list covers with "and others" or "and more".

Have the script print the raw answer once in a test run, with `print(json.dumps(result, default=str))`, and then read it with `.get(...)`. Never print an answer that holds credentials.

## Lists: pages, sorting and filtering

For the cursor, batch, record, transaction, job, worker, variable and setting lists (and `call` to `/api/v3/config-items/{item_type}/`):

- **Pages.** `page` is zero-based; `pageSize` is 1–100 (default 25), so one call returns at most 100 rows. `pagination['total_records']` is the full count (for `transactions_list` it can be an estimate). To read every row, ask for the next page until one has fewer rows than `pageSize`, and sort on a field with unique values such as `id`; with the default order (newest first) a new row shifts the later pages.
- **Field names** in `sortModel` and `filterModel` are the **camelCase keys of the rows**: `createdAt`, not `created_at`.
- **An unknown sort field is ignored** (newest first), and **an unknown filter field is ignored too, so the list comes back unfiltered**. Only `transactions_list` refuses it: 400 `Unknown filter field "<field>"`.
- `sortModel` is `[{'field': ..., 'sort': 'asc' or 'desc'}]`; `filterModel` is `[{'field': ..., 'operator': ..., 'value': ...}]`, and all entries must match. Operators: `equals`, `contains`, `startsWith`, `endsWith`, `isEmpty`, `isNotEmpty`, `after`, `before`, `onOrAfter`, `onOrBefore`. An entry without its `value` filters nothing. In the text operators, `%` and `_` are wildcards (except in `transactions_list`).
- Where a method takes a `filters` dict, pass both models as **JSON strings** (`json.dumps([...])`). A model the backend can't read is ignored as a whole, for example one with an unknown operator; only `egress_records_list` answers 400.

```python
import json

sort = json.dumps([{'field': 'id', 'sort': 'asc'}])
jobs, page = [], 0
while True:
    rows = api.jobs_list({'page': page, 'pageSize': 100, 'sortModel': sort})['data']
    jobs.extend(rows)
    if len(rows) < 100:
        break
    page += 1
```

`domain_read`, `data_view_execute`, `folder_contents` and `config_items_filter` page differently; see their entries.

## Errors (every method)

Every failure is a `requests.exceptions.HTTPError` whose text starts `Failed to make API request: `, with **`response=None`**. The backend's answer, when there was one, is one level down, in `err.__cause__.response`. Read the status, the `error_code` and the message there with the `failure(err)` helper in `references/errors.md`, not from the text.

| Text starts with | Cause |
|---|---|
| `Failed to make API request: API error (400): <message>` | the body or query failed the backend's checks, or Core refused the call; a schema failure adds ` (details: [{'field': ..., 'message': ..., 'code': ...}])` (`Schema validation error` when there are several) |
| `... API error (401): Missing bearer token` | an IAM or AI-assist route: not available to a script |
| `... API error (401): Unknown error` | the run identity token was refused, for example after the job ended |
| `... API error (403): You do not have the <type>.<verb> permission.` | the run identity lacks that permission; `... permission on this resource.` means a per-item access rule refused it |
| `... API error (404): <message>` | not found, or no such route |
| `... API error (409): <message>` | a conflict: it already exists, or something else is changing it. After a lost answer it can also mean the first attempt worked |
| `... API error (410): <message>` | a retired route |
| `Failed to make API request: HTTPSConnectionPool(...): Max retries exceeded with url: ... too many 500 error responses` | four times a 500 (or 429, 502, 503, 504). For a write, usually a field Core requires and didn't get, or a rule set that blocks it |
| `Failed to make API request: <requests message>` | timeout, connection failure, or a body that isn't JSON |

Each failure also logs `API request failed: <error>` at ERROR on stderr. A script that uses the reason: `references/examples.md` §7.

"Decided by Core" in the method references means the route checks no permission itself; Pivotly's database functions decide for the run identity, and a denial comes back as an error envelope.

## `get_api()`

`get_api() -> PivotlyAPI` returns one shared client per process, built on first use:

1. When `CLIENT_ID` or `CLIENT_SECRET` is missing from the environment (always, in a run): with a run identity token set, it returns a plain `PivotlyAPI()` acting as the run identity (a different object from `api`, same identity).
2. Without a run identity token (the job id isn't a UUID, or minting failed) it raises `RuntimeError: OAuth2 credentials not configured. Set CLIENT_ID and CLIENT_SECRET environment variables.`

That same error then comes from the shortcuts below, and from `resolve_connection` without a connection token. It means the run has no identity token; the fix is on the platform side (run the script through `config-item_script` `test_run` or `run`, which create UUID jobs), never setting credentials in the script.

## `call()` and the module-level shortcuts

All four go through `get_api()`, so they act as the run identity.

- `call(endpoint, method='POST', data=None, params=None) -> dict` sends one request to a path starting with `/` and returns the JSON body: the envelope for most routes, whatever the route answers for the rest (a prompt run has no envelope). `method` is `GET`, `POST`, `PUT`, `PATCH` or `DELETE` (any case); anything else raises `ValueError: Unsupported HTTP method: <method>`. It takes **no** `headers` and no `timeout` argument (30 seconds per attempt, with the retries above). Useful for a route no method covers (examples in the method references).
- `domain_read(domain, system, **kwargs)`, `data_write(domain, system, operation, latency, source_record_ref, data, **kwargs)` and `prompt_invoke(slug, variables=None, timeout=None)` are the same as `get_api().<method>(...)`. The first is a read; `data_write` and `prompt_invoke` write, and `prompt_invoke` returns the prompt's own answer, not the envelope.
- `/api/v3/iam*` and the AI-assist routes answer 401 `Missing bearer token` to the run identity, through `call` too.

```python
from pivotly import call

jobs = call('/api/v3/jobs/', method='GET', params={'page': 0, 'pageSize': 10})
```

When you have the choice, write `api.<method>(...)` instead: same result, fewer moving parts. A `call` with `POST`, `PUT`, `PATCH` or `DELETE` to a route that changes something is a side effect to list, like the method it replaces.

`RUN_IDENTITY_TOKEN_HEADER` (`'x-run-identity-token'`) is exported, but a script has no use for it: the SDK adds the header, and the gate refuses it in any `headers=` mapping.
