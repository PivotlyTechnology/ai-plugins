The rules that apply to every workflow step connector: finding a step's connection, dropdown values, where field values go, testing a connection, and what a generic step error means. Each connector's own details are on its card (`connectors/index.md`). Read this when fixing a failed step, and whenever a run's `result_meta_data.error_message` needs explaining.

# Connectors

**Each connector's details are on its card.** Find the connector in `connectors/index.md` and open its card (at most 5 cards for one build). A connector without a card is **catalog only**: read it with `get_connector` / `get_operation_schema`, say it's unverified, and offer one cheap read as a step test first.

Live runs on the dev tenant on 2026-10-26/28 confirmed everything here; rows dated 2026-11-17 were rechecked then. The catalog (`list_connectors`, `get_connector`, `get_operation_schema`) stays the authority for field names. This file and the cards say what actually ran. Engine bugs are marked ⚠️ and may since have been fixed: if a run contradicts this file, trust the run.

## Before any step

**Connection.** Every operation except `compose`, `variable`, `logic`, `http` and `code_script` has a required connection field (`semantic_type` `connection`, stored at `config.connection`). A Code Script step has none and signs in to nothing (2026-11-26). Find the slug with `config-item_connection` `list_by_connector` (its rows are in `data.connections[]`):

| Step connector | `connectorName` to look up |
|---|---|
| any `pivotly_*` | `pivotly` (the field's `runtime_schema.connection_type`) |
| `hubspot`, `salesforce`, `email`, `outlook_work` | the connector name **and** `<name>_connector`: connections exist under both |
| `outlook_personal` | `outlook_personal_connector` (none exist under `outlook_personal`) |
| every other connector | the connector name |

`config.connection` takes the slug as a string or `{ "slug": … }`. The Portal copies `cfg_data.defaults.pivotly_connection_slug` into each Pivotly step that has none; whether the engine falls back to it at run time isn't known, so give every Pivotly step its connection.

⚠️ **Pivotly data steps write as the run's identity, not as the connection's identity**: the workflow's Run As account, else whoever started the run, with rule sets applied.
- Data access (DAC) is checked for that identity in the step's `system`.
- Writes and reads fail with `upsert requires insert and update access` / `READ_ACCESS_DENIED` when that identity has no access to the domain in that system (`access-troubleshooting.md`, A).
- To act as a specific service account, make it the workflow's Run As account (a Portal delegation first), or call a script that signs in as it (`pivotly_script` `run`, preferably a parameterless script: parameters are unverified, and the platform's spec says `param_inputs`), and say so to the user.
- Never pick a connection whose name or `userEmail` points at a production system, a customer, or a person's own mailbox or drive without the user's explicit say-so. Prefer shared or test connections.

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

