---
name: write-script
description: "Write, fix and explain the Python inside a Pivotly script config item with the pivotly SDK 1.0.8 and the Python Runner sandbox: declare_param inputs, get_privileged_secret, get_env_variable, resolve_connection, PivotlyAPI calls, send_email and connectors such as PostgresConnector or HttpConnector. Use it whenever someone wants Python for a Pivotly script or asks why one failed, even without naming the SDK, for example write a script that reads customers and emails a summary, fix my script, 'Import not allowed: os', 'Secret not found or API error occurred', 'param_inputs not available', 'Type mismatch for region', 'OAuth2 credentials not configured', 'Script execution timed out after 30 seconds', how do I query Postgres from a script, why is my output empty."
category: core
---

```skill
category: core
```

# Write Pivotly Script Python

This skill teaches the Python that a `script` config item runs: pivotly SDK (`pivotly-sdk`) **1.0.8**, executed by the Python Runner. `§` numbers cite the internal Python SDK reference (revision 2026-10-08). That document is **not shipped** with this plugin; the citations are for maintainers only. This file and its `references/` stand on their own.

## When to use it

- Writing a new script body, or changing one, for a Pivotly `script` config item.
- Fixing a script that failed: a gate message (`Import not allowed: ...`, `Blocked builtin call: ...`), a timeout, or a traceback from the SDK.
- Explaining what a script does, how it reads its parameters, or why a call failed.

Not this skill: finding, saving, publishing, test-running, running a script or following its job. That is the `manage-script` skill, which drives the MCP tool `config-item_script`. This skill hands the finished code to it (Workflow step 5).

## Mental model

- **Sandbox (§2).** The Runner parses the code, refuses it at the **first** forbidden import or name (nothing runs), scans it for capability calls, then runs it as a separate `python` process with a clean environment, resource limits and a wall-clock limit (deployment `SCRIPT_TIMEOUT`, default **30 seconds**). Only a short list of modules can be imported; `os`, `sys`, `subprocess`, `pathlib`, `urllib`, `http`, `socket` and many more are blocked. The run's result is what the script **prints** to standard output; an uncaught exception fails the run and its traceback becomes the error. → `references/runtime-and-sandbox.md`
- **Inputs (§3).** A script reads its parameters only with `declare_param(name, data_type)`, which reads the run's `param_inputs`. There is no other way: environment variables cannot be read (`os` is blocked). → `references/inputs.md`
- **Capabilities (§4).** Secrets (`get_privileged_secret`), `env` variables (`get_env_variable`) and connections (`resolve_connection`, `<Connector>.from_connection`) work only through purpose-bound runner tokens. The Runner mints a token only when it finds a **literal call** by one of those names in the code, and each token lasts **60 seconds** from just before the process starts. → `references/secrets-variables-connections.md`
- **Authentication (§5).** The Runner gives the script **no** Portal API credentials. To call the Portal API, build `PivotlyAPI(...)` yourself with a service-account app's client id, client secret (from `get_privileged_secret`), token endpoint and API scope (`env` variables). `get_api()` and the module-level shortcuts always fail in a user script. → `references/pivotly-api-auth.md`
- **What a script can reach:** Portal data and config through `PivotlyAPI` methods (§6), gated e-mail (§7), and connector classes for databases, SaaS APIs and outbound HTTP (§8).

## Rules

These apply to every piece of code this skill writes, fixes or explains.

