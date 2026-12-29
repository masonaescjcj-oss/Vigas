import { LEADERBOARD_CATEGORIES, type LeaderboardCategory, type LeaderboardEntry, type ModelListItem } from '@vigas/core';
import { router, useScrollToTop } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, ScrollView, Share, View, type ScrollViewInstance } from 'react-native';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';

import { IconPill, Kicker, MakerTile, PillIcon, TopBar } from '@/components/chrome';
import { Icon, type IconName } from '@/components/icons';
import { FlutedPillar, pillarTone } from '@/components/pillars';
import { PressableScale } from '@/components/pressable';
import { Refresher } from '@/components/screen';
import { Sheet } from '@/components/sheet';
import { Skeleton, SkeletonRow } from '@/components/skeleton';
import { OfflineNote } from '@/components/states';
import { Span, T } from '@/components/text';
import { DOCK_CLEARANCE } from '@/components/tab-bar';
import { useI18n } from '@/i18n';
import { api, SITE_URL } from '@/lib/api';
import { agoLabel, intl, navStamp, pct, priceLine, roman, welcomeCreditWorks } from '@/lib/format';
import { fallbackLeaderboard } from '@/lib/fallback';
import { useFeaturedModels, useModels } from '@/lib/models';
import { useRemote } from '@/lib/remote';
import { makeStyles, useTheme } from '@/theme';

type SortKey = 'win' | 'score' | 'price';

const CAT_ICONS: Partial<Record<LeaderboardCategory, IconName>> = {
  overall: 'spark',
  coding: 'embed',
  webdev: 'globe',
  vision: 'eye',
  work: 'briefcase',
  text: 'news',
};

const SORTS: { id: SortKey; label: string }[] = [
  { id: 'win', label: 'Win share' },
  { id: 'score', label: 'Score' },
  { id: 'price', label: 'Price' },
];

const PODIUM_HEIGHTS = [132, 96, 70];

const openModel = (modelId: string) => router.push({ pathname: '/models', params: { focus: modelId } });
const tryModel = (modelId: string) => router.navigate({ pathname: '/chat', params: { model: modelId, t: navStamp() } });

