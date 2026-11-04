// Browser storage for the app. The frame shares the Portal's origin, so localStorage / sessionStorage
// are shared with the Portal itself (including its sign-in session). Every key this app writes is
// prefixed with pivotly.app.<app_slug>. ; the app never reads, writes or clears keys it did not create,
// and never calls clear(). Never store a token. IndexedDB is shared the same way: every database the app
// opens or deletes is named with appDbName(); no service worker, no Cache API, no listing of databases (F44).
import { APP_SLUG } from './config';

const PREFIX = `pivotly.app.${APP_SLUG}.`;

/** The name of one of this app's IndexedDB databases: pivotly.app.<app_slug>.<name> (F44). */
export function appDbName(name) {
  return PREFIX + name;
}

function store(kind) {
  try { return kind === 'session' ? window.sessionStorage : window.localStorage; } catch { return null; }
}

export function appStorage(kind = 'local') {
  const s = () => store(kind);
  return {
    get(key) { try { const v = s()?.getItem(PREFIX + key); return v == null ? null : JSON.parse(v); } catch { return null; } },
    set(key, value) { try { s()?.setItem(PREFIX + key, JSON.stringify(value)); } catch { /* storage unavailable */ } },
    remove(key) { try { s()?.removeItem(PREFIX + key); } catch { /* storage unavailable */ } },
    /** Remove only this app's keys. */
    removeAll() {
      try {
        const st = s(); if (!st) return;
        const mine = [];
        for (let i = 0; i < st.length; i += 1) {
          const k = st.key(i);
          if (k?.startsWith(PREFIX)) mine.push(k);
        }
        mine.forEach((k) => st.removeItem(k));
      } catch { /* storage unavailable */ }
    },
  };
}
