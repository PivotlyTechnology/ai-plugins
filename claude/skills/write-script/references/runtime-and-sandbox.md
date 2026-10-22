# Runtime and sandbox

What the Python Runner allows and how a run executes (§2); read it before choosing an import, when a run is refused by the gate, or when output, files or limits behave unexpectedly.

## How a run executes

1. **Parse.** A syntax error ends the run with `Error parsing script: <detail>`.
2. **Gate.** The Runner walks the parsed code and stops at the **first** forbidden import, name, builtin or attribute. Nothing runs; the run fails with that one message. Fix it and the next violation (if any) shows on the next run.
3. **Capability scan.** Literal calls to `get_privileged_secret`, `get_env_variable`, `resolve_connection` or `from_connection` get a short-lived token each (see `secrets-variables-connections.md`).
4. **Start.** `python <script>` runs as its own process (own process group) with a clean environment, resource limits and a wall-clock limit.
5. **Finish.** Output files are collected (if enabled) and the result record is written.

## The environment

The process receives only Runner-set variables; the script cannot read any of them itself, because `os` is blocked. The SDK reads them internally. What matters to an author:

| Variable | Why it matters |
| --- | --- |
| `PIVOTLY_API_URL`, `API_BASE_URL` | The Portal API base URL (`<BASE_URL>`). `PivotlyAPI` uses it, so `api_url` can be left out. |
| `PARAM_INPUTS` | The run's `param_inputs`, read by `declare_param`. Set only when `param_inputs` is a non-empty list. |
| `JOB_PARAMS` | The run's other parameters. A script cannot read it. |
| `OUTPUT_DIR` | The upload directory, only when output-file upload is enabled. |
| `RUNNER_SECRET_TOKEN`, `RUNNER_VARIABLE_TOKEN`, `RUNNER_CONNECTION_TOKEN` | Capability tokens, only when the scan finds the matching literal call. |
| `HOME`, `TMPDIR`, `TEMP`, `TMP` | The job's private workspace (mode `0700`), deleted after the run. |

**Never present:** `CLIENT_ID`, `CLIENT_SECRET`, `TOKEN_ENDPOINT`, `API_SCOPE`, or any Portal API bearer token. This is why `get_api()` fails (see `pivotly-api-auth.md`).

The script's own directory is not on the import path (`PYTHONSAFEPATH=1`), so a script cannot import a sibling file.

## Imports

Each `import x` / `from x import ...` is judged by the **first part** of the module name, in this order:

1. **Always refused**, whatever else allows it: every module in the blocked list below, `connector_lib`, and the connector-lane packages.
2. **Trusted:** any name starting with `pivotly` (so `pivotly` itself), `connectors`, `connector_helpers`.
3. **Standard-library short-list:** `abc`, `array`, `base64`, `bisect`, `calendar`, `cmath`, `collections`, `copy`, `csv`, `datetime`, `decimal`, `difflib`, `enum`, `fractions`, `functools`, `hashlib`, `heapq`, `hmac`, `html`, `io`, `itertools`, `json`, `logging`, `math`, `numbers`, `operator`, `pprint`, `queue`, `random`, `re`, `statistics`, `string`, `struct`, `textwrap`, `time`, `typing`, `unicodedata`, `uuid`, `warnings`, `zlib`.
4. **Allowed packages** (deployment default): `numpy`, `pandas`, `requests`, `pymysql`, `mysql`, `paramiko`, `pytesseract`, `pypdf`, `pdf2image`. A job can add names to this list; it can never re-admit a refused module.

Everything else is refused, including standard-library modules not on the short-list, e.g. `dataclasses`, `contextlib`, `email`, `mimetypes`, `zoneinfo`, `secrets`.

**Blocked modules:** `os`, `subprocess`, `sys`, `shutil`, `socket`, `asyncio`, `multiprocessing`, `threading`, `ctypes`, `importlib`, `builtins`, `code`, `codeop`, `commands`, `popen2`, `pty`, `fcntl`, `resource`, `signal`, `gc`, `inspect`, `traceback`, `pickle`, `marshal`, `shelve`, `tempfile`, `pathlib`, `glob`, `fnmatch`, `linecache`, `fileinput`, `filecmp`, `webbrowser`, `http`, `urllib`, `ftplib`, `smtplib`, `imaplib`, `poplib`, `telnetlib`, `ssl`, `dotenv`.

**Rejection message:** `Import not allowed: <module>`, with the module exactly as written (`import a.b` → `Import not allowed: a.b`; `from a.b import c` → `Import not allowed: a.b`).

**Connector drivers are fine.** The gate checks only the script's own code. `from connectors import PostgresConnector` passes even though the class uses `psycopg2` internally; `import psycopg2` written in the script is refused.

**Alternatives for common blocked needs:**

| Need | Blocked route | Allowed route |
| --- | --- | --- |
| HTTP call | `urllib`, `http`, `socket` | `HttpConnector` (`connectors.md`), which checks every URL and redirect against non-public addresses; prefer it over a bare `requests` call |
| Read inputs | `os.environ` | `declare_param` (`inputs.md`) |
| Stop with failure | `sys.exit` | `raise RuntimeError("...")` |
| Temporary file | `tempfile`, `pathlib` | `open("name.csv", "w")` (lands in the working directory) or `io.StringIO` / `io.BytesIO` |
| Send mail | `smtplib`, `email` | `send_email` (`messaging.md`) or `EmailConnector` |
| Data classes, context helpers | `dataclasses`, `contextlib` | plain classes, `try` / `finally` |

