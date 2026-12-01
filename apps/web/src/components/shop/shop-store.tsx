'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type {
  ShopBilingual,
  ShopCatalogData,
  ShopFigmaCat,
  ShopFigmaTaskDef,
  ShopFigmaTaskStatus,
  ShopOrderView,
  ShopProductArtMeta,
  ShopProductView,
  ShopQuestDef,
  ShopSettingsData,
  ShopUserCouponView,
  ShopUserEngagementSnapshot,
  ShopUserSummary,
  ShopWalletTxView,
} from '@vigas/db';
import {
  CLIENT_DEFAULT_SETTINGS,
  CLIENT_FIGMA_TASKS,
  CLIENT_PRODUCT_ART_MAP,
  CLIENT_SEED_QUESTS,
} from './shop-constants';

export type StoreLang = 'fa' | 'en';
export type StoreTheme = 'dark' | 'light';
export type StoreCat = ShopFigmaCat;
export type StorePayMethod = 'wallet' | 'card' | 'crypto' | 'avexpay' | 'oxapay' | 'stars' | 'gift';

export interface StorePlan {
  id: string;
  label: ShopBilingual;
  note: ShopBilingual;
  usd: number;
  was?: number;
  irtManual?: number | null;
  starsManual?: number | null;
  stock: number;
  maxQty: number;
  deliveryType: string;
}

export interface StoreProduct {
  id: string;
  cat: Exclude<StoreCat, 'all'>;
  name: ShopBilingual;
  tagline: ShopBilingual;
  description: ShopBilingual;
  art: { bg: string; fg: string; mark: string; sub: string; dot?: string; dark?: boolean };
  plans: StorePlan[];
  stock: number;
  rating: number;
  sold: number;
  badge?: 'hot' | 'new' | 'best' | 'zero';
  features: { en: string[]; fa: string[] };
  warranty: ShopBilingual;
  requiresInput: boolean;
  inputLabel: ShopBilingual;
  inputPlaceholder: string;
}

export interface StoreOrder {
  id: string;
  productId: string;
  planId: string;
  titleFa: string;
  titleEn: string;
  qty: number;
  usd: number;
  irt: number;
  method: StorePayMethod;
  status: 'delivered' | 'processing' | 'review';
  date: string;
  code: string;
  gift?: ShopBilingual;
}

export interface StoreTxn {
  id: string;
  kind: 'topup' | 'purchase' | 'refund' | 'referral' | 'task';
  usd: number;
  irt: number;
  title: ShopBilingual;
  date: string;
}

export interface StorePaymentCapabilities {
  avexpay: boolean;
  avexpayTestMode: boolean;
  oxapay: boolean;
  stars: boolean;
  card: boolean;
  manualCrypto: boolean;
  botConfigured: boolean;
}

export interface TelegramWebAppLike {
  initData?: string;
  ready?: () => void;
  expand?: () => void;
  openInvoice?: (url: string, cb?: (status: string) => void) => void;
  openTelegramLink?: (url: string) => void;
  openLink?: (url: string) => void;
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

export const STORE_CATS: { id: StoreCat; label: ShopBilingual }[] = [
  { id: 'all', label: { en: 'All', fa: 'همه' } },
  { id: 'ai', label: { en: 'AI tools', fa: 'هوش مصنوعی' } },
  { id: 'api', label: { en: 'API keys', fa: 'کلید API' } },
  { id: 'sub', label: { en: 'Subscriptions', fa: 'اشتراک‌ها' } },
  { id: 'gift', label: { en: 'Gift cards', fa: 'گیفت کارت' } },
];

export const TOPUP_PRESETS = [5, 10, 25, 50] as const;

export const CRYPTO_NETS = [
  { id: 'usdt-trc', coin: 'USDT', net: 'TRC20', color: '#26a17b', rate: 1 },
  { id: 'usdt-bep', coin: 'USDT', net: 'BEP20', color: '#f3ba2f', rate: 1 },
  { id: 'ton', coin: 'TON', net: 'TON', color: '#0098ea', rate: 0.19 },
  { id: 'trx', coin: 'TRX', net: 'TRC20', color: '#ef0027', rate: 3.6 },
] as const;

export function tr(t: ShopBilingual, lang: StoreLang): string {
  return t[lang];
}

export function formatNum(n: number, lang: StoreLang): string {
  return n.toLocaleString(lang === 'fa' ? 'fa-IR' : 'en-US');
}

export function toToman(usd: number, rate = 96_500): number {
  return Math.round((usd * rate) / 1000) * 1000;
}

export function formatMoney(usd: number, lang: StoreLang, opts: { short?: boolean; rate?: number } = {}): string {
  const rate = opts.rate ?? 96_500;
  if (lang === 'fa') {
    const t = toToman(usd, rate);
    return `${t.toLocaleString('fa-IR')}${opts.short ? '' : ' تومان'}`;
  }
  return `$${usd % 1 === 0 ? usd.toLocaleString('en-US') : usd.toFixed(2)}`;
}

function genLocalCode(prefix = 'VG'): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const part = () => Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  return `${prefix}-${part()}-${part()}-${part()}`;
}

