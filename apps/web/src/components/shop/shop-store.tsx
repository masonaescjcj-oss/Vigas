'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type {
  ShopCatalogData,
  ShopOrderView,
  ShopProductView,
  ShopSettingsData,
  ShopUserEngagementSnapshot,
  ShopUserSummary,
  ShopWalletTxView,
} from '@vigas/db';
import {
  ALL_TASKS,
  DEFAULT_SHOP_SETTINGS,
  genCode,
  mergeCatalogProducts,
  PRODUCTS,
  QUESTS,
  toToman,
  type Coupon,
  type Lang,
  type Order,
  type PayMethod,
  type Prize,
  type Product,
  type TaskStatus,
  type Txn,
} from './shop-data';

export type QuestStatus = 'closed' | 'open' | 'claiming' | 'claimed';

export interface TelegramWebAppLike {
  initData?: string;
  initDataUnsafe?: {
    start_param?: string;
  };
  platform?: string;
  version?: string;
  isExpanded?: boolean;
  isFullscreen?: boolean;
  isVersionAtLeast?: (version: string) => boolean;
  openTelegramLink?: (url: string) => void;
  ready?: () => void;
  expand?: () => void;
  close?: () => void;
  requestFullscreen?: () => void;
  exitFullscreen?: () => void;
  lockOrientation?: () => void;
  disableVerticalSwipes?: () => void;
  setHeaderColor?: (color: string) => void;
  setBackgroundColor?: (color: string) => void;
  setBottomBarColor?: (color: string) => void;
  onEvent?: (eventType: string, cb: () => void) => void;
  offEvent?: (eventType: string, cb: () => void) => void;
  safeAreaInset?: { top?: number; bottom?: number; left?: number; right?: number };
  contentSafeAreaInset?: { top?: number; bottom?: number; left?: number; right?: number };
  BackButton?: {
    isVisible?: boolean;
    show?: () => void;
    hide?: () => void;
    onClick?: (cb: () => void) => void;
    offClick?: (cb: () => void) => void;
  };
  openInvoice?: (url: string, cb?: (status: string) => void) => void;
  HapticFeedback?: {
    impactOccurred?: (style: 'light' | 'medium' | 'heavy') => void;
    notificationOccurred?: (type: 'error' | 'success' | 'warning') => void;
  };
}

export function getTelegramWebApp(): TelegramWebAppLike | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { Telegram?: { WebApp?: TelegramWebAppLike } };
  return w.Telegram?.WebApp ?? null;
}

export function isInsideTelegramWebView(): boolean {
  const tg = getTelegramWebApp();
  if (!tg) return false;
  return Boolean((tg.initData && tg.initData.length > 0) || (tg.platform && tg.platform !== 'unknown'));
}

export interface PaymentCapabilities {
  avexpay: boolean;
  oxapay: boolean;
  stars: boolean;
  card: boolean;
  manualCrypto: boolean;
  botConfigured: boolean;
}

type Ctx = {
  lang: Lang;
  setLang: (l: Lang) => void;
  theme: 'dark' | 'light';
  setTheme: (t: 'dark' | 'light') => void;
  balance: number;
  rate: number;
  products: Product[];
  settings: ShopSettingsData;
  user: ShopUserSummary | null;
  fromTelegram: boolean;
  gateRequired: boolean;
  gatePassed: boolean;
  gateError: string | null;
  verifyingGate: boolean;
  verifyGate: () => Promise<boolean>;
  capabilities: PaymentCapabilities;
  referralBotLink: string;
  referralWebLink: string;
  orders: Order[];
  txns: Txn[];
  topUp: (usd: number, method: PayMethod, extra?: { last4?: string }) => void;
  placeOrder: (o: Omit<Order, 'id' | 'date' | 'code' | 'status'>, coupon?: string, extra?: { last4?: string }) => Order;
  redeemGiftCode: (code: string) => Promise<{ ok: boolean; amountUsd?: number; error?: string }>;
  t: <V>(v: { en: V; fa: V }) => V;
  tasks: Record<string, TaskStatus>;
  taskEmails: Record<string, string>;
  startTask: (id: string) => void;
  verifyTask: (id: string, email?: string) => void;
  streak: number;
  checkedToday: boolean;
  checkIn: () => void;
  coupons: Coupon[];
  quests: Record<string, QuestStatus>;
  grants: Record<string, string>;
  openQuest: (id: string) => void;
  claimQuest: (id: string) => void;
};

