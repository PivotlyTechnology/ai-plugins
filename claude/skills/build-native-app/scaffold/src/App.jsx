import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Loader, Center, Text, Alert, Button, Stack } from '@mantine/core';
import { usePivotly } from './pivotly/PivotlyProvider';
import { GenericPage } from './pages/GenericPage';
import { PAGES } from './pages';
import { isPreview } from './pivotly/bridge';
import { PREVIEW } from './pivotly/preview';
import { NoAccess } from './components/PageNotice';
import { buttonIcon } from './components/ButtonIcon';
import surfaceDecl from './pivotly/surface.json';
import { Shell } from './shell/Shell';

// The runtime part of the app, as shipped in every build mode: the connection and resolve states, the
// visible pages, in-memory navigation and the current page. Everything drawn around the page (header,
// menu, branding) is the layout in src/shell/Shell.jsx, which App renders with this contract:
//   app         the resolved app (app.identity.name is the app's name)
//   pages       the menu: the visible pages with show_in_menu not false, by display_order
//   current     the menu page to highlight: the page shown, or for a detail page the menu page it was
//               opened from
//   navigate    navigate(page_slug) shows that page (the only way to change page)
//   connection  the bridge status ('offline' → show an Offline indicator)
//   preview     true in preview mode (show a "Preview · sample data" indicator)
//   children    the page itself, inside <div data-pivotly-page>; render it once, uncovered
// Every page gets { pageSlug, params, navigate, back }: navigate(page_slug, params) opens a page with plain
// values (a record id, a mode such as 'new'); a page with show_in_menu false is a detail page, opened only
// this way; back() returns to the page before it with its params. Params live in memory only.
export default function App() {
  const { loading, error, app, connection, notInIam, configErrors, retry } = usePivotly();

  const visiblePages = useMemo(
    () => (app?.pages || [])
      .filter((p) => p.visible)
      .sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0)),
    [app],
  );
  const menuPages = useMemo(() => visiblePages.filter((p) => p.show_in_menu !== false), [visiblePages]);

  // Trace-back guard: the DECLARED surface (surface.json — what scripts/check_surface.py diffs against
  // the manifests) must match the pages the app actually resolves. Rendered pages come from the resolved
  // manifest (it carries labels/order/visibility); this only flags divergence so the declaration can't
  // silently drift from what runs. Preview-only — never affects the embedded production app.
  const surfaceDrift = useMemo(() => {
    const decl = new Set((surfaceDecl?.pages || []).map((p) => p.page_slug));
    const live = new Set((app?.pages || []).map((p) => p.page_slug));
    if (decl.size === 0) return null; // base scaffold / non-generated: nothing declared yet
    const missing = [...decl].filter((s) => !live.has(s));   // declared but not in the app
    const extra = [...live].filter((s) => !decl.has(s));     // in the app but not declared
    return (missing.length || extra.length) ? { missing, extra } : null;
  }, [app]);

  // In-memory navigation only: the app runs from a blob: URL, so path-based history routing does not
  // work (native-apps reference §2.3). Each entry is { page, params }: opening a menu page starts a new
  // history, opening any other page (a detail page) is pushed onto it, and back() pops it.
  const [history, setHistory] = useState([]);
  const menuSlugs = useMemo(() => new Set(menuPages.map((p) => p.page_slug)), [menuPages]);
  const navigate = useCallback((pageSlug, params) => {
    const entry = { page: pageSlug, params: params && typeof params === 'object' ? params : {} };
    setHistory((h) => (menuSlugs.has(pageSlug) ? [entry] : [...h, entry].slice(-50)));
  }, [menuSlugs]);
  const back = useCallback(() => setHistory((h) => h.slice(0, -1)), []);
  const top = history.at(-1) || null;
  const fallback = menuPages[0]?.page_slug || visiblePages[0]?.page_slug || null;
  const current = top ? top.page : fallback;
  const params = top ? top.params : {};
  // A page the user cannot see (not visible to them, or not in the app) is never swapped for another one.
  const blocked = Boolean(current) && !visiblePages.some((p) => p.page_slug === current);
  // The menu page to highlight: the page shown, else the nearest menu page it was opened from.
  const menuCurrent = history.findLast((e) => menuSlugs.has(e.page))?.page || fallback;
  // A page registered in src/pages/index.js renders with its own component; any other with GenericPage.
  const CurrentPage = (current && PAGES[current]) || GenericPage;
  const pageKey = `${current}:${JSON.stringify(params)}`;

  // Preview only: lets verify's render walk open each detail page with its sample params (preview.js params).
  useEffect(() => {
    if (!isPreview()) return undefined;
    window.__pivotlyPreview = { navigate, detailPages: (PREVIEW.app?.pages || []).filter((p) => p.show_in_menu === false).map((p) => ({ page: p.page_slug, params: PREVIEW.params?.[p.page_slug] || {} })) };
    return () => { delete window.__pivotlyPreview; };
  }, [navigate]);

  if (loading) {
    return (
      <Center h="100vh">
        <Stack align="center" gap="xs">
          <Loader />
          {connection === 'connecting' && <Text c="dimmed" size="sm">Connecting to Pivotly…</Text>}
        </Stack>
      </Center>
    );
  }
  if (configErrors?.length) return <Center h="100vh" p="md"><Alert color="red" title="App configuration error" maw={560}>{configErrors.join('; ')}. Rebuild the app with the correct values.</Alert></Center>;
  if (notInIam) return <Center h="100vh" p="md"><Alert color="yellow" title="Access not set up" maw={520}>You are signed in, but your account has not been set up in Pivotly yet. Ask an administrator for access.</Alert></Center>;
  if (!isPreview() && connection === 'no-shell') return <Center h="100vh" p="md"><Alert color="yellow" title="Not signed in" maw={520}>Sign in to Pivotly again, then reopen this app.<Button mt="sm" size="xs" variant="light" leftSection={buttonIcon('retry')} onClick={retry}>Retry</Button></Alert></Center>;
  if (error) return <Center h="100vh" p="md"><Alert color="red" title="Failed to load app" maw={520}>{error}<Button mt="sm" size="xs" variant="light" leftSection={buttonIcon('retry')} onClick={retry}>Retry</Button></Alert></Center>;

  return (
    <Shell app={app} pages={menuPages} current={menuCurrent} navigate={navigate} connection={connection} preview={isPreview()}>
      <div data-pivotly-page="">
        {isPreview() && surfaceDrift && (
          <Alert color="orange" title="surface.json drift (preview only)" mb="md">
            The declared surface does not match the app's pages — run scripts/check_surface.py.
            {surfaceDrift.missing.length ? ` Declared but absent: ${surfaceDrift.missing.join(', ')}.` : ''}
            {surfaceDrift.extra.length ? ` In app but undeclared: ${surfaceDrift.extra.join(', ')}.` : ''}
          </Alert>
        )}
        {blocked && <NoAccess onBack={history.length > 0 ? back : null} />}
        {!blocked && current && <CurrentPage key={pageKey} pageSlug={current} params={params} navigate={navigate} back={back} />}
        {!current && <Text c="dimmed">No pages available.</Text>}
      </div>
    </Shell>
  );
}
