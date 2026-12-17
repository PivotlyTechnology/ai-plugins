// Comprehensive pre-upload verification of the BUILT single-file app (dist/index.html).
// Tier 1 (Node-only) gates the upload in EVERY environment. Tier 2 (browser render walk) is
// defense-in-depth; mandatory with VERIFY_REQUIRE_BROWSER=1, which every run sets (F15); a loud skip only
// where no browser can be installed.
// Motivating escape: a print feature embedded a full HTML document string -> a 2nd </head> in the
// build -> Pivotly's serve-time </head> injection truncated the inline <script> -> raw-text render +
// SyntaxError. It shipped because the old gate checked </head> was PRESENT (not unique), tested the RAW
// file (not the injected one), and skipped silently with no browser. All three holes are closed here.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { environments, entryFileName } from './envs.mjs';
import { storageKeyProblems } from './storage-keys.mjs';

const DIST = path.resolve('dist');
const SRC = path.resolve('src');
const INDEX = path.join(DIST, 'index.html');
const fail = (msg) => { console.error('verify: ' + msg); process.exit(1); };
if (!fs.existsSync(INDEX)) fail('dist/index.html missing — build first (npm run build).');
// The environments (D-114, D-115): one env file each; every complete one is built and checked below, the home one
// (src/pivotly/environments.json) as dist/index.html (the file the browser walk renders), every other one as
// dist/index.<environment>.html.
const ENVS = environments();

// Mirror of Pivotly's serve-time config injection: replace the FIRST lowercase </head> with a config
// <script> block. Runtime-side checks must test the INJECTED document — the raw one can render fine even
// when the injected one is corrupt (that is exactly how this class hides).
// The stub sets a different global on purpose, so the walk stays in preview mode on sample data (P11).
const CONFIG_STUB = '<script>window.__PIVOTLY_CONFIG__={verifyInjectionStub:true};</script>';
const injectConfig = (h) => h.replace('</head>', CONFIG_STUB + '</head>');

const problems = [];
const P = (m) => problems.push(m);

// Shared by the source scans (§6–§6d): strip comments, and list the JS/TS files under a folder.
const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\n]*/g, '$1');
const SOURCE_FILE = /\.(jsx?|tsx?|mjs|cjs)$/;
// The page registry's comments stripped with its strings and regex literals kept whole, so a '//' or '/*'
// inside either never cuts the rest of a line (used by §6e and §6f, which read the registry's keys and
// imports).
function stripRegistryComments(src) {
  let out = '';
  let i = 0;
  while (i < src.length) {
    const end = commentEnd(src, i);
    if (end >= 0) {
      i = end;
      continue;
    }
    const next = literalEnd(src, i, out);
    out += src.slice(i, next);
    i = next;
  }
  return out;
}
// The index after the comment that starts at src[i], or -1 when none starts there.
function commentEnd(src, i) {
  if (src.startsWith('//', i)) {
    const end = src.indexOf('\n', i);
    return end < 0 ? src.length : end;
  }
  if (src.startsWith('/*', i)) {
    const end = src.indexOf('*/', i + 2);
    return end < 0 ? src.length : end + 2;
  }
  return -1;
}
// The index after the string or regex literal that starts at src[i], or i + 1 for any other character.
function literalEnd(src, i, before) {
  const c = src[i];
  if (c === "'" || c === '"' || c === '`') {
    return skipQuoted(src, i);
  }
  if (c === '/' && regexCanStart(before)) {
    return skipRegex(src, i);
  }
  return i + 1;
}
// A '/' opens a regex literal only where an expression can start: at the top, after an operator or
// punctuator (never after '++' or '--', which end an operand), or after a keyword that takes an expression.
const REGEX_AFTER = new Set(['', '(', ',', '=', ':', '[', '!', '&', '|', '?', '{', '}', ';', '>', '<', '+', '-', '*', '%', '~', '^']);
const REGEX_AFTER_WORD = /(?:^|[^\w$])(?:return|typeof|instanceof|in|of|new|delete|void|throw|case|do|else|yield|await)$/;
function regexCanStart(before) {
  const text = before.trimEnd();
  if (text.endsWith('++') || text.endsWith('--')) {
    return false;
  }
  return REGEX_AFTER.has(text.slice(-1)) || REGEX_AFTER_WORD.test(text.slice(-12));
}
// The index after the regex literal that opens at src[i] ('/' inside a [...] class does not close it); a line
// end before the closing '/' means it was not one.
function skipRegex(src, i) {
  let inClass = false;
  for (let j = i + 1; j < src.length; j += 1) {
    const ch = src[j];
    if (ch === '\\') {
      j += 1;
    } else if (ch === '\n') {
      return i + 1;
    } else if (ch === '[' || ch === ']') {
      inClass = ch === '[';
    } else if (ch === '/' && !inClass) {
      return j + 1;
    }
  }
  return src.length;
}
function walkSourceFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) return walkSourceFiles(p);
    return SOURCE_FILE.test(entry.name) ? [p] : [];
  });
}

// ── 1. File-level integrity ──────────────────────────────────────────────────
// Upload size: above 52,428,800 bytes the skill uploads nothing (F16, D-97): the MCP server's transfer limit,
// kept for the manual step too, although the Portal itself takes up to 209,715,200 bytes (files.md §7.13).
// Below that, Step 8 decides the path (the transfer upload, or the manual step), so there is no warning (D-75).
const PLATFORM_UPLOAD_MAX = 52_428_800;
{
  for (const m of ENVS.problems) P(m);
  for (const [env, missing] of Object.entries(ENVS.incomplete)) {
    if (env !== ENVS.home) console.warn(`verify: ⚠ ${env} not built: .env.${env} lacks ${missing.join(', ')} — it is not uploaded; name it in Still to do (D-114).`);
  }
  const files = fs.readdirSync(DIST).sort();
  const expected = ENVS.complete.map((env) => entryFileName(env, ENVS.home)).sort();
  if (files.join() !== expected.join()) P(`dist holds ${files.join(', ') || 'nothing'}; expected one single-file build per complete environment: ${expected.join(', ')} (npm run build).`);
}
// Sections 1-5b check one built file: the home environment's dist/index.html, then every other environment's.
function fileChecks(PF, raw, html, env, values) {
  if (raw[0] === 0xEF && raw[1] === 0xBB && raw[2] === 0xBF) PF('index.html starts with a UTF-8 BOM — strip it.');
  if (raw.includes(0x00)) PF('index.html contains a NUL byte — encoding corruption.');
  if (raw.length < 5 * 1024) PF(`index.html is only ${Math.round(raw.length / 1024)} KB — likely truncated.`);
  if (raw.length > PLATFORM_UPLOAD_MAX) {
    PF(`index.html is ${raw.length} bytes, above the ${PLATFORM_UPLOAD_MAX}-byte upload limit (F16) — the skill cannot upload it; shrink the build.`);
  }
}

