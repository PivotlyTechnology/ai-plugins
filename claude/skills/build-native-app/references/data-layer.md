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
| `useRecordWrite(domain, { system, onSuccess, onError, onSettled })` | `hooks.js` | a mutation; it invalidates `['records', domain, system]` after every write, a failed one included ("What a write refreshes" below) | — |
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

- `useRecordWrite(domain)` invalidates only `['records', domain, system]`, never a blanket refetch, after every write, a failed one included: it may be done although its answer was lost (D-322, D-334); a failed write rejects with a `PivotlyError` (status, code and body kept), so `onError` and the mutation's error state see it (F20, K-09).
- Offline a write fails at once and is never sent later (`src/main.jsx`, D-331).
- What stays stale: views, FK labels, picklist options, lazy option pages and option labels keep their cached data. When the page shows them, invalidate their keys in `onSettled`, so after a failure too, as for the lists (F20, D-366).
- `coreDataWrite` itself answers `{ ok: false, … }` instead of throwing: code that calls it directly checks `ok` (F20).
- A write answered with `meta.skipped: true` (HTTP 201: nothing was written, for example "skipping because no writeable columns were being set") is reported as not saved: `coreDataWrite` returns `ok: false`, `skipped: true`, code `SKIPPED`, and `error` "Nothing was saved: " followed by the platform's message; `useRecordWrite` rejects with it (§10.3, D-94). Never show it as saved.
- A queued write (202 with `meta.tx_id`) refreshes the lists before it has run: follow it with `followTransaction(tx_id)` (claim `transaction.view`) and invalidate again when it completes (§10.3, §10.5, F20).
- A refused write shows the permission sentence: see "Permission gating" below.

Every example `Button` carries `leftSection={buttonIcon('<action>')}` (`src/components/ButtonIcon.jsx`, F35, D-102); it shows nothing outside generate mode. Its text is a readable label from the design, never an `action_key`, a slug or another code: an action's button takes it from `actionLabel` in `src/pivotly/format.js` (F20, D-290).

```jsx
import { Alert, Button } from '@mantine/core';
import { useRecordWrite } from '../pivotly/hooks';
import { writeErrorText } from '../pivotly/access';
import { buttonIcon } from '../components/ButtonIcon';

// order: the row as read, with its id and version_token
export function CloseOrder({ order }) {
  const write = useRecordWrite('order');
  const close = () => write.mutate({
    parameters: { operation: 'update', core_record_id: order.id, version_token: order.version_token },
    data: { status: 'closed' },
  });
  return (
    <>
      <Button leftSection={buttonIcon('confirm')} onClick={close} loading={write.isPending}>Close order</Button>
      {write.isError && <Alert color="red">{writeErrorText(write.error, 'The order was not saved.')}</Alert>}
    </>
  );
}
```

## Versions, changed fields and child records

**First-write-wins (F20, D-315).**

