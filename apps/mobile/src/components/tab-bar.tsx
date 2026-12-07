import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { useI18n } from '@/i18n';
import { useAppConfig } from '@/lib/app-config';
import { haptics } from '@/lib/haptics';
import { makeStyles, useTheme } from '@/theme';

import { Icon, type IconName } from './icons';

/**
 * Compact icon-only dock (Muse-style, from the approved design): five thin icons grouped in the
 * middle with open space at the sides, the active one in full ink with a small orange dot
 * underneath. No labels, so it takes little of the screen.
 */
const TABS: Record<string, { label: string; icon: IconName }> = {
  index: { label: 'Home', icon: 'dockHome' },
  explore: { label: 'Explore news and tools', icon: 'dockExplore' },
  chat: { label: 'Chat', icon: 'dockChat' },
  ranks: { label: 'Leaderboard', icon: 'dockRanks' },
  wallet: { label: 'Wallet and API keys', icon: 'dockWallet' },
};

/** Chat is full screen like Claude: it has its own back button and no dock. */
const FULLSCREEN = new Set(['chat']);

export function VigasTabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const styles = useStyles();
  const { features } = useAppConfig();
  const { t } = useI18n();
  const focusedName = state.routes[state.index]?.name ?? '';
  if (FULLSCREEN.has(focusedName)) return null;

  const hidden = (name: string) =>
    (name === 'chat' && !features.chat) ||
    (name === 'ranks' && !features.ranks) ||
    (name === 'wallet' && !features.apiKeys) ||
    (name === 'explore' && !features.news && !features.tools);

  return (
    <View accessibilityRole="tablist" style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      {state.routes.map((route, index) => {
        const meta = TABS[route.name];
        if (!meta || hidden(route.name)) return null;
        const focused = index === state.index;
        const label = descriptors[route.key]?.options.tabBarAccessibilityLabel ?? t(meta.label);
        return (
          <DockItem
            key={route.key}
            icon={meta.icon}
            label={label}
            focused={focused}
            onPress={() => {
              const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!focused && !event.defaultPrevented) {
                haptics.select();
                navigateToTab(route.key);
              }
            }}
            onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
          />
        );
      })}
    </View>
  );
}

function DockItem({
  icon,
  label,
  focused,
  onPress,
  onLongPress,
}: {
  icon: IconName;
  label: string;
  focused: boolean;
  onPress: () => void;
  onLongPress: () => void;
}) {
  const { colors } = useTheme();
  const styles = useStyles();
  const p = useSharedValue(focused ? 1 : 0);
  useEffect(() => {
    p.set(withTiming(focused ? 1 : 0, { duration: 220, easing: Easing.out(Easing.cubic) }));
  }, [focused, p]);
  const dot = useAnimatedStyle(() => ({ opacity: p.get(), transform: [{ scale: 0.4 + 0.6 * p.get() }] }));

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={label}
      onPress={onPress}
      onLongPress={onLongPress}
      android_ripple={{ color: colors.ripple, borderless: true, radius: 26 }}
      style={styles.item}
    >
      <Icon name={icon} size={24} color={focused ? colors.ink : colors.ink3} strokeWidth={1.6} />
      <Animated.View style={[styles.dot, dot]} />
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.nav,
    justifyContent: 'center',
    paddingTop: 8,
    paddingHorizontal: 14,
  },
  item: { width: 62, height: 48, alignItems: 'center', justifyContent: 'center', gap: 6 },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: colors.orange },
}));
