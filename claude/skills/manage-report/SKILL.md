---
name: manage-report
description: Find, read, list, create, update, publish, run, preview and permanently delete Pivotly reports (config items of item_type report whose cfg_data is an html, interactive or dataset report definition with parameters and data sources) through the Pivotly MCP tool config-item_report, checking every save with validate_schema first and following background runs to the end. Use it whenever someone mentions a Pivotly report, an rpt- slug, a report template, a dataset export or running a report, even without naming Pivotly, e.g. build a monthly sales report, add a region parameter to rpt-sales-summary, preview the report before saving, publish the report, run the sales report for south as a PDF, is my report run done, why did the run fail, delete that report for good, Publish validation failed, VALIDATION_FAILED, INVALID_DEFAULT, Report has not been published.
category: core
---

```skill
category: core
```

# Manage Pivotly reports

`§` numbers cite the internal Report API reference (revision 2026-11-12). That document is not shipped with this skill; everything needed is here.

## Safety / confirmation policy

- **Reads and previews need no confirmation**: `filter`, `get_by_slug`, `get`, `list`, `interactive`, `preview`, `preview_interactive`, `preview_html_report`, `execution_status`, `validate_schema`. Previews run the data sources (they read data) but store and record nothing.
- **Every write is confirmed, one call per confirmation**: ⚠️ `create`, ⚠️ `update`, ⚠️ `publish`, ⚠️ `execute`, ⚠️⚠️ `soft_delete`. A yes covers exactly the payload on the card, one call, never a chain.
- **Validate before asking.** Before any `create` or `update` card, run `validate_schema` on the exact args (only if the live tool lists it, see validate_schema). Never ask for approval on a payload that was not validated, unless the live tool lacks it.
- **One stage, one gate. Never advance a stage unasked.** The stages are draft (create, update) → publish → execute. "Create X" ends at create: report the saved item and *offer* publishing. "Create and publish X", said in one breath, is still two gates: the publish card is shown only after the create result is on screen and shows what was saved. The same holds between publish and execute.
- **Every ⚠️ step renders the Review card with `show_widget`; Markdown only when that tool is unavailable or the call fails.** Then stop and wait.
- **`soft_delete` is a PERMANENT delete despite its name** (§8.7): it removes the report and its current publication, cannot be undone, and the slug can never be used again. Besides the card, ask the user to type the report's slug in chat; call only on an exact match.
- **Irreversible calls carry `confirm_irreversible: true` (server rule).** The server refuses `soft_delete` unless the call has `confirm_irreversible: true` next to `operation` (never inside `args`). Add it only to the one call the user has just approved on its card; never to any other call, where the server refuses it too. A refusal that names `confirm_irreversible` means nothing was sent: show the card and wait for a yes. Never add the flag just to get past the refusal.
- **Never retry a failed write on your own.** Report the error, propose a fix, re-validate, ask again.
- **Unknown values are asked before the card**, never shown as `<placeholders>` on it.

## Review card

Every ⚠️ step shows this card and waits for the reply. Never call the tool before it.

