---
name: manage-process
description: Find, read, list, create, update, delete and publish Pivotly processes (config items of item_type process that bind one domain to its stage attributes and stages) and read their publication history and what names them through the MCP tool config-item_process, with a pre-publish checklist, a data.failed check after every publish (a failed publish answers HTTP 200), one published process per domain, and hand-offs to the rule-set, action and form skills. Use it whenever someone mentions a Pivotly process, process stages or a stage attribute, even without naming Pivotly, e.g. create a process for the orders domain, add a review stage, publish the order process, is the process live, will publishing remove a button, a button disappeared after a publish, my new action doesn't show up, why did the publish fail, delete the process, restore a deleted process, or errors such as Publish-time validation failed or DOMAIN_CONFLICT.
category: core
---

```skill
category: core
```

# Manage Pivotly processes

This skill drives the MCP tool `config-item_process`. Platform facts cite the internal process API reference (revision 2026-12-16) by `§`; that document is not shipped with this skill, so the `§` numbers are citations only and everything a caller needs is written here. `T1`–`T10` cite the tool's own rules. `K1`–`K35`, `P1`–`P3`, `P5`, `P6`, `P8` and `S1` are this skill's rules.

## Safety / confirmation policy

- **Confirm before every write.** `create`, `update`, `publish` and `soft_delete` run only after the user's yes on the exact payload shown on that operation's Review card: one card, one yes, one call. Every ⚠️ step renders the Review card with `show_widget`; Markdown only when that tool is unavailable. Reads (`filter`, `get_by_slug`, `get`, `list`, `where_used`, `list_publications`) and `validate_schema` need no card.
- **One stage, one gate.** Saving (`create`, `update`) and publishing (`publish`) are separate stages. Never advance a stage unasked: "create X" ends at the saved result, and the skill then *offers* the publish. "Create and publish X" said in one breath is still two gates: the publish card comes only after the saved result is on screen, and it is built from the stored process (K19), never from the create payload. A yes covers one call, never a chain.
- **K1 · Only `config-item_process` writes a process.**
  - The checks of K13 and K18 read, and never write, through `config-item_domain`, `config-item_form`, `config-item_rule-set`, `config-item_action` and `config-item_functional-area`.
  - Never call the REST API, build URLs or use curl; REST paths are citations only. Never ask for or send tokens, keys or hosts.
- **K2 · Never guess ids, slugs or area codes.**
  - An `id` only when a tool result in this conversation returned it; a slug only when the user stated it or a result returned it; an `area` code only from `list_published` (K13).
  - A name that matches several processes, or none → show them and ask; never pick one.
- **K3 · Read before update; keep every key.**
  - `get` the id in this conversation before any `update`: an update to an unknown id creates a new process with that id (the id of a deleted process included) (§8.6). After an update, `meta.action` `insert` means that happened: say so.
  - To change only item fields (name, description, enabled, area), leave `cfg_data` out (T4).
  - To change the definition, take `data.cfgData` from the read, apply only the change, and send the complete object as `data.cfg_data`, with `data.slug` from the read; keep every key you are not changing. Validate it first with `validate_schema` as `create` (T5).
- **K4 · Saving is not publishing: say so.** A save changes only the draft; the runtime reads the domain's publication, which a save leaves unchanged (§8.6); a new publication comes only from a successful publish (§9.1). Every save report says so, and says the publication is unchanged.
- **K5 · A failed publish is not an error result.** Always read `data.failed` before saying anything about a publish's outcome: a refusal of the publish itself answers HTTP 200 like a success, and the tool returns that answer as it is, not as an error result (§9.1; T2). Report a failed publish as "Not published", never as done; a refusal that arrives as an HTTP error instead (a missing route permission, a locked process: 403, §9.1) is reported the same way (K25).
- **K6 · `enabled: false` never takes a process offline.** `update` with `enabled: false` is a label only: a save leaves the current publication unchanged (§8.6), and a process with `enabled: false` still publishes like any other (§8.7, §9.1). Never offer it as a way to stop a process. There is no off switch: `soft_delete` removes the process with its live publication and its item grants; a restore brings it back under the same id and slug, with `enabled: false`, unpublished and without its item grants, and this tool can't restore (§8.7, *Deleted processes*; K33). When the user asks to turn a process off, explain this and let them decide; the delete card comes only through K30, when the user asks for a delete, never as the answer to "turn it off".
- **K7 · Never drop a key from a read silently.** If the tool refuses a key that came from a read (for example `_runtime`), show the user the key and its value and ask before removing it (§6.2).
- **⚠️⚠️ K30 · The delete (`soft_delete`).** It removes the process, its current publication for every domain and the rules compiled from it, every item grant on it and its own where-used entries (§8.7). It stays ⚠️⚠️ with the typed slug: this tool can't restore and the Portal has no screen for deleted items (K33), and a restore brings back neither the live publication nor the item grants (§8.7), so for this skill's user the delete is in effect final. Only on an explicit request naming one process, with `where_used` read before the card (K34), the ⚠️⚠️ card and then the typed slug (workflow W9). Never call it disable, deactivate or archive, never call it permanent, and never say it can't be undone; never present the restore as an easy undo: it is through the platform's API, not from this tool (K33).
- **Irreversible calls: `confirm_irreversible` (hard rule).** The server refuses `soft_delete` unless `confirm_irreversible: true` sits next to `operation` (top level, beside `operation` and `args`, never inside `args`). Put the flag only on the one `soft_delete` call the user approved on its card and confirmed with the typed slug, never on any other call. A refusal that names `confirm_irreversible` means nothing was sent: nothing changed.
- **Never**, in short: write without the yes on its card; publish without the K18 checklist; publish over a live action that check 6 finds without naming it on the card and getting the user's choice; claim a publish succeeded without reading `data.failed`; offer `enabled: false` as a way to stop a process; delete in bulk or on an inferred match; run `validate_schema` as anything but `create`; send an `fa-` slug in `area`; require the `prc-` prefix; offer an action on a locked row; answer a restore request with a write, a URL, a REST call or a new process on the same slug (K33); offer to change the items that name a process as part of its delete (K34); describe rules, actions, layouts, options, the domain, app pages, roles or record work instead of handing off (K27, K32).

## Review card

Every ⚠️ step shows this card and waits for the reply. Never call the tool before it. One card per operation, the delete included (K8).

