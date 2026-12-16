# Runtime and sandbox (doc §2)

Read this before drafting any script and whenever a run fails before it starts. It covers how a run starts, the environment, the import and builtin gate, the identity rules for headers and `PivotlyAPI(...)`, importing other scripts, the time and process limits, retries, output and output files, redaction and the installed packages.

## How a run starts

1. The usual ways a run starts (how the parameters arrive differs per start, `references/inputs.md`):
   - `test_run` runs the draft source (`script_content`) without publishing;
   - `run` runs the **published** script; an unpublished one gets 404 `Script not published`;
   - a schedule;
   - a workflow's Pivotly Script step, through the same route as `run` (not the Code Script step, which is a different sandbox);
   - an event rule whose action starts a script;
   - a report that has a script data source.
2. The Runner resolves imported scripts, checks the source against the gate (imports, builtins, identity rules), scans it for capability calls, builds the environment, then starts the process.
3. Before your code runs, a launcher installs an identity guard on `requests` and `urllib` and builds the ready client `api`. It then runs your file as `__main__`.
4. stdout, stderr and the exit code become the job result. A file the script leaves behind doesn't reach Pivotly (Output files, below).

A gate failure stops the run before the process starts. The job's `error` is the gate message, for example `Import not allowed: os`.

A script is plain top-level code. There is no `run(ctx)` entry point, and the Runner never builds a context object for it.

## Environment

The process gets a fresh environment. A script can't read it directly (`os` is blocked); the SDK reads what it needs:

| Variable | What it holds | When it is set |
|---|---|---|
| `HOME`, `TMPDIR`, `TEMP`, `TMP` | the job's private workspace | always |
| `PIVOTLY_API_URL`, `API_BASE_URL` | the Pivotly API base URL | only when the Runner has one configured |
| `PARAM_INPUTS` | the run's `param_inputs`, read by `declare_param` | only when `param_inputs` is a non-empty list |
| `JOB_PARAMS` | every job parameter except secrets, including `job_id` | always; no SDK function reads it |
| `OUTPUT_DIR` | the output directory | only when output-file upload is on |
| `RUNNER_SECRET_TOKEN`, `RUNNER_CONNECTION_TOKEN`, `RUNNER_VARIABLE_TOKEN` | capability tokens | only when the source calls the matching function by its literal name |
| `RUNNER_RUN_IDENTITY_TOKEN` | the run identity token for the Pivotly API | when the job id is a UUID and minting succeeds |

The working directory is the output directory when uploads are on, otherwise the workspace. Both are private to the job and deleted after the run, so a file written there is lost. Thread-count variables for numeric libraries are set to `1`.

## Imports: the gate

The gate looks at the **first part** of each module name in every `import` and `from ... import`, and applies these rules in order:

1. **Rejected:** the blocked modules below, and the connector-lane packages (`connector_lib`, and the two named `pivotly` followed by `_connectors` and by `_ctx`).
2. **Allowed:** any other name starting with `pivotly` (the SDK `pivotly`, the scripts package for imports of other scripts), plus `connectors` and `connector_helpers`.
3. **Allowed:** the standard-library allow list below, or a package on the job's allowed-package list.
4. **Everything else is rejected**, `connector_runtime` included.

Message: `Import not allowed: <module>` (the full dotted name for `import x.y`; the `from` module for `from x.y import z`).

**Blocked modules:** `os`, `subprocess`, `sys`, `shutil`, `socket`, `asyncio`, `multiprocessing`, `threading`, `ctypes`, `importlib`, `builtins`, `code`, `codeop`, `commands`, `popen2`, `pty`, `fcntl`, `resource`, `signal`, `gc`, `inspect`, `traceback`, `pickle`, `marshal`, `shelve`, `tempfile`, `pathlib`, `glob`, `fnmatch`, `linecache`, `fileinput`, `filecmp`, `webbrowser`, `http`, `urllib`, `ftplib`, `smtplib`, `imaplib`, `poplib`, `telnetlib`, `ssl`, `dotenv`.

**Allowed standard library:** `abc`, `array`, `base64`, `bisect`, `calendar`, `cmath`, `collections`, `copy`, `csv`, `datetime`, `decimal`, `difflib`, `enum`, `fractions`, `functools`, `hashlib`, `heapq`, `hmac`, `html`, `io`, `itertools`, `json`, `logging`, `math`, `numbers`, `operator`, `pprint`, `queue`, `random`, `re`, `statistics`, `string`, `struct`, `textwrap`, `time`, `typing`, `unicodedata`, `uuid`, `warnings`, `zlib`. Any other standard-library module (`email`, `zipfile`, `sqlite3`, `xml` and so on) is rejected.

