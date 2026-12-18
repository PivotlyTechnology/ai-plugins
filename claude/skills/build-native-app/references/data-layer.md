# Data layer: page code over the scaffold helpers

Read when writing page code. Pages call the shipped helpers in `src/pivotly/` (`api/`, `hooks.js`, `access.js`, `options.js`, `lazyOptions.js`, `format.js`) and the stock components in `src/components/`; where this file and a helper differ, the helper is right (K-09, F20).

## Buttons: icon and label

1. Every button in page code, and every example here, carries `leftSection={buttonIcon('<action>')}` (`src/components/ButtonIcon.jsx`, F35, D-102). It shows an icon only in generate mode (`src/pivotly/design.json` `"buttonIcons": true`); in the other build modes it returns nothing and the button stays as the design draws it. A name whose first word names an action only on its own (`close_order`, `back_order`, `next_stage`) gets no icon, so pass the closest action word (`confirm`, `approve`, `save`).
2. Its text is a readable label from the design, never an `action_key`, a slug or another code (D-290). An action's button takes `actionLabel(action, labels)` from `src/pivotly/format.js`, with `labels` the page's `pageFields.json` `"actions"`; a key with no label is made readable (`edit_item` → "Edit item"). `RecordCrud` and `GenericPage` do this; a page written by hand labels every button from the design the same way (F20).

```jsx
<GatedButton allowed={closeAction?.enabled === true} leftSection={buttonIcon('confirm')} onClick={() => setConfirming(true)}>
  {actionLabel(closeAction, labels)}
</GatedButton>
```

## Hooks, cache keys and stale times

Pages fetch through `src/pivotly/hooks.js` (or inline `useQuery` / `useMutation` over the `api/` helpers) (F20, K-09).

| Hook | Gives | Query key | Stale |
|---|---|---|---|
| `useDomainList(domain, params, opts)` | `{ rows, total, hasMore, meta }`; `params`: `system` (`core`), `page` (1-based), `pageSize` (100), `filters`, other read fields | `['records', domain, system, page, pageSize, filters ?? null, rest]` | 30 s |
| `useView(slug, parameters, options, opts)` | `{ rows, total, hasMore, meta }`; see "Data views" below | `['view', slug, parameters]`; with `filters` alone `+ { filters }`; paged `+ { limit, offset, countMode, filters }` | 30 s, 60 s with `aggregation: true` |
| `usePicklist(slug, picklistSpec)` | a static picklist's options, loaded whole | `picklistKey`: `['pklOptions', slug]`; `['pklOptions', slug, 'resolve']` with `dynamic` or `searchable`; `['pklOptions', slug, parameters, search]` with either set | 5 min |
| `useFkLabels(fkField, ids)` | `{ id: label }` from one filtered read | `['fkLabels', targetDomain, system, valueField, labelField, ids]` | 2 min |
| `useRecordWrite(domain, { system, onSuccess, onError, ...opts })` | a mutation over `coreDataWrite`; rejects with a `PivotlyError` (status, code, body) | invalidates `['records', domain, system]` | — |
| `useLazyOptions(source, search)` | a lazy source's pages (`{ options, fetchNextPage, hasNextPage, … }`) | `['lazyOptions', …source, search]` | 1 min |
| `useOptionLabels(source, values)` | labels of values not loaded | `['optionLabels', …source, values]` | 5 min |
| `useShellDomainList` / `useShellView` | the layout's declared reads, with `allowed` | as `useDomainList` / `useView` | as those |
| `usePivotly()` (`PivotlyProvider.jsx`) | shell state: bridge status, the resolved app, claims, data access, actions, `retry`; no domain data | — | — |
| `useMe()` (`src/pivotly/useMe.js`) | `{ loading, me, notInIam, error }` | — | — |

`useMe()` is called by the default layout for the user's name and otherwise only where the design shows or uses the signed-in user; identity comes from `/me`, never from decoding the token (P8, §10.19).

The stock components key their own entries:

- `RecordCrud`'s list: `['records', domain, system, page, pageSize, search]`, 15 s, so a record list is not shared with `useDomainList` (30 s); every write refreshes both through the same `['records', domain, system]` invalidation (`hooks.js`, F20).
- Static picklist options: `picklistOptionsKey(field)`, 5 min, the same entry as `usePicklist` and `RecordForm` when the field has no `optionsSource`, so a plain static picklist is one fetch for all three (F20, D-30).
- A dynamic picklist's options are keyed by `useLazyOptions`, and its labels by the label lookup; the stock table's labels use `['optionLabels', slug, values]`, 2 min, never shared with `useOptionLabels` (F36).
- FK labels: the same key as `useFkLabels`, so a page and the stock table share them (F20).

Defaults for every query (`src/main.jsx`): stale 30 s, kept 5 min after last use, no refetch on window focus, no retry on a 4xx, one retry on a 5xx or a network failure (K-09).

## What a write refreshes and what stays stale

1. `useRecordWrite` and `RecordCrud` invalidate only `['records', domain, system]` (every list of that domain), after every write, a failed one included: it may be done although its answer was lost (D-322, D-334).
2. Views, FK labels, option labels and other domains' lists (child records) keep their cached data. Invalidate their keys in `onSettled` when the page shows them, so after a failure too (D-366). Never a blanket refetch (F20).
3. A queued write (latency `asynchronous` or `batch`, 202 with `meta.tx_id`) refreshes the lists before it has run: follow it with `followTransaction(meta.tx_id)` (`api/transactions.js`, claim `transaction.view`), and invalidate again once `status` is `complete`, when `result` gives the outcome (§10.3, §10.5).

## A skipped write

A 201 with `meta.skipped: true` wrote nothing (the values equal the stored ones, or every sent attribute was dropped as not writable). `coreDataWrite` answers it as `{ ok: false, skipped: true, code: 'SKIPPED' }`, with `error` "Nothing was saved: " and the platform's message, and `useRecordWrite` rejects with it: never report it as saved; show that text (§10.3, D-94).

## First-write-wins and the version token

1. A domain whose `default_conflict_resolution`, or an attribute whose `conflict_resolution`, has `code` `fww` (`domain.md` §6.2, §6.4) needs the record's current `version_token` on an update that sends such an attribute; without it the platform drops the attribute and still answers success (`core-data.md` §10.1). `coreDataWrite` sends `require_fww_lock: true` unless the call sets it, so the write is refused instead: 409 `FWW_LOCK_REQUIRED`, not saved, and `writeErrorText` shows "Someone else changed this record. Reload it and try again." (also for `Record changed (subversion mismatch)`) (F20, D-315).
2. Page code that updates or upserts a record sends the `version_token` it read with the record; each element of a bundle its own. A read returns it on a domain with `track_versions`, also when `select_cols` doesn't name it, unless it sends `force_meta: false` (`core-data.md` §10.2).
3. After a save of one record keep `meta.version_token` for the next save, or the token held when that is `null` (nothing changed); after a bundle or a write with child records read the records again, since the answer carries no versions (`core-data.md` §10.1).
4. `RecordCrud` sends the token of the row its form opened with. A page form keeps a copy of the rows it opened with, the record's and each existing child's, and sends their tokens, never the live list's: with a live row a second Save after the refusal would overwrite the other person's change unseen. After `FWW_LOCK_REQUIRED` the form is opened again from the reloaded rows (D-322); after `BUNDLE_FAILED` the user may first correct the values in the open form, which still sends its copies' tokens, and opens it again when the save is refused once more (F20).
5. A page's own Edit control is disabled while its list reloads, as `RecordCrud`'s is (D-324, D-330).
6. Which lists a write reloads: its domain's, after every write, a failed one included (D-334); a page that saves child records also refreshes the children's lists, in `onSettled` (D-322).
7. What a refusal shows: `writeErrorText` gives the permission sentence for a refusal by data access or row rules, the sentence above for `FWW_LOCK_REQUIRED`, F20's sentence for `BUNDLE_FAILED` and `COMPOUND_FAILED`, "Another record already has one of these values, and it must be unique." for a taken unique value (`23505`), and any other failure's own text (D-335); see "Permission gating" below.

