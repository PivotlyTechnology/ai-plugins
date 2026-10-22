---
name: manage-report
description: Find, read, list, create, update, disable (soft-delete), publish, run and preview Pivotly reports (config items whose cfg_data defines an interactive, html or dataset report with parameters and data sources) and follow their executions, through the Pivotly MCP tool config-item_report. Use it whenever someone mentions a Pivotly report, a report definition, a report run or a PDF, CSV or Excel export of a report, even without naming Pivotly, e.g. create a sales summary report, add a region parameter to the report, publish the report, validate it first, run the sales report for APAC as a PDF, is my report run done yet, preview the draft, render this HTML template with sample values, which reports do we have, disable that report, Publish validation failed, Report has not been published not found, Unsupported render combination, Parameter validation failed.
category: core
---

```skill
category: core
```

# Manage Pivotly reports (config-item_report)

Everything here is self-contained. `§` numbers cite the internal report API reference (revision 2026-10-14), which is **not shipped** with this plugin; never tell the user to open it.

## Safety / confirmation policy

- **Confirm every write, one call per confirmation.** `create`, `update`, `soft_delete`, `publish` (without `dryRun`) and `execute` each need their own explicit "yes" for the exact payload shown. Reads, `publish` with `dryRun: "true"`, and the four preview operations need no confirmation.
- **One stage, one gate. Never advance a stage unasked.** The stages are save (create / update) → publish → execute. "Create the report" ends at create: report the saved row and *offer* to publish. "Create and publish it" is still two gates: save, show the saved result, then ask separately about publishing. "Publish and run it" is likewise two gates.
- **Dry-run before a real publish** for interactive reports (see *Publish*): show its `validationSummary`, then ask for the real publish. Skip the dry run for `html` and `dataset` reports: it always fails for them (Pitfalls).
- **Verify a crossing before reporting it.** After a publish, read `data.validationSummary` and `data.version`; after an execute, report the `status` from `execution_status` (or the sync result), not just "the call returned".
- **Update to an unknown id creates a report.** Before `update`, confirm the id exists with `get`; never update an id you have not just read.
- **Previews must be readable.** Above each confirmation say in plain words what will change (operation, slug / id, what becomes permanent or live). Then show the exact `operation` and `args` in a fenced `json` block, 2-space indent, one key per line, arrays one element per line, keys exactly as sent. For `create` / `update` show the **full** `cfg_data`, never a trimmed one.
- **Resolve unknowns before the gate.** Ask for any missing slug, id, parameter value or output format first; the preview must be the final payload with no `<placeholder>`, and the question is only "proceed with this?".
- Never attempt the unavailable surfaces (see *Not available*). Never ask for or handle tokens; the MCP connection carries identity.

## Mental model

- A **report** is a config item with `item_type` `"report"`. Its `cfg_data` defines one of three variants chosen by `cfg_data.reportType`: `interactive` (default; section layout, theme, components), `html` (one HTML template + CSS + page setup) or `dataset` (tabular CSV / XLSX exports of each data source).
- **Data sources** (`script`, `domain-query`, `data-view`) feed a **data context** `{ parameters, _meta, <sourceKey>: <result> }` that templates and sections bind to with `{{…}}`.
- Lifecycle: **author** (create / update save a draft; no references are checked) → **publish** (validates, resolves theme, components and data-source references, stores an immutable published snapshot) → **run** (`execute` runs the **published snapshot**, stores file outputs) → poll with `execution_status`.
- Saving never publishes, and an update never changes the published snapshot. Publish again to make changes live.
- `soft_delete` only **disables** (`enabled: false`). The report stays listed, readable, publishable and runnable.
- Identity: `id` (UUID, server-generated) for get / update / soft_delete; `slug` (`^[a-z][a-z0-9_-]{0,127}$`, unique across all config items, immutable) for everything else.

## Prerequisites

- The Pivotly MCP server is connected and exposes `config-item_report`. Clients see it under exactly that name.
- The caller needs the permission (`report`, action) for each operation: `list` (filter, list), `view` (get, get_by_slug, preview, interactive, preview_interactive, preview_html_report), `create`, `change` (update), `delete` (soft_delete), `publish`, `run` (execute, execution_status). A denial is `403` with `{"error":"Authorization failed. You don't have access to perform this action."}`: tell the user which permission is missing; do not retry.
- The tenant comes from the MCP request's `x-tenant-id` header. Request headers are **not** tool inputs; you cannot set them.
- Data sources must reference **published** scripts, domains and data views (`config-item_script`, `config-item_domain`, `config-item_data-view`). Themes (`report-theme`) and components (`report-component`) have no tool here: they must already exist.

## Calling the tool

Input is `{ "operation": <one of 14>, "args": { … } }`. `operation` is required; `args` defaults to `{}` and accepts no unknown keys. Operations: `filter`, `get_by_slug`, `get`, `list`, `create`, `update`, `soft_delete`, `publish`, `execute`, `preview`, `interactive`, `preview_interactive`, `preview_html_report`, `execution_status`.

Results are the **raw API response**: normally the envelope `{ data, meta, status, error, message?, pagination? }`; errors are `{ data: null, meta, status, error: true, message, details? }`. Save and dry-run failures come back as HTTP `500` with a meaningful `message`: read it, do not treat it as a server crash.

**Not documented (marked gaps):** the listing has no `outputSchema` and no `annotations`. How the MCP result wraps the response (and whether failures set `isError`) is undocumented: read the returned body before chaining. Side effects below come from the platform's documentation, not from tool annotations.

