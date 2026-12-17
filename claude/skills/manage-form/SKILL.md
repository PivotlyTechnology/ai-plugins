---
name: manage-form
description: "Find, read, list, create, update, delete, publish and resolve Pivotly forms (config items of item_type form that lay out one domain record) through the Pivotly MCP tool config-item_form: design the layout, place data extensions, a record header or an action bar, pick controls and client rules, check the target domain, use functional-area codes, preview the form and see what names it. Use it whenever someone mentions a Pivotly form, a form layout, sections, fields or controls, or a Form App form, even without naming Pivotly, e.g. create a form for service requests, let me design the layout, put these side by side, add the action buttons, add an Approve button, make the status a dropdown, put this form in the Sales area, hide notes unless status is closed, show me the form, which forms do we have, publish the form, is the form live, why does my Form App page show the old form, delete the form, why did my save fail, VALIDATION_FAILED, FA_NOT_PUBLISHED or DUPLICATE_LAYOUT_ID."
category: core
---

```skill
category: core
```

# Manage Pivotly forms

A form is a Pivotly config item of `item_type` `form`. Its `cfg_data` lays out how one record renders: the record source, sections of layout entities (fields bound to attributes, data-extension slots, actions, widgets, dividers and spacers) and client rules (§1, §6). This skill finds, reads, writes, publishes, resolves and deletes forms through the one MCP tool `config-item_form`.

**Citations.** `§` numbers cite the form reference doc (revision 2026-12-17). That doc is internal and is **not shipped** with this skill: everything needed is written here and in `references/design.md`. `P1`–`P10` are this skill's policies, decided by the Pivotly maintainers. `T` ids cite the rules the `config-item_form` tool was built to. Other reference docs named here (`process.md`, `rule-set.md`, `action.md`, `process-engine.md`, `app-page.md`) are not shipped either. What this skill says about the Portal's form editor and the Form App, when it is cited by a P id alone, is the maintainers' guidance from the Portal, not a platform rule of the doc; where a platform fact and a policy meet, both are cited.

**Read `references/design.md`** before proposing or changing a layout, placing a component, choosing a control, writing a client rule, adding a button, or drawing a preview. It holds the grid and placement rules, default sizes, components, fields, missing references, client rules and the preview (P3, P6–P10).

## Safety and confirmation policy

These rules hold for every request. Each ⚠️ step below repeats the one that applies.

- **Only `config-item_form` writes a form.** `config-item_functional-area`, `config-item_domain`, `config-item_data-extension`, `config-item_action`, `config-item_picklist`, `config-item_process` and `config-item_rule-set` are used for reads only (P1, P3, P7), and never to write. Never call the REST API, build URLs or use curl: the REST paths below are citations only. Never ask for, or send, tokens, keys or hosts.
- **Never guess ids, slugs or area codes.** Use an `id` only when a tool result in this conversation returned it; a slug (form, action, data extension, picklist) only when the user stated it or a result returned it; an `area` code only from `config-item_functional-area` `list_published` (P1). A name that matches several forms, or none → show them and ask; never pick one.
- **Read before update; keep every key.** `get` the form in this conversation before any `update` (see "Update a form").
- **Validate before every approval.** Before every `create` or `update` card: P3 (the domain check, with its slug checks); then, for a `create`, or an `update` that sends `cfg_data`, P6's pre-flight and `validate_schema` with `validate_schema_as: "create"`, only if the live tool lists it (T5). Never run `validate_schema` as `update`: the tool accepts only `"create"`.
- **Never add, drop or fix a data extension, action or picklist on your own** (P3 item 8): flag each missing one, with where it sits, and let the user choose. **Never create, change or publish an action, data extension, picklist, process or rule set:** each goes to its own skill (Hand-offs).
- **No process read and no process note in `create` or `update`** (P10). The one process read is in the button flow (P7 item 2, way (b)), and P10's note is given only there.
- **Saving is not publishing.** A save changes only the saved draft; pages and resolve read the publication, which changes only when `publish` succeeds (§1, §9.1). Every save report says so, and says the publication is unchanged.
- **`enabled: false` never takes a form offline.** It is a label only: the form stays published and in use, pages and resolve keep reading its publication, and it still publishes (§6.1, §8.6, §9.1; T1, T7). Never offer it as a way to stop a form.
- **Never drop a key from a read silently.** If the tool refuses a key that came from a read, show the user the key and its value and ask before removing it.
- **One confirmation per call, one gate per stage.** Each write (`create`, `update`, `publish`, `soft_delete`) gets its own Review card and its own yes, asked after the previous stage's result is on screen. A yes covers exactly the payload on its card, one call. Never advance a stage unasked: "create X" ends at the save, which you report before you *offer* the publish. "Create and publish X" said in one breath is still two cards, because the user hasn't yet seen what would be published.
- **Every ⚠️ step renders the Review card with `show_widget`;** Markdown only when that tool is unavailable or the call fails. Resolve every unknown value before the card, never in it: the card shows the payload that will be sent.
- **The delete is ⚠️⚠️, with a typed slug.** Only on an explicit request naming one form; never in bulk, never on an inferred match, never as the answer to "disable", "turn it off" or "take it offline". The button (without the widget, the reply yes) is the first confirmation; the slug typed in chat is the second (see "Delete a form").
- **Irreversible call: `confirm_irreversible` (hard rule).** The server refuses `soft_delete` unless `confirm_irreversible: true` sits next to `operation`, at the top level of the call, not inside `args`. Put the flag only on the one `soft_delete` call the user approved on its card (and confirmed with the typed slug); leave it out of every other call, which refuses it, and never carry it over from a yes to any other card. A refusal that names `confirm_irreversible` means nothing was sent: show the delete card again and wait.
- **Never call the delete a disable, a deactivate or an archive.** Never say it can't be undone, and never offer a restore: this tool has none (§8.7).

## Review card

Every ⚠️ step shows this card and waits for the reply. Never call the tool before it.

