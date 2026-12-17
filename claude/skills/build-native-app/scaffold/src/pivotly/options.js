// Option + FK-label loading for forms and tables. Reuses the Core Data / view / picklist helpers.
// picklist/enum → options; fk → related-record label lookup.
import { coreDataRead } from './api/records';
import { executeView } from './api/views';
import { getPicklistValues, resolvePicklist, warnPicklistFailure } from './api/picklists';
import surface from './surface.json';

const toOpt = (o) => (typeof o === 'string' ? { value: o, label: o } : { value: o.value, label: String(o.label ?? o.value) });
const RID = (r) => r.id ?? r.core_record_id;                 // record id is `id` (core_record_id === id)
const defined = (opts) => opts.filter((o) => o.value != null); // never hand a Select a value:undefined option

// fk field shape: { fk: { targetDomain | target_domain | domain, valueField='id', labelField, system='core' } }.
// fkTargetDomain(fk) reads the target domain under any of the three names.
export const fkTargetDomain = (fk) => fk.targetDomain || fk.target_domain || fk.domain;

// Every picklist is loaded through resolve (D-304). Only an app that kept the published-values read (surface.json
// "picklist_values": true) reads /values first, and only for a plain static picklist: /values ignores parameters
// and a search, and answers an empty array for a picklist whose values come from a domain or a data view
// (native-apps reference §10.26). Empty parameters ({} or []) count as none.
const VALUES_FIRST = surface.picklist_values === true;
const hasParameters = (pk) => pk.parameters != null && Object.keys(pk.parameters).length > 0;
const resolveOnly = (pk) => !VALUES_FIRST || Boolean(pk.dynamic || pk.searchable || hasParameters(pk) || (pk.search != null && pk.search !== ''));

// Picklist options: resolve; in an app that kept /values, that first, then resolve when it has none or failed.
// Returns { options, error }; error is the resolve failure (null when resolve answered). Failures are logged.
async function loadPicklistOptions(pk) {
  if (!resolveOnly(pk)) {
    try {
      const vals = await getPicklistValues(pk.slug, { throwOnError: true });
      if (vals.length) {
        return { options: vals, error: null };
      }
    } catch (error) {
      warnPicklistFailure('values', pk.slug, error); // resolve below may still answer (it needs another claim)
    }
  }
  try {
    const vals = await resolvePicklist(pk.slug, { parameters: pk.parameters, search: pk.search, throwOnError: true });
    return { options: vals, error: null };
  } catch (error) {
    warnPicklistFailure('resolve', pk.slug, error);
    return { options: [], error };
  }
}

// field.optionsSource: { kind:'view'|'domain', slug|domain, system, valueField, labelField }.
async function loadSourceOptions(src) {
  try {
    if (src.kind === 'view') {
      const { rows } = await executeView(src.slug, src.parameters || {});
      return defined(rows.map((r) => ({ value: r[src.valueField] ?? RID(r), label: String(r[src.labelField ?? src.valueField] ?? r[src.valueField] ?? RID(r)) })));
    }
    if (src.kind === 'domain') {
      const vf = src.valueField || 'id';
      const { rows } = await coreDataRead({ domain: src.domain, system: src.system || 'core', limit: src.limit || 200, offset: 0 });
      return defined(rows.map((r) => ({ value: r[vf] ?? RID(r), label: String(r[src.labelField ?? vf] ?? r[vf] ?? RID(r)) })));
    }
  } catch {
    // An option source that fails to load leaves the select empty but usable; the form still saves.
    return [];
  }
  return [];
}

// Query key for a picklist load, the one usePicklist uses too: ['pklOptions', slug] for a plain static load
// (resolve, or /values first in an app that kept it), with 'resolve' added for a dynamic one, and [parameters, search] instead once either
// is set (always resolved). Two calls share an entry only when they load the same way.
export function picklistKey(pk) {
  const search = pk.search != null && pk.search !== '' ? pk.search : null;
  if (hasParameters(pk) || search != null) {
    return ['pklOptions', pk.slug, hasParameters(pk) ? pk.parameters : null, search];
  }
  return pk.dynamic || pk.searchable ? ['pklOptions', pk.slug, 'resolve'] : ['pklOptions', pk.slug];
}