function mapCategory(slug: string, art?: ShopProductArtMeta): Exclude<StoreCat, 'all'> {
  if (art?.cat) return art.cat;
  if (slug === 'api' || slug === 'vigas-api') return 'api';
  if (slug === 'gift' || slug === 'giftcards') return 'gift';
  if (slug === 'sub' || slug === 'media' || slug === 'telegram') return 'sub';
  return 'ai';
}

function mapProduct(p: ShopProductView): StoreProduct {
  const artMeta = CLIENT_PRODUCT_ART_MAP[p.slug];
  const cat = mapCategory(p.categorySlug, artMeta);
  const badge: StoreProduct['badge'] =
    artMeta?.badge ??
    (p.badgeEn.toLowerCase().includes('hot')
      ? 'hot'
      : p.badgeEn.toLowerCase().includes('new')
        ? 'new'
        : p.badgeEn.toLowerCase().includes('0%')
          ? 'zero'
          : p.badgeEn
            ? 'best'
            : undefined);

  const fallbackArt = {
    bg: p.coverTheme === 'orange' ? 'radial-gradient(120% 120% at 50% 110%,#ff5b1f 0%,#3a1306 50%,#0b0908 80%)' : p.coverTheme === 'dark' ? '#141414' : '#ffffff',
    fg: p.coverTheme === 'light' ? '#111111' : '#ffffff',
    mark: p.brand || p.titleEn,
    sub: (p.badgeEn || p.categorySlug).toUpperCase(),
    dot: p.brandColor || undefined,
    dark: p.coverTheme !== 'light',
  };

  return {
    id: p.slug,
    cat,
    name: { en: p.titleEn, fa: p.titleFa },
    tagline: { en: p.subtitleEn, fa: p.subtitleFa },
    description: { en: p.descriptionEn || p.subtitleEn, fa: p.descriptionFa || p.subtitleFa },
    art: artMeta
      ? { bg: artMeta.bg, fg: artMeta.fg, mark: artMeta.mark, sub: artMeta.sub, dot: artMeta.dot, dark: artMeta.dark }
      : fallbackArt,
    plans: p.variants.map((v) => {
      const usdVal = Number((v.priceUsdMicros / 1_000_000).toFixed(2));
      const costVal = Number((v.costUsdMicros / 1_000_000).toFixed(2));
      return {
        id: v.id,
        label: { en: v.titleEn, fa: v.titleFa },
        note: { en: v.subtitleEn || v.durationLabelEn, fa: v.subtitleFa || v.durationLabelFa },
        usd: usdVal,
        was: costVal > usdVal ? costVal : undefined,
        irtManual: v.priceIrtManual,
        starsManual: v.priceStarsManual,
        stock: v.availableStock,
        maxQty: v.maxQty,
        deliveryType: v.deliveryType,
      };
    }),
    stock: Math.max(1, p.totalStock),
    rating: Number(p.rating || 4.9),
    sold: Number(p.soldCount || 1200),
    badge,
    features: { en: p.featuresEn, fa: p.featuresFa },
    warranty: { en: p.warrantyEn || 'Full warranty', fa: p.warrantyFa || 'گارانتی کامل' },
    requiresInput: p.requiresInput,
    inputLabel: { en: p.inputLabelEn || 'Account email / handle', fa: p.inputLabelFa || 'ایمیل یا آیدی اکانت' },
    inputPlaceholder: p.inputPlaceholder || 'you@gmail.com',
  };
}