- On a domain whose `default_conflict_resolution`, or an attribute's `conflict_resolution`, has `code` `fww` (`domain.md` §6.2, §6.4), an update that sends such an attribute needs the record's current `version_token`; without it the platform drops the attribute and still answers success (`core-data.md` §10.1).
- `coreDataWrite` therefore sends `require_fww_lock: true` unless the call sets it: the write is refused instead (409 `FWW_LOCK_REQUIRED`, the record not saved) and `writeErrorText` shows "Someone else changed this record. Reload it and try again." `RecordCrud` sends the token of the row its form opened with, and reloads its list after every write, as `useRecordWrite` does (D-334).
- A page that saves child records also refreshes the children's lists, in `onSettled`, so after a failure as well (D-322).
- A page form keeps a copy of the rows it opened with, the record's and each existing child's, and sends their tokens, never those of the live list: with a live row, a second Save after the refusal would overwrite the other person's change unseen. After `FWW_LOCK_REQUIRED` it is opened again from the reloaded rows (D-322); after `BUNDLE_FAILED` the user may first correct the values in the open form, which still sends the tokens of its copies, and opens it again when the save is refused once more. The page's own Edit control is disabled while its list reloads, as `RecordCrud`'s is (D-324, D-330).
- A form that reads its own record (a form page, or one opened by id) waits for that read only when it opens. The form is its own component, mounted when it opens (in a dialog inside a page, with the record's id as its `key`), and its read is made with `{ refetchOnMount: 'always' }` (the third argument of `useDomainList`), since a row read less than 30 seconds ago is otherwise not read again; that option counts only when the component mounts, not when its id or `enabled` changes (D-364). It shows its fields, and copies the row, once the read has succeeded and nothing is running or waiting (`isSuccess` and `fetchStatus === 'idle'`, D-377). `isFetching` false is not enough: offline the read waits with it false, holding no row, the old one or the previous record's, and a refused read has it false too. Until then the form shows that it loads, or why the read failed (`writeErrorText`). A later reload never hides or rebuilds the open form: every failed save starts one (D-334), and the user's text and the error would be lost (D-337).
- A row from a data view normally carries no `version_token`: the form reads the record from its domain by id when it opens, and takes its values and its token from that read (D-338).
- While a save runs the form can't be closed, since the answer would close the form opened next: `RecordForm` disables Cancel, and a page's own dialog ignores its close control (D-333).
- Page code that updates or upserts a record sends the `version_token` it read with the record, for each element of a bundle its own. A read returns it on a domain with `track_versions`, also when `select_cols` doesn't name it, unless the read sends `force_meta: false` (`core-data.md` §10.2).
- After a save of one record, page code keeps `meta.version_token` for the next one, or the token it has when that is `null` (nothing was changed). After a bundle or a write with child records it reads the records again, since the answer carries no versions (`core-data.md` §10.1).

**Only what changed (F20, D-319, D-323).** An edit form sends only the fields the user changed, as `RecordCrud` does (with nothing changed it closes without a call; `RecordForm` passes `onSubmit` every value, so page code sends those that differ from `initial`): a field the user may not unmask is read masked, and saving it back would replace the real value (`core-data.md` §3.3), and an untouched field would undo someone else's change (`core-data.md` §10.1).

**Fields the user can't write (F20, D-325, D-332).** The platform drops them without an error (`core-data.md` §3.3).

- A form disables each field `canWriteField(access, name)` refuses, with the permission message: `RecordCrud` does it, page code passes it to `RecordForm` as `canEdit`. `access` is the domain's `data_access` entry from the page resolve; with no entry, an empty or missing `write_attributes`, or a multi-tenant domain, no field is disabled and the write decides. A field page code draws itself passes `disabled` to `TypedInput`, since a number field's arrows still work inside a disabled fieldset.
- `canWriteField` doesn't check an empty list, which is also what a user without any right gets, so the rights are checked as well (D-332): a page form's Save as for any form ("Permission gating" below), and each child's add, change and remove control with `canWrite(<the child domain's entry>, 'create')`, `'update'` or `'delete'`.
- After a save of one record that still answers with names in `notWritten` (always empty for a bundle, a write with child records or a queued write), the page shows `notSavedText(labels)`, leaving out attributes sent only to look up a foreign key (`core-data.md` §6.3.3).

**New records (F20, D-327).** Page code that creates a record sends its own `core_record_id`, a UUID made once with `newRecordId()` (`src/pivotly/api/records.js`, which works over plain http too, D-344) when the form opens, as `RecordCrud` does, so a repeated save is refused instead of creating a second record (`core-data.md` §10.1). After a failed create, one with no answer in 30 s (`NO_ANSWER`, P5, D-390) included, it asks `wasSaved(domain, id)`: when the record is there, the form closes, the lists refresh (page code invalidates their keys again: the create can finish after `useRecordWrite`'s own refresh) and the page shows `ALREADY_SAVED`.

A required yes/no field starts as `false` on a new record, or as `true` when its field spec has `"default": true` (F13), and is always sent on a create, also when the user didn't touch it, unless the user can't write it (`canWriteField`), when it is left out like any such field (D-365): without a value or a default the create is refused (`NOT_NULL`, `core-data.md` §6.4, §10.1, D-336).

**Child records (F20, D-316, D-318, D-321).**

- `coreDataWrite` sends a record with `_expands` as the only element of a bundle, so the record and its children are saved together or not at all. Sent on its own, its children are kept when the record is refused, and a second try creates them twice (`core-data.md` §10.1). As a bundle element, a value of the main record that is exactly `${<scope>:<path>}` is read as a reference, not stored as sent (`core-data.md` §6.3.1, §6.3.2).
- The answer has no record id: page code that needs a new record's id sends its own `core_record_id`, a UUID.
- A refusal is 400 `BUNDLE_FAILED` without a reason, shown as "Nothing was saved, because one of the records was refused. Check the values, or reload if someone else may have changed them."
- A child starts with all of the parent's `parameters`, its `operation` and ids included (`core-data.md` §6.3.2), so page code writes each child as `{ _parameters, _data }`, its values in `_data`, with the `_parameters` for a new one `{ operation: 'insert', core_record_id: <its own UUID>, source_record_ref: null }`; for an existing one `operation: 'update'`, its own `core_record_id` and `version_token`, and `source_record_ref: null`; to remove one, `{ _parameters: { operation: 'delete', core_record_id: <its id>, source_record_ref: null }, _data: {} }`.
- A new child's UUID is made once with `newRecordId()` when the user adds the child and kept with it, never replaced (a child sent without one takes its parent's); when the save succeeds the page takes the child out of its unsaved ones. A repeated save is then refused instead of creating the child twice (`core-data.md` §6.3.2, §10.1, D-321).
- After a failed save with new children, `onError` asks `wasSaved` for the first of them: when it is there, the whole save went through, since it is saved whole or not at all, so the page closes the form and shows `ALREADY_SAVED` instead of the refusal. `useRecordWrite` waits for `onError`, so the save stays pending meanwhile (D-329).
- The answer of a bundle or of a write with child records doesn't say when one of them was skipped (`core-data.md` §10.1). The form disables the fields of each child, or of each record in the bundle, by its own domain's `data_access` entry, so a skipped one normally means that nothing in it had changed. That isn't certain for a multi-tenant domain, a domain without a `data_access` entry on the page, or access that changed after the page opened: there the page compares the records it reads again after the save with the values it sent, and shows `notSavedText` for those that differ (a masked value can't be compared) (D-326).
- A child, bundle item or expand of a multi-tenant domain under a domain that isn't in `multi_tenant_domains` gets no tenant: `selection-and-gaps.md`, "A multi-tenant domain" (F7).

An order form saved with its new lines and one changed line (the key in `_expands` is the relationship's name or the child domain's slug, `core-data.md` §6.3.2):

```jsx
import { useState } from 'react';
import { Alert, Stack, Text } from '@mantine/core';
import { useQueryClient } from '@tanstack/react-query';
import { useRecordWrite } from '../pivotly/hooks';
import { newRecordId, wasSaved } from '../pivotly/api/records';
import { ALREADY_SAVED, canWrite, canWriteField, NO_PERMISSION, notSavedText, writeErrorText } from '../pivotly/access';
import { buttonIcon } from '../components/ButtonIcon';
import { GatedButton } from '../components/GatedButton';
import { RecordForm } from '../components/RecordForm';
import { TypedInput } from '../components/TypedInput';