**Allowed packages:** the Runner's `ALLOWED_PACKAGES` setting (default `numpy`, `pandas`, `requests`, `pymysql`, `mysql`, `paramiko`, `pytesseract`, `pypdf`, `pdf2image`) plus every approved package from the Portal's allowed-package list. The blocked list is checked first, so no allowed-package entry can re-admit a blocked module. The actual values per environment are not documented: when a script needs a package outside the defaults, tell the user it must be approved first.

- **The gate compares each list entry with the first part of the import, capital letters included.** An approved package is listed under the name it is installed by. So one whose import name differs, such as `PyYAML` (`import yaml`), is refused even when it is approved. An admin must add the import name to `ALLOWED_PACKAGES`.
- **An environment's list can leave out `requests`,** which is only on the default list. `HttpConnector` needs no allowed package, so prefer it for HTTP calls.
- **Import the connector, never its driver.** A connector loads its driver (`psycopg2`, `sqlite3` and so on) by itself. Some drivers (`pymysql`, `mysql`, `paramiko`) pass the default gate; still use the connector class.

Typical imports:

```python
import json
import csv
import io
from datetime import datetime, timezone
from pivotly import declare_param, TEXT, get_privileged_secret, PivotlyAPI
from connectors import HttpConnector
```

What to use instead of a blocked or rejected module:

| Need | Use |
|---|---|
| an HTTP call (`urllib`, `http`) | `HttpConnector`, or `requests` when it is allowed |
| an e-mail (`smtplib`, `email`) | `send_email` (`references/messaging.md`), because it is the only sender that asks the notification gate |
| the environment or arguments (`os`, `sys`, `dotenv`) | `declare_param`, `get_env_variable`, `get_privileged_secret` |
| keep a file (`pathlib`, `tempfile`, `shutil`) | build it in memory with `io.StringIO` or `io.BytesIO`, then save it with `file_save` |
| a scratch file during the run | `open()` with a relative name; the file is gone after the run |
| SQLite (`sqlite3`) | `SQLiteConnector` |
| an Excel file (`openpyxl`) | `DataFrame.to_excel` of `pandas` (Installed packages, below) |
| end the run as failed (`sys.exit`) | `raise SystemExit('<reason>')` |
| print a traceback (`traceback`) | let the exception go on; its traceback becomes the job's `error` |

A shell command, a raw socket, a thread or a subprocess has no replacement: say it is blocked.

## Blocked builtins, names and attributes

**The gate reports one violation, and that isn't always the topmost one in the script.** Another can show after you fix it, so check the whole script against this section and the import lists before you run it again.

| Blocked | Message |
|---|---|
| calls to `exec`, `eval`, `compile`, `__import__`, `breakpoint`, `globals`, `vars` | `Blocked builtin call: <name>()` |
| the name `__builtins__` | `Blocked name reference: __builtins__` |
| method calls `.import_module()`, `.find_module()`, `.load_module()`, `.__loader__()` | `Dynamic import not allowed: <name>()` |
| attributes `__subclasses__`, `__bases__`, `__mro__`, `__globals__`, `__code__`, `__reduce__`, `__reduce_ex__`, `__getstate__`, `__setstate__` | `Blocked attribute access: <attr> (sandbox escape vector)`, or for a call `Blocked method call: <attr>() (sandbox escape vector)` |
| `getattr(` with first argument `__builtins__`, `builtins`, `__loader__` or `__spec__` | `Blocked getattr target: getattr(<name>, ...) (potential sandbox escape)` |
| `getattr(..., '<name>')` with a literal attribute or builtin name from the rows above | `Blocked getattr attribute: getattr(..., '<attr>') (sandbox escape vector)` or `... (potential sandbox escape)` |
| source that doesn't parse | `Error parsing script: <error>` |

`open()`, `print()`, `getattr()` with ordinary names and the other builtins are allowed. That some escape would get past the gate is never a reason to use it (SKILL.md rules).

## Identity rules: `PivotlyAPI(...)` and `headers=`

