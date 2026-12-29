import { blendedCost, formatCompact, type ApiKeySummary, type CreatedApiKey, type WalletResponse } from '@vigas/core';
import { seedModels } from '@vigas/core/seed';
import { useLocalSearchParams, useScrollToTop } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, Share, TextInput, View, type ScrollViewInstance } from 'react-native';
import Animated, {
  Easing,
  FadeInDown,
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { ConnectIdePanel } from '@/components/api-extras';
import { KeyButton } from '@/components/buttons';
import { CopyRow, Headline, IconPill, Kicker, PillButton, PillIcon, SectionTitle, TopBar } from '@/components/chrome';
import { CostCalculator } from '@/components/cost-calculator';
import { Icon } from '@/components/icons';
import { IconButton } from '@/components/pressable';
import { Refresher, StatusScrim } from '@/components/screen';
import { Segmented } from '@/components/segmented';
import { Sheet } from '@/components/sheet';
import { Skeleton, SkeletonRow } from '@/components/skeleton';
import { ErrorCard, SignInCard } from '@/components/states';
import { T } from '@/components/text';
import { DOCK_CLEARANCE } from '@/components/tab-bar';
import { confirmDeleteAccount } from '@/components/delete-account-sheet';
import { confirmSignOut } from '@/components/sign-out-sheet';
import { useI18n } from '@/i18n';
import { api, errorMessage, isUnauthorized, withTimeout } from '@/lib/api';
import { useAppConfig } from '@/lib/app-config';
import { copyText } from '@/lib/copy';
import { ago, usd, weekdayLetter } from '@/lib/format';
import { haptics } from '@/lib/haptics';
import { mutate } from '@/lib/remote';
import { useSession } from '@/lib/session';
import { toast } from '@/lib/toast';
import { useWallet, WALLET_KEY } from '@/lib/wallet';
import { GUTTER, makeStyles, useTheme, withAlpha, type Palette } from '@/theme';

type Seg = 'console' | 'connect';

const SEGMENTS = [
  { id: 'console', label: 'Usage & keys' },
  { id: 'connect', label: 'Connect' },
] as const;

const API_BASE = 'https://vigas.app/api/v1';

function sourceMeta(source: string, c: Palette): { label: string; color: string } {
  switch (source) {
    case 'api':
      return { label: 'API gateway', color: c.indigo };
    case 'retrobuild':
      return { label: 'RetroBuild', color: c.orange };
    case 'chat':
      return { label: 'Chat', color: c.sand };
    case 'arena':
      return { label: 'Eval', color: c.teal };
    default:
      return { label: source, color: c.ink2 };
  }
}

/** Micros per token for a typical Claude Sonnet 5.5 request, used for the "≈ tokens" hint. */
const SONNET = seedModels.find((m) => m.id === 'anthropic/claude-sonnet-5.5');
const MICROS_PER_TOKEN = SONNET ? blendedCost(SONNET) / 3500 : 5;

/**
 * Wallet: balance, spend and API keys. There is no purchase flow in the app (Google Play and App
 * Store rules): credits are managed in the Vigas account on the web, and the neutral notice text
 * comes from the website (/admin/app), so it can change without an app update.
 */
export default function WalletScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const { t } = useI18n();
  const params = useLocalSearchParams<{ seg?: string; t?: string }>();
  const { token, user } = useSession();
  const wallet = useWallet();
  const scrollRef = useRef<ScrollViewInstance>(null);
  useScrollToTop(scrollRef);

  const [seg, setSeg] = useState<Seg>(params.seg === 'connect' ? 'connect' : 'console');
  const [lastNav, setLastNav] = useState(params.t);
  if (params.t !== lastNav) {
    setLastNav(params.t);
    if (params.seg === 'console' || params.seg === 'connect') setSeg(params.seg);
  }

  return (
    <View style={styles.root}>
      <TopBar
        title={t('Wallet')}
        right={
          token ? (
            <IconPill>
              <PillIcon
                icon="logout"
                accessibilityLabel={t('Sign out')}
                onPress={confirmSignOut}
              />
            </IconPill>
          ) : undefined
        }
      />
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          token && seg === 'console' ? <Refresher refreshing={wallet.refreshing} onRefresh={() => void wallet.refresh()} /> : undefined
        }
      >
        <View style={styles.pad}>
          <Kicker live>{t('Synced with your Vigas account')}</Kicker>
          <Headline lead={t('One balance, ')} em={t('every model.')} size={38} style={styles.headline} />
          <Segmented
            options={SEGMENTS.map((s) => ({ ...s, label: t(s.label) }))}
            value={seg}
            onChange={setSeg}
            accessibilityLabel={t('Wallet section')}
            pad={4}
          />
        </View>

        {seg === 'connect' ? (
          <View style={styles.top}>
            <ConnectIdePanel onOpenConsole={() => setSeg('console')} />
          </View>
        ) : !token ? (
          <SignedOut />
        ) : wallet.data ? (
          <Loaded wallet={wallet.data} />
        ) : wallet.pending ? (
          <WalletSkeleton />
        ) : (
          <ErrorCard style={styles.top} message={wallet.error ?? t('Couldn’t load your wallet.')} onRetry={() => void wallet.refresh()} />
        )}

        {seg === 'console' && token && user?.email ? (
          <T f="mono" size={12} color={colors.ink3} align="center" style={styles.signedAs}>
            {t('Signed in as {email}', { email: user.email })}
          </T>
        ) : null}
        {seg === 'console' && token ? (
          <Pressable
            accessibilityRole="button"
            onPress={confirmDeleteAccount}
            hitSlop={8}
            style={({ pressed }) => [styles.deleteLink, pressed && { opacity: 0.6 }]}
          >
            <T size={13} color={colors.red} align="center">
              {t('Delete account')}
            </T>
          </Pressable>
        ) : null}
      </ScrollView>
      <StatusScrim />
    </View>
  );
}

