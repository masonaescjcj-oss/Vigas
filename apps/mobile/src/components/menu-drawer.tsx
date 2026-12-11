import { router, usePathname } from 'expo-router';
import { useSyncExternalStore } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { dirProps, LANGS, useI18n } from '@/i18n';
import { useAppConfig } from '@/lib/app-config';
import { navStamp, usd } from '@/lib/format';
import { haptics } from '@/lib/haptics';
import { usePresence } from '@/lib/motion';
import { useSession, userInitials } from '@/lib/session';
import { useWallet } from '@/lib/wallet';
import { makeStyles, useTheme, type ThemeMode } from '@/theme';

import { Icon, type IconName } from './icons';
import { IconButton, PressableScale } from './pressable';
import { T } from './text';

/** Tiny global toggle so any screen's header button can open the slide-over drawer. */
let isOpen = false;
const listeners = new Set<() => void>();

export function openMenu() {
  if (isOpen) return;
  haptics.select();
  isOpen = true;
  listeners.forEach((l) => l());
}

export function closeMenu() {
  if (!isOpen) return;
  isOpen = false;
  listeners.forEach((l) => l());
}

function useMenuOpen() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    () => isOpen,
    () => isOpen,
  );
}

interface NavItem {
  id: string;
  label: string;
  icon: IconName;
  match: (path: string) => boolean;
  onPress: () => void;
  badge?: string;
  badgeColor?: string;
}

const THEME_OPTIONS: { id: ThemeMode; label: string; icon: IconName }[] = [
  { id: 'light', label: 'Light', icon: 'sun' },
  { id: 'dark', label: 'Dark', icon: 'moon' },
  { id: 'system', label: 'Auto', icon: 'phone' },
];