const QUANTITY = { name: 'quantity', label: 'Quantity', type: 'integer' };
const changed = (values, opened) => Object.fromEntries(Object.entries(values).filter(([name, value]) => value !== opened[name]));

// The page mounts this from its Edit control, disabled while the lists reload; onClose(notice) unmounts it and shows the
// notice, if any. order, line: the rows as read; access, lineAccess: the data_access entries of order and order_line;
// updateEnabled: whether the page's record_update action is enabled; fields: the order's field specs; productCode: what a
// new line adds
export function SaveOrder({ order, line, fields, access, lineAccess, updateEnabled, productCode, onClose }) {
  const queryClient = useQueryClient();
  const [opened] = useState({ order, line }); // the copies whose tokens are sent, whatever the lists reload
  const [lineValues, setLineValues] = useState(line);
  const [newLines, setNewLines] = useState([]);
  // The right and the field are both checked: an empty write_attributes lets every field through
  const canEditQuantity = canWrite(lineAccess, 'update') && canWriteField(lineAccess, 'quantity');
  const canAddLine = canWrite(lineAccess, 'create') && ['product_code', 'quantity'].every((name) => canWriteField(lineAccess, name));
  const close = (notice) => {
    setNewLines([]); // saved, so no longer among the unsaved ones
    onClose(notice);
  };
  const write = useRecordWrite('order', {
    onSuccess: (res) => {
      const dropped = fields.filter((f) => res.notWritten.includes(f.name)).map((f) => f.label || f.name);
      close(dropped.length > 0 ? notSavedText(dropped) : undefined);
    },
    // A stored new line means an earlier try was saved whole; with no new line the answer is false, without a read
    onError: async () => {
      if (!(await wasSaved('order_line', newLines[0]?.id))) return;
      queryClient.invalidateQueries({ queryKey: ['records', 'order'] }); // again: the save can finish after the hook's refresh
      close(ALREADY_SAVED);
    },
    // The hook refreshes the order lists only; the lines are read again here, after a failure too
    onSettled: () => { queryClient.invalidateQueries({ queryKey: ['records', 'order_line'] }); },
  });
  // The line's UUID is made here, once, and kept with it: a repeated save is refused, never a second line
  const addLine = () => setNewLines([...newLines, { id: newRecordId(), data: { product_code: productCode, quantity: 1 } }]);
  // RecordForm passes every value: only those that differ from the copies are sent
  const save = (values) => {
    const orderChanges = changed(values, opened.order);
    const lineChanges = changed(lineValues, opened.line);
    const lines = newLines.map(({ id, data }) => (
      { _parameters: { operation: 'insert', core_record_id: id, source_record_ref: null }, _data: data }));
    if (Object.keys(lineChanges).length > 0) {
      lines.push({
        _parameters: { operation: 'update', core_record_id: opened.line.id, version_token: opened.line.version_token, source_record_ref: null },
        _data: lineChanges,
      });
    }
    if (lines.length === 0 && Object.keys(orderChanges).length === 0) { onClose(); return; }
    write.mutate({
      parameters: { operation: 'update', core_record_id: opened.order.id, version_token: opened.order.version_token },
      data: { ...orderChanges, _expands: lines.length > 0 ? { order_line: lines } : undefined },
    });
  };
  return (
    <Stack>
      <TypedInput field={QUANTITY} value={lineValues.quantity} onChange={(quantity) => setLineValues({ ...lineValues, quantity })}
        disabled={!canEditQuantity} title={canEditQuantity ? undefined : NO_PERMISSION} />
      {newLines.map(({ id, data }) => <Text key={id}>{data.product_code} × {data.quantity}</Text>)}
      <GatedButton allowed={canAddLine} disabled={!productCode || write.isPending}
        leftSection={buttonIcon('add')} onClick={addLine}>Add line</GatedButton>
      {write.isError && <Alert color="red">{writeErrorText(write.error, 'The order was not saved.')}</Alert>}
      <RecordForm fields={fields} initial={opened.order} canEdit={(name) => canWriteField(access, name)} onSubmit={save}
        onCancel={() => onClose()} submitLabel="Save order" submitAllowed={updateEnabled && canWrite(access, 'update')} busy={write.isPending} />
    </Stack>
  );
}
```

## Wildcards and cached access

- Search text sent in a `like` filter reads `*` and `?`, and `%` and `_`, as wildcards, also when the user types them, ignoring case, a backslash making the character after it literal, though `\*` and `\?` match a literal `%` and `_` (§5, §10.4). The stock search sends `{ like: '*<text>*' }`.
- A plain string filter value holding `*` or `?` is a pattern too (`*` any run of characters, `?` one character), matched as `like` matches it (§5.1): a value the user types into an equality filter can match more than itself.
- Data-access results are cached for up to 15 minutes, so a change to the rules can take that long to apply (§3.3).

## Start calls

`runWorkflow`, `runScript`, `invokePrompt`, `runProcessAction`, `runReport`, `startReport` and every write run from an event handler or `useMutation`, never inside `useQuery`: queries are retried and refetched, and no start has an idempotency key, so a repeat is a second run (the §10 intro table's "Idempotent" column and each start call's *Idempotency.* line, F20). Their waits and follow-ups are in `endpoints.md`, "Async starts".

## Scripts and workflows a page starts

- **As a service account (F7, D-348).** An item the design runs as one is started with `runAsVariable`, the slug of the Pivotly variable `<app_slug>-run-as-<name>`: `runScript(slug, { paramInputs, runAsVariable })` or `runWorkflow(slug, data, { runAsVariable })`. The helper reads the account's id at each run (`getRunAsId`, `api/variables.js`) and sends it as `run_as_id`, or throws, never running the item as the person.
- **A refusal of the account** is a code starting `RUN_AS_` (§3.4); `ACCESS_DENIED`, except with the message `You don't have access to this item.`, which is about the person (§10.17); and, when `runAsVariable` is passed, a script's 500 `Failed to queue Python job` (§10.14) or a workflow's 409 `NOT_PUBLISHED` (§10.17), which an account without the access grant also gets; with no code, the message takes its place. The page checks for these first, before `writeErrorText`, which answers a 403 with its permission message (D-383), and shows: "This action runs as a service account that refused the run (<code>). Ask a Pivotly administrator to check the account and your delegation to it."
- **A script's result** is the JSON it printed: read it with `scriptOutput(job)` (`api/scripts.js`), from `runScript`'s `job` or what `followScriptJob` returns. It throws when the script failed (the call can still answer 200) or printed anything else (F7, D-356). Its sample goes in `preview.js` `scripts[<script slug>]`.
- **A request instead of a run (F7, D-349, D-382).** When the script runs after a save (`selection-and-gaps.md`, "Runs that use a connection or a secret", (a)), the page inserts the request from a component of its own, never `RecordCrud` or `GenericPage`: its form has only what is asked and sends `status` `requested` itself. Its list shows the `status` and the result and is reloaded, and shows a request that outlasts the script's time limit as not finished, as that section says (D-379).

