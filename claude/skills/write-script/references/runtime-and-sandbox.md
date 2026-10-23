What the Runner allows, refuses and returns for a user script (§2); read it before drafting any script and whenever a run fails before or outside your own code.

# Runtime and sandbox

## How a run goes

1. The code is parsed. A syntax error ends the run: `Error parsing script: <detail>`.
2. The parsed tree is checked against the gate (imports, blocked names). The **first** violation ends the run; nothing executes.
3. The code is scanned for literal capability calls, and a runner token is minted for each capability found (`references/secrets-variables-connections.md`).
4. A clean environment is built and `python <script>` starts as its own process group, with resource limits and a wall-clock limit.
5. When the process exits, output files are collected (only if the deployment enables uploads) and the result record is written.

## Environment the process gets

Only these variables exist; empty ones are left out.

| Variable | What it holds |
| --- | --- |
| `PATH`, `USER` | Copied from the worker. |
| `HOME`, `TMPDIR`, `TEMP`, `TMP` | The job's private workspace (mode `0700`), deleted after the run. |
| `PYTHONPATH` | The Runner's own shared directories (not per job). The script's directory is **not** importable (`PYTHONSAFEPATH=1`). |
| `PYTHONUNBUFFERED`, `PYTHONDONTWRITEBYTECODE`, `PYTHONSAFEPATH` | `1` |
| `SSL_CERT_FILE`, `SSL_CERT_DIR`, `REQUESTS_CA_BUNDLE`, `CURL_CA_BUNDLE`, `TZ`, `SYSTEMROOT`, `COMSPEC` | Copied from the worker when set. |
| `PIVOTLY_API_URL`, `API_BASE_URL` | The Portal API base URL (same value). `PivotlyAPI` and the capability functions read it. |
| `OPENBLAS_NUM_THREADS`, `OMP_NUM_THREADS`, `MKL_NUM_THREADS`, `NUMEXPR_NUM_THREADS` | `1` |
| `PARAM_INPUTS` | JSON of the run's `param_inputs`, only when that is a non-empty list. |
| `JOB_PARAMS` | JSON of the run's parameters without a top-level `secrets` key. |
| `OUTPUT_DIR` | The upload directory, only when output-file upload is enabled. |
| `RUNNER_SECRET_TOKEN`, `RUNNER_VARIABLE_TOKEN`, `RUNNER_CONNECTION_TOKEN` | Runner tokens, only when the scan found the matching literal call. |

Never present: `CLIENT_ID`, `CLIENT_SECRET`, `TOKEN_ENDPOINT`, `API_SCOPE`, or any Portal API bearer token. The script cannot read any variable itself (`os` is blocked); the SDK reads them internally. Inputs come from `declare_param` only.

## Imports

Each `import x` and `from x import ...` is judged by the **first part** of the module name, in this order:

