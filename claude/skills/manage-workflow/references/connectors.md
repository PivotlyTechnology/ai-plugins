How to fill a step for each connector: where to find its connection and its dropdown values, the `config` placements and `${<id>}` outputs that live runs confirmed, which operations are broken, and what each step error means; read it before building or fixing any step, and whenever a run's `result_meta_data.error_message` needs explaining.

# Connectors

Everything here was confirmed by live runs on the dev tenant on 2026-10-26/28 (including a one-variant-per-option configuration matrix), unless it says **catalog only** (read from `get_operation_schema`, never executed). The catalog (`list_connectors`, `get_connector`, `get_operation_schema`) stays the authority for field names; this file says what actually ran. Engine bugs are marked ⚠️ and may since have been fixed: if a run contradicts this file, trust the run.

## Before any step

**Connection.** Every operation except `compose`, `variable`, `logic` and `http` has a required connection field (`semantic_type` `connection`, stored at `config.connection`). Find the slug with `config-item_connection` `list_by_connector` (its rows are in `data.connections[]`):

| Step connector | `connectorName` to look up |
|---|---|
| any `pivotly_*` | `pivotly` (the field's `runtime_schema.connection_type`) |
| `hubspot`, `salesforce`, `email`, `outlook_work` | the connector name **and** `<name>_connector`: connections exist under both |
| `outlook_personal` | `outlook_personal_connector` (none exist under `outlook_personal`) |
| every other connector | the connector name |

`config.connection` takes the slug as a string or `{ "slug": … }`. Pivotly steps without one use `cfg_data.defaults.pivotly_connection_slug`.

⚠️ **Pivotly data steps run as the workflow engine, not as the connection's identity** (verified live: records written through a connection holding a service account's credentials were created by user `workflow-engine-service`). Data access (DAC) is therefore checked for that shared engine account in the step's `system`. On `core` it works; on any other system, writes and reads fail with `upsert requires insert and update access` / `READ_ACCESS_DENIED` unless the engine account holds a role in that system. Granting it one opens that data to every workflow. To act as a specific service account, call a script that signs in as it (`pivotly_script` `run`, a parameterless script, since parameters don't arrive), and say so to the user. Never pick a connection whose name or `userEmail` points at a production system, a customer or a person's own mailbox or drive without the user's explicit say-so; prefer shared or test connections.

**Dropdown values.** Fields with `runtime_schema.dynamic_options` are filled from a Portal list, not from `execute_operation`. Read the values with the matching tool:

| Field | Values from |
|---|---|
| `pd_domain` (`pivotly_data`), `pe_domain` (`pivotly_egress`) | `config-item_domain` `list_published` (`domainInfoList[].domain`) |
| `pd_system`, `pe_system` | `config-item_system` `list` (`slug`) |
| `view_slug` (`pivotly_data_view` `read`) | `config-item_data-view` `list_published` |
| `pp_prompt_slug` (`pivotly_prompt` `invoke`) | `operation_prompt` `list` |
| `rpt_report_slug` (`pivotly_report` `run_report`) | `config-item_report` `list` |
| `ps_script_slug` (`pivotly_script` `run`) | `config-item_script` `list` |
| `wf_workflow_slug` (`pivotly_workflow`) | `config-item_workflow` `list` |

**Placement.** Apply the rule in SKILL.md (Step → Where field values go). In 15 fields the catalog's `source.location` and `runtime_schema.location` disagree (`pivotly_iam` paging and role fields, `pivotly_script` `run`, `pivotly_transactions` ids). The endpoint template that decides between them is not exposed by the catalog, so use the rows below; for a conflicted field not listed, try the `source.location` placement first.

**Test a connection first.** For a new integration, one cheap read (`test_connection`, `list_folders`, `search_sites`, `list_currencies`) inside the first run tells you whether the connection works before the real steps.

## Generic connectors

