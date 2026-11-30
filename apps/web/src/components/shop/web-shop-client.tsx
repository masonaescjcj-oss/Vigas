'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  ShopCatalogData,
  ShopEdition,
  ShopOrderView,
  ShopPaymentMethod,
  ShopProductView,
  ShopTaskView,
  ShopUserSummary,
  ShopVariantView,
} from '@vigas/db';
import { Icon, LogoMark } from '../ui';
import {
  formatIrt,
  formatProductPriceRange,
  formatShopMoney,
  formatUsdMicros,
  ShopBrandLogo,
  ShopProductCover,
} from './shop-visuals';
import './shop.css';

interface WebShopBootstrap {
  sessionToken: string;
  user: ShopUserSummary;
  tasks: ShopTaskView[];
  orders: ShopOrderView[];
  paymentCapabilities: {
    avexpay: boolean;
    oxapay: boolean;
    stars: boolean;
    card: boolean;
  };
  referralBotLink: string;
}

const SHOP_FAQS = [
  {
    qFa: 'تحویل اشتراک‌ها و بسته‌های اعتبار API چقدر زمان می‌برد؟',
    aFa: 'شارژ اعتبار API ویگاس و محصولات انبار خودکار (کدهای لینکدین، ایرتیبل و گیفت‌کارت‌ها) بلافاصله و در کمتر از ۵ ثانیه پس از پرداخت در بخش «سفارش‌های من» نمایش داده می‌شوند. فعال‌سازی اشتراک روی ایمیل شخصی معمولاً بین ۵ تا ۴۵ دقیقه انجام می‌شود.',
    qEn: 'How fast is order delivery?',
    aEn: 'Vigas API Credits and auto-stock items (LinkedIn, Airtable, Gift Cards) deliver automatically within 5 seconds. Custom email upgrades typically complete in 5–45 minutes.',
  },
  {
    qFa: 'روش‌های پرداخت در ویگاس استور چیست؟',
    aFa: 'در نسخه فارسی امکان پرداخت ریالی از طریق کارت‌به‌کارت، رمزارز (USDT و TON از طریق درگاه‌های AvexPay و OxaPay) و کیف‌پول فروشگاه فراهم است. در نسخه انگلیسی پرداخت دلاری با AvexPay، OxaPay و Telegram Stars پشتیبانی می‌شود.',
    qEn: 'Which payment methods are supported?',
    aEn: 'Pay with AvexPay (USDT, TON, BTC, Cards), OxaPay crypto, Telegram Stars inside the Mini App, store wallet balance, or Iranian card-to-card in the Persian edition.',
  },
  {
    qFa: 'سیستم تسک‌ها و پاداش کیف‌پول چگونه کار می‌کند؟',
    aFa: 'با انجام چک‌این روزانه، عضویت در کانال و گروه و دعوت دوستان از طریق لینک اختصاصی، اعتبار هدیه دریافت می‌کنید. این اعتبار تا سقف ۳۰٪ مبلغ هر سفارش قابل کسر است و ۵٪ اولین خرید هر دوست دعوت‌شده به کیف‌پول شما اضافه می‌شود.',
    qEn: 'How do Tasks & Referral rewards work?',
    aEn: 'Earn bonus credit from daily check-ins, social tasks, and referrals. Cover up to 30% of any order with bonus credit, plus earn 5% on your invited friends’ first purchase.',
  },
  {
    qFa: 'شرایط گارانتی و پشتیبانی محصولات چگونه است؟',
    aFa: 'تمامی اشتراک‌ها و لایسنس‌ها اورجینال هستند و مدت گارانتی دقیق هر محصول روی صفحه آن درج شده است. در صورت بروز هرگونه اختلال طی دوره گارانتی، تعویض فوری یا بازگشت کامل وجه به کیف‌پول انجام می‌شود.',
    qEn: 'What warranty is included?',
    aEn: 'Every product is 100% genuine with explicit warranty terms listed on its page, backed by 24/7 Telegram support and instant replacement or refund.',
  },
];

function stripLeadingEmoji(str: string): string {
  return str.replace(/^[\p{Extended_Pictographic}\uFE0F\s]+/u, '').trim();
}

