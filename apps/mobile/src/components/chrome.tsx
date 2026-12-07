import { orgMark } from '@vigas/tokens';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useI18n } from '@/i18n';
import { haptics } from '@/lib/haptics';
import { orgIcon } from '@/lib/media';
import { GUTTER, makeStyles, useTheme } from '@/theme';

import { Icon, LogoMark, type IconName } from './icons';
import { openMenu } from './menu-drawer';
import { LogoTile } from './monogram';
import { Span, T } from './text';

/**
 * Top chrome from the approved design: a 52dp round menu button on the left, an optional
 * centre title, and a pill of 44dp icon buttons on the right.
 */
export function TopBar({ title, right, left }: { title?: ReactNode; right?: ReactNode; left?: ReactNode }) {
  const styles = useStyles();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingTop: insets.top + 10 }]}>
      {left ?? <CircleButton icon="menu2" accessibilityLabel={t('Open menu')} onPress={openMenu} />}
      <View style={styles.title}>
        {typeof title === 'string' ? (
          <T f="serif" size={26} lh={1}>
            {title}
          </T>
        ) : (
          title
        )}
      </View>
      {right ?? <View style={styles.spacer} />}
    </View>
  );
}

export function CircleButton({
  icon,
  accessibilityLabel,
  onPress,
  size = 52,
  iconSize = 22,
}: {
  icon: IconName;
  accessibilityLabel: string;
  onPress?: () => void;
  size?: number;
  iconSize?: number;
}) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={() => {
        haptics.select();
        onPress?.();
      }}
      android_ripple={{ color: colors.ripple, borderless: true, radius: size / 2 }}
      style={({ pressed }) => [styles.circle, { width: size, height: size, borderRadius: size / 2 }, pressed && styles.pressed]}
    >
      <Icon name={icon} size={iconSize} color={colors.ink} strokeWidth={1.8} />
    </Pressable>
  );
}

/** Rounded pill holding several icon buttons (right side of the top bar). */
export function IconPill({ children }: { children: ReactNode }) {
  const styles = useStyles();
  return <View style={styles.pill}>{children}</View>;
}

export function PillIcon({
  icon,
  accessibilityLabel,
  onPress,
  badge,
}: {
  icon: IconName;
  accessibilityLabel: string;
  onPress?: () => void;
  badge?: boolean;
}) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={() => {
        haptics.select();
        onPress?.();
      }}
      android_ripple={{ color: colors.ripple, borderless: true, radius: 22 }}
      style={styles.pillIcon}
    >
      <Icon name={icon} size={21} color={colors.ink} strokeWidth={1.7} />
      {badge ? <View style={styles.badge} /> : null}
    </Pressable>
  );
}

export function BackButton({ fallback = '/' }: { fallback?: '/' | '/chat' | '/ranks' | '/wallet' | '/explore' }) {
  const { t } = useI18n();
  return (
    <CircleButton
      icon="back"
      size={44}
      iconSize={20}
      accessibilityLabel={t('Back')}
      onPress={() => (router.canGoBack() ? router.back() : router.navigate(fallback))}
    />
  );
}

/** The app icon as a tile: the Vigas mark on its dark ground, the same in both themes. */
export function BrandTile({ size = 46 }: { size?: number }) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.3,
        backgroundColor: '#171614',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <LogoMark size={size * 0.58} ink="#EFEAE1" />
    </View>
  );
}

/** Solid brand-colored tile with the maker's monogram, as on the design's model rows. */
export function MakerTile({ org, size = 32, letter, color }: { org?: string; size?: number; letter?: string; color?: string }) {
  const icon = org && !letter ? orgIcon(org) : null;
  if (icon) return <LogoTile source={icon} size={size} radius={Math.round(size * 0.31)} />;
  const mark = org ? orgMark(org) : { color: color ?? '#A6A5AB', letter: letter ?? '?' };
  const text = letter ?? mark.letter;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.31),
        backgroundColor: color ?? mark.color,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <T f="sansSemi" size={Math.round(size * (text.length > 1 ? 0.34 : 0.42))} lh={1} color="#0A0A0B">
        {text}
      </T>
    </View>
  );
}

/** Mono uppercase kicker, optionally with a live dot (`.lbl` on the site). */
export function Kicker({ children, color, live }: { children: ReactNode; color?: string; live?: boolean }) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.kicker}>
      {live ? <View style={styles.live} /> : null}
      <T f="monoMedium" size={11} lh={1.4} ls={0.14} upper color={color ?? colors.ink3}>
        {children}
      </T>
    </View>
  );
}