**Render procedure (required, in this order):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]` (platform `desktop` unless the client is mobile). Don't mention it.
3. Call `show_widget` with the HTML card below and a specific `title` such as `review_create_rpt_sales_summary`.
4. End the turn. Don't restate the card in prose (one short line at most). Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback. Never put `<details>` or HTML in the fallback.

**Card content per step** (icon `ti-file-text` for every report card; header row "Setting" | "Value"):

| Step | Title · subtitle | Summary rows | Warning line | Proceed button |
|---|---|---|---|---|
| create | name · "New report · {description or slug}" | Report type, Output, one row per parameter (label → plain type · flags), one row per data source (key → source type `slug`), Functional areas | — | Create report ↗ |
| update | name · "Update · version {stored version} → next" | as create, marking changed rows "(changed)" | "Replaces the whole report definition" | Update report ↗ |
| publish | name · "Publish · version {saved version}" | from the **saved** draft: Report type, Output, parameters with defaults, data sources, theme | "Replaces the live version at once; runs use it immediately" | Publish report ↗ |
| execute | name · "Run · {Output}" | Parameter values, Run mode, Runs as | only when `run_as_id` is set | Run report ↗ |
| soft_delete | name · "Delete permanently · {slug}" | Slug, Report type, Version, Published | "Permanent. The slug {slug} can never be used again." | Delete permanently ↗ |

**Plain words** (visible summary and All settings only; Markdown preview and JSON keep exact names):

| Source value | Say |
|---|---|
| `reportType` `html` / `interactive` (or absent) / `dataset` | HTML report / Interactive report / Dataset export |
| `outputFormat` `html` / `pdf` / `interactive` / `csv` / `xlsx` | HTML page / PDF file / Interactive view / CSV file / Excel file |
| parameter `type` `string` / `number` / `integer` / `date` / `boolean` / `uuid` / `array` / `json` | Text / Number / Whole number / Date / Yes/No / ID / List / JSON |
| `required: true` · `default` · `enum` | required · default {value} · one of {values} |
| data source `type` `script` / `domain-query` / `data-view` | Script / Domain query / Data view |
| `area` | Functional areas {codes} |
| `enabled` `true` / `false` | On / Off (no effect on publish, runs or previews) |
| `wait: true` / absent | Wait for the result / Run in background, then check status |
| `run_as_id` absent or null / a UUID | Runs as you / Runs as service account {id} |
| `pageSetup` `size` · `orientation` | Page size {a4, letter, legal} · {portrait, landscape} |

**HTML card** (the `widget_code`; theme colors only through CSS variables, font weights 400/500 only). Keep the `<style>` block and the closing `<script>` exactly as written; fill only the `{…}` parts:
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
    <i class="ti ti-file-text" style="font-size:20px;margin-top:2px;color:var(--text-secondary)" aria-hidden="true"></i>
    <div>
      <p style="margin:0;font-weight:500">{Report name}</p>
      <p style="margin:0;font-size:13px;color:var(--text-secondary)">{What happens} · {description}</p>
    </div>
  </div>
  <div style="border-top:0.5px solid var(--border);margin:14px 0 12px"></div>
  <div style="display:grid;grid-template-columns:1fr 1fr;row-gap:8px;font-size:13px">
    <span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">Setting</span><span style="font-size:12px;color:var(--text-muted);padding-bottom:6px;border-bottom:0.5px solid var(--border)">Value</span>
    <span style="color:var(--text-secondary)">{Setting}</span><span style="font-weight:500">{Plain value} · {flags}</span>
  </div>
  <p style="font-size:13px;color:var(--text-secondary);margin:14px 0 0">{notable settings, joined with ·}</p>
  {only if permanent / irreversible / affects existing data:}
  <p style="font-size:13px;color:var(--text-warning);margin:6px 0 0">{warning, one line}</p>
  <div style="display:flex;gap:8px;margin-top:14px">
    <button onclick="sendPrompt('Yes, {operation} {target}')">{Verb} report ↗</button>
    <button onclick="sendPrompt('I want to change something in {target}')">Request changes ↗</button>
  </div>
</div>
<details class="rc-panel"><summary>All settings</summary>
  {repeat per group (Identity, Definition, Parameters, Data sources, Layout or template, Access):}
  <p class="rc-group">{Group}</p>
  <div class="rc-kv"><span class="k">{Label}</span><span>{plain value, or <code>exact_id</code>}</span></div>
</details>
<details class="rc-panel"><summary>Markdown preview</summary>
  {one table per list (parameters, dataSources, assets), columns = their exact keys, "—" when unset:}
  <table class="rc-md"><thead><tr><th>{exact key}</th></tr></thead><tbody><tr><td><code>{exact value}</code></td></tr></tbody></table>
  {then the remaining scalar keys:}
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
The collapsed panels are complete: together they hold every value of the call. Long `htmlTemplate.content` or `layout` goes in full into JSON; All settings shows its length and first line. For delete, the proceed button is "Delete permanently ↗", and the typed-slug confirmation is asked in chat after the click.

**Markdown fallback (only when the render procedure can't run):**
> **{Report name}**
> {What happens} · {description}
>
> | Setting | Value |
> |---|---|
> | {Setting} | **{Plain value} · {flags}** |
>
> {notable settings} · {warning, if any}
>
> Reply **yes** to {verb} the report, or **show settings** / **show markdown** / **show JSON** to see more.

On request: settings as a two-column Markdown table, markdown as Markdown tables with exact names in backticks, JSON in a fenced ` ```json ` block.

## Mental model

- A **report** is a config item with `item_type` `report`, identified by `slug` and `id`. Its `cfg_data` is the report definition: `reportType` (`html`, `interactive` default, or `dataset`), output format, `parameters`, `dataSources` and the template or layout the rendering service draws (§1, §6).
- **Lifecycle (§1):** author the **draft** (create, update) → **publish** copies the draft (with its theme and components) into a **published snapshot** → **execute** runs the snapshot. Saving never publishes; editing the draft changes nothing that execute or `interactive` return until the next publish.
- **Previews** render the draft (`preview`) or an unsaved definition (`preview_interactive`, `preview_html_report`) while authoring; `interactive` reads a published interactive report.
- **Identity:** `slug` is unique across all config items of every type and **never reusable**, even after delete (§6.1). `id` is a UUID used by `get`, `update`, `soft_delete`; every other report operation takes the slug.

## Prerequisites

- The Pivotly MCP server is connected and you are signed in. The tenant comes from the connection; request headers are not tool inputs.
- Permissions are role claims `report.<action>` (§3.2): `report.list` (filter, list), `report.view` (get, get_by_slug, preview, interactive, preview_interactive, preview_html_report), `report.create`, `report.edit` (update), `report.delete`, `report.publish`, `report.execute` (execute, execution_status). `acl.manage` is needed to change `acl_required`, or `area` on a restricted item.
- Referenced items must exist before publish: a `report_theme` for `themeSlug`, `report_component` items for component sections and `{{> rcp-<name>}}` partials, and for data sources a script item, a data view item or a published domain (§6.11). At run time a script needs a runnable publication and a data view must be published (§6.7).
- `area` holds Functional Area **codes**, never `fa-` slugs. Get them from `config-item_functional-area` operation `list_published`.