## Read operations (no confirmation)

### filter — exact-match column filter (§8.1)

| arg | type | req | notes |
|---|---|---|---|
| `itemType` | string | **yes** | must be `"report"`; absent → `403` `Authorization Failed. Incorrect config or invalid id was provided` |
| `id`, `slug`, `name`, `description`, `fullPath` | string | no | exact match; a non-UUID `id` → `500` `Failed to fetch config items by columns` |
| `version`, `depth` | number | no | exact match |
| `enabled`, `isDeleted` | boolean | no | exact match |
| `createdBy`, `modifiedBy`, `parentItemId` | string | no | exact match; non-UUID → `500` |
| `page` | integer | no | **1-based**, ≥ 1, default 1 |
| `limit` | integer | no | ≤ 100, default 25 |

Output: `data` = array of records (read shape, camelCase), disabled reports included; no `pagination`, no sort.

### get_by_slug (§8.2) / get (§8.3)

- `get_by_slug`: `args.slug` (required, exact, case-sensitive). Not found → `404` `report with slug "<slug>" not found`.
- `get`: `args.id` (required, UUID). `404` `Config item not found`; another type → `404` `Config item type mismatch: expected report, got <itemType> not found`; non-UUID → `500` `Failed to fetch config item`.
- Output: `data` = one record in the read shape, even when disabled. Use `data.id` for update / soft_delete and `data.cfgData` as the base for an update.

### list — paginated search (§8.4)

| arg | type | default | notes |
|---|---|---|---|
| `fetchType` | `"paginated"` \| `"list"` | `paginated` | `list` returns every row; `page` / `pageSize` ignored and not sent |
| `page` | integer | 0 | **zero-based** here |
| `pageSize` | integer 1–100 | 25 | |
| `slugContains` | string | | case-insensitive substring of `slug` |
| `search` | string | | case-insensitive substring of `name` or `slug` |
| `sortModel` | JSON string or `[ { field, sort } ]` | `createdAt` desc | `sort`: `asc` \| `desc` |
| `filterModel` | JSON string, array of `{ field, operator, value? }`, or `{ items, logicOperator?, quickFilterValues?, quickFilterLogicOperator? }` | | see Shared mechanics |

Output: `data` array + `pagination: { page, page_size, total_records }` (`page` / `page_size` are `null` with `fetchType: "list"`).

```json
{ "operation": "list", "args": { "search": "sales", "sortModel": [ { "field": "modifiedAt", "sort": "desc" } ] } }
```

## Authoring operations (⚠️ confirm each)

### create (§8.5) ⚠️ writes a new draft

| arg | type | req | notes |
|---|---|---|---|
| `data.slug` | string | **yes** | `^[a-z][a-z0-9_-]{0,127}$`, unique across **all** config items (disabled ones too) |
| `data.item_type` | string | **yes** | always `"report"` (another value creates a different item type) |
| `data.cfg_data` | object | **yes** | the definition (see *cfg_data*) |
| `data.name` | string ≤ 255 | no | defaults to `slug` |
| `data.description` | string ≤ 1000 \| null | no | |
| `data.parent_item_id` | UUID string | no | stored, but reads return `parentItemId: null` |
| `data.full_path` | string ≤ 500 | no | defaults to `slug` |
| `data.enabled` | boolean \| null | no | `null` / absent → `true` |
| `data.id`, `parameters.id` | — | **forbidden** | → `400` `ID should not be provided for creation. Use PATCH for updates.` |
| `data.version` | number | no | ignored, not sent; new reports start at 1 |

Output (`201`): `data` = stored row in the **save shape** (snake_case: `id`, `item_type`, `cfg_data`, `full_path`, `version`, …); `meta` = `{ action: "insert", id, slug, version: 1, item_type }`. Keep `data.id`.

Errors → action:
- `400` `Invalid report cfg_data: [<path>] <issue>; …` (`details.zodIssues`) → fix the named path, re-confirm.
- `400` `html-template "<label>": content exceeds 500KB limit` / `css exceeds 100KB limit` / `editorState exceeds 2MB limit (<n>MB)` / `editorState must be a plain object` → shrink or fix.
- `500` `Slug "<slug>" already exists. Provide _parameters.id to update the existing record (id=<id>).` → the report exists; offer an update of that id instead.
- `500` `Slug "<slug>" already exists with item_type "<existing>"; cannot save as "report".` → choose another slug.
- `500` naming the slug-format check constraint → slug breaks the pattern.

```json
{
  "operation": "create",
  "args": {
    "data": {
      "slug": "rpt-sales-summary",
      "item_type": "report",
      "name": "Sales summary",
      "cfg_data": {
        "schemaVersion": "1.0",
        "reportType": "interactive",
        "outputFormat": "interactive",
        "parameters": [
          { "name": "region", "type": "string", "required": false, "default": "EMEA" }
        ],
        "dataSources": [
          { "key": "orders", "type": "data-view", "slug": "dvw-open-orders", "parameterMapping": { "p_region": "{{parameters.region}}" } }
        ],
        "layout": { "body": { "sections": [ { "sectionId": "s1", "type": "html-template", "content": "<h1>Orders for {{parameters.region}}</h1>" } ] } }
      }
    }
  }
}
```

### update (§8.6) ⚠️ full resubmission of the draft

