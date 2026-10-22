// The Portal bridge — the ONLY module that holds the access token. Everything else calls
// request() / get() / post() / … and never sees the token.
//
// Contract (native-apps reference §3.5, §6.3):
//   app → Portal  { type: 'PIVOTLY_APP_READY' }
//   Portal → app  { type: 'PIVOTLY_APP_CONFIG', appSlug, authToken, offline }   (only in reply to READY)
//   app → Portal  { type: 'PIVOTLY_REFRESH_AUTH_TOKEN' }
//   Portal → app  { type: 'PIVOTLY_AUTH_TOKEN_UPDATED', token, offline }        (field is `token`)
// Either token may be undefined (signed out). A refresh may return the same token. `offline` is the
// Portal window's online flag and is independent of the token: it only drives an indicator.
//
// Rules this module enforces:
//   - messages are accepted only from window.parent with the Portal origin fixed at start-up
//     (the app document's own origin); the origin is never taken from a message;
//   - the listener is registered before READY is sent; a 15 s handshake timeout (the Portal may first renew
//     its session silently, up to 10 s through a hidden sign-in frame, §3.5, §6.3); a late answer is still
//     accepted, and reconnect() asks again (Retry when there is no token);
//   - the token lives in memory only; it is never stored, logged or put in a URL;
//   - concurrent 401s share one refresh (with a timeout); a request is retried once, a second 401 is final;
//   - 401 with meta.code USER_NOT_IN_IAM: no refresh, no retry;
//   - every request carries X-App-Slug (the baked slug) and, when baked and valid, X-Tenant-Id;
//   - errors keep the HTTP status and the body.
import { API_BASE, APP_SLUG, TENANT_ID, CONFIG_ERRORS } from './config';

const HANDSHAKE_TIMEOUT_MS = 15000;
const REFRESH_TIMEOUT_MS = 15000;

export class PivotlyError extends Error {
  constructor(message, { status = 0, body = null, code = null, kind = 'http' } = {}) {
    super(message);
    this.name = 'PivotlyError';
    this.status = status;
    this.body = body;
    this.code = code;
    this.kind = kind; // 'http' | 'config' | 'signed-out' | 'not-in-iam' | 'unauthorized' | 'preview'
  }
}

// Preview / dev: not served by the Portal (no injected runtime config), an explicit preview flag, or
// the Vite dev server. Capability helpers then answer with sample data from preview.js and never call
// the network.
export function isPreview() {
  if (typeof window === 'undefined') return true;
  if (import.meta.env.DEV) return true;
  if (window.__PIVOTLY_PREVIEW__ === true) return true;
  return !window.__PIVOTLY_RUNTIME_CONFIG__;
}

let s = null; // bridge state, created on first use (no work at module load)

function notify() {
  for (const fn of s.listeners) {
    try { fn(status()); } catch { /* a listener's error is its own */ }
  }
}

function onMessage(event) {
  if (event.source !== window.parent || event.origin !== s.portalOrigin) return;
  const d = event.data;
  if (!d || typeof d !== 'object') return;
  if (d.type === 'PIVOTLY_APP_CONFIG') {
    clearTimeout(s.handshakeTimer);
    s.token = typeof d.authToken === 'string' && d.authToken ? d.authToken : undefined;
    s.offline = d.offline === true;
    s.slugMismatch = d.appSlug && d.appSlug !== APP_SLUG ? String(d.appSlug) : null;
    s.settled = true;
    s.markReady();
    notify();
  } else if (d.type === 'PIVOTLY_AUTH_TOKEN_UPDATED') {
    s.token = typeof d.token === 'string' && d.token ? d.token : undefined;
    s.offline = d.offline === true;
    if (s.refresh) { const r = s.refresh; s.refresh = null; clearTimeout(r.timer); r.resolve(s.token); }
    notify();
  }
}

