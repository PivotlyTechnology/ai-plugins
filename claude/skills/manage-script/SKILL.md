---
name: manage-script
description: Find, read, list, create, update, permanently delete, publish, test-run and run Pivotly scripts (config items whose cfg_data.script holds Python source), follow, wait for and terminate their jobs, read job history and queue status, list the scripts a script can import, and manage their cron schedules through the Pivotly MCP tool config-item_script, checking every save with validate_schema first. Use it whenever someone mentions a Pivotly script, a script job or run, or a script schedule, even without naming Pivotly, e.g. create a script called daily-sales-sync, save this code to the script, test this code before publishing, publish my script, run the sales sync for region emea, did my run finish, stop that job, run it every weekday at 7, is the script stale, turn that script off, delete the script for good, SCRIPT_JOB_IN_FLIGHT, FA_NOT_PUBLISHED. Writing or fixing the Python itself belongs to the write-script skill. Python inside a workflow step (a Code Script step) belongs to the build-workflow skill.
category: core
---

```skill
category: core
```

# Manage Pivotly scripts

Drives the MCP tool `config-item_script`. `§` numbers cite the internal script REST reference (revision 2026-12-14-r2). That doc is not shipped with this skill; everything needed is here. Rules marked `P1` are skill policy, not platform facts.

## Safety / confirmation policy

- **Every write needs its own yes.** The mutating operations are `create`, `update`, `delete_permanently`, `publish`, `test_run`, `run`, `terminate`, `create_schedule`, `update_schedule`, `delete_schedule`. Before each call: build the final payload, show it on the Review card (render with `show_widget`; Markdown only when that tool is unavailable), and wait for the user's explicit yes **for that exact call**. One yes covers one call, never a chain. Never retry a failed write unasked.
- **Validate before every save card.** Before any `create` or `update` card, run `validate_schema` on the exact args (only if the live tool lists it, see `validate_schema`).
- **One stage, one gate.** Stages: save (`create`/`update`) → publish (`publish`) → run (`test_run`, `run`, schedule fires). Never advance a stage unasked. "Create and publish it" is two cards: save, report the saved result, then ask about publishing with the saved version on screen. "Publish and run" is two cards too.
- **Python is out of scope.** Never write, edit, fix or explain the Python here. That is the `write-script` skill. It hands over three things: the finished code, the `param_inputs` payload it expects, and a list of side-effect calls (what the code writes, deletes, sends or starts). Put the code into `cfg_data.script` (or `script_content`) **byte for byte unchanged**, show the side-effect list on the card before any save, `test_run` or `run`, then make the call. If the user wants the code changed, hand back to `write-script`.
- **Code without a side-effect list** (pasted by the user): the card says "Side effects not reviewed" and offers to let `write-script` list them first. Don't analyse the code yourself.
- **Delete is permanent** (⚠️⚠️, §8.7). `delete_permanently` removes the script, its publication and its item grants for good; there is no restore. To turn a script off without deleting it, `update` with `enabled: false`. Never call a delete "disable".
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
- `create` / `update`: Slug, Name, Functional Areas, On/Off, Restricted, Runs as, Limits, Code ("Python · n lines", from write-script or pasted; for `update` "unchanged" when `cfg_data` is not sent), plus for `update` what changes. A change to `acl_required` or `acl_grant` is always a visible row (role and each right).
- `publish`: the **saved** result (slug, item `version` that becomes `published_version`, currently published version, runs in flight if known).
- `test_run` / `run`: script slug, which code (sent code, or published version n), inputs (one row per `param_inputs` entry: name → value), mode, runs as.
- `create_schedule` / `update_schedule`: script, cron expression (verbatim) and the user's own words for it, time zone, on/off, inputs, runs as, and "fires run the published version".
- `terminate`, `delete_schedule`, `delete_permanently`: the target and its current state.
- **Side effects** (save, `test_run`, `run`): each write-script side-effect call as its own visible row, or "Side effects not reviewed".

Warning line when needed: test runs and runs really execute the code; publish replaces the live copy; delete is permanent; restricting or changing areas may leave you without access to the script.

**Plain words** (visible summary and All settings only; Markdown preview and JSON keep exact names)
| Source value | Say |
|---|---|
| `enabled: true` / `false` | On / Off (runs by slug refused, scheduled fires skipped) |
| `acl_required: true` | Restricted (who can see or use it is decided by its item grants) |
| `acl_grant` | Grant for role {role_id}: View / Execute / Edit / Publish / Delete / Manage → Allow, Deny or not set |
| `area` | Functional Areas (codes) |
| `execution_limits.enabled: true` + `max_queued_runs: n` | Queue limit on · at most n waiting |
| `execution_limits.max_concurrent_runs: n` | max concurrent runs n (reported, not enforced by the API) |
| `concurrency.single_active_enabled: true` | One run at a time |
| `concurrency.min_seconds_between_jobs: n` | At least n s between runs |
| `default_run_as_username` | Runs as service account {name} by default |
| `run_as_id` | Runs as service account {id}; `null` → default |
| `mode: queue` / `queue_nowait` / `immediate` | Queue (a run waits up to 30 s; a test run returns at once) / Queue, return at once / Start now, skips the queue limit |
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
  {only if it runs code, replaces the live copy, changes access, or is permanent:}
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

- A **script** is a config item (`item_type: script`) whose `cfg_data.script` is Python source, plus optional run settings (`execution_limits`, `concurrency`, `default_run_as_username`, `display_name`, `description`) (§1, §6.1).
- **Live item and publication.** Every save adds 1 to `version`. Saving never checks the code or the run settings (only `default_run_as_username`). `publish` checks the run settings, then copies the whole live `cfg_data` into the script's single publication and records `published_version`; publishing again replaces it. `run` and schedule fires use the **publication**; `test_run` runs the code it is sent. `is_stale: true` means the live item changed after publishing (§1, §8.3).
- **Jobs.** Each run is a job: `pending` → `processing` → `complete` (or `cancel_requested`), then a `result` such as `success`, `warning`, `error`, `skipped` or `canceled`. A queue-limit refusal records a `complete` / `skipped` job (§7.4, §6.2).
- **Schedules** fire cron runs of the published script (§10.11–§10.14).
- **Importable scripts.** Other published scripts a script may import as Python modules are listed by `list_importable_scripts` (§10.15).
- **Restricted script:** `acl_required: true`, or in a restricted Functional Area. Its item grants (`view`, `execute`, `edit`, `publish`, `delete`, `manage`) decide who may see or use it (§1, §3.3).
- Identity: item `id` (UUID) and `slug` (unique across all item types, immutable).
- To write or fix a script's Python, or explain a failure raised inside the script, use the `write-script` skill.

