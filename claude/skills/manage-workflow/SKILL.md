---
name: manage-workflow
description: Find, read, list, create, update, disable (soft-delete), publish and run Pivotly workflows (config items whose cfg_data holds a graph of steps, each calling one operation of one connector, plus manual, webhook and schedule triggers), follow, retry and cancel their runs, read run logs, test one step and browse the connector catalog through the Pivotly MCP tool config-item_workflow. Use it whenever someone mentions a Pivotly workflow, an automation, a workflow run, step, trigger or connector, even without naming Pivotly, e.g. build a workflow that loads open orders and posts them to a webhook, add a step to order-approval, run it every night at 2, publish the workflow, why didn't my change take effect, run order-approval, did the last run succeed, cancel that run, test the load_orders step, which connectors can I use, Workflow is not published, Duplicate step ID, Circular dependency detected.
category: core
---

```skill
category: core
```

# Manage Pivotly workflows

Drive the whole workflow lifecycle through one MCP tool, `config-item_workflow`: author the definition, publish it, run it, follow its runs, test one step, and read the connector catalog that steps are built from.

`§` numbers cite the internal Workflow API reference (revision 2026-10-23-r2). That document is **not shipped** with this plugin; everything needed to act is below, in `references/connectors.md` (per-connector steps, verified live), `references/access-troubleshooting.md` (plain-language fixes for access, sign-in and connection errors) and `references/run-control.md` (testing a step, stopping a run, running again).

## Safety / confirmation policy

- **Only the MCP tool.** Every action goes through `config-item_workflow`. Never call the REST API, build URLs or use curl; REST paths below are citations only.
- **Never handle credentials.** Never ask for, accept or send tokens, client ids, client secrets or hosts. The tenant comes from the MCP request's `x-tenant-id` header; request headers are not tool inputs. Never put secrets in step config: reference a vault secret as `${secret:<slug>}` (§6.7) or a connection by slug.
- **Confirm every write and every execution.** `create`, `update`, `soft_delete`, `publish`, `run`, `retry_run`, `cancel_run`, `test_step` and `execute_operation` each get their own ⚠️ Review card, and the call happens only after the user approves that card. Every other operation is a read and may be called freely.
- **One approval covers one call, never a chain.** Stages: author (`create`, `update`, `soft_delete`) → publish (`publish`) → execute (`run`, `retry_run`, `cancel_run`, `test_step`, `execute_operation`). "Create it and publish it", "fix the step and run it" or "save and test" is two or three cards, each shown only after the previous result is on screen. "Create X" ends after `create`: report the saved result, then *offer* the next stage.
- **Never advance a stage unasked.** Saving never publishes and runs always execute the active publication (§1, §9). After a save, say that runs still use the old publication (or that none exists) and offer `publish`; never call it on your own.
- **Send exactly what the card shows.** Build the final payload first, resolve every gap (slug, connection, step fields) before the card, and send that payload unchanged after the yes.
- **Never guess ids, slugs or names.** Use an `id`, run `id` or `executionId` only when a tool result in this conversation returned it; a slug only when the user stated it or a result returned it. Take connector, operation and field names only from the catalog (`list_connectors`, `get_connector`, `get_operation_schema`), never from memory.
- **Read before update.** Read the workflow (`get` or `get_by_slug`) in this conversation before `update` or `soft_delete`, and use the `id` that read returned: `update` to an unknown id **creates** a new workflow with that id (§8.6).
- **Never retry a failed write or execution unasked.** `create`, `publish`, `run`, `retry_run`, `test_step` and `execute_operation` are not idempotent: each call stores or executes again. On an error, report it, propose a fix, and show a new card.
- **Report outcomes, not HTTP codes.** Several outcomes arrive as HTTP 200 with the intended status in the envelope (§4.4). A run's success is its `result`, never its `status` (§7.1).
- Every ⚠️ step renders the Review card with `show_widget`; Markdown only when that tool is unavailable or the call fails.

## Review card

Every ⚠️ step shows this card and waits for the reply. Never call the tool before it.