The edit below, over `useRecordWrite` and `RecordForm`, sends the token and only the changed values:

```jsx
const changedOnly = (values, initial) =>
  Object.fromEntries(Object.entries(values).filter(([name, value]) => value !== undefined && value !== initial[name]));

const save = useRecordWrite('order', {
  onSettled: () => qc.invalidateQueries({ queryKey: ['view', 'dvw_order_totals'] }),
});

const onSubmit = (values) => {
  const data = changedOnly(values, opened);
  if (Object.keys(data).length === 0) {
    onClose();
    return;
  }
  save.mutate(
    { parameters: { operation: 'update', core_record_id: opened.id, version_token: opened.version_token }, data },
    {
      onSuccess: (res) => {
        const dropped = fields.filter((f) => res.notWritten.includes(f.name)).map((f) => f.label || f.name);
        onClose(dropped.length > 0 ? notSavedText(dropped) : null);
      },
      onError: (error) => setError(writeErrorText(error, 'The order was not saved.')),
    },
  );
};

<RecordForm fields={fields} initial={opened} onSubmit={onSubmit} busy={save.isPending}
  canEdit={(name) => canWriteField(access, name)}
  submitAllowed={updateAction?.enabled === true && canWrite(access, 'update')} />
```

## A write that fails offline

Offline a write fails at once and is never sent later (`src/main.jsx`, mutations with `networkMode: 'always'`, D-331): show its error and let the user save again (F20).

## Forms that read their own record

1. A form that reads its own record (a form page, or one opened by id) is its own component, mounted when it opens; in a dialog inside a page it has the record's id as its `key` (D-364).
2. Its read is made with `{ refetchOnMount: 'always' }` (the third argument of `useDomainList`): a row read less than 30 seconds ago is otherwise not read again. The option counts only when the component mounts, not when its id or `enabled` changes (D-364).
3. It shows its fields, and copies the row, once the read has succeeded and nothing is running or waiting: `isSuccess` and `fetchStatus === 'idle'` (D-377). `isFetching` false is not enough: offline the read waits with it false, holding no row, the old one or the previous record's, and a refused read has it false too. Until then the form shows that it loads, or why the read failed (`writeErrorText`).
4. A later reload never hides or rebuilds the open form: every failed save starts one (D-334), and the user's text and the error would be lost (D-337).
5. A row from a data view normally carries no `version_token`: the form reads the record from its domain by id when it opens and takes its values and token from that read (D-338).
6. While a save runs the form can't be closed, since the answer would close the form opened next: `RecordForm` disables Cancel (`busy`), and a page's own dialog ignores its close control (D-333).

The example in "Writes with child records" below does all six.

## Only what changed

An edit form sends only the fields the user changed, as `RecordCrud` does (D-319). `RecordForm` passes `onSubmit` every value, so page code sends those that differ from `initial` (D-323; `changedOnly` in "First-write-wins and the version token" above). A field the user may not unmask is read masked, and saving it back would replace the real value (`core-data.md` §3.3); an untouched field would undo someone else's change (`core-data.md` §10.1) (F20).

## Writes with child records

1. `coreDataWrite` sends a record with `_expands` as the only element of a bundle, so the record and its children are saved together or not at all; sent on its own, its children would be kept when the record is refused, and a second try would create them twice (`core-data.md` §10.1, D-316, D-318). As a bundle element, a main-record value that is exactly `${<scope>:<path>}` is read as a reference, not stored as sent (`core-data.md` §6.3.1, §6.3.2).
2. The answer has no record id: page code that needs a new record's id sends its own `core_record_id` (D-318). A refusal is 400 `BUNDLE_FAILED` without a reason, shown as "Nothing was saved, because one of the records was refused. Check the values, or reload if someone else may have changed them." (a refusal by data access or row rules inside it answers this or `COMPOUND_FAILED`, `core-data.md` §10.1).
3. A child starts with all of the parent's `parameters`, its `operation` and ids included (`core-data.md` §6.3.2), so page code writes each child as `{ _parameters, _data }`, its values in `_data`:

| Child | `_parameters` | `_data` |
|---|---|---|
| new | `{ operation: 'insert', core_record_id: <its own UUID>, source_record_ref: null }`; the UUID made with `newRecordId()` when the user adds the child, kept with it and never replaced (a child sent without one takes its parent's) | its values |
| existing | `{ operation: 'update', core_record_id: <its id>, version_token: <from its copy>, source_record_ref: null }` | what changed |
| removed | `{ operation: 'delete', core_record_id: <its id>, source_record_ref: null }` | `{}` |

4. A repeated save is then refused instead of creating a child twice; when the save succeeds the page takes each child out of its unsaved ones (`core-data.md` §10.1, D-321).
5. After a failed save with new children, `onError` asks `wasSaved` for the first of them: when it is there, the whole save went through, so the page closes the form and shows `ALREADY_SAVED` instead of the refusal (D-329).
6. The rights: each child's add, change and remove control checks `canWrite(<the child domain's entry>, 'create')`, `'update'` or `'delete'`, and each field `canWriteField`; Save checks the record action and the record's own `canWrite` (D-332). The children's lists refresh in `onSettled` (D-322); see "Fields the user can't write" below for skipped children.

```jsx
const NOTES = { name: 'notes', label: 'Notes', type: 'text' };
const QTY = { name: 'qty', label: 'Quantity', type: 'integer' };
const always = { refetchOnMount: 'always' };
const ready = (q) => q.isSuccess && q.fetchStatus === 'idle';
const lineInsert = (line) => ({ _parameters: { operation: 'insert', core_record_id: line.id, source_record_ref: null }, _data: line.data });
const lineDelete = (row) => ({ _parameters: { operation: 'delete', core_record_id: row.id, source_record_ref: null }, _data: {} });

// In the page: the dialog mounts the form only while open, keyed by the record's id.
<Modal opened={editId != null} closeOnClickOutside={false} title="Edit order" onClose={() => { if (!saving) { setEditId(null); } }}>
  {editId != null && <OrderForm key={editId} id={editId} access={orderAccess} lineAccess={lineAccess}
    updateAction={updateAction} onSaving={setSaving} onDone={closeWith} />}
</Modal>

