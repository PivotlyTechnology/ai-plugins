---
name: write-script
description: "Write, fix and explain the Python inside a Pivotly script config item with the pivotly SDK 1.0.14 in the Python Runner sandbox: declare_param inputs, get_privileged_secret, get_env_variable, resolve_connection, an explicitly built PivotlyAPI client, send_email, file_save and connectors such as PostgresConnector or HttpConnector. Use it whenever someone wants Python for a Pivotly script, asks why a script run failed, or asks how to do something in a script, even without naming the SDK, e.g. write a script that reads customers and emails a summary, fix my script, Import not allowed: os, Secret not found or API error occurred, param_inputs not available, Type mismatch for region, OAuth2 credentials not configured, Script execution timed out, how do I query Postgres from a script, save a CSV from my script. Saving, test-running and running the script belong to the manage-script skill. Python inside a workflow step (a Code Script step) belongs to the manage-workflow skill."
category: core
---

```skill
category: core
```

# Write Pivotly scripts (Python SDK 1.0.14)

This skill writes, fixes and explains the Python that runs inside a Pivotly **script** config item (`cfg_data.script`), using the `pivotly` SDK **1.0.14** in the Python Runner sandbox. It stands on its own: the SDK reference it was built from is not shipped, and `§` numbers in the reference files are only citations to it.

## When to use

