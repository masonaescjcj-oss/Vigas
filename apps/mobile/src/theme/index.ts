import { withAlpha } from '@vigas/tokens';

export { orgMark, withAlpha } from '@vigas/tokens';
export { applyScheme, colors, currentScheme, palettes, type ColorScheme, type Palette } from './palette';
export { makeStyles, ThemeProvider, useTheme, type ThemeMode } from './provider';

/**
 * Font family names as registered with `useFonts` in the root layout. Android can't synthesize
 * weights for custom fonts reliably, so every weight is its own family.
 */
export const fonts = {
  serif: 'InstrumentSerif_400Regular',
  serifItalic: 'InstrumentSerif_400Regular_Italic',
  sans: 'Inter_400Regular',
  sansMedium: 'Inter_500Medium',
  sansSemi: 'Inter_600SemiBold',
  mono: 'JetBrainsMono_400Regular',
  monoMedium: 'JetBrainsMono_500Medium',
  monoSemi: 'JetBrainsMono_600SemiBold',
} as const;

export type FontName = keyof typeof fonts;

/** Persian text uses Vazirmatn: the Latin faces have no Arabic-script glyphs. */
export const faFonts: Record<FontName, string> = {
  serif: 'Vazirmatn_400Regular',
  serifItalic: 'Vazirmatn_400Regular',
  sans: 'Vazirmatn_400Regular',
  sansMedium: 'Vazirmatn_500Medium',
  sansSemi: 'Vazirmatn_600SemiBold',
  mono: 'Vazirmatn_400Regular',
  monoMedium: 'Vazirmatn_500Medium',
  monoSemi: 'Vazirmatn_600SemiBold',
};

export const radius = { sm: 8, md: 12, lg: 16, xl: 20, card: 22, xxl: 26, pill: 999 } as const;

/** Horizontal page gutter used by every artboard. */
export const GUTTER = 20;

/** Tinted background + foreground for a monogram avatar (`#RRGGBB` + 15% alpha, like the design's `c + '26'`). */
export function tint(color: string): { bg: string; fg: string } {
  return { bg: withAlpha(color, 0.15), fg: color };
}
