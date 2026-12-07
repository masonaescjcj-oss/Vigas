import type { ToolItem } from '@vigas/core';
import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, Share, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackButton, CopyRow, IconPill, Kicker, MakerTile, PillButton, PillIcon, SectionTitle, TopBar } from '@/components/chrome';
import { Icon } from '@/components/icons';
import { Monogram } from '@/components/monogram';
import { PressableScale } from '@/components/pressable';
import { Skeleton } from '@/components/skeleton';
import { EmptyState } from '@/components/states';
import { T } from '@/components/text';
import { SITE_URL } from '@/lib/api';
import { useI18n } from '@/i18n';
import { copyText } from '@/lib/copy';
import { intl, priceLine } from '@/lib/format';
import { useFeaturedModels } from '@/lib/models';
import { useSession } from '@/lib/session';
import { toolHost, useTools, useToolVote, visitTool } from '@/lib/tools';
import { makeStyles, useTheme } from '@/theme';

const API_BASE = 'https://api.vigas.ai/v1';

/** One tool: facts, upvote, visit, and how to run it on a Vigas key. */
export default function ToolDetailScreen() {
  const { colors } = useTheme();
  const i18n = useI18n();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const tools = useTools();
  const vote = useToolVote();
  const tool = tools.data?.items.find((t) => t.slug === slug);

  const share = () => {
    if (!tool) return;
    void Share.share({ message: `${tool.name}: ${tool.tagline}\n${SITE_URL}/tools/${tool.slug}` }).catch(() => undefined);
  };

  return (
    <View style={styles.root}>
      <TopBar
        left={<BackButton fallback="/explore" />}
        right={
          tool ? (
            <IconPill>
              <PillIcon icon="share" accessibilityLabel={i18n.t('Share {name}', { name: tool.name })} onPress={share} />
            </IconPill>
          ) : undefined
        }
      />
      {!tool ? (
        tools.pending ? (
          <View style={styles.pad}>
            <Skeleton height={220} radius={26} />
          </View>
        ) : (
          <EmptyState title={i18n.t('Tool not found')} body={i18n.t('It may have been removed from the directory.')} />
        )
      ) : (
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]} showsVerticalScrollIndicator={false}>
          <Hero tool={tool} onVote={() => void vote(tool)} />
          <Facts tool={tool} />
          {tool.highlights?.length ? (
            <Animated.View entering={FadeInDown.duration(360).delay(80)} style={styles.card}>
              <Kicker>{i18n.t('Highlights')}</Kicker>
              {tool.highlights.map((h) => (
                <View key={h} style={styles.highlight}>
                  <View style={styles.bullet} />
                  <T size={14} lh={1.45} color={colors.ink2} style={styles.flex}>
                    {h}
                  </T>
                </View>
              ))}
            </Animated.View>
          ) : null}
          <T size={15} lh={1.55} color={colors.body}>
            {tool.description}
          </T>
          {tool.runsOnVigas ? <UseWithVigas tool={tool} /> : null}
          <BestModels />
        </ScrollView>
      )}
    </View>
  );
}

function Hero({ tool, onVote }: { tool: ToolItem; onVote: () => void }) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const styles = useStyles();
  return (
    <Animated.View entering={FadeInDown.duration(360)} style={styles.hero}>
      <View style={styles.heroTop}>
        <Monogram letter={tool.letter} color={tool.color} size={72} radius={22} />
        <View style={styles.flex}>
          <Kicker live={tool.isNew}>{tool.isNew ? t('New this week') : t(tool.category)}</Kicker>
          <T f="serif" size={38} lh={1.02} accessibilityRole="header" numberOfLines={2}>
            {tool.name}
          </T>
        </View>
      </View>
      <T size={16} lh={1.45} color={colors.ink2}>
        {tool.tagline}
      </T>
      <View style={styles.actions}>
        <PillButton
          label={t('Visit {host}', { host: toolHost(tool.url) })}
          icon="arrowUpRight"
          variant="ink"
          height={48}
          flex
          onPress={() => void visitTool(tool, colors.bg, colors.orange)}
        />
        <PressableScale
          accessibilityLabel={t('Upvote {name}', { name: tool.name })}
          accessibilityState={{ selected: !!tool.voted }}
          onPress={onVote}
          scaleTo={0.92}
          style={[styles.vote, tool.voted ? styles.voteOn : styles.voteOff]}
        >
          <Icon name="chevronUp" size={17} color={tool.voted ? colors.orangeText : colors.ink} />
          <T f="monoSemi" size={13} color={tool.voted ? colors.orangeText : colors.ink}>
            {intl(tool.votes)}
          </T>
        </PressableScale>
      </View>
    </Animated.View>
  );
}