A script always calls the Pivotly API as its run identity (`references/pivotly-api-auth.md`). The gate, the launcher and the SDK all enforce it.

**`PivotlyAPI(...)` calls.** The gate checks every call named `PivotlyAPI`. Only `PivotlyAPI()` and `PivotlyAPI(timeout=<n>)` pass.

| Found | Message |
|---|---|
| keyword `client_id`, `client_secret`, `token_endpoint`, `access_token`, `api_scope` or `api_url` | `PivotlyAPI(<arg>=...) is not allowed: a script runs as its own Run As identity. Remove the <arg> argument. PivotlyAPI() needs none.` |
| any positional argument | `PivotlyAPI() takes no positional arguments here: they supply a login, and a script runs as its own Run As identity. Remove them. PivotlyAPI() needs none.` |
| `**mapping` that isn't a literal dict | `PivotlyAPI(**...) needs its arguments written out in the call so they can be checked: a mapping built elsewhere could carry a login. Use PivotlyAPI(), or pass timeout directly.` |
| `**{...}` literal holding one of those keys | `PivotlyAPI(**{'<name>': ...}) is not allowed: a script runs as its own Run As identity. Remove the <name> key. PivotlyAPI() needs none.` |

**Calls with `headers=`** (not `headers=None`). The gate first works out the target URL:

- It reads the URL only for calls named `get`, `post`, `put`, `patch`, `delete`, `head`, `options` (first argument) and `request` (second argument), or their `url=` keyword. So `requests.get(...)`, `session.get(...)` and `HttpConnector().request(...)` count alike.
- The URL must be a string literal, a module-level constant bound once (`NAME = '...'`), an f-string whose parts are bare `{NAME}` constants, or a `+` concatenation of those. A URL with a run-time part counts only once its readable start has a scheme, a host and a path, query or fragment.
- Hosts are compared by name; port and scheme are ignored.
- Every other call has an **unknown target**, treated like the Pivotly API. If the Runner has no API base URL configured, every target is unknown.

Then the header keys:

| Headers | Target is another host | Target is Pivotly, or unknown |
|---|---|---|
| literal dict with an `Authorization` key (any case) | allowed | refused |
| literal dict with an `x-run-identity-token` key | refused | refused |
| anything not a literal dict (a variable, `**spread`, a computed key) | allowed | refused |

Messages start `A script cannot choose the identity it uses for the Pivotly API. Found ` and end with one of:

- `an '<header>' header on a call to the Pivotly API. Remove it.`
- `an '<header>' header. The Runner mints that token for this Job, so it must not be sent to any host. Remove it.`
- `a headers argument on a call to the Pivotly API that is built elsewhere, so its keys cannot be checked. Write them as {'name': value} in the call.`
- `a headers argument built elsewhere, on a URL built at run time, so neither the keys nor the host can be checked. Write the URL as a plain string, and the headers as {'name': value} in the call.`

In practice: write each vendor URL as a literal or a module constant, and write the headers as a literal dict in the call:

```python
from pivotly import get_privileged_secret
from connectors import HttpConnector

VENDOR_URL = 'https://api.vendor.example.com/v1/orders'
api_key = get_privileged_secret('vendor-api-key')

http = HttpConnector(timeout=20)   # below the script's own 30 seconds
resp = http.request('GET', VENDOR_URL, headers={'Authorization': f'Bearer {api_key.get_raw()}'})
if not resp.ok:   # a 4xx or 5xx doesn't raise
    raise RuntimeError(f'Orders API answered {resp.status_code}')
```

`GraphQLConnector(endpoint, headers=...)`, `EmailConnector.send(..., headers=...)` and `RabbitMQConnector.publish_message(..., headers=...)` always have an unknown target: their headers must be a literal dict without `Authorization`.

At run time the launcher also checks every request **to the Pivotly host** made through `requests` or `urllib`. One that carries `Authorization`, or an `x-run-identity-token` that isn't this run's, raises `RuntimeError: A script cannot choose the identity it uses for the Pivotly API. Found ...`. For calls to other hosts, the gate's rules above apply.

## Importing other scripts

A script can import another **published** script. The module is the slug with `-` replaced by `_`, inside the scripts package. In this skill `<scripts package>` stands for one name: the word `pivotly`, an underscore, then the word `scripts`.

```text
import <scripts package>.sales_helpers as helpers
from <scripts package>.sales_helpers import summarize
```

