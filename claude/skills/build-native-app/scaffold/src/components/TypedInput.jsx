import React from 'react';
import { TextInput, NumberInput, Checkbox, TagsInput, Text } from '@mantine/core';
import { DatePickerInput, TimeInput, DateTimePicker } from '@mantine/dates';
import { JsonPreview } from './JsonDialog';
import { fieldKind, currencySymbol, storedAsText } from '../pivotly/format';

// The input for one field, chosen by its kind (F41, D-74): a date picker, a time input, a date-time picker,
// a number input (integer, decimal, currency with its symbol, percentage), a checkbox, tags, JSON or text.
// The kind comes from the field spec: its `input` when a typed value is stored as text (for example
// "time" for a text attribute holding "HH:mm"), its `format` ({ currency: "USD" }, { percent: true },
// { decimals: 1 }), else its data `type`. Use it for every field in page code too: a design that draws a
// plain text box for a date, a time, a number or an amount is built with this input, styled to match the
// design (everything after the field props reaches the Mantine input: classNames, styles, variant,
// placeholder, leftSection…). Values keep the Core Data write shapes: a date "YYYY-MM-DD", a date-time ISO,
// a time "HH:mm", a number as a number, or as a string when the attribute stores text.

const pad = (n) => String(n).padStart(2, '0');
// A Date for a stored value, or null when it is empty or not a valid date.
function toDate(value) {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}
const toDateString = (dt) => (dt ? `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}` : null);
// A date as "YYYY-MM-DD" (the Core Data write shape and Mantine's date value), or null. Never through a Date
// built from the string: new Date("YYYY-MM-DD") is UTC midnight, the day before west of UTC.
function toDay(value) {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : toDateString(value);
  const m = typeof value === 'string' ? /^\d{4}-\d{2}-\d{2}/.exec(value) : null;
  return m ? m[0] : null;
}
// The picker's value for a stored date: a Date at local midnight of that day (Mantine 7 takes only a Date;
// Mantine 8 and later take a Date or a string), so the picker shows the stored day in every time zone.
function toPickerDate(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(toDay(value) || '');
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
}
// A picked date-time as ISO 8601. Mantine passes "YYYY-MM-DD HH:mm:ss" in local time (a Date before Mantine 8).
function toIso(value) {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(String(value).replace(' ', 'T'));
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}
function toTags(value) {
  if (Array.isArray(value)) return value;
  return value ? [String(value)] : [];
}

export function TypedInput({ field = {}, label, value, onChange, required, error, ...rest }) {
  const kind = fieldKind(field);
  const fmt = field.format || {};
  const p = { label: label ?? field.label ?? field.name, required: required ?? field.required, error, ...rest };
  // A number for a numeric attribute; a string when the attribute stores text.
  const setNumber = (v) => onChange(storedAsText(field) && v !== '' && v != null ? String(v) : v);

  switch (kind) {
    case 'date':
      return <DatePickerInput {...p} clearable value={toPickerDate(value)} onChange={(v) => onChange(toDay(v))} />;
    case 'timestamp':
      return <DateTimePicker {...p} clearable value={toDate(value)} onChange={(v) => onChange(toIso(v))} />;
    case 'time':
      return <TimeInput {...p} value={value ?? ''} onChange={(e) => onChange(e.currentTarget.value || null)} />;
    case 'money':
      return (
        <NumberInput {...p} value={value ?? ''} onChange={setNumber} prefix={fmt.currency ? currencySymbol(fmt.currency) : undefined}
          decimalScale={fmt.decimals ?? 2} fixedDecimalScale thousandSeparator="," hideControls />
      );
    case 'percent':
      return <NumberInput {...p} value={value ?? ''} onChange={setNumber} suffix="%" decimalScale={fmt.decimals} hideControls />;
    case 'integer':
      return <NumberInput {...p} value={value ?? ''} onChange={setNumber} step={1} allowDecimal={false} />;
    case 'decimal':
      return <NumberInput {...p} value={value ?? ''} onChange={setNumber} decimalScale={fmt.decimals} />;
    case 'boolean':
      return <Checkbox {...p} checked={!!value} onChange={(e) => onChange(e.currentTarget.checked)} />;
    case 'text[]':
      return <TagsInput {...p} value={toTags(value)} onChange={onChange} clearable />;
    case 'jsonb':
      return (
        <fieldset disabled={rest.disabled} title={rest.title} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
          <Text size="sm" fw={500} mb={2}>{p.label}{p.required ? ' *' : ''}</Text>
          <JsonPreview value={value} label={p.label} editable onChange={onChange} />
          {error && <Text c="red" size="xs" mt={2}>{error}</Text>}
        </fieldset>
      );
    default:
      return <TextInput {...p} value={value ?? ''} onChange={(e) => onChange(e.currentTarget.value)} />;
  }
}