export default function RanksScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const { t } = useI18n();
  const [cat, setCat] = useState<LeaderboardCategory>('overall');
  const [sort, setSort] = useState<SortKey>('win');
  const [howOpen, setHowOpen] = useState(false);
  const lb = useRemote(`lb:${cat}`, () => api.leaderboard(cat), { fallback: () => fallbackLeaderboard(cat) });
  const models = useModels();
  const featured = useFeaturedModels(3);
  const scrollRef = useRef<ScrollViewInstance>(null);
  useScrollToTop(scrollRef);

  const byId = new Map((models.data?.items ?? []).map((m) => [m.id, m]));
  const entries = lb.data?.entries ?? [];
  const podium = entries.slice(0, 3);
  const blended = (e: LeaderboardEntry) => {
    const m = byId.get(e.modelId);
    return m ? m.inputPerMillionMicros + m.outputPerMillionMicros : Number.MAX_SAFE_INTEGER;
  };
  const rest = [...entries.slice(3)].sort((a, b) =>
    sort === 'score' ? b.rating - a.rating : sort === 'price' ? blended(a) - blended(b) : b.winRate - a.winRate,
  );
  const catLabel = t(LEADERBOARD_CATEGORIES.find((c) => c.id === cat)?.label ?? 'Overall');
  // Best seller on the API that the podium doesn't already show.
  const seller = featured.find((m) => !podium.some((p) => p.modelId === m.id));
  const sellerRank = seller ? entries.find((e) => e.modelId === seller.id)?.rank : undefined;

  return (
    <View style={styles.root}>
      <TopBar
        right={
          <IconPill>
            <PillIcon
              icon="share"
              accessibilityLabel={t('Share leaderboard')}
              onPress={() =>
                void Share.share({ message: `${t('Vigas Ranks')} — ${catLabel}\n${SITE_URL}/leaderboard` }).catch(() => undefined)
              }
            />
            <PillIcon icon="infoCircle" accessibilityLabel={t('How we rank')} onPress={() => setHowOpen(true)} />
          </IconPill>
        }
      />

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={<Refresher refreshing={lb.refreshing} onRefresh={() => void lb.refresh()} />}
      >
        <Animated.View entering={FadeInDown.duration(340)} style={styles.hero}>
          <Kicker live>{lb.data ? t('Vigas ranks · updated {ago}', { ago: agoLabel(lb.data.updatedAt) }) : t('Vigas ranks')}</Kicker>
          <T f="serif" size={44} lh={0.98} ls={-0.02} accessibilityRole="header">
            {t('Measuring AI') + '\n' + t('in the ')}
            <Span f="serifItalic" color={colors.sand}>
              {t('real world.')}
            </Span>
          </T>
          {lb.data ? (
            <T size={13} color={colors.ink2}>
              <T f="monoSemi" size={20} color={colors.ink}>
                {intl(lb.data.totalSessions)}
              </T>
              {'  ' + t('sessions ranked')}
            </T>
          ) : null}
        </Animated.View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.cats}>
          {LEADERBOARD_CATEGORIES.map((c) => {
            const on = c.id === cat;
            return (
              <Pressable
                key={c.id}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                onPress={() => setCat(c.id)}
                style={[styles.cat, on && styles.catOn]}
              >
                {CAT_ICONS[c.id] ? <IconGlyph name={CAT_ICONS[c.id]!} on={on} /> : null}
                <T f="sansMedium" size={14} lh={1.2} color={on ? colors.ink : colors.ink2}>
                  {t(c.label)}
                </T>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.podiumCard}>
          <View style={styles.podiumHead}>
            <T f="serif" size={26} lh={1.1} accessibilityRole="header">
              {t('The podium') + ' · '}
              <Span f="serifItalic" color={colors.sand}>
                {catLabel}
              </Span>
            </T>
            <T f="mono" size={11} color={colors.ink3}>
              {t('WIN SHARE')}
            </T>
          </View>
          {podium.length === 3 ? (
            <View style={styles.podium}>
              {[1, 0, 2].map((i) => (
                <PodiumPlace key={podium[i]!.modelId} entry={podium[i]!} place={i} />
              ))}
            </View>
          ) : (
            <Skeleton height={260} radius={16} />
          )}
        </View>

        <View style={styles.listHead}>
          <T f="serif" size={24} lh={1.1} accessibilityRole="header">
            {t('Full ranking')}
          </T>
          <View accessibilityRole="radiogroup" style={styles.sorts}>
            {SORTS.map((s) => (
              <Pressable
                key={s.id}
                accessibilityRole="radio"
                accessibilityState={{ checked: sort === s.id }}
                onPress={() => setSort(s.id)}
                style={[styles.sort, sort === s.id && styles.sortOn]}
              >
                <T f="sansMedium" size={12} lh={1.2} color={sort === s.id ? colors.ink : colors.ink2}>
                  {t(s.label)}
                </T>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.table}>
          {lb.pending && entries.length === 0
            ? [0, 1, 2, 3].map((i) => (
                <View key={i} style={styles.rowPad}>
                  <SkeletonRow square={32} />
                </View>
              ))
            : rest.map((e) => <RankRow key={e.modelId} entry={e} model={byId.get(e.modelId)} />)}
          {seller ? <SellerRow model={seller} rank={sellerRank} /> : null}
        </View>
        <T f="mono" size={11} lh={1.5} color={colors.ink3}>
          {t('Price = $ per 1M input / output tokens on Vigas.')}
        </T>

        {lb.offline && lb.error ? <OfflineNote onRetry={() => void lb.refresh()} /> : null}
      </ScrollView>

      <Sheet visible={howOpen} onClose={() => setHowOpen(false)} title={t('How we rank')}>
        <View style={styles.how}>
          <T size={15} lh={1.55} color={colors.ink2}>
            {t(
              'Ranks come from real sessions on Vigas: when people compare two answers, the one they keep wins. We fit a Bradley–Terry model to those wins, so a model’s score reflects who it beat, not only how often it won.',
            )}
          </T>
          <T size={15} lh={1.55} color={colors.ink2}>
            {t(
              'Win share is the percent of comparisons a model won in this category. Prices are what you pay per million tokens through the Vigas API.',
            )}
          </T>
        </View>
      </Sheet>
    </View>
  );
}

function IconGlyph({ name, on }: { name: IconName; on: boolean }) {
  const { colors } = useTheme();
  return <Icon name={name} size={15} color={on ? colors.ink : colors.ink2} />;
}

function PodiumPlace({ entry, place }: { entry: LeaderboardEntry; place: number }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const tone = pillarTone(place, colors);
  const { t } = useI18n();
  return (
    <PressableScale
      accessibilityLabel={t('Place {n}: {name}, {pct} win share', { n: place + 1, name: entry.name, pct: pct(entry.winRate, 2) })}
      onPress={() => openModel(entry.modelId)}
      style={styles.place}
    >
      <MakerTile org={entry.org} size={40} />
      <T f="serif" size={18} lh={1.1} align="center" numberOfLines={2} style={styles.placeName}>
        {entry.name}
      </T>
      <T f="mono" size={10} color={colors.ink3} numberOfLines={1}>
        {entry.org} · {Math.round(entry.rating)}
      </T>
      <T f="serif" size={28} lh={1} color={tone.value} style={styles.placePct}>
        {pct(entry.winRate, 2)}
      </T>
      <FlutedPillar height={PODIUM_HEIGHTS[place] ?? 70} fill={tone.fill} groove={tone.groove} delay={place * 90} />
      <View style={styles.plinth}>
        <T f="serif" size={28} lh={1} color={tone.value}>
          {roman(place + 1)}
        </T>
      </View>
    </PressableScale>
  );
}

function RankRow({ entry, model }: { entry: LeaderboardEntry; model?: ModelListItem }) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const styles = useStyles();
  return (
    <Animated.View layout={LinearTransition.duration(220)} style={styles.row}>
      <T f="serif" size={20} lh={1} color={colors.ink2} style={styles.rowNum}>
        {roman(entry.rank)}
      </T>
      <MakerTile org={entry.org} size={32} />
      <View style={styles.flex}>
        <T f="sansSemi" size={14} numberOfLines={1}>
          {entry.name}
        </T>
        <T f="mono" size={11} color={colors.ink2} numberOfLines={1}>
          {pct(entry.winRate, 2)} ·{' '}
          <T f="mono" size={11} color={colors.sand}>
            {model ? priceLine(model) : t('not on API')}
          </T>
        </T>
      </View>
      {model ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('{name} API price', { name: entry.name })}
          onPress={() => openModel(entry.modelId)}
          style={styles.apiBtn}
        >
          <T f="mono" size={11} lh={1.2}>
            API
          </T>
        </Pressable>
      ) : null}
    </Animated.View>
  );
}

