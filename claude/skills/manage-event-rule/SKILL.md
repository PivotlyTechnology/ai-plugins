---
name: manage-event-rule
description: Find, read, list, create, update, validate, permanently delete, publish and inspect Pivotly event rules (event_rule config items whose cfg_data routes transaction, file or job events, with optional conditions, to a job or transaction action) through the Pivotly MCP tool config-item_event-rule, checking every save with validate_schema first; it also previews event payloads and reads current and archived event actions. Use it whenever someone wants something to happen automatically when a record, file or job changes in Pivotly, even without saying event rule, e.g. start a job when an order ships, run a transaction when an invoice file arrives, is my rule live, publish the event rule, stop that rule from firing, why didn't my rule fire, what did the rule do, delete the rule for good, VALIDATION_FAILED, FA_NOT_PUBLISHED.
category: core
---

```skill
category: core
```

# Manage Pivotly event rules

Drives the MCP tool `config-item_event-rule`. `§` numbers cite the internal event-rule REST reference (revision 2026-11-12). That doc is **not shipped** with this skill; everything needed is here.

## Safety / confirmation policy

- **Confirm every write, one call per yes.** `create`, `update`, `delete_permanently` and `publish` each need their own explicit yes, given on the Review card for exactly that payload. Never call them unasked, never chain them on one yes.
- **Irreversible calls carry `confirm_irreversible: true` (server rule).** The server refuses `delete_permanently` unless the call has `confirm_irreversible: true` next to `operation` (never inside `args`). Add it only to the one call the user has just approved on its card; never to any other call, where the server refuses it too. A refusal that names `confirm_irreversible` means nothing was sent: show the card and wait for a yes. Never add the flag just to get past the refusal.
- **Every ⚠️ step renders the Review card with `show_widget`; Markdown only when that tool is unavailable or the call fails.** Then end the turn and wait.
- **Validate before every create/update card** with `validate_schema` (only if the live tool lists it, see its section).
- **One stage, one gate.** Saving (create/update) never makes a rule live (§1). Publishing (§9.1) does. "Create and publish X" is two gates: create, report the saved version, STOP, then offer publish and show a new card on a separate yes.
- **Delete is permanent.** `delete_permanently` removes the config item **and its published rule** for good (§8.7); it cannot be undone, and the slug and id cannot be brought back. Never call it "disable" or "soft delete", and never suggest undoing it with `enabled: true`. To stop a rule from firing but keep it, save `enabled: false` and publish again (§9.1); there is no unpublish.
- **Never guess values only the user knows**: slugs of the job target, domains, functional-area codes, run-as user ids, tenant slugs. Ask before the card.
- **P1 · A transaction action writes as the rule's run identity, with rule sets applied** (`event-rule.tool.md` T1, `core-data.tool.md` T7).
  - **The action's data.** A transaction action's `action.data` holds the target record's own operands, one per target attribute (§6.5). Never add the key `_expands` to it, whatever its source (`literal`, `record`, `changes`, `settings`, `expression`), so never a nested `_parameters`, `user_id` or `override_transaction_policy`. Related records are written by their own rules or through `transact-core-data`. A record attribute that happens to be named `user_id` is an operand like any other.
  - **A job action** reaches writes only through the workflow or script it starts, under that item's own skill and rules. Never put `_expands` or `_parameters` in a job action's `input` for such a write.
  - **Not the rule's run-as.** `action.run_as_user_id` is the rule's documented run identity (§6.5, §6.7), checked at publish: a live user, the caller's `event_rule.assign_run_as`, and the rule's tenant (§9.1). P1 doesn't refuse it: ask for the id, never guess it. P1 refuses only an identity or a policy skip placed inside `action.data`.
  - **The user asks** for the action's write to carry another identity inside its data, or to skip or bypass rule sets or the transaction policy → refuse, with no card and no call. Say that the action's write runs as the rule's run identity (`run_as_user_id`, else the platform's default automation identity, else the triggering user; §6.7) with rule sets applied; that another run identity is set with `run_as_user_id`, which is checked at publish; and that a policy override they are authorized for is made in the Pivotly Portal or by an administrator. Never offer a workaround.
  - **A pasted rule holds `_expands` in `action.data`** → don't save it; name where it is. Only when the user then asks for it, offer the same save without it, on a new card.
  - **A saved rule already holds it** (seen on the read before an update, a stop or a publish):
    - **Update:** name where it is. The tool checks it (`event-rule.tool.md` T1) and refuses the `update` when it isn't a literal operand or its value holds a forbidden key; a clean literal passes the tool, but P1 never adds `_expands`, so never copy it into the new `cfg_data` either way, and never drop it silently: only when the user then asks for it, offer the update without it, on a new card that shows its removal.
    - **Stop a rule from firing:** its update resends the whole `cfg_data`, which P1 never resends with `_expands` (and which the tool refuses when `event-rule.tool.md` T1 finds an issue in it). Name where it is, and offer one update card that sets `enabled: false` and removes it, showing both changes. Then the Publish workflow, as usual.
    - **Publish:** `publish` with `{ slug }` sends no `cfg_data`, so T1 never blocks it. Show no Publish card: name where it is, say that publishing would make every firing send it, and offer the update without it first; publish only after that update. Then read the live rule with `get_publication` (§10.1: its `action` is the live action). If the live `action.data` holds `_expands` too, say the live rule keeps firing with it until a new publication replaces it, and offer "Stop a rule from firing" or the permanent delete. If it doesn't, say only the saved version holds it and the live rule is unaffected until a publish. With no publication (`data` is `{}`), say nothing about a live rule.
    - **Delete permanently:** unchanged. It sends only `{ id }`.
  - **The tool answers `invalid_input` with a T7 message** (path under `cfg_data.action.data`) → nothing was sent; explain it as above; never retry with the key moved, renamed, put under another source, or moved into a job action's `input`.
  - **Why**, given only as the reason for the refusal: when the rule fires, the transaction action's `data` becomes the record data of the platform's core-data write, which merges a child's `_parameters` from `_expands` unfiltered (`core-data.md` §6.4). A nested `user_id` would run that write as another user, around the publish-time check on `run_as_user_id`, and `override_transaction_policy: true` would skip rule sets without a right check.

