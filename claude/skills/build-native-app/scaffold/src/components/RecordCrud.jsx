import React, { useState } from 'react';
import { Stack, Group, Button, Modal, Table, Text, Loader, Alert, TextInput, Pagination, Select } from '@mantine/core';
import { useQuery, useQueries, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { coreDataRead, coreDataWrite } from '../pivotly/api/records';
import { asColumns, withKeys } from '../pivotly/schema';
import { formatValue } from '../pivotly/format';
import { fkTargetDomain, loadFkLabelMap, loadOptions, picklistOptionsKey } from '../pivotly/options';
import { RecordForm } from './RecordForm';
import { ConfirmDialog } from './ConfirmDialog';

// Orders ids only to keep a query key stable; numbers and strings alike.
const byString = (a, b) => String(a).localeCompare(String(b));

// Paging follows the read's count (native-apps reference §5): page numbers only when meta.count_mode is
// 'exact'. An estimate can hide the last records or add empty pages, and a null total says nothing, so
// otherwise Previous / Next follow hasMore and the count reads "about N", or is left out.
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
      <Button size="xs" variant="default" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</Button>
      <Text size="sm">Page {page}</Text>
      <Button size="xs" variant="default" disabled={!hasMore || waiting} onClick={() => onPage(page + 1)}>Next</Button>
    </Group>
  );
}

