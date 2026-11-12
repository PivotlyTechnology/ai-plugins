// Token → Mantine theme bridge (K-09). Honor a high-fidelity handoff THROUGH Mantine: map its design
// tokens onto a MantineProvider `theme` override via createTheme(), rather than hand-rolling inline-styled
// markup or a parallel UI kit. Composing Mantine primitives keeps accessibility (focus/ARIA/keyboard),
// light/dark theming (the colour scheme src/pivotly/design.json sets, main.jsx), and the guarded typed inputs (D-74) that
// raw <div>/<span> + inline style lose. This is the prescribed way to match a handoff's look.
import { createTheme } from '@mantine/core';

// tokens (all optional):
//   primaryColor?: string                         // a key in `colors`, or a built-in Mantine color name
//   colors?: { [name]: string[10] }               // custom palettes — Mantine requires exactly 10 shades each
//   fontFamily?, fontFamilyMonospace?, headingsFontFamily?: string
//   defaultRadius?: 'xs'|'sm'|'md'|'lg'|'xl'|number
//   radius?, spacing?, fontSizes?, breakpoints?: object
//   white?, black?: string
//   primaryShade?: number | { light: number, dark: number }
//   autoContrast?: boolean, luminanceThreshold?: number  // dark or light text on filled colours by luminance
//   components?: object                           // per-component styling, Mantine's theme.components:
//                                                 // { NavLink: { styles, classNames, defaultProps, vars }, … }
//                                                 // e.g. the menu's active link, AppShell's navbar / main
//                                                 // background. Use theme CSS variables (var(--mantine-color-…))
//                                                 // so light and dark stay correct.
//   other?: object                                // design values with no Mantine slot, read by pages
//   lightText?: { [colorName]: { text?, light? } } // light scheme only: the shade (0-9) or CSS colour that a
//                                                 // palette's text, outline and links (text) and its light-variant
//                                                 // text (light) use when its main shade is too light to read on
//                                                 // white; set through appCssVariables (kept in theme.other)
// Returns a Mantine theme override for <MantineProvider theme={...}>. Unknown keys are ignored.
// NOTE: a single handoff hex must be expanded to a 10-shade palette before it goes in `colors` (Mantine's
// contract); generate the shades at build time — don't pass a 1-element array.

// Values passed on as given when set, and objects passed on when they are objects.
const VALUE_KEYS = [
  'primaryColor', 'fontFamily', 'fontFamilyMonospace', 'defaultRadius', 'radius', 'spacing', 'fontSizes',
  'breakpoints', 'white', 'black', 'primaryShade', 'autoContrast', 'luminanceThreshold',
];
const OBJECT_KEYS = ['colors', 'components', 'other'];

export function buildTheme(tokens = {}) {
  const t = {};
  for (const key of VALUE_KEYS) {
    if (tokens[key] != null && tokens[key] !== '') t[key] = tokens[key];
  }
  for (const key of OBJECT_KEYS) {
    if (tokens[key] && typeof tokens[key] === 'object') t[key] = tokens[key];
  }
  if (tokens.headingsFontFamily) t.headings = { fontFamily: tokens.headingsFontFamily };
  if (tokens.lightText && typeof tokens.lightText === 'object') t.other = { ...t.other, lightText: tokens.lightText };
  return createTheme(t);
}

// Generate mode themes the app with Pivotly's palette (F35, D-102), from src/pivotly/palette.js (shipped as is):
//   import { PIVOTLY_TOKENS } from './palette';
//   export const appTheme = buildTheme(PIVOTLY_TOKENS);
// Colours or a colour scheme the user gives replace PIVOTLY_TOKENS. The lightText token (above) reaches
// palette.js's appCssVariables through theme.other.

// The generator fills these tokens from the handoff (colors/fonts/radius/spacing, and components for the
// look of Mantine components the tokens cannot reach); generate mode uses PIVOTLY_TOKENS. The identity default
// is Mantine's stock look, so an app with no custom tokens still themes and dark-mode-switches correctly.
export const appTheme = buildTheme({});
