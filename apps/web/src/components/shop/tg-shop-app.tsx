'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Gift,
  Globe,
  Headphones,
  Link2,
  ListChecks,
  Loader2,
  Moon,
  MoonStar,
  Package,
  Plus,
  RefreshCw,
  Search,
  Send,
  Share2,
  ShieldCheck,
  Sparkles,
  Store,
  Sun,
  Ticket,
  User,
  Users,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import './vigas-store.css';
import { CATS, PRODUCTS, money, num, tr, type Cat, type Order, type Product, type Quest, type Task } from './shop-data';
import { CouponList, DailyCheckin, GiftCodeInline, QuestCard, QuestDetail, RewardPill, TaskCard, TaskDetail, TaskFilters, TasksSummary, filterTasks } from './shop-tasks';
import { StoreProvider, getTelegramWebApp, isInsideTelegramWebView, useStore } from './shop-store';
import Checkout, { type Step } from './shop-checkout';
import { Badge, CopyButton, Logo, PostPurchaseDeliverableCard, Price, ProductArt, Rating, Segmented, Stepper, StoreNotice } from './shop-ui';

type Tab = 'store' | 'tasks' | 'orders' | 'wallet' | 'profile';
type Sheet =
  | null
  | { kind: 'order'; product: Product; planIdx: number; qty: number }
  | { kind: 'topup'; usd: number }
  | { kind: 'task'; task: Task }
  | { kind: 'quest'; quest: Quest; force?: 'reward'; sub?: string }
  | { kind: 'redeem' };

export type MiniInitial = {
  tab?: Tab;
  productId?: string;
  sheet?: 'order' | 'topup' | 'task' | 'quest';
  step?: Step;
  taskId?: string;
  questId?: string;
  force?: 'reward';
  sub?: string;
};

export function TgShopApp() {
  return (
    <StoreProvider isTelegramMode>
      <MiniAppShell />
    </StoreProvider>
  );
}

function MiniAppShell() {
  const { lang, theme, gateRequired, gatePassed } = useStore();
  const [tgState, setTgState] = useState<{
    inTelegram: boolean;
    isFullscreen: boolean;
    topInset: number;
    bottomInset: number;
  }>({ inTelegram: false, isFullscreen: false, topInset: 0, bottomInset: 0 });

  useEffect(() => {
    let requestedFullscreen = false;
    const syncTg = () => {
      const tg = getTelegramWebApp();
      const inside = isInsideTelegramWebView();
      if (!tg) {
        setTgState((prev) => (prev.inTelegram ? { inTelegram: false, isFullscreen: false, topInset: 0, bottomInset: 0 } : prev));
        return;
      }
      const bgHex = theme === 'dark' ? '#0a0a0b' : '#f6f3ee';
      try {
        tg.ready?.();
        tg.expand?.();
        tg.disableVerticalSwipes?.();
        tg.setHeaderColor?.(bgHex);
        tg.setBackgroundColor?.(bgHex);
        tg.setBottomBarColor?.(bgHex);
        if (inside && !requestedFullscreen && typeof tg.requestFullscreen === 'function' && !tg.isFullscreen) {
          requestedFullscreen = true;
          tg.requestFullscreen();
        }
        if (inside && typeof tg.lockOrientation === 'function') {
          tg.lockOrientation();
        }
      } catch {
        // ignore unsupported methods on older Telegram clients
      }
      const safeTop = (tg.safeAreaInset?.top ?? 0) + (tg.contentSafeAreaInset?.top ?? 0);
      const safeBottom = (tg.safeAreaInset?.bottom ?? 0) + (tg.contentSafeAreaInset?.bottom ?? 0);
      const isFs = Boolean(tg.isFullscreen);
      setTgState({
        inTelegram: inside,
        isFullscreen: isFs,
        topInset: safeTop,
        bottomInset: safeBottom,
      });
    };

    const t0 = window.setTimeout(syncTg, 0);
    const t1 = window.setTimeout(syncTg, 200);
    const t2 = window.setTimeout(syncTg, 600);
    const tg = getTelegramWebApp();
    const events = ['fullscreenChanged', 'fullscreenFailed', 'safeAreaChanged', 'contentSafeAreaChanged', 'viewportChanged'];
    events.forEach((ev) => tg?.onEvent?.(ev, syncTg));
    return () => {
      window.clearTimeout(t0);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      events.forEach((ev) => tg?.offEvent?.(ev, syncTg));
    };
  }, [theme]);

  const { inTelegram, isFullscreen, topInset, bottomInset } = tgState;
  const topPad = inTelegram
    ? topInset > 0
      ? `${topInset}px`
      : isFullscreen
        ? 'max(calc(var(--tg-safe-area-inset-top, env(safe-area-inset-top, 0px)) + var(--tg-content-safe-area-inset-top, 0px)), 84px)'
        : 'calc(var(--tg-safe-area-inset-top, env(safe-area-inset-top, 0px)) + var(--tg-content-safe-area-inset-top, 0px))'
    : '0px';
  const bottomPad = inTelegram
    ? bottomInset > 0
      ? `${bottomInset}px`
      : 'max(var(--tg-safe-area-inset-bottom, 0px), env(safe-area-inset-bottom, 0px))'
    : 'env(safe-area-inset-bottom, 0px)';

  return (
    <div className="vg-store" data-theme={theme} dir={lang === 'fa' ? 'rtl' : 'ltr'} lang={lang}>
      <div className={`flex min-h-[100dvh] w-full justify-center ${inTelegram ? 'bg-bg' : 'bg-[#070605]'}`}>
        <div
          className={`relative h-[100dvh] w-full overflow-hidden bg-bg text-ink ${
            inTelegram ? '' : 'max-w-[440px] sm:border-x sm:border-line'
          }`}
        >
          {gateRequired && !gatePassed ? (
            <JoinGate topPad={topPad} />
          ) : (
            <MiniApp inTelegram={inTelegram} isFullscreen={isFullscreen} topPad={topPad} bottomPad={bottomPad} />
          )}
        </div>
      </div>
    </div>
  );
}