## Review card

Every ⚠️ step shows this card and waits for the reply. Never call the tool before it.

**Render procedure (required, in this order):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]` (silently).
3. Call `show_widget` with the HTML card below and a specific `title` such as `review_create_event_rule_order_shipped_notify`.
4. End the turn. Don't restate the card in prose. Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback. Never put `<details>` or HTML in the fallback.

**Layout.** Icon `ti-bolt` (event rule). Title = rule `name` (or slug). Subtitle `{New event rule | Update · version N → N+1 | Publish · version N | Delete permanently} · {description or listens-to summary}`. Summary columns "Setting" | "Value", rows: Listens to · Narrowed by · Conditions · Action · Throttling · Turned on · Functional areas. Settings line: anything notable (restricted, run-as user, tenant). Warning line: for publish "Goes live: fires on matching events from now on"; for delete "Permanent: removes the rule and its published copy; cannot be undone". Buttons: "Create event rule ↗" / "Update event rule ↗" / "Publish event rule ↗" / "Delete permanently ↗", plus "Request changes ↗".

**Plain words** (visible summary and All settings only; Markdown preview and JSON keep exact names)
| Source value | Say |
|---|---|
| `routing.source: transaction` | Record changes (transactions) |
| `routing.source: file` | File saves |
| `routing.source: job` | Job status changes |
| `op_type: upsert` | insert or update |
| `result` / `job_status` / `operation` value | the value itself, e.g. "result success" |
| null or missing routing field | any |
| no `detailed_conditions` or empty `conditions` | Always fires |
| `logic: all` / `any` / `expression` | all must pass / any may pass / expression `<text>` |
| job action (`target_type: job`) | Run a job for `<target_slug>` · priority `<priority or 5>` |
| `include_full_event_data: true` (default) | job gets the event data |
| `action_type: transaction` | Run `<op>` on domain `<domain or the event's domain>` |
| `latency: asynchronous` | queued |
| `single_active_enabled: true` | one job at a time per record |
| `min_seconds_between_actions: N` (N > 0) | at most once every N s per record |
| `enabled: false` | Off (won't fire once published) |
| `acl_required: true` | Restricted item |
| `run_as_user_id` | Runs as user `<uuid>` |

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
    <i class="ti ti-bolt" style="font-size:20px;margin-top:2px;color:var(--text-secondary)" aria-hidden="true"></i>
    <div>
      <p style="margin:0;font-weight:500">{Rule name}</p>
      <p style="margin:0;font-size:13px;color:var(--text-secondary)">{What happens} · {description}</p>
    </div>
  </div>
  <div style="border-top:0.5px solid var(--border);margin:14px 0 12px"></div>
  <div style="display:grid;grid-template-columns:1fr 1fr;row-gap:8px;font-size:13px">
    <span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">Setting</span><span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">Value</span>
    <span style="color:var(--text-secondary)">{Setting label}</span><span style="font-weight:500">{Plain value}</span>
  </div>
  <p style="font-size:13px;color:var(--text-secondary);margin:14px 0 0">{notable settings, joined with ·}</p>
  {only for publish or delete:}
  <p style="font-size:13px;color:var(--text-warning);margin:6px 0 0">{warning, one line}</p>
  <div style="display:flex;gap:8px;margin-top:14px">
    <button onclick="sendPrompt('Yes, {operation} {target}')">{Verb} event rule ↗</button>
    <button onclick="sendPrompt('I want to change something in {target}')">Request changes ↗</button>
  </div>
</div>
<details class="rc-panel"><summary>All settings</summary>
  {repeat per group: Identity, Routing, Conditions, Action, Throttling, Access}
  <p class="rc-group">{Group}</p>
  <div class="rc-kv"><span class="k">{Label}</span><span>{plain value, or <code>exact_id</code>}</span></div>
</details>
<details class="rc-panel"><summary>Markdown preview</summary>
  {one table for conditions (columns id, attribute/left, op, value/right), then key | value for the rest:}
  <table class="rc-md"><thead><tr><th>{exact key}</th></tr></thead><tbody><tr><td><code>{exact value}</code></td></tr></tbody></table>
  <table class="rc-md"><thead><tr><th>data key</th><th>value</th></tr></thead><tbody><tr><td><code>{cfg_data.routing.source}</code></td><td><code>{transaction}</code></td></tr></tbody></table>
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
The collapsed panels together hold every value of the call; nothing is trimmed. Publish and delete cards summarize the **saved** rule as read back (id, slug, version, `enabled`, routing, action), not an earlier create payload.

**Markdown fallback (only when the render procedure can't run):**
> **{Rule name}**
> {What happens} · {description}
>
> | Setting | Value |
> |---|---|
> | {Setting label} | **{Plain value}** |
>
> {notable settings} · {warning, if any}
>
> Reply **yes** to {verb} the event rule, or **show settings** / **show markdown** / **show JSON** to see more.

On request: settings as a two-column Markdown table, markdown as Markdown tables with exact names in backticks, JSON in a fenced ` ```json ` block.

## Mental model

- An **event rule** is a config item (`item_type` `event_rule`) whose `cfg_data` says which events it listens to (`routing`), optional extra checks (`detailed_conditions`), what to do (`action`: start a job for another config item, or run a transaction against a domain) and throttling (`single_active_enabled`, `min_seconds_between_actions`) (§1).
- Identity: `id` (uuid) and `slug` (unique across **all** config-item types, never changes). Publish, get_by_slug and get_publication take the slug; get, update and delete_permanently take the id.
- Lifecycle (§1): **save** (create/update; each save adds a `version`, nothing goes live) → **publish** (copies the current saved version into the live rule set; only published rules fire; publish again after every change) → the platform records an **event action** each time a published, enabled rule matches and its conditions pass → **delete** removes the item and its published rule permanently.
- The live rule has its **own** `id` (not the config-item id); event actions point to it as `ruleId`.

## Prerequisites

- The Pivotly MCP server is connected and the tool `config-item_event-rule` is listed. Results are the raw API response envelope `{ data, meta, status, error, message?, pagination? }` (§4.1).
- The user's permissions (§3.2): `event_rule.list` / `.view` / `.create` / `.edit` / `.delete` / `.publish`; `event.view` for preview_payload; `event_action.list` / `.view` and `event_action_archive.list` / `.view` for the action reads; `event_rule.assign_run_as` to publish a rule with `action.run_as_user_id`. Restricted items (`acl_required`) also need the item's own grant.
- The tenant comes from the MCP connection's `x-tenant-id` header, not from a tool input. The action lists need a tenant or platform-wide access (`TENANT_REQUIRED`); the skill cannot set it.
- Never send credentials or headers as tool inputs; there are none.

## Tool input (all operations)

| Property | Type | Required | Notes |
|---|---|---|---|
| `operation` | enum: `filter`, `get_by_slug`, `get`, `list`, `create`, `update`, `delete_permanently`, `publish`, `get_publication`, `preview_payload`, `list_actions`, `get_action`, `list_archived_actions`, `get_archived_action`, `validate_schema` | yes | |
| `validate_schema_as` | `create` \| `update` | with `validate_schema` only | Not allowed with any other operation |
| `args` | object | no (omitted = `{}`) | The operation's API fields below. **Unknown keys are rejected**; send only the keys listed for the operation |

## Reads (no side effects, no confirmation)

### `filter` — list by exact column values (§8.1)
| `args` key | Type | Req | Notes |
|---|---|---|---|
| `itemType` | const `"event_rule"` | yes | |
| `id`, `slug`, `name`, `description`, `fullPath` | string | no | exact match |
| `enabled`, `isDeleted` | boolean | no | JSON boolean |
| `version`, `depth` | number | no | |
| `createdBy`, `modifiedBy`, `parentItemId` | uuid | no | |
| `page` | integer | no | ≥ 1, default 1 |
| `limit` | integer 0–100 | no | default 25 |

Returns `data`: array of rows (fields as get_by_slug, without `access`); no `pagination`, no fixed order.

### `get_by_slug` (§8.2) / `get` (§8.3)
`args`: `{ "slug" }` / `{ "id" }`. Returns one row in camelCase: `id`, `itemType`, `isDeleted` (normally `false`), `version`, `enabled`, `parentItemId` (always `null`), `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`, `area`, `aclRequired`, `access` `{ acl_required, can_view, can_edit, can_execute, can_publish, can_delete, can_manage }`. Fields that matter next: `id` (update/delete), `slug` (publish), `version`, `cfgData` (base for update), `access.can_*`.
Errors: `NOT_FOUND` 404 → no such rule or not viewable; ask for the right slug. `get` on another item type → 404 type mismatch.

### `list` — paginated, with publish state (§8.4, §5.1)
| `args` key | Type | Req | Notes |
|---|---|---|---|
| `fetchType` | `paginated` \| `list` | no | default `paginated`; `list` returns every match |
| `page` | integer ≥ 0 | no | zero-based, default 0 |
| `pageSize` | integer 1–100 | no | default 25 |
| `slugContains` | string | no | case-insensitive substring of `slug` |
| `search` | string | no | case-insensitive substring of `name` or `slug` |
| `sortModel` | array of `{ field, sort: asc\|desc }` | no | default `createdAt` desc |
| `filterModel` | array of `{ field, operator, value? }`, or `{ items, logicOperator?, quickFilterValues?, quickFilterLogicOperator? }` | no | operators: `contains`, `doesNotContain`, `startsWith`, `endsWith`, `equals`, `is`, `=`, `doesNotEqual`, `not`, `!=`, `>`, `>=`, `<`, `<=`, `after`, `onOrAfter`, `before`, `onOrBefore`, `isEmpty`, `isNotEmpty`, `isAnyOf` |

Pass `sortModel` / `filterModel` as **structured values** (arrays/objects), never as JSON strings; the tool encodes them. Fields are camelCase row fields (`name`, `slug`, `enabled`, `createdAt`, `modifiedAt`); unknown fields are skipped silently. `%` and `_` are wildcards. Rows add `is_published` (snake_case): `true` only when the live rule's version equals the item's current version. `pagination` `{ page, page_size, total_records }` (nulls with `fetchType: list`).
Example: `{ "operation": "list", "args": { "search": "order", "sortModel": [{ "field": "modifiedAt", "sort": "desc" }] } }`

### `get_publication` — the live rule (§10.1)
`args`: `{ "slug" }`. `data` is `{}` when never published or unknown slug. Otherwise the live rule in camelCase: `id` (live rule id), `slug`, `version`, `name`, `description`, `enabled`, `tenantId`, `singleActiveEnabled`, `minSecondsBetweenActions`, `source`, `sourceType`, `domain`, `opType`, `result`, `detailedConditions`, `action`, `info`, timestamps. It does **not** return `document_type`, `storage_location`, `operation`, `job_status`, `item_slug`; read those from the config item.

### `preview_payload` — the event payload a rule would see (§10.2)
| `args` key | Type | Req | Notes |
|---|---|---|---|
| `source` | `transaction` \| `file` \| `job` | yes | |
| `id` | uuid | yes | the transaction, file or job id (version digit 1–8, variant 8/9/a/b) |

**Check `data.result`**: HTTP 200 even when the record is missing (`data.result: "error"`, `data.error_code: "NOT_FOUND"`). On success the payload is at `data.data.payload`: transaction → `source`, `source_type`, `tenant_id`, `auth_context`, `transaction` `{ id, transaction_target_type, domain, op_type_req, result, status, system, core_record_id }`, plus `record`, `read_view`, `record_source`, `changes` (`{ old, new }` per field), `xref` when there is a record; file → `operation` (`change` in a preview) and `file` `{ id, document_type, logical_name, storage_location, domain, file_category, status, … }`; job → `job` `{ id, item_slug, item_type, status, result, priority, … }`. Legacy condition `attribute` paths address these keys (`job.status`, `file.document_type`).

### `list_actions` (§10.3) / `list_archived_actions` (§10.5) — what published rules did
| `args` key | Type | Req | Notes |
|---|---|---|---|
| `page` | integer ≥ 0 | no | default 0 |
| `pageSize` | integer 1–100 | no | default 25 |
| `sortModel` | array of `{ field, sort }` | no | default `createdAt` desc |
| `filterModel` | **array only** of `{ field, operator, value }` | no | AND-combined; operators `equals`, `contains`, `startsWith`, `endsWith`, `isEmpty`, `isNotEmpty`, `after`, `before`, `onOrAfter`, `onOrBefore`; max 50; single values only |
| `tenantId` | uuid | no | checked, never sent; leave out |

`list_actions` reads current actions; `list_archived_actions` reads current **and** archived. Row fields: `id`, `createdAt`, `modifiedAt`, `tenantId`, `status`, `result`, `ruleId`, `ruleSlug`, `ruleName`, `eventType`, `source`, `referenceId`, `referenceType`, `coreRecordId`, `eventPayload`, `actionType`, `actionPayload`, `claimedBy`, `claimedAt`, `info`. Filter only on these names: an unknown field is **rejected** (400 `Unknown filter field "<field>"`). Text values are literal (no wildcards). `pagination` adds `count_mode` `exact` | `estimate`.
Errors: `INVALID_VALUE` → wrong value type for the field (e.g. non-uuid `ruleId`) or an array value; `BAD_REQUEST` → more than 50 filters; `TENANT_REQUIRED` → no tenant on the connection and no platform-wide access: tell the user, don't retry.
Example: `{ "operation": "list_actions", "args": { "filterModel": [{ "field": "ruleSlug", "operator": "equals", "value": "order-shipped-notify" }] } }`

### `get_action` (§10.4) / `get_archived_action` (§10.6)
`args`: `{ "id" }` (event action uuid). Returns one row as above. 404 `Event action not found` / `Event action archive not found`: try the archive variant, which also covers current actions.

## validate_schema (read-only, writes nothing)

Only if the live tool's `operation` enum lists `validate_schema`. If it doesn't, or a call is rejected because `operation` does not accept it, skip every validation step for the rest of the conversation and go straight to the Review card; never report that as a payload problem.
- Input: `{ "operation": "validate_schema", "validate_schema_as": "create" | "update", "args": <exactly the args that operation will be sent> }`.
- Passed: a non-error result (text starting `validation: passed`). Show the card for the same `args`; the card may carry one muted line from a `not_checked` note if the result has one.
- Rejected: an error listing each issue with its path. Fix mechanical issues yourself (a missing `item_type`, your own type mistake, a value the doc defaults). A fix that changes what the user gave or asked for (their slug, routing, action target, conditions) is shown and asked first; unknown values are asked. Validate again; after 3 failed rounds, stop and report.
- It runs the operation's **input checks** only. Slug uniqueness, functional-area codes (`FA_NOT_PUBLISHED`), permissions, the event-rule validator (`VALIDATION_FAILED`, §11.2) and locks are checked when the write runs. So also self-check `cfg_data` against "Authoring cfg_data" before validating.
- Rejected with `invalid_input` and a T7 message (path under `cfg_data.action.data`, `event-rule.tool.md` T1): not a mechanical issue and nothing was sent; explain it per P1 (Safety), never retry with the key moved.
- A pass never replaces the user's yes.

## create ⚠️ (§8.5)

**Slug check before create (S1).** Once the slug is chosen, and before `validate_schema` and the create Review card, call `pivotly_check_slug` with `{ "slug": "<slug>" }`. It is a read: no card, no approval. Slugs are unique across every config item type, and a deleted item keeps its slug, so a `get_by_slug` on this type alone is not enough. `taken` → name each holder (item type, name, deleted or not), propose a free slug and check it again; no create card. `unknown` → say which types could not be checked (`not_checked`) and add that as a warning line on the card. `available` → go on. The create can still be refused as a duplicate; then follow the error table.

Stores version 1 of a new rule. **Not live** until published. Not idempotent (a repeat fails: slug exists). Confirm first → Review card.

| `args` key | Type | Req | Notes |
|---|---|---|---|
| `data.slug` | string | yes | `^[a-z][a-z0-9_-]{0,127}$`, unique across all config items, never changes |
| `data.item_type` | string | yes | exactly `"event_rule"` |
| `data.cfg_data` | object | yes | see "Authoring cfg_data" |
| `data.name` | string ≤ 255 | no | omitted or `""` → the slug; not `null` |
| `data.description` | string ≤ 1000 \| null | no | |
| `data.full_path` | string ≤ 500 | no | omitted or `""` → the slug; not `null` |
| `data.enabled` | boolean \| null | no | default `true`; the value **at publish time** decides whether the rule fires |
| `data.area` | string[] | no | functional-area **codes** (not slugs) of published, active functional areas, matched exactly (case and spaces count); not `null`; default `[]` |
| `data.acl_required` | boolean | no | leave out; `true` is refused on create |
| `data.parent_item_id` | uuid | no | not used by event rules; leave out |
| `data.id`, `parameters.id` | uuid | — | **forbidden** on create |
| `data.version` | integer | — | ignored; leave out |

Returns 201, `data` = stored item in **snake_case** (`id`, `slug`, `version`: 1, `cfg_data`, `area`, …), `meta` `{ action: "insert", id, slug, version, item_type }`. Keep `id` and `slug`.
Errors → next action:
| Error | Meaning | Next |
|---|---|---|
| `23505` 409 `Slug "<slug>" already exists…` | an event rule has this slug | ask: pick another slug, or update the existing one |
| `22023` `…already exists with item_type…` | slug used by another item type | ask for another slug |
| `22023` with `Code: FA_NOT_PUBLISHED` | an `area` code is not a published, active functional area | ask for the exact code; never trim or re-case it yourself |
| `22023` with `Code: ACL_MANAGE_GRANT_REQUIRED` | `acl_required: true` on create | drop it, ask, revalidate |
| `VALIDATION_FAILED` 400 | `details[]` `{ path, code, detail, severity, remediation }` per problem | fix by "Authoring cfg_data"; show the user; new card |
| `23514` 409 | slug breaks the pattern | fix the slug (ask) |
| `invalid_input` with a T7 message (path under `cfg_data.action.data`) | `_expands` refused by the tool (`event-rule.tool.md` T1); nothing was sent | explain it per P1 (Safety); never retry with the key moved |
| `ACCESS_DENIED` 403 / route 403 | no `event_rule.create` | stop, tell the user |

## update ⚠️ (§8.6)

Stores a new version. The live rule does **not** change until published again. Confirm first → Review card.

| `args` key | Type | Req | Notes |
|---|---|---|---|
| `id` | uuid | yes | from get/get_by_slug; an unknown id **creates** a new item with that id, so always read first |
| `data.slug` | string | yes | the **current** slug (cannot change) |
| `data.item_type` | string | yes | `"event_rule"` |
| `data.cfg_data` | object | yes | the **complete** cfg_data; it replaces the stored one as a whole |
| `data.name` / `data.full_path` | string | no | omitted keeps; trimmed; blank → 409 `23502` |
| `data.description` | string \| null | no | omitted keeps; `null`/blank clears |
| `data.enabled` | boolean | no | omitted keeps; `null` → 409 `23502` |
| `data.area` | string[] | no | omitted keeps, `[]` clears; the resulting codes are re-checked on **every** save, even when `area` is not sent |
| `data.acl_required` | boolean | no | changing it needs access-management rights (403 `42501`) |
| `data.id`, `parameters.id` | uuid | no | if sent, must equal `args.id` |

Build `data` from the read row: `cfgData` → `data.cfg_data` (inner keys stay snake_case as stored), `fullPath` → `full_path`. Send only the standard fields that change, plus the three required ones. Returns 200, `data` snake_case with new `version`, `meta.action` `update` (or `insert` if the id was unknown: report that as an unexpected new item).
Errors: `22023` `Slug mismatch for id…` → resend with the stored slug; `NOT_FOUND` 404 → id wrong or not viewable; `CFG_ITEM_LOCKED` 409 → the item was promoted from another environment: `cfg_data`, `name`, `description`, `slug` cannot change there (only `enabled`, `area`, `acl_required`, with `cfg_data` sent unchanged); tell the user; `FA_NOT_PUBLISHED`, `VALIDATION_FAILED`, `ACCESS_DENIED` as for create; `invalid_input` with a T7 message (path under `cfg_data.action.data`, `event-rule.tool.md` T1) → nothing was sent; explain it per P1 (Safety), never retry with the key moved. Concurrent saves are not version-checked: the last save wins.

## delete_permanently ⚠️⚠️ (§8.7)

**Permanently removes the config item together with its published rule. It cannot be undone**; the slug and id are gone. Not idempotent (a second call → 404). Confirm first → Review card with the "Delete permanently ↗" button and the permanent warning. If the user only wants the rule to stop firing, offer "Stop a rule from firing" instead.
`args`: `{ "id" }` only (`data`/`parameters` are ignored and never sent; leave them out). Returns `data` `{ id, item_type, slug, version }`, `message` `delete`.
Errors: `NOT_FOUND` 404 → no such id or not viewable; `CFG_ITEM_LOCKED` 409 → promoted item, its lock must be overridden first (tell the user; nothing to retry); `ACCESS_DENIED` 403 → no `event_rule.delete` (or item grant).

## publish ⚠️ (§9.1)

Copies the **current saved version** into the live rule set; the rule then fires on matching events if `enabled` is `true`. Not re-validated at publish. Idempotent for the same version. Separate stage: confirm on its own card, showing the saved rule as read back.
`args`: `{ "slug" }`. Checks at publish: a set `cfg_data.tenant_slug` must equal the slug of an existing config item (else 500 `cfg_item "<tenant_slug>" has invalid or missing tenant slug`); a set `action.run_as_user_id` must be a live user, the caller needs `event_rule.assign_run_as`, and a tenant-scoped run-as user must be in the rule's tenant (a rule without `tenant_slug` rejects it).
Returns `message` `Event rule "<slug>" published successfully.`, `meta` `{ id (live rule id), slug, source, source_type }`, `data.step_responses.row` = the live rule in snake_case (incl. `version`, `enabled`, all routing fields). `pub_id` and `statuses` are always empty strings; ignore them.
Errors: `ITEM_NOT_FOUND` 404 → no such slug or not viewable; `ITEM_TYPE_INVALID` → slug is another item type; `MISSING_SLUG`; `EVENT_RUN_AS_INVALID` 400 → run-as user not live or wrong tenant: ask for another user or tenant; `EVENT_RUN_AS_NOT_AUTHORIZED` 403 → caller lacks `event_rule.assign_run_as`; `ACCESS_DENIED` 403.

## Authoring cfg_data (§6)

Top level: `routing` (required object), `action` (required object), `detailed_conditions` (object or null; none = always fires), `single_active_enabled` (boolean, default `false`), `min_seconds_between_actions` (integer ≥ 0 or null), `tenant_slug` (string or null; checked only at publish, ⚠️ what it should name is an open question in the doc, so ask the user and leave it out when unsure), `info` (any; stored as sent). Other keys are stored but have no effect.

**`routing`** (every key a string or null; null or missing = any):
| Field | Sources | Values |
|---|---|---|
| `source` (required) | all | `transaction`, `file`, `job` |
| `source_type` | all | transaction target type / file category / config-item type |
| `domain` | transaction, file | |
| `op_type` | transaction | `insert`, `update`, `upsert` (also matches insert and update), `delete`, `merge`, `link`, `bundle_header`, `no_op`, `undelete`, `purge` |
| `result` | transaction, job | `not_set`, `success`, `warning`, `error`, `skipped`, `cleared`, `canceled` (a transaction rule with `not_set` never fires) |
| `document_type`, `storage_location` | file | |
| `operation` | file | `new` (first save), `change`, `delete` |
| `job_status` | job | `pending`, `processing`, `cancel_requested`, `complete` |
| `item_slug` | job | slug of the config item the job runs |

A key that does not belong to the source must be null or `""` (`ROUTING_FIELD_NOT_FOR_SOURCE`).

**`detailed_conditions`**: `logic` `all` (default; `""`/null mean all) | `any` | `expression`; `expression` required with `expression` logic, using condition ids with `and`, `or`, `not`, parentheses (e.g. `c1 and (c2 or not c3)`), ids then must match `^c[0-9]+$`; `conditions` array, ids unique. The **first** condition's form decides the whole list:
- Canonical `{ id?, left, op, right }`, **transaction rules only**; operands `{ source: literal, value }`, `{ source: record, attribute }`, `{ source: changes, attribute, element: old|new }`, `{ source: settings, attribute }` (always null here), `{ source: expression, value }` (grammar not documented).
- Legacy `{ id?, attribute, op, value? }`, any source; `attribute` is a dot path into the event payload (see preview_payload).
- `op`: `eq`, `ne`, `gt`, `gte`, `lt`, `lte`, `in`, `not_in`, `contains`, `is_null`, `is_not_null`. Legacy: `eq`…`contains` need a non-empty `value`; `in`/`not_in` need an array; `is_null`/`is_not_null` take none.

**`action`** — job action (default kind): `target_type` `"job"` (required), `target_slug` (required, non-blank; not checked for existence), `priority` (integer ≥ 0, default 5), `queue_name`, `worker`, `input` (object passed unchanged; no placeholders are filled), `include_full_event_data` (default `true`: payload added to the job input as `event`), `run_as_user_id` (uuid or null), `label_template` (stored, no effect). P1: a job action reaches writes only through the workflow or script it starts, under that item's own skill; never put `_expands` or `_parameters` in its `input` for such a write.
Transaction action: `action_type` `"transaction"`, `op` (required: `insert`, `update`, `upsert`, `delete`, `noop`; `operation` accepted instead), `domain` (default the event's domain), `data` (object: target field → operand, dotted keys set nested fields), `settings`, `latency` `synchronous` (default) | `asynchronous` (queued), `core_record_id`, `version_token`, `run_as_user_id`. P1: `data` holds the target record's own operands only, never the key `_expands`, in any source (Safety). The tool checks `data._expands` (`event-rule.tool.md` T1): it is accepted only as a literal operand `{ source: "literal", value }`, checked as `core-data.tool.md` T7 (an object of arrays of child writes; every nested `_parameters` may carry only the core-data write parameters except `user_id`; `user_id`, `override_transaction_policy` and any other key are refused); an `_expands` operand with any other source (`record`, `changes`, `settings`, `expression`) is refused, since it is read only when the rule fires. Other keys of `data` are not affected. A refusal is `invalid_input` before any call.

Example (transaction rule starting a job when an order's status becomes shipped; `order`, `notify-shipping` are placeholders):
```json
{ "routing": { "source": "transaction", "domain": "order", "op_type": "update", "result": "success" },
  "detailed_conditions": { "logic": "all", "conditions": [
    { "id": "c1", "left": { "source": "changes", "attribute": "status", "element": "new" }, "op": "eq", "right": { "source": "literal", "value": "shipped" } } ] },
  "action": { "target_type": "job", "target_slug": "notify-shipping", "priority": 5, "input": { "channel": "email" } },
  "single_active_enabled": true, "min_seconds_between_actions": 60 }
```

**How it fires (§6.7):** match (published, `enabled: true`, routing; transactions only when complete, changed the record and have a result other than `not_set`) → conditions → run identity (`run_as_user_id`, else the platform default automation identity; a transaction action without either runs as the triggering user; a non-live identity stops the firing with no action recorded) → throttling (a skipped firing is still recorded: `status: complete`, `result: skipped`, `actionType: job`, `info.reason` `single_active_enabled` or `min_seconds_between_actions`) → dispatch (`pending`, then `complete` with `success` or `error`, details in `info`).

## Workflows

### Find a rule
`list` with `search` (or `slugContains`) → show name, slug, version, `enabled`, `is_published`. Then `get_by_slug` for the full `cfgData` and `access`.

### Create an event rule
1. Collect: what triggers it (source and narrowing fields), extra conditions, what it does (job target slug, or transaction op/domain/data), throttling, name, slug, functional-area codes. Ask for anything only the user knows.
2. Build `args.data` with `item_type: "event_rule"`; self-check `cfg_data` against "Authoring cfg_data". A transaction action's `data` never gets `_expands`, and a pasted rule holding it isn't saved (P1, Safety).
3. Validate, only if the live tool lists `validate_schema` (otherwise go to step 4): `validate_schema` with `validate_schema_as: "create"` and the exact `create` args. Rejected → fix mechanical issues yourself; a fix that changes a value the user gave or what they asked for: show it and ask first; values you can't know: ask. Validate again; after 3 rounds, stop and report. Passed → step 4.
4. ⚠️ Preview the same payload → Review card (render, then wait). The user requests a change → back to step 3.
5. Call `create` with exactly that payload. On error: report, propose a fix, back to step 3. Never retry unasked.
6. Report: saved as version 1, **not live yet**. Offer: "Publish an event rule". STOP here.

### Update an event rule
1. `get_by_slug` (or `get`) → `id`, current `slug`, `version`, `cfgData`, `enabled`, `area`, `access.can_edit`. If `cfgData.action.data` holds `_expands`, name where it is (P1, Safety).
2. Apply the change to a copy of `cfgData` and send it **whole** as `data.cfg_data`, with the stored `slug` and `item_type: "event_rule"`. A saved `_expands` is never copied into it or dropped silently; remove it only when the user asks, on a card that shows its removal (P1, Safety).
3. Validate, only if the live tool lists `validate_schema` (otherwise go to step 4): `validate_schema_as: "update"` with the exact `update` args. Same fix rules and 3-round limit as create.
4. ⚠️ Review card showing what changes (old → new) (render, then wait). Change requested → back to step 3.
5. Call `update` with exactly that payload. Never retry unasked.
6. Report the new version; the live rule still runs the old version. Offer: "Publish an event rule". STOP.

### Publish an event rule
1. `get_by_slug` → `version`, `enabled`, `cfgData` (and `list` with `search: <slug>` for `is_published`). If `enabled` is `false`, say the published rule will not fire. If `run_as_user_id` or `tenant_slug` is set, mention the publish-time checks. If `cfgData.action.data` holds `_expands`, show no Publish card: name where it is, offer the update without it first, then check the live rule with `get_publication` (P1, Safety).
2. ⚠️ Review card for the **saved** version (slug, version, enabled, routing, action, warning "Goes live") (render, then wait).
3. Call `publish` with `{ "slug" }`. On error, report and stop.
4. Verify: `get_publication` → `version` equals the saved version and `enabled` is as expected (or `list` shows `is_published: true`). Report that, not just the success message.

### Stop a rule from firing (keep it)
1. Update workflow with `data.enabled: false` (cfg_data resent unchanged, except as P1 says) → its own card and yes. If `cfgData.action.data` holds `_expands`, that update never resends it: one update card that sets `enabled: false` and removes it, showing both changes (P1, Safety).
2. STOP — report the saved version; continue only on a separate yes.
3. Publish workflow → its own card. Until then the live rule keeps firing. (No unpublish exists.)

### Delete an event rule permanently
1. `get_by_slug` → `id`, `version`, `access.can_delete`. Check whether the user only wants it to stop firing; if so, use the workflow above.
2. ⚠️⚠️ Review card: "Delete permanently ↗", warning "Permanent: removes the rule and its published copy; cannot be undone" (render, then wait).
3. Call `delete_permanently` with `{ "id" }` and `confirm_irreversible: true`. Verify with `get_by_slug` → `NOT_FOUND`. Report it as permanently deleted.

### Why didn't my rule fire / what did it do
1. `get_publication` → `{}` means never published; compare `version` with the item's `version` (unpublished changes) and check `enabled`.
2. `list_actions` with `filterModel: [{ "field": "ruleSlug", "operator": "equals", "value": "<slug>" }]` (older ones: `list_archived_actions`). Read `status`, `result`, `info` (throttling reason, or the error).
3. No actions at all: `preview_payload` for the triggering transaction/file/job, compare against `routing` and the condition attribute paths/values. Check the `routing.result` / transaction rules (`not_set` never fires) and that the run identity is a live user.

## User phrasing → call

| User says | Call |
|---|---|
| "show my event rules", "find the order rule" | `list` with `search` |
| "rules that are off" | `filter` `{ itemType: "event_rule", enabled: false }` or `list` with `filterModel` on `enabled` |
| "show rule X" | `get_by_slug` `{ slug }` |
| "when an order ships, start job Y" | Create workflow |
| "check this rule before saving", "is this valid?" | `validate_schema` with `validate_schema_as` `create` or `update` |
| "change the rule", "add a condition", "lower the priority" | Update workflow |
| "make it live", "publish it", "push the change" | Publish workflow |
| "is it live?", "which version is running?" | `get_publication`, `list` (`is_published`) |
| "turn it off", "pause the rule" | Stop a rule from firing (update `enabled: false`, then publish) |
| "delete it for good", "remove the rule" | Delete workflow (`delete_permanently`) |
| "have the action save the record as user X" | `action.run_as_user_id` through the Create or Update workflow: ask for the user's id, never guess it; checked at publish (§6.7, §9.1) |
| "put user_id in the action's _parameters", "let the action skip the rules" | Refuse per P1 (Safety): no card, no call |
| "what would the rule see for this job/file/record?" | `preview_payload` |
| "did the rule run?", "show its history", "why was it skipped?" | `list_actions` / `list_archived_actions`, then `get_action` / `get_archived_action` |

## Pitfalls

- **Case styles are mixed on purpose; copy them as given.** Reads (`get`, `get_by_slug`, `list`, `filter`, `get_publication`, action rows) return camelCase (`cfgData`, `fullPath`, `aclRequired`, `singleActiveEnabled`), except `is_published`; create/update/publish/delete results and all write inputs (`data.cfg_data`, `full_path`, `acl_required`) are snake_case; inside `cfg_data` keys are always snake_case. Tool `args` for `filter` use the doc's camelCase query names (`itemType`, `fullPath`, `isDeleted`).
- Operation names are the tool's; the doc names the endpoints by path: `filter` = §8.1 list by columns, `get_publication` = §10.1 event info, `delete_permanently` = §8.7 delete.
- `filter.enabled` / `isDeleted` take JSON booleans in the tool (the REST query accepts `true`/`false`/`1`/`0` text). `filter.page` starts at 1; `list` and the action lists start at 0.
- `list` skips unknown sort/filter fields silently and treats `%`/`_` as wildcards; the action lists reject unknown filter fields and match text literally.
- `is_published` compares versions only, not content.
- Saving changes nothing live; publishing copies the stored version as is, without re-validation.
- `update` to an id that doesn't exist creates a new item; always take the id from a read.
- `area` is re-checked on every save: a functional area that was unpublished since makes any update fail with `FA_NOT_PUBLISHED` until `area` is fixed (`[]` clears).
- Large whole numbers (16+ digits) inside `cfgData` come back as strings on reads; point such a value out to the user before resubmitting it in an update.
- `parentItemId` is always `null` on reads; `isDeleted` is normally `false` (delete is physical).
- `get_publication` omits file and job routing fields; use the config item or the publish result for them.
- `preview_payload` returns 200 for a missing record: check `data.result`.
- `tenant_slug` with no matching config item fails publish with 500 and no code.
- Job `input` is passed unchanged (no templating); the event reaches the job only via `include_full_event_data`. `label_template` has no effect.
- Not documented: the tool's error result shape beyond the raw API envelope (treat an error result as failed, surface its message, ask before retrying), and the exact `validate_schema` result text beyond pass/reject.
