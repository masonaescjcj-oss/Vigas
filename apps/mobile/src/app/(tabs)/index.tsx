import { AUTO_MODEL_ID, type LeaderboardEntry, type ModelListItem } from '@vigas/core';
import { router, useScrollToTop, type Href } from 'expo-router';
import { useRef } from 'react';
import { Pressable, ScrollView, View, type ScrollViewInstance } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { CopyRow, Headline, IconPill, Kicker, MakerTile, PillButton, PillIcon, SectionTitle, TopBar } from '@/components/chrome';
import { DealPriceLine, DealsShowcase } from '@/components/deal-price';
import { Icon } from '@/components/icons';
import { PressableScale } from '@/components/pressable';
import { Refresher } from '@/components/screen';
import { Skeleton } from '@/components/skeleton';
import { OfflineNote } from '@/components/states';
import { T } from '@/components/text';
import { DOCK_CLEARANCE } from '@/components/tab-bar';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { useAppConfig, useUpdateState } from '@/lib/app-config';
import { copyText } from '@/lib/copy';
import { useDealFor, useDeals } from '@/lib/deals';
import { dismiss, useDismissed } from '@/lib/dismissed';
import { fallbackHome } from '@/lib/fallback';
import { navStamp, pct, priceLine, usd, welcomeCreditWorks } from '@/lib/format';
import { useFeaturedModels, useModels } from '@/lib/models';
import { useRemote } from '@/lib/remote';
import { useSession } from '@/lib/session';
import { useWallet } from '@/lib/wallet';
import { makeStyles, useTheme } from '@/theme';

const API_BASE = 'https://vigas.app/api/v1';

const openChat = (model?: string) => router.navigate({ pathname: '/chat', params: { model: model ?? '', t: navStamp() } });
const enter = (i: number) => FadeInDown.duration(360).delay(30 + i * 45);

export default function HomeScreen() {
  const styles = useStyles();
  const home = useRemote('home', () => api.home(), { fallback: fallbackHome });
  const models = useModels();
  const wallet = useWallet();
  const config = useAppConfig();
  const { t } = useI18n();
  const scrollRef = useRef<ScrollViewInstance>(null);
  useScrollToTop(scrollRef);

  const count = models.data?.items.length ?? 0;
  const leader = home.data?.topAgents[0];
  const deals = useDeals();

  return (
    <View style={styles.root}>
      <TopBar
        right={
          <IconPill>
            <PillIcon
              icon="search"
              accessibilityLabel={t('Search news and tools')}
              onPress={() => router.navigate({ pathname: '/explore', params: { focus: '1', t: navStamp() } })}
            />
            <PillIcon icon="stack" accessibilityLabel={t('Models and API prices')} onPress={() => router.push('/models')} />
          </IconPill>
        }
      />

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <Refresher
            refreshing={home.refreshing || wallet.refreshing}
            onRefresh={() => {
              void home.refresh();
              void models.refresh();
              void wallet.refresh();
            }}
          />
        }
      >
        <Animated.View entering={enter(0)} style={styles.hero}>
          <Kicker live>{count > 0 ? t('Vigas API · {n} models', { n: count }) : t('Vigas API')}</Kicker>
          <Headline lead={t('Every model,') + ' '} em={t('one key.')} size={30} oneLine />
        </Animated.View>

        {config.features.chat ? (
          <Animated.View entering={enter(1)}>
            <AskBar />
          </Animated.View>
        ) : null}

        <Announcement />
        <UpdateNote />

        <Animated.View entering={enter(2)}>
          <CreditsCard />
        </Animated.View>

        {deals.length > 0 ? (
          <Animated.View entering={enter(3)} style={styles.block}>
            <SectionTitle lead={t('Today’s ')} em={t('deals')} action={t('See all')} onAction={() => router.push('/deals')} />
            <DealsShowcase deals={deals} />
          </Animated.View>
        ) : null}

        <Animated.View entering={enter(4)} style={styles.block}>
          <SectionTitle lead={t('Most used ')} em={t('on the API')} action={t('All prices')} onAction={() => router.push('/models')} />
          <PopularRow />
        </Animated.View>

        {config.features.ranks ? (
          <Animated.View entering={enter(5)}>
            {leader ? <LeaderTeaser leader={leader} /> : home.pending ? <Skeleton height={68} radius={20} /> : null}
          </Animated.View>
        ) : null}

        {home.offline && home.error ? <OfflineNote onRetry={() => void home.refresh()} /> : null}
      </ScrollView>
    </View>
  );
}

