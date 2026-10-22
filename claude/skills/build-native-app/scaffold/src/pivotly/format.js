// Type-aware DISPLAY formatting for read surfaces (D-32). Mirrors the input-side widget map (D-31)
// but for showing stored values. Returns a STRING; the DataTable renders boolean/text[] as chips itself.
// Currency = NO symbol (grouped, 2 decimals). Dates/times localized via dayjs. null → em-dash.
// This formatter only formats by data_type; it does not resolve FK ids to labels.
import dayjs from 'dayjs';

const nf = (opts) => new Intl.NumberFormat(undefined, opts);

const DECIMAL_TYPES = new Set(['numeric', 'decimal', 'real', 'double precision']);
const INTEGER_TYPES = new Set(['integer', 'smallint', 'bigint', 'serial']);

// A dayjs value in `pattern`, or the raw value when it does not parse.
const asDate = (d, pattern, value) => (d.isValid() ? d.format(pattern) : String(value));
// A grouped number, or the raw value when it is not numeric.
function asNumber(value, opts) {
  const n = Number(value);
  return Number.isNaN(n) ? String(value) : nf(opts).format(n);
}
function asJson(value) {
  const s = JSON.stringify(value);
  return s.length > 60 ? s.slice(0, 57) + '…' : s;
}

// The display string for a non-empty value of data type `t`.
// timestamp* is tested before time*: 'timestamp'.startsWith('time') is true.
function formatTyped(value, t) {
  if (t === 'date') return asDate(dayjs(value), 'MMM D, YYYY', value);
  if (t.startsWith('timestamp')) return asDate(dayjs(value), 'MMM D, YYYY, h:mm A', value);
  if (t.startsWith('time')) return asDate(dayjs('1970-01-01T' + String(value)), 'h:mm A', value);
  if (t === 'money') return asNumber(value, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (DECIMAL_TYPES.has(t)) return asNumber(value, { maximumFractionDigits: 6 });
  if (INTEGER_TYPES.has(t)) return asNumber(value);
  if (t === 'boolean') return value ? 'Yes' : 'No';
  if (Array.isArray(value)) return value.join(', ');
  if (t === 'text[]') return String(value);
  if (t === 'jsonb' || typeof value === 'object') return asJson(value);
  return String(value);
}

export function formatValue(value, col = {}) {
  if (value === null || value === undefined || value === '') return '—';
  try {
    return formatTyped(value, (col.type || 'text').toLowerCase());
  } catch {
    return String(value);  // a formatter that throws (e.g. a bad Intl option) never breaks the table
  }
}
