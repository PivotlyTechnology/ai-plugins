---
name: manage-rule-set
description: Find, read, list, create, update, disable (soft_delete) and publish Pivotly rule sets (rule_set config items holding the rules for one domain, either transaction policies that set field state, related records and derived values, or topic rules such as form_selection and action_selection) through the MCP tool config-item_rule-set, checking every save with validate_schema first, and help author the rules themselves (topics, conditions, mode, priority, enforced_on). Use it whenever someone mentions a rule set, business rules, field rules or form selection rules in Pivotly, even without naming Pivotly, e.g. make po_number required for orders over 10000, show the large order form when the total is above 10000, add a condition to this rule, why does my rule never fire, which rule wins, publish the order rule set, disable that rule set, RULE_SET_SCOPE_CONFLICT, RULE_SET_VALIDATION_FAILED.
category: core
---

```skill
category: core
```

# Manage Pivotly rule sets

Source: the internal rule set API reference (revision 2026-11-04). That doc is **not shipped** with this skill; `§` numbers below are citations only. Everything needed is in this file.

## Safety / confirmation policy

- **Reads run freely:** `get_by_slug`, `get`, `list`, `validate_schema`.
- **Every write needs the user's explicit yes to that exact call:** `create`, `update`, `soft_delete`, `publish` ⚠️. One yes covers one call with the exact `args` shown, never a chain.
- **Validate first, show the result, then ask.** Before every write card, run `validate_schema` (only if the live tool lists it, see its section) and put its result on the card. `create` → `validate_schema_as: "create"`; `update` → `"update"`; `soft_delete` and `publish` → `"update"` on the stored definition (the workflows say how).
- **One stage, one gate.** Saving (`create`, `update`) never publishes (§8.4, §8.5); `publish` is a separate stage. "Create and publish X" is two gates: create, report the saved result, then offer publish and show a new card built from what was saved. Never advance a stage unasked.
- **Every ⚠️ step renders the Review card with `show_widget`**; Markdown only when that tool is unavailable or the call fails. End the turn after the card.
- **Never retry a failed write unasked.** Report it, propose a fix, re-validate, show a new card.

## Review card

Every ⚠️ step shows this card and waits. Never call the write before the reply.

