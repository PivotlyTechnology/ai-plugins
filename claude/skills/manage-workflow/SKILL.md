---
name: manage-workflow
description: Find, read, list, create, update, publish, run and permanently delete Pivotly workflows (config items of item_type workflow that hold triggers and a graph of connector steps) through the Pivotly MCP tool config-item_workflow, checking every save with validate_schema first. Covers building steps from the connector catalog, testing one step, following, retrying and cancelling runs, run logs, webhook and schedule triggers, functional-area codes in area, and turning a workflow off with enabled false. Use it whenever someone mentions a Pivotly workflow, an automation flow, a workflow step, a connector or a run, even without naming Pivotly, e.g. build a workflow that emails new orders, test the load_orders step, publish the workflow, run it and show the result, why did my run fail, retry that run, stop the nightly schedule, turn the workflow off, put it in the Finance folder, delete the workflow, access denied, CFG_ITEM_LOCKED.
category: core
---

```skill
category: core
```

# Manage Pivotly workflows

Author, publish, run and inspect Pivotly workflows with the MCP tool `config-item_workflow`. `§` numbers cite the workflow REST API reference (revision 2026-11-13); that document is internal and **not shipped** with this skill, so everything needed is written here. `P1`–`P12` are the maintainers' policies for this skill: rules they decided, or behaviour observed on the dev tenant that the API reference can't show. `workflow.tool.md` G10 names the tool's own check of Pivotly data step data (tool listing), which applies `core-data.tool.md` T7. A bare `§` always means the workflow reference; another doc is cited by name and §. Where a platform fact and a policy meet, both are cited.

## Safety / confirmation policy

- **A Review card before every write and every execution.** `create`, `update`, `publish`, `run`, `retry_run`, `cancel_run`, `test_step`, `execute_operation` and `delete` each get a ⚠️ step that renders the Review card with `show_widget` (Markdown only when that tool is unavailable) and waits for the user. One approval covers exactly one call, never a chain.
- **Validate before the card.** Before every `create` or `update` card, run `validate_schema` on the exact `args` (only if the live tool lists it).
- **One stage, one gate; never advance a stage unasked.** Saving (`create` / `update`) changes only the draft; `publish` makes every later run execute that snapshot (§1, §9.1); `run` executes it for real (§10.1). "Create X" ends at the save: report the saved result and *offer* the publish. "Create it, publish it and run it" said in one breath is still three cards, each shown after the previous result is on screen.
- **Delete is permanent, and only on the user's own request (P1, §8.7).** Never as clean-up (test and sandbox workflows included), never as part of another request or a chain, never in bulk, never on an inferred match. Two confirmations: the ⚠️⚠️ card, then a reply that names the slug. When the user only wants it to stop, offer turning it off first (P2).
- **Never handle credentials (P9).** No tokens, client ids or secrets in a step's `config`; use a connection or `${secret:<slug>}`. Never ask for a secret's value, and don't echo credential-like values a result shows.
- **Pivotly data steps write as the run's identity, with rule sets applied (strict, P12, `workflow.tool.md` G10).**
  - A `pivotly_data` step's `pd_data` and a `pivotly_ingest` step's `pi_record_data` hold the record's own values only. Never add `_expands` or `_parameters` to them, so never `user_id` or `override_transaction_policy` as a write parameter (a record attribute that happens to be named `user_id` is a field value like any other). Related records are written by their own steps.
  - This holds everywhere the tool checks it (`workflow.tool.md` G10): `config` and `configs`, nested steps (`actions`, `else.actions`, `cases[].actions`, `default.actions`), `test_step`'s `step` and `steps`, and `execute_operation`'s `params` (`pd_data`, `data.pd_data`, `pi_record_data`, `_data.pi_record_data`), and JSON text in these fields too. Never build a `${…}` expression meant to produce `_expands` or `_parameters`: the tool can't check what an expression resolves to when the step runs.
  - **A request to write as another user or on someone's behalf, or to skip or bypass rule sets or the transaction policy:** refuse, with no card and no call. Say that every write runs as the signed-in or Run As identity with rule sets applied, and that a write as another user, or a policy override, that they are authorized for is made in the Pivotly Portal or by an administrator. Never offer a workaround.
  - **Not the workflow's Run As:** `default_run_as_username` is the workflow's documented Run As, checked at save and publish (P5, §6.3.1). P12 doesn't refuse it; "run it as the integration account" stays P5. P12 refuses only an identity or a policy skip placed inside step data.
  - **A pasted definition or step holds such keys:** don't save it; name where they are. Only when the user then asks for it, offer the same save without them, on a new card.
  - **A saved definition already holds such keys** (seen on the read before an `update` or a `test_step`): name where they are. The tool checks them (`workflow.tool.md` G10) and refuses the `update` or `test_step` when they hold a forbidden key or text it can't check; a clean `_expands` passes the tool, but P12 never adds these keys, so never copy them into a new payload either way, and never drop them silently: only when the user then asks for it, offer the change without them, on a new card that shows their removal.
  - **Publish and run of a saved definition holding such keys.** `publish` with `{ slug }` and `run` send no `cfg_data`, so `workflow.tool.md` G10 never blocks them.
    - **Publish:** when the read before a Publish (`get_by_slug`) shows such keys in the draft, show no Publish card. Name where they are, say that publishing would make every later run send them, and offer the update without them (the bullet above); publish only after that update.
    - **Run:** when a read in this conversation showed them in the current publication, show no `run` or `retry_run` card, since the run would execute that snapshot as it is. Name where they are, and offer the update and a new publish first; a run of the snapshot as it is goes to the Pivotly Portal or an administrator, as the refusal above says.
  - **The tool answers `invalid_input` with a `core-data.tool.md` T7 message:** explain it as above; never retry with the key moved, renamed or hidden in a `${…}` expression.
  - **Why** (give it only as the reason for a refusal): the step's data reaches the platform's core-data write, which merges a child's `_parameters` from `_expands` unfiltered (`core-data.md` §6.4), so a nested `user_id` would replace the run's identity and `override_transaction_policy: true` would skip rule sets without a right check (P12).
- **Never show or reconstruct `engine_request.url` (P6).** The tool returns it as `"[redacted]"`; report only `method`, `status` and `duration_ms`.
- **Never guess** a Run As username (P5), a connection slug (P9), a functional-area code (P3) or an id: take each from a read or from the user.
- **Failures:** report the message in plain words and propose a fix. Never retry a save, publish, run, test, cancel or delete on your own, and never retry `ACCESS_DENIED` (P4).

## Review card

Every ⚠️ step shows this card and waits for the reply. Never call the tool before it.

