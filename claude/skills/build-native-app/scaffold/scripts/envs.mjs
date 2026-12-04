// The app's environments (D-114, D-115), read by vite.config.js, scripts/build.mjs and scripts/verify.mjs.
//
// Every value the build takes from the environment lives in one env file per environment, .env.<environment>,
// in the app folder. The environments are the ones LLD-2 records: the names pivotly_server_info lists in
// environment_urls, and any the user added (development and production when the server lists none). There is
// no shared .env, and no .env.local or .env.<environment>.local.
// The home environment, the one the app is built and tested in (pivotly_server_info `environment`), is named in
// src/pivotly/environments.json as { "home": "<name>" }; an app without that file has the home `development`.
//   VITE_PIVOTLY_API_BASE        that environment's absolute API base, without the version (P1)
//   VITE_PIVOTLY_APP_SLUG        the app's slug: the same in every file (P2)
//   VITE_PIVOTLY_DATA_TENANT_ID  that environment's tenant UUID when the app uses a multi-tenant domain (P3)
//   VITE_APP_<NAME>              a value of the app's own that differs per environment
// Every file holds the same keys. A file holds only VITE_ keys and never a secret: its values are compiled into
// an index.html that anyone who opens the app can read. Values are written as KEY=value (quotes optional) with
// no ${...} expansion.
//
// An environment is complete when its API base and app slug are set, and its data tenant too when
// src/pivotly/surface.json lists a multi-tenant domain. A complete environment is built: the home one as
// dist/index.html (the manifest's entry_file), every other one as dist/index.<environment>.html. An incomplete
// one is not built and is named; the home one must be complete.
import fs from 'node:fs';
import path from 'node:path';

// The home environment of an app without src/pivotly/environments.json (built before D-115).
export const DEFAULT_HOME = 'development';
const ENV_NAME = /^[a-z][a-z0-9-]{0,30}$/;
const ENV_FILE = /^\.env\.([a-z][a-z0-9-]{0,30})$/;
const KEY = /^VITE_[A-Z0-9_]+$/;
const SECRET_NAME = /SECRET|TOKEN|PASSWORD|PASSWD|PRIVATE|CREDENTIAL|(^|_)KEY(_|$)/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLUG = /^[a-z][a-z0-9_-]{0,99}$/;
const BASE = 'VITE_PIVOTLY_API_BASE';
const APP_SLUG = 'VITE_PIVOTLY_APP_SLUG';
const DATA_TENANT = 'VITE_PIVOTLY_DATA_TENANT_ID';
const RETIRED_TENANT = 'VITE_PIVOTLY_TENANT_ID';

// The file an environment's build is uploaded as: the home one is index.html (the manifest's entry_file).
export const entryFileName = (env, home) => (env === home ? 'index.html' : `index.${env}.html`);

// The home environment's name from src/pivotly/environments.json, DEFAULT_HOME without the file.
function homeEnvironment(dir, problems) {
  const file = path.join(dir, 'src', 'pivotly', 'environments.json');
  if (!fs.existsSync(file)) return DEFAULT_HOME;
  let home;
  try {
    home = JSON.parse(fs.readFileSync(file, 'utf8')).home;
  } catch {
    problems.push('src/pivotly/environments.json is not valid JSON: write { "home": "<environment>" } (D-115)');
    return DEFAULT_HOME;
  }
  if (typeof home !== 'string' || !ENV_NAME.test(home) || home === 'local') {
    problems.push(`src/pivotly/environments.json "home" is not an environment name (got ${JSON.stringify(home)}): a lowercase letter, then letters, digits or -; not local (D-115)`);
    return DEFAULT_HOME;
  }
  return home;
}

function multiTenantDomains(dir) {
  try {
    return JSON.parse(fs.readFileSync(path.join(dir, 'src', 'pivotly', 'surface.json'), 'utf8')).multi_tenant_domains || [];
  } catch {
    return []; // a missing or unreadable surface.json is reported by verify and check_surface.py
  }
}