## Prerequisites

- The `config-item_script` tool (Pivotly MCP server), connected and signed in. The tenant comes from the MCP connection's `x-tenant-id` header; headers are not tool inputs.
- Permissions per operation (§3.3). Per item (decided for the named script): `script.view` (`filter`, `get_by_slug`, `get`, `list`), `script.create` (`create`, and `update` of an unknown id), `script.edit` (`update`; `test_run` when the code sent is not the saved or published code), `script.delete` (`delete_permanently`), `script.publish` (`publish`, also as a type-level code), `script.execute` for the job's Run As identity (`test_run`, `run`), `acl.manage` or a Manage grant (changing `acl_required`). Type-level codes: `script.view` (`get_publication`, `list_importable_scripts`), `script_job.view` (`get_job_status`, `wait_for_job`, `list_python_jobs`, `get_script_queue_status`), `script_job.terminate` (`terminate`), `job.view` (`list_script_jobs`, `list_schedule_jobs`, `get_job`), `script_schedule.view` or `script_schedule.list` (`list_script_schedules`), `script_schedule.create` / `script_schedule.edit` / `script_schedule.delete`.
- A missing type-level code returns 403 `You do not have the <code> permission.`; a per-item refusal is 403 `ACCESS_DENIED` with its own message, and a script you may not view answers 404 `NOT_FOUND`. Report these; don't retry.
- Gaps in the tool listing: no output schema, and its annotations are tool-wide (`destructiveHint: true`). Results are the raw API response; the output shapes and per-operation side effects below come from the REST contract.

## Calling the tool

Input: `{ "operation": "<op>", "validate_schema_as"?: "create" | "update", "args": { … }, "confirm_irreversible"?: true }`. `args` and `args.data` reject unknown keys (the schema has `additionalProperties: false`), although the REST layer would drop them: send only the keys below.

**`args` properties** (as in the tool schema):
| Property | Type | Used by → notes |
|---|---|---|
| `id` | string | `get`, `update`, `delete_permanently`: script UUID (required). `get_job`: job UUID. `update_schedule`, `delete_schedule`: schedule UUID. `filter`: equality filter |
| `createdBy`, `modifiedBy`, `parentItemId` | string | `filter` only, equality filter on a UUID; a non-UUID makes the read fail (500) |
| `slug` | string | `get_by_slug`, `publish`, `get_publication`, `list_script_schedules`, `list_importable_scripts`: required, non-empty. `filter`: exact match |
| `name`, `description`, `fullPath` | string | `filter` only, exact match |
| `version`, `depth` | number | `filter` only, equality |
| `enabled` | boolean, `1`, `0` or string | `filter`: boolean, `1`/`0`, or `true`/`false`/`1`/`0` in any case (any other string fails the read, 500). `create_schedule`, `update_schedule`: boolean (default `true`) |
| `isDeleted` | as `enabled` | `filter` only |
| `page` | integer ≥ 0 | `filter`: ≥ 1, one-based, default 1. `list`, `list_script_jobs`, `list_schedule_jobs`, `list_script_schedules`: zero-based, default 0 |
| `limit` | integer 0–100 | `filter` only, default 25 |
| `fetchType` | `list` \| `paginated` | `list` only; `list` returns every match |
| `pageSize` | integer 1–100 | `list`, job lists, `list_script_schedules`; default 25 |
| `slugContains`, `search` | string | `list` only; case-insensitive substring (`search`: name or slug) |
| `area` | string | `list` only: items whose `area` contains this code |
| `unclassified` | boolean or string | `list` only: `true` keeps only items with no area. Boolean or `true`/`false`/`1`/`0`/`yes`/`no`/`on`/`off`/`y`/`n`/`enabled`/`disabled`, any case |
| `include_locked` | boolean or string | `filter`, `list`: also return restricted scripts you may not view, reduced to `{ id, slug, name, item_type, area, access: { can_view: false } }`. Same accepted values |
| `sortModel` | array of `{field, sort: asc\|desc}` | `list`, job lists, `list_script_schedules` |
| `filterModel` | array, or object `{items, logicOperator, quickFilterValues, quickFilterLogicOperator}` | see Shared mechanics |
| `parameters` | object | `create`/`update`: `{ id? }` (create: no id; update: equals `args.id`). `test_run`: passed to the script unchanged, e.g. `{ "param_inputs": [ … ] }`. `create_schedule`/`update_schedule`: `{ max_retries?, param_inputs? }` |
| `data` | object | `create`/`update`: required item data (below) |
| `force` | boolean | `publish` only, default `false` |
| `itemId` | string | `list_script_jobs`: required script UUID |
| `tenantId` | string | job lists: a UUID; accepted and has no effect |
| `scheduleId` | string | `list_schedule_jobs`: required schedule UUID |
| `script_content` | string | `test_run`: required code, not blank |
| `script_slug` | string | `test_run`: required, the script whose settings, access and Run As apply. `run`, `get_script_queue_status`: required |
| `script_id` | string (UUID) | `test_run` only; recorded in the job input |
| `mode` | `queue` \| `queue_nowait` \| `immediate` | `test_run`, `run`, `terminate`; default `queue` (§7.2) |
| `run_as_id` | UUID or `null` | `test_run`, `run`, `create_schedule`, `update_schedule` (Run As, below) |
| `param_inputs` | array of `{name, value?, data_type, description?}` | `run` only (test_run and schedules put it inside `parameters`) |
| `job_id` | string | `get_job_status`, `wait_for_job`, `terminate`: required job UUID |
| `timeout` | integer 1000–300000 ms | `wait_for_job`; the server waits 30000 when absent |
| `reason`, `requested_by` | string | `terminate`; echoed back; defaults `user_requested`, `api_user` |
| `statuses` | string | `list_python_jobs`: comma-separated, no spaces, of `pending`, `processing`, `cancel_requested`, `complete`; default `pending,processing` |
| `start`, `end` | integer (≥ 0, ≥ 1) | `list_python_jobs`; defaults 0 and 100 |
| `cronExpression` | string | `create_schedule`: required; `update_schedule`: optional. 5- or 6-field cron, fires at least 10 s apart |
| `timezone` | string | schedules; IANA name, default `UTC` |
| `info` | object | schedules; free-form; update replaces it whole |
| `scriptSlug` | string | `create_schedule`: required, an existing script's slug |

