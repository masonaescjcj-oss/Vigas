import { colors as tokens } from '@vigas/tokens';

/**
 * App palettes. Dark is the Graphite tokens from `@vigas/tokens`; light mirrors the website's
 * `html[data-theme='light']` variables in `apps/web/src/app/globals.css`.
 */
const dark = {
  ...tokens,
  /** Article body copy. */
  body: '#E6E0D6',
  bodySoft: '#D9D3C7',
  /** Typographic cover background (under the dot grid). */
  cover: '#151411',
  /** Groove between flutes on neutral pillars. */
  grooveDark: '#1D1D20',
  /** Bottom navigation surface. */
  nav: '#0A0A0B',
  scrim: 'rgba(10,10,11,0.92)',
  /** Modal / drawer backdrop. */
  backdrop: 'rgba(5,5,4,0.66)',
  /** Floating bars over content (article toolbar). */
  float: 'rgba(27,27,30,0.97)',
  lineSoft: 'rgba(255,255,255,0.055)',
  ripple: 'rgba(255,255,255,0.12)',
  hover: 'rgba(255,255,255,0.05)',
  dot: 'rgba(255,255,255,0.1)',
  sandFill: '#E3B65C',
  sandSoft: 'rgba(227,182,92,0.12)',
  sandEdge: 'rgba(227,182,92,0.3)',
  orangeEdgeSoft: 'rgba(255,90,31,0.32)',
  indigoSoft: 'rgba(143,140,255,0.1)',
  indigoEdge: 'rgba(143,140,255,0.3)',
  greenSoft: 'rgba(62,227,155,0.12)',
  /** Neutral leaderboard pillar fill / groove. */
  pillarFill: '#D8D2C8',
  pillarGroove: '#1D1D20',
  /** Ink on the light "inverted" card (wallet balance). */
  invBg: '#F5F3EF',
  invInk: '#0A0A0B',
  invInk2: '#3A3A40',
  shadow: '#000000',
  /** Code wells stay dark in both themes, like the website. */
  codeInk: '#DDDCE0',
  codeMuted: '#A6A5AB',
  codeRaised: '#1B1B1E',
  codeLine: 'rgba(255,255,255,0.07)',
};

export type Palette = { [K in keyof typeof dark]: string };

const light: Palette = {
  ...dark,
  bg: '#F6F4F0',
  bg2: '#EFECE6',
  surface: '#FFFFFF',
  raised: '#EDEAE4',
  strong: '#E3DFD8',
  pillar: '#D8D2C8',
  code: '#111113',
  footer: '#EFECE6',
  ink: '#111113',
  ink2: '#55545B',
  ink3: '#8A8890',
  line: 'rgba(17,17,19,0.08)',
  line2: 'rgba(17,17,19,0.14)',
  line3: 'rgba(17,17,19,0.24)',
  orangeText: '#D8430C',
  orangeSoft: 'rgba(255,90,31,0.1)',
  sand: '#9A6A12',
  indigo: '#5450E6',
  green: '#12A066',
  red: '#D93A55',
  teal: '#156E68',
  blue: '#137FC0',
  bar: '#D7E2F0',
  body: '#24211C',
  bodySoft: '#3A362F',
  cover: '#EAE6DF',
  grooveDark: '#C2BCB1',
  nav: '#F6F4F0',
  scrim: 'rgba(246,244,240,0.92)',
  backdrop: 'rgba(17,17,19,0.42)',
  float: 'rgba(255,255,255,0.97)',
  lineSoft: 'rgba(17,17,19,0.06)',
  ripple: 'rgba(17,17,19,0.1)',
  hover: 'rgba(17,17,19,0.045)',
  dot: 'rgba(17,17,19,0.1)',
  sandSoft: 'rgba(154,106,18,0.1)',
  sandEdge: 'rgba(154,106,18,0.28)',
  orangeEdgeSoft: 'rgba(255,90,31,0.3)',
  indigoSoft: 'rgba(84,80,230,0.08)',
  indigoEdge: 'rgba(84,80,230,0.26)',
  greenSoft: 'rgba(18,160,102,0.1)',
  pillarFill: '#D8D2C8',
  pillarGroove: '#C2BCB1',
  invBg: '#111113',
  invInk: '#F5F3EF',
  invInk2: '#C9C7C2',
  shadow: '#1A1712',
};

export type ColorScheme = 'dark' | 'light';

export const palettes: Record<ColorScheme, Palette> = { dark, light };

/**
 * The active palette. It is a live object: `ThemeProvider` copies the chosen palette into it before
 * the tree re-renders, so helpers and default props that read `colors.x` at render time follow the
 * theme. Styles must not capture it at import time: build them with `makeStyles`.
 */
export const colors: Palette = { ...dark };

let activeScheme: ColorScheme = 'dark';

export function applyScheme(scheme: ColorScheme): void {
  if (scheme === activeScheme) return;
  Object.assign(colors, palettes[scheme]);
  activeScheme = scheme;
}

export function currentScheme(): ColorScheme {
  return activeScheme;
}
