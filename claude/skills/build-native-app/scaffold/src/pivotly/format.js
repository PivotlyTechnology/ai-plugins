// Type-aware DISPLAY formatting for read surfaces (D-38). Mirrors the input-side widget map (D-74,
// components/TypedInput.jsx) but for showing stored values. Returns a STRING; the DataTable renders
// boolean/text[] as chips itself. Currency shows no symbol unless the field's format names a currency
// ({ "format": { "currency": "USD" } }, D-74); a percentage shows "%"; `decimals` fixes the decimals.
// Dates and times use fixed dayjs patterns (MMM D, YYYY; h:mm A); numbers use the browser's locale (Intl).
// null → em-dash. This formatter does not resolve FK ids to labels.
import dayjs from 'dayjs';

const nf = (opts) => new Intl.NumberFormat(undefined, opts);

const DECIMAL_TYPES = new Set(['numeric', 'decimal', 'real', 'double precision']);
const INTEGER_TYPES = new Set(['integer', 'smallint', 'bigint', 'serial']);
const KINDS = new Set(['date', 'timestamp', 'time', 'integer', 'decimal', 'money', 'percent', 'boolean', 'text[]', 'jsonb', 'text']);
const NUMBER_KINDS = new Set(['integer', 'decimal', 'money', 'percent']);

/**
 * The kind of a field (column) spec, which picks its input and its display (D-74): its `input` when a typed
 * value is stored as text ("date", "time", "timestamp", "integer", "decimal", "money", "percent"), a
 * currency or percentage `format`, else its data `type`. timestamp* is tested before time*:
 * 'timestamp'.startsWith('time') is true.
 */
export function fieldKind(spec = {}) {
  const input = typeof spec.input === 'string' ? spec.input.toLowerCase() : '';
  if (KINDS.has(input)) return input;
  const fmt = spec.format || {};
  if (fmt.currency) return 'money';
  if (fmt.percent) return 'percent';
  const t = (spec.type || 'text').toLowerCase();
  if (t === 'date') return 'date';
  if (t.startsWith('timestamp')) return 'timestamp';
  if (t.startsWith('time')) return 'time';
  if (INTEGER_TYPES.has(t)) return 'integer';
  if (DECIMAL_TYPES.has(t)) return 'decimal';
  if (['money', 'boolean', 'text[]', 'jsonb'].includes(t)) return t;
  return 'text';
}

/** True when a numeric kind is kept in an attribute that stores text, so the input writes a string. */
export function storedAsText(spec = {}) {
  const t = (spec.type || 'text').toLowerCase();
  return NUMBER_KINDS.has(fieldKind(spec)) && !INTEGER_TYPES.has(t) && !DECIMAL_TYPES.has(t) && t !== 'money';
}

/** The symbol of a currency code ("USD" → "$"), or the code itself when it is not one. */
export function currencySymbol(code) {
  try {
    const part = nf({ style: 'currency', currency: code }).formatToParts(0).find((x) => x.type === 'currency');
    return part ? part.value : String(code);
  } catch {
    return String(code);
  }
}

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
const fixed = (decimals, fallback) => (decimals == null ? fallback : { minimumFractionDigits: decimals, maximumFractionDigits: decimals });

// The display string for a non-empty value of kind `kind` (data type `t`, format `fmt`).
function formatKind(value, kind, fmt, t) {
  switch (kind) {
    case 'date': return asDate(dayjs(value), 'MMM D, YYYY', value);
    case 'timestamp': return asDate(dayjs(value), 'MMM D, YYYY, h:mm A', value);
    case 'time': return asDate(dayjs('1970-01-01T' + String(value)), 'h:mm A', value);
    case 'money': {
      const digits = fixed(fmt.decimals ?? 2);
      return asNumber(value, fmt.currency ? { style: 'currency', currency: fmt.currency, ...digits } : digits);
    }
    case 'percent': {
      const n = Number(value);
      return Number.isNaN(n) ? String(value) : `${nf(fixed(fmt.decimals, { maximumFractionDigits: 2 })).format(n)}%`;
    }
    case 'decimal': return asNumber(value, fixed(fmt.decimals, { maximumFractionDigits: 6 }));
    case 'integer': return asNumber(value);
    case 'boolean': return value ? 'Yes' : 'No';
    default: break;
  }
  if (Array.isArray(value)) return value.join(', ');
  if (t === 'text[]') return String(value);
  if (t === 'jsonb' || typeof value === 'object') return asJson(value);
  return String(value);
}

export function formatValue(value, col = {}) {
  if (value === null || value === undefined || value === '') return '—';
  try {
    return formatKind(value, fieldKind(col), col.format || {}, (col.type || 'text').toLowerCase());
  } catch {
    return String(value);  // a formatter that throws (e.g. a bad Intl option) never breaks the table
  }
}

// A button's text (D-290): the design's label for the action (its pageFields.json entry's "actions", keyed by
// action_key), else the key made readable (edit_item → "Edit item"). A raw key or slug is never shown.
export function actionLabel(action, labels) {
  const key = action?.action_key || '';
  const given = labels && Object.hasOwn(labels, key) ? labels[key] : '';
  if (typeof given === 'string' && given.trim()) return given.trim();
  const words = key.replaceAll(/[\s_.-]+/g, ' ').trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : 'Action';
}
