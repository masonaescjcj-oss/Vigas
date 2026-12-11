import { useState, useSyncExternalStore } from 'react';
import { ActivityIndicator, Pressable, TextInput, View } from 'react-native';

import { useI18n } from '@/i18n';
import { api, errorMessage } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { useSession } from '@/lib/session';
import { toast } from '@/lib/toast';
import { GUTTER, makeStyles, useTheme, withAlpha } from '@/theme';

import { Icon } from './icons';
import { Sheet } from './sheet';
import { T } from './text';

type Reason = 'harmful' | 'hateful' | 'sexual' | 'incorrect' | 'other';
interface Target {
  answer: string;
  prompt?: string;
  model?: string;
}

let target: Target | null = null;
const listeners = new Set<() => void>();
const set = (v: Target | null) => {
  target = v;
  listeners.forEach((l) => l());
};

/** Opens the report sheet for one AI answer (Play's AI-generated content policy: in-app flagging). */
export const reportAnswer = (t: Target) => {
  haptics.select();
  set(t);
};

function useTarget() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    () => target,
    () => target,
  );
}

export function ReportSheet() {
  const { colors } = useTheme();
  const { t } = useI18n();
  const styles = useStyles();
  const current = useTarget();
  const { token } = useSession();
  const [reason, setReason] = useState<Reason | null>(null);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reasons: { id: Reason; label: string }[] = [
    { id: 'harmful', label: t('Harmful or dangerous') },
    { id: 'hateful', label: t('Hateful or harassing') },
    { id: 'sexual', label: t('Sexual content') },
    { id: 'incorrect', label: t('Wrong or misleading') },
    { id: 'other', label: t('Something else') },
  ];

  const reset = () => {
    setReason(null);
    setComment('');
    setError(null);
  };
  const close = () => {
    if (busy) return;
    set(null);
    reset();
  };

  const send = async () => {
    if (!current || !reason || busy) return;
    haptics.press();
    setBusy(true);
    setError(null);
    try {
      await api.report({
        reason,
        answer: current.answer,
        prompt: current.prompt,
        model: current.model,
        comment: comment.trim() || undefined,
      });
      set(null);
      reset();
      toast('Thanks — we’ll review this answer.', 'success');
    } catch (e) {
      haptics.error();
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet visible={!!current && !!token} onClose={close}>
      <View style={styles.body}>
        <View style={styles.head}>
          <View style={styles.iconWrap}>
            <Icon name="flag" size={20} color={colors.red} />
          </View>
          <View style={styles.flex}>
            <T f="sansSemi" size={17}>
              {t('Report this answer')}
            </T>
            <T size={13} color={colors.ink2}>
              {t('Tell us what’s wrong. The answer and your question are sent for review.')}
            </T>
          </View>
        </View>
        <View style={styles.reasons}>
          {reasons.map((r) => {
            const on = reason === r.id;
            return (
              <Pressable
                key={r.id}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                onPress={() => {
                  haptics.select();
                  setReason(r.id);
                }}
                style={({ pressed }) => [styles.reason, on && styles.reasonOn, pressed && styles.pressed]}
              >
                <View style={[styles.radio, on && styles.radioOn]}>{on ? <View style={styles.dot} /> : null}</View>
                <T size={15} style={styles.flex}>
                  {r.label}
                </T>
              </Pressable>
            );
          })}
        </View>
        <TextInput
          value={comment}
          onChangeText={setComment}
          placeholder={t('Add details (optional)')}
          placeholderTextColor={colors.ink3}
          multiline
          maxLength={1000}
          editable={!busy}
          style={styles.input}
        />
        {error ? (
          <T size={13} color={colors.red}>
            {error}
          </T>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ busy, disabled: !reason }}
          disabled={!reason || busy}
          onPress={() => void send()}
          style={({ pressed }) => [styles.submit, !reason && styles.disabled, pressed && styles.pressed]}
        >
          {busy ? <ActivityIndicator color="#fff" /> : null}
          <T f="sansSemi" size={15} color="#fff">
            {busy ? t('Sending…') : t('Send report')}
          </T>
        </Pressable>
      </View>
    </Sheet>
  );
}

const useStyles = makeStyles((colors) => ({
  flex: { flex: 1, minWidth: 0 },
  body: { paddingHorizontal: GUTTER, paddingTop: 4, gap: 14 },
  head: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: withAlpha(colors.red, 0.12),
  },
  reasons: { gap: 8 },
  reason: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.raised,
  },
  reasonOn: { borderColor: colors.orange },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: colors.line2, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: colors.orange },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.orange },
  input: {
    minHeight: 72,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line2,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: colors.ink,
    fontSize: 15,
    textAlignVertical: 'top',
  },
  submit: {
    height: 52,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: colors.orange,
  },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.85 },
}));