1. **Always refused:** every module in the blocked list below, `connector_lib`, and the connector-lane packages (another lane's code; never importable by a user script).
2. **Trusted:** any name starting with `pivotly` (so `pivotly`), `connectors`, `connector_helpers`.
3. **Standard-library short-list:** `abc`, `array`, `base64`, `bisect`, `calendar`, `cmath`, `collections`, `copy`, `csv`, `datetime`, `decimal`, `difflib`, `enum`, `fractions`, `functools`, `hashlib`, `heapq`, `hmac`, `html`, `io`, `itertools`, `json`, `logging`, `math`, `numbers`, `operator`, `pprint`, `queue`, `random`, `re`, `statistics`, `string`, `struct`, `textwrap`, `time`, `typing`, `unicodedata`, `uuid`, `warnings`, `zlib`.
4. **Allowed packages** (deployment default): `numpy`, `pandas`, `requests`, `pymysql`, `mysql`, `paramiko`, `pytesseract`, `pypdf`, `pdf2image`. A job can add names to this list; nothing can re-admit a refused module.

Everything else is refused, including standard-library modules missing from the short-list such as `dataclasses`, `contextlib`, `email`, `mimetypes`, `zoneinfo` and `secrets`.

**Blocked modules:** `os`, `subprocess`, `sys`, `shutil`, `socket`, `asyncio`, `multiprocessing`, `threading`, `ctypes`, `importlib`, `builtins`, `code`, `codeop`, `commands`, `popen2`, `pty`, `fcntl`, `resource`, `signal`, `gc`, `inspect`, `traceback`, `pickle`, `marshal`, `shelve`, `tempfile`, `pathlib`, `glob`, `fnmatch`, `linecache`, `fileinput`, `filecmp`, `webbrowser`, `http`, `urllib`, `ftplib`, `smtplib`, `imaplib`, `poplib`, `telnetlib`, `ssl`, `dotenv`.

A refused import ends the run with `Import not allowed: <module>`, where `<module>` is the dotted name as written (`import a.b` and `from a.b import c` both report `a.b`).

Only the script's own code is checked. The connector classes import their drivers (`psycopg2`, `smtplib`, `ssl` and so on) inside the SDK, so `from connectors import PostgresConnector` passes while `import psycopg2` in the script does not. This is the supported route, not a workaround: use the connector class, never import the driver.

## Blocked names, builtins and attributes

First violation wins.

| What the code does | Blocked | Run error |
| --- | --- | --- |
| References the name | `__builtins__` | `Blocked name reference: __builtins__` |
| Calls the builtin directly | `exec`, `eval`, `compile`, `__import__`, `breakpoint`, `globals`, `vars` | `Blocked builtin call: <name>()` |
| Reads the attribute | `__subclasses__`, `__bases__`, `__mro__`, `__globals__`, `__code__`, `__reduce__`, `__reduce_ex__`, `__getstate__`, `__setstate__` | `Blocked attribute access: <attr> (sandbox escape vector)` |
| Calls a method named | `import_module`, `find_module`, `load_module`, `__loader__` | `Dynamic import not allowed: <attr>()` |
| Calls a method named | one of the blocked attributes above | `Blocked method call: <attr>() (sandbox escape vector)` |
| `getattr` with first argument | `__builtins__`, `builtins`, `__loader__`, `__spec__` | `Blocked getattr target: getattr(<name>, ...) (potential sandbox escape)` |
| `getattr` with second argument | a blocked attribute name | `Blocked getattr attribute: getattr(..., '<attr>') (sandbox escape vector)` |
| `getattr` with second argument | a blocked builtin name | `Blocked getattr attribute: getattr(..., '<attr>') (potential sandbox escape)` |

There is no allowed equivalent for any of these; remove them. `sys.exit` is unavailable because `sys` is blocked: to fail a run, `raise` an exception with a clear message.

## Time limit

The wall-clock limit is the deployment's `SCRIPT_TIMEOUT`: default **30 seconds** (range 1 to 7200). Nothing in the script or its `cfg_data` changes it. On expiry the process group gets `SIGTERM`, then `SIGKILL` 2 seconds later, and the run fails with `Script execution timed out after <N> seconds`. Long calls (`ingest_batch_execute`, `report_execute(wait=True)`, `prompt_invoke`) can outlast a default run.

## Process limits

| Limit | Default | With a literal `SSMTunnelConnector(...)` call in the code |
| --- | --- | --- |
| Address space (`RLIMIT_AS`) | 1 GiB | 4 GiB |
| Processes and threads (`RLIMIT_NPROC`) | 256 | 1024 |
| CPU seconds (`RLIMIT_CPU`) | 7200 | 7200 |
| Open files (`RLIMIT_NOFILE`) | 256 | 256 |
| Largest file written (`RLIMIT_FSIZE`) | 100 MiB | 100 MiB |

## Output and the result record

| The script... | Result |
| --- | --- |
| prints to standard output | `resultData.output`, verbatim, on success and on failure. Not JSON-encoded for you: print `json.dumps(...)` when a caller parses it. |
| exits 0 | `result` `success`; standard error is discarded. |
| raises (non-zero exit) | `result` `error`; `resultData.error` is the sanitized standard error, or `Script exited with code <N>` if it wrote none; cut at 10,000 characters with `\n... (truncated)`. |
| is refused by the gate | `result` `error`; the gate message. |
| runs out of time | `result` `error`; `Script execution timed out after <N> seconds`. |

Standard error is sanitized: `password=<value>`, `PWD=<value>` and `client_secret=<value>` become `password=***` and so on.

## Output files (`upload_info`)

Only when the deployment sets `FILE_UPLOAD_ENABLED` (default `false`):

- The upload directory is `OUTPUT_DIR` and the process's **working directory**, so `open("report.csv", "w")` writes there. `open` is allowed.
- After the run, top-level files only (no subdirectories) are uploaded if they pass: a safe name (not empty, no `..`, `/` or `\`, not starting with `.`, under 255 characters); an allowed extension (default `.png`, `.jpg`, `.jpeg`, `.pdf`, `.csv`, `.json`, `.txt`, `.xlsx`); at most 10 files, 10 MB each, 50 MB in total by default.
- `resultData.upload_info` appears when at least one upload was attempted: `files`, `status` (`success`, `partial` or `failed`), `attempted`, `uploaded`, and `errors` when any.

With uploads disabled, files land in the private workspace and are deleted after the run. Print the data as well when it matters.

## Redaction

- After the first secret is cached (by `get_privileged_secret`, or by `resolve_connection` for credential keys), the SDK replaces every cached secret value of **4 or more characters** with `[REDACTED]` in standard output and standard error.
- Not redacted: values under 4 characters, anything never cached (every `get_env_variable` value), and values removed by `clear_cache()`.
- A `Secret` refuses `str()`, `print()` and formatting. Redaction is a safety net, not permission to print secrets.

## Self-check before showing code

- [ ] Every import is trusted, on the standard-library short-list or on the allowed packages; nothing from the blocked list.
- [ ] No `__builtins__`, `exec`, `eval`, `compile`, `__import__`, `breakpoint`, `globals`, `vars`, blocked dunder attribute or `getattr` on them.
- [ ] `get_privileged_secret`, `get_env_variable`, `resolve_connection`, `X.from_connection` appear as literal calls by those names, at the top.
- [ ] No hardcoded credential; no `Secret` printed, formatted or concatenated; `.get_raw()` only into a client, driver or header.
- [ ] Inputs via `declare_param`, each type matching the payload.
- [ ] The result is printed (JSON when parsed by a caller); failures `raise`.
- [ ] Fits the time limit; clients and connectors closed in `finally`.
- [ ] Every side-effect call is listed for the confirmation.