**Render procedure (required, in this order):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]` (silently).
3. Call `show_widget` with the HTML card below and a specific `title` such as `review_create_workflow_order_intake`.
4. End the turn. Don't restate the card in prose (one short line at most). Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback. Never put `<details>` or HTML in the fallback.

**Plain words** (visible summary and All settings only; Markdown preview and JSON keep exact names) (P11):

| Source value | Say |
|---|---|
| trigger `type: "manual"` | Manual start |
| trigger `type: "webhook"` + `config.methods` | Webhook · {methods} (none set: all six, §6.5.2) |
| trigger `type: "schedule"` + `interval` + `frequency` | Schedule · every {N} {frequency} · {timezone, default UTC} |
| trigger `type: "schedule"` + `cron_expression` | Schedule · cron `{expression}` · {timezone} |
| trigger or item `enabled: false` | off (item: webhooks refuse new runs) |
| step `runAfter: { "<a>": […] }` | after {a} succeeds |
| step `runAfter: {}` or absent | first wave (only the first start step runs, P7) |
| step `config.onError: "stop"` | stops the run if it fails |
| step inside `actions` / `else.actions` | inside {parent} / inside {parent}, else branch |
| `max_steps: N` | step budget N (default 200) |
| `execution_limits` `{ "enabled": true, "max_queued_runs": N }` | queue limit N for webhook and schedule runs |
| the default Pivotly connection in `defaults` | default Pivotly connection {slug} |
| `area: ["<code>"]` | folder {code} |
| `default_run_as_username` | runs as {username} by default |
| `acl_required: true` | restricted · ACL grants needed |
| `wait: false` / `timeoutMs: N` | starts without waiting / waits up to N/1000 s |
| `timeout_s: N` | time limit N s |
| connector, operation and field values | as written |

**Icons** (Tabler outline): create / update `ti-git-branch` · publish `ti-rocket` · run / retry_run `ti-player-play` · cancel_run `ti-player-stop` · test_step `ti-flask` · execute_operation `ti-plug` · delete `ti-trash`.

**Visible summary:** header "Setting" | "Value". A save lists the starts (one row per trigger) and one row per step (`{id}` → "{connector} · {operation} · after {a} succeeds"). A publish, run, test, execute, cancel or delete card shows the saved or live facts it acts on (slug, draft version, publication version, step, connection, run id), read just before the card.

**Warning line per operation (P11):** `create` "The slug is permanent and unique across all item types · schedules sync on save" · `update` "Replaces the whole definition · runs keep the current publication until a publish" · `publish` "Every later run executes this snapshot" · `run` and `retry_run` "The steps really execute" · `test_step` and `execute_operation` "Really executes {connector} · {operation}" · `cancel_run` "Reliably stops only a run that hasn't started (P8)" · `delete` (⚠️⚠️) "Permanent, no undo · the publication goes · the slug can never be used again · a second confirmation follows".

**Buttons:** "Create workflow ↗", "Save workflow ↗", "Publish workflow ↗", "Run workflow ↗", "Retry run ↗", "Cancel run ↗", "Test step ↗", "Execute operation ↗", "Delete permanently ↗", always with "Request changes ↗".

**HTML card** (the `widget_code` for `show_widget`; theme colors only through CSS variables, font weights 400/500 only). Keep the `<style>` block and the closing `<script>` exactly as written; fill only the `{…}` parts:
```html
<style>
.rc-panel{border:0.5px solid var(--border);border-radius:12px;padding:10px 14px;margin-top:8px;font-size:13px}
.rc-panel summary{cursor:pointer}
.rc-group{font-size:12px;color:var(--text-muted);margin:14px 0 6px;padding-bottom:4px;border-bottom:0.5px solid var(--border)}
.rc-kv{display:grid;grid-template-columns:minmax(120px,1fr) 2fr;gap:6px 16px}
.rc-kv .k{color:var(--text-secondary)}
.rc-md{border-collapse:collapse;width:100%;margin-top:10px;font-size:12px}
.rc-md th,.rc-md td{border:0.5px solid var(--border);padding:5px 8px;text-align:left;vertical-align:top}
.rc-md th{background:var(--surface-1);font-weight:500}
.rc-panel code{font-family:var(--font-mono);font-size:12px}
.rc-json{font-family:var(--font-mono);font-size:12px;line-height:1.6;white-space:pre-wrap;word-break:break-word;margin:10px 0 0;padding:10px 12px;background:var(--surface-1);border-radius:var(--radius)}
.rc-json .jk{color:var(--text-accent)}.rc-json .js{color:var(--text-success)}.rc-json .jn{color:var(--text-warning)}.rc-json .jb{color:var(--text-danger)}.rc-json .jp{color:var(--text-muted)}
</style>
<h2 class="sr-only">Review card for {operation} {target}.</h2>
<div style="border:0.5px solid var(--border);border-radius:12px;padding:1rem 1.25rem">
  <div style="display:flex;gap:12px;align-items:flex-start">
    <i class="ti ti-{icon}" style="font-size:20px;margin-top:2px;color:var(--text-secondary)" aria-hidden="true"></i>
    <div>
      <p style="margin:0;font-weight:500">{Target display name}</p>
      <p style="margin:0;font-size:13px;color:var(--text-secondary)">{What happens} · {description}</p>
    </div>
  </div>
  <div style="border-top:0.5px solid var(--border);margin:14px 0 12px"></div>
  <div style="display:grid;grid-template-columns:1fr 1fr;row-gap:8px;font-size:13px">
    <span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">Setting</span><span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">Value</span>
    <span style="color:var(--text-secondary)">{Label}</span><span style="font-weight:500">{plain value}</span>
  </div>
  <p style="font-size:13px;color:var(--text-secondary);margin:14px 0 0">{notable settings, joined with ·}</p>
  <p style="font-size:13px;color:var(--text-warning);margin:6px 0 0">{warning line for this operation}</p>
  <div style="display:flex;gap:8px;margin-top:14px">
    <button onclick="sendPrompt('Yes, {operation} {target}')">{Button label} ↗</button>
    <button onclick="sendPrompt('I want to change something in {target}')">Request changes ↗</button>
  </div>
</div>
<details class="rc-panel"><summary>All settings</summary>
  <p class="rc-group">{Group, e.g. Identity, Triggers, Steps, Limits}</p>
  <div class="rc-kv"><span class="k">{Label}</span><span>{plain value, or <code>exact_id</code>}</span></div>
</details>
<details class="rc-panel"><summary>Markdown preview</summary>
  <table class="rc-md"><thead><tr><th>{exact key}</th></tr></thead><tbody><tr><td><code>{exact value}</code></td></tr></tbody></table>
</details>
<details class="rc-panel"><summary>JSON</summary><pre class="rc-json">{exact operation + args, pretty-printed, 2-space indent, < and & escaped}</pre></details>
<script>
document.querySelectorAll('.rc-json').forEach(function(el){
  var e=el.textContent.replace(/&/g,'&amp;').replace(/</g,'&lt;');
  el.innerHTML=e.replace(/("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|[{}\[\],]/g,function(m,s,c,l){
    if(s)return c?'<span class="jk">'+s+'</span><span class="jp">'+c+'</span>':'<span class="js">'+s+'</span>';
    if(l)return '<span class="jb">'+m+'</span>';
    if(/^[{}\[\],]$/.test(m))return '<span class="jp">'+m+'</span>';
    return '<span class="jn">'+m+'</span>';
  });
});
</script>
```
*All settings* holds every other value of the call in grouped label | value rows (one value per row). *Markdown preview* renders the exact names and values as tables: one row per trigger, one row per step (columns `id`, `connector`, `operation`, `runAfter`, connection), then the remaining keys. *JSON* is the exact `operation` and `args` that will be sent. Nothing is left out of the three panels.

For `delete` (⚠️⚠️) the second confirmation (P1) is asked in chat after the click, with no button for it.

**Markdown fallback (only when the render procedure can't run):**
> **{Target display name}**
> {What happens} · {description}
>
> | Setting | Value |
> |---|---|
> | {Label} | **{plain value}** |
>
> {notable settings} · {warning line}
>
> Reply **yes** to {verb} the workflow, or **show settings** / **show markdown** / **show JSON** to see more.

On request: settings as a two-column Markdown table, markdown as rendered tables with exact names in backticks, JSON in a fenced ` ```json ` block.

## Mental model