**Render procedure (required, in this order):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]`, platform `desktop` unless the client is mobile (silently).
3. Call `show_widget` with the HTML card below and a specific `title` such as `review_create_frm_service_request`.
4. End the turn. Don't restate the card in prose (one short line at most, e.g. what happens on yes). Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback. Never put `<details>` or HTML in the fallback.

**One card per operation,** icon `ti-forms` (the delete: `ti-trash`):

| Operation | Title · subtitle | Settings line | Warning line | Button |
|---|---|---|---|---|
| `create` | `name` · "New form · {description or slug}" | "{form_type} form · for {target_domain} · {default_columns} columns · {n} sections · {n} client rules{ · areas {codes}}" | "Not published yet. The slug {slug} can't change once the form exists." | "Create form ↗" |
| `update` | `name` · "Update · version {v} → {v+1}" | as `create` | "The publication doesn't change until you publish again." When `cfg_data` is sent, add: "Replaces the whole saved layout and rules." | "Update form ↗" |
| `publish` | `name` · "Publish · version {v}" | From `get_publication`: "Replaces the live publication, version {p}, with saved version {v}" when it shows one; "First publication of {slug}: saved version {v}" when it answers `data: null` | "Pages and resolve use this copy at once. There is no unpublish." | "Publish form ↗" |
| `soft_delete` | "Delete form · publication and grants go" (see "Delete card" below) | — | the delete warning below | "Delete form ↗" |

- When the user chose to keep references the domain lacks (P3 item 7), the `create` and `update` warning line adds: "{fields} aren't attributes of {target_domain}: they show no value."
- When the card places a single action or the action bar (P7 item 2), it says: "A single action shows as a placeholder in the Form App; the action bar shows the process's buttons, only on a page bound to that process."
- When P10's note was given for this form, the preview note also says the preview shows the form's own flags only, not the stage's (P10 item 2).
- When `pivotly_check_slug` answered `unknown` (S1, under `create`), the `create` card adds a warning line naming the types the slug check couldn't read.

**Summaries (visible part):**
- `create` and `update`: header "Section · field" | "Type · options". One row per section ("Section · `<cols>` columns · `<n>` entities"), then one per entity in layout order: the label (`label`, else `attribute`, else `name`) | plain type and flags, e.g. "Field `status` · `select` input · required · options from pkl-request-status", "Data-extension slot dex-completion-checklist", "Action submit_for_approval". Client rules as "Rule `<slug>`" | "When status `eq` closed → section Checklist: show".
- `update` also adds " · new", " · changed" or " · removed" to each row that differs from the stored draft, and lists removed rows too.
- `publish`: "Setting" | "Value"; rows Slug, Saved version, Published version now (from `get_publication`, or "never published"), Enabled.
- `soft_delete`: see "Delete card".

**Plain words** (the visible summary and All settings only; the Markdown preview and JSON keep exact names). Built from the doc; a value it doesn't explain is shown as its doc term and value:

| Source value | Say |
|---|---|
| entity `type` `field` | field `<label, else attribute>` |
| field `control` | the value as written, e.g. "`select` input" (P4) |
| `col`, `col_span` (of the section's `cols`) | full width / half width / columns `<col>`–`<col + col_span − 1>` (P6) |
| field `default_value` | default `<value>` (stored only) |
| field `source_attribute` | value read from `<source_attribute>` |
| field `format` / `constraints` | display hints / value rules (stored, read by nothing, §6.6) |
| field `required: true` | required |
| field `visible: false` | hidden |
| field `enabled: false` | read-only |
| field `picklist: { "slug": "<s>" }` | options from `<s>` |
| field `picklist: null` | the domain's default options for the attribute, if any |
| field `picklist: { "slug": "" }` | no options (domain default turned off) |
| `type` `pivotly:dex` | data-extension slot `<dex_slug>` |
| `type` `pivotly:record_header` | record header |
| `type` `pivotly:action_bar` | action bar (the process's buttons) |
| `type` `action` | action `<action_slug>` (placeholder) |
| `type` `action_group` | action group · placeholder |
| any other `pivotly:` widget | the widget name in words · placeholder |
| `type` `layout:divider` / `layout:spacer` | divider / spacer · placeholder |
| `cols` / `default_columns` `<n>` | `<n>` columns |
| `data_source` `{ source_type: domain, slug }` | records from domain `<slug>` |
| `data_source` `{ source_type: data_view, slug }` | records from data view `<slug>` |
| item `enabled: false` | Marked disabled · label only, stays live |
| item `enabled: true` | enabled |
| `acl_required: true` | restricted |
| `area` `[codes]` | areas `<codes>` |
| `form_type` `entry` | entry form · opens as a new record |
| `form_type` `edit` / `detail` | edit / detail form · edits the record |
| client rule `logic` `all` / `any` / `expression` | when all conditions match / when any matches / when the expression matches |
| output `visible` / `required` / `enabled` | show or hide / require / editable or read-only |

Shown as the doc's term and value, unexplained: `layout_type`, `action_bar_position`, `source_locked`, output `clear_value` and `picklist`, condition `op`, action `variant`, `color` and `ineligible_behavior`, action group `source`.

**All settings** (grouped label | value rows): Identity (slug, name, description, full_path, parent_item_id, enabled, area, acl_required, form_type, process_slug); Record source (`target_domain`, `data_source`); Layout (`layout_type`, `default_columns`, `action_bar_position`, then each section and entity with every key they set); Client rules (one row per rule and output); Domain check (P3's result: what was read, and each problem with the user's choice).

**Markdown preview** (rendered tables, every name and value in `<code>`, "—" when unset): one table for entities (section `id`, then `id`, `name`, `type`, `attribute`, `dex_slug`, `label`, `control`, `required`, `visible`, `enabled`, `default_value`, `picklist`, `format`, `constraints`, `source_attribute`, `source_locked`, `action_slug`, `variant`, `color`, `ineligible_behavior`, `source`, `col`, `row`, `col_span`, `row_span`, then any other key); one for sections; one for `client_rules`; one key | value table for the rest.

**JSON:** the exact `operation` and `args` (and, for the delete only, `confirm_irreversible`), pretty-printed, identical to what will be sent.

**Form preview (P9).** Every `create` and `update` card carries the preview of its exact payload: in the HTML card, an open panel `<details class="rc-panel" open><summary>Form preview</summary>…</details>` after the buttons and before "All settings", filled from `references/form-preview.html` (copy the part between `preview:start` and `preview:end`, keep its `<style>` block unchanged, repeat only the marked snippets); in the Markdown fallback, the text grid after the summary table. `references/design.md` ("Preview") says what it draws and how.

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
    <i class="ti ti-{forms, or trash for the delete}" style="font-size:20px;margin-top:2px;color:var(--text-secondary)" aria-hidden="true"></i>
    <div>
      <p style="margin:0;font-weight:500">{Form name}</p>
      <p style="margin:0;font-size:13px;color:var(--text-secondary)">{What happens} · {description}</p>
    </div>
  </div>
  <div style="border-top:0.5px solid var(--border);margin:14px 0 12px"></div>
  <div style="display:grid;grid-template-columns:1fr 1fr;row-gap:8px;font-size:13px">
    <span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">{Section · field, or Setting}</span><span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">{Type · options, or Value}</span>
    <span style="color:var(--text-secondary)">{Row label}</span><span style="font-weight:500">{Plain type} · {flags}</span>
  </div>
  <p style="font-size:13px;color:var(--text-secondary);margin:14px 0 0">{settings line of the table above}</p>
  {the warning line(s) of the table above:}
  <p style="font-size:13px;color:var(--text-warning);margin:6px 0 0">{warning, one line}</p>
  <div style="display:flex;gap:8px;margin-top:14px">
    <button onclick="sendPrompt('Yes, {operation} {slug}')">{Create form, Update form, Publish form or Delete form} ↗</button>
    <button onclick="sendPrompt('I want to change something in {slug}')">Request changes ↗</button>
  </div>
</div>
{create and update only:}
<details class="rc-panel" open><summary>Form preview</summary>{the filled preview from references/form-preview.html, its style block included}</details>
<details class="rc-panel"><summary>All settings</summary>
  {repeat per group:}
  <p class="rc-group">{Identity, Record source, Layout, Client rules or Domain check}</p>
  <div class="rc-kv"><span class="k">{Label}</span><span>{plain value, or <code>exact_id</code>}</span>{…one label/value pair per setting}</div>
</details>
<details class="rc-panel"><summary>Markdown preview</summary>
  {one table per list in the payload: entities, sections, client_rules:}
  <table class="rc-md"><thead><tr><th>{exact key}</th>{…}</tr></thead><tbody><tr><td><code>{exact value}</code></td>{… "—" when unset}</tr></tbody></table>
  {then the remaining scalar keys:}
  <table class="rc-md"><thead><tr><th>form key</th><th>value</th></tr></thead><tbody><tr><td><code>{exact.key.path}</code></td><td><code>{exact value}</code></td></tr></tbody></table>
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

Example of the visible part for a new form: header `ti-forms` · "Service request" · "New form · Intake form for service requests"; header row "Section · field" | "Type · options"; rows "Section · `12` columns · `3` entities", Client name → "Field `client_name` · `text` input · required", Status → "Field `status` · `select` input · options from pkl-request-status", Checklist → "Data-extension slot dex-completion-checklist"; settings line "entry form · for service_request · 12 columns · 1 section · 0 client rules"; warning "Not published yet. The slug frm-service-request can't change once the form exists."; buttons "Create form ↗" and "Request changes ↗"; then the open Form preview panel.

**Delete card** (⚠️⚠️, icon `ti-trash`, title "Delete form · publication and grants go", subtitle `{name}` · `{slug}`), header "Setting" | "Value", rows:
- Slug; Saved version; Live publication (its version, or "never published"); Named by (the `where_used` list read before the card: each item by type, name and slug, a locked one as "Restricted: you can't view it", "{n} more you can't view" when the hidden count is above 0, or "nothing names it");
- What goes: the form, its publication, the access grants on it, and its reference-index entries naming other items (§8.7);
- What stays: its saved history, a maintenance log entry of the delete, and the items that name it, unchanged (§8.7);
- What a restore brings back: the same id and slug at a new version, `enabled` `false`, the last saved `cfg_data` and item fields, and `area` without the codes that are no longer published functional areas; not the publication or the access grants. A form that was restricted comes back restricted with no grants of its own (§8.7).

Warning line: "Pages, actions and rule sets that name {slug} don't stop the delete: the answer lists them as warnings, and pages stop showing the form. Only a restore, which this tool doesn't offer, brings it back: disabled and unpublished, without its grants. Until then the slug {slug} can be reused, and a restore after that is refused with SLUG_IN_USE." Button "Delete form ↗", and "Request changes ↗". After the click, ask in chat, with no button: "Type the slug `<slug>` to confirm the delete."

**Markdown fallback (only when the render procedure can't run).** Every text card (create, update, publish, delete) shows the exact `operation` and `args` it will send, pretty-printed in a fenced ` ```json ` block, before the reply line.

Create, update and publish:
> **{Form name}**
> {What happens} · {description}
>
> | Section · field | Type · options |
> |---|---|
> | {Row label} | **{Plain type} · {flags}** |
>
> {settings line} · {warning, if any}
>
> {create and update: the text grid of the form preview, as `references/design.md` ("Preview") draws it, with its legend line}
>
> ```json
> {exact operation + args, pretty-printed, 2-space indent}
> ```
>
> Reply **yes** to {create, update or publish} the form, or **show settings** / **show markdown** to see more.

The delete (its own text card, the same ⚠️⚠️ card as the HTML one):
> ⚠️⚠️ **Delete form · publication and grants go**
> {name} · {slug}
>
> | Setting | Value |
> |---|---|
> | Slug | {slug} |
> | Saved version | {v} |
> | Live publication | {its version, or never published} |
> | Named by | {the `where_used` list: type, name and slug of each; Restricted: you can't view it; {n} more you can't view; or nothing names it} |
> | What goes | {as the Delete card} |
> | What stays | {as the Delete card} |
> | What a restore brings back | {as the Delete card} |
>
> {the delete warning line}
>
> ```json
> { "operation": "soft_delete", "confirm_irreversible": true, "args": { "id": "{id}" } }
> ```
>
> Reply **yes** to delete `{slug}`, or **request changes**.

Only after that yes, in a separate message: "Type the slug `<slug>` to confirm the delete." Never ask for the typed slug before the yes.

On request: settings as a two-column Markdown table (Setting | Value), the markdown view as rendered Markdown tables with exact names in backticks.

**Preview only.** "Show me the form" or "what will it look like" renders the filled preview part alone, with no buttons and no write, after the same render steps, with a `title` such as `preview_frm_service_request`; the text grid when the widget tools are unavailable (P9).

## Mental model

- **A form** is a config item: item fields (`slug`, `name`, `description`, `enabled`, `area`, `acl_required`, …, §6.1) plus `cfg_data`: `target_domain` (the domain whose records it renders), `data_source`, `layout` (sections, each with entities on a grid) and `client_rules` (§6.2–§6.9).
- **Lifecycle, in the doc's words:** author the **saved** form (`create`, `update`) → **publish** it (`publish`), which copies the saved `cfg_data` into the form's one **publication**, replacing the previous one → **use** the publication: `resolve` and Form App pages read only the publication, never the saved form (§1, §9.1). There is no unpublish. A **delete** (`soft_delete`) removes the form with its publication and its grants; only a restore, which this tool doesn't offer, brings it back (§8.7).
- **Identity:** `id` (a UUID) for `get`, `update`, `soft_delete` and `where_used`; `slug` for `get_by_slug`, `publish`, `get_publication` and `resolve`. The slug never changes while the form exists, and is free again after a delete (§1, §8.6, §8.7).
- **What you can do:** find and read forms; author them (layout, components, fields, client rules); publish them and check what is live; resolve a form for a new record to see what a user gets; see what names a form; delete it.
- **Where forms are used:** app pages bind a form to a Form App page; rule sets can pick a form (`form_selection`); actions can open one in a modal; picklists bound to fields are read from their publications (§1). Changing those items belongs to their own skills (Hand-offs).

