import { AUTO_MODEL_ID, formatContext, formatPricePerMillion, groupModelsForPicker, isBonusModel, type ModelListItem } from '@vigas/core';
import { useEffect, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { useI18n } from '@/i18n';
import { useDeals } from '@/lib/deals';
import { haptics } from '@/lib/haptics';
import { GUTTER, makeStyles, useTheme, withAlpha } from '@/theme';

import { DealPriceLine, SavingsBadge } from './deal-price';
import { Icon, LogoMark } from './icons';
import { Markdown } from './markdown';
import { OrgMonogram } from './monogram';
import { IconButton } from './pressable';
import { Sheet } from './sheet';
import { Span, T } from './text';

export interface ChatMsg {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  /** Model the user asked for when the message was sent (may be `vigas/auto`). */
  requested?: string;
  /** Model that actually answered (from the stream). */
  model?: string | null;
  costUsd?: number | null;
  status: 'streaming' | 'done' | 'error' | 'stopped';
  error?: string;
}

/** "anthropic/claude-sonnet-5.5" → "claude-sonnet-5.5". */
export const modelSlug = (id: string) => (id === AUTO_MODEL_ID ? id : (id.split('/').pop() ?? id));

export function UserBubble({ text }: { text: string }) {
  const styles = useStyles();
  return (
    <Animated.View entering={FadeInDown.duration(220)} style={styles.user}>
      <T size={15} lh={1.5} selectable>
        {text}
      </T>
    </Animated.View>
  );
}

export function AssistantMark() {
  const styles = useStyles();
  return (
    <View style={styles.mark}>
      <LogoMark size={15} />
    </View>
  );
}

export interface AssistantMessageProps {
  msg: ChatMsg;
  costLabel: string | null;
  onShare: () => void;
  onRegenerate: () => void;
  onSwitchModel: () => void;
  /** Flags the answer for review (shown on finished answers). */
  onReport?: () => void;
  canAct: boolean;
}

/**
 * Reveals `text` a few characters at a time, like a terminal typing it out. The pace adapts to the
 * backlog, so a fast stream never falls far behind. Messages that were already complete when they
 * appeared (restored chats) show at once.
 */
export function useTypewriter(text: string, animate: boolean): { shown: string; typing: boolean } {
  const [count, setCount] = useState(animate ? 0 : text.length);
  const target = text.length;
  useEffect(() => {
    if (count >= target) return;
    const id = setTimeout(() => {
      setCount((c) => {
        const backlog = target - c;
        let next = Math.min(target, c + Math.max(1, Math.ceil(backlog / 10)));
        // Never split an emoji's surrogate pair.
        const code = text.charCodeAt(next - 1);
        if (code >= 0xd800 && code <= 0xdbff && next < target) next += 1;
        return next;
      });
    }, 22);
    return () => clearTimeout(id);
  }, [count, target, text]);
  const shown = count >= target ? text : text.slice(0, count);
  return { shown, typing: count < target };
}

const CURSOR = '▍';

export function AssistantMessage({ msg, costLabel, onShare, onRegenerate, onSwitchModel, onReport, canAct }: AssistantMessageProps) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const styles = useStyles();
  const requested = msg.requested ?? AUTO_MODEL_ID;
  const routed = msg.model ? modelSlug(msg.model) : null;
  // Only answers that arrive while the screen is open type out; restored ones show at once.
  const [animate] = useState(msg.status === 'streaming');
  const { shown, typing } = useTypewriter(msg.content, animate);
  const live = typing || msg.status === 'streaming';
  const done = (msg.status === 'done' || msg.status === 'stopped') && !typing;
  return (
    <Animated.View entering={FadeIn.duration(220)}>
      <View style={styles.metaRow}>
        <AssistantMark />
        <T f="mono" size={12} color={colors.ink3} numberOfLines={1} style={styles.flex}>
          {requested === AUTO_MODEL_ID ? (
            <>
              auto
              {routed ? (
                <>
                  {' → '}
                  <Span color={colors.sand}>{routed}</Span>
                </>
              ) : msg.status === 'streaming' ? (
                <>
                  {' → '}
                  <Span color={colors.sand}>{t('routing…')}</Span>
                </>
              ) : null}
            </>
          ) : (
            <Span color={colors.sand}>{routed ?? modelSlug(requested)}</Span>
          )}
        </T>
      </View>
      <View style={styles.answer}>
        {shown ? <Markdown text={live ? shown + CURSOR : shown} /> : msg.status === 'streaming' ? <TypingDots /> : null}
        {msg.status === 'stopped' ? (
          <T f="mono" size={12} color={colors.ink3}>
            {t('Stopped.')}
          </T>
        ) : null}
        {msg.status === 'error' ? (
          <View style={styles.errorBox}>
            <Icon name="info" size={16} color={colors.red} />
            <T size={14} color={colors.ink2} style={styles.flex}>
              {msg.error ?? t('Something went wrong.')}
            </T>
          </View>
        ) : null}
      </View>
      {done || (msg.status === 'error' && !typing) ? (
        <View style={styles.actions}>
          {msg.content ? (
            <IconButton icon="share" iconSize={18} color={colors.ink3} accessibilityLabel={t('Share reply')} onPress={onShare} />
          ) : null}
          <IconButton
            icon="regenerate"
            iconSize={18}
            color={colors.ink3}
            accessibilityLabel={msg.status === 'error' ? t('Retry') : t('Regenerate')}
            onPress={onRegenerate}
            disabled={!canAct}
          />
          {msg.content && msg.status !== 'error' && onReport ? (
            <IconButton icon="flag" iconSize={17} color={colors.ink3} accessibilityLabel={t('Report answer')} onPress={onReport} />
          ) : null}
          {msg.status !== 'error' ? (
            <Pressable
              accessibilityRole="button"
              onPress={onSwitchModel}
              disabled={!canAct}
              style={({ pressed }) => [styles.tc, pressed && styles.tcPressed]}
            >
              <T size={12} color={colors.ink2}>
                {t('Switch model')}
              </T>
            </Pressable>
          ) : null}
          {costLabel ? (
            <T f="mono" size={12} color={colors.ink3} style={styles.cost}>
              {costLabel}
            </T>
          ) : null}
        </View>
      ) : null}
    </Animated.View>
  );
}

