// Browser-storage keys written outside this app's prefix (P12, D-128): never waived, a ported kept file included.
// The frame shares the Portal's storage, its sign-in and sign-out signals among them (native-apps reference §3.7).
// Exceptions: signOutOfPortal() in src/pivotly/storage.js, and F44's one-time move (src/port/migrate.js) removing an
// old key of the source app (never a Portal key, never another app's). Imported by verify.mjs.

// The Portal's own keys the reference names (§3.7), and every key starting oidc.; migrate.js never removes them.
// The keys the Portal's pages keep their display settings under are not named: migrate.js removes only the keys
// the Source Analysis records as the source app's.
export const PORTAL_KEYS = ['persist:root', 'login-trigger', 'logout-trigger', 'portal:signed-out', 'oauth-result'];

const STORAGE_FILE = /src[\\/]pivotly[\\/]storage\.js$/;
const MIGRATE_FILE = /src[\\/]port[\\/]migrate\.js$/;
const STRING_OR_COMMENT = /'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`|\/\/[^\n]*|\/\*[\s\S]*?\*\//g;
const KEY = String.raw`('(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|\`(?:[^\`\\]|\\.)*\`|[A-Za-z_$][\w$]*)`;
const GLOBAL = String.raw`(?:(?:window|globalThis|self)\s*\[\s*['"\`](?:localStorage|sessionStorage)['"\`]\s*\]|(?:(?:window|globalThis|self)\s*\.\s*)?(?:localStorage|sessionStorage)\b)`;

// Comments removed, strings kept, so a '//' inside a string never cuts the line.
export function stripCommentsKeepStrings(code) {
  return code.replace(STRING_OR_COMMENT, (m) => (m[0] === '/' ? '' : m));
}

// The key text a call writes, or null when it is built at run time (shortcut: a key computed from a variable or a
// call, such as PREFIX + key, is not followed; upgrade to a data-flow check if a port is found writing one).
function keyText(token, consts) {
  if (/^[A-Za-z_$]/.test(token)) return consts.get(token) ?? null;
  const body = token.slice(1, -1);
  if (token[0] !== '`') return body;
  const hole = body.indexOf('${');
  return hole === -1 ? body : { head: body.slice(0, hole) };
}

// The problems in one source file, as { op, key, line } (op: set or remove).
export function storageKeyProblems(source, { file, slug }) {
  const code = stripCommentsKeepStrings(source);
  const prefix = slug ? `pivotly.app.${slug}.` : 'pivotly.app.';
  const consts = new Map([...code.matchAll(/\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(['"])([^'"\\\n]*)\2/g)].map((m) => [m[1], m[3]]));
  const aliases = [...code.matchAll(new RegExp(String.raw`\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(${GLOBAL})\s*(?![\s.\[\w])`, 'g'))];
  const receivers = [GLOBAL, ...aliases.map((m) => String.raw`(?<![\w$.])${m[1]}\b`)];
  const RECV = `(?:${receivers.join('|')})`;
  const found = [];
  const lineOf = (i) => code.slice(0, i).split('\n').length;
  const check = (op, token, index, recv) => {
    const text = keyText(token, consts);
    if (text === null) return;
    const partial = typeof text === 'object';
    const key = partial ? text.head : text;
    if (partial && (key.startsWith(prefix) || prefix.startsWith(key))) return;
    if (!partial && key.startsWith(prefix)) return;
    if (op === 'set' && key === 'logout-trigger' && !partial && STORAGE_FILE.test(file) && /localStorage/.test(recv)) return;
    if (op === 'remove' && MIGRATE_FILE.test(file) && !partial && !PORTAL_KEYS.includes(key) && !key.startsWith('oidc.') && !key.startsWith('pivotly.app.')) return;
    found.push({ op, key: partial ? `${key}…` : key, line: lineOf(index) });
  };
  for (const m of code.matchAll(new RegExp(String.raw`(${RECV})\s*(?:\??\.\s*|\[\s*['"\`])(setItem|removeItem)(?:['"\`]\s*\])?\s*\(\s*${KEY}`, 'g'))) {
    check(m[2] === 'setItem' ? 'set' : 'remove', m[3], m.index, m[1]);
  }
  for (const m of code.matchAll(new RegExp(String.raw`(delete\s+)?(${RECV})\s*(?:\[\s*${KEY}\s*\]|\.\s*([A-Za-z_$][\w$]*))\s*(=(?![=>]))?`, 'g'))) {
    const prop = m[4];
    if (prop && /^(?:setItem|removeItem|getItem|key|length|clear)$/.test(prop)) continue;
    if (!m[1] && !m[5]) continue;
    check(m[1] ? 'remove' : 'set', prop ? `'${prop}'` : m[3], m.index, m[2]);
  }
  if (/\bStorage\s*\.\s*prototype\b/.test(code)) found.push({ op: 'set', key: 'Storage.prototype', line: lineOf(code.search(/\bStorage\s*\.\s*prototype\b/)) });
  return found;
}
