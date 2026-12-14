import React, { useState } from 'react';
import { AppShell, Avatar, Badge, Burger, Button, Group, Image, NavLink, ScrollArea, Stack, Text, Title, useMantineTheme } from '@mantine/core';
import { useDisclosure, useMediaQuery } from '@mantine/hooks';
import settings from '../pivotly/shell.json';
import { ICONS, MenuIcon } from '../pivotly/icons';
import { useMe, meDisplayName } from '../pivotly/useMe';
import { signOutOfPortal } from '../pivotly/storage';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { buttonIcon } from '../components/ButtonIcon';

// Whether shell.json names an offered icon for the page.
const hasIcon = (pageSlug) => Boolean(
  settings.icons && Object.hasOwn(settings.icons, pageSlug) && Object.hasOwn(ICONS, settings.icons[pageSlug]),
);

// The default layout (describe mode uses it as shipped, set through src/pivotly/shell.json). A design
// handoff or a source replaces this file with its own layout, which keeps the contract App.jsx passes:
// the menu only from `pages`, a page change only through `navigate`, the Offline and Preview indicators,
// and `children` rendered once and never covered. `current` is the menu page to highlight (for a detail
// page, the menu page it was opened from). On a phone (the `sm` breakpoint and below) the menu
// opens from a menu button and closes when a page is chosen, so it never hides the page with no way out.
// The signed-in user's name shows at the foot of the menu unless shell.json sets "user": false.
// With "signOut": true (the design gate's Sign out control, D-128), a Sign out button shows there too.
// The signed-in user's initials and name (GET /v3/me, no claim needed); nothing while loading, for a
// service account or when /me fails.
const initials = (name) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');

function SignedInUser() {
  const { me } = useMe();
  if (!me) return null;
  const name = meDisplayName(me);
  return (
    <Group gap="sm" wrap="nowrap" px="xs" py="xs" miw={0}>
      <Avatar size="sm" radius="xl">{initials(name)}</Avatar>
      <Text size="sm" fw={500} truncate="end">{name}</Text>
    </Group>
  );
}

// The design gate's Sign out control (D-128, D-133): asks first, then clears the Portal's sign-in in every tab
// of this browser (signOutOfPortal(), which does nothing in preview). The dialog's overlay blocks every way to
// change page while it is open. The call carries its own settings.signOut === true guard, so verify passes this
// file while shell.json keeps Sign out off (D-141).
function SignOut() {
  const [asking, setAsking] = useState(false);
  return (
    <>
      <Button variant="subtle" color="gray" size="xs" justify="flex-start" fullWidth leftSection={buttonIcon('logout')} onClick={() => setAsking(true)}>Sign out</Button>
      <ConfirmDialog
        opened={asking}
        title="Sign out of Pivotly?"
        message="This signs you out of the Pivotly Portal in every tab of this browser. On a shared device, use the Portal's own Sign out instead."
        confirmLabel="Sign out"
        confirmIcon="logout"
        onConfirm={() => { setAsking(false); if (settings.signOut === true) signOutOfPortal(); }}
        onCancel={() => setAsking(false)}
      />
    </>
  );
}

export function Shell({ app, pages, current, navigate, connection, preview, children }) {
  const theme = useMantineTheme();
  const phone = useMediaQuery(`(max-width: ${theme.breakpoints.sm})`);
  const [opened, { toggle, close }] = useDisclosure(false);
  const sidebar = settings.layout === 'sidebar';
  const name = app?.identity?.name || 'Pivotly App';
  const showHeader = !sidebar || phone === true;

  const go = (pageSlug) => {
    navigate(pageSlug);
    close();
  };

  const brand = (
    <Group gap="sm" wrap="nowrap" miw={0}>
      {settings.logo && <Image src={settings.logo} alt="" h={28} w="auto" fit="contain" />}
      <Title order={4} lineClamp={1}>{name}</Title>
    </Group>
  );
  const indicators = (connection === 'offline' || preview) && (
    <Group gap="xs" wrap="nowrap">
      {connection === 'offline' && <Badge color="orange" variant="light">Offline</Badge>}
      {preview && <Badge color="gray" variant="light">Preview · sample data</Badge>}
    </Group>
  );

  return (
    <AppShell
      header={{ height: 56, collapsed: !showHeader }}
      navbar={{ width: 260, breakpoint: 'sm', collapsed: { mobile: !opened } }}
      padding="md"
    >
      <AppShell.Header>
        <Group h="100%" px="md" justify="space-between" wrap="nowrap">
          <Group gap="sm" wrap="nowrap" miw={0}>
            <Burger opened={opened} onClick={toggle} hiddenFrom="sm" size="sm" aria-label="Menu" />
            {brand}
          </Group>
          {indicators}
        </Group>
      </AppShell.Header>

      <AppShell.Navbar p="xs">
        {!showHeader && (
          <AppShell.Section p="xs" mb="xs">
            <Stack gap="xs">
              {brand}
              {indicators}
            </Stack>
          </AppShell.Section>
        )}
        <AppShell.Section grow component={ScrollArea}>
          {pages.map((p) => (
            <NavLink
              key={p.page_slug}
              component="button"
              label={p.label || p.page_slug}
              leftSection={hasIcon(p.page_slug) ? <MenuIcon name={settings.icons[p.page_slug]} /> : undefined}
              active={current === p.page_slug}
              aria-current={current === p.page_slug ? 'page' : undefined}
              onClick={() => go(p.page_slug)}
            />
          ))}
          {pages.length === 0 && <Text c="dimmed" size="sm" p="xs">No visible pages.</Text>}
        </AppShell.Section>
        {(settings.user !== false || settings.signOut === true) && (
          <AppShell.Section pt="xs" style={{ borderTop: '1px solid var(--app-shell-border-color)' }}>
            {settings.user !== false && <SignedInUser />}
            {settings.signOut === true && <SignOut />}
          </AppShell.Section>
        )}
      </AppShell.Navbar>

      <AppShell.Main>{children}</AppShell.Main>
    </AppShell>
  );
}
