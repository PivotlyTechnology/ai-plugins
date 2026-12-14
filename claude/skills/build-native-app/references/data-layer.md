# Data layer

How page code reads and writes Pivotly data through the scaffold (`src/pivotly/`), and what the stock components (`RecordCrud`, `RecordForm`, `GenericPage`, `LazySelect`, `ReportView`) already do (F20, K-09).

## Hooks, keys and stale times

Pages fetch through the hooks in `src/pivotly/hooks.js`, or an inline `useQuery` / `useMutation` over the `api/` helpers (F20, K-09).

| Hook | Module | Query key | Stale time |
|---|---|---|---|
| `useDomainList(domain, params, opts)` | `hooks.js` | `['records', domain, system, page, pageSize, filters, rest]` | 30 s |
| `useView(slug, parameters, options, opts)` | `hooks.js` | `['view', slug, parameters]`; paged (`options.limit` set), plus `{ limit, offset, countMode, filters }`, and with `options.filters` set, plus `{ filters }`, keeping the previous page while the next loads | 30 s; 60 s with `options.aggregation: true` |
| `usePicklist(slug, picklistSpec, opts)` | `hooks.js` | `picklistKey` (`src/pivotly/options.js`): see "Picklists: static and dynamic" below | 5 min |
| `useFkLabels(fkField, ids, opts)` | `hooks.js` | `['fkLabels', targetDomain, system, valueField, labelField, ids]` | 2 min |
| `useRecordWrite(domain, { system, onSuccess })` | `hooks.js` | a mutation; on success it invalidates `['records', domain, system]` | — |
| `useLazyOptions(source, search)` | `lazyOptions.js`, re-exported from `hooks.js` | `['lazyOptions', …source, search]` | 1 min |
| `useOptionLabels(source, values)` | `lazyOptions.js`, re-exported from `hooks.js` | `['optionLabels', …source, values]` | 5 min |
| `useShellDomainList` / `useShellView` | `shellData.js` | as `useDomainList` / `useView`, plus `allowed` | as those |
| `usePivotly()` | `PivotlyProvider.jsx` | no query: the shell state (connection status, the resolved `app`, `claims`, `dataAccess`, `actions`, `retry`) | — |
| `useMe()` | `src/pivotly/useMe.js` | no query: `{ loading, me, notInIam, error }` | — |

`usePivotly()` and `useMe()` hold no domain data (F20). `useMe()` is called by the default layout for the user's name and otherwise only when the design shows or uses the signed-in user; identity comes from `/me`, never from decoding the token (P8, §10.19).

What shares a cache entry with the stock components (`hooks.js`, F20, F36):

| Data | Shared with the stock table and form? |
|---|---|
| Static picklist options | Yes: `usePicklist` keys them as `RecordCrud` and `RecordForm` do (`picklistKey`), so a plain static picklist is one fetch for all three (D-30) |
| A dynamic picklist's options and labels | No: keyed by `useLazyOptions` and the label lookup (`useOptionLabels`); the stock table keeps its own label key (F36) |
| FK labels | Yes, with the stock table (`useFkLabels` builds the same key) |
| A record list | No: `RecordCrud` keys its own with its search text and a 15 s stale time; `useDomainList` 30 s |

Every write refreshes both kinds of record list through the same `['records', domain, system]` invalidation (`hooks.js`).

## What a write refreshes

- `useRecordWrite(domain)` invalidates only `['records', domain, system]`, never a blanket refetch, and only after a write that succeeded; a failed write rejects with a `PivotlyError` (status, code and body kept), so `onError` and the mutation's error state see it (F20, K-09).
- What stays stale: views, FK labels, picklist options, lazy option pages and option labels keep their cached data. When the page shows them, invalidate their keys in `onSuccess` (F20).
- `coreDataWrite` itself answers `{ ok: false, … }` instead of throwing: code that calls it directly checks `ok` (F20).
- A write answered with `meta.skipped: true` (HTTP 201: nothing was written, for example "skipping because no writeable columns were being set") is reported as not saved: `coreDataWrite` returns `ok: false`, `skipped: true`, code `SKIPPED`, and `error` "Nothing was saved: " followed by the platform's message; `useRecordWrite` rejects with it (§10.3, D-94). Never show it as saved.
- A queued write (202 with `meta.tx_id`) refreshes the lists before it has run: follow it with `followTransaction(tx_id)` (claim `transaction.view`) and invalidate again when it completes (§10.3, §10.5, F20).
- A refused write shows the permission sentence: see "Permission gating" below.

Every example `Button` carries `leftSection={buttonIcon('<action>')}` (`src/components/ButtonIcon.jsx`, F35, D-102); it shows nothing outside generate mode.

```jsx
import { Alert, Button } from '@mantine/core';
import { useRecordWrite } from '../pivotly/hooks';
import { writeErrorText } from '../pivotly/access';
import { buttonIcon } from '../components/ButtonIcon';

export function CloseOrder({ orderId }) {
  const write = useRecordWrite('order');
  const close = () => write.mutate({ parameters: { operation: 'update', core_record_id: orderId }, data: { status: 'closed' } });
  return (
    <>
      <Button leftSection={buttonIcon('confirm')} onClick={close} loading={write.isPending}>Close order</Button>
      {write.isError && <Alert color="red">{writeErrorText(write.error, 'The order was not saved.')}</Alert>}
    </>
  );
}
```

## Wildcards and cached access

- Search text sent in a `like` filter reads `*` and `?`, and `%` and `_`, as wildcards, also when the user types them, ignoring case, a backslash making the character after it literal, though `\*` and `\?` match a literal `%` and `_` (§5, §10.4). The stock search sends `{ like: '*<text>*' }`.
- A plain string filter value holding `*` or `?` is a pattern too (`*` any run of characters, `?` one character), matched as `like` matches it (§5.1): a value the user types into an equality filter can match more than itself.
- Data-access results are cached for up to 15 minutes, so a change to the rules can take that long to apply (§3.3).