**Render procedure (required, in this order):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]` (platform `desktop` unless the client is mobile), silently.
3. Call `show_widget` with the HTML card below and a specific `title` such as `review_create_workflow_order_approval` or `review_run_order_approval`.
4. End the turn. Don't restate the card in prose (one short line at most). Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback. Never put `<details>` or HTML in the fallback.

**Plain words** (visible summary and All settings only; Markdown preview and JSON keep exact names)

| Source value | Say |
|---|---|
| trigger `type` `manual` / `webhook` / `schedule` | Manual start / Webhook ({methods}, or all methods) / Schedule ({cadence}) |
| trigger `enabled: false` | off |
| schedule `interval` N + `frequency` | every N {frequency} |
| schedule `cron_expression` | cron `{expression}` (shown as written) · {timezone, default UTC} |
| step `runAfter` `{ "a": ["Succeeded"] }` | after a succeeds; `{}` or absent → first wave |
| `config.onError` `stop` | stops the run if it fails; any other value or none → run continues |
| step nested in `actions` / `else` / `cases` / `default` | inside {parent} (true branch / false branch / case {case} / default) |
| `max_steps` N | up to N steps per run (default 200) |
| `execution_limits.enabled: true` + `max_queued_runs` N | webhook runs skipped while N are waiting |
| `defaults.pivotly_connection_slug` | default Pivotly connection {slug} |
| run `wait` `"true"` + `timeoutMs` N | wait up to N/1000 s for the result |
| run `wait` `"false"` | start and return at once |
| `enabled: false` on the workflow | disabled |

Connector, operation and field values are shown as written; explain them only with the catalog's `displayName`, `description` or `ui_schema.label`.

**Icon** (Tabler outline): workflow writes and `publish` → `ti-route`; `run` and `retry_run` → `ti-player-play`; `cancel_run` → `ti-player-stop`; `test_step` → `ti-flask`; `execute_operation` → `ti-plug`.

**Visible part per operation:**

| Operation | Title · subtitle | Summary (header row) | Settings line | Warning line | Proceed button |
|---|---|---|---|---|---|
| `create` | `name` (else slug) · "New workflow · {description or slug}" | "Step" \| "Connector · operation · runs after": one row per step, nested steps indented; then one row per trigger ("Trigger · {displayName}" \| plain trigger) | "Draft only, not runnable until published · {max_steps, default connection, execution_limits}" | "The slug {slug} is permanent and unique across all config-item types." Add "Schedule triggers are synced to the scheduler on save." when there are any. | Create workflow ↗ |
| `update` | `name` · "Update · version {v} → {v+1}" | as create; mark rows ` · new`, ` · changed`, ` · removed` against the stored `cfgData` | as create, then "Changed: {…}" naming every change outside steps and triggers | "Replaces the whole stored definition. Runs keep using publication {n} (or none) until you publish." Add "Re-enables the workflow." when `enabled: true` goes to a disabled one. | Update workflow ↗ |
| `soft_delete` | `name` · "Disable · version {v} → {v+1}" | "Setting" \| "Value": Slug, Enabled (Yes → No), Active publication | — | "Webhooks refuse it, but `run` still works and the publication stays active. Schedules are re-synced, not removed." | Disable workflow ↗ |
| `publish` | `name` · "Publish · saved version {v} → publication {n+1}" | "Setting" \| "Value": Slug, Saved version, Current publication (or none), Steps, Triggers, Enabled | "No checks run on publish; every call makes a new version." | "Every later run and webhook call executes this snapshot." | Publish workflow ↗ |
| `run` | `name` · "Run · publication {n}" (schedule-only: "Arm schedule · publication {n}") | "Setting" \| "Value": Slug, Publication, Wait, Step budget | "{wait plain words} · runs end after 30 min" | "The published steps really execute: their calls and writes happen." Schedule-only: "No run starts; the schedule is armed." | Run workflow ↗ (Arm schedule ↗) |
| `retry_run` | `name` · "Retry run · {short run id}" | "Setting" \| "Value": Original run, its result, Started | — | "Creates a new run with the original's trigger data, not pinned to a publication." | Retry run ↗ |
| `cancel_run` | `name` · "Cancel run · {short run id}" | "Setting" \| "Value": Run, Status now, Started | — | "A processing run is flagged and finished as canceled by the engine." | Cancel run ↗ |
| `test_step` | `{step_id}` · "Test step · saved draft of {slug}" | "Setting" \| "Value": Step, Connector · operation, Input keys | "Saved draft, not the publication · 30 s limit" | "The step really executes: HTTP calls are made and records are written. Nothing goes to run history." | Test step ↗ |
| `execute_operation` | `{connectorName} · {operationName}` · "Run operation · connection {connectionSlug}" | "Setting" \| "Value": one row per `params` key | "30 s limit" | "Executes the operation for real with that connection." | Run operation ↗ |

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
    <span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">{Step or Setting}</span><span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">{Connector · operation · runs after, or Value}</span>
    <span style="color:var(--text-secondary)">{Label}</span><span style="font-weight:500">{plain value}</span>
  </div>
  <p style="font-size:13px;color:var(--text-secondary);margin:14px 0 0">{settings line}</p>
  <p style="font-size:13px;color:var(--text-warning);margin:6px 0 0">{warning, one line}</p>
  <div style="display:flex;gap:8px;margin-top:14px">
    <button onclick="sendPrompt('Yes, {operation} {target}')">{Proceed button text}</button>
    <button onclick="sendPrompt('I want to change something in {target}')">Request changes ↗</button>
  </div>
</div>
<details class="rc-panel"><summary>All settings</summary>
  <p class="rc-group">{Group: Identity, Steps, Triggers, Run settings, Request}</p>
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
- **All settings:** every value, nothing left out, one label | value row each, grouped: Identity (slug, name, description, full_path, enabled, area, id), Steps (per step: id, displayName, connector, operation, every `config` key and value, runAfter, onError, nested steps), Triggers (per trigger: id, type, enabled, every `config` key), Run settings (`variables`, `max_steps`, `execution_limits`, `defaults`, other stored keys), Request (`wait`, `timeoutMs`, `version`, `max_steps`, `step_id`, `input_data`, `connectionSlug`, `params`, run `id`).
- **Markdown preview:** rendered tables, exact names in `<code>`: one for steps (`id`, `connector`, `operation`, `runAfter`, `config`), one for triggers (`id`, `type`, `enabled`, `config`), one key | value table for the rest. "—" for unset.
- **JSON:** the exact `{ "operation", "args" }` that will be sent.

Example visible part (create): `ti-route` · "Order approval" · "New workflow · Approves open orders"; rows load_orders → "pivotly_data · read · first wave", is_express → "logic · condition · after load_orders succeeds", Trigger · Manual → "Manual start"; settings "Draft only, not runnable until published · up to 200 steps per run"; warning about the permanent slug; buttons "Create workflow ↗" and "Request changes ↗".

**Markdown fallback (only when the render procedure can't run):**
> **{Target display name}**
> {What happens} · {description}
>
> | Step | Connector · operation · runs after |
> |---|---|
> | {Label} | **{plain value}** |
>
> {settings line} · {warning}
>
> Reply **yes** to {proceed action}, **change** to adjust something first, or **show settings** / **show markdown** / **show JSON** to see more.

On request: settings as a two-column Markdown table (Setting | Value), markdown as Markdown tables with exact names in backticks, JSON in a fenced `json` block. Writes without steps use the header "Setting | Value".

## Mental model

- A **workflow** is a config item (`item_type` `workflow`) with an `id` (UUID) and a `slug` unique across **all** config-item types, soft-deleted ones included, and permanent once saved (§1, §6.2). Its `cfg_data` holds **steps** (each calls one **operation** of one **connector**: HTTP, database, Pivotly data, AI prompt, or `logic` control flow) and **triggers** (manual, webhook, schedule).
- **Author** (`create`, `update`) stores a draft; each save bumps `version`. Saving checks **only structure** (step and trigger ids, `runAfter` references and cycles, inline credentials, `execution_limits`), never connectors, operations or field values (§6.3).
- **Publish** copies the saved `cfg_data` verbatim into a new immutable **publication** (1, 2, …); the latest is the **active** one (§9).
- **Run** executes the **active publication**, never the draft; a workflow whose only triggers are schedules is **armed** instead (§10.1). Runs move `pending` → `processing` → `complete`; the outcome is in `result` (§7).
- **Test a step** (`test_step`) executes one step of the **saved draft** for real, without a run (§10.6). Webhook trigger selection also reads the draft (§10.14).
- **Disable** (`soft_delete`) only sets `enabled: false`: the workflow stays listed and published, `run` still works, only webhooks refuse it. Nothing removes a workflow or a publication (§8.7).
- The **catalog** (connectors → operations → fields) is the only source for step `connector`, `operation` and `config` names (§10.8–§10.12).

## Prerequisites and permissions

- The Pivotly MCP connector must be connected and signed in. On a 401 (for example `meta.code` `USER_NOT_IN_IAM`, "Authenticated user was not found in IAM"), ask the user to reconnect the connector; never retry with other credentials.
- Permissions (§3.2): `workflow:list` (`list`), `workflow:view` (`get_by_slug`, `get`, `get_publication`, `list_runs`, `execute_operation`), `workflow:create` (`create`), `workflow:change` (`update`), `workflow:delete` (`soft_delete`), `workflow:publish` (`publish`), `workflow:run` (`run`, `test_step`), `workflow-execution:view` / `:run` / `:cancel` (`get_run` / `retry_run` / `cancel_run`), `log:view` (`get_run_logs`), and `workflow:create` **or** `workflow:change` for the catalog reads. A 403 body is `{"error":"Authorization failed. You don't have access to perform this action."}` (not an envelope): name the missing permission and stop.
- Connections and vault secrets are managed outside this tool. Find connection slugs with the read-only tool `config-item_connection`: `list_by_connector` (`connectorName`) lists live connections of one connector, `get_connection` (`slug`) checks one. The `connectorName` is the step field's `runtime_schema.connection_type` when set (`pivotly` for every `pivotly_*` connector), otherwise the step's connector name (`postgres`, `email`, …). Use only connection slugs that lookup returned, the user named or an existing step already uses, and only secret slugs the user names.

## Tool: `config-item_workflow`

Call shape: `{ "operation": "<one of 20>", "args": { … } }`. `operation` is required; `args` defaults to `{}` and accepts only the keys below (unknown keys are refused). The listing has **no `annotations` and no `outputSchema`**: side effects come from the reference doc, and results are the raw API response, with the body shapes given per operation. Each result's text is `upstream_status: <HTTP status>` on the first line, then the raw body; `isError` is `true` when the HTTP status is not 2xx **or** the envelope has `error: true` (so `run`'s HTTP-200 / envelope-422 `NOT_PUBLISHED` is an error, while `cancel_run`'s envelope-400 no-op with `error: false` is not). Read the result before chaining, and always check the envelope's `status`, `error` and `message`.

| Operation | § (REST, citation only) | Required args | Optional args | Side effects |
|---|---|---|---|---|
| `get_by_slug` | §8.2 | `slug` | — | read |
| `get` | §8.3 | `id` (UUID) | — | read |
| `list` | §8.4 `GET /v3/config-items/workflow` | — | `fetchType`, `page` (≥ 0, default 0), `pageSize` (1–100, default 25), `slugContains`, `search`, `sortModel`, `filterModel` | read |
| `create` | §8.5 | `data` | `parameters` (must not carry `id`) | ⚠️ writes a draft |
| `update` | §8.6 | `id`, `data` | `parameters` (`id` = `args.id`) | ⚠️ replaces the draft |
| `soft_delete` | §8.7 | `id` | `data`, `parameters` | ⚠️ disables |
| `publish` | §9.1 | `slug` | — | ⚠️ goes live, new version each call |
| `get_publication` | §9.2 | `slug` | — | read |
| `run` | §10.1 | `slug` | `wait`, `timeoutMs`, `version`, `max_steps`, `_meta` | ⚠️ executes the publication |
| `list_runs` | §10.2 | `slug` | `page` (≥ 1, default 1), `limit` (1–100, default 10) | read |
| `get_run` | §10.3 | `slug`, `id` (run id) | — | read |
| `retry_run` | §10.4 | `slug`, `id` | — | ⚠️ creates a new run |
| `cancel_run` | §10.5 | `slug`, `id` | — | ⚠️ cancels a run |
| `test_step` | §10.6 | `slug`, `step_id` | `input_data` | ⚠️ executes one step for real |
| `list_connectors` | §10.8 | — | — | read |
| `get_connector` | §10.12 | `name` (connector) | — | read |
| `get_operation` | §10.10 | `connectorName`, `operationName` | — | read |
| `get_operation_schema` | §10.9 | `connectorName`, `operationName` | — | read |
| `execute_operation` | §10.11 | `connectorName`, `operationName`, `connectionSlug` | `params` (object, default `{}`) | ⚠️ executes the operation |
| `get_run_logs` | §10.13 | `executionId` (run id, RFC 9562 UUID) | — | read |

**Arg rules** (from the tool schema; names exactly as listed):
- `slug`: for `run`, `list_runs`, `get_run`, `retry_run`, `cancel_run`, `test_step` it must match `^[a-z0-9_-]+$`, 1–100 characters; for `get_by_slug`, `publish`, `get_publication` any non-empty string.
- `id`: config-item id for `get` / `update` / `soft_delete` (no UUID check by the API: a non-UUID returns 500); run id for `get_run` / `retry_run` / `cancel_run` (RFC 9562 UUID, else 400 `Invalid UUID`).
- `fetchType`: `list` | `paginated`. `sortModel`, `filterModel`: JSON **strings** (§5.2, Shared mechanics).
- `data` (create / update / soft_delete): `id`, `slug` (1–255), `item_type` (1–100), `cfg_data` (object), `name` (≤ 255), `description` (≤ 1000 or null), `full_path` (≤ 500), `parent_item_id` (UUID, not used by workflows), `enabled` (boolean or null), `version` (ignored), `area` (array of string). No other keys.
- `wait`: string or boolean (sent as `"true"` / `"false"`); `timeoutMs`: number (also accepts string or boolean; not validated by the API); `max_steps`: integer > 0; `_meta`: `{ callChain?: [{ slug, execution_id? }] }`, sent only by a parent workflow; never set it yourself.
- `step_id`: non-empty string. `input_data`: any value (object expected). `params`: object.

### Read operations (no confirmation)

- **`list`** (§8.4): the one way to find workflows. Paginated rows (camelCase) plus `pagination { page, page_size, total_records }`; disabled and deleted rows included. `search` matches name or slug; `%` and `_` act as wildcards. For "which are disabled / mine / in a folder", send `filterModel` as a JSON string, e.g. `"{\"items\":[{\"field\":\"enabled\",\"operator\":\"is\",\"value\":false}]}"`; several items combine with AND. Fields are camelCase row keys: `enabled`, `isDeleted`, `name`, `slug`, `description`, `fullPath`, `createdBy`, `modifiedBy`, `createdAt`, `modifiedAt` (verified live 2026-10-29). ⛔ Never filter on `area`: it fails with 500 `Failed to fetch config items` and the next calls get 502 for a while; for folders, list and group by `area` yourself. ⚠️ An unknown field or malformed JSON is **ignored silently** and returns every workflow: use only those names, and when the total equals the unfiltered total, say the filter may not have applied. Add `fetchType: "list"` to get every row at once. (The doc's §8.1 column filter is not a tool operation: `list` returns the same rows.)
- **`get_by_slug`** (§8.2) / **`get`** (§8.3): one camelCase record (`id`, `slug`, `name`, `version`, `enabled`, `isDeleted`, `cfgData`, `area`, …), disabled ones included. Errors: `workflow with slug "<slug>" not found`; `Config item not found`; `Config item type mismatch: expected workflow, got <type> not found` (the id is another item type).
- **`get_publication`** (§9.2): `{ workflow_slug, version, snapshot_hash, source_cfg_version, published_by, published_at, entrypoint_node_id, trigger_kind, operation_refs, workflow_pub_id }`. **`data: null` with `Workflow has no active publication`** (HTTP 200) means never published, **or no such slug**. `source_cfg_version` is the config-item `version` that was published: when the record's `version` is higher, something was saved after the last publish (possibly only a disable).
- **`list_runs`** (§10.2): `data { executions[], total, page, limit }`, most recent first. Each execution: `id`, `workflow_id`, `status`, `result`, `error_message`, `started_at`, `ended_at`, `requested_to_start_at`, `workflow_version` (here: the config-item version the publication came from), `duration`, `item_slug`, `item_name`, retry lineage (`retry_of_run_id`, `retry_count`, `max_retries`, `retry_reason`); `trigger_data`, `config`, `metadata`, `result_data` are always `null` in the list. Empty, null and 0 values are omitted. A non-workflow slug returns an empty list.
- **`get_run`** (§10.3): the execution with payload fields, plus `workflow_version` (the **publication** version run; `null` for a retry), `snapshot` (the `cfg_data` executed), `definition { workflow_pub_id, version, source_cfg_version, snapshot }`, and `step_logs[]`: StepNode `{ id, step_id, step_name, step_type (action | loop | condition | switch | trigger), connector_type, step_order, status (pending | running | complete), result (success | warning | error | skipped | canceled | null), started_at, ended_at, duration, detail (input and error detail), result_data (output), result_meta_data, connector_request (always null) }`; loops add `iterations[]` and `summary { iterations_count, total_items, terminated_by }`; condition / switch add `evaluated_branch` and `branches`. **A failed step's reason is in `result_meta_data.error_message`** (`detail` is usually `null`), and loop iterations are `iterations[] { iteration_index, result, steps[] }`. Errors: `Execution not found`, `Execution not found for this workflow`.
- **`get_run_logs`** (§10.13): `data { memoryLogs[], stepLogs[] }`. `stepLogs` is a flat list of step rows with raw `status` / `result` values, **excluding steps inside loop iterations** (use `get_run`). `memoryLogs` exist only on the server instance that ran the request and vanish on restart; empty is normal. An unknown id returns empty arrays.
- **Catalog** (§10.8–§10.12), ordered by name, active entries only:
  - `list_connectors` → ConnectorDefinition[] `{ name (the step's connector), displayName, description (always ""), status, executorType, authType, authTypes, configs { icon…, category, documentation_url, connectionFields, auth_config } }`. `authType` is derived from the executor type and never reports OAuth or Pivotly auth.
  - `get_connector` (`name`) → the connector plus `operations[] { name (the step's operation), displayName, description, config { fields, output_schema, error_code_slugs }, schema (same as config) }`. 404 `Connector not found`.
  - `get_operation` → one operation in that shape. 404 `Connector operation not found`.
  - `get_operation_schema` → `{ fields: CatalogField[], requiredGroups? }`. CatalogField: `connector_name`, `field_slug`, `semantic_type` (§7.3), `source` (may carry `location`), `runtime_schema { location, required, expression_allowed, type?, min?, max?, default?, enum?, connection_type?, dynamic_options? }`, `ui_schema { label, help_text, order, … }`. `requiredGroups` (only when defined): each inner list needs **at least one** field set. 404 `Operation not found`. Catalog read failure: 500 `INTERNAL_ERROR`.

### Authoring operations (⚠️ confirm each)

**`create`** (§8.5), permission `workflow:create`. `args.data`:

| Field | Req | Notes |
|---|---|---|
| `slug` | ! | New slug: `^[a-z][a-z0-9_-]{0,99}$` (1–100 characters, starts with a letter; longer slugs save but can never run). Unique across all config-item types. |
| `item_type` | ! | `"workflow"` |
| `cfg_data` | ! | A JSON object (`{}` accepted); see cfg_data |
| `name` | ? | ≤ 255; default the slug |
| `description` | ? | ≤ 1000 or null |
| `full_path` | ? | ≤ 500; default the slug |
| `enabled` | ? | default `true` |
| `area` | ? | Functional Area slugs, each published and active; default `[]`. On create, ask once (Create a workflow, step 2) |
| `id`, `version` | ✗ | Never send `id` (here or in `parameters`); `version` is ignored (→ 1) |

Returns HTTP 201, snake_case record (`id`, `slug`, `version` 1, `enabled`, `cfg_data` as stored after rewrites, …) and `meta { action: "insert", id, slug, version, item_type, scheduleSync }`. Not idempotent: a second call fails on the slug. Creating does not publish.

**`update`** (§8.6), permission `workflow:change`. `args.id` = the id from your read. `args.data` uses the create schema, so `slug` (= the stored slug), `item_type` (`"workflow"`) and `cfg_data` are **required every time**.
- `cfg_data` **replaces the stored definition wholesale** (no merge): take the full `cfgData` you read, change it, and send all of it.
- `name`, `description`, `full_path`, `enabled`: absent keeps the stored value. Only `description` can be cleared (`null` or `""`). Never send `null` for `name`, `full_path` or `parent_item_id` (400); `enabled: null` or a blank `name` / `full_path` fails with 409 `23502`.
- `area`: absent keeps; an array replaces; `[]` clears.
- `version` ignored; the stored version goes +1. **No concurrency check: last writer wins.**
- Updating a disabled workflow keeps `enabled` unless you send `enabled: true`. An unknown `id` creates a new workflow with that id (`meta.action` `insert`).
- Returns HTTP 200, same shape as create with `meta.action` `update`.

**`soft_delete`** (§8.7), permission `workflow:delete`. Send only `args.id` unless the user asks for more. Sets `enabled: false` and bumps `version`; `is_deleted` stays `false`. A `data.cfg_data` in the body **replaces** the stored definition, so never send one here. The structural checks S2–S6 rerun on the stored definition: a workflow whose stored steps now fail them cannot be disabled until fixed. Re-enable with `update` sending `enabled: true` (and the full required data).

**Save errors** (create, update, soft_delete; fix the payload, new card):

| Message / code | Cause and fix |
|---|---|
| `Duplicate trigger ID: <id>` / `Duplicate step ID: '<id>'` | S1 / S2: make ids unique |
| `Step '<id>' references non-existent step '<ref>' in runAfter` | S3: `runAfter` keys must be top-level step ids; `runAfter` must be an object, never an array |
| `Circular dependency detected: <a> → <b> → <a>` | S4: break the cycle |
| `Step '<id>' uses inline Pivotly credentials (client_id/client_secret) — this is no longer supported. …` | S5: remove the credentials; set `config.connection.slug` or the workflow default connection |
| `execution_limits must be an object`, `execution_limits.enabled must be a boolean`, `execution_limits.max_queued_runs must be a positive integer (>= 1)`, `execution_limits.max_concurrent_runs must be a positive integer (>= 1)` | S6 |
| 409 `23505` `Slug "<slug>" already exists. …` | Slug taken by a workflow (soft-deleted included): pick another or `update` the existing one |
| 400 `22023` `Slug "<slug>" already exists with item_type "<type>"; cannot save as "workflow".` | Slug taken by another item type: pick another |
| 400 `22023` `Slug mismatch for id <id> (existing="<old>", provided="<new>")` | Slugs are immutable: send the stored slug |
| 400 `22023` `Unknown or unpublished Functional Area(s): <slugs>. Code: FA_NOT_PUBLISHED` | An `area` entry (sent, **or stored when not sent**) is not a published, active Functional Area: ask the user, then send `area` without it |
| 409 `23514` | Slug fails `^[a-z][a-z0-9_-]{0,127}$` |
| `ID should not be provided for creation. Use PATCH for updates.` / `ID mismatch between URL and body.` | Remove `id` on create / make ids equal on update |
| 500 `Internal server error` | Often a `null` entry in `steps[]` or `triggers[]`: remove it |

The tool runs S1–S6 and the `null`-step check itself before calling the API, so those failures arrive as tool input-validation errors naming the field path and rule, e.g. `args.data.cfg_data.steps.1.id: Duplicate step ID: 'a' (doc §6.3 S2)`. Nothing was sent or stored; fix and show a new card.

### Publish (⚠️ confirm)

**`publish`** (§9.1), permission `workflow:publish`. No body. Copies the stored `cfg_data` **verbatim, with no validation**, into a new publication that becomes active at once; runs already started keep theirs. Every call makes a new version, even with no change. Disabled workflows publish too. Returns `{ workflow_slug, version, workflow_pub_c_id }`, `message` `Workflow published` (`workflow_pub_c_id` is the same value as `workflow_pub_id` in `get_publication`). Errors: 404 `WF_NOT_FOUND` `Workflow not found`.

### Run and follow (⚠️ confirm `run`, `retry_run`, `cancel_run`)

**`run`** (§10.1), permission `workflow:run`. Decisions in order: recursion guard (`_meta`) → lookup by slug → schedule-only check → concurrency cap (default 3 pending + processing runs) → start against the active publication.
- `wait` default `"true"` waits up to `timeoutMs` (default 60000, clamped 0–180000; `0` returns at once). **Send `timeoutMs` ≤ 25000** (or `wait: "false"`) and poll `get_run` afterwards: the MCP server gives every downstream call 30 s, so a longer wait ends in `downstream call failed: portal_unreachable` although the run was created and keeps going (verified live).
- `version` only picks the config-item version used for the pre-run decisions; it **never changes what runs**. A non-integer returns 500.
- `max_steps` overrides `cfg_data.max_steps` for this run (default 200). Every other body key is ignored: **manual runs get no trigger payload**, so `${trigger_data.…}` is empty.
- Disabled workflows still run.

| Result (HTTP 200 unless stated) | Envelope `status` | `data` / meaning | Next |
|---|---|---|---|
| Started, or wait timed out | 202 | `{ execution_id, status: "running" }` | poll `get_run` with that id |
| Finished, not success or no response | 202 | `{ execution_id, status: "complete", result, message }` | report `result`; on `error` read `get_run` |
| Finished with `success` and a response step | the response's `statusCode` | `{ statusCode?, headers?, body? }` | report. ⚠️ Observed live (dev, 2026-10-26): manual runs with an `http` `response` step still returned the plain 202 row above |
| Schedule-only workflow armed | 202 | `{ workflow_slug, scheduled: true, published_version, schedule_sync }`, `Schedule armed. …` | report; no run started |
| Schedule-only, not published | 422, `error: true` | `meta.code` `NOT_PUBLISHED` | offer publish |
| Not published (normal path) | HTTP **409** | `error_code` `NOT_PUBLISHED`, `Workflow is not published` | offer publish |
| Concurrency cap | 429, `error: true` | `Concurrent execution limit reached` | wait for runs to finish, ask before retrying |
| Recursion guard | 422, `error: true` | `meta.code` `RECURSION_DEPTH_EXCEEDED` / `SELF_OR_CYCLIC_CALL` | stop |
| No such slug | HTTP 404 | `NOT_FOUND` | check the slug |

A 500 while waiting (`…(<run id>): <reason>` or `Failed to fetch execution context`), or a tool error `downstream call failed: portal_unreachable` on `run`, happens **after** the run was created: it keeps going. Follow it with `list_runs` / `get_run`; never run again. The same `portal_unreachable` on a read is a slow Portal: wait a moment and read again (reads are safe to repeat).

**`retry_run`** (§10.4), permission `workflow-execution:run`. Creates a **new** run copying the original's trigger data and configuration (`retry_of_run_id`, `retry_count` + 1, `retry_reason` `Manual retry requested`); the original is unchanged. The new run is **not pinned to a publication**; ⚠️ whether the engine picks it up is deployment-dependent, and one never picked up stays `pending` and counts toward the cap. Returns the new execution: check it with `get_run`. Error: 500 `Failed to retry execution`. ⚠️ On the current engine a retry is **never** picked up (verified 2026-10-26 and 2026-10-28; it is created without a publication): don't offer `retry_run`; offer `run` instead, and `cancel_run` any retry already made. See `references/run-control.md`.

**`cancel_run`** (§10.5), permission `workflow-execution:cancel`. `pending` → canceled at once (`complete` / `canceled`); `processing` → `cancel_requested`, finished as canceled by the engine (timing not documented); already `complete` or `cancel_requested` → HTTP 200, envelope `status` 400, **`error: false`**, `data.error` `Execution is already terminal or not cancelable` (harmless; report it as "nothing to cancel"). **Always verify with `get_run`** before saying it stopped. ⚠️ On the current engine a run shows `pending` while it executes, so cancelling an executing run only marks the record: the run keeps going and ends `success` (verified 2026-10-28). `cancel_run` reliably stops only runs that never started (for example stuck retries). To stop an executing run, use the stop-switch pattern in `references/run-control.md`.

### Test a step (⚠️ confirm)

**`test_step`** (§10.6), permission `workflow:run`. Runs one step (nested ones too) from the **saved draft**, not the publication, so save first. No run is created and nothing is logged, but **side effects are real**. 30 s limit.
- `input_data` (default `{}`) becomes the step's context, available as `${trigger_data.…}` and as top-level names. ⚠️ Engine-defined: when the step has `runAfter`, `input_data` is non-empty, has none of the dependency ids as keys, and the config refers to `<firstDependency>.data`, it is wrapped as `{ "<firstDependency>": { "data": <input_data> } }`, so a dependency's output can be pasted directly.
- Returns `data` = the step's output (`{}` when none).
- Errors: 404 `Workflow not found: <slug>` / `Step <step_id> not found in workflow <uuid>` (engine examples); 500 `Failed to execute step` (**the specific reason is not returned**; check config against `get_operation_schema`); 500 `Step execution timed out. …`; 503 `Workflow engine is unavailable` (tell the user; don't loop).
- **404 with the bare message `not found`** (no slug or step named) for every slug and step means the engine's step-test route is unavailable in this environment (seen on dev, 2026-10-26; the Portal's step Test button fails the same way). Say step testing is unavailable here, don't retry, and offer the **sandbox run** in `references/run-control.md`: the step plus mocks of the steps it reads, as a separate `<slug>-steptest` workflow, so the real one is untouched.

### Execute a catalog operation (⚠️ confirm)

**`execute_operation`** (§10.11), permission `workflow:view`. The platform's dropdown-population call: runs `operationName` of `connectorName` with the connection `connectionSlug` and `params`, 30 s limit, and returns the operation's result data. It **executes for real**. ⚠️ Whether the engine handles it is engine-defined: an engine error ends in 404 (`<engine text> not found`, `Operation execution failed (<status>) not found`) or 500 `Internal server error`; when every call fails this way, treat it as unavailable. `connectionSlug is required not found` means the slug was missing.

## Not available through this tool

- **Webhook triggering** (§10.14, §10.15): external systems call it with client credentials; there is no tool operation. You can author webhook triggers (cfg_data) and explain their behaviour, but never ask for or handle client ids or secrets.
- **The live run event stream** (§10.7): not exposed. Follow runs by polling `get_run`.
- Log export and clearing, connector installation, queue and job-schedule administration, and the AI authoring assistant are out of scope (§13).

## cfg_data

No schema validates `cfg_data`; it must be a JSON object. Unknown keys are stored and published unchanged (§6.3).

| Key | Type | Notes |
|---|---|---|
| `steps` | Step[] | The graph. Structural checks only. |
| `triggers` | Trigger[] | Entry points. Absent or empty with non-empty `steps`: replaced on create/update by one manual trigger `{ id: <uuid>, displayName: "Manual", type: "manual", enabled: true, config: { type: "manual" } }`. |
| `variables` | object | Copied onto each new run (`{}` when absent). ⚠️ Whether runs put them in expression scope is engine-defined; the step test does not. |
| `max_steps` | integer > 0 | Step budget, default 200; other values ignored at run time |
| `execution_limits` | object | `{ enabled?: boolean, max_queued_runs?: integer ≥ 1 \| null, max_concurrent_runs?: integer ≥ 1 \| null }`. With `enabled: true` and `max_queued_runs` N, a webhook run is **skipped** (result `skipped`, `MAX_QUEUED_EXCEEDED`) while N runs are `pending`. ⚠️ Enforcement of `max_concurrent_runs` is not determinable. |
| `defaults` | object | Workflow-level step defaults, e.g. `{ "pivotly_connection_slug": "pivotly-connection" }`: `defaults.pivotly_connection_slug` names the Pivotly connection used by Pivotly connector steps that name none. Not validated. |
| `parent_workflow_id` | string | Stored only |

**Structural checks at save** (top-level steps only; nested steps are not checked), first failure wins: S1 unique trigger ids (missing ids generated); S2 unique step ids; S3 every `runAfter` key is a top-level step id; S4 no `runAfter` cycle; S5 no inline `client_id` / `client_secret` (or `oauth.client_id` / `oauth.client_secret`) in Pivotly-executor steps; S6 `execution_limits` shape. **Check these yourself before the card.**

**Other save rewrites:** schedule trigger configs are normalized (below); for a step whose `connector` starts with `pivotly_` and has an `operation`, keys under `config.body`, `config.query`, `config.headers`, `config.path` that the operation does not declare there are removed.

### Step (§6.4)

| Key | Req | Notes |
|---|---|---|
| `id` | ! | Unique among top-level steps; used in `runAfter`, `${<id>…}` and logs. Not a reserved name (below). |
| `displayName` | ? | Label |
| `connector` | ! | Catalog connector `name`. Unknown names fail only at run time (`Connector '<name>' not found`). |
| `operation` | ! | Catalog operation `name`; unknown names fail only at run time |
| `config` | ? | Operation inputs, placed by location (below); also `config.onError` (`stop` ends the run on failure; anything else, `retry` included, continues) and `config.connection`: `{ slug, connectionId? }` or the slug as a plain string (both verified live; the Portal stores the string). With neither, Pivotly steps use `cfg_data.defaults.pivotly_connection_slug` (verified live). |
| `runAfter` | ? | Object: upstream step id → allowed statuses. Absent or `{}`: first wave. |
| `actions` | ? | `logic` `condition`: true branch; `foreach` / `do_while`: loop body |
| `else` | ? | `{ actions: Step[] }`: `condition` false branch |
| `cases` / `default` | ? | `switch`: `[{ case, actions }]` / `{ actions }` |
| `position`, `triggeredBy` | ? | Editor only |

`step_id`, `connector_slug`, `operation_slug`, `connection_slug`, `errorStrategy` and `retryPolicy` have **no effect**; never use them.

**Where field values go in `config`** (§6.4.1), from `get_operation_schema`: a field's location is `source.location` if present, else `runtime_schema.location`. Location `path` or `query` → `config.<location>.<field_slug>`. Any other location: if two or more fields share it → `config.<location>.<field_slug>`; if only one has it → flat at `config.<location>`. No location → `config.<field_slug>`. Expressions are allowed where `runtime_schema.expression_allowed` is `true`. Required fields (`runtime_schema.required`) and `requiredGroups` are **not checked at save**; check them yourself.

**Per-connector detail: read `references/connectors.md`** before building or fixing a step. It gives the connection to look up for each connector, where dropdown values come from (domains, systems, data views, prompts, reports, scripts, workflows), the `config` placements and `${<id>}` output shapes that live runs confirmed for every connector (or marks them catalog only), the options that behave differently from their labels (`http` `timeout`, `retries`, `contentType`, `pivotly_data` `record_status`, `latency`), the operations that are broken (`switch`, `pivotly_ingest` `create_ingest_batch`, `pivotly_transactions` get by id, script parameters), database parameter syntax, and what each step `error_message` means.

**Step output** (`${<id>}` and `get_run` `result_data.output`) is the operation's output **itself**, never wrapped in `data` or `body` (an `http` `request` step's output is the response body). The catalog `output_schema` is usually just `{"type":"object"}` and is wrong for `http` `request`; take shapes from `references/connectors.md` or from a run's `get_run`.

**`runAfter` statuses** (§6.4.2): any step `Succeeded` / `Failed`; `condition` `true` / `false`; `switch` a `case` value or `default`; `foreach` `completed`; `do_while` `condition_false` / `max_iterations`. A step runs once every key has one of its statuses; ready steps run concurrently, wave by wave. A step whose dependencies can never be met **never runs and is not logged**. ⚠️ Engine-defined.

⚠️ **Observed live (dev, 2026-10-26), contradicting the reference; recheck before relying on them:**
- **Only the first start step runs.** Of the top-level steps with an empty or absent `runAfter`, only the first in `steps[]` runs, plus the steps chained after it. Every other start step is skipped **silently** (not logged; the run still ends `success`), with or without `triggeredBy`. Give every workflow **exactly one** start step and chain everything else from it with `runAfter`. For work that should run side by side (independent branches, several integrations), nest it as sibling steps in the `actions` of one always-true `condition` (`"expression": "${True}"`): nested siblings all run, a failing one doesn't stop the others, and nested `runAfter` between siblings works (verified live).
- **`switch` never routes.** `evaluated_branch` stays `null` and no case or default step runs, whichever shape (`cases` on the step, in `config`, or both). Use a chain of `condition` steps instead.
- **Branch statuses are not enforced.** Steps gated on `condition` `true` / `false` or on a `switch` case / `default` all ran regardless. Put branch work **inside** `actions` / `else.actions` (that routing works) rather than gating top-level steps on `true` / `false`.
- **`Failed` gating does not fire.** After a step failed, neither its `["Failed"]` nor its `["Succeeded"]` dependents ran. Don't design error-handling paths with `runAfter`; `config.onError: "stop"` does end the run with `result` `error`.
- `foreach` reports `completed` even when its body failed (`result` `error` on the loop step, `loop body failed in N step(s)`); dependents gated on `completed` still run.

**`logic` operations:** `condition`, `switch`, `foreach`, `do_while` (no `parallel`). `foreach` iterations: `maxIterations` or 10,000 at most; `do_while`: default 1,000, max 10,000.

### Triggers (§6.5)

`{ id?, type (manual | webhook | schedule), displayName?, enabled?, config?, position? }`. A workflow whose triggers are **all** schedules, with at least one not `enabled: false`, is **schedule-only**: `run` arms it instead of running.
- **manual:** `config: { "type": "manual" }`.
- **webhook** (read from the **saved draft**): `config.methods` (or `http_methods`, `method`; string or array, case-insensitive, from `GET`, `HEAD`, `POST`, `PUT`, `PATCH`, `DELETE`; none valid → all six), `responseMode` (`last_node`: reply with the run's final output), `responseCode` (default 200), `responseHeaders`, `responseContentType`, `responseData` (`none`: empty body). The trigger must be `enabled` to match; a disabled workflow refuses webhooks.
- **schedule:** send either `interval` (≥ 1) + `frequency` (`seconds`, `minutes`, `hours`, `days`, `weeks`, `months`) or `cron_expression` (6 fields with seconds, or 5); `interval` + `frequency` wins. Also `timeZone` / `timezone` (default `UTC`), `startDateTime` / `start_date`, `endDateTime` / `end_date` (must be later than now and the start), `max_executions`, `retry_policy { max_retries?, retry_delay? }`, `connection`. `enabled: false` disables the schedule.
  - Stored normalized: `{ type: "schedule", cron_expression, timezone, start_date?, end_date?, max_executions?, retry_policy?, connection?, interval?, frequency? }`; other keys dropped. Cron from interval N: seconds `*/N * * * * *`; minutes `0 */N * * * *`; hours `0 0 */N * * *`; days `0 0 0 */N * *`; weeks `0 0 0 * * <weekday of start>` (N ignored); months `0 0 0 <day of start> */N *` (weekday and day from the start date in the **server's** time zone).
  - Normalization never fails a save: on bad input the config is kept **as sent** and may then be skipped by the sync.
  - After every save, `meta.scheduleSync` `{ upserted, deleted, skipped[{ triggerId, reason, details }] }` reports the scheduler sync. `reason` `missing_cron` (no usable cron) or `invalid_cron` (does not parse, or fires more often than every 10 s). `{ error }` means the sync failed but the save succeeded. **Always report skipped schedules.** A config that failed normalization (for example an `endDateTime` in the past) is kept as sent and then shows up as `missing_cron`: name the real cause. Setting a schedule trigger to `enabled: false` still reports it under `upserted`; to stop a schedule, save `enabled: false`, then publish (its own card), and confirm with `list_runs` after the next fire time. Verified live: an armed `interval` 15 `minutes` schedule fired on the quarter hour and ran the publication. ⚠️ Whether the scheduler starts runs before a publication exists is not determinable; scheduled runs need a publication.

### Expressions (§6.7)

String values in step `config` may embed `${…}`, resolved when the step executes:
- `${<stepId>}` / `${<stepId>.a.b[0].c}`: a prior step's output (type preserved when the whole value is one reference).
- `${trigger_data.<path>}`: the webhook payload (`method`, `content_type`, `headers`, `body`, `query`, `path`, `path_segments`, `timestamp`, `auth_context`); empty on manual runs.
- `${item}`, `${item.<path>}`, `${index}`: current element and 0-based index in `foreach` / `do_while`.
- `${secret:<slug>}`: a vault secret, never logged.
- Anything else is evaluated (operators, comparisons, property access) with `item`, `index`, `steps` (all outputs by step id) and primitive outputs in scope; use `steps["<id>"]` for object outputs or ids with `-`.
- Not supported: `${trigger.<field>}`. Max 10,000 characters. **A failed expression is not an error**: the literal `${…}` text is passed on. ⚠️ These are the step-test engine's semantics; queued runs may differ by deployment.

**What queued runs actually evaluate** (verified live on dev, 2026-10-26; this supersedes the reference where they differ):
- **Python semantics, with JS-style helpers.** Works: `str(x)`, `len(x)`, `'hi' if a > b else 'lo'`, `a and b`, `'abc'.upper()`, plus `.toUpperCase()`, `.toLowerCase()`, `.replaceAll()`, `.startsWith()`, `.split()`, `.length`. Fails: `a ? b : c` (`invalid syntax`), `'n=' + 3` (`can only concatenate str (not "int") to str`): wrap numbers in `str()`. Only some functions are allowed: `sum(...)` fails with `Function 'sum' not defined`; aggregate in the source query instead. An expression whose result is an empty list (`${[]}`) comes back as `None`, so `foreach` over it fails; a step output that is `[]` loops 0 times.
- **`${var.<name>}` works** (the reference says it doesn't): it reads `cfg_data.variables` and values set by `variable` steps. `${<initialize-step-id>.<name>}` reads the same value. A bare `${<name>}` is `null`.
- **Object outputs are not in scope by bare id** inside an evaluated expression (`len(read_rows)` → `'read_rows' is not defined`): use `steps['read_rows']`, e.g. `${len(steps['read_rows'])}`, `${steps['read_rows'][0]['title']}`. Plain path references work only with dots and no leading index: `${read_rows}`, `${fetch_order.customer.name}`; `${read_rows[0]}` and `${read_rows.0.title}` don't resolve.
- `@{<expression>}` is accepted like `${…}`. `${a} and ${b}` inside longer text is interpolated (`Total: ${var.n} units`).
- ⚠️ **String literals containing `true` / `false` are rewritten** to `True` / `False` (`${'true story'}` → `True story`). Avoid those words inside quoted strings in expressions.
- ⚠️ **`http` `response` doesn't resolve any `${…}`** in `body` (object, whole reference or `steps[...]`): it is sent literally. Build the value in a `compose` step if you need it elsewhere, and tell the user a response body can't carry run data here.

**Reserved names** (never step ids): `item`, `index`, `steps`, `trigger_data`, `true`, `false`, `null`, `undefined`, `NaN`, `Infinity`, `Math`, `Date`, `JSON`, `Array`, `Object`, `String`, `Number`, `Boolean`, `console`, `process`, `require`, `module`, `eval`, `Function`. Saving does not reject them.

**Example `cfg_data`** (§6.8 shape):
```json
{
  "triggers": [
    { "id": "t-manual", "displayName": "Manual", "type": "manual", "enabled": true, "config": { "type": "manual" } },
    { "id": "t-hook", "displayName": "Order webhook", "type": "webhook", "enabled": true,
      "config": { "methods": ["POST"], "responseMode": "last_node", "responseCode": 200 } }
  ],
  "variables": { "region": "emea" },
  "max_steps": 200,
  "defaults": { "pivotly_connection_slug": "conn-pivotly-ops" },
  "steps": [
    { "id": "load_orders", "displayName": "Load open orders", "connector": "pivotly_data", "operation": "read",
      "config": { "connection": "conn-pivotly-ops", "domain": "order", "system": "erp",
                  "filters": { "status": "open" }, "limit": 100 },
      "runAfter": {} },
    { "id": "is_express", "displayName": "Express order?", "connector": "logic", "operation": "condition",
      "config": { "condition": "${trigger_data.body.express}" },
      "runAfter": { "load_orders": ["Succeeded"] },
      "actions": [ { "id": "notify", "connector": "http", "operation": "request",
                     "config": { "url": "https://hooks.example.com/orders", "method": "POST", "body": "${load_orders}" } } ],
      "else": { "actions": [] } }
  ]
}
```
A schedule trigger looks like `{ "id": "t-nightly", "type": "schedule", "enabled": true, "config": { "cron_expression": "0 0 2 * * *", "timeZone": "Europe/Berlin" } }`. Field placement in `config` above follows the doc's example; confirm each field's location with `get_operation_schema` before saving. `conn-pivotly-ops` is a placeholder: use a slug from `config-item_connection` `list_by_connector` (`connectorName` `pivotly`). The example has one start step (`load_orders`) with the branch work nested in `actions`, the shape that runs reliably (see the observed-behavior notes under Step).

## Shared mechanics

- **Envelope** (§4): success `{ data, meta, status, error: false, message?, pagination? }`; error `{ data: null, meta, status, error: true, message, details?, error_code? }`. Request-validation 400s list issues in `details[] { field, message, code }`; two or more issues read `Schema validation error`. The 403 is a raw `{ "error": … }` body.
- **Envelope status vs HTTP status** (§4.4): `run` returns HTTP 200 for 202 (started / finished / armed), 422 (recursion, schedule-only not published) and 429 (cap); `cancel_run` returns HTTP 200 with envelope 400 and `error: false` for a no-op. Always branch on `status` and `error` in the body.
- **Key styles** (§6.1): read operations (`get_by_slug`, `get`, `list`) return **camelCase** (`itemType`, `cfgData`, `fullPath`, `isDeleted`, `createdAt`); writes take and return **snake_case** (`item_type`, `cfg_data`, `full_path`). When building `update` from a read, map `cfgData` → `data.cfg_data`, `fullPath` → `data.full_path`, `itemType` → `data.item_type`; reads always show `parentItemId` as `null`, so never copy it. List and run args are camelCase (`pageSize`, `timeoutMs`, `executionId`) while run payloads are snake_case (`execution_id`, `step_logs`); keep each as written.
- **Pagination** (§5): `list` 0-based `page` + `pageSize`, `fetchType: "list"` for all rows; `list_runs` 1-based `page` + `limit` with totals in `data`; catalog unpaginated.
- **`sortModel` / `filterModel`** (`list`): JSON strings. `sortModel` `[{"field":"modifiedAt","sort":"desc"}]` (default `createdAt` descending). `filterModel` is an items array or `{ items, logicOperator, quickFilterValues, quickFilterLogicOperator }`, items `{ field, operator, value? }`, operators `contains`, `doesNotContain`, `equals`, `doesNotEqual`, `startsWith`, `endsWith`, `isEmpty`, `isNotEmpty`, `is`, `not`, `isAnyOf`, `=`, `!=`, `>`, `>=`, `<`, `<=`, `after`, `before`, `onOrAfter`, `onOrBefore`. Fields are camelCase row keys. **Malformed or unknown values are ignored silently**, so check that results actually narrowed.
- **Run `status`** (§7.1): `pending`, `processing`, `cancel_requested`, `complete` (also `not_set`, `staged`, `preprocessing`). **Run `result`** (§7.2): `not_set`, `success`, `warning`, `error`, `skipped`, `cleared`, `canceled`, `not_found`. `complete` says nothing about success: read `result`.
- **Limits** (§7.5): run deadline 30 min; concurrent runs per workflow default 3; nested workflow calls depth default 5; step test 30 s; minimum schedule interval 10 s.
- **Connectors** (§7.3 lists 35; dev had 41 on 2026-10-28; the catalog is authoritative): `compose`, `cosential`, `email`, `excel_business`, `google_drive`, `google_sheets`, `http`, `hubspot`, `jira`, `logic`, `mysql`, `onedrive`, `oracle`, `outlook_personal`, `outlook_work`, `postgres`, `procore`, `salesforce`, `sharepoint`, `slack`, `sqlserver`, `syteline`, `teams`, `variable`, `workday`, `zoho_crm`, and 15 Pivotly connectors: `pivotly_data`, `pivotly_data_view`, `pivotly_egress`, `pivotly_files`, `pivotly_iam`, `pivotly_ingest`, `pivotly_jobs`, `pivotly_knowledge`, `pivotly_prompt`, `pivotly_report`, `pivotly_script`, `pivotly_transactions`, `pivotly_variables`, `pivotly_workers`, `pivotly_workflow`.

## Workflows

**Get a workflow ready to run (setup checklist)**

Run this before the first run of a new workflow, and whenever a run fails on access, sign-in or a connection. Most of it is Portal setup that needs an admin and touches sensitive settings, so the agent checks with reads, and the user (or their admin) makes the changes, one step at a time. Use plain words and the Portal's button names; never ask for a secret's value. Fixes for each item, in plain language, are in `references/access-troubleshooting.md`.

| # | Check | Agent checks (reads) | If it's missing, the user does |
|---|---|---|---|
| 1 | Every connection a step names exists and reaches its system | `config-item_connection` `get_connection`; for databases, a `test_connection` step and its `connected` value | Create or reconnect it in the Portal; a database host must be reachable from the cloud, never `localhost` (playbooks E, F) |
| 2 | Every Pivotly data step's `system` exists | `config-item_system` `get_by_slug` | Create the system, or use one that exists |
| 3 | The workflow may read and write that data in that system | `system` `core` → normally allowed. Any other system → Pivotly data steps run as the shared **Workflow Engine** account, which needs a role in that system | Choose: use `core`, move the writes into a script (row 4), or have an admin give the Workflow Engine access, knowing every workflow gets it (playbook A) |
| 4 | Each script a step runs can sign in and use its secret | Read the script's `client_id` and secret name; test-run it | Service account exists, its Client ID matches the script, its key is in the named secret, the secret is approved for that script, and the service account has data access in the script's system (playbooks B, C, D, A) |
| 5 | Script steps need no parameters | The script doesn't call `declare_param` | Parameters don't reach scripts started from a workflow; keep values in the script or a domain record |
| 6 | Published and enabled | `get_publication` | Publish (its own card) |

Then run once, read `get_run`, and if a step fails, match its `error_message` in `references/access-troubleshooting.md` and continue from that playbook.

**Find and read a workflow**
1. `list` with `search` (or `get_by_slug` when the slug is known). Several matches or none → ask.
2. Show name, slug, `version`, `enabled`, steps (id · connector · operation · runs after) and triggers in plain words.
3. `get_publication`: report "published as version {n} from saved version {source_cfg_version}", "saved changes since the last publish" when `version` > `source_cfg_version`, or "never published".

**Build steps from the catalog** (reads only)
1. `list_connectors` → pick the connector by `name` / `displayName` with the user.
2. `get_connector` (`name`) → pick the operation.
3. `get_operation_schema` → list required fields, `requiredGroups` and options; ask the user for values only they know (connection slug, domain, URL, …). Never invent field slugs.
4. Place each value in `config` by the location rule; use expressions only where `expression_allowed` is `true`. Check the operation in `references/connectors.md`: its verified placement, its output shape (for the next step's references), and whether it is broken or only catalog-checked.
5. Connection and dropdown values: look them up with the tools listed in `references/connectors.md` (Before any step); never type a slug from memory.

**Create a workflow**
1. Build `data` (`slug`, `item_type: "workflow"`, `name`, `description`, `cfg_data`) with steps from the catalog and connection slugs from `config-item_connection`. Check S1–S6 yourself, that no step id is reserved, and these two that the save does not enforce:
   - **Exactly one start step.** Every other top-level step has a `runAfter` leading back to it (only the first start step runs; see Step).
   - **No credentials anywhere.** No `client_id`, `client_secret`, `password`, token or API key in any step's `config`, nested steps included. The save refuses them only on steps that carry a Pivotly `executor_type`, which catalog-built steps never do. Use a connection or `${secret:<slug>}`.
2. **Folder (optional, ask once).** Unless the user already named one, ask which folder (Functional Area) to file it in, as one short question with options: the `area` values other workflows already use (from `list` with `fetchType: "list"`, most used first, at most 4), **No folder** (default, files it under Unassigned), and "another folder" (the user types its name; use the `fa-…` slug). There is no tool that lists Functional Areas, so don't invent one; say only published folders are accepted and that an admin creates folders in the Portal. Skipped or unanswered → `area` left out.
3. ⚠️ Preview → Review card (render, then wait). Show the folder in Identity ("Folder: fa-finance" or "Folder: none").
4. `create` with exactly that payload. On error: report, propose a fix, new card. Never retry unasked. `FA_NOT_PUBLISHED` → that folder doesn't exist or isn't published: offer to save without a folder (new card) and to file it later.
5. Report `id`, `version` 1, the folder, stored triggers (generated ids, default manual trigger) and every `meta.scheduleSync.skipped` entry. Say it is a draft that cannot run yet.
6. Offer: "Test a step" and "Publish a workflow".

**Update a workflow**
1. `get` (or `get_by_slug`) in this conversation; keep its `id`, `slug`, `version` and full `cfgData`.
2. Apply the change to the **complete** definition; keep untouched steps and triggers exactly. Check S1–S6, one start step and no credentials (as in Create).
3. ⚠️ Preview the full payload (`args.id`, `data.slug` = stored, `item_type`, complete `cfg_data`, changes marked) → Review card (render, then wait).
4. `update`. Report new `version` and `meta.scheduleSync`. Say runs still use the previous publication.
5. Offer: "Test a step" and "Publish a workflow".

**Test a step** (the draft must be saved first)
1. Confirm the step exists in the saved `cfgData`; build `input_data` (for a dependent step, the upstream output you expect).
2. ⚠️ Preview `slug`, `step_id`, `input_data`, the step's connector and operation, and that its calls really happen → Review card (render, then wait).
3. `test_step`. Show the output. On `Failed to execute step`, compare the step's `config` with `get_operation_schema` (required fields, `requiredGroups`, locations) and propose a fix through "Update a workflow". On a bare `not found`, step testing is unavailable in this environment: switch to the sandbox run (`references/run-control.md`).

**Publish a workflow**
1. `get` and `get_publication`; show what will be published: saved `version`, steps, triggers, enabled state, and the current publication (or none).
2. ⚠️ Review card for `publish` (render, then wait). Never publish as part of a save approval.
3. `publish`. Then `get_publication` and report the active `version` and `source_cfg_version` (it must equal the saved `version` you showed).
4. Offer: "Run a workflow".

**Run a workflow and follow it**
1. `get_publication`: no publication → stop and offer "Publish a workflow". Mention saved changes not yet published.
2. ⚠️ Review card for `run` with `wait`, `timeoutMs` (≤ 25000) and any `max_steps` (render, then wait).
3. `run` once. Interpret the envelope (table under `run`). Schedule-only → report the armed schedule and stop.
4. `status` `running` → poll `get_run` with the `execution_id`, spacing calls, until `status` `complete` (runs end within 30 minutes). While it executes, `get_run` shows `status` `pending`: growing `step_logs` mean it is running, so say "running", not "waiting". Never call `run` again for the same request.
5. Report `result`. On `error` / `warning`: show the failing `step_logs` entries (`step_id`, `result`, `result_meta_data.error_message`, looking inside `iterations[].steps` for loops) and, if useful, `get_run_logs`. Also compare the logged step ids with the definition: **a step missing from `step_logs` never ran** (an extra start step, an unmet `runAfter`, or a blocked self-call), even when `result` is `success`. Name those steps.

**Run again, stop, or cancel a run** (details and the verified workarounds: `references/run-control.md`)
1. `list_runs` / `get_run` to identify the run id and its current `status` / `result` / `step_logs`.
2. **Run again** after a failure: offer `run` (its own card), not `retry_run`, which the current engine never picks up. For webhook runs, the payload must be resent by the calling system.
3. **Stop an executing run:** `cancel_run` can't (it only marks the record). If the workflow has a stop switch, set its flag; otherwise tell the user the run will finish (at most 30 minutes) and offer to add a stop switch for next time.
4. **Cancel a run that never started** (a stuck retry, or a run still without step logs): ⚠️ Review card for `cancel_run` → call once → confirm with `get_run`.

**Disable or re-enable a workflow**
1. `get`; explain what disabling does and does not do (Mental model). ⚠️ Review card for `soft_delete` (render, then wait) → `soft_delete` with `args.id` only → report `enabled: false` and the new `version`.
2. Re-enable: "Update a workflow" with `enabled: true` and the unchanged full `cfg_data`.

**Schedule a workflow**
1. Add or change a schedule trigger through "Update a workflow" (or "Create a workflow"); prefer `interval` + `frequency` or a 6-field `cron_expression`, and state the time zone.
2. After the save, check `meta.scheduleSync`: `upserted` counts synced schedules; report any `skipped`.
3. Scheduled runs execute the publication: offer "Publish a workflow". For a schedule-only workflow, `run` (its own card) arms the schedule.

## User phrasing → call

| User says | Call |
|---|---|
| "which workflows do we have", "find the order workflow" | `list` (`search`) |
| "show me order-approval", "what does it do" | `get_by_slug` (`slug`) |
| "workflows created by me", "disabled workflows" | `list` with `filterModel` (`createdBy` equals the user id / `enabled` is false) |
| "is it published", "is my change live" | `get_publication` + `get_by_slug` (compare versions) |
| "build a workflow that …" | catalog reads → ⚠️ `create` |
| "add a step", "change the URL", "rename it" | `get` → ⚠️ `update` (full `cfg_data`) |
| "run it every night at 2" | ⚠️ `update` with a schedule trigger, then offer ⚠️ `publish` |
| "publish it", "make it live" | ⚠️ `publish` → `get_publication` |
| "run order-approval" | `get_publication` → ⚠️ `run` |
| "did the last run succeed", "show recent runs" | `list_runs` → `get_run` |
| "why did it fail" | `get_run` (`step_logs`) → `get_run_logs` |
| "retry that run", "run it again" | ⚠️ `run` (not `retry_run`) → `references/run-control.md` |
| "stop that run" | `get_run`: never started → ⚠️ `cancel_run`; executing → stop switch, `references/run-control.md` |
| "test the load_orders step" | ⚠️ `test_step`; on the bare `404` → sandbox run, `references/run-control.md` |
| "put it in the Finance folder", "move it to another folder", "take it out of the folder" | `get` → ⚠️ `update` (full data, `area` = Functional Area slugs; `[]` clears) |
| "which workflows are in the Finance folder", "which folder is it in" | `list` / `get_by_slug`, then group by `area` (no folder filter) |
| "which connectors can I use", "what can the http connector do" | `list_connectors` / `get_connector` |
| "which connection should the step use", "do we have a Postgres connection" | `config-item_connection` `list_by_connector` (`connectorName`) |
| "my workflow doesn't work", "access denied", "401", "secret not allowed", "set this up so it runs" | Setup checklist → `references/access-troubleshooting.md` |
| "what fields does this operation need" | `get_operation_schema` |
| "what options are there for this dropdown" | ⚠️ `execute_operation` |
| "turn the workflow off" / "back on" | ⚠️ `soft_delete` / ⚠️ `update` with `enabled: true` |
| "trigger it from our system", "call the webhook" | Not available through this tool; author a webhook trigger and explain |

## Pitfalls

- **Draft vs publication.** Saves change the draft; runs execute the publication. `test_step` and webhook trigger selection read the draft, so a step can pass `test_step` while runs still execute the old one, and a webhook trigger that exists only in the draft is honoured.
- **Update replaces `cfg_data`.** A partial `cfg_data` deletes every step and trigger you left out. No concurrency check: re-read right before building the payload.
- **Save checks only structure.** Unknown connectors, operations, misplaced or missing fields save and publish fine, then fail at run time. Use `get_operation_schema` and `test_step`.
- **Disable is not delete.** `soft_delete` leaves the workflow listed, published and runnable with `run`; only webhooks refuse it. There is no way to remove a workflow or publication.
- **Slugs** are unique across every config-item type and permanent. Keep them to `^[a-z][a-z0-9_-]{0,99}$`: 101–128-character slugs save and publish but can never run or be tested. Run operations resolve a slug among all item types, so a non-workflow slug gives odd results rather than 404.
- **`get_publication` returns `data: null` with HTTP 200** for both "never published" and "no such slug".
- **Two "not published" shapes:** HTTP 409 `error_code` `NOT_PUBLISHED`, and HTTP 200 / envelope 422 `meta.code` `NOT_PUBLISHED` for schedule-only workflows.
- **`status` `complete` is not success.** Read `result`. Steps whose `runAfter` can never be met are silently absent from `step_logs`.
- **Failed expressions pass literal `${…}` text** to the connector instead of failing; check outputs in `test_step`, or in `get_run` when step testing is unavailable.
- **Silent skips** (observed live): extra start steps, `switch` cases and blocked self-calls don't run and aren't logged, yet the run can end `success`. Check `step_logs` against the definition.
- **Script parameters** (observed live): `pivotly_script` `run` started the script, but `declare_param` saw `param_inputs not available` with `body` as `[{ name, value, data_type }]`, `config.param_inputs` and `body.param_inputs`. Tell the user parameters don't reach the script from a workflow step here, and check the script's output.
- **Data access is per system:** a Pivotly data step failing with `READ_ACCESS_DENIED` or `upsert requires insert and update access` usually means the connection has no grant on that `system`, not a workflow fault. Confirm with the user before switching systems.
- **`onError`**: only `stop` ends the run on failure; `retry` behaves like `continue`.
- **Manual runs get no trigger payload**; steps reading `${trigger_data.…}` see nothing unless started by webhook (or given `input_data` in `test_step`).
- **`get_run_logs` omits loop-iteration steps**, and retries are not pinned to a publication; `get_run` is the complete view.
- **Functional Areas:** a stored `area` entry that stops being published blocks every update and disable (`FA_NOT_PUBLISHED`) until `area` is sent without it.
- **Functional Areas are folders.** `area` is a field every config-item type has (not part of the workflow definition): a list of `fa-…` slugs. Users may say "folder"; Portal versions with Functional Areas group the inventory by `area` (an item in several areas shows in each, none shows as Unassigned), older ones don't show it at all. An `update` that leaves `area` out keeps it, so filing never touches steps (verified live 2026-10-28). Only published areas are accepted: if the user names one that isn't, say so and ask; areas are created and published in the Portal, not with this tool.
- **Doc vs tool layers:** the tool takes REST path values as args with the doc's names (`slug`, `id`, `executionId`, `connectorName`, `operationName`, and `name` for `get_connector`). `publish` returns `workflow_pub_c_id`, `get_publication` returns `workflow_pub_id` for the same value. The tool's `test_step` refuses an empty `step_id`, which the API would turn into a 500.
