import type { ReactNode } from 'react';
import { Text, type TextProps, type TextStyle } from 'react-native';

import { hasRtlText } from '@/i18n';

import { colors, faFonts, type FontName, fonts, makeStyles, useTheme } from '@/theme';

export interface TProps extends TextProps {
  /** Font face. Defaults to Inter regular. */
  f?: FontName;
  size?: number;
  color?: string;
  /** Line height as a multiple of `size`. */
  lh?: number;
  /** Letter spacing in em, like the CSS in the design files. */
  ls?: number;
  align?: TextStyle['textAlign'];
  upper?: boolean;
}

const DEFAULT_LH: Record<FontName, number> = {
  serif: 1.15,
  serifItalic: 1.15,
  sans: 1.45,
  sansMedium: 1.45,
  sansSemi: 1.45,
  mono: 1.35,
  monoMedium: 1.35,
  monoSemi: 1.35,
};

/** True when any direct string child is Persian. */
function isRtlChildren(children: ReactNode): boolean {
  if (typeof children === 'string') return hasRtlText(children);
  if (Array.isArray(children)) return children.some((c) => typeof c === 'string' && hasRtlText(c));
  return false;
}

/** Persian needs more line height than the Latin display faces (descenders and dots). */
const FA_MIN_LH: Record<FontName, number> = {
  serif: 1.4,
  serifItalic: 1.4,
  sans: 1.7,
  sansMedium: 1.7,
  sansSemi: 1.7,
  mono: 1.6,
  monoMedium: 1.6,
  monoSemi: 1.6,
};

/**
 * Base text. Every string in the app goes through this so fonts and colors stay on-token. Persian
 * strings switch to Vazirmatn and drop letter spacing and uppercase, which break joined letters.
 */
export function T({ f = 'sans', size = 15, color = colors.ink, lh, ls, align, upper, style, children, ...rest }: TProps) {
  useTheme();
  const styles = useStyles();
  const rtl = isRtlChildren(children);
  const lineHeight = rtl ? Math.max(lh ?? DEFAULT_LH[f], FA_MIN_LH[f]) : (lh ?? DEFAULT_LH[f]);
  return (
    <Text
      maxFontSizeMultiplier={1.35}
      {...rest}
      style={[
        styles.base,
        {
          fontFamily: rtl ? faFonts[f] : fonts[f],
          fontSize: rtl && (f === 'mono' || f === 'monoMedium' || f === 'monoSemi') ? size + 1 : size,
          lineHeight: Math.round(size * lineHeight),
          color,
          letterSpacing: ls && !rtl ? ls * size : undefined,
          textAlign: align,
          textTransform: upper && !rtl ? 'uppercase' : undefined,
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

/**
 * Inline span inside a `T`: changes face/color but inherits size and line height from its parent.
 */
export function Span({ f, color, style, children, ...rest }: TextProps & { f?: FontName; color?: string }) {
  const family = f ? (isRtlChildren(children) ? faFonts[f] : fonts[f]) : null;
  return (
    <Text {...rest} style={[family ? { fontFamily: family } : null, color ? { color } : null, style]}>
      {children}
    </Text>
  );
}

/** Small uppercase mono label (`.lbl` in the design). */
export function Label({ color = colors.ink3, ...rest }: TProps) {
  useTheme();
  return <T f="monoMedium" size={12} lh={1.3} ls={0.12} upper color={color} {...rest} />;
}

/** Instrument Serif section heading (h2 in the artboards). */
export function Heading({ size = 24, ...rest }: TProps) {
  return <T f="serif" size={size} lh={1.1} accessibilityRole="header" {...rest} />;
}

const useStyles = makeStyles((colors) => ({
  base: { includeFontPadding: false },
}));
