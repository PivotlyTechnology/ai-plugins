// Values baked at build time (vite.config.js checks them and fails the build when they are wrong).
//
// VITE_PIVOTLY_API_BASE  absolute API base WITHOUT the version, e.g. https://<host>/<prefix>/api.
//                        Every endpoint path carries its version (/v3/...), so URL = base + path.
// VITE_PIVOTLY_APP_SLUG  the app's own slug. Sent as X-App-Slug on every request.
// VITE_PIVOTLY_TENANT_ID optional. Sent as X-Tenant-Id only when it is a valid UUID (on EVERY call: with
//                        X-App-Slug only roles assigned for that tenant, plus platform roles, then count).
// VITE_PIVOTLY_DATA_TENANT_ID optional. A UUID sent only as parameters.tenant_id on Core Data calls to the
//                        domains listed in surface.json multi_tenant_domains; never as a header. Unset: the
//                        Core Data calls to those domains use VITE_PIVOTLY_TENANT_ID when that is set.
//
// Nothing here is read at run time from a query parameter, storage, the injected runtime config,
// window.location or the referrer: the baked values are the only source.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLUG = /^[a-z][a-z0-9_-]{0,99}$/;

let rawBase = String(import.meta.env.VITE_PIVOTLY_API_BASE || '').trim();
while (rawBase.endsWith('/')) rawBase = rawBase.slice(0, -1);
const rawSlug = String(import.meta.env.VITE_PIVOTLY_APP_SLUG || '').trim();
const rawTenant = String(import.meta.env.VITE_PIVOTLY_TENANT_ID || '').trim();
const rawDataTenant = String(import.meta.env.VITE_PIVOTLY_DATA_TENANT_ID || '').trim();

export const CONFIG_ERRORS = [];
if (!/^https?:\/\/[^/]+/i.test(rawBase)) CONFIG_ERRORS.push('VITE_PIVOTLY_API_BASE is not an absolute URL');
else if (/\/v\d+$/i.test(rawBase)) CONFIG_ERRORS.push('VITE_PIVOTLY_API_BASE must not end with a version segment');
if (!SLUG.test(rawSlug)) CONFIG_ERRORS.push('VITE_PIVOTLY_APP_SLUG is missing or not a valid app slug (at most 100 characters)');
if (rawTenant && !UUID.test(rawTenant)) CONFIG_ERRORS.push('VITE_PIVOTLY_TENANT_ID is set but is not a UUID');
if (rawDataTenant && !UUID.test(rawDataTenant)) CONFIG_ERRORS.push('VITE_PIVOTLY_DATA_TENANT_ID is set but is not a UUID');

export const API_BASE = rawBase;
export const APP_SLUG = rawSlug;
export const TENANT_ID = UUID.test(rawTenant) ? rawTenant : '';
// The tenant_id the Core Data helpers add for multi-tenant domains (records.js); '' when none is baked.
export const DATA_TENANT_ID = UUID.test(rawDataTenant) ? rawDataTenant : TENANT_ID;
