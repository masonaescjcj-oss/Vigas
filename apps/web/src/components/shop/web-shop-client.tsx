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
    qFa: 'تحویل اشتراک‌ها و اعتبار API چقدر طول می‌کشد؟',
    aFa: 'بسته‌های اعتبار API ویگاس و محصولات انبار خودکار (مثل لینکدین، ایرتیبل و گیفت‌کارت‌ها) بلافاصله و در کمتر از ۵ ثانیه پس از پرداخت تحویل داده می‌شوند. اشتراک‌های فعال‌سازی روی ایمیل شخصی معمولاً بین ۵ تا ۴۵ دقیقه فعال می‌گردند.',
    qEn: 'How fast is delivery after checkout?',
    aEn: 'Vigas API Credits and auto-stock items (LinkedIn, Airtable, Gift Cards) deliver automatically within 5 seconds. Custom email upgrades typically complete in 5–45 minutes.',
  },
  {
    qFa: 'روش‌های پرداخت در ویگاس استور چیست؟',
    aFa: 'در نسخه فارسی می‌توانید با کارت‌به‌کارت ریالی، رمزارز (USDT/TON از طریق AvexPay و OxaPay) یا کیف‌پول پرداخت کنید. در نسخه انگلیسی پرداخت دلاری از طریق AvexPay، OxaPay و Telegram Stars فعال است.',
    qEn: 'Which payment methods are supported?',
    aEn: 'Pay via AvexPay (USDT, TON, BTC, Cards), OxaPay crypto, Telegram Stars (inside our Telegram Mini App), store wallet balance, or Iranian card-to-card in the Persian edition.',
  },
  {
    qFa: 'چطور با تسک‌ها و دعوت دوستان موجودی رایگان بگیریم؟',
    aFa: 'از بخش «تسک‌ها و پاداش» در همین صفحه یا در ربات تلگرام ویگاس، چک‌این روزانه و تسک‌ها را انجام دهید تا موجودی هدیه بگیرید و تا ۳۰٪ مبلغ سفارش‌ها را رایگان پرداخت کنید.',
    qEn: 'How does Task-to-Earn & Referral credit work?',
    aEn: 'Complete daily check-ins, social tasks, and invite friends to earn store bonus credit covering up to 30% of every order plus 5% commission on invited friends’ first purchase.',
  },
  {
    qFa: 'آیا محصولات دارای گارانتی هستند؟',
    aFa: 'بله، تمامی اشتراک‌ها اورجینال هستند و مدت گارانتی دقیق هر محصول روی صفحه آن درج شده است. در صورت بروز هرگونه مشکل طی دوره گارانتی، تعویض فوری یا بازگشت وجه انجام می‌شود.',
    qEn: 'Do subscriptions include a warranty?',
    aEn: 'Yes — every subscription is genuine and lists its exact warranty coverage right on the product page, backed by 24/7 Telegram support.',
  },
];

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
  const [drawer, setDrawer] = useState<'none' | 'orders' | 'tasks'>('none');

  // Product modal checkout state
  const [activeProduct, setActiveProduct] = useState<ShopProductView | null>(() =>
    initialProductSlug ? initialCatalog.products.find((p) => p.slug === initialProductSlug) ?? null : null,
  );
  const [selectedVariant, setSelectedVariant] = useState<ShopVariantView | null>(() => {
    const p = initialProductSlug ? initialCatalog.products.find((x) => x.slug === initialProductSlug) : null;
    return p?.variants[0] ?? null;
  });
  const [qty, setQty] = useState(1);
  const [customerInput, setCustomerInput] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discount: number } | null>(null);
  const [useBonus, setUseBonus] = useState(true);
  const [payMethod, setPayMethod] = useState<ShopPaymentMethod>(initialEdition === 'fa' ? 'card' : 'avexpay');
  const [submitting, setSubmitting] = useState(false);
  const [receiptOrder, setReceiptOrder] = useState<ShopOrderView | null>(null);
  const [receiptRef, setReceiptRef] = useState('');
  const [receiptLast4, setReceiptLast4] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const isFa = edition === 'fa';
  const currency = isFa ? 'irt' : 'usd';
  const settings = initialCatalog.settings;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3200);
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
        if (!ed) setEdition(json.user.edition);
      }
      if (params.get('checkout') === 'success') {
        showToast('✅ پرداخت شما با موفقیت ثبت و بررسی شد!');
        setDrawer('orders');
      }
    } catch {
      // keep static catalog rendered
    }
  }, [showToast]);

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

  const openProduct = (p: ShopProductView) => {
    setActiveProduct(p);
    setSelectedVariant(p.variants[0] ?? null);
    setQty(1);
    setCustomerInput(p.slug === 'vigas-api-credit' && boot?.user.email ? boot.user.email : '');
    setCouponInput('');
    setAppliedCoupon(null);
    setUseBonus(true);
  };

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return initialCatalog.products.filter((p) => {
      if (activeCategory !== 'all' && p.categorySlug !== activeCategory) return false;
      if (!q) return true;
      return `${p.titleFa} ${p.titleEn} ${p.brand} ${p.subtitleFa} ${p.subtitleEn}`.toLowerCase().includes(q);
    });
  }, [initialCatalog.products, activeCategory, search]);

  const bestsellers = useMemo(
    () => [...initialCatalog.products].sort((a, b) => b.soldCount - a.soldCount).slice(0, 4),
    [initialCatalog.products],
  );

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
      showToast(json.error?.message || (isFa ? 'کد تخفیف معتبر نیست' : 'Invalid coupon'));
      return;
    }
    setAppliedCoupon({ code: json.code, discount: Number(json.discount ?? 0) });
    showToast(isFa ? `✅ کد ${json.code} اعمال شد` : `✅ Coupon ${json.code} applied`);
  };

  const handlePlaceOrder = async () => {
    if (!activeProduct || !selectedVariant) return;
    if (activeProduct.requiresInput && !customerInput.trim()) {
      showToast(isFa ? `لطفاً ${activeProduct.inputLabelFa} را وارد کنید` : `Please fill in ${activeProduct.inputLabelEn}`);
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
          returnPath: '/shop',
        }),
      });
      const json = (await res.json()) as {
        order?: ShopOrderView;
        mode?: string;
        checkoutUrl?: string;
        error?: { message?: string };
      };
      if (!res.ok || !json.order) {
        showToast(json.error?.message || (isFa ? 'خطا در ثبت سفارش' : 'Order failed'));
        return;
      }
      setActiveProduct(null);
      await refreshBoot(edition);
      if (json.mode === 'instant') {
        setDrawer('orders');
        showToast(isFa ? '✅ سفارش شما با موفقیت تکمیل شد!' : '✅ Order completed!');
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
        showToast(isFa ? 'خطا در ثبت رسید' : 'Could not submit receipt');
        return;
      }
      setReceiptOrder(null);
      setDrawer('orders');
      showToast(isFa ? '✅ رسید شما ثبت شد و به زودی تایید می‌شود' : '✅ Receipt submitted');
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
    const json = (await res.json()) as { awardedAmount?: number; error?: { message?: string } };
    if (!res.ok) {
      showToast(json.error?.message || (isFa ? 'امکان دریافت پاداش وجود ندارد' : 'Could not claim'));
      return;
    }
    showToast(isFa ? '🎁 پاداش به کیف‌پول شما اضافه شد!' : '🎁 Bonus added to wallet!');
    await refreshBoot(edition);
  };

  return (
    <div className="vg-tg-root" dir={isFa ? 'rtl' : 'ltr'} lang={edition} style={{ minHeight: '100dvh' }}>
      {toast && <div className="vg-toast">{toast}</div>}

      {/* Top Promo Ribbon (PremStore inspired) */}
      {settings.promoCode && (
        <div
          style={{
            background: 'linear-gradient(90deg, #ff6a1a, #d9480f)',
            color: '#fff',
            padding: '8px 16px',
            fontSize: 13,
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
            flexWrap: 'wrap',
            textAlign: 'center',
          }}
        >
          <span>{isFa ? settings.promoBannerFa : settings.promoBannerEn}</span>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(settings.promoCode).catch(() => undefined);
              showToast(isFa ? 'کد تخفیف کپی شد!' : 'Promo code copied!');
            }}
            style={{
              background: 'rgba(0,0,0,0.28)',
              color: '#fff',
              border: '1px solid rgba(255,255,255,0.35)',
              borderRadius: 999,
              padding: '3px 11px',
              fontFamily: 'var(--font-mono)',
              fontWeight: 800,
              cursor: 'pointer',
            }}
          >
            {settings.promoCode}
          </button>
        </div>
      )}

      {/* Storefront Header */}
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 30,
          background: 'rgba(11,12,16,0.9)',
          backdropFilter: 'blur(18px)',
          borderBottom: '1px solid rgba(255,255,255,0.08)',
        }}
      >
        <div
          style={{
            maxWidth: 1200,
            margin: '0 auto',
            padding: '12px 18px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <Link href="/shop" className="vg-sh-brand" style={{ textDecoration: 'none', color: 'inherit' }}>
              <div className="vg-sh-brand-badge">
                <LogoMark size={20} />
              </div>
              <div className="vg-sh-brand-txt">
                <span className="vg-sh-brand-name">{isFa ? settings.shopNameFa : settings.shopNameEn}</span>
                <span className="vg-sh-brand-sub">SHOP.VIGAS.APP</span>
              </div>
            </Link>
            <Link href={isFa ? '/fa' : '/'} className="vg-sh-pill-btn" style={{ textDecoration: 'none' }}>
              {isFa ? 'پلتفرم اصلی ویگاس' : 'Vigas Platform'}
            </Link>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="vg-sh-pill-btn" onClick={() => switchEdition(isFa ? 'en' : 'fa')}>
              <Icon name="globe" size={13} />
              <span>{isFa ? '🇮🇷 تومان (FA)' : '🌍 USD (EN)'}</span>
            </button>
            <button type="button" className="vg-sh-pill-btn" onClick={() => setDrawer(drawer === 'tasks' ? 'none' : 'tasks')}>
              <Icon name="spark" size={13} />
              <span>{isFa ? 'تسک و پاداش' : 'Tasks & Earn'}</span>
            </button>
            <button type="button" className="vg-sh-pill-btn wallet" onClick={() => setDrawer(drawer === 'orders' ? 'none' : 'orders')}>
              <Icon name="briefcase" size={13} />
              <span>
                {isFa ? 'سفارش‌ها' : 'Orders'} ({boot?.orders.length ?? 0})
              </span>
            </button>
            <a
              href={`https://t.me/${settings.botUsername}`}
              target="_blank"
              rel="noopener noreferrer"
              className="vg-gold-pill"
            >
              <Icon name="send" size={13} />
              <span>{isFa ? 'مینی‌اپ تلگرام' : 'Telegram Bot'}</span>
            </a>
          </div>
        </div>
      </header>

      <main style={{ maxWidth: 1200, margin: '0 auto', padding: '28px 18px 80px', display: 'flex', flexDirection: 'column', gap: 36 }}>
        {/* Hero Band (PremStore + Vigas Obsidian) */}
        <section
          style={{
            borderRadius: 28,
            padding: '34px 26px',
            background:
              'radial-gradient(520px 300px at 80% 10%, rgba(255,106,26,0.22), transparent 68%), radial-gradient(420px 260px at 15% 90%, rgba(230,198,135,0.14), transparent 70%), #13161e',
            border: '1px solid rgba(255,255,255,0.09)',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
            gap: 26,
            alignItems: 'center',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <span className="vg-sh-pill-btn wallet" style={{ alignSelf: 'flex-start' }}>
              <Icon name="verified" size={13} />
              <span>{isFa ? 'فروشگاه رسمی اشتراک هوش مصنوعی و API ویگاس' : 'Official Vigas AI Subscriptions & API Store'}</span>
            </span>
            <h1 style={{ margin: 0, fontSize: 'clamp(28px, 4vw, 42px)', fontWeight: 800, lineHeight: 1.2 }}>
              {isFa
                ? 'اشتراک هوش مصنوعی، سریع، اورجینال و بی‌دردسر'
                : 'AI Subscriptions & Unified API Credits — Instant & Verified'}
            </h1>
            <p style={{ margin: 0, fontSize: 15, color: 'var(--sh-muted)', lineHeight: 1.7 }}>
              {isFa
                ? 'ChatGPT Plus، Claude Pro، Gemini Pro، Cursor، تلگرام پریمیوم و شارژ آنی API ویگاس با پرداخت ریالی (کارت‌به‌کارت) یا رمزارز (AvexPay / OxaPay) و گارانتی کامل.'
                : 'ChatGPT Plus, Claude Pro, Gemini AI Pro, Cursor, LinkedIn Premium, Telegram Stars & Vigas API Credits — pay with AvexPay, OxaPay, or store balance.'}
            </p>
            <label className="vg-sh-search" style={{ maxWidth: 520 }}>
              <Icon name="search" size={18} />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={isFa ? 'جستجوی محصول، مثلاً ChatGPT، Claude، جمنای…' : 'Search products, e.g. ChatGPT, Claude, Gemini…'}
              />
            </label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', fontSize: 12.5, color: 'var(--sh-muted)' }}>
              <span>{isFa ? 'محبوب:' : 'Popular:'}</span>
              {['ChatGPT', 'Claude', 'Gemini', 'Vigas', 'Telegram', 'LinkedIn'].map((tag) => (
                <button key={tag} type="button" className="vg-sh-pill-btn" onClick={() => setSearch(tag)}>
                  {tag}
                </button>
              ))}
            </div>
          </div>

          {/* Top 4 Bestsellers Card (PremStore inspired) */}
          <div className="vg-sh-panel" style={{ background: 'rgba(11,12,16,0.72)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: 15 }}>🔥 {isFa ? 'پرفروش‌ترین‌های هفته' : 'Top Bestsellers'}</strong>
              <span style={{ fontSize: 12, color: 'var(--sh-gold)' }}>
                {isFa ? 'تحویل فوری' : 'Fast delivery'}
              </span>
            </div>
            {bestsellers.map((p, idx) => (
              <button
                key={p.slug}
                type="button"
                onClick={() => openProduct(p)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  background: 'rgba(255,255,255,0.035)',
                  border: '1px solid rgba(255,255,255,0.07)',
                  borderRadius: 14,
                  padding: '10px 12px',
                  color: 'inherit',
                  cursor: 'pointer',
                  textAlign: 'start',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                  <span
                    style={{
                      width: 26,
                      height: 26,
                      borderRadius: 999,
                      background: 'rgba(255,106,26,0.18)',
                      color: '#ff8a4c',
                      fontWeight: 800,
                      fontSize: 12,
                      display: 'grid',
                      placeItems: 'center',
                      flexShrink: 0,
                    }}
                  >
                    {idx + 1}
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: 13.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {isFa ? p.titleFa : p.titleEn}
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--sh-muted)' }}>{p.brand}</div>
                  </div>
                </div>
                <strong style={{ fontSize: 13, color: 'var(--sh-gold)', flexShrink: 0 }}>
                  {formatProductPriceRange(p, edition)}
                </strong>
              </button>
            ))}
          </div>
        </section>

        {/* Trust Row */}
        <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
          {[
            { icon: 'bolt', faT: 'تحویل سریع و اتوماتیک', faD: 'کدهای انبار و API زیر ۵ ثانیه', enT: 'Instant Delivery', enD: 'API credits & stock codes in <5s' },
            { icon: 'verified', faT: 'محصولات اورجینال + گارانتی', faD: 'ضمانت تعویض تا آخرین روز اشتراک', enT: '100% Genuine Warranty', enD: 'Guaranteed full subscription period' },
            { icon: 'shield', faT: 'پرداخت ریالی و کریپتو', faD: 'کارت‌به‌کارت، AvexPay و OxaPay', enT: 'Global & Local Checkout', enD: 'AvexPay, OxaPay, Stars & Wallet' },
            { icon: 'spark', faT: 'تسک و کسب موجودی رایگان', faD: 'تا ۳۰٪ تخفیف هر خرید با پاداش‌ها', enT: 'Task-to-Earn Bonus', enD: 'Cover up to 30% with earned credit' },
          ].map((item) => (
            <div key={item.faT} className="vg-sh-panel" style={{ gap: 6 }}>
              <Icon name={item.icon as 'bolt'} size={18} style={{ color: 'var(--sh-orange)' }} />
              <strong style={{ fontSize: 14 }}>{isFa ? item.faT : item.enT}</strong>
              <span style={{ fontSize: 12.5, color: 'var(--sh-muted)' }}>{isFa ? item.faD : item.enD}</span>
            </div>
          ))}
        </section>

        {/* Categories Grid with Counts (PremStore inspired) */}
        <section style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="vg-sh-sec-head">
            <h2 style={{ fontSize: 20 }}>{isFa ? 'خرید بر اساس دسته‌بندی' : 'Browse by Category'}</h2>
            <button type="button" className="vg-sh-pill-btn" onClick={() => setActiveCategory('all')}>
              {isFa ? 'همه محصولات' : 'All products'}
            </button>
          </div>
          <div className="vg-wshop-cats">
            <button
              type="button"
              className={`vg-pay-opt${activeCategory === 'all' ? ' on' : ''}`}
              onClick={() => setActiveCategory('all')}
            >
              <strong style={{ fontSize: 14 }}>{isFa ? 'همه دسته‌ها' : 'All Categories'}</strong>
              <span style={{ fontSize: 12, color: 'var(--sh-muted)' }}>
                {initialCatalog.products.length} {isFa ? 'محصول' : 'products'}
              </span>
            </button>
            {initialCatalog.categories.map((c) => (
              <button
                key={c.slug}
                type="button"
                className={`vg-pay-opt${activeCategory === c.slug ? ' on' : ''}`}
                onClick={() => setActiveCategory(c.slug)}
              >
                <strong style={{ fontSize: 14 }}>{isFa ? c.titleFa : c.titleEn}</strong>
                <span style={{ fontSize: 12, color: 'var(--sh-muted)' }}>
                  {c.productCount} {isFa ? 'محصول' : 'products'}
                </span>
              </button>
            ))}
          </div>
        </section>

        {/* Full Product Catalog Grid */}
        <section style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="vg-sh-sec-head">
            <h2 style={{ fontSize: 22 }}>{isFa ? 'همه اشتراک‌ها و محصولات' : 'All Subscriptions & Products'}</h2>
            <span>
              {filteredProducts.length} {isFa ? 'محصول' : 'items'}
            </span>
          </div>
          <div className="vg-wshop-grid">
            {filteredProducts.map((p) => (
              <div key={p.slug} className="vg-sh-card" style={{ cursor: 'default' }}>
                <div onClick={() => openProduct(p)} style={{ cursor: 'pointer' }}>
                  <ShopProductCover product={p} variant="grid" edition={edition} style={{ height: 132 }} />
                </div>
                <div className="vg-sh-card-body" style={{ padding: 14, gap: 10 }}>
                  <Link
                    href={`/shop/p/${p.slug}`}
                    style={{ textDecoration: 'none', color: 'inherit', fontWeight: 800, fontSize: 14.5, lineHeight: 1.45 }}
                  >
                    {isFa ? p.titleFa : p.titleEn}
                  </Link>
                  <p style={{ margin: 0, fontSize: 12, color: 'var(--sh-muted)', lineHeight: 1.55, flex: 1 }}>
                    {isFa ? p.subtitleFa : p.subtitleEn}
                  </p>
                  <div className="vg-sh-card-foot" style={{ paddingTop: 6, borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                    <span className="vg-sh-card-price" style={{ color: 'var(--sh-gold)', fontSize: 14.5 }}>
                      {formatProductPriceRange(p, edition)}
                    </span>
                    <button type="button" className="vg-gold-pill" style={{ padding: '6px 12px', fontSize: 12 }} onClick={() => openProduct(p)}>
                      {isFa ? 'خرید سریع' : 'Buy'}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* FAQ Section (PremStore SEO pattern) */}
        <section style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h2 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>
            {isFa ? 'پرسش‌های متداول خرید از ویگاس استور' : 'Frequently Asked Questions'}
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 12 }}>
            {SHOP_FAQS.map((f) => (
              <div key={f.qFa} className="vg-sh-panel">
                <strong style={{ fontSize: 14.5 }}>{isFa ? f.qFa : f.qEn}</strong>
                <p style={{ margin: 0, fontSize: 13, color: 'var(--sh-muted)', lineHeight: 1.7 }}>
                  {isFa ? f.aFa : f.aEn}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>

      {/* Orders / Tasks Quick Drawer */}
      {drawer !== 'none' && (
        <div className="vg-detail-overlay" style={{ background: 'rgba(6,8,12,0.88)', backdropFilter: 'blur(12px)' }}>
          <div className="vg-detail-inner" style={{ maxWidth: 560, paddingBottom: 40 }}>
            <div className="vg-detail-topbar">
              <strong style={{ fontSize: 18 }}>
                {drawer === 'orders' ? (isFa ? 'سفارش‌های من' : 'My Orders') : isFa ? 'تسک‌ها و دریافت پاداش' : 'Tasks & Rewards'}
              </strong>
              <button type="button" className="vg-sh-pill-btn" onClick={() => setDrawer('none')}>
                <Icon name="x" size={15} />
                <span>{isFa ? 'بستن' : 'Close'}</span>
              </button>
            </div>

            {drawer === 'orders' &&
              (boot?.orders.length ? (
                boot.orders.map((ord) => (
                  <div key={ord.id} className="vg-sh-panel">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--sh-muted)' }}>{ord.id}</span>
                      <span className={`vg-status-pill ${ord.status}`}>{ord.status}</span>
                    </div>
                    <strong>{isFa ? ord.titleFa : ord.titleEn}</strong>
                    <span style={{ fontSize: 12.5, color: 'var(--sh-muted)' }}>
                      {formatShopMoney(ord.subtotal, ord.currency, edition)} · {ord.paymentMethod.toUpperCase()}
                    </span>
                    {ord.deliveryPayload && (
                      <pre
                        style={{
                          margin: 0,
                          background: 'rgba(34,197,94,0.1)',
                          border: '1px solid rgba(34,197,94,0.3)',
                          borderRadius: 12,
                          padding: 10,
                          whiteSpace: 'pre-wrap',
                          fontSize: 12.5,
                        }}
                      >
                        {ord.deliveryPayload}
                      </pre>
                    )}
                    {ord.status === 'awaiting_payment' && ord.paymentMethod === 'card' && (
                      <button type="button" className="vg-gold-pill" onClick={() => setReceiptOrder(ord)}>
                        🧾 ثبت رسید کارت‌به‌کارت
                      </button>
                    )}
                  </div>
                ))
              ) : (
                <div className="vg-sh-panel" style={{ textAlign: 'center', padding: 30 }}>
                  {isFa ? 'هنوز سفارشی ثبت نشده است.' : 'No orders yet.'}
                </div>
              ))}

            {drawer === 'tasks' &&
              (boot?.tasks ?? []).map((t) => (
                <div key={t.id} className="vg-sh-panel">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                    <div>
                      <strong>{isFa ? t.titleFa : t.titleEn}</strong>
                      <div style={{ fontSize: 12, color: 'var(--sh-muted)' }}>{isFa ? t.descriptionFa : t.descriptionEn}</div>
                    </div>
                    {t.claimed ? (
                      <span className="vg-gate-joined">✓ {isFa ? 'دریافت شد' : 'Done'}</span>
                    ) : (
                      <button type="button" className="vg-gold-pill" disabled={!t.canClaim} onClick={() => handleClaimTask(t)}>
                        +{isFa ? formatIrt(t.rewardIrt, 'fa') : formatUsdMicros(t.rewardUsdMicros)}
                      </button>
                    )}
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* Product Checkout Modal */}
      {activeProduct && selectedVariant && quote && (
        <div
          className="vg-detail-overlay"
          style={{
            background: `radial-gradient(380px 260px at 50% 8%, ${activeProduct.brandColor}44, transparent 74%), rgba(9,11,16,0.96)`,
          }}
        >
          <div className="vg-detail-inner" style={{ maxWidth: 540 }}>
            <div className="vg-detail-topbar">
              <button type="button" className="vg-sh-pill-btn" onClick={() => setActiveProduct(null)}>
                <Icon name="x" size={15} />
                <span>{isFa ? 'بستن' : 'Close'}</span>
              </button>
              <Link href={`/shop/p/${activeProduct.slug}`} className="vg-sh-pill-btn" style={{ textDecoration: 'none' }}>
                {isFa ? 'صفحه اختصاصی محصول' : 'Full Product Page'}
              </Link>
            </div>

            <ShopProductCover product={activeProduct} variant="detail" edition={edition} />

            <div style={{ textAlign: 'center' }}>
              <h2 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>{isFa ? activeProduct.titleFa : activeProduct.titleEn}</h2>
              <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--sh-muted)' }}>
                {isFa ? activeProduct.descriptionFa : activeProduct.descriptionEn}
              </p>
            </div>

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
                        setSelectedVariant(v);
                        setAppliedCoupon(null);
                      }}
                    >
                      <span style={{ fontSize: 12.5, fontWeight: 800 }}>{isFa ? v.titleFa : v.titleEn}</span>
                      <strong style={{ fontSize: 15, color: 'var(--sh-gold)' }}>
                        {isFa ? formatIrt(v.resolvedIrt, 'fa') : formatUsdMicros(v.priceUsdMicros)}
                      </strong>
                    </button>
                  );
                })}
              </div>
            )}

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

            <div className="vg-what-list">
              {(isFa ? activeProduct.featuresFa : activeProduct.featuresEn).map((feat) => (
                <div key={feat} className="vg-what-row">
                  <Icon name="check" size={15} style={{ color: '#4ade80', flexShrink: 0, marginTop: 3 }} />
                  <span>{feat}</span>
                </div>
              ))}
            </div>

            <div className="vg-sh-panel">
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  className="vg-sh-input"
                  dir="ltr"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder={isFa ? 'کد تخفیف (VIGAS10)' : 'Promo code (VIGAS10)'}
                />
                <button type="button" className="vg-gold-pill" onClick={handleApplyCoupon}>
                  {isFa ? 'اعمال' : 'Apply'}
                </button>
              </div>
              <div className="vg-pay-grid">
                {isFa && (
                  <button type="button" className={`vg-pay-opt${payMethod === 'card' ? ' on' : ''}`} onClick={() => setPayMethod('card')}>
                    <strong>💳 کارت‌به‌کارت</strong>
                  </button>
                )}
                {(boot?.paymentCapabilities.avexpay ?? true) && (
                  <button type="button" className={`vg-pay-opt${payMethod === 'avexpay' ? ' on' : ''}`} onClick={() => setPayMethod('avexpay')}>
                    <strong>⚡ AvexPay</strong>
                  </button>
                )}
                {boot?.paymentCapabilities.oxapay && (
                  <button type="button" className={`vg-pay-opt${payMethod === 'oxapay' ? ' on' : ''}`} onClick={() => setPayMethod('oxapay')}>
                    <strong>🪙 OxaPay</strong>
                  </button>
                )}
                <button type="button" className={`vg-pay-opt${payMethod === 'wallet' ? ' on' : ''}`} onClick={() => setPayMethod('wallet')}>
                  <strong>👛 {isFa ? 'کیف‌پول' : 'Wallet'}</strong>
                </button>
              </div>
            </div>
          </div>

          <div className="vg-detail-sticky">
            <div className="vg-detail-sticky-inner" style={{ maxWidth: 540 }}>
              <button type="button" className="vg-buy-cta" disabled={submitting} onClick={handlePlaceOrder}>
                {submitting
                  ? '…'
                  : isFa
                    ? `ثبت سفارش و پرداخت ${formatIrt(quote.payable, 'fa')}`
                    : `Pay ${formatUsdMicros(quote.payable)}`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Card Receipt Modal */}
      {receiptOrder && (
        <div className="vg-detail-overlay" style={{ background: 'rgba(6,8,12,0.92)' }}>
          <div className="vg-detail-inner" style={{ justifyContent: 'center' }}>
            <div className="vg-sh-panel" style={{ gap: 14 }}>
              <strong>💳 پرداخت کارت‌به‌کارت — {receiptOrder.id}</strong>
              <div style={{ fontSize: 13, color: 'var(--sh-muted)' }}>
                مبلغ <strong style={{ color: '#fff' }}>{formatIrt(receiptOrder.payableIrt, 'fa')}</strong> به شماره کارت{' '}
                <strong dir="ltr">{settings.cardNumber}</strong> ({settings.cardHolder})
              </div>
              <input
                className="vg-sh-input"
                dir="ltr"
                value={receiptRef}
                onChange={(e) => setReceiptRef(e.target.value)}
                placeholder="شماره پیگیری تراکنش"
              />
              <input
                className="vg-sh-input"
                dir="ltr"
                maxLength={4}
                value={receiptLast4}
                onChange={(e) => setReceiptLast4(e.target.value)}
                placeholder="۴ رقم آخر کارت (اختیاری)"
              />
              <button type="button" className="vg-buy-cta" disabled={submitting} onClick={handleSubmitReceipt}>
                ✅ ثبت رسید
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