```jsx
import { Alert, Button, Text } from '@mantine/core';
import { useMutation } from '@tanstack/react-query';
import { followScriptJob, runScript, scriptOutput } from '../pivotly/api/scripts';
import { writeErrorText } from '../pivotly/access';
import { buttonIcon } from '../components/ButtonIcon';

// The account was refused, not the person
const accountRefused = (e) => /^RUN_AS_/.test(e.code || '') || e.message === 'Failed to queue Python job'
  || (e.code === 'ACCESS_DENIED' && e.message !== "You don't have access to this item.");
const runErrorText = (e) => (accountRefused(e)
  ? `This action runs as a service account that refused the run (${e.code || e.message}). Ask a Pivotly administrator to check the account and your delegation to it.`
  : writeErrorText(e, 'The rate could not be read.'));

export function ShippingRate({ orderNo }) {
  const rate = useMutation({
    mutationFn: async () => {
      const run = await runScript('shipping-rate', {
        paramInputs: [{ name: 'order_no', value: orderNo, data_type: 'text' }], runAsVariable: 'app-orders-run-as-shipping-rate' });
      if (run.skipped) throw new Error('Try again later.');
      return scriptOutput(run.completed ? run.job : await followScriptJob(run.jobId));
    },
  });
  return (
    <>
      <Button leftSection={buttonIcon('refresh')} onClick={() => rate.mutate()} loading={rate.isPending}>Get shipping rate</Button>
      {rate.isSuccess && <Text>{rate.data.amount}</Text>}
      {rate.isError && <Alert color="red">{runErrorText(rate.error)}</Alert>}
    </>
  );
}
```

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

