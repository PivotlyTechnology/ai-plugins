---
name: manage-script
description: Find, read, list, create, update, permanently delete, publish, test-run and run Pivotly scripts (config items whose cfg_data.script holds Python source), follow, wait for and terminate their jobs, read job history and queue status, and manage their cron schedules through the Pivotly MCP tool config-item_script, checking every save with validate_schema first. Use it whenever someone mentions a Pivotly script, a script job or run, or a script schedule, even without naming Pivotly, e.g. create a script called daily-sales-sync, save this code to the script, test this code before publishing, publish my script, run the sales sync for region emea, did my run finish, stop that job, run it every weekday at 7, is the script stale, turn that script off, delete the script for good, SCRIPT_JOB_IN_FLIGHT, FA_NOT_PUBLISHED. Writing or fixing the Python itself belongs to the write-script skill. Python inside a workflow step (a Code Script step) belongs to the manage-workflow skill.
category: core
---

```skill
category: core
```

# Manage Pivotly scripts

Drives the MCP tool `config-item_script`. `§` numbers cite the internal script REST reference (revision 2026-11-12). That doc is not shipped with this skill; everything needed is here.

## Safety / confirmation policy

- **Every write needs its own yes.** The mutating operations are `create`, `update`, `delete_permanently`, `publish`, `test_run`, `run`, `terminate`, `create_schedule`, `update_schedule`, `delete_schedule`. Before each call: build the final payload, show it on the Review card (render with `show_widget`; Markdown only when that tool is unavailable), and wait for the user's explicit yes **for that exact call**. One yes covers one call, never a chain. Never retry a failed write unasked.
- **Validate before every save card.** Before any `create` or `update` card, run `validate_schema` on the exact args (only if the live tool lists it, see `validate_schema`).
- **One stage, one gate.** Stages: save (`create`/`update`) → publish (`publish`) → run (`test_run`, `run`, schedule fires). Never advance a stage unasked. "Create and publish it" is two cards: save, report the saved result, then ask about publishing with the saved version on screen. "Publish and run" is two cards too.
- **Python is out of scope.** Never write, edit, fix or explain the Python here. That is the `write-script` skill. It hands over three things: the finished code, the `param_inputs` payload it expects, and a list of side-effect calls (what the code writes, deletes, sends or starts). Put the code into `cfg_data.script` (or `script_content`) **byte for byte unchanged**, show the side-effect list on the card before any save, `test_run` or `run`, then make the call. If the user wants the code changed, hand back to `write-script`.
- **Code without a side-effect list** (pasted by the user): the card says "Side effects not reviewed" and offers to let `write-script` list them first. Don't analyse the code yourself.
- **Delete is permanent** (⚠️⚠️, §8.7). `delete_permanently` removes the script and its publication for good; it cannot be undone. To turn a script off without deleting it, `update` with `enabled: false`. Never call a delete "disable".
- **Irreversible calls carry `confirm_irreversible: true` (server rule).** The server refuses `delete_permanently`, `test_run` and `run` unless the call has `confirm_irreversible: true` next to `operation` (never inside `args`). Add it only to the one call the user has just approved on its card; never to any other call, where the server refuses it too. A refusal that names `confirm_irreversible` means nothing was sent: show the card and wait for a yes. Never add the flag just to get past the refusal.
- Read-only operations (and `validate_schema`) need no confirmation.

## Review card

Every ⚠️ step shows this card and waits for the reply. Never call the tool before it.

