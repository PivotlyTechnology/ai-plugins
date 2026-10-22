# Data layer (writing page code)

Each page is a component under `src/pages/`, registered as `frontend.md`, "The page registry" says. Pages fetch
through the hooks below, or an inline `useQuery` / `useMutation` over the `api/` helpers (F20, K-09).

## The hooks, their keys and stale times

| Hook (`src/pivotly/hooks.js`) | Key | Stale time |
|---|---|---|
| `useDomainList(domain, params)` | `['records', domain, system, page, pageSize, filters, rest]` | 30 s |
| `useView(slug, parameters, { aggregation })` | `['view', slug, parameters]` | 30 s; 60 s with `aggregation: true` |
| `usePicklist(slug, spec)` | `picklistKey` (`src/pivotly/options.js`) | 5 min |
| `useFkLabels(fkField, ids)` | `['fkLabels', target domain, system, value field, label field, ids]` | 2 min |
| `useRecordWrite(domain, { system })` | a mutation | — |

Picklist options share their cache entries with the stock table and form, and FK labels with the stock table. A
record list does not: `RecordCrud` keys its own with its search text and a 15 s stale time, `useDomainList` 30 s;
every write refreshes both through the same `['records', domain, system]` invalidation (`hooks.js`, F20). Two more
hooks hold no domain data: `usePivotly()` (`PivotlyProvider.jsx`) gives the shell state (bridge status, the
resolved app, claims, data access, actions, `retry`), and `useMe()` (`src/pivotly/useMe.js`) the signed-in user,
used only when the design shows or uses that user; identity comes from `/me`, never from decoding the token (P8,
§10.14).

## What a write refreshes

`useRecordWrite` invalidates only `['records', domain, system]`, never a blanket refetch, so views and FK labels
keep their cached data: invalidate their keys in `onSuccess` when the page shows them. A failed write rejects with
a `PivotlyError` (status, code and body kept), so `onError` and the mutation's error state see it, and lists
refresh only after a write that succeeded. `coreDataWrite` itself answers `{ ok: false, … }` instead of throwing:
code that calls it directly checks `ok`. A queued write (202 with `meta.tx_id`) refreshes the lists before it has
run: follow it with `followTransaction` (claim `transaction.view`) and invalidate again when it completes (F20,
§10.3, §10.5).

## Start calls outside queries

`runWorkflow`, `runScript`, `invokePrompt`, `runProcessAction` and writes run from an event handler or
`useMutation`, never inside `useQuery`: queries are retried and refetched, and no start has an idempotency key, so
a repeat is a second run (F20, §6.6).

## On-demand loading and the shell rule

Load what a page shows when it shows it: no global store that loads whole domains. The shell reads no domain, view
or picklist data (F20).

## Paging and bounded reads

- `useDomainList` and `coreDataRead` default to 100 rows; the stock table `RecordCrud` starts at 25, with 10, 25,
  50 or 100 to choose; `GenericPage`'s read-only table shows a domain's first 25 rows, unpaged (F20).
- No read is unbounded: core-data read has no `all` option (unknown parameters are dropped) and its `limit` has no
  maximum, so never an `all` and never a very large `limit` (§10.4); `verify` catches only `all: true` passed to
  `coreDataRead` (F20).
- `total` is null with `count_mode: none`, or with `estimate` when no estimate could be made, and the default
  `auto` may give an estimate (§5): page on `hasMore`, and show a count only when `total` is a number. The stock
  table numbers its pages only when `meta.count_mode` is `exact`; otherwise it shows Previous / Next on `hasMore`,
  and an estimate as "about N" (F20).
- Aggregations come from a data view (F20).

## A page's actions

A page resolve returns each action twice: as authored in `page.actions` (with `action_type`) and as evaluated in
`actions` (`{ enabled, action_key }`, `app-page.md` §10.1). Read them through `pageActions(resolved)` from
`api/resolve.js`, which joins them by `action_key` (F20). `GenericPage` does, and shows `RecordCrud` for a domain
source with `record_*` actions; otherwise a read-only table with every action disabled (F20).

## Server-side search

Search is server-side (`like` with `*` / `?` wildcards); only small static sets filter in the browser (F20, §5).

## Picklists: static and dynamic

- Static picklists load their published values (claim `picklist.view`, §10.19); dynamic ones resolve lazily with
  server-side search (claim `picklist.resolve`, `picklist.md` §3). Mark a dynamic picklist `dynamic: true` (or
  pass parameters or a search) so it loads through resolve only: `/values` can keep values left from an earlier
  static publication (§10.19, F20).
- `usePicklist` shares one fetch per slug when it gets no parameters, no search and no `dynamic` (or `searchable`)
  flag (empty parameters count as none); the flag adds `'resolve'` to its key, and parameters or a debounced search
  term take its place (`['pklOptions', slug, parameters, search]`), so a resolve-only load never shares an entry
  with a `/values` load (F20).