- `args.id` (required, **UUID**; the tool rejects anything else) + `args.data` with **the current `slug`** (cannot change), `item_type: "report"`, and the **complete** `cfg_data`: it **replaces the stored one wholesale**; keys you omit are removed (including `publishStatus`).
- Optional `data.name`, `data.description`, `data.parent_item_id`, `data.full_path`, `data.enabled`: absent → unchanged. Empty / blank `name` or `full_path`, or `enabled: null` → `500` (not-null violation).
- `data.id` / `parameters.id`, if sent, must equal `args.id` (else `400` `ID mismatch between URL and body.`). `data.version` is ignored: no optimistic concurrency, last write wins.
- ⚠️ **An id that matches no config item creates a new report with that id** (`meta.action: "insert"`). Always `get` first.
- Workflow: `get` → take `cfgData` → change only what the user asked → show the full new `cfg_data` → confirm → `update`.
- Output (`200`): save shape; `meta.action: "update"`, new `version`. The published snapshot is unchanged: offer to publish.
- Errors: `500` `Slug mismatch for id <id> (existing="…", provided="…")` → resend the stored slug; `500` `Item type conflict for slug "<slug>" (existing="…", provided="…")` → send `"report"`; structure / size errors as for create.

### soft_delete (§8.7) ⚠️ disables, does not delete

- `args.id` (required). Optional `args.data` follows the update rules (`slug` must equal the stored one; a sent `cfg_data` replaces the definition). `item_type`, `enabled`, `id` are overwritten (`report`, `false`, the path id).
- Effect: `enabled: false`, `version` + 1. The report still appears in reads, can still be published, and its published snapshot **keeps running**. Repeating it succeeds again. Say this to the user before confirming.
- Errors: `404` `Config item not found` / type mismatch; `400` structure error when the stored definition no longer passes the current rules (fix it with an update first).

## Publish (§9.1)

`args.slug` (required). `args.dryRun`: only `"true"`. `args.force` (`"true"`) and `args.version` are accepted but not sent and have no effect.

**Dry run (`dryRun: "true"`), no confirmation, nothing written.** Runs the definition checks plus a stricter structural check:
- `200` with `data.validationSummary.isValid: true` → clean; `isValid: false` with `errors[]` (`INVALID_EXPRESSION`, `INVALID_DEFAULT`) → fix first.
- `500` `Report "<slug>" validation failed with <n> error(s).` (`meta: { action: "report_validated", slug, valid: false }`) → only a count; the codes are not returned. Likely causes: missing `schemaVersion` or `layout`, duplicate `sectionId` / data-source `key` / parameter `name`, a parameter `type` of `json`, bad relationship `source` / `target` / `type`, missing theme or component.
- Every `html` and `dataset` report fails the dry run (it requires a `layout` key). For them, skip it and rely on a real publish's `400` details.

**Real publish ⚠️ makes the current draft live.** Gate: show the draft's slug, `version` and `cfgData` as just read, and say executes and `interactive` will use it from now on. Then:
1. Definition checks. Errors → `400` `Publish validation failed`, `details.validationSummary.errors[]` (`code`, `message`, `path`).
2. Cross-reference checks → `400` `Cross-reference validation failed.`, `details[]` with `THEME_NOT_FOUND`, `COMPONENT_NOT_FOUND`, `DS_MISSING_SLUG`, `DS_UNKNOWN_TYPE`, `DS_REF_NOT_FOUND`; `meta.error_count`.
3. Success `200`: `data` = `{ publicationId: "", slug, version, validationSummary }`. `version` is the config item's new version (not a snapshot number); `publicationId` is always `""`. Warnings (`UNKNOWN_MUSTACHE_ROOT`, `MUSTACHE_VALIDATION_SKIPPED`) never block: report them.

Each publish creates a new snapshot even if nothing changed; disabled reports publish too. `404` `Report "<slug>" not found` → wrong slug.

## Run

### execute (§10.1) ⚠️ runs the published snapshot, creates an execution, stores output files

| arg | type | notes |
|---|---|---|
| `slug` | string, **required** | must have a published snapshot (else `404` `Report has not been published not found`) |
| `wait` | `"true"` \| `"false"` | `"true"`: synchronous, returns the result (`200`). Absent / `"false"`: `202` with `executionId`; poll `execution_status` |
| `parameters` | object | values by parameter name, validated against the snapshot's definitions; defaults and macros applied; undeclared names dropped when any are declared; `null` = absent |
| `data` | object | merged into the data context after the sources (overrides source keys; `parameters` / `_meta` dropped) |
| `filters` | object | `{ <key, usually a sectionId>: { field, value } }`; array sources keep rows whose `field` strictly equals `value`; ignored for interactive + `pdf` |

- The output format comes from the snapshot (`outputFormat`, else `defaultOutputFormat`, else `interactive`); it cannot be chosen per run. To run as PDF, the definition must say `pdf` and be published.
- **Prefer async for `pdf` and `xlsx`.** A sync render can take up to 60 s (`pdf`) or 180 s (`xlsx`), longer than the client's ~30 s tool timeout. Use `wait` absent, then poll.
- Gate: show slug, the exact `parameters` / `filters`, and the output format from the snapshot; say a file will be stored.
- Sync `200` (`message` `Report executed successfully`): `jobId` (= execution id), `slug`, `outputFormat`, `sources[]`, `warnings[]` (`EXE.EMPTY_SOURCE_WARNING`), plus by format: `resolvedSections` + `resultInBlob` (interactive), `htmlContent` (`html`), `fileKey` + absolute `downloadUrl` (`pdf`, `csv`, `xlsx`, zip for multi-source datasets, or oversized interactive).
- Async `202` (`Report execution accepted`): `executionId`, `statusUrl` (server-relative; do not fetch it, use `execution_status`). An empty `executionId` means the run happens but cannot be polled.
- Errors before the run (both modes): `400` `Unsupported render combination: reportType="<reportType>" + outputFormat="<format>"` → the definition needs a valid `outputFormat` (Pitfalls), then update + publish; `400` `Parameter validation failed` with `details.parameterErrors[]` (`parameter`, `message`, `code`) → fix values and re-confirm.
- Sync failures after validation: `500` `Internal server error` hides the cause; read it with `execution_status` using `jobId`. Render failures carry their own message (`Render Engine returned <status>: …`, `Report rendering service is temporarily unavailable`, `Render Engine circuit breaker is open — service unavailable`, `Render Engine error: <reason>`): report them; suggest retrying later, and ask before re-running (each run is a new execution and file).

