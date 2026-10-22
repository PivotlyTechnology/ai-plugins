// Picklists.
//  - getPicklistValues: published static values (native-apps reference §10.19). Claim: picklist.view.
//    Only static picklists store values; other source types return [], or values left from an earlier
//    static publication of the same slug.
//  - resolvePicklist: live resolution, documented with the picklist reference (native-apps §13 row 7).
// Both return [] when the call fails, so callers can fall back to an fk / optionsSource, and log the
// failure with console.warn (slug, status, code), so a 401 or 403 is not mistaken for an empty list.
// With { throwOnError: true } they throw the PivotlyError instead (status, code and body kept) and log
// nothing: the caller decides (options.js loadOptions).
import { get, post, seg, isPreview } from '../bridge';
import { PREVIEW } from '../preview';

const toOption = (r) => {
  if (r === null || typeof r !== 'object') {
    return { value: r ?? null, label: String(r ?? ''), description: null };
  }
  return { value: r.value, label: String(r.label ?? r.value), description: r.description ?? null };
};

/** Logs a failed picklist call: what was called, the slug, the HTTP status and the error code. */
export function warnPicklistFailure(what, slug, error) {
  const code = error?.code ? ', ' + error.code : '';
  console.warn(`[pivotly] picklist ${what} failed for "${slug}" (HTTP ${error?.status ?? 0}${code}): ${error?.message ?? error}`);
}

// The resolve answer is data: { values: [...] } (picklist reference §10.1); a bare array is accepted too.
// Array.isArray comes first: on an array, `.values` is Array.prototype.values, not the options.
function resolvedRows(res) {
  const data = res?.data;
  if (Array.isArray(data)) {
    return data;
  }
  const rows = data?.values ?? res?.values;
  return Array.isArray(rows) ? rows : [];
}

/** GET /v3/picklists/{slug}/values → [{ value, label, description }] in authored order. */
export async function getPicklistValues(slug, { throwOnError = false } = {}) {
  if (isPreview()) {
    return PREVIEW.picklists?.[slug] || [];
  }
  try {
    const body = await get(`/v3/picklists/${seg(slug)}/values`);
    return (Array.isArray(body?.data) ? body.data : []).map(toOption);
  } catch (error) {
    if (throwOnError) {
      throw error;
    }
    warnPicklistFailure('values', slug, error);
    return [];
  }
}

/** POST /v3/process-engine/picklist/resolve { slug, parameters?, search?, record_context?, limit?, offset? }. */
export async function resolvePicklist(slug, { parameters = {}, search, recordContext, limit, offset, throwOnError = false } = {}) {
  if (isPreview()) {
    return PREVIEW.picklists?.[slug] || [];
  }
  const body = { slug, parameters };
  if (search != null) {
    body.search = search;
  }
  if (recordContext != null) {
    body.record_context = recordContext;
  }
  if (limit != null) {
    body.limit = limit;
  }
  if (offset != null) {
    body.offset = offset;
  }
  try {
    const res = await post('/v3/process-engine/picklist/resolve', body);
    return resolvedRows(res).map(toOption);
  } catch (error) {
    if (throwOnError) {
      throw error;
    }
    warnPicklistFailure('resolve', slug, error);
    return [];
  }
}
