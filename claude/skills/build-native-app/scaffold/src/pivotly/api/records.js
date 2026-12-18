// Core Data records (native-apps reference §10.3 write, §10.4 read).
// Both endpoints IGNORE X-App-Slug / X-Tenant-Id: app and tenant go in `parameters` (app_slug, tenant_id).
// tenant_id is added only for the domains in surface.json multi_tenant_domains (a domain with
// multi_tenant: true, or one whose FK targets such a domain): on any other domain a tenant changes which
// roles count and which reference-key generator an insert default uses (core-data §3.3, §6.4).
import { post, isPreview, timeLimit } from '../bridge';
import { APP_SLUG, DATA_TENANT_ID } from '../config';
import { PREVIEW } from '../preview';
import surface from '../surface.json';

const MULTI_TENANT_DOMAINS = new Set(surface.multi_tenant_domains || []);

function addTenant(p) {
  if (p.tenant_id == null && DATA_TENANT_ID && MULTI_TENANT_DOMAINS.has(p.domain)) p.tenant_id = DATA_TENANT_ID;
}

const sampleRows = (key) => PREVIEW.rows[key] || PREVIEW.rows.default || [];

// Preview: the sample rows filtered and sorted as the read would (§10.4: text compared ignoring case; null for
// empty, a list of values, held by a list attribute when it holds one of them, a `like` pattern, and a text value
// holding * or ? as a pattern; sort_col / sort_dir), so searches and label lookups behave as they will live.
const escapeRe = (c) => c.replaceAll(/[.*+?^${}()|[\]\\]/g, '\\$&');
// `*` or `%` any run of characters, `?` or `_` one, a backslash makes the next character literal; case ignored.
// shortcut: live, `\*` and `\?` match a literal `%` and `_` (native-apps reference §5); the preview keeps them literal.
function likeTest(pattern) {
  const s = String(pattern);
  let re = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '\\' && i + 1 < s.length) re += escapeRe(s[++i]);
    else if (c === '*' || c === '%') re += '[\\s\\S]*';
    else if (c === '?' || c === '_') re += '[\\s\\S]';
    else re += escapeRe(c);
  }
  return new RegExp('^' + re + '$', 'i');
}
function rowMatches(row, filters) {
  return Object.entries(filters || {}).every(([col, cond]) => {
    const v = row[col] ?? (col === 'id' ? row.core_record_id : undefined);
    if (cond === null) return v == null || v === '';
    if (Array.isArray(cond)) return (Array.isArray(v) ? v : [v]).some((x) => cond.some((c) => String(c).toLowerCase() === String(x).toLowerCase()));
    if (cond && typeof cond === 'object' && 'like' in cond) return likeTest(cond.like).test(String(v ?? ''));
    if (typeof cond === 'string' && /[*?]/.test(cond)) return likeTest(cond).test(String(v ?? ''));
    // shortcut: other operators (eq, gt, between, range attributes) match nothing in preview; model one when a page's preview needs it.
    return String(cond).toLowerCase() === String(v).toLowerCase();
  });
}
function previewRows(rows, p) {
  const out = rows.filter((r) => rowMatches(r, p.filters));
  if (p.sort_col) {
    const dir = String(p.sort_dir).toLowerCase() === 'desc' ? -1 : 1;
    out.sort((a, b) => dir * String(a[p.sort_col] ?? '').localeCompare(String(b[p.sort_col] ?? '')));
  }
  return out;
}

/**
 * POST /v3/core-data-read. parameters: { domain!, system='core', filters?, select_cols?, sort_col?,
 * sort_dir?, limit=100, offset=0, count_mode?, expands?, tenant_id?, … }. There is no "read everything":
 * lists page; aggregations come from a data view. Returns { rows, total, hasMore, meta }.
 */
export async function coreDataRead(parameters = {}) {
  const p = { ...parameters };
  if (p.system == null) p.system = 'core';
  if (p.app_slug == null) p.app_slug = APP_SLUG;
  if (p.limit == null) p.limit = 100;
  if (p.offset == null) p.offset = 0;
  addTenant(p);
  if (isPreview()) {
    const rows = previewRows(sampleRows(p.domain), p);
    return { rows: rows.slice(p.offset, p.offset + p.limit), total: rows.length, hasMore: p.offset + p.limit < rows.length, meta: { count_mode: 'exact' } };
  }
  const body = await post('/v3/core-data-read', { parameters: p }, { signal: timeLimit() });
  const rows = Array.isArray(body?.data) ? body.data : [];
  return { rows, total: body?.meta?.total_records ?? null, hasMore: body?.meta?.has_more ?? false, meta: body?.meta || {} };
}

