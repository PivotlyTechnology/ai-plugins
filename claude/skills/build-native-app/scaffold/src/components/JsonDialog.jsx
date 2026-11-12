import React, { useState, useEffect, useMemo } from 'react';
import { Modal, Button, Group, Text } from '@mantine/core';
import CodeMirror from '@uiw/react-codemirror';
import { json } from '@codemirror/lang-json';
import { buttonIcon } from './ButtonIcon';

// Shared jsonb viewer/editor dialog. mode: 'view' (read-only) | 'edit' (editable + validate-on-save).
// onSave(parsed) receives the parsed JSON value (or null for empty). Invalid JSON blocks save with an error.
// While editing, an outside click does not close it (it holds input); the viewer closes on one.
export function JsonDialog({ opened, onClose, value, mode = 'view', title = 'JSON', onSave }) {
  const initial = useMemo(() => {
    try { return typeof value === 'string' ? value : JSON.stringify(value ?? {}, null, 2); }
    catch { return String(value ?? ''); }
  }, [value]);
  const [text, setText] = useState(initial);
  const [error, setError] = useState(null);
  useEffect(() => { setText(initial); setError(null); }, [initial, opened]);

  const readOnly = mode !== 'edit';
  const save = () => {
    try {
      const parsed = text.trim() === '' ? null : JSON.parse(text);
      setError(null);
      onSave?.(parsed);
      onClose?.();
    } catch (error_) {
      setError('Invalid JSON: ' + error_.message);
    }
  };
  return (
    <Modal opened={opened} onClose={onClose} title={title} size="lg" closeOnClickOutside={readOnly}>
      <CodeMirror value={text} height="360px" editable={!readOnly} readOnly={readOnly} extensions={[json()]} onChange={(v) => setText(v)} />
      {error && <Text c="red" size="sm" mt="xs">{error}</Text>}
      <Group justify="flex-end" mt="md">
        <Button variant="default" leftSection={buttonIcon(readOnly ? 'close' : 'cancel')} onClick={onClose}>{readOnly ? 'Close' : 'Cancel'}</Button>
        {!readOnly && <Button leftSection={buttonIcon('save')} onClick={save}>Save</Button>}
      </Group>
    </Modal>
  );
}

// Truncated one-liner + a trigger button that opens the dialog. `editable` picks Edit(→edit) vs View(→view).
export function JsonPreview({ value, label = 'value', editable = false, onChange }) {
  const [open, setOpen] = useState(false);
  const summary = useMemo(() => {
    if (value === null || value === undefined || value === '') return '—';
    try { const s = JSON.stringify(value); return s.length > 60 ? s.slice(0, 57) + '…' : s; } catch { return String(value); }
  }, [value]);
  return (
    <Group gap="xs" wrap="nowrap">
      <Text size="sm" style={{ fontFamily: 'monospace', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 240 }}>{summary}</Text>
      <Button size="compact-xs" variant="light" leftSection={buttonIcon(editable ? 'edit' : 'view')} onClick={() => setOpen(true)}>{editable ? 'Edit' : 'View'}</Button>
      <JsonDialog opened={open} onClose={() => setOpen(false)} value={value} mode={editable ? 'edit' : 'view'} title={label} onSave={onChange} />
    </Group>
  );
}
