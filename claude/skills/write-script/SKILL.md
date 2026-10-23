---
name: write-script
description: "Write, fix and explain the Python inside a Pivotly script config item with the pivotly SDK 1.0.8 in the Python Runner sandbox: declare_param inputs, get_privileged_secret, get_env_variable, resolve_connection, PivotlyAPI calls, send_email and connectors such as PostgresConnector or HttpConnector. Use it whenever someone wants Python for a Pivotly script, asks why one failed or asks how to do something in a script, even without naming the SDK, e.g. write a script that reads customers and emails a summary, fix my script, Import not allowed: os, Secret not found or API error occurred, param_inputs not available, Type mismatch for region, OAuth2 credentials not configured, Script execution timed out after 30 seconds, how do I query Postgres from a script, why is my output empty. Saving, testing and running the script belong to the manage-script skill."
category: core
---

```skill
category: core
```

# Write Pivotly scripts

This skill teaches the Python that a `script` config item runs: pivotly SDK **1.0.8** (package `pivotly-sdk`) on the Python Runner's raw script lane. `§` numbers cite the internal Python SDK reference (revision 2026-10-08). That document is **not shipped** with this skill and is not needed: everything an author needs is here and in `references/`.

## When to use

- Write a new script, fix one, or change what it does.
- Explain a failure raised inside a script (a gate message, a traceback, an empty output).
- Answer "how do I do X in a script" (read inputs, read a secret, query a database, call the Portal API, send an e-mail, write an output file).

Not this skill: creating, saving, publishing, test-running, running, scheduling or stopping the script item. Those are `config-item_script` operations and belong to the **manage-script** skill and its confirmation policy. This skill hands the finished code over to it.

## Mental model

- **Sandbox.** The Runner parses the code, refuses it at the first gate violation (imports outside a short allow-list, blocked builtins and dunder attributes), then runs it as a separate `python` process with a clean environment, resource limits and a wall-clock limit (default **30 seconds**). No `os`, no `sys`, no `subprocess`, no `urllib`. Read `references/runtime-and-sandbox.md`.
- **Inputs.** The script reads its parameters with `declare_param(name, data_type)`, which reads the run's `param_inputs`. It cannot read environment variables itself. Read `references/inputs.md`.
- **Output.** Whatever the script prints to standard output becomes the run's output, on success and on failure. To fail a run, raise an exception; the traceback becomes the error.
- **Capabilities.** `get_privileged_secret`, `get_env_variable`, `resolve_connection` and `X.from_connection` work only because the Runner scans the code for **literal** calls by those names and mints a matching runner token that lives **60 seconds**. Read `references/secrets-variables-connections.md`.
- **Authentication.** The Runner gives the script no Portal API credentials. To call the Portal API, build `PivotlyAPI(...)` explicitly from a service-account app: client secret from `get_privileged_secret`, client id, token endpoint and API scope from `get_env_variable`. That client's OAuth2 token renews itself and does not depend on the 60-second runner tokens. Read `references/pivotly-api-auth.md`.

## Rules