function SignedOut() {
  const { colors } = useTheme();
  const styles = useStyles();
  const { t } = useI18n();
  const perks = [
    ['wallet', 'One balance for the API, Chat and RetroBuild'],
    ['key', 'OpenAI-compatible API keys with monthly caps'],
    ['pulse', 'Spend by day and by product'],
  ] as const;
  return (
    <View style={styles.top}>
      <SignInCard
        icon="wallet"
        title={t('One balance,')}
        italic={t('every model.')}
        body={t('Sign in to see your credits, check your spend and manage your API keys.')}
      />
      <View style={styles.perks}>
        {perks.map(([icon, text], i) => (
          <Animated.View key={text} entering={FadeInDown.duration(300).delay(120 + i * 60)} style={styles.perk}>
            <View style={styles.perkIcon}>
              <Icon name={icon} size={18} color={colors.indigo} />
            </View>
            <T size={15} color={colors.ink2} style={styles.flex}>
              {t(text)}
            </T>
          </Animated.View>
        ))}
      </View>
    </View>
  );
}

function WalletSkeleton() {
  const styles = useStyles();
  const { t } = useI18n();
  return (
    <View style={[styles.top, styles.pad, styles.gap16]} accessibilityLabel={t('Loading wallet')}>
      <Skeleton height={230} radius={26} />
      <Skeleton height={250} radius={22} />
      <SkeletonRow square={40} />
      <SkeletonRow square={40} />
    </View>
  );
}