- A **workflow** is a config item (`item_type` `workflow`) whose `cfg_data` holds **triggers** (manual, webhook, schedule) and a graph of **steps**; each step calls one operation of one connector (§1).
- **Lifecycle (§1):** `create` writes draft version 1 and each `update` the next draft version → `publish` freezes the current draft as publication version 1, 2, … (counted separately) → a **run** (manual `run`, a webhook delivery or a schedule) executes the publication that is current when it starts, pinned to it → `delete` removes the item and its current publication for good.
- **Runs never execute the draft.** A save changes nothing that runs until the next publish (§8.6, §14).
- The **connector catalog** (`list_connectors`, `get_connector`, `get_operation`, `get_operation_schema`) says which connectors, operations and fields a step can use (§10.7–§10.11). The workflow engine, a separate service, decides how steps execute; what only it decides is marked "not documented" here (§1).

## Prerequisites

- The Pivotly MCP server is connected and signed in. The tenant comes from the MCP request's `x-tenant-id` header; request headers are not tool inputs, and the tool sends no `x-app-slug` or `x-run-identity-token` (tool listing).
- **Permissions** (§3.2, Phase 06 names, P4): as in the operations table below. A restricted item (`acl_required` true) also needs an ACL allow for the action (§3.3). A specific deny wins over `*.*` (P4).
- `get_by_slug` and `get` return an `access` block (`can_edit`, `can_execute`, `can_publish`, `can_delete`, `can_manage`): read it before offering an action the user can't take (§3.3).
- Never send: credentials, `run_as_id` (the tool has none, P5), `data.id` or `parameters.id` on create, `data.version` (ignored, §6.1), `_expands` or `_parameters` in a step's `pd_data` or `pi_record_data` (P12).

## Reference files

- `references/connectors.md`: read before building or fixing any step, and to explain a step's `error_message`.
- `references/access-troubleshooting.md`: read when a run fails on access, sign-in or a connection.
- `references/run-control.md`: read to test a step when `test_step` is unavailable, to stop a run that is executing, or to run a run again.

## Tool: `config-item_workflow`

Call shape: `{ "operation": "<op>", "args": { … } }`; `validate_schema` adds `validate_schema_as`. Results are the raw API envelope (see Shared mechanics), except that `test_step`'s `engine_request.url` is `"[redacted]"`. The tool listing has no output schema and no side-effect annotations: the shapes and the classification below come from the API reference. The server stops waiting after **30 seconds**: give `run` `wait: false` or `timeoutMs` ≤ 25000 (P8; the tool says below 30000), and `test_step` a `timeout_s` below 25. A call cut off there still runs in Pivotly.

| Operation | `args` (! required) | Side effects | § | Permission (P4) |
|---|---|---|---|---|
| `get_by_slug` | `slug`! | read | §8.2 | `workflow.view` |
| `get` | `id`! (item id, 8-4-4-4-12 uuid) | read | §8.3 | `workflow.view` |
| `list` | `fetchType`, `page`, `pageSize`, `slugContains`, `search`, `sortModel`, `filterModel` | read | §8.4 | `workflow.list` |
| `create` | `data`!, `parameters` (no `id`) | ⚠️ writes draft v1, syncs schedules | §8.5 | `workflow.create` |
| `update` | `id`!, `data`!, `parameters.id` (= `id`) | ⚠️ writes the next draft version, syncs schedules | §8.6 | `workflow.edit` (an unknown id creates: `workflow.create`) |
| `delete` | `id`! only | ⚠️⚠️ permanent, no undo | §8.7 | `workflow.delete` |
| `publish` | `slug`! | ⚠️ go-live | §9.1 | `workflow.publish` |
| `get_publication` | `slug`! | read | §9.2 | `workflow.view` |
| `run` | `slug`!, `wait`, `timeoutMs`, `version`, `max_steps`, `_meta` | ⚠️ executes the publication | §10.1 | `workflow.execute` |
| `list_runs` | `slug`!, `page` (≥ 1, default 1), `limit` (1–100, default 10) | read | §10.2 | `workflow.view` |
| `get_run` | `slug`!, `id`! (run id) | read | §10.3 | `workflow_execution.view` |
| `retry_run` | `slug`!, `id`! (run id) | ⚠️ starts a new run | §10.4 | `workflow_execution.execute` |
| `cancel_run` | `slug`!, `id`! (run id) | ⚠️ cancels or requests a stop | §10.5 | `workflow_execution.cancel` |
| `list_connectors` | — | read | §10.7 | `workflow.create` or `workflow.edit` |
| `get_connector` | `name`! (not `installed`) | read | §10.11 | `workflow.create` or `workflow.edit` |
| `get_operation` | `connectorName`!, `operationName`! | read | §10.9 | `workflow.create` or `workflow.edit` |
| `get_operation_schema` | `connectorName`!, `operationName`! | read | §10.8 | `workflow.create` or `workflow.edit` |
| `execute_operation` | `connectorName`!, `operationName`!, `connectionSlug`!, `params` | ⚠️ a real outside call | §10.10 | `workflow.view` |
| `get_run_logs` | `executionId`! (run id) | read | §10.12 | `log.view` |
| `test_step` | `slug`!, `step`!, `payload`, `input_data`, `steps`, `variables`, `item`, `index`, `timeout_s` | ⚠️ a real outside call, nothing stored | §10.15 | `workflow.execute` |
| `validate_schema` | `validate_schema_as`! + that operation's `args` | read, writes nothing | — | — |

Run ids are RFC 9562 uuids; `run`, `list_runs`, `get_run`, `retry_run`, `cancel_run` and `test_step` need a slug matching `^[a-z0-9_-]+$`, 1–100 characters (§6.2).

### Reads

- **`get_by_slug` / `get`** return the record with camelCase read names (`id`, `itemType`, `slug`, `name`, `description`, `version` = draft version, `enabled`, `fullPath`, `cfgData`, `area`, `aclRequired`, `createdAt`, `modifiedAt`, `modifiedByIdentity`, …) plus `access` (§8.2, §8.3, §6.1).
- **`list`** (§5.2, §8.4): `fetchType` `paginated` (default) | `list` (every row); `page` 0-based (default 0), `pageSize` 1–100 (default 25); `slugContains`, `search` (name or slug, case-insensitive); `sortModel` `[{ "field", "sort": "asc" | "desc" }]` (default `createdAt` desc); `filterModel` `{ items: [{ field, operator, value? }], logicOperator, quickFilterValues, quickFilterLogicOperator }` or a bare array of items. Fields: `id`, `itemType`, `isDeleted`, `version`, `enabled`, `parentItemId`, `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`, `area`, `aclRequired`. Operators: `contains`, `doesNotContain`, `startsWith`, `endsWith`, `equals`/`is`/`=`, `doesNotEqual`/`not`/`!=`, `>`/`after`, `>=`/`onOrAfter`, `<`/`before`, `<=`/`onOrBefore`, `isEmpty`, `isNotEmpty`, `isAnyOf`. `%` and `_` are wildcards. A malformed model is ignored silently; a value a field can't hold gives 500 `Failed to fetch config items`. Result `pagination` `{ page, page_size, total_records }`. Don't filter on `area` (500 then 502s on 2026-10-29): list and group yourself (P3).
- **`get_publication`** (§9.2): `data` `null` when nothing is published (`message` `Workflow has no active publication`), else `{ workflow_slug, version, workflow_pub_id, snapshot_hash, source_cfg_version, published_by, published_at, entrypoint_node_id, trigger_kind }` and the publication's operation references (always `[]` from `publish`). It doesn't return the snapshot or the default Run As account. Draft `version` greater than `source_cfg_version` means the draft was saved after the last publish.