**Render procedure (required, in this order):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]` (silently).
3. Call `show_widget` with the HTML card below and a specific `title` such as `review_create_script_daily_sales_sync`.
4. End the turn. Don't restate the card in prose. Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback. Never put `<details>` or HTML in the fallback.

**What the visible part shows.** Header: icon, target name (`display_name`, else `name`, else slug), subtitle `{what happens} · {description}`. Summary header "Setting" | "Value". Rows by operation:
- `create` / `update`: Slug, Name, Functional Areas, On/Off, Restricted, Runs as, Limits, Code ("Python · n lines", from write-script or pasted), plus for `update` what changes.
- `publish`: the **saved** result (slug, item `version` that becomes `published_version`, currently published version, runs in flight if known).
- `test_run` / `run`: script slug, which code (sent code, or published version n), inputs (one row per `param_inputs` entry: name → value), mode, runs as.
- `create_schedule` / `update_schedule`: script, cron expression (verbatim) and the user's own words for it, time zone, on/off, inputs, runs as, and "fires run the published version".
- `terminate`, `delete_schedule`, `delete_permanently`: the target and its current state.
- **Side effects** (save, `test_run`, `run`): each write-script side-effect call as its own visible row, or "Side effects not reviewed".

Warning line when needed: test runs and runs really execute the code; publish replaces the live copy; delete is permanent.

**Plain words** (visible summary and All settings only; Markdown preview and JSON keep exact names)
| Source value | Say |
|---|---|
| `enabled: true` / `false` | On / Off (runs by slug refused, scheduled fires skipped) |
| `acl_required: true` | Restricted (needs a resource ACL grant on the script) |
| `area` | Functional Areas (codes) |
| `execution_limits.enabled: true` + `max_queued_runs: n` | Queue limit on · at most n waiting |
| `execution_limits.max_concurrent_runs: n` | max concurrent runs n |
| `concurrency.single_active_enabled: true` | One run at a time |
| `concurrency.min_seconds_between_jobs: n` | At least n s between runs |
| `default_run_as_username` | Runs as service account {name} by default |
| `run_as_id` | Runs as service account {id}; `null` → default |
| `mode: queue` / `queue_nowait` / `immediate` | Queue, wait up to 30 s / Queue, return at once / Start at once |
| `force: true` | Publish even with runs in flight |
| `timezone` | Time zone (default UTC) |

**Icon per object type** (Tabler outline): script save → `ti-code`; publish → `ti-rocket`; test_run / run → `ti-player-play`; terminate → `ti-player-stop`; schedule → `ti-clock`; delete → `ti-trash`.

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
    <span style="color:var(--text-secondary)">{Setting label}</span><span style="font-weight:500">{Plain value}</span>
  </div>
  <p style="font-size:13px;color:var(--text-secondary);margin:14px 0 0">{notable settings, joined with ·}</p>
  {only if it runs code, replaces the live copy, or is permanent:}
  <p style="font-size:13px;color:var(--text-warning);margin:6px 0 0">{warning, one line}</p>
  <div style="display:flex;gap:8px;margin-top:14px">
    <button onclick="sendPrompt('Yes, {operation} {target}')">{Verb} {object type} ↗</button>
    <button onclick="sendPrompt('I want to change something in {target}')">Request changes ↗</button>
  </div>
</div>
<details class="rc-panel"><summary>All settings</summary>
  {repeat per group: Identity, Code, Run settings, Access, Side effects}
  <p class="rc-group">{Group}</p>
  <div class="rc-kv"><span class="k">{Label}</span><span>{plain value, or <code>exact_id</code>}</span>{…one pair per setting}</div>
</details>
<details class="rc-panel"><summary>Markdown preview</summary>
  {one table per list in the payload, e.g. param_inputs or area, then the scalar keys:}
  <table class="rc-md"><thead><tr><th>{exact key}</th>{…}</tr></thead><tbody><tr><td><code>{exact value}</code></td>{… "—" when unset}</tr></tbody></table>
  <table class="rc-md"><thead><tr><th>args key</th><th>value</th></tr></thead><tbody><tr><td><code>{exact.key.path}</code></td><td><code>{exact value}</code></td></tr></tbody></table>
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
The JSON panel holds the full payload, the whole Python source included. Proceed buttons: "Create script ↗", "Save script ↗", "Publish script ↗", "Test-run code ↗", "Run script ↗", "Stop job ↗", "Create schedule ↗", "Save schedule ↗", "Delete schedule ↗", "Delete permanently ↗".

**Markdown fallback (only when the render procedure can't run):**
> **{Target display name}**
> {What happens} · {description}
>
> | Setting | Value |
> |---|---|
> | {Setting label} | **{Plain value}** |
>
> {notable settings, joined with ·} · {warning, if any}
>
> Reply **yes** to {verb} {object type}, or **show settings** / **show markdown** / **show JSON** to see more.

On request: settings as a two-column Markdown table, markdown as Markdown tables with exact names in backticks, JSON in a fenced ` ```json ` block.

## Mental model

- A **script** is a config item (`item_type: script`) whose `cfg_data.script` is Python source, plus optional run settings (`execution_limits`, `concurrency`, `default_run_as_username`, `display_name`, `description`) (§1, §6.2).
- **Draft and published.** Every save bumps `version`. `publish` copies the whole current `cfg_data` into the script's single publication and records `published_version`. `run`, schedule fires and event-started runs use the **published** copy; `test_run` runs the code it is sent (§1). `is_stale: true` means unpublished edits exist (§8.3).
- **Jobs.** Each run is a job: `pending` → `processing` → `complete` with `result` `success`, `warning`, `error` or `canceled`; a limit refusal writes `complete`/`skipped` (§10).
- **Schedules** fire cron runs of the published script (§10.12).
- Identity: item `id` (UUID) and `slug` (unique across all item types, immutable).
- To write or fix a script's Python, or explain a failure raised inside the script, use the `write-script` skill.

## Prerequisites

- The `config-item_script` tool (Pivotly MCP server), connected and signed in. The tenant comes from the MCP connection's `x-tenant-id` header; headers are not tool inputs.
- Role permissions per operation (§3.2): `script.list` (`filter`, `list`), `script.view` (`get_by_slug`, `get`, `get_publication`), `script.create`, `script.edit`, `script.delete`, `script.publish`, `job.view` (`list_script_jobs`, `list_schedule_jobs`, `get_job`), `script_job.create` (`test_run`), `script_job.execute` (`run`), `script_job.view` (`get_job_status`, `wait_for_job`, `list_python_jobs`, `get_script_queue_status`), `script_job.terminate`, `script_schedule.view` or `script_schedule.list` (`list_script_schedules`), `script_schedule.create`, `script_schedule.edit`, `script_schedule.delete`. A missing permission returns 403 `{"error":"Authorization failed. You don't have access to perform this action."}`: report it, don't retry.
- Gaps in the tool listing: it declares no output schema and no annotations. Results are the raw API response; the output shapes and side effects below come from the REST contract.

