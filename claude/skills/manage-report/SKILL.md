---
name: manage-report
description: Find, read, list, create, update, disable (soft-delete), dry-run, publish, preview and execute Pivotly reports (config items of item_type report whose cfg_data defines an interactive, html or dataset report with parameters and data sources) and follow their executions, through the Pivotly MCP tool config-item_report. Use it whenever someone mentions a Pivotly report, an rpt- slug, a report template or a PDF, CSV or Excel export built from Pivotly data, even without naming Pivotly, e.g. create a sales summary report from the open orders data view, add a region parameter to the report, preview the report for EMEA, check my report before publishing, publish the report, run the report for APAC and give me the PDF, did my report run finish, turn off that report, Report has not been published, Publish validation failed, Cross-reference validation failed, Unsupported render combination.
category: core
---

```skill
category: core
```

# Manage Pivotly reports

Drive the whole report lifecycle through one MCP tool, `config-item_report`: author the definition, publish it, run it, preview drafts and follow executions. `§` numbers cite the internal report API reference (revision 2026-10-14). That document is **not shipped** with this skill; everything needed is below.

## Safety / confirmation policy

- **Never call `create`, `update`, `soft_delete`, `publish` (without `dryRun`) or `execute` without the user's explicit yes to that exact call.** Every ⚠️ step renders the Review card with `show_widget` and waits; Markdown only when that tool is unavailable or the call fails.
- **One confirmation per call, one gate per stage.** The stages are author (create / update / soft_delete) → publish → run (execute). A yes covers one call, never a chain.
- **Never advance a stage unasked.** "Create the report" ends at create: report the saved row and *offer* publish. "Create and publish it" is still two gates: the publish gate comes after the saved result is on screen. "Publish and run it" is two gates as well.
- Reads (`filter`, `get_by_slug`, `get`, `list`, `execution_status`), `publish` with `dryRun: "true"`, and the previews (`preview`, `interactive`, `preview_interactive`, `preview_html_report`) store nothing and need no card. They do run the report's data sources: if one is a `script` source, say in one line that the published script will run, before calling (authoring convention, not a platform rule).
- Resolve unknowns (slug, id, required parameter values, output format) **before** the card. The card shows the final payload, never a placeholder.
- Don't retry a failed write on your own. Show the message, propose the fix, and ask again with a new card.

## Review card

Every ⚠️ step shows this card and waits for the reply. Never call the tool before it.

**Render procedure (required, in this order):**
1. If `mcp__visualize__read_me` / `mcp__visualize__show_widget` are deferred, load both in one call: `ToolSearch` → `select:mcp__visualize__read_me,mcp__visualize__show_widget`.
2. Once per conversation, call `read_me` with modules `["elicitation"]` (platform `desktop` unless the client is mobile), silently.
3. Call `show_widget` with the HTML card below and a specific `title` such as `review_create_report_rpt_sales_summary` or `review_execute_report_rpt_sales_summary`.
4. End the turn. Don't restate the card in prose (one short line at most). Call the tool only after a button click or a reply.
5. Only if those tools are neither loaded nor deferred, or `show_widget` fails, use the Markdown fallback. Never put `<details>` or HTML in the fallback.

**Plain words** (visible summary and All settings only; Markdown preview and JSON keep exact names)

| Source value | Say |
|---|---|
| `reportType` `interactive` (or absent) / `html` / `dataset` | Interactive report (sections) / HTML template report / Data export |
| `outputFormat` `interactive` / `pdf` / `html` / `csv` / `xlsx` | On-screen sections / PDF / HTML page / CSV file / Excel file |
| parameter `type` `string` / `number` / `integer` / `date` / `boolean` / `uuid` / `array` / `json` | Text / Number / Whole number / Date / Yes/No / ID (UUID) / List / JSON |
| `required: true` | required |
| `default` | default {value}; `{{today}}` → today's date, `{{startOfMonth}}` → first of this month, `{{userId}}` → the caller, `{{tenantId}}` → the tenant |
| `enum` | one of {values} |
| data source `type` `data-view` / `domain-query` / `script` | Data view / Domain records / Script |
| `enabled: false` | Disabled (published version still runs) |
| `themeSlug` | Theme {slug} |
| `pageSetup` `size` + `orientation` | e.g. A4 · portrait |
| `wait: "true"` / absent or `"false"` | Wait for the result / Run in background |
| `dryRun: "true"` | Check only, nothing is saved |

**Icon per object type** (Tabler outline): report definition, publish → `ti-file-text`; report run → `ti-player-play`.