1. **Flag side effects.** When the code calls a method that writes, deletes, sends or starts work (table below), list those calls, with what they touch, in the confirmation before any save, `test_run` or `run`. `test_run` and `run` execute the code for real.
2. **No credentials in source.** The OAuth client secret, database passwords, API keys and SMTP passwords come from `get_privileged_secret(...)` and are passed on with `.get_raw()` only where a client, driver or header needs them. Never print a `Secret` or its raw value; never hardcode a token, client secret or password, not even as a default or "for testing".
3. **Credentials pattern.** Build `PivotlyAPI(client_id=..., client_secret=..., token_endpoint=..., api_scope=...)` explicitly (§5.4). Never present `get_api()`, the module-level `call()`, `domain_read()`, `data_write()` or `prompt_invoke()` as working in a user script: they always raise `OAuth2 credentials not configured. Set CLIENT_ID and CLIENT_SECRET environment variables.`
4. **Capabilities by their literal names, early.** Call `get_privileged_secret`, `get_env_variable`, `resolve_connection` and `from_connection` by those names, never through an alias, `getattr`, a lambda or a wrapper function, and at the **top** of the script, before any slow work: the runner token expires 60 seconds after it is minted, just before the process starts.
5. **Never get around the sandbox,** even where a trick would work: no reaching a blocked module through another module's attributes, no `getattr` tricks, no aliased capability calls, no reading environment variables. If the user asks for something the sandbox blocks, say it is blocked and offer what the SDK allows (for HTTP, `HttpConnector`; for inputs, `declare_param`; to fail, `raise`).
6. **Only SDK 1.0.8 as documented.** Use only the functions, methods, arguments and classes in this skill. Nothing from a later SDK version, and no method this skill marks as **not working in a user script** (`get_api`, `get_secret`, `egress_record_get`, `report_execution_result`, `report_execution_cancel`, `iam_role_get`, `iam_user_roles_list`, `send_sms`), except to explain why it fails and name the replacement.
7. **`declare_param` and `data_type` must match.** The `data_type` that the payload sends for a parameter must match the type the script passes to `declare_param`. Both sides are lower-cased and stripped; `string` counts as `text`; `int` counts as `integer` on the payload side only. On `run`, the payload's `data_type` must be one of `array`, `object`, `text`, `string`, `integer`, `float`, `number`, `boolean`; `file_storage_location` is accepted only through `test_run`.
8. **Never run anything yourself.** This skill writes code. Every save, `test_run` or `run` goes through the manage-script skill, one confirmation per call.
9. **Never invent.** No SDK name, argument, response key or error text that is not in this skill. Where a response shape is undocumented, have the script print it and read it from a test run before relying on a key.

Rules 1, 2, 5 and 6 are also the user's must-never list for this skill.

### Methods with side effects (rule 1)

| Area | Calls that write, delete, send or start work |
| --- | --- |
| Config items | `config_item_save` (create or update an item), `domain_publish` (makes a domain live) |
| Domain data | `data_write`, `insert`, `update`, `delete`, `upsert`, `core_hard_delete` (⚠️⚠️ permanent purge) |
| Egress and ingest | `save_egress_cursor`, `set_egress_record_status`, `domain_egress(..., update_egress_record_status=True)` (effect not documented: treat as a write), `save_ingest_cursor`, `ingest_batch_create`, `ingest_record_stage`, `ingest_batch_execute` (loads the batch) |
| Files | `file_save`, `data_attachment_save` |
| IAM | `iam_user_create`, `iam_role_create`, `iam_user_roles_assign` |
| Variables and settings | `variable_save`, `setting_save` |
| Runs work elsewhere | `report_execute`, `prompt_invoke` |
| Messaging | `send_email`, `app_event_log`, `apply_gate` (calls your log function), `send_sms` (always fails) |
| Connectors | SQL `execute`, `execute_many`, `execute_script` (each commits); `EmailConnector.send`; Outlook `send_mail`, `mark_read`, `move_email`, `delete_message`, `create_event`; Teams `create_channel`, `send_channel_message`, `send_chat_message`; Salesforce, HubSpot, Google Drive and OneDrive create, update, upload, move, copy, share, trash and delete methods; `HttpConnector.request` with any method other than `GET` |

`PivotlyAPI` retries `POST`, `PUT`, `PATCH` and `DELETE` on 429 and 5xx, and a scheduled run can be re-run in full after a retryable failure, so a write may happen twice. Say so in the confirmation and prefer idempotent writes (`upsert` with a stable `source_record_ref`).

## Workflow

1. **Settle the goal:** the inputs (names and types of the `param_inputs`), the output (what to print, which output files), and the side effects (what it writes, deletes or sends, and where). Ask for missing slugs (secrets, variables, connections, domains) instead of inventing them; examples in this skill are placeholders.
2. **Draft the code from the references only.** Start from the skeleton below and the matching example in `references/examples.md`. Never invent an SDK method or argument.
3. **Self-check against the sandbox** (`references/runtime-and-sandbox.md`, checklist at the end):
   - every import is on the allow-list; no blocked builtin, name or attribute;
   - capability calls are literal and at the top;
   - no `Secret` is printed, formatted or concatenated without `.get_raw()`, and raw values reach only a client, driver or header;
   - the result is printed to standard output (as `json.dumps(...)` when a caller parses it);
   - the work fits the time limit (default 30 seconds);
   - each `declare_param` type matches the payload you will propose.