```json
{
  "operation": "execute",
  "args": {
    "slug": "rpt-sales-summary",
    "parameters": { "region": "APAC" },
    "filters": { "s1": { "field": "status", "value": "open" } }
  }
}
```

### execution_status (§10.9), no confirmation

`args.slug` + `args.executionId` (both required; `executionId` is a UUID from `execute`: `executionId` or `jobId`). Output `data`: `executionId`, `slug`, `status` (`pending` → `running` → `complete` | `failed` | `cancelled`), `outputFormat`, `createdAt`, `startedAt`, `completedAt`, `sources[]` (per-source `status`, `error?`), `error`, `downloadUrl`, `htmlContent`, `resolvedSections`, `resultInBlob`, `warnings[]`.

- Poll until `status` is `complete`, `failed` or `cancelled`. Report `complete` only with the `downloadUrl` (or inline result); hand the `downloadUrl` to the user as is.
- `failed` / `cancelled` → report `error.code`, `error.phase`, `error.message`, `error.sourceKey`: `EXE.SOURCE_FAILED` (a source failed: unpublished script, missing data-view slug, source over size, or `message` `TENANT_REQUIRED` for a multi-tenant domain read without a tenant: see Data sources; re-running will not help), `EXE.CONTEXT_SIZE_EXCEEDED`, `EXE.ABORTED`, `EXE.STORAGE_UPLOAD_FAILED`, `EXE.STORAGE_FOLDER_FAILED`, `EXE.STORAGE_RECORD_FAILED`, `EXE.RENDER_FAILED`, `EXE.PIPELINE_ERROR`.
- `404` `Execution not found` → wrong id or the id belongs to another report's slug.

## Previews (no confirmation; nothing stored, data sources do run)

| operation | reads | required args | optional args | returns |
|---|---|---|---|---|
| `preview` (§10.2) | current **draft** of `slug` | `slug`, `outputFormat` (`interactive` \| `pdf` \| `html`; required but no effect, always interactive) | `source` (`editor` \| `pdf-renderer` → unrendered payload; `viewer` / absent → `data` **is** the array of resolved sections, `[ { sectionId, sectionType, visible, content, errors } ]`, with no wrapping field), `parameters` (object, used as sent: not validated, no defaults), `data` | `message` `Preview generated successfully` |
| `interactive` (§10.4) | **published snapshot** of `slug`, interactive only | `slug` | — | render payload `{ compiledReport: { report, theme, components }, dataContext, outputFormat }`; parameters are `{}` and no defaults apply; any source failure fails the call |
| `preview_interactive` (§10.5) | the body only (slug not looked up) | `slug` | `output` (`"interactive"` only), `dataSources` (as in *cfg_data*; no unknown keys; `domain` not sent), `layout` | render payload of `{ reportType: "interactive", dataSources, layout }`; parameters `{}` |
| `preview_html_report` (§10.8) | the body only (slug just names the output) | `slug`, `htmlTemplate.content` (≥ 1 char) | `output` (`"html"` only), `htmlTemplate.css`, `dataSources`, `parameters` (**array of definitions**), `parameterValues` (object), `pageSetup` (no effect here) | compiled HTML as the raw body, not the envelope (how the tool wraps it: not documented) |

- `preview` and `preview_interactive` / `preview_html_report`: a failing source contributes `null` and the preview continues. `parameterValues` are validated against `parameters` when that array is non-empty (`400` `Parameter validation failed`).
- Use `preview` to check a draft before publishing, `interactive` to see what is live, `preview_html_report` to iterate on an HTML template with sample values.
- **`_meta` differs by render path** (it holds only the keys the endpoint sets): `execute` sets `reportSlug`, `executionId`, `executedAt`, `executedBy`, `outputFormat`; `preview` sets `reportSlug` plus a throw-away `executionId`; `interactive` sets `reportSlug`; `preview_interactive` sets only `outputFormat`, and so, as observed, does the Portal editor's live preview. A `{{_meta.reportSlug}}` that renders on a run therefore shows up literally in the editor preview. Do not put `_meta` values in text the user will check in the editor; when they ask about a literal `{{_meta…}}` there, explain this instead of changing the report.
- Errors: `404` `Config item not found` / `"<slug>" is not a report not found`; `400` `Report "<slug>" is not an interactive report (type: "<reportType>")`; render errors as under execute.

```json
{ "operation": "preview_html_report", "args": { "slug": "rpt-invoice", "htmlTemplate": { "content": "<h1>Invoice {{parameters.invoiceNo}}</h1>" }, "parameters": [ { "name": "invoiceNo", "type": "string", "required": true } ], "parameterValues": { "invoiceNo": "INV-1001" } } }
```