function Dot({ delay }: { delay: number }) {
  const styles = useStyles();
  const o = useSharedValue(0.25);
  useEffect(() => {
    o.set(withDelay(delay, withRepeat(withSequence(withTiming(1, { duration: 380 }), withTiming(0.25, { duration: 380 })), -1, false)));
  }, [delay, o]);
  const style = useAnimatedStyle(() => ({ opacity: o.get() }));
  return <Animated.View style={[styles.dot, style]} />;
}

export function TypingDots() {
  const styles = useStyles();
  const { t } = useI18n();
  return (
    <View style={styles.dots} accessibilityLabel={t('Vigas is typing')}>
      <Dot delay={0} />
      <Dot delay={140} />
      <Dot delay={280} />
    </View>
  );
}

export interface ModelPickerProps {
  visible: boolean;
  onClose: () => void;
  models: ModelListItem[];
  value: string;
  onPick: (id: string) => void;
}

export function ModelPicker({ visible, onClose, models, value, onPick }: ModelPickerProps) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const styles = useStyles();
  const deals = useDeals();
  const dealById = new Map(deals.map((d) => [d.model.id, d]));
  const data: PickerRow[] = [{ kind: 'auto', key: AUTO_MODEL_ID }];
  for (const group of groupModelsForPicker(models)) {
    data.push({ kind: 'header', key: `h:${group.id}`, label: group.label });
    for (const m of group.models) data.push({ kind: 'model', key: m.id, item: m });
  }
  return (
    <Sheet visible={visible} onClose={onClose} title={t('Choose a model')} maxHeight="80%">
      <FlatList
        data={data}
        keyExtractor={(row) => row.key}
        contentContainerStyle={styles.pickerList}
        initialNumToRender={14}
        renderItem={({ item: row }) => {
          if (row.kind === 'header') {
            return (
              <T f="mono" size={11} color={colors.ink3} style={styles.groupHead}>
                {t(row.label).toUpperCase()}
              </T>
            );
          }
          const item = row.kind === 'model' ? row.item : null;
          const id = item?.id ?? AUTO_MODEL_ID;
          const selected = id === value;
          const bonus = item ? isBonusModel(item.id) : false;
          const deal = item && !bonus ? dealById.get(item.id) : undefined;
          return (
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              android_ripple={{ color: colors.hover }}
              onPress={() => {
                haptics.select();
                onPick(id);
              }}
              style={[styles.pickRow, selected && styles.pickRowOn]}
            >
              {item ? (
                <OrgMonogram org={item.org} size={38} radius={11} />
              ) : (
                <View style={styles.autoTile}>
                  <LogoMark size={18} />
                </View>
              )}
              <View style={styles.flex}>
                <T f="sansMedium" numberOfLines={1}>
                  {item ? item.name : t('Auto')}
                </T>
                {bonus ? (
                  <T size={12} color={colors.ink3} numberOfLines={1}>
                    {t('Paid from your $5 welcome bonus')}
                  </T>
                ) : deal ? (
                  <DealPriceLine deal={deal} size={12} />
                ) : (
                  <T f="mono" size={12} color={colors.ink3} numberOfLines={1}>
                    {item
                      ? t('{in} / {out} per 1M · {ctx}', {
                          in: formatPricePerMillion(item.inputPerMillionMicros),
                          out: formatPricePerMillion(item.outputPerMillionMicros),
                          ctx: formatContext(item.contextLength),
                        })
                      : t('vigas/auto · best price-quality for each message')}
                  </T>
                )}
              </View>
              {bonus ? (
                <View style={styles.bonusBadge}>
                  <T f="sansMedium" size={11} color={colors.green}>
                    {t('Free bonus')}
                  </T>
                </View>
              ) : deal ? (
                <SavingsBadge pct={deal.pct} size={11} />
              ) : null}
              {selected ? <Icon name="check" size={20} color={colors.orange} /> : null}
            </Pressable>
          );
        }}
      />
    </Sheet>
  );
}

