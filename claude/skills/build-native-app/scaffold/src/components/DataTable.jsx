import React from 'react';
import { Table, Text, Badge, Group } from '@mantine/core';
import { asColumns, withKeys, rowId } from '../pivotly/schema';
import { formatValue } from '../pivotly/format';
import { JsonPreview } from './JsonDialog';

// columns from field metadata (real field names). `resolvers`: { columnName: (value)=>label } to
// display fk/picklist labels instead of raw ids. With `navigate` and `detailPage`, a row click opens that
// detail page with { id: row[idField] } (D-58).
export function DataTable({ columns, rows = [], resolvers = {}, navigate, detailPage, idField = 'id' }) {
  const fromRows = rows[0] ? Object.keys(rows[0]) : [];
  const cols = asColumns(columns?.length ? columns : fromRows);
  if (!cols.length) return <Text c="dimmed">No columns.</Text>;
  const opens = Boolean(navigate && detailPage);
  return (
    <Table striped highlightOnHover withTableBorder>
      <Table.Thead><Table.Tr>{cols.map((c) => <Table.Th key={c.name}>{c.label || c.name}</Table.Th>)}</Table.Tr></Table.Thead>
      <Table.Tbody>
        {withKeys(rows, rowId).map(({ item: r, key }) => (
          <Table.Tr key={key} onClick={opens ? () => navigate(detailPage, { id: r[idField] }) : undefined} style={opens ? { cursor: 'pointer' } : undefined}>
            {cols.map((c) => <Table.Td key={c.name}>{cell(c, r, resolvers)}</Table.Td>)}
          </Table.Tr>
        ))}
        {rows.length === 0 && <Table.Tr><Table.Td colSpan={cols.length}><Text c="dimmed" size="sm">No records.</Text></Table.Td></Table.Tr>}
      </Table.Tbody>
    </Table>
  );
}

function cell(c, r, resolvers) {
  const v = r[c.name];
  if (resolvers[c.name]) { const label = resolvers[c.name](v); if (label != null) return label; }
  const t = (c.type || 'text').toLowerCase();
  if (v === null || v === undefined || v === '') return <Text c="dimmed">—</Text>;
  if (t === 'boolean') return <Badge color={v ? 'green' : 'gray'} variant="light">{v ? 'Yes' : 'No'}</Badge>;
  if (t === 'text[]' || Array.isArray(v)) { const arr = Array.isArray(v) ? v : [v]; return <Group gap={4}>{withKeys(arr).map(({ item: x, key }) => <Badge key={key} variant="light">{String(x)}</Badge>)}</Group>; }
  if (t === 'jsonb' || typeof v === 'object') return <JsonPreview value={v} label={c.label || c.name} />;
  return formatValue(v, c);
}
