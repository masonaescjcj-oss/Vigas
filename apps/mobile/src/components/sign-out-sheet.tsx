import { router } from 'expo-router';
import { useState, useSyncExternalStore } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { useI18n } from '@/i18n';
import { usd } from '@/lib/format';
import { haptics } from '@/lib/haptics';
import { useSession, userInitials } from '@/lib/session';
import { useWallet } from '@/lib/wallet';
import { GUTTER, makeStyles, useTheme, withAlpha } from '@/theme';

import { Icon } from './icons';
import { Sheet } from './sheet';
import { T } from './text';

/** Global switch so the wallet header and the menu can both ask to sign out. */
let open = false;
const listeners = new Set<() => void>();
const set = (v: boolean) => {
  open = v;
  listeners.forEach((l) => l());
};

export const confirmSignOut = () => {
  haptics.select();
  set(true);
};

function useOpen() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    () => open,
    () => open,
  );
}

/** Sign-out confirmation: who is signed in, what stays safe, and a clear destructive action. */
export function SignOutSheet() {
  const { colors } = useTheme();
  const { t } = useI18n();
  const styles = useStyles();
  const visible = useOpen();
  const { user, token, signOut } = useSession();
  const wallet = useWallet();
  const [busy, setBusy] = useState(false);

  const close = () => {
    if (!busy) set(false);
  };

  const confirm = async () => {
    haptics.press();
    setBusy(true);
    try {
      await signOut();
    } finally {
      setBusy(false);
      set(false);
      router.navigate('/');
    }
  };

  const name = user?.name || user?.email?.split('@')[0] || '';
  const balance = wallet.data ? usd(wallet.data.balanceMicros) : null;

  return (
    <Sheet visible={visible && !!token} onClose={close}>
      <View style={styles.body}>
        <View style={styles.iconWrap}>
          <Icon name="logout" size={24} color={colors.red} />
        </View>
        <T f="serif" size={28} lh={1.1} align="center">
          {t('Sign out of Vigas?')}
        </T>

        <View style={styles.account}>
          <View style={styles.avatar}>
            <T f="sansSemi" size={14} color="#0A0A0B">
              {userInitials(user)}
            </T>
          </View>
          <View style={styles.flex}>
            <T f="sansSemi" size={15} numberOfLines={1}>
              {name}
            </T>
            <T size={12} color={colors.ink2} numberOfLines={1}>
              {user?.email ?? ''}
            </T>
          </View>
          {balance ? (
            <T f="mono" size={13} color={colors.ink2}>
              {balance}
            </T>
          ) : null}
        </View>

        <View style={styles.note}>
          <Icon name="lock" size={16} color={colors.ink3} />
          <T size={13} lh={1.45} color={colors.ink2} style={styles.flex}>
            {t('Your credit and API keys stay in your account, and your chats stay on this phone. Sign in again any time to pick up where you left off.')}
          </T>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityState={{ busy }}
          disabled={busy}
          onPress={() => void confirm()}
          style={({ pressed }) => [styles.danger, pressed && styles.pressed]}
        >
          {busy ? <ActivityIndicator color="#fff" /> : <Icon name="logout" size={18} color="#fff" />}
          <T f="sansSemi" size={15} color="#fff">
            {busy ? t('Signing out…') : t('Sign out')}
          </T>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={close}
          style={({ pressed }) => [styles.cancel, pressed && styles.pressed]}
        >
          <T f="sansSemi" size={15}>
            {t('Stay signed in')}
          </T>
        </Pressable>
      </View>
    </Sheet>
  );
}

const useStyles = makeStyles((colors) => ({
  flex: { flex: 1, minWidth: 0 },
  body: { paddingHorizontal: GUTTER, paddingTop: 8, gap: 14, alignItems: 'stretch' },
  iconWrap: {
    alignSelf: 'center',
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: withAlpha(colors.red, 0.12),
    borderWidth: 1,
    borderColor: withAlpha(colors.red, 0.3),
  },
  account: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 16,
    backgroundColor: colors.raised,
    borderWidth: 1,
    borderColor: colors.line,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.orange,
  },
  note: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', paddingHorizontal: 4 },
  danger: {
    marginTop: 4,
    height: 52,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: colors.red,
  },
  cancel: {
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.line2,
  },
  pressed: { opacity: 0.85, transform: [{ scale: 0.985 }] },
}));
