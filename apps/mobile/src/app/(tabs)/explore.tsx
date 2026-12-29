import { NEWS_CATEGORIES, TOOL_CATEGORIES, type NewsCategory, type NewsListItem, type ToolCategory, type ToolItem } from '@vigas/core';
import { router, useLocalSearchParams, useScrollToTop } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, TextInput, View, type TextInputInstance } from 'react-native';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ChipRow } from '@/components/chips';
import { Icon } from '@/components/icons';
import { IconPill, PillIcon, TopBar } from '@/components/chrome';
import { ToolMark } from '@/components/monogram';
import { NewsCover } from '@/components/news-cover';
import { IconButton, PressableScale } from '@/components/pressable';
import { Refresher, StatusScrim } from '@/components/screen';
import { Segmented } from '@/components/segmented';
import { SkeletonRow } from '@/components/skeleton';
import { EmptyState, OfflineNote } from '@/components/states';
import { Heading, Span, T } from '@/components/text';
import { DOCK_CLEARANCE } from '@/components/tab-bar';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { fallbackNews } from '@/lib/fallback';
import { agoLabel, intl, shortTitle } from '@/lib/format';
import { useRemote } from '@/lib/remote';
import { useTools, useToolVote } from '@/lib/tools';
import { GUTTER, makeStyles, useTheme, withAlpha } from '@/theme';

type Seg = 'news' | 'tools';
type Row = { kind: 'tool'; tool: ToolItem } | { kind: 'news'; item: NewsListItem };
type VoteState = { voted: boolean; votes: number };

const SEGMENTS = [
  { id: 'news', label: 'News' },
  { id: 'tools', label: 'Tools' },
] as const;

const TOOL_CHIPS: { id: 'All' | ToolCategory; label: string }[] = [
  { id: 'All', label: 'All' },
  ...TOOL_CATEGORIES.map((c) => ({ id: c, label: c })),
];
const NEWS_CHIPS: { id: 'All' | NewsCategory; label: string }[] = [
  { id: 'All', label: 'All' },
  ...NEWS_CATEGORIES.map((c) => ({ id: c, label: c })),
];