function Loaded({ wallet }: { wallet: WalletResponse }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const config = useAppConfig();
  const { t, lang } = useI18n();
  const { expire } = useSession();
  const [keySheet, setKeySheet] = useState(false);
  const [limitKey, setLimitKey] = useState<ApiKeySummary | null>(null);

  const tokens = wallet.balanceMicros / MICROS_PER_TOKEN;
  const monthSpend = wallet.keys.reduce((s, k) => s + k.spentThisMonthMicros, 0);
  const week = wallet.week.slice(-7);
  const weekTotal = week.reduce((s, d) => s + d.costMicros, 0);
  const weekMax = Math.max(...week.map((d) => d.costMicros), 1);
  const sources = [...wallet.bySource].sort((a, b) => b.costMicros - a.costMicros);
  const sourceTotal = Math.max(
    sources.reduce((s, x) => s + x.costMicros, 0),
    1,
  );
  const notice = (config.billingNotice[lang] || config.billingNotice.en).trim();

  const revoke = (k: ApiKeySummary) => {
    Alert.alert(t('Revoke “{name}”?', { name: k.name }), t('Apps using this key stop working immediately.'), [
      { text: t('Cancel'), style: 'cancel' },
      {
        text: t('Revoke'),
        style: 'destructive',
        onPress: async () => {
          try {
            await withTimeout(api.revokeKey(k.id));
            mutate<WalletResponse>(WALLET_KEY, (prev) => (prev ? { ...prev, keys: prev.keys.filter((x) => x.id !== k.id) } : prev));
            haptics.success();
            toast('Key revoked', 'success');
          } catch (e) {
            toast(errorMessage(e), 'error');
            if (isUnauthorized(e)) expire();
          }
        },
      },
    ]);
  };

  return (
    <View style={styles.top}>
      <Animated.View entering={FadeInDown.duration(380)} style={styles.balanceCard}>
        <View pointerEvents="none" style={[styles.ring, styles.ringOuter]} />
        <View pointerEvents="none" style={[styles.ring, styles.ringInner]} />
        <Kicker color={colors.invInk2}>{t('Available credits')}</Kicker>
        <T
          f="serif"
          size={60}
          lh={1.05}
          ls={-0.03}
          color={colors.invInk}
          style={styles.balance}
          numberOfLines={1}
          adjustsFontSizeToFit
          accessibilityLabel={t('Balance {amount}', { amount: usd(wallet.balanceMicros) })}
        >
          {usd(wallet.balanceMicros)}
        </T>
        <T f="mono" size={12} color={colors.invInk2}>
          {t('≈ {n} tokens on a typical model', { n: formatCompact(Math.round(tokens)) })}
        </T>
        <View style={styles.stats}>
          <Stat label={t('This month')} value={usd(monthSpend)} />
          <View style={styles.statRule} />
          <Stat label={t('Last 7 days')} value={usd(weekTotal)} />
          <View style={styles.statRule} />
          <Stat label={t('API keys')} value={String(wallet.keys.length)} />
        </View>
      </Animated.View>

      {notice ? (
        <Animated.View entering={FadeInDown.duration(380).delay(40)} style={styles.notice} accessibilityRole="text">
          <Icon name="globe" size={18} color={colors.sand} />
          <T size={13} lh={1.45} color={colors.ink2} style={styles.flex}>
            {notice}
          </T>
        </Animated.View>
      ) : null}

      <Animated.View entering={FadeInDown.duration(380).delay(80)} style={styles.card}>
        <View style={styles.spaceBetween}>
          <Kicker>{t('Spend · last 7 days')}</Kicker>
          <T f="mono" size={14}>
            {usd(weekTotal)}
          </T>
        </View>
        <View style={styles.weekBars} accessibilityLabel={t('Spent {amount} in the last 7 days', { amount: usd(weekTotal) })}>
          {week.map((d, i) => (
            <View key={d.date} style={styles.weekCol}>
              <GrowBar
                height={Math.max(4, Math.round((d.costMicros / weekMax) * 80))}
                color={i === week.length - 1 ? colors.orange : colors.pillar}
                delay={i * 45}
              />
              <T f="mono" size={12} color={i === week.length - 1 ? colors.ink : colors.ink3}>
                {weekdayLetter(d.date)}
              </T>
            </View>
          ))}
        </View>
        <View style={styles.sources}>
          {sources.length === 0 ? (
            <T size={14} color={colors.ink3}>
              {t('No spend yet this week.')}
            </T>
          ) : (
            sources.map((s) => {
              const meta = sourceMeta(s.source, colors);
              return (
                <View key={s.source}>
                  <View style={styles.spaceBetween}>
                    <T size={14}>{t(meta.label)}</T>
                    <T f="mono" size={13}>
                      {usd(s.costMicros)}
                    </T>
                  </View>
                  <View style={styles.track}>
                    <GrowWidth pct={(s.costMicros / sourceTotal) * 100} color={meta.color} />
                  </View>
                </View>
              );
            })
          )}
        </View>
      </Animated.View>

      <Animated.View entering={FadeInDown.duration(380).delay(160)} style={styles.keys}>
        <SectionTitle lead={t('API ')} em={t('keys')} />
        <CopyRow icon="keyRound" value={API_BASE} onCopy={() => void copyText(API_BASE, 'Base URL copied')} />
        {wallet.keys.length === 0 ? (
          <T size={14} color={colors.ink3} style={styles.noKeys}>
            {t('No keys yet. Create one to call the Vigas API from your own apps.')}
          </T>
        ) : (
          <View>
            {wallet.keys.map((k) => {
              const limit = k.monthlyLimitMicros ?? null;
              const used = limit ? Math.min(100, (k.spentThisMonthMicros / limit) * 100) : 0;
              return (
                <Animated.View key={k.id} layout={LinearTransition.duration(220)} style={styles.keyRow}>
                  <View style={styles.keyIcon}>
                    <Icon name="keyRound" size={18} color={colors.indigo} />
                  </View>
                  <Pressable
                    style={styles.flex}
                    onPress={() => setLimitKey(k)}
                    accessibilityLabel={t('Set monthly limit for {name}', { name: k.name })}
                  >
                    <T f="sansMedium" numberOfLines={1}>
                      {k.name}
                    </T>
                    <T f="mono" size={12} color={colors.ink3} numberOfLines={1}>
                      {k.display}
                      {k.lastUsedAt ? ` · ${t('used {ago}', { ago: ago(k.lastUsedAt) })}` : ` · ${t('never used')}`}
                    </T>
                    <T f="mono" size={12} color={colors.ink2}>
                      {limit
                        ? t('{spent} of {cap} this month', { spent: usd(k.spentThisMonthMicros), cap: usd(limit) })
                        : t('{spent} this month · no cap', { spent: usd(k.spentThisMonthMicros) })}
                    </T>
                    {limit ? (
                      <View style={styles.capTrack}>
                        <View style={[styles.capFill, { width: `${used}%`, backgroundColor: used >= 90 ? colors.red : colors.green }]} />
                      </View>
                    ) : null}
                  </Pressable>
                  <IconButton
                    icon="trash"
                    variant="tile"
                    iconSize={17}
                    color={colors.ink2}
                    accessibilityLabel={t('Revoke {name}', { name: k.name })}
                    onPress={() => revoke(k)}
                  />
                </Animated.View>
              );
            })}
          </View>
        )}
        <PillButton label={t('New API key')} icon="plus" variant="ink" height={48} onPress={() => setKeySheet(true)} />
      </Animated.View>

      <Animated.View entering={FadeInDown.duration(380).delay(200)} style={[styles.pad, styles.calcWrap]}>
        <CostCalculator />
      </Animated.View>

      <NewKeySheet visible={keySheet} onClose={() => setKeySheet(false)} />
      <EditLimitSheet keyItem={limitKey} onClose={() => setLimitKey(null)} />
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.stat}>
      <T f="monoMedium" size={10} ls={0.12} upper color={colors.invInk2}>
        {label}
      </T>
      <T f="mono" size={15} color={colors.invInk} numberOfLines={1}>
        {value}
      </T>
    </View>
  );
}