## Blocked names, builtins and attributes

First violation wins; there is no allowed equivalent for any of these.

| Rule | Blocked | Message |
| --- | --- | --- |
| Name reference | `__builtins__` | `Blocked name reference: __builtins__` |
| Builtin call | `exec`, `eval`, `compile`, `__import__`, `breakpoint`, `globals`, `vars` | `Blocked builtin call: <name>()` |
| Attribute access | `__subclasses__`, `__bases__`, `__mro__`, `__globals__`, `__code__`, `__reduce__`, `__reduce_ex__`, `__getstate__`, `__setstate__` | `Blocked attribute access: <attr> (sandbox escape vector)` |
| Method call | `import_module`, `find_module`, `load_module`, `__loader__` | `Dynamic import not allowed: <attr>()` |
| Method call | the attribute names above | `Blocked method call: <attr>() (sandbox escape vector)` |
| `getattr` first argument | `__builtins__`, `builtins`, `__loader__`, `__spec__` | `Blocked getattr target: getattr(<name>, ...) (potential sandbox escape)` |
| `getattr` second argument | a blocked attribute name | `Blocked getattr attribute: getattr(..., '<attr>') (sandbox escape vector)` |
| `getattr` second argument | a blocked builtin name | `Blocked getattr attribute: getattr(..., '<attr>') (potential sandbox escape)` |

`open` is not blocked.

## Time limit

The wall-clock limit is the deployment's `SCRIPT_TIMEOUT`: default **30 seconds**, range 1–7200. Nothing in the script or its `cfg_data` changes it. On expiry the process group gets `SIGTERM`, then `SIGKILL` 2 seconds later, and the run fails with `Script execution timed out after <N> seconds`. Long calls (`ingest_batch_execute`, `report_execute(wait=True)`, `prompt_invoke`) can exceed it.

## Process limits

| Limit | Default | With a literal `SSMTunnelConnector(...)` call |
| --- | --- | --- |
| `RLIMIT_AS` (address space) | 1 GiB | 4 GiB |
| `RLIMIT_NPROC` (processes and threads) | 256 | 1024 |
| `RLIMIT_CPU` (CPU seconds) | 7200 | 7200 |
| `RLIMIT_NOFILE` (open files) | 256 | 256 |
| `RLIMIT_FSIZE` (largest file written) | 100 MiB | 100 MiB |

A limit the container cannot grant falls back to the inherited one.

## Output and the result record

| The script... | Result |
| --- | --- |
| prints to standard output | `resultData.output`, verbatim, on success **and** failure. Not JSON-encoded for you: `print(json.dumps(...))` when a caller parses it. |
| exits 0 | `result` `success`; standard error is discarded. |
| raises (exits non-zero) | `result` `error`; `resultData.error` is the sanitized standard error, or `Script exited with code <N>` if there was none. Cut at 10,000 characters, ending `\n... (truncated)`. |
| is refused by the gate | `result` `error`; the gate message. |
| runs too long | `result` `error`; `Script execution timed out after <N> seconds`. |

Standard error is sanitized: `password=<value>`, `PWD=<value>` and `client_secret=<value>` fragments become `password=***` and so on.

## Output files (`upload_info`)

Only when the deployment enables output-file upload (`FILE_UPLOAD_ENABLED`, default `false`):

- The upload directory (`OUTPUT_DIR`) is the process's **working directory**, so `open("report.csv", "w")` writes there.
- After exit, top-level files only (no subdirectories) are uploaded if they pass every check: a safe name (not empty, no `..`, `/` or `\`, not starting with `.`, under 255 characters); an allowed extension (default `.png`, `.jpg`, `.jpeg`, `.pdf`, `.csv`, `.json`, `.txt`, `.xlsx`); at most 10 files, 10 MB each, 50 MB in total (defaults).
- `resultData.upload_info` appears when at least one upload was attempted: `files`, `status` (`success` | `partial` | `failed`), `attempted`, `uploaded`, and `errors` when there were any.

When uploads are disabled the working directory is the private workspace, deleted after the run: files written there are lost. Writing an output file is a side effect to list in the confirmation.

## Redaction

- **In the process:** the first time a secret is cached (by `get_privileged_secret`, or by `resolve_connection` for credential keys), the SDK wraps standard output and standard error. From then on every cached secret value of **4 or more characters** is replaced by `[REDACTED]`. Not redacted: values under 4 characters, values never cached (any `get_env_variable` value), and values removed by `clear_cache()`.
- **In the Runner:** the `password=` / `PWD=` / `client_secret=` sanitizing above.
- `Secret` objects refuse to become strings, which stops `print(secret)`.

Redaction is a safety net, not permission: never print a secret on purpose.

## Self-check before showing code

- [ ] Every import's first part is `pivotly`, `connectors`, `connector_helpers`, on the standard-library short-list, or on the allowed packages.
- [ ] No `__builtins__`, no `exec` / `eval` / `compile` / `__import__` / `breakpoint` / `globals` / `vars`, no blocked dunder attribute, no `getattr` on a blocked target or attribute.
- [ ] `get_privileged_secret`, `get_env_variable`, `resolve_connection`, `X.from_connection` are called by those literal names, near the top.
- [ ] `PivotlyAPI` is built with explicit credentials, and `api.close()` is in a `finally`.
- [ ] The result is printed (as JSON when parsed); failure is an exception; no `sys.exit`.
- [ ] No secret, password or token in the source or the output.
- [ ] The work fits in the time limit (default 30 seconds).