export default function ExploreScreen() {
  const { colors } = useTheme();
  const i18n = useI18n();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ seg?: string; focus?: string; t?: string }>();

  const [seg, setSeg] = useState<Seg>(params.seg === 'news' ? 'news' : 'tools');
  const [query, setQuery] = useState('');
  const [toolCat, setToolCat] = useState<'All' | ToolCategory>('All');
  const [newsCat, setNewsCat] = useState<'All' | NewsCategory>('All');

  // Deep links from Home / Menu ("See all", search) re-select News or Tools each time they're followed.
  const [lastNav, setLastNav] = useState(params.t);
  if (params.t !== lastNav) {
    setLastNav(params.t);
    if (params.seg === 'news' || params.seg === 'tools') setSeg(params.seg);
  }

  const inputRef = useRef<TextInputInstance>(null);
  useEffect(() => {
    if (!params.focus || !params.t) return;
    const id = setTimeout(() => inputRef.current?.focus(), 320);
    return () => clearTimeout(id);
  }, [params.focus, params.t]);

  const listRef = useRef<FlatList<Row>>(null);
  useScrollToTop(listRef);

  const news = useRemote('news', () => api.news({ limit: 50 }), { fallback: fallbackNews });
  const tools = useTools();
  const vote = useToolVote();
  const active = seg === 'tools' ? tools : news;

  const q = query.trim().toLowerCase();
  const voteOf = (t: ToolItem): VoteState => ({ voted: !!t.voted, votes: t.votes });
  const openTool = (t: ToolItem) => router.push({ pathname: '/tools/[slug]', params: { slug: t.slug } });

  const allTools = tools.data?.items ?? [];
  const toolRows: Row[] = allTools
    .filter(
      (t) => (toolCat === 'All' || t.category === toolCat) && (!q || `${t.name} ${t.tagline} ${t.category}`.toLowerCase().includes(q)),
    )
    .map((tool) => ({ kind: 'tool', tool }));
  const newsRows: Row[] = (news.data?.items ?? [])
    .filter((n) => (newsCat === 'All' || n.category === newsCat) && (!q || `${n.title} ${n.dek} ${n.category}`.toLowerCase().includes(q)))
    .map((item) => ({ kind: 'news', item }));

  const rows = seg === 'tools' ? toolRows : newsRows;
  const trending = [...allTools].sort((a, b) => b.votes - a.votes).slice(0, 3);
  const showTrending = seg === 'tools' && !q && toolCat === 'All' && trending.length > 0;

  const searchPlaceholder =
    seg === 'tools'
      ? allTools.length
        ? i18n.t('Search {n} tools', { n: intl(allTools.length) })
        : i18n.t('Search tools')
      : i18n.t('Search AI news');

  const header = (
    <View>
      <TopBar
        title={i18n.t('Explore')}
        right={
          <IconPill>
            <PillIcon icon="stack" accessibilityLabel={i18n.t('Tools directory')} onPress={() => router.push('/tools')} />
          </IconPill>
        }
      />
      <View style={styles.head}>
        <Segmented
          options={SEGMENTS.map((s) => ({ ...s, label: i18n.t(s.label) }))}
          value={seg}
          onChange={(s) => setSeg(s)}
          accessibilityLabel={i18n.t('Section')}
          pad={4}
          style={styles.segments}
        />
        <View style={styles.search}>
          <Icon name="search" size={20} color={colors.ink3} />
          <TextInput
            ref={inputRef}
            value={query}
            onChangeText={setQuery}
            placeholder={searchPlaceholder}
            placeholderTextColor={colors.ink3}
            accessibilityLabel={i18n.t('Search')}
            returnKeyType="search"
            autoCorrect={false}
            selectionColor={colors.orange}
            cursorColor={colors.orange}
            style={styles.input}
          />
          {query ? (
            <IconButton
              icon="close"
              accessibilityLabel={i18n.t('Clear search')}
              size={40}
              iconSize={18}
              color={colors.ink2}
              onPress={() => setQuery('')}
            />
          ) : null}
        </View>
      </View>

      {seg === 'tools' ? (
        <ChipRow
          options={TOOL_CHIPS.map((c) => ({ ...c, label: i18n.t(c.label) }))}
          value={toolCat}
          onChange={(c) => setToolCat(c)}
          accessibilityLabel={i18n.t('Tool category')}
          style={styles.chips}
          height={38}
        />
      ) : (
        <ChipRow
          options={NEWS_CHIPS.map((c) => ({ ...c, label: i18n.t(c.label) }))}
          value={newsCat}
          onChange={(c) => setNewsCat(c)}
          accessibilityLabel={i18n.t('News category')}
          style={styles.chips}
          height={38}
        />
      )}

      {active.offline ? <OfflineNote style={styles.offline} onRetry={() => void active.refresh()} /> : null}

      {showTrending ? (
        <>
          <View style={styles.trendHead}>
            <Icon name="flame" size={18} color={colors.orange} />
            <Heading style={styles.flex}>{i18n.t('Trending this week')}</Heading>
            <Pressable accessibilityRole="link" hitSlop={10} onPress={() => router.push('/tools')}>
              <T size={13} color={colors.orangeText}>
                {i18n.t('Directory')}
              </T>
            </Pressable>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.trendRow}>
            {trending.map((t, k) => (
              <PressableScale
                key={t.slug}
                accessibilityLabel={i18n.t('Number {n} trending: {name}', { n: k + 1, name: t.name })}
                onPress={() => openTool(t)}
                style={[styles.trendCard, k === 0 && styles.trendFirst]}
              >
                <View style={styles.trendTop}>
                  <ToolMark tool={t} size={46} radius={13} />
                  <T f="serif" size={34} lh={1} color={k === 0 ? colors.orange : colors.pillar}>
                    {`0${k + 1}`}
                  </T>
                </View>
                <View>
                  <T f="sansSemi">{t.name}</T>
                  <T f="mono" size={12} color={colors.ink3}>
                    {i18n.t(t.category)} · ▲ {intl(voteOf(t).votes)}
                  </T>
                </View>
              </PressableScale>
            ))}
          </ScrollView>
        </>
      ) : null}

      {seg === 'tools' ? (
        <Heading style={styles.allTools}>
          {q || toolCat !== 'All' ? i18n.t('{n} tools', { n: toolRows.length }) : i18n.t('All tools')}
        </Heading>
      ) : (
        <View style={styles.newsGap} />
      )}
    </View>
  );

  return (
    <View style={styles.root}>
      <Animated.FlatList
        ref={listRef}
        data={rows}
        keyExtractor={(r) => (r.kind === 'tool' ? `t:${r.tool.slug}` : `n:${r.item.slug}`)}
        ListHeaderComponent={header}
        renderItem={({ item, index }) =>
          item.kind === 'tool' ? (
            <ToolRow
              tool={item.tool}
              vote={voteOf(item.tool)}
              index={index}
              onVote={() => void vote(item.tool)}
              onOpen={() => openTool(item.tool)}
            />
          ) : (
            <NewsRow item={item.item} index={index} />
          )
        }
        itemLayoutAnimation={LinearTransition.duration(220)}
        ListEmptyComponent={
          active.pending ? (
            <View style={styles.pad}>
              {[0, 1, 2, 3, 4].map((i) => (
                <SkeletonRow key={i} square={seg === 'news' ? 64 : 48} />
              ))}
            </View>
          ) : (
            <EmptyState
              title={i18n.t('Nothing matches')}
              body={q ? i18n.t('No results for “{q}”.', { q: query.trim() }) : i18n.t('Pull to refresh.')}
            />
          )
        }
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <Refresher refreshing={active.refreshing} progressViewOffset={insets.top} onRefresh={() => void active.refresh()} />
        }
      />
      <StatusScrim />
    </View>
  );
}

