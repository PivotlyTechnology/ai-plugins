import React from 'react';
import { Button, Tooltip } from '@mantine/core';
import { NO_PERMISSION } from '../pivotly/access';

const ignoreClick = (event) => event.preventDefault();

// A button the user may lack permission for (D-100). allowed={false} renders it as Mantine documents a disabled
// button with a tooltip: data-disabled and aria-disabled instead of disabled, so it still receives hover and
// focus and shows the one permission message, keeps its own accessible name, and does nothing when clicked.
// disabled={true} disables it for any other reason (nothing selected, a save running) without the message.
export function GatedButton({ allowed = true, disabled = false, children, ...props }) {
  if (allowed) {
    return <Button {...props} disabled={disabled}>{children}</Button>;
  }
  return (
    <Tooltip label={NO_PERMISSION} withArrow events={{ hover: true, focus: true, touch: true }}>
      <Button {...props} data-disabled aria-disabled="true" data-pivotly-no-permission="" onClick={ignoreClick}>{children}</Button>
    </Tooltip>
  );
}