// Query key for a picklist field's preloaded option list (stock form and table). Without a fallback it is
// picklistKey(field.picklist), so table, form and a usePicklist call that loads the same way fetch once. A
// field with an optionsSource gets its own key: its fallback options must never fill the shared entry, where
// usePicklist (which has no fallback) would show them instead of its error state.
export function picklistOptionsKey(field) {
  const key = picklistKey(field.picklist);
  const src = field.optionsSource;
  if (!src) {
    return key;
  }
  const target = src.slug ?? src.domain ?? null;
  return [...key, 'fallback', src.kind, target, src.system || 'core', src.valueField ?? null, src.labelField ?? null, src.parameters ?? null];
}

// field.options: static list; field.picklist: { slug, parameters?, search?, dynamic? }; field.optionsSource
// (above). A picklist that gives no options falls back to optionsSource. With no optionsSource, a picklist
// whose resolve failed rejects with that PivotlyError, so the query's error state shows a 401 / 403 instead
// of an empty list; an answered but empty picklist gives [].
export async function loadOptions(field) {
  if (Array.isArray(field.options) && field.options.length) {
    return defined(field.options.map(toOpt));
  }
  let picklistError = null;
  if (field.picklist?.slug) {
    const { options, error } = await loadPicklistOptions(field.picklist);
    if (options.length) {
      return defined(options.map(toOpt));
    }
    picklistError = error;
  }
  if (field.optionsSource) {
    return loadSourceOptions(field.optionsSource);
  }
  if (picklistError) {
    throw picklistError;
  }
  return [];
}

// For an fk field, build { fkValue: label } for the given values (one filtered read of the target domain).
export async function loadFkLabelMap(field, values) {
  const fk = field.fk;
  if (!fk || !values?.length) {
    return {};
  }
  const valueField = fk.valueField || 'id';
  const uniq = [...new Set(values.filter((v) => v != null && v !== ''))];
  if (!uniq.length) {
    return {};
  }
  try {
    const { rows } = await coreDataRead({ domain: fkTargetDomain(fk), system: fk.system || 'core', filters: { [valueField]: uniq }, limit: Math.max(uniq.length, 50), offset: 0 });
    const map = {};
    for (const r of rows) {
      const k = r[valueField] ?? RID(r);
      if (k != null) {
        map[k] = String(r[fk.labelField ?? valueField] ?? k);
      }
    }
    return map;
  } catch {
    // Labels are cosmetic: when the lookup fails, the table shows the raw ids instead.
    return {};
  }
}

// An fk field rendered as a Select loads its options from the target domain.
export const fkAsOptionsSource = (fk) => ({ kind: 'domain', domain: fkTargetDomain(fk), system: fk.system, valueField: fk.valueField || 'id', labelField: fk.labelField });

// Server-side search over an fk target domain: filter on the label field with a `like`, bounded.
export async function searchFkOptions(field, search, limit = 50) {
  const fk = field.fk;
  if (!fk) {
    return [];
  }
  const vf = fk.valueField || 'id';
  const lf = fk.labelField || vf;
  // `like` (native-apps reference §5, §10.4): `*`, `?`, `%` and `_` are wildcards, also when the user types them (a
  // backslash makes a following `%` or `_` literal; a literal `*` or `?` can't be matched).
  const filters = (search && lf !== vf) ? { [lf]: { like: `*${search}*` } } : undefined;
  try {
    const { rows } = await coreDataRead({ domain: fkTargetDomain(fk), system: fk.system || 'core', filters, limit, offset: 0 });
    return rows.map((r) => ({ value: r[vf], label: String(r[lf] ?? r[vf]) }));
  } catch {
    // A failed search shows "No matches"; the user can retype to try again.
    return [];
  }
}
