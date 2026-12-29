import { RefreshControl, View, type RefreshControlProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { makeStyles, useTheme } from '@/theme';

/**
 * Edge-to-edge: content scrolls under the status bar, so tab screens lay this translucent strip over
 * the status-bar inset to keep the clock and icons legible.
 */
export function StatusScrim() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  return <View pointerEvents="none" style={[styles.scrim, { height: insets.top }]} />;
}

/** Pull-to-refresh in brand colors. */
export function Refresher(props: Omit<RefreshControlProps, 'colors' | 'progressBackgroundColor' | 'tintColor'>) {
  const { colors } = useTheme();
  return <RefreshControl colors={[colors.orange]} progressBackgroundColor={colors.raised} tintColor={colors.orange} {...props} />;
}

const useStyles = makeStyles((colors) => ({
  scrim: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: colors.scrim },
}));
