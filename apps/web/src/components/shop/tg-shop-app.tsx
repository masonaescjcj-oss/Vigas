'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  ShopCategoryView,
  ShopEdition,
  ShopOrderView,
  ShopPaymentMethod,
  ShopProductView,
  ShopSection,
  ShopSettingsData,
  ShopTaskView,
  ShopUserSummary,
  ShopVariantView,
  ShopWalletTxView,
} from '@vigas/db';
import { Icon, LogoMark, type IconName } from '../ui';
import {
  formatIrt,
  formatProductPriceRange,
  formatShopMoney,
  formatUsdMicros,
  greetingByHour,
  ShopProductCover,
} from './shop-visuals';
import './shop.css';

interface PaymentCapabilities {
  avexpay: boolean;
  avexpayTestMode: boolean;
  oxapay: boolean;
  stars: boolean;
  card: boolean;
  manualCrypto: boolean;
  botConfigured: boolean;
}

interface BootstrapPayload {
  previewMode: boolean;
  fromTelegram: boolean;
  sessionToken: string;
  gateRequired: boolean;
  gatePassed: boolean;
  user: ShopUserSummary;
  settings: ShopSettingsData;
  categories: ShopCategoryView[];
  products: ShopProductView[];
  tasks: ShopTaskView[];
  orders: ShopOrderView[];
  walletTx: ShopWalletTxView[];
  paymentCapabilities: PaymentCapabilities;
  referralBotLink: string;
  referralWebLink: string;
}

type ShopTab = 'store' | 'orders' | 'tasks' | 'balance' | 'profile';

declare global {
  interface Window {
    Telegram?: {
      WebApp?: {
        initData?: string;
        ready?: () => void;
        expand?: () => void;
        setHeaderColor?: (color: string) => void;
        setBackgroundColor?: (color: string) => void;
        openTelegramLink?: (url: string) => void;
        openLink?: (url: string) => void;
        openInvoice?: (url: string, cb?: (status: string) => void) => void;
        HapticFeedback?: {
          impactOccurred?: (style: 'light' | 'medium' | 'heavy') => void;
          notificationOccurred?: (type: 'error' | 'success' | 'warning') => void;
        };
      };
    };
  }
}

function haptic(type: 'tap' | 'ok' | 'err' = 'tap') {
  try {
    const hf = window.Telegram?.WebApp?.HapticFeedback;
    if (!hf) return;
    if (type === 'tap') hf.impactOccurred?.('light');
    else if (type === 'ok') hf.notificationOccurred?.('success');
    else hf.notificationOccurred?.('error');
  } catch {
    // ignore
  }
}

