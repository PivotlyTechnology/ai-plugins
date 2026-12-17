import React, { useState } from 'react';
import { Stack, Group, Button, Modal, Table, Text, Loader, Alert, TextInput, Pagination, Select } from '@mantine/core';
import { useQuery, useQueries, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { coreDataRead, coreDataWrite, newRecordId, wasSaved } from '../pivotly/api/records';
import { asColumns, withKeys } from '../pivotly/schema';
import { actionLabel, formatValue } from '../pivotly/format';
import { fkTargetDomain, loadFkLabelMap, loadOptions, picklistOptionsKey } from '../pivotly/options';
import { lazySource, loadOptionLabels } from '../pivotly/lazyOptions';
import { RecordForm } from './RecordForm';
import { ConfirmDialog } from './ConfirmDialog';
import { GatedButton } from './GatedButton';
import { buttonIcon } from './ButtonIcon';
import { usePivotly } from '../pivotly/PivotlyProvider';
import { ALREADY_SAVED, canRead, canWrite, canWriteField, formGate, isFormGate, NO_PERMISSION, notSavedText, pageVisible, writeErrorText } from '../pivotly/access';

const RECORD_TYPES = new Set(['record_insert', 'record_update', 'record_delete']);

// Orders ids only to keep a query key stable; numbers and strings alike.
const byString = (a, b) => String(a).localeCompare(String(b));

// Paging follows the read's count (native-apps reference §5 paging, §10.4 count modes): page numbers only
// when meta.count_mode is 'exact'. An estimate can hide the last records or add empty pages, and a null
// total says nothing, so otherwise Previous / Next follow hasMore and the count reads "about N", or is left out.
const isExactCount = (data) => data?.meta?.count_mode === 'exact' && typeof data.total === 'number';

function countText(total, exact) {
  if (typeof total !== 'number') {
    return '';
  }
  const noun = total === 1 ? 'record' : 'records';
  return exact ? `${total} ${noun}` : `about ${total} ${noun}`;
}

function Pager({ page, onPage, pageSize, total, exact, hasMore, waiting }) {
  if (exact) {
    return <Pagination value={page} onChange={onPage} total={Math.max(1, Math.ceil(total / pageSize))} />;
  }
  return (
    <Group gap="xs">
      <Button size="xs" variant="default" leftSection={buttonIcon('previous')} disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</Button>
      <Text size="sm">Page {page}</Text>
      <Button size="xs" variant="default" rightSection={buttonIcon('next')} disabled={!hasMore || waiting} onClick={() => onPage(page + 1)}>Next</Button>
    </Group>
  );
}

// CRUD over one domain. Data loads ON DEMAND when this page mounts (navigated to) and is CACHED via
// TanStack Query — returning to the page is instant, then revalidated. FK/picklist label maps are
// separate cached queries (deduped with the form's option queries). Writes invalidate the list.
// Detail pages (D-58): with `navigate` and `detailPage`, a row click opens that page with { id }; with
// `formPage`, the insert and edit actions open that page with { mode: 'new' } or { mode: 'edit', id }
// instead of the form dialog.
// Permissions (D-100), from what the resolves answered when the page loaded: opening the form and saving it
// are checked apart. New and Edit open the form page when the user can see it (formPage), else the dialog when
// its form gate allows (`form`, the gate's name: a route action <pageSlug>-<form>-form.create / .edit; a form
// with no gate opens for everyone who can see the page). Save needs the record action enabled and the domain's
// data access (`access`, the page resolve's data_access entry for the domain; canWrite in access.js); Delete
// the same with delete. A control the user may not use is disabled, with the one permission message. A user who
// cannot read the domain (access.read false) gets no list: New still works, since it needs no record, while Edit
// and Delete need a selected record and show the permission message (F20). No `access` given: read as before.
export function RecordCrud({ domain, system = 'core', fields = [], actions = [], idField = 'id', searchField, pageSize: initialPageSize = 25, navigate, detailPage, formPage, access, pageSlug, form: formName, actionLabels }) {
  const { app } = usePivotly() || {};
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);
  const [search, setSearch] = useState('');
  const [applied, setApplied] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [writeError, setWriteError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const fkFields = fields.filter((f) => f.fk);
  const pklFields = fields.filter((f) => f.picklist && !f.fk && !lazySource(f));
  // A dynamic picklist's labels: one lookup for the values on this page (a domain_query source); others show as is.
  const lazyPklFields = fields.filter((f) => f.picklist && !f.fk && lazySource(f));

  // ---- record list (on-demand, cached; page/search in the key) ----
  const filters = {};
  // `like` (reference §5, §10.4): `*`, `?`, `%` and `_` are wildcards, also when the user types them (a backslash
  // makes a following `%` or `_` literal; a literal `*` or `?` can't be matched).
  if (searchField && applied) filters[searchField] = { like: `*${applied}*` };
  // No access given (undefined or null): not checked here, so the list loads as before.
  const readable = access == null || canRead(access);
  const listQuery = useQuery({
    queryKey: ['records', domain, system, page, pageSize, applied],
    enabled: readable,
    queryFn: () => coreDataRead({ domain, system, limit: pageSize, offset: (page - 1) * pageSize, filters: Object.keys(filters).length ? filters : undefined, count_mode: 'auto' }),
    placeholderData: keepPreviousData,   // keep old rows visible while the next page loads
    staleTime: 15_000,
  });
  const rows = listQuery.data?.rows ?? [];
  const total = listQuery.data?.total ?? null;
  const exact = isExactCount(listQuery.data);
  const selected = rows.find((r) => r[idField] === selectedId) || null;

  // ---- picklist option maps (independent of rows; deduped by slug with the form) ----
  const pklQueries = useQueries({ queries: pklFields.map((f) => ({ queryKey: picklistOptionsKey(f), queryFn: () => loadOptions(f), staleTime: 5 * 60_000 })) });
  // ---- fk label maps (only for the ids visible on this page) ----
  // Keyed by the target domain under any of its spellings, system, value and label fields, so two fk
  // columns share a map only when they would read the same labels.
  const fkQueries = useQueries({
    queries: fkFields.map((f) => {
      const ids = [...new Set(rows.map((r) => r[f.name]).filter((v) => v != null))].sort(byString);
      const target = [fkTargetDomain(f.fk), f.fk.system || 'core', f.fk.valueField || 'id', f.fk.labelField ?? null];
      return { queryKey: ['fkLabels', ...target, ids.join(',')], queryFn: () => loadFkLabelMap(f, ids), enabled: ids.length > 0, staleTime: 2 * 60_000 };
    }),
  });
  const lazyQueries = useQueries({
    queries: lazyPklFields.map((f) => {
      const values = [...new Set(rows.map((r) => r[f.name]).filter((v) => v != null))].sort(byString);
      return { queryKey: ['optionLabels', f.picklist.slug, values.join(',')], queryFn: () => loadOptionLabels(lazySource(f), values), enabled: values.length > 0, staleTime: 2 * 60_000 };
    }),
  });
  const resolvers = {};
  pklFields.forEach((f, i) => {
    const m = {};
    for (const o of (pklQueries[i].data || [])) m[String(o.value)] = o.label;
    resolvers[f.name] = (v) => (m[String(v)] != null ? m[String(v)] : v);
  });
  fkFields.forEach((f, i) => { const m = fkQueries[i].data || {}; resolvers[f.name] = (v) => (m[v] != null ? m[v] : v); });
  lazyPklFields.forEach((f, i) => { const m = lazyQueries[i].data || {}; resolvers[f.name] = (v) => (m[String(v)] != null ? m[String(v)] : v); });

  const invalidateList = () => qc.invalidateQueries({ queryKey: ['records', domain, system] });

  const byType = (t) => actions.find((a) => a.action_type === t);
  const insertA = byType('record_insert'); const updateA = byType('record_update'); const deleteA = byType('record_delete');
  // Form gates are not buttons: they decide whether New and Edit open the form (formGate below).
  const otherActions = actions.filter((a) => !RECORD_TYPES.has(a.action_type) && !isFormGate(a));

  // Opening the form: the form page's visibility, else the dialog's form gate (F31, D-100).
  // A form page counts only when this table can navigate to it; otherwise the click opens the dialog (toPage below).
  const canOpen = (mode) => (formPage && navigate ? pageVisible(app, formPage) : formGate(actions, pageSlug, formName, mode).allowed);
  // Saving and deleting: the record action's claim and the domain's data access (canWrite skips multi-tenant domains).
  const canCreate = insertA?.enabled === true && canWrite(access, 'create');
  const canUpdate = updateA?.enabled === true && canWrite(access, 'update');
  const canDelete = deleteA?.enabled === true && canWrite(access, 'delete');

  const submit = async (values) => {
    setBusy(true); setWriteError(null); setNotice(null);
    try {
      const mode = form.mode;
      const params = { domain, system, operation: mode === 'create' ? 'insert' : 'update', latency: 'synchronous' };
      // The id captured when the form opened. Edit: a refetch may have dropped the selected row since. New: the UUID
      // made then, so a repeated save is refused instead of creating a second record (core-data.md §10.1, D-327).
      if (form.id != null) params.core_record_id = form.id;
      // The version the user saw: without it a save of first-write-wins fields is refused (core-data.md §10.1).
      if (mode === 'edit' && form.version) params.version_token = form.version;
      const data = {};
      // An edit sends only what the user changed: a masked value must not replace the real one, and an untouched
      // field must not undo someone else's change (core-data.md §3.3, §10.1).
      const changed = (f) => mode === 'create' || values[f.name] !== form.initial[f.name];
      for (const f of fields) if (values[f.name] !== undefined && changed(f)) data[f.name] = values[f.name];
      if (mode === 'edit' && Object.keys(data).length === 0) { setForm(null); return; }
      const res = await coreDataWrite(params, data);
      invalidateList(); // after a failure too: the write may be done although its answer was lost, or the row is out of date (D-334)
      // A skipped write (meta.skipped, §10.3) is not ok: res.error says "Nothing was saved: …" and the form stays open.
      // A write refused by data access or row rules shows the one permission message (D-100), an outdated edit
      // RECORD_CHANGED (D-315), any other failure its own text.
      if (res.ok) {
        setForm(null);
        if (res.notWritten.length > 0) setNotice(notSavedText(fields.filter((f) => res.notWritten.includes(f.name)).map((f) => f.label || f.name)));
      } else if (mode === 'create' && await wasSaved(domain, form.id, { system })) {
        setForm(null); invalidateList(); setNotice(ALREADY_SAVED);
      } else {
        setWriteError(writeErrorText(res, `Write failed (status ${res.status}).`));
      }
    } catch (error) { setWriteError(writeErrorText(error, error.message || String(error))); }
    finally { setBusy(false); }
  };
  // Delete runs only after the in-app ConfirmDialog (modal dialogs are blocked in the frame).
  const del = async () => {
    if (!selected) return;
    setBusy(true); setWriteError(null); setNotice(null);
    try {
      const params = { domain, system, operation: 'delete', latency: 'synchronous' };
      if (selected[idField] != null) params.core_record_id = selected[idField];
      const res = await coreDataWrite(params, {});
      invalidateList(); // after a failed delete too (D-334)
      // A skipped delete (meta.skipped, e.g. already deleted) is reported with the platform's message, not as done.
      if (res.ok) {
        setSelectedId(null);
      } else {
        setWriteError(writeErrorText(res, `Delete failed (status ${res.status}).`));
      }
    } catch (error) { setWriteError(writeErrorText(error, error.message || String(error))); }
    finally { setBusy(false); setConfirmDelete(false); }
  };

  // Closing the dialog (Cancel or X) drops its error, so a refused save's message does not stay on the page.
  const closeForm = () => {
    if (busy) return; // its answer would close the form opened next (D-333)
    setForm(null);
    setWriteError(null);
  };

  // Opens a detail or form page when this table has one; false when it has none (the dialog is used instead).
  const toPage = (slug, params) => {
    if (!navigate || !slug) return false;
    navigate(slug, params);
    return true;
  };
  const openCreate = () => {
    if (!toPage(formPage, { mode: 'new' })) {
      setWriteError(null); setNotice(null);
      // A required yes/no field starts as shown, false or its default: without either the create is refused (D-336).
      const unticked = fields.filter((f) => f.required && f.type === 'boolean' && canWriteField(access, f.name));
      setForm({ mode: 'create', initial: Object.fromEntries(unticked.map((f) => [f.name, f.default === true])), id: newRecordId() });
    }
  };
  const openEdit = () => {
    if (!toPage(formPage, { mode: 'edit', id: selected?.[idField] })) {
      setWriteError(null); setNotice(null);
      setForm({ mode: 'edit', initial: selected || {}, id: selected?.[idField] ?? null, version: selected?.version_token ?? null });
    }
  };
  const onRow = (r) => {
    if (!toPage(detailPage, { id: r[idField] })) setSelectedId(r[idField]);
  };

  const fromRows = rows[0] ? Object.keys(rows[0]) : [];
  const cols = asColumns(fields.length ? fields : fromRows);
  const applySearch = () => { setPage(1); setApplied(search.trim()); };
  const error = writeError || (listQuery.error && writeErrorText(listQuery.error, listQuery.error.message || String(listQuery.error)));

  return (
    <Stack>
      <Group>
        {insertA && <GatedButton allowed={canOpen('create')} leftSection={buttonIcon('create')} onClick={openCreate}>{actionLabel(insertA, actionLabels)}</GatedButton>}
        {/* Edit waits for a reload: the old row would send its old version_token (D-324). */}
        {updateA && <GatedButton allowed={readable && canOpen('edit')} disabled={!selected || listQuery.isFetching} variant="light" leftSection={buttonIcon('edit')} onClick={openEdit}>{actionLabel(updateA, actionLabels)}</GatedButton>}
        {deleteA && <GatedButton allowed={readable && canDelete} disabled={!selected} color="red" variant="light" leftSection={buttonIcon('delete')} loading={busy} onClick={() => setConfirmDelete(true)}>{actionLabel(deleteA, actionLabels)}</GatedButton>}
        {otherActions.map((a) => <Button key={a.action_key} disabled variant="default" leftSection={buttonIcon(a.action_key)} title="Non-record action — needs its run endpoint">{actionLabel(a, actionLabels)}</Button>)}
      </Group>

      {readable && searchField && (
        <Group>
          <TextInput placeholder={`Search ${searchField}`} value={search} onChange={(e) => setSearch(e.currentTarget.value)} onKeyDown={(e) => { if (e.key === 'Enter') applySearch(); }} w={260} />
          <Button variant="light" leftSection={buttonIcon('search')} onClick={applySearch}>Search</Button>
          {applied && <Button variant="subtle" leftSection={buttonIcon('clear')} onClick={() => { setSearch(''); setApplied(''); setPage(1); }}>Clear</Button>}
        </Group>
      )}

      {/* While the dialog is open its own copy of the error shows; this one sits behind it. */}
      {error && !form && <Alert color="red" title="Error">{error}</Alert>}
      {notice && !form && <Alert color="yellow" withCloseButton closeButtonLabel="Close" onClose={() => setNotice(null)}>{notice}</Alert>}

      {!readable && <Text c="dimmed">{NO_PERMISSION}</Text>}
      {readable && (listQuery.isLoading ? <Loader /> : (
        <Table striped highlightOnHover withTableBorder>
          <Table.Thead><Table.Tr>{cols.map((c) => <Table.Th key={c.name}>{c.label || c.name}</Table.Th>)}</Table.Tr></Table.Thead>
          <Table.Tbody>
            {withKeys(rows, (r) => r[idField] ?? JSON.stringify(r)).map(({ item: r, key }) => (
              <Table.Tr key={key} onClick={() => onRow(r)} style={{ cursor: 'pointer', background: selected === r ? 'var(--mantine-color-blue-light)' : undefined }}>
                {cols.map((c) => <Table.Td key={c.name}>{cellText(c, r, resolvers)}</Table.Td>)}
              </Table.Tr>
            ))}
            {rows.length === 0 && <Table.Tr><Table.Td colSpan={cols.length || 1}><Text c="dimmed" size="sm">No records.</Text></Table.Td></Table.Tr>}
          </Table.Tbody>
        </Table>
      ))}

      {readable && (
        <Group justify="space-between">
          <Select data={['10', '25', '50', '100']} value={String(pageSize)} onChange={(v) => { setPageSize(Number(v)); setPage(1); }} w={90} aria-label="Page size" />
          <Pager page={page} onPage={setPage} pageSize={pageSize} total={total} exact={exact} hasMore={listQuery.data?.hasMore === true} waiting={listQuery.isPlaceholderData} />
          <Text size="sm" c="dimmed">{countText(total, exact)}{listQuery.isFetching && !listQuery.isLoading ? ' · updating…' : ''}</Text>
        </Group>
      )}

      <ConfirmDialog opened={confirmDelete} title="Delete record" message="Delete the selected record? It is removed from the list, and its attachments are detached for good." confirmLabel="Delete" confirmIcon="delete" busy={busy} onConfirm={del} onCancel={() => setConfirmDelete(false)} />

      {/* Persistent dialog: stays open on outside click (only the X / Cancel closes it). */}
      <Modal opened={!!form} onClose={closeForm} closeOnClickOutside={false} title={form?.mode === 'create' ? 'New record' : 'Edit record'}>
        {form && writeError && <Alert color="red" title="Error" mb="sm">{writeError}</Alert>}
        {form && <RecordForm fields={fields} initial={form.initial} canEdit={(name) => canWriteField(access, name)} onSubmit={submit} onCancel={closeForm} submitLabel={busy ? 'Saving…' : 'Save'} busy={busy} submitAllowed={form.mode === 'create' ? canCreate : canUpdate} />}
      </Modal>
    </Stack>
  );
}

// A cell's text: its fk or picklist label when a label resolver gives one, else the value formatted by
// the column's data type (format.js: Yes / No, localized dates, grouped numbers, em-dash for empty), as
// DataTable formats it.
function cellText(c, r, resolvers) {
  const v = r[c.name];
  const label = resolvers[c.name] ? resolvers[c.name](v) : null;
  return label ?? formatValue(v, c);
}