/** "Most used on Vigas API": a best seller can sit far down the board, so it gets its own row. */
function SellerRow({ model, rank }: { model: ModelListItem; rank?: number }) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const styles = useStyles();
  return (
    <View style={styles.seller}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('Most used on Vigas API: {name}', { name: model.name })}
        onPress={() => openModel(model.id)}
        style={styles.sellerMain}
      >
        <View style={styles.sellerIndent}>
          <MakerTile org={model.org} size={32} />
        </View>
        <View style={styles.flex}>
          <T f="monoMedium" size={10} ls={0.12} color={colors.orangeText} numberOfLines={1}>
            {t('MOST USED ON VIGAS API')}
            {rank ? ` · #${rank}` : ''}
          </T>
          <T f="sansSemi" size={14} numberOfLines={1}>
            {model.name}
          </T>
          <T f="mono" size={11} color={colors.ink2} numberOfLines={1}>
            {priceLine(model)}
            {welcomeCreditWorks(model.id) ? ` · ${t('welcome credit OK')}` : ''}
          </T>
        </View>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('Try {name} in chat', { name: model.name })}
        onPress={() => tryModel(model.id)}
        style={styles.tryBtn}
      >
        <T f="sansSemi" size={12} lh={1.2} color={colors.onOrange}>
          {t('Try')}
        </T>
      </Pressable>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  root: { flex: 1, backgroundColor: colors.bg },
  scroll: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: DOCK_CLEARANCE, gap: 16 },
  flex: { flex: 1, minWidth: 0 },
  hero: { gap: 10 },
  bleed: { marginHorizontal: -16, flexGrow: 0 },
  cats: { paddingHorizontal: 16, gap: 6 },
  cat: { height: 40, paddingHorizontal: 13, borderRadius: 11, flexDirection: 'row', alignItems: 'center', gap: 7 },
  catOn: { backgroundColor: colors.raised, borderWidth: 1, borderColor: colors.line2 },
  podiumCard: {
    borderRadius: 26,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    paddingTop: 18,
    paddingHorizontal: 12,
    overflow: 'hidden',
  },
  podiumHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    paddingHorizontal: 4,
    marginBottom: 16,
    gap: 8,
  },
  podium: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  place: { flex: 1, minWidth: 0, alignItems: 'center' },
  placeName: { marginTop: 8 },
  placePct: { marginTop: 6, marginBottom: 10 },
  plinth: {
    alignSelf: 'stretch',
    height: 48,
    marginTop: 3,
    backgroundColor: colors.raised,
    borderTopWidth: 1,
    borderTopColor: colors.line2,
    borderTopStartRadius: 6,
    borderTopEndRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  sorts: { flexDirection: 'row', borderWidth: 1, borderColor: colors.line2, borderRadius: 11, padding: 3, backgroundColor: colors.bg2 },
  sort: { height: 30, paddingHorizontal: 10, borderRadius: 8, justifyContent: 'center' },
  sortOn: { backgroundColor: colors.strong },
  table: { borderRadius: 22, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' },
  rowPad: { padding: 12 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  rowNum: { width: 34 },
  apiBtn: { height: 32, paddingHorizontal: 11, borderRadius: 16, borderWidth: 1, borderColor: colors.line2, justifyContent: 'center' },
  seller: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 14,
    paddingHorizontal: 12,
    backgroundColor: colors.orangeSoft,
  },
  sellerMain: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10 },
  sellerIndent: { marginStart: 34 },
  tryBtn: { height: 32, paddingHorizontal: 12, borderRadius: 16, backgroundColor: colors.orange, justifyContent: 'center' },
  how: { gap: 12, paddingBottom: 12 },
}));
