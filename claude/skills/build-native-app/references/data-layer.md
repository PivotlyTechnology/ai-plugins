# Data layer: hooks, reads, writes, options and reports

How page code reads and writes Pivotly data through the scaffold's `src/pivotly/`. The rules are F20 (K-09)
unless another id or § is named. Call shapes, claims and the async starts are in `endpoints.md`, "Endpoint and
helper index" and "Async starts"; headers, envelopes and errors in `runtime-contract.md`, "Request rules".

## Hooks, query keys and stale times

Pages fetch through these hooks, or through inline `useQuery` / `useMutation` over the `api/` helpers; never a
global store that loads whole domains (F20, K-09).

| Hook (file) | Query key | Stale time |
|---|---|---|
| `useDomainList(domain, params, opts)` (`hooks.js`) | `['records', domain, system, page, pageSize, filters ?? null, rest]` | 30 s |
| `useView(slug, parameters, options, opts)` (`hooks.js`) | `['view', slug, parameters]` | 30 s; 60 s with `options.aggregation: true` |
| `usePicklist(slug, picklistSpec, opts)` (`hooks.js`) | `picklistKey` (`options.js`): `['pklOptions', slug]`; `'resolve'` added for a `dynamic` or `searchable` flag; `['pklOptions', slug, parameters, search]` once parameters or a search are set (empty parameters count as none) | 5 min |
| `useFkLabels(fkField, ids, opts)` (`hooks.js`) | `['fkLabels', target domain, system, valueField, labelField, ids]` (`system` `core`, `valueField` `id` by default; the ids sorted and joined) | 2 min |
| `useRecordWrite(domain, { system, onSuccess })` (`hooks.js`) | a mutation; invalidates `['records', domain, system]` | — |
| `useLazyOptions(source, search)` (`lazyOptions.js`, re-exported from `hooks.js`) | `['lazyOptions', …source, search]` | 1 min |
| `useOptionLabels(source, values)` (same) | `['optionLabels', …source, values]` | 5 min |
| `useShellDomainList` / `useShellView` (`shellData.js`, layout only) | as `useDomainList` / `useView`, plus `allowed` | as those |
| `usePivotly()` (`PivotlyProvider.jsx`) | no query: the shell state (bridge status, the resolved app, claims, data access, actions, `retry`) | — |
| `useMe()` (`src/pivotly/useMe.js`) | no query: `{ loading, me, notInIam, error }`, the signed-in user, used by the default layout for the user's name and otherwise only when the design shows or uses that user (P8) | — |

What is shared, and what is not (F20, F36, D-30; `hooks.js`):

- Static picklist options share their cache entries with the stock table (`RecordCrud`) and form (`RecordForm`): the same key (`picklistKey`) and 5 min.
- A dynamic picklist's options are keyed by `useLazyOptions`, its labels by the label lookup (F36); the stock table keeps those labels under its own key (see "Lazy option lists" below).
- FK labels share their entry with the stock table: the same key parts, 2 min.
- A record list does not: `RecordCrud` keys its own with its applied search text, `['records', domain, system, page, pageSize, applied]`, with a 15 s stale time; `useDomainList` uses 30 s. Every write refreshes both through the same `['records', domain, system]` invalidation.
- The stock form keys a preloaded list that is not a picklist `['fieldOptions', name]` (5 min, `RecordForm.jsx`).

The query client (`src/main.jsx`) defaults to a 30 s stale time, keeps unused entries 5 min, does not refetch
on window focus, never retries a 4xx and retries a 5xx or a network error once (K-09).

## What a write refreshes

- `useRecordWrite` invalidates only its own query family, `['records', domain, system]`, never a blanket refetch. Views and FK labels stay stale with their cached data: when the page shows them, invalidate their keys in `onSuccess` (F20).
- A failed write through `useRecordWrite` rejects with a `PivotlyError` (status, code and body kept), so `onError` and the mutation's error state see it, and lists refresh only after a write that succeeded. `coreDataWrite` itself answers `{ ok: false, … }` instead of throwing, so code that calls it directly checks `ok` (F20).
- A write answered with `meta.skipped` wrote nothing (§10.3: for example no sent attribute matches the domain, the values equal the stored ones, or the record is already deleted). It is reported as not saved, with the platform's message: `coreDataWrite` answers `ok: false`, `skipped: true`, code `SKIPPED` and the error "Nothing was saved: <message>" ("Nothing was saved." when there is none); `useRecordWrite` then rejects, and `RecordCrud` keeps its form open or reports the delete as not done (D-94).
- A queued write (202 with `meta.tx_id`) refreshes the lists before it has run: follow it with `followTransaction` (claim `transaction.view`) and invalidate again when it completes (§10.3, §10.5). A `staged` transaction is never run by this API: following stops there and returns it as is (§10.5).