1. **Never invent an SDK method or argument.** Use only the functions, methods, arguments, constants and exception classes in `references/`, spelled character for character (`declare_param`, `get_privileged_secret`, `config_items_filter`, `itemType`, `pageSize`, `source_record_ref`). If the user needs something the references do not have, say the SDK does not offer it; do not guess a name.
2. **Only the documented SDK version.** Write for `pivotly-sdk` 1.0.8 as the Runner pins it. Nothing that exists only in a later version.
3. **Flag side effects.** When the code calls anything that writes, deletes, sends or runs, list those calls in the confirmation before any save, `test_run` or `run`. That includes `data_write`, `insert`, `update`, `delete`, `upsert`, `core_hard_delete`, `config_item_save`, `domain_publish`, `save_egress_cursor`, `set_egress_record_status`, `save_ingest_cursor`, `ingest_batch_create`, `ingest_record_stage`, `ingest_batch_execute`, `report_execute`, `data_view_execute`, `prompt_invoke`, `file_save`, `data_attachment_save`, `iam_user_create`, `iam_role_create`, `iam_user_roles_assign`, `variable_save`, `setting_save`, `app_event_log`, `send_email`, `send_sms`, connector writes (SQL `execute` / `execute_many` / `commit`, `EmailConnector.send`, Outlook, Salesforce, HubSpot, Google Drive, OneDrive and Teams create, update, move, share, send and delete methods, `HttpConnector.request` with any method other than `GET`), and files written to the output directory (uploaded when the deployment enables it). The per-file lists are in each reference.
4. **No credentials in source.** The OAuth client secret, passwords and API keys come from `get_privileged_secret(...)`, passed on with `.get_raw()` only into a constructor, driver or header. Never hardcode a token, client secret or password; never `print` a `Secret` or a raw secret value; never print an `env` variable that holds something sensitive (variables are **not** redacted).
5. **Credentials pattern.** Build `PivotlyAPI(client_id=..., client_secret=..., token_endpoint=..., api_scope=...)` explicitly, as in §5.4 (`references/pivotly-api-auth.md`). Never present `get_api()`, the module-level `call()`, `domain_read()`, `data_write()` or `prompt_invoke()` as working in a user script. `api_scope` must name the **Portal API's** application.
6. **Capabilities by literal name, early.** Call `get_privileged_secret`, `get_env_variable`, `resolve_connection` and `from_connection` by those literal names, never through an alias, `getattr` or a wrapper function, and at the **top** of the script, before any slow work: the runner tokens expire **60 seconds** after minting (the backend allows 5 seconds of clock skew). A cached secret keeps working afterwards; variables and connections are fetched again on every call.
7. **Never get around the sandbox,** even where it would work: no reaching a blocked module through another module's attributes, no `getattr` tricks, no aliased capability calls, no dynamic imports. If the user asks for something the sandbox blocks, say it is blocked and offer what is allowed (`HttpConnector` instead of `urllib` / `http`, raising an exception instead of `sys.exit`, `declare_param` instead of `os.environ`).
8. **`declare_param` and `data_type` must match.** The `data_type` the payload sends for a parameter must match the type the script passes to `declare_param`: both are lower-cased and stripped, then `string` counts as `text` and a declared `int` counts as `integer`. So `declare_param("region", STRING)` matches a sent `TEXT`; `declare_param("limit", INTEGER)` against a sent `number` raises `Type mismatch for 'limit': expected 'integer', got 'number'`. `run` accepts only `array`, `object`, `text`, `string`, `integer`, `float`, `number`, `boolean`; a `file_storage_location` parameter can arrive only through `test_run`.
9. **Don't use the methods that never work in a user script** as if they did: `egress_record_get`, `report_execution_result`, `report_execution_cancel`, `iam_role_get`, `iam_user_roles_list`, `get_secret`, `send_sms`. Use the replacement each reference names.
10. **Never save, `test_run` or `run` without the `manage-script` hand-over.** This skill never calls `config-item_script` on its own authority: it prepares the code and the confirmation, and `manage-script`'s confirmation policy decides. One yes covers one call.
11. **Never advance a stage unasked.** Saving is not publishing, and publishing is not running: `run` executes the **published** code. "Write and run it" is several gates: show the code, hand over a `test_run` (or save) on its own yes, report the result, then *offer* the next stage.

## Confirmation preview (what goes to `manage-script`)

Before handing over a save, `test_run` or `run`, show the user, in this order:

1. **Plain words:** which operation, which script slug, and what the code will do when it runs (reads, writes, sends).
2. **Side effects:** a bullet list of every write, delete, send or run call in the code (Rule 3), with its target, e.g. `api.upsert("customers", "crm", ...)` — writes records to domain `customers`. Say "read-only" when there are none.
3. **The code** in a fenced ` ```python ` block, complete, exactly as it will be saved or sent.
4. **The inputs**: the `param_inputs` list as a fenced ` ```json ` block, 2-space indent, one key per line, one parameter per array element.
5. One question: proceed with *this* code and *these* inputs, or not.

Resolve every unknown **before** the preview: the slugs of secrets, variables and connections, the domain and system names, the script slug. The slugs in the references (`portal-api-client-secret`, `warehouse-postgres`, ...) are examples; ask the user for the real ones. A preview that still holds a `<placeholder>` is not what will be sent.

## Workflow

1. **Settle the goal.** Inputs (`param_inputs` names and types), outputs (what to print, files to write), side effects (what it writes, deletes or sends), and the slugs of every secret, variable and connection it needs. Ask for what is missing.
2. **Draft the code from the references only.** Pick the call from the table below, read that reference, copy names exactly. Never invent an SDK method or argument (Rule 1).
3. **Self-check against the sandbox** (`references/runtime-and-sandbox.md`, checklist at the end):
   - every import is on the allowed lists (no `os`, `sys`, `dataclasses`, `pathlib`, `urllib`, `http`, `subprocess` ...);
   - no blocked builtin (`exec`, `eval`, `compile`, `__import__`, `breakpoint`, `globals`, `vars`), no `__builtins__`, no blocked dunder attribute;
   - capability calls are literal and come first (Rule 6);
   - `PivotlyAPI` is built explicitly (Rule 5) and closed in `finally`;
   - the result is `print(json.dumps(...))`; failures raise an exception;
   - the work fits the time limit (default 30 seconds).