// CRUD over one domain. Data loads ON DEMAND when this page mounts (navigated to) and is CACHED via
// TanStack Query — returning to the page is instant, then revalidated. FK/picklist label maps are
// separate cached queries (deduped with the form's option queries). Writes invalidate the list.
export function RecordCrud({ domain, system = 'core', fields = [], actions = [], idField = 'id', searchField, pageSize: initialPageSize = 25 }) {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);
  const [search, setSearch] = useState('');
  const [applied, setApplied] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [writeError, setWriteError] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const fkFields = fields.filter((f) => f.fk);
  const pklFields = fields.filter((f) => f.picklist && !f.fk);

  // ---- record list (on-demand, cached; page/search in the key) ----
  const filters = {};
  if (searchField && applied) filters[searchField] = { like: `*${applied}*` }; // * and ? wildcards (reference §5)
  const listQuery = useQuery({
    queryKey: ['records', domain, system, page, pageSize, applied],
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
  const resolvers = {};
  pklFields.forEach((f, i) => {
    const m = {};
    for (const o of (pklQueries[i].data || [])) m[String(o.value)] = o.label;
    resolvers[f.name] = (v) => (m[String(v)] != null ? m[String(v)] : v);
  });
  fkFields.forEach((f, i) => { const m = fkQueries[i].data || {}; resolvers[f.name] = (v) => (m[v] != null ? m[v] : v); });

  const invalidateList = () => qc.invalidateQueries({ queryKey: ['records', domain, system] });

  const byType = (t) => actions.find((a) => a.action_type === t);
  const insertA = byType('record_insert'); const updateA = byType('record_update'); const deleteA = byType('record_delete');
  const otherActions = actions.filter((a) => !['record_insert', 'record_update', 'record_delete'].includes(a.action_type));

  const submit = async (values) => {
    setBusy(true); setWriteError(null);
    try {
      const mode = form.mode;
      const params = { domain, system, operation: mode === 'create' ? 'insert' : 'update', latency: 'synchronous' };
      if (mode === 'edit' && selected?.[idField] != null) params.core_record_id = selected[idField];
      const data = {};
      for (const f of fields) if (values[f.name] !== undefined) data[f.name] = values[f.name];
      const res = await coreDataWrite(params, data);
      if (!res.ok) throw new Error(res.error || `Write failed (status ${res.status}).`);
      setForm(null); invalidateList();
    } catch (error) { setWriteError(error.message || String(error)); }
    finally { setBusy(false); }
  };
  // Delete runs only after the in-app ConfirmDialog (modal dialogs are blocked in the frame).
  const del = async () => {
    if (!selected) return;
    setBusy(true); setWriteError(null);
    try {
      const params = { domain, system, operation: 'delete', latency: 'synchronous' };
      if (selected[idField] != null) params.core_record_id = selected[idField];
      const res = await coreDataWrite(params, {});
      if (!res.ok) throw new Error(res.error || `Delete failed (status ${res.status}).`);
      setSelectedId(null); invalidateList();
    } catch (error) { setWriteError(error.message || String(error)); }
    finally { setBusy(false); setConfirmDelete(false); }
  };

  const fromRows = rows[0] ? Object.keys(rows[0]) : [];
  const cols = asColumns(fields.length ? fields : fromRows);
  const applySearch = () => { setPage(1); setApplied(search.trim()); };
  const error = writeError || (listQuery.error && (listQuery.error.message || String(listQuery.error)));

  return (
    <Stack>
      <Group>
        {insertA && <Button disabled={!insertA.enabled} onClick={() => setForm({ mode: 'create', initial: {} })}>{insertA.action_key}</Button>}
        {updateA && <Button disabled={!updateA.enabled || !selected} variant="light" onClick={() => setForm({ mode: 'edit', initial: selected || {} })}>{updateA.action_key}</Button>}
        {deleteA && <Button disabled={!deleteA.enabled || !selected} color="red" variant="light" loading={busy} onClick={() => setConfirmDelete(true)}>{deleteA.action_key}</Button>}
        {otherActions.map((a) => <Button key={a.action_key} disabled variant="default" title="Non-record action — needs its run endpoint">{a.action_key}</Button>)}
      </Group>

      {searchField && (
        <Group>
          <TextInput placeholder={`Search ${searchField}`} value={search} onChange={(e) => setSearch(e.currentTarget.value)} onKeyDown={(e) => { if (e.key === 'Enter') applySearch(); }} w={260} />
          <Button variant="light" onClick={applySearch}>Search</Button>
          {applied && <Button variant="subtle" onClick={() => { setSearch(''); setApplied(''); setPage(1); }}>Clear</Button>}
        </Group>
      )}

      {error && <Alert color="red" title="Error">{error}</Alert>}

      {listQuery.isLoading ? <Loader /> : (
        <Table striped highlightOnHover withTableBorder>
          <Table.Thead><Table.Tr>{cols.map((c) => <Table.Th key={c.name}>{c.label || c.name}</Table.Th>)}</Table.Tr></Table.Thead>
          <Table.Tbody>
            {withKeys(rows, (r) => r[idField] ?? JSON.stringify(r)).map(({ item: r, key }) => (
              <Table.Tr key={key} onClick={() => setSelectedId(r[idField])} style={{ cursor: 'pointer', background: selected === r ? 'var(--mantine-color-blue-light)' : undefined }}>
                {cols.map((c) => <Table.Td key={c.name}>{cellText(c, r, resolvers)}</Table.Td>)}
              </Table.Tr>
            ))}
            {rows.length === 0 && <Table.Tr><Table.Td colSpan={cols.length || 1}><Text c="dimmed" size="sm">No records.</Text></Table.Td></Table.Tr>}
          </Table.Tbody>
        </Table>
      )}

      <Group justify="space-between">
        <Select data={['10', '25', '50', '100']} value={String(pageSize)} onChange={(v) => { setPageSize(Number(v)); setPage(1); }} w={90} aria-label="Page size" />
        <Pager page={page} onPage={setPage} pageSize={pageSize} total={total} exact={exact} hasMore={listQuery.data?.hasMore === true} waiting={listQuery.isPlaceholderData} />
        <Text size="sm" c="dimmed">{countText(total, exact)}{listQuery.isFetching && !listQuery.isLoading ? ' · updating…' : ''}</Text>
      </Group>

      <ConfirmDialog opened={confirmDelete} title="Delete record" message="Delete the selected record? It is removed from the list, and its attachments are detached for good." confirmLabel="Delete" busy={busy} onConfirm={del} onCancel={() => setConfirmDelete(false)} />

      {/* Persistent dialog: stays open on outside click (only the X / Cancel closes it). */}
      <Modal opened={!!form} onClose={() => setForm(null)} closeOnClickOutside={false} title={form?.mode === 'create' ? 'New record' : 'Edit record'}>
        {form && <RecordForm fields={fields} initial={form.initial} onSubmit={submit} onCancel={() => setForm(null)} submitLabel={busy ? 'Saving…' : 'Save'} />}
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
