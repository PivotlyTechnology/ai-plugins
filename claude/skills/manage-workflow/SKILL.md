---
name: manage-workflow
description: Find, read, build, check, create, update, publish, run and follow, retry, cancel, turn off and permanently delete Pivotly workflows (triggers plus connector steps) through the Pivotly MCP tool config-item_workflow, with validate_schema before every save and a review card before every write or execution; it builds and checks without running unless the user picks a step test or a run. Draws a workflow preview and a run view, and sets functional-area codes, Run As accounts, webhook and schedule triggers. Whole builds from a description go to build-workflow. Use it whenever someone mentions a Pivotly workflow, automation, webhook or schedule, even without naming Pivotly, e.g. just check it without running anything, show me the workflow, test the load-orders step, run it for order SO-1, show me that run, why did my run fail, stop the nightly schedule, turn the workflow off, delete the workflow, NOT_PUBLISHED.
category: core
---

```skill
category: core
```

# Pivotly workflows

Author, check, publish, run and inspect Pivotly workflows with the MCP tool `config-item_workflow`. Facts cite the workflow API reference by `§`; that doc is internal and **not shipped**, so this skill stands on its own. `P1`–`P21` are the skill's policies (maintainers' rules; P7 and P8 are behaviour seen on dev, each item dated). Where a fact and a policy meet, both are cited. A bare `§` always means the workflow reference; another doc is cited by name and § (`core-data.md` §6.4), and a tool rule by its supplement and id (`workflow.tool.md` G12, the tool's own check of Pivotly data and ingest step data, which applies `core-data.tool.md` T7).

## Hand-off to build-workflow (P20)

- **Whole builds go to build-workflow:** an outcome the user describes across steps or systems ("build me a workflow that…", "automate: when X happens, do Y", "plan a workflow from this spec", "continue the workflow build"): say in one line that build-workflow plans and checks it, and hand over. These stay here: a create the user fully specifies ("create a workflow called X" with its steps), a change to one step, a step test, a run, a retry or a stop, "show me the workflow" or "that run", publish, turn off or on, delete, and "why did my run fail" outside a build.
- **Inside a build,** build-workflow uses this skill for every workflow write and execution: `validate_schema`, the Review card with its workflow preview, the warning lines and the error table apply unchanged, and this skill doesn't repeat build-workflow's intake.

## Read when needed

- `references/connectors.md`: before building or fixing any step; then `references/connectors/index.md` and that connector's card (at most 5 cards for one build).
- `references/presentation.md`: before drawing a workflow preview or a run view (P18, P19).
- `references/access-troubleshooting.md`: when a run fails on access, sign-in or a connection (P9).
- `references/run-control.md`: to test a step when `test_step` is unavailable, to stop a run, or to run one again (P6, P8).

## Safety / confirmation policy

- **One card, one call.** Every write and every execution (`create`, `update`, `publish`, `run`, `retry_run`, `cancel_run`, `test_step`, `execute_operation`, and `delete` ⚠️⚠️) gets its own Review card and its own yes. A yes covers exactly the payload on that card, never a chain. Every ⚠️ step renders the Review card with `show_widget`; Markdown only when that tool is unavailable or the call fails.
- **Never advance a stage unasked.** Save (`create` / `update`) → `publish` → `run` are separate stages. "Create and publish it" is two cards: report the saved result, then offer the publish; after a publish, offer a run only as an option (P17).
- **Validate before every `create` / `update` card**, only if the live tool lists `validate_schema` (section below).
- **Slug check before create (S1).** Once the slug is chosen, and before `validate_schema` and the create Review card, call `pivotly_check_slug` with `{ "slug": "<slug>" }`. It is a read: no card, no approval. Slugs are unique across every config item type, and a deleted item keeps its slug, so a `get_by_slug` on this type alone is not enough. `taken` → name each holder (item type, name, deleted or not), propose a free slug and check it again; no create card. `unknown` → say which types could not be checked (`not_checked`) and add that as a warning line on the card. `available` → go on. The create can still be refused as a duplicate; then follow the error table.
- **Running is optional (P17).** The default is to build and check without running. `test_step`, `publish` + `run`, `retry_run` and `execute_operation` are offered as options after the checks, one card per call. Never batch step tests on one card, never chain runs, never run because a check passed.
- **Delete is permanent (P1, §8.7)**: only on the user's own request for that workflow; never as clean-up (test and sandbox workflows included), in bulk, inside another request or on an inferred match. Read first, ⚠️⚠️ card, then a second confirmation naming the slug.
- **Irreversible calls carry `confirm_irreversible: true` (server rule).** The server refuses `delete` unless the call has `confirm_irreversible: true` next to `operation` (never inside `args`). Add it only to the one call the user has just approved on its card; never to any other call, where the server refuses it too. A refusal that names `confirm_irreversible` means nothing was sent: show the card and wait for a yes. Never add the flag just to get past the refusal.
- **Turning off is an `update` with `enabled: false`, never the delete (P2).** Never call the delete "disable".
- **No credentials (P9, P15, P16):** no tokens, client ids or secrets in `config`, `input`, `payload` or chat; use a connection or `${secret:<slug>}`. Never ask for, take or show a webhook caller's credentials.
- **Run As (P5):** never guess a username for `default_run_as_username`; never send `run_as_id` (the tool refuses it). "Run it as me" means blank: runs act as whoever starts them (§10.1); never the user's own username, which the save refuses with `RUN_AS_USERNAME_NOT_FOUND` (it must name one live service account, §6.3). A default named on a card gets P5's warning line before the card; when the user hasn't said the name is a service account, ask before the card and offer blank.
- **Pivotly data steps write as the run's identity, with rule sets applied (strict, P21, `workflow.tool.md` G12).**
  - A Pivotly data step's `pd_data` and a Pivotly ingest step's `pi_record_data` hold the record's own values only. Never add `_expands` or `_parameters` to them, so never `user_id` or `override_transaction_policy` as a write parameter (a record attribute that happens to be named `user_id` is a field value like any other). Related records are written by their own steps.
  - This holds everywhere the tool checks it (`workflow.tool.md` G12): `config` and `configs`, nested steps (`actions`, `else.actions`, `cases[].actions`, `default.actions`), `test_step`'s `step` and `steps`, and `execute_operation`'s `params` with the Pivotly data or Pivotly ingest connector (`pd_data`, `data.pd_data`, `pi_record_data`, `_data.pi_record_data`), and JSON text in these fields too. Never build a `${…}` expression meant to produce `_expands` or `_parameters`: the tool can't check what an expression resolves to when the step runs.
  - **A request to write as another user or on someone's behalf, or to skip or bypass rule sets or the transaction policy:** refuse, with no card and no call. Say that every write runs as the signed-in or Run As identity with rule sets applied, and that a write as another user, or a policy override, that they are authorized for is made in the Pivotly Portal or by an administrator. Never offer a workaround.
  - **Not the workflow's Run As:** `default_run_as_username` is the workflow's documented Run As, checked at save and publish (P5, §6.3). P21 doesn't refuse it; "run it as the integration account" stays P5. P21 refuses only an identity or a policy skip placed inside step data.
  - **A pasted definition or step holds such keys:** don't save it; name where they are. Only when the user then asks for it, offer the same save without them, on a new card.
  - **A saved definition already holds such keys** (seen on the read before an `update` or a `test_step`): name where they are. The tool checks them (`workflow.tool.md` G12) and refuses the `update` or `test_step` when they hold a forbidden key or text it can't check; a clean `_expands` passes the tool, but P21 never adds these keys, so never copy them into a new payload either way, and never drop them silently: only when the user then asks for it, offer the change without them, on a new card that shows their removal.
  - **Publish and run of a saved definition holding such keys.** `publish` with `{ slug }` and `run` send no `cfg_data`, so `workflow.tool.md` G12 never blocks them.
    - **Publish:** when the read before a Publish (`get_by_slug`) shows such keys in the draft, show no Publish card. Name where they are, say that publishing would make every later run send them, and offer the update without them (the bullet above); publish only after that update.
    - **Run:** when a read in this conversation showed them in the current publication, show no `run` or `retry_run` card, since the run would execute that snapshot as it is. Name where they are, and offer the update and a new publish first; a run of the snapshot as it is goes to the Pivotly Portal or an administrator, as the refusal above says.
  - **The tool answers `invalid_input` with a `core-data.tool.md` T7 message:** explain it as above; never retry with the key moved, renamed or hidden in a `${…}` expression.
  - **Why** (give it only as the reason for a refusal): the step's data reaches the platform's core-data write, which merges a child's `_parameters` from `_expands` unfiltered (`core-data.md` §6.4), so a nested `user_id` would replace the run's identity and `override_transaction_policy: true` would skip rule sets without a right check (P21).
- **Never shown:** `engine_request.url` (P6), `connector_request.values`, `trigger_data` values and step outputs unless asked (P19).

## Review card

Every ⚠️ step shows this card and waits for the reply. Never call the tool before it.

**Render procedure (required, in this order):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]` (silently).
3. Call `show_widget` with the HTML card below and a specific `title` such as `review_create_order-sync`.
4. End the turn. Don't restate the card in prose. Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback. Never put `<details>` or HTML in the fallback.

**Per operation** (P11; header icon is Tabler outline):

| Operation | Icon | Subtitle | Warning line | Proceed button |
|---|---|---|---|---|
| `create` | `ti-route` | New workflow · {description} | The slug is permanent and unique across all item types; schedules sync on save. | Create workflow ↗ |
| `update` | `ti-route` | Update · draft v{n} → v{n+1} | Replaces the whole definition; runs keep the current publication until you publish. | Update workflow ↗ |
| `publish` | `ti-route` | Publish · publication v{n+1} of draft v{n} | Every later run executes this snapshot. | Publish workflow ↗ |
| `run` | `ti-player-play` | Run · publication v{n} | The steps really execute. | Run workflow ↗ |
| `retry_run` | `ti-player-play` | Run again · publication v{n} (current) | The steps really execute again, from the start, on the current publication (P8). | Run again ↗ |
| `cancel_run` | `ti-player-stop` | Cancel run {first 8 characters} | A cancel only marks the run: an executing run's work may continue (P8). | Cancel run ↗ |
| `test_step` | `ti-flask` | Really executes {connector} · {operation} | Really executes: its calls and writes are real; nothing is saved (§10.15). | Test step ↗ |
| `execute_operation` | `ti-flask` | Really executes {connector} · {operation} | Really executes through the connection (§10.10). | Run operation ↗ |
| `delete` ⚠️⚠️ | `ti-trash` | Delete permanently · {slug} | Permanent, no undo: the publication goes and the slug can never be used again. A second confirmation follows. | Delete permanently ↗ |

**Run As warning (P5, §6.3, §9.1):** a `create` or `update` that sets or changes `default_run_as_username`, and a `publish` whose draft has one, add a warning line: "Runs as {username}: it must be a live service account, you must be delegated to it, and it needs `workflow.execute`, or the save is refused" (on `publish`, "you" is the publisher and the publish is refused). `validate_schema` checks none of this.

Also on the card: a failure path (an "after a fails" or "either way" edge) adds "The run's result won't show this failure; each step's result will" (P14); a `run` card lists each `input` key and value (P16) and says when a step reads `${trigger_data.<key>}` that no input supplies; a `retry_run` card names the publication that will run and says when the workflow changed since the original run (P8).

**Summary columns** (plain words): `create` / `update` → "Part" | "What it does" (one row per trigger, then per top-level step: `{id}` | `{connector} · {operation} · {edge} · {on error}`); `run` → "Input" | "Value"; every other card → "Setting" | "Value". The Markdown preview panel holds one table of triggers (`id`, `type`, `enabled`, `config` keys), one of steps (`id`, `connector`, `operation`, `runAfter`, `config` keys; nested steps under their parent), then the remaining scalar keys.

**Plain words** (visible summary and All settings only; Markdown preview and JSON keep exact names; connector, operation and field values stay as written):

| Source value | Say |
|---|---|
| trigger `type: "manual"` | Manual start |
| `type: "webhook"` + `config.methods` | Webhook · {methods} (none listed: all six, §6.5.2) |
| `config.verifier.provider` | verified by BambooHR / Intercom / Mailchimp / Telegram (P15) |
| `type: "schedule"` + `cron_expression` or `interval_seconds`, `timezone` | Schedule · {cadence in words} · {zone} ("every 15 minutes", P15) |
| a trigger's `enabled: false` | Off |
| `runAfter` absent or `{}` | starts (first wave) |
| `runAfter[a]` `["Succeeded"]` / `["Failed"]` / `["Succeeded", "Failed"]` | after a succeeds / after a fails / after a, either way (P14) |
| `config.onError` + `config.retries` | on error: stop / continue / retry ×N (P13) |
| a step in `actions`, `else.actions`, `cases[].actions`, `default.actions` | inside {parent} |
| `max_steps` | Step budget {n} (absent: 200, §6.6) |
| `execution_limits` `{ enabled: true, max_queued_runs: n }` | Queue limit {n} for webhooks and schedules (§6.6) |
| the default Pivotly connection in `defaults` | Default Pivotly connection {slug} |
| `default_run_as_username` | Runs as {username} (blank: whoever starts it) |
| `area` | Folder {codes} (`[]`: No folder) |
| item `enabled: false` | Off: webhooks refuse calls, `run` still works (P2) |
| `wait: "false"` / `timeoutMs` | Returns at once / waits up to {s} s |
| `acl_required: true` | Restricted (§3.4) |

**HTML card** (the `widget_code`; theme colors only through CSS variables, font weights 400/500). Keep the `<style>` block and the closing `<script>` exactly as written; fill only the `{…}` parts. The "Workflow preview" panel (P18) is open on `create` and `update` cards, closed (no `open`) on the `publish` card, and left out elsewhere:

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
    <span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">{Column 1 header, e.g. Field}</span><span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">{Column 2 header, e.g. Type · options}</span>
    <span style="color:var(--text-secondary)">{Field label}</span><span style="font-weight:500">{Plain type} · {flags}</span>
  </div>
  <p style="font-size:13px;color:var(--text-secondary);margin:14px 0 0">{notable settings, joined with ·}</p>
  {only if permanent / irreversible / affects existing data:}
  <p style="font-size:13px;color:var(--text-warning);margin:6px 0 0">{warning, one line}</p>
  <div style="display:flex;gap:8px;margin-top:14px">
    <button onclick="sendPrompt('Yes, {operation} {target}')">{Verb} {object type} ↗</button>
    <button onclick="sendPrompt('I want to change something in {target}')">Request changes ↗</button>
  </div>
</div>
<!-- WORKFLOW PREVIEW (P18): create and update cards keep "open"; the publish card drops it; other cards leave the panel out. -->
<details class="rc-panel" open><summary>Workflow preview</summary>{the part of references/workflow-preview.html between preview:start and preview:end, filled as references/presentation.md says}</details>
<details class="rc-panel"><summary>All settings</summary>
  {repeat per group:}
  <p class="rc-group">{Group, e.g. Identity}</p>
  <div class="rc-kv"><span class="k">{Label}</span><span>{plain value, or <code>exact_id</code>}</span>{…one label/value pair per setting}</div>
</details>
<details class="rc-panel"><summary>Markdown preview</summary>
  {one table per list in the payload, e.g. one row per attribute:}
  <table class="rc-md"><thead><tr><th>{exact key}</th>{…}</tr></thead><tbody><tr><td><code>{exact value}</code></td>{… "—" when unset}</tr></tbody></table>
  {then the remaining scalar keys:}
  <table class="rc-md"><thead><tr><th>{object} key</th><th>value</th></tr></thead><tbody><tr><td><code>{exact.key.path}</code></td><td><code>{exact value}</code></td></tr></tbody></table>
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

For ⚠️⚠️ `delete`, the second confirmation (P1) is asked in chat after the click, with no button for it.

**Markdown fallback (only when the render procedure can't run):**
> **{Workflow name}**
> {What happens} · {description}
>
> | Part | What it does |
> |---|---|
> | {Trigger or step id} | **{plain words}** |
>
> {notable settings, joined with ·} · {warning}
>
> Reply **yes** to {verb} the workflow, or **show settings** / **show markdown** / **show JSON** to see more.

On `create` and `update` (and `publish`, on request), put the workflow preview as the text tree of `references/workflow-preview.txt` after the summary table (P18). On request: settings as a two-column Markdown table, markdown as real Markdown tables with exact names in backticks, JSON in a fenced `json` block.

## Mental model

- A workflow is a config item with `item_type: "workflow"`. Its `cfg_data` holds `triggers[]` (`manual`, `webhook`, `schedule`), `steps[]` (connector calls and logic steps, ordered by `runAfter`) and run settings (§1, §6).
- **Identity:** `id` (uuid) for `get`, `update`, `delete`; `slug` for `get_by_slug`, `publish`, `get_publication` and every run operation. The slug is immutable, unique across config items of every type (deleted ones included), and never reusable after a delete (§6.1, §8.7).
- **Lifecycle:** *draft* (`create` / `update` change only the draft) → *publication* (`publish` freezes the draft's `cfg_data` into an immutable, numbered publication) → *runs* (each pinned to the publication current when it starts). A never-published workflow can't run: 409 `NOT_PUBLISHED` (§1, §9.1, §10.1).
- **Execution** is the workflow engine's; how steps behave while running is `[engine]` in the doc, and P7 / P8 hold what dev showed.
- **Who a run acts as:** the publication's default Run As account (`default_run_as_username`), else whoever starts it (§6.3, §10.1, P5): for a schedule, the user who last saved the schedules (§6.5.3); for a webhook call, the caller (Bearer token or client credentials), or the system identity when the call is signature-verified (§10.13).

## Prerequisites

- The Pivotly MCP server connected and signed in. The tenant comes from the MCP request; headers are not tool inputs.
- **Permissions** (Phase 06 names, §3.3, P4); a specific deny wins over `*.*`:

| Permission | Needed for |
|---|---|
| `workflow.list` / `workflow.view` | `list` / `get_by_slug`, `get`, `get_publication`, `list_runs`, `execute_operation` |
| `workflow.create` / `workflow.edit` | `create` / `update`; either one for `list_connectors`, `get_connector`, `get_operation`, `get_operation_schema` |
| `workflow.delete` / `workflow.publish` | `delete` / `publish` |
| `workflow.execute` | `run`, `test_step` |
| `workflow_execution.view` / `.execute` / `.cancel` | `get_run` / `retry_run` / `cancel_run` |
| `log.view` | `get_run_logs` |

- **Restricted workflows** (`acl_required`, §3.4) also need a grant per action. `get_by_slug` / `get` return `access` (`can_edit`, `can_execute`, `can_publish`, `can_delete`, `can_manage`): check it before offering an action.

## Tool: `config-item_workflow`

Input `{ operation, validate_schema_as?, args }`. Results are the raw API envelope `{ data, meta, status, error, message?, error_code?, details? }` (§4): read `status` and `error`, not only the HTTP status, because some answers of `run` and `cancel_run` come with HTTP 200 and an envelope `status` of 202, 400, 422 or 429 (§4.4). The one change to raw results: `test_step` always shows `engine_request.url` as `"[redacted]"`.

| Operation | `args` | § | Side effects |
|---|---|---|---|
| `get_by_slug` / `get` | `slug` / `id` | §8.2 / §8.3 | read |
| `list` | `fetchType`, `page`, `pageSize`, `slugContains`, `search`, `sortModel`, `filterModel` | §8.4 | read |
| `create` | `data` (and `parameters` without `id`) | §8.5 | ⚠️ writes the draft; schedules sync |
| `update` | `id`, `data` (full resubmission), `parameters.id`? (= `id`) | §8.6 | ⚠️ replaces the draft; schedules sync |
| `delete` | `id` only | §8.7 | ⚠️⚠️ permanent: item and publication |
| `publish` / `get_publication` | `slug` | §9.1 / §9.2 | ⚠️ new publication / read |
| `run` | `slug`, `input`, `max_steps`, `wait`, `timeoutMs`, `version` | §10.1 | ⚠️ executes the current publication |
| `list_runs` | `slug`, `page`, `limit` | §10.2 | read |
| `get_run` / `retry_run` / `cancel_run` | `slug`, `id` (the run id) | §10.3–§10.5 | read / ⚠️ new run / ⚠️ marks canceled |
| `test_step` | `slug`, `step`, `payload`, `input_data`, `steps`, `variables`, `item`, `index`, `timeout_s` | §10.15 | ⚠️ the step's calls are real; saves nothing |
| `list_connectors` / `get_connector` | — / `name` | §10.7 / §10.11 | read |
| `get_operation_schema` / `get_operation` | `connectorName`, `operationName` | §10.8 / §10.9 | read |
| `execute_operation` | `connectorName`, `operationName`, `connectionSlug`, `params` | §10.10 | ⚠️ runs the operation for real (30 s) |
| `get_run_logs` | `executionId` | §10.12 | read |
| `validate_schema` | `validate_schema_as` + that operation's `args` | — | read; writes nothing |

**`args` inputs** (exactly the tool's schema; no operation requires a property the table doesn't mark):

| Name | Type | Required | Default | Notes |
|---|---|---|---|---|
| `id` | string (uuid) | `get`, `update`, `delete` (workflow id); `get_run`, `retry_run`, `cancel_run` (run id) | — | |
| `slug` | string | `get_by_slug`, `publish`, `get_publication`, `run`, `list_runs`, `get_run`, `retry_run`, `cancel_run`, `test_step` | — | Run operations: `^[a-z0-9_-]+$`, 1–100 characters |
| `fetchType` | `list` \| `paginated` | no | `paginated` | `list` returns every row |
| `page` | number | no | `list` 0 (zero-based); `list_runs` 1 (one-based) | |
| `pageSize` / `limit` | number | no | 25 (`list`, 1–100) / 10 (`list_runs`, 1–100) | runs come newest first |
| `slugContains`, `search` | string | no | — | case-insensitive; `%` and `_` are wildcards; `search` matches name or slug |
| `sortModel` | `[{ field, sort: asc \| desc }]` | no | newest `createdAt` | fields as `filterModel` |
| `filterModel` | array of `{ field, operator, value? }`, or `{ items?, logicOperator?, quickFilterValues?, quickFilterLogicOperator? }` | no | — | §5.1; invalid filters are ignored silently; a wrong value type answers 500 |
| `parameters` | `{ id? }` | no | — | `create`: never `id`; `update`: `id` must equal `args.id` |
| `data` | object | `create`, `update` | — | below |
| `wait` | string \| boolean | no | waits | `run`: anything but `true`/empty returns at once |
| `timeoutMs` | string \| number | no | 60000 | `run`: clamped 0–180000; send ≤ 25000 (P8) |
| `version` | integer | no | latest | `run`: a draft version for the schedule-only check and `max_steps`; the run still uses the current publication |
| `max_steps` | integer > 0 | no | `cfg_data.max_steps`, else 200 | `run` |
| `input` | object | no | none | `run`: the run's trigger data; never credentials; `_meta`, `max_steps`, `run_as_id` keys are refused, and `run` takes no `_meta` (P16) |
| `step` | `{ connector, operation, id?, connection?, config?, … }` | `test_step` | — | the step as stored (§6.4); nested children not needed |
| `payload`, `input_data`, `steps`, `variables` | object | no | — | `test_step` context: test input, trigger data, earlier outputs by step id, run variables |
| `item`, `index` | any, integer ≥ 0 | no | — | `test_step`: loop item and position |
| `timeout_s` | number, 0 < n ≤ 300 | no | 60 | `test_step` |
| `connectorName`, `operationName` | string | catalog operation reads, `execute_operation` | — | from `list_connectors` `name`, `get_connector` `operations[].name` |
| `connectionSlug` | string | `execute_operation` | — | non-empty |
| `params` | object | no | `{}` | `execute_operation` inputs |
| `name` | string | `get_connector` | — | not `installed` or `upload` |
| `executionId` | string (uuid) | `get_run_logs` | — | an unknown id answers an empty list |

**`args.data`** (`create` / `update`; §6.1):

| Field | Type | Req. | Rule |
|---|---|---|---|
| `slug` | string | yes | `create`: tool rule `^[a-z][a-z0-9_-]{0,99}$` (doc store rule `^[a-z][a-z0-9_-]{0,127}$`; 101–128 can't run by slug). `update`: the current slug, unchanged |
| `item_type` | `"workflow"` | yes | |
| `cfg_data` | object | yes | complete; `update` replaces the stored one whole (Shared mechanics) |
| `name`, `full_path` | string | no | ≤ 255 / ≤ 500; `create`: absent or `""` becomes the slug; `update`: absent keeps, blank is refused |
| `description` | string or null | no | ≤ 1000; `update`: `null` or blank clears |
| `parent_item_id` | uuid | no | not checked for existence |
| `enabled` | boolean or null | no | `create`: absent/null = `true`; `update`: absent keeps, `null` refused; only webhooks act on it |
| `area` | string[] | no | functional-area **codes** (P3); `update`: absent keeps (re-checked), `[]` clears |
| `acl_required` | boolean | no | `create`: only `false`; `update`: needs ACL manage (§6.1); only when the user asks (P3) |
| `version` | integer | no | ignored |
| `id` | uuid | no | `create`: never; `update`: equal to `args.id` |

**Output fields that matter:** `get_by_slug` / `get` → `data.id`, `data.version` (draft), `data.cfgData`, `data.enabled`, `data.area`, `data.access`. `list` → `data[]` rows and `pagination.total_records`. `create` / `update` → `data.id`, `data.version`, `data.cfg_data` (after the save's changes), `meta.scheduleSync`. `delete` → `data.slug`, `data.version`. `publish` → `data.version` (the publication number), `data.workflow_pub_c_id`. `get_publication` → `data.version`, `data.source_cfg_version` (compare with the draft's `version`), `data.published_at`; `data: null` = no publication. `run` → `data.execution_id`, `data.status` (`running` / `complete`), `data.result`. `list_runs` → `data.executions[]` (`id`, `status`, `result`, `started_at`, `error_message`). `get_run` → `status`, `result`, `workflow_version` (publication number here), `snapshot`, `step_logs[]` (`step_id`, `step_order`, `result`, `started_at`, `ended_at`, `result_meta_data`, `iterations`, `summary`, `evaluated_branch`). `test_step` → `result`, `output`, `error`, `config_resolved`, `engine_request` (P6). `get_run_logs` → `data.stepLogs[]` (flat, no loop iterations).

## validate_schema

Read-only, writes nothing, crosses no stage, needs no confirmation. **Only if the live tool lists it** (its `operation` enum as the client shows it now): if it's missing, or `operation` rejects it, skip every validation step for the rest of the conversation and go straight to the card; never report that as a payload problem.
- Call: `{ "operation": "validate_schema", "validate_schema_as": "create" | "update", "args": <exactly the args that operation will be sent> }`.
- It runs that operation's input checks (the request shape, the step checks S1–S4 of §6.4, trigger ids, `execution_limits`). It can't catch what Pivotly checks at save (unpublished `area` codes, `default_run_as_username`, the slug's uniqueness, a lock) or at run time (connectors, operations, step fields).
- **Passed** (text starts `validation: passed`) → the card for the same `args`; it may carry one muted line from `not_checked`.
- **Rejected** (each issue with its path) → no card. Fix mechanical issues yourself; a fix that changes a value the user gave or what they asked for (a slug, a step, a connection) is shown and asked first; values only the user knows are asked. A `core-data.tool.md` T7 issue (`workflow.tool.md` G12) is never a mechanical fix: name where the keys are and follow P21 (Safety). Validate again; after 3 failed rounds, stop and report.
- A pass never replaces the user's yes. A change requested at the card → rebuild, validate again, new card. The write can still fail: keep its error handling and never retry it unasked.

## Shared mechanics

- **Names as written, mixed by layer:** reads return camelCase rows (`cfgData`, `fullPath`, `aclRequired`; `parentItemId` is always `null` there); writes send snake_case `args.data` (`cfg_data`, `full_path`, `acl_required`) and the save answers in snake_case. Catalog fields are snake_case (`field_slug`, `runtime_schema`), connector rows camelCase (`displayName`, `executorType`). Tool args mix too (`connectorName`, `timeoutMs`, `executionId`; `max_steps`, `input_data`, `timeout_s`).
- **`cfg_data` keys** (§6.2): `triggers`, `steps`, `execution_limits` (`enabled`, `max_queued_runs`, `max_concurrent_runs`, each checked at save), `max_steps` (step budget, default 200), `default_run_as_username`, `run_as_id` (no run reads it; leave as stored), `variables` (copied into each run), `defaults` (the Portal's default Pivotly connection), `trigger`, `entrypoint`; any other key is stored as sent. The save may change `cfg_data`: triggers normalised (a trigger without an `id` gets a new uuid on every save: send stable ids), schedule configs rebuilt, and unknown fields of Pivotly steps removed (§6.4, §6.5.1, §6.5.3).
- **Update replaces `cfg_data` whole** (§8.6): read the current item first, change it, send the complete object with the current slug. No version check: the last write wins.
- **Triggers** (§6.5, P15):
  - `webhook`: `config.methods` (`GET`, `HEAD`, `POST`, `PUT`, `PATCH`, `DELETE`; none = all six); `config.verifier` `{ provider: bamboohr | intercom | mailchimp | telegram, secret_slug }` (the secret must be allowed for the workflow; for `telegram`, the bot's `set_webhook` call must carry the same secret token, and deliveries are JSON). Callers: a verified delivery, client credentials, or a signed-in user's own Bearer token checked for `workflow.execute` (§10.13).
  - `schedule`: new schedules use `cron_expression` and `timezone` (P15). The doc stores `start_date`, `end_date`, `max_executions` and `retry_policy` but doesn't apply them to the schedule (§6.5.3). When updating a Portal-made schedule, keep `mode`, `interval_seconds` and `stop_condition` as stored. A sync result comes back in `meta.scheduleSync` (`upserted`, `deleted`, `skipped[]` with `missing_cron`, `invalid_cron`, `invalid_run_as_id`, or `error`).
- **Trigger data** (§6.7, P16): `run`'s `input` becomes the run's trigger data, read as `${trigger_data.<key>}`; a webhook run reads `${trigger_data.body.<key>}` (and `query`, `headers`, `path_segments`); a schedule run has none; a run without input sees `${trigger_data}` as `{}` (P7). `retry_run` re-sends the original run's input (§10.4).
- **Expressions** (P7, rechecked 2026-11-17 unless marked): Python semantics (`'a' if x else 'b'`, `str()`, `len()`, `+` on strings); never a JavaScript ternary `a ? b : c` (a syntax error; in a `compose` step it ends the run); always `${<id>.field}`, never `.data.` (empty on a `variable` step; an `http` request step's output is the body itself); indexes `[0]`, never `.0`; `${var.<name>}` and `${steps['<id>']['field']}` work; **an unknown name or a missing key resolves to empty with no error, but a field read on a text output (`.body` on an `http` step's page) fails the step with `expression_error`: read a text output whole, as `${<id>}`** (2026-11-18). Not rechecked (2026-10-26): `.toUpperCase()` works and `sum()` doesn't; `'n=' + 3` fails without `str()`; `@{…}` is accepted; quoted `true` / `false` become `True` / `False`; an empty-list result comes back as `None`.

## Building steps

1. **Catalog reads first** (no approval): `list_connectors` → `get_connector` (`operations[].name`) → `get_operation_schema` (`fields[]`: `field_slug`, `source.location`, `runtime_schema.location`, `semantic_type`, `requiredGroups`). Then the connector card (Read when needed). `execute_operation` is not a read: it runs the operation for real, so it is an execution with its own card, only when the user chooses it (P17).
2. **Where values go** (§6.4.1): a field's location is `source.location`, else `runtime_schema.location`. `path` or `query` → `config.<location>.<field_slug>`; another location used by one field → `config.<location>`; shared by several → `config.<location>.<field_slug>`; none → `config.<field_slug>`.
3. **Step ids (P12, §6.4.1):** lowercase letters, digits and hyphens, starting and ending with a letter or digit, unique in the whole workflow, nested steps included; never `item`, `index`, `steps`, `trigger_data`, `secret`, `true`, `false`, `null`, `undefined`, `nan`, `infinity`, `math`, `date`, `json`, `array`, `object`, `string`, `number`, `boolean`, `console`, `process`, `require`, `module`, `eval`, `function`. The API checks only duplicate top-level ids, so a bad id still saves but can't be edited in the Portal. Name an existing bad id on the card; rename only when asked, changing every `runAfter` key and `${<id>…}` with it.
4. **On error and retries (P13, §6.4.1):** `config.onError` `stop` (Portal default) / `continue` / `retry`; `config.retries` an integer 0–10 (absent: the engine default, 3 attempts in all). Only the last attempt is recorded: never state how many attempts failed. Only on connector steps: never on `variable`, `compose`, `logic` or `http` `response` steps. Setting `onError` removes `config.on_error` (the engine reads `on_error` first). Never write `retryDelayMs` or `disabled`. Offer by purpose: `stop` when later steps need the output and there's no failure path; `retry` for a call that may fail briefly; `continue` when the step is optional.
5. **Edges (P14, §6.4.1):** `runAfter[<upstream id>]` is `["Succeeded"]` (on success), `["Failed"]` (on failure) or `["Succeeded", "Failed"]` (always), only between two top-level steps whose upstream step is a regular step, never a condition, switch or loop. Plan "on failure" / "always" only after a connector step: a failed loop still triggers its "on success" step, and a failing `compose` step ends the run before any edge.
6. **Graph rules (P7):** exactly one start step (only the first top-level step with an empty `runAfter` runs, 2026-11-17); for side-by-side work, nest siblings in the `actions` of one `condition` with `"expression": "${True}"`. Branch work goes in `actions` / `else.actions`, not in top-level steps gated on `true` / `false` (2026-10-26). **Never `switch`**: it never routes on dev (2026-11-17); use a chain of `condition` steps.
7. **Connections (P9):** `config.connection` holds a slug from `config-item_connection` `list_by_connector` (`connectorName`: the field's `runtime_schema.connection_type` when set, `pivotly` for every Pivotly connector, else the step's connector), or one the user named, or one an existing step uses. Pivotly steps without one use the default Pivotly connection in `defaults`. No `client_id` / `client_secret` in `config` (the save refuses them on Pivotly executor types, §6.4).
8. **`http` steps (P10):** author `response`, never `webhook_response`; offer to switch a step that still names it (an `update`).
9. **Reference check (P17):** every `${<id>…}` names a step that runs earlier on every path; `${item}` / `${index}` appear only inside a loop.
10. **Pivotly data and ingest steps (P21, `workflow.tool.md` G12):** a Pivotly data step's `pd_data` and a Pivotly ingest step's `pi_record_data` hold the record's own values only, never `_expands` or `_parameters`, in `config` or `configs`, nested steps included; see Safety.

## Workflows

**Setup checklist (P9)**: before the first run, and when a run fails on access, sign-in or a connection; reads only, one item at a time: each connection a step names (`config-item_connection` `get_connection`); each Pivotly data step's `system` (`config-item_system` `get_by_slug`) and its data access in that system; each script a step runs (`config-item_script` `get_by_slug`), needing no parameters (P7); published and enabled (`get_publication`, `get_by_slug`). The user or their admin makes the changes (`references/access-troubleshooting.md`).

**Find and read**: `list` (`search` or `slugContains`; `fetchType: "list"` for all rows; group by `area` yourself, P3) → `get_by_slug` → `get_publication` (draft `version` vs `source_cfg_version` tells whether the draft changed since the publish).

**Build steps**: follow Building steps; catalog reads and connection lookups need no approval. Ask the user for values only they know (slugs, mailboxes, systems) before any card. A Pivotly data or ingest step gets the record's own values only, no `_expands` or `_parameters` (P21, Safety).

**Check without running (P17)**: `validate_schema` (when listed), `get_operation_schema` for each step (operation active, required fields set, values at their locations), connection lookups, the step-id rule and the reference check. Report what was checked and what wasn't (connectors, live data, permissions at run time). Then offer, as options: test a step, publish and run, or stop here.

**Create**
1. Folder question, once, unless the user named one (P3): the codes other workflows use (`list` with `fetchType: "list"`, most used first, at most 4), **No folder** (default), or another folder (its `code` from `config-item_functional-area` `list_published`; never strip `fa-`). Ask for any other missing value now.
2. Build `args.data` (`slug`, `item_type: "workflow"`, `name`, `cfg_data` with stable trigger ids, one start step). `acl_required` only when the user asks (`false` on create).
3. Validate, only if the live tool lists `validate_schema` (otherwise go to step 4): `validate_schema_as: "create"` with the exact `create` args. Rejected → fix mechanical issues; ask before changing what the user gave; after 3 rounds, stop and report. Passed → step 4.
4. ⚠️ Card for `create` with the open Workflow preview panel of this `cfg_data` (P18) → Review card (render, then wait). A requested change → back to step 3.
5. `create` with exactly that payload. Report `data.id`, `version` and `meta.scheduleSync` (name any `skipped` trigger). On error: report, propose a fix, back to step 3; never retry unasked.
6. STOP. Offer: check without running, test a step, or publish.

**Update**
1. `get_by_slug` (current slug, `id`, complete `cfgData`). Apply the change to the whole object; keep trigger ids and Portal schedule keys (P15). A Pivotly data or ingest step whose saved `pd_data` / `pi_record_data` already holds `_expands` or `_parameters`: name where, never copy them or drop them silently, and follow P21 (Safety).
2. Validate, only if the live tool lists `validate_schema` (otherwise go to step 3): `validate_schema_as: "update"` with the exact `update` args (`id`, `data`). Same fix rules as Create.
3. ⚠️ Card for `update` with the open Workflow preview: "new" / "changed" chips, removed steps named (P18) → Review card (render, then wait). A requested change → back to step 2.
4. `update`. Report the new `version` and `meta.scheduleSync`; say runs still use the current publication. STOP; offer the publish.

**Show me the workflow (P18)**: no write and no card. Draw the saved draft (`get_by_slug`) by default. For what is live, `get_publication` holds no definition, only `version` and `source_cfg_version` (§9.2). When `source_cfg_version` equals the item's `version`, the saved draft is what is live: draw it as published v{n}. Otherwise draw the `snapshot` of the newest run whose `get_run` `workflow_version` equals the publication's `version` (`list_runs`, then `get_run`, §10.3; in `list_runs` that field is the item version, so match `source_cfg_version` there, §10.2). With no such run, say the live version can't be drawn here, and offer the draft with its differences unknown. Draw the preview alone, as `references/presentation.md` says; its note says which version it shows.

**Test a step (P6, P17)**: only when the user chose to test.
1. Build `step` from the saved definition (`get_by_slug` or `get`), or from an unsaved change (say it isn't saved). Put sample upstream outputs in `payload` (as the Portal does: `trigger_data` and outputs by step id), or take the user's sample output and run nothing. A saved step whose `pd_data` / `pi_record_data` holds `_expands` or `_parameters`: name where, never copy them into `step` or `steps`, and follow P21 (Safety).
2. ⚠️ Card for `test_step` naming the one step: "Really executes {connector} · {operation}" → Review card (render, then wait).
3. `test_step`. The answer (seen on dev 2026-11-17, P6) holds `step_id`, `kind`, `status`, `result`, `output`, `error` (`{ code, message, retryable, detail }`), `config_resolved`, `routing`, `attempts`, `duration_ms`, `warnings`, `engine_request`. Judge by `result`, not the HTTP status: `"failed"` is a failure even at 200 (§10.15). Report `error.message` and `error.code`, compare `config_resolved` with the `config` sent (an empty value = a mapping mistake, and so is an `expression_error` on a field of a text output (P7): name it), `attempts` for connector steps, and from `engine_request` only `method`, `status`, `duration_ms`. A `switch`'s `routing.taken` proves nothing (P7).
4. 503 / 504 (not configured, unavailable, timeout) or 404 on the route: don't loop; use the sandbox run in `references/run-control.md`.

**Publish**
1. `get_by_slug` and `get_publication`: show what the saved draft holds (draft `version`, the next publication number, Run As, triggers). A Pivotly data or ingest step in the draft holding `_expands` or `_parameters` → no Publish card: P21 (Safety).
2. ⚠️ Card for `publish` with the closed Workflow preview of the saved draft (P18) → Review card (render, then wait).
3. `publish`. Verify with `get_publication`: `version` and `source_cfg_version` equal to the draft's `version`. Report that. `RUN_AS_*` → P5. STOP; offer a run only as an option (P17).

**Run and follow (P8, P16, P17)**: only when the user chose to run.
1. Before the first run, the Setup checklist. `get_publication` (none → offer Publish first). Gather `input` from the user (no credentials, no control keys); if a step reads `${trigger_data.<key>}` and no input gives it, say so. A read in this conversation showed `_expands` or `_parameters` in the current publication's Pivotly data or ingest steps → no run card: P21 (Safety).
2. ⚠️ Card for `run` with each input key, `timeoutMs` ≤ 25000 (or `wait: "false"`) → Review card (render, then wait).
3. `run` once. `downstream call failed: portal_unreachable` after a long wait means the run started and goes on (P8, 2026-10-26/28): poll, never run again for the same request.
4. Poll `get_run` with `execution_id`: while `status` is `pending` (it stays so while executing, P8, 2026-11-17), one short line per poll ("3 of 5 steps logged"); growing `step_logs` mean running. If a step has already failed, draw the run view once mid-run (P19).
5. At `complete`, draw the run view once (P19, `references/presentation.md`), then explain (P7, P8, 2026-11-17): `success` doesn't mean every step succeeded (read each step's `result`); a step missing from `step_logs` never ran; a failed step's reason is `result_meta_data.error_message` (explain it with `references/connectors.md`).

**Show me that run (P19)**: "show me that run", "how did the last run go", "why did my run fail": `list_runs` (newest first) → `get_run` → the run view → the explanation. Use `get_run_logs` only when `get_run` fails, and say the view then has no nesting and no never-ran rows. No write, no buttons.

**Run again, stop, or cancel (P8)**
- **Run again:** ⚠️ card for `retry_run` that names the publication that will run (the current one, not necessarily the one the original ran), says it re-sends the original input and that every step runs again → Review card (render, then wait). For a fresh run with new input, use Run and follow instead. A read in this conversation showed `_expands` or `_parameters` in the current publication's Pivotly data or ingest steps → no `retry_run` card: P21 (Safety).
- **Cancel:** ⚠️ card for `cancel_run` → Review card (render, then wait). Report it as "marked canceled": an executing run's writes and sends may continue, and its result can be overwritten when it ends (2026-11-17). It reliably stops only a run that never started. HTTP 200 with `status: 400` and `data.error` = already finished.
- **Stop a long run:** only the stop switch built in beforehand (`references/run-control.md`); turning the workflow off doesn't stop a run. A run's deadline is 30 minutes after it is created (§10.1); what happens then is the engine's.

**Turn off or back on (P2)**: `get_by_slug` → ⚠️ `update` card with `enabled: false` (or `true`) and the full required data → Review card (render, then wait) → `update`. Say: webhooks refuse new calls, `run` still works, the publication stays active, schedules keep firing (stop those as below).

**Triggers and schedules (P2, P15)**
- Add or change a trigger: an Update with its card; then offer Publish (verified webhook calls read the publication's triggers, §6.5.2).
- **Stop a schedule:** ⚠️ `update` with that schedule trigger's `enabled: false` → card → save (`meta.scheduleSync` still lists it under `upserted`); then ⚠️ `publish`, its own card; confirm with `list_runs` after the next fire time (P2, 2026-10-28).
- A schedule-only workflow (every trigger a schedule) answers `run` by arming its schedules, not starting a run: say so on the run card (§10.1).

**Delete (permanent) (P1)**: only when the user asks to delete this workflow.
1. Read: `get_by_slug` (or `get`) and `get_publication`. Say what goes: the slug, the saved version, the active publication, its schedule and webhook triggers. If the user only wants it to stop, offer Turn off (P2) first.
2. ⚠️⚠️ First confirmation: the `delete` card, button "Delete permanently ↗" → Review card (render, then wait).
3. Second confirmation, in chat after the click: "Reply with the slug `<slug>` to delete it permanently." Only that exact slug goes on; anything else cancels.
4. `delete` with `args.id` only, plus `confirm_irreversible: true`. Report `data.slug` and that the slug can't be used again; schedules are disabled by the scheduler at their next due time (§6.5.3).

## Errors

| Error | Where | What to do |
|---|---|---|
| `Duplicate step ID`, `references non-existent step`, `Circular dependency detected`, `Duplicate trigger ID` | `create`, `update` (400) | Fix the graph or ids; validate again |
| `uses inline Pivotly credentials` | `create`, `update` | Remove `client_id` / `client_secret`; pick a connection (P9) |
| `invalid_input` with a `core-data.tool.md` T7 message at a `pd_data` / `pi_record_data` path, refused before any call | `create`, `update`, `validate_schema`, `test_step`, `execute_operation` | `workflow.tool.md` G12: a Pivotly data or ingest step's data holds `_expands` or a `_parameters` key. Explain it (P21, Safety); never retry with the key moved, renamed or hidden in a `${…}` expression; offer the change without it on a new card only when the user asks |
| `execution_limits…`, `run_as_id must be a uuid or null` | `create`, `update` | Fix the value (§6.6, §6.3) |
| `FA_NOT_PUBLISHED` (in the message, `error_code` `22023`) | `create`, `update` | Name the value. A code the user didn't send: a stored area was unpublished; offer to remove it, or `[]` (P3) |
| `ACL_MANAGE_GRANT_REQUIRED`, `42501` | `create`, `update` | Create unrestricted; restricting needs ACL manage (§6.1) |
| `23505` / `22023` slug exists | `create` | Pick another slug; a deleted workflow's slug never comes back |
| `22023` `Slug mismatch` | `update` | Send the current slug |
| `CFG_ITEM_LOCKED` (409) | `update`, `delete` | Locked by Configuration Transport: change it in its source and promote again. Only `area`, `enabled`, `full_path`, `parent_item_id`, `acl_required` still change (P4, §8.6) |
| `RUN_AS_USERNAME_INVALID` / `_NOT_FOUND` / `_AMBIGUOUS`, other `RUN_AS_*` | `create`, `update`, `publish` | Say what it means; ask for the right username or blank; never retry with a guess (P5) |
| `NOT_FOUND` (404) | reads, `update`, `delete`, runs | Missing, or exists but you can't view it: say both (P4) |
| `WF_NOT_FOUND` | `publish` | As `NOT_FOUND` |
| `ACCESS_DENIED` or `You do not have the <code> permission.` (403) | any | Name the missing permission (P4); never retry |
| `NOT_PUBLISHED` (409; 422 inside HTTP 200 for schedule-only) | `run`, `retry_run` | Offer Publish (its own card) |
| `Concurrent execution limit reached` (429 inside HTTP 200) | `run` | 3 runs already waiting or running: wait, then offer again |
| `RECURSION_DEPTH_EXCEEDED`, `SELF_OR_CYCLIC_CALL` (422 inside HTTP 200) | `run` from a chain | Explain; don't retry |
| `Execution not found` / `… for this workflow` | run operations | Check the run id and slug |
| 503 / 504 / 502 | `test_step` | Step hook down or slow: sandbox run (P6) |
| `Operation not found`, `Connector not found` | catalog reads | Re-read `list_connectors` / `get_connector` |
| `connectionSlug is required not found`, engine text + ` not found` (404), 500 | `execute_operation` | Fix the slug or params; engine failures arrive as 404 (§10.10) |
| Step `error_message` in `get_run` | runs | `references/connectors.md`; access, sign-in or connection → Setup checklist |

## User phrasing → call

| User says | Call |
|---|---|
| "show my workflows", "find the order workflow" | `list` (`search`) |
| "build me a workflow that…", "build a workflow that…", "automate: when X happens, do Y", "plan a workflow from this spec", "continue the workflow build" | build-workflow: say in one line that it plans and checks the build, and hand over (P20); never Create |
| "create a workflow called X" with its steps given | Building steps → Create, here (P20) |
| "just check it, don't run anything" | Check without running (P17) |
| "put it in the Finance folder" | `area` with the code from `config-item_functional-area` `list_published` (P3) |
| "show me the workflow", "what does it look like" | Show me the workflow (P18): `get_by_slug`, preview, no write |
| "give me the preview as a file" | the filled `.html` file (P18, P19) |
| "test the load-orders step" | Test a step: `test_step`, one card (P6, P17) |
| "retry the step if it fails" | `config.onError: "retry"`, `config.retries` (P13), an `update` |
| "if it fails, email me" | an email step on an "after a fails" edge (`["Failed"]`, P14); the card says the run's result stays `success` |
| "use a switch" | not until it routes: a chain of `condition` steps (P7) |
| "publish it" | Publish (`publish`, closed preview) |
| "run it for order SO-1" | Run and follow: `run` with `input` `{ "order_id": "SO-1" }` (P16) |
| "run it as the integration account" | `default_run_as_username` (an `update`, then publish); `run` can't name an account (P5) |
| "run it as me" | leave `default_run_as_username` blank: runs act as whoever starts them; never the user's username (P5) |
| "have this step write the records as user X", "skip the rules when the step saves" | refuse (P21): no card and no call; the Pivotly Portal or an administrator; no workaround ("run it as the integration account" stays P5) |
| "show me that run", "how did the last run go", "why did my run fail" | `list_runs` → `get_run` → run view (P19) |
| "retry that run" | `retry_run`: runs the current publication; say so (P8) |
| "stop that run" | `cancel_run`: it only marks the run; work may continue (P8) |
| "turn the workflow off", "stop the webhook" | `update` with `enabled: false` (P2) |
| "stop the nightly schedule" | schedule trigger `enabled: false` → `update`, then `publish` (P2) |
| "delete the workflow" | Delete (permanent): read, ⚠️⚠️ card, slug confirmation (P1) |
| "clean up the test workflow" | nothing is deleted unless the user asks to delete that workflow (P1); offer Turn off |
| "my workflow doesn't work", "access denied" | Setup checklist (P9), then `references/access-troubleshooting.md` |
| "is it live?" | `get_publication` vs `get_by_slug` `version` |
| "check this before saving", "is this valid?" | `validate_schema` with `validate_schema_as: "create"` or `"update"` |
| "what fields does this step take?" | `get_operation_schema` |

## Pitfalls

- **Draft vs publication** (§1, §9): saving never changes what runs; runs, retries, webhooks and schedules execute the current publication. A webhook call that isn't signature-verified still reads `enabled`, triggers, `max_steps` and `execution_limits` from the draft (§6.5.2).
- **Update replaces `cfg_data`** whole (§8.6); a missing trigger `id` gets a new uuid on every save, which re-creates its schedule (§6.5.1).
- **Save checks only structure** (§6.4): ids, `runAfter` keys, cycles, inline credentials, top-level steps only. Connectors, operations and fields fail only when the step runs.
- **Delete is permanent** (P1, §8.7): the workflow and its publication go; the slug can't be used again, by any item type.
- **`enabled: false` doesn't stop `run`**, retries or schedules (P2, §6.1).
- **`on_error` wins over `onError`** in the engine (P13): setting `onError` removes `on_error`.
- **An id the Portal refuses still saves** (P12), then can't be edited in the Portal.
- **A run's `success` doesn't mean every step succeeded** (P7, 2026-11-17): with `continue`, or with a failure path even on `stop`, the run ends `success`; read each step's `result`.
- **A failing step** (P7, 2026-11-17): its "on failure" and "always" edges fire whatever its `onError`; `stop` without such an edge ends the run `error`; `retry` retries `retries` times about 2 s apart, and only the last attempt is recorded: never say how many attempts ran or failed.
- **`foreach`** (P7, 2026-11-17): a failing body doesn't stop the loop; the loop ends `error`, yet its "on success" step still runs. A `compose` expression error ends the run (inside a loop: that iteration only).
- **Only the first start step runs**; extra start steps aren't even recorded (P7, 2026-11-17). A step missing from `step_logs` never ran, even on `success`.
- **`http` `response`** sends `${…}` in `body` unresolved, and manual runs with a `response` step still answered 202 (P7, 2026-10-26).
- **Script parameters** don't reach a script started from a Pivotly script step (P7, 2026-10-26); **data access is per system**: `READ_ACCESS_DENIED` or "upsert requires insert and update access" usually means no grant on that `system` (P7, 2026-10-26).
- **`get_run` shows `pending`** while a run executes (P8, 2026-11-17); the `run` answer's `running` is only a label (§10.1).
- **A long wait times out** (P8, 2026-10-26/28): the MCP call gets 30 s; a run with a longer `timeoutMs` keeps going after `portal_unreachable`.
- **`retry_run` runs the current publication** and re-sends the original input (P8, 2026-11-17); **a cancel only marks the run** (P8, 2026-11-17).
- **`list_runs`' `workflow_version`** is the published item version; `get_run`'s is the publication number (§10.2, §10.3).
- **Filtering `list` on `area`** answered 500, then 502 for a while (P3, 2026-10-29): list and group yourself.
- **Slug lengths** (§6.1, §14): stored slugs may be up to 128 characters, but run routes take 1–100; the tool's create rule keeps new slugs within 100.