- Write a new script, or change or fix an existing one.
- Explain a failure raised inside a script (an error in the job's `resultData.error`).
- Answer "how do I do X in a script" (read params, use a secret, query a database, call an outside API, read a domain, save a file, send an e-mail).

**Not this skill:** creating, saving, publishing, test-running, running, scheduling or stopping scripts, and reading their jobs. Those belong to the **manage-script** skill, which calls the Pivotly MCP tool `config-item_script`. This skill hands it three things: the finished code, its `param_inputs` payload, and the side-effect list.

## Mental model

**The sandbox.** The Runner runs one script top to bottom as a separate Python process, with a wall-clock limit (the worker's `SCRIPT_TIMEOUT`, 30 s by default) and a memory limit (1 GiB of address space). Before it starts, a gate checks the code:

- Only these imports pass: `pivotly`, `connectors`, `connector_helpers`, 40 standard-library modules (`json`, `csv`, `io`, `datetime`, `re`, `base64`, `uuid`, `time`, `math`, `decimal`, `collections`, …) and the allowed packages (default `numpy`, `pandas`, `requests`, `pymysql`, `mysql`, `paramiko`, `pytesseract`, `pypdf`, `pdf2image`, plus packages approved for the job).
- `os`, `sys`, `subprocess`, `socket`, `pathlib`, `tempfile`, `urllib`, `http`, `smtplib`, `pickle`, `threading`, `asyncio` and others are blocked; `exec`, `eval`, `compile`, `__import__`, `globals`, `vars` and sandbox-escape attributes are blocked.
- What the script prints to stdout becomes the job's `output`; stderr becomes `error` only when the run fails. A timeout loses all output.
- Output files do not reach Pivotly in this release: build files in memory with `io` and save them with `PivotlyAPI.file_save`.

**Inputs.** The run's parameters arrive as `param_inputs`; the script reads each one with `declare_param(name, TYPE)`. Nothing else from the run is readable.

**Capabilities.** Secrets, `env` variables and connections are reached through four calls: `get_privileged_secret`, `get_env_variable`, `resolve_connection` and `<Connector>.from_connection`. The Runner gives the script a short-lived token for each kind **only when the code contains a call with that literal name**. Each token expires **60 seconds** after it is minted (the backend allows 5 s of clock tolerance), and the clock starts before the script does.

**Authentication.** The Runner gives a script no Portal credentials. To call any `PivotlyAPI` method (and `send_email`, which needs one), the script builds its own client from an app registration that is a Pivotly service account: client id, token endpoint and scope from `env` variables, client secret from `get_privileged_secret`. That identity is what every permission is checked against.

```python
from pivotly import PivotlyAPI, get_env_variable, get_privileged_secret

# Capability calls first: their tokens expire 60 s after the Runner mints them.
client_id = get_env_variable("pivotly-api-client-id")
token_endpoint = get_env_variable("pivotly-api-token-endpoint")
api_scope = get_env_variable("pivotly-api-scope")
client_secret = get_privileged_secret("pivotly-api-client-secret")

api = PivotlyAPI(
    client_id=client_id,
    client_secret=client_secret.get_raw(),
    token_endpoint=token_endpoint,
    api_scope=api_scope,
)
try:
    item = api.config_item_get(slug="daily-sales-sync", item_type="script")["data"]
    print(item["name"])
finally:
    api.close()
```

The slugs are examples: ask the user for the real ones. Details in `references/pivotly-api-auth.md`.

## Rules

1. **Flag side effects.** Before any save, `test_run` or `run`, list every call the code makes that writes, deletes, sends or starts work, so manage-script shows it in its confirmation. That includes `data_write`, `insert`, `update`, `delete`, `upsert`, `core_hard_delete` (permanent), `domain_publish`, `config_item_save`, `variable_save`, `setting_save`, `iam_user_create`, `iam_role_create`, `iam_user_roles_assign`, `domain_egress`, `set_egress_record_status`, `save_ingest_cursor`, `save_egress_cursor`, `ingest_batch_create`, `ingest_record_stage`, `ingest_batch_execute`, `report_execute`, `prompt_invoke`, `file_save`, `data_attachment_save`, `app_event_log`, `send_email` (with its recipients), and connector calls that write, delete, upload, share or send. Every other method a reference file marks [writes] counts too. Never send mail or change data without that confirmation. (User rule.)
2. **No credentials in source.** Take the OAuth client secret, passwords, API keys and tokens from `get_privileged_secret` and pass `secret.get_raw()` only where a string is needed. Never hardcode a token, client secret or password; never print a `Secret`, a raw value, a resolved connection dict, an access token or the client's headers. Keep settings such as host names and scopes in `env` variables, never secrets. (User rule.)
3. **Credentials pattern.** Build `PivotlyAPI(...)` explicitly as above. Never present `get_api()`, the module-level `call()` or the module-level `domain_read()`, `data_write()` or `prompt_invoke()` as working in a user script: they always raise `OAuth2 credentials not configured`. Set `api_scope` to the Portal API's scope; close the client in `finally`.
4. **Capabilities by literal name, early.** Call `get_privileged_secret`, `get_env_variable`, `resolve_connection` and `from_connection` by those literal names, never through an alias, `getattr`, a variable holding the function or a wrapper function, and put every such call at the top of the script, before queries, HTTP calls or loops, because each token lasts 60 seconds.
5. **Never get around the sandbox,** even where it would work: no reaching blocked modules through another module's attributes, no `getattr` tricks, no aliased capability calls, no importing drivers or rejected packages directly. If the user asks for something the sandbox blocks (a shell command, environment variables, raw sockets, local files kept after the run), say it is blocked and offer what the SDK allows. (User rule.)
6. **Only SDK 1.0.14.** Use only functions, methods, arguments, classes and messages described in the reference files, spelled exactly as there. Never invent an SDK method or argument, and never use one from a later SDK version. If a method is marked as never working (`get_secret`, `egress_record_get`, `iam_role_get`, `iam_user_roles_list`, `report_execution_result`, `report_execution_cancel`, `send_sms`), use the replacement given (for SMS: `HttpConnector` to the provider, after `apply_gate` with channel `phone`). Never guess a response key the reference files do not state: `domain_read` rows are Core's (undocumented), `data_view_execute` row keys are the view's own columns, `ingest_batch_create`'s `data` is the database's (which key holds the batch id is open), and only the top-level keys of `report_execute`'s `data` are documented (not the inside of `resolvedSections` or `sources`). When a shape is not documented, have the script print the raw response (`json.dumps(result, default=str)`) in a test run first, and read keys defensively with `.get(...)` until the shape is confirmed. (User rule.)
7. **`declare_param` and `data_type` match.** The `data_type` the payload sends for a parameter must match the type the script passes to `declare_param`: both are lowercased and stripped, `string` = `text` and `int` = `integer` on both sides, and nothing else is aliased (`number` is not `integer`, `float` is not `number`). Use the same type on both sides, and prefer `text` / `integer` (the `run` operation refuses `int` and `file_storage_location`).
8. **Safe to run twice.** `PivotlyAPI` retries writes on 429/5xx and timeouts, and scheduled runs with retries rerun the whole script. Prefer `upsert` by `source_record_ref`, check-then-create, and dated file names; pass `timeout=60` to `prompt_invoke`.
9. **Admin setup is not the script's job.** When the code needs a secret approved for the script, an `env` variable, a connection, an approved package or a permission, say so to the user; never try to create it from the script.

## Workflow

1. **Settle the goal.** Inputs (which params, their types, which are optional), outputs (what to print, which files to save and where), and side effects (what gets written, deleted or sent, to whom). Ask for slugs of secrets, variables, connections, domains and folders rather than guessing.
2. **Draft the code from the references only.** Open the reference file for each thing the script does (table below) and copy names exactly. Never invent an SDK method or argument. Start from the closest pattern in `references/examples.md`.
3. **Self-check against the sandbox** before showing anything:
   - every import is allowed (`references/runtime-and-sandbox.md`); connectors come from `connectors`, never their drivers;
   - no blocked builtin, name or attribute;
   - every capability call uses its literal name and sits at the top of the script;
   - each `declare_param` type matches the `data_type` in the `param_inputs` payload you will propose (rule 7: `string` = `text`, `int` = `integer`, nothing else aliased);
   - no secret in the source or in a `print`;
   - files are saved with `file_save`, not left on disk;
   - the run fits the time limit (paging, `timeout` arguments);
   - each item in `references/errors.md` "Pitfalls" is handled.
4. **Show the code**, then the `param_inputs` payload (`run` shape, and the `test_run` shape when testing; see `references/inputs.md`), then the side-effect list ("When it runs, this script will …", or "none"), then any admin setup the script needs.
5. **Save, test or run it through `config-item_script`** by handing the code, payload and side-effect list to the manage-script skill, under its confirmation policy. Do not call the tool from this skill, and never run a script without that confirmation.
6. **On failure,** take the message from `resultData.error`, match it in `references/errors.md`, explain the cause in one or two sentences, fix the code, repeat the self-check, and hand the new version back to step 4. If the message matches nothing, quote it and say so; don't guess.

## Reference files

| File | Read it for |
|---|---|
| `references/runtime-and-sandbox.md` | How a run goes; environment; allowed and blocked imports and what to use instead; blocked calls; time and memory limits; how stdout/stderr become the job result; files; redaction (§2) |
| `references/inputs.md` | `declare_param`, the nine type constants and conversion, optional params, the `param_inputs` payloads for `run` and `test_run` (§3) |
| `references/secrets-variables-connections.md` | `get_privileged_secret`, `Secret`, `get_env_variable`, `resolve_connection`, token rules, what the admin must set up (§4) |
| `references/pivotly-api-auth.md` | Building `PivotlyAPI`, how it authenticates, envelope, errors and status codes, list filters, retries, timeouts, `close` (§5, §6.0, §6.11) |
| `references/pivotly-api-data.md` | Domain data (`data_write`, `upsert`, `core_hard_delete`, `domain_read`, `domain_publish`), data views, reports, `download_file`, transactions, files and attachments (`file_get`, `file_save`, `data_attachment_save`) (§6.2, §6.4, §6.8, §6.9) |
| `references/pivotly-api-platform.md` | Config items, jobs and workers, variables and settings, `get_secret`, `prompt_invoke`, notification gate, event log (§6.1, §6.4, §6.7, §6.8, §6.10) |
| `references/pivotly-api-integration.md` | Ingest and egress cursors, `domain_egress`, egress batches and records, staged ingest batches (§6.2, §6.3, §6.5, §6.9) |
| `references/pivotly-api-iam.md` | Users, roles, claims, role assignments (§6.6) |
| `references/messaging.md` | `send_email`, `apply_gate`, `send_sms` (§7) |
| `references/connectors.md` | The 17 connectors: databases, Microsoft 365, Google Drive, Salesforce, HubSpot, Cosential, Procore, `HttpConnector`, `SSMTunnelConnector` (§8) |
| `references/errors.md` | Every error message with cause and fix, exception classes, and the pitfalls checklist (§9, §11) |
| `references/examples.md` | Six complete, gate-safe scripts with their payloads and side-effect lists (§10) |

## Phrasing

| The user says | Do |
|---|---|
| "write a script that …", "I need Python for …" (a saved script) | Workflow from step 1. |
| "add a Python step to my workflow", "run this Python between two workflow steps", "chain Python steps in a workflow" | Hand over to manage-workflow: a Code Script step runs Python written in the step, reads `inputs` and returns `result`, and has none of this SDK. When it is unclear which the user wants, ask: a saved script can be reused and run on its own; a Code Script step is one stage of one workflow. |
| "fix my script", pastes code | Self-check (step 3) first, then fix; show what changed and why. |
| pastes an error, "why did my run fail" | Step 6. |
| "how do I … in a script" | Answer with a short snippet from the matching reference file, plus the rules that apply. |
| "save / test / run / schedule it" | Hand over to manage-script with code, payload and side-effect list. |
| "use os / subprocess / read an env var directly" | Say it is blocked; offer the SDK way. |

## Gaps (not settled for SDK 1.0.14)

Say so when an answer depends on one of these; don't fill them in.

- The deployed `SCRIPT_TIMEOUT`, `ALLOWED_PACKAGES` and file-upload settings; only code defaults are known.
- Whether the Runner's network reaches outside SMTP servers and vendor APIs.
- Which token issuer, audience and scope the deployed backend accepts for `PivotlyAPI`.
- The Runner's output-file upload route is missing, so output files are lost; whether it will be fixed.
- Whether approved secrets work in a `test_run` as they do in a `run`.
- How connectors that renew vendor tokens mid-run are meant to work past the 60 s connection token.
- Core's `filters` grammar for `domain_read` / `domain_egress`, its data-access rules and row shapes, and which `operation` / `latency` values a domain accepts.
- How Core picks a tenant without `x-tenant-id` / `x-app-slug` headers.
- Whether the `run` operation refusing `int` and `file_storage_location` params is intended.
- Cursor shapes before the first save; the ingest batch id key and load preconditions; `iam_user_create` matching; extra `variable_save` / `setting_save` keys; the gate's exact answer keys.
