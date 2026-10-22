// Opt-in current-user hook (D-28). Use ONLY when the app is designed to show/use the signed-in
// user (a header name, "signed in as…", created-by default). Not wired anywhere by default.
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
