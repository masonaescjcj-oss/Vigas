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

/** How a payment continues after the order is created on the server. */
export type PaymentStart =
  | { kind: 'error'; error: string }
  /** Paid from the wallet (or a test gateway): nothing left to pay. */
  | { kind: 'done'; order: Order }
  /** Hosted gateway (AvexPay, OxaPay): the browser goes to `url`. */
  | { kind: 'redirect'; order: Order; url: string }
  /** Telegram Stars invoice link. */
  | { kind: 'stars'; order: Order; url: string }
  /** Card-to-card or a manual crypto transfer: the customer sends a receipt afterwards. */
  | { kind: 'manual'; order: Order; exactIrt?: number; payUsd: number };

export type PaymentInput = {
  mode: 'order' | 'topup';
  method: PayMethod;
  usd: number;
  product?: Product;
  planId?: string;
  qty?: number;
  coupon?: string;
  customerInput?: string;
};

export type ReturnNotice = { orderId: string; outcome: 'success' | 'cancelled' };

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
  /** True when the server answered with the offline catalog: browsing works, buying does not. */
  dbUnavailable: boolean;
  startPayment: (input: PaymentInput) => Promise<PaymentStart>;
  submitReceipt: (orderId: string, paymentRef: string, last4?: string) => Promise<{ ok: boolean; error?: string }>;
  refreshAccount: () => Promise<void>;
  syncOrder: (orderId: string) => Promise<Order | null>;
  returnNotice: ReturnNotice | null;
  dismissReturnNotice: () => void;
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
  dbUnavailable?: boolean;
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

// Until the server says otherwise, offer only the wallet: never a method that is not set up.
const DEFAULT_CAPABILITIES: PaymentCapabilities = {
  avexpay: false,
  oxapay: false,
  stars: false,
  card: false,
  manualCrypto: false,
  botConfigured: false,
};

/** Shop order `paymentMethod` for each way of paying in the UI. Manual crypto is reviewed like a card receipt. */
function serverMethod(m: PayMethod): 'wallet' | 'avexpay' | 'oxapay' | 'card' | 'stars' {
  if (m === 'gateway') return 'avexpay';
  if (m === 'oxapay') return 'oxapay';
  if (m === 'stars') return 'stars';
  if (m === 'card' || m === 'crypto') return 'card';
  return 'wallet';
}

async function readError(res: Response, fallback: string): Promise<string> {
  const data = (await res.json().catch(() => ({}))) as { error?: { message?: string } | string; message?: string };
  if (typeof data.error === 'object' && data.error?.message) return data.error.message;
  return data.message || (typeof data.error === 'string' ? data.error : '') || fallback;
}

function mapWalletTx(tx: ShopWalletTxView, rate: number): Txn {
  return {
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
    usd: Number((tx.currency === 'usd' ? tx.amount / 1_000_000 : tx.amount / rate).toFixed(2)),
    title: { en: tx.titleEn, fa: tx.titleFa },
    date: tx.createdAt ? tx.createdAt.slice(0, 10) : new Date().toISOString().slice(0, 10),
  };
}

