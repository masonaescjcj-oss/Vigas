import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { useI18n } from '@/i18n';
import type { DealView } from '@/lib/deals';
import { navStamp, perMillion } from '@/lib/format';
import { haptics } from '@/lib/haptics';
import { makeStyles, useTheme } from '@/theme';

import { Kicker, PillButton } from './chrome';
import { OrgMonogram } from './monogram';
import { PressableScale } from './pressable';
import { Span, T } from './text';

/** "−40%" on a green pill. */
export function SavingsBadge({ pct, size = 12 }: { pct: number; size?: number }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { t } = useI18n();
  return (
    <View style={styles.badge}>
      <T f="monoSemi" size={size} lh={1.2} color={colors.green}>
        {t('−{n}%', { n: pct })}
      </T>
    </View>
  );
}

/**
 * The list price struck through, then the Vigas price: "$15 / $75  $9 / $45". One line, or two
 * (`stacked`) where the row is narrow.
 */
export function DealPriceLine({ deal, size = 12, stacked = false }: { deal: DealView; size?: number; stacked?: boolean }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { t } = useI18n();
  const list = `${perMillion(deal.deal.listInputPerMillionMicros)} / ${perMillion(deal.deal.listOutputPerMillionMicros)}`;
  const ours = `${perMillion(deal.model.inputPerMillionMicros)} / ${perMillion(deal.model.outputPerMillionMicros)}`;
  const label = t('List price {list}, on Vigas {ours} per million tokens', { list, ours });
  if (stacked) {
    return (
      <View accessible accessibilityLabel={label}>
        <T f="mono" size={size - 1} color={colors.ink3} numberOfLines={1} style={styles.struck}>
          {list}
        </T>
        <T f="monoSemi" size={size} color={colors.green} numberOfLines={1}>
          {ours}
        </T>
      </View>
    );
  }
  return (
    <T f="mono" size={size} numberOfLines={1} accessibilityLabel={label}>
      <Span f="mono" color={colors.ink3} style={styles.struck}>
        {list}
      </Span>
      {'  '}
      <Span f="monoSemi" color={colors.green}>
        {ours}
      </Span>
    </T>
  );
}

/**
 * Home "Deals" block: pick a model from the chips and compare its list price with the Vigas price
 * side by side, then start a chat with it.
 */
export function DealsShowcase({ deals }: { deals: DealView[] }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { t } = useI18n();
  const [picked, setPicked] = useState(deals[0]?.model.id ?? '');
  const active = deals.find((d) => d.model.id === picked) ?? deals[0];
  if (!active) return null;
  const m = active.model;

  return (
    <View style={styles.showcase}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.chips}>
        {deals.map((d) => {
          const on = d.model.id === active.model.id;
          return (
            <PressableScale
              key={d.model.id}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityLabel={t('{name}, save {n}%', { name: d.model.name, n: d.pct })}
              onPress={() => {
                haptics.select();
                setPicked(d.model.id);
              }}
              style={[styles.chip, on && styles.chipOn]}
            >
              <OrgMonogram org={d.model.org} size={26} radius={8} />
              <T f="sansMedium" size={13} numberOfLines={1} color={on ? colors.ink : colors.ink2} style={styles.chipName}>
                {d.model.name}
              </T>
              <T f="monoSemi" size={11} color={colors.green}>
                {t('−{n}%', { n: d.pct })}
              </T>
            </PressableScale>
          );
        })}
      </ScrollView>

      <Animated.View key={m.id} entering={FadeIn.duration(220)} style={styles.compare}>
        <View style={styles.compareHead}>
          <OrgMonogram org={m.org} size={44} radius={13} />
          <View style={styles.flex}>
            <T f="sansSemi" size={17} numberOfLines={1}>
              {m.name}
            </T>
            <T f="mono" size={12} color={colors.ink3} numberOfLines={1}>
              {active.label ? `${active.label} · ${m.id}` : m.id}
            </T>
          </View>
          <SavingsBadge pct={active.pct} size={14} />
        </View>

        <View style={styles.cols}>
          <View style={[styles.col, styles.colList]}>
            <Kicker>{t('Elsewhere')}</Kicker>
            <T f="serif" size={26} lh={1.1} color={colors.ink3} style={styles.struck}>
              {perMillion(active.deal.listInputPerMillionMicros)}
            </T>
            <T f="mono" size={12} color={colors.ink3} style={styles.struck}>
              {t('{price} output', { price: perMillion(active.deal.listOutputPerMillionMicros) })}
            </T>
          </View>
          <View style={[styles.col, styles.colOurs]}>
            <Kicker color={colors.green}>{t('On Vigas')}</Kicker>
            <T f="serif" size={26} lh={1.1} color={colors.green}>
              {perMillion(m.inputPerMillionMicros)}
            </T>
            <T f="mono" size={12} color={colors.ink2}>
              {t('{price} output', { price: perMillion(m.outputPerMillionMicros) })}
            </T>
          </View>
        </View>
        <T size={12} color={colors.ink3}>
          {t('Per million tokens, input and output.')}
        </T>
        <View style={styles.actions}>
          <PillButton
            label={t('Try in chat')}
            flex
            onPress={() => router.navigate({ pathname: '/chat', params: { model: m.id, t: navStamp() } })}
          />
          <PillButton label={t('All deals')} variant="outline" flex onPress={() => router.push('/deals')} />
        </View>
      </Animated.View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  flex: { flex: 1, minWidth: 0 },
  struck: { textDecorationLine: 'line-through' },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: colors.greenSoft,
  },
  showcase: { gap: 12 },
  bleed: { marginHorizontal: -18 },
  chips: { flexDirection: 'row', gap: 8, paddingHorizontal: 18 },
  chip: {
    height: 40,
    maxWidth: 230,
    borderRadius: 20,
    paddingStart: 6,
    paddingEnd: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: colors.line2,
    backgroundColor: colors.surface,
  },
  chipOn: { borderColor: colors.green, backgroundColor: colors.raised },
  chipName: { flexShrink: 1 },
  compare: {
    borderRadius: 24,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 16,
    gap: 14,
  },
  compareHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cols: { flexDirection: 'row', gap: 10 },
  col: { flex: 1, borderRadius: 16, padding: 12, gap: 4 },
  colList: { backgroundColor: colors.bg2 },
  colOurs: { backgroundColor: colors.greenSoft, borderWidth: 1, borderColor: colors.green },
  actions: { flexDirection: 'row', gap: 10 },
}));