## Calling the tool

Input: `{ "operation": "<op>", "validate_schema_as"?: "create" | "update", "args": { … } }`. `args` and `args.data` reject unknown keys (the schema has `additionalProperties: false`), although the REST layer would drop them: send only the keys below.

**`args` properties** (as in the tool schema):
| Property | Type | Used by → notes |
|---|---|---|
| `id` | string (UUID) | `get`, `update`, `delete_permanently`: item id (required). `get_job`: job id. `update_schedule`, `delete_schedule`: schedule id. `filter`: exact match |
| `createdBy`, `modifiedBy`, `parentItemId` | string (UUID pattern) | `filter` only, exact match |
| `slug` | string | `get_by_slug`, `publish`, `get_publication`, `list_script_schedules`: required (min 1). `filter`: exact match |
| `name`, `description`, `fullPath` | string | `filter` only, exact match |
| `version`, `depth` | number | `filter` only |
| `enabled` | boolean or string | `filter`: boolean or `true`/`false`/`1`/`0`. `create_schedule`, `update_schedule`: boolean (default `true`) |
| `isDeleted` | boolean or `true`/`false`/`1`/`0` | `filter` only |
| `page` | integer ≥ 0 | `filter`: ≥ 1, default 1. `list`, `list_script_jobs`, `list_schedule_jobs`, `list_script_schedules`: zero-based, default 0 |
| `limit` | integer 0–100 | `filter` only, default 25 |
| `fetchType` | `list` \| `paginated` | `list` only; `list` returns every row |
| `pageSize` | integer 1–100 | `list`, job lists, `list_script_schedules`; default 25 |
| `slugContains`, `search` | string | `list` only; case-insensitive substring (`search`: name or slug) |
| `sortModel` | array of `{field, sort: asc\|desc}` | `list`, job lists, `list_script_schedules` |
| `filterModel` | array, or object `{items, logicOperator, quickFilterValues, quickFilterLogicOperator}` | see Shared mechanics |
| `parameters` | object | `create`/`update`: `{ id? }` (create: no id; update: equals `args.id`). `test_run`: passed to the run. `create_schedule`/`update_schedule`: `{ max_retries?, param_inputs? }` |
| `data` | object | `create`/`update`: required item data (below). `delete_permanently`: optional, never sent |
| `force` | boolean | `publish` only, default `false` |
| `itemId` | string (UUID) | `list_script_jobs`: required script item id |
| `tenantId` | string (UUID) | job lists: validated, does not filter |
| `scheduleId` | string (UUID) | `list_schedule_jobs`: required |
| `script_content` | string | `test_run`: required code, not blank |
| `script_slug` | string | `test_run`, `run`, `get_script_queue_status`: required |
| `script_id` | string (UUID) | `test_run` only; stored in the run input |
| `mode` | `queue` \| `queue_nowait` \| `immediate` | `test_run`, `run`, `terminate`; default `queue` |
| `run_as_id` | UUID or `null` | `test_run`, `run`, `create_schedule`, `update_schedule` (§3.4) |
| `param_inputs` | array of `{name, value, data_type, description?}` | `run` only (test_run and schedules put it inside `parameters`) |
| `job_id` | string (UUID) | `get_job_status`, `wait_for_job`, `terminate`: required |
| `timeout` | integer 1000–300000 ms | `wait_for_job`, default 30000 |
| `reason`, `requested_by` | string | `terminate`; defaults `user_requested`, `api_user` |
| `statuses` | string | `list_python_jobs`: one comma-separated string of `pending`, `processing`, `cancel_requested`, `complete`; default `pending,processing` |
| `start`, `end` | integer (≥ 0, ≥ 1) | `list_python_jobs`; defaults 0 and 100 |
| `cronExpression` | string | `create_schedule`: required; `update_schedule`: optional |
| `timezone` | string | schedules; IANA name, default `UTC` |
| `info` | object | schedules; free-form; update replaces it whole |
| `scriptSlug` | string | `create_schedule`: required |

**`args.data`** (`create`/`update`, §6.1, §8.5, §8.6): `item_type` (required, exactly `script`), `slug` (required, `^[a-z][a-z0-9_-]{0,127}$`; update: the current slug), `cfg_data` (required object), `name` (≤ 255; create default = slug), `description` (≤ 1000 or `null`), `parent_item_id` (UUID), `full_path` (≤ 500; default = slug), `enabled` (boolean or `null`; create default `true`; update: `null` fails 409 `23502`), `area` (string[]), `acl_required` (boolean), `id` (create: forbidden; update: equals `args.id`). Ignored or server-set, never send: `version`, `depth`, `created_at`, `created_by`, `modified_at`, `modified_by`.