## Prerequisites

- The Pivotly MCP server is connected and exposes `config-item_form`. Calls run with the signed-in user's own rights. The tenant comes from the MCP request's `x-tenant-id` header; request headers are not tool inputs, and this tool sends no `x-app-slug` (T3).
- Permission Codes (§3.7), from platform roles: `form.view` (reads, `get_publication`), `form.create` (`create`, and an `update` to an id no live item has), `form.edit` (`update`), `form.delete` (`soft_delete`), `form.publish` (`publish`), `form.resolve` or `form.view` (`resolve`); `acl.manage` / `acl.override` for access settings. The platform also decides per form: item grants and restrictions come first (§3.4).
- The tool listing has no output schema: results are the raw API answers this skill describes (§4). Read a result before chaining a value from it.
- Never send tokens, keys or hosts; never build REST URLs.

## The tool: `config-item_form`

Input: `{ operation, validate_schema_as?, args, confirm_irreversible? }`. Results are the raw API response (§4). Annotations: not read-only, destructive, not idempotent, open world.

| Input | Type | Required | Notes |
|---|---|---|---|
| `operation` | string enum | yes | `filter`, `get_by_slug`, `get`, `list`, `create`, `update`, `soft_delete`, `where_used`, `publish`, `get_publication`, `resolve`, `validate_schema` |
| `validate_schema_as` | string enum `"create"` | with `validate_schema` only | Not allowed with any other operation |
| `args` | object | no (omitted = `{}`) | The API-level fields of the operation (below). Unknown keys are refused |
| `confirm_irreversible` | boolean | `soft_delete` only, and `true` | Only on the one `soft_delete` call the user approved; refused on every other call |

| Operation | § | Does | Side effects | Key input |
|---|---|---|---|---|
| `filter` | §8.1 | List forms by exact column values | read | `args.itemType: "form"` |
| `get_by_slug` | §8.2 | Read one form by slug | read | `args.slug` |
| `get` | §8.3 | Read one form by id | read | `args.id` |
| `list` | §8.4 | Paginated list with search, filters, sort | read | — |
| `create` | §8.5 | Save a new form | ⚠️ writes | `args.data` |
| `update` | §8.6 | Patch a form, key by key | ⚠️ writes | `args.id`, `args.data` |
| `soft_delete` | §8.7 | Delete the form, its publication and its grants | ⚠️⚠️ deletes | `args.id`, `confirm_irreversible: true` |
| `where_used` | §8.8 | List the items that name the form | read | `args.id` |
| `publish` | §9.1 | Replace the publication with the last saved draft | ⚠️ goes live | `args.slug` |
| `get_publication` | §10.1 | Read the publication, or `data: null` | read | `args.slug` |
| `resolve` | §10.2 | The publication resolved for a new, empty record | read | `args.slug` |
| `validate_schema` | — | `create`'s input checks on `args`; writes nothing | read | `validate_schema_as: "create"` |

