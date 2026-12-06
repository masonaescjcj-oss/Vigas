import { AUTO_MODEL_ID, type ModelListItem } from '@vigas/core';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackButton, Headline, Kicker, MakerTile, PillButton } from '@/components/chrome';
import { Icon } from '@/components/icons';
import { Refresher } from '@/components/screen';
import { SkeletonRow } from '@/components/skeleton';
import { EmptyState, OfflineNote } from '@/components/states';
import { T } from '@/components/text';
import { copyText } from '@/lib/copy';
import { contextLabel, navStamp, perMillion, welcomeCreditWorks } from '@/lib/format';
import { useFeaturedModels, useModels } from '@/lib/models';
import { makeStyles, useTheme } from '@/theme';

type Filter = 'popular' | 'cheapest' | 'coding' | 'vision' | 'free';

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'popular', label: 'Popular' },
  { id: 'cheapest', label: 'Cheapest' },
  { id: 'coding', label: 'Coding' },
  { id: 'vision', label: 'Vision' },
  { id: 'free', label: 'Free' },
];

const blended = (m: ModelListItem) => m.inputPerMillionMicros + m.outputPerMillionMicros;

/** Models & API prices: every model on the Vigas API with its per-token price. */
export default function ModelsScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ focus?: string }>();
  const models = useModels();
  const featured = useFeaturedModels(12);
  const [filter, setFilter] = useState<Filter>('popular');
  const [query, setQuery] = useState('');

  const all = models.data?.items ?? [];
  const focusModel = params.focus ? all.find((m) => m.id === params.focus) : undefined;
  const pick = focusModel ?? featured[0];
  const featuredIds = new Set(featured.map((m) => m.id));

  const q = query.trim().toLowerCase();
  const list = all
    .filter((m) => !q || m.name.toLowerCase().includes(q) || m.id.toLowerCase().includes(q) || m.org.toLowerCase().includes(q))
    .filter((m) =>
      filter === 'coding' ? m.tags.includes('coding') : filter === 'vision' ? m.tags.includes('vision') : filter === 'free' ? !!m.isFree || m.tags.includes('free') : true,
    )
    .sort((a, b) => {
      if (filter === 'cheapest') return blended(a) - blended(b);
      if (filter === 'popular') return Number(featuredIds.has(b.id)) - Number(featuredIds.has(a.id)) || a.name.localeCompare(b.name);
      return a.name.localeCompare(b.name);
    });

  const header = (
    <View style={styles.header}>
      <View style={styles.hero}>
        <Kicker>{`API · OpenAI-compatible · ${all.length} models`}</Kicker>
        <Headline lead={'Pay per token,\n'} em="nothing more." size={42} />
        <T size={14} lh={1.5} color={colors.ink2}>
          One key works with every model below. Prices are per million input / output tokens.
        </T>
      </View>

      <View style={styles.search}>
        <Icon name="search" size={18} color={colors.ink2} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={`Search ${all.length || ''} models or IDs`}
          placeholderTextColor={colors.ink3}
          accessibilityLabel="Search models"
          autoCapitalize="none"
          autoCorrect={false}
          selectionColor={colors.orange}
          style={styles.searchInput}
        />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.filters}>
        {FILTERS.map((f) => {
          const on = f.id === filter;
          return (
            <Pressable
              key={f.id}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              onPress={() => setFilter(f.id)}
              style={[styles.filter, on && styles.filterOn]}
            >
              <T f="sansMedium" size={14} lh={1.2} color={on ? colors.ink : colors.ink2}>
                {f.label}
              </T>
            </Pressable>
          );
        })}
      </ScrollView>

      {pick && !q ? <PickCard model={pick} label={focusModel ? 'Selected model' : 'Vigas pick · most used'} /> : null}

      <View style={styles.tableHead}>
        <T f="monoMedium" size={10} ls={0.1} color={colors.ink3} style={styles.flex}>
          MODEL
        </T>
        <T f="monoMedium" size={10} ls={0.1} color={colors.ink3} style={styles.priceCol}>
          IN / OUT · 1M
        </T>
      </View>
    </View>
  );

  return (
    <View style={[styles.root, { paddingTop: insets.top + 10 }]}>
      <View style={styles.top}>
        <BackButton />
        <T f="serif" size={22} lh={1.1}>
          Models
        </T>
        <View style={styles.topSpacer} />
      </View>
      <FlatList
        data={list}
        keyExtractor={(m) => m.id}
        ListHeaderComponent={header}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshControl={<Refresher refreshing={models.refreshing} onRefresh={() => void models.refresh()} />}
        renderItem={({ item, index }) => <ModelRow model={item} first={index === 0} last={index === list.length - 1} />}
        ListEmptyComponent={
          models.pending ? (
            <View style={styles.rowsCard}>
              {[0, 1, 2, 3].map((i) => (
                <View key={i} style={styles.pad}>
                  <SkeletonRow square={30} />
                </View>
              ))}
            </View>
          ) : (
            <EmptyState title="No models match" body="Try another name, ID or filter." />
          )
        }
        ListFooterComponent={
          <View style={styles.footer}>
            <CodeSample modelId={pick?.id ?? AUTO_MODEL_ID} />
            {models.offline && models.error ? <OfflineNote onRetry={() => void models.refresh()} /> : null}
          </View>
        }
      />
    </View>
  );
}