**`cfg_data`** (§6.2). The save checks only `default_run_as_username`; the rest is checked at `publish`:
| Key | Rule |
|---|---|
| `script` | Python source; non-blank string at publish, else `SCRIPT_REQUIRED` |
| `execution_limits` | object or `null`: `enabled` (boolean; limits apply only when `true`), `max_queued_runs` (int ≥ 1), `max_concurrent_runs` (int ≥ 1); else `EXECUTION_LIMITS_INVALID` |
| `concurrency` | object or `null`: `single_active_enabled` (boolean), `min_seconds_between_jobs` (number ≥ 0, use a whole number: a fractional value makes new runs fail with 500 `Failed to queue Python job`); else `CONCURRENCY_INVALID` |
| `default_run_as_username` | service-account username or `null`; `RUN_AS_USERNAME_INVALID` / `RUN_AS_USERNAME_NOT_FOUND` / `RUN_AS_USERNAME_AMBIGUOUS`, then the Run As checks (§3.4); fixed at publish time |
| `display_name`, `description` | publication display name and description (fall back to item `name`/`slug`, item `description`) |
| any other key | stored and published unchanged |

## Operations

### Reads (no confirmation)
| Operation | § | Required args | Returns (fields that matter) |
|---|---|---|---|
| `filter` | §8.1 | none (`itemType=script` is sent for you) | `data[]` rows, camelCase, no `pagination`, no set order |
| `get_by_slug` | §8.2 | `slug` | `data` row + `access` {`acl_required`, `can_view`, `can_edit`, `can_execute`, `can_publish`, `can_delete`, `can_manage`}; no publication fields |
| `get` | §8.3 | `id` | row + `is_published`, `published_version`, `is_stale`, `access` |
| `list` | §8.4 | none | `data[]` (`id`, `slug`, `name`, `enabled`, `cfgData`, `area`, `is_published`, `published_version`, `is_stale`, …) + `pagination` {`page`, `page_size`, `total_records`} |
| `get_publication` | §9.2 | `slug` | `{slug, active, displayName, description, cfgData, publishedVersion, publishedAt, publishedBy}`, or `data: null` with message `Script has no active publication` |

Reads return camelCase (`cfgData`, `aclRequired`, `fullPath`); saves send and return snake_case (`cfg_data`, `acl_required`, `full_path`). Errors: 404 `NOT_FOUND` `No viewable configuration item matches the request not found` (missing, or restricted and not viewable to the caller) → tell the user, check the slug/id. `get` with a non-UUID id → 500 `Internal server error`.

### `create` ⚠️ (§8.5)

**Slug check before create (S1).** Once the slug is chosen, and before `validate_schema` and the create Review card, call `pivotly_check_slug` with `{ "slug": "<slug>" }`. It is a read: no card, no approval. Slugs are unique across every config item type, and a deleted item keeps its slug, so a `get_by_slug` on this type alone is not enough. `taken` → name each holder (item type, name, deleted or not), propose a free slug and check it again; no create card. `unknown` → say which types could not be checked (`not_checked`) and add that as a warning line on the card. `available` → go on. The create can still be refused as a duplicate; then follow the error table.

- Required: `args.data` with `item_type: "script"`, `slug`, `cfg_data`. Saving never publishes. Not idempotent (same slug again → 409).
- Returns 201, `data` = saved item (snake_case: `id`, `version: 1`, …); keep `data.id`.
- Errors → action: 409 `23505` slug taken by a script, or 400 `22023` slug used by another type → ask for another slug. 409 `23514` slug breaks the pattern → fix (mechanical) or ask. 400 `FA_NOT_PUBLISHED` → ask for the right Functional Area code. 400 `ACL_MANAGE_GRANT_REQUIRED` → create with `acl_required` omitted/false, restrict later by `update`. `RUN_AS_USERNAME_*` / `RUN_AS_*` → ask for a valid service account. 403 `ACCESS_DENIED` `script.create is required to create this item` → report.

### `update` ⚠️ (§8.6)
- Required: `args.id` and `args.data` with `item_type: "script"`, the **current** `slug`, and the **complete** `cfg_data` (it replaces the stored one whole). Read with `get` first and start from its values. Other fields: absent → kept.
- An unknown id **creates** a new script (`meta.action: "insert"`); check `meta.action` after the call.
- Changes only the draft; the publication stays until the next `publish` (`is_stale` becomes `true`). `version` is ignored (no optimistic lock).
- Errors → action: 400 `22023` `Slug mismatch …` → send the stored slug. 400 `FA_NOT_PUBLISHED`, also when `area` is omitted but a stored code is no longer published → ask for corrected `area`. 409 `CFG_ITEM_LOCKED` (item locked by configuration transport; changing `name`, `description`, `slug`, `item_type` or `cfg_data` is refused, `enabled`, `full_path`, `parent_item_id`, `area`, `acl_required` still pass) → report. 409 `23502` → `name`/`full_path` blank or `enabled: null`; fix. §6.4 errors under Functional Areas and restriction below.