**Render procedure (required, in this order):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]` (silently).
3. Call `show_widget` with the HTML card below and a specific `title`, e.g. `review_create_rs_order_approval`, `review_publish_rs_order_forms`.
4. End the turn. Don't restate the card in prose. Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback. Never put `<details>` or HTML in the fallback.

**Layout.** Icon `ti-list-check` (rule set). Title = item `name` (else slug). Subtitle `{New rule set | Update | Disable | Publish} · {domain} · {Domain-wide | Stage: <stage_attribute>}`. Summary header "Rule" | "Kind · options", one row per rule: `rules[].slug` → plain kind and options. Settings line: validation result, then enabled state. Warning line when the doc says something is lasting (see each workflow). Buttons: "{Create|Update|Disable|Publish} rule set ↗" and "Request changes ↗".

**Plain words** (summary and All settings only; Markdown preview and JSON keep exact names)
| Source value | Say |
|---|---|
| rule with `outputs.field_state` | Field rules |
| rule with `topic` | Topic `<topic>` (keep the topic name) |
| `mode: merge` / `replace` | adds to other rules / replaces lower-ranked rules |
| `priority: n` / absent | priority n / no priority |
| `criteria` absent or zero conditions | always applies |
| `logic: all` / `any` / `expression` | all of n conditions / any of n conditions / expression `<text>` |
| `operations: [...]` absent or `[]` | every operation |
| `stage_attribute: null`, absent or blank | Domain-wide |
| `enabled: false` | Disabled |
| `enforced_on` values | shown as the doc's term (`all_transactions`, …) |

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
    <i class="ti ti-list-check" style="font-size:20px;margin-top:2px;color:var(--text-secondary)" aria-hidden="true"></i>
    <div>
      <p style="margin:0;font-weight:500">{Target display name}</p>
      <p style="margin:0;font-size:13px;color:var(--text-secondary)">{What happens} · {domain} · {scope}</p>
    </div>
  </div>
  <div style="border-top:0.5px solid var(--border);margin:14px 0 12px"></div>
  <div style="display:grid;grid-template-columns:1fr 1fr;row-gap:8px;font-size:13px">
    <span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">Rule</span><span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">Kind · options</span>
    <span style="color:var(--text-secondary)">{rule slug}</span><span style="font-weight:500">{kind} · {mode} · {priority} · {conditions}</span>
  </div>
  <p style="font-size:13px;color:var(--text-secondary);margin:14px 0 0">{Checked before saving · result} · {Enabled|Disabled}</p>
  {only when the workflow names a warning:}
  <p style="font-size:13px;color:var(--text-warning);margin:6px 0 0">{warning, one line}</p>
  <div style="display:flex;gap:8px;margin-top:14px">
    <button onclick="sendPrompt('Yes, {operation} {target}')">{Verb} rule set ↗</button>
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

**Markdown fallback (only when the render procedure can't run):**
> **{Target display name}**
> {What happens} · {domain} · {scope}
>
> | Rule | Kind · options |
> |---|---|
> | {rule slug} | **{kind} · {mode} · {priority} · {conditions}** |
>
> {Checked before saving · result} · {Enabled|Disabled} · {warning, if any}
>
> Reply **yes** to {verb} the rule set, or **show settings** / **show markdown** / **show JSON** to see more.

On request: settings as a Setting | Value table, markdown as real tables with exact names in backticks, JSON in a fenced `json` block.

## Mental model

- A **rule set** is a config item of type `rule_set`. Its `cfg_data` holds `slug` (= the item slug), `domain`, optional `stage_attribute`, and an ordered `rules` array (§6.3).
- **Lifecycle:** author the stored definition (`create`, `update`, `soft_delete`), then **publish** it: the stored definition becomes the *current published version* for its `domain` + `stage_attribute`. Only current publications are applied at runtime, never the stored definition (§1, §6.13).
- **Two shapes** (§6.1): **canonical** (some rule has `enforced_on`, `operations` or `outputs`, or `cfg_data` has a `stage_attribute` key, `null` included) and **legacy topic** (rules with `topic` + `output` only). Canonical definitions get the structural checks at save; legacy ones only at publish.
- **Two runtime mechanisms** (§6.13): rules with `outputs` (field-state enforcement, related records, derived values on record saves) and **topic rules** (`topic` + `output`, picking forms, actions, field rules … when a record is resolved).
- **Identity:** item `slug` (immutable, unique across all config-item types, soft-deleted included) and item `id` (UUID, needed for `update` / `soft_delete`; get it from `get_by_slug`).

## Prerequisites

- The Pivotly MCP server is connected and exposes `config-item_rule-set` (exact name, no prefix). The tenant comes from the MCP request headers; headers are not tool inputs.
- A `403` with `{"error":"Authorization failed. …"}` means the user's role does not allow that action on rule sets: stop and tell them.
- Domains, stage attributes, attribute names, forms, actions, templates and picklists named in rules are **not checked** at save or publish (§6.3, §6.5, §6.13). Confirm names with the user; a typo saves and publishes fine and simply never matches.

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
| `area` | string[] | ? | published, active functional area codes (`FA_NOT_PUBLISHED`). update: absent keeps, `[]` clears. |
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
| `409` `Slug "<slug>" already exists. Provide _parameters.id …` (`23505`) | create | the slug is taken; offer `update` on that id, or a new slug. |
| `400` `Slug "<slug>" already exists with item_type "<type>" …` | create | the slug belongs to another item type; pick another. |
| `400` `Slug mismatch for id …` | update, soft_delete | send the current slug; slugs can't be renamed. |
| `400` `… Code: FA_NOT_PUBLISHED` | create, update, soft_delete | an `area` code is unknown or unpublished; ask the user. |
| `409` `23502` not-null violation | update | `enabled: null` or blank `full_path`; fix the value. |
| `400` `RULE_SET_VALIDATION_FAILED`, `details[]` `{path, reason, rule_set_slug, rule_slug?}` | publish | the stored definition fails a structural rule; fix with `update`, then publish again. |
| `400` `RULE_SET_SLUG_MISMATCH: …` | publish | stored `cfg_data.slug` ≠ item slug; fix with `update`. |
| `404` `Rule set "<slug>" not found` (`CONFIG_NOT_FOUND`) | publish | wrong slug. |
| `409` `RULE_SET_SCOPE_CONFLICT: another rule_set is already current for domain "<domain>" stage_attribute "<stage attribute>"` | publish | see Publish scope below. Report it as lasting damage, not a no-op. |
| `500` `Internal server error` | update, soft_delete | often a non-UUID `id`; re-read the id. Otherwise stop and report. |

Common save codes (`details[].code`, §11.2): `RULE_SET_SLUG_REQUIRED` / `RULE_SET_SLUG_MISMATCH` (`cfg_data.slug` missing or ≠ item slug), `VALUE` / `RESERVED_PREFIX_SYS` (item slug), `REQUIRED` (`$.name` blank), `LEGACY_RULE_SET_SLUG` / `LEGACY_RULE_SLUG` (retired keys: use `slug`), `CONDITION_ATTRIBUTE_REQUIRED` (a condition in a legacy definition), `INVALID_RULE_TOPIC`, `INVALID_TOPIC_OUTPUT_SHAPE`, `INVALID_RULE_MODE`, `DUPLICATE_RULE_SLUG`. `INVALID` entries carry a §6.9 reason in `detail`, e.g. `null-stage (domain-wide) rule_sets may only use enforced_on=all_transactions`.

## validate_schema

- **Only if the live tool lists it.** Check the tool's `operation` enum as the client shows it now. If `validate_schema` is missing, or a call is rejected because `operation` does not accept it, skip every validation step for the rest of the conversation, go straight to the card, and put "Not checked before saving (the server has no validate_schema)" on it. Never report that as a payload problem.
- **Call:** `{ "operation": "validate_schema", "validate_schema_as": "create" | "update", "args": <exactly the args that operation will be sent> }`. Read-only, no endpoint called, no confirmation needed.
- **What it checks:** the tool's own input checks for that operation (types, required keys, enums, patterns, condition shape); it calls no endpoint. Stored-state rules (slug uniqueness, functional areas), permissions, any platform save rule (§6.1–§6.9) the tool does not mirror, publish-time rules and runtime behaviour (expressions, `priority`) are checked only later or never. The write can still fail; the review rules in "Authoring rules" catch what it can't.
- **Result shape:** not documented in the listing. A non-error result means passed; an error lists each issue with its path.
- **Passed:** show the card for the same `args`, with "Checked before saving · passed" on the settings line.
- **Rejected:** no card. Fix mechanical issues yourself (missing `item_type: "rule_set"`, `cfg_data.slug` ≠ `data.slug`, your own type or shape mistake). A fix that changes a value the user gave or what they asked for (a slug, a domain, a condition, a mode, a priority) is shown in plain words and asked first. Validate again; after 3 failed rounds, stop and report the remaining issues.
- After the user requests a change at the card: rebuild, validate again, new card.

## Authoring rules that behave as expected

Use these when writing or reviewing `cfg_data`. Items marked **convention** are this skill's choices, not platform requirements; apply them and say so when you do.

**Shape.** **Convention:** author canonical definitions. Put `"stage_attribute": null` (or the stage attribute name) in `cfg_data` and `enforced_on` on every rule. Canonical definitions are checked structurally at save, so mistakes surface at save rather than at publish (§6.1), and conditions only work in canonical rules (§6.5). Never send root `mode`, `rule_set_slug`, `rule_slug` or `resolution_mode` (retired or rejected, §6.3, §6.4).

**`enforced_on` on topic rules (gate a topic rule on conditions).** A topic rule (`topic` + `output`) with no `enforced_on` (and no `operations` / `outputs`) is a legacy-topic rule, and its `criteria.conditions` must be empty: any condition fails at save (`CONDITION_ATTRIBUTE_REQUIRED` in a legacy definition, `INVALID` "canonical {left, op, right} condition shape is unsupported on legacy-topic rules…" in a canonical one) and at publish (§6.5, §6.9). Adding `enforced_on` (domain-wide: `all_transactions`) makes it a canonical rule: its `{left, op, right}` conditions pass save and publish, and topic selection evaluates them (§6.1, §6.7, §14.8). The platform's own editor writes `"enforced_on": "all_transactions"` on every rule it creates. `enforced_on` and `operations` play no part in topic selection itself (§6.13). Don't add `outputs` to a topic rule. In a canonical definition `topic` and `output` are **not checked** at save or publish (§6.4), so check them yourself against the topic table below.

**`enforced_on` values** (§6.4): `all_transactions` (default), `stage_transitions`, `forward_stage_transitions`, `backward_stage_transitions`. A domain-wide definition (`stage_attribute` null, absent or blank) allows only `all_transactions`. **`operations`**: array of `insert`, `update`, `upsert`, `delete`; absent or `[]` = every operation; `upsert` also matches a rule listing `insert` or `update` (§6.13).

**`mode`: always set it explicitly** (**convention**; platform default `merge`, §6.4). What it does when several current publications hit the same thing (§6.13):
- **Topic rules**, every topic except `form_selection`: `merge` adds the rule's contribution. A `replace` rule is **skipped** when a higher-ranked rule has already contributed to the topic; otherwise it applies and **every lower-ranked rule of that topic is ignored**. So `replace` takes effect only when no higher-ranked matching rule has contributed yet: to make it override, give it the highest `priority`. `form_selection` ignores `mode`.
- **Rules with `outputs`** (field state): `merge` overwrites earlier `fields` values property by property, and its `enforcement` entry for an attribute replaces the earlier one. `replace` replaces **everything** collected so far (`fields` and `enforcement`).
- The topic pool is every rule with that `topic` from **every** current publication for the domain, whatever its stage attribute (§6.13).

**`priority`** (§6.4, §6.13, §14.10). **Convention:** set a plain integer on every rule.
- Topic selection ranks **higher first**: `priority` descending (absent counts as `0`), then number of conditions descending, then rule set slug, then position in `rules`.
- Rules with `outputs` apply in **ascending** `priority` (rules without one come after every rule that has one, `0` included), then by rule `slug`. Later rules overwrite earlier ones under `merge`, so a higher number wins there too.
- `form_selection`: a single winner (highest `priority`, then most conditions); a rule with `priority` below `-1` never wins.
- Danger: not validated at save or publish. On a topic rule, a value that is not a plain integer (`1.5`, `10.0`, `"high"`, beyond 32-bit) makes **every topic of the domain** resolve to its empty default. A non-numeric value on any rule with `outputs` makes their evaluation fail wherever the rule set applies.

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

**Topics and their `output`** (§6.4, §6.8, §6.13):
| `topic` | `output` | Combining |
|---|---|---|
| `field_rules` | array of `{attribute, visible?, required?, enabled?, picklist?}` | per attribute the best-ranked rule wins; lower ones only fill unset properties |
| `action_selection` | array of action slugs or `{slug, override_field_state?}` | union, de-duplicated by slug |
| `data_extension_selection` | object or array of `{dex_slug, ordinal?, required?, active?, visible?, enabled?}` | one entry per `dex_slug`, best-ranked |
| `derived_values` | object or array of `{attribute, source_type?, value?, source?}` | one value per attribute, best-ranked |
| `related_records` | object | every matching rule adds an entry |
| `form_selection` | object with `form_slug` | single winner; `null` when none |
| `template_selection` | object or array of `{slot_name or name, ordinal?, template_slug?, …}` | grouped by slot, best-ranked per ordinal |
`picklist_selection` is retired. An `output` of another shape is skipped for that rule.

**`outputs`** (canonical, §6.6): `field_state` `{ fields: { <attr>: {visible?, required?, enabled?, picklist?} }, enforcement: { <attr>: { required|enabled|picklist: {enforcement_mode: "block"|"warn"|"report", message?} } } }` (no `visible` under `enforcement`); `related_records` (array of `{steps:[…]}`); `derived_values` (array of `{attribute, value: <operand>}`).

## Shared mechanics

- **Success envelope:** `{data, meta, status, error:false, message?, pagination?}`. **Error envelope:** `{data:null, meta, status, error:true, message, details?, error_code?}`. `details` is an entry list, request issues `[{field, message, code}]`, or a diagnostic string (don't parse it).
- **Mixed spelling, kept as is:** reads return camelCase (`cfgData`, `fullPath`, `aclRequired`); writes take and return snake_case (`cfg_data`, `full_path`, `acl_required`); list arguments are camelCase (`pageSize`, `slugContains`, `sortModel`). When you turn a read into an update, copy `cfgData` into `data.cfg_data`.
- **update is a full resubmission:** send `id`, current `slug`, `item_type`, and the **complete** `cfg_data`; other `data` keys are patched (absent keeps). An `update` on an id that does not exist **creates** a new rule set with that id (§8.5): always take `id` from `get_by_slug`.
- **Publish scope** (§9.1): the publication is keyed by `domain` (used exactly as stored, **not trimmed**: `" order"` ≠ `"order"`) and `stage_attribute` (trimmed; blank = domain-wide). Only one rule set can be current per scope; all domain-wide rule sets of a domain share one scope. Publishing archives this rule set's current publication first; on `RULE_SET_SCOPE_CONFLICT` the new one is not created, so the rule set is left with **no current publication** until a later publish succeeds. Publish has no idempotency: every success creates the next version.

## Workflows

### Find and read a rule set
1. Slug known → `get_by_slug`. Id known → `get`. Otherwise `list` with `search` (and `filterModel` on `enabled` if they want active ones only).
2. Summarize `cfgData` in plain words: domain, scope, each rule's kind, mode, priority, conditions. Say that reads cannot show whether or which version is published (§1).

### Create a rule set
1. Gather: slug, name, domain, scope (domain-wide or a stage attribute), each rule's intent. Ask for anything only the user knows (attribute names, form or action slugs) before building.
2. Build `args.data`: `slug`, `item_type: "rule_set"`, `name`, `cfg_data` with `slug` = `data.slug`. Apply the Authoring rules (explicit `mode`, `priority`, `enforced_on`). Review expressions and topic outputs yourself.
3. Validate, only if the live tool lists `validate_schema` (otherwise step 4): `validate_schema_as: "create"` with the exact `create` args. Rejected → fix mechanical issues; ask before changing user values; validate again; after 3 rounds stop and report. Passed → step 4.
4. ⚠️ Card "New rule set", with the validation result → Review card (render, then wait). Change requested → back to step 2.
5. `create` with exactly those args. On error: report, propose a fix, back to step 3. Never retry unasked.
6. Report `id`, `slug`, `version` from the result. Say it is saved, **not published**. Offer: Publish a rule set.

### Update a rule set
1. `get_by_slug` → take `id`, current `slug`, `cfgData`, `enabled`.
2. Apply the change to a copy of `cfgData`; build `{ id, data: { slug, item_type: "rule_set", cfg_data: <complete> } }` plus any item fields being changed.
3. Validate, only if the live tool lists `validate_schema` (otherwise step 4): `validate_schema_as: "update"` with the exact `update` args. Same fix rules as Create step 3.
4. ⚠️ Card "Update", rows show the rules after the change, and the settings line says which rules changed → Review card (render, then wait).
5. `update`. On error: report, propose a fix, back to step 3.
6. Report the new `version`. Say the published version is unchanged until it is published again (§8.5). Offer: Publish a rule set.

### Disable a rule set (soft_delete)
1. `get_by_slug` → `id`, `slug`, `cfgData`.
2. Validate, only if the live tool lists `validate_schema` (otherwise step 3): `validate_schema_as: "update"` with `{ id, data: { slug, item_type: "rule_set", cfg_data: <stored cfgData> } }`, because `soft_delete` re-validates the stored definition and fails if it no longer passes (§8.6). If rejected, explain that disabling needs a valid `cfg_data` in the body and offer to fix it.
3. ⚠️ Card "Disable", warning line: "Only disables the item. A current publication stays current and keeps applying; nothing here unpublishes it." → Review card (render, then wait).
4. `soft_delete` with `{ id }` (plus `data.cfg_data` only if step 2 required a fix the user approved).
5. Report `enabled: false` and the new `version`. Say: it is still readable and listed, its slug stays taken, it can still be published, and its current publication (if any) **stays current** (§8.6, §14.3). To re-enable: `update` with `enabled: true`.

### Publish a rule set
1. `get_by_slug` → the **stored** definition (publish sends nothing else; §9.1). If the user just saved, use the saved result.
2. Pre-check the stored definition: validate, only if the live tool lists `validate_schema`, with `validate_schema_as: "update"` and `{ id, data: { slug, item_type: "rule_set", cfg_data: <stored cfgData> } }`. Also check by reading what publish requires and validate_schema doesn't: `cfg_data.slug` = item slug, nonblank `domain`, `rules` array, no root `mode`, every rule has a nonblank `slug`, domain-wide → `enforced_on` only `all_transactions` (§6.9). A legacy definition that saved cleanly can still fail here. Found a problem → offer Update first.
3. ⚠️ Card "Publish" built from the stored definition: `version`, `domain`, scope, rules. Warning line: "Becomes the current version for {domain} · {scope}. If another rule set is already current for this scope, publish fails and this rule set is left with no current publication." → Review card (render, then wait).
4. `publish` with `{ slug }`.
5. Success → report `pub_id`, `version`, `domain`, `stage_attribute`; tell the user to keep them, since no endpoint reads publication state back (§14.1). `RULE_SET_SCOPE_CONFLICT` → say plainly that this rule set now has **no current publication**, name the domain and stage attribute from the message, and ask how to proceed (the other rule set holds the scope; nothing in this tool unpublishes it). `RULE_SET_VALIDATION_FAILED` → list each `path` + `reason`, offer Update. Never retry unasked.

## User phrasing → call

| User says | Call |
|---|---|
| "show / open the order rules", "what's in rs-order-approval" | `get_by_slug` `{slug}` |
| "which rule sets do we have for orders", "find the approval rules" | `list` `{search: "order"}` |
| "only active ones" | `list` + `filterModel` `[{"field":"enabled","operator":"equals","value":true}]` |
| "is this valid?", "check before saving" | `validate_schema` `validate_schema_as: "create"` or `"update"` |
| "make po_number required when total > 10000" | create/update: rule with `outputs.field_state`, condition `gt` on `record.total_amount` |
| "show the large order form for big orders" | topic rule `form_selection` + `enforced_on: "all_transactions"` + condition |
| "this rule should override the others" | `mode: "replace"` + highest `priority` |
| "turn off / delete that rule set" | `soft_delete` (explain it only disables) |
| "make it live", "publish the order rules" | Publish workflow |
| "is it published?", "which version is live?" | not readable here (§14.1); only the publish response says |

## Pitfalls

- Save ≠ live: `create` / `update` never change the current publication; publish after every change you want applied (§8.5).
- Publish uses the **stored** definition, not what is on screen. Save first.
- `soft_delete` does not stop the rules applying, and disabled rule sets can still be published (§9.1 rule 2).
- `RULE_SET_SCOPE_CONFLICT` is not harmless: this rule set loses its current publication (§9.1, §14.4).
- Domain-wide rule sets of one domain all share a scope: two can't be current at once.
- Unknown `op`, unknown attribute, unknown condition id, typo in a form or action slug: all save and publish, then silently never match.
- A malformed `expression` or a non-integer `priority` passes every check and breaks the domain at runtime (§14.10, §14.11).
- Legacy definitions: conditions are impossible; `cfg_data.slug` and `domain` are optional at save but required at publish (§6.1).
- `update` with an unknown `id` creates a new rule set; the `version` you send is ignored.
- `preconditions` are checked for shape only; their runtime effect is not documented (§14.7). Don't promise what they do.
- Layer differences: the doc's error text says `_parameters.id`; the tool's key is `args.parameters.id`. `sortModel` / `filterModel` are structures in the tool, JSON strings on the wire. The tool rejects unknown `args` / `data` keys that the REST layer would drop.
