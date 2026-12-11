import { formatPricePerMillion, isBonusModel, type ModelListItem } from '@vigas/core';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeInLeft, FadeInRight, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { KeyButton } from '@/components/buttons';
import { BrandTile, Kicker } from '@/components/chrome';
import { Icon, type IconName } from '@/components/icons';
import { LogoTile, OrgMonogram } from '@/components/monogram';
import { Span, T } from '@/components/text';
import { LANGS, useI18n } from '@/i18n';
import { useDeals } from '@/lib/deals';
import { haptics } from '@/lib/haptics';
import { orgIcon, toolIcon } from '@/lib/media';
import { useModels } from '@/lib/models';
import { GUTTER, makeStyles, useTheme } from '@/theme';

const STEPS = 3;

const MAKERS = [
  'Anthropic',
  'OpenAI',
  'Google',
  'DeepSeek',
  'xAI',
  'Meta',
  'Mistral',
  'Alibaba',
  'Moonshot',
  'Z.ai',
  'NVIDIA',
  'MiniMax',
  'Microsoft',
  'Xiaomi',
];
/** A 5 × 3 grid of maker logos with the Vigas tile in the middle cell. */
const CLOUD = [...MAKERS.slice(0, 7), 'vigas', ...MAKERS.slice(7)];
const TOOLS = ['cursor', 'cline', 'claude-code', 'windsurf', 'n8n', 'opencode'];

/**
 * First run: three short screens (what Vigas is, the deals, what you can do), then sign-up.
 * Shown instead of the app while /admin/app requires an account and nobody is signed in.
 */
export default function OnboardingScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { t, lang, setLang, isRTL } = useI18n();
  const [step, setStep] = useState(0);
  const last = step === STEPS - 1;

  const next = () => {
    haptics.select();
    if (last) router.push({ pathname: '/sign-in', params: { mode: 'signup', from: 'onboarding' } });
    else setStep(step + 1);
  };
  const back = () => {
    haptics.select();
    setStep(Math.max(0, step - 1));
  };
  const other = LANGS.find((l) => l.id !== lang)!;
  const enter = isRTL ? FadeInLeft : FadeInRight;

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8, paddingBottom: Math.max(insets.bottom, 16) }]}>
      <View style={styles.top}>
        {step > 0 ? (
          <Pressable accessibilityRole="button" accessibilityLabel={t('Back')} hitSlop={10} onPress={back} style={styles.topBtn}>
            <Icon name="back" size={20} color={colors.ink} />
          </Pressable>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={other.label}
            hitSlop={8}
            onPress={() => {
              haptics.select();
              setLang(other.id);
            }}
            style={styles.langPill}
          >
            <Icon name="globe" size={15} color={colors.ink2} />
            <T f="sansMedium" size={13} color={colors.ink2}>
              {other.label}
            </T>
          </Pressable>
        )}
        <View style={styles.dots} accessibilityLabel={t('Step {n} of {total}', { n: step + 1, total: STEPS + 1 })}>
          {Array.from({ length: STEPS + 1 }, (_, i) => (
            <View key={i} style={[styles.dot, i === step && styles.dotOn, i < step && styles.dotDone]} />
          ))}
        </View>
        <Pressable accessibilityRole="button" hitSlop={10} onPress={() => router.push('/sign-in')} style={styles.topBtn}>
          <T f="sansMedium" size={14} color={colors.orangeText}>
            {t('Sign in')}
          </T>
        </Pressable>
      </View>

      <ScrollView style={styles.flex} contentContainerStyle={styles.body} showsVerticalScrollIndicator={false} bounces={false}>
        <Animated.View key={step} entering={step === 0 ? FadeIn.duration(400) : enter.duration(320)} style={styles.stepWrap}>
          {step === 0 ? <StepModels /> : step === 1 ? <StepDeals /> : <StepBuild />}
        </Animated.View>
      </ScrollView>

      <View style={styles.footer}>
        <KeyButton
          label={last ? t('Create my account') : t('Continue')}
          height={54}
          fontSize={16}
          radius={27}
          onPress={next}
          icon={<Icon name={last ? 'keyRound' : 'chevronRight'} size={18} color={colors.onOrange} strokeWidth={2} />}
        />
        <T size={12} color={colors.ink3} align="center">
          {last ? t('Free to join. Welcome credit for selected models.') : t('Step {n} of {total}', { n: step + 1, total: STEPS + 1 })}
        </T>
      </View>
    </View>
  );
}