// A value as dotenv (Vite's loader) reads it: a quoted value up to its closing quote, else up to a ' #' comment.
function unquote(raw) {
  const q = raw[0];
  if (q === '"' || q === "'") {
    const end = raw.indexOf(q, 1);
    if (end > 0) return raw.slice(1, end);
  }
  const hash = raw.search(/\s#/);
  return hash < 0 ? raw : raw.slice(0, hash).trimEnd();
}

// { values, problems } of one env file. A problem here fails the build whatever the environment.
export function readEnvFile(file) {
  const name = path.basename(file);
  const values = {};
  const problems = [];
  fs.readFileSync(file, 'utf8').split(/\r?\n/).forEach((line, i) => {
    const text = line.trim();
    if (!text || text.startsWith('#')) return;
    const eq = text.indexOf('=');
    const key = (eq > 0 ? text.slice(0, eq) : text).replace(/^export\s+/, '').trim();
    const value = unquote(eq > 0 ? text.slice(eq + 1).trim() : '');
    const where = `${name} line ${i + 1}`;
    if (eq <= 0) problems.push(`${where}: not KEY=value`);
    else if (!KEY.test(key)) problems.push(`${where}: ${key} is not a VITE_ key; an env file holds only values the app may show, never a secret (D-114)`);
    else if (SECRET_NAME.test(key)) problems.push(`${where}: ${key} looks like a secret; an env file's values are compiled into index.html, readable by anyone who opens the app: keep secrets in Pivotly variables and read them in a script (D-114)`);
    else if (value.includes('$')) problems.push(`${where}: ${key} uses $; write the value itself, no \${...} expansion`);
    else if (key in values) problems.push(`${where}: ${key} is set twice`);
    else values[key] = value;
  });
  return { values, problems };
}

// What is wrong with one complete environment's values (P1-P3); an empty list when nothing is.
function valueProblems(env, v, multi) {
  const problems = [];
  const f = `.env.${env}`;
  let base = v[BASE] || '';
  while (base.endsWith('/')) base = base.slice(0, -1);
  if (!/^https?:\/\/[^/]+/i.test(base)) problems.push(`${f}: ${BASE} must be an absolute URL, e.g. https://<host>/<prefix>/api`);
  else if (/\/v\d+$/i.test(base)) problems.push(`${f}: ${BASE} must stop before the version segment (got "${base}"); endpoint paths add /v3 themselves`);
  else if (/\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(base)) problems.push(`${f}: ${BASE} points at localhost; use the public API address`);
  if (!SLUG.test(v[APP_SLUG] || '')) problems.push(`${f}: ${APP_SLUG} must be the app slug (a lowercase letter, then letters, digits, _ or -; at most 100 characters)`);
  const tenant = v[DATA_TENANT] || '';
  if (tenant && !UUID.test(tenant)) problems.push(`${f}: ${DATA_TENANT} is set but is not a UUID (got "${tenant}"); correct it or leave it empty`);
  if (tenant && !multi.length) problems.push(`${f}: ${DATA_TENANT} is set but surface.json lists no multi-tenant domain: a tenant is baked only for one (report runs would carry a tenant no role of this app holds); leave it empty`);
  return problems;
}

// What a complete environment still lacks; an empty list when it is complete.
function missingValues(v, multi) {
  const missing = [BASE, APP_SLUG].filter((k) => !v[k]);
  if (multi.length && !v[DATA_TENANT]) missing.push(`${DATA_TENANT} (surface.json lists ${multi.join(', ')})`);
  return missing;
}

// The home environment first, then the others by name.
const homeFirst = (home) => (a, b) => {
  if (a === home) return -1;
  if (b === home) return 1;
  return a.localeCompare(b);
};

// The environment names of the app folder's env files; a file that is not .env.<environment> is a problem.
function envNames(dir, home, problems) {
  const envs = [];
  for (const n of fs.readdirSync(dir).filter((f) => f === '.env' || f.startsWith('.env.'))) {
    const m = ENV_FILE.exec(n);
    if (!m || m[1] === 'local') problems.push(`${n}: not allowed; every value goes in one file per environment, .env.<environment> (no shared .env, no .local file) (D-114)`);
    else envs.push(m[1]);
  }
  return envs.sort(homeFirst(home));
}

// What differs between the env files that must not: their keys and the app slug.
function consistencyProblems(envs, values) {
  const problems = [];
  const keys = (env) => Object.keys(values[env] || {}).sort().join(', ') || 'no key';
  for (const env of envs.slice(1)) {
    if (keys(env) !== keys(envs[0])) problems.push(`.env.${env} holds ${keys(env)}; .env.${envs[0]} holds ${keys(envs[0])}: every env file holds the same keys (D-114)`);
  }
  const slugs = new Set(envs.map((env) => values[env][APP_SLUG]).filter(Boolean));
  if (slugs.size > 1) problems.push(`${APP_SLUG} differs between env files (${[...slugs].join(', ')}): the app has one slug in every environment`);
  return problems;
}

// Every environment of the app folder `dir`:
//   home        the home environment (src/pivotly/environments.json, else development)
//   envs        the environment names, the home one first
//   values      { env: { KEY: value } }
//   complete    the environments that are built
//   incomplete  { env: [what is missing] }
//   problems    what fails the build and verify
export function environments(dir = process.cwd()) {
  const problems = [];
  const home = homeEnvironment(dir, problems);
  const envs = envNames(dir, home, problems);
  if (!envs.includes(home)) problems.push(`.env.${home} is missing: the home environment (${home}) is always built (D-114, D-115)`);
  for (const key of Object.keys(process.env).filter((k) => k.startsWith('VITE_'))) {
    problems.push(`${key} is set in the shell; build values come only from the env files: unset it (D-114)`);
  }
  const multi = multiTenantDomains(dir);
  const retiredFix = multi.length ? ` and set ${DATA_TENANT}` : '';
  const values = {};
  const complete = [];
  const incomplete = {};
  for (const env of envs) {
    const read = readEnvFile(path.join(dir, `.env.${env}`));
    problems.push(...read.problems);
    values[env] = read.values;
    if (RETIRED_TENANT in read.values) problems.push(`.env.${env}: ${RETIRED_TENANT} is no longer used (it sent X-Tenant-Id on every call, so the app's roles stopped counting); remove it${retiredFix}`);
    const missing = missingValues(read.values, multi);
    if (missing.length) incomplete[env] = missing;
    else {
      complete.push(env);
      problems.push(...valueProblems(env, read.values, multi));
    }
  }
  if (incomplete[home]) problems.push(`.env.${home} lacks ${incomplete[home].join(', ')}: the home environment must be complete`);
  problems.push(...consistencyProblems(envs, values));
  return { home, envs, values, complete, incomplete, problems };
}