## Tool `config-item_report`

One tool; pick the operation with `operation`. Input `{ operation, validate_schema_as?, args }`, no other top-level keys. Results are the raw API response (envelope `{ data, meta, status, error, message?, pagination? }`, §4.1). Errors carry `message`, often `error_code` and `details` (§4.2).

| Property | Type | Required | Notes |
|---|---|---|---|
| `operation` | string enum | yes | `filter`, `get_by_slug`, `get`, `list`, `create`, `update`, `soft_delete`, `publish`, `execute`, `preview`, `interactive`, `preview_interactive`, `preview_html_report`, `execution_status`, `validate_schema` |
| `validate_schema_as` | `create` \| `update` | with `validate_schema` only | Not allowed with any other operation. |
| `args` | object | no (omitted = `{}`) | The fields of the chosen operation, below. Unknown keys are rejected. |

`args.parameters` means three different things: request options `{ id? }` (create, update, soft_delete), parameter **values** `{ <name>: value }` (execute, preview), or parameter **definitions** (preview_html_report).

### Reads

| Operation (§) | `args` | Result `data` |
|---|---|---|
| `get_by_slug` (§8.2) | `slug`! (1–100 chars) | Read-shape item plus `access` `{ acl_required, can_view, can_edit, can_execute, can_publish, can_delete, can_manage }`. |
| `get` (§8.3) | `id`! (UUID) | Same as `get_by_slug`. |
| `list` (§8.4) | `fetchType`? (`paginated` default \| `list` = every row), `page`? (≥ 0, zero-based, default 0), `pageSize`? (1–100, default 25), `slugContains`?, `search`? (name or slug), `sortModel`? `[{ field, sort: asc\|desc }]`, `filterModel`? (array of `{ field, operator, value? }`, or `{ items?, logicOperator?, quickFilterValues?, quickFilterLogicOperator? }`) | Array of read-shape items (no `access`), plus `pagination` `{ page, page_size, total_records }`. |
| `filter` (§8.1) | `itemType`! (exactly `"report"`), exact-match `id`, `version`, `enabled`, `isDeleted`, `name`, `description`, `slug`, `fullPath`, `depth`, `createdBy`, `modifiedBy`, `parentItemId`; `page`? (≥ 1, default 1), `limit`? (0–100, default 25) | Array of read-shape items. No count, no sort. |

- **Read shape (camelCase, §6.1):** `id`, `itemType`, `isDeleted`, `version`, `enabled`, `parentItemId` (always `null` here), `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData` (the **draft**), `createdAt`, `modifiedAt`, `createdBy`, `modifiedBy`, `createdByIdentity`, `modifiedByIdentity`, `deletedAt`, `area`, `aclRequired`.
- `sortModel` / `filterModel` fields are read-shape names. Operators: `contains`, `doesNotContain`, `startsWith`, `endsWith`, `isEmpty`, `isNotEmpty`, `isAnyOf`, `equals`, `is`, `=`, `doesNotEqual`, `not`, `!=`, `>`, `>=`, `<`, `<=`, `after`, `onOrAfter`, `before`, `onOrBefore` (§5). A malformed `sortModel` or `filterModel` is silently ignored; a value the column can't compare (a word for `version`) fails with 500 `Failed to fetch config items`.
- Errors: 404 `NOT_FOUND` `No viewable configuration item matches the request not found` (missing, or you may not view it) → check the slug with `list` `search`. 404 `Config item type mismatch: expected report, got <type> not found` → that id is not a report.
- Example: `{ "operation": "get_by_slug", "args": { "slug": "rpt-sales-summary" } }`.

### create ⚠️ (§8.5)

**Slug check before create (S1).** Once the slug is chosen, and before `validate_schema` and the create Review card, call `pivotly_check_slug` with `{ "slug": "<slug>" }`. It is a read: no card, no approval. Slugs are unique across every config item type, and a deleted item keeps its slug, so a `get_by_slug` on this type alone is not enough. `taken` → name each holder (item type, name, deleted or not), propose a free slug and check it again; no create card. `unknown` → say which types could not be checked (`not_checked`) and add that as a warning line on the card. `available` → go on. The create can still be refused as a duplicate; then follow the error table.

`args`: `data`! (write shape below), `parameters`? `{ }` (`id` is **forbidden** on create). Creates the draft only; nothing is published. Confirm first → Review card.

**Write shape** (`data`, snake_case, §6.1):