### `delete_permanently` ⚠️⚠️ (§8.7)
- Required: `args.id`. Removes the active publication, then the item, **permanently**; it cannot be undone. Not idempotent (second call → 404). The tool targets the item with this id whatever its type: confirm the id is the script's (from `get`).
- Afterwards: `get`/`get_by_slug` → 404, `run` → 404, `get_publication` → `data: null`, and an `update` to the same id would create a new script. Job history and schedules stay; each schedule turns itself off at its next fire.
- Errors: 409 `CFG_ITEM_LOCKED` → report; 403 `ACCESS_DENIED` → report.

### `publish` ⚠️ (§9.1)
- Required: `args.slug`; optional `force` (default `false`).
- Copies the whole saved `cfg_data` into the publication; `published_version` = current item `version`. Runs already queued keep their copy. A disabled script can be published (its runs stay blocked). Republishing unchanged rewrites the same copy.
- Returns `data: {slug, published_version}`; with `force: true`, `meta.forced` and `meta.inFlightAtPublish`.
- Errors → action: 409 `SCRIPT_JOB_IN_FLIGHT` (`details.inFlightCount`, `details.inFlightJobs` up to 10) → show the jobs; offer to wait, `terminate`, or publish with `force: true` (a new card). 400 `SCRIPT_REQUIRED` / `EXECUTION_LIMITS_INVALID` / `CONCURRENCY_INVALID` → fix `cfg_data` with `update` (new card), then publish again. 404 `Script not found` → check the slug. `RUN_AS_*` → ask about `default_run_as_username`.

### `validate_schema` (read-only; derived by the tool, no doc §)
- Only if the live tool's `operation` enum lists `validate_schema`. If it doesn't, or a call is refused because `operation` doesn't accept it, skip validation for the rest of the conversation; never report that as a payload problem.
- Input: `validate_schema_as: "create"` or `"update"` and **exactly** the `args` that operation will be sent. Runs the same input checks and writes nothing.
- **Passed** (result text starts with `validation: passed`): show the card for the same args; it may add one muted line from the result's `not_checked` (e.g. "uniqueness, references and permissions are checked when it saves").
- **Rejected** (each issue with its path, e.g. `args.data.slug: …`): no card. Fix mechanical issues yourself (`item_type` missing, a doc default, your own typing mistake). A fix that changes a value the user gave or what they asked for (their slug, an `area` code, the code itself): show it and ask first. Never change the Python: hand back to `write-script`. Validate again; after 3 rounds, stop and report.
- A pass never replaces the yes. The save can still fail (slug taken, `FA_NOT_PUBLISHED`, permissions, Run As): normal error handling, no automatic retry.

### Runs and jobs
| Operation | § | Args | Returns / notes |
|---|---|---|---|
| `test_run` ⚠️ | §10.4 | `script_content`, `script_slug` required; `parameters` (e.g. `{ "param_inputs": [ … ] }`), `script_id`, `mode`, `run_as_id` | 201 `{kind: "created", jobId}` or `{kind: "skipped", reason, existingJobId}`. Runs the sent code for real. `script_slug` must name a live script or an active publication (404 `Script with slug <slug> not found`); its limits, concurrency and default Run As apply |
| `run` ⚠️ | §10.5 | `script_slug` required; `param_inputs`, `mode`, `run_as_id` | Runs the **published** code. See run results below |
| `get_job_status` | §10.6 | `job_id` | `{job_id, status, result, result_data, created_at, started_at, ended_at, retry_count, max_retries, message, error?}`. Unknown id → 400 `Job with ID <job_id> not found` |
| `wait_for_job` | §10.7 | `job_id`; `timeout` | finished job when `complete` with result other than `error`. 500 `Job <job_id> did not complete within timeout` (also unknown id) or `Job <job_id> failed: <message>` → read `get_job_status` |
| `get_job` | §10.3 | `id` (job id) | full job row with `inputData` (code and parameters run), `configData`, `metaData`, `resultData`. 404 `Job not found` |
| `terminate` ⚠️ | §10.8 | `job_id`; `reason`, `requested_by`, `mode` | `{action: cancelled\|terminated\|none, success, message}`. Cooperative: follow with `get_job_status`. `none` → already complete or already `cancel_requested` |
| `list_script_jobs` | §10.1 | `itemId`; paging, sort, filter, `tenantId` | job rows newest first + `pagination`; every tenant and user |
| `list_schedule_jobs` | §10.2 | `scheduleId`; as above | jobs a schedule started |
| `list_python_jobs` | §10.9 | `statuses`, `start`, `end` | `{jobs, count}` across every script, user and tenant |
| `get_script_queue_status` | §10.10 | `script_slug` | `{scriptSlug, active, queued, counts, limits, atCapacity}` |