export function WebShopClient({
  initialCatalog,
  initialProductSlug = null,
  initialEdition = 'fa',
}: {
  initialCatalog: ShopCatalogData;
  initialProductSlug?: string | null;
  initialEdition?: ShopEdition;
}) {
  const [edition, setEdition] = useState<ShopEdition>(initialEdition);
  const [boot, setBoot] = useState<WebShopBootstrap | null>(null);
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'popular' | 'price_asc' | 'price_desc' | 'rating'>('popular');
  const [openFaq, setOpenFaq] = useState<number>(0);

  // Slide-over drawer state
  const [drawer, setDrawer] = useState<'none' | 'checkout' | 'orders' | 'tasks'>('none');

  // Dedicated product page OR quick-buy drawer selection
  const pdpProduct = useMemo(
    () => (initialProductSlug ? initialCatalog.products.find((p) => p.slug === initialProductSlug) ?? null : null),
    [initialCatalog.products, initialProductSlug],
  );
  const [checkoutProduct, setCheckoutProduct] = useState<ShopProductView | null>(pdpProduct);
  const [selectedVariant, setSelectedVariant] = useState<ShopVariantView | null>(pdpProduct?.variants[0] ?? null);
  const [qty, setQty] = useState(1);
  const [customerInput, setCustomerInput] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discount: number } | null>(null);
  const [useBonus, setUseBonus] = useState(true);
  const [payMethod, setPayMethod] = useState<ShopPaymentMethod>(initialEdition === 'fa' ? 'card' : 'avexpay');
  const [submitting, setSubmitting] = useState(false);

  // Card receipt dialog
  const [receiptOrder, setReceiptOrder] = useState<ShopOrderView | null>(null);
  const [receiptRef, setReceiptRef] = useState('');
  const [receiptLast4, setReceiptLast4] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const isFa = edition === 'fa';
  const currency = isFa ? 'irt' : 'usd';
  const settings = initialCatalog.settings;
  const activeProduct = pdpProduct ?? checkoutProduct;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3400);
  }, []);

  const refreshBoot = useCallback(async (ed?: ShopEdition) => {
    try {
      const params = new URLSearchParams(window.location.search);
      const res = await fetch('/api/shop/bootstrap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          refCode: params.get('ref') || undefined,
          reconcileOrder: params.get('order') || undefined,
          edition: ed,
        }),
        cache: 'no-store',
      });
      const json = (await res.json()) as WebShopBootstrap;
      if (json.user) {
        setBoot(json);
        if (!ed) {
          setEdition(json.user.edition);
          setPayMethod(json.user.edition === 'fa' ? 'card' : 'avexpay');
        }
      }
      if (params.get('checkout') === 'success') {
        showToast(isFa ? 'پرداخت شما با موفقیت ثبت و بررسی شد.' : 'Payment verified successfully.');
        setDrawer('orders');
      }
    } catch {
      // keep SSR catalog intact
    }
  }, [isFa, showToast]);

  useEffect(() => {
    let active = true;
    const run = async () => {
      if (!active) return;
      await refreshBoot();
    };
    void run();
    return () => {
      active = false;
    };
  }, [refreshBoot]);

  const switchEdition = async (next: ShopEdition) => {
    setEdition(next);
    setPayMethod(next === 'fa' ? 'card' : 'avexpay');
    setAppliedCoupon(null);
    await fetch('/api/shop/edition', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ edition: next }),
    }).catch(() => undefined);
    void refreshBoot(next);
  };

  const openQuickCheckout = (p: ShopProductView, variant?: ShopVariantView) => {
    setCheckoutProduct(p);
    setSelectedVariant(variant ?? p.variants[0] ?? null);
    setQty(1);
    setCustomerInput(p.slug === 'vigas-api-credit' && boot?.user.email ? boot.user.email : '');
    setCouponInput('');
    setAppliedCoupon(null);
    setUseBonus(true);
    setDrawer('checkout');
  };

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = initialCatalog.products.filter((p) => {
      if (activeCategory !== 'all' && p.categorySlug !== activeCategory) return false;
      if (!q) return true;
      return `${p.titleFa} ${p.titleEn} ${p.brand} ${p.subtitleFa} ${p.subtitleEn}`.toLowerCase().includes(q);
    });
    if (sortBy === 'price_asc') return [...list].sort((a, b) => a.minUsdMicros - b.minUsdMicros);
    if (sortBy === 'price_desc') return [...list].sort((a, b) => b.minUsdMicros - a.minUsdMicros);
    if (sortBy === 'rating') return [...list].sort((a, b) => b.rating - a.rating || b.soldCount - a.soldCount);
    return [...list].sort((a, b) => b.soldCount - a.soldCount);
  }, [initialCatalog.products, activeCategory, search, sortBy]);

  const featuredBoard = useMemo(() => {
    const priority = ['chatgpt-plus', 'claude-pro', 'google-gemini-pro', 'vigas-api-credit', 'telegram-premium'];
    const picked = priority
      .map((slug) => initialCatalog.products.find((p) => p.slug === slug))
      .filter((p): p is ShopProductView => Boolean(p));
    return picked.length >= 4 ? picked : initialCatalog.products.slice(0, 5);
  }, [initialCatalog.products]);

  const quote = useMemo(() => {
    if (!selectedVariant) return null;
    const unit = isFa ? selectedVariant.resolvedIrt : selectedVariant.priceUsdMicros;
    const subtotal = unit * qty;
    const discount = appliedCoupon ? Math.min(appliedCoupon.discount, subtotal) : 0;
    const afterCoupon = Math.max(0, subtotal - discount);
    const availBonus = boot ? (isFa ? boot.user.wallet.bonusIrt : boot.user.wallet.bonusUsdMicros) : 0;
    const bonusUsed = useBonus ? Math.min(availBonus, Math.floor((afterCoupon * settings.maxBonusPct) / 100)) : 0;
    const payable = Math.max(0, afterCoupon - bonusUsed);
    return { unit, subtotal, discount, bonusUsed, payable, availBonus };
  }, [selectedVariant, isFa, qty, appliedCoupon, boot, useBonus, settings.maxBonusPct]);

  const handleApplyCoupon = async () => {
    if (!couponInput.trim() || !quote) return;
    const res = await fetch('/api/shop/coupons/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: couponInput.trim(), currency, subtotal: quote.subtotal }),
    });
    const json = (await res.json()) as { code?: string; discount?: number; error?: { message?: string } };
    if (!res.ok || !json.code) {
      showToast(json.error?.message || (isFa ? 'کد تخفیف معتبر نیست.' : 'Invalid promo code.'));
      return;
    }
    setAppliedCoupon({ code: json.code, discount: Number(json.discount ?? 0) });
    showToast(isFa ? `کد تخفیف ${json.code} اعمال شد.` : `Promo code ${json.code} applied.`);
  };

  const handlePlaceOrder = async () => {
    if (!activeProduct || !selectedVariant) return;
    if (activeProduct.requiresInput && !customerInput.trim()) {
      showToast(isFa ? `لطفاً ${activeProduct.inputLabelFa} را وارد کنید.` : `Please fill in ${activeProduct.inputLabelEn}.`);
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/shop/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          variantId: selectedVariant.id,
          qty,
          edition,
          paymentMethod: payMethod,
          customerInput: customerInput.trim(),
          couponCode: appliedCoupon?.code || undefined,
          useBonus,
          useWalletCash: payMethod === 'wallet',
          returnPath: pdpProduct ? `/shop/p/${pdpProduct.slug}` : '/shop',
        }),
      });
      const json = (await res.json()) as {
        order?: ShopOrderView;
        mode?: string;
        checkoutUrl?: string;
        error?: { message?: string };
      };
      if (!res.ok || !json.order) {
        showToast(json.error?.message || (isFa ? 'ثبت سفارش انجام نشد.' : 'Could not complete order.'));
        return;
      }
      setDrawer('none');
      await refreshBoot(edition);
      if (json.mode === 'instant') {
        setDrawer('orders');
        showToast(isFa ? 'سفارش شما ثبت و تحویل داده شد.' : 'Order completed & delivered.');
      } else if (json.mode === 'redirect' && json.checkoutUrl) {
        window.location.href = json.checkoutUrl;
      } else {
        setReceiptOrder(json.order);
        setReceiptRef('');
        setReceiptLast4('');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitReceipt = async () => {
    if (!receiptOrder || !receiptRef.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch('/api/shop/orders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: receiptOrder.id,
          paymentRef: receiptRef.trim(),
          cardLast4: receiptLast4.trim(),
        }),
      });
      if (!res.ok) {
        showToast(isFa ? 'خطا در ثبت رسید پرداخت.' : 'Could not submit receipt.');
        return;
      }
      setReceiptOrder(null);
      setDrawer('orders');
      showToast(isFa ? 'رسید شما ثبت شد و برای تایید سریع ارسال گردید.' : 'Receipt submitted for verification.');
      await refreshBoot(edition);
    } finally {
      setSubmitting(false);
    }
  };

  const handleClaimTask = async (t: ShopTaskView) => {
    if (t.targetUrl) window.open(t.targetUrl, '_blank', 'noopener,noreferrer');
    const res = await fetch('/api/shop/tasks/claim', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ taskId: t.id }),
    });
    const json = (await res.json()) as { error?: { message?: string } };
    if (!res.ok) {
      showToast(json.error?.message || (isFa ? 'امکان دریافت پاداش وجود ندارد.' : 'Could not claim reward.'));
      return;
    }
    showToast(isFa ? 'پاداش با موفقیت به کیف‌پول فروشگاه اضافه شد.' : 'Reward added to your store wallet.');
    await refreshBoot(edition);
  };

  const jumpToCategory = (catSlug: string) => {
    setActiveCategory(catSlug);
    const el = document.getElementById('catalog');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // Reusable Checkout Configurator (used both on /shop/p/[slug] page & Quick-Buy Drawer)
  const renderCheckoutForm = (product: ShopProductView) => {
    const variant = selectedVariant && selectedVariant.productSlug === product.slug ? selectedVariant : product.variants[0]!;
    const unit = isFa ? variant.resolvedIrt : variant.priceUsdMicros;
    const subtotal = unit * qty;
    const discount = appliedCoupon ? Math.min(appliedCoupon.discount, subtotal) : 0;
    const afterCoupon = Math.max(0, subtotal - discount);
    const availBonus = boot ? (isFa ? boot.user.wallet.bonusIrt : boot.user.wallet.bonusUsdMicros) : 0;
    const bonusUsed = useBonus ? Math.min(availBonus, Math.floor((afterCoupon * settings.maxBonusPct) / 100)) : 0;
    const payable = Math.max(0, afterCoupon - bonusUsed);

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {/* Plan Selection */}
        <div>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--sh-muted)', marginBottom: 8 }}>
            {isFa ? 'انتخاب پلن و مدت اشتراک' : 'Select Plan & Duration'}
          </div>
          <div className="vg-detail-variants">
            {product.variants.map((v) => {
              const on = v.id === variant.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  className={`vg-variant-card${on ? ' on' : ''}`}
                  onClick={() => {
                    setSelectedVariant(v);
                    setQty(1);
                    setAppliedCoupon(null);
                  }}
                >
                  {on && (
                    <span className="vg-variant-check">
                      <Icon name="check" size={11} />
                    </span>
                  )}
                  <span style={{ fontSize: 12.5, fontWeight: 700 }}>{isFa ? v.titleFa : v.titleEn}</span>
                  <strong style={{ fontSize: 15, color: on ? '#fff' : 'var(--sh-gold)' }}>
                    {isFa ? formatIrt(v.resolvedIrt, 'fa') : formatUsdMicros(v.priceUsdMicros)}
                  </strong>
                  <span style={{ fontSize: 11, color: 'var(--sh-muted)' }}>{isFa ? v.subtitleFa : v.subtitleEn}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Quantity */}
        <div className="vg-qty-box">
          <div>
            <div style={{ fontWeight: 700, fontSize: 13.5 }}>{isFa ? 'تعداد' : 'Quantity'}</div>
            <div style={{ fontSize: 11.5, color: 'var(--sh-muted)' }}>
              {isFa
                ? `${variant.availableStock} عدد موجود در انبار`
                : `${variant.availableStock} available in stock`}
            </div>
          </div>
          <div className="vg-qty-stepper">
            <button type="button" onClick={() => setQty((n) => Math.max(1, n - 1))}>
              −
            </button>
            <strong style={{ minWidth: 20, textAlign: 'center', fontSize: 14 }}>{qty}</strong>
            <button type="button" onClick={() => setQty((n) => Math.min(variant.maxQty, variant.availableStock, n + 1))}>
              +
            </button>
          </div>
        </div>

        {/* Customer target email / username */}
        {product.requiresInput && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--sh-ink-2)' }}>
              {isFa ? product.inputLabelFa : product.inputLabelEn}
            </label>
            <input
              className="vg-sh-input"
              dir="ltr"
              value={customerInput}
              onChange={(e) => setCustomerInput(e.target.value)}
              placeholder={product.inputPlaceholder}
            />
          </div>
        )}

        {/* Promo code */}
        <div style={{ display: 'flex', gap: 8 }}>
          <input
            className="vg-sh-input"
            dir="ltr"
            value={couponInput}
            onChange={(e) => setCouponInput(e.target.value)}
            placeholder={isFa ? 'کد تخفیف (مثلاً VIGAS10)' : 'Promo code (e.g. VIGAS10)'}
          />
          <button type="button" className="vg-es-btn-ghost" onClick={handleApplyCoupon}>
            {isFa ? 'اعمال' : 'Apply'}
          </button>
        </div>

        {availBonus > 0 && (
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: 12.5,
              color: 'var(--sh-ink-2)',
              cursor: 'pointer',
            }}
          >
            <span>
              {isFa
                ? `استفاده از پاداش تسک‌ها (تا ${settings.maxBonusPct}٪ سفارش)`
                : `Apply Task Bonus (up to ${settings.maxBonusPct}%)`}
            </span>
            <input type="checkbox" checked={useBonus} onChange={(e) => setUseBonus(e.target.checked)} />
          </label>
        )}

        {/* Payment Method */}
        <div>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--sh-muted)', marginBottom: 8 }}>
            {isFa ? 'روش پرداخت' : 'Payment Method'}
          </div>
          <div className="vg-pay-grid">
            {isFa && (
              <button type="button" className={`vg-pay-opt${payMethod === 'card' ? ' on' : ''}`} onClick={() => setPayMethod('card')}>
                <strong style={{ fontSize: 13 }}>{isFa ? 'کارت‌به‌کارت ریالی' : 'Bank Card'}</strong>
                <span style={{ fontSize: 11, color: 'var(--sh-muted)' }}>تایید سریع رسید</span>
              </button>
            )}
            {(boot?.paymentCapabilities.avexpay ?? true) && (
              <button type="button" className={`vg-pay-opt${payMethod === 'avexpay' ? ' on' : ''}`} onClick={() => setPayMethod('avexpay')}>
                <strong style={{ fontSize: 13 }}>AvexPay</strong>
                <span style={{ fontSize: 11, color: 'var(--sh-muted)' }}>USDT · TON · Crypto</span>
              </button>
            )}
            {boot?.paymentCapabilities.oxapay && (
              <button type="button" className={`vg-pay-opt${payMethod === 'oxapay' ? ' on' : ''}`} onClick={() => setPayMethod('oxapay')}>
                <strong style={{ fontSize: 13 }}>OxaPay</strong>
                <span style={{ fontSize: 11, color: 'var(--sh-muted)' }}>رمزارز مستقیم</span>
              </button>
            )}
            <button type="button" className={`vg-pay-opt${payMethod === 'wallet' ? ' on' : ''}`} onClick={() => setPayMethod('wallet')}>
              <strong style={{ fontSize: 13 }}>{isFa ? 'کیف‌پول فروشگاه' : 'Store Wallet'}</strong>
              <span style={{ fontSize: 11, color: 'var(--sh-muted)' }}>
                {boot ? formatShopMoney(isFa ? boot.user.wallet.cashIrt : boot.user.wallet.cashUsdMicros, currency, edition) : '0'}
              </span>
            </button>
          </div>
        </div>

        {/* Summary + Primary Buy CTA */}
        <div
          style={{
            borderTop: '1px solid var(--sh-border)',
            paddingTop: 14,
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          {(discount > 0 || bonusUsed > 0) && (
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, color: '#4ade80' }}>
              <span>{isFa ? 'تخفیف و کسر پاداش' : 'Discounts applied'}</span>
              <span>−{formatShopMoney(discount + bonusUsed, currency, edition)}</span>
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <span style={{ fontSize: 13, color: 'var(--sh-muted)' }}>{isFa ? 'مبلغ قابل پرداخت' : 'Total payable'}</span>
            <strong style={{ fontSize: 20 }}>{formatShopMoney(payable, currency, edition)}</strong>
          </div>
          <button
            type="button"
            className="vg-es-btn-primary"
            style={{ width: '100%', height: 46, fontSize: 14.5, marginTop: 4 }}
            disabled={submitting}
            onClick={handlePlaceOrder}
          >
            {submitting
              ? isFa
                ? 'در حال ثبت سفارش…'
                : 'Processing…'
              : isFa
                ? `ادامه و پرداخت ${formatIrt(payable, 'fa')}`
                : `Pay ${formatUsdMicros(payable)}`}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="vg-es-root" dir={isFa ? 'rtl' : 'ltr'} lang={edition}>
      {toast && <div className="vg-toast">{toast}</div>}

      {/* Slim Understated Promo Strip */}
      {settings.promoCode && (
        <div className="vg-es-promo-bar">
          <div className="vg-es-wrap vg-es-promo-inner">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span>{stripLeadingEmoji(isFa ? settings.promoBannerFa : settings.promoBannerEn)}</span>
              <button
                type="button"
                className="vg-es-promo-code"
                onClick={() => {
                  navigator.clipboard?.writeText(settings.promoCode).catch(() => undefined);
                  showToast(isFa ? 'کد تخفیف کپی شد.' : 'Promo code copied.');
                }}
              >
                <Icon name="copy" size={12} />
                <span>{settings.promoCode}</span>
              </button>
            </div>
            <Link
              href={isFa ? '/fa' : '/'}
              style={{ color: 'var(--sh-muted)', textDecoration: 'none', fontSize: 12, fontWeight: 600 }}
              className="vg-es-hide-sm"
            >
              {isFa ? 'بازگشت به پلتفرم اصلی vigas.app' : 'Back to vigas.app'}
            </Link>
          </div>
        </div>
      )}

      {/* Flagship E-Commerce Header */}
      <header className="vg-es-header">
        <div className="vg-es-wrap vg-es-header-inner">
          <Link href="/shop" className="vg-es-brand">
            <LogoMark size={26} />
            <span className="vg-es-brand-name">{isFa ? settings.shopNameFa : settings.shopNameEn}</span>
            <span className="vg-es-brand-tag" dir="ltr">
              STORE
            </span>
          </Link>

          <nav className="vg-es-nav" aria-label={isFa ? 'دسته‌بندی‌های فروشگاه' : 'Store categories'}>
            <button type="button" className={activeCategory === 'all' ? 'on' : ''} onClick={() => jumpToCategory('all')}>
              {isFa ? 'همه محصولات' : 'All'}
            </button>
            <button type="button" className={activeCategory === 'ai' ? 'on' : ''} onClick={() => jumpToCategory('ai')}>
              {isFa ? 'هوش مصنوعی' : 'AI Plans'}
            </button>
            <button type="button" className={activeCategory === 'vigas-api' ? 'on' : ''} onClick={() => jumpToCategory('vigas-api')}>
              {isFa ? 'اعتبار API' : 'Vigas API'}
            </button>
            <button type="button" className={activeCategory === 'telegram' ? 'on' : ''} onClick={() => jumpToCategory('telegram')}>
              {isFa ? 'تلگرام' : 'Telegram'}
            </button>
            <button type="button" className={activeCategory === 'verify' ? 'on' : ''} onClick={() => jumpToCategory('verify')}>
              {isFa ? 'وریفای' : 'Verify'}
            </button>
            <a href="#faq">{isFa ? 'سوالات متداول' : 'FAQ'}</a>
          </nav>

          {!pdpProduct && (
            <label className="vg-es-search-bar">
              <Icon name="search" size={15} />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={isFa ? 'جستجو: ChatGPT، Claude، جمنای…' : 'Search ChatGPT, Claude, Gemini…'}
              />
            </label>
          )}

          <div className="vg-es-actions">
            <div className="vg-es-lang-seg" role="group" aria-label="Store edition">
              <button type="button" className={isFa ? 'on' : ''} onClick={() => switchEdition('fa')}>
                فا · ت
              </button>
              <button type="button" className={!isFa ? 'on' : ''} onClick={() => switchEdition('en')}>
                EN · $
              </button>
            </div>

            <button type="button" className="vg-es-btn-ghost vg-es-hide-sm" onClick={() => setDrawer('tasks')}>
              <Icon name="spark" size={14} style={{ color: 'var(--sh-gold)' }} />
              <span>{isFa ? 'تسک و پاداش' : 'Earn'}</span>
            </button>

            <button type="button" className="vg-es-btn-ghost" onClick={() => setDrawer('orders')}>
              <Icon name="briefcase" size={14} />
              <span>
                {isFa ? 'سفارش‌ها' : 'Orders'} ({boot?.orders.length ?? 0})
              </span>
            </button>

            <a
              href={`https://t.me/${settings.botUsername}`}
              target="_blank"
              rel="noopener noreferrer"
              className="vg-es-btn-primary vg-es-hide-sm"
            >
              <Icon name="send" size={14} />
              <span>{isFa ? 'مینی‌اپ تلگرام' : 'Telegram App'}</span>
            </a>
          </div>
        </div>
      </header>

      {/* ═════════════════════════════════════════════════════════════════════
          MODE A: DEDICATED SEO PRODUCT DETAIL PAGE (/shop/p/[slug])
          ═════════════════════════════════════════════════════════════════════ */}
      {pdpProduct ? (
        <main className="vg-es-wrap" style={{ paddingTop: 28, paddingBottom: 72 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, color: 'var(--sh-muted)', marginBottom: 22 }}>
            <Link href="/shop" style={{ color: 'var(--sh-muted)', textDecoration: 'none' }}>
              {isFa ? settings.shopNameFa : settings.shopNameEn}
            </Link>
            <span>/</span>
            <span style={{ color: 'var(--sh-ink)' }}>{isFa ? pdpProduct.titleFa : pdpProduct.titleEn}</span>
          </div>

          <div className="vg-pdp-grid">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              <ShopProductCover product={pdpProduct} variant="detail" edition={edition} style={{ height: 220 }} />
              <div>
                <h1 style={{ margin: 0, fontSize: 28, fontWeight: 800, lineHeight: 1.3 }}>
                  {isFa ? pdpProduct.titleFa : pdpProduct.titleEn}
                </h1>
                <p style={{ margin: '10px 0 0', fontSize: 14.5, color: 'var(--sh-muted)', lineHeight: 1.8 }}>
                  {isFa ? pdpProduct.descriptionFa : pdpProduct.descriptionEn}
                </p>
              </div>

              <div className="vg-what-list">
                {(isFa ? pdpProduct.featuresFa : pdpProduct.featuresEn).map((feat) => (
                  <div key={feat} className="vg-what-row">
                    <Icon name="check" size={16} style={{ color: '#4ade80', flexShrink: 0, marginTop: 3 }} />
                    <span>{feat}</span>
                  </div>
                ))}
                {(isFa ? pdpProduct.warrantyFa : pdpProduct.warrantyEn) && (
                  <div className="vg-what-row" style={{ color: 'var(--sh-gold)' }}>
                    <Icon name="shield" size={16} style={{ flexShrink: 0, marginTop: 3 }} />
                    <span>{isFa ? pdpProduct.warrantyFa : pdpProduct.warrantyEn}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="vg-pdp-card" style={{ position: 'sticky', top: 88 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: 16 }}>{isFa ? 'پیکربندی و خرید سریع' : 'Configure & Checkout'}</strong>
                <span className="vg-studio-rating" dir="ltr">
                  <Icon name="star" size={13} style={{ color: '#EAB308' }} />
                  {pdpProduct.rating.toFixed(1)} · {pdpProduct.soldCount} {isFa ? 'خرید' : 'sold'}
                </span>
              </div>
              {renderCheckoutForm(pdpProduct)}
            </div>
          </div>
        </main>
      ) : (
        /* ═══════════════════════════════════════════════════════════════════
           MODE B: MAIN STOREFRONT (shop.vigas.app / /shop)
           ═══════════════════════════════════════════════════════════════════ */
        <>
          {/* Full-Bleed Architectural Split Hero */}
          <section className="vg-es-hero">
            <div className="vg-es-wrap vg-es-hero-grid">
              <div>
                <div className="vg-es-eyebrow">
                  <span className="vg-es-eyebrow-dot" />
                  <span>
                    {isFa
                      ? `${initialCatalog.products.length} سرویس رسمی فعال · تحویل خودکار و گارانتی کامل`
                      : `${initialCatalog.products.length} verified plans live · Instant delivery & warranty`}
                  </span>
                </div>

                <h1 className="vg-es-h1">
                  {isFa ? (
                    <>
                      اشتراک رسمی هوش مصنوعی.
                      <br />
                      <em>تحویل در چند دقیقه.</em>
                    </>
                  ) : (
                    <>
                      Official AI Subscriptions.
                      <br />
                      <em>Delivered in minutes.</em>
                    </>
                  )}
                </h1>

                <p className="vg-es-lead">
                  {isFa
                    ? 'خرید مستقیم اشتراک‌های ChatGPT Plus، Claude Pro، Google Gemini، Cursor، تلگرام پریمیوم و شارژ آنی اعتبار API ویگاس؛ با پرداخت ریالی یا رمزارز و پشتیبانی تخصصی ۲۴ ساعته.'
                    : 'Direct access to ChatGPT Plus, Claude Pro, Google Gemini, Cursor, Telegram Premium & Vigas Unified API Credits with instant delivery and crypto/wallet checkout.'}
                </p>

                <div className="vg-es-hero-ctas">
                  <a href="#catalog" className="vg-es-btn-primary" style={{ height: 46, padding: '0 22px', fontSize: 14.5 }}>
                    <span>{isFa ? 'مشاهده اشتراک‌ها و قیمت‌ها' : 'Browse Catalog'}</span>
                    <Icon name="arrow" size={15} />
                  </a>
                  <button
                    type="button"
                    className="vg-es-btn-ghost"
                    style={{ height: 46, padding: '0 18px', fontSize: 14 }}
                    onClick={() => {
                      const apiProd = initialCatalog.products.find((p) => p.slug === 'vigas-api-credit');
                      if (apiProd) openQuickCheckout(apiProd);
                    }}
                  >
                    <Icon name="bolt" size={15} style={{ color: 'var(--sh-orange)' }} />
                    <span>{isFa ? 'شارژ آنی API ویگاس' : 'Top Up Vigas API'}</span>
                  </button>
                </div>

                <div className="vg-es-hero-meta">
                  <span>
                    <Icon name="shield" size={14} style={{ color: '#4ade80' }} />
                    {isFa ? 'گارانتی ۱۰۰٪ تا روز آخر' : 'Full period warranty'}
                  </span>
                  <span>
                    <Icon name="wallet" size={14} style={{ color: 'var(--sh-gold)' }} />
                    {isFa ? 'کارت‌به‌کارت، AvexPay و OxaPay' : 'AvexPay, OxaPay & Stars'}
                  </span>
                  <span>
                    <Icon name="spark" size={14} style={{ color: 'var(--sh-orange)' }} />
                    {isFa ? `تا ${settings.maxBonusPct}٪ تخفیف با پاداش تسک‌ها` : `Up to ${settings.maxBonusPct}% off with Task Bonus`}
                  </span>
                </div>
              </div>

              {/* Live Bestsellers Pricing Board (matches Vigas home board) */}
              <div className="vg-es-board">
                <div className="vg-es-board-head">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                    <span className="vg-es-eyebrow-dot" />
                    <span>{isFa ? 'پرفروش‌ترین اشتراک‌های امروز' : 'Live Bestsellers'}</span>
                  </span>
                  <span style={{ color: 'var(--sh-gold)', fontSize: 11.5 }}>
                    {isFa ? 'نرخ به‌روز تومانی' : 'Live USD pricing'}
                  </span>
                </div>

                {featuredBoard.map((p) => {
                  const firstVar = p.variants[0];
                  const isInstant = firstVar?.deliveryType !== 'manual';
                  return (
                    <button key={p.slug} type="button" className="vg-es-board-row" onClick={() => openQuickCheckout(p)}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                        <div className="vg-studio-logo-tile md" style={{ width: 40, height: 40, borderRadius: 11 }}>
                          <ShopBrandLogo brand={p.brand} size={22} />
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 700, fontSize: 14, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {isFa ? p.titleFa : p.titleEn}
                          </div>
                          <div style={{ fontSize: 11.5, color: 'var(--sh-muted)', marginTop: 2 }}>
                            {p.brand} · {isInstant ? (isFa ? 'تحویل خودکار آنی' : 'Instant delivery') : isFa ? 'تحویل ۵ تا ۳۰ دقیقه' : '5–30 min delivery'}
                          </div>
                        </div>
                      </div>
                      <div style={{ textAlign: 'end', flexShrink: 0 }}>
                        <div style={{ fontWeight: 800, fontSize: 14, color: 'var(--sh-ink)' }}>
                          {formatProductPriceRange(p, edition)}
                        </div>
                        <div style={{ fontSize: 11, color: '#4ade80' }}>
                          {p.variants.length} {isFa ? 'پلن' : 'plans'}
                        </div>
                      </div>
                    </button>
                  );
                })}

                <div className="vg-es-board-foot">
                  <span>{isFa ? 'کد تخفیف اولین خرید:' : 'First-order promo:'} <strong>{settings.promoCode}</strong></span>
                  <a href="#catalog" style={{ color: 'var(--sh-orange)', textDecoration: 'none', fontWeight: 700 }}>
                    {isFa ? `مشاهده همه ${initialCatalog.products.length} محصول` : `View all ${initialCatalog.products.length} items`}
                  </a>
                </div>
              </div>
            </div>
          </section>

          {/* 4-Column Full-Width Hairline Stats Strip */}
          <section className="vg-es-kpi-strip" aria-label="Store highlights">
            <div className="vg-es-wrap vg-es-kpi-grid">
              <div className="vg-es-kpi-cell">
                <span className="vg-es-kpi-val">{isFa ? `${initialCatalog.products.length}+` : `${initialCatalog.products.length}+`}</span>
                <span className="vg-es-kpi-lbl">{isFa ? 'سرویس و اشتراک اورجینال' : 'Verified AI & digital plans'}</span>
              </div>
              <div className="vg-es-kpi-cell">
                <span className="vg-es-kpi-val" dir="ltr">
                  &lt; 5s
                </span>
                <span className="vg-es-kpi-lbl">{isFa ? 'تحویل خودکار انبار و اعتبار API' : 'Auto-stock & API credit delivery'}</span>
              </div>
              <div className="vg-es-kpi-cell">
                <span className="vg-es-kpi-val">100%</span>
                <span className="vg-es-kpi-lbl">{isFa ? 'گارانتی تعویض تا آخرین روز' : 'Full-period replacement warranty'}</span>
              </div>
              <div className="vg-es-kpi-cell">
                <span className="vg-es-kpi-val">{isFa ? `تا ${settings.maxBonusPct}٪` : `Up to ${settings.maxBonusPct}%`}</span>
                <span className="vg-es-kpi-lbl">{isFa ? 'پرداخت با پاداش تسک و رفرال' : 'Cover orders via Task-to-Earn'}</span>
              </div>
            </div>
          </section>

          {/* Main Product Catalog */}
          <section id="catalog" className="vg-es-section">
            <div className="vg-es-wrap">
              <div className="vg-es-sec-top">
                <div>
                  <h2>{isFa ? 'کاتالوگ اشتراک‌ها و محصولات' : 'Subscriptions & Digital Goods'}</h2>
                  <p>
                    {isFa
                      ? 'دسته مورد نظر را انتخاب کنید یا مستقیم پلن دلخواهتان را سفارش دهید.'
                      : 'Filter by category, compare durations, and check out in seconds.'}
                  </p>
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <select
                    aria-label={isFa ? 'مرتب‌سازی' : 'Sort by'}
                    className="vg-es-sort-select"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                  >
                    <option value="popular">{isFa ? 'پرفروش‌ترین' : 'Most Popular'}</option>
                    <option value="price_asc">{isFa ? 'ارزان‌ترین' : 'Price: Low to High'}</option>
                    <option value="price_desc">{isFa ? 'گران‌ترین' : 'Price: High to Low'}</option>
                    <option value="rating">{isFa ? 'بالاترین امتیاز' : 'Top Rated'}</option>
                  </select>
                </div>
              </div>

              {/* Category Filter Pills with Product Counts */}
              <div className="vg-es-filter-bar">
                <div className="vg-es-cat-pills">
                  <button
                    type="button"
                    className={`vg-es-cat-pill${activeCategory === 'all' ? ' on' : ''}`}
                    onClick={() => setActiveCategory('all')}
                  >
                    <span>{isFa ? 'همه دسته‌ها' : 'All'}</span>
                    <span className="cnt">({initialCatalog.products.length})</span>
                  </button>
                  {initialCatalog.categories.map((c) => (
                    <button
                      key={c.slug}
                      type="button"
                      className={`vg-es-cat-pill${activeCategory === c.slug ? ' on' : ''}`}
                      onClick={() => setActiveCategory(c.slug)}
                    >
                      <span>{isFa ? c.titleFa : c.titleEn}</span>
                      <span className="cnt">({c.productCount})</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* 3-Column Studio Product Grid */}
              <div className="vg-es-grid">
                {filteredProducts.map((p) => (
                  <article key={p.slug} className="vg-es-card">
                    <div onClick={() => openQuickCheckout(p)} style={{ cursor: 'pointer' }}>
                      <ShopProductCover product={p} variant="web" edition={edition} />
                    </div>
                    <div className="vg-es-card-body">
                      <Link href={`/shop/p/${p.slug}`} className="vg-es-card-title">
                        {isFa ? p.titleFa : p.titleEn}
                      </Link>
                      <p className="vg-es-card-sub">{isFa ? p.subtitleFa : p.subtitleEn}</p>

                      {/* Inline Plan Tags */}
                      <div className="vg-es-card-plans">
                        {p.variants.slice(0, 3).map((v) => (
                          <button
                            key={v.id}
                            type="button"
                            className="vg-es-plan-tag"
                            style={{ cursor: 'pointer' }}
                            onClick={() => openQuickCheckout(p, v)}
                          >
                            {isFa ? v.durationLabelFa : v.durationLabelEn} ·{' '}
                            {isFa ? formatIrt(v.resolvedIrt, 'fa').replace(' تومان', ' ت') : formatUsdMicros(v.priceUsdMicros)}
                          </button>
                        ))}
                      </div>

                      <div className="vg-es-card-foot">
                        <div className="vg-es-price-col">
                          <span className="vg-es-price-main">{formatProductPriceRange(p, edition)}</span>
                          <span className="vg-es-price-sub">
                            {isFa ? `${p.soldCount} خرید موفق` : `${p.soldCount} completed orders`}
                          </span>
                        </div>
                        <button
                          type="button"
                          className="vg-es-btn-primary"
                          style={{ height: 36, padding: '0 14px', fontSize: 12.5 }}
                          onClick={() => openQuickCheckout(p)}
                        >
                          {isFa ? 'مشاهده و خرید' : 'Select Plan'}
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </section>

          {/* Telegram Mini App & Task-to-Earn Callout Band */}
          <section className="vg-es-section" style={{ background: 'var(--sh-bg-2)' }}>
            <div
              className="vg-es-wrap"
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                gap: 28,
                alignItems: 'center',
              }}
            >
              <div>
                <h2 style={{ margin: 0, fontSize: 24, fontWeight: 800 }}>
                  {isFa ? 'خرید سریع‌تر و کسب موجودی رایگان در مینی‌اپ تلگرام' : 'Faster Checkout & Free Credit in Telegram Mini App'}
                </h2>
                <p style={{ margin: '10px 0 0', fontSize: 14, color: 'var(--sh-muted)', lineHeight: 1.75 }}>
                  {isFa
                    ? 'در ربات تلگرام ویگاس، بدون نیاز به رمز عبور وارد شوید، با چک‌این روزانه و دعوت دوستان موجودی رایگان بگیرید و وضعیت تحویل سفارش‌ها را لحظه‌ای در تلگرام دریافت کنید.'
                    : 'Zero passwords, native Telegram Stars checkout, daily check-in streaks, referral commissions, and instant delivery DMs right inside Telegram.'}
                </p>
              </div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                <button type="button" className="vg-es-btn-ghost" style={{ height: 44 }} onClick={() => setDrawer('tasks')}>
                  <Icon name="spark" size={15} style={{ color: 'var(--sh-gold)' }} />
                  <span>{isFa ? 'مشاهده تسک‌ها و پاداش' : 'View Earn Tasks'}</span>
                </button>
                <a
                  href={`https://t.me/${settings.botUsername}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="vg-es-btn-primary"
                  style={{ height: 44 }}
                >
                  <Icon name="send" size={15} />
                  <span>{isFa ? `ورود به ربات @${settings.botUsername}` : `Open @${settings.botUsername}`}</span>
                </a>
              </div>
            </div>
          </section>

          {/* FAQ Accordion Section */}
          <section id="faq" className="vg-es-section">
            <div className="vg-es-wrap" style={{ maxWidth: 880 }}>
              <div className="vg-es-sec-top">
                <div>
                  <h2>{isFa ? 'پرسش‌های متداول' : 'Frequently Asked Questions'}</h2>
                  <p>{isFa ? 'پاسخ سریع به سوالات درباره تحویل، گارانتی و پرداخت.' : 'Quick answers on delivery speed, warranties, and payments.'}</p>
                </div>
              </div>
              <div className="vg-what-list">
                {SHOP_FAQS.map((f, idx) => {
                  const isOpen = openFaq === idx;
                  return (
                    <div key={f.qFa} style={{ borderTop: idx > 0 ? '1px solid var(--sh-border)' : undefined }}>
                      <button
                        type="button"
                        onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                        style={{
                          width: '100%',
                          padding: '16px 18px',
                          background: 'transparent',
                          border: 0,
                          color: 'var(--sh-ink)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 12,
                          textAlign: 'start',
                          fontSize: 14.5,
                          fontWeight: 700,
                          cursor: 'pointer',
                          fontFamily: 'inherit',
                        }}
                      >
                        <span>{isFa ? f.qFa : f.qEn}</span>
                        <Icon
                          name="chevDown"
                          size={16}
                          style={{
                            color: 'var(--sh-muted)',
                            transform: isOpen ? 'rotate(180deg)' : undefined,
                            transition: 'transform 0.16s ease',
                            flexShrink: 0,
                          }}
                        />
                      </button>
                      {isOpen && (
                        <div style={{ padding: '0 18px 16px', fontSize: 13.5, color: 'var(--sh-muted)', lineHeight: 1.8 }}>
                          {isFa ? f.aFa : f.aEn}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        </>
      )}

      {/* Full 4-Column Storefront Footer */}
      <footer className="vg-es-footer">
        <div className="vg-es-wrap">
          <div className="vg-es-footer-grid">
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--sh-ink)', marginBottom: 10 }}>
                <LogoMark size={24} />
                <strong style={{ fontSize: 16 }}>{isFa ? settings.shopNameFa : settings.shopNameEn}</strong>
              </div>
              <p style={{ margin: 0, lineHeight: 1.75, maxWidth: 320 }}>
                {isFa
                  ? 'مرجع تخصصی خرید اشتراک‌های اورجینال هوش مصنوعی، شارژ اعتبار API ویگاس، تلگرام پریمیوم و لایسنس نرم‌افزار با تحویل سریع و گارانتی.'
                  : 'Official storefront for frontier AI subscriptions, Vigas Unified API credits, Telegram Premium & digital licenses.'}
              </p>
            </div>

            <div>
              <h4>{isFa ? 'دسته‌بندی‌ها' : 'Categories'}</h4>
              <ul>
                {initialCatalog.categories.slice(0, 5).map((c) => (
                  <li key={c.slug}>
                    <button
                      type="button"
                      onClick={() => jumpToCategory(c.slug)}
                      style={{ background: 'none', border: 0, padding: 0, color: 'inherit', cursor: 'pointer', fontFamily: 'inherit', fontSize: 13 }}
                    >
                      {isFa ? c.titleFa : c.titleEn}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h4>{isFa ? 'پلتفرم ویگاس' : 'Vigas Platform'}</h4>
              <ul>
                <li><Link href="/chat">{isFa ? 'چت رایگان هوش مصنوعی' : 'AI Chat'}</Link></li>
                <li><Link href="/models">{isFa ? 'مدل‌ها و تعرفه API' : 'Models & API Pricing'}</Link></li>
                <li><Link href="/leaderboard">{isFa ? 'بنچمارک و لیدربورد' : 'Benchmarks'}</Link></li>
                <li><Link href="/tools">{isFa ? 'دایرکتوری ابزارها' : 'AI Tools'}</Link></li>
                <li><Link href="/dashboard">{isFa ? 'پنل کلید API' : 'API Dashboard'}</Link></li>
              </ul>
            </div>

            <div>
              <h4>{isFa ? 'پشتیبانی و تلگرام' : 'Support & Telegram'}</h4>
              <ul>
                <li>
                  <a href={`https://t.me/${settings.botUsername}`} target="_blank" rel="noopener noreferrer">
                    {isFa ? 'مینی‌اپ فروشگاه' : 'Telegram Mini App'} (@{settings.botUsername})
                  </a>
                </li>
                <li>
                  <a href={`https://t.me/${settings.supportUsername}`} target="_blank" rel="noopener noreferrer">
                    {isFa ? 'پشتیبانی ۲۴ ساعته' : '24/7 Support'} (@{settings.supportUsername})
                  </a>
                </li>
                <li>
                  <a href={settings.channelUrl || `https://t.me/${settings.channelUsername}`} target="_blank" rel="noopener noreferrer">
                    {isFa ? 'کانال اطلاع‌رسانی' : 'Official Channel'}
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, paddingTop: 20, fontSize: 12 }}>
            <span>© 2026 Vigas Store · shop.vigas.app</span>
            <span dir="ltr">AvexPay · OxaPay · Telegram Stars · Bank Card</span>
          </div>
        </div>
      </footer>

      {/* ═════════════════════════════════════════════════════════════════════
          SLIDE-OVER DRAWER (Checkout / Orders / Tasks)
          ═════════════════════════════════════════════════════════════════════ */}
      {drawer !== 'none' && (
        <div
          className="vg-drawer-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDrawer('none');
          }}
        >
          <aside className="vg-drawer-panel" role="dialog" aria-modal="true">
            <div className="vg-drawer-head">
              <strong style={{ fontSize: 16 }}>
                {drawer === 'checkout' && activeProduct
                  ? isFa
                    ? activeProduct.titleFa
                    : activeProduct.titleEn
                  : drawer === 'orders'
                    ? isFa
                      ? 'سفارش‌های من'
                      : 'My Orders'
                    : isFa
                      ? 'تسک‌ها و کسب موجودی رایگان'
                      : 'Tasks & Earn Bonus'}
              </strong>
              <button type="button" className="vg-es-btn-ghost" style={{ height: 34, padding: '0 10px' }} onClick={() => setDrawer('none')}>
                <Icon name="x" size={15} />
              </button>
            </div>

            <div className="vg-drawer-body">
              {drawer === 'checkout' && activeProduct && (
                <>
                  <ShopProductCover product={activeProduct} variant="detail" edition={edition} style={{ height: 152 }} />
                  <p style={{ margin: 0, fontSize: 13, color: 'var(--sh-muted)', lineHeight: 1.65 }}>
                    {isFa ? activeProduct.descriptionFa : activeProduct.descriptionEn}
                  </p>
                  {renderCheckoutForm(activeProduct)}
                  <Link
                    href={`/shop/p/${activeProduct.slug}`}
                    className="vg-es-btn-ghost"
                    style={{ justifyContent: 'center' }}
                    onClick={() => setDrawer('none')}
                  >
                    {isFa ? 'مشاهده صفحه کامل محصول و جزئیات گارانتی' : 'Open Full Product Page'}
                  </Link>
                </>
              )}

              {drawer === 'orders' &&
                (boot?.orders.length ? (
                  boot.orders.map((ord) => (
                    <div key={ord.id} className="vg-sh-panel">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <code style={{ fontSize: 12, color: 'var(--sh-muted)' }}>{ord.id}</code>
                        <span className={`vg-status-pill ${ord.status}`}>{ord.status}</span>
                      </div>
                      <strong style={{ fontSize: 14 }}>{isFa ? ord.titleFa : ord.titleEn}</strong>
                      <div style={{ fontSize: 12.5, color: 'var(--sh-muted)' }}>
                        {formatShopMoney(ord.subtotal, ord.currency, edition)} · {ord.paymentMethod.toUpperCase()}
                      </div>
                      {ord.deliveryPayload && (
                        <pre
                          style={{
                            margin: 0,
                            background: 'rgba(34,197,94,0.1)',
                            border: '1px solid rgba(34,197,94,0.28)',
                            borderRadius: 10,
                            padding: 10,
                            whiteSpace: 'pre-wrap',
                            fontSize: 12,
                          }}
                        >
                          {ord.deliveryPayload}
                        </pre>
                      )}
                      {ord.status === 'awaiting_payment' && ord.paymentMethod === 'card' && (
                        <button type="button" className="vg-es-btn-primary" onClick={() => setReceiptOrder(ord)}>
                          {isFa ? 'ثبت رسید کارت‌به‌کارت' : 'Submit Bank Receipt'}
                        </button>
                      )}
                    </div>
                  ))
                ) : (
                  <div className="vg-sh-panel" style={{ textAlign: 'center', padding: 32 }}>
                    <div style={{ color: 'var(--sh-muted)', fontSize: 13.5 }}>
                      {isFa ? 'هنوز سفارشی ثبت نکرده‌اید.' : 'You have no orders yet.'}
                    </div>
                  </div>
                ))}

              {drawer === 'tasks' && (
                <>
                  <div className="vg-sh-panel">
                    <div style={{ fontSize: 12, color: 'var(--sh-gold)', fontWeight: 700 }}>
                      {isFa ? 'موجودی پاداش شما' : 'Your Earned Bonus'}
                    </div>
                    <div style={{ fontSize: 24, fontWeight: 800 }}>
                      {boot
                        ? isFa
                          ? formatIrt(boot.user.wallet.bonusIrt, 'fa')
                          : formatUsdMicros(boot.user.wallet.bonusUsdMicros)
                        : '0'}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--sh-muted)' }}>
                      {isFa
                        ? `قابل مصرف تا ${settings.maxBonusPct}٪ مبلغ هر سفارش در وب و تلگرام.`
                        : `Redeemable up to ${settings.maxBonusPct}% of every order on web & Telegram.`}
                    </div>
                  </div>
                  {(boot?.tasks ?? []).map((t) => (
                    <div key={t.id} className="vg-sh-panel">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                        <div>
                          <strong style={{ fontSize: 13.5 }}>{isFa ? t.titleFa : t.titleEn}</strong>
                          <div style={{ fontSize: 12, color: 'var(--sh-muted)', marginTop: 2 }}>
                            {isFa ? t.descriptionFa : t.descriptionEn}
                          </div>
                        </div>
                        {t.claimed ? (
                          <span className="vg-gate-joined">
                            <Icon name="check" size={14} />
                            {isFa ? 'دریافت شد' : 'Claimed'}
                          </span>
                        ) : (
                          <button
                            type="button"
                            className="vg-es-btn-primary"
                            style={{ height: 34, padding: '0 12px', fontSize: 12, flexShrink: 0 }}
                            disabled={!t.canClaim}
                            onClick={() => handleClaimTask(t)}
                          >
                            +{isFa ? formatIrt(t.rewardIrt, 'fa').replace(' تومان', ' ت') : formatUsdMicros(t.rewardUsdMicros)}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Card-to-Card Receipt Modal */}
      {receiptOrder && (
        <div className="vg-drawer-backdrop" style={{ justifyContent: 'center', alignItems: 'center', padding: 16 }}>
          <div className="vg-pdp-card" style={{ width: 'min(440px, 100%)', background: '#11141c' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: 16 }}>پرداخت کارت‌به‌کارت — {receiptOrder.id}</strong>
              <button type="button" className="vg-es-btn-ghost" style={{ height: 32, padding: '0 9px' }} onClick={() => setReceiptOrder(null)}>
                <Icon name="x" size={14} />
              </button>
            </div>
            <div style={{ fontSize: 13, color: 'var(--sh-muted)', lineHeight: 1.7 }}>
              مبلغ <strong style={{ color: '#fff' }}>{formatIrt(receiptOrder.payableIrt, 'fa')}</strong> را به شماره کارت زیر واریز و کد پیگیری را ثبت کنید:
            </div>
            <div
              style={{
                background: 'rgba(255,255,255,0.035)',
                border: '1px solid var(--sh-border-strong)',
                borderRadius: 12,
                padding: 14,
                textAlign: 'center',
              }}
            >
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: 18, fontWeight: 800, letterSpacing: '0.06em' }} dir="ltr">
                {settings.cardNumber}
              </div>
              <div style={{ fontSize: 12, color: 'var(--sh-gold)', marginTop: 4 }}>
                {settings.cardHolder} · {settings.bankName}
              </div>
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
            <button type="button" className="vg-es-btn-primary" style={{ height: 44 }} disabled={submitting} onClick={handleSubmitReceipt}>
              ثبت رسید و ارسال برای تایید
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
