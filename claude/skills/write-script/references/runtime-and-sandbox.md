# Runtime and sandbox

What the Python Runner does with a script, what it may import and call, its limits, and how its output becomes the job result. Read it before drafting any script, and when a run fails before the script starts (§2).

## How a run goes

1. The Runner parses the script. A syntax error fails the job with `Error parsing script: <Python's message>`.
2. The import and call gate checks the parsed script. The first violation fails the job before any line runs; `resultData.error` holds the message and `output` is null.
3. The Runner looks for the capability calls `get_privileged_secret`, `get_env_variable`, `resolve_connection` and `from_connection`, and mints a 60-second token for each kind it finds (see `secrets-variables-connections.md`).
4. The script runs top to bottom in its own `python` process, as the user `worker`. No `main()` or `run(ctx)` is called for you.
5. When the process ends, stdout, stderr and the exit code become the job result.

## Environment

The process gets a fixed set of variables. The ones that matter to an author:

| Variable | What it is |
|---|---|
| `PIVOTLY_API_URL`, `API_BASE_URL` | The Portal API base URL. `PivotlyAPI()` reads `PIVOTLY_API_URL`, so leave `api_url` out. |
| `PARAM_INPUTS` | JSON of the job's `parameters.param_inputs`. Set only when that list is non-empty. `declare_param` reads it. |
| `RUNNER_SECRET_TOKEN`, `RUNNER_VARIABLE_TOKEN`, `RUNNER_CONNECTION_TOKEN` | Capability tokens, set only when the matching call is in the script. |
| `HOME`, `TMPDIR`, `TEMP`, `TMP` | A per-job workspace folder. |
| `OPENBLAS_NUM_THREADS`, `OMP_NUM_THREADS`, `MKL_NUM_THREADS`, `NUMEXPR_NUM_THREADS` | `1`: numeric libraries run single-threaded. |

- The Runner never sets `CLIENT_ID`, `CLIENT_SECRET`, `TOKEN_ENDPOINT` or `API_SCOPE`. That is why `get_api()` fails (see `pivotly-api-auth.md`).
- A script cannot read or set the environment: `os` and `sys` are blocked. Use the SDK functions instead.

## Imports

A script may import only:

- the SDK's `pivotly` package (and its script-contract package, reference only);
- the connector packages `connectors` and `connector_helpers` (including `from connector_helpers.<module> import <Class>`);
- the allowed standard-library modules below;
- the allowed packages below.

**Allowed standard-library modules (40):** `abc`, `array`, `base64`, `bisect`, `calendar`, `cmath`, `collections`, `copy`, `csv`, `datetime`, `decimal`, `difflib`, `enum`, `fractions`, `functools`, `hashlib`, `heapq`, `hmac`, `html`, `io`, `itertools`, `json`, `logging`, `math`, `numbers`, `operator`, `pprint`, `queue`, `random`, `re`, `statistics`, `string`, `struct`, `textwrap`, `time`, `typing`, `unicodedata`, `uuid`, `warnings`, `zlib`.

Every other standard-library module is rejected, harmless ones included: `dataclasses`, `zoneinfo`, `contextlib`, `email`, `secrets`, `gzip`, `zipfile`, `xml`, `sqlite3`.