- Every picklist is read through resolve (D-304). A static one loads whole, with `usePicklist(slug)`: resolve returns its published values in their order (`picklist.md` §10.1, F20).
- Only an app whose `surface.json` has `"picklist_values": true` reads a static picklist's published values (`/values`, §10.26) first, then resolve when that read fails or is empty. A new app never sets the key; only F19's picklist `decision`, for an app built before D-304, does (`amend.md`, "Apps built before the permission rules").
- A dynamic picklist's field spec is marked `"dynamic": true` and carries its `source` from Phase 0 (`{ "type" }`, and for `domain_query` also `domain`, `value_attribute` and `label_attribute`); it loads page by page (F36). In page code it goes through `LazySelect`, `useLazyOptions` and `useOptionLabels`, never `usePicklist` with a search (F20).
- `usePicklist` keys (`picklistKey`): `['pklOptions', slug]` with no parameters, no search and no `dynamic` (or `searchable`) flag (empty parameters count as none); the flag adds `'resolve'`; parameters or a debounced search term take its place: `['pklOptions', slug, parameters, search]`. So a resolve-only load never shares an entry with a `/values` load (made only by an app that kept that read, D-304), and a parameterized list fetches again when its parameters change (F20).

| Load error | What shows |
|---|---|
| `usePicklist`, any failure (401, 403, 409 …, the resolve's own failure) | its error state, never an empty list; it has no fallback (F20) |
| `usePicklist`, answered but empty | no options |
| Stock form and table, field with an `optionsSource` | silent fallback to the `optionsSource`, no error; a failing `optionsSource` leaves the select empty but usable. The fallback is kept in its own cache entry (`picklistOptionsKey`, D-30), so its options never reach `usePicklist`, which shows its error state |
| Stock form, lazy field (F36) | never uses `optionsSource`: "No matches" for an empty answer, "The options could not be loaded" for a failed one |
| Stock table labels | fall back to the `optionsSource` |
| Field without an `optionsSource` | no error either: the form's select stays empty and the table shows the raw values. A page that must show a failed load uses `usePicklist` |

- A picklist field without an `optionsSource` is keyed as `usePicklist` keys the same load: the table and the form's preloaded select share the entry only with a `usePicklist` call that loads the same way (same parameters, search and `dynamic` flag) (F20, D-30).
- The helpers log every failure (`console.warn` with slug, status and code) (F20).
- Claims, on the services role (F40, D-303): `picklist.resolve` for every picklist (`picklist.md` §3); `picklist.view` too (§10.26) only in an app that kept the published-values read (D-304).

## FK labels

- An fk field: `{ name, fk: { targetDomain, valueField, labelField, system } }`; `valueField` defaults to `id` and `system` to `core`; `target_domain` and `domain` are also read for the target (F20, `options.js`).
- Labels come from one filtered read of the target domain for the ids on the page, one cache entry per target domain, system, value field, label field and set of ids, shared with the stock table (`useFkLabels`, F20). A failed lookup shows the raw ids.
- An fk select pages lazily (see "Lazy option lists" below).

## Multi-tenant domains

- Core Data read and write ignore `X-Tenant-Id` (§10.3, §10.4). A domain whose schema has `multi_tenant: true`, or whose FK targets one, is listed in `surface.json` `multi_tenant_domains`, and the helpers add `tenant_id` to every Core Data call on those domains, and on those only; page code never passes it (F20). On other domains a tenant changes which roles count and which reference-key generator an insert default uses (`core-data.md` §3.3, §6.4, F20).
- `verify` fails page or layout code that sets `X-Tenant-Id`, uses `tenantHeaders()` or passes `tenant_id` (F20). A listed domain with no tenant baked fails the build and `verify`; gap analysis raises it first (F7, D-24).
- The baked tenant, when it is baked and which calls carry it: `baked-values.md`, "The tenant" (P3).
- A domain in `multi_tenant_domains` is read without gating on resolve's `data_access`, which counts no tenant role: `GenericPage` and the shell reads never gate on it, and the read decides (rows, none, or a refusal shown as an error) (F20, F29).

## Data views

- A data view returns every row unless it is read in pages: `executeView(slug, parameters, { limit, offset, countMode, filters })` and `useView(slug, parameters, { limit, offset, countMode, filters })` take `limit` (1–1000), and only with it `offset` and `countMode` (without `limit` both are dropped and the whole view is read, §10.25), then return `hasMore` and `total`, which is null unless `countMode` is `exact`, `estimate` or `auto` (a view's default is `none`, unlike a record list's `exact`, §10.25); a whole view larger than the deployment's whole-view limit is refused with `DATA_VIEW_TOO_MANY_ROWS`, so a view that backs a list pages (§10.25, §5, D-118, D-119). Both also take `filters` (column → condition, as §5.1), sent with or without `limit`, for a view-backed view only: a function-backed view refuses them (400 `DATA_VIEW_FILTERS_NOT_SUPPORTED`) and is narrowed through its declared parameters, and an unknown operator is refused (`DATA_VIEW_FILTERS_INVALID`) (§10.25, D-281). A view that declares `p_limit` and `p_offset` receives `limit` and `offset` in them, never from `parameters`, and reports `hasMore` on every full page with `none` and `estimate`, so its last page may be followed by an empty one (§5).
- A view's rows are read with the access of the data group it was published for, not the caller's access to the domains under it, and no tenant reaches the call; the caller needs a read right on the view (no permission code is checked; `X-App-Slug` picks the `app` roles that count for it), and gets only the output columns they may read and, on a view that is not function-backed, only the rows the row rules of their own grants on the view allow (§10.25, F20, D-249). A badge or aggregation shows what the view selects, not what this user may see.
- A parameter narrows the rows but is not access control (§10.25, F20).

## Record ids and selects

- Read rows carry the record id as `id` (§10.4).
- Write responses carry it as `meta.core_record_id` (§10.3; null for a bundle, and so for a record with child records, `core-data.md` §10.1, D-318); updates and deletes send it as `parameters.core_record_id` (§10.3), and a create sends the UUID page code made for it (D-327).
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
- An event rule on these files matches on the domain or the file category, or with a condition that `file.logical_name` contains a value (upper and lower case count; there is no "starts with", `event-rule.md` §6.4), never on an exact name (D-354).

**A new record's file (D-341)** is uploaded only after the save succeeded or `wasSaved` found the record, and a failed upload is retried on its own, never with a second create: an upload to a record that isn't there stores the file and then fails (`core-data.md` §10.5).

**A failed upload (D-328)** can still have stored the file (`core-data.md` §10.5):

- When no answer came, or a server failure, the helpers look for the file on the record and return its list row as if the upload had answered.
- An error with `recordGone` means that the record was missing or deleted: the page says "The file was not attached, because this record no longer exists." and refreshes its list (the stored file stays). `recordGone` comes before `removedFirst` (below): no retry is offered, since each try stores another file.

**Removing and replacing (D-129).**

- A page whose domain the design gate lets remove attachments shows a remove control on each list row through `GatedButton` on `attachment.delete` (D-100: disabled with the permission message, never hidden), confirmed in a `ConfirmDialog` ("Remove <shown name> from this record? If the file is also attached to other records, it can be removed there too.", `core-data.md` §10.8, D-320).
- It calls `removeAttachment(row.fileId, row.domain, coreRecordId)` with the list row's own `fileId` and `domain` exactly (another domain, letter case included, answers 200 and removes nothing, §10.13), then reads the record's list again; a 404 is shown as already removed (§10.13).
- Replace is confirmed first ("The current <shown name> is removed before the new file is uploaded. If the file is also attached to other records, it can be removed there too.", `core-data.md` §10.8, D-320), then `replaceAttachment(row, coreRecordId, file, options)` removes the old attachment and uploads the new file with `uploadAttachment()`'s options: there is no replace call, and a second live file of the name is refused, while a removed file's name no longer counts (§10.10, §10.13).
- When the upload then fails, the error carries `removedFirst`: without `recordGone`, the page says the old file is already removed and keeps the picked file so the user can retry the upload. A duplicate-name 500 there (`isDuplicateName()`) means an earlier removal whose file delete failed left the file in place (§10.13), so the page offers the `nextFreeName()` notice instead of a retry.
- `attachment.delete` goes on the app's services role only (D-308), and only when a page of that domain removes or replaces attachments: the call checks only that permission (§10.13), so a holder can remove any attachment whose ids it knows, which F40's attachments `decision` says (`design-gate.md`, "Who uses the app: roles and data access").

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
- `GenericPage` takes each page's typed fields and search field (else its first text field) from `src/pivotly/pageFields.json`, keyed by `page_slug`, in live and preview mode alike (F20, D-49). An entry holds `fields` (each `{ name, label, type, required, default, input, format, picklist | options | fk | optionsSource }`), `searchField`, and may also hold `"detailPage"`, `"formPage"`, `"form"` (see "Permission gating" below) and `"actions"` (each action's button label, keyed by `action_key`, D-290).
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