| Operation | `config` that ran | `${<id>}` |
|---|---|---|
| `compose` `compose` | `expression` (**always text**: a raw JSON list or object here crashes the whole run with `'list' object has no attribute 'find'`) | the value; `${…}` objects and lists keep their type, but text that looks like JSON or a number (`{"a": 1}`, `42`) stays **text** |
| `variable` `initialize` | `variables { name: value }` (objects and lists allowed) | `{ name: value }`; also `${var.name}`, nested `${var.cfg['a']}` |
| `variable` `set` / `append_to_array` / `append_to_string` | `field`, `value` (expressions allowed; lists and objects keep their type) | `{ field: newValue }` |
| `variable` `increment` / `decrement` | `field` | `{ field: newValue }`. ⚠️ On a text variable it **silently replaces the text with 1** |
| `logic` `condition` / `do_while` | `condition` or `expression` (`do_while` + `maxIterations`) | `{ result, branchStatus, expression }` / `{ results[] }`. False: `false` (also as plain text), `0`, `""`, `None`, an unknown name. `do_while` stops at `maxIterations` and still ends `success` |
| `logic` `foreach` | `items`: a step output, a literal list (`["a", "b"]`) or a `${…}` list; `maxIterations` | `{ results[] }`. ⚠️ Stops at `maxIterations` **without a warning** (the summary reports the truncated count). A step output that is an empty list gives 0 iterations, but **a `${…}` expression that evaluates to an empty list fails** (`resolved to NoneType None`). An object fails with a clear message. Nested loops work; `${item}` / `${index}` are the inner loop's |
| `logic` `switch` | ⚠️ never routes (SKILL.md, Step); use nested `condition` steps | — |
| `http` `request` | `url` (`${…}` allowed), `method` (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `HEAD` verified), `headers {}`, `query {}` (flat, `${…}` allowed) or `query.request_query {}`, `body` (object or string; nested `${…}` resolved, types kept) | the response body itself (non-JSON responses as raw text; `HEAD` gives nothing). Option caveats below |
| `http` `response` | `statusCode`, `contentType`, `headers`, `body` | ⚠️ `body` is sent with `${…}` unresolved. The catalog no longer has the duplicate `webhook_response` operation (removed in November 2026): author `response` only, and offer to switch a step that still names `webhook_response` |
| `email` `send` | `connection`, `to [{ "email": … }]`, `subject`, `text` / `html` (expressions allowed, e.g. `"text": "${body}"`); SMTP comes from the connection, `smtpConfig.*` not needed | — (reached the server with a real Microsoft 365 connection; see the SMTP AUTH row in Step error messages) |

**`http` `request` options, as the engine actually treats them** (config matrix, 2026-10-28):

| Option | Behavior | Advice |
|---|---|---|
| `headers` | Text values work. A number, or a `${…}` that results in a number, fails the **whole request** (`request failed (InvalidHeader)`) | Wrap expressions in `str(…)`; quote numbers |
| `contentType` | ⚠️ Ignored: bodies are always sent as `application/json` (form and plain-text bodies arrive as JSON) | Only JSON APIs are reliable |
| `timeout` | ⚠️ Never applied (1, 1000 and 2000 all waited out a 3-second response) | Don't promise a timeout |
| `retries` | ⚠️ No retry seen on an HTTP 500 | Don't rely on it |
| Extra options on `GET` | ⚠️ `contentType`, `timeout`, `retries` and a `body` are **sent to the target as query parameters** (on `DELETE`, as the body) | On `GET` / `DELETE`, set only `url`, `method`, `headers`, `query` |
| HTTP 4xx / 5xx | The step **fails** with `http.request returned HTTP <status>`; the response body is not available | Gate the next steps on `Succeeded`, or set `onError: "stop"` |

## Pivotly connectors