**Allowed packages:** the worker's `ALLOWED_PACKAGES` setting plus the job's own `allowed_packages` list (the backend fills it with every approved package's `packageName`).

- Code default of `ALLOWED_PACKAGES`: `numpy`, `pandas`, `requests`, `pymysql`, `mysql`, `paramiko`, `pytesseract`, `pypdf`, `pdf2image`. The deployed list may differ (open question).
- The image installs more (`openpyxl`, `Pillow`, `PyMuPDF`, `python-docx`, `python-pptx`, `lxml`, …), but installed is not allowed: import only allowed ones.
- `pandas.DataFrame.to_excel` writes `.xlsx` through `openpyxl`; the script does not import `openpyxl` itself.

**Rejected SDK packages:** three packages of the SDK's connector lane: `connector_lib`, the SDK's connector-modules package, and its connector-context module. The job's package list cannot re-admit them. If a run fails with `Import not allowed: <name>` naming one of these, the script imported a connector-lane package: import the connector classes from `connectors` (or `connector_helpers`) instead. Import `FileTooLargeError` from `pivotly`, and catch `ConnectorError` with `except Exception`.

**Blocked modules:** `os`, `subprocess`, `sys`, `shutil`, `socket`, `asyncio`, `multiprocessing`, `threading`, `ctypes`, `importlib`, `builtins`, `code`, `codeop`, `commands`, `popen2`, `pty`, `fcntl`, `resource`, `signal`, `gc`, `inspect`, `traceback`, `pickle`, `marshal`, `shelve`, `tempfile`, `pathlib`, `glob`, `fnmatch`, `linecache`, `fileinput`, `filecmp`, `webbrowser`, `http`, `urllib`, `ftplib`, `smtplib`, `imaplib`, `poplib`, `telnetlib`, `ssl`, `dotenv`.

A rejected import fails with `Import not allowed: <name>`, the full dotted name as written (`Import not allowed: urllib.parse`).

**What to use instead of a blocked module**

| Need | Use |
|---|---|
| HTTP call (`urllib`, `http`) | `HttpConnector` (see `connectors.md`), or `requests` when it is allowed |
| E-mail (`smtplib`, `email`) | `send_email` (see `messaging.md`) |
| Read the environment (`os`, `sys`) | `get_env_variable`, `get_privileged_secret`, `declare_param` |
| Keep a file (`pathlib`, `tempfile`, `shutil`) | Build it in memory with `io`, save with `PivotlyAPI.file_save` |
| SQLite (`sqlite3`) | `SQLiteConnector` |
| Exit with a status (`sys.exit`) | `raise SystemExit("<reason>")` |
| Print a traceback (`traceback`) | Let the exception propagate; it reaches `resultData.error` |

## Blocked calls, names and attributes

| The script… | Blocked items | Message |
|---|---|---|
| calls a blocked builtin | `exec`, `eval`, `compile`, `__import__`, `breakpoint`, `globals`, `vars` | `Blocked builtin call: eval()` |
| uses the name `__builtins__` | | `Blocked name reference: __builtins__` |
| reads a blocked attribute | `__subclasses__`, `__bases__`, `__mro__`, `__globals__`, `__code__`, `__reduce__`, `__reduce_ex__`, `__getstate__`, `__setstate__` | `Blocked attribute access: __globals__ (sandbox escape vector)` |
| calls a method with one of those names | same list | `Blocked method call: __reduce__() (sandbox escape vector)` |
| calls a dynamic-import method | `import_module`, `find_module`, `load_module`, `__loader__` | `Dynamic import not allowed: import_module()` |
| uses `getattr` on a blocked target | `__builtins__`, `builtins`, `__loader__`, `__spec__` | `Blocked getattr target: getattr(builtins, ...) (potential sandbox escape)` |
| uses `getattr` to reach a blocked attribute or builtin | the lists above | `Blocked getattr attribute: getattr(..., '__mro__') (sandbox escape vector)`, or `(potential sandbox escape)` for a builtin |

- The gate reports one violation per run, not always the first by line number. When fixing, check the whole script against these lists, not just the reported line.
- `open`, `print` and `raise SystemExit(...)` are allowed.
- Use `json.loads` for data, never `eval`.

## Time limit

- Every user script on a worker gets the same wall-clock limit, the worker's `SCRIPT_TIMEOUT` in seconds: code default 30, allowed range 1 to 7200 (the CI setup uses 300; the deployed value is an open question).
- There is no per-script or per-run override.
- On timeout the process is stopped: `error` = `Script execution timed out after <N> seconds`, `output` = null. Everything printed is lost.
- Design for the default: page through data, keep HTTP timeouts short, and print a summary only at the end of a short run.

## Process limits

| Limit | Value | When the script opens an `SSMTunnelConnector` |
|---|---|---|
| Address space | 1 GiB | 4 GiB |
| Processes | 256 | 1024 |
| CPU time | 7200 s | 7200 s |
| Open files | 256 | 256 |
| Largest file written | 100 MiB | 100 MiB |

Going over the address space ends in a `MemoryError` traceback. `download_file` and `file_get` hold the whole file in memory.

## How output becomes the job result

The job's `resultData`:

| Outcome | `output` | `error` |
|---|---|---|
| Exit code 0 | All of stdout | not present; stderr is dropped |
| Non-zero exit (uncaught exception, `raise SystemExit(1)`) | stdout printed so far | stderr after sanitizing; if empty, `Script exited with code <N>` |
| Timeout | null | `Script execution timed out after <N> seconds` |
| Gate failure | null | the gate message |
| Cancelled | not present | not present; `resultData` is `{"canceled": true}` |
| Runner-side failure | null | `Execution error: <detail>` or `Subprocess error: <detail>` |

- An `error` over 10000 characters is cut and ends with `\n... (truncated)`. Print a short summary before failing.
- On success nothing on stderr reaches anyone, including warnings and the SDK's own log lines. Print what matters to stdout.
- To return data, print it; print JSON (`print(json.dumps(result))`) when a caller will parse it. Use `json.dumps(..., default=str)` for dates and decimals.
- To fail on purpose: raise an exception, or `raise SystemExit("<message>")` (the message goes to stderr and becomes `error`).
- **Retries of scheduled runs.** A scheduled run whose schedule sets `parameters.max_retries` above 0 can run the whole script again after a timeout or a network-, OS- or memory-style error (`ValueError`, `KeyError` and the like are not retried; ad-hoc runs are never retried). Writes made before the failure happen again, so make such scripts safe to run twice.

## Files

- **Output files do not reach Pivotly at SDK 1.0.14.** The Runner posts each file the script writes to the working directory to an upload route the backend does not have, so every upload fails and the job result carries `upload_info` with `"status": "failed"` and `errors` such as `Failed to upload report.csv: No result returned`.
- **To keep a file, build it in memory (`io.StringIO`, `io.BytesIO`) and save it with `PivotlyAPI.file_save`** (see `pivotly-api-data.md` and `examples.md`). Never tell the user to rely on writing to the working directory.
- `open()` is still fine for scratch files during the run; they are discarded.
- For reference, the Runner's collection rules (only relevant once the route works): only when the worker's `FILE_UPLOAD_ENABLED` is true; top-level files with a plain name (no `..`, `/`, `\`, leading `.`, under 255 characters); extension in `ALLOWED_FILE_EXTENSIONS` (default `.png`, `.jpg`, `.jpeg`, `.pdf`, `.csv`, `.json`, `.txt`, `.xlsx`); at most `MAX_FILE_SIZE_MB` each (10), `MAX_TOTAL_OUTPUT_MB` in all (50), `MAX_OUTPUT_FILES` files (10); not after a timeout or gate failure; files in `TMPDIR` or `HOME` are never collected.

## Redaction

- Values from `get_privileged_secret`, and the `password`, `secret`, `access_token`, `token`, `api_key`, `client_secret` and `security_token` values from `resolve_connection`, join the SDK's secret cache. From the first cached value on, stdout and stderr replace each cached value of 4 or more characters with `[REDACTED]`.
- Not redacted: anything printed before the first secret was fetched; a logging handler created before then (for example `logging.basicConfig()` at the top of the script); values from `get_env_variable`; a changed value (encoded, split, sliced); the access token `PivotlyAPI` fetches.
- The Runner also masks `password=<value>`, `PWD=<value>` and `client_secret=<value>` in stderr before it becomes `error`. Stdout is not masked.
- Redaction is a safety net. Never print a secret, a credentials dict, a token or a request's headers.