4. **Show the code** to the user with a short explanation.
5. **Save, test or run it through `config-item_script`**, handing over to the `manage-script` skill with the preview above, under its confirmation policy. Prefer `test_run` first: it runs the code you send without saving or publishing.
6. **On failure**, take `resultData.error` (or the traceback), find the message in `references/errors.md`, fix the code, and go back to step 3. Never re-send a run without asking; each `test_run` and `run` is a new job.

## Which reference covers what

| File | Read it when |
| --- | --- |
| `references/runtime-and-sandbox.md` | Choosing imports, reading a gate rejection, output and result, output files, time and process limits, redaction (§2) |
| `references/inputs.md` | Reading parameters with `declare_param`, the type constants, conversions, what to send on `run` vs `test_run` (§3) |
| `references/secrets-variables-connections.md` | `get_privileged_secret`, `get_env_variable`, `resolve_connection`, `clear_cache`, `Secret`, runner tokens (§4) |
| `references/pivotly-api-auth.md` | Building `PivotlyAPI`, what the backend accepts, why `get_api()` fails, shared call behaviour, list query keys, `close()` (§5, §6.0–§6.1) |
| `references/pivotly-api-data.md` | Domain data reads and writes, data views, views, reports, `download_file`, files and attachments, transactions (§6.3, §6.6–§6.8) |
| `references/pivotly-api-platform.md` | Config items and `domain_publish`, jobs and workers, variables and settings, `get_secret`, prompts (§6.2, §6.9, §6.11, §6.12) |
| `references/pivotly-api-integration.md` | Ingest and egress: cursors, batches, records (§6.4–§6.5) |
| `references/pivotly-api-iam.md` | Users, roles, claims, role assignments (§6.10) |
| `references/messaging.md` | Notification gate, event log (`app_event_log`), `send_email`, `send_sms`, `apply_gate` (§7) |
| `references/connectors.md` | Database, mail, SaaS, file-drive, SSM tunnel and HTTP connector classes (§8) |
| `references/errors.md` | Matching an error message to its cause and fix; pitfalls (§9, §11) |
| `references/examples.md` | Complete scripts that pass the gate (§10) |

## User phrasing → what to write

| User says | Code (reference) |
| --- | --- |
| "take a region parameter", "my script needs inputs" | `declare_param("region", TEXT)` (`inputs.md`) |
| "use the DB password", "read the API key" | `get_privileged_secret("<slug>")` at the top, `.get_raw()` into the client (`secrets-variables-connections.md`) |
| "read a config value / setting for the script" | `get_env_variable("<slug>")` for an `env` variable (`secrets-variables-connections.md`) |
| "query our Postgres / SQL Server / Oracle / MySQL" | `<Connector>.from_connection("<slug>")`, then `query` (`connectors.md`) |
| "call the Portal API", "read customers from Pivotly" | explicit `PivotlyAPI(...)`, then e.g. `api.domain_read(...)` (`pivotly-api-auth.md`, `pivotly-api-data.md`) |
| "write records", "sync rows into a domain" | `api.upsert(...)` with a stable `source_record_ref` (`pivotly-api-data.md`) |
| "push changes out to the ERP", "pull data in" | egress / ingest methods (`pivotly-api-integration.md`) |
| "email the team when done" | `send_email(api, ...)` through the notification gate (`messaging.md`) |
| "call an external REST API" | `HttpConnector().request(...)` (`connectors.md`) |
| "save a CSV report" | `open("report.csv", "w")` in the working directory, or `api.file_save(...)` (`runtime-and-sandbox.md`, `pivotly-api-data.md`) |
| "why did it fail with ..." | match the message in `errors.md` |

## Gaps (questions the source leaves open)

- **Response `data` shapes** of `domain_read`, `domain_egress`, `data_write`, `ingest_batch_create`, `ingest_batch_execute`, `data_view_execute`, `report_execute`, `report_execution_status`, `prompt_invoke` and the list methods are not documented. Read them from a `test_run` before code relies on a key; do not guess one.
- **Notification gate answer keys** are what the SDK reads, not a verified contract.
- **Variable and setting save rules** (required fields, slug format, scope) are not documented.
- **Core-data access rules**: which domains and systems a service-account user may read or write is decided by the platform and not documented.
- **No runner-token renewal** during a run: connectors that re-resolve their connection later fail after 60 seconds; whether that is intended is open.
- **Google Drive service accounts** need the `cryptography` package, whose presence in the Runner is not confirmed.
- **Backend routes with no SDK method** (ingest batch and record reads, a user's roles): a script cannot reach them through the SDK.
- **The deployment's actual `SCRIPT_TIMEOUT`, allowed packages and `FILE_UPLOAD_ENABLED`** are deployment settings; the references give the defaults.
- **`config-item_script` arguments** are not covered here; `manage-script` builds them.