## Start calls

`runWorkflow`, `runScript`, `invokePrompt`, `runProcessAction`, `runReport`, `startReport` and every write run from an event handler or `useMutation`, never inside `useQuery`: queries are retried and refetched, and no start has an idempotency key, so a repeat is a second run (the §10 intro table's "Idempotent" column and each start call's *Idempotency.* line, F20). Their waits and follow-ups are in `endpoints.md`, "Async starts".

## On-demand loading and the shell

- Each page loads its own data when it mounts; no global store loads whole domains (F20, K-09).
- The shell reads no page data. Data the layout shows (a list in the menu, counts, totals) is a declared shell read, read only in `src/shell/` through `useShellDomainList` / `useShellView`, as `frontend.md`, "The layout (`src/shell/Shell.jsx`)", says (F29, D-54).

## Paging and bounded reads

| Reader | Default page |
|---|---|
| `useDomainList`, `coreDataRead` | 100 rows (F20) |
| The stock table `RecordCrud` | 25 rows, with 10, 25, 50 or 100 to choose (F20) |
| `GenericPage`'s read-only table (no record actions) | a domain's or a data view's first 25 rows, unpaged (a view is read with `limit: 25`, F20) |

- No read is unbounded: Core Data read has no `all` option (unknown parameters are dropped) and its `limit` has no maximum (§10.4), so never an `all` and never a very large `limit`. `verify` catches only `all: true` passed to `coreDataRead` (F20).
- `total` is null with `count_mode: none`, or with `estimate` when no estimate could be made, and `auto` may give an estimate (the default is `exact`, §10.4): page on `hasMore`, and show a count only when `total` is a number (F20).
- The stock table numbers its pages only when `meta.count_mode` is `exact`; otherwise it shows Previous / Next on `hasMore`, and an estimate as "about N" (F20, §5).
- Aggregations come from a data view, never a reduce over raw rows (F20).

## Page actions

A page resolve returns each action twice: as authored in `page.actions` (with `action_type`, `slug`, `required_claim`) and as evaluated in `actions` (`{ enabled, action_key }`, `app-page.md` §10.1). Read a page's actions through `pageActions(resolved)` from `src/pivotly/api/resolve.js`, which joins them by `action_key`; an authored action with no evaluated twin gets `enabled: false` (F20). `GenericPage` does this.

## Server-side search

Search is server-side: a `like` with `*` / `?` wildcards on the search field (F20). Only small static sets filter in the browser. `RecordCrud` searches its `searchField` and restarts at page 1; a select over a domain or a data view searches on the server too (see "Lazy option lists" below, F36).

## Picklists: static and dynamic

- A static picklist loads its published values whole: `usePicklist(slug)` (F20).
- A dynamic picklist's field spec is marked `"dynamic": true` and carries its `source` from Phase 0 (`{ "type" }`, and for `domain_query` also `domain`, `value_attribute` and `label_attribute`); it loads lazily through resolve only, never through `/values`, since `/values` answers an empty array for a picklist whose values come from a domain or a data view (§10.26, F36). In page code it goes through `LazySelect`, `useLazyOptions` and `useOptionLabels`, never `usePicklist` with a search (F20).
- `usePicklist` keys (`picklistKey`): `['pklOptions', slug]` with no parameters, no search and no `dynamic` (or `searchable`) flag (empty parameters count as none); the flag adds `'resolve'`; parameters or a debounced search term take its place: `['pklOptions', slug, parameters, search]`. So a resolve-only load never shares an entry with a `/values` load, and a parameterized list fetches again when its parameters change (F20).
- A static picklist whose `/values` read fails or is empty is then resolved, and resolve's failure counts (F20).

| Load error | What shows |
|---|---|
| `usePicklist`, any failure (401, 403, …) | its error state, never an empty list; it has no fallback (F20) |
| `usePicklist`, answered but empty | no options |
| Stock form and table, field with an `optionsSource` | silent fallback to the `optionsSource`, no error; a failing `optionsSource` leaves the select empty but usable. The fallback is kept in its own cache entry (`picklistOptionsKey`, D-30), so its options never reach `usePicklist`, which shows its error state |
| Stock form, lazy field (F36) | never uses `optionsSource`: "No matches" for an empty answer, "The options could not be loaded" for a failed one |
| Stock table labels | fall back to the `optionsSource` |
| Field without an `optionsSource` | no error either: the form's select stays empty and the table shows the raw values. A page that must show a failed load uses `usePicklist` |

- A picklist field without an `optionsSource` is keyed as `usePicklist` keys the same load: the table and the form's preloaded select share the entry only with a `usePicklist` call that loads the same way (same parameters, search and `dynamic` flag) (F20, D-30).
- The helpers log every failure (`console.warn` with slug, status and code) (F20).
- Claims: `picklist.view` for the values (§10.26), and `picklist.resolve` for resolve, a static picklist's resolve fallback included: the resolve that follows when its `/values` read comes back empty or fails, which needs `picklist.resolve` too (`picklist.md` §3).

## FK labels

- An fk field: `{ name, fk: { targetDomain, valueField, labelField, system } }`; `valueField` defaults to `id` and `system` to `core`; `target_domain` and `domain` are also read for the target (F20, `options.js`).
- Labels come from one filtered read of the target domain for the ids on the page, one cache entry per target domain, system, value field, label field and set of ids, shared with the stock table (`useFkLabels`, F20). A failed lookup shows the raw ids.
- An fk select pages lazily (see "Lazy option lists" below).

## Multi-tenant domains