function walletUsd(user: ShopUserSummary, rate: number): number {
  const usd = user.wallet.totalUsdMicros > 0 ? user.wallet.totalUsdMicros / 1_000_000 : user.wallet.totalIrt / rate;
  return Number(Math.max(0, usd).toFixed(2));
}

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
      ? o.paymentRef?.startsWith('CRYPTO') ? 'crypto' : 'card'
      : o.paymentMethod === 'wallet'
        ? 'wallet'
        : o.paymentMethod === 'avexpay'
          ? 'gateway'
          : o.paymentMethod === 'oxapay'
            ? 'oxapay'
            : o.paymentMethod === 'stars'
              ? 'stars'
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
    id: o.id || makeLocalId('VG'),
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
  const [dbUnavailable, setDbUnavailable] = useState(false);
  const [returnNotice, setReturnNotice] = useState<ReturnNotice | null>(null);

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
        const outcome = params?.get('checkout');
        const returnedOrder = params?.get('order');
        if (returnedOrder && (outcome === 'success' || outcome === 'cancelled')) {
          setReturnNotice({ orderId: returnedOrder, outcome });
        }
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
        setDbUnavailable(Boolean(data.dbUnavailable));

        const nextRate = data.settings?.usdToIrtRate || 96_500;
        if (data.settings) setSettings(data.settings);
        if (data.products?.length) setProducts(mergeCatalogProducts(data.products));
        if (data.user) {
          setUser(data.user);
          setBalance(walletUsd(data.user, nextRate));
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
          setTxns(data.walletTx.map((tx) => mapWalletTx(tx, nextRate)));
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
        const added = Number(data.amountUsd ?? 0);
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

  const isFa = lang === 'fa';
  const offlineMessage = isFa
    ? 'خطا در اتصال به سرور. دوباره تلاش کنید.'
    : 'Connection error. Please try again.';

  /** Re-reads balance, orders and wallet activity from the server (after a payment or a reward). */
  const refreshAccount = useCallback(async () => {
    try {
      const tg = getTelegramWebApp();
      const res = await fetch('/api/shop/bootstrap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ initData: tg?.initData || undefined }),
      });
      if (!res.ok) return;
      const data = (await res.json()) as BootstrapPayload;
      if (data.dbUnavailable) return;
      const nextRate = data.settings?.usdToIrtRate || rate;
      if (data.user) {
        setUser(data.user);
        setBalance(walletUsd(data.user, nextRate));
      }
      if (Array.isArray(data.orders)) setOrders(data.orders.map((o) => mapServerOrderToUi(o, nextRate)));
      if (Array.isArray(data.walletTx)) setTxns(data.walletTx.map((tx) => mapWalletTx(tx, nextRate)));
    } catch {
      // keep what is on screen
    }
  }, [rate]);

  const startPayment = useCallback(
    async (input: PaymentInput): Promise<PaymentStart> => {
      const tg = getTelegramWebApp();
      const method = serverMethod(input.method);
      const returnPath = typeof window !== 'undefined' && window.location.pathname.startsWith('/tg-shop') ? '/tg-shop' : '/shop';
      try {
        const res =
          input.mode === 'order'
            ? await fetch('/api/shop/orders', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  variantId: input.planId,
                  qty: input.qty ?? 1,
                  edition: lang,
                  paymentMethod: method,
                  couponCode: input.coupon,
                  customerInput: input.customerInput?.trim() || '',
                  useBonus: method === 'wallet',
                  useWalletCash: method === 'wallet',
                  returnPath,
                  initData: tg?.initData,
                }),
              })
            : await fetch('/api/shop/wallet/topup', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  edition: lang,
                  amountIrt: toToman(input.usd, rate),
                  amountUsd: input.usd,
                  paymentMethod: method,
                  returnPath,
                  initData: tg?.initData,
                }),
              });

        if (!res.ok) {
          tg?.HapticFeedback?.notificationOccurred?.('error');
          return {
            kind: 'error',
            error: await readError(res, isFa ? 'ثبت سفارش با خطا مواجه شد.' : 'Could not create the order.'),
          };
        }

        const data = (await res.json().catch(() => ({}))) as {
          order?: Partial<ShopOrderView>;
          mode?: 'instant' | 'redirect' | 'stars_invoice' | 'manual_receipt';
          checkoutUrl?: string;
          invoiceUrl?: string;
          exactIrtAmount?: number;
          previewMode?: boolean;
        };
        const order = mapServerOrderToUi(data.order ?? {}, rate, {
          productId: input.product?.id ?? 'wallet-topup',
          planId: input.planId ?? '',
          qty: input.qty ?? 1,
          usd: input.usd,
          method: input.method,
          title: input.product?.name,
        });

        if (input.coupon) setCoupons((c) => c.map((x) => (x.code === input.coupon ? { ...x, used: true } : x)));
        if (input.mode === 'order') setOrders((prev) => [order, ...prev.filter((x) => x.id !== order.id)]);

        if (data.mode === 'redirect' && data.checkoutUrl) return { kind: 'redirect', order, url: data.checkoutUrl };
        if (data.mode === 'stars_invoice' && data.invoiceUrl) return { kind: 'stars', order, url: data.invoiceUrl };
        if (data.mode === 'manual_receipt') {
          return { kind: 'manual', order, exactIrt: data.exactIrtAmount, payUsd: order.usd || input.usd };
        }
        tg?.HapticFeedback?.notificationOccurred?.('success');
        if (!data.previewMode) void refreshAccount();
        return { kind: 'done', order };
      } catch {
        return { kind: 'error', error: offlineMessage };
      }
    },
    [isFa, lang, offlineMessage, rate, refreshAccount],
  );

  const submitReceipt = useCallback(
    async (orderId: string, paymentRef: string, last4?: string): Promise<{ ok: boolean; error?: string }> => {
      const tg = getTelegramWebApp();
      try {
        const res = await fetch('/api/shop/orders', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ orderId, paymentRef, cardLast4: last4, initData: tg?.initData }),
        });
        if (!res.ok) return { ok: false, error: await readError(res, isFa ? 'ثبت رسید با خطا مواجه شد.' : 'Could not send the receipt.') };
        const data = (await res.json().catch(() => ({}))) as { order?: ShopOrderView | null };
        if (data.order) {
          const mapped = mapServerOrderToUi(data.order, rate);
          setOrders((prev) => (prev.some((x) => x.id === mapped.id) ? prev.map((x) => (x.id === mapped.id ? mapped : x)) : prev));
        }
        tg?.HapticFeedback?.notificationOccurred?.('success');
        return { ok: true };
      } catch {
        return { ok: false, error: offlineMessage };
      }
    },
    [isFa, offlineMessage, rate],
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
        const tg = getTelegramWebApp();
        tg?.HapticFeedback?.impactOccurred?.('medium');
        fetch('/api/shop/checkin', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ edition: lang, initData: tg?.initData }),
        })
          .then(async (r) => {
            if (!r.ok) throw new Error('checkin_failed');
            const data = (await r.json()) as { checkinDays?: number; rewardUsd?: number; user?: ShopUserSummary; previewMode?: boolean };
            if (typeof data.checkinDays === 'number') setStreak(data.checkinDays);
            if (data.user) {
              setUser(data.user);
              setBalance(walletUsd(data.user, rate));
            } else if (data.rewardUsd) {
              setBalance((b) => Number((b + (data.rewardUsd ?? 0)).toFixed(2)));
            }
            if (data.rewardUsd) {
              setTxns((x) => [
                { id: makeLocalId('chk'), kind: 'task', usd: data.rewardUsd ?? 0, title: { en: 'Daily check-in', fa: 'جایزه ورود روزانه' }, date: new Date().toISOString().slice(0, 10) },
                ...x,
              ]);
            }
          })
          .catch(() => setCheckedToday(false));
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
      dbUnavailable,
      startPayment,
      submitReceipt,
      refreshAccount,
      syncOrder,
      returnNotice,
      dismissReturnNotice: () => {
        setReturnNotice(null);
        if (typeof window !== 'undefined') {
          const url = new URL(window.location.href);
          url.searchParams.delete('checkout');
          url.searchParams.delete('order');
          window.history.replaceState(null, '', url.pathname + url.search);
        }
      },
      redeemGiftCode,
    }),
    [
      allTasks,
      balance,
      capabilities,
      checkedToday,
      coupons,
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
      dbUnavailable,
      startPayment,
      submitReceipt,
      refreshAccount,
      returnNotice,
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