function OrderForm({ id, access, lineAccess, updateAction, onSaving, onDone }) {
  const qc = useQueryClient();
  const order = useDomainList('order', { filters: { id }, pageSize: 1 }, always);
  const lines = useDomainList('order_line', { filters: { order_id: id } }, always);
  const [opened, setOpened] = useState(null); // copies taken when the form opened
  const [edits, setEdits] = useState({});
  const [lineEdits, setLineEdits] = useState({});
  const [added, setAdded] = useState([]);
  const [removed, setRemoved] = useState([]);
  const [error, setError] = useState(null);
  const [stale, setStale] = useState(false);
  const removedIds = new Set(removed.map((row) => row.id));

  useEffect(() => {
    if (opened === null && ready(order) && ready(lines)) {
      setOpened({ order: order.data.rows[0] ?? null, lines: lines.data.rows });
    }
  }, [opened, order, lines]);

  const save = useRecordWrite('order', {
    onSuccess: () => {
      setAdded([]);
      onDone(null);
    },
    onError: async (error, vars) => {
      const firstNew = vars.data._expands.order_line.find((c) => c._parameters.operation === 'insert');
      if (firstNew && await wasSaved('order_line', firstNew._parameters.core_record_id)) {
        onDone(ALREADY_SAVED);
        return;
      }
      setError(writeErrorText(error, 'The order was not saved.'));
      setStale(error.code === RECORD_CHANGED_CODE);
    },
    onSettled: () => {
      onSaving(false);
      qc.invalidateQueries({ queryKey: ['records', 'order_line', 'core'] });
    },
  });

  if (opened === null) {
    const failed = order.error || lines.error;
    return <Text c={failed ? 'red' : 'dimmed'}>{failed ? writeErrorText(failed, 'The order could not be read.') : 'Loading…'}</Text>;
  }
  if (opened.order === null) {
    return <Text>This order no longer exists.</Text>;
  }
  const reopen = () => {
    setOpened(null);
    setEdits({});
    setLineEdits({});
    setAdded([]);
    setRemoved([]);
    setError(null);
    setStale(false);
  };
  const lineUpdate = (row) => ({
    _parameters: { operation: 'update', core_record_id: row.id, version_token: row.version_token, source_record_ref: null },
    _data: changedOnly(lineEdits[row.id], row),
  });
  const submit = () => {
    const kept = opened.lines.filter((row) => lineEdits[row.id] && !removedIds.has(row.id));
    setError(null);
    onSaving(true);
    save.mutate({
      parameters: { operation: 'update', core_record_id: id, version_token: opened.order.version_token },
      data: { ...changedOnly(edits, opened.order), _expands: { order_line: [...added.map(lineInsert), ...kept.map(lineUpdate), ...removed.map(lineDelete)] } },
    });
  };
  const canEditLine = canWrite(lineAccess, 'update') && canWriteField(lineAccess, 'qty');

  return (
    <Stack>
      {error && <Alert color="red">{error}</Alert>}
      <TypedInput field={NOTES} label="Notes" value={edits.notes ?? opened.order.notes}
        disabled={!canWriteField(access, 'notes')} title={canWriteField(access, 'notes') ? undefined : NO_PERMISSION}
        onChange={(v) => setEdits((s) => ({ ...s, notes: v }))} />
      {opened.lines.filter((row) => !removedIds.has(row.id)).map((row) => (
        <Group key={row.id}>
          <TypedInput field={QTY} label="Quantity" value={lineEdits[row.id]?.qty ?? row.qty} disabled={!canEditLine}
            onChange={(v) => setLineEdits((s) => ({ ...s, [row.id]: { ...s[row.id], qty: v } }))} />
          <GatedButton allowed={canWrite(lineAccess, 'delete')} variant="subtle" leftSection={buttonIcon('delete')}
            onClick={() => setRemoved((s) => [...s, row])}>Remove line</GatedButton>
        </Group>
      ))}
      {added.map((line) => <Text key={line.id}>New line: {line.data.qty}</Text>)}
      <GatedButton allowed={canWrite(lineAccess, 'create')} variant="light" leftSection={buttonIcon('add')}
        onClick={() => setAdded((s) => [...s, { id: newRecordId(), data: { qty: 1 } }])}>Add line</GatedButton>
      <Group>
        <GatedButton allowed={updateAction?.enabled === true && canWrite(access, 'update')} disabled={save.isPending}
          loading={save.isPending} leftSection={buttonIcon('save')} onClick={submit}>Save</GatedButton>
        {stale && <Button variant="default" leftSection={buttonIcon('refresh')} onClick={reopen}>Reload the order</Button>}
      </Group>
    </Stack>
  );
}
```

## Fields the user can't write

1. The platform drops a field the user can't write without an error (`core-data.md` §3.3), so a form disables each field `canWriteField(access, name)` refuses, with the permission message: `RecordForm`'s `canEdit`; `access` is the domain's `data_access` entry from the page resolve. A field page code draws itself passes `disabled` to `TypedInput`, since a number field's arrows still work inside a disabled fieldset (D-325).
2. After a save of one record whose answer still has names in `notWritten`, the page shows `notSavedText(labels)`, leaving out attributes sent only to look up a foreign key (`core-data.md` §6.3.3) (D-325).
3. `canWriteField` doesn't check an empty list, which is also what a user without any right gets, so the rights are checked as well: Save as in "Permission gating" below, and each child's controls with `canWrite` (D-332).
4. The answer of a bundle or of a write with child records doesn't say when one was skipped (`core-data.md` §10.1). The form disables each child's (or bundle element's) fields by its own domain's `data_access` entry, so a skipped one normally means that nothing in it had changed. That isn't certain for a multi-tenant domain, a domain without a `data_access` entry on the page, or access that changed after the page opened: there the page compares the records it reads again after the save with the values it sent and shows `notSavedText` for those that differ (a masked value can't be compared) (D-326).

## New records

Page code that creates a record sends its own `core_record_id`, a UUID made once with `newRecordId()` (`src/pivotly/api/records.js`) when the form opens, as `RecordCrud` does, so a repeated save is refused instead of creating a second record (`core-data.md` §10.1, D-327). Use `newRecordId()`, never the browser's own UUID call, which exists only over https and on localhost (D-344). After a failed create, ask `wasSaved(domain, id)`: when the record is there, close the form, refresh the lists and show `ALREADY_SAVED` (F20, D-327).

## Required yes/no fields

A required yes/no field starts as `false` on a new record, or as `true` when its field spec has `"default": true` (F13), and is always sent on a create, also when the user didn't touch it; without a value or a default the create is refused (`NOT_NULL`, `core-data.md` §6.4, §10.1, D-336). The one exception is in "Yes/no fields the user can't write" below.

## Uploads after a failure and on a new record

1. On a new record a file is uploaded only after the save succeeded or `wasSaved` found the record, and a failed upload is retried on its own, never with a second create: an upload to a record that isn't there stores the file and then fails (`core-data.md` §10.5, D-341).
2. A failed upload can still have stored the file (`core-data.md` §10.5, D-328). With no answer, or a server failure, the helpers look for the file on the record and return its list row as if the upload had answered.
3. An error with `recordGone`: the record is missing or deleted. The page says "The file was not attached, because this record no longer exists." and refreshes its list (the stored file stays). `recordGone` comes before `removedFirst`: no retry is offered, since each try stores another file (F20).

## Search patterns

Search text sent in `like` reads `*` and `?`, and `%` and `_`, as wildcards (`*` and `%` any run of characters, `?` and `_` one), ignoring case. A backslash makes the character after it literal, though `\*` and `\?` match a literal `%` and `_`, so a literal `*` or `?` can be matched only with `eq`; a pattern ending with a backslash answers 400 `22025` (§5, §10.4). The helpers send typed search as `{ like: '*<text>*' }`, so the user's own wildcards count.

## Plain string filters

A plain string filter value holding `*` or `?` is a pattern too (§5.1): to match such a value exactly, send `{ eq: value }`.

## Data-access cache

Data-access results are cached for up to 15 minutes per user, data set, system, app and tenant, so a change to roles, grants or rules can take that long to apply (§3.3).

## Start calls

Start calls (`runWorkflow`, `runScript`, `invokePrompt`, `runProcessAction`, `runReport`, `startReport`, writes) run from an event handler or `useMutation`, never inside `useQuery`: queries are retried and refetched, and no start has an idempotency key, so a repeat is a second run (the §10 intro table's "Idempotent" column, and §10.3's *Idempotency.* line) (F20).

## Scripts and workflows run as a service account

A script or workflow that uses a connection or a secret never runs as the person using the app; the design gives it a service account and one of these ways (F7):

1. **After a save (D-349)**, scripts only: the page inserts a request record (what is asked, `status` `requested`, room for the result) from a component of its own whose form has only what is asked and sends `status` `requested` itself, with the `status` and the result in its list (`RecordCrud` and `GenericPage` would offer them in the New form too, D-382); an event rule runs the script. The page shows the `status` and reloads its list; a request still `requested` or `in progress` well after the script's time limit (by `modified_at`) shows as not finished, saying the work may already be done and should be checked before asking again (D-379).
2. **Started by the page (D-348)**: `runScript` or `runWorkflow` gets `runAsVariable`, the slug of the Pivotly variable `<app_slug>-run-as-<name>`; the helper reads it at each run and sends the id as `run_as_id`, or fails, never running the item as the person (§3.4, §10.14, §10.17).
3. A refusal of the account (a code starting `RUN_AS_`, §3.4; `ACCESS_DENIED`, except with the message `You don't have access to this item.`, which is about the person, §10.17; and, with `runAsVariable`, a script's 500 `Failed to queue Python job`, §10.14, or a workflow's 409 `NOT_PUBLISHED`, §10.17; with no code, the message takes its place) is shown as: "This action runs as a service account that refused the run (<code>). Ask a Pivotly administrator to check the account and your delegation to it." The page checks for these first, before `writeErrorText`, which answers a 403 with its permission message (D-383).
4. A script prints its result once, as JSON; read it with `scriptOutput(job)` (`api/scripts.js`) from `job` when the run finished within the wait, or from what `followScriptJob` returns: a run that answered 200 can still have failed, which `scriptOutput` reports (D-356).