### `create` and `update`: `args.data`

| Key | Type | `create` | `update` |
|---|---|---|---|
| `slug` ! | string | `^[a-z][a-z0-9_-]{0,99}$` so it can be run (tool; the API stores up to 128, §6.2); unique across **all** config item types and never used before | the **current** slug (it can't change) |
| `item_type` ! | string | exactly `workflow` | exactly `workflow` |
| `cfg_data` ! | object | the configuration (below) | the **complete** configuration: it replaces the stored one, omitted keys are lost |
| `name` | string ≤ 255 | absent or `""` → the slug | absent → unchanged; blank refused (409 `23502`) |
| `description` | string ≤ 1000 or null | absent → `null` | absent → unchanged; `null`/`""` clears |
| `full_path` | string ≤ 500 | absent or `""` → the slug | absent → unchanged; blank refused |
| `enabled` | boolean or null | absent/`null` → `true` | boolean only; `false` turns the workflow off (P2) |
| `parent_item_id` | uuid | not checked against items, not nullable | absent → unchanged; leave it out unless asked |
| `area` | string[] | functional-area **codes** (P3); absent → `[]` | absent → unchanged; `[]` clears |
| `acl_required` | boolean | only `false` (`true` refused) | a change needs ACL administration (§6.1) |
| `version`, `id` | — | never send (`id` forbidden) | never send `version`; `id` may only equal `args.id` |

Send `acl_required` only on `create` or `update`, and only when the user asks (P3). Unknown keys in `data` are dropped silently (§6.1).

**`cfg_data` keys** (all optional, §6.3): `triggers` (§6.5), `steps` (§6.4), `variables` (object copied into each run), `max_steps` (run step budget when a run sends none; default 200), `execution_limits` (`{ enabled?, max_queued_runs?, max_concurrent_runs? }`, integers ≥ 1 or null; the queue limit applies to webhook and schedule runs only, §6.6), `default_run_as_username` (P5), `run_as_id` (stored only, never applied to runs, §6.3.2: keep the stored value, never set it), `defaults` (its key pivotly\_connection\_slug is the fallback connection slug for Pivotly steps; how the engine applies it is not documented), `request_type`, `max_step_outputs`, `status` (editor keys, not read by the API). Other keys are stored unchanged.

**Saving rewrites (§8.5):** triggers are normalized (an entry without an `id` gets a uuid; absent or empty `triggers` with steps → one default manual trigger), schedule configs are rebuilt, and on steps whose connector starts with `pivotly_` the keys of `body`, `query`, `headers` and `path` that the operation's stored field list doesn't name are removed without notice (§6.4.2).

**Success:** `create` 201, `update` 200; `data` is the stored record in snake_case (`cfg_data`, `full_path`, `acl_required`, …); `meta` `{ action: "insert" | "update", id, slug, version, item_type, scheduleSync }`. `scheduleSync` is `{ upserted, deleted, skipped: [{ triggerId, reason, details? }] }` or `{ error }` (the save stands; saving again retries the sync) (§6.5.3).

**Update facts (§8.6):** no version check, last write wins; an id that matches no item **creates** a workflow with that id (always take `id` from a read); a Configuration Transport lock refuses changes to `item_type`, `name`, `description`, `slug` or `cfg_data` (`CFG_ITEM_LOCKED`), while `enabled`, `full_path`, `parent_item_id`, `area` and `acl_required` still go through (P4).

Example (`create`; the step names a connection slug the user picked, P9):
```json
{ "operation": "create", "args": { "data": {
  "slug": "order-intake", "item_type": "workflow", "name": "Order intake",
  "cfg_data": {
    "triggers": [ { "id": "trg-new-order", "displayName": "New order", "type": "webhook", "enabled": true, "config": { "methods": ["POST"] } } ],
    "steps": [ { "id": "notify", "displayName": "Notify", "connector": "email", "operation": "send", "config": { "connection": "<connection slug>" }, "runAfter": {} } ],
    "max_steps": 50 } } } }
```
→ `data.version` 1, `meta.action` `insert`, `meta.scheduleSync` `{ "upserted": 0, "deleted": 0, "skipped": [] }`.

### `validate_schema`

Read-only, writes nothing, needs no confirmation, crosses no stage. Use it only if the live tool's `operation` enum lists it; if it isn't there, or a call is refused because `operation` doesn't accept it, skip every validation step for the rest of the conversation (that is not a payload problem).
- Inputs: `validate_schema_as` `"create"` | `"update"` and **exactly** the `args` that operation will be sent.
- Checks the tool's own save rules: field shapes, step checks S1–S4, trigger ids, `execution_limits`, `null` entries, and the `workflow.tool.md` G10 check of `pivotly_data` / `pivotly_ingest` step data (P12). Not checked: unpublished `area` codes, `default_run_as_username`, slug uniqueness, a lock (checked when Pivotly saves) and connectors, operations and other step fields (checked only at run time) (tool listing).
- **Passed:** the result starts `validation: passed`; show the card for the same `args`, optionally with one muted line from `not_checked`.
- **Rejected:** an error listing each issue with its path (`operation "create": args.data.slug: …`). Don't show the card. Fix mechanical issues yourself (a missing `item_type`, your own type or shape mistake); a fix that changes a value the user gave or what they asked for is shown and asked first; values only the user knows are asked. A `workflow.tool.md` G10 / `core-data.tool.md` T7 issue is never a mechanical fix: name where the keys are and follow P12 (Safety). Validate again; after 3 failed rounds, stop and report.
- A pass never replaces the user's yes, and the save can still fail on the not-checked rules.

### `delete` (⚠️⚠️, P1)

`{ "operation": "delete", "args": { "id": "<item id>" } }`, no body. Removes the item **and its current publication** at once: runs, schedules and webhooks can no longer start it. Kept: version history, earlier publication versions (so started runs keep their definition), run and job records, ACL grants; schedules are switched off at their next due time (§8.7, §6.5.3). **The slug can never be used again**, by any item type (409 `23505`). A second delete answers 404. Success `data` `{ id, item_type, slug, version }`, `message` `delete`. Refusals: `NOT_FOUND` (missing, or not visible to you), `ACCESS_DENIED` (needs `workflow.delete`), `CFG_ITEM_LOCKED` (the lock must be overridden first). Only through the workflow "Delete (permanent)" below.

### `publish`

`{ "operation": "publish", "args": { "slug": "order-intake" } }` (§9.1). Freezes the stored draft `cfg_data` as is (content not validated; one with `enabled` `false` can be published) as the next publication version, copying `acl_required` and `area`, and resolves `default_run_as_username` against you. It becomes current at once; started runs keep their version. Every call makes a new version. Success `data` `{ workflow_slug, version, workflow_pub_c_id }`, `message` `Workflow published`. Refusals: `WF_NOT_FOUND` (404), `ACCESS_DENIED`, the `RUN_AS_USERNAME_*` and `RUN_AS_*` codes (P5). Verify with `get_publication` (its `workflow_pub_id` equals `workflow_pub_c_id`).

### Runs

- **`run`** (§10.1) starts a run of the **current publication**. `wait` `"true"` (default; a boolean is sent as text) waits up to `timeoutMs` (0–180000, default 60000); any other value returns at once. `version` reads a draft version only for the schedule-only check and the `max_steps` fallback: it never chooses what runs. `max_steps`: positive integer step budget. `_meta.callChain` feeds the recursion guards; leave it out. A manual run carries **no trigger data** (§6.7). You start the run; it acts as the publication's default account when it has one, else as you; there is no `run_as_id` (§10.1, tool listing, P5). A manual run is refused while 3 runs of the workflow (server default) are pending or processing (§6.6, §10.1). Every answer is HTTP 200 (§4.3):

| Case | Envelope `status` | `data` |
|---|---|---|
| `wait` not true | 202 | `{ execution_id, status: "running" }` |
| finished with `success` and a recorded response | its `statusCode` (default 200) | the recorded response (engine-defined; when one is recorded is not documented) |
| finished otherwise, or `success` without a response | 202 | `{ execution_id, status: "complete", result, message }` |
| still running at `timeoutMs` | 202 | `{ execution_id, status: "running" }` |
| schedule-only workflow (all triggers schedules): armed, no run | 202 | `{ workflow_slug, scheduled: true, published_version, schedule_sync }` |
| refused: not published (schedule-only), recursion, concurrency | 422 / 429, `error: true` | `meta.code` `NOT_PUBLISHED`, `RECURSION_DEPTH_EXCEEDED`, `SELF_OR_CYCLIC_CALL`; message `Concurrent execution limit reached` |

  Real HTTP errors: 409 `NOT_PUBLISHED` (no current publication, or restricted without a `view` grant), 403 `ACCESS_DENIED` (restricted, no `execute` grant), 404 `NOT_FOUND`.
- **`list_runs`** (§10.2): `data` `{ executions: [Execution], total, page, limit }`, newest first. Execution: `id`, `workflow_id`, `status` (`pending`, `processing`, `cancel_requested`, `complete`), `result` (`not_set`, `success`, `warning`, `error`, `skipped`, `cleared`, `canceled`, `not_found`), `error_message`, `started_at`, `ended_at`, `requested_to_start_at`, `workflow_version` (here the draft version the publication came from), `created_by_identity`, `run_as_identity`, `effective_run_as_id`, `duration`; payloads are `null` in the list.
- **`get_run`** (§10.3): the Execution with `trigger_data`, `config`, `metadata`, `result_data`, plus `workflow_version` (the **publication** version it ran), `snapshot` (the published `cfg_data` it ran), `definition`, and `step_logs`: a tree of `{ step_id, step_name, step_type (trigger | action | loop | condition | switch), status (pending | running | complete), result, started_at, ended_at, duration, result_data, result_meta_data, connector_request }`; loops add `iterations[].steps` and `summary { iterations_count, total_items, terminated_by }`, conditions and switches add `evaluated_branch` and `branches` (only the evaluated one holds steps). A failed step's reason is in `result_meta_data.error_message` (P8).
- **`get_run_logs`** (§10.12): `{ memoryLogs: [] (always empty), stepLogs: [...] }`, top-level steps only (loop-inner steps left out); an unknown id gives empty arrays. Prefer `get_run`'s tree.
- **`retry_run`** (§10.4): a new run of the current publication with the original run's input; not linked to the original; no concurrency limit. Observed 2026-10-28: the new run stays `pending` forever, so offer `run` instead and `cancel_run` a retry already made (P8).
- **`cancel_run`** (§10.5): a `pending` run is marked `cancel_requested`, then `complete` / `canceled`; a `processing` run is marked `cancel_requested`. Already terminal: HTTP 200 with envelope 400 and `data.error` `Execution is already terminal or not cancelable`. Observed: an executing run stays `pending`, the cancel only marks the record and the run ends `success` anyway; it reliably stops only runs that never started (P8, `references/run-control.md`).

### Connector catalog

- **`list_connectors`** (§10.7): active connectors sorted by `name`: `{ name, displayName, description (always ""), status, executorType, authType, authTypes, configs }`. `authType` doesn't reflect OAuth; `authTypes` does.
- **`get_connector`** (§10.11): the connector plus `operations: [{ name, displayName, description, config, schema }]`.
- **`get_operation`** (§10.9): one operation; `config` = `schema` = `{ fields, output_schema, error_code_slugs }`.
- **`get_operation_schema`** (§10.8): `{ fields: [...], requiredGroups? }`; each field `{ connector_name, field_slug, semantic_type, runtime_schema (e.g. required, location), source (source.location), ui_schema (order, label, advanced), is_active, … }`. `requiredGroups`: at least one field per group must be filled. Not found: 404 `Operation not found`.
- **`execute_operation`** (§10.10, ⚠️): runs one operation through the engine with the saved connection `connectionSlug` and `params` (default `{}`), outside any workflow, for real, within 30 s. `data` is the engine's `data` member (shape not documented). Every engine refusal arrives as **404** with the engine's text; an unreachable engine as 500. With `connectorName` `pivotly_data` or `pivotly_ingest`, `params`' `pd_data`, `data.pd_data`, `pi_record_data` and `_data.pi_record_data` get the `workflow.tool.md` G10 check (P12).

### `test_step` (⚠️, P6)

Runs one step on the engine with a test context (§10.15). Nothing is stored and it is not in run history, but the step's outside call is **real** (an email is sent, a record is written). `args`: `slug`!; `step`! `{ connector!, operation!, id?, connection? (slug or null), config? }` plus kept keys such as `cases`, `else`, `default`; `payload` (the Portal's Test Input box: trigger test data under `trigger_data`, earlier steps' sample outputs under their ids); `input_data` (trigger data); `steps` (earlier steps' outputs by id; not `cfg_data.steps`); `variables`; `item`; `index` (≥ 0); `timeout_s` (> 0, ≤ 300; Pivotly uses 60 when absent, so always send one below 25). `step`, and each object value of `steps`, get the `workflow.tool.md` G10 check of Pivotly data step data (P12). The Portal sends the step without its nested child steps; triggers can't be tested. The members of the engine's answer are not documented; read it for the outcome, since any engine success is HTTP 200 even if the step failed inside. `engine_request` is `{ method, url: "[redacted]", status, duration_ms }` (in `meta.engine_request` on engine errors; `status` `null` when no answer came). Errors: 400 (the engine's `detail`: the step can't run as sent), 502 (engine refused), 503 `The step hook is not configured…` / `…is unavailable…`, 504 `…did not answer within…`.