- Core Data read and write ignore `X-Tenant-Id` (§10.3, §10.4). A domain whose schema has `multi_tenant: true`, or whose FK targets one, is listed in `surface.json` `multi_tenant_domains`, and the helpers add `tenant_id` to every Core Data call on those domains, and on those only; page code never passes it (F20). On other domains a tenant changes which roles count and which reference-key generator an insert default uses (`core-data.md` §3.3, §6.7, F20).
- `verify` fails page or layout code that sets `X-Tenant-Id`, uses `tenantHeaders()` or passes `tenant_id` (F20). A listed domain with no tenant baked fails the build and `verify`; gap analysis raises it first (F7, D-24).
- The baked tenant, when it is baked and which calls carry it: `baked-values.md`, "The tenant" (P3).
- A domain in `multi_tenant_domains` is read without gating on resolve's `data_access`, which counts no tenant role: `GenericPage` and the shell reads never gate on it, and the read decides (rows, none, or a refusal shown as an error) (F20, F29).

## Data views

- A data view returns every row unless it is read in pages: `executeView(slug, parameters, { limit, offset, countMode, filters })` and `useView(slug, parameters, { limit, offset, countMode, filters })` take `limit` (1–1000), and only with it `offset` and `countMode` (without `limit` both are dropped and the whole view is read, §10.25), then return `hasMore` and `total`, which is null unless `countMode` is `exact`, `estimate` or `auto` (a view's default is `none`, unlike a record list's `exact`, §10.25); a whole view larger than the deployment's whole-view limit is refused with `DATA_VIEW_TOO_MANY_ROWS`, so a view that backs a list pages (§10.25, §5, D-118, D-119). Both also take `filters` (column → condition, as §5.1), sent with or without `limit`, for a view-backed view only: a function-backed view refuses them (400 `DATA_VIEW_FILTERS_NOT_SUPPORTED`) and is narrowed through its declared parameters, and an unknown operator is refused (`DATA_VIEW_FILTERS_INVALID`) (§10.25, D-281). A view that declares `p_limit` and `p_offset` receives `limit` and `offset` in them, never from `parameters`, and reports `hasMore` on every full page with `none` and `estimate`, so its last page may be followed by an empty one (§5).
- A view's rows are read with the access of the data group it was published for, not the caller's access to the domains under it, and no tenant reaches the call; the caller needs a read right on the view (no permission code is checked; `X-App-Slug` picks the `app` roles that count for it), and gets only the output columns they may read and, on a view that is not function-backed, only the rows the row rules of their own grants on the view allow (§10.25, F20, D-249). A badge or aggregation shows what the view selects, not what this user may see.
- A parameter narrows the rows but is not access control (§10.25, F20).

## Record ids and selects

- Read rows carry the record id as `id` (§10.4).
- Write responses carry it as `meta.core_record_id` (§10.3); updates and deletes send it as `parameters.core_record_id` (§10.3, §10.4).
- Select options never carry an undefined value: the option loaders drop them (F20, `options.js`).

## Attachments

- `listAttachments(domain, coreRecordId, { page, pageSize })` pages with a 0-based `page` and a `pageSize` of 1–100 (default 10); the total is `data.rowCount`, returned as `total` (§5, §10.11).
- A synchronous delete (also with `hard_delete: true`) that names `core_record_id` removes the record's attachments once the delete succeeds; a failure there does not change the answer (§10.3). A delete confirmation on a record with attachments says so (F20); `RecordCrud`'s does.
- The download takes the list row's `fileId`: see `endpoints.md`, "Endpoint and helper index".

**Upload folders (D-127).** The uploads (`uploadAttachment`, `uploadAttachmentBase64`) take `parentFolder` and `subFolder`:

- The file is stored in `<parent_folder>/<domain>/<sub_folder>` (§10.10), a path of folder names that always starts at the top level of the `fsl-local` storage location (backend check, D-127). Each part is matched by its exact name, and a missing level is created on upload, with no folder call and no folder grant: an upload needs only `attachment.create`.
- Either field may be left out; with neither, every record of the domain shares the domain folder.
- Each field is text, split on `/`, each part trimmed and empty parts dropped, with at most 10 parts, none of them `.` or `..`, longer than 255 characters or holding `\` or a control character (400 otherwise, §10.10). A folder name built from data (a date, a project name) goes through `folderName()`, which turns `/`, `\` and control characters into `-`.
- Both folders are the user's choice at the design gate, per domain the app attaches files to, recorded in LLD-1 §2:
  - a parent folder or none: recommended `<app_slug> files`, the same on every upload, never the name of the package's base folder of `folders.md`. Folders here are matched by name, so a renamed folder starts a new chain, and record files would sit beside the `v<N>/` folders;
  - a sub-folder or none, for example one per record, its name built from record values through `folderName()`.

  A port offers the source's values.

**File names (D-127).**

- The helpers store every file as `<name>__<coreRecordId>.<ext>` (`storedName()`). A file name must be unique among the live files of its folder (a repeat answers 500 `Failed to save file: ` followed by the database's own message, in an English locale `duplicate key value violates unique constraint "<…>"`, with no `error_code` and no `details`: §10.10, D-279); the record id keeps records apart with or without a sub-folder, so only the same name twice on one record clashes.
- Lists show `displayName(logicalName)`, which drops the suffix (a name without one shows as stored), and a download is saved under it.
- Before an upload the page runs `uploadName()`: `"`, `\` and characters above U+00FF are removed, since the download sends the name unescaped (§10.12); `/` and control characters are removed, and a name over 217 characters is cut before its extension, as precautions; a name left with nothing but an extension becomes `file`. When the result differs from the file's name, the page warns first (which characters it removes, or that it shortens the name) and shows the result, with the choice to upload it or rename.
- It then reads `attachmentNames()` (every page of §10.11, each shown name mapped to its list row): a name already on the record gets a notice with an editable name prefilled from `nextFreeName()` (`<name> (2).<ext>`), which is all it offers under the design gate's `rename` (the default); under `rename or replace` (D-129) it also offers to replace the file.
- A 500 that `isDuplicateName()` recognises (§10.10; what the losing upload gets when two uploads of one name race is not documented) gets the same notice.
- An event rule on these files matches on the domain or the file category, or on a name that starts with or contains a value, never on an exact name.

