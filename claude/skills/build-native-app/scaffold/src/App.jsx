import React, { useMemo, useState } from 'react';
import { AppShell, NavLink, Loader, Center, Text, Alert, ScrollArea, Group, Title, Badge, Button, Stack } from '@mantine/core';
import { usePivotly } from './pivotly/PivotlyProvider';
import { GenericPage } from './pages/GenericPage';
import { PAGES } from './pages';
import { isPreview } from './pivotly/bridge';
import surfaceDecl from './pivotly/surface.json';

export default function App() {
  const { loading, error, app, connection, notInIam, configErrors, retry } = usePivotly();

  const visiblePages = useMemo(
    () => (app?.pages || [])
      .filter((p) => p.visible)
      .sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0)),
    [app],
  );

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
  // work (native-apps reference §2.3). Use state or #hash routes, never pushState('/path').
  const [active, setActive] = useState(null);
  const current = active || visiblePages[0]?.page_slug || null;
  // A page registered in src/pages/index.js renders with its own component; any other with GenericPage.
  const CurrentPage = (current && PAGES[current]) || GenericPage;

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
  if (!isPreview() && connection === 'no-shell') return <Center h="100vh" p="md"><Alert color="yellow" title="Not signed in" maw={520}>Sign in to Pivotly again, then reopen this app.<Button mt="sm" size="xs" variant="light" onClick={retry}>Retry</Button></Alert></Center>;
  if (error) return <Center h="100vh" p="md"><Alert color="red" title="Failed to load app" maw={520}>{error}<Button mt="sm" size="xs" variant="light" onClick={retry}>Retry</Button></Alert></Center>;

  return (
    <AppShell header={{ height: 56 }} navbar={{ width: 260, breakpoint: 'sm' }} padding="md">
      <AppShell.Header>
        <Group h="100%" px="md" justify="space-between">
          <Title order={4}>{app?.identity?.name || 'Pivotly App'}</Title>
          {connection === 'offline' && <Badge color="orange" variant="light">Offline</Badge>}
          {isPreview() && <Badge color="gray" variant="light">Preview · sample data</Badge>}
        </Group>
      </AppShell.Header>

      <AppShell.Navbar p="xs">
        <ScrollArea>
          {visiblePages.filter((p) => p.show_in_menu !== false).map((p) => (
            <NavLink
              key={p.page_slug}
              label={p.label || p.page_slug}
              active={current === p.page_slug}
              onClick={() => setActive(p.page_slug)}
            />
          ))}
          {visiblePages.length === 0 && <Text c="dimmed" size="sm" p="xs">No visible pages.</Text>}
        </ScrollArea>
      </AppShell.Navbar>

      <AppShell.Main>
        {isPreview() && surfaceDrift && (
          <Alert color="orange" title="surface.json drift (preview only)" mb="md">
            The declared surface does not match the app's pages — run scripts/check_surface.py.
            {surfaceDrift.missing.length ? ` Declared but absent: ${surfaceDrift.missing.join(', ')}.` : ''}
            {surfaceDrift.extra.length ? ` In app but undeclared: ${surfaceDrift.extra.join(', ')}.` : ''}
          </Alert>
        )}
        {current ? <CurrentPage key={current} pageSlug={current} /> : <Text c="dimmed">No pages available.</Text>}
      </AppShell.Main>
    </AppShell>
  );
}