function JoinGate({ topPad = '0px' }: { topPad?: string }) {
  const { lang, t, settings, user, gateError, verifyingGate, verifyGate } = useStore();
  return (
    <div className="relative flex h-full flex-col items-center justify-center overflow-y-auto px-5 pb-8" style={{ paddingTop: `calc(${topPad} + 2rem)` }}>
      <div className="grid-bg pointer-events-none absolute inset-0 opacity-50" />
      <div className="glow-orb pointer-events-none absolute -top-20 left-1/2 size-80 -translate-x-1/2 opacity-75" />
      <div className="relative z-10 w-full rounded-[26px] border border-line-strong bg-surface/95 p-6 shadow-2xl backdrop-blur anim-fade">
        <div className="flex justify-center">
          <Logo size="lg" />
        </div>
        <h1 className="display mt-5 text-center text-[32px] rtl:text-[26px]">
          {lang === 'fa' ? (
            <>
              برای ورود، <em>عضو شوید.</em>
            </>
          ) : (
            <>
              Join to <em>continue.</em>
            </>
          )}
        </h1>
        <p className="mt-2 text-center text-[13px] leading-6 text-ink-2">
          {t({
            en: 'Join our official Telegram channel and community group to unlock the store and instant delivery.',
            fa: 'برای دسترسی به فروشگاه، تخفیف‌ها و تحویل آنی ابتدا عضو کانال و گروه رسمی ویگاس شوید.',
          })}
        </p>

        <div className="mt-5 space-y-2.5">
          {settings.channelUrl && (
            <a
              href={settings.channelUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 rounded-2xl border border-line bg-bg p-3.5 transition hover:border-line-strong"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#2aabee]/15 text-[#2aabee]">
                <Send className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-[13.5px] font-bold text-ink">{t({ en: 'Official Channel', fa: 'کانال رسمی ویگاس' })}</div>
                <div dir="ltr" className="truncate font-mono text-[11px] text-ink-3">
                  @{settings.channelUsername}
                </div>
              </div>
              <span className={`rounded-full px-3 py-1 text-[11.5px] font-bold ${user?.channelJoined ? 'bg-mint/12 text-mint' : 'bg-accent/15 text-accent'}`}>
                {user?.channelJoined ? t({ en: 'Joined', fa: 'عضو شدید' }) : t({ en: 'Join', fa: 'عضویت' })}
              </span>
            </a>
          )}

          {settings.groupUrl && (
            <a
              href={settings.groupUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 rounded-2xl border border-line bg-bg p-3.5 transition hover:border-line-strong"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#2aabee]/15 text-[#2aabee]">
                <Users className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-[13.5px] font-bold text-ink">{t({ en: 'Community Group', fa: 'گروه گفتگوی ویگاس' })}</div>
                <div dir="ltr" className="truncate font-mono text-[11px] text-ink-3">
                  @{settings.groupUsername}
                </div>
              </div>
              <span className={`rounded-full px-3 py-1 text-[11.5px] font-bold ${user?.groupJoined ? 'bg-mint/12 text-mint' : 'bg-accent/15 text-accent'}`}>
                {user?.groupJoined ? t({ en: 'Joined', fa: 'عضو شدید' }) : t({ en: 'Join', fa: 'عضویت' })}
              </span>
            </a>
          )}
        </div>

        {gateError && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-danger/30 bg-danger/10 p-3 text-[12px] font-semibold text-danger">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <span>{gateError}</span>
          </div>
        )}

        <button
          type="button"
          disabled={verifyingGate}
          onClick={() => void verifyGate()}
          className="btn-accent mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-full text-[14.5px] font-bold disabled:opacity-50"
        >
          {verifyingGate && <Loader2 className="size-4 animate-spin" />}
          {t({ en: "I've joined · Enter store", fa: 'عضو شدم · ورود به فروشگاه' })}
        </button>
      </div>
    </div>
  );
}

function resolveTabParam(raw: string | null): Tab | null {
  if (!raw) return null;
  const v = raw.toLowerCase();
  if (v === 'store') return 'store';
  if (v === 'tasks') return 'tasks';
  if (v === 'orders') return 'orders';
  if (v === 'wallet' || v === 'balance') return 'wallet';
  if (v === 'profile' || v === 'support') return 'profile';
  return null;
}

function parseProductSlugFromStartParam(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('p_')) {
    const rest = trimmed.slice(2);
    const refIdx = rest.indexOf('_ref_');
    return (refIdx > 0 ? rest.slice(0, refIdx) : rest).trim().toLowerCase() || null;
  }
  return null;
}

function readDeepLinkProductSlug(): string | null {
  if (typeof window === 'undefined') return null;
  const sp = new URLSearchParams(window.location.search);
  const direct = sp.get('product') || sp.get('p');
  if (direct && direct.trim()) return direct.trim().toLowerCase();
  const fromQueryStart = parseProductSlugFromStartParam(sp.get('tgWebAppStartParam') || sp.get('startapp'));
  if (fromQueryStart) return fromQueryStart;
  const tg = getTelegramWebApp();
  const fromTg = parseProductSlugFromStartParam(tg?.initDataUnsafe?.start_param);
  if (fromTg) return fromTg;
  return null;
}