function ToolRow({
  tool,
  vote,
  index,
  onVote,
  onOpen,
}: {
  tool: ToolItem;
  vote: VoteState;
  index: number;
  onVote: () => void;
  onOpen: () => void;
}) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const styles = useStyles();
  return (
    <Animated.View entering={index < 10 ? FadeInDown.duration(320).delay(index * 35) : undefined} style={styles.pad}>
      <View style={styles.toolRow}>
        <PressableScale accessibilityLabel={`${tool.name}: ${tool.tagline}`} onPress={onOpen} style={styles.toolMain} scaleTo={0.985}>
          <ToolMark tool={tool} size={48} radius={14} />
          <View style={styles.flex}>
            <T f="sansSemi">{tool.name}</T>
            <T size={13} lh={1.35} color={colors.ink2}>
              {tool.tagline}
            </T>
            <T f="mono" size={12} color={colors.ink3}>
              {t(tool.category)} · {t(tool.pricing)} · <Span color={colors.sand}>★ {tool.rating.toFixed(1)}</Span>
            </T>
          </View>
        </PressableScale>
        <UpvoteButton name={tool.name} vote={vote} onPress={onVote} />
      </View>
    </Animated.View>
  );
}

function UpvoteButton({ name, vote, onPress }: { name: string; vote: VoteState; onPress: () => void }) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const styles = useStyles();
  const on = vote.voted;
  return (
    <PressableScale
      accessibilityLabel={t('Upvote {name}', { name })}
      accessibilityState={{ selected: on }}
      onPress={onPress}
      scaleTo={0.9}
      style={[styles.upvote, on ? styles.upvoteOn : styles.upvoteOff]}
    >
      <Icon name="chevronUp" size={16} color={on ? colors.orangeText : colors.ink} />
      <T f="monoSemi" size={12} lh={1.2} color={on ? colors.orangeText : colors.ink}>
        {intl(vote.votes)}
      </T>
    </PressableScale>
  );
}

function NewsRow({ item, index }: { item: NewsListItem; index: number }) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const styles = useStyles();
  return (
    <Animated.View entering={index < 10 ? FadeInDown.duration(320).delay(index * 35) : undefined} style={styles.pad}>
      <PressableScale
        accessibilityRole="link"
        accessibilityLabel={item.title}
        onPress={() => router.push({ pathname: '/news/[slug]', params: { slug: item.slug } })}
        style={styles.newsRow}
        scaleTo={0.985}
      >
        <View style={styles.flex}>
          <T f="monoSemi" size={12} ls={0.08} color={colors.orange}>
            {t(item.category).toUpperCase()}{' '}
            <Span f="monoMedium" color={colors.ink3}>
              · {agoLabel(item.publishedAt)}
            </Span>
          </T>
          <T f="serif" size={20} lh={1.18} style={styles.newsTitle} numberOfLines={4}>
            {shortTitle(item.title)}
          </T>
        </View>
        <NewsCover cover={item.cover} imageUrl={item.imageUrl} variant="thumb" />
      </PressableScale>
    </Animated.View>
  );
}

const useStyles = makeStyles((colors) => ({
  root: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1, minWidth: 0 },
  pad: { paddingHorizontal: GUTTER },
  listContent: { paddingBottom: DOCK_CLEARANCE, flexGrow: 1 },
  head: { paddingHorizontal: GUTTER },
  segments: { marginTop: 8 },
  search: {
    marginTop: 12,
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingStart: 16,
    paddingEnd: 6,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line2,
  },
  input: {
    outlineWidth: 0,
    flex: 1,
    minWidth: 0,
    color: colors.ink,
    fontFamily: 'Inter_400Regular',
    fontSize: 16,
    paddingVertical: 0,
    height: 50,
  },
  chips: { marginTop: 14 },
  offline: { marginTop: 14 },
  trendHead: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 22, paddingBottom: 12, paddingHorizontal: GUTTER },
  trendRow: { paddingHorizontal: GUTTER, gap: 8 },
  trendCard: {
    width: 200,
    padding: 16,
    gap: 12,
    borderRadius: 20,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  trendFirst: { borderColor: withAlpha(colors.orange, 0.4) },
  trendTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  allTools: { marginTop: 24, marginBottom: 4, marginHorizontal: GUTTER },
  newsGap: { height: 16 },
  toolRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: colors.lineSoft,
  },
  toolMain: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12 },
  upvote: {
    width: 52,
    height: 56,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
  },
  upvoteOn: { borderColor: colors.orange, backgroundColor: colors.orangeSoft },
  upvoteOff: { borderColor: colors.line2, backgroundColor: 'transparent' },
  newsRow: {
    flexDirection: 'row',
    gap: 14,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: colors.lineSoft,
  },
  newsTitle: { marginTop: 5 },
}));
