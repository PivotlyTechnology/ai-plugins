import React from 'react';
import { Modal, Text, Group, Button } from '@mantine/core';
import { buttonIcon } from './ButtonIcon';

// In-app confirmation. The frame has no allow-modals: window.alert / confirm / prompt / print return at
// once without showing anything (native-apps reference §6.3), so every action that writes, deletes,
// uploads or runs something asks here first. confirmIcon: the confirm button's icon (a ButtonIcon action such as
// 'delete'), shown when the app's buttons carry icons (generate mode, D-102).
export function ConfirmDialog({ opened, title = 'Are you sure?', message, confirmLabel = 'Confirm', confirmIcon = 'confirm', color = 'red', busy = false, onConfirm, onCancel }) {
  return (
    <Modal opened={opened} onClose={onCancel} title={title} closeOnClickOutside={false} centered>
      {message && <Text size="sm">{message}</Text>}
      <Group justify="flex-end" mt="md">
        <Button variant="default" leftSection={buttonIcon('cancel')} onClick={onCancel} disabled={busy}>Cancel</Button>
        <Button color={color} leftSection={buttonIcon(confirmIcon)} onClick={onConfirm} loading={busy}>{confirmLabel}</Button>
      </Group>
    </Modal>
  );
}