**Placement.** The cards list no operations or fields: a step's fields are read live with `get_operation_schema` (which are required, each field's `source.location` and `runtime_schema.location`), and build-workflow places each `config` key by the storage rule (§6.4.1). When fixing a failed step, check its keys against the rule:
- A field's location is `source.location`, else `runtime_schema.location`.
- `path` or `query` always nest: `config.path.<field_slug>`, `config.query.<field_slug>`.
- Another location nests when several of the operation's fields share it (`config.<location>.<field_slug>`); used by one field it is `config.<location>` (a lone `body` field → `config.body`). No location → `config.<field_slug>`.
- A card names a key where a dated run settled it differently (a database step's SQL goes in `config.query`).
- In 15 fields the catalog's `source.location` and `runtime_schema.location` disagree (`pivotly_iam` paging and role fields, `pivotly_script` `run`, `pivotly_transactions` ids). The cards and the section below give what ran.
- For a conflicted field not listed, try the `source.location` placement first.

**Test a connection first.** For a new integration, one cheap read inside the first run tells you whether the connection works before the real steps: `test_connection`, `list_folders`, `search_sites` or `list_currencies`.

Keep SaaS reads to what the user asked for: mail, files and CRM records are other people's data.

## Step error messages

These are the generic ones. Each card lists its connector's own errors.

| `error_message` (start) | Cause | Fix |
|---|---|---|
| `connection resolve failed with HTTP 404 … Connection '<slug>' not found` | Slug doesn't exist | Look it up with `list_by_connector` |
| `the resolved connection has no 'host' field, which POSTGRES needs` | Connection of another connector type | Use a connection of this connector |
| `connection resolve failed with HTTP 500 … AADSTS50173` / `OAuth token refresh failed` | The OAuth grant was revoked or expired | The connection's owner reconnects it in the Portal; not fixable in the workflow |
| `This app hasn't been granted all required scopes` | The OAuth app lacks a scope for this call | Reconnect with the scope, or use another operation |
| `endpoint_template placeholder(s) not supplied by any path field: <x>` | A path field is missing, misplaced or its `${…}` resolved to null | Put it at `config.path.<field_slug>`; check the reference resolves. For `pivotly_transactions` ids, see the section below |
| `<connector>.<operation> returned HTTP 4xx/5xx` + text | The Portal or the service refused the call | Read the text, and the connector's card. `Invalid option: expected one of …` = wrong enum value |
| `foreach 'items' must resolve to a list: '<expr>' resolved to NoneType None` | The reference doesn't point at a list | Reference the output itself (`${fetch}`), not `.data` / `.body` |
| `'<name>' is not defined for expression …` | A bare id for an object output, or a typo (2026-10-26). In a step test on 2026-11-17, a bare unknown name resolved to empty with **no** error, so a typo may only show as an empty value | Check the id against the step ids; `${<id>.field}` (never `.data.`), `steps['<id>']`, or `var.<name>` |
| `can only concatenate str (not "int") to str` / `invalid syntax` | Python evaluation. A JavaScript ternary `a ? b : c` gives `invalid syntax (<unknown>, line 1)`, and in a `compose` step it ends the run (2026-11-17) | `str(…)`; Python `x if c else y` |
| `Function '<name>' not defined, for expression …` | The expression engine allows only some functions (`len`, `str` work; `sum` doesn't) | Compute it in the source query (`select sum(qty) …`) or a script |
| `loop body failed in N step(s): <ids>` | A step inside the loop failed. Every iteration still runs; the loop ends `error`, but a step gated on its success still runs (2026-11-17) | Look inside `iterations[].steps` |
| `gaierror: [Errno -5] No address associated with hostname` | The connection's host doesn't resolve | Fix the connection |
| `division by zero`, or another expression error, in a `compose` step | The expression failed while the step ran | It ends the run with `error`, whatever the step's On error and edges (2026-11-17): fix the expression |

## Connectors without a card yet

These connectors have live-run facts but no card yet. Their rows move to their cards in later batches.

| Operation | What ran | Notes |
|---|---|---|
| `pivotly_egress` `get_domain_egress_data` | `domain`, `system`, `limit` | Refused for system `core` ("reserved for the Pivotly Portal … Pick a non-core system"); catalog only otherwise |
| `pivotly_workers` `list_workers`, `pivotly_variables` `list_variables` | `page`, `pageSize` | Arrays (secret variables show `value: null`) |
| `pivotly_jobs` `get_job_by_item_id` | `itemId`, `page`, `pageSize` | Array |
| `pivotly_jobs` `get_job_by_id` | `jobId` | ⚠️ A script run's `job_id` returned `Job not found`; a non-UUID returns HTTP 500 with a raw SQL query in the message |
| `pivotly_transactions` `list_archived_transactions` | `page`, `pageSize` | Array of transactions (`id`, `domain`, `system`, `result`, …) |
| `pivotly_transactions` `get_transaction_by_id` / `get_archived_transaction_by_id` | ⚠️ **Unusable**: `path.tx_transaction_id`, `path.id` and `id` all fail with `endpoint_template placeholder(s) not supplied by any path field: id` | Read the row from `list_archived_transactions` instead |
| `pivotly_report` `run_report`, `pivotly_knowledge` | catalog only | — |
| `syteline` `price_line` | catalog only | The only connection on dev belongs to a customer |
| `procore`, `google_drive`, `outlook_personal` | catalog only | — |