**Summary column headers:** "Setting" | "Value". Rows: Report type, Output, one row per parameter ("Parameter region" → "Text · default EMEA"), one row per data source ("Source orders" → "Data view · dvw-open-orders"). For execute: Report, Output, one row per parameter value, Delivery.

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
    <span style="color:var(--text-secondary)">{Setting label}</span><span style="font-weight:500">{Plain value} · {flags}</span>
  </div>
  <p style="font-size:13px;color:var(--text-secondary);margin:14px 0 0">{notable settings, joined with ·}</p>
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
  {one table per list in the payload, e.g. one row per parameter, one per data source:}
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

Per operation:
| Operation | Header (icon · title · subtitle) | Proceed button | Warning line (when it applies) |
|---|---|---|---|
| `create` | `ti-file-text` · name or slug · "New report · draft, not live" | Create report ↗ | — |
| `update` | `ti-file-text` · slug · version {n} · "Update report · replaces the whole definition" | Update report ↗ | "Keys left out of cfg_data are removed. The live version changes only on publish." |
| `soft_delete` | `ti-file-text` · slug · "Disable report · stays listed" | Disable report ↗ | "Its published version keeps running; nothing is deleted." |
| `publish` | `ti-file-text` · slug · version {n} · "Publish · goes live for runs" | Publish report ↗ | "Replaces the live version; execute and interactive use it from now on." |
| `execute` | `ti-player-play` · slug · "Run report · {output}" | Run report ↗ | For interactive + PDF: "The PDF is built from the current draft with empty parameters." |

All settings groups: Identity (slug, name, `full_path`, description, enabled), Definition (type, output, theme, schemaVersion), Parameters, Data sources, Layout / template (sizes, section count), Delivery (for execute). Never trim: the collapsed panels together hold every value in `args`.

