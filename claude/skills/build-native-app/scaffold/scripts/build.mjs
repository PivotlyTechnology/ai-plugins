// Builds every complete environment (D-114, D-115): `vite build --mode <environment>` once per .env.<environment>
// file, then dist/index.html (the home environment, src/pivotly/environments.json) and dist/index.<environment>.html
// (every other one). An incomplete environment is not built and is named; the home one must be complete.
// Run as `npm run build`.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { environments, entryFileName } from './envs.mjs';

const fail = (msg) => { console.error('build: ' + msg); process.exit(1); };
const { home, complete, incomplete, problems } = environments();
if (problems.length) fail('aborted:\n  - ' + problems.join('\n  - '));

const vite = path.resolve('node_modules', 'vite', 'bin', 'vite.js');
if (!fs.existsSync(vite)) fail('vite is not installed: run npm ci first.');
fs.rmSync('dist', { recursive: true, force: true });
for (const env of complete) {
  const run = spawnSync(process.execPath, [vite, 'build', '--mode', env], { stdio: 'inherit' });
  if (run.status !== 0) fail(`the ${env} build failed.`);
  fs.copyFileSync(path.join('dist', '.build', env, 'index.html'), path.join('dist', entryFileName(env, home)));
}
fs.rmSync(path.join('dist', '.build'), { recursive: true, force: true });
console.log('build: built ' + complete.map((env) => `${env} → dist/${entryFileName(env, home)}`).join(', '));
for (const [env, missing] of Object.entries(incomplete)) {
  console.warn(`build: ⚠ ${env} not built: .env.${env} lacks ${missing.join(', ')}`);
}
