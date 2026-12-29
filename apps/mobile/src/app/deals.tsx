import { router } from 'expo-router';
import { FlatList, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackButton, Headline, Kicker, TopBar } from '@/components/chrome';
import { DealPriceLine, SavingsBadge } from '@/components/deal-price';
import { Icon } from '@/components/icons';
import { OrgMonogram } from '@/components/monogram';
import { PressableScale } from '@/components/pressable';
import { Refresher } from '@/components/screen';
import { EmptyState } from '@/components/states';
import { T } from '@/components/text';
import { useI18n } from '@/i18n';
import { useDeals, type DealView } from '@/lib/deals';
import { navStamp } from '@/lib/format';
import { useModels } from '@/lib/models';
import { makeStyles, useTheme } from '@/theme';

/** Every model sold below its list price (set at /admin/app), biggest saving first. */
export default function DealsScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const models = useModels();
  const { t } = useI18n();
  const deals = [...useDeals()].sort((a, b) => b.pct - a.pct);
  const best = deals[0]?.pct ?? 0;

  return (
    <View style={styles.root}>
      <TopBar left={<BackButton />} />
      <FlatList
        data={deals}
        keyExtractor={(d) => d.model.id}
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 32 }]}
        refreshControl={<Refresher refreshing={models.refreshing} onRefresh={() => void models.refresh()} />}
        ListHeaderComponent={
          <View style={styles.hero}>
            <Kicker live>{t('Deals · {n} models', { n: deals.length })}</Kicker>
            <Headline lead={t('Same models,') + '\n'} em={best > 0 ? t('up to {n}% less.', { n: best }) : t('for less.')} size={40} />
            <T size={14} lh={1.5} color={colors.ink2}>
              {t('The struck price is what the same model costs elsewhere. Vigas bills the green price, per million tokens.')}
            </T>
          </View>
        }
        renderItem={({ item, index }) => <DealRow deal={item} index={index} />}
        ListEmptyComponent={<EmptyState title={t('No deals right now')} body={t('Check back soon: new deals show up here first.')} />}
      />
    </View>
  );
}

function DealRow({ deal, index }: { deal: DealView; index: number }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { t } = useI18n();
  const m = deal.model;
  return (
    <Animated.View entering={index < 10 ? FadeInDown.duration(320).delay(index * 40) : undefined}>
      <PressableScale
        accessibilityLabel={t('{name}, save {n}%', { name: m.name, n: deal.pct })}
        accessibilityHint={t('Opens a chat with this model')}
        onPress={() => router.navigate({ pathname: '/chat', params: { model: m.id, t: navStamp() } })}
        style={styles.row}
      >
        <OrgMonogram org={m.org} size={46} radius={14} />
        <View style={styles.flex}>
          <View style={styles.nameRow}>
            <T f="sansSemi" size={15} numberOfLines={1} style={styles.shrink}>
              {m.name}
            </T>
            {deal.label ? (
              <T f="monoMedium" size={10} color={colors.orangeText} numberOfLines={1} style={styles.tag}>
                {deal.label}
              </T>
            ) : null}
          </View>
          <DealPriceLine deal={deal} size={13} stacked />
        </View>
        <SavingsBadge pct={deal.pct} size={13} />
        <Icon name="chevronRight" size={18} color={colors.ink3} />
      </PressableScale>
    </Animated.View>
  );
}

const useStyles = makeStyles((colors) => ({
  root: { flex: 1, backgroundColor: colors.bg },
  list: { paddingHorizontal: 18, gap: 10 },
  hero: { gap: 10, paddingTop: 6, paddingBottom: 12 },
  flex: { flex: 1, minWidth: 0, gap: 4 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 20,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 12,
  },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  shrink: { flexShrink: 1 },
  tag: { flexShrink: 0, maxWidth: 110 },
}));