## Search text in `like`

A search is sent as a `like` filter, and `like` reads `*`, `?`, `%` and `_` as wildcards, also when the user
types them: a typed `%` matches any text and `_` any one character (§5.4). The stock table searches its
`searchField` with `{ like: '*<text>*' }` (F20).

## Start calls stay outside queries

`runWorkflow`, `runScript`, `invokePrompt`, `runProcessAction`, `runReport`, `startReport` and writes run from
an event handler or a `useMutation`, never inside `useQuery`: queries are retried and refetched, and no start
has an idempotency key, so a repeat is a second run (§10 intro table, F20).

## On-demand loading and the shell rule

- Each page loads its own data on demand, when it is shown; the shell (`App.jsx`, `src/shell/`) reads no page data (F20, K-09).
- What the layout shows comes only from declared shell reads, through `useShellDomainList` / `useShellView`, as `frontend.md`, "The layout (`src/shell/Shell.jsx`)", says (F29, D-54).
- `verify` fails a file in the shell or router parent that makes domain, view or picklist reads, a `createContext` store that reads domains, and `all: true` passed to `coreDataRead`; it warns on a file above the pages that fans out three or more reads and joins their loading state (F20, K-09). Their opt-outs: see "Exception pragmas" below.

## Paging and bounded reads

Paging, counts and filters follow §5; the default page sizes are F20's:

| Reader | Default page (F20) |
|---|---|
| `useDomainList`, `coreDataRead` | 100 rows (the scaffold's value; the API's own default is 25, §5.1) |
| the stock table `RecordCrud` | 25, with 10, 25, 50 or 100 to choose |
| `GenericPage`'s read-only table (no record actions) | the first 25 rows, unpaged |

- No read is unbounded: Core Data read has no `all` option (unknown parameters are dropped) and its `limit` has no maximum (§10.4, §5.1), so never an `all` and never a very large `limit`. `verify` catches only `all: true` passed to `coreDataRead` (F20).
- `total` may be null: with `count_mode: none`, or with `estimate` when no estimate could be made; the default `auto` may give an estimate (§5.2). Page on `hasMore`, and show a count only when `total` is a number (F20).
- The stock table numbers its pages only for an exact count (`meta.count_mode` `exact`); otherwise it shows Previous / Next on `hasMore` and an estimate as "about N" (F20).
- Data views and picklist values come in one answer, unpaged (§5.5). Aggregations come from a data view (F20).

## A page's actions

A page resolve returns each action twice: as authored in `page.actions` (with `action_type`) and as evaluated
in `actions` (`{ enabled, action_key }`) (`app-page.md` §10.1). Read them through `pageActions(resolved)` from
`api/resolve.js`, which joins the two by `action_key`, so `action_type` and `enabled` travel together; an
authored action with no evaluated twin is disabled (F20).

## Server-side search

