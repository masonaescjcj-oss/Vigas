import { router } from 'expo-router';
import { useState, useSyncExternalStore } from 'react';
import { ActivityIndicator, Pressable, TextInput, View } from 'react-native';

import { useI18n } from '@/i18n';
import { api, errorMessage } from '@/lib/api';
import { clearChatSessions } from '@/lib/chat-sessions';
import { usd } from '@/lib/format';
import { haptics } from '@/lib/haptics';
import { useSession } from '@/lib/session';
import { toast } from '@/lib/toast';
import { useWallet } from '@/lib/wallet';
import { fonts, GUTTER, makeStyles, useTheme, withAlpha } from '@/theme';

import { Icon } from './icons';
import { Sheet } from './sheet';
import { T } from './text';

/** The word typed to confirm; always English so the check is the same in every language. */
const CONFIRM_WORD = 'DELETE';

let open = false;
const listeners = new Set<() => void>();
const set = (v: boolean) => {
  open = v;
  listeners.forEach((l) => l());
};

export const confirmDeleteAccount = () => {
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

/** Account deletion (required in-app by Google Play): what goes, what is lost, and a typed confirmation. */
export function DeleteAccountSheet() {
  const { colors } = useTheme();
  const { t } = useI18n();
  const styles = useStyles();
  const visible = useOpen();
  const { user, token, signOut } = useSession();
  const wallet = useWallet();
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ready = typed.trim().toUpperCase() === CONFIRM_WORD;

  const close = () => {
    if (busy) return;
    set(false);
    setTyped('');
    setError(null);
  };

  const confirm = async () => {
    if (!ready || busy) return;
    haptics.press();
    setBusy(true);
    setError(null);
    try {
      await api.deleteAccount();
      if (user?.id) clearChatSessions(user.id);
      await signOut();
      set(false);
      setTyped('');
      toast('Your account was deleted.');
      router.navigate('/');
    } catch (e) {
      haptics.error();
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const balance = wallet.data && wallet.data.balanceMicros > 0 ? usd(wallet.data.balanceMicros) : null;
  const points = [
    t('Your email, name and password'),
    t('Every API key (apps using them stop working)'),
    t('Chats saved on this phone'),
    ...(balance ? [t('Your remaining credit ({amount}), which can’t be refunded', { amount: balance })] : []),
  ];

  return (
    <Sheet visible={visible && !!token} onClose={close}>
      <View style={styles.body}>
        <View style={styles.iconWrap}>
          <Icon name="trash" size={24} color={colors.red} />
        </View>
        <T f="serif" size={28} lh={1.1} align="center">
          {t('Delete your account?')}
        </T>
        <T size={14} lh={1.45} color={colors.ink2} align="center">
          {t('This can’t be undone. The following is removed for good:')}
        </T>
        <View style={styles.list}>
          {points.map((p) => (
            <View key={p} style={styles.point}>
              <Icon name="close" size={14} color={colors.red} />
              <T size={14} lh={1.4} style={styles.flex}>
                {p}
              </T>
            </View>
          ))}
        </View>
        <T size={12} lh={1.45} color={colors.ink3}>
          {t('Payment records are kept without your name or email, as accounting law requires.')}
        </T>
        <T size={13} color={colors.ink2}>
          {t('Type {word} to confirm', { word: CONFIRM_WORD })}
        </T>
        <TextInput
          value={typed}
          onChangeText={setTyped}
          autoCapitalize="characters"
          autoCorrect={false}
          editable={!busy}
          placeholder={CONFIRM_WORD}
          placeholderTextColor={colors.ink3}
          accessibilityLabel={t('Type {word} to confirm', { word: CONFIRM_WORD })}
          style={styles.input}
        />
        {error ? (
          <T size={13} color={colors.red}>
            {error}
          </T>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ busy, disabled: !ready }}
          disabled={!ready || busy}
          onPress={() => void confirm()}
          style={({ pressed }) => [styles.danger, !ready && styles.disabled, pressed && styles.pressed]}
        >
          {busy ? <ActivityIndicator color="#fff" /> : <Icon name="trash" size={18} color="#fff" />}
          <T f="sansSemi" size={15} color="#fff">
            {busy ? t('Deleting…') : t('Delete my account')}
          </T>
        </Pressable>
        <Pressable accessibilityRole="button" disabled={busy} onPress={close} style={({ pressed }) => [styles.cancel, pressed && styles.pressed]}>
          <T f="sansSemi" size={15}>
            {t('Keep my account')}
          </T>
        </Pressable>
      </View>
    </Sheet>
  );
}

const useStyles = makeStyles((colors) => ({
  flex: { flex: 1, minWidth: 0 },
  body: { paddingHorizontal: GUTTER, paddingTop: 8, gap: 12, alignItems: 'stretch' },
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
  list: { gap: 8, padding: 12, borderRadius: 16, backgroundColor: colors.raised, borderWidth: 1, borderColor: colors.line },
  point: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  input: {
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line2,
    paddingHorizontal: 14,
    color: colors.ink,
    fontFamily: fonts.mono,
    fontSize: 15,
    letterSpacing: 2,
  },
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
  disabled: { opacity: 0.45 },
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