/** Start the bridge (idempotent). Called by PivotlyProvider at mount and by every request. */
export function startBridge() {
  if (s) return s;
  s = { token: undefined, offline: false, settled: false, slugMismatch: null, listeners: new Set(), refresh: null, handshakeTimer: 0, portalOrigin: '' };
  s.ready = new Promise((resolve) => { s.markReady = resolve; });
  if (isPreview()) { s.settled = true; s.markReady(); return s; }
  s.portalOrigin = window.location.origin;           // fixed once; a blob: document keeps the Portal origin
  window.addEventListener('message', onMessage);      // listener FIRST
  window.parent.postMessage({ type: 'PIVOTLY_APP_READY' }, s.portalOrigin); // then READY
  s.handshakeTimer = setTimeout(() => {
    if (!s.settled) { s.settled = true; s.markReady(); notify(); }
  }, HANDSHAKE_TIMEOUT_MS);
  return s;
}

/** 'connecting' | 'connected' | 'offline' | 'no-shell' | 'dev' */
export function status() {
  startBridge();
  if (isPreview()) return import.meta.env.DEV ? 'dev' : 'no-shell';
  if (!s.settled) return 'connecting';
  if (!s.token) return 'no-shell';
  return s.offline ? 'offline' : 'connected';
}

export function onStatusChange(fn) {
  startBridge();
  s.listeners.add(fn);
  return () => s.listeners.delete(fn);
}

/** Resolves once the handshake answered or timed out. */
export function ready() { return startBridge().ready; }

/** Ask the Portal again (Retry when there is no token): send READY once more and wait for a new answer, with a fresh
 *  timeout. The answer arrives as PIVOTLY_APP_CONFIG and changes the status like the first one. */
export function reconnect() {
  startBridge();
  if (isPreview()) {
    return;
  }
  clearTimeout(s.handshakeTimer);
  s.settled = false;
  notify();
  window.parent.postMessage({ type: 'PIVOTLY_APP_READY' }, s.portalOrigin);
  s.handshakeTimer = setTimeout(() => {
    if (!s.settled) {
      s.settled = true;
      notify();
    }
  }, HANDSHAKE_TIMEOUT_MS);
}

/**
 * The configuration problems that block every request (bad baked values, slug mismatch). None in preview
 * or dev mode: nothing is requested there (every helper answers from preview.js), so the dev server runs
 * without the baked values. `vite build` still refuses to build without valid ones.
 */
export function configProblems() {
  if (isPreview()) {
    return [];
  }
  startBridge();
  const list = [...CONFIG_ERRORS];
  if (s.slugMismatch) list.push(`the Portal opened app "${s.slugMismatch}" but this build is for "${APP_SLUG}"`);
  return list;
}

export const appSlug = () => APP_SLUG;

function refreshToken() {
  if (s.refresh) return s.refresh.promise;            // one shared refresh for concurrent 401s
  const r = {};
  r.promise = new Promise((resolve) => {
    r.resolve = resolve;
    r.timer = setTimeout(() => {
      if (s.refresh === r) { s.refresh = null; s.token = undefined; notify(); resolve(undefined); }
    }, REFRESH_TIMEOUT_MS);
  });
  s.refresh = r;
  window.parent.postMessage({ type: 'PIVOTLY_REFRESH_AUTH_TOKEN' }, s.portalOrigin);
  return r.promise;
}

async function readBody(res) {
  const text = await res.text();
  if (!text) return null;
  try { return JSON.parse(text); } catch { return { raw_text: text }; }
}

function codeOf(body) {
  if (!body || typeof body !== 'object') return null;
  return body.error_code || body.meta?.code || null;
}

function messageOf(body, res) {
  if (body && typeof body === 'object') {
    if (typeof body.message === 'string' && body.message) return body.message;
    if (typeof body.error === 'string' && body.error) return body.error;
  }
  return `HTTP ${res.status}`;
}

function errorOf(body, res) {
  return new PivotlyError(messageOf(body, res), { status: res.status, body, code: codeOf(body) });
}