## Steps

Build every step from the catalog, never from memory (§10.7–§10.11); `references/connectors.md` says what live runs confirmed for each connector.

1. `list_connectors` → pick the connector by `name`. 2. `get_connector` (or `get_operation_schema`) → the operation and its fields, `runtime_schema.required` and `requiredGroups`. 3. Fill each field as below; ask the user for values only they know. 4. Find the connection (P9).

**Step object (§6.4):** `id` (unique among top-level steps; referenced by `runAfter`), `displayName`, `connector`, `operation`, `config` (or `configs`), `runAfter` (`{ "<step id>": [...] }`: keys are the steps that must finish first; the values aren't validated), nested `actions`, `else.actions`, `cases[].actions`, `default.actions` (loop, condition and switch steps; not checked at save), `executor_type`. Save checks on top-level steps only: **S1** duplicate `id`, **S2** a `runAfter` key that isn't a top-level step id, **S3** a `runAfter` cycle, **S4** inline `client_id` / `client_secret` on a Pivotly executor family; a `null` entry gives 500.

### Where field values go

The editor stores each catalog field at `config.<location>.<field_slug>`, where `location` is the field's `source.location`, else its `runtime_schema.location`; a `header` location is written `headers`. `azure_blob` steps keep `url`, `method` and `body` as top-level `config` keys and put header locations in `config.headers`. A step's connection goes in `config.connection` as a slug string (the schedule trigger editor writes `{ "slug": "<slug>" }`) (§6.4.1). Where the two locations disagree, follow `references/connectors.md`.

**Graph rules observed live (P7, dev 2026-10-26; recheck before relying on them):**
- Only the first top-level step with an empty or absent `runAfter` runs; other start steps are skipped silently. Give every workflow **exactly one start step**; for work side by side, nest it as siblings in the `actions` of one always-true `condition` (`"expression": "${True}"`).
- `switch` never routes: use a chain of `condition` steps.
- Branch statuses aren't enforced: put branch work inside `actions` / `else.actions`, not in top-level steps gated on `true` / `false`.
- `Failed` gating doesn't fire: use `config.onError: "stop"`; only `stop` ends a run on failure (`retry` acts like continue).
- `foreach` reports `completed` even when its body failed.
- Expressions use Python semantics with JS-style helpers (`str()`, `len()`, `'a' if x else 'b'`, `.toUpperCase()`; no `a ? b : c`, no `'n=' + 3`, no `sum()`); `${var.<name>}` works; object outputs need `steps['<id>']` inside an evaluated expression; `@{…}` is accepted; quoted `true` / `false` become `True` / `False`; an empty-list result comes back as `None`. The API documents no expression syntax (§6.7).
- The `http` `response` operation sends `${…}` in `body` unresolved. Author `response`, never the removed `webhook_response`; offer to switch a step that still names it, as an `update` (P10).
- Parameters don't reach a script started from a Pivotly script step; data access is checked per `system` (P7).

**No credentials (P9, §6.4 S4):** a Pivotly step uses a connection on the step or the workflow default in `defaults`; other steps use a connection or `${secret:<slug>}`.

**Pivotly data steps (P12, `workflow.tool.md` G10):** a `pivotly_data` step's `pd_data` and a `pivotly_ingest` step's `pi_record_data` hold the record's own values only, never `_expands` or `_parameters` (no `user_id`, no `override_transaction_policy`), in `config` or `configs`, nested steps included; see Safety.

### Triggers (§6.5)

- Trigger object: `id`, `type` (`manual` | `webhook` | `schedule`), `enabled`, `displayName`, `description`, `config`. Duplicate ids are refused (`Duplicate trigger ID: <id>`). On update keep the stored trigger ids: a schedule trigger with a new id creates a new schedule, and a removed id stops firing (§6.5.3).
- **Webhook:** `config.methods` (or `http_methods`, `method`), from `GET`, `HEAD`, `POST`, `PUT`, `PATCH`, `DELETE` (none set: all six); the first enabled webhook trigger matching the method is used. Response settings `responseMode` (`last_node`), `responseCode`, `responseHeaders`, `responseContentType`, `responseData` (`none`); signature check `config.verifier` `{ provider: bamboohr | intercom | mailchimp, secret_slug }` (§6.5.2). Outside callers use the webhook route, which this tool doesn't call.
- **Schedule:** `config` keeps only `type`, `cron_expression` (5 or 6 fields), `timezone` (from `timeZone` or `timezone`, default `UTC`), `start_date` / `end_date` (from `startDateTime` / `endDateTime`), `max_executions`, `retry_policy`, `connection`, `run_as_id` (keep as stored, P5), and `interval` (≥ 1) + `frequency` (`seconds`, `minutes`, `hours`, `days`, `weeks`, `months`), converted to a cron. A failed rebuild saves the trigger as sent, with no error. The sync skips a trigger with `missing_cron`, `invalid_cron` (unparsable, or firing more often than every 10 s) or `invalid_run_as_id`, listed in `meta.scheduleSync.skipped`. A fire runs the publication current then (§6.5.3).

## Shared mechanics

- **Envelope (§4):** success `{ data, meta, status, error: false, message?, pagination? }`; error `{ data: null, meta, status, error: true, message, error_code?, details? }`. Request-validation `details` is `[{ field, message, code }]` with `invalid_type`, `too_small`, `too_big`, `invalid_format`, `invalid_value` (§4.5, §11.2). A five-character class code in `error_code` maps by class: `22` → 400, `23`/`40` → 409, `42501` → 403 (§4.6). Some codes are embedded in `message` as `Code: <CODE>` (`FA_NOT_PUBLISHED`, `ACL_MANAGE_GRANT_REQUIRED`).
- **Read the body, not only the status:** `run` and `cancel_run` answer HTTP 200 with another envelope `status` (202, 400, 422, 429) (§4.3).
- **Mixed case styles, reproduced as the API spells them:** item reads use camelCase (`cfgData`, `fullPath`, `aclRequired`, `parentItemId`); save requests and responses use snake_case (`cfg_data`, `full_path`, `acl_required`); `list` and `run` arguments are camelCase (`fetchType`, `pageSize`, `slugContains`, `timeoutMs`) next to snake_case `max_steps`; the catalog mixes `displayName`, `executorType` with `field_slug`, `semantic_type`. To update from a read, send `cfgData` as `data.cfg_data` with its inner keys unchanged.
- **Paging:** `list` 0-based (`pagination.total_records`); `list_runs` 1-based (`data.total`).

## Workflows

### Setup checklist (P9)
Before the first run, and when a run fails on access, sign-in or a connection, check with reads, one item at a time: every connection a step names (`config-item_connection` `get_connection`); each Pivotly data step's `system` (`config-item_system` `get_by_slug`); the data access in that system; each script a step runs (`config-item_script` `get_by_slug`); script steps needing no parameters (P7); published and enabled (`get_publication`, `enabled`). The user or their admin makes the changes; guide them with `references/access-troubleshooting.md`.

### Find and read
1. Slug known → `get_by_slug`; else `list` with `search` or `slugContains` (or `fetchType: "list"`), then `get_by_slug`.
2. `get_publication` → say what is live: publication `version`, `published_at`, and whether the draft `version` is newer than `source_cfg_version`.
3. Summarize in plain words (Review card vocabulary): starts, steps in order, enabled, folder, default account. Offer the next action the `access` block allows.

### Build steps
Follow "Steps": catalog reads, the location rule, one start step and the P7 branch rules, connections only from `config-item_connection` `list_by_connector` (with the field's `runtime_schema.connection_type` when set, `pivotly` for every Pivotly connector, else the step's connector name), the user's own naming, or an existing step (P9); no credentials; Pivotly data step values only, no `_expands` or `_parameters` (P12). Dropdown values come from the tools `references/connectors.md` names.

### Create a workflow
1. Gather: slug (`^[a-z][a-z0-9_-]{0,99}$`, free), name, triggers, steps (Build steps).
2. **Folder question (P3), once, unless the user named one:** the `area` codes other workflows already use (`list` with `fetchType: "list"`, most used first, at most 4), **No folder** (default) and "another folder" (find its code with `config-item_functional-area` `list_published`; match a display name or `fa-` slug to the area's `code`; never strip `fa-`; offer the list when nothing matches).
3. Default Run As only if the user gives an exact service-account username (P5).
4. Validate, only if the live tool lists `validate_schema` (otherwise go to step 5): `validate_schema` with `validate_schema_as: "create"` and the exact `create` args. Rejected → fix mechanical issues; ask before changing a value the user gave; validate again; after 3 rounds stop and report. Passed → step 5.
5. ⚠️ Preview the same payload → Review card (render, then wait). A requested change → back to step 4.
6. `create` with exactly that payload. Report `data.version` and every `meta.scheduleSync.skipped` entry. On error: report, propose a fix (Error table), back to step 4. Never retry unasked.
7. **STOP.** The workflow is a draft and can't run yet (§8.5). Offer: Test a step, Publish.

### Update a workflow
1. `get_by_slug` (or `get`) → `id`, `slug`, the complete `cfgData`. If a Pivotly data step's `pd_data` / `pi_record_data` already holds `_expands` or `_parameters`: name where, say the tool checks them (`workflow.tool.md` G10) and refuses the `update` when they hold a forbidden key or text it can't check, and follow P12 (never copy them, even when clean; never drop them silently; Safety).
2. Apply only what the user asked to a copy of the stored `cfg_data` (keep trigger ids, steps and every other key); send `slug`, `item_type`, `cfg_data`, plus only the changed top-level fields.
3. Validate, only if the live tool lists `validate_schema` (otherwise go to step 4): `validate_schema` with `validate_schema_as: "update"` and the exact `update` args. Rejected → fix or ask as in Create; after 3 rounds stop. Passed → step 4.
4. ⚠️ Preview what changes, then the whole definition → Review card (render, then wait). A requested change → back to step 3.
5. `update`. Report the new `version` and `meta.scheduleSync`. On `CFG_ITEM_LOCKED` see the Error table; never retry unasked.
6. **STOP.** Runs still execute the current publication. Offer: Publish.

### Test a step (P6)
1. `get_by_slug` → take the step from the saved `cfgData` (or the user's unsaved change: say it isn't saved). A saved step whose `pd_data` / `pi_record_data` holds `_expands` or `_parameters`: P12 (name where; the tool checks them, `workflow.tool.md` G10, and refuses the `test_step` when they hold a forbidden key or text it can't check; never copy them into the `test_step` either way; Safety).
2. Mock inputs: `payload` / `steps` / `item` from a realistic sample the user gives or a past run's `get_run` output.
3. ⚠️ Preview the step, connector · operation, connection and `timeout_s`, warning "Really executes …" → Review card (render, then wait).
4. `test_step` with `timeout_s` below 25. Report the outcome and `engine_request` `method`, `status`, `duration_ms` only. One card per call.
5. 503, 504, a timeout or 404 on the route: don't loop; use the sandbox run in `references/run-control.md` (each of its saves, publish and run with its own card).

### Publish a workflow
1. `get_by_slug` + `get_publication` → the saved draft `version`, the current publication version, the triggers that will go live, the default account. A Pivotly data step in the draft holding `_expands` or `_parameters` → no Publish card: P12 (Safety).
2. ⚠️ Preview those saved facts, "Draft v{n} becomes publication v{m+1}", warning "Every later run executes this snapshot" → Review card (render, then wait).
3. `publish`. On `RUN_AS_*` see P5; never retry unasked.
4. Verify with `get_publication` (`version`, `source_cfg_version`, `published_at`) and report that, not the call's status.
5. **STOP.** Offer: Run.

### Run and follow (P8)
1. `get_publication` → refuse early if `data` is `null` (offer Publish). Run the Setup checklist before a first run. A read in this conversation showed `_expands` or `_parameters` in the current publication's Pivotly data steps → no run card: P12 (Safety).
2. ⚠️ Preview the publication version, `wait: false` (or `timeoutMs` ≤ 25000) and the step budget, warning "The steps really execute" → Review card (render, then wait).
3. `run`. Envelope 202 `running` → keep `execution_id`. `downstream call failed: portal_unreachable` → the run started anyway: find it with `list_runs`; never run again for the same request (P8).
4. Poll `get_run` until `status` is `complete`. While executing it stays `pending`; growing `step_logs` mean "running" (P8).
5. Report `result`, each step's result, and for a failure `result_meta_data.error_message` explained with `references/connectors.md`. A step missing from `step_logs` never ran, even when `result` is `success`: name it (P7).

### Run again, stop, or cancel (P8)
- **Run again:** offer `run` (its own card), not `retry_run`: manual runs have no input, so `run` equals a retry; a webhook run's payload must be resent by the calling system. A `retry_run` already made sits `pending` and counts toward the limit: `cancel_run` it. A read in this conversation showed `_expands` or `_parameters` in the current publication's Pivotly data steps → no `run` or `retry_run` card: P12 (Safety).
- **Cancel:** `get_run`, then ⚠️ preview the run id and its status, warning "Reliably stops only a run that hasn't started" → Review card (render, then wait). Then `cancel_run`, and report the run's state from `get_run` afterwards.
- **Stop an executing run:** `cancel_run` and turning the workflow off don't stop it; a run's deadline is 30 minutes after its start (§10.1; how the engine enforces it is not documented). For long or looping workflows, build the stop switch in `references/run-control.md` beforehand.

### Turn a workflow off or back on (P2)
1. `get_by_slug` → the full `data`.
2. ⚠️ Preview `enabled: false` (or `true`) with "Webhooks refuse new runs; `run` still works; the publication stays active" → Review card (render, then wait).
3. `update` with `slug`, `item_type`, the complete `cfg_data` and `enabled`. Never call this "delete", and never delete to stop a workflow. To stop schedules, see Schedule.

### Schedule
- **Add or change:** a schedule trigger (§6.5.3) → Update a workflow → report `meta.scheduleSync` (`upserted`, `skipped` reasons) → STOP → Publish a workflow (its own card).
- **Stop (P2):** set that schedule trigger's `enabled: false` → Update (the save still reports it under `meta.scheduleSync` `upserted`) → STOP → Publish (its own card) → after the next fire time, confirm with `list_runs` that no new run started (verified on dev 2026-10-28).
- On a schedule-only workflow `run` arms the schedules instead of running (`data.scheduled` true) (§10.1).

### Delete (permanent) (P1)
Only when the user asks to delete **this** workflow by name or slug.
1. Read: `get_by_slug` (or `get`) and `get_publication`. Say what goes: the slug, the saved version, the active publication version, its schedule and webhook triggers; and that the slug can never be used again.
2. If the user only wants it to stop, offer Turn off (P2) first.
3. ⚠️⚠️ Preview those facts, button "Delete permanently ↗", warning "Permanent, no undo · the publication goes · the slug can never be used again · a second confirmation follows" → Review card (render, then wait).
4. After the click, ask in chat: "Reply with the slug `<slug>` to delete it permanently." Only that exact slug goes on; any other reply cancels.
5. `delete` with `args.id` only. Report `data` (`slug`, `version`); `get_publication` now returns `data` `null`. Never retry; never delete anything else in the same turn.

## Error table

| Error | Meaning | What to do |
|---|---|---|
| `details[]` with `invalid_type` / `too_small` / `too_big` / `invalid_format` (400) | a field breaks a request rule (§11.2) | fix that `field`; validate again |
| `Duplicate step ID` / `references non-existent step` / `Circular dependency detected` (400) | S1–S3 | fix step ids or `runAfter` |
| `uses inline Pivotly credentials` (400) | S4 | remove the credentials; use a connection or the default in `defaults` (P9) |
| `invalid_input` with a `core-data.tool.md` T7 message at a `pd_data` / `pi_record_data` path, refused before any call | `workflow.tool.md` G10: a Pivotly data step's `pd_data` / `pi_record_data` holds `_expands` or a `_parameters` key | P12: explain it; never retry with the key moved, renamed or hidden in a `${…}` expression; offer the save without it on a new card only when the user asks |
| `Duplicate trigger ID` / `execution_limits…` (400) | §6.5.1, §6.6 | unique ids; integers ≥ 1 |
| 409 `23505` `Slug "<slug>" already exists…` | another workflow has it | another slug, or update that workflow (ask) |
| 409 `23505` naming an internal index | the slug belonged to a deleted item | it can never be used again: another slug |
| 400 `22023` `…already exists with item_type…` / 409 `23514` | slug held by another type / bad pattern | another slug, `^[a-z][a-z0-9_-]{0,99}$` |
| 400 `22023` `Slug mismatch for id…` | update sent another slug | send the stored slug |
| 400 `22023` `…Code: FA_NOT_PUBLISHED` | an `area` code isn't a published, active area (P3) | name the code; one the user didn't send was unpublished since: offer to remove it, or `[]` |
| `ACL_MANAGE_GRANT_REQUIRED` / 403 `42501` | restricting needs ACL administration (§6.1) | create unrestricted; an admin restricts it later |
| 403 `ACCESS_DENIED`, or `You do not have the <permission> permission.` | missing permission or ACL grant (P4) | name the permission (operations table); never retry |
| 404 `NOT_FOUND` / `WF_NOT_FOUND` | missing, **or** not visible to you (P4) | say both; check the slug or id |
| 409 `CFG_ITEM_LOCKED` | locked by Configuration Transport (P4) | change it in its source and promote again; only `area`, `enabled`, `full_path`, `parent_item_id`, `acl_required` changes go through; a delete needs the lock overridden |
| 409 `23502` | blank `name` / `full_path`, or `enabled` `null`, on update | send real values or leave them out |
| `RUN_AS_USERNAME_INVALID` / `_NOT_FOUND` / `_AMBIGUOUS` (save or publish) | not a string / no such service account / several match (§6.3.1) | ask for the exact username, or leave it blank; never guess (P5) |
| `RUN_AS_INITIATOR_INACTIVE` / `RUN_AS_INVALID` / `RUN_AS_TENANT_MISMATCH` / `RUN_AS_NOT_DELEGATED` / `RUN_AS_NOT_AUTHORIZED` | you aren't an active human user / not an active service account / other tenant / no live delegation / the account lacks `workflow.execute` (§6.3.3) | explain; the user or an admin fixes the account or delegation (P5) |
| `meta.scheduleSync.skipped` / `meta.scheduleSync.error` | a schedule wasn't scheduled (§6.5.3) | fix the cron or interval; saving again retries the sync |
| `run` 409 `NOT_PUBLISHED` / envelope 422 `NOT_PUBLISHED` | nothing published (or restricted without `view`) | Publish first |
| `run` envelope 429 `Concurrent execution limit reached` | 3 runs pending or processing | wait for them; `cancel_run` a stuck retry (P8) |
| `downstream call failed: portal_unreachable` | the 30 s server limit cut the wait (P8) | the run goes on: `list_runs` / `get_run`; don't run again |
| `Execution not found` / `…for this workflow` | wrong run id, or another workflow's run | take the id from `list_runs` |
| `Operation not found` / `Connector operation not found` / `Connector not found` (404) | not in the catalog | re-read `list_connectors` / `get_connector` |
| `execute_operation` 404 with engine text | the engine refused (§10.10) | read the text; check the connection |
| `test_step` 503 / 504 / 502, or 404 on the route | step test unavailable (P6) | sandbox run, `references/run-control.md` |
| `test_step` 400 with the engine's `detail` | the step can't run as sent | fix the step's `config` |
| 401 `Missing bearer token` / `Token validation failed` / `USER_NOT_IN_IAM` | sign-in problem (§3.1) | the user signs in to the Pivotly connector again |

## User phrasing → call

| User says | Call |
|---|---|
| "show me the order-intake workflow", "what does it do" | `get_by_slug` + `get_publication` |
| "which workflows do we have", "find the invoice workflow" | `list` (`search`) |
| "build a workflow that…", "add a step that…" | Build steps → Create / Update |
| "check this before saving", "is this valid?" | `validate_schema` (`validate_schema_as: "create"` or `"update"`) |
| "put it in the Finance folder" | P3: code from `config-item_functional-area` `list_published` → `update` `area` |
| "run it as the integration account" | P5: no `run_as_id`; offer `default_run_as_username` (exact username) → Update → Publish |
| "have this step write the records as user X", "skip the rules when the step saves" | P12: refuse, no card and no call; the Pivotly Portal or an administrator; no workaround ("run it as the integration account" stays P5) |
| "test the load_orders step" | Test a step (P6): `test_step`, else the sandbox run |
| "publish it", "make it live" | Publish a workflow |
| "run it", "run it and show me the result" | Run and follow (P8) |
| "did it work", "why did my run fail" | `list_runs` → `get_run` (`result_meta_data.error_message`) |
| "retry that run" | P8: `run`, not `retry_run` |
| "stop that run", "cancel it" | P8: `cancel_run` if it never started; else the stop switch |
| "turn the workflow off", "stop the webhook" | P2: `update` `enabled: false` (never delete) |
| "turn it back on" | P2: `update` `enabled: true` |
| "stop the nightly schedule" | P2: schedule trigger `enabled: false` → `update` → `publish` → `list_runs` |
| "delete the workflow" | P1: Delete (permanent), double confirmation |
| "clean up the test workflow" | P1: nothing is deleted unless the user asks to delete that workflow by name; offer Turn off |
| "which connectors can I use", "what fields does send need" | `list_connectors`, `get_connector`, `get_operation_schema` |
| "my workflow doesn't work", "access denied" | P9: Setup checklist → `references/access-troubleshooting.md` |

## Pitfalls

- **Draft vs publication:** runs execute the current publication; saving changes nothing that runs until the next publish; `run`'s `version` doesn't choose what runs (§1, §10.1, §14).
- **Update replaces `cfg_data`:** send the complete object every time; omitted keys, steps and triggers are lost; a new trigger id creates a new schedule (§6.1, §8.6, §6.5.3).
- **Save checks only structure:** there is no content validator; connectors, operations, fields and connections are only tried at run time (§6, tool listing). The one content check is the tool's `workflow.tool.md` G10 check of Pivotly data step data, and a whole `${…}` expression there is not checked (P12).
- **Update with an unknown id creates a workflow** (§8.6).
- **Delete is permanent:** the workflow and its publication go, schedules switch off at their next due time, and the slug can't be used again (P1, §8.7).
- **`enabled: false` doesn't stop `run`:** it only makes webhooks refuse new runs, and the publication stays active (P2, §10.1, §10.13).
- **Slugs longer than 100 characters** can be saved and published but never run (§6.2).
- **Manual runs carry no trigger data** (§6.7); a webhook run's input can't be resent by `run`.
- Keys of `pivotly_` steps that the operation's stored field list doesn't name are removed at save (§6.4.2).
- **Observed on dev 2026-10-26 (P7):** only the first start step runs; `switch` never routes; branch statuses and `Failed` gating aren't enforced; `foreach` reports `completed` despite body failures; `http` `response` sends `${…}` unresolved; script parameters don't arrive; data access is per `system`.
- **Observed on dev 2026-10-26 and 2026-10-28 (P8):** waits over 30 s end in `portal_unreachable` although the run goes on; `get_run` shows `pending` while executing; `retry_run` runs are never picked up; `cancel_run` doesn't stop an executing run.
- **Filtering `list` on `area`** failed with 500 and then 502s (2026-10-29, P3): group by `area` yourself.
- `get_run_logs` leaves out loop-inner steps and `memoryLogs` is always empty (§10.12).