**Render procedure (required, in this order):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]` (platform `desktop` unless the client is mobile), silently.
3. Call `show_widget` with the HTML card below and a specific `title` such as `review_create_process_order_intake`.
4. End the turn. Don't restate the card in prose (one short line at most, e.g. what happens on yes). Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback. Never put `<details>` or HTML in the fallback.

Ask for every open value before the card: a card never shows a `<placeholder>`. A yes approves exactly the payload on the card; a requested change means rebuild, validate again where it applies, and show a new card.

**K8 · One card per operation,** icon `ti-route`:

| Operation | Title · subtitle | Settings line | Warning line | Button |
|---|---|---|---|---|
| `create` | `name` · "New process · {description or slug}" | "For domain {target_domain} · {n} stage attributes · {n} stages{ · record source {type}}{ · areas {codes}}" | "Not published yet. The slug {slug} can't be changed later. A domain has one published process: if another process holds {target_domain}, publishing this one fails." | "Create process ↗" |
| `update` | `name` · "Update · version {v} → {v+1}" | as `create` | "The publication doesn't change until you publish again." When `cfg_data` is sent: "Replaces the whole saved cfg_data." When `target_domain` changes: "The publication for {old domain} stays live." | "Update process ↗" |
| `publish` | `name` · "Publish · saved version {v} for {target_domain}" | From `list_publications` (the doc's rule for the current publication) and K18's holder check: "Replaces the domain's current publication (version {p})" when this process's publication for {target_domain} is live; "{target_domain} has no published process yet" when no process holds it; "{holder slug} holds {target_domain}: this publish is refused while it does" when another process holds it | "If a late publish-time check fails, {target_domain} is left with no published process until a publish succeeds." When K18's check 6 finds any, first: "⚠️ This publish removes {n} live action(s): {names}. Their buttons disappear from records at once." | "Publish process ↗" |
| `soft_delete` | ⚠️⚠️ icon `ti-trash`, title "Delete process · {slug}", subtitle `{name} · {slug}` | — | From the history read before the card and K35, one of W9 step 3's two texts: the process holds a live publication ("{each domain it holds live} has no published process until a process is published for it. …"), or it holds none ("It holds no live publication, so no domain's publication changes. …") | "Delete process ↗" |

The `create` card also carries the S1 `unknown` warning when the slug check returned it. The delete card's summary rows are K30's (W9), "Still names it" from `where_used` read before the card (K34); after its button, the typed slug is asked in chat, with no button for it.

**K9 · Card summaries.**
- `create` and `update`: header "Stage attribute · stage" | "Details". One row per stage attribute (left: its `name`, else `attribute`; right: "column `<attribute>` · main · `<n>` stages"), then one row per stage in order (left: "  stage `<name>`"; right: "slug `<slug>` · order `<ordinal>` · final"), then one row each for the record source, every related domain and the settings, when present. ("main" only on the `primary: true` entry; "final" only on a `terminal: true` stage.)
- `update`: add " · new", " · changed" or " · removed" to each row that differs from the stored draft, and list removed rows too.
- `publish`: "Setting" | "Value"; rows Slug, Saved version, Target domain, Current publication (from `list_publications` by the doc's rule for the current publication, §9.2, or "none"), then one row per K18 check.
- `soft_delete`: "Setting" | "Value"; rows Slug, Domain, Live publication, Still names it, What goes, What stays (K30, K34).

**K10 · Plain words** (the visible summary and All settings only; the Markdown preview and the JSON keep the exact names):

| Source value | Say |
|---|---|
| `target_domain` | for domain `<target_domain>` |
| stage attribute `attribute` | column `<attribute>` (the record column that holds the stage) |
| stage attribute `primary: true` | main stage attribute |
| stage `ordinal` | order `<n>` |
| stage `terminal: true` | final stage |
| `record_source.type` `domain_read` | records read from the domain (with `expands` joining related records) |
| `record_source.type` `data_view` | records read from data view `<slug>` |
| `record_source.parameters` | data-view parameters `<key>=<value>, …` |
| `related_domains.<alias>.role` `parent` / `child` / `peer` | related domain `<domain_slug>` as parent / child / peer |
| `settings` | settings `<key>=<value>, …` (stored as sent) |
| `area` | areas `<code>, …` |
| item `enabled: false` | Marked disabled · label only, stays live |

A value the table doesn't explain is shown under its own name and value, unchanged.

**K11 · All settings and the Markdown preview.**
- *All settings* groups: Identity (slug, name, description, full_path, parent_item_id, enabled, area, acl_required), Domain and stages (`target_domain`, each stage attribute with `name`, `attribute`, `primary`, and each stage with every key it sets), Record source (`type`, `slug`, each parameter, each expand with `fk_attribute`, `target_domain`, `alias`, `select`), Related domains (one row per alias with every key), Settings (one row per key), Checklist (publish only: each K18 result).
- *Markdown preview*: one table each for `stage_attributes` (`name`, `attribute`, `primary`, then any other key), stages (stage attribute `attribute`, `slug`, `name`, `ordinal`, `terminal`, then any other key), `related_domains` (alias, `domain_slug`, `fk_attribute`, `role`, `alias`) and `record_source.expands`, then one key | value table for the rest; "—" when unset.
- *JSON*: the exact `operation`, `args` (and, on the delete only, `confirm_irreversible`), pretty-printed, identical to what will be sent.

**Icon per object type** (Tabler outline, never `-filled`): process → `ti-route`; the delete → `ti-trash`.

**Summary column headers** (plain words, never API terms): create and update → "Stage attribute · stage" | "Details"; publish and delete → "Setting" | "Value".

**HTML card** (the `widget_code` for `show_widget`; theme colors only through CSS variables, font weights 400/500 only; one header pair, then one summary row pair per row). Keep the `<style>` block and the closing `<script>` exactly as written; fill only the `{…}` parts:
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
    <span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">{Column 1 header, e.g. Stage attribute · stage}</span><span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">{Column 2 header, e.g. Details}</span>
    <span style="color:var(--text-secondary)">{Row label}</span><span style="font-weight:500">{Plain details}</span>
  </div>
  <p style="font-size:13px;color:var(--text-secondary);margin:14px 0 0">{settings line, joined with ·}</p>
  {only if permanent / irreversible / affects existing data:}
  <p style="font-size:13px;color:var(--text-warning);margin:6px 0 0">{warning, one line}</p>
  <div style="display:flex;gap:8px;margin-top:14px">
    <button onclick="sendPrompt('Yes, {operation} {target}')">{Verb} {object type} ↗</button>
    <button onclick="sendPrompt('I want to change something in {target}')">Request changes ↗</button>
  </div>
</div>
<details class="rc-panel"><summary>All settings</summary>
  {repeat per group:}
  <p class="rc-group">{Group, e.g. Identity}</p>
  <div class="rc-kv"><span class="k">{Label}</span><span>{plain value, or <code>exact_id</code>}</span>{…one label/value pair per setting}</div>
</details>
<details class="rc-panel"><summary>Markdown preview</summary>
  {one table per list in the payload, e.g. one row per stage attribute:}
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
Example of the visible part for a new process: header `ti-route` · "Request approval" · "New process · Stages of a purchase request."; header row "Stage attribute · stage" | "Details"; rows Status → "column `status` · main · 3 stages", "  stage Draft" → "slug `draft` · order 1", "  stage Submitted" → "slug `submitted` · order 2", "  stage Approved" → "slug `approved` · order 3 · final"; settings line "For domain requests · 1 stage attributes · 3 stages"; buttons "Create process ↗" and "Request changes ↗".

For the ⚠️⚠️ delete, the proceed button is "Delete process ↗", and the typed-slug confirmation is asked in chat after the click, with no button for it.

**Markdown fallback (only when the render procedure can't run):**
> **{Target display name}**
> {What happens} · {description}
>
> | Stage attribute · stage | Details |
> |---|---|
> | {Row label} | **{Plain details}** |
>
> {settings line} · {warning, if any}
>
> Reply **yes** to {verb} {object type}, or **show settings** / **show markdown** / **show JSON** to see more.

On request: settings as a two-column Markdown table (Setting | Value), markdown as rendered Markdown tables with exact names in backticks, JSON in a fenced ` ```json ` block.

## Mental model

- A **process** is a config item (`item_type: "process"`) that binds one **domain** (`cfg_data.target_domain`) to its **stage attributes** (record columns that hold a stage, each with its stages), optional **related domains** keyed by alias, a **record source** (the domain itself, optionally joined, or a data view) and free-form **settings** (§1, §6.2–§6.6).
- What you do with it: find and read it; create and update its saved draft; publish it; read its publication history; read what names it; delete it.
- **Identity:** the `slug` can't be changed (no rename, §6.12) and is unique across all live config items; a deleted item's slug is free again (§6.12). The `id` is a UUID the platform sets. Each save sets `version`: a create gets 1, or the slug's next version when the slug has saved history (a deleted item's, for example); an update normally adds 1; the last write wins (§6.12, §8.6).
- **Lifecycle, in the doc's words:** saved process (draft, version n) → **publish** → a **publication** for its `target_domain`, holding copies of the process and of what its domain's saved rule sets name (§6.8). A domain has at most one current publication, so at most one published process (§1). The record runtime reads the publication, never the draft (§6.8). **Delete** removes the process, its current publication and compiled rules, its item grants and its own where-used entries; its saved history, its publication history and a log entry of the delete stay. It can be restored through the platform's API, not from this tool, under the same id and slug with `enabled: false`, unpublished and without its item grants; until then its slug is free (§1, §8.7, *Deleted processes*; K33).
- **What names a process:** actions, app pages, forms and event rules name it by its slug, packages carry it and job schedules run it; `where_used` lists them, and none of them stops a delete (§1, §8.8; K34).
- Rule sets, forms and actions are not listed in a process: publish finds them through the domain's saved rule sets (§6.8).

## Prerequisites