/** Step 1: one key for every maker's models. */
function StepModels() {
  const { colors } = useTheme();
  const styles = useStyles();
  const { t } = useI18n();
  const count = useModels().data?.items.length ?? 0;
  return (
    <View style={styles.step}>
      <View style={styles.stage}>
        <View style={styles.cloud} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {CLOUD.map((org, i) => {
            const icon = org === 'vigas' ? null : orgIcon(org);
            return (
              <Animated.View
                key={org}
                entering={ZoomIn.duration(360).delay(org === 'vigas' ? 0 : 80 + i * 40)}
                style={[styles.cloudCell, i % 2 === 1 && styles.cloudLow]}
              >
                {org === 'vigas' ? (
                  <View style={styles.brandRing}>
                    <BrandTile size={54} />
                  </View>
                ) : icon ? (
                  <LogoTile source={icon} size={54} radius={17} />
                ) : (
                  <OrgMonogram org={org} size={54} radius={17} />
                )}
              </Animated.View>
            );
          })}
        </View>
      </View>
      <Kicker live>{count > 0 ? t('Vigas API · {n} models', { n: count }) : t('Vigas API')}</Kicker>
      <T f="serif" size={44} lh={1.04} accessibilityRole="header">
        {t('Every model,')}
        {'\n'}
        <Span f="serifItalic" color={colors.sand}>
          {t('one key.')}
        </Span>
      </T>
      <T size={16} lh={1.5} color={colors.ink2}>
        {t('Claude, GPT, Gemini, DeepSeek and more through one account, one balance and one OpenAI-compatible API.')}
      </T>
    </View>
  );
}

/** Step 2: the same models for less than their list price (live deals from /admin/app). */
function StepDeals() {
  const { colors } = useTheme();
  const styles = useStyles();
  const { t } = useI18n();
  const deals = useDeals().slice(0, 3);
  const best = deals.reduce((m, d) => Math.max(m, d.pct), 0);
  return (
    <View style={styles.step}>
      <View style={[styles.stage, styles.dealStack]}>
        {deals.length > 0 ? (
          deals.map((d, i) => (
            <Animated.View
              key={d.model.id}
              entering={FadeInDown.duration(380).delay(80 + i * 90)}
              style={[styles.dealCard, i === 0 && styles.dealCardTop]}
            >
              <OrgMonogram org={d.model.org} size={40} radius={12} />
              <View style={styles.flex}>
                <T f="sansSemi" size={15} numberOfLines={1}>
                  {d.model.name}
                </T>
                <T size={12} color={colors.ink3} numberOfLines={1}>
                  {d.model.org}
                </T>
              </View>
              <View style={styles.offBadge}>
                <T f="monoSemi" size={15} lh={1.2} color={colors.green}>
                  {t('{n}% OFF', { n: d.pct })}
                </T>
              </View>
            </Animated.View>
          ))
        ) : (
          <PriceCompareFallback />
        )}
      </View>
      <Kicker live={deals.length === 0}>{deals.length > 0 ? t('Deals · updated by our team') : t('Live prices · pay per token')}</Kicker>
      <T f="serif" size={44} lh={1.04} accessibilityRole="header">
        {t('Same models,')}
        {'\n'}
        <Span f="serifItalic" color={colors.green}>
          {best > 0 ? t('up to {n}% less.', { n: best }) : t('for less.')}
        </Span>
      </T>
      <T size={16} lh={1.5} color={colors.ink2}>
        {t('See the list price next to the Vigas price before you pick a model. Pay per token, with no subscription.')}
      </T>
    </View>
  );
}

/**
 * Shown on the deals step when no deal is set: real models from the live catalogue with their real
 * prices: the two paid from the welcome bonus first, then the cheapest everyday models.
 */
/** Strong models people know, at a low Vigas price: two from Anthropic and two from OpenAI. */
const SHOWCASE_MODEL_IDS = ['anthropic/claude-opus-5', 'openai/gpt-6.2-sol', 'anthropic/claude-sonnet-5', 'openai/gpt-5.5'];

function showcaseModels(models: ModelListItem[]): ModelListItem[] {
  const chat = models.filter(
    (m) => m.outputPerMillionMicros > 0 && !isBonusModel(m.id) && !/image|imagine|banana|seedream|krea/i.test(m.id),
  );
  const picks = SHOWCASE_MODEL_IDS.map((id) => chat.find((m) => m.id === id)).filter((m): m is ModelListItem => Boolean(m));
  // A model that left the catalog is replaced by that maker's cheapest chat model.
  for (const org of ['Anthropic', 'OpenAI']) {
    const spare = chat
      .filter((m) => m.org === org && !picks.includes(m))
      .sort((a, b) => a.outputPerMillionMicros - b.outputPerMillionMicros);
    while (picks.filter((m) => m.org === org).length < 2 && spare.length > 0) picks.push(spare.shift()!);
  }
  return picks.slice(0, 4);
}

