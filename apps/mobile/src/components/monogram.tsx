import type { ToolItem } from '@vigas/core';
import { Image } from 'expo-image';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { orgIcon, toolIcon, type LogoSource } from '@/lib/media';
import { colors, makeStyles, orgMark, tint, useTheme } from '@/theme';

import { T } from './text';

export interface MonogramProps {
  letter: string;
  color: string;
  size?: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}

/** Tinted rounded square with a serif letter — tools, model makers. */
export function Monogram({ letter, color, size = 42, radius = 12, style }: MonogramProps) {
  const styles = useStyles();
  const t = tint(color);
  const fontSize = Math.round(size * (letter.length > 1 ? 0.36 : 0.46));
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.box, { width: size, height: size, borderRadius: radius, backgroundColor: t.bg }, style]}
    >
      <T f="serif" size={fontSize} lh={1} color={t.fg}>
        {letter}
      </T>
    </View>
  );
}

/**
 * A logo on a dark rounded tile. The tile stays dark in both themes because several maker logos
 * (Anthropic, OpenAI, xAI…) are white. `inset` pads small marks; full-bleed app icons use 0.
 */
export function LogoTile({
  source,
  size = 42,
  radius = 12,
  inset = 0.2,
  style,
}: {
  source: LogoSource;
  size?: number;
  radius?: number;
  inset?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const styles = useStyles();
  const pad = Math.round(size * inset);
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.box, styles.logoTile, { width: size, height: size, borderRadius: radius, padding: pad }, style]}
    >
      <Image source={source} style={styles.logo} contentFit="contain" transition={120} />
    </View>
  );
}

/** A model maker's logo, or its monogram when the app has no logo for it. */
export function OrgMonogram({ org, ...rest }: Omit<MonogramProps, 'letter' | 'color'> & { org: string }) {
  const icon = orgIcon(org);
  if (icon) return <LogoTile source={icon} {...rest} />;
  const m = orgMark(org);
  return <Monogram letter={m.letter} color={m.color} {...rest} />;
}

/** A tool's app icon (fills the tile), or its monogram. */
export function ToolMark({
  tool,
  ...rest
}: Omit<MonogramProps, 'letter' | 'color'> & { tool: Pick<ToolItem, 'slug' | 'iconUrl' | 'letter' | 'color'> }) {
  const icon = toolIcon(tool.slug, tool.iconUrl);
  if (icon) return <LogoTile source={icon} inset={0} {...rest} />;
  return <Monogram letter={tool.letter} color={tool.color} {...rest} />;
}

/** Round initials avatar (account, article author). */
export function Avatar({ text, size = 34, color = colors.sand }: { text: string; size?: number; color?: string }) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.box, { width: size, height: size, borderRadius: size / 2, backgroundColor: color }]}
    >
      <T f="sansSemi" size={13} lh={1} color={colors.onOrange}>
        {text}
      </T>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  box: { alignItems: 'center', justifyContent: 'center' },
  logoTile: { backgroundColor: '#161618', borderWidth: 1, borderColor: colors.line, overflow: 'hidden' },
  logo: { width: '100%', height: '100%' },
}));