```jsx
const QUOTE_RUN_AS = `${APP_SLUG}-run-as-quote`;
const RUN_AS_TEXT = 'This action runs as a service account that refused the run (<code>). Ask a Pivotly administrator to check the account and your delegation to it.';

function runAsRefusal(error) { // only for a run given runAsVariable
  const code = error?.code || '';
  const message = error?.message || '';
  const refused = code.startsWith('RUN_AS_')
    || (code === 'ACCESS_DENIED' && message !== "You don't have access to this item.")
    || (error?.status === 500 && message.startsWith('Failed to queue Python job'))
    || (error?.status === 409 && code === 'NOT_PUBLISHED');
  return refused ? code || message : null;
}

const quote = useMutation({
  mutationFn: async () => {
    const res = await runScript('scr-order-quote', { paramInputs: [{ name: 'order_id', value: orderId, data_type: 'string' }], runAsVariable: QUOTE_RUN_AS });
    if (res.skipped) {
      throw new Error('The run was skipped. Try again in a moment.');
    }
    return scriptOutput(res.completed ? res.job : await followScriptJob(res.jobId));
  },
  onSuccess: setPrice,
  onError: (error) => {
    const refused = runAsRefusal(error);
    setError(refused ? RUN_AS_TEXT.replace('<code>', refused) : writeErrorText(error, 'The price was not worked out.'));
  },
});

<Button leftSection={buttonIcon('run')} loading={quote.isPending} onClick={() => quote.mutate()}>Get a price</Button>
```

## On-demand loading and the shell

1. A page loads its data when it mounts, through the hooks: no global store that loads whole domains, and cross-page freshness comes from invalidation (F20, K-09).
2. The shell reads no page data; what the layout shows comes only from declared shell reads through `useShellDomainList` / `useShellView`, as `frontend.md`, "The layout (`src/shell/Shell.jsx`)", says (F29, D-54).

## Paging and bounded reads

| Reader | Default page | Choice |
|---|---|---|
| `useDomainList`, `coreDataRead` | 100 rows | `pageSize` / `limit` |
| stock table `RecordCrud` | 25 | 10, 25, 50 or 100 |
| `GenericPage`'s read-only table | a domain's or a data view's first 25 rows, unpaged (a view is read with `limit: 25`) | none |
| attachment list | 10 (`pageSize` 1–100, `page` 0-based) | see "Attachments" below |

1. No read is unbounded: core-data read has no `all` option (unknown parameters are dropped) and its `limit` has no maximum (§10.4), so never an `all` and never a very large `limit`; `verify` catches only `all: true` passed to `coreDataRead` (F20).
2. `total` is null with `count_mode: none`, or with `estimate` when no estimate could be made, and `auto` may give an estimate; the default is `exact` (§5.1, §10.4). Page on `hasMore` and show a count only when `total` is a number.
3. The stock table numbers its pages only when `meta.count_mode` is `exact`; otherwise it shows Previous / Next on `hasMore`, and an estimate as "about N" (F20).
4. Aggregations come from a data view, never a reduce over raw rows (F20).

## Page actions

A page resolve returns each action twice: as authored in `page.actions` (`action_key`, `action_type`, `slug`, `required_claim`) and as evaluated in `actions` (`{ enabled, action_key }`) (`app-page.md` §10.1). Read them through `pageActions(resolved)` from `api/resolve.js`, which joins them by `action_key` (no evaluated twin: `enabled` false); `GenericPage` does (F20).

## Server-side search

Search is server-side (`like` with `*` / `?` wildcards); only small static sets filter in the browser. `RecordCrud` searches its `searchField`; a select over a domain or a data view pages lazily and searches on the server (F20, F36).

## Picklists: static and dynamic