function GrowBar({ height, color, delay }: { height: number; color: string; delay: number }) {
  const styles = useStyles();
  const h = useSharedValue(0);
  useEffect(() => {
    h.set(withDelay(delay, withTiming(height, { duration: 550, easing: Easing.out(Easing.cubic) })));
  }, [height, delay, h]);
  const style = useAnimatedStyle(() => ({ height: h.get() }));
  return <Animated.View style={[styles.weekBar, { backgroundColor: color }, style]} />;
}

function GrowWidth({ pct, color }: { pct: number; color: string }) {
  const styles = useStyles();
  const w = useSharedValue(0);
  useEffect(() => {
    w.set(withTiming(pct, { duration: 600, easing: Easing.out(Easing.cubic) }));
  }, [pct, w]);
  const style = useAnimatedStyle(() => ({ width: `${w.get()}%` }));
  return <Animated.View style={[styles.fill, { backgroundColor: color }, style]} />;
}

function NewKeySheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const styles = useStyles();
  const { expire } = useSession();
  const [name, setName] = useState('');
  const [limit, setLimit] = useState('');
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<CreatedApiKey | null>(null);

  const close = () => {
    onClose();
    setName('');
    setLimit('');
    setCreated(null);
  };

  const create = async () => {
    const parsedLimit = limit.trim() ? Number(limit) : null;
    if (parsedLimit !== null && !(Number.isFinite(parsedLimit) && parsedLimit >= 1 && parsedLimit <= 100_000)) {
      toast('Monthly limit must be $1 – $100,000, or empty.', 'error');
      return;
    }
    setBusy(true);
    try {
      const key = await withTimeout(
        api.createKey(name.trim() || t('Mobile key'), parsedLimit ? Math.round(parsedLimit * 100) * 10_000 : null),
      );
      const { key: _secret, ...summary } = key;
      mutate<WalletResponse>(WALLET_KEY, (prev) => (prev ? { ...prev, keys: [summary, ...prev.keys] } : prev));
      setCreated(key);
      haptics.success();
    } catch (e) {
      haptics.error();
      toast(errorMessage(e), 'error');
      if (isUnauthorized(e)) expire();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet visible={visible} onClose={close} title={created ? t('Your new key') : t('New API key')}>
      <View style={styles.sheetBody}>
        {created ? (
          <>
            <View style={styles.warn}>
              <Icon name="eyeOff" size={18} color={colors.sand} />
              <T size={14} color={colors.ink2} style={styles.flex}>
                {t('Copy it now. Vigas stores only a hash, so this key can’t be shown again.')}
              </T>
            </View>
            <View style={styles.secretBox}>
              <T f="mono" size={14} lh={1.5} color={colors.codeInk} selectable accessibilityLabel={t('API key')}>
                {created.key}
              </T>
            </View>
            <View style={styles.sheetActions}>
              <PillButton
                label={t('Copy')}
                icon="copy"
                variant="outline"
                height={48}
                flex
                onPress={() => void copyText(created.key, 'Key copied')}
              />
              <PillButton
                label={t('Share')}
                icon="share"
                variant="outline"
                height={48}
                flex
                onPress={() => void Share.share({ message: created.key }).catch(() => undefined)}
              />
            </View>
            <KeyButton label={t('Done')} height={50} fontSize={16} onPress={close} />
          </>
        ) : (
          <>
            <T size={14} color={colors.ink2}>
              {t('Keys work with any OpenAI-compatible SDK ({url}). Usage is charged to this wallet.', { url: API_BASE })}
            </T>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder={t('Key name, e.g. Production gateway')}
              placeholderTextColor={colors.ink3}
              accessibilityLabel={t('Key name')}
              autoFocus
              maxLength={60}
              returnKeyType="next"
              selectionColor={colors.orange}
              cursorColor={colors.orange}
              style={styles.input}
            />
            <TextInput
              value={limit}
              onChangeText={setLimit}
              placeholder={t('Monthly spend cap in $ (optional, e.g. 25)')}
              placeholderTextColor={colors.ink3}
              accessibilityLabel={t('Monthly limit in US dollars')}
              keyboardType="decimal-pad"
              returnKeyType="done"
              onSubmitEditing={() => void create()}
              selectionColor={colors.orange}
              cursorColor={colors.orange}
              style={styles.input}
            />
            <KeyButton label={t('Create key')} height={50} fontSize={16} loading={busy} onPress={() => void create()} />
          </>
        )}
      </View>
    </Sheet>
  );
}