export function MenuDrawer() {
  const { colors, mode, setMode } = useTheme();
  const styles = useStyles();
  const visible = useMenuOpen();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const { token, user, signOut } = useSession();
  const wallet = useWallet();
  const config = useAppConfig();
  const { t, lang, setLang, dir, isRTL } = useI18n();
  const { mounted, progress } = usePresence(visible);
  /** Measured drawer width; slides fully off the start edge (the right edge in Persian). */
  const drawerWidth = useSharedValue(340);
  const scrimStyle = useAnimatedStyle(() => ({ opacity: progress.get() }));
  const drawerStyle = useAnimatedStyle(() => {
    const off = (drawerWidth.get() + 24) * (isRTL ? 1 : -1);
    return { transform: [{ translateX: interpolate(progress.get(), [0, 1], [off, 0]) }] };
  });

  if (!mounted) return null;

  const go = (fn: () => void) => {
    closeMenu();
    fn();
  };

  const items: NavItem[] = [
    {
      id: 'models',
      label: t('Models & API prices'),
      icon: 'stack',
      match: (p) => p.startsWith('/models'),
      onPress: () => router.push('/models'),
    },
    ...(config.features.apiKeys
      ? [
          {
            id: 'keys',
            label: t('API keys & usage'),
            icon: 'keyRound' as const,
            match: (p: string) => p === '/wallet',
            badge:
              token && wallet.data ? t(wallet.data.keys.length === 1 ? '{n} key' : '{n} keys', { n: wallet.data.keys.length }) : undefined,
            onPress: () => router.navigate('/wallet'),
          },
        ]
      : []),
    ...(config.features.ranks
      ? [
          {
            id: 'ranks',
            label: t('Leaderboard'),
            icon: 'dockRanks' as const,
            match: (p: string) => p === '/ranks',
            onPress: () => router.navigate('/ranks'),
          },
        ]
      : []),
    ...(config.features.news
      ? [
          {
            id: 'news',
            label: t('News'),
            icon: 'news' as const,
            match: (p: string) => p === '/explore',
            onPress: () => router.navigate({ pathname: '/explore', params: { t: navStamp() } }),
          },
        ]
      : []),
    ...(config.features.tools
      ? [
          {
            id: 'tools',
            label: t('Tools directory'),
            icon: 'build' as const,
            match: (p: string) => p.startsWith('/tools'),
            onPress: () => router.push('/tools'),
          },
        ]
      : []),
  ];

  const name = user?.name || user?.email?.split('@')[0] || t('Guest');

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={closeMenu}>
      <View {...dirProps(dir)} style={[styles.overlay, { direction: dir }]}>
        <Animated.View pointerEvents={visible ? 'auto' : 'none'} style={[StyleSheet.absoluteFill, scrimStyle]}>
          <Pressable accessibilityRole="button" accessibilityLabel={t('Close menu')} onPress={closeMenu} style={styles.scrim} />
        </Animated.View>

        <Animated.View
          onLayout={(e) => drawerWidth.set(e.nativeEvent.layout.width)}
          pointerEvents={visible ? 'auto' : 'none'}
          style={[styles.drawer, { paddingTop: insets.top + 16, paddingBottom: Math.max(insets.bottom, 16) }, drawerStyle]}
        >
          <PressableScale
            accessibilityLabel={token ? t('Open wallet') : t('Sign in to Vigas')}
            onPress={() => go(() => (token ? router.navigate('/wallet') : router.push('/sign-in')))}
            style={styles.account}
          >
            <View style={[styles.avatar, !token && styles.avatarGuest]}>
              {token ? (
                <T f="sansSemi" size={15} color="#0A0A0B">
                  {userInitials(user)}
                </T>
              ) : (
                <Icon name="keyRound" size={20} color={colors.orangeText} />
              )}
            </View>
            <View style={styles.flex}>
              <T f="sansSemi" size={16} numberOfLines={1}>
                {token ? name : t('Sign in')}
              </T>
              <T size={12} color={colors.ink2} numberOfLines={1}>
                {token
                  ? wallet.data
                    ? t('{amount} credit', { amount: usd(wallet.data.balanceMicros) })
                    : (user?.email ?? '')
                  : t('One key for every model')}
              </T>
            </View>
          </PressableScale>

          {config.features.chat ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => go(() => router.navigate({ pathname: '/chat', params: { t: navStamp(), fresh: '1' } }))}
              style={({ pressed }) => [styles.newChat, pressed && styles.pressed]}
            >
              <Icon name="plus" size={18} color={colors.bg} strokeWidth={2} />
              <T f="sansSemi" size={15} color={colors.bg}>
                {t('New chat')}
              </T>
            </Pressable>
          ) : null}

          <ScrollView style={styles.flex} showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
            <View accessibilityRole="menu">
              {items.map((item) => {
                const on = item.match ? item.match(pathname) : false;
                return (
                  <Pressable
                    key={item.id}
                    accessibilityRole="menuitem"
                    accessibilityState={{ selected: on }}
                    onPress={() => go(item.onPress)}
                    android_ripple={{ color: colors.ripple }}
                    style={[styles.item, on && styles.itemOn]}
                  >
                    <Icon name={item.icon} size={20} color={on ? colors.orangeText : colors.ink2} strokeWidth={1.6} />
                    <T size={15} style={styles.flex}>
                      {item.label}
                    </T>
                    {item.badge ? (
                      <T f="mono" size={11} color={item.badgeColor ?? colors.ink2}>
                        {item.badge}
                      </T>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>

            <T f="monoMedium" size={11} ls={0.14} upper color={colors.ink3} style={styles.groupLabel}>
              {t('Appearance')}
            </T>
            <View accessibilityRole="radiogroup" style={styles.segment}>
              {THEME_OPTIONS.map((o) => {
                const on = mode === o.id;
                return (
                  <Pressable
                    key={o.id}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on }}
                    accessibilityLabel={t('{name} theme', { name: t(o.label) })}
                    onPress={() => {
                      haptics.select();
                      setMode(o.id);
                    }}
                    style={[styles.segBtn, on && styles.segOn]}
                  >
                    <Icon name={o.icon} size={16} color={on ? colors.ink : colors.ink2} strokeWidth={1.7} />
                    <T f="sansMedium" size={13} color={on ? colors.ink : colors.ink2}>
                      {t(o.label)}
                    </T>
                  </Pressable>
                );
              })}
            </View>

            <T f="monoMedium" size={11} ls={0.14} upper color={colors.ink3} style={styles.groupLabel}>
              {t('Language')}
            </T>
            <View accessibilityRole="radiogroup" style={styles.segment}>
              {LANGS.map((o) => {
                const on = lang === o.id;
                return (
                  <Pressable
                    key={o.id}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on }}
                    accessibilityLabel={o.label}
                    onPress={() => {
                      if (on) return;
                      haptics.select();
                      setLang(o.id);
                    }}
                    style={[styles.segBtn, on && styles.segOn]}
                  >
                    <Icon name="globe" size={16} color={on ? colors.ink : colors.ink2} strokeWidth={1.7} />
                    <T f="sansMedium" size={13} color={on ? colors.ink : colors.ink2}>
                      {o.label}
                    </T>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>

          <View style={styles.status}>
            <Icon name="pulse" size={20} color={colors.green} />
            <View style={styles.flex}>
              <T size={13}>Vigas API</T>
              <T size={12} color={colors.ink2}>
                {t('vigas.app/api/v1 · OpenAI-compatible')}
              </T>
            </View>
            {token ? (
              <IconButton
                icon="logout"
                size={40}
                iconSize={18}
                variant="tile"
                accessibilityLabel={t('Sign out')}
                color={colors.ink2}
                onPress={() =>
                  Alert.alert(t('Sign out?'), user?.email ? t('You’re signed in as {email}.', { email: user.email }) : undefined, [
                    { text: t('Cancel'), style: 'cancel' },
                    {
                      text: t('Sign out'),
                      style: 'destructive',
                      onPress: () => {
                        closeMenu();
                        void signOut();
                      },
                    },
                  ])
                }
              />
            ) : null}
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const useStyles = makeStyles((colors) => ({
  overlay: { flex: 1, flexDirection: 'row' },
  scrim: { flex: 1, backgroundColor: colors.backdrop },
  drawer: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    start: 0,
    width: '85%',
    maxWidth: 340,
    backgroundColor: colors.bg2,
    borderEndWidth: 1,
    borderEndColor: colors.line,
    borderTopEndRadius: 30,
    borderBottomEndRadius: 30,
    paddingHorizontal: 18,
    gap: 16,
  },
  flex: { flex: 1, minWidth: 0 },
  account: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.sandFill, alignItems: 'center', justifyContent: 'center' },
  avatarGuest: { backgroundColor: colors.orangeSoft },
  newChat: {
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.ink,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  pressed: { opacity: 0.85 },
  scroll: { gap: 6, paddingBottom: 8 },
  item: { height: 46, borderRadius: 12, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 14, overflow: 'hidden' },
  itemOn: { backgroundColor: colors.raised },
  groupLabel: { paddingHorizontal: 10, marginTop: 14, marginBottom: 6 },
  segment: {
    flexDirection: 'row',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line2,
    padding: 3,
    backgroundColor: colors.bg,
    gap: 3,
  },
  segBtn: { flex: 1, height: 36, borderRadius: 11, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  segOn: { backgroundColor: colors.strong },
  status: {
    borderRadius: 18,
    backgroundColor: colors.surface,
    paddingVertical: 12,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  walletPill: {
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: colors.line2,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
}));