**`args` properties** (as the tool's schema gives them):

| `args` key | Type | Used by | Notes |
|---|---|---|---|
| `itemType` | `"form"` | `filter` (required) | exactly `form` |
| `id` | string (UUID) | `get`, `update`, `soft_delete`, `where_used` (required); `filter` | 8-4-4-4-12 hex, any case, checked before the call |
| `version`, `depth` | number | `filter` | exact match, whole numbers, checked before the call |
| `enabled`, `isDeleted` | boolean | `filter` | JSON booleans; a form is never stored with `isDeleted` `true` |
| `name`, `description`, `fullPath` | string | `filter` | exact match, case-sensitive |
| `slug` | string | `get_by_slug`, `publish`, `get_publication`, `resolve` (required); `filter` | 1–100 characters, exact, case-sensitive |
| `parentItemId`, `createdBy`, `modifiedBy` | string (UUID) | `filter` | exact match, checked before the call |
| `page` | number | `filter` (≥ 1, 1-based, default 1); `list` (≥ 0, 0-based, default 0) | two meanings |
| `limit` | number | `filter` | 0–100, default 25; 0 returns an empty list |
| `include_locked` | boolean (or `true`/`false`/`1`/`0`/`yes`/`no`/`on`/`off`/`y`/`n`/`enabled`/`disabled`) | `filter`, `list` | adds locked rows of restricted forms the caller may not view |
| `fetchType` | `paginated` \| `list` | `list` | `list`: every match, `page`/`pageSize` not sent, `pagination.page` and `page_size` `null` |
| `pageSize` | number | `list` | 1–100, default 25 |
| `slugContains` | string | `list` | case-insensitive substring of the slug; `%` and `_` are wildcards |
| `search` | string | `list` | case-insensitive substring of name or slug; `%` and `_` are wildcards |
| `area` | string | `list` | rows whose `area` contains exactly this code (trimmed, case-sensitive) |
| `unclassified` | boolean (or the texts above) | `list` | `true`: rows with an empty `area` (with `area` too, nothing matches) |
| `sortModel` | array of `{ field, sort: asc \| desc }` | `list` | `field` one of the camelCase row keys (`id`, `itemType`, `isDeleted`, `version`, `enabled`, `parentItemId`, `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`, `area`, `aclRequired`); default `createdAt` desc |
| `filterModel` | array of items, or `{ items?, logicOperator?, quickFilterValues?, quickFilterLogicOperator? }` | `list` | item `{ field, operator, value? }`; operators `contains`, `doesNotContain`, `equals`, `doesNotEqual`, `startsWith`, `endsWith`, `isEmpty`, `isNotEmpty`, `is`, `not`, `isAnyOf`, `=`, `!=`, `>`, `>=`, `<`, `<=`, `after`, `before`, `onOrAfter`, `onOrBefore` (§5) |
| `parameters` | `{ id? }` | `create` (no `id`), `update` (`id` = `args.id`) | request options |
| `data` | object (below) | `create`, `update` (required) | item data |

**`args.data`** (snake_case, §6.1):

| Key | Type | Create | Update | Notes |
|---|---|---|---|---|
| `slug` | string | required | required, the stored slug | `^[a-z][a-z0-9_-]{0,127}$`, not starting with `sys_`, unique across all stored config items; never changes |
| `item_type` | string | required | required | exactly `form` |
| `cfg_data` | object | required | optional | create: the form definition. update: absent keeps the stored one; sent, it replaces it whole; `null` refused |
| `name` | string ≤ 255 | absent or `""` → the slug | trimmed; blank refused; absent keeps | |
| `description` | string ≤ 1000 or `null` | stored as sent | trimmed; `null`, `""` or blank clears; absent keeps | |
| `parent_item_id` | string (UUID) | optional | absent keeps | stored as sent |
| `full_path` | string ≤ 500 | absent or `""` → the slug | blank fails with 409 `23502` | |
| `enabled` | boolean or `null` | `null`/absent → `true` | `null` fails with 409 `23502` | a label only (Safety) |
| `area` | array of strings | absent → `[]` | an array replaces, `[]` clears, absent keeps | functional-area **codes** (P1), checked again on every save |
| `acl_required` | boolean | only `false` or absent | a change needs manage | leave it out (see "Authoring conventions") |
| `acl_grant` | `{ role_id?, view?, execute?, edit?, publish?, delete?, manage? }`, each `allow` \| `deny` \| `null` | refused by the tool (T9) | read only when turning `acl_required` on | `manage` must be `allow` |
| `version` | integer | ignored | ignored | never send it |
| `id` | string (UUID) | forbidden | optional, must equal `args.id` exactly | never send it on create |

**`cfg_data`** (§6.2–§6.9): `slug` (optional copy, equal to `data.slug` when set: `SLUG_DENORM_MATCH`), `target_domain` (stored as sent), `domain`, `process_slug` (stored, read by no form endpoint), `form_type` (`entry` \| `edit` \| `detail` when set), `data_source` (`{ source_type?: domain | data_view, slug? }`), `layout` (`{ layout_type?: form | table, default_columns?, action_bar_position?, sections? }`), `client_rules` (array). Retired keys are refused: `field_defaults`, top-level `fields`, `data_source.column_mapping`, `layout.meta`, section `items`, `rows` and `condition`, entity `kind`, field `read_only`, `picklist_slug` / `picklist_parameters` / `picklist_source_type`, and `type` `dex`. The entity rules, the 14 entity types and the client-rule shape are in `references/design.md`.

### `filter`

- **Purpose:** list forms by exact column values (§8.1), e.g. "is there a form with this exact name". Read only; no card.
- **Inputs:** `itemType: "form"` (required) and any of `id`, `version`, `enabled`, `name`, `description`, `slug`, `fullPath`, `depth`, `createdBy`, `modifiedBy`, `parentItemId`, `isDeleted`, `page` (1-based), `limit`, `include_locked`. Filters combine with AND.
- **Output:** `data` is an array of 21-key camelCase rows (`id`, `itemType`, `isDeleted`, `version`, `enabled`, `parentItemId`, `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`, `area`, `aclRequired`). No order, no total, no `pagination`. A caller who may view no form gets `data: []`.
- **Errors:** request-layer 400s with `details[]`; 500 `Failed to fetch config items by columns` when a filter value can't be read (the tool checks UUIDs and numbers first).
- **Example:** `{ "operation": "filter", "args": { "itemType": "form", "name": "Service request" } }`

### `get_by_slug`

- **Purpose:** read one form by its slug (§8.2). Read only.
- **Inputs:** `slug` (required, 1–100 characters, exact).
- **Output:** the 21-key row, plus `published_area` (always `null` for a form) and `access` `{ acl_required, can_view, can_edit, can_execute, can_publish, can_delete, can_manage }`. `data.id` feeds `get`, `update`, `soft_delete` and `where_used`; `data.cfgData` is the saved layout; `data.version` the saved version.
- **Errors:** 404 `NOT_FOUND` (no live form with this slug, or an unrestricted one the user can't view: say both); 403 `ACCESS_DENIED` `You don't have access to this item.` for a restricted form the user can't view, with `meta.restricted_by` naming what restricts it and who manages that. A slug of another item type is not found.
- **Example:** `{ "operation": "get_by_slug", "args": { "slug": "frm-service-request" } }`

### `get`

- **Purpose:** read one form by id (§8.3). Read only. Use it before every `update` and before the publish and delete cards.
- **Inputs:** `id` (required, a UUID from a result in this conversation).
- **Output:** as `get_by_slug`.
- **Errors:** 404 `NOT_FOUND` (none, or not viewable); 404 `Config item type mismatch: expected form, got <item_type> not found` for another type's id; 403 `ACCESS_DENIED` as above.
- **Example:** `{ "operation": "get", "args": { "id": "7c1f0e2a-4b3d-4e5f-8a9b-0c1d2e3f4a5b" } }`

### `list`

- **Purpose:** find forms by name or slug, by area, or page through them (§8.4). Read only.
- **Inputs:** `fetchType`, `page` (0-based), `pageSize`, `slugContains`, `search`, `area`, `unclassified`, `include_locked`, `sortModel`, `filterModel` (table above). A malformed `sortModel` or `filterModel` is ignored by the platform, without an error (§5).
- **Output:** `data` is an array of the 21-key rows; with `include_locked`, locked rows `{ id, slug, name, item_type, area, access: { can_view: false } }`. `pagination` is `{ page, page_size, total_records }`.
- **Locked rows:** pass `include_locked` only when the user asks about forms they can't open. Show a locked row as "Restricted: you can't view it", with its name and area, and offer no action on it (§5, §8.1, §8.4; T6).
- **Example:** `{ "operation": "list", "args": { "search": "service", "pageSize": 25 } }`

### `create`

**Slug check before create (S1).** Once the slug is chosen, and before `validate_schema` and the create Review card, call `pivotly_check_slug` with `{ "slug": "<slug>" }`. It is a read: no card, no approval. Slugs are unique across every config item type, so a `get_by_slug` on this type alone is not enough. `taken` → name each holder (item type, name, deleted or not), propose a free slug and check it again; no create card. `unknown` → say which types could not be checked (`not_checked`) and add that as a warning line on the card. `available` → go on. The slug check reads current items only. A slug that a deleted form had is free again: a create with it is accepted, and the new form's versions continue after that slug's last version. The create can still be refused with a 409; then follow the error table.

- **Purpose:** save a new form (§8.5). ⚠️ Writes: one Review card, one yes. Saves a draft only; the form is not published.
- **Inputs:** `args.data` with `slug`, `item_type: "form"`, `cfg_data` (required), and `name`, `description`, `area`, `full_path`, `parent_item_id`, `enabled` as wanted. Never `parameters.id`, `data.id`, `data.version`, `data.acl_grant` (refused before the call, T9), or `acl_required: true`.
- **Output (201):** `meta` `{ action: "insert", id, slug, version, item_type: "form" }`; `data` the stored row in snake_case (`id`, `item_type`, `is_deleted`, `deleted_at`, `version`, `enabled`, `name`, `description`, `slug`, `full_path`, `depth`, `cfg_data`, `created_at`, `created_by`, `modified_at`, `modified_by`, `parent_item_id`, `area`, `acl_required`). The version is the slug's highest saved version + 1: 1 for a slug never used, more for a slug a deleted item had. Report the version the answer gives; never promise version 1.
- **Errors:** see "Errors → next action".
- **Example** (new form; P2 and P6 keys written):

```json
{
  "operation": "create",
  "args": {
    "data": {
      "slug": "frm-service-request",
      "item_type": "form",
      "name": "Service request",
      "description": "Intake form for service requests",
      "cfg_data": {
        "target_domain": "service_request",
        "form_type": "entry",
        "data_source": { "source_type": "domain", "slug": "service_request" },
        "layout": {
          "layout_type": "form",
          "default_columns": 12,
          "action_bar_position": "bottom",
          "sections": [
            {
              "id": "s_req001", "name": "section_1", "title": "Request", "cols": 12,
              "fields": [
                { "id": "i_cli001", "name": "client_name_field", "type": "field", "attribute": "client_name", "label": "Client name", "control": "text", "visible": true, "required": true, "enabled": true, "picklist": null, "col": 1, "row": 1, "col_span": 6, "row_span": 1 },
                { "id": "i_sta001", "name": "status_field", "type": "field", "attribute": "status", "label": "Status", "control": "select", "visible": true, "required": false, "enabled": true, "picklist": { "slug": "pkl-request-status", "parameters": [] }, "col": 7, "row": 1, "col_span": 6, "row_span": 1 },
                { "id": "i_dex001", "name": "dex_completion_checklist_block", "type": "pivotly:dex", "dex_slug": "dex-completion-checklist", "col": 1, "row": 2, "col_span": 12, "row_span": 2 }
              ]
            }
          ]
        },
        "client_rules": []
      }
    }
  }
}
```

### `update`

- **Purpose:** change a form (§8.6). ⚠️ Writes: one Review card, one yes. Patches key by key; saves a draft only.
- **Read first.** `get` the id in this conversation before any `update`. An update to an id that no live config item has creates a new form with that id when it sends `cfg_data`, and is refused with 400 `22023` `Missing required fields: item_type and/or cfg_data` without it; an id of another type's item is refused (`Item type conflict`) (§8.6). After an update, `meta.action` `insert` means a form was created: say so.
- **Item fields only** (name, description, enabled, area): leave `cfg_data` out (T4). The stored `cfg_data` is kept and checked again (§8.6).
- **Layout or rules:** take `data.cfgData` from the read, apply only the change, validate it with `validate_schema` as `create` (T5), and send the complete object as `data.cfg_data`, with `data.slug` from the read; keep every key you are not changing, editor keys and `default_columns` included. A `cfg_data.slug`, when present, must equal the stored slug.
- **Inputs:** `args.id` (required), `args.data` with `slug` (the stored one) and `item_type: "form"`, plus the keys that change. `args.parameters.id`, when sent, equals `args.id` exactly. Never `data.version`.
- **Output (200):** `meta` `{ action: "update", id, slug, version, item_type }` (`insert` for an unknown id); `data` the stored row. With an access change the user may lose view: message `Saved. You no longer have access to this item.`, `meta.access_lost` `true`.
- **Example** (description only, `cfg_data` left out):

```json
{ "operation": "update", "args": { "id": "7c1f0e2a-4b3d-4e5f-8a9b-0c1d2e3f4a5b", "data": { "slug": "frm-service-request", "item_type": "form", "description": "Intake form for new and returning requests" } } }
```

### `soft_delete`

- **Purpose:** delete one form (§8.7). ⚠️⚠️ Deletes: the delete card, the button (without the widget, the reply yes), then the typed slug, then the call. Only on an explicit request naming one form.
- **Effect:** removes the form, its publication (resolve then answers 404, `get_publication` `data: null`), the access grants on it, and its reference-index entries naming other items. Its saved history stays, with a maintenance log entry of the delete. Items that name the form never stop the delete: they come back as warnings and are not changed, and pages using the form stop showing it. Only a restore, which this tool doesn't offer, brings the form back: disabled and unpublished, without its grants and without area codes no longer published. The slug is free again after the delete; a new item created with it continues the slug's versions, and a later restore of the old form then answers `SLUG_IN_USE` (§8.7; T1).
- **Inputs:** `args.id` only (a form's id, from `get`, `get_by_slug` or `list`), and `confirm_irreversible: true` next to `operation`. Any other key in `args` (`parameters`, `data`, `force` included) is refused before the call (T1). The call deletes the item with this id whatever its type: send only a form's id.
- **Output (200, message `delete`):** `data` `{ id, item_type, slug, version }`; `meta.warnings[]` each `{ from_type, from_slug, name, ref_type, sources, published, refuse }` (a restricted one locked: no `name`, no `sources`, with `locked`); `meta.hidden_warn_count` (dependents left out because the user can't view them); `meta.log_id`; `meta.cleaned`; `meta.snapshot_written`; `meta.forced` `false`.
- **Errors:** 404 `NOT_FOUND` (no live item with this id, also a form already deleted); 403 `ACCESS_DENIED` `form.delete (and the item's resource ACL delete when restricted) is required` (no delete right: name `form.delete`; no retry); 403 `ACCESS_DENIED` `You don't have access to this item.` (restricted); 409 `CFG_ITEM_LOCKED` (see errors). A refused delete changed nothing: say "nothing changed".
- **Example** (only after the card, the button and the typed slug):

```json
{ "operation": "soft_delete", "confirm_irreversible": true, "args": { "id": "7c1f0e2a-4b3d-4e5f-8a9b-0c1d2e3f4a5b" } }
```

### `where_used`

- **Purpose:** list the items that name the form (§8.8): app pages, actions, rule sets, event rules, job schedules of the tenant, configuration packages. Read only; no card. It is the same list `soft_delete` returns as `meta.warnings`, and no entry in it stops the delete (T10).
- **Inputs:** `args.id` only, the form's id from a `get_by_slug` or `get` in this conversation.
- **Output (200, message `read`):** `data.dependents[]`, each `{ from_type, from_slug, name, ref_type, sources, published, refuse }`: `from_type` `app_page`, `action`, `rule_set`, `event_rule`, `job_schedule` or `package`; a schedule or a package has `name` `null` and its id as `from_slug`; a restricted dependent the user can't view has no `name` and no `sources`, and carries `locked` `{ restricted_by, can_override_access }`; `published` is `true` only for a rule set currently published. `meta` `{ action, function, id, item_type, slug, dependent_count, hidden_count }`: `hidden_count` counts the unrestricted dependents left out because the user can't view them. Only saved configuration counts.
- **Errors:** 404 `NOT_FOUND` (no live item with this id, also a deleted form); 403 `ACCESS_DENIED` (restricted form).
- **Example:** `{ "operation": "where_used", "args": { "id": "7c1f0e2a-4b3d-4e5f-8a9b-0c1d2e3f4a5b" } }`

### `publish`

- **Purpose:** make the last saved draft live (§9.1). ⚠️ Crosses a stage: its own card, built from the saved draft and `get_publication`, its own yes. Publish takes the last saved draft: unsaved edits are not published. It runs the form rules again and copies the saved `cfg_data` into the one publication, replacing it; resolve, the process engine and Form App pages use it at once. There is no unpublish. A refused publish leaves the previous publication in place (T2).
- **Inputs:** `args.slug` (required, 1–100 characters).
- **Output (200):** message `Form "<slug>" published.`; `data` `{ form_slug, version, domain, data_source_type, data_source_slug, published_at, component_manifest }`. Warnings (`DEX_HAS_ATTRIBUTE`) are not in the answer: read them with `get_publication` (`validation_result.warnings`).
- **Errors:** 400 `VALIDATION_FAILED` with `details[]`; 403 `ACCESS_DENIED` `form.publish (and the item's resource ACL publish when restricted) is required.`; 404 `NOT_FOUND` `Form "<slug>" not found.`; 403 `ACCESS_DENIED` `You don't have access to this item.` with the restriction in `meta` (see "Publish refusals").
- **Example:** `{ "operation": "publish", "args": { "slug": "frm-service-request" } }`

### `get_publication`

- **Purpose:** read what is live (§10.1). Read only. Needs `form.view`.
- **Inputs:** `args.slug`.
- **Output:** with a publication, `data` `{ id, form_slug, version, name, description, domain, data_source_type, data_source_slug, form_type, published_at, published_by, cfg_item_id, cfg_item_version, form_cfg, component_manifest, validation_result, created_at, created_by, modified_at, modified_by }`; `form_cfg` is the published `cfg_data`, `validation_result` `{ errors: [], warnings: [ … ] }`. Without one (never published, or deleted): `data: null`, message `Form has no active publication` — not an error.
- **Errors:** 403 `You do not have the form.view permission.` (no `error_code`); 403 `ACCESS_DENIED` for a restricted form.
- **Example:** `{ "operation": "get_publication", "args": { "slug": "frm-service-request" } }`

### `resolve`

- **Purpose:** what a user gets on a new record (§10.2): the publication, with each field's effective `visible`, `required` and `enabled`, picklist values and data-extension slot states. Read only. The tool sends no `x-app-slug` and no run-identity header: it answers for the signed-in user's own rights (`form.resolve` or `form.view`) (T3).
- **Inputs:** `args.slug`. There is no way to pass a record or field state (§10.2, §14).
- **Output (200):** `data` `{ form_slug, target_domain, record: {}, form, field_state, meta }`. In `form.layout.sections[].fields[]`, a field gets booleans for its flags (defaults `true`, `false`, `true`) and `picklist` (the enriched binding with `values`, or `null`); a `pivotly:dex` slot gets `active`, `visible`, `enabled`, `required` and `resolved_dex` (`resolution_status` `unresolved` or `invalid` with a `resolution_message` when it can't be resolved); everything else as stored. `data.meta.warnings[]` holds picklist warnings. Ignore the outer `meta.function`.
- **Picklists at resolve:** each picklist is read from its publication (§6.5.3). A static picklist that is unknown, never published or disabled, or a picklist with no publication (taken as static), gives its field `values` `[]` and a warning `STATIC_PICKLIST_RESOLVE_FAILED` with a `detail` in `data.meta.warnings[]`. A `domain_query` or `data_view` picklist gives no options for a new record, without a warning (§6.5.3, §14). When a field shows no options, check that the picklist is published, and hand its publish to manage-picklist.
- **Errors:** 404 `Form "<slug>" has no active publication. Publish the form first. not found`; 403 `You do not have the form.resolve, form.view permissions.` with no `error_code` (§10.2); 400 `22P02` `invalid input syntax for type boolean: "<value>"`.
- **Example:** `{ "operation": "resolve", "args": { "slug": "frm-service-request" } }`

### `validate_schema`

- **Only if the live tool lists it.** The test is the tool's input schema as the client shows it at run time (its `operation` enum), never this text. If `validate_schema` is not there, or a call is refused because `operation` does not accept it, skip every validation step for the rest of the conversation and go straight to the Review card; never report that as a payload problem.
- **Purpose:** run `create`'s input checks on `args` and write nothing (T5). Read only, no card, crosses no stage. It has one source, `create`: `validate_schema_as` takes only `"create"`.
- **Inputs:** `validate_schema_as: "create"` and exactly the `args` a `create` would be sent. For a `create`: the exact create args. For an `update` that sends `cfg_data`: the same `data` as `create` args, with the complete `cfg_data` and the stored slug, leaving out `args.id`, `parameters`, `data.id` and `acl_grant`, which `create` doesn't take. An `update` of item fields only (name, description, enabled, area, `acl_required` with its `acl_grant`) sends no `cfg_data` and has no layout to check: skip `validate_schema` and go to the Review card (T4, T5). The platform checks the stored `cfg_data` again at save (§8.6): a refusal is the name-only update error row. Leave tool-level parameters (`confirm_irreversible`) out.
- **Passed** (the result text starts with `validation: passed`): show the Review card for the same payload. The card may carry one muted line from the result's `not_checked`, e.g. "Checked before saving · uniqueness, references and permissions are checked when it saves".
- **Rejected** (an error listing each issue with its path, e.g. `operation "create": args.data.slug: …`): no card. Fix mechanical issues yourself (a missing key with a documented default, a key P6 always writes, your own type or format mistake). A fix that changes a value the user gave or what they asked for (their slug, a field, a slot, a position or width they gave) is asked first: show the issue and the proposed change in plain words and wait. Values only the user knows are asked the same way. Then validate again; after 3 failed rounds, stop and report the remaining issues.
- **What it can't see:** rules the platform applies at save come back from the save: an `area` code that is not a published, active functional area (`FA_NOT_PUBLISHED`), a slug already taken, permissions. A pass never replaces the user's yes; never retry a failed write automatically.
- **Example:** `{ "operation": "validate_schema", "validate_schema_as": "create", "args": { "data": { "slug": "frm-service-request", "item_type": "form", "cfg_data": { "target_domain": "service_request", "layout": { "layout_type": "form", "default_columns": 12, "sections": [] } } } } }`

## Building a form

What P3 and P6–P10 hold in full is in `references/design.md`; this section holds what every save needs.

- **Slugs.** At create, suggest `frm-<name>` and confirm the slug with the user: it can't change once the form exists. After a delete the slug can be used again: a new form, or any config item, created with it continues its version numbers after the deleted form's last one, and a later restore of the deleted form then answers `SLUG_IN_USE`. `frm-` is only a convention (§2). Keep a slug to at most 100 characters: a longer one saves, but `get_by_slug`, `publish`, `get_publication` and `resolve` take at most 100 (§2, §6.1, §8.5–§8.7).
- **P1 · `area` holds functional-area codes, never slugs.** Each value of `area` is the **code** of a published, active functional area (§6.1), for example `finance`, never its `fa-` slug (`fa-finance`). Take the codes from `config-item_functional-area` `list_published`, each area's `code`; when the user names an area by its display name or its slug, find its code there, and offer the list when nothing matches. Never derive a code by stripping `fa-` without that check. An unknown or unpublished code fails the save with 400 `FA_NOT_PUBLISHED` (§8.5, §8.6): say which value, and offer the published codes. Stored codes are checked again on every save (§14): an update failing with `FA_NOT_PUBLISHED` for a code the user didn't send means an area the form already had was unpublished or deactivated; offer to remove it from `area`, or to send `[]` to clear it.
- **Areas on update.** Send the whole list: the stored codes plus or minus the change; an array replaces the stored list, `[]` clears it, absent keeps it (§8.6). "put this form in the Sales area" → `list_published` → the area's `code` → `update` with `area` = the stored codes plus that code. A refused area change (403 `ACCESS_DENIED`, §8.6) → name the area from the refusal's `meta` (`area`, or `restricted_area`) and, when `meta.managing_roles` is there, the roles that manage it.
- **P2 · Grid columns: 12 unless the user asks otherwise.** On every new form, send `layout.default_columns: 12`, as the Portal's form editor does (§6.6). Use another value only when the user asks for one; on an update, keep the form's stored value unless the user asks to change it. Any value is stored as sent (§6.4), and the Form App uses it as the column count of a section that has no `cols` of its own (§6.7).
- **P4 · Control types and action variants.** A field's `control`: only `text`, `textarea`, `number`, `date`, `datetime`, `select`, `lookup`, `checkbox`, `json` (any value is stored as sent, §6.6; send only these). An action's `variant`: only `filled`, `outline`, `subtle` (stored as sent, read by no platform runtime; the user picks the look). Entity types: only the 14 types §6.5 lists; never `layout:tabs`, which the Portal's editor offers and save and publish refuse (`INVALID_FIELD_TYPE`, §6.6). A dropdown is `control` `select` with a binding: the field's own, or the domain's default for its attribute (§6.5.3); P3 checks that the picklist exists.
- **P6 item 1 · The design question.** Ask it once on every `create`, unless the user has already described a layout, and whenever the user asks to redesign or rearrange a form. A described layout means positions, widths, columns or sections for the fields, or "your choice" (which means Suggest a layout). Naming the fields is not a layout: "Form only for now, using the five fields" says which fields, not where they go, so ask. Ask after P3's reads and before placing anything, as a constrained choice when the host has one (a tool for it loaded or listed to be loaded counts), recommended option first and marked; otherwise in one line of chat. With no answer, use Suggest a layout. The options:
  - **Suggest a layout** (recommended, the default): sections by topic (the groups the user names, else groups the attribute names suggest); fields half width, two to a row, in the domain's order; `textarea` and `json` fields full width; the record header on the first row of the first section; data-extension slots full width after their section's fields; the action bar full width on the last row of the last section.
  - **I'll place the fields:** per section, ask which fields go in it, their order, and each one's width (full, half, third, quarter, or a number of columns); place them in that order (`references/design.md`, "Grid and placement").
  - **Editor defaults:** one section titled "New Section", every item in the user's order at its default size, placed by the placement rule. This is what the Portal's editor produces when each item is clicked in its palette.
- **P6 item 2 · Written on every `create` and `update` (mandatory)** that sends `cfg_data` (an update of item fields only sends no `cfg_data`, T4, and so writes none of these). `layout.layout_type` is a string: `"form"` on create, and on an update whose stored layout has no string `layout_type`; a stored `form` or `table` (§6.4) is kept. `layout.sections` is an array. `layout.default_columns` per P2, and a `cols` on every section (a new section gets the form's `default_columns`; a stored `cols` is kept). A new section: `id` `s_` plus 6 lowercase letters or digits, `name` `section_<n>`, and a `title`. A new entity: `id` `i_` plus 6 lowercase letters or digits, `name` as the editor writes it, and explicit `col`, `row`, `col_span` and `row_span`, whole numbers ≥ 1. Ids are unique across every section and entity (`DUPLICATE_LAYOUT_ID`, §6.4). On an update, untouched items keep their `id`, `name` and position. Why: when `layout_type` is not a string, or sections use `items`, the Portal's editor converts the form as it opens it and a Portal save after a layout or rule edit stores the loss (§6.7); a section with neither `cols` nor `default_columns` is drawn in 2 columns by the Form App (§6.7).
- **P7 item 1 · The component question,** once after the fields on every `create`, and whenever the user asks what else a form can hold. Offer first, each with what it does: each data extension P3 read for the domain (its name and slug), as a `pivotly:dex` slot; a record header (`pivotly:record_header`); an action bar (`pivotly:action_bar`), whose choice starts the button flow, way (b). Then one line naming the rest as placeholders (`references/design.md`, "Components"). Place one only when the user asks for it, and call it a placeholder in the card.
- **P7 item 2 · The button flow,** whenever the user adds a button (a single action) or the action bar, or asks which buttons a form can have. A single `action` entity draws no button in the Form App: it shows as a placeholder; a non-blank `action_slug` is collected into the publication's `component_manifest.actions` (§6.5.4, §9.1). The action bar takes no slug: it shows the buttons of the process the page is bound to, and only on such a page. Offer three ways together, as a constrained choice when the host has one:
  - **(a) A slug the user gives:** `config-item_action` `get_by_slug`. Not found → P3 item 8's choices.
  - **(b) The actions of the form's domain,** in order: `config-item_process` `list` filtered on `cfgData` containing `"<target_domain>"` (the skill's only process read; keep only exact `cfgData.target_domain` matches, enabled or not); `config-item_rule-set` `list` with the same filter, collecting the slugs of `action_selection` rules; `config-item_action` `list` with `fetchType` `list` and `slug` `isAnyOf` those slugs. Show each action's name and slug, whether it is enabled, and the process that uses the domain.
  - **(c) Enabled actions:** `config-item_action` `list` with `enabled` `equals` `true`, a search word from the user, `pageSize` 25, sorted by `name`; offer the next page.
  - **The pick:** from (b), when a process uses the domain, offer the action bar first, then give P10's note; otherwise place a single `action` with the chosen `action_slug`, never one without a slug or with a slug no read returned (§6.5.4). The card carries the button-flow note (Review card). The exact calls, the empty cases and P10's words are in `references/design.md` ("Components").
- **P10 · The Fields rule note (button flow only).** When the user picks the action bar or actions from way (b) and a process uses the form's domain, say once per form, before the card, in `references/design.md`'s words: on a page bound to that process every field is hidden and read-only unless the domain's rule set has a Fields rule that shows it, and a direct form applies no stage rules (`process-engine.md` §6.6, §14 #8). It never blocks the save or changes the payload. Offer the manage-rule-set skill. Never in `create` or `update` otherwise.
- **Authoring conventions** (defaults this skill chooses):
  - Leave `acl_required` out on create (`true` is refused with `ACL_MANAGE_GRANT_REQUIRED`, §8.5), and on update unless the user asks. To restrict a form: create it, then one `update` with `acl_required: true` and an `acl_grant` for a role that keeps manage (§8.6; T9: `create` takes no `acl_grant`).
  - Never send `data.version`, or `data.id` / `parameters.id` on create (§6.1, §8.5).
  - Send ids, names, `attribute`, `dex_slug` and `target_id` as strings (§6.4, §6.5, §6.9). A key the form rules read as text is **blank** when it is absent, JSON `null` or `""`; inside `cfg_data` spaces are not trimmed, so `" "` is not blank. A value that is not a string is read as its JSON text: `"id": 5` is not blank, and it counts as the same id as `"id": "5"` (`DUPLICATE_LAYOUT_ID`) (§6).
  - A picklist parameter's `value` is a string: fill every parameter or remove the entry (§6.5.3).
  - Before every validation, walk the `cfg_data` rules, then P6's pre-flight: fix what you can; ask before changing a position or width the user gave.
- **Editor keys no runtime reads.** `format`, `constraints` and the other keys of §6.6 that no runtime reads are stored as sent: tell the user so, and never describe one as a limit the user's entry must meet. "limit the title to 120 characters" → `update` `constraints.max_length`, and say it is kept with the form, for reference (§6.6, §14; P8).
- **A create copied from another form** drops `slug` inside `cfg_data`, or sets it to the new slug (`SLUG_DENORM_MATCH`, §6.2).

## Shared mechanics

- **Envelope (§4).** Success: `{ data, meta, status, error: false, message?, pagination? }`. Error: `{ data: null, meta, status, error: true, message, details?, error_code? }`. Read an error result's `status`, `message`, `error_code` and `details`; read codes from `error_code` (or `details[].code` for form issues), never from `message`. A 401 `USER_NOT_IN_IAM` puts its code in `meta.code`.
- **`details`.** A request-layer refusal lists `{ field, message, code }` per issue; a form-rule refusal (`INVALID` on save, `VALIDATION_FAILED` on publish) lists form issues `{ path, code, detail, severity, remediation, current?, proposed? }` (§6.10): `severity` `error` or `warning`; `remediation` `none`, `rename_and_retry` (`VALUE`, `RESERVED_PREFIX_SYS`, `SLUG_DENORM_MATCH`, `LEGACY_ITEMS_ARRAY`, `LEGACY_DEX_CONTROL`, `LEGACY_KIND_DISCRIMINATOR`, `LEGACY_READ_ONLY`, `LEGACY_FLAT_PICKLIST_TRIO`, `INVALID_PICKLIST_SLUG`, `INVALID_RECORD_LABEL_ATTRIBUTE`, `INVALID_PICKLIST_PARAMETER_SHAPE` at a parameter `name`, `DEX_HAS_ATTRIBUTE`, `DUPLICATE_LAYOUT_ID`, `DUPLICATE_DEX_SLUG`, `INVALID_CONDITION_ID`) or `drop_and_recreate` (`LEGACY_TOP_LEVEL_FIELDS`, `LEGACY_SECTION_CONDITION`); `current` the offending value; `proposed` only for `SLUG_DENORM_MATCH`. Issue codes by area (§11): item `REQUIRED`, `VALUE`, `RESERVED_PREFIX_SYS`, `TYPE`, `SLUG_DENORM_MATCH`; top level `LEGACY_FIELD_DEFAULTS`, `LEGACY_TOP_LEVEL_FIELDS`, `INVALID_FORM_TYPE`; data source `INVALID_DATA_SOURCE_TYPE`, `LEGACY_COLUMN_MAPPING`; layout `LEGACY_META_WRAPPER`, `INVALID_LAYOUT_TYPE`; sections `LEGACY_ITEMS_ARRAY`, `LEGACY_SECTION_ROWS`, `LEGACY_SECTION_CONDITION`; entities `LEGACY_DEX_CONTROL`, `INVALID_FIELD_TYPE`, `LEGACY_KIND_DISCRIMINATOR`, `FIELD_TYPE_REQUIRES_ATTRIBUTE`, `LEGACY_READ_ONLY`, `LEGACY_FLAT_PICKLIST_TRIO`; picklist binding `INVALID_PICKLIST_SLUG`, `INVALID_RECORD_LABEL_ATTRIBUTE`, `INVALID_PICKLIST_PARAMETER_SHAPE`; slots `DEX_REQUIRES_DEX_SLUG`, `DEX_HAS_ATTRIBUTE` (warning); whole layout `DUPLICATE_LAYOUT_ID`, `DUPLICATE_DEX_SLUG`; client rules `INVALID_CLIENT_RULE_LOGIC`, `EXPRESSION_REQUIRED_FOR_EXPRESSION_LOGIC`, `INVALID_CONDITION_OP`, `INVALID_CONDITION_ID`, `INVALID_TARGET_TYPE`; a failed check `INVALID`. All issues come at once; only errors reach `details`, and warnings never fail a save or publish.
- **A refusal before the call.** The tool checks inputs (UUIDs, types, unknown keys, `acl_grant` on create, extra keys on `soft_delete` and `where_used`) before sending: such a refusal names each path and sent nothing.
- **Paging has two meanings:** `page` is 1-based for `filter` (with `limit`) and 0-based for `list` (with `pageSize`) (§5, §8.1, §8.4).
- **Key styles by layer:** request bodies are snake_case (`item_type`, `cfg_data`); read rows of `filter`, `get_by_slug`, `get` and `list` are camelCase (`itemType`, `cfgData`, `aclRequired`); save, delete, publish, publication and resolve answers are snake_case (§14). Copy each as its layer spells it: send `cfg_data` built from a read's `cfgData`.
- **Stored objects** come back with keys re-ordered (shorter keys first); never rely on key order (§4).
- **The editor keys each control takes** (stored as sent, §6.6): `format` `{ min_rows, max_rows, trim, transform, step, decimal_places, currency_code, percent, default_to_today, display_format, allow_clear, multiple }` and `constraints` `{ min, max, max_length, pattern }`; a field from a data view column also `source_attribute`, `source_locked`; an action `variant`, `color`, `ineligible_behavior`; an action group `source`.

## Workflows

Each ⚠️ step ends in a Review card: render it, then wait. A stage boundary is a hard stop.

### Find a form

1. A slug → `get_by_slug`. A name or part of one → `list` with `search`.
2. One match → give its name, slug, id, version, enabled, form type, areas and sections in plain words. Several or none → show them and ask; never pick one.

### Create or update a form

1. **Settle the form.** Update: find it and `get` it (keep its `id`, `slug`, `version` and `cfgData`). Create: the purpose and the slug (suggest `frm-<name>`, confirm it), then the S1 slug check (under `create`). Settle `target_domain`: on create, ask for it or confirm the one the user named; on update, keep the stored one unless the user changes it.
2. **P3, the domain check** (`references/design.md`, "Missing references"): `config-item_domain` `get_by_slug` with `target_domain` (not found, or no `schema` → stop, ask for another domain; no save); `config-item_data-extension` `list` for the domain's data extensions; `config-item_action` `list` only when the form names actions; `config-item_picklist` `list` only when a field names a picklist. Compare, list each problem by section and item, and settle each with the user's choice. Never drop, keep or change anything without it.
3. **The P6 design question** (create, or a redesign), then the fields (control from the attribute's data type, P8 in `references/design.md`).
4. **The P7 component question** (create).
5. **Build `cfg_data`** with P2, P4, P6 and P8 (and, when the user asks, client rules per P8 item 5: say in plain words what each rule does before the card). P1 when an area is asked for.
6. **P6's pre-flight** (a `create`, or an `update` that sends `cfg_data`): no overlaps, `col + col_span − 1 ≤ cols`, `row_span ≤ 24`, unique ids, no `layout:tabs`. Fix what is mechanical; ask before moving anything the user placed.
7. **Validate, for a `create`, or an `update` that sends `cfg_data`, only if the live tool lists `validate_schema`** (otherwise go to step 8): `validate_schema` with `validate_schema_as: "create"` and the args as the `validate_schema` section says. Rejected → fix mechanical issues yourself; a fix that changes a value the user gave or what they asked for: show it and ask first; values you can't know: ask. Validate again; after 3 rounds, stop and report. Passed → step 8.
8. ⚠️ **One Review card with the P9 preview** for exactly that payload → Review card (render, then wait). A requested change goes back to step 2 when fields, slots, rules, actions, picklist bindings or `target_domain` changed, to step 5 for a layout change, otherwise to step 7.
9. Call `create` or `update` with exactly that payload. On an error: the error rows below (P5), a proposed fix, back to step 7. Never retry unasked.
10. **Report:** create → `meta.id`, the slug and the version the answer gives (a slug a deleted form had continues its versions: never promise version 1); update → the new version (and `meta.action` `insert` means a form was created). Say the publication is unchanged. **STOP:** offer "Publish a form"; continue only on a separate yes.

### Add a button

1. P7 item 2's button flow: offer ways (a), (b) and (c) together; run the chosen reads (`references/design.md`, "Components").
2. The pick: the action bar (from (b), when a process uses the domain) or a single `action` with a slug a read returned. P10's note when it applies, once per form, before the card.
3. Then as "Create or update a form" from step 2: P3, the pre-flight, validation, ⚠️ the card (with the button-flow note) → Review card (render, then wait), the save, the report. Creating or changing an action is manage-action's; adding it to a rule set is manage-rule-set's.

### Show me the form

Preview the payload being built, else the stored draft (`get`), else the publication (`resolve`). The note says which (draft, or published version n) and the column count used. Render the preview part alone (`title` such as `preview_frm_service_request`, no buttons), or the text grid. No write.

### Publish a form

1. `get` the form and `get_publication` its slug: the saved version and the published one (or `data: null`). Publish takes the last saved draft: unsaved edits are not published.
2. ⚠️ The publish card, built from the saved draft: rows Slug, Saved version, Published version now, Enabled; the settings line from `get_publication` → Review card (render, then wait).
3. Call `publish` with `args.slug`. Never report its `meta.publisher`: an internal label (§9.1).
4. Then `get_publication`, and report `version`, `published_at` and any `validation_result.warnings`.
5. On `VALIDATION_FAILED`: explain each `details[]` entry in plain words, offer "Create or update a form" (its own card), then publish again (its own card). Other refusals: "Publish refusals".

### Is it live? What will the user see?

- "is it published", "why does the page show the old form" → `get` and `get_publication`: different versions, or `data: null`, mean pages and resolve still show an older copy or nothing.
- "what will the user see" → `resolve` (a new, empty record): sections, fields, flags, picklist options and slot states in plain words, and the preview drawn from the result. It shows the publication: if the versions differ, say the preview isn't the saved draft.
- `resolve` answers for the signed-in user's own rights. What an app user sees on a Form App page is granted through the page, which this tool doesn't reach: a refused `resolve` here says nothing about the page, and never offer to send a header (T3).

### A form on a Form App page

The form must be published first: check with `get_publication` (the Portal's Pages tab asks for the same check before a page save, §6.7). Bind it on the page with manage-app-page, and publish the page or app there. A page or app publish neither publishes nor checks the forms it names; a page bound to an unpublished form saves and publishes, then fails at resolve (§1, §9.1, §14).

### Resolve for an existing record

Resolving a form for an existing record (§10.3) is not in this tool: say so, never improvise a call, and offer `resolve` for a new record. Record work through a process → build-process-engine.

### What names a form

1. "what uses this form", "what points at this form", "what will still name it if I delete it" → `get_by_slug` (or `get`) for the id, then `where_used` `{ id }`. It is a read: no card.
2. Show each item that names the form by type, name and slug; a locked one as "Restricted: you can't view it"; the hidden count, when above 0, as "{n} more you can't view"; an empty list as "nothing names it".
3. Changing an item that names the form is its own skill's: pages → manage-app-page, actions → manage-action, rule sets → manage-rule-set. Never offer to change them as part of the delete.

### Delete a form

1. Only on an explicit request naming one form. "disable it", "turn it off", "take it offline", "unpublish it" are not a delete request (see "Stop a form being used").
2. `get` (or `get_by_slug`), `get_publication` and `where_used`. Name the slug and whether a publication is live.
3. ⚠️⚠️ The delete card (Review card, "Delete card"), with the "Named by" row from step 2 → Review card (render, then wait).
4. After the button, or without the widget after the yes, ask in chat: "Type the slug `<slug>` to confirm the delete." Call only on an exact match; otherwise show the card again.
5. Call `soft_delete` with `args.id` only and `confirm_irreversible: true` next to `operation`, on that one approved call. A refusal naming `confirm_irreversible` means nothing was sent: show the card again and wait.
6. Report the answer's `meta.warnings` (each item that names the form, by type, name and slug; a locked one as "Restricted"; `meta.hidden_warn_count` as "{n} more you can't view") and say each now names a form that is gone. Then `get_by_slug` expecting not found. A refused delete changed nothing: say "nothing changed".

### Stop a form being used, enable it again

- "unpublish it", "take it offline", "turn it off", "disable it" → there is no unpublish (§9.1), and `enabled: false` is a label only: explain this, and offer to change the page's binding with manage-app-page. The answer doesn't name the delete, not even as an option; "Delete a form" applies only once the user asks for a delete.
- "enable it again" → ⚠️ `update` with `data.enabled: true` (item fields only, `cfg_data` left out) → Review card (render, then wait).

### Locked rows

Pass `include_locked` to `list` or `filter` only when the user asks about forms they can't open. Show each locked row as "Restricted: you can't view it", with its name and area, and offer no action on it (§5, §8.1, §8.4; T6).

## Errors → next action

Read codes from `error_code` and `details[]` (§4, §11; P5); never parse them from `message`.

| Error | Next action |
|---|---|
| A refusal before the call (the tool names each path) | Nothing was sent: fix the named path, validate again, new card |
| 401 (`Missing bearer token`, `Token validation failed`, `USER_NOT_IN_IAM`, …) | A connection problem: tell the user to reconnect; don't retry with other inputs |
| A missing permission (403 naming `form.create`, `form.edit`, `form.delete`, `form.publish`, `form.view`, `form.resolve`, `acl.manage` or `acl.override`) | Say which permission the call needs, as §3.7 names it; no retry; roles → admin-roles-permissions |
| 404 on a read, an update or the delete | The form may not exist, or it is unrestricted and the user can't view it: say both (§3.5); re-check with `list` |
| 403 `ACCESS_DENIED` `You don't have access to this item.` | A restricted form the user can't view: say so, naming what restricts it and who manages that from `meta.restricted_by` (§3.5) |
| 400 with request-layer `details[]` (`{ field, message, code }`, §4) | Fix the named field, validate again, new card |
| 400 `Item type mismatch: URL specifies "form" but body specifies "<item_type>".` | Send `item_type: "form"` |
| 400 `INVALID` with `details[]` | Read each entry's code and path (§6.10), fix it, run `validate_schema` again, new card |
| 400 `FA_NOT_PUBLISHED` | P1: say which code; offer the published codes; for a stored code, offer to remove it or send `[]` |
| 400 `ACL_MANAGE_GRANT_REQUIRED` | On create: leave `acl_required` out. On a restricting update: send an `acl_grant` for a role that keeps manage |
| 400 `ACL_GRANT_INVALID` | Fix the `acl_grant` (a live, enabled role; `manage` `allow`) |
| 400 `22023` `Slug "<slug>" already exists with item_type "<item_type>"…` (create) | The slug belongs to another type: choose another slug (S1 again) |
| 409 `23505` `Slug "<slug>" already exists…` | Another form holds the slug: offer another slug, or to update the existing form |
| 409 `23505` `duplicate key value…` | Another create of the same slug ran at the same moment and was saved first; nothing was saved |
| 409 `SLUG_BELONGS_TO_DELETED_ITEM` | The version chosen clashed with the slug's saved history; nothing was saved: offer to save again, and if it keeps failing, another slug |
| 409 `23502` | A required value is empty (`enabled: null` or a blank `full_path`): send a value |
| 400 `P0001` `Reference index build failed for "<slug>": <reason>` | Nothing was saved: show the reason |
| 400 `22023` `Slug mismatch …` | Send the stored slug |
| 400 `22023` `Item type conflict …` | The id is another type's item: re-check the id with `get_by_slug` |
| 400 `22023` `Missing required fields: item_type and/or cfg_data` | The id names no live item (unknown, or a deleted form's): re-check with `list`; an update to it would create a new form and must send `cfg_data` |
| 400 `ID should not be provided for creation. Use PATCH for updates.` | Drop the id |
| 400 `ID mismatch between URL and body.` | Send ids exactly as returned |
| 404 `NOT_FOUND` on an update | An unrestricted form the user can't view, or an id kept with a deleted mark: say the form may not exist or the user can't view it; re-check with `list` |
| 403 on an update (`You can't change this form…`, `Changing acl_required requires…`, area messages) | Say which right is missing; for an area, name the area from `meta.area` or `meta.restricted_area` and `meta.managing_roles`; no retry |
| A name-only update refused with the form rules' `details[]` | The stored layout no longer passes today's rules: show the rows, and fix the layout in the same update |
| 409 `CFG_ITEM_LOCKED` (update or delete) | Nothing changed. The form came from another environment and is locked: it is changed where it came from, then promoted or imported again. No override walkthrough, no offer |
| A 500 on a save | Not a form rule (§11): say so, and don't change the form to work around it. A path id or a tenant header that is not a UUID also gives a 500 (§11) |
| Publish 400 `VALIDATION_FAILED` | Explain each `details[]` entry; offer "Create or update a form", then publish again |
| Publish 404 `NOT_FOUND` `Form "<slug>" not found.` | Re-check the slug; it may also be an unrestricted form the user can't view |
| Resolve 404 `…has no active publication…` | Publish first, its own card |
| Resolve 400 `22P02` `invalid input syntax for type boolean` | Fix the field flag with an update (a JSON boolean), then publish again |
| Resolve 403 `You do not have the form.resolve, form.view permissions.` (no `error_code`) | The user holds neither code; no retry. It says nothing about a Form App page (T3) |
| `STATIC_PICKLIST_RESOLVE_FAILED` in `data.meta.warnings` | Not an error: the picklist is unknown, unpublished or disabled; hand its publish to manage-picklist |
| A refusal naming `confirm_irreversible` | Nothing was sent: show the delete card again and wait |

**Publish refusals.** A refused publish changed nothing: "Not published. Nothing changed, and the live publication stays." Name the kind: no publish right on the form (403 `ACCESS_DENIED` `form.publish (and the item's resource ACL publish when restricted) is required.`: name the permission; no retry; roles → admin-roles-permissions); a form the user can't view (404 `NOT_FOUND` `Form "<slug>" not found.` when it is unrestricted, 403 `ACCESS_DENIED` `You don't have access to this item.` with the restriction in `meta` when it is restricted: say it may exist); `VALIDATION_FAILED` (400 with the issues in `details[]`: see "Publish a form") (§9.1; T2).

## Hand-offs

Name the skill and stop; never restate its work:

- binding a form to a Form App page, and stopping a page using it → manage-app-page; the app and its publish → manage-app;
- the domain → manage-domain; data extensions → manage-data-extension; actions → manage-action; picklists and their publish → manage-picklist; functional areas → manage-functional-area;
- the process, its stages and its publish → manage-process; rule sets, Fields rules and action selection → manage-rule-set;
- roles, permissions and grants → admin-roles-permissions;
- filled-in record values → transact-core-data (the record write applies none of the form's flags, §1, §14); record work through a process → build-process-engine.

This skill keeps the form item, its publish, its publication and resolve for a new record.

## User phrasing → call

| User says | Call |
|---|---|
| "find the service request form", "which forms do we have" | `get_by_slug` or `list` with `search` (Find a form) |
| "create a form for service requests" | Create: P6's design question and P7's component question, then the card |
| "add a status field", "place the checklist extension" | `update`, P3 before the card |
| "put this form in the Sales area" | `config-item_functional-area` `list_published` → the `code` → `update` with `area` = stored codes plus it (P1) |
| "make it two columns" | `update`: `layout.default_columns` 2 (P2); offer to set each section's own `cols` too, and ask before moving what the user placed (P6) |
| "make the status a dropdown" | `update`: `control` `select` with a binding the user names and P3 found, or the domain's default (P4, P8) |
| "the domain changed, fix the form" | P3 against the domain, each problem settled with the user, then `update` |
| "why did my save fail" | Read `error_code` and `details[]` of the last result; Errors → next action |
| "let me design the layout myself" | P6 item 1, "I'll place the fields" |
| "put these two side by side", "make the notes full width" | `update`: positions and widths (P6, `references/design.md`) |
| "add the action buttons", "add a record header" | Action bar: the button flow, way (b) (P7 item 2); record header: `pivotly:record_header` on the first row (P7 item 1) |
| "add an Approve button", "add a button" | P7 item 2: the button flow, ways (a), (b), (c) |
| "which buttons can this form have", "what actions does this domain have" | P7 item 2, way (b) |
| "hide the notes when the status is open", "hide notes unless status is closed" | `update` with `client_rules` (P8 item 5 recipes) |
| "make the date required when it is closed" | `update` with two client rules (P8 item 5) |
| "limit the title to 120 characters" | `update` `constraints.max_length`; say it is kept for reference only |
| "show me the form", "what will it look like" | The P9 preview, no write |
| "why are all the fields hidden on the process page" | P10, explained on request; offer manage-rule-set |
| "publish the form", "publish it", "make it live" | Publish a form |
| "is it published", "why does the page show the old form" | `get` + `get_publication` |
| "what will the user see" | `resolve` |
| "resolve it for record X" | Not in this tool; offer `resolve` for a new record |
| "what uses this form", "what still names it" | `where_used` |
| "delete it", "delete the form" | Delete a form (⚠️⚠️, typed slug) |
| "unpublish it", "take it offline", "disable it" | No unpublish; `enabled: false` is a label only; offer manage-app-page; don't name the delete, not even as an option |
| "enable it again" | `update` with `data.enabled: true` |
| "submit / save this filled form" | transact-core-data |
| "put the form on a page" | `get_publication` first, then manage-app-page |
| "check this before saving", "is this valid?" | `validate_schema` with `validate_schema_as: "create"` |
| "show me the forms I can't open" | `list` with `include_locked: true`; locked rows get no action |

## Pitfalls

- **A field's `attribute` is stored as sent at save and publish, and resolve shows no value for one the domain lacks** (§6.5.1, §6.8): hence P3.
- **`area` holds codes, not slugs** (§6.1): hence P1.
- **The delete removes the form with its publication and its grants:** only a restore, which this tool doesn't offer, brings it back, disabled and unpublished and without its grants, and its slug can be reused meanwhile (§8.7).
- **`enabled: false` is a label only:** the form stays published and in use (§6.1).
- **Saving is not publishing** (§1, §9.1).
- **A layout without `layout_type` loses keys** when a Portal user opens it, edits the layout or rules and saves (§6.7; P6).
- **Without `cols` and `default_columns` the Form App draws 2 columns** (§6.7; P6).
- **A client rule hides its target until it matches** (P8).
- **A single `action` draws no button** in the Form App; the action bar does, on a page bound to a process (P7).
- **A `dex_slug`, an `action_slug` or a `picklist.slug` is stored as sent** (§6.5.2–§6.5.4, §6.8): P3 flags each missing one, and nothing changes without the user's choice.
- **`cfg_data` sent on an update replaces the stored one whole** (§8.6): a partial object loses every key left out.
- **An update to an unknown id creates a form** when it sends `cfg_data` (§8.6): always `get` first.
- **Field flags must be JSON booleans:** save and publish store any value, but resolve fails the whole form with 400 `22P02` on one it can't read (§6.5.1, §10.2).
- **Picklists and data extensions resolve differently:** picklists from their publications, data-extension slots from the saved data extension (§6.5.3, §10.2).
- **Operation names differ from the doc's:** the doc's `list` (§8.1) is the tool's `filter`, its `list_paginated` (§8.4) is `list`, and its `delete` (§8.7) is `soft_delete`.