- A failed load (401, 403, …; a static picklist whose `/values` read fails or is empty is then resolved, and that
  failure counts) puts `usePicklist` in its error state; it has no fallback. An answered but empty picklist gives
  no options. The helpers log every failure (F20).
- Only the stock form and table (`RecordForm`, `RecordCrud`) use a field's `optionsSource`: a picklist field with
  no options, or whose load failed, silently falls back to it. That fallback is kept in its own cache entry
  (`picklistOptionsKey`, D-30), so its options never reach `usePicklist`. The stock form's dynamic picklist is
  searched on the server and never uses `optionsSource`: a failed or empty resolve shows "No matches". Without an
  `optionsSource`, the form's select stays empty and the table shows raw values; a page that must show a failed
  load uses `usePicklist` (F20).
- A field without an `optionsSource` is keyed as `picklistKey` keys it: the table and the form share the entry only
  with a `usePicklist` call that loads the same way (same parameters, search and `dynamic` flag; a plain static
  picklist is one fetch for all three) (F20, D-30).

## FK labels and the fk field

FK labels have one cache entry per target domain, system, value field, label field and set of ids, shared with the
stock table. An fk field names its target as `fk.targetDomain` (`target_domain` and `domain` are also read), with
`labelField` (F20).

## `tenant_id` on the multi-tenant domains

Core Data read and write ignore `X-Tenant-Id` (§10.3, §10.4). A domain whose schema has `multi_tenant: true`, or
whose FK targets one, is listed in `surface.json` `multi_tenant_domains`, and the helpers add `tenant_id` to every
Core Data call on those domains only; page code never passes it. A listed domain with no tenant baked fails the
build and `verify` (F20, P3, D-24). Which tenant is baked, and when, is in `baked-values.md`.

## Data views

A view's rows are not filtered by the caller's identity, `X-App-Slug` or `X-Tenant-Id`: it returns every row its
query selects, for all tenants, unless the view filters on a parameter (§10.18). A badge or aggregation shows what
the view selects, not what this user may see; a parameter narrows rows but is not access control (F20).

## Record id and Select safety

Read rows carry the record id as `id` (a meta column, returned while `force_meta` is on, the default) and have no
`core_record_id`; write responses carry both, with the same value; updates and deletes send it as
`parameters.core_record_id` (§7, §10.3, §10.4). Select options never carry an undefined value (F20).

## Attachments

`listAttachments` pages with a 0-based `page` and a `pageSize` of 1–100 (default 10); the total is
`data.rowCount`, returned as `total` (§5, §10.7). A delete with `core_record_id` detaches the record's attachments
(and deletes files no longer attached anywhere) before the write runs, and this is not undone when the write
fails, is refused or is queued: a delete confirmation on a record with attachments says so (§14.3, F20).

## Typed inputs and display

Form inputs and table display follow the attribute type, named as in §7 (`timestamp with time zone`,
`time with time zone`, `serial`, …), mapped in `RecordForm.jsx` and `format.js`. Any other type (`interval`,
`uuid`, network, geometric and range types) gets a text input whose value the write casts (a value that does not
cast fails: 400 on update, 500 on insert, §10.3) and is displayed as returned (F20).

## `GenericPage`'s field specs

`GenericPage` takes each page's typed fields and search field (else its first text field) from
`src/pivotly/pageFields.json`, in live and preview mode alike; a page that file does not list shows its source's
`read_attributes` as text fields (F20, D-49). The entry shape is in `frontend.md`, "`src/pivotly/pageFields.json`".
Its disabled actions are titled as F20 says, in these words: "Non-record action — needs its run endpoint" for an action that is not a record action, "Record action — needs a readable domain source on this page" for a record action on a page with no readable domain source.

## Core Data required parameters

- **Read** (`coreDataRead`): `domain`; `system` (`core` unless the domain uses another; an empty value fails with 500 on a per-system access domain; the helpers send `core` when it is omitted); `tenant_id` on multi-tenant domains, added by
  the helpers (§10.4).
- **Write** (`coreDataWrite`): `domain`, `system`, `operation`, `latency`, and `tenant_id` on multi-tenant domains,
  plus each operation's own fields; the helpers guarantee `system` and `latency` (§10.3).

Both take the app scope from `parameters.app_slug`, which the helpers fill (§10.3, §10.4).

## Persistent dialogs

Modals that hold input do not close on an outside click (F20).

## Exception pragmas

A justified exception is written under TD § Exceptions and marked in source with `// pivotly-datalayer-exception:`,
`// pivotly-eager-load-exception:` or `// pivotly-ui-exception:` (F20). What `verify` checks and which pragma lifts
each check is in `frontend.md`, "Baking and `verify`".
