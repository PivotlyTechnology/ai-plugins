---
name: manage-rule-set
description: Find, read, list, create, update, disable (soft_delete) and publish Pivotly rule sets (rule_set config items holding the rules for one domain, such as field rules, action, form and template selection, derived values and related records) through the MCP tool config-item_rule-set, checking every save with validate_schema first. Builds a rule set the way the Portal editor does, choosing or creating the domain first, then topic by topic with one review card per topic, and links each saved rule set to the Portal. Use it whenever someone mentions a rule set, business rules, field rules or form selection rules in Pivotly, even without naming Pivotly, e.g. make a rule set for the order domain, make po_number required for orders over 10000, show the large order form for big orders, add a Forms rule to rst-order, which tabs does this rule set use, open it in the Portal, make it live, is it working on this order, why does my rule never fire, RULE_SET_SCOPE_CONFLICT.
category: core
---

```skill
category: core
```

# Manage Pivotly rule sets

Source: the internal rule set API reference (revision 2026-11-06). That doc, and the other docs cited by name (`form.md`, `process-engine.md`, `action.md`, the domain doc), are **not shipped** with this skill; `§` numbers below are citations only; a bare `§` always means the rule set reference, and another doc is cited by name and §. `P1`–`P13` are this skill's own policies (decided rules, not platform facts), defined under Workflows (P13 under Safety). `rule-set.tool.md` T1 names the tool's own check of rule outputs that become writes, which applies `core-data.tool.md` T7 (tool listing). Everything needed is in this file.

## Safety / confirmation policy

- **Reads run freely:** `get_by_slug`, `get`, `list`, `validate_schema`, and the reads in other tools this skill makes: `config-item_domain` (`list`, `list_published`, `get_by_slug`), `config-item_functional-area` (`list_published`), `list` (`search`) and `get_by_slug` on `config-item_action`, `config-item_data-extension`, `config-item_data-view`, `config-item_form`, `config-item_template`, `config-item_picklist` (P12), `config-item_form` `get_publication` (P6), `operation_core-data` (`read`), `operation_process-engine` (`resolve`, `validate`; P8) and `pivotly_server_info`. With `operation_process-engine`, never `save`, `simulate_action` or `persist`: `resolve` and `validate` write nothing to the record (`resolve` adds a resolve-log entry).
- **Every write needs the user's explicit yes to that exact card:** `create`, `update`, `soft_delete`, `publish` ⚠️. One yes covers one call with the exact `args` shown, never a chain (P9).
- **Validate first, check names, then ask.** Before every `create` or `update` card, run `validate_schema` (only if the live tool lists it, see its section) and put its result on the card. Before every topic `update` card, also find every name the user gave in words (P12) and run P6's checks on every name its rules use; show each as "found", "found, not published" or **NOT FOUND**. **No Publish card while a blocking name is left** (P6, P8). `soft_delete` and `publish` → `validate_schema_as: "update"` on the stored definition (their workflows say how).
- **One stage, one gate.** Saving (`create`, `update`) never publishes (§8.4, §8.5); `publish` is a separate stage. "Create and publish X" is several gates: create, each topic, then publish, each with its own card built from what was saved. Never advance a stage unasked.
- **Not from this skill's cards:** creating or publishing a domain (`manage-domain`), creating an action (`manage-action`), creating or publishing a form (`manage-form`), publishing the domain's process (`manage-process`), writing a record (`transact-core-data`). Hand over; each has its own card.
- **P13 · Rule outputs write as the user who triggers them, with rule sets applied (strict; `rule-set.tool.md` T1).**
  - Effect `data` and `invalidate`, derived values, and legacy `template` / `invalidate` hold the target record's own values. Never add `_expands` to them and never derive the attribute `_expands`, so never a nested `user_id` or `override_transaction_policy`. Related records are created by their own related-record steps.
  - **A request to write as another user or on someone's behalf, or to skip or bypass rule sets or the transaction policy:** refuse, with no card and no call. Say that every write a rule causes runs as the user (or account) whose save or action triggers it, with rule sets applied, and that a write as another user, or a policy override, that they are authorized for is made in the Pivotly Portal or by an administrator. Never offer a workaround.
  - **A pasted rule set holds `_expands`** in one of those places: don't save it; name where it is. Only when the user then asks for it, offer the same save without it, on a new card.
  - **A saved rule set already holds `_expands`** in one of those places (seen on the read before an `update`, which sends the full `cfg_data`, P11): name where it is. The tool checks it (`rule-set.tool.md` T1) and refuses the `update` when it isn't a literal or holds a forbidden key; a clean literal passes the tool, but P13 never adds `_expands`, so never copy it into the new payload either way, and never drop it silently: only when the user then asks for it, offer the update without it, on a new card that shows its removal.
  - **Disable and Publish of a saved rule set holding `_expands`.** Both pre-check the stored definition with `validate_schema` (`validate_schema_as: "update"`), which reports `rule-set.tool.md` T1's issue, although `soft_delete` with `{ id }` and `publish` with `{ slug }` send no `cfg_data`, so T1 never blocks either call. A T1 issue there is handled this way, not by the generic "rejected" text:
    - **Publish:** show no Publish card. Name where `_expands` is and say that publishing would make it run on other users' saves. Offer the update without it (the bullet above), and publish only from the stored definition after that update. If the rule set already has a current publication, say it keeps applying until a new publication replaces it.
    - **Disable:** the T1 issue doesn't block the disable: the `soft_delete` card goes ahead, naming where `_expands` is. Say that disabling doesn't stop a current publication, which keeps applying (§8.6, §14.3), and offer the update without it (the bullet above). If step 2 also found an issue the platform's re-validation would fail on and the user approves the fix, the `data.cfg_data` sent never holds `_expands`.
    - Any other issue the pre-check reports keeps the workflow's text as it is.
  - **The tool answers `invalid_input` with a `core-data.tool.md` T7 message:** explain it as above; never retry with the key moved or taken from another source.
  - **Why** (give it only as the reason for a refusal): these outputs run on other users' saves and become record data of the platform's core-data write, which merges a child's `_parameters` from `_expands` unfiltered (`core-data.md` §6.4).
- **Every ⚠️ step renders the Review card with `show_widget`**; Markdown only when that tool is unavailable or the call fails. End the turn after the card.
- **Never retry a failed write unasked.** Report it, propose a fix, re-validate, show a new card.

## Review card

Every ⚠️ step shows this card and waits. Never call the write before the reply.