4. **Show the code**, then the payload it expects (`param_inputs`) and the list of side-effect calls (rule 1).
5. **Save, test or run it through `config-item_script`, under the manage-script skill's confirmation policy.** Hand over the code and the payload; the side-effect list goes into that skill's Review card before the user approves. Payload shapes:
   - `test_run`: `script_content` = the code, `parameters` = `{"param_inputs": [{"name": ..., "data_type": ..., "value": ...}]}`.
   - `run` (published script): `param_inputs` = `[{"name": ..., "data_type": ..., "value": ..., "description": ...}]` (`description` optional).
   - create or update the item: the code goes in `cfg_data.script`.
6. **On failure,** take the job's error text (or empty output), match it in `references/errors.md`, fix the code or the setup it names, show the change, and go back to step 3. Never retry a run without a new confirmation.

## Skeleton

```python
import json
from pivotly import PivotlyAPI, get_privileged_secret, get_env_variable, declare_param, TEXT

# 1. Capabilities first: the runner tokens expire 60 seconds after they are minted.
client_secret = get_privileged_secret("portal-api-client-secret")
client_id = get_env_variable("portal-api-client-id")
token_endpoint = get_env_variable("portal-api-token-endpoint")
api_scope = get_env_variable("portal-api-scope")

# 2. Inputs.
country = declare_param("country", TEXT)

# 3. Work. The client's own OAuth2 token is fetched on the first call and renewed.
api = PivotlyAPI(client_id=client_id, client_secret=client_secret.get_raw(),
                 token_endpoint=token_endpoint, api_scope=api_scope)
try:
    result = api.domain_read("customers", "crm", filters={"country": country}, limit=100)
finally:
    api.close()

# 4. Output: standard output is the run's output.
print(json.dumps({"rows": result["data"]}, default=str))
```

The slugs are examples: use the ones the deployment stores. The service-account app needs an IAM service-account user with the right roles, the secret needs an approved allowed-secret entry for this script, and `api_scope` must name the Portal API's application.

## Reference files

| File | Read it when |
| --- | --- |
| `references/runtime-and-sandbox.md` | Imports, blocked names, environment, time and process limits, output, output files, redaction; the self-check list |
| `references/inputs.md` | Reading parameters with `declare_param`; payload shapes for `run` and `test_run`; type matching and conversion |
| `references/secrets-variables-connections.md` | `get_privileged_secret`, `get_env_variable`, `resolve_connection`, `clear_cache`, `Secret`; runner tokens |
| `references/pivotly-api-auth.md` | Building `PivotlyAPI`; what the backend accepts; behaviour, errors and list parameters every method shares |
| `references/pivotly-api-data.md` | Domain data reads and writes, views, data views, reports, transactions, files and attachments |
| `references/pivotly-api-platform.md` | Config items and domain publish, jobs and workers, variables and settings, prompts, event log |
| `references/pivotly-api-integration.md` | Ingest and egress: cursors, batches, records |
| `references/pivotly-api-iam.md` | Users, roles, claims, role membership |
| `references/messaging.md` | Notification gate, `send_email`, `app_event_log`, `apply_gate` |
| `references/connectors.md` | Database, mail, CRM, drive, Teams, SSM tunnel and HTTP connector classes |
| `references/errors.md` | Matching an error message to its cause and fix; pitfalls |
| `references/examples.md` | Complete scripts that pass the gate |

## Open questions (gaps in the source)

- Some backend routes have no SDK method (listing or reading ingest batches and ingest records, a user's roles). Tell the user the SDK cannot do it; do not hand-build requests to them.
- The notification gate's answer keys are what the SDK reads, not a verified contract.
- The `data` shapes of `domain_read`, `domain_egress`, `data_write`, `ingest_batch_create`, `ingest_batch_execute`, `data_view_execute`, `report_execute`, `report_execution_status`, `prompt_invoke` and the list methods are not documented: print them in a test run before relying on a key.
- The save rules of `variable_save` and `setting_save` (required fields, slug format) are not documented.
- Which domains and systems a service-account user may read or write through core data is decided in the database and not documented.
- No path renews a runner token during a run, so connectors that re-resolve their connection fail after 60 seconds; whether that is intended is open.
- Whether the Runner has the `cryptography` package that `GoogleDriveConnector` needs for service-account keys is not established.
- What `domain_egress(..., update_egress_record_status=True)` changes is not described.