- A signed-in Pivotly connection. The tenant comes from the MCP request's `x-tenant-id`; request headers are not tool inputs, and the tool sends no `x-app-slug` or `x-run-identity-token`. Never ask for or send tokens, keys or hosts (K1).
- Permission Codes (§3.3): `process.view` (reads, `where_used` and the history; `form.view` also opens the history), `process.create` (the platform's restore needs it too, K33), `process.edit`, `process.delete`, `process.publish` (`form.publish` also passes the publish route check, §3.5); manage on the process to change `acl_required` (a manage grant, or `acl.manage`; on a restricted process a manage grant or `acl.override`, §6.11). A restricted process also needs the matching item grant (§3.4).
- Publishing needs, in saved data: a non-empty `cfg_data.target_domain`, that domain published, and no other process published for it (§9.1).

## Tool: `config-item_process`

Input: `{ operation, validate_schema_as?, args?, confirm_irreversible? }`. Results are the raw API response (envelope `{ data, meta, status, error, message?, pagination? }`, §4).

| Property | Type | Required | Default | Notes |
|---|---|---|---|---|
| `operation` | string enum: `filter` \| `get_by_slug` \| `get` \| `list` \| `create` \| `update` \| `soft_delete` \| `where_used` \| `publish` \| `list_publications` \| `validate_schema` | yes | — | Which operation to run |
| `validate_schema_as` | string enum: `create` | with `validate_schema` only | — | The operation whose input checks run on `args`; refused with any other operation (T5) |
| `args` | object | no | `{}` | The operation's API-level fields (table below); unknown keys are refused |
| `confirm_irreversible` | boolean | for `soft_delete` only, and must be `true` | — | Top level, beside `operation`; only on the one approved delete call; refused on every other call |

**Operations**

| Operation | § | Side effects | `args` |
|---|---|---|---|
| `filter` | §8.1 | read | `itemType` ! (`"process"`); exact-match `id`, `slug`, `name`, `description`, `fullPath`, `createdBy`, `modifiedBy`, `parentItemId` (strings; ids are UUIDs), `version`, `depth` (whole numbers), `enabled`, `isDeleted` (JSON booleans); `page` (≥ 1, default 1), `limit` (0–100, default 25), `include_locked` |
| `get_by_slug` | §8.2 | read | `slug` ! (1–100 characters, exact, case-sensitive) |
| `get` | §8.3 | read | `id` ! (UUID) |
| `list` | §8.4 | read | `fetchType` (`paginated` default \| `list`), `page` (≥ 0, default 0), `pageSize` (1–100, default 25), `sortModel`, `filterModel`, `slugContains`, `search`, `area` (one code), `unclassified`, `include_locked` |
| `create` | §8.5 | ⚠️ writes a new process: version 1, or the slug's next version when the slug has saved history (a deleted item's, for example; §6.12); never publishes | `parameters` (no `id`), `data` ! |
| `update` | §8.6 | ⚠️ writes the saved process, normally version + 1 (§6.12); never publishes; an unknown id creates (a deleted process's id included) | `id` !, `parameters` (`id` = `args.id`), `data` ! |
| `soft_delete` | §8.7 | ⚠️⚠️ deletes the process with its current publication for every domain, the rules compiled from it, its item grants and its own where-used entries; a restore, through the platform's API and not this tool, brings back neither the publication nor the grants (K33); needs `confirm_irreversible: true` | `id` ! only (T1; `force` is refused) |
| `where_used` | §8.8 | read: the items that name the process | `id` ! only (UUID, a process id; T10) |
| `publish` | §9.1 | ⚠️ crosses to live: stores a new publication for the domain | `processSlug` ! (1–100 characters) |
| `list_publications` | §9.2 | read | `process_slug` ! (non-empty, exact; T3) |
| `validate_schema` | — | read; writes nothing | `create`'s args, with `validate_schema_as: "create"` |

`include_locked` and `unclassified` take a JSON boolean or one of `true`, `1`, `yes`, `on`, `y`, `enabled`, `false`, `0`, `no`, `off`, `n`, `disabled` (any letter case). `sortModel` is `[{ field, sort: asc | desc }]`; `filterModel` is a bare item array or `{ items, logicOperator, quickFilterValues, quickFilterLogicOperator }`; the tool JSON-encodes both (§5; see Shared mechanics).

**`args.data` for `create` and `update`** (§6.1, §8.5, §8.6):

| Field | Type | Create | Update | Notes |
|---|---|---|---|---|
| `slug` | string 1–255 (platform: 1–128) | ! | ! (the stored slug) | `^[a-z][a-z0-9_-]{0,127}$`, not starting `sys_`, not used by a live config item (a deleted item's slug can be used, §6.12); keep ≤ 100 (K12) |
| `item_type` | `"process"` | ! | ! | |
| `cfg_data` | object | ! (`{}` saves, but can't publish without `target_domain`) | optional: absent keeps the stored one; sent replaces it whole; `null` refused (T4) | §6.2–§6.6; see Building a process |
| `name` | string ≤ 255 | default: the slug | absent keeps; `""` → 400 `INVALID` (`REQUIRED`) | |
| `description` | string ≤ 1000 or null | default `null` | absent keeps; `null`/`""` clears | |
| `parent_item_id` | UUID string | optional | absent keeps | |
| `full_path` | string ≤ 500 | default: the slug | absent keeps; `""` → 409 `23502` | |
| `enabled` | boolean or null | default `true` (`null` → `true`) | absent keeps; `null` → 409 `23502` | a label only (K6) |
| `area` | string array | default `[]` | absent keeps; array replaces; `[]` clears | functional-area codes (K13) |
| `acl_required` | boolean | leave out (`true` is refused) | a change needs manage | K15 |
| `acl_grant` | object `{ role_id, manage: "allow", view?, execute?, edit?, publish?, delete? }` | refused before the call (T9) | read only when `acl_required` turns `false` → `true` | K15 |
| `version` | integer | never send (ignored) | never send (ignored) | K15 |
| `id` | UUID string | refused | optional, must equal `args.id` | |

**Output shapes and the fields that matter**
- Reads (`filter`, `get_by_slug`, `get`, `list`): rows with **camelCase** keys (§6.10): `id`, `slug`, `name`, `description`, `version`, `enabled`, `fullPath`, `cfgData`, `area`, `aclRequired`, `createdAt`, `modifiedAt`, `createdByIdentity`, `modifiedByIdentity`, … `get_by_slug` and `get` add `published_area` (`null` = no current publication; a list, `[]` included = one exists) and `access` `{ acl_required, can_view, can_edit, can_execute, can_publish, can_delete, can_manage }`. `list` adds `pagination { page, page_size, total_records }`. Locked rows: K31.
- Saves (`create`, `update`): the saved row with **snake_case** keys (`id`, `slug`, `version`, `cfg_data`, …); `meta` `{ action: "insert" | "update", id, slug, version, item_type }`; `create` answers 201, and its `meta.version` is 1 for a slug with no saved history, otherwise the slug's next version (§8.5, §6.12). `meta.access_lost: true` with `message` `Saved. You no longer have access to this item.` when an `acl_required`, `acl_grant` or `area` change removed the caller's view (§8.6).
- `soft_delete`: `data` `{ id, item_type, slug, version }` (`version` = its last version), `message` `delete`, `meta.cleaned` counting what went: `pe_rule_criteria_b` (compiled rule conditions), `pe_rules_b` (compiled rules), `cfg_process_pub_b` (current publications, every domain), `cfg_refs_b` (its own where-used entries), `iam_acl_b` (item grants); `meta.log_id` (the delete's log entry); `meta.warnings` (the items that still name the process, entries shaped as `where_used`'s, `[]` when none); `meta.hidden_warn_count` (items naming it left out because the caller may not view them); `meta.hidden_refuse_count` `0` and `meta.forced` `false` for a process (§8.7).
- `where_used`: `data.dependents[]`, ordered by `from_type`, `from_slug`, `ref_type`, `[]` when nothing names the process; each entry `{ from_type, from_slug, name, ref_type, sources, published, refuse }` (`from_type` `action`, `app_page`, `event_rule`, `form`, `package` or `job_schedule`; `from_slug` is the id for a package or a job schedule; `name` `null` for those; `published` `true` only for a form that has a publication; `refuse` always `false`); a locked entry has no `name` and no `sources` and carries `locked` `{ restricted_by, can_override_access }`; `meta` `{ action: "read", id, item_type, slug, dependent_count, hidden_count }` (§7.5, §8.8). Any live config item's id is read, and `meta.item_type` names the item read: pass a process id (T10).
- `publish` success: `message` `Process "<slug>" published successfully (version <n>).`; `data.status` `valid`; `data.publish_response` `{ status: succeeded | succeeded_with_warnings, publication_id, process_slug, checked_at, duration_ms, summary, issues }` (`issues` are warnings); `data.component_manifest`, `data.rule_sets`, `data.stage_attributes`, `data.related_domains` (§9.1). Refused: `data` `{ process_slug, error_message, failed: true, errors? }`, `error: false`, `status` 200.
- `list_publications`: entries newest first, no paging: `id`, `process_slug`, `domain`, `version`, `status` (`complete` = a publication, `error` = a failed attempt), `error_message`, `published_status` (`current` on every publication entry, superseded ones included; `archived` on every failure entry), `published_at`, `published_by`, `component_manifest`, `stage_attributes`, `related_domains`, `cfg_snapshot`, `acl_required`, `area` (§9.2). No field marks the live one: K22.

**Errors → next action:** see Errors (K23–K26) and the validator issues below. Never retry a write automatically.

**Examples**
```json
{ "operation": "get_by_slug", "args": { "slug": "request-approval" } }
```
```json
{ "operation": "list", "args": { "search": "request", "fetchType": "list" } }
```
```json
{ "operation": "create", "args": { "parameters": {}, "data": {
  "slug": "request-approval", "item_type": "process", "name": "Request approval",
  "description": "Stages of a purchase request.",
  "cfg_data": {
    "target_domain": "requests",
    "stage_attributes": [ { "name": "Status", "attribute": "status", "primary": true, "stages": [
      { "slug": "draft", "name": "Draft", "ordinal": 1 },
      { "slug": "submitted", "name": "Submitted", "ordinal": 2 },
      { "slug": "approved", "name": "Approved", "ordinal": 3, "terminal": true } ] } ] } } } }
```
→ `meta` `{ "action": "insert", "id": "3d2b9f4e-…", "slug": "request-approval", "version": 1 }` (1 here because the slug has no saved history; otherwise the slug's next version, K17).
```json
{ "operation": "update", "args": { "id": "3d2b9f4e-8c1a-4e6b-9f2d-7a5c1e8b4d60",
  "data": { "slug": "request-approval", "item_type": "process", "description": "Purchase request stages." } } }
```
```json
{ "operation": "publish", "args": { "processSlug": "request-approval" } }
```
→ refused: `{ "data": { "process_slug": "request-approval", "error_message": "Domain must be published before its process.", "failed": true }, "status": 200, "error": false }`.
```json
{ "operation": "list_publications", "args": { "process_slug": "request-approval" } }
```
```json
{ "operation": "where_used", "args": { "id": "3d2b9f4e-8c1a-4e6b-9f2d-7a5c1e8b4d60" } }
```
```json
{ "operation": "soft_delete", "args": { "id": "3d2b9f4e-8c1a-4e6b-9f2d-7a5c1e8b4d60" }, "confirm_irreversible": true }
```

## validate_schema

- **What it is:** a read-only operation of the tool that writes nothing and calls no endpoint. With `validate_schema_as: "create"` (its only accepted value, T5) it runs exactly `create`'s input checks on the `args` given. No card, no approval, no stage crossed; it sits with the reads.
- **Only if the live tool lists it.** Check the tool's input schema as the client shows it now (its `operation` enum). If `validate_schema` isn't there, or a call is rejected because `operation` doesn't accept it, skip every validation step for the rest of the conversation and go straight to the Review card. Never report that as a payload problem.
- **Inputs:** `operation: "validate_schema"`, `validate_schema_as: "create"`, `args` = the exact `create` args. Leave tool-level parameters out (`confirm_irreversible`).
  - Before a `create`: exactly the args `create` will be sent.
  - Before an `update` that changes the definition: as `create`, with the complete new `cfg_data` and the stored slug (T5): `{ "data": { "slug": "<stored>", "item_type": "process", "cfg_data": { … }, … } }`, leaving out `id`, `parameters.id`, `acl_grant` and `acl_required` (create takes `acl_required` only as `false`, §8.5). It still requires `cfg_data`, so an update of item fields only (no `cfg_data`) goes straight to its card.
  - Never run it as `update`: the tool accepts `create` only.
- **Passed** (the result text starts with `validation: passed`): show the Review card for the same args. The card may carry one muted line from the result's `not_checked`, e.g. "Checked before saving · uniqueness, published area codes and permissions are decided when it saves".
- **Rejected** (an error listing each issue with its path): no card. Fix mechanical issues yourself (a missing key with a documented default, your own type or format mistake). A fix that changes a value the user gave, or what they asked for (their slug, a stage, a stage attribute's column, the domain), is shown in plain words and asked first; values only the user knows are asked the same way. These are questions about content, not the write approval; the card still follows. Then validate again. After 3 failed rounds, stop and report the remaining issues.
- **The approval stays.** A pass never replaces the user's yes on the card. A change asked for at the card → rebuild, validate again, new card.
- **The write can still be refused.** Slug uniqueness, published area codes, permissions, and everything publish checks are decided when the save or publish runs. Keep the normal error handling; never retry a write automatically.

## Building a process

- **K12 · Slugs (P5).** Keep a slug ≤ 100 characters so `get_by_slug` and `publish` can use it (one of 101–128 characters saves, §2). `prc-` is only the Portal's suggestion: never add or require it (§6.12). At create, confirm the slug with the user: it can't be changed later, before or after the first publish (§6.12). A slug a deleted item had is free again: a create with it is saved at that slug's next version, not version 1 (§6.12, §8.5). When the user says the slug was a deleted process's, say so before the card; when a create answers with a version above 1, say after it that an earlier item had this slug (§6.12). Either way: the new process is another process, with its own id; the items that still name the slug as a process now name it (§8.8); the publication history by that slug also shows the earlier process's entries (K35); and a deleted item with this slug can't be restored while this process holds it (§6.12, §8.7).
- **K13 · Functional areas (P6).** `area` holds the codes of published, active functional areas, never their `fa-` slugs (§6.11). Take them from `config-item_functional-area` `list_published`, each area's `code`; offer that list when nothing matches. On update, send the whole list. `FA_NOT_PUBLISHED` → offer the published codes; for a stored code the user didn't send, offer to remove it or to send `[]`. "put this process in the Sales area" → `list_published` → the `code` → update with `area`. A refused area change of a process in a restricted area (403 `ACCESS_DENIED`, §6.11) → name the restricted area, from the refusal's message or its `meta.restricted_area`, and, where the refusal's `meta.managing_roles` lists them, the roles that manage it.
- **K14 · A rule set's `stage_attribute` is the record column.** A stage-specific rule set's `stage_attribute` must hold the stage attribute's `attribute` (the record column), not its `name`: a rule set scoped to a stage attribute applies to record writes only when its `stage_attribute` equals, exactly and case-sensitively, the `attribute` of an entry in the domain's current publication, so one naming the display name doesn't apply to them; domain-wide rule sets always apply (§6.4). When a stage attribute is added or its `attribute` changes, tell the user which value their rule sets must carry. Writing the rule set is manage-rule-set's.
- **K15 · Authoring conventions.** Leave `acl_required` out on create (`true` is refused, §6.11) and on update unless the user asks. `create` never carries `acl_grant`. To restrict a process, create it first, then make one `update` that sets `acl_required: true` with `acl_grant`: a role with `manage: "allow"`, plus the actions the user confirms for that role (§6.11). The grant's role must be a live platform role (§6.11): read it with `admin_roles-permissions` `list_my_roles`, whose rows carry `roleScope` (`roles-permissions.md` §6.3), and use it only when `roleScope` is `platform`. A role whose `roleScope` is `app` or `tenant` can't take the grant: say so before the card, naming the role and its scope, and ask for a platform role instead of sending the update. A role these rows don't show: ask the user to confirm it is under Platform Roles in the Portal's Roles screen before the card. That update needs manage on the process, and the grant replaces all six actions of the role's existing grant on the process, so actions not sent become empty (§6.11). Never send `data.version` (ignored). Before every validation, walk the `cfg_data` rules below: fix what you can, ask about the rest.

**`cfg_data` rules** (§6.2–§6.6; error codes as the save returns them in `details[]`):
- `cfg_data` is an object. No key is required at save; `target_domain` is required at publish. Unknown keys are stored as sent; keep them.
- `cfg_data.slug`, when set, equals `data.slug` exactly (`SLUG_DENORM_MATCH`). Leave it out unless the read had it.
- `_runtime` is reserved for the platform: don't add it; if a read carries it and the tool refuses it → K7.
- `record_source` (object when present): `type` `domain_read` or `data_view` (`INVALID_RECORD_SOURCE_TYPE`); `slug` required when `type` is `data_view` (`RECORD_SOURCE_SHAPE_MATCHES_TYPE`); `expands[]` entries `{ fk_attribute, target_domain, alias, select[] }`, each of the first three non-empty; `parameters` only with `type` absent or `data_view` (`RECORD_SOURCE_PARAMETERS_REQUIRES_DATA_VIEW`), keys `^p_[a-z][a-z0-9_]*$` (`INVALID_PICKLIST_PARAMETER_KEY`), values strings, literal or `${...}` (`TYPE`), and the only record reference allowed is `${record:id}` (`INVALID_RECORD_SOURCE_EXPRESSION`). At publish, a data-view record source must be published and its parameters declared by it, every required parameter without a default supplied (§6.3.1, §9.1).
- `stage_attributes` (array of objects): at most one entry with `primary: true` as a JSON boolean (`MULTIPLE_PRIMARY_STAGE_ATTRIBUTES`); `attribute` `^[a-z][a-z0-9_]*$` (`INVALID_STAGE_ATTRIBUTE_NAME`), and it names the record column; `name` is the display name. No entry with `primary: true` makes the process **headless**: a resolved record has no stage and lists no actions (§6.4). Say so before saving one.
- `stages[]` (per stage attribute): `slug` `^[a-z][a-z0-9_]*$` (`INVALID_STAGE_SLUG`), unique within the stage attribute case-insensitively (`DUPLICATE_STAGE_SLUG_WITHIN_ATTRIBUTE`); `name` display name; `ordinal` a whole number; `terminal` a boolean (final stage).
- `related_domains` (object keyed by alias `^[a-z][a-z0-9_]*$`, `INVALID_RELATED_DOMAIN_ALIAS`): each `{ domain_slug?, fk_attribute?, role?, alias? }`, `role` `parent`, `child` or `peer` (`INVALID_RELATED_DOMAIN_ROLE`). An entry keyed by a foreign-key attribute of the domain with an `alias` replaces that foreign key's alias in the publish's alias-collision check (§6.6, §9.1).
- `settings`: free-form keys and values, stored as sent; the Portal writes text values (§6.6, §6.7).

## Shared mechanics

- **Mixed key styles, as the platform has them.** Writes send snake_case (`cfg_data`, `full_path`, `parent_item_id`, `acl_required`); reads return camelCase rows (`cfgData`, `fullPath`, `parentItemId`, `aclRequired`) next to snake_case `published_area` and `access`; locked rows carry `item_type` (snake_case) (§6.10). Copy each key exactly as the operation uses it: read `data.cfgData`, send `data.cfg_data`.
- **Two list operations.** `filter` (§8.1): exact, case-sensitive equality filters combined with AND, `page` 1-based, `limit` ≤ 100, rows in no defined order. `list` (§8.4): `page` 0-based, `pageSize` 1–100, `fetchType: "list"` returns every match (pagination `page`/`page_size` then `null`); `search` = case-insensitive containment on `name` or `slug`; `slugContains` on `slug`; `area` one code matched exactly; `unclassified: true` only processes with an empty `area`. Prefer `list` for stable paging.
- **`sortModel`:** `[{ "field", "sort" }]`, `field` a §6.10 row key (camelCase), default `createdAt` `desc`, no tie-breaker.
- **`filterModel`:** items `{ field, operator, value? }`; operators `contains`, `doesNotContain`, `startsWith`, `endsWith` (case-insensitive text), `equals`/`is`/`=`, `doesNotEqual`/`not`/`!=`, `>`, `>=`, `<`, `<=`, `after`, `onOrAfter`, `before`, `onOrBefore`, `isEmpty`, `isNotEmpty`, `isAnyOf`; `logicOperator` `and` (default) | `or`; `quickFilterValues` terms each found in `name`, `slug`, `description` or `fullPath`. `%` and `_` act as wildcards in text matches. Send `contains`, `doesNotContain`, `startsWith` and `endsWith` a text `value`, `isAnyOf` a non-empty array, and every comparison a `value` (not null or absent); an item without these is skipped, with no error (§8.4). A value the field can't be compared with, such as `version` `>` `"abc"`, answers 500 `Failed to fetch config items` (§8.4).
- **Finding the live publication** (§9.2). For a domain, the live publication is its newest `complete` entry, unless after it came an `error` entry of that process with the message `Publish-time validation failed; see data.publish_response.issues for details.` (the domain then has no live process until a publish succeeds), or a delete of the process (which removes its publication and adds no entry). `published_status` is `current` on superseded publications too: never use it to find the live one. After a `target_domain` change a failure entry may carry the old domain. `published_area` on `get_by_slug` is `null` when the process has no current publication (§6.10). Wherever this skill applies this rule, check it with K35 (W8): the history by slug can hold a deleted process's entries.
- **Versions.** The process `version` is set by each save: 1 for a slug with no saved history, otherwise the slug's next version on a create; normally + 1 on an update (§6.10, §6.12). A publication's `version` counts per domain: the domain's current version + 1, or 1 when it has none (a first publish, after a late failure, after a delete) (§9.1).

## Workflows

Each ⚠️ step ends at its Review card. A stage boundary is a hard stop: report the result, then ask separately.

### W1 · Find a process (K16)
1. A slug → `get_by_slug`; a name or part of one → `list` with `search`.
2. One match → show name, slug, id, version, enabled, `target_domain` and the stage attributes in plain words (K10). Several or none → show them and ask (K2).
- "show me order-intake" → `get_by_slug`; "which processes do we have" → `list`.

### W2 · Locked rows (K31)
Pass `include_locked` only when the user asks about processes they can't open. A locked row is a restricted process the user can't view: it holds only `id`, `slug`, `name`, `item_type` and `area`, with `access.can_view` `false` (§6.10). Show it as "Restricted: you can't view it", with its name and area, and offer no action on it. An unrestricted process the user can't view is never listed, with or without `include_locked` (§6.10).

### W3 · Create a process (K17)

**Slug check before create (S1).** Once the slug is chosen, and before `validate_schema` and the create Review card, call `pivotly_check_slug` with `{ "slug": "<slug>" }`. It is a read: no card, no approval. Slugs are unique across every config item type, so a `get_by_slug` on this type alone is not enough. `taken` → name each holder (item type, name, deleted or not), propose a free slug and check it again; no create card. `unknown` → say which types could not be checked (`not_checked`) and add that as a warning line on the card. `available` → go on. The slug check reads current items only. A slug that a deleted process had is free again: a create with it is accepted, and the new process's versions continue after that slug's last version. The create can still be refused with a 409; then follow the error table.

1. Gather the purpose, `target_domain`, the stage attributes (the record column for each) and their stages, and the slug (K12: ≤ 100, no required prefix; confirm it with the user: it can't be changed later, before or after the first publish; a slug a deleted item had is free again, and a create with it is saved at that slug's next version: when the user says it was a deleted process's, say so before the card, with K12's points). `area` only when an area is asked for (K13). Name, description optional (both default as the table says).
2. Run the S1 slug check above.
3. Before the card, if another process already holds `target_domain` (a process with that `target_domain` in `list`, read with `fetchType: "list"`, whose `list_publications` shows a live publication for that domain, §9.2 *Finding the live publication*, checked with K35), say so: this one can't publish while that one holds the domain, and the way forward is to change the process that holds it (K25).
4. Build the payload with K15's conventions (no `acl_required`, no `acl_grant`, no `data.version`) and walk the `cfg_data` rules: fix what you can, ask about the rest.
5. Validate, only if the live tool lists `validate_schema` (otherwise go to step 6): `validate_schema` with `validate_schema_as: "create"` and the exact `create` args. Rejected → fix mechanical issues yourself; a fix that changes a value the user gave or what they asked for: show it and ask first; values you can't know: ask. Validate again; after 3 rounds, stop and report. Passed → step 6.
6. ⚠️ Preview the same payload → Review card (`create`, K8, K9) (render, then wait). The user requests a change → back to step 4.
7. Call `create` with exactly that payload. On error: report, propose a fix (Errors, K24), back to step 4. Never retry unasked.
8. Report: `meta.id`, slug and `meta.version`, the version the save gave: 1 for a slug with no saved history, otherwise the slug's next version, because an earlier item, a deleted one for example, had the slug (§6.12, §8.5); above 1 → say that an earlier item had this slug, with K12's points; it is saved and **not published**; the publication is unchanged (K4).
9. **STOP.** Offer: "Publish the process" (W6). Continue only on a separate yes.

### W4 · Update a process (K3, K17)
1. `get` the id, or `get_by_slug` to get it, in this conversation (K3). Never update an id no result returned (K2).
2. Item fields only (name, description, enabled, area, full_path, parent_item_id) → `data` with `slug` and `item_type` from the read plus the changed fields; leave `cfg_data` out (T4). `enabled: false` is a label only: say so (K6).
3. A definition change → take `data.cfgData` from the read, apply only the change, send the complete object as `data.cfg_data`; keep every key you are not changing; walk the `cfg_data` rules (K15). A key the tool refuses → K7.
4. `area` → K13 (codes from `list_published`, the whole list). Restriction → K15. A new or changed stage attribute `attribute` → tell the user the value their stage-specific rule sets must carry (K14). A changed `target_domain` → re-run W3 step 3's holder check for the new domain, and the card carries "The publication for {old domain} stays live." (§9.1 *Versions*).
5. Validate, only if the live tool lists `validate_schema` and `cfg_data` is sent (otherwise go to step 6): `validate_schema` with `validate_schema_as: "create"`, the complete new `cfg_data` and the stored slug (T5), leaving out `id`, `parameters.id`, `acl_grant` and `acl_required`. Rejected → fix mechanical issues yourself; ask before changing a value the user gave; after 3 rounds, stop and report. Passed → step 6.
6. ⚠️ Preview → Review card (`update`, K8; rows marked new / changed / removed, K9) (render, then wait). A change → back to step 2.
7. Call `update` with exactly that payload. On error: report, propose a fix (K23, K24), back to step 2. Never retry unasked.
8. Report the new version. `meta.action` `insert` → an unknown id created a new process: say so (K3). `meta.access_lost: true` → say the save went through and the user no longer has access to the process. Say the publication is unchanged (K4).
9. **STOP.** Offer the publish (W6). Continue only on a separate yes.

### W5 · Pre-publish checklist (K18 · P1)
Before every publish approval, with its results shown on the publish card (K9):
1. **The domain is published:** `config-item_domain` `list_published` with `search` = `target_domain`; published when a row of `data.domainInfoList` has `domain` equal to it. Otherwise the publish fails (§9.1).
2. **The domain's rule sets:** `config-item_rule-set` `list` with `fetchType` `list`, keeping the items whose `cfgData.domain` is `target_domain` and that aren't deleted (§6.8). Publish checks each one's saved draft, published or not, enabled or not, but the runtime applies only each rule set's own current publication (§6.8). The list doesn't show publication (`rule-set.md` §8.3): read each kept rule set with `config-item_rule-set` `get_by_slug` (`rule-set.md` §8.1); `published_area` `null` means it has no current publication, and a list, `[]` included, means it has one. Never claim a rule set is published unless that read shows it; where no read shows it, list them, ask the user which are published, and hand publishing to manage-rule-set.
3. **Forms are published:** every form a `form_selection` rule names (`output.form_slug`) → `config-item_form` `get_publication` `{ slug }`; `data: null` means no publication, and the publish fails (§9.1). Publishing it is manage-form's.
4. **`action_key` is unique:** every action an `action_selection` rule names (`output[]`: a slug, or `{ slug }`) → `config-item_action` `get_by_slug`, read `cfgData.action_key`. Two actions with the same key fail the publish (`DUPLICATE_ACTION_KEY`, §9.1).
5. **No other process holds the domain:** a live publication of another process for `target_domain` fails the publish (`DOMAIN_CONFLICT`, `One process per domain constraint violated.`, §9.1). Find it as W3 step 3 does (checked with K35). When it fails, name the holder and give K25's next action: change the process that holds the domain.
6. **No live action is dropped.** Publish picks the actions to copy from the **saved** rules, published or not, and a button works only while its action is in the copy (§6.8). So a saved, unpublished rule-set change that no longer names an action takes its button away, even though the published rules still offer it.
   - **Live now:** `component_manifest.actions` of this process's live publication for `target_domain` (`list_publications`, *Finding the live publication*, checked with K35). No live publication → nothing to compare: say "first publish".
     The answer can be cut to the newest entries, and this operation has no paging: when no live entry is shown, say that the check couldn't run, never that nothing is dropped.
   - **After the publish:** every action slug, trimmed, in the `output` array (a slug, or `{ slug }`) of every `action_selection` rule in **all** the rule sets kept in step 2, enabled or not. A rule with `outputs` or `operations` but no `output` doesn't count (§6.8). When the rule-set list comes back cut, read the rest with `fetchType` `paginated` before comparing: a rule set not read looks like a dropped action.
   - Each action in the first list and not in the second is **dropped**. None → "no live action is dropped".
   - Any dropped → name each one (its `name` in the live entry's `cfg_snapshot.actions`, and its slug), and ask before the card which the user wants:
     - **Not intended:** put the action back in the saved rule set (manage-rule-set), then run this checklist again.
     - **Intended:** publish the changed rule set first (manage-rule-set), so the published rules stop offering it too, then publish the process. The check still lists the action, because it compares with the live process: keep it on the card, and don't ask again.
     - **Publish anyway:** the card carries the warning (K8).
   - What it can't see: no read returns a rule set's published rules (`rule-set.md` §14), so never say that the published rules still offer a dropped action, or that they don't. Before naming a dropped action, `list` the rule sets again with `include_locked: true`: when there are locked rows, say that a rule set the user can't open may still name it.

The rules of steps 3, 4 and 6 come from the saved rules of the rule sets kept in step 2 (§6.8). Show every item that fails, and publish only after the user's choice. The doc also advises publishing, before the process, the target domain, then what the rules refer to: forms, the data views behind picklists, and the record-source data view (§9.1).

### W6 · Publish the process (K19, K20)
1. **Before the publish card (K19).** `get_by_slug` the process (saved version, `target_domain`, and `access.can_publish`: the read always returns `access`, the caller's rights on the process, §6.10, §8.2) and `list_publications` `{ process_slug }` (what is live now, checked with K35 against the same read's `published_area` and `createdAt`). When `access.can_publish` is `false`, say the publish will be refused for this process, and don't show the card unless the user asks. The card is built from the stored process and the checklist, never an earlier payload.
2. Run the pre-publish checklist (W5).
3. ⚠️ Review card (`publish`, K8, K9: Slug, Saved version, Target domain, Current publication, one row per check) (render, then wait).
4. Call `publish` with `{ "processSlug": "<slug>" }`.
5. **After every publish (K20 · P2).**
   - `data.failed` not true → success: report the version from `message` and `publish_response.status`; list any `publish_response.issues` warnings.
   - On a failure: report "Not published", name its kind (K25), read `list_publications` `{ process_slug }` (checked with K35), and say plainly whether `target_domain` still has a published process.
   - A late failure (`data.error_message` `Publish-time validation failed; see data.publish_response.issues for details.`) leaves none: say so. The reply carries no issue list: find the cause with the late-check table (K26), fix it (in this process, or through the skill that owns the item), then publish again; the next good publish restarts at version 1.
   - A failed attempt adds a failed row to the publication history: never read it as a newer publication.
   - An HTTP 403 instead of a 200 → K25's access refusals (K5).

### W7 · "My change has no effect" (K21 · P3)
First check the stage-attribute pitfall (K14) and that a publication is live (W8). For one record that misbehaves → build-process-engine (K32). Then by what changed (§6.8 "Which change needs which publish", §6.11):
- A rule-set change → publish the rule set (manage-rule-set); no process publish.
- A new or edited action → re-publish the process (the runtime uses only the actions frozen in its publication); a rule set that starts naming an action needs both.
- A form change → publish the form (manage-form): that takes effect for resolve, but render keeps the form copied at the last process publish until the next process publish.
- A picklist's values → publish the picklist (manage-picklist); its definition, when the publication holds a copy of it, needs a process publish.
- A data extension or template the publication holds a copy of, the domain's columns (after the domain's publish), the record-source data view (after its publish), or the process itself → re-publish the process; a data extension or template the publication holds no copy of takes effect at its next save.
- A change of the process's `acl_required` or `area` reaches the runtime only at the next successful process publish (§6.11) → re-publish the process.
- "a button disappeared after a publish" → find its action (`config-item_action` `list` with `search`; ask when several match) and look for its slug in `component_manifest.actions` of the live publication (W8, K35).
  - **Not there:** the last process publish didn't copy it, because no saved rule set named it then (W5 step 6). When a saved rule set of the domain still doesn't name it, put it back first (manage-rule-set); then re-publish the process. Correcting the rule set alone, saved or published, doesn't bring the button back.
  - **There:** the process publish didn't drop it → build-process-engine (K32).
- "my new action doesn't show up" → re-publish the process (and the rule set, if it newly names the action); "the rule change isn't working" → publish the rule set.

### W8 · "Is it live?", "why did it fail?" and the history after a delete, a restore or a reused slug (K22, K35)
`list_publications` `{ process_slug }`; apply the doc's rule for telling the current publication apart (Shared mechanics, *Finding the live publication*), checked with K35; explain a failed row's `error_message` with K25. "is the process live?", "what version is published" → that read; "why did the publish fail" → `data.error_message`, a late failure → K20.

**K35 · The history after a delete, a restore or a reused slug.** `list_publications` by `process_slug` returns every entry under the slug: a deleted process's entries together with those of a process created later with its slug (§6.12), and a delete adds no entry (§9.2 *Finding the live publication*). So wherever this skill applies the doc's rule for the live publication (K8, K9, K17, K18, K19, K22, K25, K30), read the process with `get_by_slug` or `get` as well: its `published_area` is `null` when the process has no current publication (§6.10, §8.2), and then no entry of the history is live for it, whatever the history shows; a restored process has none until it is published again (§8.7). Entries published before the process's `createdAt` belong to an earlier process with the same slug (§6.12): never report them as this process's publications.

### W9 · Delete a process (K30)
It stays ⚠️⚠️ with the typed slug: this tool can't restore and the Portal has no screen for deleted items (K33), and a restore brings back neither the live publication nor the item grants (§8.7), so for this skill's user the delete is in effect final.
1. Only on an explicit request naming one process; never in bulk, never on an inferred match (K2).
2. Before the card: `get_by_slug` or `get`, `list_publications`, and `where_used` `{ id }` (K34, W12); name the slug and `target_domain`; decide what it holds live with K35.
3. ⚠️⚠️ Review card, icon `ti-trash`, title "Delete process · {slug}", rows:
   - Slug;
   - Domain;
   - Live publication (from the history, Shared mechanics, checked with K35);
   - Still names it: K34's list, read before the card (these items keep naming the slug after the delete, and none of them stops it);
   - What goes: the process; its current publication for every domain, and the rules compiled from it; every item grant on it; its own where-used entries;
   - What stays: its saved history, which a restore reads; its publication history, failure entries included, which `list_publications` still returns by `process_slug`; a log entry of the delete; the items it refers to (actions, forms, rule sets, …), records and their resolve logs, and grants on other items; the items that name it, which keep naming its slug (§8.7).

   Warning, from the history read before the card and K35 (§8.7 removes only this process's own current publications; another process's publication for the same domain stays):
   - when the process holds a live publication: "{each domain it holds live} has no published process until a process is published for it. It can be restored through the platform's API, not from this tool, and comes back under the same id and slug with enabled: false, unpublished and without its item grants." With several domains, after a `target_domain` change (§9.1 *Versions*): "{domain 1} and {domain 2} have no published process until a process is published for each.";
   - when it holds none: "It holds no live publication, so no domain's publication changes. It can be restored through the platform's API, not from this tool, and comes back under the same id and slug with enabled: false, unpublished and without its item grants."

   Button "Delete process ↗" (render, then wait).
4. After the button, ask in chat: "Type the slug `<slug>` to confirm the delete." Call only on an exact match. The button is the first confirmation; the typed slug is the second, with no button. Anything else → no call; say nothing changed.
5. Call `soft_delete` with `args.id` only (T1) and `confirm_irreversible: true`, on that one approved call: `{ "operation": "soft_delete", "args": { "id": "<id>" }, "confirm_irreversible": true }`.
6. After the call:
   - report the deleted process from `data`: its slug, its last version (`data.version`) and its id, which a restore takes (§8.7);
   - `meta.warnings`: each item that still names the process, by `from_type`, `from_slug` and `name`; a locked entry as "Restricted: you can't view it"; `meta.hidden_warn_count` above 0 as "{n} more items you can't view name it"; `[]` as "Nothing names it". These items keep naming its slug, none of them stopped the delete, and changing them is their own skills' (K27) (§8.7 *Warnings*);
   - `get_by_slug` expecting `NOT_FOUND`; for each domain the process held live, say that domain has no live process now; when it held none, say no domain's publication changed; `meta.cleaned` may be reported in plain words.
7. A refused delete changed nothing: say "nothing changed" (K23 for `CFG_ITEM_LOCKED`; §8.7: "All-or-nothing: when any step fails, nothing is removed."). A refusal that names `confirm_irreversible` means nothing was sent.
- Never call it disable, deactivate or archive, never call it permanent, and never say it can't be undone; never present the restore as an easy undo: it is through the platform's API, not from this tool (K33).

### W10 · "Turn the process off" (K6)
Explain: `enabled: false` is a label only; the process stays published and in use (§8.6, §9.1). There is no off switch: `soft_delete` removes the process with its live publication and its item grants; a restore brings it back under the same id and slug, with `enabled: false`, unpublished and without its item grants, and this tool can't restore (§8.7, *Deleted processes*; K33). Let the user decide. The delete card comes only if the user then asks for a delete (W9).

### W11 · A restore request (K33)
"restore the process I deleted", "undo the delete", "bring prc-orders back" → say plainly what exists today, and make no write:
- The platform can restore a deleted process under the same id and slug, through a restore route every item type shares (§8.7, *Deleted processes*). A restore needs `process.create`, and manage on every restricted area that covers one of the process's area codes (§3.3, §8.7).
- The process comes back with `enabled: false`, unpublished and without its item grants: it must be published again (§9.1) and its grants given again; one saved with `acl_required: true` comes back restricted. Area codes that are no longer published, active functional areas are dropped (§8.7).
- A restore is refused while a live item holds the slug (`SLUG_IN_USE`) or the id is in use again (`ALREADY_EXISTS`) (§6.12, §8.7). If the user names the slug, `get_by_slug` shows whether a live process holds it now; then say the restore would be refused while it does.
- This tool can't restore a process yet, and the Portal has no screen for deleted items or restores today: say both. Never build a URL or offer a REST call for it (K1).
- Never offer a new process with the same slug as a way to restore: it is another process, with its own id, at the slug's next version, and while it holds the slug the deleted one can't be restored (§6.12).

### W12 · What names a process (K34)
1. "what uses this process", "what points at prc-orders", "what will still name it if I delete it" → `where_used` `{ id }`, with the id from a `get_by_slug` or `get` in this conversation (K2). It is a read: no card.
2. Show each entry of `data.dependents`: `from_type`, `from_slug` (the id, for a package or a job schedule) and `name`; "published" only where `published` is `true` (only a form with a publication has it, §8.8). A locked entry → "Restricted: you can't view it", with what restricts it from `locked.restricted_by` (§3.4). `meta.hidden_count` above 0 → "{n} more you can't view". `[]` → nothing names it.
3. Before every delete card (K30, W9): read it and put the list on the card as the row "Still names it": these items keep naming the slug after the delete, and none of them stops it (`refuse` is `false` on every entry, §8.7 *Warnings*, §8.8).
- Changing an item that names the process is its own skill's (K27): actions → manage-action, forms → manage-form, app pages → manage-app-page, event rules → manage-event-rule. Never offer to change them as part of the delete.

## Errors

Codes are read from `error_code` (or `meta.code` for `USER_NOT_IN_IAM`); a publish refusal is read from `data.error_message` (§4.3).

**Tool refusals.** A refusal by the tool before the call names each problem's path (e.g. `args.data.slug`); nothing was sent and nothing changed: fix the input, validate again and show a new card.

**K23 · Connection and permission refusals.**
- A 401 (`Missing bearer token`, `Token validation failed`, `USER_NOT_IN_IAM`, …, §3.2) is a connection problem: tell the user to reconnect; don't retry with other inputs.
- A missing permission → tell the user which permission the call needs; no retry. The names (§3.3): `process.view` (reads and the history), `process.create`, `process.edit`, `process.delete`, `process.publish`; the publish route also accepts `form.publish`, and the history `form.view` (§3.5). The refusals: 403 `ACCESS_DENIED` with the message that names the right (`process.create is required to create this item`; `You can't change this process. …`, with `meta.required_permission` `process.edit`; `process.delete (and the item's resource ACL delete when restricted) is required`), and on a publish or a history read a 403 `You do not have the process.publish, form.publish permissions.` or `You do not have the process.view, form.view permissions.`, with no `error_code` (§3.5, §8.5–§8.7, §9.1, §9.2).
- 403 `ACCESS_DENIED` `You don't have access to this item.` → the process is restricted and the user can't view it: say so, and name what restricts it and the roles that manage it, from `meta.restricted_by` (§3.4); roles and grants are admin-roles-permissions' (K27).
- 404 `NOT_FOUND` may mean the process doesn't exist, or that it exists, isn't restricted, and the user can't view it (§3.4): say both.
- A refused `acl_required` change (403 `ACCESS_DENIED` `Changing acl_required requires …`, §6.11) → say so; no retry.
- 409 `CFG_ITEM_LOCKED` → the process arrived by promotion or file import and is locked (§8.6, §8.7). A refused update or delete changed nothing: say "nothing changed". On an update, a change limited to `enabled`, `full_path`, `area`, `parent_item_id` or `acl_required` still saves (§8.6). The usual path is to change the process where it came from and promote or import it again. If the user asks about overriding the lock, as the platform's message mentions: the override is a configuration-transport action outside this tool. Never walk through the override or offer to do it.

**K24 · Save errors and their next actions** (`create`, `update`):
- 400 `22023` `Slug "<slug>" already exists with item_type "<type>"; cannot save as "process".` (a slug used by another item type) → offer another slug;
- 409 `23505` `Slug "<slug>" already exists. Provide _parameters.id to update the existing record (id=<id>).` (a slug taken by another process) → offer another slug, or to update the existing process;
- 409 `23505` `duplicate key value violates unique constraint …` on a create, `details` starting `Key (slug)=(<slug>) already exists.` (another create with the same slug was saved at the same moment; nothing of this one is saved, §8.5) → read the slug with `get_by_slug`, then offer another slug, or to update the process that holds it now;
- the same 409 `23505` on an `update`, `details` starting `Key (id, version)=(<id>, <n>) already exists.` (the id is a deleted item's, so the update was a create with that id; nothing is saved, §6.12 *The id after a delete*, §8.6) → say the process with this id was deleted and nothing was saved; don't resend; K33 if the user wants it back;
- 409 `SLUG_BELONGS_TO_DELETED_ITEM` `This slug clashes with a deleted item's history. Try saving again; if it keeps failing, restore that item or choose another slug.` (a rare clash with another write to the slug's saved history; nothing is saved, §6.12) → offer to send the same save again, and send it only on the user's yes; if it fails again, offer another slug on a create (on an update the slug can't change: report it and stop); a restore is K33;
- 400 `P0001` `Reference index build failed for "<slug>": <reason>` (the save's rebuild of the process's where-used entries failed; nothing is saved, §8.5, §8.6) → show `<reason>` as given; don't change the process to work around it; retry only when the user asks;
- 400 `22023` `Slug mismatch for id <id> (…)` → the slug can't change (§6.12): resend with the stored slug, or offer a new process;
- `ACL_MANAGE_GRANT_REQUIRED` on create → leave `acl_required` out; on an update to `acl_required: true` → no role would hold manage afterwards: resend the same update with `acl_grant` (K15);
- `ACL_GRANT_INVALID` → nothing changed; fix `acl_grant` as its message says: for `acl_grant.role_id must be a live platform role.` (the role is unknown, removed, disabled or not a platform role), ask for a live platform role (K15); otherwise `manage: "allow"` and actions `allow`, `deny` or absent (§6.11);
- `FA_NOT_PUBLISHED` → K13;
- 400 `INVALID` `Validation failed` → explain each `details[]` issue by its `path`, `code` and `detail` (§6.9; the `cfg_data` rules in Building a process); fix mechanical ones, ask before changing a user's value; `remediation` `rename_and_retry` means rename that value and save again;
- 409 `23502` → `enabled: null` or a blank `full_path` on an update: send a value or leave the field out;
- a 500 on a save is not a process rule (a malformed id, the connection's request headers, or a platform failure): say so; don't change the process to work around it;
- 404 `NOT_FOUND` → re-check with `list`. A delete of a process already deleted answers this 404 (§8.7); a request to bring a deleted process back is K33 (W11).

**K25 · Publish failures and their next actions,** by `data.error_message` (the code is not on the wire, §9.1); each is reported as "Not published", naming the kind of refusal (K5):
- `Process definition not found in …` (not found) → re-check the slug with `list`, and say it may be a process the user can't view (§9.1);
- `process.publish (and the item's resource ACL publish when restricted) is required.` (no publish right on the process) → "Not published. You can't publish this process: it needs `process.publish`, or a publish grant on the process (on a restricted process, the grant). Nothing changed, and the live publication stays." No retry; roles and grants are admin-roles-permissions' (K27). A user with `form.publish` but not `process.publish` gets this refusal, or the not-found one, unless an item grant gives view and publish (§9.1);
- an access refusal that arrives as an HTTP error instead → report it the same way, naming it: 403 `You do not have the process.publish, form.publish permissions.` (neither code in a platform role), or 403 `ACCESS_DENIED` `You don't have access to this item.` (a restricted process the user can't view, §3.5); no retry (K23);
- `process_slug is required to publish a process.` → the slug was blank: ask for the process's slug;
- `target_domain is required.` → update with `target_domain`, then publish again;
- `One process per domain constraint violated.` (`DOMAIN_CONFLICT`) → change the process that holds the domain instead: update it, then publish it (W4, W6). Never list deleting the holder as an option, before or after a publish; a delete comes only through W9/K30, when the user asks for one. If the user asks how this process can take the domain over: the holder keeps the domain until it is deleted (§8.7); changing its `target_domain` doesn't free it, since its publication for the old domain stays current until the delete (§9.1 *Versions*). That delete removes the holder's live publication and its item grants, and a restore brings back neither: the holder would come back with `enabled: false`, unpublished and without its item grants (§8.7, *Deleted processes*). Say so, let the user decide, and show no card unless they ask for the delete (K30);
- `Domain must be published before its process.` → publish the domain (manage-domain), then publish again;
- `Cross-reference validation failed.` → explain each `data.errors[]` entry with `severity` `error`; fix through the owning skill (K26); `info` entries never block;
- a late failure (`Publish-time validation failed; see data.publish_response.issues for details.`) → K20;
- the database's own message → explain it; often rule-set content (manage-rule-set); one ending `— One or more rule conditions is missing a field. …` means a rule condition has no field selected (manage-rule-set);
- `Failed query: …` → report it; retry only when the user asks.
- After any failed publish, read `list_publications` `{ process_slug }` again and report whether a publication is still live (K20, checked with K35): after `Publish-time validation failed; see data.publish_response.issues for details.`, "the domain's previous publication has already been removed"; "`VALIDATION_FAILED` and the earlier refusals leave the previous publication in place" (§9.1). A database error rolls the publish back, so the previous publication stays (§9.1).

**K26 · Who fixes a publish failure.**
- Cross-reference entries (§11.3): `CONDITION_CANONICAL_SHAPE_UNSUPPORTED`, `CONDITION_ATTRIBUTE_REQUIRED`, `INVALID_ALIAS`, an invalid condition id, a criteria or output attribute not on the domain → manage-rule-set; a referenced action, picklist, data extension or template not found → its own skill; a form not published → manage-form; `FK alias collision …` → `related_domains`, this skill; `MODAL_ACTION_MISSING_MODAL`, `MODAL_ACTION_MISSING_DOMAIN` → manage-action; `DUPLICATE_ACTION_KEY` → K18.
- Late checks (§11.4), by `source`: `expression_syntax` → `${…}` expressions in rule outputs and condition values (manage-rule-set); `picklist_parameter_binding` → picklist parameters passed by rule outputs (`field_rules`, `picklist_selection`), forms and data extensions (manage-rule-set / manage-form / manage-data-extension / manage-picklist); `dvw_parameter_binding` → the record-source data view and `record_source.parameters` (this skill), or a data view behind a picklist; `regression_payload` → `related_records` rule outputs (manage-rule-set).

## Hand-offs

**K27 · Hand off, never restate (P8).** Name the skill and stop:
- rules and criteria (rule sets, their stage scope, expressions) → manage-rule-set;
- action definitions → manage-action;
- form layouts and publishing a form → manage-form;
- picklist options → manage-picklist;
- the domain (columns, publishing it) → manage-domain;
- `pe_selection` pages → manage-app-page;
- roles, permissions and grants → admin-roles-permissions.
- This skill keeps the process item, its publish and its publication history.

**K32 · Record work goes elsewhere.** Resolving a record, simulating an action or saving a record through the process, and "why didn't my rule fire on this record" → build-process-engine (`operation_process-engine`); a real action run on a record → manage-action (`config-item_action` `run`). "simulate approve on this record", "why didn't my rule fire", "approve this record" → those skills. The record runtime (resolve, action, save, validate, render, the resolves with submitted values or for a new record, and the resolve log) is documented in `process-engine.md` §10.1–§10.8 (§1, §13).

## User phrasing → call

| User says | Call |
|---|---|
| "show me order-intake" | `get_by_slug` `{ slug }` (W1) |
| "which processes do we have" | `list` (W1) |
| "processes I can't open" | `list` with `include_locked: true` → locked rows, no action (W2) |
| "create a process for the orders domain" | create (W3) |
| "add a review stage", "rename the Done stage" | update (W4) |
| "check this before saving", "is this valid?" | `validate_schema` with `validate_schema_as: "create"` |
| "put this process in the Sales area" | `config-item_functional-area` `list_published` → the `code` → update with `area` (K13) |
| "publish the order process", "make it live" | the publish workflow (K18, K19, its card, K20) (W5, W6) |
| "is the process live?", "what version is published" | `list_publications` `{ process_slug }` (W8) |
| "why did the publish fail" | `data.error_message`; a late failure → K20 (W8) |
| "my new action doesn't show up" | re-publish the process (and the rule set, if it newly names the action) (W7) |
| "will publishing remove a button?" | the checklist only, no publish (W5 step 6) |
| "a button disappeared after I published" | look for its action in the live publication (W7) |
| "the rule change isn't working" | publish the rule set (manage-rule-set) (W7) |
| "rename the process slug" | not possible (§6.12); offer a new process, which can't publish while the old one holds the domain |
| "add a second process for orders" | one published process per domain; offer to update the existing one |
| "turn the process off" | K6 (W10) |
| "unpublish it", "unpublish the process" | the turn-it-off explanation (W10, K6): there is no off switch; explain and let the user decide; the delete comes only through K30 (W9) if they ask for a delete; never `update` with `enabled: false`, never `soft_delete` directly |
| "delete the process" | K30 (W9) |
| "restore the process I deleted", "undo the delete" | K33 (W11): say what exists today; no write |
| "what uses this process", "what still names it" | `where_used` `{ id }` (K34, W12) |
| "simulate approve on this record", "why didn't my rule fire", "approve this record" | build-process-engine / manage-action (K32) |

## Pitfalls

- **A rule set's `stage_attribute` is the record column** (`attribute`), not the display `name`; one naming the display name doesn't apply to record writes (K14, §6.4).
- **A failed publish is HTTP 200** with `error: false` and `data.failed: true`: read `data.failed` every time (K5, §9.1).
- **Publish reads drafts, the runtime reads publications.** Publish checks every saved rule set of the domain, published or not; the runtime applies only each rule set's current publication, and the process's frozen copy (K18, K21, §6.8).
- **A process publish can drop a live button.** Draft rules don't go live with it, but it picks the actions to copy from the drafts: an action a draft no longer names leaves the copy, and its button disappears although the published rules didn't change (K18 check 6, §6.8).
- **One published process per domain** (`DOMAIN_CONFLICT`). After a `target_domain` change, the old domain's publication stays live until the process is deleted (§9.1).
- **`enabled: false` is a label**: the process stays published and in use (K6).
- **The delete removes the live publication and the item grants, and a restore brings back neither**: each domain it held live has no published process until a process is published for it; another process's publication stays; a restore, through the platform's API and not from this tool, brings the process back under the same id and slug with `enabled: false`, unpublished and without its item grants (§8.7) (K30, K33).
- **The history by slug can hold a deleted process's entries**: `list_publications` returns every entry under the slug, a delete adds none, and entries before the process's `createdAt` belong to an earlier process with that slug; check `published_area` (K35, §6.12, §9.2).
- **A deleted process's slug is free again**: a create with it is another process, with its own id, at the slug's next version, and the items that still name the slug name it (K12, §6.12).
- **A late failure (`PUBLISH_FAILED`) removes the live publication** before failing; the next good publish is version 1 (§9.1).
- **An update to an unknown id creates a process** (`meta.action` `insert`) (K3, §8.6).
- **A sent `cfg_data` replaces the stored one whole**: send the complete object, or leave it out (T4, §8.6).
- **Slugs over 100 characters** save but can't be used by `get_by_slug` or `publish` (K12, §2).
- **A process without a `primary: true` stage attribute is headless**: records get no stage and no actions (§6.4).
- **What the tool takes:** `soft_delete` takes `args.id` only, never `force` (T1); `where_used` takes `args.id` only, a process id (T10); `list_publications` needs `process_slug` (T3); `create` has no `acl_grant` (T9); `cfg_data` has no `_runtime` (K7); `filter` takes `enabled` and `isDeleted` as JSON booleans and `limit` 0–100; `sortModel` and `filterModel` are arrays or objects that the tool JSON-encodes.
