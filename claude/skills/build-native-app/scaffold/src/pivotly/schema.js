// Schema helpers: column normalization, sample data (preview), and record validation.

// One sample generator per data type: a sample's JS type follows its column's data type.
const integerSample = (i) => 10 * (i + 1);
const decimalSample = (i) => Number((19.99 + i).toFixed(2));
const timeSample = () => '14:30:00';
const timestampSample = () => '2024-06-15T14:30:00Z';
const textSample = (i) => `Sample ${String.fromCodePoint(65 + (i % 26))}`;
const SAMPLES = {
  integer: integerSample, smallint: integerSample, bigint: integerSample, serial: integerSample,
  numeric: decimalSample, decimal: decimalSample, real: decimalSample, 'double precision': decimalSample, money: decimalSample,
  boolean: (i) => i % 2 === 0,
  uuid: (i) => `00000000-0000-0000-0000-0000000000${String(i % 100).padStart(2, '0')}`,
  date: () => '2024-06-15',
  time: timeSample, 'time with time zone': timeSample, 'time without time zone': timeSample,
  timestamp: timestampSample, 'timestamp with time zone': timestampSample, timestamptz: timestampSample,
  jsonb: () => ({ sample: true }),
  'text[]': () => ['a', 'b'],
};

export function sampleValue(type, i = 0) {
  const key = (type || 'text').toLowerCase();
  const sample = Object.hasOwn(SAMPLES, key) ? SAMPLES[key] : textSample;
  return sample(i);
}

// React keys for list items, taken from the items themselves (never the array index): `idOf(item)`,
// with a repeated id suffixed #2, #3… so keys stay unique and stay with their item when the list changes.
export function withKeys(items, idOf = String) {
  const seen = new Map();
  return items.map((item) => {
    const id = String(idOf(item));
    const n = (seen.get(id) || 0) + 1;
    seen.set(id, n);
    return { item, key: n === 1 ? id : `${id}#${n}` };
  });
}

// A row's key: its record id when it has one, else its content (view rows may have no id).
export const rowId = (r) => r.id ?? r.core_record_id ?? JSON.stringify(r);

export const asColumns = (cols) => (cols || []).map((c) =>
  typeof c === 'string' ? { name: c, label: c, type: 'text' } : { label: c.name, type: 'text', ...c });

// A column's i-th sample: its own `sample(i)`, else one of its static options (in turn), else by data type.
function columnSample(c, i) {
  if (typeof c.sample === 'function') {
    return c.sample(i);
  }
  if (Array.isArray(c.options) && c.options.length) {
    const o = c.options[i % c.options.length];
    return typeof o === 'object' && o !== null ? o.value : o;
  }
  return sampleValue(c.type, i);
}

export function makeSampleRows(columns, n = 3) {
  const cols = asColumns(columns);
  return Array.from({ length: n }, (_, i) => {
    const row = {};
    for (const c of cols) row[c.name] = columnSample(c, i);
    return row;
  });
}

const NUMERIC = new Set(['integer', 'smallint', 'bigint', 'serial', 'numeric', 'decimal', 'real', 'double precision', 'money']);

// Validate values against field specs. Returns { fieldName: message } (empty object = valid).
export function validateRecord(fields, values) {
  const errors = {};
  for (const f of fields) {
    const t = (f.type || 'text').toLowerCase();
    const v = values[f.name];
    const empty = v === undefined || v === null || v === '';
    if (f.required && t !== 'boolean' && empty) { errors[f.name] = 'Required'; continue; }
    if (!empty && NUMERIC.has(t) && Number.isNaN(Number(v))) errors[f.name] = 'Must be a number';
  }
  return errors;
}