function AskBar() {
  const { colors } = useTheme();
  const styles = useStyles();
  const { defaultChatModel } = useAppConfig();
  const model = defaultChatModel || AUTO_MODEL_ID;
  const { t } = useI18n();
  return (
    <PressableScale accessibilityLabel={t('Ask Vigas anything')} onPress={() => openChat(model)} style={styles.ask} haptic="tap">
      <T size={15} color={colors.ink2} style={styles.flex}>
        {t('Ask Vigas anything…')}
      </T>
      <View style={styles.askModel}>
        <T f="mono" size={12} lh={1.2}>
          {model === AUTO_MODEL_ID ? 'auto' : (model.split('/').pop() ?? model)}
        </T>
      </View>
      <View style={styles.askGo}>
        <Icon name="arrowUp" size={18} color={colors.bg} strokeWidth={2.2} />
      </View>
    </PressableScale>
  );
}

function Announcement() {
  const { colors } = useTheme();
  const styles = useStyles();
  const { announcement } = useAppConfig();
  const { t, lang } = useI18n();
  const closed = useDismissed(`ann:${announcement.id}`);
  const text = (announcement.text[lang] || announcement.text.en).trim();
  if (!announcement.enabled || !text || closed) return null;
  const tone = announcement.tone === 'warning' ? colors.sand : announcement.tone === 'success' ? colors.green : colors.orangeText;
  const route = announcement.route;
  return (
    <Animated.View entering={FadeInDown.duration(300)} style={styles.announce}>
      <View style={[styles.announceDot, { backgroundColor: tone }]} />
      <Pressable
        accessibilityRole={route ? 'link' : 'text'}
        disabled={!route}
        onPress={() => route && router.push(route as Href)}
        style={styles.flex}
      >
        <T size={14} lh={1.4}>
          {text}
          {route ? (
            <T size={14} color={tone}>
              {'  →'}
            </T>
          ) : null}
        </T>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('Dismiss')}
        hitSlop={10}
        onPress={() => dismiss(`ann:${announcement.id}`)}
      >
        <Icon name="close" size={16} color={colors.ink3} />
      </Pressable>
    </Animated.View>
  );
}

function UpdateNote() {
  const { colors } = useTheme();
  const styles = useStyles();
  const state = useUpdateState();
  const { latestAppVersion } = useAppConfig();
  const closed = useDismissed(`update:${latestAppVersion}`);
  const { t } = useI18n();
  if (state !== 'available' || closed) return null;
  return (
    <View style={styles.announce}>
      <Icon name="arrowUp" size={16} color={colors.green} />
      <T size={13.5} style={styles.flex}>
        {t('Vigas {version} is available in the store.', { version: latestAppVersion })}
      </T>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('Dismiss')}
        hitSlop={10}
        onPress={() => dismiss(`update:${latestAppVersion}`)}
      >
        <Icon name="close" size={16} color={colors.ink3} />
      </Pressable>
    </View>
  );
}

/** Balance and the first key. No top-up: credits are managed on the website (store rules). */
function CreditsCard() {
  const { colors } = useTheme();
  const styles = useStyles();
  const { token } = useSession();
  const wallet = useWallet();
  const { t } = useI18n();

  if (!token) {
    return (
      <View style={styles.card}>
        <Kicker>{t('One key · every model')}</Kicker>
        <T f="serif" size={30} lh={1.08}>
          {t('Get your API key')}
        </T>
        <T size={14} lh={1.45} color={colors.ink2}>
          {t('Sign in to see your balance and keys. New accounts get welcome credit for selected models.')}
        </T>
        <PillButton label={t('Sign in')} variant="ink" onPress={() => router.push('/sign-in')} />
      </View>
    );
  }

  const w = wallet.data;
  return (
    <View style={styles.card}>
      <View style={styles.rowBetween}>
        <View>
          <Kicker>{t('Credits')}</Kicker>
          {w ? (
            <T f="serif" size={44} lh={1.05}>
              {usd(w.balanceMicros)}
            </T>
          ) : (
            <Skeleton width={140} height={44} radius={10} />
          )}
        </View>
        <PillButton label={t('Usage')} variant="outline" height={40} onPress={() => router.navigate('/wallet')} />
      </View>
      {w ? (
        <T size={13} color={colors.ink2}>
          {w.keys.length === 0
            ? t('No API keys yet — create one in Wallet.')
            : t(w.keys.length === 1 ? '{n} API key · {amount} this month' : '{n} API keys · {amount} this month', {
                n: w.keys.length,
                amount: usd(w.keys.reduce((s, k) => s + k.spentThisMonthMicros, 0)),
              })}
        </T>
      ) : null}
      <CopyRow icon="keyRound" value={API_BASE} onCopy={() => void copyText(API_BASE, 'Base URL copied')} />
    </View>
  );
}

