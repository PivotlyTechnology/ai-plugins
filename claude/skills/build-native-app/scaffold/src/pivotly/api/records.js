// Core Data records (native-apps reference §10.3 write, §10.4 read).
// Both endpoints IGNORE X-App-Slug / X-Tenant-Id: app and tenant go in `parameters` (app_slug, tenant_id).
// tenant_id is added only for the domains in surface.json multi_tenant_domains (a domain with
// multi_tenant: true, or one whose FK targets such a domain): on any other domain a tenant changes which
// roles count and which reference-key generator an insert default uses (core-data §3.3, §6.7).
import { post, isPreview } from '../bridge';
import { APP_SLUG, DATA_TENANT_ID } from '../config';
import { PREVIEW } from '../preview';
import surface from '../surface.json';

const MULTI_TENANT_DOMAINS = new Set(surface.multi_tenant_domains || []);

function addTenant(p) {
  if (p.tenant_id == null && DATA_TENANT_ID && MULTI_TENANT_DOMAINS.has(p.domain)) p.tenant_id = DATA_TENANT_ID;
}

const sampleRows = (key) => PREVIEW.rows[key] || PREVIEW.rows.default || [];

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
    const rows = sampleRows(p.domain);
    return { rows: rows.slice(p.offset, p.offset + p.limit), total: rows.length, hasMore: p.offset + p.limit < rows.length, meta: { count_mode: 'exact' } };
  }
  const body = await post('/v3/core-data-read', { parameters: p });
  const rows = Array.isArray(body?.data) ? body.data : [];
  return { rows, total: body?.meta?.total_records ?? null, hasMore: body?.meta?.has_more ?? false, meta: body?.meta || {} };
}

/**
 * POST /v3/core-data-write. parameters: { domain!, operation!, system='core', latency='synchronous',
 * core_record_id?, source_record_ref?, version_token?, hard_delete?, tenant_id?, … }; data: object or,
 * for a bundle, an array of 1–1000 items. Never retried automatically.
 * Returns { ok, status, data, meta, error, code, body }. An async latency answers 202 with meta.tx_id
 * (follow it with followTransaction in transactions.js).
 */
export async function coreDataWrite(parameters = {}, data = {}) {
  const p = { ...parameters };
  if (p.system == null) p.system = 'core';
  if (p.latency == null) p.latency = 'synchronous';
  if (p.app_slug == null) p.app_slug = APP_SLUG;
  addTenant(p);
  if (isPreview()) return { ok: true, status: 200, data: { preview: true, wrote: data }, meta: {} };
  try {
    const body = await post('/v3/core-data-write', { parameters: p, data: data == null ? {} : data });
    return { ok: true, status: body?.status ?? 200, data: body?.data ?? null, meta: body?.meta || {} };
  } catch (error) {
    return { ok: false, status: error.status || 0, data: null, meta: error.body?.meta || {}, error: error.message, code: error.code, body: error.body };
  }
}