**`run` results by mode** (§10.5). `queue` (default) waits up to 30 s: 200 `{completed: true, row, job_id}`, or 202 `{completed: false, save, message, job_id}` when not finished **or when it finished with `result: error`** → always check a 202 with `get_job_status`. `queue_nowait`: 201 `{kind, jobId, job_id}` at once (use it when a run starts another run of the same script and `max_concurrent_runs` is 1). `immediate`: starts at once, skips the queued-run limit; 200 when finished (any result); runner failures return an error with no job id although the job is already queued: find it with `list_script_jobs` or `list_python_jobs` before retrying. Skips (concurrency) return `kind: "skipped"`, `reason` `single_active` or `min_seconds_between_jobs`, `job_id: null`. The HTTP status matters: 202 replies carry `status: 200` in the body.

**Run errors → action.** 404 `Script not published not found` (never published, inactive, disabled or deleted) → offer `publish` or `update` with `enabled: true`. 409 `MAX_QUEUED_EXCEEDED` (`details.limitSnapshot`) → a skipped job was recorded; show the queue with `get_script_queue_status`, ask before trying again. 500 `Failed to queue Python job` → check `min_seconds_between_jobs` is whole. `run_as_id must be a uuid or null` → fix the id. `RUN_AS_*` → ask.

### Schedules
| Operation | § | Args | Returns / notes |
|---|---|---|---|
| `list_script_schedules` | §10.11 | `slug`; paging, sort, filter | `{rows, rowCount}`; camelCase rows (`id`, `cronExpression`, `timezone`, `enabled`, `parameters`, `nextFireAt`, `lastFireAt`, `runAsId`, `info`, …); deleted schedules left out |
| `create_schedule` ⚠️ | §10.12 | `scriptSlug`, `cronExpression` required; `timezone`, `enabled`, `info`, `parameters` `{max_retries?, param_inputs?}`, `run_as_id` | 200, saved schedule (snake_case, `id`, `next_fire_at`, …) + `published` |
| `update_schedule` ⚠️ | §10.13 | `id` required; `cronExpression`, `timezone`, `enabled`, `info` (whole), `parameters` (whole), `run_as_id` (`null` clears) | saved schedule; only fields sent change; slug can't change; applies from the next fire |
| `delete_schedule` ⚠️ | §10.14 | `id` | `{deleted: true, id}`; stops firing; past jobs stay; second call 409 `Schedule '<id>' is already deleted` |

Fires run the **published** script as the §3.4 Run As account. Disabled script → fire skipped. No active publication at a fire → the schedule turns itself off (`enabled: false`, `info.disabled_reason: "item_resolution_failed"`, `info.disabled_details.reason: "unpublished_or_deleted"`). So a schedule for an unpublished script (`published: false`) is turned off at its first fire unless it is published by then: say so on the card. Errors: 400 `Invalid cron expression: "<expr>". <reason>` (also more often than every 10 s for 6-field expressions) → ask for a new expression. 404 `Config item not found` / 400 `Config item <slug> not found` → check the slug. 404 `Script schedule not found` → check the id.

## Shared mechanics

- **Envelope** (§4): success `{data, meta, status, error: false, message?, pagination?}`; error `{data: null, meta, status, error: true, message, details?, error_code?}`. Some codes sit at the end of `message` (`… Code: FA_NOT_PUBLISHED`) or in `details.reasonCode` (`MAX_QUEUED_EXCEEDED`, `SCRIPT_JOB_IN_FLIGHT`). Request-validation errors: 400 with `details: [{field, message, code}]`. Permission denials are `{"error": "…"}`, not envelopes. String `details` on platform errors are diagnostic: don't parse them.
- **`sortModel` / `filterModel` are structured**: pass arrays/objects, never JSON strings; the tool JSON-encodes them. Malformed values are ignored, not rejected.
  - `list`: array of `{field, operator, value?}` or the object form; operators `contains`, `doesNotContain`, `equals`, `doesNotEqual`, `startsWith`, `endsWith`, `isEmpty`, `isNotEmpty`, `is`, `not`, `isAnyOf`, `=`, `!=`, `>`, `>=`, `<`, `<=`, `after`, `before`, `onOrAfter`, `onOrBefore`. `quickFilterValues` match `name`, `slug`, `description`, `fullPath`.
  - `list_script_jobs` / `list_schedule_jobs`: array only; `equals`, `contains`, `startsWith`, `endsWith`, `isEmpty`, `isNotEmpty`, `after`, `before`, `onOrAfter`, `onOrBefore`.
  - `list_script_schedules`: array only; `equals`, `contains`, `startsWith`, `endsWith`, `isEmpty`, `isNotEmpty`.
  - Default sort `createdAt` desc.