**`args.data`** (`create`/`update`, §6.6, §8.5, §8.6):
| Key | Rule |
|---|---|
| `item_type` | required, exactly `script` |
| `slug` | required. Create: `^[a-z][a-z0-9_-]{0,127}$` (the tool refuses others), unique across all item types. Update: the current slug (it cannot change) |
| `cfg_data` | create: required object. Update: optional; omitted keeps the stored one, sent **replaces it whole** |
| `name` | string ≤ 255, never `null`. Create: absent or `""` → the slug (a blank value such as `" "` is stored as sent). Update: trimmed; the tool refuses `""` or blank (it cannot be emptied); leave it out to keep it |
| `description` | ≤ 1000, or `null`. Update: trimmed; `""` or blank clears it to `null` |
| `full_path` | string ≤ 500, never `null`. Create: absent or `""` → the slug (a blank value is stored as sent). Update: trimmed; the tool refuses `""` or blank (it cannot be emptied); leave it out to keep it |
| `parent_item_id` | UUID |
| `enabled` | Create: boolean or `null` (`null` or absent → `true`). Update: `true` or `false` only (the tool refuses `null`); leave it out to keep it |
| `area` | string[] of Functional Area codes; create default `[]`; update: omitted keeps, `[]` clears |
| `acl_required` | boolean. Create: `false` or omitted (the tool refuses `true`). Update: a change needs `acl.manage` or a Manage grant |
| `acl_grant` | `{ role_id (UUID), view, execute, edit, publish, delete, manage: allow \| deny \| null }`; read only by an update that turns `acl_required` from `false` to `true` (Restriction, below) |
| `id` | create: forbidden. Update: optional, equals `args.id` |
| `version` | accepted and ignored; don't send |

Any other key (`depth`, `created_at`, `created_by`, `modified_at`, `modified_by`, …) is refused by the tool.

**`cfg_data`** (§6.1–§6.4). The save checks only `default_run_as_username`; the rest is checked at `publish`:
| Key | Rule |
|---|---|
| `script` | Python source; non-blank string at publish, else `SCRIPT_REQUIRED` |
| `execution_limits` | object or `null`: `enabled` (boolean; turns the queued-run limit on), `max_queued_runs` (int ≥ 1, the most `pending` jobs; applied in `queue` / `queue_nowait`), `max_concurrent_runs` (int ≥ 1; reported, not enforced by the API); else `EXECUTION_LIMITS_INVALID` |
| `concurrency` | object or `null`: `single_active_enabled` (boolean; skip a new job while one is `pending` or `processing`), `min_seconds_between_jobs` (number ≥ 0, **use a whole number**: a fraction passes publish but makes every run fail with 500 `Failed to queue Python job`); else `CONCURRENCY_INVALID` |
| `default_run_as_username` | service-account username (a string); blank, `null` or absent = none; the tool refuses any other type on create and update. Checked for the caller at save and for the publisher at publish (`RUN_AS_*`) |
| `display_name`, `description` | copied into the publication (fall back to item `name`, then slug; item `description`) |
| any other key | stored and published unchanged |