| Operation | `config` that ran | `${<id>}` |
|---|---|---|
| `pivotly_data` `read` | `domain`, `system`, `filters {}` (equality; numbers as number or text; `${…}` allowed), `limit` (above the documented 10,000 is accepted), `offset`, `sort_col` + `sort_dir` (`asc` / `desc`), `select_cols` (a list or a `${…}` list; system columns are always added). ⚠️ `record_status` is **ignored** (`all`, `deleted` and any other value return the same rows) | array of rows (`id`, attributes, `version`, `last_tx_id`, `created_by`, …); no match gives `[]` |
| `pivotly_data` `insert` | `domain`, `system`, `data {}`, `source_record_ref` | the record with `core_record_id`; a duplicate on a unique attribute fails with `HTTP 409 Record already exists for the unique value` |
| `pivotly_data` `upsert` / `update` / `delete` / `hard_delete` | as insert; **one of** `core_record_id` or `source_record_ref` (requiredGroups); `update` takes only the changed attributes in `data`. ⚠️ On system `core`, `upsert` by `source_record_ref` **never matches**: every run inserts a new copy (verified sync and async). Source references are kept per external system, so ingest with a non-core system slug | the record (`delete`: `is_deleted: true`). `latency`: `asynchronous` and `batch` are queued (output `{}`; the record appears a few seconds later, so read it back in a later run, not the next step); `synchronous`, `realtime`, `near-real-time`, unknown values and no value run immediately. The catalog lists no allowed values |
| `pivotly_data` `save_attachment` | `domain`, `core_record_id`, `filename`, `content_base64`, `content_type` (no `system`) | `{ fileId, coreRecordId, message }` |
| `pivotly_data` `egress`, `pivotly_egress` `get_domain_egress_data` | `domain`, `system`, `limit` | refused for system `core` ("reserved for the Pivotly Portal … Pick a non-core system"); catalog only otherwise |
| `pivotly_data_view` `read` | `path.view_slug`; `body` flat `{ p_x: … }` or `{ parameters: { … } }` | array of rows |
| `pivotly_files` `write_file` | `folder_path`, `filename`, `content_base64`, `content_type` | `{ file_id, folder_id, folder_path, logical_name, size, mime_type, storage_location }` |
| `pivotly_files` `read_file` | `file_id` (from `${<write>.file_id}`) | `{ file_id, logical_name, mime_type, size, content_base64 }` |
| `pivotly_prompt` `invoke` | `promptSlug`, `variables {}`, `waitForCompletion`, `maxWaitMs`; `fileVariables [{ name, content, fileName, mimeType }]` (catalog only) | `{ jobId, status, output, validation }` |
| `pivotly_script` `run` | `path.ps_script_slug`; `body [{ name, value, data_type }]` | `{ job_id, status, result, result_data: { output } }`; ⚠️ the parameters don't reach `declare_param` |
| `pivotly_workflow` `run_workflow` | `workflowSlug`, `input {}`, `waitForCompletion`, `timeoutMs` | `{ execution_id, status, result, message }` |
| `pivotly_workflow` `get_run_status` | `workflowSlug`, `executionId` | the run record with `snapshot` |
| `pivotly_iam` `list_iam_roles` / `list_iam_claims` / `list_iam_users` | connection only. ⚠️ **Paging is ignored**: `query.iam_page` / `query.iam_page_size`, `page` / `pageSize` (0- or 1-based) and `query.page` all return the same first 25 rows, so nothing past row 25 is reachable | arrays (first 25 only); ⚠️ users include app secret metadata (key ids, hints): don't echo it |
| `pivotly_workers` `list_workers`, `pivotly_variables` `list_variables` | `page`, `pageSize` | arrays (secret variables show `value: null`) |
| `pivotly_jobs` `get_job_by_item_id` | `itemId`, `page`, `pageSize` | array |
| `pivotly_jobs` `get_job_by_id` | `jobId` | ⚠️ a script run's `job_id` returned `Job not found`; a non-UUID returns HTTP 500 with a raw SQL query in the message |
| `pivotly_transactions` `list_archived_transactions` | `page`, `pageSize` | array of transactions (`id`, `domain`, `system`, `result`, …) |
| `pivotly_transactions` `get_transaction_by_id` / `get_archived_transaction_by_id` | ⚠️ **unusable**: `path.tx_transaction_id`, `path.id` and `id` all fail with `endpoint_template placeholder(s) not supplied by any path field: id`. Read the row from `list_archived_transactions` instead | — |
| `pivotly_ingest` `create_ingest_batch` | ⚠️ **unusable**: `ingest_type` must be `file` or `job` (the catalog hint `api` is refused), then every call fails with `null value in column "ingest_path" …`, a value no catalog field supplies. `stage_ingest_record` and `execute_ingest_batch` can't be reached. Use `pivotly_data` `upsert` in a `foreach` instead | — |
| `pivotly_report` `run_report`, `pivotly_knowledge`, `pivotly_iam` writes, `pivotly_workflow` `retry_run` | catalog only | — |

## Databases

`postgres`, `mysql`, `sqlserver`, `oracle`: operations `test_connection`, `list_tables` (`schema`), `query` (`query`, `parameters`).

- `test_connection` **succeeds as a step even when it can't connect**: read `${<id>.connected}` (`true` / `false`). On dev the MySQL, SQL Server and Oracle test connections returned `false` (MySQL points at `localhost`); Postgres returned `true`.
- **The database must be reachable from the cloud engine**, never `localhost` or a Docker-internal name. A database on a developer machine needs a public TCP tunnel; verified with a Postgres 16 container behind one. The Portal's own connection test may time out (`connect ETIMEDOUT`) even when the engine connects fine: confirm with a `test_connection` step instead.
- `list_tables` → `{ tables: [...] }`. `query` → an array of row objects.
- **Postgres `parameters`** (the only database run with parameters): an **object** with `%(name)s` placeholders (`"query": "select %(n)s::int + 1", "parameters": { "n": "41" }`) or a **list** with `%s` (`"parameters": ["41"]`). The catalog's `[{ name, value }]` rows, `:name` and `$1` all fail. Use parameters, not `${…}` inside the SQL, for any value that comes from data or users (`${…}` is pasted into the SQL text as is).
- `syteline` `price_line`: catalog only (the only connection on dev belongs to a customer).

