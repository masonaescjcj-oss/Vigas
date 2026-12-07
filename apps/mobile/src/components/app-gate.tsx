import type { ReactNode } from 'react';
import { Linking, Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useI18n } from '@/i18n';
import { useAppConfig, useUpdateState } from '@/lib/app-config';
import { makeStyles, useTheme } from '@/theme';

import { KeyButton } from './buttons';
import { BrandTile } from './chrome';
import { T } from './text';

/**
 * Blocks the app only when the website says so (/admin/app): maintenance mode, or a build older
 * than the minimum version. Everything else renders the children untouched.
 */
export function AppGate({ children }: { children: ReactNode }) {
  const config = useAppConfig();
  const update = useUpdateState();
  const { t, lang } = useI18n();

  if (config.maintenance.enabled) {
    return (
      <Notice
        title={t('Back soon')}
        body={
          config.maintenance.message[lang] ||
          config.maintenance.message.en ||
          t('Vigas is down for a short upgrade. Please try again in a few minutes.')
        }
      />
    );
  }
  if (update === 'required') {
    const url = Platform.OS === 'ios' ? config.storeUrls.ios : config.storeUrls.android;
    return (
      <Notice
        title={t('Update Vigas')}
        body={t('This version is no longer supported. Install the latest version to keep using Vigas.')}
        action={url ? { label: t('Update'), onPress: () => void Linking.openURL(url).catch(() => undefined) } : undefined}
      />
    );
  }
  return <>{children}</>;
}

function Notice({ title, body, action }: { title: string; body: string; action?: { label: string; onPress: () => void } }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.root, { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 24 }]}>
      <BrandTile size={56} />
      <T f="serif" size={38} lh={1.05} align="center" accessibilityRole="header">
        {title}
      </T>
      <T size={15} lh={1.5} color={colors.ink2} align="center">
        {body}
      </T>
      {action ? <KeyButton label={action.label} onPress={action.onPress} height={48} /> : null}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  root: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', gap: 16, paddingHorizontal: 32 },
}));