**Example calls** (values shaped like the doc's):
```json
{ "operation": "get_by_slug", "args": { "slug": "daily-sales-sync" } }
```
```json
{ "operation": "run", "args": { "script_slug": "daily-sales-sync", "param_inputs": [ { "name": "region", "value": "emea", "data_type": "string" } ], "mode": "queue" }, "confirm_irreversible": true }
```
```json
{ "operation": "test_run", "args": { "script_slug": "daily-sales-sync", "script_content": "<code from write-script>", "parameters": { "param_inputs": [ { "name": "region", "value": "emea", "data_type": "string" } ] } }, "confirm_irreversible": true }
```
```json
{ "operation": "delete_permanently", "args": { "id": "0b9c6f1e-4a3d-4c1e-9a77-2f5d8e6b1a01" }, "confirm_irreversible": true }
```
The last three only after the user's yes on that call's card.

## Operations

### Reads (no confirmation)
| Operation | § | Required args | Returns (fields that matter) |
|---|---|---|---|
| `filter` | §8.1 | none (`itemType=script` is sent for you) | `data[]` item rows, camelCase, only scripts you may view (plus reduced rows with `include_locked`); no `pagination` |
| `get_by_slug` | §8.2 | `slug` | item row + `published_area` + `access` {`acl_required`, `can_view`, `can_edit`, `can_execute`, `can_publish`, `can_delete`, `can_manage`}; no publication status |
| `get` | §8.3 | `id` | row + `published_area`, `access`, `is_published`, `published_version`, `is_stale` |
| `list` | §8.4 | none | `data[]` (`id`, `slug`, `name`, `enabled`, `cfgData`, `area`, `is_published`, `published_version`, `is_stale`, …) + `pagination` {`page`, `page_size`, `total_records`} |
| `get_publication` | §9.2 | `slug` | `{slug, active, displayName, description, cfgData, publishedVersion, publishedAt, publishedBy}`; check `active`. No publication (or an unknown slug) → `data: null`, message `Script has no active publication` |
| `list_importable_scripts` | §10.15 | `slug` | `data[]` `{slug, module, name, description}`: published, enabled scripts this one may import, `module` = slug with `-` → `_` |

Reads return camelCase (`cfgData`, `aclRequired`, `fullPath`); saves send and return snake_case (`cfg_data`, `acl_required`, `full_path`). Use `access` to warn before a card the user can't complete (`can_edit`, `can_publish`, `can_execute`, `can_delete`).

Errors → action. 404 `NOT_FOUND` `No viewable configuration item matches the request not found` (missing, or not viewable) → tell the user, check the slug/id. 403 `ACCESS_DENIED` `You don't have access to this item.` (restricted and locked for you) → report. `get_by_slug`: 404 `script with slug "<slug>" not found`. `get`: 404 `Config item not found`; 404 `Config item type mismatch: expected script, got <type> not found` → that id is not a script; a non-UUID id → 500 `Internal server error`. `filter`: 500 `Failed to fetch config items by columns` → a UUID filter that is not a UUID, a bad `enabled`/`isDeleted` string, or a negative `limit`. `get_publication`, `list_importable_scripts`: 403 `You do not have the script.view permission.`.

### `create` ⚠️ (§8.5)

**Slug check before create (S1).** Once the slug is chosen, and before `validate_schema` and the create Review card, call `pivotly_check_slug` with `{ "slug": "<slug>" }`. It is a read: no card, no approval. Slugs are unique across every config item type, and a deleted item keeps its slug, so a `get_by_slug` on this type alone is not enough. `taken` → name each holder (item type, name, deleted or not), propose a free slug and check it again; no create card. `unknown` → say which types could not be checked (`not_checked`) and add that as a warning line on the card. `available` → go on. The create can still be refused as a duplicate; then follow the error table.

- Required: `args.data` with `item_type: "script"`, `slug`, `cfg_data`. Saving never publishes. Not idempotent (same slug again → 409).
- Returns 201, `data` = saved item (snake_case: `id`, `version: 1`, …), `meta.action: "insert"`; keep `data.id`.
- Errors → action: 409 `23505` `Slug "<slug>" already exists. …` (a script) or 400 `22023` `Slug "<slug>" already exists with item_type "<type>"; cannot save as "script".` → ask for another slug; never switch to `update` unasked. 409 `23514` slug breaks the pattern → fix (mechanical) or ask. 400 `FA_NOT_PUBLISHED` `Unknown or unpublished Functional Area code(s): <codes>.` → ask for corrected codes. 400 `ACL_MANAGE_GRANT_REQUIRED` → create unrestricted, restrict later by `update`. `RUN_AS_*` → ask for a valid service account. 403 `ACCESS_DENIED` `script.create is required to create this item` → report. 403 `ACCESS_DENIED` `Adding an item to the restricted area <code> requires ACL manage on that area` → ask for another area, or someone who manages it.

### `update` ⚠️ (§8.6)
- Required: `args.id` and `args.data` with `item_type: "script"` and the **current** `slug`. Other fields: absent → kept. `cfg_data` is optional: leave it out when the code and run settings don't change; when sent it replaces the stored object **whole**, so start from `get`'s `cfgData` and send the complete object.
- Empty values: `name` and `full_path` cannot be emptied and `enabled` cannot be `null`; the tool refuses `""`, blank or `null` there and sends nothing. `description` sent as `""` or blank clears it. To keep a stored value, leave the field out.
- An unknown id **creates** a new script (`meta.action: "insert"`; without `cfg_data` → 400 `22023` `Missing required fields: item_type and/or cfg_data`) with the create value rules (absent `name` / `full_path` → the slug, absent `enabled` → `true`); check `meta.action` after the call.
- Changes only the live item; the publication stays until the next `publish` (`is_stale` becomes `true`). `version` is ignored (no optimistic lock; last writer wins).
- The stored `default_run_as_username` is checked again on every update except one that changes only `acl_required` / `acl_grant`, so renaming or turning off a script can fail with `RUN_AS_*`.
- When the request sent `acl_required`, `acl_grant` or `area` and you can no longer view the script afterwards: 200 with `data` `{id, slug, version}` only, `meta.access_lost: true`, message `Saved. You no longer have access to this item.` → tell the user.
- Errors → action: 400 `22023` `Slug mismatch for id …` → send the stored slug; `Item type conflict for slug …` → the id is not a script; `ID mismatch between URL and body.` → fix. 400 `FA_NOT_PUBLISHED` → ask for corrected `area`. 400 `ACL_GRANT_INVALID` / `ACL_MANAGE_GRANT_REQUIRED` → see Restriction. 403 `ACCESS_DENIED` (`You can't change this script. …`, `Changing acl_required requires …`, `Changing the area of a restricted item …`, `You can't move this item out of …`, `You can't change the areas of this item. …`) → report the message, with `meta.restricted_area` / `meta.managing_roles` when present. 404 `NOT_FOUND` `No viewable configuration item with this id not found` → check the id. 409 `23502` (a not-null message naming `name`, `full_path` or `enabled`) → that field was emptied or sent as `null`; send a real value or leave it out. 409 `CFG_ITEM_LOCKED` (brought in by a configuration transport; changing `cfg_data`, `name`, `description`, `slug` or `item_type` is refused, while `enabled`, `area` and the access fields still pass) → report the message, which says where to change it.

### `delete_permanently` ⚠️⚠️ (§8.7)
- Required: `args.id` only. Removes the live item, its publication and its item grants **permanently**; there is no restore. Not idempotent (second call → 404 `No live configuration item matches the request not found`).
- The item type is not checked: an id of another item type deletes that item. Confirm the id is the script's (`get` → `itemType: "script"`).
- Stays: job history and running jobs (they are not stopped), and schedules (each is disabled at its next fire). Afterwards `get`/`get_by_slug` → 404, `run` → 404, `get_publication` → `data: null`, and an `update` to the same id would create a new script.
- Returns `data: {id, item_type, slug, version}`, `meta.action: "delete"` (`meta.cleaned` is informational).
- Errors: 403 `ACCESS_DENIED` `script.delete (and the item's resource ACL delete when restricted) is required` → report; 409 `CFG_ITEM_LOCKED` `… Override the lock before deleting it.` → report; a non-UUID id → 500.

### `publish` ⚠️ (§9.1)
- Required: `args.slug`; optional `force` (default `false`).
- Checks, in order: jobs in flight (unless `force`), the script exists, your publish right, `cfg_data.script`, `execution_limits`, `concurrency`, then `default_run_as_username` for **you** as publisher. Publish does not check `enabled`; runs by slug still need the live item enabled.
- Copies the whole live `cfg_data` into the publication; `published_version` = current item `version`; reactivates the publication. Running jobs keep the code they started with. Publishing unchanged content again records the same `published_version`.
- Returns `data: {slug, published_version}`; with `force: true`, `meta.forced` and `meta.inFlightAtPublish`.
- Errors → action: 409 `SCRIPT_JOB_IN_FLIGHT` (`details.inFlightCount`, `details.inFlightJobs` up to 10) → show the jobs; offer to wait, `terminate`, or publish with `force: true` (a new card). 400 `SCRIPT_REQUIRED` / `EXECUTION_LIMITS_INVALID` / `CONCURRENCY_INVALID` → fix `cfg_data` with `update` (new card), then publish again. 404 `NOT_FOUND` `Script not found` → check the slug. 403 `You do not have the script.publish permission.` or `ACCESS_DENIED` `Access denied` → report. `RUN_AS_*` → ask about `default_run_as_username`.

### `validate_schema` (read-only; derived by the tool, no doc §)
- Only if the live tool's `operation` enum lists `validate_schema`. If it doesn't, or a call is refused because `operation` doesn't accept it, skip validation for the rest of the conversation; never report that as a payload problem.
- Input: `validate_schema_as: "create"` or `"update"` and **exactly** the `args` that operation will be sent (no `confirm_irreversible`). Runs the same input checks and writes nothing; on create it also refuses a slug outside the pattern and `acl_required: true`; on update, a `name` or `full_path` that is `""` or blank and `enabled: null`; on both, a `cfg_data.default_run_as_username` that is not a string or `null`.
- **Passed** (result text starts with `validation: passed`): show the card for the same args; it may add one muted line from the result's `not_checked` (e.g. "uniqueness, references and permissions are checked when it saves").
- **Rejected** (each issue with its path, e.g. `args.data.slug: …`): no card. Fix mechanical issues yourself (`item_type` missing, a doc default, a key the tool refuses, your own typing mistake). A fix that changes a value the user gave or what they asked for (their slug, an `area` code, the code itself): show it and ask first. Never change the Python: hand back to `write-script`. Validate again; after 3 rounds, stop and report.
- A pass never replaces the yes. The save can still fail (slug taken, `FA_NOT_PUBLISHED`, permissions, Run As): normal error handling, no automatic retry.

### Runs and jobs
| Operation | § | Args | Returns / notes |
|---|---|---|---|
| `test_run` ⚠️ | §10.4 | `script_content`, `script_slug` required; `parameters` (e.g. `{ "param_inputs": [ … ] }`), `script_id`, `mode`, `run_as_id` | 201 `{kind: "created", jobId}` or `{kind: "skipped", reason, existingJobId}`, in every mode. Runs the sent code for real, with the script's limits, overlap rules and default Run As (publication first, else live item). Code that is not the saved or published code needs edit rights |
| `run` ⚠️ | §10.5 | `script_slug` required; `param_inputs`, `mode`, `run_as_id` | Runs the **published** code. See run results below |
| `get_job_status` | §10.6 | `job_id` | `{job_id, status, result, result_data, created_at, started_at, ended_at, retry_count, max_retries, message, error?}` (`error` only for a failed job). Unknown id → 400 `Job with ID <job_id> not found` |
| `wait_for_job` | §10.7 | `job_id`; `timeout` | job row + payloads when `complete` with any result but `error`. 500 `Job <job_id> did not complete within timeout` (also an unknown id; the job keeps running) or `Job <job_id> failed: <message>` → read `get_job_status` |
| `get_job` | §10.3 | `id` (job id) | job row + `inputData` (`script_content` run, `parameters`, …), `configData`, `metaData`, `resultData` {`status_code`, `result_code`, `result_data`, `error`}. 404 `Job not found` |
| `terminate` ⚠️ | §10.8 | `job_id`; `reason`, `requested_by`, `mode` | `{action: cancelled\|terminated\|none, success, message, details?}`. A pending job is canceled at once; a processing one is stopped by the runner. Follow with `get_job_status`. `none` → already complete, already `cancel_requested`, or finished meanwhile |
| `list_script_jobs` | §10.1 | `itemId`; paging, sort, filter, `tenantId` | job rows newest first + `pagination`; unknown id → `data: []` |
| `list_schedule_jobs` | §10.2 | `scheduleId`; as above | jobs that schedule fired |
| `list_python_jobs` | §10.9 | `statuses`, `start`, `end` | `{jobs, count}`; `count` is the rows returned, not a total |
| `get_script_queue_status` | §10.10 | `script_slug` | `{scriptSlug, active, queued, counts, limits, atCapacity}`; `pending`/`processing` jobs only (`cancel_requested` not shown). 404 `Script with slug <script_slug> not found` |

**`run` results by mode** (§10.5). `queue` (default) waits up to 30 s: 200 `{completed: true, row, job_id}`, or 202 `{completed: false, save, message, job_id}` when not finished **or when it finished with `result: error`** → always check a 202 with `get_job_status`. `queue_nowait`: 201 `{kind, jobId, job_id}` at once. `immediate`: starts at once, skips the queued-run limit; 200 when finished with any result (check `row.result`), else 202. Overlap skips return `kind: "skipped"`, `reason` `single_active`, `min_seconds_between_jobs` or `single_active+min_seconds_between_jobs`, `job_id: null`. The HTTP status matters: 202 replies carry `status: 200` in the body.

**Run and test-run errors → action.**
- `run`: 404 `Script not published not found` (never published, inactive, disabled, deleted or unknown) → offer `publish`, or `update` with `enabled: true`.
- `test_run`: 404 `NOT_FOUND` `No viewable configuration item matches the request not found` → check `script_slug`. 403 `SCRIPT_TEST_RUN_FORBIDDEN` `You can't edit this script, so Test Run can only run its saved code.` → tell the user; only the saved code can be test-run by them.
- 409 `MAX_QUEUED_EXCEEDED` (`details.limitSnapshot`) → a skipped job was recorded; show the queue with `get_script_queue_status`, ask before trying again.
- 403 `ACCESS_DENIED` `The identity the job runs as may not execute this item` → ask for another Run As account, or report.
- 500 `Failed to queue Python job` → the Run As identity can't view the script, `min_seconds_between_jobs` is a fraction, or the job could not be stored; check the first two, then report.
- `run_as_id must be a uuid or null` → fix the id. `RUN_AS_*` → ask.
- `immediate` mode, runner errors (400, 403, 404, 503 with `meta.retryAfterSeconds`, 500 and other statuses passed through, with `meta.runnerStatus`): the job was already created and stays queued, and the error has no job id. Find it with `list_script_jobs` or `list_python_jobs` before offering anything; never retry unasked. For `terminate`, offer the same stop with `mode: "queue"` (a new card).

### Schedules
| Operation | § | Args | Returns / notes |
|---|---|---|---|
| `list_script_schedules` | §10.11 | `slug`; paging, sort, filter | `{rows, rowCount}` (no `pagination`); camelCase rows (`id`, `cronExpression`, `timezone`, `enabled`, `parameters`, `info`, `nextFireAt`, `lastFireAt`, `runAsId`, `effectiveRunAsId`, …); deleted schedules left out; unknown slug → `rows: []` |
| `create_schedule` ⚠️ | §10.12 | `scriptSlug`, `cronExpression` required; `timezone`, `enabled`, `info`, `parameters` `{max_retries?, param_inputs?}`, `run_as_id` | 200, saved schedule (snake_case, `id`, `next_fire_at`, …) + `published` |
| `update_schedule` ⚠️ | §10.13 | `id` required; `cronExpression`, `timezone`, `enabled`, `info` (whole), `parameters` (whole), `run_as_id` (`null` or your own id clears) | saved schedule; only fields sent change; the script can't change; `next_fire_at` recomputed when `cronExpression` or `timezone` is sent |
| `delete_schedule` ⚠️ | §10.14 | `id` | `{deleted: true, id}`; stops firing; past jobs stay; second call 409 `Schedule '<id>' is already deleted` |

Fires run the **published** script with `parameters.param_inputs`, as the schedule's `run_as_id`, else the published default, else the user who last saved the schedule. Disabled script → that fire is skipped (the schedule stays on). No active publication at a fire → the schedule is turned off and the reason is written to `info`. So a schedule for an unpublished script (`published: false`) is turned off at its first fire unless it is published by then: say so on the card. Errors: 400 `Cron expression is required`; 400 `Invalid cron expression: "<cron>". <reason>` (also more often than every 10 s, or an unknown `timezone`) → ask for a new expression or time zone. 404 `Config item not found` (no item has that slug) / 400 `Config item <scriptSlug> not found` (the slug is another item type) → check the slug. 404 `Script schedule not found` → check the id. 500 `Failed to create script schedule` (also a cron with no future fire time) → ask for another expression. `RUN_AS_*` → ask.

## Shared mechanics

- **Envelope** (§4): success `{data, meta, status, error: false, message?, pagination?}`; error `{data: null, meta, status, error: true, message, details?, error_code?}`. Named codes sit in `error_code`; `SCRIPT_JOB_IN_FLIGHT` and `MAX_QUEUED_EXCEEDED` sit in `details.reasonCode`. Request-validation errors: 400 with `details: [{field, message, code}]`, no `error_code`. Type-level permission refusals are 403 envelopes `You do not have the <code> permission.`. String `details` and runner texts are diagnostic: show them, don't parse them.
- **404 texts**: several end with an extra ` not found` (e.g. `Script not published not found`). Match on HTTP 404 and `error_code: "NOT_FOUND"` where sent, not on the text.
- **`sortModel` / `filterModel` are structured**: pass arrays/objects, never JSON strings; the tool JSON-encodes them. Malformed values are ignored, not rejected; unknown fields are skipped.
  - `list`: array of `{field, operator, value?}` or the object form; operators `contains`, `doesNotContain`, `equals`, `doesNotEqual`, `startsWith`, `endsWith`, `isEmpty`, `isNotEmpty`, `is`, `not`, `isAnyOf`, `=`, `!=`, `>`, `>=`, `<`, `<=`, `after`, `before`, `onOrAfter`, `onOrBefore`; fields `id`, `itemType`, `isDeleted`, `version`, `enabled`, `parentItemId`, `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`, `area`, `aclRequired`. `quickFilterValues` match `name`, `slug`, `description`, `fullPath`.
  - `list_script_jobs` / `list_schedule_jobs`: array only; `equals`, `contains`, `startsWith`, `endsWith`, `isEmpty`, `isNotEmpty`, `after`, `before`, `onOrAfter`, `onOrBefore`; fields are the job row keys (`status`, `result`, `createdAt`, …).
  - `list_script_schedules`: array only; `equals`, `contains`, `startsWith`, `endsWith`, `isEmpty`, `isNotEmpty`.
  - Default sort `createdAt` desc.
- **`param_inputs` item** (§6.5): `name` (min 1), `value` (any JSON, optional), `data_type` (`array`, `object`, `text`, `string`, `integer`, `float`, `number`, `boolean`, or the same in upper case), `description` (≤ 500). Where it goes: `run` → `args.param_inputs`; `test_run` → `args.parameters.param_inputs`; schedules → `args.parameters.param_inputs`. Use the `param_inputs` payload from `write-script` unchanged, filling values the user gives.
- **Job `status`** (§7.4): `pending`, `processing`, `cancel_requested`, `complete`. **`result`**: `not_set`, `success`, `warning`, `error`, `skipped`, `canceled`, `cleared`, `null`. A job is in flight until `complete`. Failures after submit show only in the job (`result: error`, `message`, `resultData.error`).
- **Functional Areas** (`area`, §6.6): codes of published Functional Areas. Create: absent → `[]`. Update: absent keeps, `[]` clears. Bad code → 400 `FA_NOT_PUBLISHED` `Unknown or unpublished Functional Area code(s): <codes>.`: show the codes, ask for a corrected list (or `[]`); never guess a code. Adding a script to, or moving it out of, a restricted area needs ACL manage on that area (403 `ACCESS_DENIED`, `meta.area`).
- **Restriction** (`acl_required`, `acl_grant`, §1, §3.3, §6.6). A restricted script you may not view answers 404 `NOT_FOUND`; one locked for you answers 403 `ACCESS_DENIED` `You don't have access to this item.`. Create with `acl_required: true` is refused: create unrestricted, then `update`. To restrict (`false` → `true`), send `acl_grant` with `role_id` (a live platform role's UUID: ask the user, never invent one) and `manage: "allow"`, plus the other rights the user wants (`allow`, `deny` or `null`). Errors: 400 `ACL_GRANT_INVALID` `acl_grant.role_id must be a live platform role.` / `acl_grant.manage must be allow.` → ask for a valid role or set `manage: "allow"`; 400 `ACL_MANAGE_GRANT_REQUIRED` → no role would manage it afterwards: send `acl_grant`. Changing `acl_required` needs `acl.manage` or a Manage grant (on a restricted script: a Manage grant or `acl.override`); else 403 `ACCESS_DENIED`. Omitted on update → kept. Report refusals; don't retry.
- **Run As** (`run_as_id`, §6.4, §10.4): a service-account UUID, your own id ("run as myself"), or `null`/omitted. Omitted or `null` on `test_run`/`run` → the published `default_run_as_username` account, else you. Schedules → the schedule's `run_as_id`, else the published default, else the user who last saved the schedule; your own id stores `null`. The job's identity must be able to view and execute the script. Errors: 400 `RUN_AS_INVALID`, `RUN_AS_TENANT_MISMATCH`, `RUN_AS_USERNAME_INVALID`, `RUN_AS_USERNAME_NOT_FOUND`, `RUN_AS_USERNAME_AMBIGUOUS`; 403 `RUN_AS_NOT_DELEGATED`, `RUN_AS_NOT_AUTHORIZED`, `RUN_AS_INITIATOR_INACTIVE` → explain the message, ask for another account or the default. Never invent an account id: ask the user.

## Workflows

**Find a script.** `get_by_slug` (slug known) or `list` with `search`; then `get` with its `id` for `is_published`, `published_version`, `is_stale`. A reduced row (`access.can_view: false`, from `include_locked`) can't be read further: say it exists but is restricted.

**Save code from write-script (create).**
1. Collect slug, name, Functional Area codes, optional limits / concurrency / `default_run_as_username`. Ask for anything unknown first. If other scripts should import this one, its slug needs no `_` (§10.15).
2. Slug check (S1): `pivotly_check_slug`, as under `create`.
3. Build `args.data`: `item_type: "script"`, slug, `cfg_data.script` = the handed-over code unchanged, plus settings.
4. Validate, only if the live tool lists `validate_schema` (otherwise step 5): `validate_schema_as: "create"` with the exact `create` args. Rejected → fix mechanical issues; ask before changing a user value; never touch the Python. Again; stop after 3 rounds. Passed → step 5.
5. ⚠️ Card with settings and the side-effect list → Review card (render, then wait). Change requested → step 4.
6. `create` with exactly that payload. Error → report, propose a fix, back to step 4.
7. STOP. Report `id`, `version`; offer: test-run it, or publish it.

**Update a script** (new code, settings, or turn it off).
1. `get` the script (`id`, current `slug`, `cfgData`, `area`, `version`, `access`).
2. Build `args.data` with `item_type` and the current slug. New code or settings: the **complete** `cfg_data` (stored `cfgData` with only the requested change; new code goes in unchanged). Other changes (turn off with `enabled: false`, name, areas): leave `cfg_data` out.
3. Validate, only if the live tool lists `validate_schema`: `validate_schema_as: "update"`, exact `update` args (incl. `id`). Same fix rules.
4. ⚠️ Card showing what changes and the side-effect list (code changes) → Review card (render, then wait).
5. `update`. Check `meta.action` is `update` and whether `meta.access_lost` is set. `FA_NOT_PUBLISHED` → step 2 with corrected `area`.
6. STOP. Report the new `version` and that the live copy is unchanged until published; offer: publish.

**Restrict a script.**
1. `get` (`aclRequired`, `access.can_manage`). Ask which platform role gets the grant (its UUID) and which rights; `manage` must be `allow`.
2. `args.data`: `item_type`, current slug, `acl_required: true`, `acl_grant` `{role_id, view, execute, edit, publish, delete, manage: "allow"}`; no `cfg_data`.
3. Validate (as Update), then ⚠️ card with the role and every right visible, warning "You may lose access to this script" → Review card (render, then wait).
4. `update`; report `meta.access_lost` if set.

**Publish a script.**
1. `get` to show the saved `version`, `published_version`, `is_stale`, `access.can_publish`; `get_script_queue_status` for runs in flight.
2. ⚠️ Card with the saved result → Review card (render, then wait).
3. `publish`. `SCRIPT_JOB_IN_FLIGHT` → show jobs, offer wait / `terminate` / `force: true` (new card).
4. Verify with `get_publication` (`active: true`, `publishedVersion`) and report that, not the call status. Offer: run it.

**Test-run code** (before or without publishing).
1. The script must exist: else save it first (Create workflow). Code that differs from the saved or published code needs edit rights (`access.can_edit`).
2. `script_content` = the code unchanged, `script_slug`, `parameters: { "param_inputs": [ … ] }` from write-script with the user's values.
3. ⚠️ Card: code source, inputs, Run As, side-effect list, warning "This really runs the code" → Review card (render, then wait).
4. `test_run` with `confirm_irreversible: true`. `kind: "skipped"` → report the reason and `existingJobId`.
5. Follow the job (below). Failure in the code → hand the job's `message` / `resultData` to `write-script`.

**Run the published script.**
1. `get` (`enabled`, `is_published`, `is_stale`; warn when stale: the run uses the published version).
2. ⚠️ Card: published version, inputs, mode, Run As, side-effect list if known → Review card (render, then wait).
3. `run` with `confirm_irreversible: true`. 202 → `get_job_status`; never assume success.

**Follow or stop a job.** `get_job_status` (quick), `wait_for_job` (blocks up to `timeout`), `get_job` (full record). Stop: ⚠️ card with job id and status → Review card (render, then wait) → `terminate` → `get_job_status` until `complete` / `canceled`.

**Schedule a script.**
1. `get`: if not published, warn the schedule turns off at its first fire unless published by then.
2. Ask for the cron expression and time zone; show the expression verbatim with the user's own words. When changing only the time zone, send the `cronExpression` too, so it is checked against the new zone.
3. ⚠️ Card → Review card (render, then wait) → `create_schedule` (or `update_schedule` / `delete_schedule`, each its own card).
4. Report `next_fire_at`; later check with `list_script_schedules` (`enabled`, `info`).

**Delete a script permanently.**
1. `get` to confirm id, slug, `itemType: "script"` and publication; `list_script_schedules` and `get_script_queue_status` to show schedules and jobs in flight that will stay.
2. Offer `update` with `enabled: false` if they only want it off. Offer to stop jobs (`terminate`) and delete schedules first, each its own card.
3. ⚠️⚠️ Card "Delete permanently ↗", warning "Permanent, cannot be undone" → Review card (render, then wait).
4. `delete_permanently` with `confirm_irreversible: true`, then `get_by_slug` → expect 404; report.

**Check what a script can import.** `list_importable_scripts` `{slug}`; give the `module` names to `write-script` for the code.

## User phrasing → call

| User says | Call |
|---|---|
| "show / find the script daily-sales-sync" | `get_by_slug` `{slug}` |
| "list my scripts", "scripts with sales in the name" | `list` `{search: "sales"}` |
| "scripts in the sales area", "scripts with no area" | `list` `{area: "sales"}` / `{unclassified: true}` |
| "is it published?", "is the script stale?" | `get` `{id}` → `is_published`, `is_stale` |
| "what code is live?" | `get_publication` `{slug}` (check `active`) |
| "which scripts can this one import?" | `list_importable_scripts` `{slug}` |
| "save this code", "create a script called …" | Create workflow |
| "is this valid?", "check before saving" | `validate_schema` `{validate_schema_as: "create"\|"update", args}` |
| "change the limits", "put it in the sales area" | Update workflow |
| "turn that script off" | `update` with `enabled: false`, no `cfg_data` |
| "restrict this script to the finance role" | Restrict workflow |
| "publish it", "make it live" | Publish workflow |
| "test this code" | Test-run workflow (`test_run`, `confirm_irreversible: true` after the card) |
| "run the sales sync for region emea" | Run workflow: `run` `{script_slug, param_inputs: [{name: "region", value: "emea", data_type: "string"}]}`, `confirm_irreversible: true` after the card |
| "did my run finish?" | `get_job_status` `{job_id}` |
| "wait for it" | `wait_for_job` `{job_id, timeout}` |
| "stop that job" | `terminate` `{job_id}` |
| "show past runs / failed runs" | `list_script_jobs` `{itemId, filterModel: [{field: "result", operator: "equals", value: "error"}]}` |
| "what's running right now?" | `list_python_jobs` `{statuses: "pending,processing"}` or `get_script_queue_status` `{script_slug}` |
| "run it every weekday at 7" | `create_schedule` `{scriptSlug, cronExpression: "0 7 * * 1-5", timezone}` (confirm the time zone) |
| "show its schedules", "pause the schedule" | `list_script_schedules`; `update_schedule` `{id, enabled: false}` |
| "delete the script for good" | Delete workflow (`delete_permanently`, `confirm_irreversible: true` after the card) |
| "fix my script", "why does it fail?" | hand to `write-script` |
| "add a Python step to my workflow", "run this Python between two workflow steps", "chain Python steps in a workflow" | hand to `build-workflow` (P1): a Code Script step runs Python written in the step, with no saved script, publish or script job. This skill keeps saved scripts, including the script a Pivotly Script workflow step runs. When it is unclear which the user wants, ask: a saved script can be reused and run on its own; a Code Script step is one stage of one workflow, with its own status and log |

## Pitfalls

- `update` with `cfg_data` replaces it whole; sending only `{script}` wipes the limits and the Run As default. Leave `cfg_data` out when it doesn't change.
- `update` on an unknown id creates a script; check `meta.action`.
- On `update`, an emptied `name` / `full_path` or `enabled: null` is not a reset to the create default: the tool refuses it, and the server answers 409 `23502` (not 400). Leave the field out to keep it.
- `run` 202 in `queue` mode can hide a failed run; check `get_job_status`.
- `get_job_status` and `terminate` answer 400 (not 404) for an unknown job id; `wait_for_job` waits out its timeout and answers 500; `get_job` answers 404.
- `delete_permanently` doesn't check the item type, doesn't stop running jobs, and leaves schedules until their next fire.
- `filter` paging: `page` starts at 1 per the REST contract, though the tool schema accepts 0.
- `list_python_jobs` paging: a `start` that is not a multiple of `end − start` starts at the beginning of that page.
- `triggeredBy` always reads `manual` and `userId` always `null` in queue status and in-flight details; use `scheduleId` to spot scheduled runs, and `get_job` for the creator.
- `max_concurrent_runs` is not enforced by the API (the runner decides how many run at once); only `max_queued_runs` refuses runs.
- `list_importable_scripts` lists only published, enabled scripts whose slug has no `_` and whose areas match this script's (both none, or one shared code).
- Spelling by layer: tool args mix styles as the REST contract does, e.g. `script_slug` (test_run, run, queue status), `scriptSlug` (create_schedule), `slug` (list_script_schedules), `itemId`, `job_id`, `include_locked`. Copy them exactly.
- `sortModel` / `filterModel` are JSON strings in the REST contract but structured input in the tool.
- Not documented (don't promise): what `parameters.max_retries` on a schedule changes; the wording of runner `detail` messages in `immediate` mode.
- The tool listing has no output schema; read each result before chaining.
