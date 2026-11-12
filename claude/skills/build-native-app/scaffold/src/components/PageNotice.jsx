import React from 'react';
import { Alert, Button } from '@mantine/core';
import { buttonIcon } from './ButtonIcon';

// Notices a page shows in place of its content (D-58).
//  - NoAccess: App.jsx shows it for a page the user cannot see (navigate never swaps in another page).
//  - ChooseRecordFirst: a detail page shows it when it opens without the params it needs (after a reload,
//    params are gone: they live in memory only). onBack is the page's back(), or null when there is none.
export function NoAccess({ onBack }) {
  return (
    <Alert color="yellow" title="You don't have access to this page">
      Ask an administrator for access if you need it.
      {onBack && <Button mt="sm" size="xs" variant="light" leftSection={buttonIcon('back')} onClick={onBack}>Back</Button>}
    </Alert>
  );
}

export function ChooseRecordFirst({ onBack }) {
  return (
    <Alert color="gray" title="Choose a record first" data-pivotly-missing-params="">
      This page opens from a list. Go back and choose a record.
      {onBack && <Button mt="sm" size="xs" variant="light" leftSection={buttonIcon('back')} onClick={onBack}>Back</Button>}
    </Alert>
  );
}
