// The menu icons the default layout offers by name (src/pivotly/shell.json "icons": page_slug → name).
// Tabler icons (MIT). Only the icons listed here are in the build. A layout written for the app may import
// any other icon from @tabler/icons-react itself.
import React from 'react';
import {
  IconBell, IconBox, IconBriefcase, IconBuilding, IconCalendar, IconCash, IconChartBar, IconChartPie,
  IconChecklist, IconCircleCheck, IconClipboard, IconClock, IconDatabase, IconFileText, IconFlag, IconFolder,
  IconHeart, IconHelpCircle, IconHome, IconInbox, IconLayoutDashboard, IconLayoutKanban, IconList, IconMail,
  IconMapPin, IconMessage, IconNotes, IconPackage, IconPhone, IconReceipt, IconReport, IconSearch,
  IconSettings, IconShoppingCart, IconStar, IconStopwatch, IconTable, IconTag, IconTool, IconTruck, IconUser,
  IconUsers,
} from '@tabler/icons-react';

export const ICONS = {
  'bell': IconBell,
  'box': IconBox,
  'briefcase': IconBriefcase,
  'building': IconBuilding,
  'calendar': IconCalendar,
  'cash': IconCash,
  'chart-bar': IconChartBar,
  'chart-pie': IconChartPie,
  'checklist': IconChecklist,
  'circle-check': IconCircleCheck,
  'clipboard': IconClipboard,
  'clock': IconClock,
  'database': IconDatabase,
  'file-text': IconFileText,
  'flag': IconFlag,
  'folder': IconFolder,
  'heart': IconHeart,
  'help': IconHelpCircle,
  'home': IconHome,
  'inbox': IconInbox,
  'dashboard': IconLayoutDashboard,
  'kanban': IconLayoutKanban,
  'list': IconList,
  'mail': IconMail,
  'map-pin': IconMapPin,
  'message': IconMessage,
  'notes': IconNotes,
  'package': IconPackage,
  'phone': IconPhone,
  'receipt': IconReceipt,
  'report': IconReport,
  'search': IconSearch,
  'settings': IconSettings,
  'cart': IconShoppingCart,
  'star': IconStar,
  'stopwatch': IconStopwatch,
  'table': IconTable,
  'tag': IconTag,
  'tool': IconTool,
  'truck': IconTruck,
  'user': IconUser,
  'users': IconUsers,
};

/** The named menu icon, or null for a name that is not in ICONS. */
export function MenuIcon({ name, size = 16 }) {
  const Icon = name && Object.hasOwn(ICONS, name) ? ICONS[name] : null;
  return Icon ? <Icon size={size} stroke={1.75} aria-hidden="true" /> : null;
}