function Facts({ tool }: { tool: ToolItem }) {
  const styles = useStyles();
  const { t } = useI18n();
  const facts = [
    { label: t('Category'), value: t(tool.category) },
    { label: t('Pricing'), value: t(tool.pricing) },
    { label: t('Rating'), value: `★ ${tool.rating.toFixed(1)}` },
    { label: t('Upvotes'), value: intl(tool.votes) },
  ];
  return (
    <View style={styles.facts}>
      {[facts.slice(0, 2), facts.slice(2)].map((row, r) => (
        <View key={r} style={[styles.factRow, r === 0 && styles.factRowTop]}>
          {row.map((f, i) => (
            <View key={f.label} style={[styles.fact, i === 0 && styles.factLeft]}>
              <Kicker>{f.label}</Kicker>
              <T f="sansSemi" size={16} numberOfLines={1}>
                {f.value}
              </T>
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

function UseWithVigas({ tool }: { tool: ToolItem }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { token } = useSession();
  const { t } = useI18n();
  const steps = [
    { title: t('Create a key'), body: t('Wallet → API keys → New API key.') },
    { title: t('Set the base URL'), body: t('In {name}, choose an OpenAI-compatible provider.', { name: tool.name }) },
    { title: t('Pick any model'), body: t('Use a model ID from Models & prices. Usage comes out of your credits.') },
  ];
  return (
    <Animated.View entering={FadeInDown.duration(360).delay(120)} style={styles.useCard}>
      <Kicker color={colors.invInk2}>{t('Use with Vigas')}</Kicker>
      <T f="serif" size={28} lh={1.1} color={colors.invInk}>
        {t('Three steps, one key.')}
      </T>
      {steps.map((s, i) => (
        <View key={s.title} style={styles.step}>
          <View style={styles.stepNum}>
            <T f="monoSemi" size={12} color={colors.onOrange}>
              {i + 1}
            </T>
          </View>
          <View style={styles.flex}>
            <T f="sansSemi" size={14} color={colors.invInk}>
              {s.title}
            </T>
            <T size={13} lh={1.4} color={colors.invInk2}>
              {s.body}
            </T>
          </View>
        </View>
      ))}
      <CopyRow icon="keyRound" value={API_BASE} onCopy={() => void copyText(API_BASE, 'Base URL copied')} />
      <PillButton
        label={token ? t('Open API keys') : t('Sign in for a key')}
        icon="keyRound"
        onPress={() => (token ? router.navigate('/wallet') : router.push('/sign-in'))}
      />
    </Animated.View>
  );
}

function BestModels() {
  const { colors } = useTheme();
  const styles = useStyles();
  const models = useFeaturedModels(3);
  const { t } = useI18n();
  if (models.length === 0) return null;
  return (
    <View style={styles.best}>
      <SectionTitle lead={t('Best models') + ' '} em={t('for it')} action={t('All prices')} onAction={() => router.push('/models')} />
      {models.map((m) => (
        <PressableScale
          key={m.id}
          accessibilityLabel={`${m.name}, ${priceLine(m)}`}
          onPress={() => router.push({ pathname: '/models', params: { focus: m.id } })}
          style={styles.model}
        >
          <MakerTile org={m.org} size={34} />
          <View style={styles.flex}>
            <T f="sansSemi" size={14} numberOfLines={1}>
              {m.name}
            </T>
            <T f="mono" size={12} color={colors.ink3} numberOfLines={1}>
              {m.id}
            </T>
          </View>
          <T f="mono" size={12} color={colors.ink2}>
            {priceLine(m)}
          </T>
        </PressableScale>
      ))}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  root: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1, minWidth: 0 },
  pad: { paddingHorizontal: 16, paddingTop: 12 },
  content: { paddingHorizontal: 16, paddingTop: 6, gap: 18 },
  hero: { gap: 14 },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  vote: { height: 48, paddingHorizontal: 16, borderRadius: 24, borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  voteOn: { backgroundColor: colors.orangeSoft, borderColor: colors.orange },
  voteOff: { backgroundColor: colors.surface, borderColor: colors.line2 },
  facts: { borderRadius: 20, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' },
  factRow: { flexDirection: 'row' },
  factRowTop: { borderBottomWidth: 1, borderBottomColor: colors.line },
  fact: { flex: 1, padding: 14, gap: 6 },
  factLeft: { borderEndWidth: 1, borderEndColor: colors.line },
  card: { padding: 16, gap: 10, borderRadius: 20, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  highlight: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  bullet: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.orange, marginTop: 8 },
  useCard: { padding: 20, gap: 14, borderRadius: 26, backgroundColor: colors.invBg },
  step: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  stepNum: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.orange, alignItems: 'center', justifyContent: 'center' },
  best: { gap: 10 },
  model: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 18,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
}));
