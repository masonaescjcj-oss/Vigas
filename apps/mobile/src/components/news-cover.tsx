import type { Cover } from '@vigas/core';
import { Image } from 'expo-image';
import { useId, useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, Pattern, Rect } from 'react-native-svg';

import { SITE_URL } from '@/lib/api';
import { makeStyles, useTheme } from '@/theme';

import { T } from './text';

/** `radial-gradient(rgba(239,234,225,.1) 1px, transparent 1.2px)` tiled every `spacing` px. */
export function DotGrid({ spacing = 12, opacity = 0.1 }: { spacing?: number; opacity?: number }) {
  const { colors } = useTheme();
  const id = `dots${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" pointerEvents="none">
      <Defs>
        <Pattern id={id} patternUnits="userSpaceOnUse" width={spacing} height={spacing}>
          <Circle cx={spacing / 2} cy={spacing / 2} r={1} fill={colors.ink} fillOpacity={opacity} />
        </Pattern>
      </Defs>
      <Rect x={0} y={0} width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}

/** Absolute URL for an article image (site paths such as /news/x.webp are served by the website). */
export function newsImageUri(url: string | undefined | null): string | null {
  const u = url?.trim();
  if (!u) return null;
  if (/^https:\/\//i.test(u)) return u;
  if (u.startsWith('/')) return `${SITE_URL}${u}`;
  return null;
}

export interface NewsCoverProps {
  cover: Cover;
  /** The story's photo; the typographic cover shows while it loads or if it fails. */
  imageUrl?: string | null;
  variant?: 'card' | 'thumb';
  style?: StyleProp<ViewStyle>;
}

/** The story's photo when it has one, over a typographic cover (big figure and caption on a dot grid). */
export function NewsCover({ cover, imageUrl, variant = 'card', style }: NewsCoverProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const card = variant === 'card';
  const uri = newsImageUri(imageUrl);
  const [failed, setFailed] = useState(false);
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[card ? styles.card : styles.thumb, style]}
    >
      <DotGrid spacing={card ? 12 : 10} />
      <T f="mono" size={12} color={colors.ink3} numberOfLines={1} adjustsFontSizeToFit>
        {cover.caption}
      </T>
      <T f="serif" size={card ? 54 : 30} lh={1} color={cover.color} numberOfLines={1} adjustsFontSizeToFit>
        {cover.big}
      </T>
      {uri && !failed ? (
        <Image
          source={{ uri }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={220}
          cachePolicy="memory-disk"
          recyclingKey={uri}
          onError={() => setFailed(true)}
        />
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  card: {
    height: 136,
    backgroundColor: colors.cover,
    paddingVertical: 14,
    paddingHorizontal: 16,
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  thumb: {
    width: 92,
    height: 92,
    borderRadius: 14,
    backgroundColor: colors.cover,
    borderWidth: 1,
    borderColor: colors.line,
    paddingVertical: 8,
    paddingHorizontal: 10,
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
}));