## SaaS connectors

OAuth-based (`sharepoint`, `teams`, `onedrive`, `outlook_work`, `outlook_personal`, `google_drive`, `hubspot`, `salesforce`, `procore`) and key-based (`cosential`). Microsoft Graph results arrive as `{ value: [...] }`; reference items as `${<id>.value[0].id}`.

| Operation | `config` that ran | Notes |
|---|---|---|
| `sharepoint` `search_sites` | `query.search` | `{ value: [{ id, name, webUrl, … }] }` |
| `sharepoint` `list_libraries` | `path.site_id` (e.g. `${sp_search.value[0].id}`) | `{ value: [{ id, name, … }] }` |
| `outlook_work` `list_folders` | connection only | `{ value: [{ id, displayName, wellKnownName, … }] }` |
| `cosential` `list_currencies` | connection only | `{ CorporateCurrency, IsMultiCurrencyEnabled }` |
| `teams` `list_teams`, `onedrive` `list_files` | `query.$top` / connection only | dev `devuser@` connections failed: `AADSTS50173: The provided grant has expired …` |
| `hubspot` `get_owners` | connection only | dev `devuser@` connection: `This app hasn't been granted all required scopes …` |
| `salesforce`, `procore`, `google_drive`, `outlook_personal`, the remaining operations | catalog only | |
| `excel_business`, `google_sheets`, `jira`, `slack`, `workday`, `zoho_crm` | catalog only (added to the catalog after 2026-10-27) | Read their fields with `get_connector` / `get_operation_schema` and run one cheap read first |

Keep SaaS reads to what the user asked for; mail, files and CRM records are other people's data.

## Step error messages

| `error_message` (start) | Cause | Fix |
|---|---|---|
| `connection resolve failed with HTTP 404 … Connection '<slug>' not found` | Slug doesn't exist | Look it up with `list_by_connector` |
| `the resolved connection has no 'host' field, which POSTGRES needs` | Connection of another connector type | Use a connection of this connector |
| `connection resolve failed with HTTP 500 … AADSTS50173` / `OAuth token refresh failed` | The OAuth grant was revoked or expired | The connection's owner reconnects it in the Portal; not fixable in the workflow |
| `This app hasn't been granted all required scopes` | The OAuth app lacks a scope for this call | Reconnect with the scope, or use another operation |
| `endpoint_template placeholder(s) not supplied by any path field: <x>` | A path field is missing, misplaced or its `${…}` resolved to null | Put it at `config.path.<field_slug>`; check the reference resolves. For `pivotly_transactions` ids, see above |
| `<connector>.<operation> returned HTTP 4xx/5xx` + text | The Portal or service refused the call | Read the text: `READ_ACCESS_DENIED` / `upsert requires insert and update access` = no grant on that `system`; `File already exist in storage location folder` = reused filename; `Invalid option: expected one of …` = wrong enum value |
| `foreach 'items' must resolve to a list: '<expr>' resolved to NoneType None` | The reference doesn't point at a list | Reference the output itself (`${fetch}`), not `.data` / `.body` |
| `'<name>' is not defined for expression …` | A bare id for an object output, or a typo | `steps['<id>']`, or `var.<name>` |
| `can only concatenate str (not "int") to str` / `invalid syntax` | Python evaluation | `str(…)`; Python `x if c else y` |
| `Function '<name>' not defined, for expression …` | The expression engine allows only some functions (`len`, `str` work; `sum` doesn't) | Compute it in the source query (`select sum(qty) …`) or a script |
| `InsufficientPrivilege: permission denied for table …` | The connection's database user lacks the grant | Use a connection whose user has it; don't widen grants for a test |
| `loop body failed in N step(s): <ids>` | A step inside the loop failed | Look inside `iterations[].steps` |
| `gaierror: [Errno -5] No address associated with hostname` | The connection's host doesn't resolve | Fix the connection |
| `SMTPAuthenticationError: (535, … 5.7.139 … SmtpClientAuthentication is disabled for the Tenant` | Microsoft 365 has SMTP AUTH off (the pivotly.com tenant does) | A tenant admin enables SMTP AUTH for the mailbox, or send with `outlook_work` `send_email` through an Outlook (Work) OAuth connection |
| `AADSTS7000119: Client application 'Pivotly - Outlook Work Connector' … is not allowed to be used by tenant …` (on the sign-in page when creating an Outlook (Work) connection, not in a run) | That Microsoft tenant doesn't allow the connector's app; seen for pivotly.com accounts | A tenant admin allows the app, or connect an account from a tenant that allows it. Not fixable in the workflow |
