// Current-user hook (D-12, P8). The default layout (src/shell/Shell.jsx) shows the signed-in user's name;
// elsewhere use it only when the app is designed to show or use that user (a "signed in as…", a
// created-by default).
// Identity comes from getMe() (GET /v3/me) — never from the access token.
import { useState, useEffect } from 'react';
import { getMe } from './api/me';

// Display name with sane fallbacks; safe on null (service accounts) and not-in-IAM.
export const meDisplayName = (me) => (me && (me.displayName || me.username || me.email)) || 'User';

// Returns { loading, me, notInIam, error }. `me` is null while loading, on error, or when notInIam.
export function useMe() {
  const [state, setState] = useState({ loading: true, me: null, notInIam: false, error: null });
  useEffect(() => {
    let alive = true;
    getMe()
      .then((me) => { if (alive) setState({ loading: false, me: me.notInIam ? null : me, notInIam: !!me.notInIam, error: null }); })
      .catch((error) => { if (alive) setState({ loading: false, me: null, notInIam: false, error }); });
    return () => { alive = false; };
  }, []);
  return state;
}