export default function MiniApp({
  initial = {},
  inTelegram = false,
  isFullscreen = false,
  topPad = '0px',
  bottomPad = '0px',
}: {
  initial?: MiniInitial;
  inTelegram?: boolean;
  isFullscreen?: boolean;
  topPad?: string;
  bottomPad?: string;
}) {
  const { lang, setLang, theme, setTheme, t, products, taskList, questList, returnNotice, dbUnavailable, dismissReturnNotice } = useStore();
  const initProduct = initial.productId ? products.find((p) => p.id === initial.productId) ?? null : null;
  const [tab, setTab] = useState<Tab>(initial.tab ?? 'store');
  const [open, setOpen] = useState<Product | null>(initProduct);

  const openProduct = (p: Product | null) => {
    setOpen(p);
    if (typeof window !== 'undefined' && !inTelegram) {
      const url = new URL(window.location.href);
      if (p) url.searchParams.set('product', p.id);
      else url.searchParams.delete('product');
      window.history.replaceState(null, '', url.pathname + url.search);
    }
  };

  useEffect(() => {
    const id = window.setTimeout(() => {
      if (!initial.tab) {
        const fromTab = resolveTabParam(new URLSearchParams(window.location.search).get('tab'));
        if (fromTab) setTab(fromTab);
      }
      if (!initial.productId) {
        const slug = readDeepLinkProductSlug();
        if (slug) {
          const found = products.find((x) => x.id.toLowerCase() === slug);
          if (found) setOpen(found);
        }
      }
    }, 0);
    return () => window.clearTimeout(id);
  }, [initial.tab, initial.productId, products]);
  const [sheet, setSheet] = useState<Sheet>(() => {
    if (initial.sheet === 'order' && initProduct) {
      return { kind: 'order', product: initProduct, planIdx: Math.min(1, initProduct.plans.length - 1), qty: 1 };
    }
    if (initial.sheet === 'topup') return { kind: 'topup', usd: 10 };
    if (initial.sheet === 'task' && initial.taskId) {
      const foundTask = taskList.find((x) => x.id === initial.taskId);
      return foundTask ? { kind: 'task', task: foundTask } : null;
    }
    if (initial.sheet === 'quest' && initial.questId) {
      const foundQuest = questList.find((x) => x.id === initial.questId);
      return foundQuest ? { kind: 'quest', quest: foundQuest, force: initial.force, sub: initial.sub } : null;
    }
    return null;
  });

  // Wire native Telegram BackButton cleanly when inside Telegram WebView
  useEffect(() => {
    const tg = getTelegramWebApp();
    const bb = tg?.BackButton;
    if (!inTelegram || !bb) return;

    const needsBack = Boolean(sheet || open || tab !== 'store');
    const onBack = () => {
      if (sheet) setSheet(null);
      else if (open) setOpen(null);
      else if (tab !== 'store') setTab('store');
    };

    if (needsBack) {
      bb.show?.();
      bb.onClick?.(onBack);
    } else {
      bb.hide?.();
    }

    return () => {
      bb.offClick?.(onBack);
    };
  }, [inTelegram, sheet, open, tab]);

  return (
    <div className="relative flex h-full flex-col overflow-hidden bg-bg text-ink">
      {/* Fullscreen ambient top backdrop fading smoothly under Telegram's floating Close/Menu capsules */}
      {inTelegram && (
        <div
          className="pointer-events-none absolute inset-x-0 top-0 z-20 bg-gradient-to-b from-bg via-bg/92 to-transparent"
          style={{ height: isFullscreen ? `calc(${topPad} + 14px)` : topPad }}
        />
      )}

      {/* Clean Vigas App Header for browser preview (hidden inside real Telegram so native fullscreen capsules shine cleanly) */}
      {!inTelegram && (
        <header className="flex h-13 shrink-0 items-center justify-between border-b border-line bg-bg/90 px-4 backdrop-blur-xl">
          <div className="flex items-center gap-2">
            <Logo />
            <span className="rounded-md bg-accent/12 px-1.5 py-0.5 font-mono text-[10px] font-bold text-accent">
              {t({ en: 'MINI APP', fa: 'مینی‌اپ' })}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              aria-label="Toggle theme"
              className="grid size-8 place-items-center rounded-full border border-line bg-surface text-ink-2 hover:text-ink"
            >
              {theme === 'dark' ? <Sun className="size-3.5" /> : <Moon className="size-3.5" />}
            </button>
            <Segmented size="sm" value={lang} onChange={setLang} options={[{ v: 'en', label: 'EN' }, { v: 'fa', label: 'فا' }]} />
          </div>
        </header>
      )}

      <div
        className="no-scrollbar relative flex-1 overflow-y-auto"
        style={inTelegram ? { paddingTop: topPad } : undefined}
      >
        {tab === 'store' && <StoreTab onOpen={openProduct} onTopUp={() => setTab('wallet')} onTasks={() => setTab('tasks')} />}
        {tab === 'tasks' && <TasksTab onOpen={(task) => setSheet({ kind: 'task', task })} onQuest={(quest) => setSheet({ kind: 'quest', quest })} />}
        {tab === 'orders' && <OrdersTab />}
        {tab === 'wallet' && (
          <WalletTab
            onTopUp={(usd) => setSheet({ kind: 'topup', usd })}
            onRedeem={() => setSheet({ kind: 'redeem' })}
            onInvite={() => setTab('profile')}
            onTasks={() => setTab('tasks')}
          />
        )}
        {tab === 'profile' && <ProfileTab />}
        <div className="h-28" />
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-24 bg-gradient-to-t from-bg/80 to-transparent" />
      {/* Floating glass tab bar: the active tab is a labelled pill, the rest are icons. */}
      <nav
        aria-label={t({ en: 'Sections', fa: 'بخش‌ها' })}
        className="absolute inset-x-0 z-20 flex justify-center"
        style={{ bottom: `max(0.9rem, ${bottomPad})` }}
      >
        <div className="glass-nav flex items-center gap-1 rounded-full p-1.5">
          {(
            [
              ['store', Store, { en: 'Store', fa: 'فروشگاه' }],
              ['tasks', Gift, { en: 'Rewards', fa: 'جوایز' }],
              ['orders', Package, { en: 'Orders', fa: 'سفارش‌ها' }],
              ['wallet', Wallet, { en: 'Wallet', fa: 'کیف پول' }],
              ['profile', User, { en: 'Account', fa: 'حساب' }],
            ] as const
          ).map(([id, Icon, label]) => {
            const on = tab === id;
            return (
              <button
                key={id}
                type="button"
                aria-label={tr(label, lang)}
                aria-current={on ? 'page' : undefined}
                onClick={() => {
                  setTab(id);
                  openProduct(null);
                }}
                className={`flex h-[46px] items-center justify-center gap-1.5 rounded-full text-[13px] font-semibold transition-all ${
                  on ? 'bg-ink px-4 text-bg' : 'w-[46px] text-ink-2'
                }`}
              >
                <Icon className="size-[20px] shrink-0" strokeWidth={on ? 2.2 : 1.8} />
                {on && <span className="whitespace-nowrap">{tr(label, lang)}</span>}
              </button>
            );
          })}
        </div>
      </nav>

      {(returnNotice || dbUnavailable) && !sheet && (
        <StoreNotice
          onOrders={() => {
            dismissReturnNotice();
            openProduct(null);
            setTab('orders');
          }}
          topPad={inTelegram ? topPad : '0px'}
        />
      )}

      {open && (
        <ProductScreen
          p={open}
          inTelegram={inTelegram}
          topPad={topPad}
          bottomPad={bottomPad}
          onBack={() => openProduct(null)}
          onTopUp={() => {
            openProduct(null);
            setTab('wallet');
          }}
          onBuy={(planIdx, qty) => setSheet({ kind: 'order', product: open, planIdx, qty })}
        />
      )}

      {sheet && (
        <div className="absolute inset-0 z-40 flex flex-col justify-end">
          <div className="absolute inset-0 bg-black/55 backdrop-blur-[2px] anim-fade" onClick={() => setSheet(null)} />
          <div className="no-scrollbar relative max-h-[92%] overflow-y-auto rounded-t-[28px] border-t border-line-strong bg-bg px-4 pb-6 pt-2 anim-sheet">
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-line-strong" />
            {sheet.kind === 'order' ? (
              <Checkout
                mode="order"
                product={sheet.product}
                plan={sheet.product.plans[sheet.planIdx]}
                qty={sheet.qty}
                usd={sheet.product.plans[sheet.planIdx]!.usd * sheet.qty}
                initialStep={initial.step}
                onClose={() => setSheet(null)}
                onViewOrders={() => {
                  setSheet(null);
                  setOpen(null);
                  setTab('orders');
                }}
              />
            ) : sheet.kind === 'quest' ? (
              <QuestDetail q={sheet.quest} forceView={sheet.force} initialSub={sheet.sub} onClose={() => setSheet(null)} />
            ) : sheet.kind === 'task' ? (
              <TaskDetail task={sheet.task} onClose={() => setSheet(null)} />
            ) : sheet.kind === 'redeem' ? (
              <RedeemSheet onClose={() => setSheet(null)} />
            ) : (
              <Checkout mode="topup" usd={sheet.usd} initialStep={initial.sheet === 'topup' ? initial.step : undefined} onClose={() => setSheet(null)} />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function RedeemSheet({ onClose }: { onClose: () => void }) {
  const { lang, rate, t, redeemGiftCode } = useStore();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<{ ok: boolean; msg: string } | null>(null);

  const submit = async () => {
    if (code.trim().length < 3) return;
    setBusy(true);
    const r = await redeemGiftCode(code.trim());
    setBusy(false);
    if (r.ok) {
      setRes({
        ok: true,
        msg:
          lang === 'fa'
            ? `مبلغ ${money(r.amountUsd ?? 5, 'fa', { rate })} به کیف پول شما اضافه شد.`
            : `${money(r.amountUsd ?? 5, 'en', { rate })} added to your wallet!`,
      });
      setCode('');
    } else {
      setRes({ ok: false, msg: r.error || t({ en: 'Invalid gift code', fa: 'کد هدیه معتبر نیست' }) });
    }
  };

  return (
    <div className="anim-fade">
      <div className="flex items-center justify-between pb-4">
        <span className="size-9" />
        <h3 className="text-[15px] font-bold">{t({ en: 'Redeem gift code', fa: 'اعمال کد هدیه' })}</h3>
        <button type="button" onClick={onClose} className="grid size-9 place-items-center rounded-full border border-line bg-raised text-ink">
          <X className="size-4" />
        </button>
      </div>
      <p className="text-[12.5px] leading-6 text-ink-2">
        {t({ en: 'Enter your Vigas wallet gift code.', fa: 'کد هدیه کیف پول ویگاس را وارد کنید.' })}
      </p>
      <input
        dir="ltr"
        value={code}
        onChange={(e) => setCode(e.target.value.toUpperCase())}
        placeholder="GIFT-CODE"
        className="mt-3 h-12 w-full rounded-xl border border-line bg-surface px-4 text-center font-mono text-[15px] font-bold tracking-widest text-ink outline-none focus:border-accent"
      />
      {res && <div className={`mt-3 text-center text-[12.5px] font-semibold ${res.ok ? 'text-mint' : 'text-danger'}`}>{res.msg}</div>}
      <button
        type="button"
        disabled={busy || code.trim().length < 3}
        onClick={() => void submit()}
        className="btn-accent mt-5 h-12 w-full rounded-full text-[14.5px] font-bold disabled:opacity-40"
      >
        {busy ? '…' : t({ en: 'Redeem', fa: 'اعمال کد هدیه' })}
      </button>
    </div>
  );
}

/* ───────────────────────── Store ───────────────────────── */

function StoreTab({ onOpen, onTopUp, onTasks }: { onOpen: (p: Product) => void; onTopUp: () => void; onTasks: () => void }) {
  const { lang, t, balance, products, user, streak, tasks, taskList } = useStore();
  const openTasks = taskList.filter((x) => !['done', 'review'].includes(tasks[x.id] ?? 'todo')).length;
  const [cat, setCat] = useState<Cat>('all');
  const [q, setQ] = useState('');
  const list = useMemo(
    () =>
      products.filter((p) => (cat === 'all' || p.cat === cat) && (!q || (p.name.en + p.name.fa + p.tagline.en + p.tagline.fa).toLowerCase().includes(q.toLowerCase()))),
    [cat, products, q],
  );
  const trending = useMemo(() => [...products].sort((a, b) => b.sold - a.sold).slice(0, 6), [products]);
  const displayName = user?.firstName || t({ en: 'Vigas Member', fa: 'کاربر ویگاس' });
  const initialLetter = displayName.slice(0, 1).toUpperCase();

  return (
    <div className="anim-fade">
      <div className="flex items-center gap-3 px-4 pt-4">
        <div className="grid size-10 shrink-0 place-items-center rounded-full bg-raised text-[15px] font-bold text-gold">{initialLetter}</div>
        <div className="min-w-0 flex-1 leading-tight">
          <div className="text-[12px] text-ink-3">{t({ en: 'Welcome back', fa: 'سلام، خوش برگشتی' })}</div>
          <div className="truncate text-[16px] font-bold">{displayName}</div>
        </div>
      </div>

      {/* Wallet: the store's money card */}
      <div className="px-4 pt-4">
        <div className="tape-card relative overflow-hidden rounded-[24px] p-[18px]">
          <div className="relative flex items-center justify-between">
            <span className="text-[13px] text-white/65">{t({ en: 'Wallet balance', fa: 'موجودی کیف پول' })}</span>
            {streak > 0 && (
              <span className="rounded-full bg-[#3ee39b]/12 px-2.5 py-0.5 text-[12px] font-semibold text-[#3ee39b]">
                {t({ en: `${streak}-day streak`, fa: `${num(streak, lang)} روز پیاپی` })}
              </span>
            )}
          </div>
          <div className="relative mt-3" dir="ltr">
            <Price usd={balance} className={`serif-num block text-white ${lang === 'fa' ? 'text-[38px]' : 'text-[46px]'}`} />
          </div>
          <div className="relative mt-4 grid grid-cols-2 gap-2">
            <button type="button" onClick={onTopUp} className="btn-accent flex h-11 items-center justify-center gap-1.5 rounded-full text-[14px] font-bold">
              <Plus className="size-4" strokeWidth={2.6} />
              {t({ en: 'Top up', fa: 'شارژ کیف پول' })}
            </button>
            <button type="button" onClick={onTasks} className="flex h-11 items-center justify-center gap-1.5 rounded-full bg-white/10 text-[14px] font-semibold text-white">
              <Gift className="size-4" />
              {openTasks > 0 ? t({ en: 'Earn credit', fa: 'کسب اعتبار رایگان' }) : t({ en: 'Rewards', fa: 'جوایز' })}
            </button>
          </div>
        </div>
      </div>

      <div className="px-4 pt-4">
        <div className="flex h-12 items-center gap-2 rounded-2xl bg-surface px-3.5 ring-1 ring-line focus-within:ring-accent">
          <Search className="size-4 text-ink-3" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label={t({ en: 'Search products', fa: 'جستجوی محصولات' })}
            placeholder={t({ en: 'Search ChatGPT, Claude, Telegram…', fa: 'جستجوی ChatGPT، کلود، تلگرام…' })}
            className="flex-1 bg-transparent text-[14px] text-ink outline-none placeholder:text-ink-3"
          />
          {q && (
            <button type="button" onClick={() => setQ('')} aria-label={t({ en: 'Clear', fa: 'پاک کردن' })} className="text-ink-3">
              <X className="size-4" />
            </button>
          )}
        </div>
      </div>

      {/* category chips */}
      <div className="sticky top-0 z-10 mt-3 bg-bg/90 py-2 backdrop-blur-lg">
        <div className="no-scrollbar flex gap-2 overflow-x-auto px-4">
          {CATS.map((c) => (
            <button
              key={c.id}
              type="button"
              aria-pressed={cat === c.id}
              onClick={() => setCat(c.id)}
              className={`h-9 shrink-0 rounded-full px-4 text-[13px] font-semibold transition ${
                cat === c.id ? 'bg-ink text-bg' : 'bg-surface text-ink-2'
              }`}
            >
              {tr(c.label, lang)}
              <span className="ms-1.5 font-mono text-[10px] opacity-55">
                {num(c.id === 'all' ? products.length : products.filter((p) => p.cat === c.id).length, lang)}
              </span>
            </button>
          ))}
        </div>
      </div>

      {!q && cat === 'all' && (
        <section className="mt-3">
          <div className="flex items-baseline justify-between px-4">
            <h2 className="text-[17px] font-bold">{t({ en: 'Best sellers this week', fa: 'پرفروش‌های هفته' })}</h2>
            <span className="text-[12px] text-ink-3">{t({ en: 'swipe', fa: 'بکشید' })}</span>
          </div>
          <div className="no-scrollbar mt-3 flex snap-x gap-3 overflow-x-auto px-4 pb-1">
            {trending.map((p) => {
              const min = Math.min(...p.plans.map((x) => x.usd));
              const was = Math.max(0, ...p.plans.map((x) => x.was ?? 0));
              return (
                <button key={p.id} type="button" onClick={() => onOpen(p)} className="w-[156px] shrink-0 snap-start text-start">
                  <ProductArt p={p} size="sm" className="aspect-[4/5] rounded-[20px] ring-1 ring-line" />
                  <div className="mt-2 truncate text-[13.5px] font-semibold">{tr(p.name, lang)}</div>
                  <div className="flex items-baseline gap-1.5 text-[12px] text-ink-3">
                    <span>{t({ en: 'from', fa: 'از' })}</span>
                    <Price usd={min} className="font-bold text-ink" />
                    {was > min && (
                      <s className="text-[11px]">
                        <Price usd={was} />
                      </s>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      <section className="mt-6 px-4">
        <h2 className="text-[16px] font-bold">
          {cat === 'all' ? t({ en: 'All products', fa: 'همه محصولات' }) : tr(CATS.find((c) => c.id === cat)!.label, lang)}
          <span className="ms-2 font-mono text-[12px] font-medium text-ink-3">{num(list.length, lang)}</span>
        </h2>
        <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-5">
          {list.map((p) => (
            <ProductCard key={p.id} p={p} onOpen={() => onOpen(p)} />
          ))}
        </div>
        {list.length === 0 && <div className="py-16 text-center text-[13px] text-ink-3">{t({ en: 'Nothing found', fa: 'موردی پیدا نشد' })}</div>}
      </section>
    </div>
  );
}

function ProductCard({ p, onOpen }: { p: Product; onOpen: () => void }) {
  const { lang, t } = useStore();
  const min = Math.min(...p.plans.map((x) => x.usd));
  const was = Math.max(0, ...p.plans.map((x) => x.was ?? 0));
  const off = was > min ? Math.round((1 - min / was) * 100) : 0;
  return (
    <button type="button" onClick={onOpen} className="group text-start transition active:scale-[0.98]">
      <div className="relative">
        <ProductArt p={p} size="sm" className="aspect-[1/1] rounded-[20px] ring-1 ring-line" />
        {off > 0 && (
          <span className="absolute bottom-2 end-2 rounded-full bg-accent px-2 py-0.5 text-[11px] font-bold text-white">
            {t({ en: `-${off}%`, fa: `${num(off, lang)}٪ تخفیف` })}
          </span>
        )}
      </div>
      <div className="mt-2 truncate text-[13.5px] font-semibold">{tr(p.name, lang)}</div>
      <div className="mt-0.5 truncate text-[11.5px] text-ink-3">{tr(p.tagline, lang)}</div>
      <div className="mt-1 flex items-baseline gap-1.5">
        <Price usd={min} className="text-[14.5px] font-bold" />
        {p.stock <= 0 && <span className="text-[11px] font-semibold text-danger">{t({ en: 'Sold out', fa: 'ناموجود' })}</span>}
      </div>
    </button>
  );
}

export function TasksPromo({ onClick }: { onClick: () => void }) {
  const { lang, t, tasks, taskList } = useStore();
  const open = taskList.filter((x) => !['done', 'review'].includes(tasks[x.id] ?? 'todo'));
  if (open.length === 0) return null;
  const total = open.reduce((a, b) => a + b.reward, 0);
  const Chev = lang === 'fa' ? ChevronLeft : ChevronRight;
  return (
    <button type="button" onClick={onClick} className="mx-4 mt-3 flex w-[calc(100%-2rem)] items-center gap-3 rounded-2xl border border-mint/25 bg-mint/[0.07] p-3 text-start">
      <span className="grid size-10 place-items-center rounded-xl bg-mint/15 text-mint">
        <ListChecks className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13.5px] font-bold">
          {num(open.length, lang)} {t({ en: 'tasks waiting for you', fa: 'تسک فعال منتظر شماست' })}
        </span>
        <span className="mt-0.5 flex items-center gap-1 text-[11.5px] text-ink-3">
          {t({ en: 'Earn up to', fa: 'تا سقف' })} <RewardPill usd={total} /> {t({ en: 'for your wallet', fa: 'برای کیف پول' })}
        </span>
      </span>
      <Chev className="size-4 text-ink-3" />
    </button>
  );
}

/* ───────────────────────── Tasks ───────────────────────── */

function TasksTab({ onOpen, onQuest }: { onOpen: (t: Task) => void; onQuest: (q: Quest) => void }) {
  const { lang, t, balance, tasks, taskList, questList } = useStore();
  const [f, setF] = useState<'all' | 'todo' | 'done'>('todo');
  const list = filterTasks(f, tasks, taskList);
  return (
    <div className="px-4 pt-4 anim-fade">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-[22px] font-bold leading-tight">{t({ en: 'Rewards & credit', fa: 'جوایز و اعتبار' })}</h1>
          <p className="text-[12.5px] text-ink-3">{t({ en: 'Simple tasks, real wallet credit', fa: 'کار ساده انجام بده، اعتبار کیف پول بگیر' })}</p>
        </div>
        <Price usd={balance} className="rounded-full bg-mint/10 px-3 py-1.5 font-mono text-[13px] font-semibold text-mint" />
      </div>
      <div className="mt-4">
        <DailyCheckin />
      </div>
      <div className="mt-3">
        <GiftCodeInline />
      </div>
      <div className="mt-4">
        <TasksSummary />
      </div>
      {questList.length > 0 && (
        <>
          <div className="mb-3 mt-6 flex items-end justify-between">
            <div>
              <h2 className="text-[16px] font-bold">{lang === 'fa' ? 'باکس‌های جایزه' : 'Reward boxes'}</h2>
              <p className="text-[11.5px] text-ink-3">{lang === 'fa' ? 'چند تسک، یک جایزه بزرگ' : 'A few tasks, one big prize'}</p>
            </div>
            <span className="font-mono text-[11px] text-ink-3">{num(questList.length, lang)}</span>
          </div>
          <div className="no-scrollbar -mx-4 flex snap-x items-stretch gap-3 overflow-x-auto px-4 pb-1">
            {questList.map((q) => (
              <QuestCard key={q.id} q={q} onOpen={() => onQuest(q)} className="w-[248px] shrink-0 snap-start" />
            ))}
          </div>
        </>
      )}
      <div className="mb-3 mt-6 flex items-center justify-between">
        <TaskFilters value={f} onChange={setF} />
        <span className="font-mono text-[11px] text-ink-3">{num(list.length, lang)}</span>
      </div>
      <div className="space-y-2.5">
        {list.map((task) => (
          <TaskCard key={task.id} task={task} onOpen={() => onOpen(task)} />
        ))}
      </div>
    </div>
  );
}

/* ───────────────────────── Product ───────────────────────── */

function ProductScreen({
  p,
  inTelegram = false,
  topPad = '0px',
  bottomPad = '0px',
  onBack,
  onTopUp,
  onBuy,
}: {
  p: Product;
  inTelegram?: boolean;
  topPad?: string;
  bottomPad?: string;
  onBack: () => void;
  onTopUp: () => void;
  onBuy: (planIdx: number, qty: number) => void;
}) {
  const { lang, t, balance, settings, capabilities } = useStore();
  const payHint = [
    t({ en: 'Wallet', fa: 'کیف پول' }),
    capabilities.avexpay ? t({ en: 'Online payment', fa: 'پرداخت آنلاین' }) : null,
    capabilities.card && lang === 'fa' ? 'کارت به کارت' : null,
    capabilities.stars ? t({ en: 'Telegram Stars', fa: 'استارز' }) : null,
    capabilities.oxapay || capabilities.manualCrypto ? t({ en: 'Crypto', fa: 'ارز دیجیتال' }) : null,
  ]
    .filter(Boolean)
    .join(' · ');
  const [pi, setPi] = useState(Math.min(1, p.plans.length - 1));
  const [qty, setQty] = useState(1);
  const [copiedLink, setCopiedLink] = useState(false);
  const plan = p.plans[pi] ?? p.plans[0]!;
  const maxQty = Math.min(10, p.stock);
  const Back = lang === 'fa' ? ArrowRight : ArrowLeft;
  const botUser = (settings.botUsername || 'vigasai').replace(/^@/, '');
  const shareLink = `https://t.me/${botUser}?start=p_${p.id}`;
  const shareDisplay = `t.me/${botUser}?start=p_${p.id}`;

  const copyProductLink = () => {
    navigator.clipboard?.writeText(shareLink).catch(() => {});
    getTelegramWebApp()?.HapticFeedback?.impactOccurred?.('light');
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 1800);
  };

  const shareToTelegram = () => {
    const shareText = lang === 'fa' ? `${tr(p.name, 'fa')} — تحویل آنی در ویگاس استور` : `${tr(p.name, 'en')} — Instant delivery on Vigas Store`;
    const url = `https://t.me/share/url?url=${encodeURIComponent(shareLink)}&text=${encodeURIComponent(shareText)}`;
    const tg = getTelegramWebApp();
    if (tg?.openTelegramLink) tg.openTelegramLink(url);
    else window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="absolute inset-0 z-30 flex flex-col bg-bg anim-fade">
      <div className="shrink-0 border-b border-line bg-bg/92 px-4 backdrop-blur-xl" style={{ paddingTop: topPad }}>
        <div className="flex h-13 items-center justify-between gap-2">
          {!inTelegram ? (
            <button type="button" onClick={onBack} className="flex shrink-0 items-center gap-1.5 text-[14px] font-semibold text-accent">
              <Back className="size-4" />
              {t({ en: 'Back', fa: 'بازگشت' })}
            </button>
          ) : (
            <div className="min-w-0 truncate text-[15px] font-bold text-ink">{tr(p.name, lang)}</div>
          )}
          {!inTelegram && <div className="min-w-0 truncate text-[13.5px] font-bold">{tr(p.name, lang)}</div>}
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={copyProductLink}
              aria-label={t({ en: 'Copy product link', fa: 'کپی لینک محصول' })}
              className={`flex h-8 items-center gap-1 rounded-full border px-2.5 text-[11.5px] font-semibold transition ${
                copiedLink ? 'border-mint/40 bg-mint/12 text-mint' : 'border-line bg-surface text-ink-2 hover:border-line-strong hover:text-ink'
              }`}
            >
              {copiedLink ? <Check className="size-3.5" strokeWidth={2.6} /> : <Link2 className="size-3.5" />}
              <span>{copiedLink ? t({ en: 'Copied', fa: 'کپی شد' }) : t({ en: 'Link', fa: 'لینک' })}</span>
            </button>
            <button type="button" onClick={onTopUp} className="flex shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface py-1 pe-1 ps-2.5">
              <Price usd={balance} className="text-[11.5px] font-bold tabular-nums" />
              <span className="grid size-6 place-items-center rounded-full bg-accent text-white">
                <Plus className="size-3" strokeWidth={2.6} />
              </span>
            </button>
          </div>
        </div>
      </div>
      <div className="no-scrollbar flex-1 overflow-y-auto pb-32">
        <ProductArt p={p} size="lg" className="h-[220px] w-full" />
        <div className="px-4 pt-4">
          <h1 className="text-[22px] font-bold tracking-tight">{tr(p.name, lang)}</h1>
          <p className="mt-0.5 text-[13px] text-ink-2">{tr(p.tagline, lang)}</p>
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="rounded-full border border-line bg-surface px-2.5 py-1">
              <Rating value={p.rating} />
            </span>
            <span className="rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-semibold text-ink-2">
              {num(p.sold, lang)} {t({ en: 'sold', fa: 'فروش' })}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-semibold text-mint">
              <ShieldCheck className="size-3" />
              {tr(p.warranty, lang)}
            </span>
            {p.badge && <Badge kind={p.badge} />}
          </div>
        </div>

        {p.plans.length > 1 && (
          <fieldset className="mt-5 px-4">
            <legend className="kicker mb-2">{t({ en: 'Choose a plan', fa: 'انتخاب پلن' })}</legend>
            <div className="grid gap-2" role="radiogroup">
              {p.plans.map((pl, i) => {
                const on = pi === i;
                return (
                  <button
                    key={pl.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setPi(i)}
                    className={`flex min-h-[58px] items-center gap-3 rounded-2xl px-3.5 py-2 text-start transition ${
                      on ? 'border-[1.5px] border-accent bg-accent/[0.08]' : 'border border-line bg-surface'
                    }`}
                  >
                    <span className={`size-5 shrink-0 rounded-full ${on ? 'border-[6px] border-accent' : 'border-2 border-ink-3'}`} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-semibold">{tr(pl.label, lang)}</span>
                      <span className={`block truncate text-[12px] ${on ? 'text-accent-2' : 'text-ink-3'}`}>{tr(pl.note, lang)}</span>
                    </span>
                    <Price usd={pl.usd} className="text-[16px] font-bold" />
                    {pl.was && pl.was > pl.usd && (
                      <s className="text-[12px] text-ink-3">
                        <Price usd={pl.was} />
                      </s>
                    )}
                  </button>
                );
              })}
            </div>
          </fieldset>
        )}

        <div className="mx-4 mt-4 flex items-center justify-between rounded-2xl border border-line bg-surface p-3.5">
          <div>
            <div className="text-[14px] font-bold">{t({ en: 'Quantity', fa: 'تعداد' })}</div>
            <div className="text-[11.5px] text-ink-3">
              {num(p.stock > 999 ? 999 : p.stock, lang)}
              {p.stock > 999 ? '+' : ''} {t({ en: 'in stock', fa: 'موجود' })} · {t({ en: 'up to', fa: 'حداکثر' })} {num(maxQty, lang)}
            </div>
          </div>
          <Stepper value={qty} onChange={setQty} max={maxQty} />
        </div>

        <div className="mt-5 px-4">
          <PostPurchaseDeliverableCard p={p} />
        </div>

        <div className="mt-5 px-4">
          <div className="kicker mb-2">{t({ en: 'Key features', fa: 'ویژگی‌های این محصول' })}</div>
          <div className="overflow-hidden rounded-2xl border border-line bg-surface">
            {p.features[lang].map((f, i) => (
              <div key={i} className={`flex items-center gap-3 px-3.5 py-3 text-[13.5px] font-medium ${i > 0 ? 'border-t border-line' : ''}`}>
                <span className="grid size-5 shrink-0 place-items-center rounded-full bg-mint/15">
                  <Check className="size-3 text-mint" strokeWidth={3} />
                </span>
                {f}
              </div>
            ))}
          </div>
        </div>

        {/* Unique Copyable Product Link Box */}
        <div className="mx-4 mt-4 rounded-2xl border border-line bg-surface p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[12px] font-bold text-ink">
              <Link2 className="size-3.5 text-accent" />
              {t({ en: 'Direct product link', fa: 'لینک اختصاصی این محصول' })}
            </span>
            <button
              type="button"
              onClick={shareToTelegram}
              className="inline-flex items-center gap-1 rounded-full bg-accent/12 px-2.5 py-1 text-[11px] font-bold text-accent"
            >
              <Share2 className="size-3" />
              {t({ en: 'Share', fa: 'اشتراک‌گذاری' })}
            </button>
          </div>
          <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-line bg-bg p-2">
            <span dir="ltr" className="min-w-0 flex-1 truncate px-1.5 font-mono text-[11.5px] text-ink-2">
              {shareDisplay}
            </span>
            <CopyButton text={shareLink} />
          </div>
        </div>

        <div className="mx-4 mt-4 grid grid-cols-3 gap-2 text-center">
          {[
            [Zap, { en: 'Instant', fa: 'تحویل آنی' }],
            [ShieldCheck, { en: 'Secure pay', fa: 'پرداخت امن' }],
            [Headphones, { en: '24/7 support', fa: 'پشتیبانی ۲۴/۷' }],
          ].map(([Icon, l], i) => {
            const I = Icon as typeof Zap;
            return (
              <div key={i} className="rounded-2xl border border-line bg-surface px-2 py-3">
                <I className="mx-auto size-4 text-accent" />
                <div className="mt-1.5 text-[11px] font-semibold text-ink-2">{tr(l as { en: string; fa: string }, lang)}</div>
              </div>
            );
          })}
        </div>
      </div>

      <div
        className="absolute inset-x-0 bottom-0 border-t border-line bg-bg/90 px-4 pt-3 backdrop-blur-xl"
        style={{ paddingBottom: `max(1.25rem, ${bottomPad})` }}
      >
        <div className="flex items-center gap-3">
          <div className="flex shrink-0 flex-col">
            <span className="text-[12px] text-ink-3">{t({ en: 'To pay', fa: 'مبلغ قابل پرداخت' })}</span>
            <Price usd={plan.usd * qty} className="text-[19px] font-bold" />
          </div>
          <button
            type="button"
            disabled={p.stock <= 0}
            onClick={() => onBuy(pi, qty)}
            className="btn-accent h-[52px] flex-1 rounded-full text-[15.5px] font-bold disabled:opacity-40"
          >
            {p.stock <= 0 ? t({ en: 'Sold out', fa: 'ناموجود' }) : t({ en: 'Buy now', fa: 'خرید' })}
          </button>
        </div>
        <p className="mt-2 text-center text-[11px] text-ink-3">{payHint}</p>
      </div>
    </div>
  );
}

/* ───────────────────────── Orders ───────────────────────── */

export function OrderRow({ o }: { o: Order }) {
  const { lang, t, products, syncOrder } = useStore();
  const [syncing, setSyncing] = useState(false);
  const p = products.find((x) => x.id === o.productId) ?? products[0] ?? PRODUCTS[0]!;
  const plan = p.plans.find((x) => x.id === o.planId) ?? p.plans[0];
  const displayTitle = o.title ? tr(o.title, lang) : tr(p.name, lang);
  const st = {
    delivered: { cls: 'bg-mint/12 text-mint', l: { en: 'Delivered', fa: 'تحویل شد' } },
    processing: { cls: 'bg-gold/12 text-gold', l: { en: 'Processing', fa: 'در حال فعال‌سازی' } },
    review: { cls: 'bg-violet/12 text-violet', l: { en: 'In review', fa: 'در انتظار تأیید' } },
  }[o.status];

  const handleSync = async () => {
    setSyncing(true);
    await syncOrder(o.id);
    setSyncing(false);
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="flex items-center gap-3 p-3">
        <ProductArt p={p} size="xs" className="h-12 w-[68px] shrink-0 rounded-xl ring-1 ring-line" />
        <div className="min-w-0 flex-1">
          <div className="truncate text-[13.5px] font-semibold">{displayTitle}</div>
          <div className="mt-0.5 font-mono text-[10.5px] text-ink-3">
            {o.id} · {new Date(o.date).toLocaleDateString(lang === 'fa' ? 'fa-IR' : 'en-US', { month: 'short', day: 'numeric' })}
          </div>
        </div>
        <div className="text-end">
          {o.method === 'gift' ? (
            <span className="inline-flex items-center gap-1 text-[12px] font-bold text-violet">
              <Gift className="size-3.5" />
              {t({ en: 'Gift', fa: 'هدیه' })}
            </span>
          ) : (
            <Price usd={o.usd} className="block text-[13px] font-bold" />
          )}
          <span className={`mt-1 inline-block rounded-md px-1.5 py-0.5 text-[10px] font-bold ${st.cls}`}>{tr(st.l, lang)}</span>
        </div>
      </div>
      {o.status === 'delivered' ? (
        <div className="border-t border-line bg-bg/40 p-3">
          {o.code && (
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <div className="mb-1 text-[10.5px] text-ink-3">{o.gift ? tr(o.gift, lang) : plan ? tr(plan.label, lang) : t({ en: 'Credentials / Key', fa: 'اطلاعات تحویلی' })}</div>
                <div dir="ltr" className="whitespace-pre-wrap break-all rounded-lg border border-dashed border-line-strong bg-bg px-2.5 py-2 font-mono text-[11.5px] text-ink">
                  {o.code}
                </div>
              </div>
              <CopyButton text={o.code} />
            </div>
          )}
          {(o.activationInstructions || o.postPurchaseNote) && (
            <div className="mt-2.5 rounded-xl border border-line bg-surface/70 p-2.5 text-[11.5px] leading-5 text-ink-2">
              {o.activationInstructions && <div className="whitespace-pre-line font-medium text-ink">{o.activationInstructions}</div>}
              {o.postPurchaseNote && <div className="mt-1 whitespace-pre-line">{o.postPurchaseNote}</div>}
            </div>
          )}
        </div>
      ) : (
        <div className="border-t border-line p-3">
          <div className="h-1.5 overflow-hidden rounded-full bg-raised">
            <div className="h-full w-2/3 rounded-full bg-gradient-to-r from-gold to-accent" />
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <div className="text-[11.5px] text-ink-3">
              {o.status === 'review'
                ? t({ en: 'Waiting for payment verification', fa: 'در انتظار تأیید پرداخت شما' })
                : o.activationInstructions || t({ en: 'Activating on your account…', fa: 'در حال فعال‌سازی روی ایمیل/اکانت شما…' })}
            </div>
            {o.status === 'processing' && (
              <button
                type="button"
                disabled={syncing}
                onClick={() => void handleSync()}
                className="inline-flex items-center gap-1 rounded-full border border-line-strong bg-raised px-2.5 py-1 text-[11px] font-semibold text-ink hover:border-accent disabled:opacity-50"
              >
                <RefreshCw className={`size-3 ${syncing ? 'animate-spin' : ''}`} />
                {t({ en: 'Check status', fa: 'بررسی وضعیت فعال‌سازی' })}
              </button>
            )}
          </div>
          {o.postPurchaseNote && <div className="mt-1.5 whitespace-pre-line text-[11px] text-ink-3">{o.postPurchaseNote}</div>}
        </div>
      )}
    </div>
  );
}

function OrdersTab() {
  const { orders, t, lang } = useStore();
  const [f, setF] = useState<'all' | 'delivered' | 'processing'>('all');
  const list = orders.filter((o) => f === 'all' || o.status === f);
  return (
    <div className="px-4 pt-5 anim-fade">
      <h1 className="display text-[38px] rtl:text-[30px]">
        {lang === 'fa' ? (
          <>
            سفارش‌های <em>من</em>
          </>
        ) : (
          <>
            My <em>orders</em>
          </>
        )}
      </h1>
      <div className="mt-4">
        <Segmented
          value={f}
          onChange={setF}
          options={[
            { v: 'all', label: t({ en: 'All', fa: 'همه' }) },
            { v: 'delivered', label: t({ en: 'Delivered', fa: 'تحویل‌شده' }) },
            { v: 'processing', label: t({ en: 'Processing', fa: 'در حال انجام' }) },
          ]}
        />
      </div>
      <div className="mt-4 space-y-3">
        {list.length === 0 ? (
          <div className="rounded-2xl border border-line bg-surface p-8 text-center text-[13px] text-ink-3">
            {t({ en: 'No orders yet. Pick a product from the store to get started.', fa: 'هنوز سفارشی ثبت نکرده‌اید. اولین محصول خود را از فروشگاه انتخاب کنید.' })}
          </div>
        ) : (
          list.map((o) => <OrderRow key={o.id} o={o} />)
        )}
      </div>
    </div>
  );
}

/* ───────────────────────── Wallet ───────────────────────── */

export function TxnList() {
  const { txns, lang, rate, t } = useStore();
  if (txns.length === 0) {
    return (
      <div className="rounded-2xl border border-line bg-surface p-6 text-center text-[12.5px] text-ink-3">
        {t({ en: 'No wallet activity yet.', fa: 'هنوز تراکنشی در کیف پول ثبت نشده است.' })}
      </div>
    );
  }
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface">
      {txns.map((x, i) => {
        const pos = x.usd > 0;
        const Icon = x.kind === 'task' ? ListChecks : x.kind === 'topup' ? ArrowDownLeft : x.kind === 'referral' ? Users : x.kind === 'refund' ? ArrowDownLeft : ArrowUpRight;
        return (
          <div key={x.id} className={`flex items-center gap-3 px-3.5 py-3 ${i > 0 ? 'border-t border-line' : ''}`}>
            <span className={`grid size-9 place-items-center rounded-full ${pos ? 'bg-mint/12 text-mint' : 'bg-raised text-ink-2'}`}>
              <Icon className="size-4" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-semibold">{tr(x.title, lang)}</div>
              <div className="font-mono text-[10.5px] text-ink-3">
                {new Date(x.date).toLocaleDateString(lang === 'fa' ? 'fa-IR' : 'en-US', { month: 'short', day: 'numeric' })}
              </div>
            </div>
            <span dir="ltr" className={`text-[13px] font-bold tabular-nums ${pos ? 'text-mint' : 'text-ink'}`}>
              {pos ? '+' : '−'}
              {money(Math.abs(x.usd), lang, { short: lang === 'fa', rate })}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export const TOPUP_PRESETS = [5, 10, 25, 50];

function WalletTab({
  onTopUp,
  onRedeem,
  onInvite,
  onTasks,
}: {
  onTopUp: (usd: number) => void;
  onRedeem: () => void;
  onInvite: () => void;
  onTasks: () => void;
}) {
  const { balance, lang, rate, t } = useStore();
  const [amt, setAmt] = useState(10);
  return (
    <div className="px-4 pt-4 anim-fade">
      <div className="tape-card relative isolate overflow-hidden rounded-[26px] p-5">
        <div className="flex items-center justify-between">
          <span className="[&_*]:!text-white">
            <Logo />
          </span>
          <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-1 font-mono text-[10px] tracking-[0.14em] text-white/70">
            {lang === 'fa' ? 'IRT · تومان' : 'USD'}
          </span>
        </div>
        <div className="mt-7 text-[12px] text-white/55">{t({ en: 'Available balance', fa: 'موجودی قابل استفاده' })}</div>
        <div className="mt-1 flex items-baseline gap-2">
          <span className="serif-num text-[46px] tabular-nums">{money(balance, lang, { short: true, rate })}</span>
          {lang === 'fa' && <span className="text-[14px] font-semibold text-white/60">تومان</span>}
        </div>
        <div className="mt-2 font-mono text-[11px] text-[#3ee39b]">
          {lang === 'fa' ? `≈ ${money(balance, 'en', { rate })} · بدون کارمزد` : `≈ ${money(balance, 'fa', { rate })} · $0 fee`}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-4 gap-2">
        {[
          [Plus, { en: 'Top up', fa: 'شارژ' }, () => onTopUp(amt), true],
          [Ticket, { en: 'Redeem', fa: 'کد هدیه' }, onRedeem, false],
          [Gift, { en: 'Gift', fa: 'هدیه' }, onTasks, false],
          [Users, { en: 'Invite', fa: 'دعوت' }, onInvite, false],
        ].map(([Icon, l, fn, primary], i) => {
          const I = Icon as typeof Plus;
          return (
            <button key={i} type="button" onClick={fn as () => void} className="flex flex-col items-center gap-1.5">
              <span className={`grid size-14 place-items-center rounded-[18px] ${primary ? 'btn-accent' : 'border border-line bg-surface text-ink'}`}>
                <I className="size-5" />
              </span>
              <span className="text-[11.5px] font-semibold text-ink-2">{tr(l as { en: string; fa: string }, lang)}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-6 rounded-2xl border border-line bg-surface p-3.5">
        <div className="flex items-center justify-between">
          <span className="text-[14px] font-bold">{t({ en: 'Quick top up', fa: 'شارژ سریع' })}</span>
          <span className="text-[11px] text-ink-3">{lang === 'fa' ? 'کارت به کارت یا تتر' : 'Crypto via gateway'}</span>
        </div>
        <div className="mt-3 grid grid-cols-4 gap-2">
          {TOPUP_PRESETS.map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setAmt(v)}
              className={`rounded-xl border py-2.5 text-[12px] font-bold transition ${amt === v ? 'border-accent bg-accent/10 text-ink' : 'border-line bg-bg text-ink-2'}`}
            >
              {money(v, lang, { short: true, rate })}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => onTopUp(amt)} className="btn-accent mt-3 flex h-11 w-full items-center justify-center gap-1.5 rounded-full text-[13.5px] font-bold">
          {t({ en: 'Top up', fa: 'شارژ' })} <Price usd={amt} />
        </button>
      </div>

      <h2 className="mb-2 mt-6 text-[15px] font-bold">{t({ en: 'My discount codes', fa: 'کدهای تخفیف من' })}</h2>
      <CouponList />

      <h2 className="mb-2 mt-6 text-[15px] font-bold">{t({ en: 'Activity', fa: 'تراکنش‌ها' })}</h2>
      <TxnList />
    </div>
  );
}

/* ───────────────────────── Profile ───────────────────────── */

export function ProfileTab() {
  const { lang, setLang, theme, setTheme, t, orders, txns, user, settings, referralBotLink } = useStore();
  const Chev = lang === 'fa' ? ChevronLeft : ChevronRight;
  const displayName = user?.firstName || t({ en: 'Vigas Member', fa: 'کاربر ویگاس' });
  const handleLine = user?.tgUsername
    ? `@${user.tgUsername}`
    : user?.email || (user?.tgId ? `ID ${user.tgId}` : t({ en: 'Guest session', fa: 'حساب مهمان' }));
  const refDisplay = referralBotLink.replace(/^https?:\/\//, '');
  const earnedUsd = txns
    .filter((x) => (x.kind === 'task' || x.kind === 'referral') && x.usd > 0)
    .reduce((acc, x) => acc + x.usd, 0);

  return (
    <div className="px-4 pt-6 anim-fade">
      <div className="flex flex-col items-center text-center">
        <div className="grid size-20 place-items-center rounded-full bg-gradient-to-br from-accent-2 to-accent text-[28px] font-bold text-white ring-4 ring-accent/20">
          {displayName.slice(0, 1).toUpperCase()}
        </div>
        <div className="mt-3 text-[18px] font-bold">{displayName}</div>
        <div className="font-mono text-[12px] text-ink-3" dir="ltr">
          {handleLine}
        </div>
        <div className="mt-4 grid w-full grid-cols-3 divide-x divide-line rounded-2xl border border-line bg-surface py-3 rtl:divide-x-reverse">
          {[
            [num(orders.length, lang), { en: 'Orders', fa: 'سفارش' }],
            [num(user?.referralCount ?? 0, lang), { en: 'Invited', fa: 'دعوت‌شده' }],
            [`$${earnedUsd.toFixed(earnedUsd % 1 === 0 ? 0 : 2)}`, { en: 'Earned', fa: 'درآمد' }],
          ].map(([v, l], i) => (
            <div key={i}>
              <div className="text-[17px] font-bold">{v as string}</div>
              <div className="text-[11px] text-ink-3">{tr(l as { en: string; fa: string }, lang)}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="relative mt-4 overflow-hidden rounded-2xl border border-gold/30 bg-gold/10 p-4">
        <Sparkles className="absolute end-4 top-4 size-5 text-gold" />
        <div className="text-[14px] font-bold">
          {t({ en: `Invite friends, earn ${settings.referralPct}%`, fa: `دوستانت را دعوت کن، ${num(settings.referralPct, lang)}٪ هدیه بگیر` })}
        </div>
        <div className="mt-1 text-[12px] text-ink-2">{t({ en: 'From every purchase they make — forever.', fa: 'از هر خریدی که انجام می‌دهند، برای همیشه.' })}</div>
        <div className="mt-3 flex items-center gap-2 rounded-xl bg-bg/60 p-1.5 ps-3">
          <span dir="ltr" className="flex-1 truncate font-mono text-[12px] text-ink-2">
            {refDisplay}
          </span>
          <CopyButton text={referralBotLink} />
        </div>
      </div>

      <div className="mt-4 overflow-hidden rounded-2xl border border-line bg-surface">
        <Row icon={Globe} label={t({ en: 'Language', fa: 'زبان' })}>
          <Segmented size="sm" value={lang} onChange={setLang} options={[{ v: 'fa', label: 'فارسی' }, { v: 'en', label: 'EN' }]} />
        </Row>
        <Row icon={MoonStar} label={t({ en: 'Appearance', fa: 'ظاهر' })}>
          <Segmented
            size="sm"
            value={theme}
            onChange={setTheme}
            options={[
              { v: 'dark', label: t({ en: 'Dark', fa: 'تیره' }) },
              { v: 'light', label: t({ en: 'Light', fa: 'روشن' }) },
            ]}
          />
        </Row>
        <Row icon={Wallet} label={t({ en: 'Currency', fa: 'واحد پول' })}>
          <span className="text-[12px] font-semibold text-ink-3">{lang === 'fa' ? 'تومان (IRT)' : 'US Dollar'}</span>
        </Row>
        <a href={`https://t.me/${settings.supportUsername || 'vigas_support'}`} target="_blank" rel="noopener noreferrer" className="block">
          <Row icon={Headphones} label={t({ en: 'Support', fa: 'پشتیبانی' })}>
            <Chev className="size-4 text-ink-3" />
          </Row>
        </a>
      </div>
      <div className="mt-6 flex justify-center opacity-60">
        <Logo />
      </div>
    </div>
  );
}

function Row({ icon: Icon, label, children }: { icon: typeof Globe; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 border-b border-line px-3.5 py-3 last:border-b-0">
      <span className="grid size-8 place-items-center rounded-lg bg-raised text-ink-2">
        <Icon className="size-4" />
      </span>
      <span className="flex-1 text-[13.5px] font-semibold">{label}</span>
      {children}
    </div>
  );
}