function openExternalUrl(url: string) {
  if (!url) return;
  try {
    const wa = window.Telegram?.WebApp;
    if (wa && url.startsWith('https://t.me/') && wa.openTelegramLink) {
      wa.openTelegramLink(url);
      return;
    }
    if (wa && wa.openLink) {
      wa.openLink(url);
      return;
    }
  } catch {
    // fallback
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}

function statusMeta(status: ShopOrderView['status'], isFa: boolean) {
  switch (status) {
    case 'delivered':
      return { label: isFa ? 'تحویل شد' : 'Delivered', cls: 'delivered' };
    case 'paid':
      return { label: isFa ? 'در حال فعال‌سازی' : 'Activating', cls: 'paid' };
    case 'pending_review':
      return { label: isFa ? 'در انتظار تایید رسید' : 'Pending Review', cls: 'pending_review' };
    case 'rejected':
      return { label: isFa ? 'رد / لغو شده' : 'Cancelled', cls: 'rejected' };
    case 'refunded':
      return { label: isFa ? 'بازگشت وجه' : 'Refunded', cls: 'refunded' };
    default:
      return { label: isFa ? 'در انتظار پرداخت' : 'Awaiting Payment', cls: 'awaiting_payment' };
  }
}

export function TgShopApp({ initialTab = 'store', initialProductSlug = null }: { initialTab?: ShopTab; initialProductSlug?: string | null }) {
  const [data, setData] = useState<BootstrapPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionToken, setSessionToken] = useState<string>('');
  const [tab, setTab] = useState<ShopTab>(initialTab);
  const [section, setSection] = useState<ShopSection>('services');
  const [brandFilter, setBrandFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [forceGatePreview, setForceGatePreview] = useState(false);

  // Product detail & checkout state
  const [activeProduct, setActiveProduct] = useState<ShopProductView | null>(null);
  const [selectedVariant, setSelectedVariant] = useState<ShopVariantView | null>(null);
  const [qty, setQty] = useState(1);
  const [customerInput, setCustomerInput] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discount: number; labelFa: string; labelEn: string } | null>(null);
  const [useBonus, setUseBonus] = useState(true);
  const [payMethod, setPayMethod] = useState<ShopPaymentMethod>('avexpay');
  const [submitting, setSubmitting] = useState(false);

  // Manual Card-to-Card Receipt Modal
  const [receiptOrder, setReceiptOrder] = useState<ShopOrderView | null>(null);
  const [receiptRef, setReceiptRef] = useState('');
  const [receiptLast4, setReceiptLast4] = useState('');

  // Wallet Top-Up Modal
  const [topupOpen, setTopupOpen] = useState(false);
  const [topupAmountIrt, setTopupAmountIrt] = useState(500_000);
  const [topupAmountUsd, setTopupAmountUsd] = useState(10);
  const [topupMethod, setTopupMethod] = useState<Exclude<ShopPaymentMethod, 'wallet'>>('avexpay');
  const [txFilter, setTxFilter] = useState<'all' | 'topup' | 'spend' | 'bonus'>('all');

  // Gate checking + toast
  const [checkingGate, setCheckingGate] = useState(false);
  const [claimingTaskId, setClaimingTaskId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3200);
  }, []);

  const authHeaders = useCallback(
    (): HeadersInit => ({
      'Content-Type': 'application/json',
      ...(sessionToken ? { 'x-shop-session': sessionToken } : {}),
    }),
    [sessionToken],
  );

  const pickDefaultMethod = useCallback((ed: ShopEdition, caps: PaymentCapabilities): ShopPaymentMethod => {
    if (ed === 'fa') {
      if (caps.card) return 'card';
      if (caps.avexpay) return 'avexpay';
      if (caps.oxapay) return 'oxapay';
      return 'wallet';
    }
    if (caps.avexpay) return 'avexpay';
    if (caps.oxapay) return 'oxapay';
    if (caps.stars) return 'stars';
    return 'wallet';
  }, []);

  const loadBootstrap = useCallback(async (opts: { edition?: ShopEdition; silent?: boolean } = {}) => {
    try {
      const wa = typeof window !== 'undefined' ? window.Telegram?.WebApp : undefined;
      wa?.ready?.();
      wa?.expand?.();
      wa?.setHeaderColor?.('#0B0C10');
      wa?.setBackgroundColor?.('#0B0C10');

      const params = new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '');
      const refCode = params.get('ref') || undefined;
      const reconcileOrder = params.get('order') || undefined;
      const tabParam = params.get('tab') as ShopTab | null;
      const prodParam = params.get('product') || initialProductSlug;

      const res = await fetch('/api/shop/bootstrap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          initData: wa?.initData || undefined,
          refCode,
          reconcileOrder,
          edition: opts.edition,
        }),
        cache: 'no-store',
      });
      const json = (await res.json()) as BootstrapPayload;
      setData(json);
      if (json.sessionToken) setSessionToken(json.sessionToken);
      setPayMethod(pickDefaultMethod(json.user.edition, json.paymentCapabilities));

      if (!opts.silent) {
        if (params.get('gate') === '1') setForceGatePreview(true);
        if (tabParam && ['store', 'orders', 'tasks', 'balance', 'profile'].includes(tabParam)) {
          setTab(tabParam);
        }
        if (prodParam) {
          const match = json.products.find((p) => p.slug === prodParam);
          if (match) {
            setActiveProduct(match);
            setSelectedVariant(match.variants[0] ?? null);
          }
        }
        if (params.get('checkout') === 'success') {
          showToast(json.user.edition === 'fa' ? '✅ پرداخت شما ثبت و بررسی شد!' : '✅ Payment verified!');
          setTab('orders');
        }
      }
    } catch {
      showToast('خطا در دریافت اطلاعات فروشگاه');
    } finally {
      setLoading(false);
    }
  }, [initialProductSlug, pickDefaultMethod, showToast]);

  useEffect(() => {
    let active = true;
    const run = async () => {
      if (!active) return;
      await loadBootstrap();
    };
    void run();
    return () => {
      active = false;
    };
  }, [loadBootstrap]);

  const edition: ShopEdition = data?.user.edition ?? 'fa';
  const isFa = edition === 'fa';
  const currency = isFa ? 'irt' : 'usd';

  const switchEdition = async (next: ShopEdition) => {
    haptic('tap');
    if (!data) return;
    setData({ ...data, user: { ...data.user, edition: next } });
    setPayMethod(pickDefaultMethod(next, data.paymentCapabilities));
    setAppliedCoupon(null);
    await fetch('/api/shop/edition', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ edition: next }),
    }).catch(() => undefined);
    void loadBootstrap({ edition: next, silent: true });
  };

  const handleCheckGate = async () => {
    haptic('tap');
    setCheckingGate(true);
    try {
      const wa = window.Telegram?.WebApp;
      const res = await fetch('/api/shop/gate', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ initData: wa?.initData || undefined }),
      });
      const json = (await res.json()) as { channelJoined?: boolean; groupJoined?: boolean; gatePassed?: boolean; error?: { message?: string } };
      if (!res.ok) {
        showToast(json.error?.message || (isFa ? 'ابتدا عضو کانال و گروه شوید' : 'Please join both channel and group first'));
        haptic('err');
        return;
      }
      if (json.gatePassed) {
        haptic('ok');
        setForceGatePreview(false);
        showToast(isFa ? '🎉 عضویت شما تایید شد! خوش آمدید' : '🎉 Membership verified! Welcome');
        await loadBootstrap({ silent: true });
      } else {
        haptic('err');
        showToast(
          isFa
            ? 'هنوز عضو کانال یا گروه نشده‌اید. لطفاً هر دو را عضو شوید و دوباره بزنید.'
            : 'Not joined yet — please join both channel & group then tap Check.',
        );
        if (data) {
          setData({
            ...data,
            user: {
              ...data.user,
              channelJoined: Boolean(json.channelJoined),
              groupJoined: Boolean(json.groupJoined),
            },
          });
        }
      }
    } finally {
      setCheckingGate(false);
    }
  };

  const openProduct = (p: ShopProductView) => {
    haptic('tap');
    setActiveProduct(p);
    setSelectedVariant(p.variants[0] ?? null);
    setQty(1);
    setCustomerInput(p.slug === 'vigas-api-credit' && data?.user.email ? data.user.email : '');
    setCouponInput('');
    setAppliedCoupon(null);
    setUseBonus(true);
  };

  const copyText = async (txt: string, msgFa: string, msgEn: string) => {
    haptic('tap');
    try {
      await navigator.clipboard.writeText(txt);
      showToast(isFa ? msgFa : msgEn);
    } catch {
      showToast(txt);
    }
  };

  // Price computation inside Product Detail Sheet
  const detailPricing = useMemo(() => {
    if (!selectedVariant || !data) return null;
    const unit = isFa ? selectedVariant.resolvedIrt : selectedVariant.priceUsdMicros;
    const subtotal = unit * qty;
    const discount = appliedCoupon ? Math.min(appliedCoupon.discount, subtotal) : 0;
    const afterCoupon = Math.max(0, subtotal - discount);
    const availBonus = isFa ? data.user.wallet.bonusIrt : data.user.wallet.bonusUsdMicros;
    const maxBonus = Math.floor((afterCoupon * data.settings.maxBonusPct) / 100);
    const bonusUsed = useBonus ? Math.min(availBonus, maxBonus) : 0;
    const afterBonus = Math.max(0, afterCoupon - bonusUsed);
    const availCash = isFa ? data.user.wallet.cashIrt : data.user.wallet.cashUsdMicros;
    const walletCashUsed = payMethod === 'wallet' ? Math.min(availCash, afterBonus) : 0;
    const payable = Math.max(0, afterBonus - walletCashUsed);
    const payableUsdMicros = isFa
      ? Math.round((payable / Math.max(1, data.settings.usdToIrtRate)) * 1_000_000)
      : payable;
    const payableStars = Math.max(1, Math.round((payableUsdMicros / 1_000_000) * data.settings.starsPerUsd));
    return { unit, subtotal, discount, bonusUsed, walletCashUsed, payable, payableStars, availCash, availBonus };
  }, [selectedVariant, data, isFa, qty, appliedCoupon, useBonus, payMethod]);

  const applyCoupon = async () => {
    if (!couponInput.trim() || !detailPricing) return;
    haptic('tap');
    const res = await fetch('/api/shop/coupons/validate', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ code: couponInput.trim(), currency, subtotal: detailPricing.subtotal }),
    });
    const json = (await res.json()) as { code?: string; discount?: number; labelFa?: string; labelEn?: string; error?: { message?: string } };
    if (!res.ok || !json.code) {
      haptic('err');
      showToast(json.error?.message || (isFa ? 'کد تخفیف معتبر نیست' : 'Invalid promo code'));
      return;
    }
    haptic('ok');
    setAppliedCoupon({
      code: json.code,
      discount: Number(json.discount ?? 0),
      labelFa: json.labelFa || json.code,
      labelEn: json.labelEn || json.code,
    });
    showToast(isFa ? `✅ کد ${json.code} اعمال شد` : `✅ Promo ${json.code} applied`);
  };

  const submitOrder = async () => {
    if (!activeProduct || !selectedVariant || !data) return;
    if (activeProduct.requiresInput && !customerInput.trim()) {
      haptic('err');
      showToast(isFa ? `لطفاً ${activeProduct.inputLabelFa || 'اطلاعات اکانت'} را وارد کنید` : `Please enter ${activeProduct.inputLabelEn}`);
      return;
    }
    haptic('tap');
    setSubmitting(true);
    try {
      const res = await fetch('/api/shop/orders', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          variantId: selectedVariant.id,
          qty,
          edition,
          paymentMethod: payMethod,
          customerInput: customerInput.trim(),
          couponCode: appliedCoupon?.code || undefined,
          useBonus,
          useWalletCash: payMethod === 'wallet',
          returnPath: '/tg-shop',
        }),
      });
      const json = (await res.json()) as {
        order?: ShopOrderView;
        mode?: string;
        checkoutUrl?: string;
        invoiceUrl?: string;
        error?: { message?: string };
      };
      if (!res.ok || !json.order) {
        haptic('err');
        showToast(json.error?.message || (isFa ? 'خطا در ثبت سفارش' : 'Could not place order'));
        return;
      }

      haptic('ok');
      setActiveProduct(null);
      await loadBootstrap({ silent: true });

      if (json.mode === 'instant') {
        setTab('orders');
        showToast(isFa ? '✅ سفارش شما با موفقیت ثبت و تحویل شد!' : '✅ Order completed!');
        return;
      }
      if (json.mode === 'redirect' && json.checkoutUrl) {
        setTab('orders');
        showToast(isFa ? 'در حال انتقال به درگاه پرداخت…' : 'Opening secure payment checkout…');
        openExternalUrl(json.checkoutUrl);
        return;
      }
      if (json.mode === 'stars_invoice' && json.invoiceUrl) {
        const wa = window.Telegram?.WebApp;
        if (wa?.openInvoice) {
          wa.openInvoice(json.invoiceUrl, (status) => {
            if (status === 'paid') {
              showToast(isFa ? '⭐ پرداخت استارز با موفقیت انجام شد!' : '⭐ Telegram Stars payment succeeded!');
              setTab('orders');
              void loadBootstrap({ silent: true });
            }
          });
        } else {
          openExternalUrl(json.invoiceUrl);
        }
        return;
      }
      // Card-to-card manual receipt modal
      setReceiptOrder(json.order);
      setReceiptRef('');
      setReceiptLast4('');
    } finally {
      setSubmitting(false);
    }
  };

  const submitReceipt = async () => {
    if (!receiptOrder || !receiptRef.trim()) {
      showToast(isFa ? 'کد پیگیری یا شناسه تراکنش را وارد کنید' : 'Enter your payment tracking code');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/shop/orders', {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({
          orderId: receiptOrder.id,
          paymentRef: receiptRef.trim(),
          cardLast4: receiptLast4.trim(),
        }),
      });
      const json = (await res.json()) as { order?: ShopOrderView; error?: { message?: string } };
      if (!res.ok) {
        showToast(json.error?.message || (isFa ? 'خطا در ثبت رسید' : 'Receipt submission failed'));
        return;
      }
      haptic('ok');
      setReceiptOrder(null);
      setTab('orders');
      showToast(isFa ? '✅ رسید شما ثبت شد و برای تایید ادمین ارسال گردید' : '✅ Receipt submitted for review');
      await loadBootstrap({ silent: true });
    } finally {
      setSubmitting(false);
    }
  };

  const submitTopup = async () => {
    setSubmitting(true);
    try {
      const res = await fetch('/api/shop/wallet/topup', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          edition,
          amountIrt: topupAmountIrt,
          amountUsd: topupAmountUsd,
          paymentMethod: topupMethod,
          returnPath: '/tg-shop',
        }),
      });
      const json = (await res.json()) as {
        order?: ShopOrderView;
        mode?: string;
        checkoutUrl?: string;
        invoiceUrl?: string;
        error?: { message?: string };
      };
      if (!res.ok || !json.order) {
        showToast(json.error?.message || (isFa ? 'خطا در ثبت شارژ کیف‌پول' : 'Top-up failed'));
        return;
      }
      setTopupOpen(false);
      await loadBootstrap({ silent: true });
      if (json.mode === 'instant') {
        showToast(isFa ? '✅ کیف‌پول شما شارژ شد!' : '✅ Wallet credited!');
        return;
      }
      if (json.mode === 'redirect' && json.checkoutUrl) {
        openExternalUrl(json.checkoutUrl);
        return;
      }
      if (json.mode === 'stars_invoice' && json.invoiceUrl) {
        if (window.Telegram?.WebApp?.openInvoice) {
          window.Telegram.WebApp.openInvoice(json.invoiceUrl, (st) => {
            if (st === 'paid') void loadBootstrap({ silent: true });
          });
        } else {
          openExternalUrl(json.invoiceUrl);
        }
        return;
      }
      setReceiptOrder(json.order);
      setReceiptRef('');
      setReceiptLast4('');
    } finally {
      setSubmitting(false);
    }
  };

  const handleClaimTask = async (task: ShopTaskView) => {
    haptic('tap');
    if (task.targetUrl) {
      openExternalUrl(task.targetUrl);
    }
    setClaimingTaskId(task.id);
    try {
      const res = await fetch('/api/shop/tasks/claim', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ taskId: task.id }),
      });
      const json = (await res.json()) as {
        awardedAmount?: number;
        currency?: 'irt' | 'usd';
        user?: ShopUserSummary;
        tasks?: ShopTaskView[];
        walletTx?: ShopWalletTxView[];
        error?: { message?: string };
      };
      if (!res.ok) {
        haptic('err');
        showToast(json.error?.message || (isFa ? 'امکان دریافت پاداش وجود ندارد' : 'Could not claim reward'));
        return;
      }
      haptic('ok');
      if (data && json.user) {
        setData({
          ...data,
          user: json.user,
          tasks: json.tasks ?? data.tasks,
          walletTx: json.walletTx ?? data.walletTx,
        });
      }
      const rewardLabel = formatShopMoney(json.awardedAmount ?? 0, json.currency ?? currency, edition);
      showToast(isFa ? `🎁 ${rewardLabel} به کیف‌پول پاداش شما اضافه شد!` : `🎁 +${rewardLabel} added to your store wallet!`);
    } finally {
      setClaimingTaskId(null);
    }
  };

  // Filtered products for Store Home
  const visibleProducts = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    return data.products.filter((p) => {
      if (section === 'verify' && p.section !== 'verify') return false;
      if (section === 'api' && p.section !== 'api') return false;
      if (brandFilter !== 'all' && p.brand.toLowerCase() !== brandFilter && p.categorySlug !== brandFilter) return false;
      if (!q) return true;
      return `${p.titleFa} ${p.titleEn} ${p.brand} ${p.subtitleFa} ${p.subtitleEn}`.toLowerCase().includes(q);
    });
  }, [data, section, brandFilter, search]);

  const todaysPicks = useMemo(() => (data?.products ?? []).filter((p) => p.todaysPick), [data]);

  const brandChips = useMemo(() => {
    const unique = new Map<string, string>();
    for (const p of data?.products ?? []) {
      const key = p.brand.toLowerCase();
      if (!unique.has(key)) unique.set(key, p.brand);
    }
    return Array.from(unique.entries());
  }, [data]);

  const filteredTx = useMemo(() => {
    const list = (data?.walletTx ?? []).filter((tx) => tx.currency === currency);
    if (txFilter === 'all') return list;
    if (txFilter === 'topup') return list.filter((tx) => tx.kind === 'topup');
    if (txFilter === 'spend') return list.filter((tx) => tx.amount < 0);
    return list.filter((tx) => tx.bucket === 'bonus' && tx.amount > 0);
  }, [data, currency, txFilter]);

  if (loading || !data) {
    return (
      <div className="vg-tg-root" dir="rtl">
        <div className="vg-tg-shell" style={{ display: 'grid', placeItems: 'center', minHeight: '100dvh' }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
            <LogoMark size={44} />
            <span style={{ color: '#989fab', fontSize: 13 }}>در حال بارگذاری ویگاس استور…</span>
          </div>
        </div>
      </div>
    );
  }

  const showGate = forceGatePreview || (data.gateRequired && !data.gatePassed);
  const walletTotalLabel = isFa
    ? formatIrt(data.user.wallet.totalIrt, 'fa')
    : formatUsdMicros(data.user.wallet.totalUsdMicros);

  // ── SCREEN 1: JOIN CHANNEL & GROUP GATE (ref_1_gate.png) ──────────────────
  if (showGate) {
    const { settings, user } = data;
    return (
      <div className="vg-tg-root" dir={isFa ? 'rtl' : 'ltr'} lang={edition}>
        {toast && <div className="vg-toast">{toast}</div>}
        <div className="vg-tg-shell" style={{ paddingBottom: 0 }}>
          <div className="vg-gate-wrap">
            <div className="vg-gate-brand">
              <div className="vg-sh-brand">
                <div className="vg-sh-brand-badge">
                  <LogoMark size={20} />
                </div>
                <div className="vg-sh-brand-txt">
                  <span className="vg-sh-brand-name">{isFa ? settings.shopNameFa : settings.shopNameEn}</span>
                  <span className="vg-sh-brand-sub">STORE</span>
                </div>
              </div>
              <button
                type="button"
                className="vg-sh-pill-btn"
                onClick={() => switchEdition(isFa ? 'en' : 'fa')}
              >
                <Icon name="globe" size={13} />
                <span>{isFa ? 'FA · تومان' : 'EN · USD'}</span>
              </button>
            </div>

            <div className="vg-gate-center">
              <div className="vg-gate-orb">
                <svg width="38" height="38" viewBox="0 0 24 24" fill="none" aria-hidden>
                  <path
                    d="M21 4.5 2.8 11.6c-1.2.5-1.2 1.2-.2 1.5l4.6 1.4 10.7-6.7c.5-.3 1-.1.6.2l-8.7 7.9-.3 4.7c.5 0 .7-.2 1-.5l2.4-2.3 4.9 3.6c.9.5 1.5.2 1.8-.8L22.5 5.9c.3-1.3-.5-1.9-1.5-1.4z"
                    stroke="#fff"
                    strokeWidth="1.7"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>

              <h1 className="vg-gate-title">
                {isFa ? 'برای ورود عضو شوید' : 'Join to continue'}
              </h1>
              <p className="vg-gate-sub">
                {isFa
                  ? 'فروشگاه برای اعضای کانال و گروه رسمی ویگاس باز است. در هر دو عضو شوید و دکمه بررسی را بزنید — کمتر از ۱۰ ثانیه.'
                  : 'The store is open to members of our official channel and community group. Join both, then tap Check — it takes 10 seconds.'}
              </p>

              <div className="vg-gate-card">
                <div className="vg-gate-row">
                  <div className="vg-gate-row-left">
                    <div className={`vg-gate-row-ico${user.channelJoined ? ' joined' : ''}`}>
                      <Icon name="send" size={18} />
                    </div>
                    <div>
                      <div className="vg-gate-row-name">{isFa ? 'کانال رسمی' : 'Channel'}</div>
                      <div className="vg-gate-row-handle">@{settings.channelUsername || 'VigasChannel'}</div>
                    </div>
                  </div>
                  {user.channelJoined ? (
                    <span className="vg-gate-joined">
                      <Icon name="check" size={15} />
                      {isFa ? 'عضو شدید' : 'Joined'}
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="vg-gold-pill"
                      onClick={() => openExternalUrl(settings.channelUrl || `https://t.me/${settings.channelUsername}`)}
                    >
                      {isFa ? 'عضویت در کانال' : 'Join channel'}
                    </button>
                  )}
                </div>

                <div className="vg-gate-row">
                  <div className="vg-gate-row-left">
                    <div className={`vg-gate-row-ico${user.groupJoined ? ' joined' : ''}`}>
                      <Icon name="users" size={18} />
                    </div>
                    <div>
                      <div className="vg-gate-row-name">{isFa ? 'گروه کامیونیتی' : 'Group'}</div>
                      <div className="vg-gate-row-handle">@{settings.groupUsername || 'VigasGroup'}</div>
                    </div>
                  </div>
                  {user.groupJoined ? (
                    <span className="vg-gate-joined">
                      <Icon name="check" size={15} />
                      {isFa ? 'عضو شدید' : 'Joined'}
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="vg-gold-pill"
                      onClick={() => openExternalUrl(settings.groupUrl || `https://t.me/${settings.groupUsername}`)}
                    >
                      {isFa ? 'عضویت در گروه' : 'Join group'}
                    </button>
                  )}
                </div>
              </div>

              <button
                type="button"
                className="vg-gold-cta"
                disabled={checkingGate}
                onClick={handleCheckGate}
              >
                {checkingGate
                  ? isFa
                    ? 'در حال بررسی عضویت…'
                    : 'Checking membership…'
                  : isFa
                    ? 'عضو شدم — بررسی کن'
                    : "I've joined — check"}
              </button>
            </div>

            <div style={{ textAlign: 'center', fontSize: 12.5, color: '#60a5fa', direction: 'ltr' }}>
              @{settings.botUsername}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="vg-tg-root" dir={isFa ? 'rtl' : 'ltr'} lang={edition}>
      {toast && <div className="vg-toast">{toast}</div>}

      <div className="vg-tg-shell">
        {/* ── Sticky Header (ref_2_store.png) ──────────────────────────────── */}
        <header className="vg-sh-header">
          <div className="vg-sh-brand">
            <div className="vg-sh-brand-badge">
              <LogoMark size={20} />
            </div>
            <div className="vg-sh-brand-txt">
              <span className="vg-sh-brand-name">{isFa ? data.settings.shopNameFa : data.settings.shopNameEn}</span>
              <span className="vg-sh-brand-sub">STORE</span>
            </div>
          </div>

          <div className="vg-sh-hactions">
            <button
              type="button"
              className="vg-sh-pill-btn"
              onClick={() => switchEdition(isFa ? 'en' : 'fa')}
              title={isFa ? 'Switch to English (USD)' : 'تغییر به فارسی (تومان)'}
            >
              <Icon name="globe" size={13} />
              <span>{isFa ? 'FA' : 'EN'}</span>
            </button>

            <button
              type="button"
              className="vg-sh-pill-btn wallet"
              onClick={() => {
                haptic('tap');
                setTab('balance');
              }}
            >
              <Icon name="wallet" size={13} />
              <span>{isFa ? `${data.user.wallet.totalIrt.toLocaleString('fa-IR')} ت` : formatUsdMicros(data.user.wallet.totalUsdMicros)}</span>
            </button>
          </div>
        </header>

        {/* ═══════════════════════════════════════════════════════════════════
            TAB 1: STORE HOME (ref_2_store & ref_3_grid)
            ═══════════════════════════════════════════════════════════════════ */}
        {tab === 'store' && (
          <main className="vg-sh-body">
            {/* Top Segmented Switcher */}
            <div className="vg-sh-segment" role="tablist">
              {(
                [
                  { id: 'services', fa: 'اشتراک‌ها', en: 'Services' },
                  { id: 'verify', fa: 'وریفای و شماره', en: 'Verify' },
                  { id: 'api', fa: 'اعتبار API', en: 'Vigas API' },
                ] as const
              ).map((seg) => (
                <button
                  key={seg.id}
                  type="button"
                  role="tab"
                  aria-selected={section === seg.id}
                  className={section === seg.id ? 'on' : ''}
                  onClick={() => {
                    haptic('tap');
                    setSection(seg.id);
                    setBrandFilter('all');
                  }}
                >
                  {isFa ? seg.fa : seg.en}
                </button>
              ))}
            </div>

            {/* Greeting */}
            <div className="vg-sh-greeting">
              <span>
                {greetingByHour(edition)}، {data.user.firstName} 👋
              </span>
              <span style={{ fontSize: 11.5, color: 'var(--sh-gold)', fontWeight: 700 }}>
                {isFa ? 'نسخه تومان 🇮🇷' : 'USD Edition 🌍'}
              </span>
            </div>

            {/* Search */}
            <label className="vg-sh-search">
              <Icon name="search" size={16} />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={isFa ? 'جستجوی سرویس، ChatGPT، Claude، تلگرام…' : 'Search services, ChatGPT, Claude, Telegram…'}
              />
            </label>

            {/* Brand Chips */}
            <div className="vg-sh-chips">
              <button
                type="button"
                className={`vg-sh-chip${brandFilter === 'all' ? ' on' : ''}`}
                onClick={() => setBrandFilter('all')}
              >
                {isFa ? 'همه' : 'All'}
              </button>
              {brandChips.map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className={`vg-sh-chip${brandFilter === key ? ' on' : ''}`}
                  onClick={() => setBrandFilter(key)}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Promo Banner (PremStore inspired) */}
            {data.settings.promoCode && (
              <div className="vg-sh-promo">
                <span>{isFa ? data.settings.promoBannerFa : data.settings.promoBannerEn}</span>
                <button
                  type="button"
                  className="vg-sh-promo-code"
                  onClick={() => copyText(data.settings.promoCode, 'کد تخفیف کپی شد!', 'Promo code copied!')}
                >
                  {data.settings.promoCode}
                </button>
              </div>
            )}

            {/* Today's Pick Carousel (ref_2_store.png) */}
            {section === 'services' && !search && brandFilter === 'all' && todaysPicks.length > 0 && (
              <div className="vg-sh-carousel">
                {todaysPicks.map((p) => {
                  const firstVar = p.variants[0];
                  const priceStr = firstVar
                    ? isFa
                      ? formatIrt(firstVar.resolvedIrt, 'fa')
                      : formatUsdMicros(firstVar.priceUsdMicros)
                    : '';
                  return (
                    <div key={p.slug} className="vg-sh-pick-card" onClick={() => openProduct(p)}>
                      <ShopProductCover product={p} variant="hero" edition={edition} />
                      <div className="vg-sh-pick-foot">
                        <div style={{ minWidth: 0 }}>
                          <div className="vg-sh-pick-eyebrow">🔥 {isFa ? 'پیشنهاد امروز ویگاس' : "TODAY'S PICK"}</div>
                          <div className="vg-sh-pick-title">{isFa ? p.titleFa : p.titleEn}</div>
                        </div>
                        <button type="button" className="vg-gold-pill" style={{ flexShrink: 0 }}>
                          {isFa ? `خرید · ${priceStr}` : `Buy · ${priceStr}`}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Trust Strip */}
            <div className="vg-sh-trust">
              <div className="vg-sh-trust-item">
                <Icon name="bolt" size={16} style={{ color: 'var(--sh-gold)' }} />
                <span>{isFa ? 'تحویل سریع و آنی' : 'Fast delivery'}</span>
              </div>
              <div className="vg-sh-trust-item">
                <Icon name="shield" size={16} style={{ color: 'var(--sh-green)' }} />
                <span>{isFa ? 'گارانتی و پرداخت امن' : 'Secure checkout'}</span>
              </div>
              <div className="vg-sh-trust-item">
                <Icon name="chat" size={16} style={{ color: 'var(--sh-blue)' }} />
                <span>{isFa ? 'پشتیبانی تلگرام' : 'Support in chat'}</span>
              </div>
            </div>

            {/* Product Grid (ref_3_grid.png) */}
            <div className="vg-sh-sec-head">
              <h2>
                {section === 'verify'
                  ? isFa
                    ? 'شماره مجازی و وریفای'
                    : 'SMS & Verification'
                  : section === 'api'
                    ? isFa
                      ? 'بسته‌های اعتبار API ویگاس'
                      : 'Vigas Unified API Credits'
                    : isFa
                      ? 'محصولات و اشتراک‌ها'
                      : 'Catalog & Subscriptions'}
              </h2>
              <span>
                {visibleProducts.length} {isFa ? 'محصول' : 'items'}
              </span>
            </div>

            <div className="vg-sh-grid">
              {visibleProducts.map((p) => (
                <button key={p.slug} type="button" className="vg-sh-card" onClick={() => openProduct(p)}>
                  <ShopProductCover product={p} variant="grid" edition={edition} />
                  <div className="vg-sh-card-body">
                    <div className="vg-sh-card-title">{isFa ? p.titleFa : p.titleEn}</div>
                    <div className="vg-sh-card-foot">
                      <span className="vg-sh-card-price">{formatProductPriceRange(p, edition)}</span>
                      <span className="vg-sh-card-stock">
                        {p.totalStock > 99 ? (isFa ? 'موجود' : 'In stock') : isFa ? `${p.totalStock} عدد` : `${p.totalStock} in stock`}
                      </span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </main>
        )}

        {/* ═══════════════════════════════════════════════════════════════════
            TAB 2: ORDERS
            ═══════════════════════════════════════════════════════════════════ */}
        {tab === 'orders' && (
          <main className="vg-sh-body">
            <div className="vg-sh-sec-head">
              <h2>{isFa ? 'سفارش‌های من' : 'My Orders'}</h2>
              <span>{data.orders.length}</span>
            </div>

            {data.orders.length === 0 ? (
              <div className="vg-sh-panel" style={{ textAlign: 'center', padding: '36px 18px' }}>
                <div style={{ fontSize: 32 }}>🛍️</div>
                <div style={{ fontWeight: 800, fontSize: 15 }}>
                  {isFa ? 'هنوز سفارشی ثبت نکرده‌اید' : 'No orders yet'}
                </div>
                <p style={{ margin: 0, fontSize: 13, color: 'var(--sh-muted)' }}>
                  {isFa
                    ? 'اولین اشتراک هوش مصنوعی یا اعتبار API ویگاس خود را با ۱۰٪ تخفیف کد VIGAS10 تهیه کنید.'
                    : 'Grab your first AI subscription or Vigas API pack with 10% OFF code VIGAS10.'}
                </p>
                <button type="button" className="vg-gold-cta" onClick={() => setTab('store')}>
                  {isFa ? 'مشاهده فروشگاه' : 'Browse Store'}
                </button>
              </div>
            ) : (
              data.orders.map((ord) => {
                const st = statusMeta(ord.status, isFa);
                return (
                  <div key={ord.id} className="vg-sh-panel">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--sh-muted)' }}>{ord.id}</span>
                      <span className={`vg-status-pill ${st.cls}`}>{st.label}</span>
                    </div>
                    <div style={{ fontWeight: 800, fontSize: 14.5 }}>
                      {isFa ? ord.titleFa : ord.titleEn} {ord.qty > 1 ? `×${ord.qty}` : ''}
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, color: 'var(--sh-muted)' }}>
                      <span>
                        {isFa ? 'مبلغ:' : 'Amount:'}{' '}
                        <strong style={{ color: 'var(--sh-ink)' }}>
                          {formatShopMoney(ord.subtotal, ord.currency, edition)}
                        </strong>
                      </span>
                      <span>{ord.paymentMethod.toUpperCase()}</span>
                    </div>

                    {ord.deliveryPayload && (
                      <div
                        style={{
                          background: 'rgba(34, 197, 94, 0.1)',
                          border: '1px solid rgba(34, 197, 94, 0.3)',
                          borderRadius: 14,
                          padding: 12,
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 8,
                        }}
                      >
                        <div style={{ fontSize: 11.5, fontWeight: 800, color: '#4ade80' }}>
                          {isFa ? '🔐 اطلاعات تحویل سفارش:' : '🔐 Delivered Item:'}
                        </div>
                        <pre
                          style={{
                            margin: 0,
                            whiteSpace: 'pre-wrap',
                            wordBreak: 'break-word',
                            fontFamily: 'var(--font-mono)',
                            fontSize: 12.5,
                            color: '#fff',
                          }}
                        >
                          {ord.deliveryPayload}
                        </pre>
                        <button
                          type="button"
                          className="vg-sh-pill-btn"
                          style={{ alignSelf: 'flex-start' }}
                          onClick={() => copyText(ord.deliveryPayload || '', 'اطلاعات تحویل کپی شد', 'Copied delivery details')}
                        >
                          <Icon name="copy" size={13} />
                          <span>{isFa ? 'کپی اطلاعات' : 'Copy'}</span>
                        </button>
                      </div>
                    )}

                    {ord.status === 'awaiting_payment' && ord.paymentMethod === 'card' && (
                      <button
                        type="button"
                        className="vg-gold-pill"
                        onClick={() => {
                          setReceiptOrder(ord);
                          setReceiptRef(ord.paymentRef ?? '');
                          setReceiptLast4(ord.cardLast4 ?? '');
                        }}
                      >
                        {isFa ? '🧾 ثبت رسید کارت‌به‌کارت' : 'Submit Bank Receipt'}
                      </button>
                    )}

                    {ord.status === 'awaiting_payment' && ord.checkoutUrl && (
                      <button type="button" className="vg-gold-pill" onClick={() => openExternalUrl(ord.checkoutUrl!)}>
                        {isFa ? '💳 ادامه پرداخت در درگاه' : '💳 Continue to Payment'}
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </main>
        )}

        {/* ═══════════════════════════════════════════════════════════════════
            TAB 3: TASKS & EARN (Toman for FA / USD for EN)
            ═══════════════════════════════════════════════════════════════════ */}
        {tab === 'tasks' && (
          <main className="vg-sh-body">
            {/* Hero Bonus Banner */}
            <div
              className="vg-sh-panel"
              style={{
                background:
                  'radial-gradient(240px 180px at 85% 15%, rgba(255,106,26,0.28), transparent 72%), linear-gradient(155deg, #1b1613, #12141b)',
                borderColor: 'rgba(255,106,26,0.32)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--sh-gold)' }}>
                  {isFa ? '🎁 اعتبار پاداش قابل خرید شما' : '🎁 Earned Bonus Store Credit'}
                </span>
                <span className="vg-sh-pill-btn">
                  🔥 {data.user.streakDays} {isFa ? 'روز استریک' : 'day streak'}
                </span>
              </div>
              <div style={{ fontSize: 28, fontWeight: 800 }}>
                {isFa ? formatIrt(data.user.wallet.bonusIrt, 'fa') : formatUsdMicros(data.user.wallet.bonusUsdMicros)}
              </div>
              <p style={{ margin: 0, fontSize: 12, color: 'var(--sh-muted)', lineHeight: 1.55 }}>
                {isFa
                  ? `با انجام تسک‌ها و دعوت دوستان، موجودی تومانی هدیه بگیرید و تا ${data.settings.maxBonusPct}٪ مبلغ هر سفارش را رایگان پرداخت کنید!`
                  : `Complete tasks & invite friends to earn USD store credit and cover up to ${data.settings.maxBonusPct}% of every order!`}
              </p>
            </div>

            {/* Referral Invite Card */}
            <div className="vg-sh-panel">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontWeight: 800, fontSize: 15 }}>
                    {isFa ? '🤝 دعوت دوستان + پورسانت خرید' : '🤝 Invite Friends & Earn'}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--sh-muted)', marginTop: 2 }}>
                    {isFa
                      ? `${data.settings.referralPct}٪ از اولین خرید هر دوست به کیف‌پول شما واریز می‌شود`
                      : `Earn ${data.settings.referralPct}% of every invited friend's first purchase`}
                  </div>
                </div>
                <span className="vg-sh-pill-btn wallet">
                  {data.user.referralCount} {isFa ? 'دعوت' : 'refs'}
                </span>
              </div>
              <div
                style={{
                  background: 'rgba(0,0,0,0.3)',
                  border: '1px solid var(--sh-border)',
                  borderRadius: 12,
                  padding: '9px 11px',
                  fontFamily: 'var(--font-mono)',
                  fontSize: 11.5,
                  direction: 'ltr',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {data.referralBotLink}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <button
                  type="button"
                  className="vg-gold-pill"
                  onClick={() => copyText(data.referralBotLink, 'لینک دعوت تلگرام کپی شد!', 'Invite link copied!')}
                >
                  <Icon name="copy" size={14} />
                  <span>{isFa ? 'کپی لینک دعوت' : 'Copy Invite Link'}</span>
                </button>
                <button
                  type="button"
                  className="vg-sh-pill-btn"
                  style={{ justifyContent: 'center' }}
                  onClick={() => {
                    const shareText = isFa
                      ? `از ویگاس استور با ۱۰٪ تخفیف اشتراک ChatGPT، Claude و اعتبار API بگیر:`
                      : `Get AI subscriptions & Vigas API credits with 10% OFF at Vigas Store:`;
                    openExternalUrl(
                      `https://t.me/share/url?url=${encodeURIComponent(data.referralBotLink)}&text=${encodeURIComponent(shareText)}`,
                    );
                  }}
                >
                  <Icon name="share" size={14} />
                  <span>{isFa ? 'ارسال در تلگرام' : 'Share on TG'}</span>
                </button>
              </div>
            </div>

            {/* Tasks List */}
            <div className="vg-sh-sec-head">
              <h2>{isFa ? 'تسک‌های فعال' : 'Available Tasks'}</h2>
              <span>{data.tasks.filter((t) => !t.claimed).length} {isFa ? 'باقی‌مانده' : 'left'}</span>
            </div>

            {data.tasks.map((t) => {
              const rewardText = isFa ? formatIrt(t.rewardIrt, 'fa') : formatUsdMicros(t.rewardUsdMicros);
              return (
                <div key={t.id} className="vg-sh-panel" style={{ gap: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                      <div className={`vg-gate-row-ico${t.claimed ? ' joined' : ''}`}>
                        <Icon name={(t.icon as IconName) || 'spark'} size={18} />
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 800, fontSize: 13.5 }}>{isFa ? t.titleFa : t.titleEn}</div>
                        <div style={{ fontSize: 11.5, color: 'var(--sh-muted)', marginTop: 2 }}>
                          {isFa ? t.descriptionFa : t.descriptionEn}
                        </div>
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 2 }}>
                    <span style={{ fontSize: 13, fontWeight: 800, color: '#4ade80' }}>+ {rewardText}</span>
                    {t.claimed ? (
                      <span className="vg-gate-joined">
                        <Icon name="check" size={14} />
                        {isFa ? 'دریافت شد' : 'Claimed'}
                      </span>
                    ) : (
                      <button
                        type="button"
                        className="vg-gold-pill"
                        disabled={claimingTaskId === t.id || !t.canClaim}
                        onClick={() => handleClaimTask(t)}
                      >
                        {claimingTaskId === t.id
                          ? '…'
                          : !t.canClaim
                            ? isFa
                              ? 'نیازمند اولین خرید'
                              : 'Requires 1st Order'
                            : isFa
                              ? 'انجام و دریافت'
                              : 'Go & Claim'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </main>
        )}

        {/* ═══════════════════════════════════════════════════════════════════
            TAB 4: BALANCE / WALLET (ref_6_balance.png)
            ═══════════════════════════════════════════════════════════════════ */}
        {tab === 'balance' && (
          <main className="vg-sh-body">
            <div className="vg-bal-hero">
              <div style={{ fontSize: 13, color: '#bbf7d0', fontWeight: 700 }}>
                {isFa ? 'موجودی کیف‌پول فروشگاه' : 'Store balance'}
              </div>
              <div className="vg-bal-amount">{walletTotalLabel}</div>
              <button
                type="button"
                className="vg-bal-topup-btn"
                onClick={() => {
                  haptic('tap');
                  setTopupMethod(isFa && data.paymentCapabilities.card ? 'card' : data.paymentCapabilities.avexpay ? 'avexpay' : 'oxapay');
                  setTopupOpen(true);
                }}
              >
                <Icon name="bolt" size={16} />
                <span>{isFa ? 'شارژ کیف‌پول' : 'Top up balance'}</span>
              </button>

              <div style={{ fontSize: 11.5, color: '#9ca3af' }}>
                {isFa ? 'AvexPay · OxaPay (USDT/TON) · کارت‌به‌کارت · Stars' : 'AvexPay · OxaPay (USDT/TON) · Telegram Stars'}
              </div>

              <div className="vg-bal-splits">
                <div className="vg-bal-split-card">
                  <div style={{ fontSize: 11, color: 'var(--sh-muted)' }}>{isFa ? 'موجودی نقدی (۱۰۰٪)' : 'Cash balance'}</div>
                  <div style={{ fontSize: 14, fontWeight: 800, marginTop: 2 }}>
                    {isFa ? formatIrt(data.user.wallet.cashIrt, 'fa') : formatUsdMicros(data.user.wallet.cashUsdMicros)}
                  </div>
                </div>
                <div className="vg-bal-split-card">
                  <div style={{ fontSize: 11, color: 'var(--sh-muted)' }}>
                    {isFa ? `پاداش تسک‌ها (تا ${data.settings.maxBonusPct}٪)` : `Task bonus (up to ${data.settings.maxBonusPct}%)`}
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--sh-gold)', marginTop: 2 }}>
                    {isFa ? formatIrt(data.user.wallet.bonusIrt, 'fa') : formatUsdMicros(data.user.wallet.bonusUsdMicros)}
                  </div>
                </div>
              </div>
            </div>

            {/* Payments History (ref_6_balance.png) */}
            <div className="vg-sh-sec-head">
              <h2>{isFa ? 'تراکنش‌ها' : 'PAYMENTS'}</h2>
            </div>

            <div className="vg-sh-chips">
              {(
                [
                  { id: 'all', fa: 'همه', en: 'All' },
                  { id: 'topup', fa: 'شارژها', en: 'Top-ups' },
                  { id: 'spend', fa: 'خریدها', en: 'Spending' },
                  { id: 'bonus', fa: 'پاداش تسک', en: 'Task Rewards' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={`vg-sh-chip${txFilter === f.id ? ' on' : ''}`}
                  onClick={() => setTxFilter(f.id)}
                >
                  {isFa ? f.fa : f.en}
                </button>
              ))}
            </div>

            <div className="vg-sh-panel" style={{ padding: 0, overflow: 'hidden' }}>
              {filteredTx.length === 0 ? (
                <div style={{ padding: 26, textAlign: 'center', fontSize: 13, color: 'var(--sh-muted)' }}>
                  {isFa ? 'هنوز تراکنشی در این ارز ثبت نشده است.' : 'No transactions in this currency yet.'}
                </div>
              ) : (
                filteredTx.map((tx) => {
                  const pos = tx.amount > 0;
                  return (
                    <div key={tx.id} className="vg-gate-row">
                      <div className="vg-gate-row-left">
                        <div className={`vg-gate-row-ico${pos ? ' joined' : ''}`}>
                          <Icon name={pos ? 'check' : 'arrow'} size={16} />
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: 13.5, fontWeight: 700 }}>{isFa ? tx.titleFa : tx.titleEn}</div>
                          <div style={{ fontSize: 11, color: 'var(--sh-muted)' }}>
                            {new Date(tx.createdAt).toLocaleString(isFa ? 'fa-IR' : 'en-US', {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </div>
                        </div>
                      </div>
                      <div style={{ textAlign: 'end', flexShrink: 0 }}>
                        <div style={{ fontWeight: 800, fontSize: 13.5, color: pos ? '#4ade80' : '#f8fafc' }} dir="ltr">
                          {pos ? '+' : '−'}
                          {formatShopMoney(Math.abs(tx.amount), tx.currency, edition)}
                        </div>
                        <div style={{ fontSize: 10.5, color: pos ? '#4ade80' : 'var(--sh-muted)' }}>
                          {tx.bucket === 'bonus' ? (isFa ? 'پاداش' : 'Bonus') : isFa ? 'نقدی' : 'Credited'}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </main>
        )}

        {/* ═══════════════════════════════════════════════════════════════════
            TAB 5: PROFILE
            ═══════════════════════════════════════════════════════════════════ */}
        {tab === 'profile' && (
          <main className="vg-sh-body">
            <div className="vg-sh-panel" style={{ alignItems: 'center', textAlign: 'center', padding: 22 }}>
              <div
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: 999,
                  background: 'linear-gradient(135deg, #ff6a1a, #e6c687)',
                  display: 'grid',
                  placeItems: 'center',
                  fontSize: 26,
                  fontWeight: 800,
                  color: '#111',
                }}
              >
                {data.user.firstName.slice(0, 1).toUpperCase()}
              </div>
              <div style={{ fontSize: 18, fontWeight: 800 }}>{data.user.firstName}</div>
              <div style={{ fontSize: 12.5, color: 'var(--sh-muted)', direction: 'ltr' }}>
                {data.user.tgUsername ? `@${data.user.tgUsername}` : data.user.email || data.user.refCode}
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center', marginTop: 4 }}>
                <span className="vg-sh-pill-btn">{data.user.ordersCount} {isFa ? 'سفارش' : 'Orders'}</span>
                <span className="vg-sh-pill-btn">{data.user.referralCount} {isFa ? 'دعوت' : 'Referrals'}</span>
                <span className="vg-sh-pill-btn">🔥 {data.user.streakDays} {isFa ? 'استریک' : 'Streak'}</span>
              </div>
            </div>

            <div className="vg-sh-panel">
              <div style={{ fontSize: 13, fontWeight: 800 }}>{isFa ? 'انتخاب نسخه زبان و ارز' : 'Store Edition & Currency'}</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <button
                  type="button"
                  className={`vg-pay-opt${isFa ? ' on' : ''}`}
                  onClick={() => switchEdition('fa')}
                >
                  <strong style={{ fontSize: 13.5 }}>🇮🇷 نسخه فارسی</strong>
                  <span style={{ fontSize: 11.5, color: 'var(--sh-muted)' }}>قیمت تومانی · کارت‌به‌کارت</span>
                </button>
                <button
                  type="button"
                  className={`vg-pay-opt${!isFa ? ' on' : ''}`}
                  onClick={() => switchEdition('en')}
                >
                  <strong style={{ fontSize: 13.5 }}>🌍 English USD</strong>
                  <span style={{ fontSize: 11.5, color: 'var(--sh-muted)' }}>USD · AvexPay · Stars</span>
                </button>
              </div>
            </div>

            <div className="vg-sh-panel" style={{ padding: 0, overflow: 'hidden' }}>
              <button
                type="button"
                className="vg-gate-row"
                style={{ width: '100%', background: 'transparent', border: 0, color: 'inherit', cursor: 'pointer' }}
                onClick={() => openExternalUrl(`https://t.me/${data.settings.supportUsername}`)}
              >
                <span style={{ fontWeight: 700, fontSize: 14 }}>💬 {isFa ? 'پشتیبانی ۲۴ ساعته تلگرام' : '24/7 Telegram Support'}</span>
                <span style={{ fontSize: 12, color: 'var(--sh-muted)' }} dir="ltr">@{data.settings.supportUsername}</span>
              </button>
              <button
                type="button"
                className="vg-gate-row"
                style={{ width: '100%', background: 'transparent', border: 0, color: 'inherit', cursor: 'pointer' }}
                onClick={() => openExternalUrl('https://vigas.app/chat')}
              >
                <span style={{ fontWeight: 700, fontSize: 14 }}>🤖 {isFa ? 'چت رایگان با ۷۵+ مدل در ویگاس' : 'Open Vigas AI Chat'}</span>
                <span style={{ fontSize: 12, color: 'var(--sh-muted)' }}>vigas.app/chat</span>
              </button>
              <button
                type="button"
                className="vg-gate-row"
                style={{ width: '100%', background: 'transparent', border: 0, color: 'inherit', cursor: 'pointer' }}
                onClick={() => openExternalUrl('https://vigas.app/shop')}
              >
                <span style={{ fontWeight: 700, fontSize: 14 }}>🌐 {isFa ? 'نسخه وب فروشگاه (shop.vigas.app)' : 'Web Storefront'}</span>
                <span style={{ fontSize: 12, color: 'var(--sh-muted)' }}>shop.vigas.app</span>
              </button>
              <button
                type="button"
                className="vg-gate-row"
                style={{ width: '100%', background: 'transparent', border: 0, color: 'inherit', cursor: 'pointer' }}
                onClick={() => setForceGatePreview(true)}
              >
                <span style={{ fontWeight: 700, fontSize: 14 }}>📢 {isFa ? 'بررسی وضعیت عضویت کانال و گروه' : 'Check Channel & Group Membership'}</span>
                <span style={{ fontSize: 12, color: '#4ade80' }}>
                  {data.user.channelJoined && data.user.groupJoined ? '✓' : '…'}
                </span>
              </button>
            </div>
          </main>
        )}

        {/* ── Floating 5-Tab Bottom Dock ──────────────────────────────────── */}
        <nav className="vg-sh-dock-wrap" aria-label="Shop Navigation">
          <div className="vg-sh-dock">
            {(
              [
                { id: 'store', fa: 'فروشگاه', en: 'Store', icon: 'grid' },
                { id: 'orders', fa: 'سفارش‌ها', en: 'Orders', icon: 'briefcase' },
                { id: 'tasks', fa: 'تسک‌ها', en: 'Tasks', icon: 'spark' },
                { id: 'balance', fa: 'کیف‌پول', en: 'Balance', icon: 'wallet' },
                { id: 'profile', fa: 'پروفایل', en: 'Profile', icon: 'users' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                className={tab === item.id ? 'on' : ''}
                onClick={() => {
                  haptic('tap');
                  setTab(item.id);
                }}
              >
                <Icon name={item.icon} size={18} />
                <span>{isFa ? item.fa : item.en}</span>
              </button>
            ))}
          </div>
        </nav>
      </div>

      {/* ═══════════════════════════════════════════════════════════════════════
          PRODUCT DETAIL OVERLAY (ref_4_variants.png & ref_5_detail.png)
          ═══════════════════════════════════════════════════════════════════════ */}
      {activeProduct && selectedVariant && detailPricing && (
        <div
          className="vg-detail-overlay"
          style={{
            background: `radial-gradient(360px 260px at 50% 8%, ${activeProduct.brandColor}44, transparent 74%), #0b0c10`,
          }}
        >
          <div className="vg-detail-inner">
            <div className="vg-detail-topbar">
              <button type="button" className="vg-sh-pill-btn" onClick={() => setActiveProduct(null)}>
                <Icon name="x" size={15} />
                <span>{isFa ? 'بستن' : 'Back'}</span>
              </button>
              <button
                type="button"
                className="vg-sh-pill-btn"
                onClick={() =>
                  copyText(
                    `${window.location.origin}/shop/p/${activeProduct.slug}`,
                    'لینک محصول کپی شد!',
                    'Product link copied!',
                  )
                }
              >
                <Icon name="copy" size={14} />
                <span>{isFa ? 'کپی لینک' : 'Link'}</span>
              </button>
            </div>

            <ShopProductCover product={activeProduct} variant="detail" edition={edition} />

            <div style={{ textAlign: 'center' }}>
              <h2 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>
                {isFa ? activeProduct.titleFa : activeProduct.titleEn}
              </h2>
              <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--sh-muted)', lineHeight: 1.55 }}>
                {isFa ? activeProduct.subtitleFa : activeProduct.subtitleEn}
              </p>
            </div>

            {/* Variants Picker (ref_4_variants.png) */}
            {activeProduct.variants.length > 1 && (
              <div className="vg-detail-variants">
                {activeProduct.variants.map((v) => {
                  const on = v.id === selectedVariant.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      className={`vg-variant-card${on ? ' on' : ''}`}
                      onClick={() => {
                        haptic('tap');
                        setSelectedVariant(v);
                        setQty(1);
                        setAppliedCoupon(null);
                      }}
                    >
                      {on && (
                        <span className="vg-variant-check">
                          <Icon name="check" size={12} />
                        </span>
                      )}
                      <span style={{ fontSize: 12.5, fontWeight: 800 }}>{isFa ? v.titleFa : v.titleEn}</span>
                      <strong style={{ fontSize: 15, color: on ? '#fff' : 'var(--sh-gold)' }}>
                        {isFa ? formatIrt(v.resolvedIrt, 'fa') : formatUsdMicros(v.priceUsdMicros)}
                      </strong>
                      <span style={{ fontSize: 11, color: 'var(--sh-muted)' }}>{isFa ? v.subtitleFa : v.subtitleEn}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Quantity Stepper */}
            <div className="vg-qty-box">
              <div>
                <div style={{ fontWeight: 800, fontSize: 14 }}>{isFa ? 'تعداد' : 'Quantity'}</div>
                <div style={{ fontSize: 11.5, color: 'var(--sh-muted)' }}>
                  {isFa
                    ? `${selectedVariant.availableStock} عدد موجود · حداکثر ${selectedVariant.maxQty}`
                    : `${selectedVariant.availableStock} in stock · up to ${selectedVariant.maxQty}`}
                </div>
              </div>
              <div className="vg-qty-stepper">
                <button type="button" onClick={() => setQty((n) => Math.max(1, n - 1))}>
                  −
                </button>
                <strong style={{ minWidth: 20, textAlign: 'center' }}>{qty}</strong>
                <button
                  type="button"
                  onClick={() => setQty((n) => Math.min(selectedVariant.maxQty, selectedVariant.availableStock, n + 1))}
                >
                  +
                </button>
              </div>
            </div>

            {/* Customer Input (Email / Telegram @username) */}
            {activeProduct.requiresInput && (
              <div className="vg-sh-panel">
                <label style={{ fontSize: 12.5, fontWeight: 800 }}>
                  {isFa ? activeProduct.inputLabelFa : activeProduct.inputLabelEn}
                </label>
                <input
                  className="vg-sh-input"
                  dir="ltr"
                  value={customerInput}
                  onChange={(e) => setCustomerInput(e.target.value)}
                  placeholder={activeProduct.inputPlaceholder}
                />
              </div>
            )}

            {/* WHAT YOU GET (ref_5_detail.png) */}
            <div>
              <div style={{ fontSize: 11.5, fontWeight: 800, letterSpacing: '0.08em', color: 'var(--sh-muted)', marginBottom: 8 }}>
                {isFa ? 'چه چیزی دریافت می‌کنید' : 'WHAT YOU GET'}
              </div>
              <div className="vg-what-list">
                {(isFa ? activeProduct.featuresFa : activeProduct.featuresEn).map((feat) => (
                  <div key={feat} className="vg-what-row">
                    <Icon name="check" size={15} style={{ color: '#4ade80', flexShrink: 0, marginTop: 3 }} />
                    <span>{feat}</span>
                  </div>
                ))}
                {(isFa ? activeProduct.warrantyFa : activeProduct.warrantyEn) && (
                  <div className="vg-what-row" style={{ color: 'var(--sh-gold)' }}>
                    <Icon name="shield" size={15} style={{ flexShrink: 0, marginTop: 3 }} />
                    <span>{isFa ? activeProduct.warrantyFa : activeProduct.warrantyEn}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Promo Code + Bonus Deduction */}
            <div className="vg-sh-panel">
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  className="vg-sh-input"
                  dir="ltr"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder={isFa ? 'کد تخفیف (مثلاً VIGAS10)' : 'Promo code (e.g. VIGAS10)'}
                />
                <button type="button" className="vg-gold-pill" onClick={applyCoupon}>
                  {isFa ? 'اعمال' : 'Apply'}
                </button>
              </div>

              {detailPricing.availBonus > 0 && (
                <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12.5, cursor: 'pointer' }}>
                  <span>
                    {isFa
                      ? `کسر از پاداش تسک‌ها (حداکثر ${data.settings.maxBonusPct}٪)`
                      : `Apply Task Bonus (up to ${data.settings.maxBonusPct}%)`}
                  </span>
                  <input type="checkbox" checked={useBonus} onChange={(e) => setUseBonus(e.target.checked)} />
                </label>
              )}

              {(detailPricing.discount > 0 || detailPricing.bonusUsed > 0) && (
                <div style={{ fontSize: 12, color: '#4ade80', display: 'flex', flexDirection: 'column', gap: 3 }}>
                  {detailPricing.discount > 0 && (
                    <span>
                      {isFa ? 'تخفیف کوپن:' : 'Promo discount:'} −{formatShopMoney(detailPricing.discount, currency, edition)}
                    </span>
                  )}
                  {detailPricing.bonusUsed > 0 && (
                    <span>
                      {isFa ? 'کسر از پاداش:' : 'Bonus applied:'} −{formatShopMoney(detailPricing.bonusUsed, currency, edition)}
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Payment Methods */}
            <div className="vg-sh-panel">
              <div style={{ fontSize: 13, fontWeight: 800 }}>{isFa ? 'روش پرداخت' : 'Payment Method'}</div>
              <div className="vg-pay-grid">
                {isFa && data.paymentCapabilities.card && (
                  <button type="button" className={`vg-pay-opt${payMethod === 'card' ? ' on' : ''}`} onClick={() => setPayMethod('card')}>
                    <strong style={{ fontSize: 13 }}>💳 کارت‌به‌کارت</strong>
                    <span style={{ fontSize: 11, color: 'var(--sh-muted)' }}>پرداخت ریالی آنی</span>
                  </button>
                )}
                {data.paymentCapabilities.avexpay && (
                  <button type="button" className={`vg-pay-opt${payMethod === 'avexpay' ? ' on' : ''}`} onClick={() => setPayMethod('avexpay')}>
                    <strong style={{ fontSize: 13 }}>⚡ AvexPay</strong>
                    <span style={{ fontSize: 11, color: 'var(--sh-muted)' }}>USDT · TON · Crypto</span>
                  </button>
                )}
                {data.paymentCapabilities.oxapay && (
                  <button type="button" className={`vg-pay-opt${payMethod === 'oxapay' ? ' on' : ''}`} onClick={() => setPayMethod('oxapay')}>
                    <strong style={{ fontSize: 13 }}>🪙 OxaPay</strong>
                    <span style={{ fontSize: 11, color: 'var(--sh-muted)' }}>رمزارز بدون کارمزد</span>
                  </button>
                )}
                <button type="button" className={`vg-pay-opt${payMethod === 'wallet' ? ' on' : ''}`} onClick={() => setPayMethod('wallet')}>
                  <strong style={{ fontSize: 13 }}>👛 {isFa ? 'کیف‌پول' : 'Store Balance'}</strong>
                  <span style={{ fontSize: 11, color: 'var(--sh-muted)' }}>
                    {formatShopMoney(detailPricing.availCash, currency, edition)}
                  </span>
                </button>
                {data.paymentCapabilities.stars && (
                  <button type="button" className={`vg-pay-opt${payMethod === 'stars' ? ' on' : ''}`} onClick={() => setPayMethod('stars')}>
                    <strong style={{ fontSize: 13 }}>⭐ Telegram Stars</strong>
                    <span style={{ fontSize: 11, color: 'var(--sh-muted)' }}>{detailPricing.payableStars} XTR</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Sticky Buy CTA (ref_4_variants & ref_5_detail) */}
          <div className="vg-detail-sticky">
            <div className="vg-detail-sticky-inner">
              <button type="button" className="vg-buy-cta" disabled={submitting} onClick={submitOrder}>
                {submitting
                  ? isFa
                    ? 'در حال ثبت سفارش…'
                    : 'Processing…'
                  : payMethod === 'stars'
                    ? isFa
                      ? `پرداخت با ${detailPricing.payableStars} ⭐ استارز`
                      : `Pay ${detailPricing.payableStars} ⭐ Stars`
                    : isFa
                      ? `خرید با ${formatIrt(detailPricing.payable, 'fa')}`
                      : `Buy for ${formatUsdMicros(detailPricing.payable)}`}
              </button>
              <span style={{ fontSize: 11.5, color: 'var(--sh-muted)' }}>
                {isFa
                  ? `موجودی شما: ${walletTotalLabel} · کارت‌به‌کارت، AvexPay یا کیف‌پول`
                  : `${walletTotalLabel} available · Pay with Balance, AvexPay, OxaPay or Stars`}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          CARD-TO-CARD RECEIPT MODAL
          ═══════════════════════════════════════════════════════════════════════ */}
      {receiptOrder && (
        <div className="vg-detail-overlay" style={{ background: 'rgba(6,8,12,0.92)', backdropFilter: 'blur(12px)' }}>
          <div className="vg-detail-inner" style={{ justifyContent: 'center' }}>
            <div className="vg-sh-panel" style={{ gap: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: 16 }}>💳 پرداخت کارت‌به‌کارت</strong>
                <button type="button" className="vg-sh-pill-btn" onClick={() => setReceiptOrder(null)}>
                  <Icon name="x" size={14} />
                </button>
              </div>
              <div style={{ fontSize: 13, color: 'var(--sh-muted)', lineHeight: 1.6 }}>
                مبلغ دقیق <strong style={{ color: '#fff' }}>{formatIrt(receiptOrder.payableIrt, 'fa')}</strong> را به کارت زیر واریز کرده و کد پیگیری را ثبت کنید:
              </div>
              <div
                style={{
                  background: 'rgba(255,106,26,0.12)',
                  border: '1px solid rgba(255,106,26,0.35)',
                  borderRadius: 16,
                  padding: 14,
                  textAlign: 'center',
                }}
              >
                <div style={{ fontSize: 19, fontWeight: 800, fontFamily: 'var(--font-mono)', letterSpacing: '0.06em' }} dir="ltr">
                  {data.settings.cardNumber}
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--sh-gold)', marginTop: 4 }}>
                  {data.settings.cardHolder} · {data.settings.bankName}
                </div>
                <button
                  type="button"
                  className="vg-gold-pill"
                  style={{ marginTop: 10 }}
                  onClick={() => copyText(data.settings.cardNumber.replace(/[^0-9]/g, ''), 'شماره کارت کپی شد!', 'Card number copied!')}
                >
                  <Icon name="copy" size={14} />
                  <span>کپی شماره کارت</span>
                </button>
              </div>

              <input
                className="vg-sh-input"
                dir="ltr"
                value={receiptRef}
                onChange={(e) => setReceiptRef(e.target.value)}
                placeholder="شماره پیگیری / ارجاع تراکنش"
              />
              <input
                className="vg-sh-input"
                dir="ltr"
                maxLength={4}
                value={receiptLast4}
                onChange={(e) => setReceiptLast4(e.target.value)}
                placeholder="۴ رقم آخر کارت مبدأ (اختیاری)"
              />

              <button type="button" className="vg-buy-cta" disabled={submitting} onClick={submitReceipt}>
                {submitting ? 'در حال ثبت…' : '✅ ثبت رسید و ارسال برای تایید'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          WALLET TOP-UP MODAL
          ═══════════════════════════════════════════════════════════════════════ */}
      {topupOpen && (
        <div className="vg-detail-overlay" style={{ background: 'rgba(6,8,12,0.92)', backdropFilter: 'blur(12px)' }}>
          <div className="vg-detail-inner" style={{ justifyContent: 'center' }}>
            <div className="vg-sh-panel" style={{ gap: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: 16 }}>{isFa ? '⚡ شارژ کیف‌پول فروشگاه' : '⚡ Top Up Store Balance'}</strong>
                <button type="button" className="vg-sh-pill-btn" onClick={() => setTopupOpen(false)}>
                  <Icon name="x" size={14} />
                </button>
              </div>

              {isFa ? (
                <>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
                    {[250_000, 500_000, 1_000_000, 2_500_000].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        className={`vg-pay-opt${topupAmountIrt === amt ? ' on' : ''}`}
                        onClick={() => setTopupAmountIrt(amt)}
                      >
                        <strong>{formatIrt(amt, 'fa')}</strong>
                      </button>
                    ))}
                  </div>
                  <input
                    type="number"
                    className="vg-sh-input"
                    dir="ltr"
                    value={topupAmountIrt}
                    onChange={(e) => setTopupAmountIrt(Number(e.target.value) || 0)}
                    placeholder="مبلغ دلخواه (تومان)"
                  />
                </>
              ) : (
                <>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
                    {[5, 10, 25, 50].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        className={`vg-pay-opt${topupAmountUsd === amt ? ' on' : ''}`}
                        onClick={() => setTopupAmountUsd(amt)}
                      >
                        <strong>${amt}</strong>
                      </button>
                    ))}
                  </div>
                  <input
                    type="number"
                    className="vg-sh-input"
                    dir="ltr"
                    value={topupAmountUsd}
                    onChange={(e) => setTopupAmountUsd(Number(e.target.value) || 0)}
                    placeholder="Custom amount (USD)"
                  />
                </>
              )}

              <div className="vg-pay-grid">
                {isFa && data.paymentCapabilities.card && (
                  <button type="button" className={`vg-pay-opt${topupMethod === 'card' ? ' on' : ''}`} onClick={() => setTopupMethod('card')}>
                    <strong>💳 کارت‌به‌کارت</strong>
                  </button>
                )}
                {data.paymentCapabilities.avexpay && (
                  <button type="button" className={`vg-pay-opt${topupMethod === 'avexpay' ? ' on' : ''}`} onClick={() => setTopupMethod('avexpay')}>
                    <strong>⚡ AvexPay</strong>
                  </button>
                )}
                {data.paymentCapabilities.oxapay && (
                  <button type="button" className={`vg-pay-opt${topupMethod === 'oxapay' ? ' on' : ''}`} onClick={() => setTopupMethod('oxapay')}>
                    <strong>🪙 OxaPay</strong>
                  </button>
                )}
                {data.paymentCapabilities.stars && (
                  <button type="button" className={`vg-pay-opt${topupMethod === 'stars' ? ' on' : ''}`} onClick={() => setTopupMethod('stars')}>
                    <strong>⭐ Stars</strong>
                  </button>
                )}
              </div>

              <button type="button" className="vg-bal-topup-btn" style={{ width: '100%', justifyContent: 'center' }} disabled={submitting} onClick={submitTopup}>
                {submitting ? '…' : isFa ? 'ادامه و شارژ کیف‌پول' : 'Continue to Top-Up'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