## Not available through this tool

Say these are unavailable; do not attempt or work around them:
- **Interactive-to-PDF render input** (§10.3): internal to the render service.
- **Dataset preview** (§10.6) and **HTML export to PDF** (§10.7): binary output.
- PDF output of `preview_interactive` and `preview_html_report`.
- **PDF, CSV and XLSX are available only through `execute`**, which stores the file and returns a `downloadUrl`.
- Permanently deleting a report or its snapshot: no report operation does this.

## cfg_data

`cfg_data` is checked at every create, update and soft_delete as a union on `reportType`: each variant accepts **only** its own keys plus the common keys; anything else → `[root] Unrecognized key: "<key>"`. Absent or non-string `reportType` → validated as `interactive`.

| Key | Variant | Rule |
|---|---|---|
| `reportType` | all | `html` \| `interactive` \| `dataset` (default `interactive`) |
| `schemaVersion` | all | any string; the dry run requires the key |
| `renderer` | all | string |
| `publishStatus` | all | `draft` \| `published` \| `modified`; publish sets `published` |
| `parameters` | all | array of parameter definitions (below) |
| `dataSources` | all | array of data sources (below) |
| `defaultOutputFormat` | all | used when `outputFormat` is absent; must form a supported pair at run time |
| `outputFormat` | per variant | interactive: `interactive`, `pdf` · html: `html`, `pdf` · dataset: `csv`, `xlsx` |
| `layout` | interactive | `{ header?, body?, footer? }`, each `{ sections?: [ … ] }` (a zone must be an object, not an array) |
| `themeSlug` / `theme` | interactive | existing `report-theme` slug (checked at publish) / inline object |
| `relationships` | interactive | `[ { source, target, type } ]`; `source` / `target` = a `sectionId`; `type`: `filter`, `drill-down`, `highlight` (dry run) |
| `styles`, `components` | interactive | objects |
| `htmlTemplate` | html | only `content` (≤ 512,000 chars; documented to allow `{{= <expr> }}`, but observed failing in `preview_html_report` with `500` `Render Engine returned 500: Handlebars compilation failed … got 'EQUALS'`: do not use it; templates cannot compute totals, so take sums from a data view), `css` (≤ 102,400 chars), `editorState` (plain object ≤ 2,097,152 bytes, or null) |
| `pageSetup` | html | only `size` (`a4`, `letter`, `legal`), `orientation` (`portrait`, `landscape`), `margins` (`top`/`right`/`bottom`/`left` strings like `"20mm"`), `showPageNumbers`; used for PDF |
| `assets` | html | images (logos, signatures) the template embeds: `[ { key, fileId, alt? } ]`, at most 20; see *Images (assets)* |
| `csvFormat`, `excelFormat`, `exportFormat` | dataset | map of data-source `key` → settings: CSV `fileName`, `columns: [ { field, label } ]`; Excel `fileName`, `sheetName`, `columns` (`field`, `label`, `format?`, `width?`), `freezeHeader`; `exportFormat` is used as either |

**Sections** (`layout.*.sections[]`): `sectionId` (unique across zones), `type` (`component` needs a `slug` of an existing `report-component`; `html-template` takes `content` ≤ 512,000 chars, `css` ≤ 102,400 chars, `editorState`, and `{{> rcp-<slug>}}` partials naming existing components). `computed` / `visible` strings anywhere must be valid expressions (`+ - * / % ^`, `== != < <= > >=`, `and` `or` `not`, `? :`, calls, `.` access) or publish fails with `INVALID_EXPRESSION`.

**Write sections the way the Portal editor writes them.** The API only checks section shapes at save and interprets their contents at render time, so a section can save, publish and run yet break in the Portal editor. Observed on the platform: the editor reads a table's `dataBinding` as an object, and a string binding (`"$.orders"`, as in some seeded reports) makes the editor's data-source picker fail. Use these shapes, copying the editor's keys:

| type | shape |
|---|---|
| `table` | `{ "sectionId", "type": "table", "label", "visible": true, "dataBinding": { "sourceKey": "<data-source key>", "path": "_raw" }, "columns": [ { "field", "label", "align?", "format?" } ], "pagination": { "enabled": true, "pageSize": 25 }, "groupBy": null, "summaryRow": null, "exportOptions": { "sheetName", "includeInExcel": true } }` |
| `text` | `{ "sectionId", "type": "text", "label", "visible": true, "content" }`; `content` may hold `{{parameters.x}}` |
| `html-template` | as above, plus `label` and `visible: true` |

When a report already exists, `get_by_slug` it and copy the shape of its sections rather than inventing one.

**Source results are arrays of rows** (domain-query records, data-view rows, even a one-row aggregate such as `[ { "revenue_month": "0.00" } ]`). Bind a field of a row inside `{{#<key>}}…{{/<key>}}`, e.g. `{{#revenue}}{{revenue_month}}{{/revenue}}`, or index a single-row result with `{{revenue.0.revenue_month}}`; `{{<key>}}` alone, or `{{.}}` on object rows, renders `[object Object]`, and `{{revenue.revenue_month}}` renders empty. When unsure of the field names, read one row first: `config-item_data-view` `{ "operation": "execute", "args": { "slug": "<view>", "parameters": { "p_x": "…" } } }` (a read-only SELECT), or `preview` the draft.