- The module name must match `^[a-z][a-z0-9_]*$` and not be a Python keyword.
- Before the run, the Runner loads the published code of each imported script and gates it like the root; an imported script's gate error is prefixed `<slug>: `. Capability calls inside imported scripts count.
- `api` works inside imported scripts.
- A traceback line in an imported script names `<scripts package>/<module>.py (<slug> @<sha8>)`.
- Failures stop the job before it starts, as `<CODE>: <message> Import chain: a -> b`:

| Code | Cause |
|---|---|
| `SCRIPT_IMPORT_INVALID` | `Unsupported <scripts package> import at line <n>: <detail>.`: relative import, bare package import, `from <scripts package> import ...`, wildcard, or a name that isn't one script module |
| `SCRIPT_MODULE_NOT_FOUND` | no script has that slug |
| `SCRIPT_MODULE_NOT_RUNNABLE` | the imported script isn't published, is disabled, or is deleted |
| `SCRIPT_IMPORT_AREA_DENIED` | the imported script must share a Functional Area with its importer and with the root script |
| `SCRIPT_IMPORT_CYCLE` | `Scripts import each other in a cycle: a -> b -> a.` |
| `SCRIPT_BUNDLE_TOO_LARGE` | more than 10 levels deep, more than 50 scripts, one script over 256 KiB, or over 2 MiB in total |
| `SCRIPT_IMPORT_CATALOG_UNAVAILABLE` | the catalog couldn't be read after 3 attempts; run again |

## Time limit

- The limit is the Runner's `SCRIPT_TIMEOUT`: default 30 seconds, valid 1 to 7200. An installation can set another value (the Runner's own CI setup uses 300), so the user must ask an admin before you plan for more. A script can't set its own.
- On timeout the Runner sends SIGTERM, then SIGKILL 2 seconds later. The job's `result` is `error`, its `error` is `Script execution timed out after <n> seconds`, and `output` is null: **everything the script printed is lost.**
- **So a script that waits for something must stop by itself before the limit,** and name what it waited for in its error text, such as a job id: `raise SystemExit(f'Prompt run {job_id} is still going.')`. Never write a waiting loop without an end. `references/pivotly-api-platform.md` has samples.
- Keep scripts short: page through data in bounded batches, keep vendor request timeouts below the limit (20 seconds or less with the default), and print a summary only at the end.
- **Prompts, reports with `wait`, ingest loads and egress need a long `timeout`** (`references/pivotly-api-auth.md`), often more than 30 seconds. Don't shorten it to fit: the SDK would send the call again. Tell the user an admin must raise `SCRIPT_TIMEOUT`, or split the work.

## Process limits, concurrency and retries

| Limit | Value |
|---|---|
| address space | 1 GiB (4 GiB when the source calls `SSMTunnelConnector(...)`) |
| processes | 256 (1024 with `SSMTunnelConnector(...)`) |
| CPU time | 7200 s |
| open files | 256 |
| file size | 100 MiB |

- **Concurrency:** the Runner can skip a run with `Run skipped because max concurrent runs is exceeded for this script.`; the backend answers 409 `Run skipped because max queued runs is exceeded for this script.`
- **Retries:** only scheduled jobs retry, up to the schedule's `max_retries` (default 0), waiting 1 s × 2^attempt. Only retryable errors count: timeouts, connection errors, `OSError` and `MemoryError`. `NameError`, `TypeError`, `ValueError`, `KeyError` and import errors aren't retried. A retry runs the whole script again, so writes must be safe to repeat: a cursor, or `upsert` on a domain where Core can find the record again (`references/pivotly-api-data.md`).

## Output and the job result

The job's `status` is `complete`; its `result` says whether the run worked.

| Outcome | `result` | `output` | `error` |
|---|---|---|---|
| exit code 0 | `success` | stdout as raw text | not set |
| exit code not 0 | `error` | stdout | stderr after cleanup, or `Script exited with code <n>` if stderr is empty |
| timeout | `error` | null | `Script execution timed out after <n> seconds` |
| gate or parse failure | `error` | null | the gate message |
| process couldn't start | `error` | null | `Subprocess error: <error>` |
| other Runner failure | `error` | null | `Execution error: <error>` |
| canceled while it ran | `canceled` | not set | not set; `resultData` is `{"canceled": true}` |