**Removing and replacing (D-129).**

- A page whose domain the design gate lets remove attachments shows a remove control on each list row through `GatedButton` on `attachment.delete` (D-100: disabled with the permission message, never hidden), confirmed in a `ConfirmDialog` ("Remove <shown name> from this record?").
- It calls `removeAttachment(row.fileId, row.domain, coreRecordId)` with the list row's own `fileId` and `domain` exactly (another domain, letter case included, answers 200 and removes nothing, §10.13), then reads the record's list again; a 404 is shown as already removed (§10.13).
- Replace is confirmed first ("The current <shown name> is removed before the new file is uploaded"), then `replaceAttachment(row, coreRecordId, file, options)` removes the old attachment and uploads the new file with `uploadAttachment()`'s options: there is no replace call, and a second live file of the name is refused, while a removed file's name no longer counts (§10.10, §10.13).
- When the upload then fails, the error carries `removedFirst`: the page says the old file is already removed and keeps the picked file so the user can retry the upload. A duplicate-name 500 there (`isDuplicateName()`) means an earlier removal whose file delete failed left the file in place (§10.13), so the page offers the `nextFreeName()` notice instead of a retry.
- `attachment.delete` goes on the app's `app` role only, and only when a page of that domain removes or replaces attachments: the call checks only that permission (§10.13), so a holder can remove any attachment whose ids it knows.

## Typed inputs and display formatting

Form inputs and table display follow the attribute type, named as in `domain.md` §7.3, and mapped in `src/components/TypedInput.jsx` (which `RecordForm.jsx` uses) and `src/pivotly/format.js` (F20, F41):

| `domain.md` §7.3 type | Kind (`fieldKind`) |
|---|---|
| `date` | date picker |
| `timestamp`, `timestamp with time zone` | date-time picker (tested before `time*`) |
| `time`, `time with time zone` | time input |
| `integer`, `smallint`, `bigint`, `serial` | integer |
| `numeric`, `decimal`, `real`, `double precision` | decimal |
| `money` | currency |
| `boolean` | checkbox |
| `text[]` | tags |
| `jsonb` | JSON |
| `text` and every other type (`interval`, `uuid`, network, geometric and range types) | text |

A text-input fallback writes the typed value as is and the write casts it: a value that does not cast fails with 400 (§10.3); it is displayed as returned (F20). Page code uses `TypedInput` for every field whose kind is not text, as `frontend.md`, "Typed fields", says (F41).

## GenericPage's field specs

- A page with no entry in `src/pages/index.js` renders with `GenericPage` (F20).
- `GenericPage` takes each page's typed fields and search field (else its first text field) from `src/pivotly/pageFields.json`, keyed by `page_slug`, in live and preview mode alike (F20, D-49). An entry holds `fields` (each `{ name, label, type, required, input, format, picklist | options | fk | optionsSource }`), `searchField`, and may also hold `"detailPage"`, `"formPage"` and `"form"` (see "Permission gating" below).
- A page that file does not list shows its source's `read_attributes` as text fields (`write_attributes` when the user cannot read the domain, for the New form) (F20, D-49).
- When the page has `record_*` actions it shows `RecordCrud` for a declared domain source, readable or not; otherwise a read-only table of the first readable domain or view (see "Disabled action titles" below) (F20, D-100).

## Permission gating

Opening a form and saving it are checked apart, from what the app and page resolves answered when the page loaded; only the domain's data access is enforced by the server, on the write (F20, D-100).

**Forms.** Every form a page shows is declared in `surface.json` `forms[]` as `{ name, kind, modes, gated?, page? }` (F20):

| Field | Values |
|---|---|
| `kind` | `page` (its own detail page, named in `page`, F31), `modal` (the stock `RecordCrud` New / Edit dialog among them, D-109) or `inline` |
| `modes` | `create`, `edit` or both |
| `name` | lowercase letters, digits, `-` or `_`, starting with a letter or digit, unique on its page; no two forms of the app may produce the same code. `check_surface.py` checks it, comparing this app's pages only (it cannot see other apps' pages, though page slugs are unique across the platform) |