/** The PivotlyError for a failed Response read with `raw: true` or fetchRaw: its status, parsed body and code. */
export async function responseError(res) {
  return errorOf(await readBody(res), res);
}

function buildUrl(path, query) {
  let url = API_BASE + path;
  if (query && typeof query === 'object') {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(query)) {
      if (v === undefined || v === null) continue;
      qs.append(k, typeof v === 'object' ? JSON.stringify(v) : String(v));
    }
    const q = qs.toString();
    if (q) url += (url.includes('?') ? '&' : '?') + q;
  }
  return url;
}

function buildInit(init, token) {
  const headers = new Headers(init.headers || {});
  headers.set('Authorization', 'Bearer ' + token);
  headers.set('X-App-Slug', APP_SLUG);
  if (TENANT_ID) headers.set('X-Tenant-Id', TENANT_ID);
  if (!headers.has('Accept')) headers.set('Accept', 'application/json');
  return { ...init, headers };                        // default credentials mode: no cookies cross-origin
}

/**
 * Authenticated fetch (the escape hatch). Adds the base, the bearer and the context headers, and
 * handles 401 as described above. Resolves to the raw Response; never parses the body.
 */
export async function fetchRaw(path, init, query) {
  if (isPreview()) throw new PivotlyError('Preview mode: no Pivotly connection', { kind: 'preview' });
  await ready();
  const problems = configProblems();
  if (problems.length) throw new PivotlyError('App configuration error: ' + problems.join('; '), { kind: 'config' });
  if (!s.token) throw new PivotlyError('Not signed in to Pivotly', { status: 401, kind: 'signed-out' });
  const url = buildUrl(path, query);
  let res = await fetch(url, buildInit(init ?? {}, s.token));
  if (res.status !== 401) return res;
  const first = await readBody(res.clone());
  if (codeOf(first) === 'USER_NOT_IN_IAM') {
    throw new PivotlyError(messageOf(first, res), { status: 401, body: first, code: 'USER_NOT_IN_IAM', kind: 'not-in-iam' });
  }
  const fresh = await refreshToken();
  if (!fresh) throw new PivotlyError('Not signed in to Pivotly', { status: 401, body: first, code: codeOf(first), kind: 'signed-out' });
  res = await fetch(url, buildInit(init ?? {}, fresh));     // retried exactly once
  if (res.status === 401) {
    const second = await readBody(res.clone());
    throw new PivotlyError(messageOf(second, res), { status: 401, body: second, code: codeOf(second), kind: 'unauthorized' });
  }
  return res;
}

/**
 * Request with any method. JSON bodies are serialized; FormData and strings are sent as they are.
 * Resolves to the parsed body (the standard envelope for most endpoints). Throws PivotlyError on a
 * non-2xx response or an envelope with error: true. `raw: true` resolves to the Response instead.
 */
export async function request(path, { method = 'GET', query, body, headers, raw = false, signal } = {}) {
  const init = { method, headers: { ...headers }, signal };
  if (body !== undefined && body !== null) {
    if (typeof body === 'string' || (typeof FormData !== 'undefined' && body instanceof FormData) || (typeof Blob !== 'undefined' && body instanceof Blob)) {
      init.body = body;                                 // FormData: the browser sets the multipart boundary
    } else {
      init.headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(body);
    }
  }
  const res = await fetchRaw(path, init, query);
  if (raw) return res;
  const parsed = await readBody(res);
  if (!res.ok || parsed?.error === true) {
    throw errorOf(parsed, res);
  }
  return parsed;
}

export const get = (path, query, opts) => request(path, { ...opts, method: 'GET', query });
export const post = (path, body, opts) => request(path, { ...opts, method: 'POST', body });
export const put = (path, body, opts) => request(path, { ...opts, method: 'PUT', body });
export const patch = (path, body, opts) => request(path, { ...opts, method: 'PATCH', body });
export const del = (path, opts) => request(path, { ...opts, method: 'DELETE' });

/** Encode one path segment. */
export const seg = (v) => encodeURIComponent(String(v));
