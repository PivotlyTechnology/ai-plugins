import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { environments } from './scripts/envs.mjs';

// Values baked into the build come only from the env files, one per environment (D-114; scripts/envs.mjs lists
// the keys and the rules): `vite build --mode <environment>` reads .env.<environment>.
//   VITE_PIVOTLY_API_BASE   required. Absolute API base WITHOUT the version: https://<host>/<prefix>/api.
//                           It must be the public address a browser reaches. Endpoint paths carry /v3.
//   VITE_PIVOTLY_APP_SLUG   required. The app's own slug (sent as X-App-Slug), the same in every env file.
//   VITE_PIVOTLY_DATA_TENANT_ID  that environment's tenant UUID; required when src/pivotly/surface.json lists
//                           multi_tenant_domains, empty otherwise. Sent as parameters.tenant_id on Core Data calls to
//                           those domains, and as X-Tenant-Id only on process-engine resolves and actions on them, on
//                           report runs, their status reads and PDF downloads, and on withTenant permission checks.
//   VITE_APP_<NAME>         the app's own values that differ per environment, read as import.meta.env.VITE_APP_<NAME>.
// Run `npm run build` (scripts/build.mjs): it builds every complete environment into dist/index.html (the home
// environment, named in src/pivotly/environments.json) and dist/index.<environment>.html. `vite build` on its own FAILS when the environment's file is missing,
// incomplete or wrong, so an unconfigured bundle never ships.
// `vite` (dev server) does not need them: dev mode serves sample data and makes no API calls.
export default defineConfig(({ command, mode }) => {
  const envs = environments();
  const values = envs.values[mode] || {};
  if (command === 'build') {
    const problems = [...envs.problems];
    if (!envs.envs.includes(mode)) problems.push(`.env.${mode} does not exist; build with --mode <environment> for one of: ${envs.envs.join(', ') || 'none'}`);
    else if (envs.incomplete[mode]) problems.push(`.env.${mode} lacks ${envs.incomplete[mode].join(', ')}`);
    if (problems.length) throw new Error('\n[pivotly] Build aborted:\n  - ' + problems.join('\n  - ') + '\n');
  }
  let base = values.VITE_PIVOTLY_API_BASE || '';
  while (base.endsWith('/')) base = base.slice(0, -1);

  return {
    base: './',
    define: {
      'import.meta.env.VITE_PIVOTLY_API_BASE': JSON.stringify(base),
      'import.meta.env.VITE_PIVOTLY_APP_SLUG': JSON.stringify(values.VITE_PIVOTLY_APP_SLUG || ''),
      'import.meta.env.VITE_PIVOTLY_DATA_TENANT_ID': JSON.stringify(values.VITE_PIVOTLY_DATA_TENANT_ID || ''),
    },
    // Single-file build: all JS and CSS inlined into ONE index.html per environment (the file uploaded).
    // scripts/build.mjs moves dist/.build/<environment>/index.html to its final name.
    plugins: [react(), viteSingleFile()],
    build: { outDir: `dist/.build/${mode}`, emptyOutDir: true, assetsInlineLimit: 100000000, cssCodeSplit: false },
  };
});