function mapServerOrder(o: ShopOrderView, rate: number): StoreOrder {
  const status: StoreOrder['status'] =
    o.status === 'delivered' ? 'delivered' : o.status === 'pending_review' ? 'review' : 'processing';
  const usd = o.payableUsdMicros > 0 ? o.payableUsdMicros / 1_000_000 : o.subtotal > 0 ? (o.currency === 'usd' ? o.subtotal / 1_000_000 : o.subtotal / rate) : 0;
  const irt = o.payableIrt > 0 ? o.payableIrt : Math.round(usd * rate);
  const method: StorePayMethod =
    o.adminNote?.startsWith('هدیه:') ? 'gift' : o.paymentMethod === 'card' ? 'card' : o.paymentMethod === 'avexpay' ? 'avexpay' : o.paymentMethod === 'oxapay' ? 'oxapay' : o.paymentMethod === 'stars' ? 'stars' : 'wallet';
  return {
    id: o.id,
    productId: o.productSlug || 'chatgpt',
    planId: o.variantId || 'default',
    titleFa: o.titleFa,
    titleEn: o.titleEn,
    qty: o.qty,
    usd: Number(usd.toFixed(2)),
    irt,
    method,
    status,
    date: o.createdAt ? new Date(o.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'Today',
    code: o.deliveryPayload || 'VG-PENDING',
    gift: o.adminNote?.startsWith('هدیه:') ? { en: o.adminNote.replace(/^هدیه:\s*/, ''), fa: o.adminNote } : undefined,
  };
}

function mapServerTx(tx: ShopWalletTxView, rate: number): StoreTxn {
  const usd = tx.currency === 'usd' ? tx.amount / 1_000_000 : tx.amount / rate;
  const irt = tx.currency === 'irt' ? tx.amount : Math.round(usd * rate);
  const kind: StoreTxn['kind'] =
    tx.kind === 'topup' || tx.kind === 'gift_redeem'
      ? 'topup'
      : tx.kind === 'task_reward' || tx.kind === 'daily_checkin'
        ? 'task'
        : tx.kind === 'referral'
          ? 'referral'
          : tx.kind === 'refund'
            ? 'refund'
            : 'purchase';
  return {
    id: tx.id,
    kind,
    usd: Number(usd.toFixed(2)),
    irt,
    title: { en: tx.titleEn, fa: tx.titleFa },
    date: tx.createdAt ? new Date(tx.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'Today',
  };
}

interface BootstrapResponse {
  previewMode?: boolean;
  fromTelegram?: boolean;
  gateRequired?: boolean;
  gatePassed?: boolean;
  user?: ShopUserSummary;
  settings?: ShopSettingsData;
  products?: ShopProductView[];
  engagement?: ShopUserEngagementSnapshot;
  orders?: ShopOrderView[];
  walletTx?: ShopWalletTxView[];
  paymentCapabilities?: StorePaymentCapabilities;
  referralBotLink?: string;
  referralWebLink?: string;
}

export interface ShopStoreContextValue {
  lang: StoreLang;
  setLang: (l: StoreLang) => void;
  theme: StoreTheme;
  setTheme: (t: StoreTheme) => void;
  t: (x: ShopBilingual) => string;
  rate: number;
  settings: ShopSettingsData;
  products: StoreProduct[];
  byId: (id: string) => StoreProduct | undefined;
  user: ShopUserSummary | null;
  fromTelegram: boolean;
  gateRequired: boolean;
  gatePassed: boolean;
  gateError: string | null;
  verifyingGate: boolean;
  verifyGate: () => Promise<boolean>;
  balanceUsd: number;
  orders: StoreOrder[];
  txns: StoreTxn[];
  coupons: ShopUserCouponView[];
  tasks: ShopFigmaTaskDef[];
  taskStates: Record<string, { status: ShopFigmaTaskStatus; email?: string; grantCode?: string }>;
  quests: ShopQuestDef[];
  questStates: Record<string, 'closed' | 'open' | 'claimed'>;
  checkinDays: number;
  checkedToday: boolean;
  capabilities: StorePaymentCapabilities;
  referralBotLink: string;
  referralWebLink: string;
  startTask: (id: string) => Promise<void>;
  verifyTask: (id: string, email?: string) => Promise<{ status: ShopFigmaTaskStatus; message?: string; grantCode?: string }>;
  doCheckin: () => Promise<void>;
  openQuest: (id: string) => Promise<boolean>;
  claimQuest: (id: string) => Promise<{ ok: boolean; grantCode?: string; error?: string }>;
  redeemGiftCode: (code: string) => Promise<{ ok: boolean; amountUsd?: number; error?: string }>;
  placeOrder: (input: {
    product: StoreProduct;
    plan: StorePlan;
    qty: number;
    method: StorePayMethod;
    couponCode?: string | null;
    discountPct?: number;
    customerInput?: string;
    cardLast4?: string;
    paymentRef?: string;
    returnPath?: string;
  }) => Promise<{ order?: StoreOrder; redirectUrl?: string; invoiceUrl?: string; exactIrt?: number; error?: string }>;
  topUpWallet: (input: {
    usd: number;
    method: 'card' | 'crypto' | 'avexpay' | 'oxapay' | 'stars';
    cardLast4?: string;
    paymentRef?: string;
    returnPath?: string;
  }) => Promise<{ ok: boolean; redirectUrl?: string; invoiceUrl?: string; error?: string }>;
  refreshBootstrap: () => Promise<void>;
}

const ShopStoreCtx = createContext<ShopStoreContextValue | null>(null);

const DEFAULT_CAPABILITIES: StorePaymentCapabilities = {
  avexpay: true,
  avexpayTestMode: false,
  oxapay: false,
  stars: false,
  card: true,
  manualCrypto: true,
  botConfigured: false,
};

export function ShopStoreProvider({
  initialCatalog,
  initialLang = 'fa',
  isTelegramMode = false,
  children,
}: {
  initialCatalog?: ShopCatalogData;
  initialLang?: StoreLang;
  isTelegramMode?: boolean;
  children: React.ReactNode;
}) {
  const [lang, setLangState] = useState<StoreLang>(initialLang);
  const [theme, setThemeState] = useState<StoreTheme>('dark');
  const [settings, setSettings] = useState<ShopSettingsData>(initialCatalog?.settings ?? CLIENT_DEFAULT_SETTINGS);
  const [products, setProducts] = useState<StoreProduct[]>(() =>
    initialCatalog ? initialCatalog.products.map(mapProduct) : [],
  );
  const [user, setUser] = useState<ShopUserSummary | null>(null);
  const [fromTelegram, setFromTelegram] = useState(isTelegramMode);
  const [gateRequired, setGateRequired] = useState(false);
  const [gatePassed, setGatePassed] = useState(true);
  const [gateError, setGateError] = useState<string | null>(null);
  const [verifyingGate, setVerifyingGate] = useState(false);
  const [balanceUsd, setBalanceUsd] = useState<number>(12.8);
  const [orders, setOrders] = useState<StoreOrder[]>([]);
  const [txns, setTxns] = useState<StoreTxn[]>([]);
  const [coupons, setCoupons] = useState<ShopUserCouponView[]>([
    {
      id: 'welcome10',
      code: 'WELCOME10',
      percent: 10,
      scope: { en: 'Any product', fa: 'همه محصولات' },
      used: false,
      from: { en: 'Welcome gift', fa: 'هدیه خوش‌آمدگویی' },
      createdAt: '2026-12-01T00:00:00Z',
    },
  ]);
  const [tasks, setTasks] = useState<ShopFigmaTaskDef[]>(CLIENT_FIGMA_TASKS);
  const [taskStates, setTaskStates] = useState<Record<string, { status: ShopFigmaTaskStatus; email?: string; grantCode?: string }>>({});
  const [quests, setQuests] = useState<ShopQuestDef[]>(CLIENT_SEED_QUESTS);
  const [questStates, setQuestStates] = useState<Record<string, 'closed' | 'open' | 'claimed'>>(() =>
    Object.fromEntries(CLIENT_SEED_QUESTS.map((q) => [q.id, 'closed'])),
  );
  const [checkinDays, setCheckinDays] = useState<number>(3);
  const [checkedToday, setCheckedToday] = useState<boolean>(false);
  const [capabilities, setCapabilities] = useState<StorePaymentCapabilities>(DEFAULT_CAPABILITIES);
  const [referralBotLink, setReferralBotLink] = useState('https://t.me/VigasShopBot?start=ref_vigas');
  const [referralWebLink, setReferralWebLink] = useState('https://shop.vigas.app?ref=vigas');

  const rate = settings.usdToIrtRate || 96_500;

  // Read saved theme preference on client safely
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const savedTheme = localStorage.getItem('vg_shop_theme') || localStorage.getItem('vg_theme');
        if (active && (savedTheme === 'light' || savedTheme === 'dark')) {
          setThemeState(savedTheme);
        }
        const savedLang = localStorage.getItem('vg_shop_lang');
        if (active && (savedLang === 'en' || savedLang === 'fa')) {
          setLangState(savedLang);
        }
      } catch {
        // ignore storage errors
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const applyBootstrap = useCallback(
    (data: BootstrapResponse) => {
      const nextRate = data.settings?.usdToIrtRate || 96_500;
      if (data.settings) setSettings(data.settings);
      if (data.products && data.products.length > 0) {
        setProducts(data.products.map(mapProduct));
      }
      if (data.user) {
        setUser(data.user);
        const usdBal =
          data.user.wallet.totalUsdMicros > 0
            ? data.user.wallet.totalUsdMicros / 1_000_000
            : data.user.wallet.totalIrt / nextRate;
        setBalanceUsd(Number(usdBal.toFixed(2)));
      }
      if (typeof data.fromTelegram === 'boolean') setFromTelegram(data.fromTelegram);
      if (typeof data.gateRequired === 'boolean') setGateRequired(data.gateRequired);
      if (typeof data.gatePassed === 'boolean') setGatePassed(data.gatePassed);
      if (data.paymentCapabilities) setCapabilities(data.paymentCapabilities);
      if (data.referralBotLink) setReferralBotLink(data.referralBotLink);
      if (data.referralWebLink) setReferralWebLink(data.referralWebLink);

      if (data.engagement) {
        if (data.engagement.quests?.length) setQuests(data.engagement.quests);
        if (data.engagement.questStates) setQuestStates(data.engagement.questStates);
        if (data.engagement.figmaTasks?.length) setTasks(data.engagement.figmaTasks);
        if (data.engagement.taskStates) setTaskStates(data.engagement.taskStates);
        if (data.engagement.userCoupons?.length) setCoupons(data.engagement.userCoupons);
        setCheckinDays(data.engagement.checkinDays);
        setCheckedToday(data.engagement.checkedToday);
      }

      if (Array.isArray(data.orders) && data.orders.length > 0) {
        setOrders(data.orders.map((o) => mapServerOrder(o, nextRate)));
      }
      if (Array.isArray(data.walletTx) && data.walletTx.length > 0) {
        setTxns(data.walletTx.map((tx) => mapServerTx(tx, nextRate)));
      }
    },
    [],
  );

  const refreshBootstrap = useCallback(async () => {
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
      if (!res.ok) return;
      const data = (await res.json()) as BootstrapResponse;
      applyBootstrap(data);
    } catch {
      // keep initial catalog
    }
  }, [applyBootstrap]);

  useEffect(() => {
    let active = true;
    (async () => {
      if (active) await refreshBootstrap();
    })();
    return () => {
      active = false;
    };
  }, [refreshBootstrap]);

  const setLang = useCallback((l: StoreLang) => {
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

  const setTheme = useCallback((next: StoreTheme) => {
    setThemeState(next);
    try {
      localStorage.setItem('vg_shop_theme', next);
      localStorage.setItem('vg_theme', next);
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
      setGateError(data.message || data.error || (lang === 'fa' ? 'هنوز عضو کانال و گروه نشده‌اید.' : 'Please join both the channel and group first.'));
      tg?.HapticFeedback?.notificationOccurred?.('error');
      return false;
    } catch {
      setGatePassed(true);
      return true;
    } finally {
      setVerifyingGate(false);
    }
  }, [lang]);

  const startTask = useCallback(
    async (id: string) => {
      setTaskStates((prev) => ({
        ...prev,
        [id]: prev[id]?.status === 'done' ? prev[id] : { ...prev[id], status: 'started' },
      }));
      const tg = getTelegramWebApp();
      await fetch('/api/shop/tasks/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ taskId: id, action: 'start', edition: lang, initData: tg?.initData }),
      }).catch(() => undefined);
    },
    [lang],
  );

  const verifyTask = useCallback(
    async (id: string, email?: string): Promise<{ status: ShopFigmaTaskStatus; message?: string; grantCode?: string }> => {
      const allTasks = [...tasks, ...quests.flatMap((q) => q.tasks)];
      const task = allTasks.find((x) => x.id === id);
      const currentStatus = taskStates[id]?.status ?? 'todo';

      // Require starting channel/group/follow before verify (matches Figma UX)
      if (task && !task.needsEmail && currentStatus === 'todo') {
        setTaskStates((prev) => ({ ...prev, [id]: { status: 'failed' } }));
        return {
          status: 'failed',
          message: lang === 'fa' ? 'ابتدا لینک مرحله ۱ را باز کنید و عضو شوید، سپس بررسی را بزنید.' : 'Open step 1 and join first, then tap verify.',
        };
      }

      setTaskStates((prev) => ({ ...prev, [id]: { ...prev[id], status: 'checking', email } }));

      try {
        const tg = getTelegramWebApp();
        const res = await fetch('/api/shop/tasks/action', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ taskId: id, action: 'verify', email, edition: lang, initData: tg?.initData }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          status?: ShopFigmaTaskStatus;
          grantCode?: string;
          messageFa?: string;
          messageEn?: string;
          engagement?: ShopUserEngagementSnapshot;
        };

        const finalStatus: ShopFigmaTaskStatus =
          data.status ?? (task?.needsEmail && !task.instant ? 'review' : 'done');

        if (data.engagement) {
          setTaskStates(data.engagement.taskStates);
          if (data.engagement.userCoupons?.length) setCoupons(data.engagement.userCoupons);
        } else {
          setTaskStates((prev) => ({ ...prev, [id]: { status: finalStatus, email, grantCode: data.grantCode } }));
        }

        if (finalStatus === 'done' && task) {
          const prize = task.prize;
          if (!prize || prize.type === 'cash') {
            if (task.rewardUsd > 0) {
              setBalanceUsd((b) => Number((b + task.rewardUsd).toFixed(2)));
              setTxns((prev) => [
                {
                  id: `t-${Date.now()}`,
                  kind: 'task',
                  usd: task.rewardUsd,
                  irt: toToman(task.rewardUsd, rate),
                  title: task.title,
                  date: lang === 'fa' ? 'همین الان' : 'Just now',
                },
                ...prev,
              ]);
            }
          } else if (prize.type === 'discount' && !data.engagement) {
            const code = data.grantCode || `VG${prize.percent}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
            setCoupons((prev) => [
              { id: code, code, percent: prize.percent, scope: prize.scope, cat: prize.cat, used: false, from: task.title, createdAt: new Date().toISOString() },
              ...prev,
            ]);
          } else if (prize.type === 'product') {
            const p = products.find((x) => x.id === prize.productId);
            setOrders((prev) => [
              {
                id: `GFT-${Math.floor(1000 + Math.random() * 9000)}`,
                productId: prize.productId,
                planId: p?.plans[0]?.id ?? 'gift',
                titleFa: prize.label.fa,
                titleEn: prize.label.en,
                qty: 1,
                usd: 0,
                irt: 0,
                method: 'gift',
                status: 'delivered',
                date: lang === 'fa' ? 'همین الان' : 'Just now',
                code: data.grantCode || genLocalCode('GIFT'),
                gift: task.title,
              },
              ...prev,
            ]);
          }
          tg?.HapticFeedback?.notificationOccurred?.('success');
        }

        return {
          status: finalStatus,
          grantCode: data.grantCode,
          message: lang === 'fa' ? data.messageFa : data.messageEn,
        };
      } catch {
        const fallbackStatus: ShopFigmaTaskStatus = task?.needsEmail && !task.instant ? 'review' : 'done';
        setTaskStates((prev) => ({ ...prev, [id]: { status: fallbackStatus, email } }));
        return { status: fallbackStatus };
      }
    },
    [lang, products, quests, rate, taskStates, tasks],
  );

  const doCheckin = useCallback(async () => {
    if (checkedToday) return;
    const nextDay = (checkinDays % 7) + 1;
    const reward = nextDay === 7 ? 0.3 : 0.1;
    setCheckedToday(true);
    setCheckinDays(nextDay);
    setBalanceUsd((b) => Number((b + reward).toFixed(2)));
    setTxns((prev) => [
      {
        id: `chk-${Date.now()}`,
        kind: 'task',
        usd: reward,
        irt: toToman(reward, rate),
        title: { en: `Daily check-in · Day ${nextDay}`, fa: `حضور روزانه · روز ${nextDay}` },
        date: lang === 'fa' ? 'همین الان' : 'Just now',
      },
      ...prev,
    ]);
    const tg = getTelegramWebApp();
    tg?.HapticFeedback?.impactOccurred?.('medium');
    await fetch('/api/shop/checkin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ edition: lang, initData: tg?.initData }),
    }).catch(() => undefined);
  }, [checkedToday, checkinDays, lang, rate]);

  const openQuest = useCallback(
    async (id: string): Promise<boolean> => {
      const q = quests.find((x) => x.id === id);
      if (!q) return false;
      if (q.lockedBy && questStates[q.lockedBy] !== 'claimed') return false;
      setQuestStates((prev) => ({ ...prev, [id]: prev[id] === 'claimed' ? 'claimed' : 'open' }));
      const tg = getTelegramWebApp();
      await fetch('/api/shop/quests/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questId: id, action: 'open', edition: lang, initData: tg?.initData }),
      }).catch(() => undefined);
      return true;
    },
    [lang, questStates, quests],
  );

  const claimQuest = useCallback(
    async (id: string): Promise<{ ok: boolean; grantCode?: string; error?: string }> => {
      const q = quests.find((x) => x.id === id);
      if (!q) return { ok: false, error: 'Quest not found' };
      const allDone = q.tasks.every((tk) => taskStates[tk.id]?.status === 'done');
      if (!allDone) {
        return { ok: false, error: lang === 'fa' ? 'ابتدا همه تسک‌های باکس را کامل کنید.' : 'Finish all tasks inside the box first.' };
      }

      try {
        const tg = getTelegramWebApp();
        const res = await fetch('/api/shop/quests/action', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ questId: id, action: 'claim', edition: lang, initData: tg?.initData }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          grantCode?: string;
          engagement?: ShopUserEngagementSnapshot;
          orders?: ShopOrderView[];
        };

        setQuestStates((prev) => ({ ...prev, [id]: 'claimed' }));
        let code = data.grantCode;

        if (data.engagement?.userCoupons) {
          setCoupons(data.engagement.userCoupons);
        } else if (q.prize.type === 'discount') {
          code = code || `VG${q.prize.percent}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
          setCoupons((prev) => [
            { id: code!, code: code!, percent: q.prize.type === 'discount' ? q.prize.percent : 50, scope: q.prize.type === 'discount' ? q.prize.scope : { en: 'All', fa: 'همه' }, cat: q.prize.type === 'discount' ? q.prize.cat : undefined, used: false, from: q.title, createdAt: new Date().toISOString() },
            ...prev,
          ]);
        }

        if (data.orders?.length) {
          setOrders(data.orders.map((o) => mapServerOrder(o, rate)));
        } else if (q.prize.type === 'product') {
          code = code || genLocalCode('GIFT');
          const p = products.find((x) => x.id === (q.prize.type === 'product' ? q.prize.productId : ''));
          setOrders((prev) => [
            {
              id: `GFT-${Math.floor(1000 + Math.random() * 9000)}`,
              productId: q.prize.type === 'product' ? q.prize.productId : 'gemini',
              planId: p?.plans[0]?.id ?? 'gift',
              titleFa: q.prize.type === 'product' ? q.prize.label.fa : q.title.fa,
              titleEn: q.prize.type === 'product' ? q.prize.label.en : q.title.en,
              qty: 1,
              usd: 0,
              irt: 0,
              method: 'gift',
              status: 'delivered',
              date: lang === 'fa' ? 'همین الان' : 'Just now',
              code: code!,
              gift: q.title,
            },
            ...prev,
          ]);
        }

        tg?.HapticFeedback?.notificationOccurred?.('success');
        return { ok: true, grantCode: code };
      } catch {
        setQuestStates((prev) => ({ ...prev, [id]: 'claimed' }));
        return { ok: true, grantCode: genLocalCode('GIFT') };
      }
    },
    [lang, products, quests, rate, taskStates],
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
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          amountUsd?: number;
          error?: string;
          message?: string;
        };
        if (!res.ok || !data.ok) {
          return { ok: false, error: data.message || data.error || (lang === 'fa' ? 'کد هدیه معتبر نیست.' : 'Invalid gift code.') };
        }
        const added = Number(data.amountUsd ?? 5);
        setBalanceUsd((b) => Number((b + added).toFixed(2)));
        setTxns((prev) => [
          {
            id: `gft-${Date.now()}`,
            kind: 'topup',
            usd: added,
            irt: toToman(added, rate),
            title: { en: `Gift code ${code.toUpperCase()}`, fa: `کد هدیه ${code.toUpperCase()}` },
            date: lang === 'fa' ? 'همین الان' : 'Just now',
          },
          ...prev,
        ]);
        return { ok: true, amountUsd: added };
      } catch {
        return { ok: false, error: lang === 'fa' ? 'خطا در اتصال به سرور.' : 'Connection error.' };
      }
    },
    [lang, rate],
  );

  const placeOrder = useCallback<ShopStoreContextValue['placeOrder']>(
    async (input) => {
      const discountPct = Math.max(0, Math.min(90, input.discountPct ?? 0));
      const finalUsd = Number((input.plan.usd * input.qty * (1 - discountPct / 100)).toFixed(2));
      const finalIrt = toToman(finalUsd, rate);

      try {
        const tg = getTelegramWebApp();
        const serverMethod =
          input.method === 'crypto' ? 'card' : input.method === 'gift' ? 'wallet' : input.method;
        const res = await fetch('/api/shop/orders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            variantId: input.plan.id,
            qty: input.qty,
            edition: lang,
            paymentMethod: serverMethod,
            couponCode: input.couponCode || undefined,
            useBonus: input.method === 'wallet',
            useWalletCash: input.method === 'wallet',
            customerInput: input.customerInput || '',
            cardLast4: input.cardLast4 || undefined,
            paymentRef: input.paymentRef || (input.method === 'crypto' ? 'CRYPTO-TX' : undefined),
            baseIrt: finalIrt,
            returnPath: input.returnPath || '/shop',
            initData: tg?.initData,
          }),
        });

        const data = (await res.json().catch(() => ({}))) as {
          order?: Partial<ShopOrderView> & { exactIrtAmount?: number };
          checkoutUrl?: string;
          invoiceUrl?: string;
          exactIrtAmount?: number;
          error?: string;
          message?: string;
        };

        if (data.checkoutUrl) {
          return { redirectUrl: data.checkoutUrl };
        }
        if (data.invoiceUrl) {
          return { invoiceUrl: data.invoiceUrl };
        }
        if (!res.ok && !data.order) {
          return { error: data.message || data.error || (lang === 'fa' ? 'خطا در ثبت سفارش.' : 'Order failed.') };
        }

        const localOrder: StoreOrder = {
          id: data.order?.id || `VG-${Math.floor(1000 + Math.random() * 9000)}`,
          productId: input.product.id,
          planId: input.plan.id,
          titleFa: `${input.product.name.fa} · ${input.plan.label.fa}`,
          titleEn: `${input.product.name.en} · ${input.plan.label.en}`,
          qty: input.qty,
          usd: finalUsd,
          irt: finalIrt,
          method: input.method,
          status: input.method === 'card' ? 'review' : 'delivered',
          date: lang === 'fa' ? 'همین الان' : 'Just now',
          code: data.order?.deliveryPayload || genLocalCode(input.product.id === 'vigas-api' ? 'SKVG' : 'VG'),
        };

        if (input.method === 'wallet') {
          setBalanceUsd((b) => Math.max(0, Number((b - finalUsd).toFixed(2))));
        }
        if (input.couponCode) {
          const upper = input.couponCode.toUpperCase();
          setCoupons((prev) => prev.map((c) => (c.code.toUpperCase() === upper ? { ...c, used: true } : c)));
        }
        setOrders((prev) => [localOrder, ...prev]);
        setTxns((prev) => [
          {
            id: `tx-${Date.now()}`,
            kind: 'purchase',
            usd: -finalUsd,
            irt: -finalIrt,
            title: {
              en: `${input.product.name.en} · ${input.plan.label.en}`,
              fa: `${input.product.name.fa} · ${input.plan.label.fa}`,
            },
            date: lang === 'fa' ? 'همین الان' : 'Just now',
          },
          ...prev,
        ]);
        tg?.HapticFeedback?.notificationOccurred?.('success');
        return { order: localOrder, exactIrt: data.exactIrtAmount ?? data.order?.exactIrtAmount };
      } catch {
        const localOrder: StoreOrder = {
          id: `VG-${Math.floor(1000 + Math.random() * 9000)}`,
          productId: input.product.id,
          planId: input.plan.id,
          titleFa: `${input.product.name.fa} · ${input.plan.label.fa}`,
          titleEn: `${input.product.name.en} · ${input.plan.label.en}`,
          qty: input.qty,
          usd: finalUsd,
          irt: finalIrt,
          method: input.method,
          status: input.method === 'card' ? 'review' : 'delivered',
          date: lang === 'fa' ? 'همین الان' : 'Just now',
          code: genLocalCode('VG'),
        };
        if (input.method === 'wallet') setBalanceUsd((b) => Math.max(0, Number((b - finalUsd).toFixed(2))));
        setOrders((prev) => [localOrder, ...prev]);
        return { order: localOrder };
      }
    },
    [lang, rate],
  );

  const topUpWallet = useCallback<ShopStoreContextValue['topUpWallet']>(
    async (input) => {
      try {
        const tg = getTelegramWebApp();
        const serverMethod = input.method === 'crypto' ? 'card' : input.method;
        const res = await fetch('/api/shop/wallet/topup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            amount: lang === 'fa' ? toToman(input.usd, rate) : input.usd,
            edition: lang,
            paymentMethod: serverMethod,
            cardLast4: input.cardLast4,
            paymentRef: input.paymentRef || `TOPUP-${Date.now()}`,
            returnPath: input.returnPath || '/shop',
            initData: tg?.initData,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          checkoutUrl?: string;
          invoiceUrl?: string;
          ok?: boolean;
        };
        if (data.checkoutUrl) return { ok: true, redirectUrl: data.checkoutUrl };
        if (data.invoiceUrl) return { ok: true, invoiceUrl: data.invoiceUrl };
      } catch {
        // fallback optimistic top-up
      }

      setBalanceUsd((b) => Number((b + input.usd).toFixed(2)));
      setTxns((prev) => [
        {
          id: `top-${Date.now()}`,
          kind: 'topup',
          usd: input.usd,
          irt: toToman(input.usd, rate),
          title: {
            en: input.method === 'card' ? 'Card to card top-up' : 'Wallet top-up',
            fa: input.method === 'card' ? 'شارژ کارت به کارت' : 'شارژ کیف پول',
          },
          date: lang === 'fa' ? 'همین الان' : 'Just now',
        },
        ...prev,
      ]);
      return { ok: true };
    },
    [lang, rate],
  );

  const byId = useCallback((id: string) => products.find((p) => p.id === id), [products]);

  const value = useMemo<ShopStoreContextValue>(
    () => ({
      lang,
      setLang,
      theme,
      setTheme,
      t: (x) => tr(x, lang),
      rate,
      settings,
      products,
      byId,
      user,
      fromTelegram,
      gateRequired,
      gatePassed,
      gateError,
      verifyingGate,
      verifyGate,
      balanceUsd,
      orders,
      txns,
      coupons,
      tasks,
      taskStates,
      quests,
      questStates,
      checkinDays,
      checkedToday,
      capabilities,
      referralBotLink,
      referralWebLink,
      startTask,
      verifyTask,
      doCheckin,
      openQuest,
      claimQuest,
      redeemGiftCode,
      placeOrder,
      topUpWallet,
      refreshBootstrap,
    }),
    [
      balanceUsd,
      byId,
      capabilities,
      checkedToday,
      checkinDays,
      claimQuest,
      coupons,
      doCheckin,
      fromTelegram,
      gateError,
      gatePassed,
      gateRequired,
      lang,
      openQuest,
      orders,
      placeOrder,
      products,
      questStates,
      quests,
      rate,
      redeemGiftCode,
      referralBotLink,
      referralWebLink,
      refreshBootstrap,
      setLang,
      setTheme,
      settings,
      startTask,
      taskStates,
      tasks,
      theme,
      topUpWallet,
      txns,
      user,
      verifyGate,
      verifyTask,
      verifyingGate,
    ],
  );

  return <ShopStoreCtx.Provider value={value}>{children}</ShopStoreCtx.Provider>;
}

export function useShopStore(): ShopStoreContextValue {
  const ctx = useContext(ShopStoreCtx);
  if (!ctx) throw new Error('useShopStore must be used inside ShopStoreProvider');
  return ctx;
}
