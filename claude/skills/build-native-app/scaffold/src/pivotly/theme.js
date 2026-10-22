// Token → Mantine theme bridge (D-43). Honor a high-fidelity handoff THROUGH Mantine: map its design
// tokens onto a MantineProvider `theme` override via createTheme(), rather than hand-rolling inline-styled
// markup or a parallel UI kit. Composing Mantine primitives keeps accessibility (focus/ARIA/keyboard),
// light/dark theming (defaultColorScheme="auto" stays live), and the guarded typed inputs (D-31/D-27) that
// raw <div>/<span> + inline style lose. This is the prescribed way to match a handoff's look.
import { createTheme } from '@mantine/core';

// tokens (all optional):
//   primaryColor?: string                         // a key in `colors`, or a built-in Mantine color name
//   colors?: { [name]: string[10] }               // custom palettes — Mantine requires exactly 10 shades each
//   fontFamily?, fontFamilyMonospace?, headingsFontFamily?: string
//   defaultRadius?: 'xs'|'sm'|'md'|'lg'|'xl'|number
//   radius?, spacing?, fontSizes?, breakpoints?: object
//   white?, black?: string
// Returns a Mantine theme override for <MantineProvider theme={...}>. Unknown keys are ignored.
// NOTE: a single handoff hex must be expanded to a 10-shade palette before it goes in `colors` (Mantine's
// contract); generate the shades at build time — don't pass a 1-element array.
export function buildTheme(tokens = {}) {
  const t = {};
  if (tokens.primaryColor) t.primaryColor = tokens.primaryColor;
  if (tokens.colors && typeof tokens.colors === 'object') t.colors = tokens.colors;
  if (tokens.fontFamily) t.fontFamily = tokens.fontFamily;
  if (tokens.fontFamilyMonospace) t.fontFamilyMonospace = tokens.fontFamilyMonospace;
  if (tokens.headingsFontFamily) t.headings = { fontFamily: tokens.headingsFontFamily };
  if (tokens.defaultRadius != null) t.defaultRadius = tokens.defaultRadius;
  if (tokens.radius) t.radius = tokens.radius;
  if (tokens.spacing) t.spacing = tokens.spacing;
  if (tokens.fontSizes) t.fontSizes = tokens.fontSizes;
  if (tokens.breakpoints) t.breakpoints = tokens.breakpoints;
  if (tokens.white) t.white = tokens.white;
  if (tokens.black) t.black = tokens.black;
  return createTheme(t);
}

// The generator fills these tokens from the handoff (colors/fonts/radius/spacing). The identity default is
// Mantine's stock look, so an app with no custom tokens still themes and dark-mode-switches correctly.
export const appTheme = buildTheme({});