**Opening.**
- A form page opens for those who can see it: its opener is disabled when `pageVisible(app, <form page>)` (`src/pivotly/access.js`, `app` from `usePivotly()`) is false, and its own Save reads its own page resolve, so its manifest carries the domain source and the `record_insert` / `record_update` actions for the modes it has (F20, F31).
- A modal or inline form is gated only when the design says so (`gated: true`, a `decision` at the design gate, F40). Its page then has one `route` action per mode: `action_key` `open_<form>_form_<mode>`, `slug` the form's name, `required_claim` `<page_slug>-<form>-form.create` or `.edit` (F17). `formGate(actions, pageSlug, form, mode)` answers `{ gated, allowed }` from that action's `enabled`; a form the user may not open has its opener disabled or, inline, the whole form (fields and Save, `RecordForm`'s `disabled`).
- An ungated form opens for everyone who can see the page.
- A page `GenericPage` renders wires its forms through its `pageFields.json` entry: its gated modal form must be the entry's `"form"` and its form page the entry's `"formPage"`. A page with two gated modal forms, or a gated inline form, gets its own component, which calls `formGate` (or passes `form` and `pageSlug` to `RecordCrud`).

**Saving and deleting.**
- Save is enabled only when the record action (`record_insert` or `record_update`) is `enabled` and the page resolve's `data_access` entry for its domain allows `create` or `update` (`canWrite`); Delete only when `record_delete` is `enabled` and it allows `delete` (F20).
- For a domain in `multi_tenant_domains` only the action is checked: `canWrite` skips those domains, since resolve counts no tenant role and the write decides.
- The stock table's domain source, as F20 picks it: the one the record actions write to (their `slug`), else the first the user can read, else the first declared (D-100).
- A user who cannot read the page's domain (`data_access` `read` false): no list is loaded; New, which needs no record, still opens and saves by the rules above; Edit and Delete, which need a selected record, are disabled with the permission message; the New form's fallback fields come from `write_attributes` instead of `read_attributes` (F20).

**Disabled, never hidden.** A control the user may not use is disabled, never hidden, through `GatedButton` (`src/components/GatedButton.jsx`) with `allowed={false}`; `disabled` alone disables it for other reasons (nothing selected, a save running), without the message. `RecordForm` takes `submitAllowed={false}` for Save and `disabled` for the whole form. The tooltip says, in these words:

You don't have permission to perform this action.

**Refused writes.** A write refused by data access or row rules shows the same sentence (`writeErrorText`, `isForbidden` from `src/pivotly/access.js`), never which check failed (F20). `isForbidden(errorOrResult)` returns a boolean; `writeErrorText(errorOrResult, fallback)` returns the sentence for a refusal, else the failure's own text. `isForbidden` matches the codes `DATA_ACCESS_DENIED`, `insert_access denied`, `update_access denied`, `delete_access denied`, `purge_access denied`, `upsert requires insert and update access` and `ROW_SCOPE_DENIED` at any status (`DATA_ACCESS_DENIED` and `ROW_SCOPE_DENIED`: §10.3 gives them 403; the other five: `core-data.md` §10.1 gives them 500; the two docs differ, A-31, D-280); a read refused by data access, `READ_ACCESS_DENIED` (400 with the generic code `P0001`, §10.4; a list shows the sentence in place of its rows); and any other 403 except `domain disabled`.

Every other failure, a disabled domain included, keeps its own text: shown inside the open dialog when the write came from it (a Save's), and on the page for a refused Delete, since its confirmation closes; closing the dialog clears it (F20).

**Components.** Form gates are never drawn as buttons (`isFormGate`). `GenericPage` passes `access`, `pageSlug` and `form` to `RecordCrud`, and page code that uses `RecordCrud` passes the same (F20):

```jsx
import { RecordCrud } from '../components/RecordCrud';
import { pageActions } from '../pivotly/api/resolve';

export function OrdersTable({ resolved, fields, navigate }) {
  const access = (resolved.data_access || []).find((a) => a.source_type === 'domain' && a.domain === 'order');
  return (
    <RecordCrud domain="order" fields={fields} actions={pageActions(resolved)} access={access}
      pageSlug="orders" form="order" navigate={navigate} />
  );
}
```

**What `verify` and `check_surface.py` check** (F20, D-100):

| Check | Result |
|---|---|
| App code (every source file under `src/` except the scaffold's own helpers in `src/pivotly/`) that writes a record through `coreDataWrite` or `useRecordWrite`, under any local name, without calling `writeErrorText` or `isForbidden` from `src/pivotly/access.js` (named, aliased or through a namespace import) | `verify` fails; a file whose writes another file reports carries `// pivotly-permission-exception: <why>`, with a reason |
| Forms not wired as `surface.json` declares them on a page `GenericPage` renders, checked both ways | `verify` fails |
| A `RecordCrud` without `access`, or with `form` and no `pageSlug` | `verify` warns |
| A page whose own component declares gated forms but never calls `formGate` or passes `form` to `RecordCrud` | `verify` warns |
| `forms[]` against the page manifests' `route` actions, both ways | `check_surface.py` fails (F15) |

## Disabled action titles

`GenericPage` with no domain source or no record actions shows a read-only table with every action disabled, as `RecordCrud` shows a non-record action, titled as F20 says, in these words:

| Action | Title |
|---|---|
| Not a record action | Non-record action — needs its run endpoint |
| A record action on a page with no domain source | Record action — needs a readable domain source on this page |

The title's words stay as they are. A record action on a page whose domain source the user cannot read never gets the second title: that page gets `RecordCrud`, with Edit and Delete showing the permission message (F20, D-100).

## Core Data required parameters

| Call | Required parameters |
|---|---|
| Read (§10.4) | `domain` (non-empty); `system` (`core` unless the domain uses another; the helpers send `core` when it is omitted); `tenant_id` on a multi-tenant domain, added by the helpers |
| Write (§10.3) | `domain`, `system`, `operation`, `latency` (the helpers send `synchronous` when it is omitted); `core_record_id` for updates and deletes |

`system` must be a string, and an empty one means `core` (§10.4). The helpers also fill `parameters.app_slug` (§10.3, §10.4).

## Persistent dialogs

Modals that hold input do not close on an outside click (`closeOnClickOutside={false}`; only the X or Cancel closes them) (F20). Confirmations are in-app dialogs: a delete runs only after `ConfirmDialog`, never `confirm` (P9).

## Lazy option lists

F36 in full (D-63). A select whose options come from a domain or a data view loads lazily (`src/pivotly/lazyOptions.js`, `src/components/LazySelect.jsx`).

**What pages lazily, what loads whole.**

| Lazy (paged) | Whole (`usePicklist`, `loadOptions`) |
|---|---|
| a dynamic picklist, an fk field, an `optionsSource` of kind `domain` | a static picklist, static options, a data-view `optionsSource` |

A picklist loads lazily when its field spec marks it `"dynamic": true` or `"searchable": true`, gives it `parameters`, or names a `source` whose `type` is not `static` (`lazySource`, D-63). A dynamic picklist is always marked `"dynamic": true`, with its `source` from Phase 0: `{ "type" }`, and for `domain_query` also `domain`, `value_attribute` and `label_attribute`.

**Paging.** Nothing loads until the select opens; then 50 options at a time (`OPTION_PAGE`), the next page when the list scrolls near its end, until a page comes back short. The debounce (250 ms in `LazySelect`) and the helpers' page size (100 rows; the API's own default is 25, §10.4) are the scaffold's values, not policy.

**Browsing and searching.**
- Typing searches on the server (debounced), matching anywhere in the label ("contains"), and restarts the paging.
- Picklist resolve applies `limit` and `offset` only to a search, except for a `data_view` source (`picklist.md` §10.1): a `data_view` source browses without a search; any other browses with the search `*`, which matches every option, an empty one included.
- On a `domain_query` source a record whose label is null does not match, unless the picklist has a `description_attribute` and that record's description is not null (the search compares the label and description without treating null as empty, A-19), so the browse never offers it: F7 keeps such labels from being null (D-79).
- A typed picklist search is sent with a leading `*`, so it matches anywhere.
- An fk or domain source pages through Core Data reads (`limit`, `offset`, `hasMore`), sorted and searched (`like`) on its label field.

**In code.** Lazy loading covers those fields in the stock form (`RecordForm`), as a multi-select with `multiple` (a `LazySelect` prop), and in page code through `LazySelect` or `useLazyOptions(source, search)` (re-exported from `hooks.js`, the source from `lazySource(field)`), keyed `['lazyOptions', …source, search]` (1 min).

**The saved value's label.** A saved value outside the loaded pages shows its label from one lookup:

| Source | Label from |
|---|---|
| fk or domain source | the target record |
| `domain_query` picklist | the record its `source` names: a read of that domain, so its read grant is raised as a `decision` |
| `data_view` picklist | none: the value shows as stored, named in the Technical Design's §4 |

Opening the select then browses: the value shown in its box is never taken as a search. The stock table's labels for a dynamic picklist come from the same lookup, for the values on the page, cached under its own key (`['optionLabels', slug, values]`, 2 min). In page code the lookup is `useOptionLabels(source, values)` (re-exported from `hooks.js`, key `['optionLabels', …source, values]`, 5 min), for a value shown outside a select (a detail page, a custom table); the two never share an entry.

**Messages.** `LazySelect` shows "Type to search…" before it opens, then "Loading…", "No matches" or "The options could not be loaded".

**Preview.** `resolvePicklist` searches and pages the sample options as resolve does, a browse without a search paged too, and `coreDataRead` filters and sorts the sample rows.

**`verify`** (F15):
- fails page or layout code that calls `resolvePicklist` directly;
- warns on `usePicklist` with `dynamic: true`;
- warns on a `pageFields.json` picklist whose `source` is `domain_query` or `data_view` without `"dynamic": true`, or that is dynamic without a `source`; that warning is about the missing marker, since such a field still loads lazily by its `source`.

## A page's params and navigate

Every page gets `pageSlug`, `params`, `navigate(page_slug, params)` and `back()` (F31):

- `navigate` opens a page with plain values (a record id, a mode such as `new`): a menu page starts a new history, any other page is pushed onto it, and `back()` returns to the page before it with its params. Params live in memory only, so a reload starts at the first menu page.
- A detail page (`show_in_menu: false`) has its own component (`GenericPage` does not read params); opened without the params it needs, it shows `ChooseRecordFirst` (`src/components/PageNotice.jsx`).
- `RecordCrud` and `DataTable` take `navigate` with `detailPage` (a row click opens it with `{ id }`), and `RecordCrud` also `formPage` (New and Edit open it with `{ mode: 'new' }` or `{ mode: 'edit', id }`); a form page's opener is disabled with the permission message when the user cannot see it (D-100).

The full rules are in `frontend.md`, "Detail pages and navigation".

## Reports

F30 in full (D-248). A page may preview a published report as HTML and download it as a PDF, at run time, as the signed-in user (or, for a report the design gate gave Run As, as a service account, "Run As" below, D-248).

**The pair.** Each printable view is a pair of published `html` reports from the same template (§10.21, Outputs): one with output `html` for the preview (§10.21 returns its `htmlContent` inline, with no `downloadUrl`) and one with output `pdf` for the download (each run stores a new file in a shared platform folder, "Report Outputs", `report.md` §10.1, and returns its `downloadUrl`). No other report type or output is offered: an `interactive` report's `pdf` output is rendered from the report's saved definition, which can differ from the published snapshot (§10.21), and the other report routes are not called (§13 rows 45–53, P7; `endpoints.md`, "Must not call"). A port may keep a source's download-only view: only the `pdf` report, with the page's own Download button (F43 point 11, D-128). A report's images (`assets[].fileId`, `report.md` §6.8) are files of one environment: in every other environment each image is uploaded there and the report's `assets[].fileId` set and published there, as the administrator file says (D-128). Saving and publishing check each image against the person doing it and the tenant sent: a folder that person can't `read` fails with `ASSET_FORBIDDEN`, a file of another tenant (with no tenant sent, any file that has one) with `ASSET_FILE_NOT_FOUND`; on a run an image that can't be embedded fails the run (`EXE.ASSET_UNAVAILABLE`, `report.md` §6.8, §10.1). The reference doesn't say whether a run checks the user's own access to the folder, so the roles that run the report get `read` on the images' folder.

**The code.** Pages use `src/components/ReportView.jsx` (`previewSlug`, `pdfSlug`, `parameters`, `fileName`, `title`, `height`, `allowed`) or the helpers in `src/pivotly/api/reports.js` (`runReport`; `startReport` and `followReportRun` for a run too long to wait for, §10.22; `downloadReportFile`; `reportProblem`). Each button is one run, a start (F20).
- The preview's HTML is shown only in an `<iframe sandbox="" srcDoc>` (no scripts, no access to the app), never put into the app's own page.
- The PDF is fetched from the file id in `downloadUrl` on the baked API base (§10.9), never from the URL's own host, and saved as `<fileName>-<YYYY-MM-DD>.pdf` (the file name header is not readable cross-origin, §3.5).

**Permissions.** `report.execute` for every run (§3.3, §3.4), and, for the run to be recorded (and followed with `startReport` / `followReportRun`), the person may view and execute the report itself (a report given Run As: the account, below), decided with no app, where an access grant on the report from any of their roles decides first and, when none decides and the report is not restricted, `report.view` and then `report.execute` count only from platform roles, assigned directly with no app and no tenant or held through a user group (§10.21, §3.3): so each report the pages run gets an access grant (view and execute) on the `app` role (F40, D-126) (except a report given Run As, below); a report with a `data-view` source needs a read right on the view for the identity the report runs as (no permission code is checked for a data view, §10.21, §10.25), decided in the run's tenant with no app context (§10.21, F40; `baked-values.md`, "The tenant"). A report is not a page data source (`app_page` `data[]` takes `domain`, `view` or `file_set`) and not an action type, so the page resolve says nothing about it. `checkMyPermission` returns a boolean: `false` for the endpoint's `isAuthorized: false` (§10.20).
`ReportView` takes `allowed`: pass `false` when `checkMyPermission('report.execute')` returns `false`, and both buttons are shown disabled with the permission message
(D-100; `GatedButton` with `allowed={false}`, never hidden; a page with its own buttons over `runReport` and `downloadReportFile` uses `GatedButton` the same way). Every call still handles the 403. When a tenant is baked every report call carries it, so the check passes `{ withTenant: true }`; without a baked tenant it is called without that option (P3; which calls carry it: `baked-values.md`, "The tenant"):

```jsx
import { useQuery } from '@tanstack/react-query';
import { checkMyPermission } from '../pivotly/api/permissions';
import { ReportView } from '../components/ReportView';

export function InvoicePrint({ invoiceId, issuedOn }) {
  const canRun = useQuery({
    queryKey: ['permission', 'report.execute', 'tenant'],
    queryFn: () => checkMyPermission('report.execute', { withTenant: true }),
  });
  return (
    <ReportView title="Invoice" previewSlug="rpt-invoice-html" pdfSlug="rpt-invoice-pdf"
      parameters={{ invoice_id: invoiceId, as_of: issuedOn }} fileName="invoice" allowed={canRun.data !== false} />
  );
}
```

**The folder.** A PDF also needs `folder.download` and a `read` grant on "Report Outputs", the folder the report's files are stored in (`report.md` §10.1; §10.9, §7, §10.20), which this skill never grants: an administrator must (only a holder of `*.*` passes folder checks without it, §10.9). Without the grant the user receives 403 `You do not have access to this folder` on the file of their own run. A `read` grant on that folder lets a user download any report file in it whose id they hold (§10.9), and any holder of `report.execute` can read any run of the report by id (§10.22): raise both as one `decision` per report at the design gate, naming both risks; the grants are an administrator's (F2, F18).

**Parameters.** Sent explicitly: the page sends the values a default written `{{userId}}`, `{{tenantId}}` or `{{now}}` would fill in itself, rather than leaving them to the report's defaults (§10.21: send parameters whose default depends on the caller or the time explicitly).

**Sources and their identities** (§10.21, §10.25):

| Source | Runs as |
|---|---|
| Data view | as the Run As account, else the caller, read like a whole-view run: that identity's read right on the view decides (none refuses the source; unreadable output columns are left out), in the run's tenant with no app context; no permission code is checked; a view over the whole-view row limit fails the source (`EXE.SOURCE_FAILED`, with the message `Data view "<slug>" returns more than <max> rows, …`; the `DATA_VIEW_TOO_MANY_ROWS` code is not passed on, §10.21); the view reads its rows with the access of the data group it was published for, and that identity's data access on the view then decides what is returned (§10.25) |
| Record | the user's data access, evaluated with the run's tenant and no app unless the source maps an `app_slug`: direct platform roles assigned with no app and no tenant count, and every role held through a user group counts, so its domain's Read goes on the `app` role's data group, with the `app` role held through the user group; a record source on a multi-tenant domain maps `app_slug` from the report's `app_slug` parameter with P3's guards (an `enum` of the apps' slugs, and `required` or a `default` from it), `"parameterMapping": { "app_slug": "{{parameters.app_slug}}" }` (`report.md` §6.6, §6.7), each page sending the baked slug, and its Read stays on the `tenant` role, never on the `app` role, where it would apply in every tenant; platform roles do not count for it, so a script or workflow job that runs such a report as a service account needs that app's `tenant` role for the run's tenant (§10.21, §6.6; P3, F40, D-126); the Technical Design's §4 records each such source's parameter, `enum` and mapping; a 400 `Parameter validation failed` whose `parameterErrors` name `app_slug` means the page sent none or a slug outside the `enum`; a run without a tenant fails that source (`TENANT_REQUIRED` in `EXE.SOURCE_FAILED`, §10.22, §10.4) |
| Script | its script gets an access grant on the `app` role and F7's default Run As `decision`, since the source is queued like a script run, as the script's default Run As account when it has one, otherwise as the user, and refused the same way when that identity may not view and execute the script, decided with no app and the run's tenant, where an access grant counts from every role that identity holds directly or through a user group with no tenant or the run's, whatever the app, and a permission code only from platform roles assigned with no app and no tenant (§10.21, §3.3; F40, D-120, D-126) |

Any failing source fails the run (§10.21).

**Run As (D-248).** For a report whose data every app user may see and none of whose sources maps `app_slug` (P3: such a source reads through the app's `tenant` role, which the account never holds), the design gate's report `decision` also offers Run As in place of the user-group path, which stays the default (`design-gate.md`). The page passes `ReportView` the slug of a Pivotly variable, `<app_slug>-run-as-<name>`, as `runAsVariable`; `ReportView` reads it with `getVariable` at each run and sends the id as `run_as_id` (§3.4, §10.21), and the report's sources then read as that account (§10.21, §6.6). A report given Run As is run only through `ReportView`'s `runAsVariable`, never through a page's own `runReport` or `startReport` call.
- **The id** is an internal value (P17 point 6, D-116): set by each environment's administrator, recorded in LLD-2's values table, with `variable.view` on the app's permission list and every `app` role (F17).
- **The account** is a service account (`RUN_AS_INVALID` otherwise), made for this report alone (never one a schedule, script, workflow, event rule or another report runs as, and never an existing account: every app user is delegated to it), one per environment. The doc doesn't say how a service account's own tenant is set, and the account is made with none (`roles-permissions.md` §10.2, §10.3 take none); in a multi-tenant app its data group's Read is the only bound, so a data-view source over a multi-tenant domain gets a row rule on the run's tenant on that data group, or the design gate records that every tenant's rows are shown (TD §10).
- **Its role.** A `platform` role of its own, assigned only to it with no app and no tenant (as F40's scheduled-run role, D-122), holding `report.execute` (asked of the account, `RUN_AS_NOT_AUTHORIZED`, §3.4), the access grant on the report (view and execute: the run is recorded for the account, §3.3, so it is on that role, not on the `app` role; without it the run is refused with `22023` or `ACCESS_DENIED`, §10.21) and, for a script source, the grant on its script and Read on what the script reads (it runs as the account, §10.21; F7's default Run As `decision` does not apply to it); that role's data group holds Read on exactly the report's data-view sources and record-source domains. The account never holds the app's `app` or `tenant` roles.
- **Delegations.** Everyone who runs the report needs a live delegation to the account, given once to each user group whose `app` role opens a page that runs the report (one delegation per user group; §10.21: directly or through a user group). The tester's user group: the user group, among those whose `app` role opens a page that runs the report, of the person the Testing Strategy names for the report's acceptance check (in index.html mode, asked before the acceptance run); asked when that person is in none or in several of them. It has F45's `delegation` row, closed by that person's passing run, however their delegation is given (§10.21; D-142, D-173); every other such user group's delegation is not a checklist row: ADMIN_SETUP and the Still-to-do list name each of them, the account and the report, for the administrator to give and verify, and they don't block completion (`checklist.md`, D-248).
- **The risk**, named by the gate in exactly these words: "Run As shows everyone who runs this report what the service account sees: no data access or row rule of their own applies. A delegation is not tied to this report: anyone delegated can run any prompt, script, workflow or report the account may run, so the account holds only this report's permission and data."
- **The person** still needs `report.execute` for the buttons' check and the status read (§10.20, §10.22) and, for the PDF, `folder.download` and the "Report Outputs" grant (§10.9); a parameter a default written `{{userId}}` fills gets a user id, never the account's, worked out at the report version's first run that day (UTC) and reused for its later runs that day (§10.21, D-248), and narrows the rows without being access control, so the page still sends it explicitly (above).
- **Refusals.** A refusal of the account (`RUN_AS_*`, §3.4; `22023` or `ACCESS_DENIED`, §10.21) shows as `reportProblem`'s `run-as` kind; a variable that can't be read or holds no id fails the run instead of running it as the person (`ReportView`). The Technical Design's §4 records the account, its variable, its role, its data group and the delegations, and §10 the accepted exposure.

**Declaring and sampling.** Each report a page runs is declared in that page's `surface.json` reads as `{ "kind": "report", "slug": … }` and has a sample in `preview.js` (F13, F15). Both reports, and the scripts, domains and data views their sources run, are found at gap analysis and brought to a published state in Phase 0 through `manage-report` (F7, F14). The Technical Design's §4 records each pair, its parameters and where each value comes from, its sources and the grants it needs.

**What the user sees** (`reportProblem`, `ReportView`):

| Failure | Shown |
|---|---|
| No `report.execute` (or, on the download, no `folder.download`) | ask an administrator for the permission |
| No folder grant | the PDF was created but cannot be opened: ask an administrator for `read` on "Report Outputs" |
| 400 `Parameter validation failed` | the parameter errors |
| 404 `Report has not been published not found` | publish it (a publish-only fix, D-28) |
| A 500 | its message (a source, context or storage step, or the rendering service, failed, §10.21, §11) |
| A wait-mode 500 | carries no execution id: start the run queued (`startReport`) to read its error |
| An `executionId` of `""` | the run could not be recorded (`reportProblem` kind `not-recorded`) |

## Exception pragmas

A justified exception is written under TD § Exceptions and marked in the source file (F20):

| Comment | Lets the file pass |
|---|---|
| `// pivotly-datalayer-exception: <reason>` | the context-store check and the `all: true` check |
| `// pivotly-eager-load-exception: <reason>` | the shell-read check and the aggregator check |
| `// pivotly-ui-exception: <reason>` | the UI checks |
| `// pivotly-permission-exception: <why>` | the refused-write check, for a file whose writes another file reports (D-100) |

## Field kinds in tables

The field spec (in `pageFields.json`, or the spec a page passes) picks the kind, in this order: its `input`, for a typed value an attribute stores as text (`date`, `time`, `timestamp`, `integer`, `decimal`, `money`, `percent`; the input then writes the text form: `YYYY-MM-DD`, `HH:mm`, an ISO date-time, a number as a string); its `format` (`{ "currency": "<ISO code>" }`, `{ "percent": true }`, `{ "decimals": <n> }`); else its data `type` (F41, D-74).

How tables show each kind (`format.js`, `formatValue`):

| Kind | Shown as |
|---|---|
| date | `MMM D, YYYY` |
| date-time | `MMM D, YYYY, h:mm A` |
| time | `h:mm A` |
| currency | the currency's symbol only when its `format` names one; 2 decimals unless `decimals` says otherwise |
| percentage | the number with `%` |
| decimal, percentage | fixed decimals when `decimals` is set |
| integer | grouped digits |
| boolean | Yes / No |
| tags | the values joined with `, ` (`DataTable` shows them as chips) |
| JSON | its text, cut at 60 characters (`DataTable` shows a JSON preview) |
| empty | `—` |
| text and other types | as returned |
