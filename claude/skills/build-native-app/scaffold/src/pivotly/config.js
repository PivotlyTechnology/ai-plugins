// Values baked at build time from the environment's env file, .env.<environment> (D-114): each environment has its
// own build, so a build serves one environment (vite.config.js and scripts/envs.mjs check them and fail the build
// when they are wrong).
//
// VITE_PIVOTLY_API_BASE  absolute API base WITHOUT the version, e.g. https://<host>/<prefix>/api.
//                        Every endpoint path carries its version (/v3/...), so URL = base + path.
// VITE_PIVOTLY_APP_SLUG  the app's own slug. Sent as X-App-Slug on every request.
// VITE_PIVOTLY_DATA_TENANT_ID optional. A UUID: the one tenant this build serves. Sent as parameters.tenant_id on
//                        Core Data calls to the domains listed in surface.json multi_tenant_domains, and as
//                        X-Tenant-Id only on process-engine resolves and actions on those domains and on report
//                        runs, their status reads and file downloads, and on withTenant permission checks
//                        (tenantHeaders() below). The report codes count only from platform roles, with a
//                        tenant or without (D-303). In the app's own checks (a process action's claims),
//                        with X-Tenant-Id, app and tenant roles count only through
//                        assignments made for that tenant (native-apps reference §3.3): an app role assigned
//                        without a tenant, and an app or tenant role received through a group, do not; platform
//                        roles still count; a user holds permissions only through the claims of their roles.
// VITE_APP_<NAME>        the app's own per-environment values, read where they are used as import.meta.env.VITE_APP_<NAME>.
// VITE_PIVOTLY_TENANT_ID retired: it sent X-Tenant-Id on every call. The build and verify fail while it is set;
//                        it is never read here.
//
// Nothing here is read at run time from a query parameter, storage, the injected runtime config,
// window.location or the referrer: the baked values are the only source.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLUG = /^[a-z][a-z0-9_-]{0,99}$/;

let rawBase = String(import.meta.env.VITE_PIVOTLY_API_BASE || '').trim();
while (rawBase.endsWith('/')) rawBase = rawBase.slice(0, -1);
const rawSlug = String(import.meta.env.VITE_PIVOTLY_APP_SLUG || '').trim();
const rawDataTenant = String(import.meta.env.VITE_PIVOTLY_DATA_TENANT_ID || '').trim();

export const CONFIG_ERRORS = [];
if (!/^https?:\/\/[^/]+/i.test(rawBase)) CONFIG_ERRORS.push('VITE_PIVOTLY_API_BASE is not an absolute URL');
else if (/\/v\d+$/i.test(rawBase)) CONFIG_ERRORS.push('VITE_PIVOTLY_API_BASE must not end with a version segment');
if (!SLUG.test(rawSlug)) CONFIG_ERRORS.push('VITE_PIVOTLY_APP_SLUG is missing or not a valid app slug (at most 100 characters)');
if (rawDataTenant && !UUID.test(rawDataTenant)) CONFIG_ERRORS.push('VITE_PIVOTLY_DATA_TENANT_ID is set but is not a UUID');

export const API_BASE = rawBase;
export const APP_SLUG = rawSlug;
// The tenant_id the Core Data helpers add for multi-tenant domains (records.js); '' when none is baked.
export const DATA_TENANT_ID = UUID.test(rawDataTenant) ? rawDataTenant : '';
// The X-Tenant-Id header for the calls that need the tenant (processEngine.js, reports.js, permissions.js);
// {} when none is baked.
export const tenantHeaders = () => (DATA_TENANT_ID ? { 'X-Tenant-Id': DATA_TENANT_ID } : {});
