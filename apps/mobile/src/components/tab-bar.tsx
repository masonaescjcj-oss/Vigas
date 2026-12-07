import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, View } from 'react-native';

import { useI18n } from '@/i18n';
import { useAppConfig } from '@/lib/app-config';
import { haptics } from '@/lib/haptics';
import { makeStyles, useTheme } from '@/theme';

import { Icon, type IconName } from './icons';

/**
 * Floating icon-only dock: a small pill in the middle of the bottom edge, five thin icons, the
 * active one in full ink. It floats over the screen, so the page shows around it and scrolls
 * behind it; tab screens leave DOCK_CLEARANCE free at the bottom of their content.
 */
const TABS: Record<string, { label: string; icon: IconName }> = {
  index: { label: 'Home', icon: 'dockHome' },
  explore: { label: 'Explore news and tools', icon: 'dockExplore' },
  chat: { label: 'Chat', icon: 'dockChat' },
  ranks: { label: 'Leaderboard', icon: 'dockRanks' },
  wallet: { label: 'Wallet and API keys', icon: 'dockWallet' },
};

/** Bottom padding a tab screen's scroll content needs to clear the floating dock. */
export const DOCK_CLEARANCE = 104;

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
    <View pointerEvents="box-none" style={[styles.float, { bottom: Math.max(insets.bottom, 10) }]}>
      <View accessibilityRole="tablist" style={styles.pill}>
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
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={label}
      onPress={onPress}
      onLongPress={onLongPress}
      android_ripple={{ color: colors.ripple, borderless: true, radius: 22 }}
      style={styles.item}
    >
      <Icon name={icon} size={22} color={focused ? colors.ink : colors.ink3} strokeWidth={focused ? 1.9 : 1.6} />
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  float: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 50,
    paddingHorizontal: 6,
    borderRadius: 25,
    backgroundColor: colors.raised,
    borderWidth: 1,
    borderColor: colors.line2,
    shadowColor: '#000',
    shadowOpacity: 0.28,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  item: { width: 50, height: 48, alignItems: 'center', justifyContent: 'center' },
}));
