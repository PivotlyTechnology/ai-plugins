import React from 'react';
import {
  IconArrowLeft, IconBan, IconCheck, IconChevronLeft, IconChevronRight, IconDeviceFloppy, IconDownload, IconEye,
  IconFilterOff, IconLogout, IconPencil, IconPlayerPlay, IconPlus, IconPrinter, IconRefresh, IconSearch, IconSend, IconTrash,
  IconUpload, IconX,
} from '@tabler/icons-react';
import design from '../pivotly/design.json';

// Icons on buttons (F35, D-102). Generate mode sets src/pivotly/design.json "buttonIcons": true, so every
// labelled button, the stock components' included, gets a leading icon for what it does. In the other build
// modes it is false or absent: buttonIcon() then returns undefined and each button stays as the design draws it.
// Tabler icons (MIT); only the icons imported here are in the build.
export const BUTTON_ICONS = {
  new: IconPlus,
  add: IconPlus,
  create: IconPlus,
  save: IconDeviceFloppy,
  edit: IconPencil,
  update: IconPencil,
  delete: IconTrash,
  cancel: IconX,
  close: IconX,
  search: IconSearch,
  clear: IconFilterOff,
  refresh: IconRefresh,
  retry: IconRefresh,
  download: IconDownload,
  upload: IconUpload,
  back: IconArrowLeft,
  previous: IconChevronLeft,
  next: IconChevronRight,
  view: IconEye,
  preview: IconEye,
  approve: IconCheck,
  confirm: IconCheck,
  reject: IconBan,
  send: IconSend,
  run: IconPlayerPlay,
  print: IconPrinter,
  logout: IconLogout,
};

/** Whether buttons carry icons in this app (design.json buttonIcons, set in generate mode). */
export const buttonIconsOn = design.buttonIcons === true;

// Words that name an action only on their own: at the start of a longer name ('close_order', 'back_order',
// 'next_stage', 'clear_hold') they say nothing reliable about it, so such a name gets no icon (F35: the closest
// icon by meaning, or none).
const ONLY_ALONE = new Set(['close', 'back', 'next', 'previous', 'clear']);

// A key of BUTTON_ICONS, else the name's first word when it is one that keeps its meaning ('approve_order' and
// 'approveOrder' -> approve; 'close_order' and 'undo_delete' -> none). Words split at spaces, '_', '-', '.' and
// camelCase.
function iconFor(name) {
  const key = name.toLowerCase();
  if (Object.hasOwn(BUTTON_ICONS, key)) {
    return BUTTON_ICONS[key];
  }
  const first = name.replaceAll(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase().split(/[\s_.-]+/)[0];
  return Object.hasOwn(BUTTON_ICONS, first) && !ONLY_ALONE.has(first) ? BUTTON_ICONS[first] : null;
}

/**
 * The leftSection for a button that does `action` (a key of BUTTON_ICONS, any case, or a name that starts with one
 * that keeps its meaning, such as an action_key 'approve_order'), or undefined when icons are off or the action
 * has none.
 * Use: <Button leftSection={buttonIcon('save')}>Save</Button>.
 */
export function buttonIcon(action) {
  const name = action == null ? '' : String(action);
  const Icon = buttonIconsOn && name ? iconFor(name) : null;
  return Icon ? <Icon size={16} stroke={1.75} aria-hidden="true" /> : undefined;
}
