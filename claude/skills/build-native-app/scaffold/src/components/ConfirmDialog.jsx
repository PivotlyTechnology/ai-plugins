import React from 'react';
import { Modal, Text, Group, Button } from '@mantine/core';

// In-app confirmation. The frame has no allow-modals: window.alert / confirm / prompt / print return at
// once without showing anything (native-apps reference §6.4), so every action that writes, deletes,
// uploads or runs something asks here first.
export function ConfirmDialog({ opened, title = 'Are you sure?', message, confirmLabel = 'Confirm', color = 'red', busy = false, onConfirm, onCancel }) {
  return (
    <Modal opened={opened} onClose={onCancel} title={title} closeOnClickOutside={false} centered>
      {message && <Text size="sm">{message}</Text>}
      <Group justify="flex-end" mt="md">
        <Button variant="default" onClick={onCancel} disabled={busy}>Cancel</Button>
        <Button color={color} onClick={onConfirm} loading={busy}>{confirmLabel}</Button>
      </Group>
    </Modal>
  );
}
