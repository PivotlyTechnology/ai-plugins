import fs from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Values baked into the build (the skill sets them; see src/pivotly/config.js):
//   VITE_PIVOTLY_API_BASE   required. Absolute API base WITHOUT the version: https://<host>/<prefix>/api.
//                           It must be the public address a browser reaches. Endpoint paths carry /v3.
//   VITE_PIVOTLY_APP_SLUG   required. The app's own slug (sent as X-App-Slug). At most 100 characters.
//   VITE_PIVOTLY_DATA_TENANT_ID  optional. A UUID: the one tenant this build serves. Sent as parameters.tenant_id on
//                           Core Data calls to the domains in src/pivotly/surface.json multi_tenant_domains, and as
//                           X-Tenant-Id only on process-engine resolves and actions on those domains, on report runs,
//                           their status reads and PDF downloads, and on withTenant permission checks. Required
//                           when multi_tenant_domains is not empty.
//   VITE_PIVOTLY_TENANT_ID  retired: it sent X-Tenant-Id on every call, which stops the app's roles from counting.
//                           The build fails while it is set; move its UUID to VITE_PIVOTLY_DATA_TENANT_ID.
// `vite build` FAILS when a value is missing or wrong, so an unconfigured bundle never ships.
// `vite` (dev server) does not need them: dev mode serves sample data and makes no API calls.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLUG = /^[a-z][a-z0-9_-]{0,99}$/;
const SURFACE = 'src/pivotly/surface.json';

function multiTenantDomains() {
  try {
    return JSON.parse(fs.readFileSync(SURFACE, 'utf8')).multi_tenant_domains || [];
  } catch {
    return []; // a missing or unreadable surface.json is reported by verify and check_surface.py
  }
}

function bakedValueProblems({ base, slug, tenant, dataTenant }) {
  const problems = [];
  if (!/^https?:\/\/[^/]+/i.test(base)) problems.push('VITE_PIVOTLY_API_BASE must be an absolute URL, e.g. https://<host>/<prefix>/api');
  else if (/\/v\d+$/i.test(base)) problems.push(`VITE_PIVOTLY_API_BASE must stop before the version segment (got "${base}"); endpoint paths add /v3 themselves`);
  else if (/\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(base)) problems.push('VITE_PIVOTLY_API_BASE points at localhost; use the public API address');
  if (!SLUG.test(slug)) problems.push('VITE_PIVOTLY_APP_SLUG must be the app slug (a lowercase letter, then letters, digits, _ or -; at most 100 characters)');
  const multi = multiTenantDomains();
  if (tenant) problems.push(multi.length
    ? `VITE_PIVOTLY_TENANT_ID is no longer used (it sent X-Tenant-Id on every call, so the app's roles stopped counting); unset it and set VITE_PIVOTLY_DATA_TENANT_ID to the same UUID ("${tenant}")`
    : `VITE_PIVOTLY_TENANT_ID is no longer used and this app lists no multi-tenant domain, so it needs no tenant: unset it`);
  if (dataTenant && !UUID.test(dataTenant)) problems.push(`VITE_PIVOTLY_DATA_TENANT_ID is set but is not a UUID (got "${dataTenant}"); correct it or leave it unset`);
  if (multi.length && !dataTenant) problems.push(`surface.json lists multi-tenant domains (${multi.join(', ')}) but no tenant is baked; set VITE_PIVOTLY_DATA_TENANT_ID`);
  if (dataTenant && !multi.length) problems.push('VITE_PIVOTLY_DATA_TENANT_ID is set but surface.json lists no multi-tenant domain: a tenant is baked only for one (report runs would carry a tenant no role of this app holds); unset it');
  return problems;
}

export default defineConfig(({ command }) => {
  let base = (process.env.VITE_PIVOTLY_API_BASE || '').trim();
  while (base.endsWith('/')) base = base.slice(0, -1);
  const slug = (process.env.VITE_PIVOTLY_APP_SLUG || '').trim();
  const tenant = (process.env.VITE_PIVOTLY_TENANT_ID || '').trim();
  const dataTenant = (process.env.VITE_PIVOTLY_DATA_TENANT_ID || '').trim();

  if (command === 'build') {
    const problems = bakedValueProblems({ base, slug, tenant, dataTenant });
    if (problems.length) throw new Error('\n[pivotly] Build aborted:\n  - ' + problems.join('\n  - ') + '\n');
  }

  return {
    base: './',
    define: {
      'import.meta.env.VITE_PIVOTLY_API_BASE': JSON.stringify(base),
      'import.meta.env.VITE_PIVOTLY_APP_SLUG': JSON.stringify(slug),
      'import.meta.env.VITE_PIVOTLY_DATA_TENANT_ID': JSON.stringify(dataTenant),
    },
    // Single-file build: all JS and CSS inlined into ONE dist/index.html (the only file uploaded).
    plugins: [react(), viteSingleFile()],
    build: { outDir: 'dist', emptyOutDir: true, assetsInlineLimit: 100000000, cssCodeSplit: false },
  };
});