type PickerRow =
  | { kind: 'auto'; key: string }
  | { kind: 'header'; key: string; label: string }
  | { kind: 'model'; key: string; item: ModelListItem };

const useStyles = makeStyles((colors) => ({
  flex: { flex: 1, minWidth: 0 },
  user: {
    alignSelf: 'flex-end',
    maxWidth: '84%',
    backgroundColor: colors.raised,
    borderWidth: 1,
    borderColor: colors.line,
    borderTopStartRadius: 20,
    borderTopEndRadius: 20,
    borderBottomEndRadius: 6,
    borderBottomStartRadius: 20,
    paddingVertical: 11,
    paddingHorizontal: 15,
  },
  mark: {
    width: 28,
    height: 28,
    borderRadius: 9,
    backgroundColor: colors.orangeSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  answer: { marginTop: 10, gap: 10 },
  errorBox: {
    flexDirection: 'row',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    backgroundColor: withAlpha(colors.red, 0.08),
    borderWidth: 1,
    borderColor: withAlpha(colors.red, 0.3),
  },
  actions: { flexDirection: 'row', alignItems: 'center', marginTop: 6, marginStart: -10 },
  tc: {
    minHeight: 36,
    paddingHorizontal: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.ripple,
    justifyContent: 'center',
    marginStart: 4,
  },
  tcPressed: { backgroundColor: colors.raised },
  cost: { marginStart: 'auto' },
  dots: { flexDirection: 'row', gap: 5, paddingVertical: 8 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.ink2 },
  pickerList: { paddingBottom: 8 },
  pickRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: GUTTER, minHeight: 60 },
  pickRowOn: { backgroundColor: colors.raised },
  groupHead: { paddingHorizontal: GUTTER, paddingTop: 16, paddingBottom: 6, letterSpacing: 0.6 },
  bonusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: withAlpha(colors.green, 0.12),
    borderWidth: 1,
    borderColor: withAlpha(colors.green, 0.35),
  },
  autoTile: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.orangeSoft,
  },
}));