function EditLimitSheet({ keyItem, onClose }: { keyItem: ApiKeySummary | null; onClose: () => void }) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const styles = useStyles();
  const { expire } = useSession();
  const [syncedId, setSyncedId] = useState<string | null>(null);
  const [limit, setLimit] = useState('');
  const [busy, setBusy] = useState(false);

  const nextId = keyItem?.id ?? null;
  if (nextId !== syncedId) {
    setSyncedId(nextId);
    setLimit(keyItem?.monthlyLimitMicros ? String(keyItem.monthlyLimitMicros / 1_000_000) : '');
  }

  const save = async (nextMicros: number | null) => {
    if (!keyItem || busy) return;
    setBusy(true);
    try {
      await withTimeout(api.updateKeyLimit(keyItem.id, nextMicros));
      mutate<WalletResponse>(WALLET_KEY, (prev) =>
        prev ? { ...prev, keys: prev.keys.map((x) => (x.id === keyItem.id ? { ...x, monthlyLimitMicros: nextMicros } : x)) } : prev,
      );
      haptics.success();
      toast(nextMicros ? t('Limit set to {amount}', { amount: usd(nextMicros) }) : 'Monthly limit removed', 'success');
      onClose();
    } catch (e) {
      haptics.error();
      toast(errorMessage(e), 'error');
      if (isUnauthorized(e)) expire();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet visible={!!keyItem} onClose={onClose} title={keyItem ? t('Limit · {name}', { name: keyItem.name }) : t('Monthly limit')}>
      {keyItem ? (
        <View style={styles.sheetBody}>
          <T size={14} color={colors.ink2}>
            {t('Set a monthly USD cap for this key ($1 – $100,000), or leave it empty for no cap.')}
          </T>
          <TextInput
            value={limit}
            onChangeText={setLimit}
            placeholder={t('e.g. 50 (empty for no limit)')}
            placeholderTextColor={colors.ink3}
            keyboardType="decimal-pad"
            selectionColor={colors.orange}
            cursorColor={colors.orange}
            style={styles.input}
          />
          <View style={styles.sheetActions}>
            <PillButton label={t('No limit')} variant="outline" height={48} flex onPress={() => void save(null)} />
            <PillButton
              label={busy ? t('Saving…') : t('Save cap')}
              height={48}
              flex
              disabled={busy}
              onPress={() => {
                const raw = limit.trim();
                const parsed = raw ? Number(raw) : null;
                if (parsed !== null && !(Number.isFinite(parsed) && parsed >= 1 && parsed <= 100_000)) {
                  toast('Enter $1 – $100,000, or tap No limit.', 'error');
                  return;
                }
                void save(parsed ? Math.round(parsed * 100) * 10_000 : null);
              }}
            />
          </View>
        </View>
      ) : null}
    </Sheet>
  );
}