1. Every picklist is read through resolve (D-304); for a static one it returns the published values in their order (`picklist.md` §10.1). Each load needs `picklist.resolve` (`picklist.md` §3), and `picklist.view` too (§10.26) only in an app that kept the published-values read.
2. **`"picklist_values": true`** in `surface.json` makes static picklists read `/values` (§10.26) first, then resolve when that read fails or is empty. A new app leaves it unset; only F19's picklist `decision` sets it (D-304).
3. **Static**: `usePicklist(slug)` loads it whole; one fetch per slug with no parameters, no search and no `dynamic` (or `searchable`) flag (empty parameters count as none). The flag adds `'resolve'` to the key, and parameters or a debounced search take its place, so a resolve-only load never shares an entry with a `/values` load and a parameterized list fetches again when its parameters change (F20).
4. **Dynamic**: its field spec is marked `"dynamic": true`, with the `source` from Phase 0 (`{ "type" }`, and for `domain_query` also `domain`, `value_attribute`, `label_attribute`); in page code it goes through `LazySelect`, `useLazyOptions` and `useOptionLabels`, never `usePicklist` with a search (F36).
5. **Load errors**: a failed load (401, 403, 409 …, resolve's own failure) puts `usePicklist` in its error state instead of an empty list; an answered but empty picklist gives no options; the helpers log every failure. `usePicklist` has no fallback (F20).
6. **The stock form and table** (`RecordForm`, `RecordCrud`) alone use a field's `optionsSource`: a picklist field with no options, or whose load failed, falls back to it silently (a failing `optionsSource` leaves the select empty but usable), in its own cache entry (`picklistOptionsKey`), so its options never reach `usePicklist` (D-30). A lazy field never uses `optionsSource`: an empty answer shows "No matches", a failed one "The options could not be loaded". The table's labels do fall back. With no `optionsSource` neither shows an error: the select stays empty, the table shows raw values; a page that must show a failed load uses `usePicklist`. A field without an `optionsSource` shares the entry only with a `usePicklist` call that loads the same way (same parameters, search and `dynamic` flag) (F20, D-30).

## FK labels and the fk field shape

An fk field names its target as `fk.targetDomain` (`target_domain` and `domain` are also read): `{ fk: { targetDomain, valueField = 'id', labelField, system = 'core' } }`. Its labels come from one filtered read of the target per page of values (`useFkLabels`), one cache entry per target domain, system, value field, label field and set of ids, shared with the stock table; a failed lookup shows the raw ids. In a form it is a lazy select (see "Lazy option lists" below) (F20).

## The tenant on Core Data calls

The helpers add `tenant_id` (`DATA_TENANT_ID` from `src/pivotly/config.js`) to Core Data calls on the domains in `surface.json` `multi_tenant_domains` only; page code never passes it. On other domains a tenant changes which roles count and which reference-key generator an insert default uses (`core-data.md` §3.3, §6.4; F20). `verify` fails page or layout code that sets `X-Tenant-Id`, uses `tenantHeaders()` or passes `tenant_id`; a listed domain with no tenant baked fails the build and `verify`, and gap analysis raises it first (F7, D-24). Core Data read and write take app, tenant and system from `parameters` and ignore the headers (§10.3, §10.4, §6.6). The rule itself: `baked-values.md`, "The tenant" (P3).

## Multi-tenant domains and resolve's data access

Resolve's `data_access` counts no tenant role, so for a domain in `multi_tenant_domains` `GenericPage`, `canRead`, `canWrite`, `canWriteField` and the shell reads never gate on it: the read decides (rows, none, or a refusal shown as an error) (F20, F29).

## Data views

1. A data view returns every row unless read in pages. `executeView` / `useView` take `limit` (1–1000), and only with it `offset` and `countMode`; without `limit` both are dropped and the whole view is read (§10.25, D-118).
2. Paged, they return `hasMore` and `total`, which is null unless `countMode` is `exact`, `estimate` or `auto`, a view's default being `none`, unlike a record list's `exact` (§10.25, D-119).
3. A whole view over the deployment's limit (100,000 rows by default) is refused with `DATA_VIEW_TOO_MANY_ROWS`, so a view that backs a list pages (§5, §10.25, D-118).
4. `filters` (column → condition, as §5.1), with or without `limit`, only on a view-backed view: a function-backed one refuses them with 400 `DATA_VIEW_FILTERS_NOT_SUPPORTED` and is narrowed through its declared parameters; an unknown operator is refused with `DATA_VIEW_FILTERS_INVALID` (§10.25, D-281).
5. A view that declares `p_limit` and `p_offset` gets `limit` and `offset` in them, never from `parameters`, and reports `hasMore` on every full page with `none` and `estimate`, so its last page may be followed by an empty one (§5).
6. Unscoped rows: a view reads with the access of the data group it was published for, and no tenant reaches the call; the caller needs a read right on the view (no permission code; `X-App-Slug` picks the `app` roles that count) and gets only the output columns they may read and, on a view that is not function-backed, the rows their own grants' row rules allow (§10.25, D-249). A badge or aggregation shows what the view selects, not what this user may see; a parameter narrows rows but is not access control (F20).
7. No sort: rows come in the view's own order (§10.25).

```js
const open = useView('dvw_open_orders', {}, { limit: 50, offset: (page - 1) * 50, countMode: 'exact', filters: { region } });
```

## Record ids and Select safety

Read rows carry the record id as `id` (§10.4); write responses carry it as `meta.core_record_id` (§10.3; null for a bundle, and so for a record with child records, `core-data.md` §10.1, D-318); updates and deletes send it as `parameters.core_record_id` (§10.3). Select options never carry an undefined value (the option helpers drop them). A synchronous delete (also with `hard_delete: true`) that names `core_record_id` removes the record's attachments once it succeeds, and a failure there does not change the answer (§10.3), so a delete confirmation on a record with attachments says so (F20).

## Attachments

| Helper (`api/attachments.js`) | Does |
|---|---|
| `listAttachments(domain, id, { page, pageSize })` | one page (`page` 0-based, `pageSize` 1–100, default 10); `total` is `data.rowCount` (§5, §10.11) |
| `uploadAttachment(id, domain, file, { parentFolder, subFolder, tags })`, `uploadAttachmentBase64` | stores the file as `storedName()` (§10.10); needs only `attachment.create` |
| `downloadAttachment(row.fileId)` + `saveBlob(blob, displayName(row.logicalName))` | the file, saved under its shown name |
| `removeAttachment(fileId, domain, id)`, `replaceAttachment(row, id, file, options)` | see step 6 |
| `folderName()`, `uploadName()`, `storedName()`, `displayName()`, `attachmentNames()`, `nextFreeName()`, `isDuplicateName()` | names and folders, below |

1. **Folders (D-127).** `parentFolder` and `subFolder`: the file is stored in `<parent_folder>/<domain>/<sub_folder>` (§10.10), a path of folder names from the top level of the `fsl-local` storage location; each part matched by exact name, a missing level created on upload, with no folder call and no folder grant. Either may be left out; with neither, every record of the domain shares the domain folder. Each is text split on `/`, parts trimmed, empty parts dropped, at most 10 parts, none `.` or `..`, over 255 characters or holding `\` or a control character (400 otherwise, §10.10). A folder name built from data goes through `folderName()`, which turns `/`, `\` and control characters into `-`. Both folders are the user's choice at the design gate, per domain, recorded in LLD-1 §2: a parent folder or none (recommended `<app_slug> files`, the same on every upload, never the name of the package's base folder of `folders.md`: folders are matched by name, so a renamed folder starts a new chain, and record files would sit beside the `v<N>/` folders), and a sub-folder or none (for example one per record, named from record values through `folderName()`); a port offers the source's values. The storage location, picker and folder permissions follow `folders.md`.
2. **Names.** The helpers store every file as `<name>__<coreRecordId>.<ext>` (`storedName()`): a name must be unique among the live files of its folder (a repeat answers 500 `Failed to save file: ` followed by the database's own message, with no `error_code` and no `details`, §10.10, D-279), and the record id keeps records apart, so only the same name twice on one record clashes. Lists show `displayName(logicalName)`, which drops the suffix, and a download is saved under it.
3. **Before an upload** the page runs `uploadName()`: `"`, `\` and characters above U+00FF are removed, since the download sends the name unescaped (§10.12); `/` and control characters are removed and a name over 217 characters is cut before its extension, as precautions; nothing but an extension becomes `file`. When the result differs, the page warns first (which characters it removes, or that it shortens the name), shows the result and offers to upload it or rename.
4. **A name already there.** The page then reads `attachmentNames()` (every page of §10.11, each shown name mapped to its list row): a name already on the record gets a notice with an editable name prefilled from `nextFreeName()` (`<name> (2).<ext>`), all it offers under the design gate's `rename` (the default); under `rename or replace` (D-129) it also offers to replace the file. A 500 that `isDuplicateName()` recognises gets the same notice (§10.10).
5. **After a failure**: see "Uploads after a failure and on a new record" above.
6. **Removing and replacing (D-129).** A page whose domain the design gate lets remove attachments shows a remove control on each list row through `GatedButton` on `attachment.delete` (disabled with the permission message, never hidden, D-100), confirmed in a `ConfirmDialog` ("Remove <shown name> from this record? If the file is also attached to other records, it can be removed there too.", `core-data.md` §10.8, D-320). It calls `removeAttachment(row.fileId, row.domain, coreRecordId)` with the list row's own `fileId` and `domain` exactly (another domain, letter case included, answers 200 and removes nothing, §10.13), then reads the list again; a 404 is shown as already removed (§10.13). Replace, under `rename or replace`, is confirmed first ("The current <shown name> is removed before the new file is uploaded. If the file is also attached to other records, it can be removed there too.", D-320); `replaceAttachment` removes the old attachment and uploads with `uploadAttachment()`'s options: there is no replace call, and a removed file's name no longer counts (§10.10, §10.13). When the upload then fails, the error carries `removedFirst`: the page says the old file is already removed and keeps the picked file for a retry of the upload; a duplicate-name 500 there means an earlier removal whose file delete failed left the file in place (§10.13), so the page offers the `nextFreeName()` notice instead.
7. `attachment.delete` goes on the app's services role only, and only when a page of that domain removes or replaces attachments: the call checks only that permission (§10.13), so a holder can remove any attachment whose ids it knows, which F40's attachments `decision` says (D-308).
8. **Event rules** on these files match on the domain, the file category, or a condition that `file.logical_name` contains a value (upper and lower case count; there is no "starts with", `event-rule.md` §6.4), never an exact name (D-354).
9. A port's download-only report view and the report images (`assets[].fileId`, a file of one environment) follow "Reports" below (D-128).

```jsx
const remove = useMutation({
  mutationFn: (row) => removeAttachment(row.fileId, row.domain, recordId),
  onError: (error) => setError(error.status === 404 ? 'This file was already removed.' : writeErrorText(error, 'The file was not removed.')),
  onSettled: () => {
    setRemoving(null);
    qc.invalidateQueries({ queryKey: ['attachments', 'order', recordId] });
  },
});

<GatedButton allowed={canRemove} variant="subtle" color="red" leftSection={buttonIcon('delete')} onClick={() => setRemoving(row)}>Remove</GatedButton>
<ConfirmDialog opened={removing !== null} title="Remove file" confirmLabel="Remove" confirmIcon="delete" busy={remove.isPending}
  message={`Remove ${displayName(removing?.logicalName)} from this record? If the file is also attached to other records, it can be removed there too.`}
  onConfirm={() => remove.mutate(removing)} onCancel={() => setRemoving(null)} />
```

`canRemove` comes from `checkMyPermission('attachment.delete')`, which returns `true` or `false`.

## Typed inputs and display formatting

Form inputs and table display follow the attribute type, named as in `domain.md` §7.3 (`timestamp with time zone`, `time with time zone`, `serial`, …), mapped in `TypedInput.jsx` (which `RecordForm.jsx` uses) and `format.js`. Any other type (`interval`, `uuid`, network, geometric and range types) gets a text input whose value the write casts (a value that does not cast fails with 400, §10.3) and is displayed as returned (F20).

## GenericPage's field specs

`GenericPage` takes each page's typed fields and search field (else its first text field) from `src/pivotly/pageFields.json`, in live and preview mode alike (F13, D-49). A page that file does not list shows its source's `read_attributes` as text fields (`write_attributes` when the user cannot read the domain, for the New form) (F20). An entry may also name `"detailPage"`, `"formPage"`, `"form"` and `"actions"` (button labels).

## Permission gating

Opening a form and saving it are checked apart, from what the app and page resolves answered when the page loaded; only the domain's data access is enforced by the server, on the write (D-100).

1. **Forms declared.** Every form a page shows is declared in `surface.json` `forms[]` as `{ name, kind, modes, gated?, page? }`: kind `page` (its own detail page, named in `page`, F31), `modal` (the stock `RecordCrud` New / Edit dialog among them, D-109, D-110) or `inline`; modes `create`, `edit` or both. A name is lowercase letters, digits, `-` or `_`, starting with a letter or digit, unique on its page, and no two forms of the app may produce the same code; `check_surface.py` checks it on this app's pages only.
2. **A form page** opens for those who can see it: its opener is disabled when `pageVisible(app, <form page>)` (`src/pivotly/access.js`) is false, and its own Save reads its own page resolve, so its manifest carries the domain source and the `record_insert` / `record_update` actions for its modes.
3. **A gated modal or inline form** (`gated: true`, a design-gate `decision`, F40) has one `route` action per mode on its page: `action_key` `open_<form>_form_<mode>`, `slug` the form's name, `required_claim` `<page_slug>-<form>-form.create` or `<page_slug>-<form>-form.edit` (F17). `formGate(actions, pageSlug, form, mode)` answers `{ gated, allowed }` from that action's `enabled`; a form the user may not open has its opener disabled or, inline, the whole form (`RecordForm`'s `disabled`). An ungated form opens for everyone who can see the page. Form gates are never drawn as buttons (`isFormGate`).
4. **Save and Delete.** Save is enabled only when the record action (`record_insert` or `record_update`) is `enabled` and the page resolve's `data_access` entry for its domain allows `create` or `update` (`canWrite`); Delete only when `record_delete` is `enabled` and it allows `delete`. `canWrite` skips `multi_tenant_domains`: for such a domain only the action is checked, since resolve counts no tenant role and the write decides.
5. **Disabled, never hidden**, through `GatedButton` (`src/components/GatedButton.jsx`) with `allowed={false}` (`disabled` alone disables it for other reasons, without the message), whose message is, in these words: "You don't have permission to perform this action."
6. **A refused write.** A single record's write refused by data access or row rules shows the same sentence, through `writeErrorText` or `isForbidden`, never which check failed. `isForbidden` matches `DATA_ACCESS_DENIED`, `insert_access denied`, `update_access denied`, `delete_access denied`, `purge_access denied`, `upsert requires insert and update access` and `ROW_SCOPE_DENIED` at any status (doc §10.3 and `core-data.md` §10.1 give the first and last 403; neither lists the other five, A-31), a read refused with `READ_ACCESS_DENIED` (400 with `P0001`, §10.4; a list shows the sentence in place of its rows), and any other 403 except `domain disabled`. Every other failure, a disabled domain included, keeps its own text, except `FWW_LOCK_REQUIRED`, `BUNDLE_FAILED` and `COMPOUND_FAILED`, which show F20's sentences (D-315, D-318), and a taken unique value (D-335). A refused Save shows it inside its dialog, a refused Delete on the page (its confirmation closes); closing the dialog clears it.
7. **The stock table's domain source** is the one the record actions write to (their `slug`), else the first the user can read, else the first declared; `GenericPage` shows `RecordCrud` for a declared domain source, readable or not, when the page has `record_*` actions (F20).
8. **Wiring.** A page `GenericPage` renders wires its forms through its `pageFields.json` entry: its gated modal form must be the entry's `"form"` and its form page the entry's `"formPage"`; two gated modal forms, or a gated inline form, need the page's own component, which calls `formGate` (or passes `form` and `pageSlug` to `RecordCrud`). `GenericPage` passes `RecordCrud` `access`, `pageSlug` and `form`, and page code that uses `RecordCrud` passes the same.
9. **A user who cannot read the domain** (`data_access` `read` false) gets no list: New, which needs no record, still opens and saves by the rules above, while Edit and Delete, which need a selected record and so read access, are disabled with the permission message; the New form's fallback fields come from `write_attributes` instead of `read_attributes`.
10. **`verify`** fails app code (every source file under `src/` except the helpers in `src/pivotly/`) that writes a record through `coreDataWrite` or `useRecordWrite`, under any local name, without calling `writeErrorText` or `isForbidden` from `src/pivotly/access.js` (named, aliased or through a namespace import; a file whose writes another file reports carries `// pivotly-permission-exception: <why>`), and forms not wired as `surface.json` declares them on a page `GenericPage` renders, both ways. It warns on a `RecordCrud` without `access`, or with `form` and no `pageSlug`, and on a page whose own component declares gated forms but never calls `formGate` or passes `form` to `RecordCrud`. `check_surface.py` checks `forms[]` against the page manifests' `route` actions both ways (F15).

## Disabled action titles

Where nothing on the page can run an action, it is shown disabled with a title, in these words: "Non-record action — needs its run endpoint" for an action that is not a record action, and "Record action — needs a readable domain source on this page" for a record action on a page with no domain source; a page whose domain source the user cannot read gets `RecordCrud` instead, never that title (F20, D-100).

## Core Data required parameters

- **Read** (§10.4): `domain`, and `system` (`core` unless the domain uses another; the helpers send `core` when it is omitted). `system` must be a string; an empty one is checked as `core` on a domain open to all systems and refused with 400 on a domain with per-system access (`core-data.md` §10.2).
- **Write** (§10.3): `domain`, `system`, `operation` and `latency`; `coreDataWrite` fills `system` (`core`), `latency` (`synchronous`), `app_slug` (the baked slug) and `require_fww_lock` (`true`) when the call leaves them out, and `coreDataRead` fills `app_slug`, `limit` (100) and `offset` (0) the same way.

## Persistent dialogs

Modals that hold input do not close on an outside click (`closeOnClickOutside={false}`, as `RecordCrud` and `ConfirmDialog` do), and their close control is ignored while a save runs (F20, D-333).

## Lazy option lists

1. **What is lazy.** A select whose options come from a domain or a data view loads lazily (`src/pivotly/lazyOptions.js`, `src/components/LazySelect.jsx`): a dynamic picklist, an fk field and an `optionsSource` of kind `domain`, in the stock form (`RecordForm`, a multi-select with `multiple`) and in page code through `LazySelect` or `useLazyOptions(source, search)` (re-exported from `hooks.js`, the source from `lazySource(field)`). A picklist loads lazily when its field spec marks it `"dynamic": true` or `"searchable": true`, gives it `parameters`, or names a `source` whose `type` is not `static` (D-63).
2. **What loads whole**: static picklists, static options and a data-view `optionsSource` (`usePicklist`, `loadOptions`).
3. **Paging.** Nothing loads until the select opens; then 50 options at a time (`OPTION_PAGE`), the next page when the list scrolls near its end, until a page comes back short. The debounce (250 ms in `LazySelect`) and the helpers' page size (100 rows; the API's own default is 25, §10.4) are the scaffold's values, not policy.
4. **Browsing and searching.** Typing searches on the server (debounced), matching anywhere in the label ("contains"), and restarts the paging. Picklist resolve applies `limit` and `offset` only to a search, except for a `data_view` source (`picklist.md` §10.1): a `data_view` source browses without a search, any other with the search `*`, which matches every option, an empty one included, and a typed search is sent with a leading `*`. On a `domain_query` source a record whose label is null does not match unless the picklist has a `description_attribute` and that record's description is not null (A-19), so the browse never offers it; F7 keeps such labels from being null (D-79). An fk or domain source pages through Core Data reads (`limit`, `offset`, `hasMore`), sorted and searched (`like`) on its label field when the field names one.
5. **The saved value's label.** A saved value outside the loaded pages shows its label from one lookup: the target record for an fk or domain source, and for a `domain_query` picklist the record its `source` names (a read of that domain, so its read grant is raised as a `decision`). A `data_view` picklist's value shows as stored, named in the Technical Design's §4; opening the select then browses: the value in its box is never taken as a search. In page code the lookup is `useOptionLabels(source, values)`, for a value shown outside a select (a detail page, a custom table).
6. **Preview.** `resolvePicklist` searches and pages the sample options (a browse without a search only when it sends a `limit`, a simplification), and `coreDataRead` filters and sorts the sample rows.
7. **`verify`** fails page or layout code that calls `resolvePicklist` directly and, unless `surface.json` has `"picklist_values": true`, any file outside `src/pivotly/` that reads `/values` or calls `getPicklistValues` (D-304); it warns on that key, on `usePicklist` with `dynamic: true`, and on a `pageFields.json` picklist whose `source` is `domain_query` or `data_view` without `"dynamic": true`, or that is dynamic without a `source` (a missing marker: such a field still loads lazily by its `source`) (F15, F36).

```jsx
const customer = { name: 'customer_id', label: 'Customer', fk: { targetDomain: 'customer', labelField: 'name' } };
<LazySelect field={customer} label="Customer" value={values.customer_id} onChange={(v) => set('customer_id', v)} />
const names = useOptionLabels(lazySource(customer), [order.customer_id]); // a detail page's label
```

## Page params and navigation

1. Every page gets `pageSlug`, `params`, `navigate` and `back` from `App.jsx` (F29). `navigate(page_slug, params)` opens a page with plain values (a record id, a mode such as `new`): a menu page starts a new history, any other page is pushed onto it, and `back()` returns to the page before with its params; params live in memory only, so a reload starts at the first menu page (F31).
2. A page with `show_in_menu: false` is a detail page: opened only through `navigate`, with its own component under `src/pages/` (`GenericPage` does not read params) and its `<page_slug>.view` claim; opened without the params it needs it shows `ChooseRecordFirst` from `src/components/PageNotice.jsx`.
3. `RecordCrud` and `DataTable` take `navigate` with `detailPage` (a row click opens it with `{ id }`), and `RecordCrud` also `formPage` (insert and edit open it with `{ mode: 'new' }` or `{ mode: 'edit', id }` instead of the dialog); `GenericPage` passes both from its `pageFields.json` entry. A form the design shows as a page is such a detail page, never a dialog; its opener is disabled with the permission message when the user cannot see it (F31, D-100).
4. `verify` fails on a `navigate('<slug>')`, `detailPage` or `formPage` that names no `surface.json` page, and warns on a detail page nothing opens or that has no component (F31).

## Reports

A page may preview a published report as HTML and download it as a PDF, at run time, as the signed-in user, or for a report the design gate gave Run As, as a service account (F30, D-248).

1. **The pair.** Each printable view is a pair of published `html` reports from the same template: one with output `html` for the preview (its `htmlContent` comes back inline, with no `downloadUrl`) and one with output `pdf` for the download (each run stores a new file in the shared "Report Outputs" folder, `report.md` §10.1, and returns its `downloadUrl`) (§10.21). No other report type or output: an `interactive` report's `pdf` output is drawn from the report's saved definition, which can differ from the published snapshot (§10.21), and the other report routes are not called (§13 rows 45–53, P7). A port may keep a source's download-only view: only the `pdf` report, with the page's own Download button (F43 point 11, D-128).
2. **Images.** A report's images (`assets[].fileId`, `report.md` §6.8) are files of one environment: in every other environment each image is uploaded there and the report's `assets[].fileId` set and published there, as the administrator file says (D-128). Saving and publishing check each image against the person doing it and the tenant sent (`ASSET_FORBIDDEN` for a folder they can't `read`, `ASSET_FILE_NOT_FOUND` for a file of another tenant); a run whose image can't be embedded fails (`EXE.ASSET_UNAVAILABLE`, `report.md` §6.8, §10.1). The roles that run the report get `read` on the images' folder, since the reference doesn't say whether a run checks it.
3. **Components.** Pages use `src/components/ReportView.jsx` (`previewSlug`, `pdfSlug`, `parameters`, `fileName`, `runAsVariable`, `allowed`) or `src/pivotly/api/reports.js` (`runReport`; `startReport` and `followReportRun` for a run too long to wait for, §10.22; `downloadReportFile`; `reportProblem`). Each button is one run, a start (see "Start calls" above). The preview's HTML is shown only in an `<iframe sandbox="" srcDoc>` (no scripts, no access to the app), never put into the app's own page. The PDF is fetched from the file id in `downloadUrl` on the baked API base (§10.9), never from the URL's own host, and saved as `<fileName>-<YYYY-MM-DD>.pdf` (the file name header is not readable cross-origin, §3.5).
4. **Permissions.** `report.execute` for every run (§3.3, §3.4). For the run to be recorded (and followed), the person may view and execute the report itself, decided with no app: an access grant on the report from any of their roles decides first; with none and an unrestricted report, `report.view` then `report.execute` count only from platform roles assigned with no app and no tenant or held through a user group (§10.21, §3.3). So each report the pages run gets an access grant (view and execute) on the `app` role (F40, D-126), except one given Run As. A report is not a page data source and not an action type, so the page resolve says nothing about it. `ReportView` takes `allowed`: pass `false` when `checkMyPermission('report.execute')` returns `false`, and both buttons are shown disabled with the permission message (D-100); a page with its own buttons over `runReport` and `downloadReportFile` uses `GatedButton` the same way. The check is made with `{ withTenant: true }` when a tenant is baked, since every report call then carries it (§10.20, P3), and every call still handles the 403.
5. **The PDF's folder.** A PDF also needs `folder.download` and a `read` grant on "Report Outputs" (`report.md` §10.1; §10.9, §7, §10.20), which this skill never grants: an administrator must (only a holder of `*.*` passes folder checks without it, §10.9); without it the user gets 403 `You do not have access to this folder` on their own run's file. That grant lets a user download any report file in the folder whose id they hold (§10.9), and any holder of `report.execute` can read any run of the report by id (§10.22): both are raised as one `decision` per report at the design gate, naming both risks; the grants are an administrator's (F2, F18).
6. **Parameters** are sent explicitly: the page sends the values a default written `{{userId}}`, `{{tenantId}}` or `{{now}}` would fill in, since defaults are worked out at the report version's first run that day (UTC) and reused for its later runs that day, and a `{{userId}}` default gets a user id, never the account's (§10.21, D-248). Such a parameter narrows rows but is not access control.
7. **Sources and their identities** (any failing source fails the run, §10.21):

| Source | Runs as | Needs |
|---|---|---|
| Data view | the Run As account, else the caller; read like a whole-view run, in the run's tenant with no app context; no permission code (§10.21) | a read right on the view for that identity (none refuses the source; unreadable output columns are left out); the view reads its rows with the access of the data group it was published for, and that identity's data access on the view then decides what is returned (§10.25). Over the whole-view limit the source fails (queued: `EXE.SOURCE_FAILED`, `Data view "<slug>" returns more than <max> rows, …`, §10.22, §10.25; waited: 400 `DATA_VIEW_TOO_MANY_ROWS`, `report.md` §10.1) |
| Record | the user's data access, with the run's tenant and no app unless the source maps an `app_slug`: direct platform roles with no app and no tenant count, and every role held through a user group (§10.21, §6.6) | the domain's Read on the `app` role's data group, with the `app` role held through the user group. On a multi-tenant domain the source maps `"parameterMapping": { "app_slug": "{{parameters.app_slug}}" }` from the report's `app_slug` parameter (an `enum` of the apps' slugs, and `required` or a `default` from it, P3), each page sending the baked slug; its Read stays on the `tenant` role, and a script or workflow job running such a report as a service account needs that app's `tenant` role (F40, D-126). A 400 `Parameter validation failed` naming `app_slug` means the page sent none or one outside the `enum`; a run without a tenant fails it (`TENANT_REQUIRED`, §10.22, §10.4) |
| Script | queued like a script run, as the script's default Run As account when it has one, else the user; refused when that identity may not view and execute the script, decided with no app (§10.21, §3.3) | unless the report is given Run As, an access grant on the script on the `app` role and F7's default Run As `decision` (F40, D-120, D-126) |

The Technical Design's §4 records each pair, its parameters and where each value comes from, its sources (with each multi-tenant record source's parameter, `enum` and mapping) and the grants it needs.