/** Instrument Serif headline with the sand italic accent the website uses (`<em>`). */
export function Headline({
  lead,
  em,
  tail,
  size = 42,
  oneLine = false,
  style,
}: {
  lead: string;
  em: string;
  tail?: string;
  size?: number;
  /** Keep it on one line, shrinking the type on narrow screens rather than wrapping. */
  oneLine?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  return (
    <View style={style}>
      <T
        f="serif"
        size={size}
        lh={1}
        ls={-0.02}
        accessibilityRole="header"
        numberOfLines={oneLine ? 1 : undefined}
        adjustsFontSizeToFit={oneLine}
        minimumFontScale={0.7}
      >
        {lead}
        <Span f="serifItalic" color={colors.sand}>
          {em}
        </Span>
        {tail ?? ''}
      </T>
    </View>
  );
}

/** Section heading with an optional italic accent and a right-hand action. */
export function SectionTitle({
  lead,
  em,
  action,
  onAction,
  size = 24,
}: {
  lead: string;
  em?: string;
  action?: string;
  onAction?: () => void;
  size?: number;
}) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.section}>
      <T f="serif" size={size} lh={1.1} accessibilityRole="header" style={styles.flex}>
        {lead}
        {em ? (
          <Span f="serifItalic" color={colors.sand}>
            {em}
          </Span>
        ) : null}
      </T>
      {action ? (
        <Pressable accessibilityRole="link" onPress={onAction} hitSlop={10}>
          <T size={13} color={colors.orangeText}>
            {action}
          </T>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Horizontal filter tabs: the active one is a raised tile with an inset line (site category tabs). */
export function FilterTabs<K extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly { id: K; label: string; icon?: IconName }[];
  value: K;
  onChange: (id: K) => void;
}) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.tabs} accessibilityRole="tablist">
      {options.map((o) => {
        const on = o.id === value;
        return (
          <Pressable
            key={o.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => {
              if (!on) haptics.select();
              onChange(o.id);
            }}
            style={[styles.tab, on && styles.tabOn]}
          >
            {o.icon ? <Icon name={o.icon} size={15} color={on ? colors.ink : colors.ink2} /> : null}
            <T f="sansMedium" size={14} lh={1.2} color={on ? colors.ink : colors.ink2}>
              {o.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Dashed "copy this value" row (API key, base URL). */
export function CopyRow({ value, onCopy, icon }: { value: string; onCopy: () => void; icon?: IconName }) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const styles = useStyles();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={t('Copy {value}', { value })} onPress={onCopy} style={styles.copy}>
      {icon ? <Icon name={icon} size={16} color={colors.sand} /> : null}
      <T f="mono" size={13} numberOfLines={1} style={styles.flex}>
        {value}
      </T>
      <T size={12} color={colors.ink2}>
        {t('Copy')}
      </T>
    </Pressable>
  );
}

/** Flat rounded button from the design: orange, ink (inverted) or outline. */
export function PillButton({
  label,
  onPress,
  variant = 'primary',
  icon,
  height = 44,
  flex,
  accessibilityLabel,
  disabled,
  mono,
}: {
  label: string;
  onPress?: () => void;
  variant?: 'primary' | 'ink' | 'outline';
  icon?: IconName;
  height?: number;
  flex?: boolean;
  accessibilityLabel?: string;
  disabled?: boolean;
  mono?: boolean;
}) {
  const { colors } = useTheme();
  const styles = useStyles();
  const fg = variant === 'primary' ? colors.onOrange : variant === 'ink' ? colors.bg : colors.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={() => {
        haptics.tap();
        onPress?.();
      }}
      style={({ pressed }) => [
        styles.pillBtn,
        { height, borderRadius: height / 2 },
        variant === 'primary' && styles.pillPrimary,
        variant === 'ink' && styles.pillInk,
        variant === 'outline' && styles.pillOutline,
        flex && styles.flex,
        (pressed || disabled) && styles.pressed,
      ]}
    >
      {icon ? <Icon name={icon} size={17} color={fg} strokeWidth={2} /> : null}
      <T f={mono ? 'mono' : 'sansSemi'} size={mono ? 12 : 14} color={fg} numberOfLines={1}>
        {label}
      </T>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  pillBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 16 },
  pillPrimary: { backgroundColor: colors.orange },
  pillInk: { backgroundColor: colors.ink },
  pillOutline: { borderWidth: 1, borderColor: colors.line2 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 6,
    gap: 10,
  },
  title: { flex: 1, alignItems: 'center' },
  spacer: { width: 52 },
  circle: { backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  pressed: { opacity: 0.75 },
  pill: { height: 52, borderRadius: 26, backgroundColor: colors.raised, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4 },
  pillIcon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: 11, end: 12, width: 7, height: 7, borderRadius: 4, backgroundColor: colors.orange },
  kicker: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  live: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.green, borderWidth: 2, borderColor: colors.greenSoft },
  section: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 },
  flex: { flex: 1, minWidth: 0 },
  tabs: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  tab: { height: 40, paddingHorizontal: 13, borderRadius: 11, flexDirection: 'row', alignItems: 'center', gap: 7 },
  tabOn: { backgroundColor: colors.raised, borderWidth: 1, borderColor: colors.line2 },
  copy: {
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.line2,
    backgroundColor: colors.bg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
  },
}));

export { GUTTER };