const useStyles = makeStyles((colors) => ({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { paddingTop: 8, paddingBottom: DOCK_CLEARANCE },
  flex: { flex: 1, minWidth: 0 },
  pad: { paddingHorizontal: GUTTER },
  gap16: { gap: 16 },
  headline: { marginTop: 10, marginBottom: 18 },
  top: { marginTop: 18 },
  calcWrap: { marginTop: 22 },
  signedAs: { marginTop: 24 },
  deleteLink: { marginTop: 14, alignSelf: 'center', paddingVertical: 6, paddingHorizontal: 12 },
  perks: { marginTop: 18, marginHorizontal: GUTTER, gap: 4 },
  perk: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.lineSoft },
  perkIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.indigoSoft },
  balanceCard: {
    marginHorizontal: GUTTER,
    padding: 22,
    borderRadius: 26,
    backgroundColor: colors.invBg,
    overflow: 'hidden',
  },
  ring: { position: 'absolute', borderRadius: 999, borderWidth: 1 },
  ringOuter: { end: -36, top: -36, width: 160, height: 160, borderColor: 'rgba(255,90,31,0.35)' },
  ringInner: { end: -8, top: -8, width: 104, height: 104, borderColor: 'rgba(255,90,31,0.18)' },
  balance: { marginTop: 10, marginBottom: 4 },
  stats: {
    flexDirection: 'row',
    alignItems: 'stretch',
    marginTop: 20,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: withAlpha(colors.invInk, 0.12),
  },
  stat: { flex: 1, gap: 4 },
  statRule: { width: 1, backgroundColor: withAlpha(colors.invInk, 0.12), marginHorizontal: 12 },
  notice: {
    marginTop: 12,
    marginHorizontal: GUTTER,
    flexDirection: 'row',
    gap: 10,
    padding: 14,
    borderRadius: 18,
    backgroundColor: colors.sandSoft,
    borderWidth: 1,
    borderColor: colors.sandEdge,
  },
  card: {
    marginTop: 16,
    marginHorizontal: GUTTER,
    padding: 18,
    borderRadius: 22,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  spaceBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  weekBars: { flexDirection: 'row', alignItems: 'flex-end', gap: 10, height: 110, marginTop: 16 },
  weekCol: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 6, height: '100%' },
  weekBar: { width: '100%', borderRadius: 6 },
  sources: { gap: 10, marginTop: 18 },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.raised, marginTop: 6, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 3 },
  keys: { marginTop: 26, marginHorizontal: GUTTER, gap: 12 },
  noKeys: { paddingVertical: 4 },
  keyRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.lineSoft },
  keyIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.indigoSoft },
  capTrack: { height: 4, borderRadius: 2, backgroundColor: colors.raised, marginTop: 6, overflow: 'hidden' },
  capFill: { height: '100%', borderRadius: 2 },
  sheetBody: { paddingHorizontal: GUTTER, paddingTop: 6, gap: 14 },
  input: {
    outlineWidth: 0,
    height: 52,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line2,
    backgroundColor: colors.bg2,
    paddingHorizontal: 16,
    color: colors.ink,
    fontFamily: 'Inter_400Regular',
    fontSize: 16,
  },
  warn: {
    flexDirection: 'row',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    backgroundColor: colors.sandSoft,
    borderWidth: 1,
    borderColor: colors.sandEdge,
  },
  secretBox: { padding: 14, borderRadius: 14, backgroundColor: colors.code, borderWidth: 1, borderColor: colors.codeLine },
  sheetActions: { flexDirection: 'row', gap: 10 },
}));
