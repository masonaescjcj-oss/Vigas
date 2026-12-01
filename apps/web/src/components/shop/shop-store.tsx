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
  DEFAULT_SHOP_SETTINGS,
  genCode,
  mapEngagementQuests,
  mapEngagementTasks,
  mergeCatalogProducts,
  PRODUCTS,
  QUESTS,
  TASKS,
  toToman,
  type Coupon,
  type Lang,
  type Order,
  type PayMethod,
  type Prize,
  type Product,
  type Quest,
  type Task,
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

export type SubmitOrderResult = {
  order: Order | null;
  error?: string;
  checkoutUrl?: string;
};

type Ctx = {
  lang: Lang;
  setLang: (l: Lang) => void;
  theme: 'dark' | 'light';
  setTheme: (t: 'dark' | 'light') => void;
  balance: number;
  rate: number;
  products: Product[];
  taskList: Task[];
  questList: Quest[];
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
  submitOrder: (
    o: Omit<Order, 'id' | 'date' | 'code' | 'status'>,
    coupon?: string,
    extra?: { last4?: string; customerInput?: string },
  ) => Promise<SubmitOrderResult>;
  syncOrder: (orderId: string) => Promise<Order | null>;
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

function mapServerOrderToUi(
  o: Partial<ShopOrderView>,
  rate: number,
  fallback?: { productId: string; planId: string; qty: number; usd: number; method: PayMethod; title?: { en: string; fa: string } },
): Order {
  const computedUsd =
    typeof o.payableUsdMicros === 'number' && o.payableUsdMicros > 0
      ? Number((o.payableUsdMicros / 1_000_000).toFixed(2))
      : typeof o.payableIrt === 'number' && o.payableIrt > 0
        ? Number((o.payableIrt / rate).toFixed(2))
        : typeof o.subtotal === 'number' && o.subtotal > 0
          ? Number((o.currency === 'usd' ? o.subtotal / 1_000_000 : o.subtotal / rate).toFixed(2))
          : fallback?.usd ?? 0;

  const isGift = Boolean(o.adminNote?.startsWith('هدیه:'));
  const method: PayMethod = isGift
    ? 'gift'
    : o.paymentMethod === 'card'
      ? 'card'
      : o.paymentMethod === 'wallet'
        ? 'wallet'
        : o.paymentMethod
          ? 'crypto'
          : fallback?.method ?? 'wallet';

  const status: Order['status'] =
    o.status === 'delivered'
      ? 'delivered'
      : o.status === 'pending_review' || o.status === 'awaiting_payment'
        ? 'review'
        : 'processing';

  const titleEn = o.titleEn || o.titleFa || fallback?.title?.en;
  const titleFa = o.titleFa || o.titleEn || fallback?.title?.fa;

  return {
    id: o.id || `VG-${20600 + Math.floor(Math.random() * 300)}`,
    productId: o.productSlug || fallback?.productId || '',
    planId: o.variantId || fallback?.planId || '',
    ...(titleEn || titleFa ? { title: { en: titleEn || titleFa || '', fa: titleFa || titleEn || '' } } : {}),
    qty: o.qty || fallback?.qty || 1,
    usd: computedUsd,
    method,
    status,
    date: o.createdAt ? o.createdAt.slice(0, 10) : new Date().toISOString().slice(0, 10),
    code: o.deliveryPayload || '',
    ...(o.activationInstructions ? { activationInstructions: o.activationInstructions } : {}),
    ...(o.postPurchaseNote ? { postPurchaseNote: o.postPurchaseNote } : {}),
    ...(o.supplierStatus ? { supplierStatus: o.supplierStatus } : {}),
    ...(o.supplierOrderId ? { supplierOrderId: o.supplierOrderId } : {}),
    ...(isGift && o.adminNote ? { gift: { en: o.adminNote.replace(/^هدیه:\s*/, ''), fa: o.adminNote } } : {}),
  };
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
  const [taskList, setTaskList] = useState<Task[]>(TASKS);
  const [questList, setQuestList] = useState<Quest[]>(QUESTS);
  const [user, setUser] = useState<ShopUserSummary | null>(null);
  const [fromTelegram, setFromTelegram] = useState(isTelegramMode);
  const [gateRequired, setGateRequired] = useState(false);
  const [gatePassed, setGatePassed] = useState(true);
  const [gateError, setGateError] = useState<string | null>(null);
  const [verifyingGate, setVerifyingGate] = useState(false);
  const [capabilities, setCapabilities] = useState<PaymentCapabilities>(DEFAULT_CAPABILITIES);
  const [referralBotLink, setReferralBotLink] = useState('https://t.me/vigasai?start=ref_vigas');
  const [referralWebLink, setReferralWebLink] = useState('https://shop.vigas.app?ref=vigas');

  const [balance, setBalance] = useState(0);
  const [orders, setOrders] = useState<Order[]>([]);
  const [txns, setTxns] = useState<Txn[]>([]);
  const [tasks, setTasks] = useState<Record<string, TaskStatus>>({});
  const [quests, setQuests] = useState<Record<string, QuestStatus>>({});
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [grants, setGrants] = useState<Record<string, string>>({});
  const [taskEmails, setTaskEmails] = useState<Record<string, string>>({});
  const [streak, setStreak] = useState(0);
  const [checkedToday, setCheckedToday] = useState(false);

  const rate = settings.usdToIrtRate || 96_500;

  const allTasks = useMemo(() => [...taskList, ...questList.flatMap((q) => q.tasks)], [taskList, questList]);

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
          setBalance(Number(Math.max(0, usdBal).toFixed(2)));
        }
        if (typeof data.fromTelegram === 'boolean') setFromTelegram(data.fromTelegram);
        if (typeof data.gateRequired === 'boolean') setGateRequired(data.gateRequired);
        if (typeof data.gatePassed === 'boolean') setGatePassed(data.gatePassed);
        if (data.paymentCapabilities) setCapabilities(data.paymentCapabilities);
        if (data.referralBotLink) setReferralBotLink(data.referralBotLink);
        if (data.referralWebLink) setReferralWebLink(data.referralWebLink);

        if (data.engagement) {
          const eng = data.engagement;
          if (Array.isArray(eng.figmaTasks) && eng.figmaTasks.length > 0) {
            setTaskList(mapEngagementTasks(eng.figmaTasks));
          }
          if (Array.isArray(eng.quests)) {
            setQuestList(mapEngagementQuests(eng.quests));
          }
          const mappedTasks: Record<string, TaskStatus> = {};
          const mappedEmails: Record<string, string> = {};
          const mappedGrants: Record<string, string> = {};
          for (const [k, v] of Object.entries(eng.taskStates ?? {})) {
            mappedTasks[k] = v.status;
            if (v.email) mappedEmails[k] = v.email;
            if (v.grantCode) mappedGrants[k] = v.grantCode;
          }
          setTasks(mappedTasks);
          setTaskEmails(mappedEmails);
          setGrants(mappedGrants);
          setQuests(eng.questStates ?? {});
          if (Array.isArray(eng.userCoupons)) {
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
          if (typeof eng.checkinDays === 'number') setStreak(eng.checkinDays);
          setCheckedToday(Boolean(eng.checkedToday));
        }

        if (Array.isArray(data.orders)) {
          setOrders(data.orders.map((o) => mapServerOrderToUi(o, nextRate)));
        }

        if (Array.isArray(data.walletTx)) {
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
              date: tx.createdAt ? tx.createdAt.slice(0, 10) : new Date().toISOString().slice(0, 10),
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
            title: prize.label,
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

  const submitOrder = useCallback(
    async (
      o: Omit<Order, 'id' | 'date' | 'code' | 'status'>,
      coupon?: string,
      extra?: { last4?: string; customerInput?: string },
    ): Promise<SubmitOrderResult> => {
      const tg = getTelegramWebApp();
      const paymentMethod =
        o.method === 'wallet' || o.method === 'gift'
          ? 'wallet'
          : o.method === 'card'
            ? 'card'
            : capabilities.oxapay
              ? 'oxapay'
              : 'card';
      const paymentRef =
        o.method === 'card' && extra?.last4
          ? `CARD-${extra.last4}`
          : o.method === 'crypto' && !capabilities.oxapay
            ? 'CRYPTO-MANUAL'
            : undefined;

      try {
        const res = await fetch('/api/shop/orders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            variantId: o.planId,
            qty: o.qty,
            edition: lang,
            paymentMethod,
            couponCode: coupon,
            customerInput: extra?.customerInput?.trim() || '',
            useBonus: o.method === 'wallet',
            useWalletCash: o.method === 'wallet',
            cardLast4: extra?.last4,
            paymentRef,
            baseIrt: toToman(o.usd, rate),
            initData: tg?.initData,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          order?: Partial<ShopOrderView>;
          checkoutUrl?: string;
          error?: string;
          message?: string;
        };

        if (!res.ok) {
          return {
            order: null,
            error: data.message || data.error || (lang === 'fa' ? 'ثبت سفارش با خطا مواجه شد.' : 'Could not submit order.'),
          };
        }

        const uiOrder = mapServerOrderToUi(data.order ?? {}, rate, {
          productId: o.productId,
          planId: o.planId,
          qty: o.qty,
          usd: o.usd,
          method: o.method,
          title: o.title,
        });

        if (coupon) {
          setCoupons((c) => c.map((x) => (x.code === coupon ? { ...x, used: true } : x)));
        }
        setOrders((prev) => [uiOrder, ...prev.filter((x) => x.id !== uiOrder.id)]);
        if (o.method === 'wallet') {
          setBalance((b) => Math.max(0, Number((b - o.usd).toFixed(2))));
          setTxns((prev) => [
            {
              id: makeLocalId('ord'),
              kind: 'purchase',
              usd: -o.usd,
              method: 'wallet',
              title: {
                en: `Purchase · ${uiOrder.title?.en || uiOrder.id}`,
                fa: `خرید · ${uiOrder.title?.fa || uiOrder.id}`,
              },
              date: uiOrder.date,
            },
            ...prev,
          ]);
        }
        tg?.HapticFeedback?.notificationOccurred?.('success');
        return { order: uiOrder, checkoutUrl: data.checkoutUrl };
      } catch {
        return {
          order: null,
          error: lang === 'fa' ? 'خطا در اتصال به سرور. دوباره تلاش کنید.' : 'Connection error. Please try again.',
        };
      }
    },
    [capabilities.oxapay, lang, rate],
  );

  const syncOrder = useCallback(
    async (orderId: string): Promise<Order | null> => {
      try {
        const res = await fetch(`/api/shop/orders/${encodeURIComponent(orderId)}/sync`, { cache: 'no-store' });
        if (!res.ok) return null;
        const data = (await res.json().catch(() => ({}))) as { ok?: boolean; order?: ShopOrderView };
        if (!data.ok || !data.order) return null;
        const mapped = mapServerOrderToUi(data.order, rate);
        setOrders((prev) => prev.map((x) => (x.id === mapped.id ? mapped : x)));
        return mapped;
      } catch {
        return null;
      }
    },
    [rate],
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
      taskList,
      questList,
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
        const q = questList.find((x) => x.id === id);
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
        const task = allTasks.find((x) => x.id === id);
        if (task && typeof window !== 'undefined') {
          const url = task.targetUrl
            ? task.targetUrl
            : task.handle.startsWith('@')
              ? task.kind === 'follow'
                ? `https://x.com/${task.handle.slice(1)}`
                : `https://t.me/${task.handle.slice(1)}`
              : task.handle.startsWith('http')
                ? task.handle
                : '';
          if (url) window.open(url, '_blank', 'noopener,noreferrer');
        }
        const tg = getTelegramWebApp();
        fetch('/api/shop/tasks/action', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ taskId: id, action: 'start', edition: lang, initData: tg?.initData }),
        }).catch(() => undefined);
      },
      verifyTask: (id, email) => {
        const task = allTasks.find((x) => x.id === id);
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
      submitOrder,
      syncOrder,
      redeemGiftCode,
    }),
    [
      allTasks,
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
      questList,
      quests,
      rate,
      redeemGiftCode,
      referralBotLink,
      referralWebLink,
      setLang,
      setTheme,
      settings,
      streak,
      submitOrder,
      syncOrder,
      taskEmails,
      taskList,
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
