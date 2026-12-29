import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { BlurView } from 'expo-blur';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useI18n } from '@/i18n';
import { useAppConfig } from '@/lib/app-config';
import { haptics } from '@/lib/haptics';
import { makeStyles, useTheme } from '@/theme';

import { Icon, type IconName } from './icons';

/** iOS 26+ draws the dock with the system's Liquid Glass; elsewhere it is frosted with a blur. */
const LIQUID_GLASS = isLiquidGlassAvailable();

/**
 * Floating icon-only dock: a small glass pill in the middle of the bottom edge, five thin icons, the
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
  const { scheme } = useTheme();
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
      <Glass scheme={scheme}>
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
      </Glass>
    </View>
  );
}

/** The dock's pill: Liquid Glass where the system has it, otherwise a blurred, tinted pane. */
function Glass({ scheme, children }: { scheme: 'light' | 'dark'; children: ReactNode }) {
  const styles = useStyles();
  if (LIQUID_GLASS) {
    return (
      <GlassView accessibilityRole="tablist" glassEffectStyle="regular" colorScheme={scheme} isInteractive style={styles.pill}>
        {children}
      </GlassView>
    );
  }
  return (
    <View style={styles.shadow}>
      <BlurView
        accessibilityRole="tablist"
        intensity={scheme === 'dark' ? 70 : 80}
        tint={scheme === 'dark' ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'}
        blurMethod="none"
        style={[styles.pill, styles.frost, scheme === 'dark' ? styles.frostDark : styles.frostLight]}
      >
        {children}
      </BlurView>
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
  },
  shadow: {
    borderRadius: 25,
    shadowColor: '#000',
    shadowOpacity: 0.22,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
  },
  frost: { overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth },
  // A thin bright rim and a light wash keep the pane readable where the blur is not available
  // (Android draws the tint alone).
  frostDark: { borderColor: 'rgba(255,255,255,0.16)', backgroundColor: 'rgba(22,22,24,0.55)' },
  frostLight: { borderColor: 'rgba(255,255,255,0.7)', backgroundColor: 'rgba(255,255,255,0.45)' },
  item: { width: 50, height: 48, alignItems: 'center', justifyContent: 'center' },
}));