Search runs on the server (`like`, see "Search text in `like`" above); only small static sets are filtered in
the browser. A select over a domain or a data view searches and pages on the server too (see "Lazy option
lists" below) (F20, F36).

## Picklists: static and dynamic

| Kind | Marked by | Loads through | Claim |
|---|---|---|---|
| static | nothing | `usePicklist`, whole: the published values (`/values`), then resolve when that read fails or is empty | `picklist.view` for the values (§10.22); `picklist.resolve` for resolve (`picklist.md` §3) |
| dynamic | the `dynamic` flag (`"dynamic": true`) with the `source` it carries from Phase 0: `{ "type" }`, and for `domain_query` also `domain`, `value_attribute` and `label_attribute` | resolve only, paged (see "Lazy option lists" below) | `picklist.resolve` (`picklist.md` §3) |

- A dynamic picklist loads through resolve only, never through `/values`, which can keep values left from an earlier static publication (§10.22, F20). In page code it goes through `LazySelect`, `useLazyOptions` and `useOptionLabels`, never `usePicklist` with a search (F36).
- **Load errors:** a load that fails (401, 403, …; for a static picklist, a `/values` read that fails or is empty is then resolved, and resolve's failure counts) puts `usePicklist` in its error state instead of an empty list. `usePicklist` has no fallback; an answered but empty picklist gives no options. The helpers log every failure (F20).
- **The stock form and table's silent fallback:** only `RecordForm` and `RecordCrud` use a field's `optionsSource`. A picklist field with no options, or whose load failed, falls back to it and shows no error; an `optionsSource` that fails leaves the select empty but usable. The fallback is kept in its own cache entry (`picklistOptionsKey`, D-30), so its options never reach `usePicklist`, which shows its error state (F20).
- The form's lazy fields never use `optionsSource`: an empty answer shows "No matches", a failed one "The options could not be loaded" (F20, F36). The table's labels do fall back.
- **A field without an `optionsSource`** is keyed as `usePicklist` keys the same load (`picklistKey`): the table and the form's preloaded select share the entry only with a `usePicklist` call that loads the same way (the same parameters, search and `dynamic` flag); a plain static picklist is one fetch for all three (F20, D-30). Without an `optionsSource` there is no error either: the form's select stays empty and the table shows the raw values. A page that must show a failed load uses `usePicklist` (F20).

## FK labels and the fk field shape

- An fk field is `{ "fk": { "targetDomain", "valueField", "labelField", "system" } }`; `target_domain` and `domain` are read too (`fkTargetDomain`, F20). `valueField` defaults to `id`, `system` to `core` (`options.js`).
- Labels come from one filtered read of the target domain for the ids on screen, not one read per row. There is one cache entry per target domain, system, value field, label field and set of ids, shared with the stock table (`useFkLabels`, F20).
- A failed label read shows the raw ids (`options.js`). In a select, an fk field loads lazily (see "Lazy option lists" below, F36).

## Tenant on multi-tenant domains

Core Data read and write ignore `X-Tenant-Id` (§10.3, §10.4).

- A domain whose schema has `multi_tenant: true`, or whose FK targets one, is listed in `surface.json` `multi_tenant_domains` (F20).
- The helpers add `tenant_id` (`DATA_TENANT_ID` from `src/pivotly/config.js`) to every Core Data call on those domains only (F20, P3, D-24); on other domains a tenant would change which roles count and which reference-key generator an insert default uses (`core-data.md` §3.3, §6.7). Page code never passes it: `verify` fails page or layout code that sets `X-Tenant-Id`, uses `tenantHeaders()` or passes `tenant_id` (P3; the check is in `scripts/verify.mjs`).
- A listed domain with no tenant baked fails the build and `verify` (P15); gap analysis raises it first (F7, D-24).
- Resolve's `data_access` counts no tenant role, so a domain in `multi_tenant_domains` is read without gating on it, in `GenericPage` and in the shell reads: the read decides (rows, none, or a refusal shown as an error) (F20, F29, F40).
- Which other calls carry the baked tenant (as `X-Tenant-Id`) and the permission checks for them: `baked-values.md`, "The tenant" (P3).

## Data views

- A view returns every row its query selects, unpaged (`executeView` → `{ rows, total }`); keep a view behind a list small or parameterized (§10.21).
- Its rows are not filtered by the caller's identity, `X-App-Slug` or `X-Tenant-Id`: it returns them for all tenants, unless the view filters on a parameter. A badge or aggregation shows what the view selects, not what this user may see (§10.21, F20).
- A parameter narrows the rows but is not access control: `data_view.run` covers every published view with any parameters (§10.21, F20).

## Record id and Select safety

- Read rows carry the record id as `id` (a meta column, returned while `force_meta` is on, the default) and have no `core_record_id` (§6.4, §10.4).
- Write responses carry both, with the same value; updates and deletes send it as `parameters.core_record_id` (§10.3, F20).
- Select options never carry an undefined value (F20; `options.js` drops them).

## Attachments

- `listAttachments(domain, coreRecordId, { page, pageSize })` pages with a 0-based `page` and a `pageSize` of 1–100 (default 10); the total is `data.rowCount`, returned as `total` (§5.5, §10.8).
- A delete with `core_record_id` detaches the record's attachments (and deletes files no longer attached anywhere) before the write runs, and this is not undone when the write fails, is refused or is queued (§10.3; §14, "Partial effects"). A delete confirmation on a record with attachments says so, as `RecordCrud`'s does: "its attachments are detached for good" (F20).

## Typed inputs and display formatting

- Form inputs and table cells follow the attribute type, named as in `domain.md` §7.5 (`timestamp with time zone`, `time with time zone`, `serial`, …) and mapped in `RecordForm.jsx` (through `TypedInput`) and `format.js` (F20, F41).
- Any other type (`interval`, `uuid`, network, geometric and range types) gets a text input whose value the write casts; a value that does not cast fails with 400 (§10.3). It is displayed as returned (F20).
- How each kind is entered and shown: see "The field spec's `input` and `format`" below.

## GenericPage's field specs and disabled actions

- A page with no entry in `src/pages/index.js` renders with `GenericPage`. It takes each page's typed fields and search field (else its first text field) from `src/pivotly/pageFields.json`, in live and preview mode alike; a page that file does not list shows its source's `read_attributes` as text fields (F20, D-49).
- With a readable domain source and `record_*` actions it shows `RecordCrud`; otherwise a read-only table with every action disabled, each titled as F20 says:
  - an action that is not a record action: "Non-record action — needs its run endpoint";
  - a record action on a page with no readable domain source: "Record action — needs a readable domain source on this page".
- Its `pageFields.json` entry may name `"detailPage"` and `"formPage"` (F31).

## Core Data required parameters

| Call | Required in `parameters` |
|---|---|
| read (`coreDataRead`, §10.4) | `domain`; `system` (`core` unless the domain uses another; it must not be empty unless the domain's access model is `all_systems`, 400; the helpers send `core` when it is omitted); `tenant_id` on a multi-tenant domain (`TENANT_REQUIRED` without it), added by the helpers (F20) |
| write (`coreDataWrite`, §10.3) | `domain`, `system`, `operation`, `latency` (the helper sends `core` and `synchronous` when they are omitted); for an update or delete, the target, which page code sends as `core_record_id` (F20); `tenant_id` on a multi-tenant domain, added by the helpers |

The helpers also send `app_slug` in `parameters`, since both endpoints ignore `X-App-Slug` (P2).

## Persistent dialogs

Modals that hold input do not close on an outside click (`closeOnClickOutside={false}`, as `RecordCrud`'s
form does, F20); a delete runs only after the in-app `ConfirmDialog` (P9).

## Lazy option lists

A select whose options come from a domain or a data view loads lazily (F36, D-63; `src/pivotly/lazyOptions.js`,
`src/components/LazySelect.jsx`).

**What pages lazily, and what loads whole**

- Lazy: a dynamic picklist, an fk field, and an `optionsSource` of kind `domain`; in the stock form (`RecordForm`, as a multi-select with `multiple`) and in page code through `LazySelect` or `useLazyOptions(source, search)` (re-exported from `hooks.js`), the source taken from `lazySource(field)`.
- A picklist loads lazily when its field spec marks it `"dynamic": true` or `"searchable": true`, gives it `parameters`, or names a `source` whose `type` is not `static` (`lazySource`, D-63). A dynamic picklist is always marked `"dynamic": true`, with its `source` from Phase 0: `{ "type" }`, and for `domain_query` also `domain`, `value_attribute` and `label_attribute`.
- Whole: static picklists, static `options` and a data-view `optionsSource` (`usePicklist`, `loadOptions`).

**The page size and the search**

- Nothing loads until the select opens; then 50 options at a time (`OPTION_PAGE`), the next page when the list scrolls near its end, until a page comes back short.
- Typing searches on the server, debounced, and restarts the paging. The search is "contains": it matches anywhere in the label.
- The debounce (250 ms in `LazySelect`) and the helpers' page size (100 rows; the API's own default is 25, §5.1) are the scaffold's values, not policy.

**Browsing with `*` or without a search**

- Picklist resolve applies `limit` and `offset` only to a search, except for a `data_view` source (`picklist.md` §10.1). So a `data_view` source browses without a search, and any other with the search `*`, which matches every option, an empty one included (F36).
- On a `domain_query` source, though, a record whose label is null does not match, unless the picklist has a `description_attribute` and that record's description is not null: the search compares the label and the description without treating null as empty (A-19). So the browse never offers such a record; F7 keeps those labels from being null (D-79).
- A typed search is sent with a leading `*`, so it matches anywhere.
- An fk or domain source pages through Core Data reads (`limit`, `offset`, `hasMore`), sorted and searched (`like`) on its label field.

**The saved value's label**

- A saved value outside the loaded pages shows its label from one lookup: the target record for an fk or domain source, and for a `domain_query` picklist the record its `source` names. That is a read of that domain, so its read grant is raised as a `decision`.
- A `data_view` picklist's value shows as stored, which the Technical Design's §4 names. Opening the select then browses: the value shown in its box is never taken as a search.
- The stock table's labels for a dynamic picklist come from the same lookup, for the values on the page. In page code a value shown outside a select (a detail page, a custom table) uses `useOptionLabels(source, values)` (re-exported from `hooks.js`, key `['optionLabels', …source, values]`, 5 min).
- The stock table caches its labels under its own key, `['optionLabels', slug, values]` (2 min), so the two never share an entry. `useLazyOptions` keys `['lazyOptions', …source, search]` (1 min).

**The preview**

`resolvePicklist` searches and pages the sample options as resolve does, a browse without a search paged too,
and `coreDataRead` filters and sorts the sample rows (F36, F13).

**What `verify` fails and warns on (F15)**

- Fails: page or layout code that calls `resolvePicklist` directly.
- Warns: `usePicklist` with `dynamic: true`; a `pageFields.json` picklist whose `source` is `domain_query` or `data_view` without `"dynamic": true`, or that is dynamic without a `source`. That warning is about the missing marker: such a field still loads lazily by its `source`.

## A page's params and navigate

- Every page gets `pageSlug`, `params`, `navigate(page_slug, params)` and `back()` from `App.jsx` (F31). Params are plain values, in memory only, so a reload starts at the first menu page.
- A detail page (`show_in_menu: false`) reads its params in its own component (`GenericPage` does not read params); opened without the params it needs, it shows `ChooseRecordFirst` (F31).
- `RecordCrud` and `DataTable` open a detail page through `detailPage`, and `RecordCrud`'s `formPage` replaces its form dialog (F31).
- The rest is in `frontend.md`, "Detail pages and navigation".

## Reports

A page may preview a published report as HTML and download it as a PDF, at run time, as the signed-in user
(F30, D-56).

**The `html` pair**

- Each printable view is a pair of published `html` reports from the same template (§7.7): one with output `html` for the preview (§10.17 returns its `htmlContent` inline and stores nothing), one with output `pdf` for the download (each run stores a new file in a platform folder, "Report Outputs", and returns its `downloadUrl`).
- No other report type or output is offered: an `interactive` report's `pdf` output is rendered from the report's saved definition, which can differ from the published snapshot (§10.17, §14, "Reports"), and the other report routes are not called (§13 rows 29–37, P7).
- Pages use `src/components/ReportView.jsx` (`previewSlug`, `pdfSlug`, `parameters`, `fileName`) or the helpers in `src/pivotly/api/reports.js`: `runReport`; `startReport` and `followReportRun` for a run too long to wait for (§10.18); `downloadReportFile`; `reportProblem`. Each button is one run, a start (F20).

**The sandboxed preview frame and the PDF download**

- The preview's HTML is shown only in an `<iframe sandbox="" srcDoc>` (no scripts, no access to the app), never put into the app's own page (F30).
- The PDF is fetched from the file id in `downloadUrl` on the baked API base (§10.6), never from the URL's own host, and saved as `<fileName>-<YYYY-MM-DD>.pdf`, since the file name header is not readable cross-origin (§3.8).

**`report.run`, `folder.download` and the "Report Outputs" grant**

- `report.run` is needed for every run (§7.1, §3.3). A report with a `data-view` source also needs `data_view.run` (D-80), which the tenant role holds too when the run carries a tenant, as `baked-values.md`, "The tenant", says (P3, A-30).
- A report is no page data source (`app_page` `data[]` takes `domain`, `view` or `file_set`) and no action type, so the page resolve says nothing about it: a design that hides the buttons checks `checkMyPermission('report.run')` (§10.16; with `{ withTenant: true }` when a tenant is baked, since every report call then carries it, P3), and every call still handles the 403 (F30).
- A PDF also needs `folder.download` and a `read` grant on "Report Outputs" (§10.6, §7.2, §3.3), which this skill never grants: an administrator must (only a holder of `*.*` passes folder checks without it, §3.3). Without the grant the user receives 403 `You do not have access to this folder` on the file of their own run (F30).
- A `read` grant on that folder lets a user download any report file in it whose id they hold (§10.6), and any holder of `report.run` can read any run of the report by id (§10.18, §14, "Scope of reads"). Raise both as one `decision` per report at the design gate, naming both risks; the grants are an administrator's (F2, F18).

**Explicit parameters and the first-caller defaults**

Parameters are sent explicitly: a default written `{{userId}}`, `{{tenantId}}` or `{{now}}` takes the first
caller's value, per report version, server process and UTC day (§10.17), so the page sends those values
itself (F30).

**Sources and their identities**

- A data-view source runs without the user's identity or tenant (§10.21; §14, "Scope of reads").
- A record source runs with the user's data access and the run's tenant (`X-App-Slug` is not used by the run itself), so which app-scope data access counts there is not stated; each is raised at the design gate (F40).
- A script source runs as the user.
- Any failing source fails the run (§10.17).

**Declaring and sampling each report**

- Each report a page runs is declared in that page's `surface.json` reads as `{ "kind": "report", "slug": … }` and has a sample in `preview.js` (F13, F15). `verify` fails a `srcDoc` frame whose `sandbox` is not empty and a report slug the code runs that no page declares, and warns on a declared report with no sample (F15).
- Both reports, and the scripts, domains and data views their sources run, are found at gap analysis and brought to a published state in Phase 0 through `manage-report` (F7, F14).
- The Technical Design's §4 records each pair, its parameters and where each value comes from, its sources and the grants it needs (F30).

**What the user sees for each failure** (`reportProblem`, `ReportView`; F30)

| Failure | Shown |
|---|---|
| no `report.run` (or no `folder.download` on the download) | ask an administrator |
| no folder grant | the PDF was created but cannot be opened: ask an administrator for `read` on "Report Outputs" |
| 400 `Parameter validation failed` | the parameter errors |
| 404 `Report has not been published` | publish it (a publish-only fix, D-28) |
| a 500 | its message: a source or the rendering service failed (§10.17, §11.1) |
| a wait-mode 500, which carries no execution id | the run is started queued (`startReport`) to read its error |
| an `executionId` of `""` | the run could not be recorded |

## Exception pragmas

A justified exception is written under TD § Exceptions and marked in the source file, with its reason after
the colon (F20):

| Pragma | Opts the file out of |
|---|---|
| `// pivotly-datalayer-exception: <reason>` | the context-store and `all: true` checks |
| `// pivotly-eager-load-exception: <reason>` | the shell-read and aggregator checks |
| `// pivotly-ui-exception: <reason>` | the UI checks |

## The field spec's `input` and `format`

A field's input and display follow its kind, never only the look the design draws (F41, D-74). `fieldKind`
(`format.js`) takes the kind from the field spec (`pageFields.json`, or the spec a page passes):

1. its `input`, for a typed value an attribute stores as text: `date`, `time`, `timestamp`, `integer`, `decimal`, `money`, `percent`; the input then writes the text form (`YYYY-MM-DD`, `HH:mm`, an ISO date-time, a number as a string);
2. else its `format`: `{ "currency": "<ISO code>" }` makes it money, `{ "percent": true }` a percentage; `{ "decimals": <n> }` fixes the decimals;
3. else its data `type` (`domain.md` §7.5): `date`; `timestamp…` (tested before `time…`); `time…`; `integer`, `smallint`, `bigint`, `serial`; `numeric`, `decimal`, `real`, `double precision`; `money`, `boolean`, `text[]`, `jsonb`; any other is text.

```json
{ "name": "fee", "label": "Fee", "type": "text", "input": "money", "format": { "currency": "EUR", "decimals": 2 } }
```

| Kind | Input (`TypedInput`) | Table (`format.js`) |
|---|---|---|
| `date` | date picker, writes `YYYY-MM-DD` | `MMM D, YYYY` |
| `time` | time input, writes `HH:mm` | `h:mm A` |
| `timestamp` | date-time picker, writes an ISO date-time | `MMM D, YYYY, h:mm A` |
| `integer` | number input, whole numbers | a grouped number |
| `decimal` | number input, `decimals` sets the scale | a grouped number, its decimals fixed when `decimals` is given (else up to 6) |
| `money` | number input, with the currency's symbol when `format` names one; 2 decimals unless `decimals` | the currency's symbol only when its `format` names one, else a plain number; 2 decimals unless `decimals` |
| `percent` | number input with `%` | the number with `%` (up to 2 decimals unless `decimals`) |
| `boolean` | checkbox | Yes / No |
| `text[]` | tags | the values joined with commas |
| `jsonb` | JSON | JSON, shortened past 60 characters |
| `text` | text | as returned |

A number is written as a number, or as a string when the attribute stores text (`storedAsText`). An empty value
shows `—`, and a value that does not parse shows as returned (`format.js`, F41). Page code uses `TypedInput`
for every field whose kind is not text, styled to match the design; the rest of that rule is in
`frontend.md`, "Typed fields" (F41).