- **stderr is dropped on success.** Anything a successful run must report goes to stdout.
- `output` is raw text. To return data, `print(json.dumps(result))` once at the end. When a value can be a date or a decimal (rows of a database connector), use `print(json.dumps(result, default=str))`; without it, `json.dumps` raises `TypeError`.
- `error` is cut at 10 000 characters plus `\n... (truncated)`, so print a short summary to stdout before a long failure; it is `unknown error` when there is no message.
- An uncaught exception prints a traceback (from your first frame) to stderr and exits 1.
- **To fail on purpose, `raise SystemExit('<reason>')`.** `error` is then your text, without a traceback. Warnings and errors logged earlier in the run come before it. Give it a text, not a number: a number gives only `Script exited with code <n>`.
- Logging isn't configured. WARNING and higher (the SDK's `pivotly.logger` and your own loggers) print the bare message to stderr; INFO and DEBUG print nothing. Use `print` for progress you want to keep on success.
- **Set up logging only after you have fetched your secrets** (Redaction, below).

## Output files

**A file in the working directory never reaches Pivotly, with uploads on or off.** The Runner sends it to a route the backend doesn't have. To keep a file, build it in memory and save it with `file_save` (`references/pivotly-api-data.md`). Never tell the user to rely on writing to the working directory.

- **Uploads off** (the default, `FILE_UPLOAD_ENABLED`): the files are deleted with the workspace, and the job's result doesn't mention them.
- **Uploads on:** the Runner tries the top-level files of the working directory, every upload fails, and the files are deleted. The job's `result` stays what it was. The failure shows only in `resultData.upload_info`:

  ```json
  {
    "files": [],
    "status": "failed",
    "attempted": 1,
    "uploaded": 0,
    "errors": ["Failed to upload summary.csv: No result returned"]
  }
  ```

  It tries a file only when its name is safe (no `..`, `/` or `\`, not hidden, under 255 characters), its extension is on the list (default `.png .jpg .jpeg .pdf .csv .json .txt .xlsx`), and it stays within 10 MB a file, 50 MB in total and 10 files (defaults). It tries nothing after a timeout.
- `open()` with a relative name is still fine for a file that the same run reads again.

## Redaction

- The first time a secret is cached (`get_privileged_secret`, or a sensitive key from `resolve_connection`), the SDK wraps stdout and stderr. From then on every cached value of 4+ characters prints as `[REDACTED]`.
- **It misses:**
  - everything printed before the first secret was fetched;
  - **a log handler made before the first secret**, for example by `logging.basicConfig(...)`. It keeps the original stream and writes every secret in clear text for the whole run, into the job's `error` too when the run fails. So fetch the secrets first, and set up logging after that;
  - a changed value: encoded (such as the base64 text of a Basic login), cut, or escaped;
  - connection keys outside the SDK's list, such as `apiKey`, `refresh_token` or a connection string (`references/secrets-variables-connections.md`);
  - values split across two writes, bytes written to the underlying buffer, and anything never fetched through those functions, such as a variable's value.
- The Runner also masks `password=...`, `PWD=...` and `client_secret=...` in stderr.
- Redaction is a safety net, never a reason to print a secret. Never print a `Secret`, a raw credential, the dict of `resolve_connection`, or a request's headers.

## Installed packages and system tools

- Python 3.12, running as user `worker`. Installed: `pivotly-sdk[all]==1.0.133` (all connector extras), `psycopg2-binary`, `requests`, `numpy`, `pandas`, `Pillow`, `pymysql`, `paramiko`, `pytesseract`, `pypdf`, `pdf2image`, `openpyxl`, `PyMuPDF`, `python-docx`, `lxml`, `python-pptx` and others.
- System tools: `tesseract-ocr`, `poppler-utils`, AWS CLI v2 with `session-manager-plugin`, `msodbcsql18` with `unixodbc`, LibreOffice Writer.
- **Installed doesn't mean importable.** Only the gate decides. For example `openpyxl` is installed but isn't on the default allowed list. An allowed library can still use it: `DataFrame.to_excel` of `pandas` writes an `.xlsx` file, also into an `io.BytesIO`, without importing `openpyxl` in your script (example 9 in `references/examples.md`).
- Whether every environment runs this exact image, and whether the process can reach outside hosts, isn't documented (gaps).

## The contract package

The package named `pivotly` followed by `_script_contract` passes the gate but does nothing in a user script; its names are for the connector lane. Don't import it.