// ── 2. Document structure & injection-safety (uniqueness, not presence) ───────
function structureChecks(PF, raw, html, env, values) {
  const one = (re, label) => { const n = (html.match(re) || []).length; if (n !== 1) PF(`expected exactly one ${label}, found ${n} — duplicates break Pivotly's </head> config injection (never embed full HTML documents in app code).`); };
  one(/<!doctype\s+html/gi, '<!doctype html>'); one(/<html[\s>]/gi, '<html>');
  one(/<head[\s>]/gi, '<head>'); one(/<\/head\s*>/gi, '</head>');
  one(/<body[\s>]/gi, '<body>'); one(/<\/body\s*>/gi, '</body>'); one(/<\/html\s*>/gi, '</html>');
  if (!/<div\s+id=["']root["']/i.test(html)) PF('no <div id="root"> mount node found.');
  const headSlice = html.slice(0, html.search(/<\/head\s*>/i));
  if (!/<head[\s>]/i.test(headSlice)) PF('the first </head> is not preceded by <head> — ambiguous injection point.');
  if (/<body[\s>]/i.test(headSlice)) PF('<body> appears before the first </head> — malformed document.');
  if (!/<script\b(?![^>]*\bsrc=)[^>]*>[\s\S]*?<\/script>/i.test(html)) PF('no inline <script> found — nothing boots the app.');
}

// ── 3. Simulated-injection script integrity (BROWSER-FREE oracle) ─────────────
// Apply the injection, tokenize inline scripts (content runs to the first </script>), and syntax-check
// each with `node --check`. If injection lands inside a script, the extracted code is truncated and
// fails to parse — caught with no browser. Makes the local-build environment safe.
function injectionChecks(PF, raw, html, env, values) {
  const injected = injectConfig(html);
  const scripts = [];
  const re = /<script\b([^>]*)>/gi; let m;
  while ((m = re.exec(injected))) {
    if (/\bsrc\s*=/.test(m[1])) continue;
    const start = re.lastIndex, end = injected.indexOf('</script>', start);
    if (end === -1) { PF('an inline <script> is never closed after injection — script truncated.'); break; }
    scripts.push({ code: injected.slice(start, end), module: /type\s*=\s*["']module["']/i.test(m[1]) });
    re.lastIndex = end + 9;
  }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'verify-'));
  try {
    scripts.forEach((s, i) => {
      const fp = path.join(tmp, `s${i}.${s.module ? 'mjs' : 'js'}`);
      fs.writeFileSync(fp, s.code);
      try { execFileSync(process.execPath, ['--check', fp], { stdio: 'pipe' }); }
      catch (error) { PF(`inline script #${i} FAILS to parse after simulated config injection — injection corrupts/truncates it (the runtime-breaking class): ${String(error.stderr || error.message).split('\n').find((l) => /Error/.test(l)) || 'parse error'}`); }
    });
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

// ── 4. Self-containment ──────────────────────────────────────────────────────
function selfContainmentChecks(PF, raw, html, env, values) {
  const push = (arr, why) => {
    if (!arr.length) return;
    const more = arr.length > 4 ? ' (+' + (arr.length - 4) + ' more)' : '';
    PF(`${why}: ${[...new Set(arr)].slice(0, 4).join(', ')}${more}`);
  };
  push([...html.matchAll(/\b(?:src|href)=["'`](https?:)?\/\/[^"'`]+["'`]/gi)].map((x) => x[0]), 'external/protocol-relative src/href');
  push([...html.matchAll(/@import\s+(?:url\()?["']?(https?:)?\/\/[^"')]+/gi)].map((x) => x[0]), 'CSS @import of a remote stylesheet');
  push([...html.matchAll(/url\(\s*["']?(https?:)?\/\/[^"')]+/gi)].map((x) => x[0]), 'CSS url() referencing a remote asset');
  push([...html.matchAll(/sourceMappingURL=(?!data:)[^\s"']+\.map/gi)].map((x) => x[0]), 'external source-map reference');
  push([...html.matchAll(/\b(?:src|href)=["'`](?!https?:|\/\/|data:|blob:|#|mailto:)([^"'`]+)["'`]/gi)].map((x) => x[1]).filter((u) => u && u !== 'index.html'), 'relative asset reference to a sibling file');
  push([...html.matchAll(/(?<![\w$.])import\s*\(\s*["'`](?:https?:)?\/\/[^"'`]+/g)].map((x) => x[0]), 'import() of a remote module (D-103)');
}

// ── 5. No dev leftovers / baked configuration ─────────────────────────────────
function bakedValueChecks(PF, raw, html, env, values) {
  if (/\blocalhost\b|\b127\.0\.0\.1\b/i.test(html)) PF('references localhost/127.0.0.1 — dev URL leaked.');
  if (/import\.meta\.env\b/.test(html)) PF('literal import.meta.env present — env not statically replaced.');
  if (/%VITE_[A-Z0-9_]+%|__vite__/.test(html)) PF('unreplaced build placeholder present.');
  // The values themselves are checked in scripts/envs.mjs (ENVS.problems above); here, that this file holds its
  // environment's values, so a build is never uploaded under another environment's name.
  let base = values.VITE_PIVOTLY_API_BASE || '';
  while (base.endsWith('/')) base = base.slice(0, -1);
  if (base && !html.includes(base)) PF(`the API base of .env.${env} was not found in the bundle: ${base}`);
  const slug = values.VITE_PIVOTLY_APP_SLUG || '';
  if (slug && !['"', "'", '`'].some((q) => html.includes(q + slug + q))) PF('the baked app slug was not found in the bundle: ' + slug);
  const dataTenant = values.VITE_PIVOTLY_DATA_TENANT_ID || '';
  if (dataTenant && !['"', "'", '`'].some((q) => html.includes(q + dataTenant + q))) PF(`the data tenant of .env.${env} was not found in the bundle: ${dataTenant}`);
}

// ── 5b. Frame and bridge rules (the built file) ──────────────────────────────
function frameChecks(PF, raw, html, env, values) {
  if (!html.includes('</head>')) PF('the closing head tag is not lowercase — Pivotly inserts its config before the exact lowercase </head>.');
  if (!/<meta\s+charset=["']?utf-8["']?\s*\/?>/i.test(html.slice(0, 1024))) PF('<meta charset="utf-8"> is missing from the top of the document (the blob: document has no charset).');
  const devNames = html.match(/VITE_DEV_ACCESS_TOKEN|PIVOTLY_DEV_TOKEN|dev_token/g);
  if (devNames) PF(`dev-token name(s) in the bundle: ${[...new Set(devNames)].join(', ')} — dev-only code must sit behind import.meta.env.DEV and never read a token from env, storage or the URL.`);
  const jwt = html.match(/eyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/);
  if (jwt) PF('a JWT-shaped string is in the bundle — never bake a token.');
}
function checkBuild(env, raw, html) {
  const values = ENVS.values[env] || {};
  const PF = (m) => problems.push(env === ENVS.home ? m : `${entryFileName(env, ENVS.home)}: ${m}`); // this file's problems
  for (const check of [fileChecks, structureChecks, injectionChecks, selfContainmentChecks, bakedValueChecks, frameChecks]) check(PF, raw, html, env, values);
}
for (const env of ENVS.complete) {
  const file = path.join(DIST, entryFileName(env, ENVS.home));
  if (!fs.existsSync(file)) continue; // named by the dist listing above
  const bytes = fs.readFileSync(file);
  checkBuild(env, bytes, bytes.toString('utf8'));
}
try {
  JSON.parse(fs.readFileSync(path.join(SRC, 'pivotly', 'surface.json'), 'utf8'));
} catch {
  P('src/pivotly/surface.json is missing or not valid JSON.');
}

// ── 5c. Packages (D-103): the lockfile matches package.json; the Node version the scaffold pins ─────────────
// Every install after the first is `npm ci` on this lockfile, and the app kit carries it, so a rebuild uses
// exactly the same versions. A Node major other than the pinned LTS only warns.
function readJsonOrNull(file, label) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    P(`lockfile: ${label} is missing or not valid JSON — run npm install once, keep the lockfile it writes, then npm ci (D-103).`);
    return null;
  }
}
function lockfileDrift(pkg, root) {
  const drift = [];
  for (const field of ['dependencies', 'devDependencies']) {
    const want = pkg[field] || {};
    const have = root[field] || {};
    for (const name of new Set([...Object.keys(want), ...Object.keys(have)])) {
      if (want[name] !== have[name]) drift.push(`${field}.${name}`);
    }
  }
  return drift.sort((a, b) => a.localeCompare(b));
}
{
  const pkg = readJsonOrNull('package.json', 'package.json');
  const lock = pkg && readJsonOrNull('package-lock.json', 'package-lock.json');
  const root = lock?.packages?.[''];
  if (lock && !root) P('lockfile: package-lock.json has no root entry (lockfileVersion 2 or later) — run npm install with npm 7 or later, then npm ci (D-103).');
  if (pkg && root) {
    const drift = lockfileDrift(pkg, root);
    if (drift.length) P(`lockfile: package-lock.json is out of step with package.json (${drift.join(', ')}) — run npm install, keep the lockfile it writes, then npm ci (D-103).`);
  }
  const pinned = /^\D*(\d+)/.exec(pkg?.engines?.node || '')?.[1];
  const running = process.versions.node.split('.')[0];
  if (pinned && pinned !== running) console.warn(`verify: ⚠ node (warn) this build runs on Node ${process.version}; the scaffold pins Node ${pinned}, the latest LTS (package.json engines). Not blocking (D-103).`);
}

// ── 6. Source-level root-cause ban ───────────────────────────────────────────
{
  const FORBIDDEN = /<\/head\s*>|<head[\s>]|<!doctype\s+html|<html[\s>]|<\/html\s*>/i;
  for (const f of walkSourceFiles(SRC)) { const mm = stripComments(fs.readFileSync(f, 'utf8')).match(FORBIDDEN); if (mm) P(`source file embeds a document token "${mm[0]}" (${path.relative(process.cwd(), f)}) — build print/export docs with DOM APIs, never an HTML string.`); }
}

// ── 6b. Data-layer discipline (K-09): no bespoke eager store; no unbounded reads ────────
// A generated page/report must fetch through the TanStack Query hooks (src/pivotly/hooks.js), NOT a
// global context store that eagerly loads whole domains, and NOT coreDataRead({all:true}) on a page
// path. Those deviations render identically to a compliant app, so no render/surface gate can see
// them — this static scan is the only one that can. Honest limit: heuristic + model-run,
// evadable; proves shape, not correctness. A documented TD § Exceptions case opts a file out of signals 1
// and 2 with a file-level pragma:  // pivotly-datalayer-exception: <reason>  (signals 3 and 4 take only the
// eager-load pragma below)
{
  const PRAGMA = /pivotly-datalayer-exception:\s*\S/;              // documented TD § Exceptions opt-out for signals 1/2
  const EAGER_PRAGMA = /pivotly-eager-load-exception:\s*\S/;       // strict, requirement-cited opt-out for signals 3/4
  const INFRA = /src[\\/]pivotly[\\/](bridge\.js|api[\\/])/;      // the modules that DEFINE the request mechanics
  const IN_PIVOTLY = /src[\\/]pivotly[\\/]/;                       // sanctioned hook wrappers live here
  const IN_PAGES = /src[\\/]pages[\\/]/;                           // a page reading its own surfaces is on-demand
  const IN_SHELL = /src[\\/]shell[\\/]/;                           // the layout around the pages (D-53)
  const READ = 'useDomainList|useView|usePicklist|coreDataRead|executeView|resolvePicklist';
  const BOOTSTRAP = /\buse(?:CoreData|AllDomains|AllData|Bootstrap|Prefetch|Preload|StartupData|InitialData|EagerLoad)\b/;
  for (const f of walkSourceFiles(SRC)) {
    if (INFRA.test(f)) continue;
    const rawSrc = fs.readFileSync(f, 'utf8');
    const dlExempt = PRAGMA.test(rawSrc);                          // exempts signals 1/2 only, never 3/4
    const code = stripComments(rawSrc);
    const rel = path.relative(process.cwd(), f);
    // Signal 1 — a context store that itself loads domains (the eager "global store" anti-pattern).
    if (!dlExempt && /createContext\s*\(/.test(code) && /(coreDataRead|executeView)\s*\(/.test(code)) {
      P(`data-layer: ${rel} is a context store that performs domain reads (createContext + coreDataRead/executeView) — the eager "load every domain into one global store" anti-pattern (K-09). Fetch page data through the hooks in src/pivotly/hooks.js and propagate writes via query invalidation, or document a real exception with a // pivotly-datalayer-exception: <reason> pragma.`);
    }
    // Signal 2 — an unbounded eager read (whole-domain pull) instead of pagination / a data_view.
    if (!dlExempt && /coreDataRead\s*\([^;]*?all:\s*true/.test(code)) {
      P(`data-layer: ${rel} passes all:true to coreDataRead — an unbounded whole-domain read (LLD-2 §4). Lists must paginate (default limit 100); aggregations come from a published data view (dvw-…). Document a real exception with a // pivotly-datalayer-exception: <reason> pragma.`);
    }
    // Signals 3 & 4 — no domain/data_view/picklist is loaded at app start & held app-wide; all resolve on
    // demand (K-09). Strict opt-out only, citing the requirement: // pivotly-eager-load-exception: <reason>.
    if (!EAGER_PRAGMA.test(rawSrc)) {
      // local wrappers of a read hook (e.g. const useDomain = d => useDomainList(d,…)) count as reads too.
      const wrappers = new Set();
      for (const m of code.matchAll(new RegExp(String.raw`(?:const|let|var|function)\s+(use[A-Z]\w*)\b[^\n;]*?(?:${READ})\s*\(`, 'g'))) wrappers.add(m[1]);
      const tokens = [...READ.split('|'), ...wrappers];
      let reads = 0;
      for (const t of tokens) reads += (code.match(new RegExp(String.raw`\b${t}\s*\(`, 'g')) || []).length;
      const joinsLoading = /\.(some|every)\s*\(/.test(code) && /\b(isLoading|isPending)\b/.test(code);
      const isShell = /(^|[\\/])(App|Shell|AppShell|Layout|Root|Gate)\.(jsx?|tsx?)$/.test(f) || IN_SHELL.test(f) || /<AppShell\b|<Routes\b|createBrowserRouter/.test(code);
      // Signal 3 (WARN) — an aggregator above the page switch that fans out ≥3 reads and joins their loading
      // (the useCoreData shape). Pages are on-demand by definition, so they're excluded; so is pivotly/ infra.
      if (!IN_PIVOTLY.test(f) && !IN_PAGES.test(f) && reads >= 3 && joinsLoading)
        console.warn(`verify: ⚠ data-layer (warn) ${rel} — an aggregator that fans out ${reads} domain/view/picklist reads and joins their loading state (the "load every domain at start" shape). Resolve each on demand from the surface that needs it; data the layout shows on every screen is a declared shell read (surface.json shell.reads, through useShellDomainList / useShellView in src/shell/). If a requirement truly needs load-at-start, cite it: // pivotly-eager-load-exception: <reason>. Heuristic, not blocking.`);
      // Signal 4 (FAIL) — the shell / router-parent (App.jsx, the layout in src/shell/) must issue NO page
      // reads: they gate first paint for everything. The layout's own data goes through the shell hooks
      // (useShellDomainList / useShellView, src/pivotly/shellData.js), declared in surface.json shell.reads (§6g).
      if (isShell && !IN_PIVOTLY.test(f) && (reads > 0 || BOOTSTRAP.test(code)))
        P(`data-layer: ${rel} is the app shell / router-parent but issues domain/view/picklist reads (or pulls a bootstrap/all-domains hook) before any page mounts — that loads data app-wide at start and gates first paint (K-09). The shell reads no page data: data the layout shows goes through useShellDomainList / useShellView, each source declared in surface.json shell.reads and the app's runtime_services.data (D-54). Strict exception only, citing the requirement: // pivotly-eager-load-exception: <reason>.`);
    }
  }
}

// ── 6c. UI-primitive discipline (K-09): compose Mantine, don't shadow it ─────────────────────
// A generated page is composed from Mantine primitives + a createTheme override (src/pivotly/theme.js),
// NOT a parallel hand-rolled UI kit (raw <div>/<span> + inline style reimplementing Card/Button/Select/…)
// that loses a11y, light/dark theming, and the guarded typed inputs. FAIL (crisp, ~0 FP): a private kit
// that shadows Mantine primitive names. WARN (heuristic — UI's fuzzier ceiling): heavy page-level
// inline style; a raw clickable <div>. Opt a file out with:  // pivotly-ui-exception: <reason>
{
  const PRAGMA = /pivotly-ui-exception:\s*\S/;
  const MANTINE = new Set(['Card', 'Button', 'Select', 'Table', 'Badge', 'Modal', 'Group', 'Stack', 'Pill', 'Paper', 'Tabs', 'Menu', 'Alert', 'Tooltip', 'Grid', 'Flex', 'SimpleGrid', 'MultiSelect', 'Checkbox', 'TextInput', 'NumberInput']);
  const PAGES = path.join(SRC, 'pages');
  for (const f of walkSourceFiles(SRC)) {
    const rawSrc = fs.readFileSync(f, 'utf8');
    if (PRAGMA.test(rawSrc)) continue;
    const code = stripComments(rawSrc);
    const rel = path.relative(process.cwd(), f);
    // FAIL — a private kit that SHADOWS Mantine primitives (reimplements a same-named component from raw
    // markup, not imported from @mantine/core). Requires inline style + raw <div>/<span> to exclude thin wrappers.
    const mantineImports = new Set();
    // "a as b" splits into [a, as, b]: an import binds the last name, an export names the first.
    for (const m of code.matchAll(/import\s*\{([^}]*)\}\s*from\s*['"]@mantine\/core['"]/g))
      for (const nm of m[1].split(',')) { const n = nm.trim().split(/\s+/).pop(); if (n) mantineImports.add(n); }
    const exported = new Set();
    for (const m of code.matchAll(/export\s+(?:function|const)\s+([A-Z][A-Za-z0-9]*)/g)) exported.add(m[1]);
    for (const m of code.matchAll(/export\s*\{([^}]*)\}/g))
      for (const nm of m[1].split(',')) { const n = nm.trim().split(/\s+/)[0]; if (n) exported.add(n); }
    const shadowed = [...exported].filter((n) => MANTINE.has(n) && !mantineImports.has(n));
    if (shadowed.length >= 2 && /style=\{\{/.test(code) && /<(?:div|span)\b/.test(code))
      P(`ui: ${rel} defines a private UI kit that shadows Mantine primitives (${shadowed.join(', ')}) with inline-styled raw markup and no matching @mantine/core import — compose Mantine primitives + a createTheme override (src/pivotly/theme.js) instead (K-09). If a primitive is genuinely missing from Mantine, document it in the TD (§ Exceptions) and mark the file // pivotly-ui-exception: <reason>.`);
    // WARN (heuristic, non-blocking) — pages should compose Mantine, not hand-roll inline-styled markup.
    if (f.startsWith(PAGES + path.sep)) {
      const density = (code.match(/style=\{\{/g) || []).length;
      if (density >= 8) console.warn(`verify: ⚠ ui (warn) ${rel} — heavy page-level inline styling (${density}× style={{); prefer Mantine primitives + theme tokens (K-09). Heuristic, not blocking.`);
      if (/<div\b[^>]*\bonClick=/.test(code)) console.warn(`verify: ⚠ ui (warn) ${rel} — raw <div onClick>; use a Mantine <Button>/<ActionIcon>/<NavLink> for focus/keyboard/ARIA (K-09). Heuristic, not blocking.`);
    }
  }
}

// Security rules (D-103): the app runs on the Portal's origin with scripts and same-origin access, so HTML or
// code from data, a javascript: link or code loaded from elsewhere runs with the Portal's rights. Checked in
// every file under src/ (never in the bundle, whose libraries hold such code safely), and never waivable for a
// ported file (F43). Each entry: [rule id, pattern, what was found]. A value counts as checked only when it is
// a quoted literal or a safeUrl() call; the lookaheads also refuse a space, so `\s*` cannot back off onto the
// space before `safeUrl(` or the quote. A rule marked BARE_LOCATION reads a bare `location` as the window's and is
// skipped in a file that binds its own (`const location`, a parameter, a destructured field, one with a default,
// or a first one with a literal default, `{ location = null }`), where it is data.
const NAVIGATION = 'a navigation to a value not passed through safeUrl()';
const BARE_LOCATION = true;
const OWN_LOCATION = /\b(?:const|let|var)\s+location\b|[({,]\s*location\s*[,})]|\blocation\s*=>/;
const OWN_LOCATION_DEFAULT = /,\s*location\s*=(?![=>])/;
const OWN_LOCATION_LITERAL = /[{(]\s*location\s*=\s*(?:null|undefined|true|false|\d[\d.]*|\[\s*\])\s*[,)}]/;
const SECURITY_RULES = [
  ['html-sink', /\bdangerouslySetInnerHTML\b/, 'dangerouslySetInnerHTML'],
  ['html-sink', /\.\s*(?:inner|outer)HTML\s*\+?=(?!=)/, 'an innerHTML or outerHTML assignment'],
  ['html-sink', /\[\s*['"`](?:inner|outer)HTML['"`]\s*\]\s*\+?=(?!=)/, 'an innerHTML or outerHTML assignment'],
  ['html-sink', /\binsertAdjacentHTML\s*\(/, 'insertAdjacentHTML()'],
  ['html-sink', /\bdocument\s*\.\s*write(?:ln)?\s*\(/, 'document.write()'],
  ['html-sink', /\bcreateContextualFragment\s*\(/, 'createContextualFragment()'],
  ['html-sink', /\.\s*srcdoc\s*=(?!=)/i, "a frame's srcdoc set from code"],
  ['html-sink', /\btype\s*:\s*['"`]text\/html['"`]/, 'a Blob or File of HTML'],
  ['code-eval', /(?:(?<![\w$.])|\b(?:window|globalThis|self)\s*\.\s*)eval\(/, 'eval()'],
  ['code-eval', /(?<![\w$])(?:new\s+)?Function\(/, 'Function() or new Function()'],
  ['code-eval', /\b(?:setTimeout|setInterval)\s*\(\s*['"`]/, 'a timer given a string of code'],
  ['code-eval', /\bsetAttribute\s*\(\s*['"`]on\w+['"`]/i, 'an event handler set from text'],
  ['url-scheme', /['"`]\s*(?:javascript|vbscript)\s*:/i, 'a javascript: or vbscript: URL'],
  ['url-scheme', /['"`]\s*data:text\/html/i, 'a data:text/html URL'],
  ['url-scheme', /\bhref\s*=\s*\{(?!\s*(?:safeUrl\s*\(|`#))/, 'a link built from a value without safeUrl()'],
  ['url-scheme', /\.\s*(?:href|formAction)\s*=(?!=)\s*(?![\s'"]|`#|safeUrl\s*\()/, 'a link or form target set from a value without safeUrl()'],
  ['url-scheme', /\b(?:form|[A-Za-z_$][\w$]{0,40}Form)\s*\.\s*action\s*=(?!=)\s*(?![\s'"]|`#|safeUrl\s*\()/, 'a link or form target set from a value without safeUrl()'],
  ['url-scheme', /\b(?:form|[A-Za-z_$][\w$]{0,40}Form)Ref\s*\.\s*current\s*\.\s*action\s*=(?!=)\s*(?![\s'"]|`#|safeUrl\s*\()/, 'a link or form target set from a value without safeUrl()'],
  ['url-scheme', /\b(?:e|ev|evt|event)\s*\.\s*(?:target|currentTarget)\s*\.\s*action\s*=(?!=)\s*(?![\s'"]|`#|safeUrl\s*\()/, 'a link or form target set from a value without safeUrl()'],
  ['url-scheme', /\bdocument\s*\.\s*forms\s*\[[^\]]*\]\s*\.\s*action\s*=(?!=)\s*(?![\s'"]|`#|safeUrl\s*\()/, 'a link or form target set from a value without safeUrl()'],
  ['url-scheme', /\bwindow\s*\.\s*open\s*\(\s*(?![\s'"]|safeUrl\s*\()/, 'window.open() with a value not passed through safeUrl()'],
  ['url-scheme', /\b(?:window|document|globalThis|self|top|parent)\s*\.\s*location\s*\.\s*(?:assign|replace)\s*\(\s*(?![\s'"]|safeUrl\s*\()/, NAVIGATION],
  ['url-scheme', /(?<![\w$.])location\s*\.\s*(?:assign|replace)\s*\(\s*(?![\s'"]|safeUrl\s*\()/, NAVIGATION, BARE_LOCATION],
  ['url-scheme', /\b(?:window|document|globalThis|self|top|parent)\s*\.\s*location\s*=(?!=)\s*(?![\s'"]|safeUrl\s*\()/, NAVIGATION],
  ['url-scheme', /(?<![\w$.])location\s*=(?!=)\s*(?![\s'"{]|safeUrl\s*\()/, NAVIGATION, BARE_LOCATION],
  ['remote-code', /(?<![\w$.])import\(\s*['"`](?:https?:)?\/\//, 'an import() of a URL or of a computed specifier'],
  ['remote-code', /(?<![\w$.])import\(\s*(?![\s'"]|`\.{1,2}\/)/, 'an import() of a URL or of a computed specifier'],
  ['remote-code', /\bimportScripts\s*\(/, 'importScripts()'],
  ['remote-code', /\bcreateElement\s*\(\s*['"`]script['"`]/i, 'a script element created at run time'],
  ['remote-code', /\bnew\s+(?:Shared)?Worker\s*\(/, 'a worker'],
  ['remote-code', /\bsetAttribute\s*\(\s*['"`](?:src|href)['"`]\s*,\s*(?!\s|['"`]#)/i, 'a src or href set at run time'],
];
const SECURITY_FIX = {
  'html-sink': 'show text as text; HTML from data only inside an <iframe sandbox="" srcDoc>',
  'code-eval': 'call a function instead',
  'url-scheme': 'pass every link, form target, frame address and navigation built from a value through safeUrl() from src/pivotly/safeUrl.js; a form action that is a function goes in onSubmit (or onClick) instead',
  'remote-code': 'the app is one self-contained file: bundle the code',
};
// A JSX or HTML tag read whole by tagEnd() (§6j2): braces are counted to any depth, quoted attribute values and
// template literals inside braces skipped, so an attribute may hold '>', as in `() => { if (a) { b(); } }`, `a > b`
// or title="A > B". Each tag comes `whole`, which a rule looking for an attribute reads, and `cut` where the next
// tag of its kind opens, which the sandbox rule reads, so a later tag's sandbox="" is never read as an earlier
// one's and a "<iframe" inside an attribute never hides the attributes after it.
const IFRAME_OPEN = /<iframe\b/g;
const FORM_TARGET_OPEN = /<(?:form|button|input)\b/g;
function wholeTags(code, open) {
  const starts = [...code.matchAll(open)].map((m) => m.index);
  return starts.map((s, k) => {
    const whole = code.slice(s, tagEnd(code, s) + 1);
    return { whole, cut: whole.slice(0, (starts[k + 1] ?? code.length) - s) };
  });
}
function securityProblems(rel, code) {
  const ownLocation = [OWN_LOCATION, OWN_LOCATION_DEFAULT, OWN_LOCATION_LITERAL].some((re) => re.test(code));
  const found = SECURITY_RULES.filter(([, re, , bare]) => !(bare && ownLocation) && re.test(code)).map(([id, , what]) => [id, what]);
  for (const tag of wholeTags(code, IFRAME_OPEN)) {
    if (/\bsrc\s*=\s*\{(?!\s*safeUrl\s*\()/.test(tag.whole)) found.push(['url-scheme', 'a frame address built from a value without safeUrl()']);
  }
  // action / formAction only on the tags that submit (a component's own `action` prop is not a URL).
  for (const tag of wholeTags(code, FORM_TARGET_OPEN)) {
    if (/\b(?:action|formAction)\s*=\s*\{(?!\s*safeUrl\s*\()/.test(tag.whole)) found.push(['url-scheme', 'a form target built from a value without safeUrl()']);
  }
  const unique = [...new Map(found.map(([id, what]) => [`${id} ${what}`, [id, what]])).values()];
  return unique.map(([id, what]) => `${rel}: ${id} — ${what}: it would run with the Portal's rights (D-103). Fix: ${SECURITY_FIX[id]}. Never waived.`);
}

// ── 6d. Source rules (src/) — native-apps reference §2.3, §3.1–§3.4, §3.6, §3.7, §6.1–§6.4 and the skill's runtime rules ──
{
  const BRIDGE = /src[\\/]pivotly[\\/]bridge\.js$/;
  const STORAGE = /src[\\/]pivotly[\\/]storage\.js$/;
  // This app's storage prefix, from the home environment's env file (every environment has the same slug, D-114).
  const APP_SLUG = ENVS.values[ENVS.home]?.VITE_PIVOTLY_APP_SLUG;
  const APP_PREFIX = `pivotly.app.${APP_SLUG || '<app_slug>'}.`;
  let bridgeSrc = '';
  for (const f of walkSourceFiles(SRC)) {
    const raw = fs.readFileSync(f, 'utf8');
    const code = stripComments(raw);
    const rel = path.relative(process.cwd(), f);
    if (BRIDGE.test(f)) bridgeSrc = code;
    const dlg = code.match(/(?<![\w$.])(?:window\.)?(alert|confirm|prompt|print)\s*\(/);
    if (dlg) P(`${rel}: calls ${dlg[1]}() — modal dialogs and print are blocked in the frame; use an in-app dialog (ConfirmDialog).`);
    if (/\b(pushState|replaceState)\s*\(|\b(BrowserRouter|createBrowserRouter)\b/.test(code)) P(`${rel}: path-based history routing — the app runs from a blob: URL; use in-memory or #hash routes.`);
    if (/\b(localStorage|sessionStorage)\s*\.\s*clear\s*\(/.test(code)) P(`${rel}: clears browser storage — it is shared with the Portal; remove only this app's keys (appStorage().removeAll()).`);
    if (!STORAGE.test(f) && /\b(localStorage|sessionStorage)\b/.test(code)) P(`${rel}: uses browser storage directly — go through src/pivotly/storage.js so every key starts with pivotly.app.<app_slug>.`);
    // Never waived (P12, D-128): a key outside this app's prefix; scripts/storage-keys.mjs has the rule and its two
    // exceptions. It reads the file with its strings kept, so a '//' inside a string never hides a write.
    for (const k of storageKeyProblems(raw, { file: f, slug: APP_SLUG })) {
      P(`${rel}:${k.line}: ${k.op === 'set' ? 'writes' : 'removes'} the storage key "${k.key.replace(/\s/g, '·')}" outside this app's prefix ${APP_PREFIX} — the frame shares the Portal's storage, its sign-in and sign-out signals included (P12, D-128). Never waived.`);
    }
    // Offline (F44, D-86): IndexedDB only under this app's names (appDbName); never the Portal's service worker,
    // the Cache API (the Portal's worker deletes every cache it does not know) or a listing of every database.
    if (/(?:\bindexedDB\s*\.\s*(?:open|deleteDatabase)|(?<![\w$.])(?:openDB|deleteDB)|\bnew\s+Dexie)\s*\((?!\s*appDbName\s*\()/.test(code)) P(`${rel}: uses browser storage directly — an IndexedDB database named without appDbName() from src/pivotly/storage.js; every database starts with pivotly.app.<app_slug>. (F44).`);
    if (/\bindexedDB\s*\.\s*databases\s*\(/.test(code)) P(`${rel}: lists every IndexedDB database — the origin is shared with the Portal and other apps; open only this app's databases, by appDbName() (F44).`);
    if (/\bnavigator\s*\.\s*serviceWorker\b|\bServiceWorkerRegistration\b/.test(code)) P(`${rel}: uses the service worker API — the Portal's own service worker controls this origin; an app never registers, unregisters or messages one (F44).`);
    if (/(?<![\w$])caches\s*\.\s*(?:open|delete|keys|match|matchAll|has)\s*\(/.test(code)) P(`${rel}: uses the Cache API — the Portal's service worker deletes every cache it does not know when it updates; keep offline data in IndexedDB through appDbName() (F44).`);
    // Environment values (D-114): an absolute URL or a UUID is read from import.meta.env (the env files), never written here.
    const url = code.match(/["'`]https?:\/\/(?!www\.w3\.org\/)[^"'`\s]*/);
    if (url) P(`${rel}: writes the absolute URL ${url[0].slice(1)} — a value tied to an environment goes in every env file as VITE_APP_<NAME> and is read as import.meta.env.VITE_APP_<NAME> (D-114).`);
    const uuid = code.match(/\b(?!00000000-0000-0000-0000-)[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/i);
    if (uuid) P(`${rel}: writes the UUID ${uuid[0]} — an id differs per environment: put it in every env file as VITE_APP_<NAME> and read it as import.meta.env.VITE_APP_<NAME> (D-114; sample data uses 00000000-0000-0000-0000-… ids).`);
    if (/\bancestorOrigins\b|\bdocument\.referrer\b|\bapiBaseUrl\b/.test(code)) P(`${rel}: reads a run-time source for the API base (ancestorOrigins / referrer / injected apiBaseUrl) — the baked VITE_PIVOTLY_API_BASE is the only source.`);
    if (!BRIDGE.test(f) && /__PIVOTLY_RUNTIME_CONFIG__/.test(code)) P(`${rel}: reads the injected runtime config — only bridge.js may, and only to detect preview mode.`);
    if (!BRIDGE.test(f) && /(?<![\w$.])fetch\s*\(/.test(code)) P(`${rel}: calls fetch() directly — use the bridge (request/get/post/… or fetchRaw), which owns the token and the headers.`);
    for (const m of code.matchAll(/\b(?:get|post|put|patch|del|request|fetchRaw)\(\s*([`'"])(\/[^`'"]*)/g)) {
      if (!m[2].startsWith('/v3/')) P(`${rel}: request path "${m[2]}" does not start with /v3/ — URL = baked base (no version) + versioned path.`);
    }
    if (/\b(VITE_DEV_ACCESS_TOKEN|PIVOTLY_DEV_TOKEN|dev_token)\b/.test(code)) P(`${rel}: dev-token name in source — tokens come only from the Portal bridge.`);
    for (const msg of securityProblems(rel, code)) P(msg);
    // The tenant is sent only by the helpers (P3): records.js adds tenant_id, processEngine.js / reports.js /
    // permissions.js send X-Tenant-Id through config.js tenantHeaders(). Page and layout code never do.
    if (!/src[\\/]pivotly[\\/]/.test(f)) {
      if (/x-tenant-id/i.test(code)) P(`${rel}: sets X-Tenant-Id — only the helpers send the tenant (process-engine resolves and actions on a multi-tenant domain, report runs with their status reads and PDF downloads, a withTenant permission check; P3).`);
      if (/\btenantHeaders\b/.test(code)) P(`${rel}: uses tenantHeaders() — only src/pivotly/api/processEngine.js, reports.js and permissions.js may (P3).`);
      if (/\btenant_id\s*:/.test(code)) P(`${rel}: passes tenant_id — the Core Data helpers add it for the domains in surface.json multi_tenant_domains; page code never does (F20, P3).`);
    }
  }
  if (!bridgeSrc) P('src/pivotly/bridge.js is missing — the Portal bridge must not be removed.');
  else {
    if (!/\.source\s*!==\s*window\.parent/.test(bridgeSrc) || !/\.origin\s*!==/.test(bridgeSrc)) P('bridge.js: the message sender check (event.source === window.parent and the Portal origin) is missing.');
    if (!/X-App-Slug/.test(bridgeSrc)) P('bridge.js: requests do not set X-App-Slug.');
    if (!/USER_NOT_IN_IAM/.test(bridgeSrc)) P('bridge.js: USER_NOT_IN_IAM is not handled (no refresh, no retry).');
  }
}

// ── 6e. Page registry — every page written under src/pages/ is registered by its page_slug ──
{
  const PAGES_DIR = path.join(SRC, 'pages');
  const REGISTRY = path.join(PAGES_DIR, 'index.js');
  const NOT_PAGES = new Set(['index.js', 'GenericPage.jsx']);
  if (fs.existsSync(PAGES_DIR)) {
    const registry = fs.existsSync(REGISTRY) ? stripRegistryComments(fs.readFileSync(REGISTRY, 'utf8')) : '';
    if (!registry) {
      P('src/pages/index.js is missing — the page registry must not be removed.');
    }
    const pageFiles = fs.readdirSync(PAGES_DIR).filter((name) => SOURCE_FILE.test(name) && !NOT_PAGES.has(name));
    for (const name of pageFiles) {
      const base = name.replace(SOURCE_FILE, '');
      if (!registry.includes(`'./${base}'`) && !registry.includes(`"./${base}"`)) {
        P(`src/pages/${name} is not registered in src/pages/index.js — the app only renders registered pages (others fall back to GenericPage); add it under its page_slug.`);
      }
    }
  }
}

// ── 6f. GenericPage field specs (D-49) — src/pivotly/pageFields.json ─────────
// The page resolve carries no field specs, so a page GenericPage renders takes its typed form from
// pageFields.json (page_slug → { fields: [{ name, label, type, required, picklist?, options?, fk? }],
// searchField }), in live and preview mode alike. Every surface.json page with no component in
// src/pages/index.js that writes a domain (its record actions) needs an entry with at least one field.
// surface.json names no attributes, so the field names are not checked against the domain: they are
// written from LLD-1.
const readJson = (file) => {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null; // reported by the caller (pageFields.json) or by §5 (surface.json)
  }
};
const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
// The index after the string that opens at src[i] (a ', " or ` quote), its escapes skipped.
function skipQuoted(src, i) {
  const quote = src[i];
  let j = i + 1;
  while (j < src.length && src[j] !== quote) {
    j += src[j] === '\\' ? 2 : 1;
  }
  return j + 1;
}
const OPENERS = new Set(['(', '[', '{']);
const CLOSERS = new Set([')', ']', '}']);
const QUOTES = new Set(["'", '"', '`']);
// The top-level entries of the object literal whose '{' is at src[open], so nothing inside a value (a
// nested object, a ternary, a call) is taken for an entry.
function objectEntries(src, open) {
  const entries = [];
  let depth = 0;
  let start = open + 1;
  let i = open;
  while (i < src.length) {
    const c = src[i];
    if (QUOTES.has(c)) {
      i = skipQuoted(src, i);
      continue;
    }
    depth += OPENERS.has(c) ? 1 : 0;
    depth -= CLOSERS.has(c) ? 1 : 0;
    if (depth === 0 || (depth === 1 && c === ',')) {
      entries.push(src.slice(start, i).trim());
      start = i + 1;
    }
    if (depth === 0) {
      return entries.filter(Boolean);
    }
    i += 1;
  }
  return entries.filter(Boolean);
}
// The page slugs the registry (`export const PAGES = { … }` in src/pages/index.js, comments stripped)
// has a component for, in every literal key form: 'slug': "slug": ['slug']: slug: and the shorthand
// slug. Pages are registered only as literal keys of that object: an entry with no literal key (a spread,
// a computed key, a template key with ${…}), a PAGES that is not an object literal (Object.freeze of one is
// read) and any later write to PAGES (a member write, a call that writes it, a whole reassignment, a delete)
// are returned as `unreadable`.
const REGISTRY_KEY = /^(?:(['"])(.*?)\1|\[\s*(['"`])(.*?)\3\s*\]|([A-Za-z_$][\w$]*))\s*:/;
const SHORTHAND_KEY = /^[A-Za-z_$][\w$]*$/;
function registryKey(entry) {
  if (SHORTHAND_KEY.test(entry)) {
    return entry;
  }
  const m = REGISTRY_KEY.exec(entry);
  const key = m ? m[2] ?? m[4] ?? m[5] : null;
  return m?.[3] === '`' && key.includes('${') ? null : key;
}
const MEMBER_WRITE = /\bPAGES\s*(?:\[[^\]]*\]|\.\s*[\w$]+)\s*(?:\?\?|\|\||&&)?=(?!=)/g;
const CALL_WRITE = /\b(?:Object\.(?:assign|defineProperty|defineProperties)|Reflect\.set)\(\s*PAGES\b/g;
const PAGES_OBJECT = /(?<![.\w$])PAGES\s*=(?![=>])\s*(?:Object\.freeze\(\s*)?\{/;
const PAGES_ASSIGN = /(?<![.\w$])PAGES\s*(?:\?\?|\|\||&&)?=(?![=>])/g;
const PAGES_DELETE = /\bdelete\s+PAGES\b/g;
function registryKeys(registry) {
  const decl = /(?<![.\w$])PAGES\s*=(?![=>])/.exec(registry);
  if (!decl) {
    return { keys: new Set(), unreadable: [] };
  }
  const object = PAGES_OBJECT.exec(registry);
  const entries = object ? objectEntries(registry, object.index + object[0].length - 1) : [];
  const unreadable = entries.filter((e) => !registryKey(e));
  if (!object) {
    unreadable.push(registry.slice(decl.index, decl.index + 40));
  }
  const reassigned = [...registry.matchAll(PAGES_ASSIGN)].filter((m) => m.index !== decl.index).map((m) => m[0]);
  const writes = [
    ...(registry.match(MEMBER_WRITE) || []),
    ...(registry.match(CALL_WRITE) || []),
    ...reassigned,
    ...(registry.match(PAGES_DELETE) || []),
  ];
  unreadable.push(...writes.map((w) => w.trim()));
  return { keys: new Set(entries.map(registryKey).filter(Boolean)), unreadable };
}
// The domain a surface.json `writes` entry names, read as check_surface.py reads it: its `slug`, else its
// `domain`, counted as a domain when its `kind` is "domain" (the default when it has none) or it has a
// `domain` key; anything else (a view, no slug) is not a domain write.
function writtenDomain(w) {
  if (!isPlainObject(w)) {
    return null;
  }
  const ref = w.slug || w.domain;
  const kind = Object.hasOwn(w, 'kind') ? w.kind : 'domain';
  return ref && (kind === 'domain' || Object.hasOwn(w, 'domain')) ? ref : null;
}
// The problems with one pageFields.json entry: no fields, a field without a name, a repeated name, or a
// searchField that names no listed field.
function fieldSpecProblems(entry) {
  const fields = isPlainObject(entry) && Array.isArray(entry.fields) ? entry.fields : [];
  if (!fields.length) {
    return ['lists no "fields"'];
  }
  const out = [];
  const names = fields.map((f) => (isPlainObject(f) && typeof f.name === 'string' ? f.name.trim() : ''));
  if (names.includes('')) {
    out.push('has a field without a "name"');
  }
  const repeated = [...new Set(names.filter((n, i) => n && names.indexOf(n) !== i))];
  if (repeated.length) {
    out.push(`lists a field name twice (${repeated.join(', ')})`);
  }
  if (entry.searchField != null && !names.includes(entry.searchField)) {
    out.push(`has a searchField ("${entry.searchField}") that is not one of its fields`);
  }
  return out;
}
{
  const pageFields = readJson(path.join(SRC, 'pivotly', 'pageFields.json'));
  const surface = readJson(path.join(SRC, 'pivotly', 'surface.json'));
  const registryFile = path.join(SRC, 'pages', 'index.js');
  const registry = fs.existsSync(registryFile) ? stripRegistryComments(fs.readFileSync(registryFile, 'utf8')) : '';
  const { keys: registered, unreadable } = registryKeys(registry);
  if (unreadable.length) {
    const named = unreadable.map((e) => JSON.stringify(e.replaceAll(/\s+/g, ' ').slice(0, 60))).join(', ');
    P(`src/pages/index.js registers pages in a form verify cannot read (${named}) — register each page as a literal key of the PAGES object ('<page_slug>': Component), never through a spread, a computed key or a later assignment; until then the GenericPage field-spec check cannot tell which pages GenericPage renders.`);
  } else if (!isPlainObject(pageFields)) {
    P('src/pivotly/pageFields.json is missing or not a JSON object — GenericPage reads the field specs of every page it renders from it ({} when no page needs one).');
  } else {
    for (const sp of (isPlainObject(surface) && Array.isArray(surface.pages) ? surface.pages : [])) {
      const slug = isPlainObject(sp) ? sp.page_slug : null;
      const writes = Array.isArray(sp?.writes) ? sp.writes.map(writtenDomain).filter(Boolean) : [];
      if (!slug || registered.has(slug) || !writes.length) {
        continue;
      }
      const found = Object.hasOwn(pageFields, slug) ? fieldSpecProblems(pageFields[slug]) : ['is missing'];
      if (found.length) {
        P(`pageFields: page '${slug}' renders with GenericPage and writes ${writes.join(', ')} (record actions), but its entry in src/pivotly/pageFields.json ${found.join(', ')} — write it from LLD-1: { "fields": [{ "name", "label", "type", "required", … }], "searchField" }; without one its form is untyped text inputs, live and in preview.`);
      }
    }
  }
}

// ── 6g. The layout (D-53) and its data (D-54) ─────────────────────────────────
// App.jsx (as shipped) renders src/shell/Shell.jsx around the page with a fixed contract; the layout is the
// default one as shipped (set through src/pivotly/shell.json) or one written for the app from its design or
// source. Data the layout shows is declared in surface.json shell.reads and read only through the shell hooks.
const SHELL_PROPS = [
  ['pages', 'the menu comes only from the pages App.jsx passes'],
  ['navigate', 'a page change goes only through navigate(page_slug)'],
  ['children', 'the page is rendered inside the layout'],
  ['connection', 'the Offline indicator shows when the connection is offline'],
  ['preview', 'the "Preview · sample data" indicator shows in preview mode'],
];
const SHELL_KINDS = { useShellDomainList: 'domain', useShellView: 'view' };
const CLAIM = /^[a-z0-9][a-z0-9_-]*\.[a-z0-9][a-z0-9_-]*$/;
const LOGO = /^data:image\/(?:svg\+xml|png|jpeg|webp|gif)[;,]/;
const relPath = (f) => path.relative(process.cwd(), f);
// The problems with one surface.json shell.reads entry.
function shellReadProblems(r) {
  if (!isPlainObject(r)) return ['is not an object'];
  const out = [];
  const kind = r.kind || 'domain';
  if (kind !== 'domain' && kind !== 'view') out.push(`has kind "${kind}" (the shell hooks read a domain or a view)`);
  if (typeof r.slug !== 'string' || !r.slug.trim()) out.push('has no "slug"');
  if (r.claim != null && !CLAIM.test(String(r.claim))) out.push(`has a claim "${r.claim}" that is not <object>.<action>`);
  if (kind === 'view' && r.claim == null) out.push('is a view without a "claim" (the app resolve answers read: true for every view, so the claim decides who sees it)');
  return out;
}
// The menu icon names src/pivotly/icons.jsx offers (its ICONS keys).
function iconNames() {
  const file = path.join(SRC, 'pivotly', 'icons.jsx');
  const code = fs.existsSync(file) ? stripComments(fs.readFileSync(file, 'utf8')) : '';
  return new Set([...code.matchAll(/^ {2}'([a-z0-9-]+)': Icon[A-Za-z]+,$/gm)].map((m) => m[1]));
}
function checkShellSettings(settings, pageSlugs) {
  if (!isPlainObject(settings)) {
    P('src/pivotly/shell.json is missing or not a JSON object — the default layout reads its settings from it ({ "layout": "header", "logo": null, "icons": {} } when nothing is set).');
    return;
  }
  if (settings.layout !== 'header' && settings.layout !== 'sidebar') P(`src/pivotly/shell.json: "layout" is ${JSON.stringify(settings.layout)} — use "header" or "sidebar".`);
  if (settings.logo != null && !(typeof settings.logo === 'string' && LOGO.test(settings.logo))) P('src/pivotly/shell.json: "logo" is not a data:image/… URI (svg+xml, png, jpeg, webp or gif) — the build is one self-contained file, so the logo is embedded, never a link; null for none.');
  if (settings.user != null && typeof settings.user !== 'boolean') P(`src/pivotly/shell.json: "user" is ${JSON.stringify(settings.user)} — use true (show the signed-in user's name, the default) or false.`);
  if (settings.signOut != null && typeof settings.signOut !== 'boolean') P(`src/pivotly/shell.json: "signOut" is ${JSON.stringify(settings.signOut)} — use false (no Sign out control, the default) or true (the design gate recorded one, D-128).`);
  if (settings.icons != null && !isPlainObject(settings.icons)) {
    P('src/pivotly/shell.json: "icons" is not an object of page_slug → icon name.');
    return;
  }
  const names = iconNames();
  for (const [slug, icon] of Object.entries(settings.icons || {})) {
    if (!names.has(icon)) P(`src/pivotly/shell.json: page '${slug}' names the icon "${icon}", which src/pivotly/icons.jsx does not offer (${[...names].join(', ')}).`);
    if (!pageSlugs.has(slug)) console.warn(`verify: ⚠ shell (warn) src/pivotly/shell.json names an icon for '${slug}', which is not a surface.json page. Not blocking.`);
  }
}
{
  const SHELL_DIR = path.join(SRC, 'shell');
  const SHELL_FILE = path.join(SHELL_DIR, 'Shell.jsx');
  const APP_FILE = path.join(SRC, 'App.jsx');
  const SHELL_DATA = /src[\\/]pivotly[\\/]shellData\.js$/;
  if (fs.existsSync(SHELL_FILE)) {
    const code = stripComments(fs.readFileSync(SHELL_FILE, 'utf8'));
    if (!/export\s+(?:function|const)\s+Shell\b/.test(code)) P('src/shell/Shell.jsx does not export Shell — App.jsx imports { Shell } from it.');
    for (const [name, why] of SHELL_PROPS) {
      if (!new RegExp(String.raw`\b${name}\b`).test(code)) P(`src/shell/Shell.jsx never uses "${name}" — ${why} (the contract in App.jsx).`);
    }
  } else {
    P('src/shell/Shell.jsx is missing — App.jsx renders the layout from it (the default one as shipped, or the one written for the app).');
  }
  const appCode = fs.existsSync(APP_FILE) ? stripComments(fs.readFileSync(APP_FILE, 'utf8')) : '';
  if (!/<Shell\b/.test(appCode) || !/data-pivotly-page/.test(appCode)) P('src/App.jsx does not render <Shell> around <div data-pivotly-page> — App.jsx stays as shipped; the layout is src/shell/Shell.jsx.');

  const surface = readJson(path.join(SRC, 'pivotly', 'surface.json'));
  const reads = isPlainObject(surface?.shell) && Array.isArray(surface.shell.reads) ? surface.shell.reads : null;
  if (isPlainObject(surface) && reads === null) P('src/pivotly/surface.json has no "shell": { "reads": [] } — declare the layout\'s data there (empty when it shows none).');
  const declared = new Set();
  (reads || []).forEach((r, i) => {
    const found = shellReadProblems(r);
    if (found.length) P(`surface.json shell.reads[${i}] ${found.join('; ')}.`);
    if (isPlainObject(r) && typeof r.slug === 'string') declared.add(`${r.kind || 'domain'}|${r.slug}`);
  });
  const shellSettings = readJson(path.join(SRC, 'pivotly', 'shell.json'));
  for (const f of walkSourceFiles(SRC)) {
    const code = stripComments(fs.readFileSync(f, 'utf8'));
    const inShell = f.startsWith(SHELL_DIR + path.sep);
    // A Sign out control is the design gate's decision (D-128), recorded as "signOut": true in shell.json; a call
    // guarded by `if (settings.signOut === true)` (the shipped Shell.jsx's, D-141) never runs without it.
    if (shellSettings?.signOut !== true && !/src[\\/]pivotly[\\/]storage\.js$/.test(f) && /(?<!if\s*\(\s*settings\.signOut\s*===\s*true\s*\)\s*)(?<![\w$.])signOutOfPortal\s*\(/.test(code)) P(`${relPath(f)}: calls signOutOfPortal() outside an "if (settings.signOut === true)" guard, but src/pivotly/shell.json has no "signOut": true — a Sign out control is the design gate's decision (D-128): record it there and in LLD-2 §6, or remove the call.`);
    if (inShell && /surface\.json/.test(code)) P(`${relPath(f)}: the layout reads surface.json — the menu comes only from the pages App.jsx passes; its data only through the shell hooks.`);
    if (SHELL_DATA.test(f)) continue;
    for (const m of code.matchAll(/\b(useShellDomainList|useShellView)\s*\(\s*([^,)]*)/g)) {
      const lit = /^(['"])([^'"]+)\1$/.exec(m[2].trim());
      if (!inShell) P(`${relPath(f)}: calls ${m[1]} outside src/shell/ — shell reads belong to the layout; a page reads through src/pivotly/hooks.js.`);
      else if (!lit) P(`${relPath(f)}: ${m[1]} takes its slug as a string literal, so verify can match it to surface.json shell.reads.`);
      else if (!declared.has(`${SHELL_KINDS[m[1]]}|${lit[2]}`)) P(`${relPath(f)}: ${m[1]}('${lit[2]}') reads a ${SHELL_KINDS[m[1]]} that surface.json shell.reads does not declare — declare it there and in the app's runtime_services.data (D-54).`);
    }
  }
  const pageSlugs = new Set((Array.isArray(surface?.pages) ? surface.pages : []).map((sp) => sp?.page_slug).filter(Boolean));
  checkShellSettings(shellSettings, pageSlugs);
}

// ── 6h. Reports (§10.21, §10.9) ───────────────────────────────────────────────
// A report's HTML is shown only in a sandboxed frame with no tokens (no scripts, no access to the app); every
// report slug the code names is declared as a page read ({ "kind": "report", "slug" } in surface.json) and has
// a sample in preview.js.
const REPORT_CALL = /\b(?:runReport|startReport|followReportRun)\s*\(\s*([^,)]*)/g;
const REPORT_PROP = /\b(?:previewSlug|pdfSlug)\s*=\s*(?:\{\s*)?(['"])([^'"]+)\1/g;
function declaredReports(surface) {
  const out = new Set();
  for (const sp of (Array.isArray(surface?.pages) ? surface.pages : [])) {
    for (const r of (Array.isArray(sp?.reads) ? sp.reads : [])) {
      if (isPlainObject(r) && r.kind === 'report' && typeof r.slug === 'string') out.add(r.slug);
    }
  }
  return out;
}
{
  const surface = readJson(path.join(SRC, 'pivotly', 'surface.json'));
  const declared = declaredReports(surface);
  const previewFile = path.join(SRC, 'pivotly', 'preview.js');
  const previewSrc = fs.existsSync(previewFile) ? fs.readFileSync(previewFile, 'utf8') : '';
  const used = new Set();
  for (const f of walkSourceFiles(SRC)) {
    if (/src[\\/]pivotly[\\/]api[\\/]reports\.js$/.test(f)) continue;
    const code = stripComments(fs.readFileSync(f, 'utf8'));
    for (const tag of wholeTags(code, IFRAME_OPEN)) {
      if (/\bsrcDoc\b/.test(tag.whole) && !/\bsandbox\s*=\s*(?:""|''|\{\s*(?:""|'')\s*\})/.test(tag.cut)) P(`${relPath(f)}: an <iframe> with srcDoc has no empty sandbox (sandbox="") — report HTML runs with no scripts and no access to the app.`);
    }
    for (const m of code.matchAll(REPORT_CALL)) {
      const lit = /^(['"])([^'"]+)\1$/.exec(m[1].trim());
      if (lit) used.add(lit[2]);
    }
    for (const m of code.matchAll(REPORT_PROP)) used.add(m[2]);
  }
  for (const slug of used) {
    if (!declared.has(slug)) P(`report '${slug}' is run by the code but no surface.json page declares it in reads ({ "kind": "report", "slug": "${slug}" }) — declare it on the page that runs it.`);
    if (!previewSrc.includes(`'${slug}'`) && !previewSrc.includes(`"${slug}"`)) console.warn(`verify: ⚠ reports (warn) report '${slug}' has no sample in src/pivotly/preview.js (reports) — the preview cannot show it. Not blocking.`);
  }
}

// ── 6h2. User-group members (D-130, D-241) ───────────────────────────────────
// Reading a user group's members in the app is the design gate's decision: only src/pivotly/api/roles.js names the
// IAM routes, and every user group code a page lists is a string literal declared as a page read
// ({ "kind": "user_group", "code" }).
{
  const surface = readJson(path.join(SRC, 'pivotly', 'surface.json'));
  const declared = new Set();
  for (const sp of (Array.isArray(surface?.pages) ? surface.pages : [])) {
    for (const r of (Array.isArray(sp?.reads) ? sp.reads : [])) {
      if (isPlainObject(r) && r.kind === 'user_group' && typeof r.code === 'string') declared.add(r.code);
    }
  }
  for (const f of walkSourceFiles(SRC)) {
    if (/src[\\/]pivotly[\\/]api[\\/]roles\.js$/.test(f)) continue;
    const text = stripComments(fs.readFileSync(f, 'utf8'));
    if (text.includes('/v3/iam/')) P(`${relPath(f)}: calls an IAM route (/v3/iam/) — a user group's members are read only through listUserGroupMembers in src/pivotly/api/roles.js, and only when the design gate chose it (D-241).`);
    for (const m of text.matchAll(/\blistUserGroupMembers\s*\(\s*([^,)]*)/g)) {
      const lit = /^(['"])([^'"]+)\1$/.exec(m[1].trim());
      if (!lit) P(`${relPath(f)}: listUserGroupMembers takes the user group code as a string literal, so verify can match it to a surface.json page read ({ "kind": "user_group", "code" }).`);
      else if (!declared.has(lit[2])) P(`${relPath(f)}: listUserGroupMembers('${lit[2]}') lists a user group no surface.json page declares in reads ({ "kind": "user_group", "code": "${lit[2]}" }) — declare it on the page that lists it (D-241).`);
    }
  }
}

// ── 6i. Pages that open pages (D-58) ──────────────────────────────────────────
// A page opens another through navigate('<page_slug>', params), or a stock table's detailPage / formPage
// (a prop, or a pageFields.json entry); each names a surface.json page. A page with show_in_menu: false is a
// detail page: something opens it, and it has its own component (GenericPage does not read params).
const NAV_CALL = /\bnavigate\s*\(\s*(['"])([^'"]+)\1/g;
const NAV_PROP = /\b(?:detailPage|formPage)\s*[=:][\s{]*(['"])([^'"\n]+)\1/g;
// The page slugs a source file opens, with the file's relative path.
function openedPages(code) {
  return [...code.matchAll(NAV_CALL), ...code.matchAll(NAV_PROP)].map((m) => m[2]);
}
// The page slugs pageFields.json opens (each entry's detailPage and formPage).
function fieldsOpenedPages(pageFields) {
  const out = [];
  for (const entry of Object.values(isPlainObject(pageFields) ? pageFields : {})) {
    for (const key of ['detailPage', 'formPage']) {
      if (isPlainObject(entry) && typeof entry[key] === 'string') out.push(entry[key]);
    }
  }
  return out;
}
{
  const surface = readJson(path.join(SRC, 'pivotly', 'surface.json'));
  const pages = (Array.isArray(surface?.pages) ? surface.pages : []).filter(isPlainObject);
  const slugs = new Set(pages.map((sp) => sp.page_slug).filter(Boolean));
  const opened = new Set();
  const check = (where, slug) => {
    opened.add(slug);
    if (slugs.size && !slugs.has(slug)) P(`${where}: opens page '${slug}', which is not a surface.json page — navigate, detailPage and formPage name one of the app's pages by its page_slug.`);
  };
  for (const f of walkSourceFiles(SRC)) {
    for (const slug of openedPages(stripComments(fs.readFileSync(f, 'utf8')))) check(relPath(f), slug);
  }
  for (const slug of fieldsOpenedPages(readJson(path.join(SRC, 'pivotly', 'pageFields.json')))) check('src/pivotly/pageFields.json', slug);
  const registryFile = path.join(SRC, 'pages', 'index.js');
  const { keys: registered } = registryKeys(fs.existsSync(registryFile) ? stripRegistryComments(fs.readFileSync(registryFile, 'utf8')) : '');
  for (const sp of pages.filter((p) => p.show_in_menu === false)) {
    if (!opened.has(sp.page_slug)) console.warn(`verify: ⚠ pages (warn) detail page '${sp.page_slug}' (show_in_menu: false) is opened by nothing — call navigate('${sp.page_slug}', params) from the page it opens from, or give that table detailPage / formPage. Not blocking.`);
    if (!registered.has(sp.page_slug)) console.warn(`verify: ⚠ pages (warn) detail page '${sp.page_slug}' has no component in src/pages/index.js — GenericPage does not read params; write its component. Not blocking.`);
  }
}

// ── 6j. Lazy selects (D-63) ───────────────────────────────────────────────────
// Options from a domain or a data view page (LazySelect / useLazyOptions, src/pivotly/lazyOptions.js): page
// and layout code never resolves a picklist itself (a fixed limit loads part of a list, no limit all of it),
// and a whole-list load of a dynamic picklist only warns.
const OWN_CODE = /src[\\/](?:pages|shell)[\\/]/;
const PICKLIST_SOURCES = new Set(['domain_query', 'data_view']);
function lazyFieldProblems(slug, entry) {
  const out = [];
  for (const f of (isPlainObject(entry) && Array.isArray(entry.fields) ? entry.fields : [])) {
    const pk = isPlainObject(f) ? f.picklist : null;
    if (!isPlainObject(pk)) continue;
    const type = isPlainObject(pk.source) ? pk.source.type : null;
    if (PICKLIST_SOURCES.has(type) && !pk.dynamic) out.push(`page '${slug}' field '${f.name}': picklist '${pk.slug}' has a ${type} source but no "dynamic": true, so it loads whole instead of page by page`);
    if (pk.dynamic && !type) out.push(`page '${slug}' field '${f.name}': dynamic picklist '${pk.slug}' has no "source" ({ "type", and for domain_query "domain", "value_attribute", "label_attribute" }, from Phase 0), so its browsing and saved-value labels fall back`);
  }
  return out;
}
{
  for (const f of walkSourceFiles(SRC)) {
    if (!OWN_CODE.test(f)) continue;
    const code = stripComments(fs.readFileSync(f, 'utf8'));
    if (/\bresolvePicklist\s*\(/.test(code)) P(`${relPath(f)}: calls resolvePicklist directly — a picklist with a domain or data-view source pages: use LazySelect or useLazyOptions (src/pivotly/lazyOptions.js), and usePicklist for a static one (D-63).`);
    if (/\busePicklist\s*\([^)]*\bdynamic\s*:\s*true/.test(code)) console.warn(`verify: ⚠ options (warn) ${relPath(f)} — usePicklist with dynamic: true loads the whole list; page it with useLazyOptions or LazySelect (D-63). Not blocking.`);
  }
  // Static picklists load through resolve too; /values only in an app that kept it (surface.json, D-304).
  const keptValues = readJson(path.join(SRC, 'pivotly', 'surface.json'))?.picklist_values;
  if (keptValues !== undefined && typeof keptValues !== 'boolean') P('src/pivotly/surface.json: "picklist_values" must be true or false, not a string or another value (D-304).');
  if (keptValues === true) {
    console.warn('verify: ⚠ options (warn) surface.json has "picklist_values": true — static picklists read /values first, and the app\'s users need picklist.view too; only an app whose owner kept that read sets it (D-304). Not blocking.');
  } else {
    for (const f of walkSourceFiles(SRC)) {
      if (/^pivotly[\\/]/.test(path.relative(SRC, f))) continue;
      const code = stripComments(fs.readFileSync(f, 'utf8'));
      if (/\bgetPicklistValues\b|\/v3\/picklists\b/.test(code)) P(`${relPath(f)}: reads a picklist's /values — load its options with usePicklist, which resolves them (D-304).`);
    }
  }
  const pageFields = readJson(path.join(SRC, 'pivotly', 'pageFields.json'));
  for (const [slug, entry] of Object.entries(isPlainObject(pageFields) ? pageFields : {})) {
    for (const found of lazyFieldProblems(slug, entry)) console.warn(`verify: ⚠ options (warn) src/pivotly/pageFields.json ${found}. Not blocking.`);
  }
}

// ── 6j2. Permission gating (D-100) ────────────────────────────────────────────
// Forms (surface.json forms[]) are wired as declared, checked both ways. A page GenericPage renders (no component
// in src/pages/index.js) wires its forms through its pageFields.json entry: its gated modal form is the entry's
// "form" (one at most; two, or a gated inline form, need the page's own component), its "page" form is the
// entry's "formPage", and an entry's "form" names a gated modal form declared on that page. App code (src/ outside
// src/pivotly/) that writes a record, through coreDataWrite or useRecordWrite under any local name, shows a refused
// write with the one permission message by calling writeErrorText or isForbidden from src/pivotly/access.js (named,
// aliased or through a namespace import); a file whose writes another file reports carries the comment
// `// pivotly-permission-exception: <why>`, with a reason. A RecordCrud without access={…}, or with form= and no
// pageSlug=, warns; so does a page whose own component declares gated forms but never calls formGate or passes
// form= to RecordCrud.
// App code: every source file under src/ except the scaffold's own helpers in src/pivotly/.
const isAppCode = (f) => !path.relative(SRC, f).startsWith(`pivotly${path.sep}`);
const WRITERS = new Set(['coreDataWrite', 'useRecordWrite']);
const REFUSAL_HELPERS = new Set(['writeErrorText', 'isForbidden']);
const NAMED_IMPORT = /import\s*\{([^}]*)\}\s*from\s*['"]([^'"]+)['"]/g;
const NAMESPACE_IMPORT = /import\s*\*\s*as\s+([A-Za-z_$][\w$]*)\s+from\s*['"]([^'"]+)['"]/g;
// The module the refusal helpers must come from: src/pivotly/access.js (a same-named local helper never counts).
const ACCESS_MODULE = /(?:^|\/)pivotly\/access(?:\.js)?$/;
const STRING_LITERAL = /'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g;
const COMMENT = /\/\/[^\n]*|\/\*[\s\S]*?\*\//g;
// The exemption needs a reason that starts with a letter or digit (a bare `*/` or punctuation is no reason).
const PERMISSION_PRAGMA = /pivotly-permission-exception:[ \t]*[A-Za-z0-9]/;
// The code with every string literal emptied (quotes kept), so a name inside a string never counts.
const blankStrings = (code) => code.replace(STRING_LITERAL, (m) => m[0] + m[0]);
const escapeRe = (s) => s.replace(/[.$]/g, String.raw`\$&`);
// The call expressions the file can use for the exported `names`: each named import (or its alias), and
// `<namespace>.<name>` for each namespace import; with `from`, only imports whose module path it matches.
function boundCalls(code, names, from = null) {
  const out = new Set();
  for (const m of code.matchAll(NAMED_IMPORT)) {
    if (from && !from.test(m[2])) continue;
    for (const spec of m[1].split(',')) {
      const [orig, alias] = spec.split(/\bas\b/).map((t) => t.trim());
      if (names.has(orig)) out.add(alias || orig);
    }
  }
  for (const m of code.matchAll(NAMESPACE_IMPORT)) {
    if (from && !from.test(m[2])) continue;
    for (const name of names) out.add(`${m[1]}.${name}`);
  }
  return out;
}
const callsAny = (code, calls) => [...calls].some((c) => new RegExp(String.raw`(?<![\w$.])${escapeRe(c)}\s*\(`).test(code));
const hasPragma = (raw) => (blankStrings(raw).match(COMMENT) || []).some((c) => PERMISSION_PRAGMA.test(c));
// Where the opening tag that starts at `start` ends: the first '>' outside braces, quoted attribute values and
// template literals inside braces (JSX text never holds a backtick; an apostrophe is common there).
function tagEnd(code, start) {
  let depth = 0;
  let quote = null;
  for (let i = start; i < code.length; i += 1) {
    const ch = code[i];
    if (quote) {
      if (ch === '\\' && quote === '`') i += 1;
      else if (ch === quote) quote = null;
    } else if ((depth === 0 && (ch === '"' || ch === "'")) || (depth > 0 && ch === '`')) {
      quote = ch;
    } else if (ch === '>' && depth === 0) {
      return i;
    } else {
      depth += { '{': 1, '}': -1 }[ch] || 0;
    }
  }
  return code.length - 1;
}
// Each <Name …> opening tag in the code, whole: a '>' inside {…} or "…" does not end it.
const jsxTags = (code, name) => [...code.matchAll(new RegExp(String.raw`<${name}\b`, 'g'))].map((m) => code.slice(m.index, tagEnd(code, m.index) + 1));
const formsOf = (sp) => (Array.isArray(sp?.forms) ? sp.forms : []).filter(isPlainObject);
const gatedForms = (sp) => formsOf(sp).filter((fm) => fm.gated === true && fm.kind !== 'page');
const shown = (v) => JSON.stringify(v ?? null);
// What is wrong with how a GenericPage page wires its forms through its pageFields.json entry.
function genericFormProblems(sp, entry) {
  const slug = sp.page_slug;
  const e = isPlainObject(entry) ? entry : {};
  const gated = gatedForms(sp);
  const modals = gated.filter((fm) => fm.kind === 'modal');
  const out = [];
  if (gated.some((fm) => fm.kind === 'inline')) out.push(`page '${slug}' has a gated inline form, which GenericPage cannot show — write the page's own component`);
  if (modals.length > 1) out.push(`page '${slug}' has ${modals.length} gated modal forms and GenericPage wires one — write the page's own component`);
  if (modals.length === 1 && e.form !== modals[0].name) out.push(`page '${slug}' has the gated modal form '${modals[0].name}' but its pageFields.json "form" is ${shown(e.form)} — set "form": "${modals[0].name}", or its dialog opens for everyone who can see the page`);
  // A page form whose `page` is not a string is check_surface.py's error; only a named one is wired here.
  for (const fm of formsOf(sp).filter((f) => f.kind === 'page' && typeof f.page === 'string' && e.formPage !== f.page)) {
    out.push(`page '${slug}' declares the form page '${fm.page}' but its pageFields.json "formPage" is ${shown(e.formPage)} — set it, or New and Edit open the dialog instead of the form page`);
  }
  if (e.form != null && !modals.some((fm) => fm.name === e.form)) out.push(`page '${slug}' names form '${e.form}' in pageFields.json, which surface.json does not declare on that page as a gated modal form ({ "name": "${e.form}", "kind": "modal", "modes": [...], "gated": true })`);
  return out;
}
// page_slug → its component's source file, from src/pages/index.js: `'<slug>': Component` and the import of Component.
function pageFiles(registry) {
  const fileOf = new Map();
  const IMPORT = /import\s+(?:\{([^}]*)\}|([A-Za-z_$][\w$]*))\s+from\s+['"](\.\/[^'"]+)['"]/g;
  for (const m of registry.matchAll(IMPORT)) {
    const names = m[1] ? m[1].split(',').map((t) => t.split(/\bas\b/).pop().trim()) : [m[2]];
    for (const n of names) fileOf.set(n, m[3]);
  }
  const out = new Map();
  for (const m of registry.matchAll(/(['"])([^'"\n]+)\1\s*:\s*([A-Za-z_$][\w$]*)/g)) {
    const rel = fileOf.get(m[3]);
    const found = rel && ['', '.jsx', '.js'].map((x) => path.join(SRC, 'pages', rel + x)).find((f) => fs.existsSync(f) && fs.statSync(f).isFile());
    if (found) out.set(m[2], found);
  }
  return out;
}
const usesFormGate = (code) => /\bformGate\s*\(/.test(code) || jsxTags(code, 'RecordCrud').some((t) => /\bform\s*=/.test(t));
function checkWriteFile(f) {
  const raw = fs.readFileSync(f, 'utf8');
  const code = stripComments(raw);
  const calls = blankStrings(code);
  const writers = new Set([...WRITERS, ...boundCalls(code, WRITERS)]);
  if (callsAny(calls, writers) && !callsAny(calls, boundCalls(code, REFUSAL_HELPERS, ACCESS_MODULE)) && !hasPragma(raw)) {
    P(`${relPath(f)}: writes a record but never shows a refused write through writeErrorText or isForbidden from src/pivotly/access.js — a refusal shows the one permission message (D-100); a file whose writes another reports carries // pivotly-permission-exception: <why>.`);
  }
  for (const tag of jsxTags(calls, 'RecordCrud')) {
    if (!/\baccess\s*=/.test(tag)) console.warn(`verify: ⚠ permissions (warn) ${relPath(f)} — a RecordCrud without access={…}: pass the page resolve's data_access entry for its domain, or Save and Delete skip the data-access check (D-100). Not blocking.`);
    if (/\bform\s*=/.test(tag) && !/\bpageSlug\s*=/.test(tag)) console.warn(`verify: ⚠ permissions (warn) ${relPath(f)} — a RecordCrud with form= but no pageSlug=: its form gate is never found, so the form opens for everyone (D-100). Not blocking.`);
  }
}
{
  const surface = readJson(path.join(SRC, 'pivotly', 'surface.json'));
  const pages = (Array.isArray(surface?.pages) ? surface.pages : []).filter(isPlainObject);
  const pageFields = readJson(path.join(SRC, 'pivotly', 'pageFields.json'));
  const fieldsOf = (slug) => (isPlainObject(pageFields) && Object.hasOwn(pageFields, slug) ? pageFields[slug] : null);
  const registryFile = path.join(SRC, 'pages', 'index.js');
  const registry = fs.existsSync(registryFile) ? stripRegistryComments(fs.readFileSync(registryFile, 'utf8')) : '';
  const { keys: registered } = registryKeys(registry);
  for (const sp of pages.filter((p) => !registered.has(p.page_slug))) {
    for (const found of genericFormProblems(sp, fieldsOf(sp.page_slug))) P(`forms: ${found} (D-100).`);
  }
  const surfaceSlugs = new Set(pages.map((p) => p.page_slug));
  for (const [slug, entry] of Object.entries(isPlainObject(pageFields) ? pageFields : {})) {
    if (!surfaceSlugs.has(slug) && isPlainObject(entry) && entry.form != null) P(`forms: pageFields.json page '${slug}' names form '${entry.form}', but surface.json has no such page (D-100).`);
  }
  const files = pageFiles(registry);
  for (const sp of pages.filter((p) => registered.has(p.page_slug) && gatedForms(p).length)) {
    const file = files.get(sp.page_slug);
    const ok = file && usesFormGate(blankStrings(stripComments(fs.readFileSync(file, 'utf8'))));
    if (!ok) console.warn(`verify: ⚠ permissions (warn) page '${sp.page_slug}' declares gated forms, but ${file ? relPath(file) : 'its component (not found from src/pages/index.js)'} never calls formGate or passes form= to RecordCrud (D-100). Not blocking.`);
  }
  for (const f of walkSourceFiles(SRC).filter(isAppCode)) checkWriteFile(f);
}

// ── 6k. The design's look: fonts, icons, styles (D-62) ────────────────────────
// A font the theme names is loaded (an @font-face in the app's CSS, or an @fontsource import); an
// @fontsource import names its subset; no text symbol stands in for an icon; the app's CSS never reaches
// outside src/ and never targets Mantine's internal classes; app.css holds only what it is for.
const GENERIC_FONTS = new Set(['system-ui', '-apple-system', 'blinkmacsystemfont', 'segoe ui', 'roboto', 'helvetica', 'helvetica neue', 'arial', 'sans-serif', 'serif', 'monospace', 'ui-sans-serif', 'ui-serif', 'ui-monospace', 'apple color emoji', 'segoe ui emoji', 'courier new', 'menlo', 'consolas']);
const FONTSOURCE = /['"](@fontsource(?:-variable)?\/[\w-]+)(\/[^'"]*)?['"]/g;
const FONTS_CSS = /src[\\/]styles[\\/]fonts\.css$/;
const FONTSOURCE_SUBSET = /^\/latin(?:-ext)?-\d{3}(?:-italic)?\.css$/;
// A JSX text node, or a string given to an icon-like prop, made only of one or two symbol characters:
// arrows, technical symbols, geometric shapes, misc symbols, dingbats, emoji.
const SYMBOLS = String.raw`[←-⇿⌀-⏿■-◿☀-➿⬀-⯿\u{1F300}-\u{1FAFF}]`;
const GLYPH_TEXT = new RegExp(String.raw`>\s*(${SYMBOLS}{1,2})\s*<`, 'gu');
const GLYPH_PROP = new RegExp(String.raw`\b(?:icon|leftSection|rightSection|leftIcon|rightIcon)\s*=\s*\{?\s*(['"])(${SYMBOLS}{1,2})\1`, 'gu');
const CSS_FILE = /\.css$/;
const APP_CSS_RULE = /^(?:@font-face|:root(?:\[data-mantine-color-scheme=(['"])(?:light|dark)\1\])?|\[data-mantine-color-scheme=(['"])(?:light|dark)\2\]|body|html)$/;
function walkCssFiles(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walkCssFiles(p));
    else if (CSS_FILE.test(e.name)) out.push(p);
  }
  return out;
}
const stripCssComments = (css) => css.replaceAll(/\/\*[\s\S]*?\*\//g, '');
// src/pivotly/theme.js without its comments ('' when there is none), read by 6k and 6k2.
const themeSource = () => {
  const file = path.join(SRC, 'pivotly', 'theme.js');
  return fs.existsSync(file) ? stripComments(fs.readFileSync(file, 'utf8')) : '';
};
// The first family of each font stack the theme names (theme.js fontFamily / headingsFontFamily tokens).
function themeFonts() {
  return [...themeSource().matchAll(/\b(?:fontFamily|headingsFontFamily)\s*:\s*(['"`])([^'"`]+)\1/g)]
    .map((m) => m[2].split(',')[0].trim().replaceAll(/^['"]|['"]$/g, ''))
    .filter((name) => name && !GENERIC_FONTS.has(name.toLowerCase()));
}
// The top-level selectors of app.css that it should not hold (anything but @font-face, :root / colour-scheme
// variables, body and html), and declarations other than custom properties in a :root / scheme rule.
function appCssProblems(css) {
  const out = [];
  for (const chunk of css.replaceAll(/@import[^;]*;/g, '').split('}')) {
    const at = chunk.indexOf('{');
    if (at < 0) continue;
    const body = chunk.slice(at + 1);
    const selectors = chunk.slice(0, at).split(',').map((x) => x.trim()).filter(Boolean);
    for (const sel of selectors) {
      if (!APP_CSS_RULE.test(sel)) out.push(`a rule for "${sel}" (a page's or the layout's look goes in a CSS module beside it)`);
    }
    if (selectors.some((sel) => /^:root|^\[data-mantine/.test(sel))) {
      const plain = body.split(';').map((d) => d.trim()).filter((d) => d && !d.startsWith('--'));
      if (plain.length) out.push(`a :root rule with "${plain[0]}" (only Mantine CSS variables go there)`);
    }
  }
  return out;
}
{
  const cssFiles = walkCssFiles(SRC);
  const faces = new Set();
  const fontsource = new Set();
  for (const f of cssFiles) {
    const css = stripCssComments(fs.readFileSync(f, 'utf8'));
    for (const m of css.matchAll(/@font-face\s*\{[^}]*font-family\s*:\s*(['"]?)([^;'"]+)\1/g)) faces.add(m[2].trim().toLowerCase());
    if (FONTS_CSS.test(f)) {
      for (const line of css.split(';').map((x) => x.trim()).filter(Boolean)) {
        if (!/^@import\s+(['"])@fontsource\/[\w-]+\/latin(?:-ext)?-\d{3}(?:-italic)?\.css\1$/.test(line)) P(`${relPath(f)}: holds "${line.slice(0, 80)}" — this file holds only @import lines of a Latin subset of a static @fontsource package ('@fontsource/<font>/latin-<weight>.css'), which embed one subset each (D-62).`);
      }
      for (const m of css.matchAll(FONTSOURCE)) fontsource.add(m[1].replace(/^@fontsource(?:-variable)?\//, '').replaceAll('-', ' '));
    } else if (/@import\b/.test(css)) P(`${relPath(f)}: @import in the app's CSS — the design's font is imported in src/styles/fonts.css; any other stylesheet from a JS file (main.jsx or the component), and nothing from outside src/ (D-62).`);
    if (/url\(\s*(['"]?)(?:https?:)?\/\//.test(css)) P(`${relPath(f)}: url() to another host — the app is one self-contained file: put the file under src/ (fonts under src/styles/fonts/), the build embeds it (D-62).`);
    if (/\.mantine-[\w-]+/.test(css)) console.warn(`verify: ⚠ styles (warn) ${relPath(f)} — targets Mantine's internal .mantine-… classes, which change between versions; use the theme's components, or classNames / the Styles API (D-62). Not blocking.`);
  }
  const appCss = path.join(SRC, 'styles', 'app.css');
  if (fs.existsSync(appCss)) {
    for (const found of appCssProblems(stripCssComments(fs.readFileSync(appCss, 'utf8')))) console.warn(`verify: ⚠ styles (warn) src/styles/app.css holds ${found}. Not blocking.`);
  } else {
    P('src/styles/app.css is missing — main.jsx imports it (the global stylesheet: @font-face rules, Mantine CSS variables per colour scheme, body basics).');
  }
  for (const f of walkSourceFiles(SRC)) {
    const code = stripComments(fs.readFileSync(f, 'utf8'));
    for (const m of code.matchAll(FONTSOURCE)) {
      const pkg = m[1].replace(/^@fontsource(?:-variable)?\//, '');
      fontsource.add(pkg.replaceAll('-', ' '));
      if (m[1].startsWith('@fontsource-variable/') || !FONTSOURCE_SUBSET.test(m[2] || '')) P(`${relPath(f)}: imports ${m[1]}${m[2] || ''}, which embeds every subset — import only the Latin subset of each weight the design uses from the static package (@fontsource/${pkg}/latin-400.css, …) (D-62).`);
    }
    if (/pivotly-ui-exception:\s*\S/.test(code) || !/src[\\/](?:pages|shell|components)[\\/]/.test(f)) continue;
    for (const m of [...code.matchAll(GLYPH_TEXT), ...code.matchAll(GLYPH_PROP)]) {
      console.warn(`verify: ⚠ icons (warn) ${relPath(f)} — the symbol "${m.at(-1)}" stands in for an icon; use the design's SVG or the matching @tabler/icons-react icon (inside a Mantine control, its own icon), or mark a symbol the design itself draws as text with // pivotly-ui-exception: <reason> (D-62). Not blocking.`);
    }
  }
  for (const name of new Set(themeFonts())) {
    if (!faces.has(name.toLowerCase()) && !fontsource.has(name.toLowerCase())) console.warn(`verify: ⚠ fonts (warn) the theme names the font "${name}", but no @font-face in the app's CSS and no @fontsource import loads it, so the browser shows a fallback — embed it (D-62). Not blocking.`);
  }
}

// ── 6k2. The theme bridge passes the palette settings on (F35, D-102) ─────────────
// A theme.js kept from before D-102 (a refresh keeps it) has a buildTheme that drops autoContrast and lightText,
// so Pivotly's palette or a lightText entry set in it would build and pass while its text stays unreadable.
{
  const code = themeSource();
  // A key quoted or not ('autoContrast': true, "lightText": {…}); VALUE_KEYS' 'autoContrast', has no colon.
  const usesPalette = /\bPIVOTLY_TOKENS\b|\b(?:lightText|autoContrast)['"]?\s*:/.test(code);
  const passesOn = /['"]autoContrast['"]/.test(code) && /\btokens\.lightText\b/.test(code);
  if (usesPalette && !passesOn) {
    P('src/pivotly/theme.js: sets PIVOTLY_TOKENS, lightText or autoContrast, but its buildTheme does not pass autoContrast and lightText on (a theme.js kept from before D-102) — replace its buildTheme, VALUE_KEYS and token comment with the current scaffold\'s, keeping the app\'s own tokens, components and appTheme (F35, D-102).');
  }
}

// ── 6m. Ported files (D-66, F43) — src/pivotly/ported.json ──────────────────
// A source ported onto the scaffold may keep a file word for word. ported.json lists each kept file, the rules
// it is excused from and why (00_SOURCE_ANALYSIS.md records the reason). Only the rule ids below can be waived,
// and only for problems that name that file; every other rule (the bridge, the baked values, the document
// tokens, the page registry …) still applies. A waived problem is printed as a warning, never dropped silently.
{
  const PORTED = path.join(SRC, 'pivotly', 'ported.json');
  const WAIVABLE = {
    'data-layer': /^data-layer: /,
    ui: /^ui: /,
    // storage: direct localStorage / sessionStorage use, and an IndexedDB name not made by appDbName() (only for
    // F44's one-time move of a source's old data).
    storage: /: uses browser storage directly/,
    // A kept file that calls fetch() directly bypasses the bridge, so the sample-data preview (F13) can make live
    // calls: the Source Analysis names it and the preview is checked for it.
    fetch: /: calls fetch\(\) directly/,
    'request-path': /: request path "[^"]*" does not start with \/v3\//,
  };
  // Never waivable for a ported file: clearing all browser storage (P12), history routing (P13), and the service
  // worker, the Cache API and listing every IndexedDB database (F44), which break inside the Portal's frame
  // whatever the source did.
  const names = Object.keys(WAIVABLE).join(', ');
  const namesFile = (msg, rel) => {
    for (let i = msg.indexOf(rel); i !== -1; i = msg.indexOf(rel, i + 1)) {
      const before = i === 0 ? '' : msg.charAt(i - 1);
      const next = msg.charAt(i + rel.length);
      if (!/[\w.\/-]/.test(before) && !/[\w.\/-]/.test(next)) return true;
    }
    return false;
  };
  const sha256 = (file) => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
  if (fs.existsSync(PORTED)) {
    let ported = null;
    try { ported = JSON.parse(fs.readFileSync(PORTED, 'utf8')); } catch { P('src/pivotly/ported.json is not valid JSON.'); }
    const files = isPlainObject(ported) && Array.isArray(ported.files) ? ported.files : null;
    if (ported && !files) P('src/pivotly/ported.json: "files" must be an array of { path, sha256, waive, why }.');
    const waivers = [];
    for (const [i, e] of (files || []).entries()) {
      const at = `src/pivotly/ported.json files[${i}]`;
      if (!isPlainObject(e) || typeof e.path !== 'string' || !e.path.trim()) { P(`${at}: needs a "path" (the kept file, relative to the app folder).`); continue; }
      const rel = e.path.trim().replace(/\\/g, '/').replace(/^\.\//, '');
      if (!fs.existsSync(path.resolve(rel))) P(`${at}: ${rel} does not exist.`);
      else if (typeof e.sha256 !== 'string' || !/^[0-9a-f]{64}$/i.test(e.sha256)) P(`${at}: needs "sha256", the kept file's SHA-256 as approved in 00_SOURCE_ANALYSIS.md.`);
      else if (sha256(path.resolve(rel)).toLowerCase() !== e.sha256.toLowerCase()) P(`${at}: ${rel} changed since it was kept word for word — rewrite it onto the helpers (and drop its entry), or re-approve its waivers as a decision and record the new sha256.`);
      if (typeof e.why !== 'string' || !e.why.trim()) P(`${at}: needs a "why" (the reason 00_SOURCE_ANALYSIS.md records for keeping it word for word).`);
      const ids = Array.isArray(e.waive) ? e.waive : [];
      if (!ids.length) P(`${at}: "waive" must list at least one rule id (${names}).`);
      for (const id of ids) {
        if (Object.hasOwn(WAIVABLE, id)) waivers.push({ rel, id, re: WAIVABLE[id] });
        else P(`${at}: "${id}" cannot be waived — only ${names}; every other rule applies to ported files too.`);
      }
    }
    const kept = [];
    for (const msg of problems.splice(0)) {
      const norm = msg.replace(/\\/g, '/');
      const w = waivers.find((x) => x.re.test(norm) && namesFile(norm, x.rel));
      if (w) console.warn(`verify: ⚠ ported (waived ${w.id}, src/pivotly/ported.json) ${msg}`);
      else kept.push(msg);
    }
    problems.push(...kept);
  }
}

// ── 6n. Dependency audit (D-103): npm audit on the app's lockfile ─────────────────────────────────────────
// A high or critical advisory in a package that ships in the app (npm audit --omit=dev) fails, unless the user
// accepted it: a decision in LLD-2 and its advisory id in src/pivotly/audit-accepted.json. Build-tool advisories
// and moderate or low ones only warn. An audit that cannot run fails; VERIFY_SKIP_AUDIT=1 goes on with a loud
// warning, which is not a pass: tell the user and ask before uploading (F15).
const ADVISORY_ID = /advisories\/(GHSA-[\w-]+)/;
// npm's own CLI script, run with this Node and no shell: the one `npm run verify` names, else the one installed
// beside this Node (Windows layout, then the Unix one).
function npmCliPath() {
  const nodeDir = path.dirname(process.execPath);
  return [
    process.env.npm_execpath,
    path.join(nodeDir, 'node_modules', 'npm', 'bin', 'npm-cli.js'),
    path.join(nodeDir, '..', 'lib', 'node_modules', 'npm', 'bin', 'npm-cli.js'),
  ].find((p) => p && /\.c?js$/.test(p) && fs.existsSync(p));
}
function npmAudit(omitDev) {
  const args = ['audit', '--json', ...(omitDev ? ['--omit=dev'] : [])];
  const npmCli = npmCliPath();
  if (!npmCli) return { error: { summary: 'npm was not found beside this Node; run it as npm run verify' } };
  const opts = { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024 };
  try {
    return JSON.parse(execFileSync(process.execPath, [npmCli, ...args], opts));
  } catch (e) {
    // npm audit exits 1 when it finds advisories; its report is still on stdout.
    try {
      return JSON.parse(e.stdout || '');
    } catch {
      return { error: { summary: String(e.message || e).split('\n')[0] } };
    }
  }
}
// [{ id, pkg, severity, title }] for every advisory in an npm audit report.
function auditFindings(report) {
  const found = new Map();
  for (const [pkg, v] of Object.entries(report.vulnerabilities || {})) {
    for (const via of (v.via || []).filter((x) => typeof x === 'object')) {
      const id = ADVISORY_ID.exec(via.url || '')?.[1] || `advisory ${via.source}`;
      found.set(`${id} ${pkg}`, { id, pkg, severity: via.severity, title: via.title });
    }
  }
  return [...found.values()];
}
function acceptedAdvisories() {
  const file = path.join(SRC, 'pivotly', 'audit-accepted.json');
  if (!fs.existsSync(file)) return new Set();
  const at = 'src/pivotly/audit-accepted.json';
  let list;
  try {
    list = JSON.parse(fs.readFileSync(file, 'utf8')).accepted;
  } catch {
    P(`${at} is not valid JSON (D-103).`);
    return new Set();
  }
  if (!Array.isArray(list)) {
    P(`${at}: "accepted" must be an array of { "advisory", "package", "why", "date" } (D-103).`);
    return new Set();
  }
  const ids = new Set();
  list.forEach((e, i) => {
    if (!/^GHSA-[\w-]+$/.test(e?.advisory || '')) P(`${at} accepted[${i}]: "advisory" must be a GHSA id (D-103).`);
    else if (!e.why || !e.date) P(`${at} accepted[${i}]: "why" and "date" are required — the accepted risk is a decision recorded in LLD-2 (D-103).`);
    else ids.add(e.advisory);
  });
  return ids;
}
function reportRuntimeFinding(f, accepted) {
  const serious = f.severity === 'high' || f.severity === 'critical';
  if (serious && accepted.has(f.id)) console.warn(`verify: ⚠ audit (accepted in src/pivotly/audit-accepted.json) ${f.severity} ${f.id} in ${f.pkg}: ${f.title}`);
  else if (serious) P(`audit: ${f.severity} ${f.id} in ${f.pkg}, a package that ships in the app: ${f.title} — run the "update packages" amend, or record the accepted risk as a decision in LLD-2 and in src/pivotly/audit-accepted.json (D-103).`);
  else console.warn(`verify: ⚠ audit (warn) ${f.severity} ${f.id} in ${f.pkg}: ${f.title}. Not blocking.`);
}
{
  const runtime = npmAudit(true);
  const all = runtime.error ? runtime : npmAudit(false);
  const err = runtime.error || all.error;
  if (err) {
    let why = String(err.summary || err.code || 'npm audit failed');
    while (why.endsWith('.')) why = why.slice(0, -1);
    if (process.env.VERIFY_SKIP_AUDIT === '1') console.warn(`verify: ⚠ audit SKIPPED (the dependency audit did NOT run) — ${why}. A skipped audit is not a pass: tell the user and ask before uploading (D-103).`);
    else P(`audit: npm audit did not run (${why}) — it needs the npm registry: run again with network, or set VERIFY_SKIP_AUDIT=1, tell the user the audit did not run and ask before uploading (D-103).`);
  } else {
    const accepted = acceptedAdvisories();
    const shipped = auditFindings(runtime);
    for (const f of shipped) reportRuntimeFinding(f, accepted);
    const shippedKeys = new Set(shipped.map((f) => `${f.id} ${f.pkg}`));
    for (const f of auditFindings(all).filter((x) => !shippedKeys.has(`${x.id} ${x.pkg}`))) {
      console.warn(`verify: ⚠ audit (warn, build tools only) ${f.severity} ${f.id} in ${f.pkg}: ${f.title}. Not blocking: it does not ship in the app.`);
    }
  }
}

if (problems.length) fail('STATIC CHECKS FAILED:\n - ' + problems.join('\n - '));
console.log('verify: static checks OK — one self-contained index.html per complete environment, each within the upload size limit; one lowercase </head>; utf-8 charset; injection-safe (browser-free); no external refs, dev leftovers, tokens or document tokens in src/; frame rules (no modal dialogs, no history routing, prefixed storage and IndexedDB names, no service worker or Cache API, no run-time base); bridge rules (sender check, X-App-Slug, USER_NOT_IN_IAM); every page registered; field specs for every GenericPage page that writes; the layout contract, its settings and its declared reads; report frames sandboxed and report slugs declared; every page opened by navigate / detailPage / formPage is an app page; refused writes in app code shown with the permission message and forms wired as surface.json declares them; no direct picklist resolve in page code; no external @import or url() in the app CSS and only subset @fontsource imports; data-layer and UI-primitive discipline; every env file valid and each build holding the API base, app slug and tenant of its environment (D-114); no absolute URL or UUID written in src/; lockfile in step with package.json; no raw-HTML sink, code from text, unchecked link or code loaded from elsewhere in src/; no unaccepted high or critical advisory in the packages that ship (npm audit).');

// ── 6l. Typed fields in page code (D-74) ──────────────────────────────────────
// A date, a time, a number or an amount gets its typed input (components/TypedInput.jsx), styled to match the
// design, never a plain text box: a <TextInput> in page or layout code whose label names a field that
// pageFields.json types as anything but text, or whose label reads like one, only warns.
const TYPED_WORDS = new Set(['date', 'time', 'due', 'deadline', 'hour', 'hours', 'minute', 'minutes', 'duration', 'amount', 'price', 'cost', 'total', 'rate', 'qty', 'quantity', 'percent', 'percentage', 'budget', 'fee', 'salary']);
const looksTyped = (label) => label.toLowerCase().split(/[^a-z]+/).some((w) => TYPED_WORDS.has(w));
const TEXT_TYPES = new Set(['', 'text', 'varchar', 'character varying', 'char', 'character', 'citext']);
function typedFieldLabels(pageFields) {
  const out = new Set();
  for (const entry of Object.values(isPlainObject(pageFields) ? pageFields : {})) {
    for (const f of (isPlainObject(entry) && Array.isArray(entry.fields) ? entry.fields : [])) {
      if (!isPlainObject(f) || f.picklist || f.fk || Array.isArray(f.options)) continue;
      const type = String(f.type || '').toLowerCase();
      const typed = Boolean(f.input) || isPlainObject(f.format) || !TEXT_TYPES.has(type);
      if (typed) out.add(String(f.label || f.name || '').toLowerCase());
    }
  }
  return out;
}
// The literal labels of the <TextInput> elements in `code`.
function textInputLabels(code) {
  const labels = [];
  let at = code.indexOf('<TextInput');
  while (at !== -1) {
    const end = code.indexOf('>', at);
    const tag = code.slice(at, end === -1 ? undefined : end);
    const m = /\blabel=\{?\s*["'`]([^"'`]*)["'`]/.exec(tag);
    if (m) labels.push(m[1]);
    at = code.indexOf('<TextInput', at + 10);
  }
  return labels;
}
{
  const typed = typedFieldLabels(readJson(path.join(SRC, 'pivotly', 'pageFields.json')));
  for (const f of walkSourceFiles(SRC)) {
    if (!OWN_CODE.test(f)) continue;
    const code = stripComments(fs.readFileSync(f, 'utf8'));
    for (const label of textInputLabels(code)) {
      if (typed.has(label.toLowerCase()) || looksTyped(label)) {
        console.warn(`verify: ⚠ fields (warn) ${relPath(f)} — the text box "${label}" looks like a date, time, number or amount: use TypedInput (src/components/TypedInput.jsx) with its field spec, styled to match the design (D-74). Not blocking.`);
      }
    }
  }
}

// ── 7. Tier 2 — browser render walk (auto-discovers a browser; mandatory with VERIFY_REQUIRE_BROWSER=1, F15) ──
const requireBrowser = process.env.VERIFY_REQUIRE_BROWSER === '1';
const REMEDY = 'install one with `npx playwright install chromium`, or set PLAYWRIGHT_CHROMIUM_EXECUTABLE (or CHROME_PATH) '
  + 'to an installed Chrome or Edge';
const skip = (msg) => {
  if (requireBrowser) {
    fail('RENDER WALK REQUIRED but ' + msg + ' — ' + REMEDY + ', then run again.');
  }
  console.warn('verify: ⚠ render walk SKIPPED (the runtime check did NOT run) — ' + msg + '. Static checks passed. '
    + 'To run it: ' + REMEDY + ', then run again with VERIFY_REQUIRE_BROWSER=1. A skipped walk is not a pass: report it.');
  process.exit(0);
};
let chromium;
try {
  ({ chromium } = await import('playwright'));
} catch {
  skip('playwright not installed');
}
function discover() {
  const c = [];
  if (process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE) c.push(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE);
  if (process.env.CHROME_PATH) c.push(process.env.CHROME_PATH);
  const base = process.env.PLAYWRIGHT_BROWSERS_PATH || '/opt/pw-browsers';
  try {
    for (const d of fs.readdirSync(base)) {
      if (/^chromium[-_]/.test(d)) c.push(path.join(base, d, 'chrome-linux', 'chrome'), path.join(base, d, 'chrome-linux', 'headless_shell'), path.join(base, d, 'chrome-headless-shell-linux64', 'chrome-headless-shell'));
    }
  } catch {
    // No Playwright browsers folder: fall back to the system paths below.
  }
  c.push('/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser');
  // Windows and macOS installs of Chrome and Edge (D-132), so the walk is not skipped there for want of a browser.
  for (const dir of [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA]) {
    if (dir) c.push(path.join(dir, 'Google', 'Chrome', 'Application', 'chrome.exe'), path.join(dir, 'Microsoft', 'Edge', 'Application', 'msedge.exe'));
  }
  c.push('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge');
  return c.find((p) => { try { return fs.existsSync(p); } catch { return false; } });
}
let browser;
try {
  browser = await chromium.launch();
} catch (error) {
  const exe = discover();
  if (!exe) skip('no browser found: ' + String(error.message).split('\n')[0]);
  try {
    browser = await chromium.launch({ executablePath: exe });
  } catch (error_) {
    skip('browser at ' + exe + ' failed: ' + String(error_.message).split('\n')[0]);
  }
}

const injectedHtml = injectConfig(fs.readFileSync(INDEX, 'utf8')); // the walk renders the home environment's build
// Serves only the injected index.html: dist/ holds that one file (checked in §1), so no request path
// ever reaches the file system.
const server = http.createServer((req, res) => {
  const route = (req.url || '/').split('?')[0];
  if (route === '/' || route === '/index.html') {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end(injectedHtml);
    return;
  }
  res.statusCode = 404;
  res.end('nf');
});
await new Promise((r) => server.listen(0, r));
const port = server.address().port;
const errors = [];
const page = await browser.newPage();
page.on('pageerror', (e) => errors.push('pageerror: ' + String(e.message || e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
page.on('dialog', (d) => d.dismiss().catch(() => {}));
// A report preview's frame has no sandbox tokens, so the browser blocking a script in it is the sandbox working.
const SANDBOX_BLOCK = /Blocked script execution in 'about:srcdoc'/;
const clean = () => errors.filter((e) => !/favicon/i.test(e) && !/404 \(Not Found\)/i.test(e) && !SANDBOX_BLOCK.test(e));
const SYMPTOMS = /Unexpected end of input|SyntaxError|is not defined/i;
async function healthy(where) {
  const t = await page.locator('#root').innerText().catch(() => '');
  if (t.trim().length < 10) fail(`RENDER WALK FAILED at "${where}" — #root empty.\n - ${clean().slice(0, 6).join('\n - ')}`);
  if (/<!doctype|<\/head>|<\/html>/i.test(t) || SYMPTOMS.test(t)) fail(`RENDER WALK FAILED at "${where}" — raw markup/error visible (bundle corrupted by injection): ${t.slice(0, 160).replace(/\s+/g, ' ')}`);
  const e = clean(); if (e.length) fail(`RENDER WALK FAILED at "${where}" — runtime error(s):\n - ${e.slice(0, 6).join('\n - ')}`);
}
// The page App.jsx hands the layout (<div data-pivotly-page>) must be on screen and not covered: at the
// browser's default width and at 375 px (a phone), where a menu that covers the page with no way out fails.
async function pageReachable(where) {
  const why = await page.evaluate(() => {
    const el = document.querySelector('[data-pivotly-page]');
    if (!el) return 'no [data-pivotly-page] element (App.jsx renders the page inside it)';
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const b = el.getBoundingClientRect();
    const left = Math.max(b.left, 0);
    const right = Math.min(b.right, innerWidth);
    const top = Math.max(b.top, 0);
    const bottom = Math.min(b.bottom, innerHeight);
    if (right - left < 40 || bottom - top < 8) return `the page is not on screen (${Math.round(b.width)}×${Math.round(b.height)} px at ${Math.round(b.left)},${Math.round(b.top)})`;
    const hit = document.elementFromPoint((left + right) / 2, (top + bottom) / 2);
    if (hit && el.contains(hit)) return '';
    const classes = hit && typeof hit.className === 'string' ? hit.className.split(/\s+/).filter(Boolean) : [];
    const named = classes.find((c) => c.startsWith('mantine-')) || classes[0];
    if (!hit) return 'the page is covered by nothing (no element at its centre)';
    const suffix = named ? '.' + named : '';
    return `the page is covered by ${hit.tagName.toLowerCase()}${suffix}`;
  });
  if (why) fail(`RENDER WALK FAILED at "${where}" — ${why}. The layout must leave the page reachable (on a phone the menu opens from a button and closes when a page is chosen).`);
}
const tryClick = async (label, exact = true) => { try { await page.getByText(label, { exact }).first().click({ timeout: 1500 }); await page.waitForTimeout(350); return true; } catch { return false; } };
// A click that opened a dialog (a confirmation such as Sign out's, a form) closes it again, so it covers nothing
// the walk visits next (D-134): Escape, then its Cancel or Close button; a dialog that stays open only warns.
async function closeDialogs(where) {
  const open = page.locator('[role="dialog"]:visible, [role="alertdialog"]:visible');
  if (!(await open.count())) return;
  await page.keyboard.press('Escape').catch(() => {});
  await page.waitForTimeout(200);
  if (await open.count()) await open.getByRole('button', { name: /^(Cancel|Close)$/ }).first().click({ timeout: 1000 }).catch(() => {});
  await page.waitForTimeout(200);
  if (await open.count()) console.warn(`verify: ⚠ walk (warn) a dialog opened at "${where}" stayed open after Escape and Cancel; the walk may have missed what it covers. Not blocking.`);
}

await page.goto(`http://localhost:${port}/index.html`, { waitUntil: 'load' });
await page.waitForTimeout(1800);
await healthy('initial mount');
await pageReachable('initial mount');
// Walk pages: DISCOVER nav labels from the running app so this stays generic across apps.
const navLabels = await page.$$eval('a,button,[role="button"]', (els) => els.map((e) => (e.innerText || '').trim()).filter((t) => t.length > 0 && t.length < 30)).catch(() => []);
// One page: each click must wait for the previous one, so the steps are chained, never run together.
const inSequence = (items, step) => items.reduce((prev, item) => prev.then(() => step(item)), Promise.resolve());
await inSequence([...new Set(navLabels)], async (label) => {
  if (!(await tryClick(label))) return;
  await healthy(`click: ${label}`);
  await closeDialogs(`click: ${label}`);
});
// Fragile surfaces (best-effort): print/export + dialogs + preview role toggle.
await inSequence(['Print', 'Export', 'Download'], async (s) => {
  if (!(await tryClick(s, false))) return;
  await healthy(`action: ${s}`);
  await closeDialogs(`action: ${s}`);
});
await inSequence(['Consultation', 'Prescribe', 'New', 'Add', 'Edit'], async (dlg) => {
  if (!(await tryClick(dlg, false))) return;
  await healthy(`dialog: ${dlg}`);
  await closeDialogs(`dialog: ${dlg}`);
});
// Detail pages (D-58): each page with show_in_menu: false opens with its sample params (preview.js params),
// through the preview hook App.jsx sets; it must render, stay reachable and get the params it needs.
const detailPages = await page.evaluate(() => window.__pivotlyPreview?.detailPages || []).catch(() => []);
await inSequence(detailPages, async (d) => {
  await page.evaluate((x) => window.__pivotlyPreview.navigate(x.page, x.params), d);
  await page.waitForTimeout(500);
  await healthy(`detail page: ${d.page}`);
  await pageReachable(`detail page: ${d.page}`);
  if (await page.locator('[data-pivotly-missing-params]').count()) console.warn(`verify: ⚠ pages (warn) detail page '${d.page}' shows "Choose a record first" with its sample params — give it params in preview.js (params['${d.page}']) that it can open with. Not blocking.`);
});
// The design's values (D-61): at the design's width, the computed page background, fonts, primary colour,
// default radius and menu width must equal what src/pivotly/design.json expects (taken from the design
// source, or the stand-in the fidelity map accepted). Nothing is compared when it expects nothing.
const design = readJson(path.join(SRC, 'pivotly', 'design.json'));
const expect = isPlainObject(design?.expect) ? design.expect : {};
if (Object.keys(expect).length) {
  await page.setViewportSize({ width: Number(design.width) || 1440, height: 900 });
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(1200);
  await healthy('design width');
  const diffs = await page.evaluate(async (want) => {
    await document.fonts.ready;
    const probe = (prop, value) => {
      const d = document.createElement('div');
      d.style.setProperty(prop, value);
      document.body.appendChild(d);
      const v = getComputedStyle(d).getPropertyValue(prop);
      d.remove();
      return v;
    };
    const firstFamily = (stack) => stack.split(',')[0].trim().replaceAll(/^['"]|['"]$/g, '').toLowerCase();
    const loaded = (name) => [...document.fonts].some((f) => firstFamily(f.family) === name.toLowerCase() && f.status === 'loaded');
    const pageEl = document.querySelector('[data-pivotly-page]') || document.body;
    const bgOf = (el) => {
      for (let e = el; e; e = e.parentElement) {
        const b = getComputedStyle(e).backgroundColor;
        if (b && b !== 'transparent' && b !== 'rgba(0, 0, 0, 0)') return b;
      }
      return getComputedStyle(document.body).backgroundColor;
    };
    const out = [];
    const same = (what, have, wantText, wantValue) => {
      if (have !== wantValue) out.push(`${what} is ${have}, the design's is ${wantText}`);
    };
    if (want.pageBackground) same('the page background', bgOf(pageEl), want.pageBackground, probe('color', want.pageBackground));
    const fonts = [['bodyFont', 'the body font', pageEl], ['headingFont', 'the heading font', document.querySelector('h1, h2, h3, h4')]];
    for (const [key, what, el] of fonts) {
      if (!want[key] || !el) continue;
      same(what, firstFamily(getComputedStyle(el).fontFamily), want[key], want[key].toLowerCase());
      const missing = `the font "${want[key]}" is not loaded (no @font-face or @fontsource import embeds it)`;
      if (!loaded(want[key]) && !out.includes(missing)) out.push(missing);
    }
    if (want.primaryColor) same('the primary colour', probe('color', 'var(--mantine-primary-color-filled)'), want.primaryColor, probe('color', want.primaryColor));
    if (want.radius) same('the default radius', probe('border-top-left-radius', 'var(--mantine-radius-default)'), want.radius, probe('border-top-left-radius', want.radius));
    if (want.menuWidth) {
      const menu = document.querySelector('[data-pivotly-menu]') || document.querySelector('nav');
      const w = menu ? Math.round(menu.getBoundingClientRect().width) : null;
      if (w === null) out.push('no menu found (mark the layout\'s menu with data-pivotly-menu) to compare its width');
      else if (Math.abs(w - Number(want.menuWidth)) > 2) out.push(`the menu is ${w} px wide, the design's is ${want.menuWidth} px`);
    }
    return out;
  }, expect);
  if (diffs.length) fail(`DESIGN CHECK FAILED at ${Number(design.width) || 1440} px — the rendered app differs from src/pivotly/design.json (the design's values):\n - ${diffs.join('\n - ')}\nBuild it as designed, or record the accepted stand-in in the fidelity map and design.json (D-61).`);
}
// Phone width: the page must still be reachable with the menu closed.
await page.setViewportSize({ width: 375, height: 812 });
await page.reload({ waitUntil: 'load' });
await page.waitForTimeout(1200);
await healthy('375 px wide');
await pageReachable('375 px wide');
await browser.close(); server.close();
console.log('verify: render walk OK — app boots under simulated Pivotly injection; all discovered pages, detail pages (with their sample params) and action/dialog paths render with no runtime errors and no raw markup on screen; the page is on screen and uncovered at the default width and at 375 px; the design\'s values (design.json) match when it lists any.');
process.exit(0);
