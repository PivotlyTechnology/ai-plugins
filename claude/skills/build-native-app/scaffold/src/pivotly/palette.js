// Pivotly's brand palette and readable palette text (F35, D-102). Shipped as is in every build mode, so main.jsx
// can always import appCssVariables, whatever src/pivotly/theme.js an app keeps: an app built before D-102 keeps a
// theme.js with no lightText token, and appCssVariables then changes nothing. Generate mode themes the app with
// PIVOTLY_TOKENS through src/pivotly/theme.js (`export const appTheme = buildTheme(PIVOTLY_TOKENS)`).

const shadeOrColor = (name, value) => (typeof value === 'number' ? `var(--mantine-color-${name}-${value})` : value);

/**
 * MantineProvider's cssVariablesResolver (main.jsx). In the light scheme Mantine draws a palette's text, outline
 * and light-variant text from its main shade; theme.other.lightText (the lightText token of src/pivotly/theme.js)
 * points them at a darker shade or colour. The primary palette's text also sets the link colour, and red's the
 * error colour (form error messages). With no lightText it changes nothing, and the dark scheme always keeps
 * Mantine's own.
 */
export function appCssVariables(theme) {
  const light = {};
  for (const [name, value] of Object.entries(theme.other?.lightText ?? {})) {
    if (value?.text != null) {
      const text = shadeOrColor(name, value.text);
      light[`--mantine-color-${name}-text`] = text;
      light[`--mantine-color-${name}-outline`] = text;
      if (name === theme.primaryColor) light['--mantine-color-anchor'] = text;
      if (name === 'red') light['--mantine-color-error'] = text;
    }
    if (value?.light != null) light[`--mantine-color-${name}-light-color`] = shadeOrColor(name, value.light);
  }
  return { variables: {}, light, dark: {} };
}

// Pivotly's brand palette, from the Pivotly logo: generate mode's default look. Colours or a colour scheme the
// user gives replace it. Shade 6 of each palette is the logo's colour as is; shades 0-5 are mixed with white, 7-9
// with black. pivotly is the primary (the logo blue); green, pink and yellow are accents (badges, charts,
// highlights: green for success, yellow for a warning); errors and destructive actions keep Mantine's red. Body
// text is the wordmark's grey. White text on #00ADE1 is 2.6:1, so autoContrast puts #333333 on it (4.85:1, WCAG AA).
export const PIVOTLY_TOKENS = {
  primaryColor: 'pivotly',
  primaryShade: { light: 6, dark: 6 },
  black: '#333333',
  autoContrast: true,
  colors: {
    pivotly: ['#EBF8FD', '#CCEFF9', '#A6E2F5', '#7AD4EF', '#52C7EB', '#26B9E6', '#00ADE1', '#0093BF', '#00799E', '#005F7C'],
    pivotlyGreen: ['#EBFCF5', '#CCF8E6', '#A6F3D3', '#7AEDBE', '#52E7AA', '#26E195', '#00DC82', '#00BB6F', '#009A5B', '#007948'],
    pivotlyPink: ['#FFF3F6', '#FFE0E9', '#FFC9D9', '#FFAEC7', '#FF96B6', '#FF7BA3', '#FF6493', '#D9557D', '#B34667', '#8C3751'],
    pivotlyYellow: ['#FFFCEB', '#FFF7CC', '#FFF2A6', '#FFEB7A', '#FFE552', '#FFDF26', '#FFD900', '#D9B800', '#B39800', '#8C7700'],
  },
  // Light scheme: text, outlines, links and light-variant text darker than the logo colours, so each reads at
  // 4.5:1 or more on white and on the light tint (WCAG AA): blue 8 (4.97:1 on white) and 9 for light buttons
  // (6.51:1 on their tint at rest, 6.37:1 on hover, 7.17:1 on white), green 9 (5.49:1 on white), pink 8 (5.26:1
  // on white); yellow's darkest shade does not reach it, so it takes #806D00 (5.12:1 on white); Mantine's red 9
  // (5.46:1 on white, 4.73:1 on its hover tint) for destructive light buttons and error messages. Filled controls
  // keep their colours.
  lightText: {
    pivotly: { text: 8, light: 9 },
    pivotlyGreen: { text: 9, light: 9 },
    pivotlyPink: { text: 8, light: 8 },
    pivotlyYellow: { text: '#806D00', light: '#806D00' },
    red: { text: 9, light: 9 },
  },
};
