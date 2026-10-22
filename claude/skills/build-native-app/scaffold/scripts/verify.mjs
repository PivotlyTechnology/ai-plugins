// Comprehensive pre-upload verification of the BUILT single-file app (dist/index.html).
// Tier 1 (Node-only) gates the upload in EVERY environment. Tier 2 (browser render walk) is
// defense-in-depth; mandatory in cloud (set VERIFY_REQUIRE_BROWSER=1), a loud skip where no browser.
// Motivating escape: a print feature embedded a full HTML document string -> a 2nd </head> in the
// build -> Pivotly's serve-time </head> injection truncated the inline <script> -> raw-text render +
// SyntaxError. It shipped because the old gate checked </head> was PRESENT (not unique), tested the RAW
// file (not the injected one), and skipped silently with no browser. All three holes are closed here.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';

const DIST = path.resolve('dist');
const SRC = path.resolve('src');
const INDEX = path.join(DIST, 'index.html');
const fail = (msg) => { console.error('verify: ' + msg); process.exit(1); };
if (!fs.existsSync(INDEX)) fail('dist/index.html missing — build first (npm run build).');

// Mirror of Pivotly's serve-time config injection: replace the FIRST lowercase </head> with a config
// <script> block. Runtime-side checks must test the INJECTED document — the raw one can render fine even
// when the injected one is corrupt (that is exactly how this class hides).
const CONFIG_STUB = '<script>window.__PIVOTLY_CONFIG__={verifyInjectionStub:true};</script>';
const injectConfig = (h) => h.replace('</head>', CONFIG_STUB + '</head>');

const raw = fs.readFileSync(INDEX);
const html = raw.toString('utf8');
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
// Upload size: at most 5,242,880 bytes is uploaded inline; a larger file is uploaded by hand in the Portal's
// Files screen (D-01); above 52,428,800 bytes the platform refuses the file on both paths (files.md §4.8, §10.5).
const INLINE_UPLOAD_MAX = 5_242_880;
const PLATFORM_UPLOAD_MAX = 52_428_800;
{
  const files = fs.readdirSync(DIST);
  if (!(files.length === 1 && files[0] === 'index.html')) P(`dist is not a single index.html: ${files.join(', ')}`);
  if (raw[0] === 0xEF && raw[1] === 0xBB && raw[2] === 0xBF) P('index.html starts with a UTF-8 BOM — strip it.');
  if (raw.includes(0x00)) P('index.html contains a NUL byte — encoding corruption.');
  if (raw.length < 5 * 1024) P(`index.html is only ${Math.round(raw.length / 1024)} KB — likely truncated.`);
  if (raw.length > PLATFORM_UPLOAD_MAX) {
    P(`index.html is ${raw.length} bytes, above the platform's ${PLATFORM_UPLOAD_MAX}-byte upload limit (files.md §4.8, §10.5) — it cannot be uploaded at all; shrink the build.`);
  } else if (raw.length > INLINE_UPLOAD_MAX) {
    console.warn(`verify: ⚠ size (warn) index.html is ${raw.length} bytes, above ${INLINE_UPLOAD_MAX} — it is uploaded by hand in the Portal's Files screen, not inline (D-01). Not blocking.`);
  }
}