- **`param_inputs` item** (§10.5): `name` (min 1), `value` (any JSON, `null` allowed, key required), `data_type` (`array`, `object`, `text`, `string`, `integer`, `float`, `number`, `boolean`, all-lower or all-upper), `description` (≤ 500). Where it goes: `run` → `args.param_inputs`; `test_run` → `args.parameters.param_inputs`; schedules → `args.parameters.param_inputs`. Use the `param_inputs` payload from `write-script` unchanged, filling values the user gives.
- **Job `status`**: `pending`, `processing`, `cancel_requested`, `complete` (older rows: `running`, `not_set`). **`result`**: `not_set`, `success`, `warning`, `error`, `skipped`, `cleared`, `canceled`, `null` before completion. Failures after submit show only in the job (`result: error`, `message`, `resultData`).
- **Functional Areas** (`area`, §6.3): each value is the **code** (not the slug) of a published, active Functional Area; exact, case-sensitive. Blanks dropped, duplicates removed, sorted. Create: absent → `[]`. Update: absent keeps, `[]` clears, and the stored codes are re-checked on **every** update. Bad code → 400 `22023`, `Unknown or unpublished Functional Area code(s): <codes>. Code: FA_NOT_PUBLISHED`: show the codes, ask for a corrected list (or `[]`); never guess a code.
- **Restriction** (`acl_required`, §3.3, §6.4): `true` restricts the script; its reads, updates, deletes and publishes then also need a resource ACL grant, and callers without it get 404. `filter`, `list`, `get_publication` and job/schedule reads are not filtered. Create with `true` → 400 `ACL_MANAGE_GRANT_REQUIRED`: create unrestricted, then `update`. Changing it without ACL manage → 403 `42501` `… Code: ACCESS_DENIED`; turning it on without an effective ACL manage Allow → 403 `42501` `… Code: ACL_MANAGE_GRANT_REQUIRED`; changing `area` of a restricted script without ACL manage → 403 `ACCESS_DENIED`. Omitted on update → kept. Report these; don't retry.
- **Run As** (`run_as_id`, §3.4): a service-account UUID, the caller's own id, or `null`/omitted. Omitted or `null` on `test_run`/`run` → the published `default_run_as_username` account, else the caller. Schedules → the schedule's `run_as_id`, else the published default, else the user who last saved the schedule. When it names another account, `script_job.create`/`script_job.execute` is checked on that account. Errors: 400 `RUN_AS_INVALID`, `RUN_AS_TENANT_MISMATCH`; 403 `RUN_AS_NOT_DELEGATED`, `RUN_AS_NOT_AUTHORIZED`, `RUN_AS_INITIATOR_INACTIVE` → explain, ask for another account or the default. Never invent an account id: ask the user.

## Workflows

**Find a script.** `get_by_slug` (slug known) or `list` with `search`; then `get` with its `id` for `is_published`, `published_version`, `is_stale`.

**Save code from write-script (create).**
1. Collect slug, name, Functional Area codes, optional limits / concurrency / `default_run_as_username`. Ask for anything unknown first.
2. Build `args.data`: `item_type: "script"`, slug, `cfg_data.script` = the handed-over code unchanged, plus settings.
3. Validate, only if the live tool lists `validate_schema` (otherwise step 4): `validate_schema_as: "create"` with the exact `create` args. Rejected → fix mechanical issues; ask before changing a user value; never touch the Python. Again; stop after 3 rounds. Passed → step 4.
4. ⚠️ Card with settings and the side-effect list → Review card (render, then wait). Change requested → step 3.
5. `create` with exactly that payload. Error → report, propose a fix, back to step 3.
6. STOP. Report `id`, `version`; offer: test-run it, or publish it.

**Update a script** (new code, settings, or turn it off).
1. `get` the script (`id`, current `slug`, `cfgData`, `area`, `version`).
2. Build `args.data` with `item_type`, the current slug, and the **complete** `cfg_data` (stored `cfgData` with only the requested change; new code goes in unchanged). Turn off: `enabled: false`, `cfg_data` unchanged.
3. Validate, only if the live tool lists `validate_schema`: `validate_schema_as: "update"`, exact `update` args (incl. `id`). Same fix rules.
4. ⚠️ Card showing what changes and the side-effect list (code changes) → Review card (render, then wait).
5. `update`. Check `meta.action` is `update`. FA_NOT_PUBLISHED → step 2 with corrected `area`.
6. STOP. Report the new `version` and that the live copy is unchanged until published; offer: publish.

**Publish a script.**
1. `get` to show the saved `version`, `published_version`, `is_stale`; `get_script_queue_status` for runs in flight.
2. ⚠️ Card with the saved result → Review card (render, then wait).
3. `publish`. `SCRIPT_JOB_IN_FLIGHT` → show jobs, offer wait / `terminate` / `force: true` (new card).
4. Verify with `get_publication` (`active: true`, `publishedVersion`) and report that, not the call status. Offer: run it.

**Test-run code** (before or without publishing).
1. The script must exist (or be published): else save it first (Create workflow).
2. `script_content` = the code unchanged, `script_slug`, `parameters: { "param_inputs": [ … ] }` from write-script with the user's values.
3. ⚠️ Card: code source, inputs, side-effect list, warning "This really runs the code" → Review card (render, then wait).
4. `test_run` with `confirm_irreversible: true`. `kind: "skipped"` → report the reason and `existingJobId`.
5. Follow the job (below). Failure in the code → hand the job's `message` / `resultData` to `write-script`.