8. **Run As (D-248).** For a report whose data every app user may see and none of whose sources maps `app_slug` (such a source reads through the app's `tenant` role, which the account never holds), the design gate's report `decision` also offers Run As instead of the user-group path, which stays the default. The page passes `ReportView` the slug of a Pivotly variable, `<app_slug>-run-as-<name>`, as `runAsVariable`; `ReportView` reads it with `getVariable` at each run and sends the id as `run_as_id` (§3.4, §10.21), and the sources read as that account (§10.21, §6.6). Such a report runs only through `ReportView`'s `runAsVariable`, never a page's own `runReport` or `startReport`. A variable that can't be read or holds no id fails the run instead of running it as the person.
   - The id is set by each environment's administrator, recorded in LLD-2's values table, with `variable.view` on the services role (P17 point 6, D-116, F40, D-303).
   - The account is a service account (`RUN_AS_INVALID` otherwise), made for this report alone, one per environment, never one another item runs as and never an existing account; it is made with no tenant (`roles-permissions.md` §10.2, §10.3), so it passes for any tenant (§3.4). In a multi-tenant app its data group's Read is the only bound, so a data-view source over a multi-tenant domain gets a row rule on the run's tenant, or the design gate records that every tenant's rows are shown (TD §10); a function-backed view always takes that record, since row rules are not applied to it (§10.25, D-398).
   - It has a `platform` role of its own, assigned only to it with no app and no tenant, holding `report.execute` (`RUN_AS_NOT_AUTHORIZED` otherwise, §3.4), the access grant on the report (the run is recorded for the account, §3.3; without it `22023` or `ACCESS_DENIED`, §10.21) and, for a script source, the grant on its script, what that script needs and the rights on what it reads and writes (F40, D-350). That role's data group holds Read on exactly the report's data-view sources and record-source domains, and a script source's rights. The account never holds the app's `app` or `tenant` roles.
   - Everyone who runs the report needs a live delegation to the account, given once to each user group whose `app` role opens a page that runs it (§10.21). The tester's user group (the user group, among those, of the person the Testing Strategy names for the report's acceptance check; asked when that person is in none or several, and in index.html mode before the acceptance run) has F45's `delegation` row, closed by that person's passing run (D-142, D-173); every other user group's delegation is not a checklist row: ADMIN_SETUP and the Still-to-do list name it, the account and the report for the administrator, and it doesn't block completion.
   - The gate names, in exactly these words: "Run As shows everyone who runs this report what the service account sees: no data access or row rule of their own applies. A delegation is not tied to this report: anyone delegated can run any prompt, script, workflow or report the account may run, so the account holds only this report's permission and data."
   - The person still needs `report.execute` for the buttons' check and the status read (§10.20, §10.22) and, for the PDF, `folder.download` and the "Report Outputs" grant (§10.9). A refusal of the account (`RUN_AS_*`, §3.4; `22023` or `ACCESS_DENIED`, §10.21) shows as `reportProblem`'s `run-as` kind. The Technical Design's §4 records the account, its variable, role, data group and delegations, and §10 the accepted exposure.