// ── 2. Document structure & injection-safety (uniqueness, not presence) ───────
{
  const one = (re, label) => { const n = (html.match(re) || []).length; if (n !== 1) P(`expected exactly one ${label}, found ${n} — duplicates break Pivotly's </head> config injection (never embed full HTML documents in app code).`); };
  one(/<!doctype\s+html/gi, '<!doctype html>'); one(/<html[\s>]/gi, '<html>');
  one(/<head[\s>]/gi, '<head>'); one(/<\/head\s*>/gi, '</head>');
  one(/<body[\s>]/gi, '<body>'); one(/<\/body\s*>/gi, '</body>'); one(/<\/html\s*>/gi, '</html>');
  if (!/<div\s+id=["']root["']/i.test(html)) P('no <div id="root"> mount node found.');
  const headSlice = html.slice(0, html.search(/<\/head\s*>/i));
  if (!/<head[\s>]/i.test(headSlice)) P('the first </head> is not preceded by <head> — ambiguous injection point.');
  if (/<body[\s>]/i.test(headSlice)) P('<body> appears before the first </head> — malformed document.');
  if (!/<script\b(?![^>]*\bsrc=)[^>]*>[\s\S]*?<\/script>/i.test(html)) P('no inline <script> found — nothing boots the app.');
}

// ── 3. Simulated-injection script integrity (BROWSER-FREE oracle) ─────────────
// Apply the injection, tokenize inline scripts (content runs to the first </script>), and syntax-check
// each with `node --check`. If injection lands inside a script, the extracted code is truncated and
// fails to parse — caught with no browser. Makes the local-build environment safe.
{
  const injected = injectConfig(html);
  const scripts = [];
  const re = /<script\b([^>]*)>/gi; let m;
  while ((m = re.exec(injected))) {
    if (/\bsrc\s*=/.test(m[1])) continue;
    const start = re.lastIndex, end = injected.indexOf('</script>', start);
    if (end === -1) { P('an inline <script> is never closed after injection — script truncated.'); break; }
    scripts.push({ code: injected.slice(start, end), module: /type\s*=\s*["']module["']/i.test(m[1]) });
    re.lastIndex = end + 9;
  }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'verify-'));
  try {
    scripts.forEach((s, i) => {
      const fp = path.join(tmp, `s${i}.${s.module ? 'mjs' : 'js'}`);
      fs.writeFileSync(fp, s.code);
      try { execFileSync(process.execPath, ['--check', fp], { stdio: 'pipe' }); }
      catch (error) { P(`inline script #${i} FAILS to parse after simulated config injection — injection corrupts/truncates it (the runtime-breaking class): ${String(error.stderr || error.message).split('\n').find((l) => /Error/.test(l)) || 'parse error'}`); }
    });
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

// ── 4. Self-containment ──────────────────────────────────────────────────────
{
  const push = (arr, why) => {
    if (!arr.length) return;
    const more = arr.length > 4 ? ' (+' + (arr.length - 4) + ' more)' : '';
    P(`${why}: ${[...new Set(arr)].slice(0, 4).join(', ')}${more}`);
  };
  push([...html.matchAll(/\b(?:src|href)=["'](https?:)?\/\/[^"']+["']/gi)].map((x) => x[0]), 'external/protocol-relative src/href');
  push([...html.matchAll(/@import\s+(?:url\()?["']?(https?:)?\/\/[^"')]+/gi)].map((x) => x[0]), 'CSS @import of a remote stylesheet');
  push([...html.matchAll(/url\(\s*["']?(https?:)?\/\/[^"')]+/gi)].map((x) => x[0]), 'CSS url() referencing a remote asset');
  push([...html.matchAll(/sourceMappingURL=(?!data:)[^\s"']+\.map/gi)].map((x) => x[0]), 'external source-map reference');
  push([...html.matchAll(/\b(?:src|href)=["'](?!https?:|\/\/|data:|blob:|#|mailto:)([^"']+)["']/gi)].map((x) => x[1]).filter((u) => u && u !== 'index.html'), 'relative asset reference to a sibling file');
}

// ── 5. No dev leftovers / baked configuration ─────────────────────────────────
{
  if (/\blocalhost\b|\b127\.0\.0\.1\b/i.test(html)) P('references localhost/127.0.0.1 — dev URL leaked.');
  if (/import\.meta\.env\b/.test(html)) P('literal import.meta.env present — env not statically replaced.');
  if (/%VITE_[A-Z0-9_]+%|__vite__/.test(html)) P('unreplaced build placeholder present.');
  let base = (process.env.VITE_PIVOTLY_API_BASE || '').trim();
  while (base.endsWith('/')) base = base.slice(0, -1);
  if (!/^https?:\/\/[^/]+/i.test(base)) P('VITE_PIVOTLY_API_BASE is not set to an absolute API base — rebuild with the base from pivotly_server_info (api_base_url).');
  else if (/\/v\d+$/i.test(base)) P(`VITE_PIVOTLY_API_BASE ends with a version segment (${base}) — the base stops before /v3; endpoint paths add it.`);
  else if (!html.includes(base)) P('the baked API base was not found in the bundle: ' + base);
  const slug = (process.env.VITE_PIVOTLY_APP_SLUG || '').trim();
  if (!/^[a-z][a-z0-9_-]{0,99}$/.test(slug)) P('VITE_PIVOTLY_APP_SLUG is not set to a valid app slug (at most 100 characters).');
  else if (!html.includes(JSON.stringify(slug))) P('the baked app slug was not found in the bundle: ' + slug);
  const tenant = (process.env.VITE_PIVOTLY_TENANT_ID || '').trim();
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (tenant && !UUID.test(tenant)) P(`VITE_PIVOTLY_TENANT_ID is set but is not a UUID (${tenant}) — correct it or leave it unset.`);
  const dataTenant = (process.env.VITE_PIVOTLY_DATA_TENANT_ID || '').trim();
  if (dataTenant && !UUID.test(dataTenant)) P(`VITE_PIVOTLY_DATA_TENANT_ID is set but is not a UUID (${dataTenant}) — correct it or leave it unset.`);
  else if (dataTenant && !html.includes(JSON.stringify(dataTenant))) P('the baked data tenant was not found in the bundle: ' + dataTenant);
  if (tenant && dataTenant && tenant.toLowerCase() !== dataTenant.toLowerCase()) P(`VITE_PIVOTLY_TENANT_ID (${tenant}) and VITE_PIVOTLY_DATA_TENANT_ID (${dataTenant}) are different tenants — one build serves one tenant: set both to the same UUID or unset one.`);
  // Multi-tenant domains need a tenant on every Core Data call (core-data.md: TENANT_REQUIRED otherwise).
  let multi = [];
  try {
    multi = JSON.parse(fs.readFileSync(path.join(SRC, 'pivotly', 'surface.json'), 'utf8')).multi_tenant_domains || [];
  } catch {
    P('src/pivotly/surface.json is missing or not valid JSON.');
  }
  if (multi.length && !tenant && !dataTenant) P(`surface.json lists multi-tenant domains (${multi.join(', ')}) but no tenant is baked — set VITE_PIVOTLY_DATA_TENANT_ID (records only) or VITE_PIVOTLY_TENANT_ID (every call), as the user chose.`);
}

// ── 5b. Frame and bridge rules (the built file) ──────────────────────────────
{
  if (!html.includes('</head>')) P('the closing head tag is not lowercase — Pivotly inserts its config before the exact lowercase </head>.');
  if (!/<meta\s+charset=["']?utf-8["']?\s*\/?>/i.test(html.slice(0, 1024))) P('<meta charset="utf-8"> is missing from the top of the document (the blob: document has no charset).');
  const devNames = html.match(/VITE_DEV_ACCESS_TOKEN|PIVOTLY_DEV_TOKEN|dev_token/g);
  if (devNames) P(`dev-token name(s) in the bundle: ${[...new Set(devNames)].join(', ')} — dev-only code must sit behind import.meta.env.DEV and never read a token from env, storage or the URL.`);
  const jwt = html.match(/eyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/);
  if (jwt) P('a JWT-shaped string is in the bundle — never bake a token.');
}

// ── 6. Source-level root-cause ban ───────────────────────────────────────────
{
  const FORBIDDEN = /<\/head\s*>|<head[\s>]|<!doctype\s+html|<html[\s>]|<\/html\s*>/i;
  for (const f of walkSourceFiles(SRC)) { const mm = stripComments(fs.readFileSync(f, 'utf8')).match(FORBIDDEN); if (mm) P(`source file embeds a document token "${mm[0]}" (${path.relative(process.cwd(), f)}) — build print/export docs with DOM APIs, never an HTML string.`); }
}

// ── 6b. Data-layer discipline (D-35/D-42): no bespoke eager store; no unbounded reads ────────
// A generated page/report must fetch through the TanStack Query hooks (src/pivotly/hooks.js), NOT a
// global context store that eagerly loads whole domains, and NOT coreDataRead({all:true}) on a page
// path. Those deviations render identically to a compliant app, so no render/surface gate can see
// them — this static scan is the only one that can. Honest limit: heuristic + model-run (D-13),
// evadable; proves shape, not correctness. A documented TD § Exceptions case opts a file out of signals 1
// and 2 with a file-level pragma:  // pivotly-datalayer-exception: <reason>  (signals 3 and 4 take only the
// eager-load pragma below)
{
  const PRAGMA = /pivotly-datalayer-exception:\s*\S/;              // documented TD § Exceptions opt-out for signals 1/2
  const EAGER_PRAGMA = /pivotly-eager-load-exception:\s*\S/;       // strict, requirement-cited opt-out for signals 3/4
  const INFRA = /src[\\/]pivotly[\\/](bridge\.js|api[\\/])/;      // the modules that DEFINE the request mechanics
  const IN_PIVOTLY = /src[\\/]pivotly[\\/]/;                       // sanctioned hook wrappers live here
  const IN_PAGES = /src[\\/]pages[\\/]/;                           // a page reading its own surfaces is on-demand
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
      P(`data-layer: ${rel} is a context store that performs domain reads (createContext + coreDataRead/executeView) — the eager "load every domain into one global store" anti-pattern (D-35). Fetch page data through the hooks in src/pivotly/hooks.js and propagate writes via query invalidation, or document a real exception with a // pivotly-datalayer-exception: <reason> pragma.`);
    }
    // Signal 2 — an unbounded eager read (whole-domain pull) instead of pagination / a data_view.
    if (!dlExempt && /coreDataRead\s*\([^;]*?all:\s*true/.test(code)) {
      P(`data-layer: ${rel} passes all:true to coreDataRead — an unbounded whole-domain read (LLD-2 §4). Lists must paginate (default limit 100); aggregations come from a published dv_* data_view. Document a real exception with a // pivotly-datalayer-exception: <reason> pragma.`);
    }
    // Signals 3 & 4 — no domain/data_view/picklist is loaded at app start & held app-wide; all resolve on
    // demand (D-42). Strict opt-out only, citing the requirement: // pivotly-eager-load-exception: <reason>.
    if (!EAGER_PRAGMA.test(rawSrc)) {
      // local wrappers of a read hook (e.g. const useDomain = d => useDomainList(d,…)) count as reads too.
      const wrappers = new Set();
      for (const m of code.matchAll(new RegExp(String.raw`(?:const|let|var|function)\s+(use[A-Z]\w*)\b[^\n;]*?(?:${READ})\s*\(`, 'g'))) wrappers.add(m[1]);
      const tokens = [...READ.split('|'), ...wrappers];
      let reads = 0;
      for (const t of tokens) reads += (code.match(new RegExp(String.raw`\b${t}\s*\(`, 'g')) || []).length;
      const joinsLoading = /\.(some|every)\s*\(/.test(code) && /\b(isLoading|isPending)\b/.test(code);
      const isShell = /(^|[\\/])(App|Shell|AppShell|Layout|Root|Gate)\.(jsx?|tsx?)$/.test(f) || /<AppShell\b|<Routes\b|createBrowserRouter/.test(code);
      // Signal 3 (WARN) — an aggregator above the page switch that fans out ≥3 reads and joins their loading
      // (the useCoreData shape). Pages are on-demand by definition, so they're excluded; so is pivotly/ infra.
      if (!IN_PIVOTLY.test(f) && !IN_PAGES.test(f) && reads >= 3 && joinsLoading)
        console.warn(`verify: ⚠ data-layer (warn) ${rel} — an aggregator that fans out ${reads} domain/view/picklist reads and joins their loading state (the "load every domain at start" shape). Resolve each on demand from the surface that needs it; feed always-visible chrome from ONE aggregation dv_* view read on demand (useView) in a dedicated chrome component. If a requirement truly needs load-at-start, cite it: // pivotly-eager-load-exception: <reason>. Heuristic, not blocking.`);
      // Signal 4 (FAIL) — the shell / router-parent must issue NO domain/view/picklist reads (the scaffold
      // shell reads none): they gate first paint for everything. Chrome reads its own view on demand elsewhere.
      if (isShell && !IN_PIVOTLY.test(f) && (reads > 0 || BOOTSTRAP.test(code)))
        P(`data-layer: ${rel} is the app shell / router-parent but issues domain/view/picklist reads (or pulls a bootstrap/all-domains hook) before any page mounts — that loads data app-wide at start and gates first paint (D-42). The shell must read no domain data; resolve on demand per page, and feed always-visible chrome from ONE aggregation dv_* view read on demand in a dedicated chrome component. Strict exception only, citing the requirement: // pivotly-eager-load-exception: <reason>.`);
    }
  }
}

// ── 6c. UI-primitive discipline (D-43): compose Mantine, don't shadow it ─────────────────────
// A generated page is composed from Mantine primitives + a createTheme override (src/pivotly/theme.js),
// NOT a parallel hand-rolled UI kit (raw <div>/<span> + inline style reimplementing Card/Button/Select/…)
// that loses a11y, light/dark theming, and the guarded typed inputs. FAIL (crisp, ~0 FP): a private kit
// that shadows Mantine primitive names. WARN (heuristic — UI's fuzzier ceiling, D-13): heavy page-level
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
      P(`ui: ${rel} defines a private UI kit that shadows Mantine primitives (${shadowed.join(', ')}) with inline-styled raw markup and no matching @mantine/core import — compose Mantine primitives + a createTheme override (src/pivotly/theme.js) instead (D-43). If a primitive is genuinely missing from Mantine, document it in the TD (§ Exceptions) and mark the file // pivotly-ui-exception: <reason>.`);
    // WARN (heuristic, non-blocking) — pages should compose Mantine, not hand-roll inline-styled markup.
    if (f.startsWith(PAGES + path.sep)) {
      const density = (code.match(/style=\{\{/g) || []).length;
      if (density >= 8) console.warn(`verify: ⚠ ui (warn) ${rel} — heavy page-level inline styling (${density}× style={{); prefer Mantine primitives + theme tokens (D-43). Heuristic, not blocking.`);
      if (/<div\b[^>]*\bonClick=/.test(code)) console.warn(`verify: ⚠ ui (warn) ${rel} — raw <div onClick>; use a Mantine <Button>/<ActionIcon>/<NavLink> for focus/keyboard/ARIA (D-43). Heuristic, not blocking.`);
    }
  }
}

// ── 6d. Source rules (src/) — native-apps reference §2.3, §3.5, §6.4 and the skill's runtime rules ──
{
  const BRIDGE = /src[\\/]pivotly[\\/]bridge\.js$/;
  const STORAGE = /src[\\/]pivotly[\\/]storage\.js$/;
  let bridgeSrc = '';
  for (const f of walkSourceFiles(SRC)) {
    const code = stripComments(fs.readFileSync(f, 'utf8'));
    const rel = path.relative(process.cwd(), f);
    if (BRIDGE.test(f)) bridgeSrc = code;
    const dlg = code.match(/(?<![\w$.])(?:window\.)?(alert|confirm|prompt|print)\s*\(/);
    if (dlg) P(`${rel}: calls ${dlg[1]}() — modal dialogs and print are blocked in the frame; use an in-app dialog (ConfirmDialog).`);
    if (/\b(pushState|replaceState)\s*\(|\b(BrowserRouter|createBrowserRouter)\b/.test(code)) P(`${rel}: path-based history routing — the app runs from a blob: URL; use in-memory or #hash routes.`);
    if (/\b(localStorage|sessionStorage)\s*\.\s*clear\s*\(/.test(code)) P(`${rel}: clears browser storage — it is shared with the Portal; remove only this app's keys (appStorage().removeAll()).`);
    if (!STORAGE.test(f) && /\b(localStorage|sessionStorage)\b/.test(code)) P(`${rel}: uses browser storage directly — go through src/pivotly/storage.js so every key starts with pivotly.app.<app_slug>.`);
    if (/\bancestorOrigins\b|\bdocument\.referrer\b|\bapiBaseUrl\b/.test(code)) P(`${rel}: reads a run-time source for the API base (ancestorOrigins / referrer / injected apiBaseUrl) — the baked VITE_PIVOTLY_API_BASE is the only source.`);
    if (!BRIDGE.test(f) && /__PIVOTLY_RUNTIME_CONFIG__/.test(code)) P(`${rel}: reads the injected runtime config — only bridge.js may, and only to detect preview mode.`);
    if (!BRIDGE.test(f) && /(?<![\w$.])fetch\s*\(/.test(code)) P(`${rel}: calls fetch() directly — use the bridge (request/get/post/… or fetchRaw), which owns the token and the headers.`);
    for (const m of code.matchAll(/\b(?:get|post|put|patch|del|request|fetchRaw)\(\s*([`'"])(\/[^`'"]*)/g)) {
      if (!m[2].startsWith('/v3/')) P(`${rel}: request path "${m[2]}" does not start with /v3/ — URL = baked base (no version) + versioned path.`);
    }
    if (/\b(VITE_DEV_ACCESS_TOKEN|PIVOTLY_DEV_TOKEN|dev_token)\b/.test(code)) P(`${rel}: dev-token name in source — tokens come only from the Portal bridge.`);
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

if (problems.length) fail('STATIC CHECKS FAILED:\n - ' + problems.join('\n - '));
console.log('verify: static checks OK — single self-contained index.html within the upload size limit; one lowercase </head>; utf-8 charset; injection-safe (browser-free); no external refs, dev leftovers, tokens or document tokens in src/; frame rules (no modal dialogs, no history routing, prefixed storage, no run-time base); bridge rules (sender check, X-App-Slug, USER_NOT_IN_IAM); every page registered; field specs for every GenericPage page that writes; data-layer and UI-primitive discipline; API base, app slug and tenant baked and valid.');

// ── 7. Tier 2 — browser render walk (auto-discovers a browser; mandatory in cloud) ──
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

const injectedHtml = injectConfig(html);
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
const clean = () => errors.filter((e) => !/favicon/i.test(e) && !/404 \(Not Found\)/i.test(e));
const SYMPTOMS = /Unexpected end of input|SyntaxError|is not defined/i;
async function healthy(where) {
  const t = await page.locator('#root').innerText().catch(() => '');
  if (t.trim().length < 10) fail(`RENDER WALK FAILED at "${where}" — #root empty.\n - ${clean().slice(0, 6).join('\n - ')}`);
  if (/<!doctype|<\/head>|<\/html>/i.test(t) || SYMPTOMS.test(t)) fail(`RENDER WALK FAILED at "${where}" — raw markup/error visible (bundle corrupted by injection): ${t.slice(0, 160).replace(/\s+/g, ' ')}`);
  const e = clean(); if (e.length) fail(`RENDER WALK FAILED at "${where}" — runtime error(s):\n - ${e.slice(0, 6).join('\n - ')}`);
}
const tryClick = async (label, exact = true) => { try { await page.getByText(label, { exact }).first().click({ timeout: 1500 }); await page.waitForTimeout(350); return true; } catch { return false; } };

await page.goto(`http://localhost:${port}/index.html`, { waitUntil: 'load' });
await page.waitForTimeout(1800);
await healthy('initial mount');
// Walk pages: DISCOVER nav labels from the running app so this stays generic across apps.
const navLabels = await page.$$eval('a,button,[role="button"]', (els) => els.map((e) => (e.innerText || '').trim()).filter((t) => t.length > 0 && t.length < 30)).catch(() => []);
// One page: each click must wait for the previous one, so the steps are chained, never run together.
const inSequence = (items, step) => items.reduce((prev, item) => prev.then(() => step(item)), Promise.resolve());
await inSequence([...new Set(navLabels)], async (label) => {
  if (await tryClick(label)) await healthy(`click: ${label}`);
});
// Fragile surfaces (best-effort): print/export + dialogs + preview role toggle.
await inSequence(['Print', 'Export', 'Download'], async (s) => {
  if (await tryClick(s, false)) await healthy(`action: ${s}`);
});
await inSequence(['Consultation', 'Prescribe', 'New', 'Add', 'Edit'], async (dlg) => {
  if (!(await tryClick(dlg, false))) return;
  await healthy(`dialog: ${dlg}`);
  await page.keyboard.press('Escape').catch(() => {});
  await page.waitForTimeout(150);
});
await browser.close(); server.close();
console.log('verify: render walk OK — app boots under simulated Pivotly injection; all discovered pages + action/dialog paths render with no runtime errors and no raw markup on screen.');
process.exit(0);