**Parameters** (`parameters[]`): `name` (required, unique), `type` (required: `string`, `number`, `integer`, `date`, `boolean`, `uuid`, `array`, `json`; avoid `json`, the dry run rejects it), `required` (default false), `default` (applied when absent or null), `label`, `description`, `enum` (strings only), `arrayItemType` (`number`, `integer`, `boolean`, `uuid`, else string), `minLength` / `maxLength` / `pattern` (strings without `enum`), `min` / `max` (numbers). An invalid `pattern` makes publish, execute and previews fail with `500` `Internal server error`.
- Default macros: `{{today}}`, `{{now}}`, `{{startOfMonth}}`, `{{endOfMonth}}`, `{{startOfYear}}`, `{{endOfYear}}`, `{{userId}}`, `{{tenantId}}`.
- ⚠️ **Do not use a macro as the default of a `date` parameter.** Observed on the platform: publish rejects it with `400` `Publish validation failed`, `INVALID_DEFAULT` `Default value for "<name>": Invalid date format`, although the macros are documented as replaced first. Give a literal `YYYY-MM-DD` default, or no default (then the run must send the value). Say this when the user asks for "this month" style defaults, and offer the two choices.
- **If any parameter has a non-null `default`, publish checks every parameter's default**: a required parameter without a default then fails with `INVALID_DEFAULT` (`Default value for "<name>": <issue>`).
- Run-time values: `date` any parseable date (`YYYY-MM-DD`, ISO 8601); `uuid` RFC 9562 form; numeric strings convert for `number` / `integer`; `true` / `false` / `1` / `0` convert for `boolean`; `array` items must match `arrayItemType`.

**Data sources** (`dataSources[]`, run in array order): `key` (required, unique; not `parameters` or `_meta`), `type` (required: `script`, `domain-query`, `data-view`), `slug` (optional at save, **required at publish**: the published script, domain or data view), `timeout` (seconds, script only, default 60), `dataOutputResolution` (dot path such as `result.rows`), `parameterMapping` (name → `"{{parameters.x}}"`, `"{{<earlier key>.path}}"` or a literal; for `data-view` sources keys must match `^[a-z][a-z0-9_]*$`), `queryParams` (domain-query only: `system` (core), `filters`, `selectCols`, `sortCol` (id), `sortDir`, `limit` (25), `offset`, `expands`, `maxExpandItems`, `maxDepth`, `countMode`, `readFrom`, `includeDeletedRecords`, `hardCap`, `forceMeta`, `requireOrder`), `domain` (domain-query fallback; publish still needs `slug`).
- For `domain-query`, resolved `parameterMapping` values **override** `queryParams`, which override the defaults: `queryParams: { "limit": 10 }` with `parameterMapping: { "limit": "{{parameters.limit}}" }` uses the parameter. Map a parameter onto a query param to make it user-controlled.
- Rows come back with every column, system ones included (`version`, `created_at`, …), whatever `selectCols` says: choose what to show through the section's `columns` or the template, not through `selectCols` alone.
- **Multi-tenant domains need a tenant.** A domain whose published info says `multiTenant: true` can only be read with a tenant, which comes from the MCP connection (`x-tenant-id`), never from the report. Without one, `execute` fails (`execution_status`: `error.code` `EXE.SOURCE_FAILED`, `error.message` `TENANT_REQUIRED`, `error.sourceKey` the source key) and previews silently show that source as empty.
- **Tenant-scoped data views** take the tenant as an argument instead (a `parameter_signature` such as `p_tenant_id uuid`). Map it from a report parameter of type `uuid`; with no tenant value they return no rows. A `required` tenant parameter without a default fails publish as soon as any other parameter has a default (Parameters): then either drop the other defaults or give the tenant parameter a literal UUID default.

**Templates** bind with `{{parameters.x}}`, `{{_meta.reportSlug}}`, `{{<sourceKey>…}}`; any other root gives the publish warning `UNKNOWN_MUSTACHE_ROOT`.

## Shared mechanics

- **Mixed naming is real; copy it.** Reads (`filter`, `get`, `get_by_slug`, `list`) return camelCase (`itemType`, `cfgData`, `fullPath`, `parentItemId`); saves take and return snake_case (`item_type`, `cfg_data`, `full_path`, `parent_item_id`). Inside `cfg_data` keys are camelCase (`reportType`, `dataSources`, `htmlTemplate`). Tool args mirror the API: `executionId`, `dryRun`, `pageSize`, `parameterValues`.
- **`page` means two things:** `filter` is 1-based (with `limit`), `list` is zero-based (with `pageSize`).
- **`parameters` means three things:** `{ id? }` on create / update / soft_delete, values by name on `execute` / `preview`, an array of definitions on `preview_html_report` (whose values go in `parameterValues`).
- **list filters:** columns `id`, `itemType`, `isDeleted`, `version`, `enabled`, `parentItemId`, `name`, `description`, `slug`, `fullPath`, `depth`, `cfgData`, `createdAt`, `createdBy`, `createdByIdentity`, `modifiedAt`, `modifiedBy`, `modifiedByIdentity`, `deletedAt`. Operators `contains`, `doesNotContain`, `startsWith`, `endsWith` (string value, case-insensitive), `equals` / `is` / `=`, `doesNotEqual` / `not` / `!=`, `>`, `>=`, `<`, `<=`, `after`, `onOrAfter`, `before`, `onOrBefore`, `isEmpty`, `isNotEmpty`, `isAnyOf` (non-empty array). `logicOperator` / `quickFilterLogicOperator`: `and` \| `or`; `quickFilterValues` searches `name`, `slug`, `description`, `fullPath`. A malformed JSON-string `sortModel` / `filterModel` is **silently ignored**: prefer the structured form, which the tool encodes.
- **Some not-found messages carry an extra ` not found` suffix** (`Report has not been published not found`, `"<slug>" is not a report not found`); match them exactly.

