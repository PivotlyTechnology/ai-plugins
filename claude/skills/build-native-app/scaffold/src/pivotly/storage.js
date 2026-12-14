// Browser storage for the app. The frame shares the Portal's origin, so localStorage / sessionStorage
// are shared with the Portal itself (including its sign-in session). Every key this app writes is
// prefixed with pivotly.app.<app_slug>. ; apart from signOutOfPortal() below, the app never reads, writes or
// clears keys it did not create, and never calls clear(). Never store a token. IndexedDB is shared the same
// way: every database the app opens or deletes is named with appDbName(); no service worker, no Cache API, no
// listing of databases (F44).
import { APP_SLUG } from './config';
import { isPreview } from './bridge';

const PREFIX = `pivotly.app.${APP_SLUG}.`;

/** The name of one of this app's IndexedDB databases: pivotly.app.<app_slug>.<name> (F44). */
export function appDbName(name) {
  return PREFIX + name;
}

/**
 * The design gate's Sign out control (D-128; "signOut": true in shell.json): changes the Portal's `logout-trigger`
 * key (native-apps reference §3.7), which clears the Portal's sign-in in every tab of this browser. It does not
 * end the identity-provider session, so on a shared device the Portal's own Sign out is the one to use. It relies
 * on a Portal key, not a message the Portal offers apps (§6.2), so a Portal change can break it. The only key
 * outside the app's prefix this app writes (P12). Does nothing in preview.
 */
export function signOutOfPortal() {
  if (isPreview()) return;
  try { window.localStorage.setItem('logout-trigger', String(Date.now())); } catch { /* storage unavailable */ }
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