function PickCard({ model, label }: { model: ModelListItem; label: string }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const stats = [
    { v: perMillion(model.inputPerMillionMicros), k: 'input · 1M' },
    { v: perMillion(model.outputPerMillionMicros), k: 'output · 1M' },
    { v: contextLabel(model.contextLength), k: 'context' },
  ];
  return (
    <View style={styles.pick}>
      <View style={styles.pickHead}>
        <MakerTile org={model.org} size={46} />
        <View style={styles.flex}>
          <T f="monoMedium" size={10} ls={0.14} upper color={colors.orangeText}>
            {label}
          </T>
          <T f="serif" size={26} lh={1.05} numberOfLines={2}>
            {model.name}
          </T>
        </View>
      </View>
      <View style={styles.stats}>
        {stats.map((s) => (
          <View key={s.k} style={styles.stat}>
            <T f="monoSemi" size={15}>
              {s.v}
            </T>
            <T size={11} color={colors.ink2}>
              {s.k}
            </T>
          </View>
        ))}
      </View>
      {welcomeCreditWorks(model.id) ? (
        <View style={styles.welcome}>
          <Icon name="check" size={16} color={colors.green} strokeWidth={2} />
          <T size={13} color={colors.green}>
            Your welcome credit works here
          </T>
        </View>
      ) : null}
      <View style={styles.pickActions}>
        <PillButton label="Copy ID" variant="outline" mono flex onPress={() => void copyText(model.id, 'Model ID copied')} />
        <PillButton
          label="Try in chat"
          flex
          onPress={() => router.navigate({ pathname: '/chat', params: { model: model.id, t: navStamp() } })}
        />
      </View>
    </View>
  );
}

function ModelRow({ model, first, last }: { model: ModelListItem; first: boolean; last: boolean }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const free = model.inputPerMillionMicros === 0 && model.outputPerMillionMicros === 0;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${model.name}. ${free ? 'Free' : `${perMillion(model.inputPerMillionMicros)} input, ${perMillion(model.outputPerMillionMicros)} output per million tokens`}. Copy model ID`}
      onPress={() => void copyText(model.id, `${model.id} copied`)}
      android_ripple={{ color: colors.ripple }}
      style={[styles.row, first && styles.rowFirst, last && styles.rowLast]}
    >
      <MakerTile org={model.org} size={30} />
      <View style={styles.flex}>
        <T f="sansSemi" size={14} numberOfLines={1}>
          {model.name}
        </T>
        <T f="mono" size={11} color={colors.ink3} numberOfLines={1}>
          {model.id} · {contextLabel(model.contextLength)}
        </T>
      </View>
      <View style={styles.priceCol}>
        {free ? (
          <T f="mono" size={12} color={colors.green} align="right">
            Free
          </T>
        ) : (
          <>
            <T f="mono" size={12} align="right">
              {perMillion(model.inputPerMillionMicros)}
            </T>
            <T f="mono" size={12} color={colors.ink2} align="right">
              {perMillion(model.outputPerMillionMicros)}
            </T>
          </>
        )}
      </View>
    </Pressable>
  );
}

function CodeSample({ modelId }: { modelId: string }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const code = `client = OpenAI(\n  base_url="https://api.vigas.ai/v1",\n  api_key="sk-vg-v1-…")\nclient.chat.completions.create(\n  model="${modelId}", …)`;
  return (
    <View style={styles.code}>
      <View style={styles.codeHead}>
        <T f="mono" size={12} color={colors.codeMuted}>
          python · openai sdk
        </T>
        <Pressable accessibilityRole="button" accessibilityLabel="Copy code" onPress={() => void copyText(code, 'Code copied')} style={styles.codeCopy}>
          <T size={12} color={colors.codeInk}>
            Copy
          </T>
        </Pressable>
      </View>
      <T f="mono" size={11.5} lh={1.7} color={colors.codeInk} style={styles.codeBody} selectable>
        {code}
      </T>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  root: { flex: 1, backgroundColor: colors.bg },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingBottom: 6 },
  topSpacer: { width: 44 },
  content: { paddingHorizontal: 16 },
  header: { gap: 16, paddingTop: 10, paddingBottom: 0 },
  hero: { gap: 8 },
  flex: { flex: 1, minWidth: 0 },
  search: {
    height: 48,
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
  },
  searchInput: { flex: 1, minWidth: 0, height: 46, color: colors.ink, fontSize: 15 },
  bleed: { marginHorizontal: -16, flexGrow: 0 },
  filters: { paddingHorizontal: 16, gap: 6 },
  filter: { height: 38, paddingHorizontal: 13, borderRadius: 11, justifyContent: 'center' },
  filterOn: { backgroundColor: colors.raised, borderWidth: 1, borderColor: colors.line2 },
  pick: { borderRadius: 26, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.orangeEdgeSoft, padding: 18, gap: 14 },
  pickHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stats: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, borderRadius: 14, backgroundColor: colors.bg, padding: 10, gap: 2 },
  welcome: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pickActions: { flexDirection: 'row', gap: 8 },
  tableHead: {
    flexDirection: 'row',
    paddingVertical: 10,
    paddingHorizontal: 14,
    backgroundColor: colors.bg2,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: colors.line,
  },
  priceCol: { width: 96, alignItems: 'flex-end' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderLeftColor: colors.line,
    borderRightColor: colors.line,
  },
  rowFirst: {},
  rowLast: { borderBottomWidth: 1, borderBottomColor: colors.line, borderBottomLeftRadius: 22, borderBottomRightRadius: 22 },
  rowsCard: { borderRadius: 22, backgroundColor: colors.surface, overflow: 'hidden' },
  pad: { padding: 12 },
  footer: { gap: 16, paddingTop: 16 },
  code: { borderRadius: 22, backgroundColor: colors.code, borderWidth: 1, borderColor: colors.codeLine, overflow: 'hidden' },
  codeHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
    paddingRight: 6,
    paddingLeft: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.codeLine,
  },
  codeCopy: { height: 30, paddingHorizontal: 10, borderRadius: 8, backgroundColor: colors.codeRaised, justifyContent: 'center' },
  codeBody: { paddingVertical: 12, paddingHorizontal: 14 },
}));
