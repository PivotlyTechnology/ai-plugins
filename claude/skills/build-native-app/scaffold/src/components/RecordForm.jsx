import React, { useState } from 'react';
import { Stack, TextInput, NumberInput, Checkbox, Select, TagsInput, Button, Group, Loader, Text } from '@mantine/core';
import { DatePickerInput, TimeInput, DateTimePicker } from '@mantine/dates';
import { JsonPreview } from './JsonDialog';
import { useDebouncedValue } from '@mantine/hooks';
import { useQueries, useQuery, keepPreviousData } from '@tanstack/react-query';
import { validateRecord } from '../pivotly/schema';
import { loadOptions, fkAsOptionsSource, fkTargetDomain, loadFkLabelMap, searchFkOptions, picklistOptionsKey } from '../pivotly/options';
import { resolvePicklist } from '../pivotly/api/picklists';

// Which fields get SERVER-SIDE search (lazy async select) vs. a preloaded client-searchable select:
//  - dynamic picklist (searchable/dynamic)         → server-side /resolve search
//  - fk with a labelField (searchable target)      → server-side domain `like` search
//  - static picklist / static options / fk w/o label → small preloaded set, client search is fine
const isDynamicPicklist = (f) => !!(f.picklist?.slug && (f.picklist.searchable || f.picklist.dynamic));
const isServerSearchFk = (f) => !!f.fk?.labelField;
const isServerSearched = (f) => isDynamicPicklist(f) || isServerSearchFk(f);

// Query key for a preloaded option list. A picklist's key comes from picklistOptionsKey (options.js): shared
// with the table's label map (RecordCrud) and usePicklist, except for a field with an optionsSource fallback,
// which gets its own. An fk list is keyed by everything that shapes it (target domain under any of its
// spellings, system, value and label fields), so two fk fields share an entry only when they would load
// the same options.
function optionsKey(f) {
  if (f.picklist?.slug && !f.fk) {
    return picklistOptionsKey(f);
  }
  if (f.fk) {
    return ['fkOptions', fkTargetDomain(f.fk), f.fk.system || 'core', f.fk.valueField || 'id', f.fk.labelField ?? null];
  }
  return ['fieldOptions', f.name];
}

export function RecordForm({ fields = [], initial = {}, onSubmit, onCancel, submitLabel = 'Save' }) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});

  // Preload options only for the small static fields; server-searched fields load lazily below.
  const optFields = fields.filter((f) => !isServerSearched(f) && (Array.isArray(f.options) || f.optionsSource || f.picklist || f.fk));
  const queries = useQueries({
    queries: optFields.map((f) => {
      const spec = f.fk ? { optionsSource: fkAsOptionsSource(f.fk) } : f;
      return { queryKey: optionsKey(f), queryFn: () => loadOptions(spec), staleTime: 5 * 60_000 };
    }),
  });
  const opts = {};
  optFields.forEach((f, i) => { opts[f.name] = queries[i].data || []; });

  const set = (k, v) => setValues((s) => ({ ...s, [k]: v }));
  const submit = () => {
    const e = validateRecord(fields, values);
    setErrors(e);
    if (Object.keys(e).length === 0) onSubmit?.(values);
  };

  const currentLabelViaFk = (f) => (f.fk ? (v) => loadFkLabelMap(f, [v]).then((m) => m[v]) : null);

  return (
    <Stack maw={520}>
      {fields.map((f) => {
        if (isDynamicPicklist(f)) return (
          <AsyncSearchSelect key={f.name} f={f} value={values[f.name]} error={errors[f.name]} onChange={(v) => set(f.name, v)}
            fetcher={(s) => resolvePicklist(f.picklist.slug, { parameters: f.picklist.parameters, search: s || '*', limit: 50 })}
            resolveCurrent={currentLabelViaFk(f)} />
        );
        if (isServerSearchFk(f)) return (
          <AsyncSearchSelect key={f.name} f={f} value={values[f.name]} error={errors[f.name]} onChange={(v) => set(f.name, v)}
            fetcher={(s) => searchFkOptions(f, s, 50)}
            resolveCurrent={currentLabelViaFk(f)} />
        );
        return <Field key={f.name} f={f} value={values[f.name]} error={errors[f.name]} options={opts[f.name]} onChange={(v) => set(f.name, v)} />;
      })}
      <Group>
        <Button onClick={submit}>{submitLabel}</Button>
        {onCancel && <Button variant="default" onClick={onCancel}>Cancel</Button>}
      </Group>
    </Stack>
  );
}