9. **Declaring and sampling.** Each report a page runs is declared in that page's `surface.json` reads as `{ "kind": "report", "slug": … }` and has a sample in `preview.js` (F13, F15); both reports, and the scripts, domains and data views their sources run, are found at gap analysis and published in Phase 0 through `manage-report` (F7, F14).
10. **What the user sees** (`reportProblem`, `ReportView`):

| Failure | Shown |
|---|---|
| no `report.execute` (or no `folder.download` on the download) | ask an administrator |
| no grant on "Report Outputs" | the PDF was created but cannot be opened; ask an administrator for `read` on "Report Outputs" |
| 400 `Parameter validation failed` | the parameter errors |
| 404 `Report has not been published not found` | publish it (a publish-only fix, D-28) |
| a 500 | its message (a source, context or storage step, or the rendering service, failed, §10.21, §11); a wait-mode 500 carries no execution id, so the run is started queued (`startReport`) to read its error |
| `executionId` `""` | the run could not be recorded |
| a Run As refusal | `run-as`: ask an administrator to check the account and the delegation |

```jsx
const [canRun, setCanRun] = useState(false);
useEffect(() => {
  // withTenant: this app bakes a tenant, so every report call carries it (P3)
  void checkMyPermission('report.execute', { withTenant: true })
    .then(setCanRun)
    .catch(() => setCanRun(false)); // a failed check leaves both buttons disabled
}, []);

<ReportView title="Order summary" previewSlug="rpt-order-summary-html" pdfSlug="rpt-order-summary-pdf" fileName="order-summary"
  parameters={{ order_id: orderId, user_id: me?.id, app_slug: APP_SLUG }} allowed={canRun} />
```