**Refused writes.** A single record's write refused by data access or row rules shows the same sentence (`writeErrorText`, `isForbidden` from `src/pivotly/access.js`), never which check failed (F20). `isForbidden(errorOrResult)` returns a boolean; `writeErrorText(errorOrResult, fallback)` returns the sentence for a refusal, the sentences below for the failures named there, else the failure's own text. `isForbidden` matches the codes `DATA_ACCESS_DENIED`, `insert_access denied`, `update_access denied`, `delete_access denied`, `purge_access denied`, `upsert requires insert and update access` and `ROW_SCOPE_DENIED` at any status (`DATA_ACCESS_DENIED` and `ROW_SCOPE_DENIED`: §10.3 and `core-data.md` §10.1 give them 403; neither doc lists the other five, A-31, D-280); a read refused by data access, `READ_ACCESS_DENIED` (400 with the generic code `P0001`, §10.4; a list shows the sentence in place of its rows); and any other 403 except `domain disabled`.

Every other failure, a disabled domain included, keeps its own text, except `FWW_LOCK_REQUIRED`, `BUNDLE_FAILED` and `COMPOUND_FAILED`, which show the sentences in "Versions, changed fields and child records" above (D-315, D-318; a refusal by data access or row rules inside a bundle or a write with child records answers one of the last two, `core-data.md` §10.1), `Record changed (subversion mismatch)`, which shows that of `FWW_LOCK_REQUIRED`, and a taken unique value (`23505`, as the code or inside the message), which shows "Another record already has one of these values, and it must be unique." (D-327, D-335). The text is shown inside the open dialog when the write came from it (a Save's), and on the page for a refused Delete, since its confirmation closes; closing the dialog clears it (F20).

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

**Button text** (D-290) is always a readable label, never an `action_key`, a slug or another code: `RecordCrud` and `GenericPage` take it from the page's `pageFields.json` `"actions"` through `actionLabel` (`src/pivotly/format.js`), which, for a key with no label, makes the key readable (`edit_item` → "Edit item"); a page written by hand labels every button from the design the same way.

The title's words stay as they are. A record action on a page whose domain source the user cannot read never gets the second title: that page gets `RecordCrud`, with Edit and Delete showing the permission message (F20, D-100).

## Core Data required parameters

| Call | Required parameters |
|---|---|
| Read (§10.4) | `domain` (non-empty); `system` (`core` unless the domain uses another; the helpers send `core` when it is omitted); `tenant_id` on a multi-tenant domain, added by the helpers |
| Write (§10.3) | `domain`, `system`, `operation`, `latency` (the helpers send `synchronous` when it is omitted); `core_record_id` for updates and deletes; page code also sends a new record's own (F20, D-327) and the `version_token` it read on an update or upsert (F20, D-315) |

`system` must be a string (§10.4); on a read an empty one is checked as `core` on a domain open to all systems and refused with 400 on a domain with per-system access (`core-data.md` §10.2). The helpers also fill `parameters.app_slug` (§10.3, §10.4).

## Persistent dialogs

Modals that hold input do not close on an outside click (`closeOnClickOutside={false}`; only the X or Cancel closes them, and neither while a save runs, D-333) (F20). Confirmations are in-app dialogs: a delete runs only after `ConfirmDialog`, never `confirm` (P9).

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

**Preview.** `resolvePicklist` searches and pages the sample options, a browse without a search only when it sends a `limit` (a simplification: the real call ignores `limit` there except for a `data_view` source), and `coreDataRead` filters and sorts the sample rows.

**`verify`** (F15):
- fails page or layout code that calls `resolvePicklist` directly;
- unless `surface.json` has `"picklist_values": true`, fails any file outside `src/pivotly/` that reads `/values` or calls `getPicklistValues` (D-304), and warns on that key when it is set;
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

**Permissions.** `report.execute` for every run, held through the app's services role (§3.3, §3.4; F40, D-303), and, for the run to be recorded (and followed with `startReport` / `followReportRun`), the person may view and execute the report itself (a report given Run As: the account, below), decided with no app, where an access grant on the report from any of their roles decides first and, when none decides and the report is not restricted, `report.view` and then `report.execute` count only from platform roles, assigned directly with no app and no tenant or held through a user group (§10.21, §3.3): so each report the pages run gets an access grant (view and execute) on the `app` role (F40, D-126) (except a report given Run As, below); a report with a `data-view` source needs a read right on the view for the identity the report runs as (no permission code is checked for a data view, §10.21, §10.25), decided in the run's tenant with no app context (§10.21, F40; `baked-values.md`, "The tenant"). A report is not a page data source (`app_page` `data[]` takes `domain`, `view` or `file_set`) and not an action type, so the page resolve says nothing about it. `checkMyPermission` returns a boolean: `false` for the endpoint's `isAuthorized: false` (§10.20).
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
| Data view | as the Run As account, else the caller, read like a whole-view run: that identity's read right on the view decides (none refuses the source; unreadable output columns are left out), in the run's tenant with no app context; no permission code is checked; a view over the whole-view row limit fails the source (a queued run records `EXE.SOURCE_FAILED` with the message `Data view "<slug>" returns more than <max> rows, …`, §10.22, §10.25; a waited one answers 400 `DATA_VIEW_TOO_MANY_ROWS`, the source named in its message, `report.md` §10.1); the view reads its rows with the access of the data group it was published for, and that identity's data access on the view then decides what is returned (§10.25) |
| Record | the user's data access, evaluated with the run's tenant and no app unless the source maps an `app_slug`: direct platform roles assigned with no app and no tenant count, and every role held through a user group counts, so its domain's Read goes on the `app` role's data group, with the `app` role held through the user group; a record source on a multi-tenant domain maps `app_slug` from the report's `app_slug` parameter with P3's guards (an `enum` of the apps' slugs, and `required` or a `default` from it), `"parameterMapping": { "app_slug": "{{parameters.app_slug}}" }` (`report.md` §6.6, §6.7), each page sending the baked slug, and its Read stays on the `tenant` role, never on the `app` role, where it would apply in every tenant; platform roles do not count for it, so a script or workflow job that runs such a report as a service account needs that app's `tenant` role for the run's tenant (§10.21, §6.6; P3, F40, D-126); the Technical Design's §4 records each such source's parameter, `enum` and mapping; a 400 `Parameter validation failed` whose `parameterErrors` name `app_slug` means the page sent none or a slug outside the `enum`; a run without a tenant fails that source (`TENANT_REQUIRED` in `EXE.SOURCE_FAILED`, §10.22, §10.4) |
| Script | unless the report is given Run As (below), its script gets an access grant on the `app` role and F7's default Run As `decision`, since the source is queued like a script run, as the script's default Run As account when it has one, otherwise as the user, and refused the same way when that identity may not view and execute the script, decided with no app and the run's tenant, where an access grant counts from every role that identity holds directly or through a user group with no tenant or the run's, whatever the app, and a permission code only from platform roles assigned with no app and no tenant (§10.21, §3.3; F40, D-120, D-126) |

Any failing source fails the run (§10.21).

**Run As (D-248).** For a report whose data every app user may see and none of whose sources maps `app_slug` (P3: such a source reads through the app's `tenant` role, which the account never holds), the design gate's report `decision` also offers Run As in place of the user-group path, which stays the default (`design-gate.md`). The page passes `ReportView` the slug of a Pivotly variable, `<app_slug>-run-as-<name>`, as `runAsVariable`; `ReportView` reads it with `getVariable` at each run and sends the id as `run_as_id` (§3.4, §10.21), and the report's sources then read as that account (§10.21, §6.6). A report given Run As is run only through `ReportView`'s `runAsVariable`, never through a page's own `runReport` or `startReport` call.
- **The id** is an internal value (P17 point 6, D-116): set by each environment's administrator, recorded in LLD-2's values table, with `variable.view` on the services role (F40, D-303).
- **The account** is a service account (`RUN_AS_INVALID` otherwise), made for this report alone (never one a schedule, script, workflow, event rule or another report runs as, and never an existing account: every app user is delegated to it), one per environment. Its own tenant is the one recorded when the account is created or updated (§3.4), and the account is made with none (`roles-permissions.md` §10.2, §10.3 take none), so it passes for any tenant (§3.4); in a multi-tenant app its data group's Read is the only bound, so a data-view source over a multi-tenant domain gets a row rule on the run's tenant on that data group, or the design gate records that every tenant's rows are shown (TD §10); a function-backed view always takes the record, since row rules are not applied to it (§10.25, D-398).
- **Its role.** A `platform` role of its own, assigned only to it with no app and no tenant (as F40's scheduled-run role, D-122), holding `report.execute` (asked of the account, `RUN_AS_NOT_AUTHORIZED`, §3.4), the access grant on the report (view and execute: the run is recorded for the account, §3.3, so it is on that role, not on the `app` role; without it the run is refused with `22023` or `ACCESS_DENIED`, §10.21) and, for a script source, the grant on its script, what that script needs (F40, D-350) and the rights on what it reads and writes (it runs as the account, §10.21; F7's default Run As `decision` does not apply to it); that role's data group holds Read on exactly the report's data-view sources and record-source domains, and the rights a script source needs on each domain it reads or writes. The account never holds the app's `app` or `tenant` roles.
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