function PopularRow() {
  const styles = useStyles();
  const featured = useFeaturedModels(6);
  if (featured.length === 0) {
    return (
      <View style={styles.popularRow}>
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} width={150} height={112} radius={20} />
        ))}
      </View>
    );
  }
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.popularRow} style={styles.bleed}>
      {featured.map((m) => (
        <PopularCard key={m.id} model={m} />
      ))}
    </ScrollView>
  );
}

function PopularCard({ model }: { model: ModelListItem }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { t } = useI18n();
  const deal = useDealFor(model.id);
  const welcome = welcomeCreditWorks(model.id);
  const tag = deal ? t('−{n}%', { n: deal.pct }) : welcome ? t('Welcome OK') : model.priceChange24h < 0 ? t('Price drop') : '';
  return (
    <PressableScale
      accessibilityLabel={t('{name}, {price} per million tokens', { name: model.name, price: priceLine(model) })}
      onPress={() => router.push({ pathname: '/models', params: { focus: model.id } })}
      style={styles.popular}
    >
      <View style={styles.rowBetween}>
        <MakerTile org={model.org} size={32} />
        {tag ? (
          <T size={11} color={welcome || deal ? colors.green : colors.orangeText}>
            {tag}
          </T>
        ) : null}
      </View>
      <T f="sansSemi" size={14} lh={1.2} numberOfLines={2}>
        {model.name}
      </T>
      {deal ? (
        <DealPriceLine deal={deal} size={11} />
      ) : (
        <T f="mono" size={12} color={colors.ink2} numberOfLines={1}>
          {priceLine(model)}
        </T>
      )}
    </PressableScale>
  );
}

function LeaderTeaser({ leader }: { leader: LeaderboardEntry }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { t } = useI18n();
  return (
    <PressableScale
      accessibilityLabel={t('Leaderboard: {name} leads', { name: leader.name })}
      onPress={() => router.navigate('/ranks')}
      style={styles.leader}
    >
      <T f="serif" size={30} lh={1} color={colors.orangeText} style={styles.leaderNum}>
        I
      </T>
      <View style={styles.flex}>
        <Kicker>{t('Leaderboard · overall')}</Kicker>
        <T f="sansSemi" size={15} numberOfLines={1}>
          {t('{name} leads', { name: leader.name })}
        </T>
      </View>
      <T f="serif" size={26} lh={1} color={colors.orangeText}>
        {pct(leader.winRate, 2)}
      </T>
    </PressableScale>
  );
}

const useStyles = makeStyles((colors) => ({
  root: { flex: 1, backgroundColor: colors.bg },
  scroll: { paddingHorizontal: 18, paddingTop: 14, paddingBottom: DOCK_CLEARANCE, gap: 16 },
  flex: { flex: 1, minWidth: 0 },
  hero: { gap: 10 },
  block: { gap: 10 },
  ask: {
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingStart: 18,
    paddingEnd: 8,
  },
  askModel: { height: 30, paddingHorizontal: 10, borderRadius: 15, backgroundColor: colors.raised, justifyContent: 'center' },
  askGo: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  announce: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 18,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  announceDot: { width: 8, height: 8, borderRadius: 4 },
  card: { borderRadius: 24, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, padding: 16, gap: 12 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  bleed: { marginHorizontal: -18 },
  popularRow: { flexDirection: 'row', gap: 10, paddingHorizontal: 18 },
  popular: { width: 150, borderRadius: 20, backgroundColor: colors.surface, padding: 12, gap: 8 },
  leader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 20,
    backgroundColor: colors.surface,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  leaderNum: { width: 26 },
}));