function PriceCompareFallback() {
  const { colors } = useTheme();
  const styles = useStyles();
  const { t } = useI18n();
  const models = useModels().data?.items ?? [];
  const picks = showcaseModels(models);
  if (picks.length === 0) return null;
  return (
    <>
      {picks.map((m, i) => {
        const icon = orgIcon(m.org);
        const isBonus = isBonusModel(m.id);
        return (
          <Animated.View
            key={m.id}
            entering={FadeInDown.duration(380).delay(80 + i * 90)}
            style={[styles.dealCard, i === 0 && styles.dealCardTop]}
          >
            {icon ? <LogoTile source={icon} size={40} radius={12} /> : <OrgMonogram org={m.org} size={40} radius={12} />}
            <View style={styles.flex}>
              <T f="sansSemi" size={15} numberOfLines={1}>
                {m.name}
              </T>
              <T f="mono" size={12} color={colors.ink3} numberOfLines={1}>
                {t('{in} / {out} per 1M', { in: formatPricePerMillion(m.inputPerMillionMicros), out: formatPricePerMillion(m.outputPerMillionMicros) })}
              </T>
            </View>
            {isBonus ? (
              <View style={styles.offBadge}>
                <T f="monoSemi" size={12} lh={1.2} color={colors.green}>
                  {t('Free bonus')}
                </T>
              </View>
            ) : null}
          </Animated.View>
        );
      })}
    </>
  );
}

/** Step 3: what the account unlocks. */
function StepBuild() {
  const { colors } = useTheme();
  const styles = useStyles();
  const { t } = useI18n();
  const features: { icon: IconName; title: string; body: string }[] = [
    { icon: 'chat', title: t('Chat with any model'), body: t('Switch models mid-conversation and see the cost of every reply.') },
    { icon: 'dockRanks', title: t('Live leaderboard'), body: t('Rankings from real sessions and blind votes, with prices beside them.') },
    { icon: 'keyRound', title: t('Your own API keys'), body: t('Paste one key into your editor or workflow tool and use every model.') },
  ];
  return (
    <View style={styles.step}>
      <View style={[styles.stage, styles.features]}>
        {features.map((f, i) => (
          <Animated.View key={f.icon} entering={FadeInDown.duration(360).delay(60 + i * 80)} style={styles.feature}>
            <View style={styles.featureIcon}>
              <Icon name={f.icon} size={20} color={colors.orangeText} />
            </View>
            <View style={styles.flex}>
              <T f="sansSemi" size={15}>
                {f.title}
              </T>
              <T size={13} lh={1.4} color={colors.ink2}>
                {f.body}
              </T>
            </View>
          </Animated.View>
        ))}
        <Animated.View entering={FadeIn.duration(360).delay(320)} style={styles.toolRow}>
          {TOOLS.map((slug) => {
            const icon = toolIcon(slug);
            return icon ? <LogoTile key={slug} source={icon} size={34} radius={10} inset={0} /> : null;
          })}
          <T size={12} color={colors.ink3} style={styles.flex}>
            {t('Works with the tools you use')}
          </T>
        </Animated.View>
      </View>
      <Kicker>{t('One account')}</Kicker>
      <T f="serif" size={44} lh={1.04} accessibilityRole="header">
        {t('Chat, compare,')}
        {'\n'}
        <Span f="serifItalic" color={colors.orangeText}>
          {t('build.')}
        </Span>
      </T>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  root: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1, minWidth: 0 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: GUTTER, height: 48 },
  topBtn: { minWidth: 44, height: 40, alignItems: 'center', justifyContent: 'center' },
  langPill: {
    height: 34,
    borderRadius: 17,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: colors.line2,
  },
  dots: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.line2 },
  dotOn: { width: 22, backgroundColor: colors.orange },
  dotDone: { backgroundColor: colors.ink3 },
  body: { flexGrow: 1, paddingHorizontal: GUTTER, paddingTop: 8 },
  stepWrap: { flex: 1 },
  step: { flex: 1, gap: 14, paddingBottom: 8 },
  /** The picture above each step's text: fills the free height and sits in its middle. */
  stage: { flex: 1, justifyContent: 'center', paddingVertical: 12 },
  cloud: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    columnGap: 12,
    rowGap: 4,
    maxWidth: 338,
    alignSelf: 'center',
    paddingBottom: 18,
  },
  cloudCell: { width: 58, height: 58, alignItems: 'center', justifyContent: 'center' },
  cloudLow: { marginTop: 18 },
  brandRing: {
    padding: 2,
    borderRadius: 21,
    borderWidth: 2,
    borderColor: colors.orange,
  },
  dealStack: { gap: 10 },
  offBadge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: colors.greenSoft },
  dealCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 20,
    padding: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  dealCardTop: { borderColor: colors.green },
  featureRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  features: { gap: 10 },
  feature: {
    flexDirection: 'row',
    gap: 12,
    borderRadius: 20,
    padding: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  featureIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.orangeSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 4 },
  footer: { paddingHorizontal: GUTTER, paddingTop: 12, gap: 10 },
}));