// Lazy select with SERVER-SIDE search: fetches nothing until opened/typed, then re-queries per search term.
function AsyncSearchSelect({ f, value, error, onChange, fetcher, resolveCurrent }) {
  const [search, setSearch] = useState('');
  const [debounced] = useDebouncedValue(search, 250);
  const [opened, setOpened] = useState(false);

  const listQ = useQuery({
    queryKey: ['asyncOpts', f.name, debounced || ''],
    queryFn: () => fetcher(debounced),
    enabled: opened || !!debounced,
    staleTime: 60_000,
    placeholderData: keepPreviousData,
  });
  const curQ = useQuery({
    queryKey: ['asyncCurrent', f.name, value],
    queryFn: () => resolveCurrent(value),
    enabled: value != null && !!resolveCurrent,
    staleTime: 5 * 60_000,
  });

  const data = (listQ.data || []).filter((o) => o.value != null).map((o) => ({ value: String(o.value), label: o.label }));
  if (value != null && !data.some((d) => d.value === String(value))) data.unshift({ value: String(value), label: curQ.data || String(value) });

  let nothingFound = 'No matches';
  if (!opened && !debounced) nothingFound = 'Type to search…';
  else if (listQ.isFetching) nothingFound = 'Searching…';

  return (
    <Select
      label={f.label || f.name} required={f.required} error={error}
      data={data} value={value != null ? String(value) : null} onChange={onChange}
      searchable clearable
      searchValue={search} onSearchChange={(v) => { setSearch(v); if (v) setOpened(true); }}
      onDropdownOpen={() => setOpened(true)}
      filter={({ options }) => options}          // server does the searching; no client filtering
      rightSection={listQ.isFetching ? <Loader size="xs" /> : undefined}
      nothingFoundMessage={nothingFound}
    />
  );
}

// Field types grouped by the input that edits them; values are normalized to the Core Data write shapes (D-31).
const TIMESTAMP_TYPES = new Set(['timestamp', 'timestamptz', 'timestamp with time zone', 'timestamp without time zone']);
const TIME_TYPES = new Set(['time', 'time with time zone', 'time without time zone']);
const INTEGER_TYPES = new Set(['integer', 'smallint', 'bigint', 'serial']);
const DECIMAL_TYPES = new Set(['numeric', 'decimal', 'real', 'double precision']);

const pad = (n) => String(n).padStart(2, '0');
// A Date for a stored value, or null when it is empty or not a valid date.
function toDate(value) {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}
const toDateString = (dt) => (dt ? `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}` : null);
function toTags(value) {
  if (Array.isArray(value)) return value;
  return value ? [String(value)] : [];
}

function fieldKind(t) {
  if (t === 'date') return 'date';
  if (TIMESTAMP_TYPES.has(t)) return 'timestamp';
  if (TIME_TYPES.has(t)) return 'time';
  if (INTEGER_TYPES.has(t)) return 'integer';
  if (DECIMAL_TYPES.has(t)) return 'decimal';
  if (['money', 'boolean', 'text[]', 'jsonb'].includes(t)) return t;
  return 'text';
}

// One input per field kind. `p`: label, required, error, value, onChange.
const FIELD_INPUTS = {
  date: (p) => <DatePickerInput label={p.label} required={p.required} error={p.error} clearable value={toDate(p.value)}
    onChange={(dt) => p.onChange(toDateString(dt))} />,
  timestamp: (p) => <DateTimePicker label={p.label} required={p.required} error={p.error} clearable value={toDate(p.value)}
    onChange={(dt) => p.onChange(dt ? new Date(dt).toISOString() : null)} />,
  time: (p) => <TimeInput label={p.label} required={p.required} error={p.error} value={p.value ?? ''}
    onChange={(e) => p.onChange(e.currentTarget.value || null)} />,
  // Currency → cents; integers → no decimals; other numerics → decimals allowed.
  money: (p) => <NumberInput label={p.label} required={p.required} error={p.error} value={p.value ?? ''} onChange={p.onChange}
    decimalScale={2} fixedDecimalScale thousandSeparator="," hideControls />,
  integer: (p) => <NumberInput label={p.label} required={p.required} error={p.error} value={p.value ?? ''} onChange={p.onChange} step={1} allowDecimal={false} />,
  decimal: (p) => <NumberInput label={p.label} required={p.required} error={p.error} value={p.value ?? ''} onChange={p.onChange} />,
  boolean: (p) => <Checkbox label={p.label} checked={!!p.value} onChange={(e) => p.onChange(e.currentTarget.checked)} />,
  'text[]': (p) => <TagsInput label={p.label} required={p.required} error={p.error} value={toTags(p.value)} onChange={p.onChange} clearable />,
  jsonb: (p) => (
    <div>
      <Text size="sm" fw={500} mb={2}>{p.label}{p.required ? ' *' : ''}</Text>
      <JsonPreview value={p.value} label={p.label} editable onChange={p.onChange} />
      {p.error && <Text c="red" size="xs" mt={2}>{p.error}</Text>}
    </div>
  ),
  text: (p) => <TextInput label={p.label} required={p.required} error={p.error} value={p.value ?? ''} onChange={(e) => p.onChange(e.currentTarget.value)} />,
};

function Field({ f, value, error, options, onChange }) {
  const label = f.label || f.name;
  const hasOptions = options?.length || f.picklist || f.fk;
  if (hasOptions) {
    const data = (options || []).filter((o) => o.value != null).map((o) => ({ value: String(o.value), label: o.label }));
    return <Select label={label} required={f.required} error={error} data={data} value={value != null ? String(value) : null} onChange={onChange} searchable clearable nothingFoundMessage="No options" />;
  }
  const input = FIELD_INPUTS[fieldKind((f.type || 'text').toLowerCase())];
  return input({ label, required: f.required, error, value, onChange });
}
