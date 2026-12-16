---
name: write-script
description: Write, fix and explain the Python inside a Pivotly script config item, with the pivotly SDK 1.0.133 in the Python Runner sandbox - declare_param inputs, get_privileged_secret, get_env_variable, resolve_connection, the ready api client, core data, files, send_email and connectors such as PostgresConnector or HttpConnector. Use it whenever someone wants Python for a saved Pivotly script, asks why a script run failed, or asks how to do something in a script, even without naming the SDK, e.g. write a script that reads customers and emails a summary, fix my script, Import not allowed - os, Secret not found or API error occurred, param_inputs not available, Type mismatch for region, OAuth2 credentials not configured, Script execution timed out, how do I query Postgres from a script, save a CSV from my script. Saving, test-running and running the script belong to the manage-script skill. Python inside a workflow step (a Code Script step) belongs to the build-workflow skill.
category: core
---

```skill
category: core
```

# Write Pivotly scripts

Writes, fixes and explains the Python of a Pivotly **script** config item (the code in its `cfg_data.script`), for SDK 1.0.133 as the Python Runner runs it. `§` numbers cite the internal Python SDK reference (revision 2026-12-16-r3). That doc is not shipped with this skill; the skill and its `references/` stand on their own.

## When to use

- Draft a new script from a goal ("pull open orders from our vendor API into Pivotly every hour").
- Fix a script, or explain a failed run from its `error` text or traceback.
- Answer "how do I do X in a script" (read a secret, query a database, send an e-mail, save a file).
- List the side effects of code someone pasted, for `manage-script`'s confirmation.

Not this skill:

- Saving, publishing, test-running, running and scheduling the script, and reading its jobs: `manage-script` (tool `config-item_script`).
- Python in a workflow step (a Code Script step): a different sandbox with `inputs` and `result` and none of this SDK. Say so in one line and hand over to `build-workflow`. If it's unclear which one the user wants, ask: a saved script can be reused and run on its own; a Code Script step is one stage of one workflow.
- Users, roles and claims: the Portal or `admin-roles-permissions` (IAM isn't available to scripts).

## Mental model

- **Sandbox.** A script is plain top-level Python 3.12, no `run(ctx)`. Before it starts, a gate checks the source: imports (no `os`, `sys`, `subprocess`, `urllib`, `smtplib`, ...), blocked builtins (`exec`, `eval`, ...), dunder escape attributes, and identity rules for `PivotlyAPI(...)` and `headers=`. A gate failure stops the run with the gate's message. The default time limit is 30 seconds; memory is 1 GiB. Success means exit code 0, and the job's `output` is stdout; stderr is dropped on success. Files written to the working directory never reach Pivotly: build a file in memory with `io` and save it with `file_save`. Details: `references/runtime-and-sandbox.md`.
- **Inputs.** Values that change per run come from `declare_param(name, TYPE)`, fed by the `param_inputs` the caller sends. `references/inputs.md`.
- **Capabilities.** Secrets (`get_privileged_secret`), environment variables (`get_env_variable`) and connections (`resolve_connection`, `X.from_connection`) need a token the Runner mints only when it finds those **literal** call names in the source. Each token is valid for **60 seconds** from just before the process starts (5 seconds of clock skew allowed), and only while the job is running. `references/secrets-variables-connections.md`.
- **Authentication.** Every Pivotly API call acts as the **run identity**: the script's Run As account, or whoever started the run. Use the ready client `api` (no import needed) or `PivotlyAPI()` / `PivotlyAPI(timeout=...)`. A 403 means a permission to grant, not code to change. `references/pivotly-api-auth.md`.
- **Outside systems.** Use a connector (`from connectors import XConnector`), built with `XConnector.from_connection('<slug>')` or with secrets. Rules: `references/connectors.md`. Methods and arguments of each class: `references/connectors-catalog.md`.

## Rules

1. **Flag side effects.** When the code calls a method that writes, deletes, sends or starts something, list each such call in the hand-over, so it appears in the confirmation before any save, `test_run` or `run`. Never send mail or change data without that confirmation. Every other method that a reference file marks as writing counts too. (User rule.) Some names sound like a read, and some calls answer success although work was skipped or refused, so the code must check the last column.

   | Call | What it changes | Check after a success |
   |---|---|---|
   | `config_item_save` | creates or changes a config item; an update also overwrites `name` and `enabled` | |
   | `domain_publish` | the domain's live structure | `data['response']['result']` |
   | `data_write`, `insert`, `update`, `delete`, `upsert`, `core_hard_delete` | records of the domain; a delete also removes the record's attachments, and files no other record uses (`core_hard_delete`: for good) | `meta['skipped']`, and `message` for values left out; for a `latency` other than `synchronous`, the transaction |
   | `domain_egress` | stores an egress batch and its records, and moves the system's cursor (not with `sync_mode='full'`); not a plain read | `meta['hard_cap_reached']`; deletions are missing unless asked for |
   | `save_ingest_cursor`, `save_egress_cursor` | the stored cursor | |
   | `ingest_batch_create`, `ingest_record_stage` | the batch and its staged records | |
   | `ingest_batch_execute` | records of the domain, and attachments of those it deletes (mode `replace` deletes every record not in the batch) | the batch's counts |
   | `set_egress_record_status` | the egress record and its link to the system | `message` |
   | `file_save`, `data_attachment_save` | stored files, folders and attachments | |
   | `prompt_invoke` | starts a paid AI run and its job | `status` (can be `processing`) and `validation` |
   | `report_execute` | starts a report job; file outputs are stored | `warnings`; with `wait=False`, the execution's status |
   | `variable_save`, `setting_save` | a variable or secret, or a setting | |
   | `send_email`, `app_event_log` | sends an e-mail (list it with its recipients); writes a log row | `gate`; `app_event_log` hides its failures |

   List these too:
   - a `call` (or the shortcuts `data_write`, `prompt_invoke`) that changes something;
   - `apply_gate` and `send_sms` (`send_sms` always fails), and connector sends such as `post_message`, with the channel or the recipients;
   - every connector method that creates, updates, deletes, uploads, shares or executes on the outside system, SQL that changes data, and any write switch (`allow_writes=True`) the code turns on;
   - the `iam_*` create and assign methods (`iam_user_create`, `iam_role_create`, `iam_user_roles_assign`); they fail with 401 in a run, so recommend removing them.
2. **No credentials in source.** A script never handles logins, client ids or bearer tokens. Never pass login arguments to `PivotlyAPI` (a run refuses them, §5.1). Never hardcode a token, secret or password; read it with `get_privileged_secret` and pass `.get_raw()` only where it is sent. Never print a `Secret`, a raw credential, a `resolve_connection` result, an access token or the client's headers. Set up `logging` only after the secrets are fetched, because an earlier handler writes them in clear text. Keep settings such as host names and scopes in `env` variables, never secrets. One exception: a vendor URL that gets an `Authorization` header stays a literal or a module constant, because the gate reads it. (User rule.)
3. **Credentials pattern.** Call the Pivotly API through the ready `api` client, or `PivotlyAPI()` / `PivotlyAPI(timeout=...)` (§5.6). `get_api()` and the module-level shortcuts (`call`, `domain_read`, `data_write`, `prompt_invoke`) also work in a run as the same identity (§5.3–§5.4), but this skill prefers `api` and `PivotlyAPI()`; use `call` only for a route no method covers. When the run identity token is missing (the job id isn't a UUID, or minting failed), `get_api()`, the shortcuts and `resolve_connection` without a connection token raise `RuntimeError: OAuth2 credentials not configured. Set CLIENT_ID and CLIENT_SECRET environment variables.` The fix is to run the script through `config-item_script`, never to add credentials.
4. **Capabilities by literal name, early.** Call `get_privileged_secret`, `get_env_variable`, `resolve_connection` and `from_connection` by those literal names, never through an alias, `getattr`, a wrapper or a variable, and at the top of the script, before any slow work, because each token lasts 60 seconds. Keep a variable's value (it isn't cached).
5. **Never get around the sandbox,** even where it would work: no reaching blocked modules through another module's attributes, no `getattr` tricks, no aliased capability calls, no computed `headers=` aimed at Pivotly, no importing drivers or rejected packages directly (import the connector), no private address through a `SafeHttpClient` class such as `HttpConnector`. If the user asks for something the sandbox blocks (a shell command, environment variables, raw sockets, local files kept after the run), say it's blocked and offer what the SDK allows. (User rule.)
6. **Only SDK 1.0.133.** Use only the functions, methods, arguments and connector classes in the references, spelled exactly. Nothing from a later version (`PostHogConnector`, `CircleCIConnector` don't exist here). Never invent a method, argument, slug or vendor host; ask. If a method is marked as never working (`get_secret`, the IAM methods, `report_execution_result`, `report_execution_cancel`, `egress_record_get`, `transactions_list`, `send_sms`), use the replacement given. **Never guess a response key the references do not state.** Have the script print the raw response (`json.dumps(result, default=str)`) in a test run first, and read keys with `.get(...)` until the shape is confirmed; for an answer that holds credentials, print only the key names. The list of undocumented shapes is in `references/pivotly-api-auth.md`. (User rule.)
7. **`declare_param` and `data_type`.** The `data_type` the payload sends for a parameter must match the type the script passes to `declare_param`. `string` equals `text`; every other pair must be identical (`float` is not `number`). **Always send `integer`, never `int`, and write the type in lower case:** `test_run` accepts `int`, then `run`, schedules and workflow steps refuse it with 400. `run`, schedules and workflow steps refuse `file_storage_location` too. Always hand over the exact `param_inputs` with the code.
8. **Don't work around permission or gate decisions.** A 403, a refused secret (`Secret is not allowed to be used`), a notification-gate block or a connection's write switch is the environment's decision. Explain who can change it; never route around it. No connector asks the notification gate, so **run `apply_gate` before sending through Outlook, Teams or another channel**, and send what it returns. Send without the gate only when the user explicitly asks for that and understands what it skips.
9. **Safe to run twice.** The SDK sends a call again after a timeout, a lost connection, a 429 or a 5xx, writes included, and a schedule with retries runs the whole script again. Prefer `upsert` with a stable `source_record_ref` (on a domain with `xref_enabled` and a system other than `core`, or with a unique attribute in the data), check before you create, and put the date in file names. A connector's POST can also be sent twice: prefer a method such as Salesforce `upsert_by_external_id`.
10. **Admin setup is not the script's job.** When the code needs a secret approved for the script, an `env` variable, a connection, an approved package or a permission, say so to the user. Never try to create it from the script.
11. **Never edit the script yourself.** This skill writes code; `manage-script` saves it, byte for byte, after its own confirmation.

## Workflow

1. **Settle the goal.** Inputs (which `param_inputs`, their types, and which are optional), outputs (what the run prints as JSON, which files it saves and where), side effects (what it writes, deletes or sends, where and to whom), and the identifiers it needs (domain and system slugs, connection, secret and variable slugs, vendor host). Ask for any you don't have; never guess a slug.
2. **Draft from the references only.** Open the reference for each area the script touches (table below), and start from the closest pattern in `references/examples.md`. Never invent an SDK method or argument.
3. **Self-check against the sandbox:**
   - every import is allowed (`references/runtime-and-sandbox.md`); connectors come from `connectors`, never their drivers; no blocked builtin, `__builtins__`, dunder escape attribute or protected `getattr`;
   - `PivotlyAPI` only as `api`, `PivotlyAPI()` or `PivotlyAPI(timeout=...)`; no variable named `api`;
   - capability calls literal and at the top; secrets passed as `.get_raw()` and never printed; `logging` set up after them;
   - each `declare_param` type matches the `data_type` in the `param_inputs` you will propose (rule 7);
   - files saved with `file_save`, not left on disk;
   - vendor URLs that carry `Authorization` are literals or module constants, with headers as a literal dict;
   - every read pages to the end, or prints that there is more, connector lists included (paging tables in `references/connectors.md`, arguments in `references/connectors-catalog.md`); list fields are camelCase (`createdAt`);
   - every write checks what rule 1 says to check, and a cursor is saved only after the counts match;
   - the script is safe to run twice (rule 9);
   - slow calls (prompts, reports with `wait`, ingest loads, egress) get the `timeout` in `references/pivotly-api-auth.md`; other work fits the 30-second limit, vendor timeouts stay at 20 seconds or less, and every loop that waits ends before the limit;
   - connectors closed in `finally`; `response.ok` checked after each `HttpConnector` call;
   - one `print(json.dumps(...))` summary at the end, with `default=str` where a value can be a date or a decimal; the script ends on purpose with `raise SystemExit('<reason>')` (any other exception works too, and adds its traceback);
   - the pitfalls checklist at the end of `references/errors.md`.
4. **Show the code**, then hand over three things: the finished code, the `param_inputs` payload it expects (the shape for `run`, and the one for `test_run` when testing; `references/inputs.md`), and the side-effect list ("When it runs, this script will …", or "none"). Add any admin setup it needs: permissions, approved secrets, variables, connections, allowed packages.
5. **Save, test or run it** through `config-item_script` (`create` or `update` to save, `test_run` for the draft, `run` for the published script), under the `manage-script` skill's confirmation policy. This skill never calls the tool itself, and a script never runs without that confirmation.
6. **On failure,** match the job's `error` (or the traceback's last line) in `references/errors.md`, explain the cause in a sentence or two, fix the code, and go back to step 3. If the message matches nothing, quote it and say so; don't guess. If the cause is a permission, an approval or an environment setting, say what must change and who changes it.

## Explaining an existing script or error

- Explain what the code does in plain words, then its inputs, outputs and side effects (rule 1 list).
- For an error, name the cause from `references/errors.md`, say whether it's the code, the payload, a permission or the environment, and give the smallest fix.
- If the code breaks a rule above (hardcoded credential, aliased capability call, sandbox trick), point it out and fix it, even when it wasn't asked.

## Phrasing

| The user says | Do |
|---|---|
| "I need Python for …", "write a script that …" (a saved script) | workflow from step 1 |
| "fix my script", pasted code | self-check first (step 3), then fix it; show what changed and why |
| a pasted traceback or job `error`, "why did my run fail" | workflow step 6 |
| "use os / subprocess / read an env var directly" | say it's blocked; offer the SDK way (rule 5) |
| "how do I … in a script" | answer from the references, with a short gate-clean sample |
| "what does this script change?" | the rule 1 list for that code |
| "add a Python step to my workflow", "run this Python between two workflow steps", "chain Python steps in a workflow" | one line: that's a Code Script step; hand over to `build-workflow` |
| "save / publish / run / schedule it" | hand over to `manage-script` with the code, `param_inputs` and side-effect list |
| "create a user / role from a script" | IAM isn't available to scripts (`references/pivotly-api-iam.md`); offer the Portal or `admin-roles-permissions` |

## References

| File | Read it for |
|---|---|
| `references/runtime-and-sandbox.md` | how a run starts, environment, import and builtin gate, identity rules for `PivotlyAPI(...)` and `headers=`, importing other scripts, time and process limits, retries, output, why output files are lost, redaction, installed packages |
| `references/inputs.md` | `declare_param`, the nine types and conversions, every input error, what each kind of start sends and accepts as `param_inputs` |
| `references/secrets-variables-connections.md` | capability tokens and timing, `get_privileged_secret`, `get_env_variable`, `resolve_connection`, `Secret`, redaction helpers, what an admin must set up |
| `references/pivotly-api-auth.md` | the run identity, `api`, `PivotlyAPI()`, `get_api()`, `call()` and shortcuts, retries, timeouts for slow calls, what each call returns, the shapes that aren't documented, list paging, sorting and filtering, the common error format |
| `references/pivotly-api-data.md` | core data reads and writes, how Core matches and skips records, `domain_egress`, data views and database views, files, downloads and record attachments |
| `references/pivotly-api-platform.md` | config items and `domain_publish`, transactions, jobs and workers, prompts, reports, variables and settings, why `get_secret` fails |
| `references/pivotly-api-integration.md` | ingest and egress cursors, ingest batches and staged records, egress batches, records and status |
| `references/pivotly-api-iam.md` | users, roles and claims: not available in a run, and what to do instead |
| `references/messaging.md` | `send_email`, the notification gate, `apply_gate`, `notification_gate_evaluate`, `send_sms`, `app_event_log` |
| `references/connectors.md` | importing, building and closing connectors, write switches, repeated POSTs, which lists need paging, SQL placeholders and commits, the SSM tunnel |
| `references/connectors-catalog.md` | how to build each of the 89 classes, its connection keys where they are known, and every method with its arguments. Don't read it from top to bottom: search for the heading of the class (`` #### `SlackConnector` ``) and read that entry |
| `references/errors.md` | every error by stage with cause and fix, reading the status of a failed call, connector error codes, the pitfalls checklist |
| `references/examples.md` | complete gate-clean scripts, an incremental load and an Excel file included, with their `param_inputs` and side-effect lists |

## Open questions (gaps)

The reference leaves these open. Say so when an answer depends on one of these; don't present a guess as fact:

- whether every environment runs the Runner image the package list comes from;
- whether the script's process can reach hosts outside Pivotly (SMTP servers, vendor APIs);
- whether the heavier libraries (`pandas`, the Snowflake and Oracle drivers) fit in the 1 GiB memory limit;
- the per-environment values of `SCRIPT_TIMEOUT`, `FILE_UPLOAD_ENABLED`, the upload limits and the allowed packages, and whether the Runner's API URL is set everywhere. The Runner's CI setup uses 300 seconds, uploads on and a longer package list, but nothing shows that an environment runs with these;
- how `run`, a workflow step or a schedule can pass a `file_storage_location` parameter;
- whether a proxy ends a long request sooner than the `timeout` you pass, which would make the SDK send it again;
- whether scripts are meant to use `transactions_list`, which needs a tenant they can't send;
- which credential keys each connection type returns, and so which connection fits each connector's `from_connection` (`references/connectors-catalog.md` lists the keys that 19 classes read);
- whether output files will ever reach Pivotly: the Runner sends them to a route that doesn't exist;
- how an admin approves a package whose import name differs from its install name.