## Exception pragmas

A justified exception is written under TD § Exceptions and marked in source (F20):

| Pragma | Opts out of |
|---|---|
| `// pivotly-datalayer-exception: <reason>` | the context-store check and the `all: true` check |
| `// pivotly-eager-load-exception: <reason>` | the shell-read check and the aggregator check |
| `// pivotly-ui-exception: <reason>` | the UI checks |
| `// pivotly-permission-exception: <why>` | the refused-write check, for a file whose writes another file reports (see "Permission gating" above) |

## Field input, format and table display

A field's input and display follow its kind, never only the look the design draws (F41, D-74). The kind comes from the field spec (`pageFields.json`, or the field spec a page passes): its `input`, for a typed value an attribute stores as text (`date`, `time`, `timestamp`, `integer`, `decimal`, `money`, `percent`; the input then writes `YYYY-MM-DD`, `HH:mm`, an ISO date-time, a number as a string); its `format` (`{ "currency": "<ISO code>" }`, `{ "percent": true }`, `{ "decimals": <n> }`); else its data `type`. `TypedInput` picks a date picker, a time input, a date-time picker, a number input (integer, decimal, currency with its symbol, percentage), a checkbox, tags, JSON or text; page code uses it for every field whose kind is not text, styled to match the design (every prop after the field's reaches the Mantine input).

Tables show the same kinds through `format.js` (`fieldKind`, `formatValue`):

| Kind | Shown as |
|---|---|
| `date`, `timestamp`, `time` | `MMM D, YYYY`, `MMM D, YYYY, h:mm A`, `h:mm A` |
| `money` | grouped, 2 decimals by default; the currency's symbol only when its `format` names one |
| `percent` | the number with `%` |
| `decimal`, `integer` | grouped in the browser's locale; `decimals` fixes the decimals |
| `boolean` | Yes / No |
| `text[]`, `jsonb` | joined values, short JSON |
| empty | — |

## Views and labels after a write

A page that shows a data view, FK labels or option labels next to the records it writes invalidates their keys in `onSettled`, so after a failure too (D-366); see "What a write refreshes and what stays stale" above.

## Yes/no fields the user can't write

A required yes/no field the user can't write (`canWriteField` false) is left out of a create like any such field, not sent as `false` (D-365); `RecordCrud` seeds only the yes/no fields the user may write.

## File name conditions

Conditions on an attachment's name use "contains" only: an event rule on `file.logical_name` has no exact match and no "starts with", and upper and lower case count (`event-rule.md` §6.4, D-354).