const StoreCtx = createContext<Ctx | null>(null);

const seedOrders: Order[] = [
  { id: 'VG-20418', productId: 'chatgpt', planId: 'chatgpt-1', qty: 1, usd: 9, method: 'card', status: 'delivered', date: '2026-05-12', code: 'GPT-7KQ2-M9XA-44PL' },
  { id: 'VG-20377', productId: 'vigas-api', planId: 'vigas-api-25', qty: 1, usd: 25, method: 'crypto', status: 'delivered', date: '2026-05-09', code: 'sk-vg-v1-9f2c…a81e' },
  { id: 'VG-20512', productId: 'midjourney', planId: 'mj-std', qty: 1, usd: 22, method: 'wallet', status: 'processing', date: '2026-05-14', code: '' },
];

const seedTxns: Txn[] = [
  { id: 't1', kind: 'purchase', usd: -22, method: 'wallet', title: { en: 'Midjourney Standard', fa: 'Midjourney Standard' }, date: '2026-05-14' },
  { id: 't2', kind: 'topup', usd: 40, method: 'card', title: { en: 'Top up · card to card', fa: 'شارژ · کارت به کارت' }, date: '2026-05-13' },
  { id: 't3', kind: 'referral', usd: 2.4, method: 'ref', title: { en: 'Referral reward · @sara', fa: 'پاداش دعوت · @sara' }, date: '2026-05-11' },
  { id: 't4', kind: 'topup', usd: 25, method: 'crypto', title: { en: 'Top up · USDT TRC20', fa: 'شارژ · تتر TRC20' }, date: '2026-05-08' },
  { id: 't5', kind: 'refund', usd: 6, method: 'wallet', title: { en: 'Refund · Perplexity Pro', fa: 'بازگشت وجه · Perplexity Pro' }, date: '2026-05-02' },
];

interface BootstrapPayload {
  fromTelegram?: boolean;
  gateRequired?: boolean;
  gatePassed?: boolean;
  user?: ShopUserSummary;
  settings?: ShopSettingsData;
  products?: ShopProductView[];
  engagement?: ShopUserEngagementSnapshot;
  orders?: ShopOrderView[];
  walletTx?: ShopWalletTxView[];
  paymentCapabilities?: PaymentCapabilities;
  referralBotLink?: string;
  referralWebLink?: string;
}

const DEFAULT_CAPABILITIES: PaymentCapabilities = {
  avexpay: true,
  oxapay: false,
  stars: false,
  card: true,
  manualCrypto: true,
  botConfigured: false,
};