## Workflows

**Find a report:** `list` with `search` (or `get_by_slug` when the slug is known) → show slug, name, `enabled`, `version`, `cfgData.reportType`, `cfgData.publishStatus`.

**Is it live?** `cfgData.publishStatus` is only a hint: a successful publish sets it to `published`, but an `update` that resends the `cfgData` it read carries `published` forward even though the draft changed, and an absent value means it was never published (or an update dropped the key). Answer like this:
- interactive: call `interactive`. `200` → live (that is the published snapshot); `404` `Report has not been published not found` → not live.
- interactive and `200`: the snapshot is in `data.compiledReport.report`; compare it with the draft's `cfgData` (ignoring `publishStatus`) and say whether the draft has unpublished changes.
- html / dataset: there is no read-only check. `publishStatus` absent or `draft` → not published. `published` → "published at least once; the live version may be older than the current draft". If you published in this conversation and `modifiedAt` is not later, say the draft is what is live. Offer to publish when in doubt.

**Create a report**
1. Ask for slug, name, variant, output format, parameters and data sources (and their published slugs). Resolve every unknown first.
   - **Check each source before the gate** (reads, no confirmation): domains with `config-item_domain` `list_published` (`search`: the slug) — it must be listed, and note `multiTenant`; data views with `config-item_data-view` `list_published` (`search`), whose `parameter_signature` gives the `parameterMapping` keys; scripts with `config-item_script` `get_by_slug`. Not published → say so and stop. `multiTenant: true` → warn it needs a tenant on the connection (Data sources) and offer a single-tenant source instead. When no single-tenant source has the data, do not swap in different data silently: lay out the options (build on the multi-tenant source anyway, which works once the connection carries a tenant; use a tenant-scoped data view; or create a suitable data view first with manage-data-view) and let the user choose.
   - `get_by_slug` returning `404` only shows no **report** has the slug; slugs are unique across all config item types, so `create` may still fail with `500` `Slug "<slug>" already exists with item_type "<existing>"` → ask for another slug.
   - "This month" style date defaults → offer a literal `YYYY-MM-DD` default or no default (Parameters).
2. Build `cfg_data` with `schemaVersion`, `reportType`, `outputFormat`; for interactive add `layout` with unique `sectionId`s, using the editor section shapes (Sections) and binding row fields inside `{{#key}}…{{/key}}`.
3. ⚠️ Show the full payload; on yes, `create`. Report `data.id`, `slug`, `version`.
4. STOP. Offer: preview it, or publish it (*Publish a report*).

**Change a report**
1. `get` (or `get_by_slug`) → confirm the id exists; take `cfgData`.
2. Apply only the requested change; keep everything else.
3. ⚠️ Show the full new `cfg_data` and the current slug; on yes, `update`. Report the new `version`.
4. STOP. Say the live snapshot is unchanged; offer to publish.

**Publish a report**
1. `get_by_slug` → show what will go live.
2. Interactive: `publish` with `dryRun: "true"` → show `validationSummary` (or the error count). Fix errors via *Change a report* first. html / dataset: skip (it always fails).
3. ⚠️ Separate yes → `publish`. On `400`, show `details` and offer fixes.
4. Report `data.version` and any warnings. STOP; offer a run.

**Run a report**
1. `get_by_slug` → read `cfgData.parameters` and the output format; ask for required values without defaults.
2. ⚠️ Show the execute payload; on yes, `execute` (async for `pdf` / `xlsx`; `wait: "true"` is fine for short interactive / `html` runs).
3. Async (`202`): poll `execution_status` until it ends; report `status`, `downloadUrl`, warnings, or `error`. Sync (`200`): the result is already final; report it directly (`sources[]` statuses, `resolvedSections` / `htmlContent` / `downloadUrl`) without polling. Poll after a sync run only to read the cause of a `500` (by `jobId`).

**Disable a report:** `get` → ⚠️ explain it stays listed, publishable and runnable → on yes, `soft_delete` → report `enabled: false`.

### Images (assets) — html reports

An html report embeds images (a company logo, a signature) by declaring them in `cfg_data.assets` and referencing them from the template. Documented from observed platform behaviour; html reports only (the tool rejects `assets` on other variants).

