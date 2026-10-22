import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { startBridge, ready, status as bridgeStatus, onStatusChange, configProblems, reconnect, isPreview } from './bridge';
import { resolveApp } from './api/resolve';

const PivotlyContext = createContext(null);

const INITIAL = {
  loading: true, error: null, notInIam: false, configErrors: [],
  app: null, claims: {}, dataAccess: [], actions: [],
};

const isSignedIn = (status) => status === 'connected' || status === 'offline';

// App shell context: the bridge status, configuration problems, and the resolved app (visible pages,
// claims, data access, actions). It reads NO domain, view or picklist data: pages load their own data
// on demand when they mount. The app is resolved again when the Portal answers late (after the handshake
// timeout) or after a Retry, so the app recovers without a reload.
export function PivotlyProvider({ children }) {
  const [connection, setConnection] = useState('connecting');
  const [state, setState] = useState(INITIAL);
  const alive = useRef(true);
  const settled = useRef(false);

  const load = useCallback(async () => {
    const problems = configProblems();
    if (problems.length) {
      if (alive.current) setState((s) => ({ ...s, loading: false, configErrors: problems }));
      return;
    }
    if (alive.current) setState((s) => ({ ...s, loading: true, error: null, notInIam: false }));
    try {
      const d = await resolveApp();
      if (!alive.current) return;
      setState({
        loading: false, error: null, notInIam: false, configErrors: [],
        app: d.app || null, claims: d.claims || {}, dataAccess: d.data_access || [], actions: d.actions || [],
      });
    } catch (error) {
      if (!alive.current) return;
      setState((s) => ({ ...s, loading: false, notInIam: error.kind === 'not-in-iam', error: error.message || String(error) }));
    }
  }, []);

  useEffect(() => {
    alive.current = true;
    startBridge();                                   // listener first, then READY (inside the bridge)
    let last = bridgeStatus();
    setConnection(last);
    const off = onStatusChange((next) => {
      setConnection(next);
      const became = isSignedIn(next) && !isSignedIn(last);
      last = next;
      if (!settled.current) return;                  // the first answer is handled below, after ready()
      if (became) {
        void load();                                 // a late answer, or the answer to a Retry
      } else if (next === 'no-shell') {
        setState((s) => ({ ...s, loading: false }));
      } else if (next === 'connecting') {
        setState((s) => ({ ...s, loading: true }));
      }
    });
    // Fire-and-forget: load() catches its own errors, and `alive` drops results after unmount.
    void (async () => {
      await ready();
      settled.current = true;
      if (isPreview() || isSignedIn(bridgeStatus())) {
        await load();
      } else if (alive.current) {
        setState((s) => ({ ...s, loading: false }));
      }
    })();
    return () => { alive.current = false; off(); };
  }, [load]);

  // Retry: ask the Portal again when there is no token; otherwise resolve the app again.
  const retry = useCallback(() => {
    if (isSignedIn(bridgeStatus())) {
      void load();
    } else {
      reconnect();
    }
  }, [load]);

  // A new context value only when the state or the connection changes, so consumers don't re-render on every render.
  const value = useMemo(() => ({ ...state, connection, retry }), [state, connection, retry]);
  return <PivotlyContext.Provider value={value}>{children}</PivotlyContext.Provider>;
}

export const usePivotly = () => useContext(PivotlyContext);