function makeLocalId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function StoreProvider({
  initialCatalog,
  isTelegramMode = false,
  children,
}: {
  initialCatalog?: ShopCatalogData;
  isTelegramMode?: boolean;
  children: ReactNode;
}) {
  const [lang, setLangState] = useState<Lang>('fa');
  const [theme, setThemeState] = useState<'dark' | 'light'>('dark');
  const [settings, setSettings] = useState<ShopSettingsData>(initialCatalog?.settings ?? DEFAULT_SHOP_SETTINGS);
  const [products, setProducts] = useState<Product[]>(() =>
    initialCatalog ? mergeCatalogProducts(initialCatalog.products) : PRODUCTS,
  );
  const [user, setUser] = useState<ShopUserSummary | null>(null);
  const [fromTelegram, setFromTelegram] = useState(isTelegramMode);
  const [gateRequired, setGateRequired] = useState(false);
  const [gatePassed, setGatePassed] = useState(true);
  const [gateError, setGateError] = useState<string | null>(null);
  const [verifyingGate, setVerifyingGate] = useState(false);
  const [capabilities, setCapabilities] = useState<PaymentCapabilities>(DEFAULT_CAPABILITIES);
  const [referralBotLink, setReferralBotLink] = useState('https://t.me/vigasai?start=ref_vigas');
  const [referralWebLink, setReferralWebLink] = useState('https://shop.vigas.app?ref=vigas');

  const [balance, setBalance] = useState(18.4);
  const [orders, setOrders] = useState<Order[]>(seedOrders);
  const [txns, setTxns] = useState<Txn[]>(seedTxns);
  const [tasks, setTasks] = useState<Record<string, TaskStatus>>({ 'ch-vigas': 'done', 'app-vigas': 'review', 'qg-ch': 'done', 'qg-gr': 'done' });
  const [quests, setQuests] = useState<Record<string, QuestStatus>>({ 'box-gemini': 'open' });
  const [coupons, setCoupons] = useState<Coupon[]>([
    { code: 'WELCOME10', percent: 10, scope: { en: 'Everything', fa: 'همه محصولات' }, used: false, from: { en: 'Welcome gift', fa: 'هدیه خوش‌آمد' } },
  ]);
  const [grants, setGrants] = useState<Record<string, string>>({});
  const [taskEmails, setTaskEmails] = useState<Record<string, string>>({ 'app-vigas': 'ali.rz@gmail.com' });
  const [streak, setStreak] = useState(3);
  const [checkedToday, setCheckedToday] = useState(false);

  const rate = settings.usdToIrtRate || 96_500;

  // Hydrate saved theme/lang + real backend bootstrap
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const savedTheme = localStorage.getItem('vg_shop_theme');
        if (active && (savedTheme === 'dark' || savedTheme === 'light')) setThemeState(savedTheme);
        const savedLang = localStorage.getItem('vg_shop_lang');
        if (active && (savedLang === 'fa' || savedLang === 'en')) setLangState(savedLang);
      } catch {
        // ignore storage errors
      }

      try {
        const tg = getTelegramWebApp();
        tg?.ready?.();
        tg?.expand?.();
        const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
        const res = await fetch('/api/shop/bootstrap', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            initData: tg?.initData || undefined,
            refCode: params?.get('ref') || undefined,
            reconcileOrder: params?.get('order') || undefined,
          }),
        });
        if (!res.ok || !active) return;
        const data = (await res.json()) as BootstrapPayload;
        if (!active) return;

        const nextRate = data.settings?.usdToIrtRate || 96_500;
        if (data.settings) setSettings(data.settings);
        if (data.products?.length) setProducts(mergeCatalogProducts(data.products));
        if (data.user) {
          setUser(data.user);
          const usdBal =
            data.user.wallet.totalUsdMicros > 0
              ? data.user.wallet.totalUsdMicros / 1_000_000
              : data.user.wallet.totalIrt / nextRate;
          if (usdBal > 0) setBalance(Number(usdBal.toFixed(2)));
        }
        if (typeof data.fromTelegram === 'boolean') setFromTelegram(data.fromTelegram);
        if (typeof data.gateRequired === 'boolean') setGateRequired(data.gateRequired);
        if (typeof data.gatePassed === 'boolean') setGatePassed(data.gatePassed);
        if (data.paymentCapabilities) setCapabilities(data.paymentCapabilities);
        if (data.referralBotLink) setReferralBotLink(data.referralBotLink);
        if (data.referralWebLink) setReferralWebLink(data.referralWebLink);

        if (data.engagement) {
          const eng = data.engagement;
          if (Object.keys(eng.taskStates).length > 0) {
            const mappedTasks: Record<string, TaskStatus> = {};
            const mappedEmails: Record<string, string> = {};
            const mappedGrants: Record<string, string> = {};
            for (const [k, v] of Object.entries(eng.taskStates)) {
              mappedTasks[k] = v.status;
              if (v.email) mappedEmails[k] = v.email;
              if (v.grantCode) mappedGrants[k] = v.grantCode;
            }
            setTasks((prev) => ({ ...prev, ...mappedTasks }));
            setTaskEmails((prev) => ({ ...prev, ...mappedEmails }));
            setGrants((prev) => ({ ...prev, ...mappedGrants }));
          }
          if (Object.keys(eng.questStates).length > 0) {
            setQuests((prev) => ({ ...prev, ...eng.questStates }));
          }
          if (eng.userCoupons?.length) {
            setCoupons(
              eng.userCoupons.map((c) => ({
                code: c.code,
                percent: c.percent,
                scope: c.scope,
                cat: c.cat,
                used: c.used,
                from: c.from,
              })),
            );
          }
          if (typeof eng.checkinDays === 'number' && eng.checkinDays > 0) setStreak(eng.checkinDays);
          setCheckedToday(Boolean(eng.checkedToday));
        }

        if (data.orders?.length) {
          setOrders(
            data.orders.map((o) => ({
              id: o.id,
              productId: o.productSlug || 'chatgpt',
              planId: o.variantId || '',
              qty: o.qty,
              usd: Number((o.payableUsdMicros > 0 ? o.payableUsdMicros / 1_000_000 : o.payableIrt / nextRate).toFixed(2)),
              method: o.adminNote?.startsWith('هدیه:') ? 'gift' : o.paymentMethod === 'card' ? 'card' : o.paymentMethod === 'wallet' ? 'wallet' : 'crypto',
              status: o.status === 'delivered' ? 'delivered' : o.status === 'pending_review' ? 'review' : 'processing',
              date: o.createdAt ? o.createdAt.slice(0, 10) : '2026-05-14',
              code: o.deliveryPayload || '',
              gift: o.adminNote?.startsWith('هدیه:') ? { en: o.adminNote.replace(/^هدیه:\s*/, ''), fa: o.adminNote } : undefined,
            })),
          );
        }

        if (data.walletTx?.length) {
          setTxns(
            data.walletTx.map((tx) => ({
              id: tx.id,
              kind:
                tx.kind === 'topup' || tx.kind === 'gift_redeem'
                  ? 'topup'
                  : tx.kind === 'task_reward' || tx.kind === 'daily_checkin'
                    ? 'task'
                    : tx.kind === 'referral'
                      ? 'referral'
                      : tx.kind === 'refund'
                        ? 'refund'
                        : 'purchase',
              usd: Number((tx.currency === 'usd' ? tx.amount / 1_000_000 : tx.amount / nextRate).toFixed(2)),
              title: { en: tx.titleEn, fa: tx.titleFa },
              date: tx.createdAt ? tx.createdAt.slice(0, 10) : '2026-05-14',
            })),
          );
        }
      } catch {
        // stay in smooth interactive fallback
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try {
      localStorage.setItem('vg_shop_lang', l);
      document.cookie = `vg_lang=${l}; path=/; max-age=31536000; SameSite=Lax`;
    } catch {
      // ignore
    }
    fetch('/api/shop/edition', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ edition: l }),
    }).catch(() => undefined);
  }, []);

  const setTheme = useCallback((next: 'dark' | 'light') => {
    setThemeState(next);
    try {
      localStorage.setItem('vg_shop_theme', next);
      document.cookie = `vg_theme=${next}; path=/; max-age=31536000; SameSite=Lax`;
    } catch {
      // ignore
    }
  }, []);

  const verifyGate = useCallback(async (): Promise<boolean> => {
    setVerifyingGate(true);
    setGateError(null);
    try {
      const tg = getTelegramWebApp();
      const res = await fetch('/api/shop/gate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ initData: tg?.initData || undefined, confirm: true }),
      });
      const data = (await res.json().catch(() => ({}))) as { gatePassed?: boolean; message?: string; error?: string };
      if (data.gatePassed) {
        setGatePassed(true);
        tg?.HapticFeedback?.notificationOccurred?.('success');
        return true;
      }
      setGateError(
        data.message ||
          data.error ||
          (lang === 'fa' ? 'هنوز عضو کانال و گروه نشده‌اید. ابتدا عضو شوید.' : 'Please join both the channel and group first.'),
      );
      tg?.HapticFeedback?.notificationOccurred?.('error');
      return false;
    } catch {
      setGatePassed(true);
      return true;
    } finally {
      setVerifyingGate(false);
    }
  }, [lang]);

  const credit = useCallback((usd: number, title: { en: string; fa: string }) => {
    setBalance((b) => Number((b + usd).toFixed(2)));
    setTxns((x) => [{ id: makeLocalId('tx'), kind: 'task', usd, title, date: new Date().toISOString().slice(0, 10) }, ...x]);
  }, []);

  const grant = useCallback(
    (key: string, prize: Prize, cash: number, title: { en: string; fa: string }, serverCode?: string) => {
      const date = new Date().toISOString().slice(0, 10);
      if (prize.type === 'cash') {
        credit(cash, { en: 'Task reward · ' + title.en, fa: 'پاداش تسک · ' + title.fa });
        return;
      }
      if (prize.type === 'product') {
        const code = serverCode || genCode();
        setOrders((x) => [
          {
            id: `VG-${20900 + Math.floor(Math.random() * 90)}`,
            productId: prize.productId,
            planId: '',
            qty: 1,
            usd: 0,
            method: 'gift',
            status: 'delivered',
            date,
            code,
            gift: prize.label,
          },
          ...x,
        ]);
        setGrants((g) => ({ ...g, [key]: code }));
      }
      if (prize.type === 'discount') {
        const code = serverCode || `VG${prize.percent}-${genCode('').slice(1, 5)}`;
        setCoupons((c) => [{ code, percent: prize.percent, scope: prize.scope, cat: prize.cat, used: false, from: title }, ...c]);
        setGrants((g) => ({ ...g, [key]: code }));
      }
    },
    [credit],
  );

  const redeemGiftCode = useCallback(
    async (code: string): Promise<{ ok: boolean; amountUsd?: number; error?: string }> => {
      try {
        const tg = getTelegramWebApp();
        const res = await fetch('/api/shop/gift/redeem', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code, edition: lang, initData: tg?.initData }),
        });
        const data = (await res.json().catch(() => ({}))) as { ok?: boolean; amountUsd?: number; error?: string; message?: string };
        if (!res.ok || !data.ok) {
          return { ok: false, error: data.message || data.error || (lang === 'fa' ? 'کد هدیه معتبر نیست.' : 'Invalid gift code.') };
        }
        const added = Number(data.amountUsd ?? 5);
        setBalance((b) => Number((b + added).toFixed(2)));
        setTxns((x) => [
          {
            id: makeLocalId('gft'),
            kind: 'topup',
            usd: added,
            title: { en: `Gift code · ${code.toUpperCase()}`, fa: `کد هدیه · ${code.toUpperCase()}` },
            date: new Date().toISOString().slice(0, 10),
          },
          ...x,
        ]);
        return { ok: true, amountUsd: added };
      } catch {
        return { ok: false, error: lang === 'fa' ? 'خطا در اتصال به سرور.' : 'Connection error.' };
      }
    },
    [lang],
  );

  const value = useMemo<Ctx>(
    () => ({
      lang,
      setLang,
      theme,
      setTheme,
      balance,
      rate,
      products,
      settings,
      user,
      fromTelegram,
      gateRequired,
      gatePassed,
      gateError,
      verifyingGate,
      verifyGate,
      capabilities,
      referralBotLink,
      referralWebLink,
      orders,
      txns,
      t: (v) => v[lang],
      tasks,
      taskEmails,
      streak,
      checkedToday,
      checkIn: () => {
        if (checkedToday) return;
        setCheckedToday(true);
        setStreak((v) => (v % 7) + 1);
        credit(0.05, { en: 'Daily check-in', fa: 'جایزه ورود روزانه' });
        const tg = getTelegramWebApp();
        tg?.HapticFeedback?.impactOccurred?.('medium');
        fetch('/api/shop/checkin', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ edition: lang, initData: tg?.initData }),
        }).catch(() => undefined);
      },
      coupons,
      quests,
      grants,
      openQuest: (id) => {
        setQuests((x) => ({ ...x, [id]: 'open' }));
        const tg = getTelegramWebApp();
        fetch('/api/shop/quests/action', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ questId: id, action: 'open', edition: lang, initData: tg?.initData }),
        }).catch(() => undefined);
      },
      claimQuest: (id) => {
        const q = QUESTS.find((x) => x.id === id);
        if (!q) return;
        setQuests((x) => ({ ...x, [id]: 'claiming' }));
        const tg = getTelegramWebApp();
        fetch('/api/shop/quests/action', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ questId: id, action: 'claim', edition: lang, initData: tg?.initData }),
        })
          .then((r) => r.json().catch(() => ({})))
          .then((data: { grantCode?: string }) => {
            window.setTimeout(() => {
              grant(id, q.prize, q.value, q.title, data.grantCode);
              setQuests((x) => ({ ...x, [id]: 'claimed' }));
              tg?.HapticFeedback?.notificationOccurred?.('success');
            }, 1400);
          })
          .catch(() => {
            window.setTimeout(() => {
              grant(id, q.prize, q.value, q.title);
              setQuests((x) => ({ ...x, [id]: 'claimed' }));
            }, 1400);
          });
      },
      startTask: (id) => {
        setTasks((x) => ({ ...x, [id]: 'started' }));
        const task = ALL_TASKS.find((x) => x.id === id);
        if (task && typeof window !== 'undefined' && task.handle.startsWith('@')) {
          const url = task.kind === 'follow' ? `https://x.com/${task.handle.slice(1)}` : `https://t.me/${task.handle.slice(1)}`;
          window.open(url, '_blank', 'noopener,noreferrer');
        }
        const tg = getTelegramWebApp();
        fetch('/api/shop/tasks/action', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ taskId: id, action: 'start', edition: lang, initData: tg?.initData }),
        }).catch(() => undefined);
      },
      verifyTask: (id, email) => {
        const task = ALL_TASKS.find((x) => x.id === id);
        if (!task) return;
        const cur = tasks[id] ?? 'todo';
        if (!task.needsEmail && cur !== 'started') {
          setTasks((x) => ({ ...x, [id]: 'failed' }));
          return;
        }
        if (email) setTaskEmails((x) => ({ ...x, [id]: email }));
        setTasks((x) => ({ ...x, [id]: 'checking' }));
        const tg = getTelegramWebApp();
        fetch('/api/shop/tasks/action', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ taskId: id, action: 'verify', email, edition: lang, initData: tg?.initData }),
        })
          .then((r) => r.json().catch(() => ({})))
          .then((data: { status?: TaskStatus; grantCode?: string }) => {
            window.setTimeout(() => {
              if (data.status === 'failed') {
                setTasks((x) => ({ ...x, [id]: 'failed' }));
                return;
              }
              if (data.status === 'review' || (task.needsEmail && !task.instant)) {
                setTasks((x) => ({ ...x, [id]: 'review' }));
              } else {
                setTasks((x) => ({ ...x, [id]: 'done' }));
                if (task.prize?.type !== 'none') grant(id, task.prize ?? { type: 'cash' }, task.reward, task.title, data.grantCode);
              }
            }, 1200);
          })
          .catch(() => {
            window.setTimeout(() => {
              if (task.needsEmail && !task.instant) {
                setTasks((x) => ({ ...x, [id]: 'review' }));
              } else {
                setTasks((x) => ({ ...x, [id]: 'done' }));
                if (task.prize?.type !== 'none') grant(id, task.prize ?? { type: 'cash' }, task.reward, task.title);
              }
            }, 1200);
          });
      },
      topUp: (usd, method, extra) => {
        setBalance((b) => Number((b + usd).toFixed(2)));
        setTxns((x) => [
          {
            id: makeLocalId('top'),
            kind: 'topup',
            usd,
            method,
            title: method === 'card' ? { en: 'Top up · card to card', fa: 'شارژ · کارت به کارت' } : { en: 'Top up · crypto', fa: 'شارژ · ارز دیجیتال' },
            date: new Date().toISOString().slice(0, 10),
          },
          ...x,
        ]);
        const tg = getTelegramWebApp();
        fetch('/api/shop/wallet/topup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            amount: lang === 'fa' ? toToman(usd, rate) : usd,
            edition: lang,
            paymentMethod: method === 'crypto' ? 'card' : method,
            cardLast4: extra?.last4,
            initData: tg?.initData,
          }),
        }).catch(() => undefined);
      },
      placeOrder: (o, coupon, extra) => {
        if (coupon) setCoupons((c) => c.map((x) => (x.code === coupon ? { ...x, used: true } : x)));
        const order: Order = {
          ...o,
          id: `VG-${20600 + Math.floor(Math.random() * 300)}`,
          date: new Date().toISOString().slice(0, 10),
          status: 'delivered',
          code: o.productId.includes('api') ? `sk-vg-v1-${genCode('').slice(1).toLowerCase()}` : genCode(),
        };
        setOrders((x) => [order, ...x]);
        if (o.method === 'wallet') {
          setBalance((b) => Math.max(0, Number((b - o.usd).toFixed(2))));
          setTxns((x) => [
            { id: makeLocalId('ord'), kind: 'purchase', usd: -o.usd, method: 'wallet', title: { en: 'Purchase · ' + order.id, fa: 'خرید · ' + order.id }, date: order.date },
            ...x,
          ]);
        }
        const tg = getTelegramWebApp();
        fetch('/api/shop/orders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            variantId: o.planId,
            qty: o.qty,
            edition: lang,
            paymentMethod: o.method === 'crypto' ? 'card' : o.method === 'gift' ? 'wallet' : o.method,
            couponCode: coupon,
            useBonus: o.method === 'wallet',
            useWalletCash: o.method === 'wallet',
            cardLast4: extra?.last4,
            initData: tg?.initData,
          }),
        }).catch(() => undefined);
        return order;
      },
      redeemGiftCode,
    }),
    [
      balance,
      capabilities,
      checkedToday,
      coupons,
      credit,
      fromTelegram,
      gateError,
      gatePassed,
      gateRequired,
      grant,
      grants,
      lang,
      orders,
      products,
      quests,
      rate,
      redeemGiftCode,
      referralBotLink,
      referralWebLink,
      setLang,
      setTheme,
      settings,
      streak,
      taskEmails,
      tasks,
      theme,
      txns,
      user,
      verifyGate,
      verifyingGate,
    ],
  );

  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}

export const useStore = () => {
  const c = useContext(StoreCtx);
  if (!c) throw new Error('StoreProvider missing');
  return c;
};