- **Element:** `{ "key": "<name>", "fileId": "<id>", "alt": "<text>" }`. `key` and `fileId` are required and non-empty, `alt` is optional, no other keys. At most 20 per report; keep keys unique.
- **Reference** it in `htmlTemplate.content` with `<img src="{{asset "<key>"}}" alt="…" />` (or `{{assetImg "<key>"}}`). The `key` must match **exactly**: `{{asset "jfb-logo"}}` with an asset keyed `image` renders a broken image. References inside `htmlTemplate.css` are not compiled and never load: put them in the HTML.
- **File rules** (enforced by the platform, not the tool): PNG, JPEG, GIF, WebP or SVG in platform file storage, at most 2 MB each and 8 MB per report.
- **Finding the `fileId`** (reads, no confirmation), through the `operation_files` tool:
  - by name: `{ "operation": "folder_contents", "args": { "folderId": "root", "searchKeyword": "<name>", "isGlobalSearch": "true", "pageSize": 10 } }` → each row's `id`, `logicalName`, `mimeType`, `size`, `folderPath`; let the user pick when several match;
  - by id (to check one the user pasted, e.g. from the Files page's "Copy file ID"): `{ "operation": "get_item", "args": { "id": "<fileId>" } }` → check `mimeType` is an allowed image type and `size` ≤ 2,097,152 bytes before using it.
  - The user has the image only on their machine → it must be uploaded to platform storage first (Files page, or `operation_files` upload, which is its own confirmed write); then use the new file's id.
- **Reuse before you upload:** when another report already embeds the same image, `get_by_slug` it and copy its `assets` element (same `key` and `fileId`).

**Add an image to an html report**
1. `get_by_slug` → take `cfgData`; note existing `assets` and every `{{asset "…"}}` / `{{assetImg "…"}}` key the template already uses.
2. Resolve the file: find or check the `fileId` as above; confirm type and size. Ask for the `key` (suggest the one the template already references, or a short name like `company-logo`) and `alt`.
3. ⚠️ Show the full new `cfg_data` (existing `assets` kept, the new element added, the `<img src="{{asset "<key>"}}" …>` reference placed where the user wants it); on yes, `update` (*Change a report*).
4. STOP; offer to publish (html: no dry run), then a run: the image only appears in a run or the Portal after publish.

**Broken image / logo does not show:** `get_by_slug` and compare every key the template references with `cfgData.assets[].key`. A referenced key with no element (or no `assets` at all) is the usual cause: fix it with *Add an image*. Otherwise `get_item` the `fileId`: missing file, wrong `mimeType` or over 2 MB.

## User phrasing → call

| User says | Call |
|---|---|
| which reports do we have / find the sales report | `list` (`search`) |
| show report rpt-x / what's in it | `get_by_slug` |
| all disabled reports | `filter` (`itemType: "report"`, `enabled: false`) |
| create a report that … | ⚠️ `create` |
| add a parameter / change the layout / switch to PDF | `get` → ⚠️ `update` |
| delete / remove / turn off the report | ⚠️ `soft_delete` (explain it only disables) |
| validate / check it before publishing | `publish` + `dryRun: "true"` |
| publish / make it live / go live | ⚠️ `publish` |
| run it / generate the PDF / export to Excel | ⚠️ `execute` (async for pdf / xlsx) |
| is it done / where is my file | `execution_status` |
| is it live / is it published | *Is it live?* (`interactive` for interactive reports) |
| preview the draft | `preview` |
| what does the live version show | `interactive` |
| try this HTML template with sample values | `preview_html_report` |
| try this layout and data sources | `preview_interactive` |
| add our logo / put this image in the report | *Add an image to an html report* (`operation_files` reads → ⚠️ `update`) |
| the logo / image is broken | *Broken image* check |

## Pitfalls

- **`html` and `dataset` reports need `outputFormat` (or `defaultOutputFormat`)** or every execute fails with `Unsupported render combination`; the default `interactive` only pairs with `interactive`. Valid pairs: interactive + `interactive` / `pdf`, html + `html` / `pdf`, dataset + `csv` / `xlsx`.
- **Interactive + `pdf` renders the current draft**, not the published snapshot, with empty parameters: sent `parameters` and `filters` do not affect that PDF. Publish before running so draft and snapshot match, and tell the user.
- **Dry run ≠ publish.** It fails every `html` / `dataset` report with `500`, returns only an error count, and rejects parameter `type` `json`. Use a real publish's `400` details for specifics.
- **Platform save rejections are `500`s** with a meaningful message (duplicate slug, slug pattern, slug or type change, empty `name` / `full_path`, `enabled: null`). Handle them by message.
- **Disabling changes nothing for runs**: the published snapshot keeps running.
- **Macro defaults on execute are cached** per snapshot version and UTC day; send `{{now}}` / `{{userId}}` / `{{tenantId}}`-style parameters explicitly when they must be current.
- **`interactive` and execute fail on any source error; previews substitute `null`.** A preview that looks fine can still fail live: check that every source `slug` is published.
- **Sync execute hides causes** behind `500` `Internal server error`: poll `execution_status` with `jobId` for `error.code`.
- **Unrecognized key** errors usually mean a key from another variant (e.g. `layout` on an `html` report).
- **Macro defaults on `date` parameters fail publish** (`INVALID_DEFAULT` `Invalid date format`): use literal dates or no default.
- **`TENANT_REQUIRED`** comes from a multi-tenant domain source read without a tenant on the connection; neither the report nor the tool can supply one. Check `multiTenant` before building on a domain.
- **`[object Object]` in output** means a whole source (an array) or a whole row was printed: bind row fields inside `{{#key}}…{{/key}}`.
- **Saved, published and running is not the same as editor-ready.** A section with a string `dataBinding` runs fine but breaks the Portal editor's data-source picker: use the editor shapes (Sections).
- **`{{_meta.…}}` shows literally in the editor preview** because that path sets no `reportSlug`; it renders on runs.
- **A broken logo is almost always a missing or mismatched `assets` key**: the template says `{{asset "jfb-logo"}}` but `cfg_data.assets` has no element with that `key`. Copying a report copies its `assets`; a report without them breaks the same way.
- **`assets` is html only, and `preview_html_report` takes no `assets`**: check an image by publishing and running, or in the Portal editor.
- **Tool stricter than the API in places:** unknown keys inside preview `dataSources` and `preview_html_report` `parameters` are rejected by the tool (the API would drop them); `update` rejects a non-UUID `id` before sending; `output` accepts only `"interactive"` / `"html"`.