/**
 * A UUID for a new record, made once when its form opens or the user adds it (D-327, D-344). Not crypto.randomUUID
 * alone: the browser has it only over https and on localhost.
 */
export function newRecordId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
}

/**
 * Whether the record with this id is stored. Asked after a failed create: its answer can be lost after the write was
 * done (core-data.md §10.1, D-327). The id is the UUID the app made for that create, so a record with it is that one.
 * False when the read fails or the user can't read the record.
 */
export async function wasSaved(domain, id, { system = 'core' } = {}) {
  if (isPreview() || !id) return false;
  try {
    const { rows } = await coreDataRead({ domain, system, filters: { id }, limit: 1 });
    return rows.length > 0;
  } catch { return false; }
}

// A write with no answer in time may be done (D-390): the same form repeats it safely, a new one makes a second record.
const MAYBE_SAVED = "Pivotly didn't answer in time, so this may already be done. Try again here, not in a new form.";

/**
 * POST /v3/core-data-write. parameters: { domain!, operation!, system='core', latency='synchronous',
 * core_record_id?, source_record_ref?, version_token?, hard_delete?, tenant_id?, … }; data: object or,
 * for a bundle, an array of 1–1000 items. Never retried automatically. With no answer after 30 s it returns code
 * 'NO_ANSWER', status 0: it may still have been saved (D-390). A bundle has no limit, since a large one can take longer.
 * Returns { ok, status, data, meta, skipped, message, notWritten, error, code, body }. notWritten names the fields sent
 * but missing from the written ones the answer lists: the platform drops a field the user can't write without an
 * error (core-data.md §3.3, §10.1, D-325); always [] for a bundle or a queued write, whose answer lists none. An async latency answers 202 with
 * meta.tx_id (follow it with followTransaction in transactions.js). A 201 with meta.skipped: true wrote nothing
 * (§10.3 non-error outcomes, e.g. "skipping because no writeable columns were being set": the values sent equal
 * the stored ones, or every sent attribute was dropped as not writable): it is reported as ok: false, skipped: true, with the platform's
 * message as `error` and code 'SKIPPED', never as saved.
 * A record with `_expands` is sent as the only element of a bundle, so it and its child records are saved together or
 * not at all; on its own, its children would be kept when the record is refused (core-data.md §10.1). A bundle's
 * answer has no record id or version: to know a new record's id, send your own `core_record_id` (a UUID).
 * require_fww_lock is true unless the caller sets it: an update of first-write-wins fields without the record's
 * current version_token is refused (409, code 'FWW_LOCK_REQUIRED'); by default the platform drops those fields
 * and still answers success.
 */
export async function coreDataWrite(parameters = {}, data = {}) {
  const p = { ...parameters };
  if (p.system == null) p.system = 'core';
  if (p.latency == null) p.latency = 'synchronous';
  if (p.app_slug == null) p.app_slug = APP_SLUG;
  if (p.require_fww_lock == null) p.require_fww_lock = true;
  addTenant(p);
  if (isPreview()) return { ok: true, status: 200, data: { preview: true, wrote: data }, meta: {}, skipped: false, notWritten: [] };
  try {
    const body = await post('/v3/core-data-write', { parameters: p, data: data?._expands ? [data] : (data ?? {}) }, { signal: Array.isArray(data) ? undefined : timeLimit() });
    const meta = body?.meta || {};
    const status = body?.status ?? 200;
    if (meta.skipped === true) {
      const text = body?.message || meta.message;
      const error = 'Nothing was saved' + (text ? ': ' + text : '.');
      return { ok: false, skipped: true, status, data: body?.data ?? null, meta, message: text || null, error, code: 'SKIPPED', body };
    }
    const written = body?.data;
    const notWritten = written?.id ? Object.keys(data ?? {}).filter((name) => data[name] !== undefined && !(name in written)) : [];
    return { ok: true, skipped: false, status, data: written ?? null, meta, message: body?.message || null, notWritten };
  } catch (error) {
    return { ok: false, skipped: false, status: error.status || 0, data: null, meta: error.body?.meta || {}, error: error.code === 'NO_ANSWER' ? MAYBE_SAVED : error.message, code: error.code, body: error.body };
  }
}