**Run the published script.**
1. `get` (`enabled`, `is_published`, `is_stale`; warn when stale: the run uses the published version).
2. ⚠️ Card: published version, inputs, mode, Run As, side-effect list if known → Review card (render, then wait).
3. `run` with `confirm_irreversible: true`. 202 → `get_job_status`; never assume success.

**Follow or stop a job.** `get_job_status` (quick), `wait_for_job` (blocks up to `timeout`), `get_job` (full record). Stop: ⚠️ card with job id and status → Review card (render, then wait) → `terminate` → `get_job_status` until `complete`/`canceled`.

**Schedule a script.**
1. `get`: if not published, warn the schedule turns off at its first fire unless published by then.
2. Ask for the cron expression and time zone; show the expression verbatim with the user's own words.
3. ⚠️ Card → Review card (render, then wait) → `create_schedule` (or `update_schedule` / `delete_schedule`, each its own card).
4. Report `next_fire_at`; later check with `list_script_schedules` (`enabled`, `info`).

**Delete a script permanently.**
1. `get` to confirm id, slug, type and publication; `list_script_schedules` to show schedules that will turn off.
2. Offer `update` with `enabled: false` if they only want it off.
3. ⚠️⚠️ Card "Delete permanently ↗", warning "Permanent, cannot be undone" → Review card (render, then wait).
4. `delete_permanently` with `confirm_irreversible: true`, then `get_by_slug` → expect 404; report.

## User phrasing → call

| User says | Call |
|---|---|
| "show / find the script daily-sales-sync" | `get_by_slug` `{slug}` |
| "list my scripts", "scripts with sales in the name" | `list` `{search: "sales"}` |
| "is it published?", "is the script stale?" | `get` `{id}` → `is_published`, `is_stale` |
| "what code is live?" | `get_publication` `{slug}` |
| "save this code", "create a script called …" | Create workflow |
| "is this valid?", "check before saving" | `validate_schema` `{validate_schema_as: "create"\|"update", args}` |
| "change the limits", "put it in the sales area" | Update workflow |
| "turn that script off" | `update` with `enabled: false` |
| "publish it", "make it live" | Publish workflow |
| "test this code" | `test_run` |
| "run the sales sync for region emea" | `run` `{script_slug, param_inputs: [{name: "region", value: "emea", data_type: "text"}]}` |
| "did my run finish?" | `get_job_status` `{job_id}` |
| "wait for it" | `wait_for_job` `{job_id, timeout}` |
| "stop that job" | `terminate` `{job_id}` |
| "show past runs / failed runs" | `list_script_jobs` `{itemId, filterModel: [{field: "result", operator: "equals", value: "error"}]}` |
| "what's running right now?" | `list_python_jobs` `{statuses: "pending,processing"}` or `get_script_queue_status` `{script_slug}` |
| "run it every weekday at 7" | `create_schedule` `{scriptSlug, cronExpression: "0 7 * * 1-5", timezone}` (confirm the time zone) |
| "show its schedules", "pause the schedule" | `list_script_schedules`; `update_schedule` `{id, enabled: false}` |
| "delete the script for good" | Delete workflow (`delete_permanently`) |
| "fix my script", "why does it fail?" | hand to `write-script` |
| "add a Python step to my workflow", "run this Python between two workflow steps", "chain Python steps in a workflow" | hand to `manage-workflow`: a Code Script step runs Python written in the step, with no saved script. When it is unclear which the user wants, ask: a saved script can be reused and run on its own; a Code Script step is one stage of one workflow |

## Pitfalls

- `update` needs the complete `cfg_data` every time; sending only `{script}` wipes the limits and Run As default.
- `update` on an unknown id creates a script; check `meta.action`.
- `run` 202 in `queue` mode can hide a failed run; check `get_job_status`.
- `get_job_status` and `terminate` answer 400 (not 404) for an unknown job id; `wait_for_job` waits out its timeout and answers 500.
- `filter` paging: `page` starts at 1 per the REST contract, though the tool schema accepts 0; `limit: 0` returns no rows.
- `list_python_jobs` paging: `start` that is not a multiple of `end − start` starts at the beginning of that page.
- `triggeredBy` is always `manual` and `userId` always `null` in queue status and in-flight details; use `scheduleId`.
- Job and schedule reads, `filter`, `list` and `get_publication` are not filtered by restriction, tenant or caller.
- Spelling by layer: tool args mix styles as the REST contract does, e.g. `script_slug` (test_run, run, queue status), `scriptSlug` (create_schedule), `slug` (list_script_schedules), `itemId`, `job_id`. Copy them exactly.
- `sortModel` / `filterModel` are JSON strings in the REST contract but structured input in the tool.
- Not determinable from the source (don't promise): how `max_concurrent_runs` caps runs; the wording of runner `detail` messages; whether an unknown `timezone` gives 400 or 500; whether the runner reads `parameters.max_retries` (it does not set the job's retry limit).
- Output schema and side-effect annotations are absent from the tool listing; read each result before chaining.