**Markdown fallback (only when the render procedure can't run):**
> **{Target display name}**
> {What happens} · {description}
>
> | Setting | Value |
> |---|---|
> | {Setting label} | **{Plain value} · {flags}** |
>
> {notable settings, joined with ·} · {warning, if any}
>
> Reply **yes** to {verb} report, or **show settings** / **show markdown** / **show JSON** to see more.

On request: settings as a two-column Markdown table (Setting | Value), markdown as rendered Markdown tables with exact names in backticks, JSON in a fenced ` ```json ` block.

## Mental model

- A **report** is a config item with `item_type` `report`. Its `cfg_data` is one of three variants, picked by `reportType`: `interactive` (default; header/body/footer sections → `interactive` or `pdf`), `html` (one template + CSS + page setup → `html` or `pdf`), `dataset` (tabular exports → `csv` or `xlsx`; several sources give a zip).
- Data comes from `dataSources`: `script` (a published script), `domain-query` (records of a published domain), `data-view` (a published data view). Results land in a **data context** `{ parameters, _meta, <sourceKey>: <result> }` that templates bind to with `{{…}}`.
- Lifecycle: **author** (`create` / `update` / `soft_delete`; saved drafts, never live) → **publish** (validates and stores an immutable published snapshot) → **run** (`execute` runs the published snapshot). Previews render drafts or definitions sent in the call.
- Identity: `id` (UUID, server-generated) for `get` / `update` / `soft_delete`; `slug` (globally unique, fixed after create) for everything else.
- "Disable" (`soft_delete`) only sets `enabled: false`. No operation deletes a report or its published snapshot.

## Prerequisites

- The Pivotly connector is connected and authorized. Calls are authenticated as the signed-in user; each operation needs that user to hold the permission (`report`, action) shown in the operations table.
- Request headers are not tool inputs. The tenant comes from the MCP connection's `x-tenant-id` header. Whether an app context (`X-App-Slug`) is ever sent is **not documented**.
- Never send tokens, secrets or headers in `args`. In examples, auth is written `Authorization: Bearer <JWT>`; the connector handles it.
- Data sources must reference **published** scripts, domains and data views; publish fails or runs break otherwise.

## Tool: `config-item_report`

Exactly this name, no server prefix. One call = one operation.

| Input | Type | Required | Default | Notes |
|---|---|---|---|---|
| `operation` | string enum | yes | — | `filter`, `get_by_slug`, `get`, `list`, `create`, `update`, `soft_delete`, `publish`, `execute`, `preview`, `interactive`, `preview_interactive`, `preview_html_report`, `execution_status` |
| `args` | object | no | `{}` | The operation's path, query and body fields, flat (below). |

**Output:** the raw API response (no `outputSchema` is declared; shapes below come from §4–§10). **How a non-2xx response is flagged at the MCP level (an `isError` result or not) is not documented**: always read `status`, `error` and `message` in the result. **Side effects:** the listing declares no annotations; the classification below is from the doc.

| Operation | § | Permission | Required `args` | Effect |
|---|---|---|---|---|
| `filter` | 8.1 | `list` | `itemType: "report"` | Read |
| `get_by_slug` | 8.2 | `view` | `slug` | Read |
| `get` | 8.3 | `view` | `id` | Read |
| `list` | 8.4 | `list` | — | Read |
| `create` | 8.5 | `create` | `data` {`slug`, `item_type`, `cfg_data`} | ⚠️ Writes a draft |
| `update` | 8.6 | `change` | `id`, `data` {`slug`, `item_type`, `cfg_data`} | ⚠️ Replaces the draft |
| `soft_delete` | 8.7 | `delete` | `id` | ⚠️ Sets `enabled: false` |
| `publish` | 9.1 | `publish` | `slug` | ⚠️ Goes live (read-only with `dryRun: "true"`) |
| `execute` | 10.1 | `run` | `slug` (+ every required parameter without a default) | ⚠️ Runs; stores an execution and output files |
| `execution_status` | 10.9 | `run` | `slug`, `executionId` | Read |
| `preview` | 10.2 | `view` | `slug`, `outputFormat` | Runs data sources on the draft; stores nothing |
| `interactive` | 10.4 | `view` | `slug` | Runs data sources on the snapshot; stores nothing |
| `preview_interactive` | 10.5 | `view` | `slug` | Runs the sent sources; stores nothing |
| `preview_html_report` | 10.8 | `view` | `slug`, `htmlTemplate.content` | Runs the sent sources; stores nothing |

### Reads: `filter`, `get_by_slug`, `get`, `list`

| Operation | `args` |
|---|---|
| `filter` | `itemType` (string, required, must be `report`); exact-match filters `id`, `slug`, `name`, `description`, `fullPath`, `version` (number), `depth` (number), `enabled` (boolean), `isDeleted` (boolean), `createdBy`, `modifiedBy`, `parentItemId`; `page` (integer ≥ 1, default 1); `limit` (integer ≤ 100, default 25) |
| `get_by_slug` | `slug` (string, exact, case-sensitive) |
| `get` | `id` (string, UUID) |
| `list` | `fetchType` (`paginated` default, or `list` = every row; `page`/`pageSize` then not sent); `page` (integer ≥ 0, zero-based, default 0); `pageSize` (1–100, default 25); `slugContains`; `search` (name or slug substring); `sortModel`; `filterModel` (see Shared mechanics) |

- **Output:** read shape, **camelCase**: `id`, `itemType`, `isDeleted`, `version`, `enabled`, `parentItemId` (always `null`), `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy` (`null` after a publish), `modifiedByIdentity`, `deletedAt`. `filter` and `list` return arrays (disabled reports included); only `list` has `pagination` `{ page, page_size, total_records }`. Keep `id` (for update / disable), `slug`, `version`, `cfgData`.
- **Errors:** `report with slug "<slug>" not found` (404, get_by_slug) → check the slug with `list` `search`. `Config item not found` / `Config item type mismatch: expected report, got <itemType> not found` (404, get) → wrong id. A non-UUID `id`, `createdBy`, `modifiedBy` or `parentItemId` gives 500 (`Failed to fetch config item`, `Failed to fetch config items by columns`).
- Example: `{"operation":"get_by_slug","args":{"slug":"rpt-sales-summary"}}` → `data.id` `6f1c2d9e-8a4b-4c1d-9e2f-1a2b3c4d5e6f`, `data.version` 3.

### `create` (§8.5) ⚠️ confirm first, Review card

| `args.data` key | Type | Required | Notes |
|---|---|---|---|
| `slug` | string | yes | `^[a-z][a-z0-9_-]{0,127}$`; unique across **all** config items, disabled ones included; cannot change later |
| `item_type` | string | yes | `"report"` (another value creates a different item type and skips report checks) |
| `cfg_data` | object | yes | Complete definition (see cfg_data reference) |
| `name` | string ≤ 255 | no | Defaults to `slug` |
| `description` | string ≤ 1000 or null | no | — |
| `parent_item_id` | string UUID | no | Stored; reads return `null` |
| `full_path` | string ≤ 500 | no | Defaults to `slug` |
| `enabled` | boolean or null | no | `null` → `true` |
| `id` | — | **forbidden** | Also `args.parameters.id`: `ID should not be provided for creation. Use PATCH for updates.` |
| `version` | — | ignored | Always starts at 1; not sent |

- **Output (201):** save shape, **snake_case**: `id`, `item_type`, `is_deleted`, `deleted_at`, `version` (1), `enabled`, `parent_item_id`, `name`, `description`, `slug`, `full_path`, `depth`, `cfg_data`, `created_at`, `created_by`, `modified_at`, `modified_by`; `meta` `{ action: "insert", id, slug, version, item_type }`. Keep `data.id`.
- **Errors:** `Invalid report cfg_data: [<path>] <issue>; …` (400, `details.zodIssues`) → fix that key; `html-template "<label>": content exceeds 500KB limit` / `css exceeds 100KB limit` / `editorState exceeds 2MB limit (<n>MB)` (400). Save rejections come back as **500 with a meaningful message**: `Slug "<slug>" already exists. Provide _parameters.id to update the existing record (id=<id>).` → offer `update` on that id, or a new slug; `Slug "<slug>" already exists with item_type "<existing>"; cannot save as "report".` → new slug; a slug-format constraint message → fix the slug.
- Saving checks structure only. Missing themes, components or source slugs are caught at publish.

### `update` (§8.6) ⚠️ confirm first, Review card

`args.id` (UUID, required) + `args.data` with the **same keys as create**, but: `slug` must be the **current** slug; `item_type` `"report"`; `cfg_data` is the **complete** new definition and **replaces the stored one wholesale** (omitted keys, including `publishStatus`, are removed). `name`, `description`, `parent_item_id`, `full_path`, `enabled` are optional (absent = unchanged; empty `name` / `full_path` or `enabled: null` → 500 not-null violation). `args.parameters.id` / `data.id`, if sent, must equal `args.id` (`ID mismatch between URL and body.`). `version` is ignored: last write wins.

- Always `get` / `get_by_slug` first and edit the returned `cfgData` (read shape) into `data.cfg_data`. **An `id` that matches nothing creates a new report with that id.**
- **Output (200):** save shape; `meta.action` `update` (or `insert` if the id was unknown), new `version`. The live snapshot is unchanged until the next publish.
- **Errors:** `Slug mismatch for id <id> (existing="<stored slug>", provided="<sent slug>")` (500) → send the stored slug; `Item type conflict for slug "<slug>" (existing="<stored type>", provided="<sent type>")` (500); a non-UUID `id` → 500 `Internal server error`; structure and size errors as for create.

### `soft_delete` (§8.7) ⚠️ confirm first, Review card

`args.id` (required). Send no `args.data` (optional; if sent, `slug` must equal the stored slug and `cfg_data` replaces the definition; `item_type`, `enabled`, `id` are overwritten). Sets `enabled: false`, version + 1. The report stays listed and publishable, and **its published snapshot keeps running**. Repeating succeeds again. The stored `cfg_data` is re-checked: a report saved under older rules can fail with 400 `Invalid report cfg_data: [<path>] <issue>; …`; tell the user the definition must be fixed first. To turn a report back on: `update` with `enabled: true` (⚠️).

### `publish` (§9.1) ⚠️ confirm first (except `dryRun`), Review card

| `args` | Type | Notes |
|---|---|---|
| `slug` | string | Required, exact |
| `dryRun` | string | Only `"true"`: validate only, nothing written. Omit for a real publish (`"false"` is rejected) |
| `force` | string | Only `"true"`; no effect, not sent |
| `version` | number | Ignored, not sent |

- Publishes the current draft (enabled or not): checks A (definition: `INVALID_EXPRESSION`, `INVALID_DEFAULT` errors; `UNKNOWN_MUSTACHE_ROOT`, `MUSTACHE_VALIDATION_SKIPPED` warnings), then B (cross-references: `THEME_NOT_FOUND`, `COMPONENT_NOT_FOUND`, `DS_MISSING_SLUG`, `DS_UNKNOWN_TYPE`, `DS_REF_NOT_FOUND`). Then the snapshot replaces the previous one, `cfg_data.publishStatus` becomes `published`, `version` + 1, `modifiedBy` becomes `null`. Every publish makes a new snapshot, even with no change.
- **Output (200):** `data` `{ publicationId: "" (always empty), slug, version (the config item's new version, not a snapshot number), validationSummary: { errors: [], warnings: [...], isValid: true } }`.
- **Dry run:** runs A and C. `200` with `isValid: true`, or `200` with `isValid: false` and `errors[]` (a normal outcome). If C fails: **500** `Report "<slug>" validation failed with <n> error(s).` with no codes. C requires the keys `schemaVersion` and `layout`, so **every `html` and `dataset` report fails a dry run with 500** even when it would publish. Dry-run only `interactive` reports.
- **Errors:** `Publish validation failed` (400, `details.validationSummary.errors[]` `{code, message, path}`); `Cross-reference validation failed.` (400, `details[]` `{code, message, path}`, `meta.error_count`); `Report "<slug>" not found` (404); a parameter `pattern` that is not a valid regex → 500 `Internal server error`. Fix the draft with `update` (⚠️), then come back to this gate.

### `execute` (§10.1) ⚠️ confirm first, Review card

| `args` | Type | Notes |
|---|---|---|
| `slug` | string | Required; must have a published snapshot |
| `wait` | `"true"` / `"false"` | `"true"`: synchronous, returns the result (200). Absent or `"false"`: 202 + `executionId`, poll `execution_status`. Prefer async for PDF / XLSX |
| `parameters` | object | Values by name, validated against the snapshot's definitions; undeclared names dropped (when any are declared); `null` = absent; defaults and macros applied |
| `data` | object | Merged into the data context after the sources (overrides source keys; `parameters` and `_meta` dropped) |
| `filters` | object | `{ <key, usually a section id>: { field, value } }`, both required; `value` string / number / boolean / null; array sources keep rows whose `field` strictly equals `value`. Ignored for interactive + PDF |

- Runs the **published snapshot**, even if the report is disabled. Output format = `outputFormat`, else `defaultOutputFormat`, else `interactive`; allowed pairs: `interactive`+`interactive`, `interactive`+`pdf`, `html`+`html`, `html`+`pdf`, `dataset`+`csv`, `dataset`+`xlsx`.
- **Interactive + `pdf` is built from the current draft**, with privileged identity, no tenant and empty parameters: the sent `parameters` and `filters` do not reach the PDF (the snapshot's sources still run and can fail the run).
- **Output 200 (`wait: "true"`):** `jobId` (execution id), `slug`, `outputFormat`, `sources[]` `{key, type, status, startedAt?, completedAt?, error?}`, `warnings[]` (`EXE.EMPTY_SOURCE_WARNING`), plus per output: `resolvedSections` + `resultInBlob` (interactive), `htmlContent` (html), `fileKey` + `downloadUrl` (PDF / CSV / XLSX / oversized interactive). Files are stored in the **Report Outputs** folder as `<slug>-<executionId>-<YYYY-MM-DD>.<ext>`; `downloadUrl` is absolute (`<public base>/v3/files/<fileId>/download/parent-folder/<folderId>`).
- **Output 202:** `executionId` (empty string = cannot be polled) and `statusUrl` (server-relative; use `execution_status` instead).
- **Errors:** `Report has not been published not found` (404) → offer the Publish workflow; `Unsupported render combination: reportType="<reportType>" + outputFormat="<format>"` (400) → set `outputFormat` via update + publish; `Parameter validation failed` (400, `details.parameterErrors[]` `{parameter, message, code}`) → ask for corrected values. Sync failures after validation (source, context size, storage, abort) return a bare **500 `Internal server error`** with no id; render failures return `Render Engine …` messages. Rerun async (⚠️ new card) to get an `executionId` and read `error.code`.
- Each call is a new execution with its own output file. No idempotency, no rollback.

### `execution_status` (§10.9)

`args.slug` + `args.executionId` (UUID; from execute's 202 `executionId` or 200 `jobId`). Returns `executionId`, `slug`, `status` (`pending` → `running` → `complete` | `failed` | `cancelled`), `outputFormat`, `createdAt`, `startedAt`, `completedAt`, `sources[]`, `error` `{ phase, code, message, sourceKey?, cause? }`, `downloadUrl`, `htmlContent`, `resolvedSections`, `resultInBlob`, `warnings`. Error codes: `EXE.SOURCE_FAILED` (`sourceKey` set), `EXE.CONTEXT_SIZE_EXCEEDED`, `EXE.ABORTED`, `EXE.STORAGE_UPLOAD_FAILED`, `EXE.STORAGE_FOLDER_FAILED`, `EXE.STORAGE_RECORD_FAILED`, `EXE.RENDER_FAILED`, `EXE.PIPELINE_ERROR`. `Execution not found` (404) → wrong slug or id. Any caller with (`report`, `run`) can read any execution of the report. Polling interval: not documented; poll a few seconds apart and stop on a final status.

### Previews: `preview`, `interactive`, `preview_interactive`, `preview_html_report`

| Operation | `args` | Reads | Data identity | Result |
|---|---|---|---|---|
| `preview` (§10.2) | `slug`; `outputFormat` (required, `interactive` / `pdf` / `html`, **no effect**); `source` (`editor` / `pdf-renderer` → unrendered payload; `viewer` or absent → rendered); `parameters` (as sent, **not validated, no defaults**); `data` | Current draft (inline `theme` / `components` only) | Caller | `resolvedSections`, or the render payload `{ compiledReport, dataContext, outputFormat }` |
| `interactive` (§10.4) | `slug` only | Published snapshot (must be interactive) | Caller | Render payload; `parameters` is `{}`; **any source failure fails the call** |
| `preview_interactive` (§10.5) | `slug` (not looked up); `output` (`"interactive"` only); `dataSources`; `layout` | The sent definition | Platform privileged identity | Render payload |
| `preview_html_report` (§10.8) | `slug` (names only); `output` (`"html"` only); `htmlTemplate` {`content` required, `css`}; `dataSources`; `parameters` (array of definitions); `parameterValues` (validated when `parameters` is non-empty); `pageSetup` (no effect here) | The sent definition | Platform privileged identity | Compiled HTML (how the tool returns this non-JSON body is not documented) |

- A failing source contributes `null` in `preview`, `preview_interactive` and `preview_html_report`.
- The privileged-identity previews can show data the user could not otherwise read; tell the user when you show such results.
- Errors: `Config item not found` / `"<slug>" is not a report not found` (404); `Report "<slug>" is not an interactive report (type: "<reportType>")` (400); `Parameter validation failed` (400, `preview_html_report`); `Render Engine error: <reason>` and other `Render Engine …` 500s → retry later once, then stop.
- In `preview_interactive` / `preview_html_report`, the tool rejects unknown data-source keys and unknown parameter-definition keys (the API itself would drop them); `domain` in a source and `htmlTemplate.editorState` are accepted but not sent.

## cfg_data reference (§6)

Each variant accepts **only** its own keys plus the common keys; anything else fails, e.g. `[root] Unrecognized key: "layout"` on an `html` report. A missing or non-string `reportType` is validated as `interactive`.

| Key | Variant | Rule |
|---|---|---|
| `reportType` | all | `interactive` (default), `html`, `dataset` |
| `schemaVersion`, `renderer` | all | Any string; dry run requires `schemaVersion` |
| `publishStatus` | all | `draft`, `published`, `modified`; publish sets `published` |
| `parameters`, `dataSources` | all | Below |
| `defaultOutputFormat` | all | Used when `outputFormat` is absent |
| `outputFormat` | per variant | interactive: `interactive`, `pdf`; html: `html`, `pdf`; dataset: `csv`, `xlsx`. **`html` and `dataset` must set it (or `defaultOutputFormat`) to be executable** |
| `layout` | interactive | Zones `header` / `body` / `footer`, each `{ sections: [...] }` (a zone given as an array is rejected). Section keys: `sectionId` (unique across zones), `type` (`component` → `slug` names a `report-component`; `html-template` → `content` ≤ 512,000 chars, may use `{{> rcp-<slug>}}` partials, `css` ≤ 102,400, `editorState` object ≤ 2,097,152 bytes) |
| `themeSlug` / `theme` | interactive | A `report-theme` slug (checked at publish) / inline theme object |
| `relationships` | interactive | `{ source, target, type: filter / drill-down / highlight }`, `source` / `target` = section ids (checked at dry run) |
| `styles`, `components` | interactive | Any object |
| `htmlTemplate` | html | Only `content` (≤ 512,000 chars, `{{…}}` placeholders, `{{= <expr> }}` expressions), `css` (≤ 102,400), `editorState` (object ≤ 2,097,152 bytes, or null) |
| `pageSetup` | html | Only `size` (`a4`, `letter`, `legal`), `orientation` (`portrait`, `landscape`), `margins` {`top`, `right`, `bottom`, `left`, strings like `"20mm"`}, `showPageNumbers` |
| `assets` | html | ≤ 20 `{ key, fileId, alt? }`; images (PNG, JPEG, GIF, WebP, SVG) in platform file storage, ≤ 2 MB each, ≤ 8 MB total; used as `{{asset "<key>"}}` or `{{assetImg "<key>"}}` in `htmlTemplate.content` only (not `css`); a missing key renders a broken image. **Documented from observed behaviour: the enforcing layer, error messages, interactive support and the difference between `asset` and `assetImg` are not documented** |
| `csvFormat`, `excelFormat`, `exportFormat` | dataset | Map of data-source key → settings (not validated). CSV: `fileName`, `columns` [{`field`, `label`}]. Excel: `fileName`, `sheetName`, `columns` [{`field`, `label`, `format?`, `width?`}], `freezeHeader` (default true). `exportFormat` is used as either |

**`parameters[]`:** `name` (required, unique), `type` (required: `string`, `number`, `integer`, `date`, `boolean`, `uuid`, `array`, `json`; **dry run rejects `json`**), `required` (default false), `default` (any value, or a macro `{{today}}`, `{{now}}`, `{{startOfMonth}}`, `{{endOfMonth}}`, `{{startOfYear}}`, `{{endOfYear}}`, `{{userId}}`, `{{tenantId}}`), `label`, `description`, `enum` (string type only), `arrayItemType` (`number`, `integer`, `boolean`, `uuid`; else string), `minLength`, `maxLength`, `pattern` (strings without `enum`; **an invalid regex makes publish, execute and previews fail with 500**), `min`, `max`. If **any** parameter has a default, publish requires **every required parameter to have a default** (`INVALID_DEFAULT`). Values: `date` takes `YYYY-MM-DD` or ISO 8601; `uuid` an RFC 9562 UUID; `number` / `integer` accept numeric strings (blank → 0).

**`dataSources[]`** (run in array order; a later source can map an earlier one's result): `key` (required, unique; not `parameters` or `_meta`), `type` (required: `script`, `domain-query`, `data-view`), `slug` (optional at save, **required at publish**), `timeout` (seconds, script only, default 60), `dataOutputResolution` (dot path, e.g. `result.rows`), `parameterMapping` (name → `"{{parameters.x}}"`, `"{{<earlier key>.path}}"` or a literal; data-view keys must match `^[a-z][a-z0-9_]*$`), `queryParams` (domain-query: `system` (default `core`), `filters`, `selectCols`, `sortCol` (`id`), `sortDir` (`asc` / `desc`), `limit` (25), `offset`, `expands`, `maxExpandItems` (8), `maxDepth` (2), `countMode` (`none` / `estimate` / `exact` / `auto`), `readFrom` (`current` / `archive`), `includeDeletedRecords`, `hardCap` (10000), `forceMeta`, `requireOrder`), `domain` (domain-query fallback when `slug` is absent; publish still needs `slug`). Data-view sources always run without user or tenant identity.

**Template references:** `{{<ref>}}` roots must be `parameters`, `_meta`, `sources` or a data-source `key`; others only warn (`UNKNOWN_MUSTACHE_ROOT`). `computed`, `visible` and `{{= … }}` must parse (`INVALID_EXPRESSION`; grammar: `+ - * / % ^`, `== != < <= > >=`, `and` / `or` / `not`, `? :`, calls and `.` access).

## Shared mechanics

- **Envelope:** success `{ data, meta, status, error: false, message?, pagination? }`; error `{ data: null, meta, status, error: true, message, details? }`. Exceptions: permission denial is 403 `{"error":"Authorization failed. You don't have access to perform this action."}`; HTML previews return a raw body.
- **Mixed naming, reproduced as the API spells it:** reads return camelCase (`cfgData`, `fullPath`), saves take and return snake_case (`cfg_data`, `full_path`, `item_type`), `list` takes camelCase query keys (`pageSize`, `slugContains`) and returns `pagination.page_size` / `total_records`. Execute returns `jobId` (sync) or `executionId` (async).
- **`list` sorting and filtering:** `sortModel` = `[{ field, sort: "asc" | "desc" }]` (default `createdAt` desc); `filterModel` = `[{ field, operator, value? }]` or `{ items, logicOperator?, quickFilterValues?, quickFilterLogicOperator? }`. Pass the structured form (the tool JSON-encodes it); a malformed JSON string is **silently ignored** by the API. Columns: `id`, `itemType`, `isDeleted`, `version`, `enabled`, `parentItemId`, `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`. Operators: `contains`, `doesNotContain`, `startsWith`, `endsWith` (string value), `equals` / `is` / `=`, `doesNotEqual` / `not` / `!=`, `>`, `>=`, `<`, `<=`, `after`, `onOrAfter`, `before`, `onOrBefore`, `isEmpty`, `isNotEmpty`, `isAnyOf` (non-empty array).
- **Common errors → next action:** 401 `Missing bearer token` / `Token validation failed` / `USER_NOT_IN_IAM` → stop, the user must reconnect or be provisioned. 403 → the user lacks (`report`, action); stop. 500 naming a failed authorization check → tenant context is malformed; stop. 400 `Schema validation error` or a single issue with `details[]` `{field, message, code}` → fix `args`. 500 `Internal server error` → unmapped failure; report it, don't loop.

## Workflows

**1. Find or inspect a report.** `list` with `search` (or `get_by_slug`) → show slug, name, type, output, enabled, version. To see what it renders: `preview` (draft) or `interactive` (published, interactive only).

**2. Create a report.**
1. Gather: slug, name, variant, output format, parameters, data sources (their published slugs) and layout or template. Ask for whatever is missing.
2. Optionally check the render first: `preview_interactive` (interactive layout + sources) or `preview_html_report` (html template + parameters).
3. ⚠️ `create` → Review card (render, then wait).
4. Report `id`, `slug`, `version` 1, "draft, not live". **Stop.** Offer: Publish a report.

**3. Update a report.**
1. `get_by_slug` → keep `id`, current `slug`, full `cfgData`.
2. Apply the change to the full `cfgData`; build `data` {`slug`, `item_type`: `"report"`, `cfg_data`: complete}.
3. ⚠️ `update` → Review card (render, then wait); summarize what changed vs the stored definition.
4. Report the new `version`; say the live version is unchanged. **Stop.** Offer: Publish a report.

**4. Publish a report.**
1. `get_by_slug` → the saved definition and `version`.
2. `interactive` reports: `publish` with `dryRun: "true"` and show the result. `html` / `dataset`: skip (always 500); say so.
3. ⚠️ `publish` → Review card (render, then wait), built from the saved definition and the dry-run result.
4. On 400, show each `code` / `message` / `path`, propose the fix (Workflow 3), stop.
5. Verify: `get_by_slug` → `cfgData.publishStatus` `published` and the new `version`; report warnings. **Stop.** Offer: Run a report.

**5. Run a report.**
1. Confirm the report exists and get its parameter definitions (`get_by_slug`; the published snapshot may differ from the draft if it was updated after publishing).
2. Collect a value for every required parameter without a default; pick `wait` (`"true"` for quick interactive / html, async for PDF / CSV / XLSX).
3. ⚠️ `execute` → Review card (render, then wait).
4. 202: `execution_status` until `complete`, `failed` or `cancelled`. Report what the status says (`downloadUrl`, `htmlContent`, `resolvedSections`, warnings, or `error.code` + `message`). "202 accepted" is not "done".
5. 404 `Report has not been published not found` → offer Publish a report (separate gate).

**6. Preview a draft.** `preview` with `outputFormat: "interactive"` and sample `parameters` (sent as-is, no defaults), or `preview_html_report` with the template. No card; storing nothing. PDF previews are not available through this tool.

**7. Disable a report.** `get_by_slug` → ⚠️ `soft_delete` → Review card (render, then wait), with the warning that the published version keeps running → report `enabled: false` and the new `version`.

## User phrasing → call

| User says | Call |
|---|---|
| "what reports do we have", "find the sales report" | `list` `{search: "sales"}` |
| "show rpt-sales-summary", "what parameters does it take" | `get_by_slug` `{slug}` → `cfgData.parameters` |
| "which reports are disabled" | `list` `{filterModel: [{field: "enabled", operator: "is", value: false}]}` |
| "make a report from the open orders data view" | Workflow 2, data source `type: "data-view"` |
| "add a region parameter", "change the output to PDF" | Workflow 3 |
| "check my report", "is it valid" | `publish` `{slug, dryRun: "true"}` (interactive only) |
| "publish it", "make it live" | Workflow 4 |
| "run it for APAC and give me the PDF" | Workflow 5, `parameters: {region: "APAC"}` |
| "did my run finish", "why did the run fail" | `execution_status` `{slug, executionId}` |
| "preview it for EMEA" | `preview` `{slug, outputFormat: "interactive", parameters: {region: "EMEA"}}` |
| "show the live data for the dashboard" | `interactive` `{slug}` |
| "try this HTML template" | `preview_html_report` |
| "turn off / delete that report" | Workflow 7 (disable only; nothing can be deleted) |
| "Report has not been published" | Workflow 4 |
| "Unsupported render combination" | Set `outputFormat` (Workflow 3), then publish |

## Pitfalls

- **Disable is not delete**, and it does not stop runs. No operation removes a report or its snapshot.
- **Update replaces `cfg_data` wholesale** and needs `slug`, `item_type`, `cfg_data` every time; an unknown `id` creates a new report. Slugs and item type cannot change.
- **No optimistic concurrency:** `version` is ignored on save and publish; last write wins.
- **Save rejections are 500s with a meaningful message** (duplicate slug, slug pattern, slug or type change, empty `name` / `full_path`, `enabled: null`). Read the message, don't treat them as outages.
- **Dry run is stricter than publish** and returns only an error count on 500; every html / dataset report fails it. Use a real publish's 400 details for specifics.
- **Interactive PDF uses the draft** with empty parameters, not the published snapshot.
- **Macro defaults on execute are cached** per snapshot version and UTC day per server: send `userId`-, `tenantId`- or `now`-style values explicitly when they matter.
- **`interactive`, and execute's interactive PDF, use empty parameters**: sources mapping `{{parameters.x}}` get no value.
- **Some not-found messages end in an extra ` not found`** (`Report has not been published not found`). Match them as written.
- `publicationId` is always `""`; publish `version` is the config item version.
- Sync execute failures are opaque (bare 500); use async plus `execution_status`.

**Not available through this tool:** the dataset export preview (§10.6), HTML-to-PDF export of a draft (§10.7) and the PDF output of `preview_interactive` / `preview_html_report`. To get a PDF, CSV or Excel file, publish and `execute`.