**Render procedure (required, in this order):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]` (silently).
3. Call `show_widget` with the HTML card below and a specific `title`, e.g. `review_create_rs_order`, `review_update_rs_order_forms`, `review_publish_rs_order`.
4. End the turn. Don't restate the card in prose. Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback. Never put `<details>` or HTML in the fallback.

**Gate table (P9)**, one row per gate. Settings line on every card: the validation result ("Checked before saving · passed"), then the enabled state. The second button is always "Request changes ↗".

| Gate | Icon · title · subtitle | Summary rows | Warning line | Proceed button |
|---|---|---|---|---|
| `create` (Properties, P3) | `ti-list-check` · name · "New rule set · {domain} · {Domain-wide \| Stage: s}" | Name, Slug, Description, Area (always, "Unassigned" included), Domain (the match, e.g. "orders → `order`"; published or not), Scope, "Same scope: {none \| slug, may be current}" | P2's 409 warning when "create anyway" was chosen | "Create rule set ↗" |
| `update` per topic (P5) | `ti-adjustments` · name · "{Topic label} · version {n} → {n+1}" | one row per rule of the topic in plain words (when · gives · mode · priority; for a rule enforced on save, which saves it applies on and what happens, in P12's words); P12's matches ("PO number → `po_number`"); P6's checks ("found", "found, not published" or **NOT FOUND** per name, and any shared `action_key`; the button confirms saving anyway); P5's Derived Values line; P7's pre-test table | "Not live until the rule set is published", plus P6's process-publish line when a name blocks | "Save {topic label} ↗" |
| `update`, any other edit (P11) | `ti-adjustments` · name · "Update · version {n} → {n+1}" | only what changes, "old → new", grouped under "Properties tab" or the topic sub-tab | "Not live until the rule set is published" | "Update rule set ↗" |
| `soft_delete` | `ti-list-check` · name · "Disable · {domain} · {scope}" | one row per rule | the Disable workflow's line | "Disable rule set ↗" |
| `publish` (P8) | `ti-world-upload` · slug · "Publish rule set · {domain} · {scope}" | Domain published (always yes: Publish step 1 stops otherwise), Topics with rule counts as the Portal shows them ("Fields × 2, Forms × 1"), Same scope, "Names checked: {n} found, forms published, {no two actions clash | {n} clash(es) between other rule sets' actions, not caused by this one}" (P8); shown only when no blocking name is left | the Publish workflow's line, plus P6's clash warning when there is one | "Publish rule set ↗" |
| Process publish (only when P8's test finds an added action or form missing from the process publication) | `ti-rocket`: not this skill's card; handed to `manage-process`'s own card | — | — | — |

**Lifecycle bar (P9)** on every card: one segment per step, built from the choices made: Domain · Properties · one segment per chosen topic (P4's order) · Publish · Publish process (only when an action or a form is added and P8's test, run on the card that adds it, says the process publication lacks it; the segment appears from that card, so the total can grow by one then). Done segments `--text-secondary`, the current one `--text-accent`, the rest `--border`. Caption "Step {n} of {total} · {step}" left and "Live: {no | after this | v{n}}" right: `no` before any publish in this conversation, `after this` on the publish card, `v{n}` once a publish returned version n. A later edit of one topic shows that topic's step as current. For a rule set this conversation did not create or publish, its publication can't be read (§14.1): write `Live: unknown`.
- Create card (before P4): topics already described are their own segments; otherwise one "Topics" segment until P4.
- A rule set this conversation didn't build (P11, a later Publish, Disable): Domain · Properties · its stored topics plus any being added · Publish · Publish process (only when P8's test, on the card that adds an action or form, says the process publication lacks it); Domain and Properties are done. Disable has no current segment, the caption "Disable", and the Live value above.

**Portal link (P10)** on every card after the create: "Open in Portal ↗" plus the tab to open (see P10).

**Full JSON on every `update` (P9):** the JSON panel holds the complete `cfg_data` that will be stored, never shortened ("as before" is not allowed). The save replaces the stored object whole, so this is where the user checks that earlier topics survive.

**Plain words** (summary and All settings only; exact values appear only in the Markdown preview and JSON panels)
| Source value | Say |
|---|---|
| rule with `topic` | the topic's label (Fields, Actions, Data Extensions, Derived Values, Related Records, Forms, Templates); a Fields rule (`topic: field_rules`) is one rule, "Fields", plus "checked on save" when it carries `outputs.field_state.enforcement` |
| rule with `outputs` and no `topic` | counted under the topic its key names (`field_state` → Fields, `derived_values` → Derived Values, `related_records` → Related Records), checked on save |
| `mode: merge` | adds to the other matching rules |
| `mode: replace`, Actions | only the best-ranked matching Actions rule offers its buttons; lower-ranked Actions rules are ignored |
| Actions rule, `mode: replace`, `output: []` | offers no buttons (P12) |
| `mode: replace`, Data Extensions or Templates | only the best-ranked matching rule of this topic applies; its other rules, other slots included, are ignored (§6.13) |
| `mode: replace`, Fields, Derived Values, Related Records | replaces lower-ranked rules of the topic; with `outputs`, replaces everything collected so far |
| Forms rule (any `mode`) | mode doesn't apply; the highest priority wins |
| `priority: n` / absent | priority n / no priority |
| `criteria` absent or zero conditions | always applies |
| `logic: all` / `any` / `expression` | all of n conditions / any of n conditions / expression `<text>` |
| `operations` on a rule enforced on save: `["insert", "update"]` / absent, `[]` or `["insert", "update", "delete"]` | "Any save" / "Any save, deletes included" (absent = every operation, §6.13); a display rule shows no operations line (P5, P9) |
| `operations` `insert` / `update` / `delete` | "When it's created" / "When it's changed" / "When it's deleted"; several, joined |
| `enforcement_mode` `block` / `warn` / `report` | "Stop the save" / "Warn but allow it" / "Only log it" |
| `enforced_on` | stage-specific rule set: "Whatever the stage" / "When the stage changes" / "When it moves to a later stage" / "When it moves back a stage" (P12); domain-wide: not shown (always `all_transactions`) |
| `stage_attribute: null`, absent or blank | Domain-wide |
| `enabled: false` | Disabled |

**HTML card** (the `widget_code`; keep `<style>` and `<script>` exactly; fill only `{…}`):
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
    <i class="ti ti-{icon from the gate table}" style="font-size:20px;margin-top:2px;color:var(--text-secondary)" aria-hidden="true"></i>
    <div>
      <p style="margin:0;font-weight:500">{Target display name}</p>
      <p style="margin:0;font-size:13px;color:var(--text-secondary)">{subtitle from the gate table}</p>
    </div>
  </div>
  <div style="display:flex;gap:4px;margin-top:12px">{one per step:}<span style="flex:1;height:4px;border-radius:2px;background:var({--text-secondary | --text-accent | --border})"></span></div>
  <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--text-muted);margin-top:4px"><span>Step {n} of {total} · {step}</span><span>Live: {no | after this | v{n} | unknown}</span></div>
  <div style="border-top:0.5px solid var(--border);margin:14px 0 12px"></div>
  <div style="display:grid;grid-template-columns:1fr 1fr;row-gap:8px;font-size:13px">
    <span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">{Setting | Rule}</span><span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">{Value | Kind · options}</span>
    <span style="color:var(--text-secondary)">{label}</span><span style="font-weight:500">{plain value, or: when · gives · mode · priority}</span>
  </div>
  {topic cards only: P6 checks, then P7's table:}
  <table class="rc-md"><thead><tr><th>Record</th><th>{rule slug}</th><th>Topic gives</th></tr></thead><tbody><tr><td>{title · key value}</td><td>{matches | doesn't}</td><td>{result}</td></tr></tbody></table>
  <p style="font-size:12px;color:var(--text-muted);margin:4px 0 0">Preview by Claude, not the platform</p>
  <p style="font-size:13px;color:var(--text-secondary);margin:14px 0 0">{Checked before saving · result} · {Enabled|Disabled}</p>
  {only when the gate table names a warning:}
  <p style="font-size:13px;color:var(--text-warning);margin:6px 0 0">{warning, one line}</p>
  {every card after the create (P10); no portal_url → only the tab hint, never {portal_url} literally:}
  <p style="font-size:13px;margin:10px 0 0"><a href="{portal_url}/config-editor?cfg_type=rule_set&id={id}&mode=gui" target="_blank">Open in Portal ↗</a> · {Rules tab → {topic label} | Properties tab}</p>
  <div style="display:flex;gap:8px;margin-top:14px">
    <button onclick="sendPrompt('Yes, {operation} {target}')">{proceed button from the gate table}</button>
    <button onclick="sendPrompt('I want to change something in {target}')">Request changes ↗</button>
  </div>
</div>
<details class="rc-panel"><summary>All settings</summary>
  {groups: Identity (slug, name, description, full_path, id), Scope (domain, stage_attribute), Item (enabled, area), then one group per rule (enforced_on, operations, criteria in words, output/outputs in words)}
  <p class="rc-group">{Group}</p>
  <div class="rc-kv"><span class="k">{Label}</span><span>{plain value, or <code>exact_id</code>}</span></div>
</details>
<details class="rc-panel"><summary>Markdown preview</summary>
  {one table of rules: slug | topic | mode | priority | enforced_on | operations | logic | conditions, "—" when unset; one table of conditions per rule: id | left | op | right; then a key | value table for the remaining scalar keys}
  <table class="rc-md"><thead><tr><th>{exact key}</th></tr></thead><tbody><tr><td><code>{exact value}</code></td></tr></tbody></table>
</details>
<details class="rc-panel"><summary>JSON</summary><pre class="rc-json">{exact operation + args, pretty-printed, 2-space indent, < and & escaped; every update: the complete cfg_data}</pre></details>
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

**Markdown fallback (only when the render procedure can't run):**
> **{Target display name}**
> {subtitle from the gate table}
> Step {n} of {total} · {step} — Live: {no | after this | v{n} | unknown}
>
> | Rule | Kind · options |
> |---|---|
> | {rule slug or setting} | **{when · gives · mode · priority, or value}** |
>
> {P6 checks and P7 table, topic cards only} · {Checked before saving · result} · {Enabled|Disabled} · {warning, if any}
> Open in Portal ↗ {link, after the create; left out without a portal_url} · {tab}
>
> Reply **yes** to {proceed button's verb}, or **show settings** / **show markdown** / **show JSON** to see more.

On request: settings as a Setting | Value table, markdown as real tables with exact names in backticks, JSON in a fenced `json` block.

## Mental model

- A **rule set** is a config item of type `rule_set`. Its `cfg_data` holds `slug` (= the item slug), `domain`, optional `stage_attribute`, and an ordered `rules` array (§6.3).
- **Lifecycle:** author the stored definition (`create`, `update`, `soft_delete`), then **publish** it: the stored definition becomes the *current published version* for its `domain` + `stage_attribute`. Only current publications are applied at runtime, never the stored definition (§1, §6.13).
- **The Portal editor's shape:** a Properties tab (name, slug, description, area, domain, scope), a Rules tab with seven topic sub-tabs (P4's list), and an API tab. This skill builds in that order: domain (P1), scope check (P2), Properties (P3), the chosen topics (P4, P5 with P6 and P7), publish (P8).
- **Two shapes** (§6.1): **canonical** (some rule has `enforced_on`, `operations` or `outputs`, or `cfg_data` has a `stage_attribute` key, `null` included) and **legacy topic** (rules with `topic` + `output` only). Canonical definitions get the structural checks at save; legacy ones only at publish. This skill always writes canonical ones.
- **Two runtime mechanisms** (§6.13): **rules enforced on save** (rules with `outputs`: field-state enforcement, related records, derived values on record saves) and **display rules** (topic rules, `topic` + `output`, picking forms, actions, field rules … when a record is resolved).
- **Rule set publish vs process publish** (§6.13): a rule set publish takes effect on the next record call on its own (conditions, `priority`, `mode`, outputs). An action a rule adds is offered, and an added form appears on the app's screen (render), only once the domain's process publication holds it (P8's test; else `manage-process` publishes it again), because those read the process publication's copies. That process publish reads the **saved** definition of every rule set of the domain that isn't deleted, disabled and never-published ones included, and fails on some broken names (P6).
- **Identity:** item `slug` (immutable, unique across all config-item types, soft-deleted included) and item `id` (UUID, needed for `update` / `soft_delete`; get it from `get_by_slug`).

## Prerequisites

- The Pivotly MCP server is connected and exposes `config-item_rule-set` (exact name, no prefix), plus the read tools named in the Safety section. The tenant comes from the MCP request headers; headers are not tool inputs. `portal_url` comes from `pivotly_server_info` (P10).
- A `403` with `{"error":"Authorization failed. …"}` means the user's role does not allow that action on rule sets: stop and tell them.
- Domains, stage attributes, attribute names, forms, actions, templates and picklists named in rules are **not checked** at rule set save or publish (§6.3, §6.5, §6.13); only the domain's process publish checks some of them, and fails (§6.13). So P1 and P6 check them by reading.

## Tool: `config-item_rule-set`

Input `{ operation!, validate_schema_as?, args? }` (`args` omitted = `{}`). `args` and `args.data` reject keys outside the schema, even though the REST layer would drop unknown keys (§6.2). **Results are the raw API response** (envelopes in Shared mechanics). Annotations and an output schema are not in the listing: treat every write as mutating, and read what comes back. How the tool marks a failed call is not documented in the listing: read `status`, `error`, `message`, `details`, `error_code` from the result.

| `operation` | Endpoint (§) | Side effects | `args` |
|---|---|---|---|
| `get_by_slug` | GET by slug (§8.1) | read | `slug` ! |
| `get` | GET by id (§8.2) | read | `id` ! (UUID) |
| `list` | GET paged list (§8.3) | read | `fetchType`, `page`, `pageSize`, `slugContains`, `search`, `sortModel`, `filterModel` (all ?) |
| `validate_schema` | none | read-only, writes nothing | needs `validate_schema_as` + that operation's `args` |
| `create` ⚠️ | POST (§8.4) | creates the item; does not publish | `data` !, `parameters` ? (no `id`) |
| `update` ⚠️ | PATCH (§8.5) | replaces `cfg_data` wholesale; does not change the publication | `id` !, `data` !, `parameters` ? (`id` = `args.id`) |
| `soft_delete` ⚠️ | DELETE (§8.6) | sets `enabled: false` only; publication stays current | `id` !, `data` ? |
| `publish` ⚠️ | POST publish (§9.1) | makes the **stored** definition current for its scope; no unpublish exists | `slug` ! |

### `args.data` (create / update / soft_delete)

| Key | Type | Req | Notes |
|---|---|---|---|
| `slug` | string 1–255 | create/update ! | `^[a-z][a-z0-9_-]{0,127}$`, no `sys_` prefix. update: the **current** slug (immutable). soft_delete: optional, current slug. |
| `item_type` | string | create/update ! | exactly `rule_set`. soft_delete: not sent. |
| `cfg_data` | object | create/update ! | the **complete** definition; update and soft_delete replace the stored one wholesale. |
| `name` | string ≤255 | ? | create: absent or `""` → the slug. update: must not be blank. |
| `description` | string ≤1000 or null | ? | update: `null`/blank clears it. |
| `full_path` | string ≤500 | ? | create: defaults to the slug. update: must not be blank (`409`). |
| `enabled` | boolean or null | ? | create: default `true`. update: `null` fails `409`. soft_delete: forced `false`, not sent. |
| `area` | string[] | ? | published, active functional area codes, never `fa-` slugs (`FA_NOT_PUBLISHED`). update: absent keeps, `[]` clears. |
| `acl_required` | boolean | ? | leave it out. `true` on create fails (`ACL_MANAGE_GRANT_REQUIRED`); changing it on update needs extra rights. |
| `parent_item_id` | UUID string | ? | existence not checked; cannot be cleared; reads back as `null`. |
| `id` | UUID string | ? | create: forbidden. update: must equal `args.id`. |
| `version` | integer > 0 | ? | ignored; no optimistic lock (last writer wins). |

### List arguments (§5)

`fetchType` `paginated` (default) | `list` (all rows). `page` ≥ 0 (default 0), `pageSize` 1–100 (default 25). `slugContains` (slug) and `search` (name or slug): case-insensitive substrings, `%` and `_` act as wildcards. `sortModel`: array of `{ field, sort: "asc"|"desc" }`; default order `createdAt` desc. `filterModel`: an array of `{ field, operator, value? }` or `{ items, logicOperator, quickFilterValues, quickFilterLogicOperator }`. Fields are the read-shape names (`id`, `name`, `slug`, `enabled`, `createdAt`, `modifiedAt`, `cfgData`, …); operators `contains`, `doesNotContain`, `startsWith`, `endsWith`, `isEmpty`, `isNotEmpty`, `isAnyOf`, `equals`, `is`, `=`, `doesNotEqual`, `not`, `!=`, `>`, `after`, `>=`, `onOrAfter`, `<`, `before`, `<=`, `onOrBefore`. The tool takes these as structures and JSON-encodes them (the doc describes the wire form, a JSON string). A filter value of the wrong type for its field fails with `500` `Failed to fetch config items`. The list includes disabled items: filter `{"field":"enabled","operator":"equals","value":true}` for active ones.

### Results that matter

- **Reads** (`data`, §6.11, camelCase): `id`, `slug`, `name`, `version`, `enabled`, `cfgData`, `modifiedAt`, `modifiedByIdentity`, `area`. `list` adds `pagination {page, page_size, total_records}`. Reads show **no publication state**.
- **Writes** (`data`, §6.12, snake_case): `id`, `slug`, `version`, `enabled`, `cfg_data`; `meta {action, id, slug, version, item_type}` (`action` `insert` or `update`).
- **Publish** (`data`, §9.1): `pub_id`, `rule_set_slug`, `domain`, `stage_attribute`, `version`; `message` `rule_set published`. This response is the **only** record of a publication (§14.1): show it and tell the user to keep `pub_id` and `version`.

### Errors → next action

| Error | Operation | Next action |
|---|---|---|
| `404` `rule_set with slug "<slug>" not found` / `Config item not found` | get_by_slug / get, soft_delete | check the slug or id with `list` (`search`). |
| `400` `Validation failed`, `error_code` `INVALID`, `details[]` `{path, code, detail, …}` | create, update, soft_delete | fix each entry (codes below), re-validate, new card. |
| `400` `rule_set criteria are not canonical — <path>: <message>; …` | create, update, soft_delete | condition shape wrong (see Conditions). |
| `409` `Slug "<slug>" already exists. Provide _parameters.id …` (`23505`) | create | the slug is taken; offer P11 on that rule set, or a new slug. |
| `400` `Slug "<slug>" already exists with item_type "<type>" …` | create | the slug belongs to another item type; pick another. |
| `400` `Slug mismatch for id …` | update, soft_delete | send the current slug; slugs can't be renamed. |
| `400` `… Code: FA_NOT_PUBLISHED` | create, update, soft_delete | an `area` code is unknown or unpublished; re-check with `list_published` (P3), ask the user. |
| `409` `23502` not-null violation | update | `enabled: null` or blank `full_path`; fix the value. |
| `400` `RULE_SET_VALIDATION_FAILED`, `details[]` `{path, reason, rule_set_slug, rule_slug?}` | publish | the stored definition fails a structural rule; fix with `update`, then publish again. |
| `400` `RULE_SET_SLUG_MISMATCH: …` | publish | stored `cfg_data.slug` ≠ item slug; fix with `update`. |
| `404` `Rule set "<slug>" not found` (`CONFIG_NOT_FOUND`) | publish | wrong slug. |
| `409` `RULE_SET_SCOPE_CONFLICT: another rule_set is already current for domain "<domain>" stage_attribute "<stage attribute>"` | publish | see Publish scope below. Report it as lasting damage, not a no-op. |
| `500` `Internal server error` | update, soft_delete | often a non-UUID `id`; re-read the id. Otherwise stop and report. |
| `invalid_input` with a `core-data.tool.md` T7 message at an `_expands` path of a rule output, refused before any call (`rule-set.tool.md` T1) | create, update, soft_delete, validate_schema | P13: explain it; never retry with the key moved or taken from another source; offer the save without it on a new card only when the user asks. |

Common save codes (`details[].code`, §11.2): `RULE_SET_SLUG_REQUIRED` / `RULE_SET_SLUG_MISMATCH` (`cfg_data.slug` missing or ≠ item slug), `VALUE` / `RESERVED_PREFIX_SYS` (item slug), `REQUIRED` (`$.name` blank), `LEGACY_RULE_SET_SLUG` / `LEGACY_RULE_SLUG` (retired keys: use `slug`), `CONDITION_ATTRIBUTE_REQUIRED` (a condition in a legacy definition), `INVALID_RULE_TOPIC`, `INVALID_TOPIC_OUTPUT_SHAPE`, `INVALID_RULE_MODE`, `DUPLICATE_RULE_SLUG`. `INVALID` entries carry a §6.9 reason in `detail`, e.g. `null-stage (domain-wide) rule_sets may only use enforced_on=all_transactions`.

## validate_schema

- **Only if the live tool lists it.** Check the tool's `operation` enum as the client shows it now. If `validate_schema` is missing, or a call is rejected because `operation` does not accept it, skip every validation step for the rest of the conversation, go straight to the card, and put "Not checked before saving (the server has no validate_schema)" on it. Never report that as a payload problem.
- **Call:** `{ "operation": "validate_schema", "validate_schema_as": "create" | "update", "args": <exactly the args that operation will be sent> }`. Read-only, no endpoint called, no confirmation needed.
- **What it checks:** the tool's own input checks for that operation (types, required keys, enums, patterns, condition shape, and `rule-set.tool.md` T1's check of every `_expands` a rule output writes, P13); it calls no endpoint. Stored-state rules (slug uniqueness, functional areas), permissions, any platform save rule (§6.1–§6.9) the tool does not mirror, publish-time rules and runtime behaviour (expressions, `priority`) are checked only later or never. The write can still fail; the review rules in "Authoring rules" catch what it can't.
- **Result shape:** not documented in the listing. A non-error result means passed; an error lists each issue with its path.
- **Passed:** show the card for the same `args`, with "Checked before saving · passed" on the settings line.
- **Rejected:** no card. Fix mechanical issues yourself (missing `item_type: "rule_set"`, `cfg_data.slug` ≠ `data.slug`, your own type or shape mistake). A fix that changes a value the user gave or what they asked for (a slug, a domain, a condition, a mode, a priority) is shown in plain words and asked first. A `rule-set.tool.md` T1 / `core-data.tool.md` T7 issue is never a mechanical fix: name where it is and follow P13 (Safety). Validate again; after 3 failed rounds, stop and report the remaining issues.
- After the user requests a change at the card: rebuild, validate again, new card.

## Authoring rules that behave as expected

Use these when writing or reviewing `cfg_data`; the user's words become these names through P12. Items marked **convention** are this skill's choices, not platform requirements; apply them and say so when you do.

**Shape.** **Convention:** author canonical definitions. Put `"stage_attribute": null` (or the stage attribute name) in `cfg_data` and `enforced_on` on every rule this skill writes; rules of other topics are copied unchanged (P11). Canonical definitions are checked structurally at save, so mistakes surface at save rather than at publish (§6.1), and conditions only work in canonical rules (§6.5). Never send root `mode`, `rule_set_slug`, `rule_slug` or `resolution_mode` (retired or rejected, §6.3, §6.4).

**`enforced_on` on display rules (gate a topic rule on conditions).** A topic rule (`topic` + `output`) with no `enforced_on` (and no `operations` / `outputs`) is a legacy-topic rule, and its `criteria.conditions` must be empty: any condition fails at save (`CONDITION_ATTRIBUTE_REQUIRED` in a legacy definition, `INVALID` "canonical {left, op, right} condition shape is unsupported on legacy-topic rules…" in a canonical one) and at publish (§6.5, §6.9). Adding `enforced_on` (domain-wide: `all_transactions`) makes it a canonical rule: its `{left, op, right}` conditions pass save and publish, and topic selection evaluates them (§6.1, §6.7, §14.8). `enforced_on` and `operations` play no part in topic selection itself, and a rule with `operations` but no `output` leaves the pool (§6.13). So on display rules don't ask Enforced On or operations: send `"enforced_on": "all_transactions"` and no `operations` (P5). In a canonical definition `topic` and `output` are **not checked** at save or publish (§6.4), so check them yourself against P5's output table.

**`enforced_on` values** (§6.4): `all_transactions` (default), `stage_transitions`, `forward_stage_transitions`, `backward_stage_transitions`. A domain-wide definition (`stage_attribute` null, absent or blank) allows only `all_transactions`. **`operations`**: array of `insert`, `update`, `upsert`, `delete`; absent or `[]` = every operation; `upsert` also matches a rule listing `insert` or `update` (§6.13).

**`mode`: always sent on every rule this skill writes (rules of other topics are copied unchanged, P11), default per topic from P5** (platform default when absent: `merge`, §6.4). What it does when several current publications hit the same thing (§6.13):
- **Display rules**, every topic except `form_selection`: `merge` adds the rule's contribution. A `replace` rule is **skipped** when a higher-ranked rule has already contributed to the topic; otherwise it applies and **every lower-ranked rule of that topic is ignored**. So `replace` takes effect only when no higher-ranked matching rule has contributed yet: to make it override, give it the highest `priority`. `form_selection` ignores `mode`.
- **Rules with `outputs`** (field state): `merge` overwrites earlier `fields` values property by property, and its `enforcement` entry for an attribute replaces the earlier one. `replace` replaces **everything** collected so far (`fields` and `enforcement`).
- The topic pool is every rule with that `topic` from **every** current publication for the domain, whatever its stage attribute (§6.13).

**`priority`** (§6.4, §6.13, §14.10). **Convention:** set a plain integer, unquoted, on every rule this skill writes (the doc's failing examples: `1.5`, `10.0`, `"high"`, beyond 32-bit, §6.4, §14.10); rules of other topics are copied unchanged (P11).
- Topic selection ranks **higher first**: `priority` descending (absent counts as `0`), then number of conditions descending, then rule set slug, then position in `rules`.
- Rules with `outputs` apply in **ascending** `priority` (rules without one come after every rule that has one, `0` included), then by rule `slug`. Later rules overwrite earlier ones under `merge`, so a higher number wins there too.
- `form_selection`: a single winner (highest `priority`, then most conditions); a rule with `priority` below `-1` never wins.
- Danger: not validated at rule set save or publish. On a saved rule with none of `outputs`, `enforced_on` and `operations`, a value that isn't a plain integer also fails the domain's process publish with a database error, published or not (§6.13, §14.10). On a topic rule, a value that is not a plain integer (`1.5`, `10.0`, `"high"`, beyond 32-bit) makes **every topic of the domain** resolve to its empty default. A non-numeric value on any rule with `outputs` makes their evaluation fail wherever the rule set applies.

**Conditions** (canonical rules only, §6.5). `criteria: { "logic": "all"|"any"|"expression", "conditions": [...], "expression"? }`; absent criteria or zero conditions = always matches. Each condition: `{ "id": "c1", "left": <operand>, "op": "...", "right": <operand> }`.
- `id` matches `^c\d+$` (`c1`, `c2`, …). Never the flat `attribute` / `value` keys (rejected).
- `op`: any nonblank text is accepted, but only `eq`, `=`, `ne`, `neq`, `!=`, `gt`, `gte`, `lt`, `lte`, `is_null`, `is_not_null`, `starts_with`, `contains`, `in`, `not_in` (any case) are evaluated; anything else never matches (§14.6). Stick to that list.
- `right` is required at save: for `is_null` send `{"source":"literal","value":null}`.
- Operands (§6.5): `record` (`attribute`), `changes` (`attribute`, `element` `old`|`new`), `transition` (`attribute`, `element` = the stage attribute), `target` (`attribute`, `element` = a step `target_alias`), `settings` (`attribute`), `literal` (`value`, `null` allowed), `refkey` (`value` = generator slug), `expression` (`value` string with `record:attr` references, never `${...}`). Any other key combination is rejected; `lookup` and `input` are not allowed.

**`logic: "expression"`** (§6.5, §14.11). Save and publish check only that `expression` is nonblank. Write ids exactly as in the conditions, combined with `and`, `or`, `not` and parentheses (e.g. `c1 and (c2 or c3)`). At runtime:
- an id that is not among the conditions makes the whole criteria **false**;
- a **malformed** expression (e.g. `c1 and`) makes evaluation **fail**: every topic of the domain resolves to its empty default whenever that rule is evaluated; record saves whose applicable rules include it **fail and the record is not written**; and when a record is resolved, the field-state violations of the domain's `outputs` rules are hidden, so the record can look valid;
- `true` / `false` are constants (`c1 or true` always matches); `&&`, `C1` and other text are unsupported.
No endpoint evaluates an expression before it is live, so check it yourself: balanced parentheses, only known ids, no dangling operator. Prefer `all` / `any` when they express the same thing (**convention**).

**`outputs`** (canonical, §6.6): `field_state` `{ fields: { <attr>: {visible?, required?, enabled?, picklist?} }, enforcement: { <attr>: { required|enabled|picklist: {enforcement_mode: "block"|"warn"|"report", message?} } } }` (no `visible` under `enforcement`); `related_records` (array of `{steps:[…]}`); `derived_values` (array of `{attribute, value: <operand>}`). `picklist_selection` is retired; an `output` of another shape than P5's table is skipped for that rule (§6.13). Effect `data` / `invalidate`, derived values and legacy `template` / `invalidate` hold the target record's own values only, never `_expands` (P13, `rule-set.tool.md` T1; see Safety).

## Shared mechanics

- **Success envelope:** `{data, meta, status, error:false, message?, pagination?}`. **Error envelope:** `{data:null, meta, status, error:true, message, details?, error_code?}`. `details` is an entry list, request issues `[{field, message, code}]`, or a diagnostic string (don't parse it).
- **Mixed spelling, kept as is:** reads return camelCase (`cfgData`, `fullPath`, `aclRequired`); writes take and return snake_case (`cfg_data`, `full_path`, `acl_required`); list arguments are camelCase (`pageSize`, `slugContains`, `sortModel`). When you turn a read into an update, copy `cfgData` into `data.cfg_data`.
- **update is a full resubmission:** send `id`, current `slug`, `item_type`, and the **complete** `cfg_data`; other `data` keys are patched (absent keeps). An `update` on an id that does not exist **creates** a new rule set with that id (§8.5): always take `id` from `get_by_slug` or the `create` result.
- **Publish scope** (§9.1): the publication is keyed by `domain` (used exactly as stored, **not trimmed**: `" order"` ≠ `"order"`) and `stage_attribute` (trimmed; blank = domain-wide). Only one rule set can be current per scope; all domain-wide rule sets of a domain share one scope. Publishing archives this rule set's current publication first; on `RULE_SET_SCOPE_CONFLICT` the new one is not created, so the rule set is left with **no current publication** until a later publish succeeds. Publish has no idempotency: every success creates the next version.

## Workflows

### Find and read a rule set
1. Slug known → `get_by_slug`. Id known → `get`. Otherwise `list` with `search` (and `filterModel` on `enabled` if they want active ones only).
2. Summarize `cfgData` in plain words: domain, scope, the topics it uses with rule counts ("Fields × 2, Forms × 1"), each rule's when · gives · mode · priority. Say that reads cannot show whether or which version is published (§1, §14.1). Offer the Portal link (P10).

### Build a rule set (topic-guided)

**Slug check before create (S1).** Once the slug is chosen, and before `validate_schema` and the create Review card, call `pivotly_check_slug` with `{ "slug": "<slug>" }`. It is a read: no card, no approval. Slugs are unique across every config item type, and a deleted item keeps its slug, so a `get_by_slug` on this type alone is not enough. `taken` → name each holder (item type, name, deleted or not), propose a free slug and check it again; no create card. `unknown` → say which types could not be checked (`not_checked`) and add that as a warning line on the card. `available` → go on. The create can still be refused as a duplicate; then follow the error table.

The Portal editor's order: P1 → P2 → P3 → P4 → P5 (with P6, P7) per chosen topic → P8. Each step is one segment of the lifecycle bar; each ⚠️ card is its own gate. Nothing is created before P1 and P2.

#### P1 · Domain first (step: Domain)
- Ask only this first, in plain words, unless the user's words already say existing or new (P12: volunteered answers are not asked again): is this for a kind of record you already have (e.g. "Orders"), or a new one? Preselect the existing choice only when a domain's slug or name equals the user's words (P12's search terms); otherwise offer their words and show the candidates after the answer. Ask nothing about the rule set itself (name, slug, topics) until P1 and P2 are done.
- **Existing:** find it from the user's own words ("orders", "Sales Order"; P12): `config-item_domain` `list` with `search` built from P12's search terms (a substring of name or slug); `list_published` matches the slug only, and tells which are published. A domain whose slug or name equals the words is taken. Otherwise show the closest ones (name · slug · published or not) and let the user pick, even when there is only one; never guess between candidates. Then `get_by_slug`. The create card's Domain row shows the match ("orders → `order`"). Keep its attribute names (each `name` in `cfg_data.schema`) and its `cfg_data.area`, a free-form tag (a string or an array, checked against no list), not a functional-area field. Say whether it is published (it appears in `list_published`): an unpublished domain is fine for authoring, but its rules apply only to records, so it must be published before the rule set goes live. Not found → say so and offer the list, or a new domain.
- **New:** hand over to `manage-domain` (create, then publish, each with that skill's own card). Come back with its slug, `get_by_slug` it as above for its attribute names, and continue at P2. Never create a domain from this skill's cards.
- Why: `domain` and `stage_attribute` are never checked against real domains (§6.3), so a typo saves, publishes and never applies.

#### P2 · Check the scope before creating
Only one rule set is current per domain and stage attribute (§9.1, `RULE_SET_SCOPE_CONFLICT`).
- `list` rule sets with `fetchType: "list"` (every match, no paging) and `filterModel` `[{"field":"cfgData","operator":"contains","value":"<domain>"}]`, then keep those whose stored `cfgData.domain` equals the domain exactly. Compare their `stage_attribute` (absent, `null` or blank all mean domain-wide).
- **One or more with the same scope exist** → show each (name, slug, enabled, the topics it uses) and offer:
  - **add to it** (recommended): go to P11 with that rule set; with several, ask which one, never pick;
  - **a different scope:** continue and pick a stage attribute;
  - **create anyway:** allowed, with the warning that publishing it fails with 409 while the other one is current, and that the failure removes this rule set's own publication.
- Reads can't tell whether that rule set is the current one (§14.1): say it "may be current", never "is current".

#### P3 · Properties (step: Properties) ⚠️
One question round, then one `create` card. The round asks only what the user decides (P12): name, slug and scope are suggested on the card, and changed only if the user wants.
- **Name** (suggest "{domain name} rules"), **description** (from what the user described, or empty).
- **Slug:** suggest `rst-<domain>` (or `rst-<domain>-<stage attribute>`), lowercased: the Portal's rule set prefix (its Properties dialog fills in `rst-<name>`), not enforced by the platform. Pattern `^[a-z][a-z0-9_-]{0,127}$`; the `sys_` prefix is reserved (§7). A slug the user gives is kept as given (it fails `validate_schema` if it breaks the pattern). It can't be changed later.
- **Area:** functional-area **codes**, never `fa-` slugs (§6.2 `area`, `FA_NOT_PUBLISHED`). Suggest the values of the domain's `cfg_data.area` (P1) that `config-item_functional-area` `list_published` confirms as codes of published areas; a value it doesn't confirm is not suggested. One → preselect it and say why; several → ask which, by name (one, several or none); none → "Unassigned", or the published areas matching the user's words (`list_published` takes no `search`: read them all and filter yourself). Never assign silently: the card always shows Area, "Unassigned" included.
- **Scope:** domain-wide (the default, `stage_attribute: null`), or a stage attribute chosen from the domain's attributes. Domain-wide unless the user's words tie the rules to stages ("once it's approved"); then ask in plain words which field holds the stage (P12's attribute matching). Say what the scope limits (§6.13): **rules enforced on save** in a stage-specific rule set apply only when the domain's published process declares that stage attribute, which this skill doesn't confirm (`manage-process` does); **display rules** are not limited by it: the display rules of every current publication for the domain apply at every stage, so to limit one to a stage, give it a condition on the stage attribute.
- **Payload:** `cfg_data` with `slug`, `domain`, `stage_attribute` (always sent, `null` for domain-wide, so the definition is canonical and fully checked at save, §6.1) and `rules: []` (accepted, §6.3):

```json
{
  "operation": "create",
  "args": {
    "data": {
      "slug": "rst-order", "item_type": "rule_set", "name": "Order rules",
      "description": "Field and form rules for orders", "area": ["<functional-area code>"],
      "cfg_data": { "slug": "rst-order", "domain": "order", "stage_attribute": null, "rules": [] }
    }
  }
}
```

1. Validate, only if the live tool lists `validate_schema` (otherwise step 2): `validate_schema_as: "create"` with the exact `create` args. Rejected → fix mechanical issues; ask before changing user values; validate again; after 3 rounds stop and report. Passed → step 2.
2. ⚠️ `create` card (gate table) → Review card (render, then wait). Change requested → rebuild, back to step 1.
3. `create` with exactly those args. On error: report, propose a fix, back to step 1. Never retry unasked.
4. Report `id`, `slug`, `version`, saved and **not published**, with the Portal link (P10, "Properties tab"). Go straight on to P4 (a question, not a write).

#### P4 · Pick the topics
Right after the create, one multi-select of the seven topics, in the Portal's order, with the Portal's labels:
1. **Fields** (`field_rules`): show, hide, require, lock fields; set a field's picklist.
2. **Actions** (`action_selection`): which action buttons a record offers.
3. **Data Extensions** (`data_extension_selection`): which data extensions a record shows, in which order.
4. **Derived Values** (`derived_values`): values filled in for fields.
5. **Related Records** (`related_records`): records that must exist, or be created, alongside this one.
6. **Forms** (`form_selection`): which form a record opens with.
7. **Templates** (`template_selection`): which template fills a named slot.

Show each label with its plain line; the `topic` value is for the payload only. Preselect the topics the user already described. Unticked topics get no step and no line. Nothing ticked → report the empty rule set and stop, without offering publish; topics can be added later (P11).

#### P5 · One round per chosen topic (step: that topic) ⚠️
In P4's order. Each topic is one question round (an elicitation form, prefilled from what the user already described), one card and one `update` that stores the complete `cfg_data`. Two topics described in one message are still two rounds, two cards, two `update`s.
- **Per rule:** the Portal's rule panel holds slug, priority, conditions, output, mode, Enforced On and operations. The round **asks** only what the user decides, in plain words (P12): the conditions, the output, and for rules enforced on save, when they apply. It **suggests** slug, priority and mode, shows them on the card, and asks only when the user wants to change one.
  - **Display rules** (`topic` + `output`): don't ask Enforced On or operations; they play no part in topic selection (§6.13). Send `"enforced_on": "all_transactions"` (it keeps the definition canonical, so the conditions are checked at save, §6.1) and no `operations`. A Fields rule that enforces nothing counts as one.
  - **Rules enforced on save** (`outputs` that act on save: `field_state.enforcement`, `derived_values`, `related_records`): ask operations in P12's words (absent means every operation, §6.13). Ask Enforced On, in P12's words, only in a stage-specific rule set, which also offers `stage_transitions`, `forward_stage_transitions`, `backward_stage_transitions`; a domain-wide rule set allows only `all_transactions` (§6.3), so send it without asking.
  - **Conditions:** on the domain's attributes (P1, matched by P12), asked in plain words, written in the canonical shape (§6.1, §6.5). A vague condition ("big orders") is asked for its value ("over how much?"); never invent a threshold.
  - **Priority:** display rules, higher wins; rules enforced on save apply in ascending priority and the later one overwrites (§6.13). Suggest it (P12) and say on the card which rule wins.
- **Mode** (always sent; `form_selection` ignores it, §6.13). Suggested (P12), never asked unless the user wants to change it, from the Portal editor's default: `replace` for Actions, Data Extensions, Forms and Templates; `merge` for Fields, Derived Values and Related Records. The card says what the mode does for that topic (Plain words table).
- **Output per topic** (§6.13; "best-ranked" = the ranking under `priority`):

| Topic | `output` | Combining |
|---|---|---|
| Fields `field_rules` | array of `{attribute, visible?, required?, enabled?, picklist?}` | per attribute the best-ranked rule wins; lower ones only fill unset properties |
| Actions `action_selection` | array of action slugs or `{slug, override_field_state?}` | union, de-duplicated by slug |
| Data Extensions `data_extension_selection` | object or array of `{dex_slug, ordinal?, required?, active?, visible?, enabled?}` | one entry per `dex_slug`, best-ranked |
| Derived Values `derived_values` | object or array of `{attribute, source_type?, value?, source?}` | one value per attribute, best-ranked |
| Related Records `related_records` | one object with the target domain (`domain`) | every matching rule adds an entry |
| Forms `form_selection` | object with `form_slug` | single winner; `null` when none |
| Templates `template_selection` | object or array of `{slot_name, ordinal?, template_slug?, label?}` | grouped by slot, best-ranked per ordinal |

- **Fields:** written as the Portal writes them: one rule with `topic: field_rules` and its `output` rows, plus the same states in `outputs.field_state.fields` (§6.6). Then ask: **enforce on save?** In P12's words ("No", "Stop the save", "Warn but allow it", "Only log it"), with a message for the user. A mode adds `outputs.field_state.enforcement` entries for `required: true` and `enabled: false` (`enforcement_mode` `block` / `warn` / `report`, §6.6), and the rule then also gets the operations question (and Enforced On, in a stage-specific rule set only). Visible never enforces.
- **Derived Values, Related Records:** the Portal lists two kinds of rule under these tabs. Ask in plain words whether the rule applies **when a record is shown** (a display rule) or **when a record is saved** (`outputs` `derived_values` / `related_records`, §6.6). Both → two rules; never one rule carrying both (the Portal refuses to publish a Related Records rule that does). What these rules write is the target record's own values only: never `_expands`, and never a derived attribute `_expands` (P13, see Safety).
- **Derived Values must be stored** (§6.13, §14.12): for a display rule (`topic` `derived_values`), a value from a synchronous source (`variable`, the default, `record`, `domain_query`, `data_view`) that isn't saved on a matching record (absent, null or `""`) makes the record invalid, and every action on it is refused (`derived_value_missing`, which `override_field_state` doesn't lift), unless the action call itself supplies the value. Only the app's save stores it (the process-engine save, when the field is absent or null, so a field holding `""` stays missing; on a first-write-wins domain it drops a protected field silently). An action is refused before it could store it, and a direct record write (`transact-core-data`) never stores it (§14.12). The card says so in plain words: "Records that match need {field} saved before any button works; records created directly don't get it."

Steps per topic:
1. Ask the round. `get_by_slug` again: if `version` moved (e.g. a save in the Portal), say so and build on the fresh definition, since a save replaces the whole object and there is no lock (§6.2). Build this topic's rules; copy every other rule unchanged into the complete `cfg_data` (P11).
2. P6 name checks, then P7 pre-test.
3. Validate, only if the live tool lists `validate_schema` (otherwise step 4): `validate_schema_as: "update"` with the exact `update` args. Same fix rules as P3 step 1.
4. ⚠️ Topic `update` card (gate table, full `cfg_data` in JSON) → Review card (render, then wait). Change requested → back to step 1.
5. `update`. On error: report, propose a fix, back to step 3. Never retry unasked.
6. Report the new `version` and the Portal link ("Rules tab → {topic label}"). Next topic.

Example: the Forms round after a Fields round (Fields enforced on save, Forms a display rule):

```json
{
  "operation": "update",
  "args": {
    "id": "<id from the create result>",
    "data": {
      "slug": "rst-order", "item_type": "rule_set",
      "cfg_data": {
        "slug": "rst-order", "domain": "order", "stage_attribute": null,
        "rules": [
          {
            "slug": "rul-large-order-fields", "topic": "field_rules", "mode": "merge", "priority": 0,
            "enforced_on": "all_transactions", "operations": ["insert", "update"],
            "criteria": { "logic": "all", "conditions": [{ "id": "c1", "left": { "source": "record", "attribute": "total_amount" }, "op": "gt", "right": { "source": "literal", "value": 10000 } }] },
            "output": [{ "attribute": "po_number", "visible": true, "required": true }],
            "outputs": { "field_state": {
              "fields": { "po_number": { "visible": true, "required": true } },
              "enforcement": { "po_number": { "required": { "enforcement_mode": "block", "message": "PO number is required above 10000" } } } } }
          },
          {
            "slug": "rul-large-order-form", "topic": "form_selection", "mode": "replace", "priority": 0,
            "enforced_on": "all_transactions",
            "criteria": { "logic": "all", "conditions": [{ "id": "c1", "left": { "source": "record", "attribute": "total_amount" }, "op": "gt", "right": { "source": "literal", "value": 10000 } }] },
            "output": { "form_slug": "frm-large-order" }
          }
        ]
      }
    }
  }
}
```

#### P6 · Check every name a rule uses, before its card
Read each one; the card shows "found", "found, not published" or **NOT FOUND** per name (§6.13: rule set save and publish check none of them; only the domain's process publish does, and fails). A name the user gave in words ("the VIP form", "the approve button") is first found by P12's search, then read as below; words that match nothing are asked about (P12), never saved. **NOT FOUND** is only for an exact slug the user typed: it is listed on the card, and the proceed button is the user's confirmation to save it anyway; for those slugs, ask no extra question before the card.
- Attributes in conditions and outputs → the domain's attribute names (P1). Related Records → the target domain's (found from the user's words as in P1, then `config-item_domain` `get_by_slug`).
- Fields `picklist` → `config-item_picklist` `get_by_slug`.
- Actions → `config-item_action` `get_by_slug`, keeping each one's `cfgData.action_key`. Also say that an action reaches records only once it is in the domain's process publication (§6.13), and run P8's `component_manifest` test on this card for each added action.
- **Action keys** (every Actions round, and P8): collect the action slugs that the Actions rules of **every** rule set of the domain name (P2's list, with this round's rules in place of the stored ones), read each, and flag every non-empty `action_key` used by two or more actions, naming each action with its rule set and rule ("`create`: `act-create` (rst-order · rul-actions-new), `act-dup` (rst-order · rul-actions-gathering)"). The process publish fails on it with `DUPLICATE_ACTION_KEY`, which gives the key and a count, not the actions (§6.13; `action.md` §9.1: non-null keys only). A clash that involves an action this rule set names is a blocking name; a clash only between other rule sets' actions is a warning, not blocking: name them and offer to fix that rule set (P11), since publishing this one neither causes nor fixes it.
- Data Extensions → `config-item_data-extension` `get_by_slug`; its `target_domain` should be the domain.
- Derived Values with a `data_view` source → `config-item_data-view` `get_by_slug`; `workflow` and `script` sources give no value (§6.13): say so.
- Forms → `config-item_form` `get_by_slug`, then `get_publication` with `{ slug }`; its `target_domain` should be the domain. No publication (`data: null`, `form.md` §10.1) → "found, not published": the record gets no form, and the process publish fails, until it is published (§6.13). Offer `manage-form`'s publish (its own card). Run P8's `component_manifest` test on this card for each added form.
- Templates → `config-item_template` `get_by_slug`.
- **Blocking names:** a **NOT FOUND** name, a form that is "found, not published", or an `action_key` clash that involves an action this rule set names; on the stored definition (P8, every topic) also a `priority` that isn't a plain integer (§6.4: `1.5`, `10.0`, `"high"`, beyond 32-bit), or a rule slug used twice in the rule set (P12). A quoted integer (`"10"`) is not blocking: this skill writes priorities unquoted, and suggests unquoting it. Each one blocks the Publish card (P8); a topic card may still save it (the button is the confirmation).
  - When it is an action, data extension, template or form, a key clash, or a priority or repeated slug on a rule with none of `outputs`, `enforced_on` and `operations`, the card's warning line adds: "The domain's next process publish fails until this is fixed, even if this rule set is never published; disabling it doesn't help" (§6.13, §14.13).
  - A `priority` that isn't a plain integer on another topic rule doesn't fail the process publish, but once published it empties every topic of the domain (§6.4): say that instead. A slug repeat on another rule is blocked by this skill's rule (P12), with no platform failure to name.

#### P7 · Pre-test the conditions
For a topic round with conditions:
- Read up to 5 records of the domain: `operation_core-data` `read` with `args.parameters` `{ "domain": "<domain>", "system": "core", "limit": 5 }`, no `select_cols`. With a stage attribute, prefer records at the stages the rule names.
- Evaluate each rule's conditions and logic yourself per record (§6.5; operators in §7, case-insensitive), and put a table on the card: record (title · key value) · each rule matches / doesn't · what the topic would give.
- Label it **"Preview by Claude, not the platform"**. The platform resolves only published rules, so a draft can't be resolved (P8 checks a record after publish).
- Derived Values display rule: add a column "{field} saved?" (yes / no; absent, null and `""` are "no") per record; a "no" on a matching record means its buttons are blocked until the value is saved (P5, §6.13).
- Domain not published → skip the read; the card says "Nothing to pre-test on: the domain isn't published yet" and offers no test record. Read fails otherwise → "Nothing to pre-test on" with the reason. No records → "Nothing to pre-test on"; offer a test record through `transact-core-data` (its own card). Never invent rows.

#### P8 · Go live (step: Publish)
**STOP** after the last topic: report the saved result; continue only on a separate yes. Then run "Publish a rule set" below, with these additions:
- The domain must be published (P1, Publish step 1): if it isn't, no Publish card; offer `manage-domain`'s publish and stop.
- If P2 found another rule set with the same scope, repeat the 409 warning on the card.
- **Names first:** re-run P6 on the stored definition, every topic, before the Publish card, with every rule's `priority` (a plain integer) and slug (none used twice). Any blocking name (P6) → no Publish card: list each in plain words and offer to fix it (P11) or remove it; an unpublished form → offer `manage-form`'s publish. Continue only once none is left.
- Keep `pub_id` and `version` from the result; no endpoint reads them back (§14.1).
- **Process publish only when an action or a form is added** (§6.13): when this build or edit adds an action slug or a form slug, test whether the process publication already holds it, on the card that adds it (P6's round; `resolve` is a read). Take P7's record, else read one (`operation_core-data` `read`, P7's args, `limit: 1`); `operation_process-engine` `resolve` on it returns `component_manifest`, the slugs captured at the last process publish (`process-engine.md` §6.6): an added slug missing from its `actions` or `forms` needs the process publish. `NO_PUBLISHED_PROCESS` → the process publish is needed (no rule reaches records before it). Only when the domain has no record, fall back to whether any rule of the domain's rule sets named the slug before. Don't judge by resolve's own `actions` or `form`: an action is also missing when its rule doesn't match the record or the process has no stages, and resolve reads a form's live publication. When one is needed, one more step: hand over to `manage-process` to publish the domain's process (its pre-checks repeat P6's; it asks which process, this skill doesn't). An added action is dropped until then; an added form is missing from the app's screen (render), which reads the process's copy. Otherwise say no process publish is needed: rule changes apply after the rule set publish alone. If the user later finds a button or a form missing, offer the process publish.
- **Check a record** (offered once, after the last publish, and after the `manage-process` hand-over when one is needed, since an added action, or an added form on the app's screen, shows only then): when the domain has a published process, `operation_process-engine` `resolve` with `{ "domain": "<domain>", "recordId": "<record id>" }` on one record (P7's, or one the user names; a record named in words is found first with `operation_core-data` `read` and `filters`, P12, to get its id), then `validate` with the same args and `stage` set to resolve's `stage` (the record's current stage) when it isn't null (an action checks only that stage, or every stage when the record has none; without `stage`, validate checks every stage, and may report a stage the record isn't at, §6.13). Never send `persist`.
  - Show in plain words what each chosen topic gives now (`resolve`) and each violation (`validate`; `derived_value_missing` → "{field} isn't saved yet, so its buttons are blocked"; resolve's own validity doesn't report it, §6.13).
  - Both write nothing to the record; `resolve` adds a resolve-log entry.
  - `NO_PUBLISHED_PROCESS` (HTTP 500, `error_code`, "Domain has no published process."; `process-engine.md` §10) → say records get these rules once the domain's process is published (`manage-process`).
- Then give the Portal link (P10) and say where to see the effect: open a record of the domain in the Portal.

### P9 · Review cards and P10 · Portal link
- **P9:** the gate table, lifecycle bar and full-JSON rule in "Review card" above.
- **P10:** on every card after the create, and in the report after each save, add "Open in Portal ↗": `<portal_url>/config-editor?cfg_type=rule_set&id=<id>&mode=gui`.
  - `portal_url` comes from `pivotly_server_info`, called once per conversation, silently. Absent or failing → ask the user once for the Portal address; no answer → leave the link out, keep the tab hint, and never render `{portal_url}` literally. Never invent a host and never use a sample host.
  - The URL doesn't select a tab (the editor keeps its tab per browser session), so name it: "Rules tab → {topic label}", or "Properties tab".

### P11 · Update a rule set by topic
1. `get_by_slug` → `id`, current `slug`, `cfgData`, `enabled`; `config-item_domain` `get_by_slug` its domain for the attribute names (P5, P6). Show its scope and its topics with rule counts (a rule with only `outputs` counts under its key's topic, Plain words table). If an effect, a derived value or a legacy output already holds `_expands`: name where, say the tool checks it (`rule-set.tool.md` T1) and refuses the `update` when it isn't a literal or holds a forbidden key, and follow P13 (never copy it, even when it is clean; never drop it silently; Safety).
2. Ask which topic to change, or which to add (P4's list, unused ones first), unless the user's words already name or describe one topic. A rule set named in words is found by P12's search (`list` with `search`). Run that topic's P5 round (with P6, P7) on the complete stored `cfg_data`, and a topic `update` card.
3. Other edits (name, description, area, scope) go through the "any other edit" card, with the same validate → card → `update` steps. A change of scope repeats P2.
4. **Only the edited topic's rules change.** Every other rule is copied unchanged: no `mode`, `enforced_on` or `outputs` added (unlike the Portal's editor, which rewrites every rule on save). If rules of other topics lack `mode`, the card says in plain words that they add to the other matching rules (they run as `merge`, §6.13). It asks nothing; the user can change them as a separate edit.
5. Report the new `version` and the Portal link. Say the published version is unchanged until it is published again (§8.5). Offer: Publish a rule set.

### P12 · Plain language in, exact names out
The user is a business user: they name things in their own words and never need a slug, an attribute name or a setting's term. Exact names and settings the user does give (a slug, a priority, "block", "override") are used as given, prefilled, and not asked again.
- **Search terms** (P1 and every search here): the distinctive word, singular, without "the" or the kind of item ("orders" → `order`, "the VIP form" → `vip`). In `search`, `_` stands for any one character, so spaces are written as `_` ("Sales Order" → `sales_order`). Try each key word before deciding nothing matches.
- **Attributes** ("PO number", "order total"): match the words against the domain's attribute `name` (case-insensitive, spaces read as `_`) and its `description` (domain doc §6.3), from P1's read. One match → use it; several → ask which, showing name and description; none → ask, offering the closest names. Never invent an attribute.
- **Forms, actions, templates, data extensions, data views, picklists, rule sets** ("the VIP form"): `list` with `search` (a substring of name or slug) on the matching tool: `config-item_form`, `config-item_action`, `config-item_template`, `config-item_data-extension`, `config-item_data-view`, `config-item_picklist`, `config-item_rule-set`. One hit, or a slug or name equal to the words → use it, shown on the card (the card is the confirmation); several → ask which (name · slug); none → say nothing matched and ask for another name; never save the words as a slug. **NOT FOUND** (P6) is only for an exact slug the user typed.
- **Values** in conditions ("Europe", "submitted", "50k"): numbers in words become numbers ("50k" → `50000`). A word value is checked against the data when the domain is published: `operation_core-data` `read` with `args.parameters` `{ "domain": "<domain>", "system": "core", "filters": { "<attribute>": "<value>" }, "limit": 1 }` (P7's arguments). Found → use it. None → read up to 50 records with `limit: 50` and `select_cols` `["<attribute>"]`, offer the values seen, and ask. Never write a value the data doesn't show without the user's yes. The card shows it as "Europe → `EU`". Unpublished domain or no records → say the value couldn't be checked.
- **Other choices** (a template's slot, the order of data extensions, a field's picklist): asked in plain words, shown exact on the card.
- **No buttons** ("no buttons once it's cancelled"): an Actions rule with the condition, `mode: replace` and an empty list (`output: []`), with a `priority` above every other Actions rule that can match, in any rule set of the domain (P2's list; their published rules share one pool, higher ranks first, §6.13); the card says "offers no buttons".
- **Every match is shown on the card** as "{the user's words} → `{name}`", e.g. "PO number → `po_number`", "the VIP form → `frm-customer-vip`", so the user sees what was understood.
- **Suggested, not asked** (shown on the card; changed only when the user asks): the rule slug, `rul-` plus what the rule does, lowercased with hyphens (`rul-large-order-po`; `rul-` is the Portal rule editor's prefix, not enforced), unique in the rule set (a repeat is a blocking name, P6); the priority, a plain integer, `0` for a topic's only rule, and when rules compete, ranked as the user implies (the "otherwise" rule lowest), with the card saying which one wins; the mode, P5's default for the topic.
- **Asked in plain words**, with the exact value only in the card's Markdown preview and JSON panels; the summary rows use the same words:
  - enforce on save: "No", "Stop the save" (`block`), "Warn but allow it" (`warn`), "Only log it" (`report`);
  - operations, for a rule enforced on save, one multi-select: "Any save" (`["insert", "update"]`: creates and changes, `upsert` included, §6.13; a delete is not a save), "When it's created" (`insert`), "When it's changed" (`update`), "When it's deleted" (`delete`); several picks send their union;
  - Enforced On only where there is a choice, in a stage-specific rule set (P5): "Whatever the stage" (`all_transactions`), "When the stage changes" (`stage_transitions`), "When it moves to a later stage" (`forward_stage_transitions`), "When it moves back a stage" (`backward_stage_transitions`). A domain-wide rule set's `all_transactions` isn't shown in the summary.

### Disable a rule set (soft_delete)
1. `get_by_slug` → `id`, `slug`, `cfgData`.
2. Validate, only if the live tool lists `validate_schema` (otherwise step 3): `validate_schema_as: "update"` with `{ id, data: { slug, item_type: "rule_set", cfg_data: <stored cfgData> } }`, because `soft_delete` re-validates the stored definition and fails if it no longer passes (§8.6). If rejected, explain that disabling needs a valid `cfg_data` in the body and offer to fix it. A `rule-set.tool.md` T1 issue (a saved `_expands`) doesn't block the disable: follow P13 (Safety).
3. ⚠️ `soft_delete` card (gate table, lifecycle bar with no current segment and the caption "Disable", Portal link), warning line: "Only disables the item. A current publication stays current and keeps applying; nothing here unpublishes it." → Review card (render, then wait).
4. `soft_delete` with `{ id }` (plus `data.cfg_data` only if step 2 required a fix the user approved).
5. Report `enabled: false` and the new `version`. Say: it is still readable and listed, its slug stays taken, it can still be published, and its current publication (if any) **stays current** (§8.6, §14.3). Disabling doesn't take it out of the domain's process publish check either (§14.13): to stop a broken name blocking it, fix or remove the rule (P11). To re-enable: `update` with `enabled: true`.

### Publish a rule set
1. `get_by_slug` → the **stored** definition (publish sends nothing else; §9.1); a rule set named in words → `list` with `search` (P12), several hits → ask which. If the user just saved, use the saved result. Repeat P2's scope check. Check the domain is published (`config-item_domain` `list_published`, exact slug): if it isn't, show no Publish card; say the rules can't apply until the domain is published, offer `manage-domain`'s publish (its own card), and stop. Continue only once it is published; if the user declines, nothing is published.
2. Pre-check the stored definition: validate, only if the live tool lists `validate_schema`, with `validate_schema_as: "update"` and `{ id, data: { slug, item_type: "rule_set", cfg_data: <stored cfgData> } }`. Also check by reading what publish requires and validate_schema doesn't: `cfg_data.slug` = item slug, nonblank `domain`, `rules` array, no root `mode`, every rule has a nonblank `slug`, domain-wide → `enforced_on` only `all_transactions` (§6.9). A legacy definition that saved cleanly can still fail here. Found a problem → offer P11 first. A `rule-set.tool.md` T1 issue (a saved `_expands`) → no Publish card: follow P13 (Safety). Then P8's names first: P6 on every topic of the stored definition; a blocking name → no Publish card.
3. ⚠️ `publish` card built from the stored definition (gate table: domain and scope in the subtitle; rows Domain published, Topics with rule counts, Same scope, Names checked). Warning line: "Becomes the current version for {domain} · {scope}. If another rule set is already current for this scope, publish fails and this rule set is left with no current publication." When P6 found a clash only between other rule sets' actions, add it: the actions and their rule sets, and an offer to fix that rule set (P11). → Review card (render, then wait).
4. `publish` with `{ slug }`.
5. Success → report `pub_id`, `version`, `domain`, `stage_attribute`; tell the user to keep them, since no endpoint reads publication state back (§14.1). Then P8's remaining steps (process publish only when an action or a form is added, the record check, Portal link). `RULE_SET_SCOPE_CONFLICT` → say plainly that this rule set now has **no current publication**, name the domain and stage attribute from the message, and ask how to proceed (the other rule set holds the scope; nothing in this tool unpublishes it). `RULE_SET_VALIDATION_FAILED` → list each `path` + `reason`, offer P11. Never retry unasked.

## User phrasing → call

| User says | Call |
|---|---|
| "make a rule set for the order domain" | Build a rule set: P1 (`config-item_domain` `list` `{search: "order"}`; existing preselected only when a slug or name equals it → `get_by_slug` `order`) → P2 → P3 |
| "use the new customer domain" | P1 "New": hand over to `manage-domain`, then P2 with its slug |
| "add a Forms rule to rst-order" | P11: `get_by_slug` `rst-order` → P5 round for Forms (`form_selection`) |
| "which tabs does this rule set use" | `get_by_slug` → its topics with rule counts (P11 step 1) |
| "open it in the Portal" | P10 link from `pivotly_server_info` `portal_url` + the tab to open |
| "make it live", "publish the order rules" | Publish a rule set (P8) |
| "show / open the order rules", "which rule sets do we have for orders" | `get_by_slug` `{slug}`, or `list` `{search: "order"}` |
| "is this valid?", "check before saving" | `validate_schema` `validate_schema_as: "create"` or `"update"` |
| "big orders need a PO number", "make po_number required when total > 10000" | Build: P1 → P2's offer; on "add to it" → P11 → P4 with Fields preselected → Fields round (P5): ask the threshold ("over how much?") unless given; P12 matches "PO number → `po_number`", "order total → `total_amount`"; `output` + `outputs.field_state`, condition `gt`; ask enforce on save ("required" suggests "Stop the save"; the user decides) |
| "VIP customers should get the VIP form" | Forms round (P5): P12 finds the form with `config-item_form` `list` `{search: "VIP"}` and the customer attribute behind "VIP"; the card shows "the VIP form → `{form_slug}`" |
| "this rule should override the others" | `mode: "replace"` + highest `priority` |
| "turn off / delete that rule set" | `soft_delete` (explain it only disables) |
| "is it published?", "which version is live?" | not readable here (§14.1); only the publish response says |
| "no buttons once it's cancelled" | Actions round (P5): P12's "No buttons" rule, empty list with `mode: "replace"` and the highest Actions `priority` across the domain's rule sets; card "offers no buttons" |
| "is it working on this order?" | P8's record check: `operation_process-engine` `resolve`, then `validate` with `stage` = the record's current stage |
| "have this rule save the related records as user X", "let this rule skip the other rules" | P13: refuse, no card and no call; the Pivotly Portal or an administrator; no workaround |

## Pitfalls

- **Nothing a rule names is checked** at rule set save or publish (§6.13): domain, attributes, actions, forms, data extensions, templates, picklists. A typo saves, publishes and silently never matches; hence P1 and P6.
- **The process publish checks every rule set of the domain:** it reads the saved definition of each one that isn't deleted (disabled and never-published ones included) and fails on an action, data extension or template that doesn't exist, a form that isn't published, or two actions sharing an `action_key` (`DUPLICATE_ACTION_KEY`), among others; on rules with none of `outputs`, `enforced_on` and `operations`, a `priority` that isn't a plain integer or a rule slug used twice fails it with a database error (§6.13); hence P6, P8 and P12. On any topic rule, a `priority` that isn't a plain integer empties every topic of the domain once published (§6.4).
- **Derived Values display rules block actions until the value is stored**, and a direct record write never stores it (§6.13, §14.12); hence P5's warning, P7's "saved?" column and P8's `validate`.
- **An added action or form that the process publication doesn't hold yet needs the process publish** (`manage-process`, P8); other rule changes apply after the rule set publish alone (§6.13).
- **One current rule set per scope:** publishing a second one for the same domain and stage attribute fails with 409 and removes its own publication (§9.1, §14.4); hence P2. Domain-wide rule sets of one domain all share a scope.
- **Topic rules and rules with `outputs` rank in opposite directions:** topics by `priority` descending, `outputs` rules ascending (§6.13).
- Save ≠ live: `create` / `update` never change the current publication; publish after every change you want applied (§8.5). Publish uses the **stored** definition, not what is on screen: save first.
- `soft_delete` does not stop the rules applying, and disabled rule sets can still be published (§9.1 rule 2).
- Unknown `op` or unknown condition id: saves and publishes, then never matches. A malformed `expression` or a non-integer `priority` passes rule set save and publish and breaks the domain at runtime (§14.10, §14.11).
- Legacy definitions: conditions are impossible; `cfg_data.slug` and `domain` are optional at save but required at publish (§6.1). `update` with an unknown `id` creates a new rule set; the `version` you send is ignored.
- `preconditions` are checked for shape only; their runtime effect is not documented (§14.7). Don't promise what they do.
- Layer differences: the doc's error text says `_parameters.id`; the tool's key is `args.parameters.id`. `sortModel` / `filterModel` are structures in the tool, JSON strings on the wire. The tool rejects unknown `args` / `data` keys that the REST layer would drop.

## Gaps (not documented, or no tool for it)

- **The skill doesn't read the domain's process:** a stage attribute isn't confirmed (P3), and the actions and forms a process publication holds are read only through `resolve`'s `component_manifest` when a record exists (P8); `manage-process` owns the rest.
- **Only published rules resolve:** a draft is pre-tested by Claude (P7, "Preview by Claude, not the platform"); a record is checked with `operation_process-engine` after publish (P8).
- **No read of publication state** (§14.1): only the publish response says what is live, so "Live: unknown" stays for rule sets this conversation didn't publish.
- **The tool listing has no output schema and no annotations:** read each result raw before chaining; every write is treated as mutating.
- **`validate_schema`'s result shape** is not documented: a non-error result means passed.