| Key | Type | Create | Update | Notes |
|---|---|---|---|---|
| `slug` | string | ! | ! the **current** slug | `^[a-z][a-z0-9_-]{0,127}$`; keep ≤ 100 chars (longer can't be used by the slug operations). Unique across every item type and never reusable. Immutable. No prefix enforced; the Portal proposes `rpt-`. |
| `item_type` | `"report"` | ! | ! | Immutable. |
| `cfg_data` | object | ! | ! **complete** | The whole definition; update replaces it entirely (no merge). `{}` is accepted (empty interactive report). |
| `name` | string ≤ 255 | ? (absent or `""` → slug) | ? (blank → 409 `23502`) | `null` refused. |
| `description` | string ≤ 1000 or null | ? | ? (`null`/`""` clears) | |
| `parent_item_id` | UUID | ? | ? | `null` refused; can't be cleared. |
| `full_path` | string ≤ 500 | ? (absent or `""` → slug) | ? (blank → 409) | |
| `enabled` | boolean or null | ? (→ `true`) | ? boolean only | No effect on publish, execute or previews. |
| `area` | array of strings | ? (→ `[]`) | ? (`[]` clears) | Codes of published, active Functional Areas, else 400 `FA_NOT_PUBLISHED`. |
| `acl_required` | boolean | `false` only | ? | `true` on create → 400 `ACL_MANAGE_GRANT_REQUIRED`. Changing it needs `acl.manage`. |
| `version` | integer > 0 | ignored | ignored | No concurrency check. |
| `id` | UUID | forbidden | ? = `args.id` | |

**`cfg_data`** (closed per `reportType`: an unknown key → 400 `Invalid report cfg_data: [root] Unrecognized key: "<key>"`, §6.2–§6.5):

| Key | Applies to | Notes |
|---|---|---|
| `reportType` | all | `html`, `interactive` (default when absent), `dataset`. |
| `schemaVersion`, `renderer` | all | Strings. `schemaVersion` is needed by the dry run only; `renderer` is passed to the rendering service (meaning not documented). |
| `publishStatus` | all | `draft`, `published`, `modified`; publish sets `published`. Setting it yourself publishes nothing. |
| `parameters` | all | Definitions, see below. |
| `dataSources` | all | Run in order, see below. |
| `outputFormat` | all | html: `html` \| `pdf`; interactive: `interactive` \| `pdf`; dataset: `csv` \| `xlsx`. For html and dataset set it (or a supported `defaultOutputFormat`), or execute fails. |
| `defaultOutputFormat` | all | Any string; used by execute only when `outputFormat` is absent. |
| `htmlTemplate` | html | `{ content? (≤ 512,000 chars), css? (≤ 102,400 chars), editorState? (object ≤ 2 MiB) }`. Values referenced as `{{parameters.region}}`, `{{<source key>...}}`. |
| `pageSetup` | html | `{ size?: a4\|letter\|legal, orientation?: portrait\|landscape, margins?: { top?, right?, bottom?, left? } (strings), showPageNumbers? }`. |
| `assets` | html | At most 20 `{ key, fileId, alt? }` (`key` `^[a-z][a-z0-9_-]{0,63}$`, unique; `fileId` UUID; `alt` ≤ 200). Template uses `{{asset "<key>"}}`. Files must be images (png, jpeg, gif, webp, svg) ≤ 2,097,152 bytes, total ≤ 8,388,608, readable by you, in the platform's local storage (`ASSET_*` codes, §6.8). |
| `themeSlug` | interactive | Slug of a `report_theme` item; checked at publish (`THEME_NOT_FOUND`). |
| `theme`, `styles`, `components` | interactive | Open objects. The snapshot's theme and components come from `themeSlug` and the references, not from these. |
| `layout` | interactive | `{ header?, body?, footer? }`, each `{ sections?: [object] }`. Section fields read: `type` (`component` or `html-template`), `slug` (component), `sectionId`, `label`, `content`, `css`, `editorState`. Other section types: not documented. |
| `relationships` | interactive | `[{ source, target, type: filter\|drill-down\|highlight }]`, checked by the dry run only. |
| `csvFormat`, `excelFormat`, `exportFormat` | dataset | Maps from a data source `key` to format settings (keys not documented). `exportFormat` replaces the other two at execute. |

**`parameters[]` definition** (§6.6): `name`! , `type`! (`string`, `number`, `integer`, `date`, `boolean`, `uuid`, `array`, `json`), `required`?, `default`?, `label`?, `description`?, `enum`? (string type only), `arrayItemType`? (`number`, `integer`, `boolean`, `uuid`, else string), `minLength`?, `maxLength`?, `min`?, `max`?, `pattern`?. Default macros (a whole default string, UTC): `{{today}}`, `{{now}}`, `{{startOfMonth}}`, `{{endOfMonth}}`, `{{startOfYear}}`, `{{endOfYear}}`, `{{userId}}`, `{{tenantId}}` (§7.4).

**`dataSources[]` element** (§6.7): `key`! (name of the result in the data context; `parameters`, `_meta`, `_assets` are reserved), `type`! (`script`, `domain-query`, `data-view`), `slug` (needed at publish), `timeout`? (seconds, script only, default 60), `parameterMapping`? `{ <argument>: "<string>" }` (a value exactly `{{<path>}}` is replaced, e.g. `{{parameters.region}}`; data-view argument names `^[a-z][a-z0-9_]*$`), `dataOutputResolution`? (dot path), `queryParams`? (domain-query: `system`, `filters`, `selectCols`, `sortCol`, `sortDir`, `limit`, `offset`, `expands`, `maxExpandItems`, `maxDepth`, `hardCap`, `countMode`, `readFrom`, `includeDeletedRecords`, `forceMeta`, `requireOrder`).

**Result:** 201, `data` = write-response shape (snake_case: `id`, `item_type`, `version` 1, `slug`, `cfg_data`, `area`, `acl_required`, …), `meta` `{ action: "insert", id, slug, version, item_type }`. Keep `data.id` for update and delete.

**Errors → next action:** 409 `23505` `Slug "<slug>" already exists…` or a history duplicate (the slug was used by a deleted item) → choose another slug, ask the user. 400 `22023` `… already exists with item_type "<type>"` → slug taken by another item type. 400 `Invalid report cfg_data: <issues>` (`details.zodIssues`) → fix the path named. 400 `html-template "<label>": … exceeds …` → shorten. 400 `Invalid report assets` (`details.assetIssues[].code` `ASSET_*`) → fix or drop that asset. 400 `FA_NOT_PUBLISHED` → use codes from `list_published`. 409 `23514` → slug format. 403 `ACCESS_DENIED` `report.create is required…` → the user lacks permission in this tenant; stop.

Example args: `{ "data": { "slug": "rpt-sales-summary", "item_type": "report", "name": "Sales summary", "area": ["sales"], "cfg_data": { "reportType": "html", "schemaVersion": "1", "outputFormat": "pdf", "parameters": [ { "name": "region", "type": "string", "enum": ["north", "south"], "default": "north", "label": "Region" } ], "dataSources": [ { "key": "orders", "type": "data-view", "slug": "dvw-orders-by-region", "parameterMapping": { "p_region": "{{parameters.region}}" } } ], "htmlTemplate": { "content": "<h1>Sales for {{parameters.region}}</h1>" }, "pageSetup": { "size": "a4", "orientation": "portrait" } } } }`

### update ⚠️ (§8.6)

`args`: `id`! (UUID), `data`! (write shape, `slug` = the **current** slug, `cfg_data` **complete**), `parameters`? `{ id? }` (= `args.id`). A full resubmission: read with `get_by_slug`, change what the user asked, send the whole `cfg_data` back (`cfgData` from the read becomes `cfg_data`). Absent `name`, `description`, `parent_item_id`, `full_path`, `enabled`, `area`, `acl_required` keep their stored values. No concurrency check: last writer wins. **An id that matches no item creates a new report** (`meta.action` `insert`), so always take `id` from a fresh read. Nothing is published; the snapshot keeps serving runs. Confirm first → Review card.

**Result:** 200, write-response shape, `meta.action` `update` and the new `version`.

**Errors → next action:** 400 `22023` `Slug mismatch for id …` → send the stored slug (slugs can't change; a new slug means a new report). 400 `ID mismatch between URL and body.` → align ids. 409 `CFG_ITEM_LOCKED` → the item came from configuration transport; change it at its source and promote it, or have an admin override the lock. 403 `ACCESS_DENIED` / `42501` → missing `report.edit` or `acl.manage`; stop. 409 `23502` → `name` / `full_path` blank or `enabled` null. Others as create.

### validate_schema (read-only)

Only if the live tool's `operation` enum lists `validate_schema`. Runs exactly the input checks of `create` or `update` on the args that operation would be sent, and writes nothing. No confirmation, no stage.

- Call: `{ "operation": "validate_schema", "validate_schema_as": "create", "args": <exact create args> }` (or `"update"` with the exact update args).
- **Passed** (the result starts with `validation: passed`): show the Review card for the same args. One muted card line may come from the result's `not_checked`, e.g. "Checked before saving · uniqueness, references and permissions are checked when it saves".
- **Rejected** (an error listing each issue with its path, e.g. `args.data.cfg_data.outputFormat: …`): no card. Fix **mechanical** issues yourself (a documented default, `item_type` `"report"`, your own type or format mistake). A fix that changes a value the user gave or what they asked for (their slug, a parameter, a data source, the report type) is shown in plain words and asked first; values only the user knows are asked. Validate again; after 3 failed rounds, stop and report the remaining issues.
- If `validate_schema` is not listed, or a call is rejected because `operation` does not accept it, skip validation for the rest of the conversation and go straight to the card. That is not a payload problem.
- A pass never replaces the user's yes, and the write can still fail on stored-state rules (slug in use, Functional Area codes, permissions). Publish-time checks (references, defaults, expressions) are not run by it.

### publish ⚠️ (§9.1)

`args`: `slug`!, `dryRun`? (JSON boolean, only `true`: runs the checks without publishing), `force`? (only `true`; no effect, not sent), `version`? (ignored, not sent). Publishing replaces the current publication with a snapshot of the draft at once, sets `cfg_data.publishStatus` to `published` and increments the item's `version`. All-or-nothing. Confirm first → Review card built from a fresh `get_by_slug`.

**Result (publish):** 200, `data` `{ publicationId: "" (always), slug, version (the item's version after publish), validationSummary: { errors: [], warnings: [...], isValid: true } }`. Report warnings (`UNKNOWN_MUSTACHE_ROOT`: a `{{ref}}` whose first segment is not `parameters`, `_meta`, `_assets`, `sources` or a data source key).

**Result (dry run, `dryRun: true`):** 200 `{ slug, validationSummary: { errors, warnings, isValid } }`. Use it **only for interactive reports**: for `html` and `dataset` reports a dry run always fails with 500 `Report "<slug>" validation failed with <n> error(s).` (their shape can't carry the `layout` key the dry run requires), even when publish would succeed. For interactive reports the 500 means a stricter check failed (no `schemaVersion` or `layout`, duplicate `sectionId`, data source keys or parameter names, `json` parameter type, bad relationships); the codes are not returned.

**Errors → next action:** 404 `Report "<slug>" not found` → no draft with that slug. 400 `Publish validation failed` with `details.validationSummary.errors[].code`: `INVALID_DEFAULT` (see Pitfalls), `INVALID_EXPRESSION` (a `computed` / `visible` value or `{{= … }}` does not parse), `ASSET_*`. 400 `VALIDATION_FAILED` `Cross-reference validation failed.` with `details[].code`: `THEME_NOT_FOUND`, `COMPONENT_NOT_FOUND`, `DS_MISSING_SLUG`, `DS_REF_NOT_FOUND` (create or publish the referenced item first), `DS_UNKNOWN_TYPE`. 403 `ACCESS_DENIED` or 500 `REPORT_NOT_FOUND` → the platform's own publish check refused you (it ignores app- and tenant-scoped roles); ask an admin for `report.publish`. Fix the draft with update (validate, card), then offer publish again.

### execute ⚠️ (§10.1)

`args`: `slug`!, `wait`? (JSON boolean; `true` = wait for the result; absent or `false` = background run), `parameters`? `{ <name>: value }` (checked against the **published** definitions; defaults apply; unknown names dropped), `data`? (object merged into the data context), `filters`? `{ <name>: { field, value } }` (passed to the rendering service; how they apply is not documented), `run_as_id`? (service account UUID or null; absent or null runs as you). Runs the **published snapshot** (exception: an interactive report with `pdf` output prints the current **draft**). Every call creates a new execution record; file outputs are stored in the shared "Report Outputs" folder. Confirm first → Review card.

**Result (background, default):** 202 `{ executionId, statusUrl }`. Then follow with `execution_status`. `executionId` `""` means the run proceeds but can't be followed: say so.
**Result (`wait: true`):** 200 `{ jobId, slug, outputFormat, sources: [{ key, type, status, startedAt?, completedAt?, error? }], warnings?, resolvedSections? (interactive inline; inner shape not documented), resultInBlob? (true = stored as a JSON file), htmlContent? (html + html), downloadUrl? + fileKey? (pdf, csv, xlsx, stored interactive) }`. A failed `wait: true` run answers only 500 with no detail and no id; for diagnosis run in the background and read `execution_status`.

**Output by type** (§7.2): interactive → `resolvedSections` or a stored JSON file / PDF; html → `htmlContent` / PDF; dataset → CSV or XLSX file (a ZIP when the service returns one). Any other pair → 400 `Unsupported render combination: …`.

**Errors → next action:** 404 `Report has not been published not found` → offer publish. 400 `Parameter validation failed` (`details.parameterErrors[]` `{ parameter, message, code }`) → ask for corrected values. 400 `Unsupported render combination` → fix `outputFormat` in the draft and publish. Run As: 400 `run_as_id must be a uuid or null`, `RUN_AS_INVALID`, `RUN_AS_TENANT_MISMATCH`; 403 `RUN_AS_NOT_DELEGATED`, `RUN_AS_NOT_AUTHORIZED`, `RUN_AS_INITIATOR_INACTIVE` → tell the user which account rule failed; don't switch accounts unasked. 500 `Render Engine …` / `Report rendering service is temporarily unavailable` → the rendering service is down or slow; suggest trying later, don't loop.

### execution_status (§10.9)

`args`: `slug`! (the run's report), `executionId`! (the `executionId`, or the `jobId` of a `wait: true` run). Result `{ executionId, slug, status (pending | running | complete | failed | cancelled), outputFormat, createdAt, startedAt, completedAt, sources, error, downloadUrl, htmlContent, resolvedSections, resultInBlob, warnings }`. `error` `{ phase, code, message, sourceKey?, cause? }` with `EXE.*` codes: `EXE.SOURCE_FAILED` (names `sourceKey`; e.g. a data view not published), `EXE.ASSET_UNAVAILABLE`, `EXE.CONTEXT_SIZE_EXCEEDED` (over 50 MB), `EXE.RENDER_FAILED`, `EXE.STORAGE_UPLOAD_FAILED`, `EXE.STORAGE_FOLDER_FAILED`, `EXE.STORAGE_RECORD_FAILED`, `EXE.PIPELINE_ERROR`, `EXE.ABORTED`. Warning `EXE.EMPTY_SOURCE_WARNING`: a source returned 0 rows. 404 `Execution not found` → wrong id or slug.

### Previews and the interactive read (read-only)

| Operation (§) | Reads | `args` | Result `data` |
|---|---|---|---|
| `preview` (§10.2) | the saved **draft** | `slug`!, `outputFormat`! (`interactive` \| `pdf` \| `html`; required but no effect, always interactive), `source`? (`editor` \| `pdf-renderer` → assembled payload; `viewer` or absent → rendered sections, shape not documented), `parameters`? (placed as-is: not checked, no defaults), `data`? | `{ compiledReport: { report, theme, components }, dataContext, outputFormat }` with `source` `editor` |
| `interactive` (§10.4) | the **published** interactive snapshot | `slug`! | `{ compiledReport, dataContext, outputFormat: "interactive" }`; no parameters (`{}`, defaults not applied). A failing source fails the call. |
| `preview_interactive` (§10.5) | the args only (slug not looked up) | `slug`!, `output`? (`interactive`, the default), `dataSources`?, `layout`? | `{ compiledReport, dataContext, outputFormat }`, no parameters |
| `preview_html_report` (§10.8) | the args only (slug not looked up) | `slug`!, `output`? (`html`, the default), `htmlTemplate`! `{ content!, css? }`, `dataSources`?, `parameters`? (definitions), `parameterValues`? (checked against them; defaults apply), `pageSetup`?, `assets`? | The rendered HTML |

In previews a failing data source becomes `null` and an asset that can't be embedded is left out, so check `dataContext` for `null` keys before saying a preview "worked". Errors: 404 `Config item not found` / `"<slug>" is not a report not found`; 400 `Report "<slug>" is not an interactive report …`; 400 `Parameter validation failed`; 500 `Render Engine …`.

### soft_delete ⚠️⚠️ (§8.7)

`args`: `id`! (UUID). `data` and `parameters` are accepted but never sent: leave them out. **Permanent**, despite the name: removes the report and its current publication in one step; runs and `interactive` then answer 404; the slug can never be used again (a later create fails 409 `23505`). Execution records and stored output files are kept. Result: `data` `{ id, item_type, slug, version }`. A second call answers 404. Errors: 404 `NOT_FOUND`; 403 `ACCESS_DENIED`; 409 `CFG_ITEM_LOCKED` (override the lock first).

## Not available through this tool

PDF, CSV and XLSX bytes never come back through `config-item_report`. Not exposed: the dataset export preview (§10.6), the HTML draft PDF export (§10.7), and the `pdf` output of `preview_interactive` and `preview_html_report`. Instead:
- **Through a run:** `execute` with a file output stores the file and returns `fileKey` and `downloadUrl` (note: it runs the published snapshot, except interactive + pdf). To fetch the file, use `operation_files` (the manage-files skill): `get_item` with `id` = `fileKey`, then `request_download` with that file's `folderId` and `storageLocation`. File transfer may be disabled on the server.
- **In the Portal:** open the report in the Portal and use its preview or export there; the stored run output is in the "Report Outputs" folder. Exact Portal menu steps are not documented here.

## Workflows

**Find a report.** `list` with `search` (name or slug) or `filterModel`; `get_by_slug` for one. Say whether its `cfgData.publishStatus` is `published` and that `cfgData` is the draft.

**Create a report** (draft only)
1. Gather: name, slug (suggest `rpt-<words>`, ≤ 100 chars, check it is free with `list` `slugContains`), report type, output format, parameters, data sources (check each referenced data view, script or domain exists), template or layout, Functional Area codes (`config-item_functional-area` `list_published`). Ask for anything unknown now.
2. Optionally `preview_html_report` (html) or `preview_interactive` (interactive) to show the user a render first. Read-only.
3. Validate, only if the live tool lists `validate_schema` (otherwise step 4): `validate_schema_as: "create"` with the exact create args. Rejected → fix mechanical issues; ask before changing the user's values; re-validate; stop after 3 rounds. Passed → step 4.
4. ⚠️ Review card for the same args → Review card (render, then wait). Changes requested → back to step 3.
5. `create` with exactly those args. Error → report, propose a fix, back to step 3. Never retry unasked.
6. Report `id`, `slug`, `version` 1. Offer: **Publish a report**. Stop.

**Update a report**
1. `get_by_slug` → take `id`, `slug`, the whole `cfgData`.
2. Apply only the requested changes to a copy of `cfgData`; build `data` with the current `slug`, `item_type` `"report"`, the complete `cfg_data`, and only the item fields that change.
3. Validate, only if the live tool lists `validate_schema` (otherwise step 4): `validate_schema_as: "update"` with the exact update args (`id`, `data`). Same rules as create step 3.
4. ⚠️ Review card showing what changes → Review card (render, then wait).
5. `update` with exactly those args. Report the new `version`; say the published version is unchanged until it is published. Offer: **Publish a report**. Stop.

**Publish a report**
1. `get_by_slug` → the saved draft. Pre-publish checklist: every data source has a `slug` and its item exists; `themeSlug` and components exist; if any parameter has a default, every `required` parameter has one and no `date` / `uuid` parameter uses a macro default; html and dataset reports have an `outputFormat` (else runs fail later).
2. Interactive reports only, optional: `publish` with `dryRun: true` and report the summary.
3. ⚠️ Review card built from the saved draft (version, type, output, parameters, sources, theme) → Review card (render, then wait).
4. `publish` with `{ slug }`. Check `validationSummary.isValid` and report warnings. Verify with `get_by_slug`: `cfgData.publishStatus` `published` and the new `version`. Report that, not just the status code.
5. Offer: **Run a report**. Stop.

**Run a report**
1. `get_by_slug`; if `publishStatus` isn't `published`, say runs use the last published version (or fail 404 if never published).
2. Ask for parameter values (show each definition's type, `enum` and default). Default run mode (this skill's convention): background (`wait` absent), so a failure's details stay readable through `execution_status`.
3. ⚠️ Review card (output, parameter values, run mode, runs as) → Review card (render, then wait).
4. `execute`. Background → `execution_status` with the `executionId` until `status` is `complete`, `failed` or `cancelled`; check up to about 10 times, then report it is still `pending` / `running` and offer to check again (a run whose server stopped stays there indefinitely).
5. Report: `complete` → `htmlContent` summary, `resolvedSections` note, or `fileKey` / `downloadUrl` with the download route above, plus `warnings`. `failed` → `error.code`, `error.message`, `sourceKey`, and the fix.

**Delete a report** ⚠️⚠️
1. `get_by_slug` → `id`, name, type, version, publish status. Use only this `id`.
2. ⚠️⚠️ Review card with the permanent warning → Review card (render, then wait).
3. After the click, ask the user to type the slug. Exact match → continue; anything else → stop, nothing deleted.
4. `soft_delete` with `{ id }` and `confirm_irreversible: true`. Report that the report and its publication are gone and the slug is retired for good.

## User phrasing → call

| User says | Call |
|---|---|
| "what reports do we have", "find the sales report" | `list` `{ search: "sales" }` |
| "show me rpt-sales-summary", "what's in that report" | `get_by_slug` `{ slug }` |
| "which reports are disabled" | `filter` `{ itemType: "report", enabled: false }` |
| "build a report that…", "new dataset export" | Create a report workflow |
| "add a region parameter", "change the template", "switch to PDF" | Update a report workflow |
| "is this valid?", "check before saving" | `validate_schema` with `validate_schema_as` `create` or `update` |
| "make it live", "publish the report" | Publish a report workflow |
| "check it before publishing" (interactive) | `publish` `{ slug, dryRun: true }` |
| "run it for south", "export it as Excel" | Run a report workflow, `execute` |
| "is my run done", "why did the run fail" | `execution_status` `{ slug, executionId }` |
| "preview the draft" | `preview` `{ slug, outputFormat: "interactive", source: "editor" }` |
| "show the live dashboard data" | `interactive` `{ slug }` |
| "try this template before saving" | `preview_html_report` / `preview_interactive` |
| "give me the PDF / CSV now" | Not available through this tool |
| "delete that report", "remove it for good" | Delete a report workflow |

## Pitfalls

- **Draft vs snapshot.** `get_by_slug` and `preview` show the draft; `execute` and `interactive` use the snapshot. After an update, say a publish is needed. Interactive + pdf runs print the draft.
- **Update replaces the whole `cfg_data`** and a wrong `id` creates a new report. Always read first and send everything back.
- **Parameter defaults block publish** (`INVALID_DEFAULT`): when any parameter has a default, a `required` parameter without one fails, and a macro default (`{{startOfMonth}}`) on a `date` or `uuid` parameter is checked as literal text and fails. Macro defaults on `string` parameters pass.
- **`enum` only applies to `string` parameters**; parameter values are checked at run time, not at save or publish.
- **Publish checks references, save doesn't.** A saved report can name a missing data view; publish fails with `VALIDATION_FAILED` `DS_REF_NOT_FOUND`. A data view must also be **published** for runs (`EXE.SOURCE_FAILED`).
- **Parameter rules are cached** per published version per UTC day per server, macro defaults included: a re-publish gives fresh rules.
- **Read vs write spelling.** Reads return camelCase (`cfgData`, `fullPath`, `aclRequired`); writes take snake_case (`cfg_data`, `full_path`, `acl_required`). `list` / `filter` fields use the camelCase names.
- **Some 404 messages have " not found" appended** (`Report has not been published not found`, `"<slug>" is not a report not found`): match on status and code, not wording.
- **Data context limit** is 50 MB and each source result 25 MB on execute. Rendering times out after 15 s (interactive, html), 30 s (csv), 60 s (pdf), 180 s (xlsx).
- **Tool vs REST spelling.** `dryRun`, `force` and `wait` are JSON booleans in the tool (the REST layer takes them as query strings). The REST delete is called `soft_delete` here but is permanent. `output` here allows only `interactive` / `html`; the REST `pdf` value is not available.
- **Not documented** (don't guess): the inner shape of `resolvedSections` and of the `viewer` preview, layout section types other than `component` and `html-template`, the keys of `csvFormat` / `excelFormat` / `exportFormat`, how `filters` apply, what `renderer` means, the expression grammar, and the exact Portal steps for PDF, CSV and XLSX output.
