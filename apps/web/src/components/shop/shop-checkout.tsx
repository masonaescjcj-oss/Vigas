'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  Eye,
  EyeOff,
  Gift,
  Loader2,
  QrCode,
  Sparkles,
  Tag,
  Wallet,
  X,
} from 'lucide-react';
import {
  CRYPTO_NETS,
  formatMoney,
  formatNum,
  getTelegramWebApp,
  toToman,
  tr,
  useShopStore,
  type StoreOrder,
  type StorePayMethod,
  type StorePlan,
  type StoreProduct,
} from './shop-store';
import { CopyButton, InvoiceQR, Price, ProductArt } from './shop-ui';

export function Checkout({
  mode,
  product,
  plan,
  qty = 1,
  usd,
  onClose,
  onViewOrders,
}: {
  mode: 'order' | 'topup';
  product?: StoreProduct;
  plan?: StorePlan;
  qty?: number;
  usd: number;
  onClose: () => void;
  onViewOrders?: () => void;
}) {
  const {
    lang,
    rate,
    settings,
    balanceUsd,
    coupons,
    capabilities,
    fromTelegram,
    placeOrder,
    topUpWallet,
  } = useShopStore();
  const fa = lang === 'fa';

  const [step, setStep] = useState<'method' | 'card' | 'crypto' | 'processing' | 'done'>('method');
  const [selectedCouponCode, setSelectedCouponCode] = useState<string | null>(null);
  const [manualCode, setManualCode] = useState('');
  const [customerInput, setCustomerInput] = useState('');
  const [method, setMethod] = useState<StorePayMethod>(
    mode === 'order' && balanceUsd >= usd ? 'wallet' : fa ? 'card' : 'crypto',
  );
  const [coinId, setCoinId] = useState<(typeof CRYPTO_NETS)[number]['id']>('usdt-trc');
  const [cardLast4, setCardLast4] = useState('');
  const [receiptRef, setReceiptRef] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(15 * 60);
  const [procStage, setProcStage] = useState(0);
  const [createdOrder, setCreatedOrder] = useState<StoreOrder | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const eligibleCoupons = useMemo(
    () =>
      mode === 'order'
        ? coupons.filter((c) => !c.used && (!c.cat || !product || c.cat === product.cat))
        : [],
    [coupons, mode, product],
  );

  const activeCoupon = useMemo(
    () => eligibleCoupons.find((c) => c.code === selectedCouponCode) ?? null,
    [eligibleCoupons, selectedCouponCode],
  );

  const discountPct = activeCoupon?.percent ?? (manualCode.trim().toUpperCase() === 'VIGAS10' ? 10 : 0);
  const finalUsd = Number((usd * (1 - discountPct / 100)).toFixed(2));
  const baseIrt = toToman(finalUsd, rate);
  const uniqueSuffix = useMemo(() => 147 + (Math.round(usd * 37) % 811), [usd]);
  const exactCardIrt = baseIrt + uniqueSuffix;

  const coin = CRYPTO_NETS.find((c) => c.id === coinId) ?? CRYPTO_NETS[0];
  const coinAddr =
    coin.id === 'ton' && settings.tonAddress
      ? settings.tonAddress
      : settings.usdtTrc20Address || 'TQ7mVxg3Hn9wUe2kZsYB4pRf8cLd1aKjEo';
  const coinAmount = (finalUsd * coin.rate).toFixed(coin.coin === 'USDT' ? 2 : 3);

  useEffect(() => {
    if (step !== 'card' && step !== 'crypto') return;
    const id = window.setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearInterval(id);
  }, [step]);

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  const finalizePayment = async (chosenMethod: StorePayMethod) => {
    setError(null);
    setStep('processing');
    setProcStage(0);

    const t1 = window.setTimeout(() => setProcStage(1), 450);
    const t2 = window.setTimeout(() => setProcStage(2), 950);

    if (mode === 'order' && product && plan) {
      const res = await placeOrder({
        product,
        plan,
        qty,
        method: chosenMethod,
        couponCode: activeCoupon?.code ?? (manualCode.trim() || null),
        discountPct,
        customerInput,
        cardLast4,
        paymentRef: receiptRef || (chosenMethod === 'card' ? `CARD-${cardLast4 || '0000'}` : undefined),
        returnPath: fromTelegram ? '/tg-shop' : '/shop',
      });
      window.clearTimeout(t1);
      window.clearTimeout(t2);

      if (res.redirectUrl) {
        window.location.href = res.redirectUrl;
        return;
      }
      if (res.invoiceUrl) {
        const tg = getTelegramWebApp();
        if (tg?.openInvoice) {
          tg.openInvoice(res.invoiceUrl);
        } else {
          window.open(res.invoiceUrl, '_blank', 'noopener,noreferrer');
        }
        onClose();
        return;
      }
      if (res.error) {
        setError(res.error);
        setStep('method');
        return;
      }
      setProcStage(2);
      setCreatedOrder(res.order ?? null);
      window.setTimeout(() => setStep('done'), 420);
      return;
    }

    // Wallet top-up
    const res = await topUpWallet({
      usd: finalUsd,
      method: chosenMethod === 'wallet' || chosenMethod === 'gift' ? 'card' : chosenMethod,
      cardLast4,
      paymentRef: receiptRef,
      returnPath: fromTelegram ? '/tg-shop' : '/shop',
    });
    window.clearTimeout(t1);
    window.clearTimeout(t2);

    if (res.redirectUrl) {
      window.location.href = res.redirectUrl;
      return;
    }
    if (res.invoiceUrl) {
      const tg = getTelegramWebApp();
      if (tg?.openInvoice) tg.openInvoice(res.invoiceUrl);
      else window.open(res.invoiceUrl, '_blank', 'noopener,noreferrer');
      onClose();
      return;
    }
    setProcStage(2);
    window.setTimeout(() => setStep('done'), 420);
  };

  const handleContinue = () => {
    setError(null);
    if (mode === 'order' && product?.requiresInput && !customerInput.trim()) {
      setError(fa ? `لطفاً «${tr(product.inputLabel, lang)}» را وارد کنید.` : `Please enter ${tr(product.inputLabel, lang)}.`);
      return;
    }
    if (method === 'card') {
      setStep('card');
      return;
    }
    if (method === 'crypto') {
      setStep('crypto');
      return;
    }
    void finalizePayment(method);
  };

  const BackArrow = fa ? ChevronRight : ChevronLeft;

  return (
    <div className="vgs-anim-fade" style={{ display: 'grid', gap: 14 }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {(step === 'card' || step === 'crypto') && (
            <button
              type="button"
              onClick={() => setStep('method')}
              style={{ width: 30, height: 30, borderRadius: 999, display: 'grid', placeItems: 'center', background: 'var(--vg-raised)' }}
            >
              <BackArrow size={16} />
            </button>
          )}
          <div style={{ fontSize: 16, fontWeight: 800 }}>
            {step === 'done'
              ? fa
                ? 'پرداخت تأیید شد'
                : 'Payment confirmed'
              : step === 'card'
                ? fa
                  ? 'کارت به کارت'
                  : 'Card to card'
                : step === 'crypto'
                  ? fa
                    ? 'پرداخت ارز دیجیتال'
                    : 'Crypto payment'
                  : mode === 'topup'
                    ? fa
                      ? 'شارژ کیف پول'
                      : 'Top up wallet'
                    : fa
                      ? 'تکمیل خرید'
                      : 'Checkout'}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          style={{ width: 32, height: 32, borderRadius: 999, display: 'grid', placeItems: 'center', background: 'var(--vg-raised)' }}
        >
          <X size={15} />
        </button>
      </div>

      {/* Step 1: Method & Coupon */}
      {step === 'method' && (
        <>
          {mode === 'order' && product && plan && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, borderRadius: 16, border: '1px solid var(--vg-line)', background: 'var(--vg-bg)', padding: 12 }}>
              <ProductArt p={product} size="sm" />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13.5, fontWeight: 800 }}>{tr(product.name, lang)}</div>
                <div style={{ fontSize: 11.5, color: 'var(--vg-ink-3)' }}>
                  {tr(plan.label, lang)} × {formatNum(qty, lang)}
                </div>
              </div>
              <Price usd={finalUsd} was={discountPct > 0 ? usd : undefined} style={{ fontSize: 14.5, fontWeight: 800 }} />
            </div>
          )}

          {mode === 'order' && product?.requiresInput && (
            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 6, color: 'var(--vg-ink-2)' }}>
                {tr(product.inputLabel, lang)}
              </label>
              <input
                type="text"
                value={customerInput}
                onChange={(e) => setCustomerInput(e.target.value)}
                placeholder={product.inputPlaceholder}
                style={{
                  width: '100%',
                  height: 44,
                  borderRadius: 13,
                  border: '1px solid var(--vg-line-strong)',
                  background: 'var(--vg-bg)',
                  padding: '0 13px',
                  fontSize: 13.5,
                  outline: 'none',
                }}
              />
            </div>
          )}

          {/* Earned Coupon Tickets */}
          {mode === 'order' && (
            <div style={{ display: 'grid', gap: 8 }}>
              <div className="vgs-kicker">{fa ? 'کد تخفیف' : 'Discount code'}</div>
              {eligibleCoupons.length > 0 && (
                <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 2 }} className="vgs-no-bar">
                  {eligibleCoupons.map((c) => {
                    const active = selectedCouponCode === c.code;
                    return (
                      <button
                        key={c.code}
                        type="button"
                        onClick={() => setSelectedCouponCode(active ? null : c.code)}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          borderRadius: 12,
                          border: `1px solid ${active ? 'var(--vg-accent)' : 'var(--vg-line-strong)'}`,
                          background: active ? 'color-mix(in srgb, var(--vg-accent) 14%, transparent)' : 'var(--vg-bg)',
                          color: active ? 'var(--vg-accent)' : 'var(--vg-ink)',
                          padding: '7px 11px',
                          fontSize: 12,
                          fontWeight: 700,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        <Tag size={12} />
                        <span>{c.code}</span>
                        <span style={{ opacity: 0.75 }}>−{formatNum(c.percent, lang)}٪</span>
                      </button>
                    );
                  })}
                </div>
              )}
              {!activeCoupon && (
                <input
                  type="text"
                  value={manualCode}
                  onChange={(e) => setManualCode(e.target.value.toUpperCase())}
                  placeholder={fa ? 'کد تخفیف دستی (مثلاً VIGAS10)' : 'Promo code (e.g. VIGAS10)'}
                  className="vgs-mono"
                  style={{
                    width: '100%',
                    height: 40,
                    borderRadius: 12,
                    border: '1px solid var(--vg-line)',
                    background: 'var(--vg-bg)',
                    padding: '0 12px',
                    fontSize: 12.5,
                    outline: 'none',
                  }}
                />
              )}
            </div>
          )}

          {/* Payment Method Selector */}
          <div style={{ display: 'grid', gap: 8 }}>
            <div className="vgs-kicker">{fa ? 'روش پرداخت' : 'Payment method'}</div>

            {mode === 'order' && (
              <button
                type="button"
                disabled={balanceUsd < finalUsd}
                onClick={() => setMethod('wallet')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  borderRadius: 16,
                  border: `1px solid ${method === 'wallet' ? 'var(--vg-accent)' : 'var(--vg-line)'}`,
                  background: method === 'wallet' ? 'color-mix(in srgb, var(--vg-accent) 9%, var(--vg-bg))' : 'var(--vg-bg)',
                  padding: 13,
                  textAlign: 'start',
                  opacity: balanceUsd < finalUsd ? 0.45 : 1,
                }}
              >
                <Wallet size={18} color="var(--vg-accent)" />
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 700 }}>{fa ? 'کیف پول ویگاس' : 'Vigas Wallet'}</div>
                  <div style={{ fontSize: 11.5, color: 'var(--vg-ink-3)' }}>
                    {fa ? 'موجودی:' : 'Available:'} {formatMoney(balanceUsd, lang, { rate })}
                    {balanceUsd < finalUsd ? (fa ? ' · ناکافی' : ' · Insufficient') : ''}
                  </div>
                </div>
                <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--vg-mint)' }}>{fa ? 'آنی' : 'Instant'}</span>
              </button>
            )}

            {fa && (
              <button
                type="button"
                onClick={() => setMethod('card')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  borderRadius: 16,
                  border: `1px solid ${method === 'card' ? 'var(--vg-accent)' : 'var(--vg-line)'}`,
                  background: method === 'card' ? 'color-mix(in srgb, var(--vg-accent) 9%, var(--vg-bg))' : 'var(--vg-bg)',
                  padding: 13,
                  textAlign: 'start',
                }}
              >
                <CreditCard size={18} color="var(--vg-gold)" />
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 700 }}>کارت به کارت هوشمند</div>
                  <div style={{ fontSize: 11.5, color: 'var(--vg-ink-3)' }}>مبلغ یکتا · تأیید سریع و خودکار</div>
                </div>
                <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--vg-gold)' }}>تومان</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setMethod('crypto')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                borderRadius: 16,
                border: `1px solid ${method === 'crypto' ? 'var(--vg-accent)' : 'var(--vg-line)'}`,
                background: method === 'crypto' ? 'color-mix(in srgb, var(--vg-accent) 9%, var(--vg-bg))' : 'var(--vg-bg)',
                padding: 13,
                textAlign: 'start',
              }}
            >
              <QrCode size={18} color="var(--vg-mint)" />
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 13.5, fontWeight: 700 }}>{fa ? 'ارز دیجیتال (USDT · TON · TRX)' : 'Crypto (USDT · TON · TRX)'}</div>
                <div style={{ fontSize: 11.5, color: 'var(--vg-ink-3)' }}>
                  {capabilities.avexpay || capabilities.oxapay
                    ? fa
                      ? 'پرداخت مستقیم شبکه یا درگاه AvexPay / OxaPay'
                      : 'Direct network QR or AvexPay / OxaPay'
                    : fa
                      ? 'بدون کارمزد اضافی'
                      : 'Zero markup'}
                </div>
              </div>
              <span className="vgs-mono" style={{ fontSize: 11, color: 'var(--vg-mint)', fontWeight: 700 }}>
                $0 fee
              </span>
            </button>

            {capabilities.avexpay && (
              <button
                type="button"
                onClick={() => setMethod('avexpay')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  borderRadius: 16,
                  border: `1px solid ${method === 'avexpay' ? 'var(--vg-accent)' : 'var(--vg-line)'}`,
                  background: method === 'avexpay' ? 'color-mix(in srgb, var(--vg-accent) 9%, var(--vg-bg))' : 'var(--vg-bg)',
                  padding: 13,
                  textAlign: 'start',
                }}
              >
                <Sparkles size={18} color="var(--vg-violet)" />
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 700 }}>AvexPay Gateway</div>
                  <div style={{ fontSize: 11.5, color: 'var(--vg-ink-3)' }}>
                    {fa ? 'درگاه آنلاین خودکار با تحویل آنی' : 'Automated crypto checkout · instant delivery'}
                  </div>
                </div>
              </button>
            )}

            {fromTelegram && capabilities.stars && (
              <button
                type="button"
                onClick={() => setMethod('stars')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  borderRadius: 16,
                  border: `1px solid ${method === 'stars' ? 'var(--vg-accent)' : 'var(--vg-line)'}`,
                  background: method === 'stars' ? 'color-mix(in srgb, var(--vg-accent) 9%, var(--vg-bg))' : 'var(--vg-bg)',
                  padding: 13,
                  textAlign: 'start',
                }}
              >
                <Sparkles size={18} color="#f59e0b" />
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 700 }}>Telegram Stars (XTR)</div>
                  <div style={{ fontSize: 11.5, color: 'var(--vg-ink-3)' }}>
                    {Math.max(1, Math.round(finalUsd * (settings.starsPerUsd || 55)))} Stars
                  </div>
                </div>
              </button>
            )}
          </div>

          {error && <div style={{ color: 'var(--vg-danger)', fontSize: 12.5, fontWeight: 600 }}>{error}</div>}

          <button
            type="button"
            onClick={handleContinue}
            className="vgs-btn-accent"
            style={{ width: '100%', height: 50, borderRadius: 999, fontSize: 14.5, fontWeight: 800 }}
          >
            {fa ? 'ادامه و پرداخت' : 'Confirm & pay'} · {formatMoney(finalUsd, lang, { rate })}
          </button>
        </>
      )}

      {/* Step 2A: Card to Card with Unique Trailing Digits */}
      {step === 'card' && (
        <>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderRadius: 14, background: 'rgba(255,91,31,0.1)', border: '1px solid color-mix(in srgb, var(--vg-accent) 30%, transparent)', padding: '10px 14px' }}>
            <div>
              <div style={{ fontSize: 11, color: 'var(--vg-ink-2)' }}>دقیقاً این مبلغ یکتا را واریز کنید:</div>
              <div className="vgs-num" style={{ fontSize: 20, fontWeight: 900, color: 'var(--vg-accent)', marginTop: 2 }}>
                {exactCardIrt.toLocaleString('fa-IR')} تومان
              </div>
            </div>
            <div className="vgs-mono" style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12.5, fontWeight: 800, color: 'var(--vg-gold)' }}>
              <Clock size={14} />
              {mins}:{secs}
            </div>
          </div>

          {/* Gradient Bank Card */}
          <div
            style={{
              borderRadius: 20,
              background: 'linear-gradient(135deg,#1d1612 0%,#3a1d10 55%,#ff5b1f 140%)',
              color: '#fff',
              padding: 18,
              border: '1px solid rgba(255,255,255,0.14)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, opacity: 0.78 }}>
              <span>{settings.bankName || 'بانک ملی'}</span>
              <span>کارت به کارت</span>
            </div>
            <div className="vgs-mono" dir="ltr" style={{ marginTop: 18, fontSize: 20, fontWeight: 800, letterSpacing: '0.12em' }}>
              {settings.cardNumber || '6037 9975 4821 3306'}
            </div>
            <div style={{ marginTop: 14, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: 12.5, opacity: 0.85 }}>{settings.cardHolder || 'شرکت ویگاس'}</span>
              <CopyButton text={(settings.cardNumber || '6037997548213306').replace(/\s+/g, '')} label="کپی شماره کارت" />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.5fr', gap: 10 }}>
            <input
              type="text"
              maxLength={4}
              value={cardLast4}
              onChange={(e) => setCardLast4(e.target.value.replace(/[^0-9]/g, '').slice(0, 4))}
              placeholder="۴ رقم آخر کارت شما"
              className="vgs-mono"
              style={{ height: 44, borderRadius: 12, border: '1px solid var(--vg-line-strong)', background: 'var(--vg-bg)', padding: '0 12px', fontSize: 13, outline: 'none' }}
            />
            <input
              type="text"
              value={receiptRef}
              onChange={(e) => setReceiptRef(e.target.value)}
              placeholder="کد پیگیری / شماره رسید"
              style={{ height: 44, borderRadius: 12, border: '1px solid var(--vg-line-strong)', background: 'var(--vg-bg)', padding: '0 12px', fontSize: 13, outline: 'none' }}
            />
          </div>

          <button
            type="button"
            onClick={() => void finalizePayment('card')}
            className="vgs-btn-accent"
            style={{ width: '100%', height: 48, borderRadius: 999, fontSize: 14.5, fontWeight: 800 }}
          >
            واریز کردم · ثبت و بررسی آنی
          </button>
        </>
      )}

      {/* Step 2B: Multi-coin Crypto + QR */}
      {step === 'crypto' && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 6 }}>
            {CRYPTO_NETS.map((c) => {
              const active = coinId === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCoinId(c.id)}
                  style={{
                    borderRadius: 12,
                    border: `1px solid ${active ? c.color : 'var(--vg-line)'}`,
                    background: active ? `color-mix(in srgb, ${c.color} 15%, var(--vg-bg))` : 'var(--vg-bg)',
                    padding: '9px 6px',
                    textAlign: 'center',
                  }}
                >
                  <div style={{ fontSize: 12.5, fontWeight: 800 }}>{c.coin}</div>
                  <div className="vgs-mono" style={{ fontSize: 9.5, color: 'var(--vg-ink-3)' }}>
                    {c.net}
                  </div>
                </button>
              );
            })}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, borderRadius: 18, border: '1px solid var(--vg-line)', background: 'var(--vg-bg)', padding: 16 }}>
            <InvoiceQR seed={`${coin.id}:${coinAddr}:${coinAmount}`} size={136} />
            <div style={{ textAlign: 'center' }}>
              <div className="vgs-mono" style={{ fontSize: 20, fontWeight: 900 }}>
                {coinAmount} {coin.coin}
              </div>
              <div className="vgs-mono" style={{ fontSize: 11.5, color: 'var(--vg-gold)', marginTop: 2 }}>
                {coin.net} · {mins}:{secs}
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', borderRadius: 12, border: '1px solid var(--vg-line)', background: 'var(--vg-surface)', padding: '8px 10px' }}>
              <span className="vgs-mono" style={{ flex: 1, fontSize: 11, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {coinAddr}
              </span>
              <CopyButton text={coinAddr} />
            </div>
          </div>

          <div style={{ display: 'grid', gap: 8 }}>
            <button
              type="button"
              onClick={() => void finalizePayment('crypto')}
              className="vgs-btn-accent"
              style={{ width: '100%', height: 48, borderRadius: 999, fontSize: 14, fontWeight: 800 }}
            >
              {fa ? 'ارسال کردم · تأیید پرداخت' : "I've sent it · verify"}
            </button>
            {capabilities.oxapay && (
              <button
                type="button"
                onClick={() => void finalizePayment('oxapay')}
                className="vgs-btn-ghost"
                style={{ width: '100%', height: 42, borderRadius: 999, fontSize: 13, fontWeight: 700 }}
              >
                {fa ? 'پرداخت خودکار با درگاه OxaPay' : 'Pay via OxaPay Gateway'}
              </button>
            )}
          </div>
        </>
      )}

      {/* Step 3: Processing */}
      {step === 'processing' && (
        <div style={{ padding: '24px 8px', display: 'grid', gap: 14 }}>
          <div style={{ textAlign: 'center' }}>
            <Loader2 size={36} color="var(--vg-accent)" className="vgs-spin" style={{ margin: '0 auto 10px' }} />
            <div style={{ fontSize: 16, fontWeight: 800 }}>{fa ? 'در حال پردازش سفارش...' : 'Confirming payment…'}</div>
          </div>
          {[
            fa ? 'بررسی تراکنش و موجودی' : 'Verifying payment',
            fa ? 'تخصیص کد / فعال‌سازی از انبار' : 'Allocating license from vault',
            fa ? 'صدور رسید و تحویل آنی' : 'Issuing instant delivery',
          ].map((label, idx) => (
            <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, color: idx <= procStage ? 'var(--vg-ink)' : 'var(--vg-ink-3)' }}>
              <span
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: 999,
                  display: 'grid',
                  placeItems: 'center',
                  background: idx <= procStage ? 'rgba(63,214,139,0.16)' : 'var(--vg-raised)',
                  color: idx <= procStage ? 'var(--vg-mint)' : 'var(--vg-ink-3)',
                }}
              >
                <Check size={12} strokeWidth={3} />
              </span>
              <span>{label}</span>
            </div>
          ))}
        </div>
      )}

      {/* Step 4: Done */}
      {step === 'done' && (
        <div className="vgs-anim-pop" style={{ textAlign: 'center', display: 'grid', gap: 14, paddingTop: 6 }}>
          <CheckCircle2 size={46} color="var(--vg-mint)" style={{ margin: '0 auto' }} />
          <div>
            <div style={{ fontSize: 18, fontWeight: 900 }}>
              {mode === 'topup'
                ? fa
                  ? 'کیف پول شما شارژ شد!'
                  : 'Wallet topped up!'
                : fa
                  ? 'سفارش شما ثبت و آماده تحویل است!'
                  : 'Order confirmed & delivered!'}
            </div>
            {createdOrder && (
              <div className="vgs-mono" style={{ fontSize: 12, color: 'var(--vg-ink-3)', marginTop: 4 }}>
                #{createdOrder.id}
              </div>
            )}
          </div>

          {createdOrder && (
            <div style={{ borderRadius: 16, border: '1px solid var(--vg-line-strong)', background: 'var(--vg-bg)', padding: 14 }}>
              <div style={{ fontSize: 11.5, color: 'var(--vg-ink-3)', marginBottom: 8 }}>{fa ? 'کد تحویل شما' : 'Your code'}</div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <code className="vgs-mono" style={{ fontSize: 14, fontWeight: 800, letterSpacing: '0.06em' }}>
                  {revealed ? createdOrder.code : '••••-••••-••••-••••'}
                </code>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    onClick={() => setRevealed((r) => !r)}
                    style={{ width: 32, height: 32, borderRadius: 999, display: 'grid', placeItems: 'center', background: 'var(--vg-raised)' }}
                    aria-label="Toggle visibility"
                  >
                    {revealed ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                  <CopyButton text={createdOrder.code} />
                </div>
              </div>
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: onViewOrders ? '1fr 1fr' : '1fr', gap: 8 }}>
            {onViewOrders && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onViewOrders();
                }}
                className="vgs-btn-ghost"
                style={{ height: 46, borderRadius: 999, fontSize: 13.5, fontWeight: 700 }}
              >
                {fa ? 'مشاهده در سفارش‌ها' : 'View in orders'}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="vgs-btn-accent"
              style={{ height: 46, borderRadius: 999, fontSize: 13.5, fontWeight: 800 }}
            >
              {fa ? 'ادامه خرید' : 'Continue shopping'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function OrderRow({ o }: { o: StoreOrder }) {
  const { lang, byId } = useShopStore();
  const [open, setOpen] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const p = byId(o.productId);
  const statusColor =
    o.status === 'delivered' ? 'var(--vg-mint)' : o.status === 'review' ? 'var(--vg-gold)' : 'var(--vg-accent)';
  const statusLabel =
    o.status === 'delivered'
      ? lang === 'fa'
        ? 'تحویل شد'
        : 'Delivered'
      : o.status === 'review'
        ? lang === 'fa'
          ? 'بررسی پرداخت'
          : 'Payment review'
        : lang === 'fa'
          ? 'در حال انجام'
          : 'Processing';

  return (
    <div style={{ borderRadius: 18, border: '1px solid var(--vg-line)', background: 'var(--vg-surface)', overflow: 'hidden' }}>
      <button
        type="button"
        onClick={() => setOpen((x) => !x)}
        style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%', padding: 14, textAlign: 'start' }}
      >
        {p ? <ProductArt p={p} size="sm" /> : <Gift size={22} color="var(--vg-gold)" />}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ fontSize: 13.5, fontWeight: 800, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {lang === 'fa' ? o.titleFa : o.titleEn}
            </span>
            {o.gift && (
              <span style={{ borderRadius: 999, background: 'rgba(220,174,92,0.16)', color: 'var(--vg-gold)', padding: '1px 7px', fontSize: 10, fontWeight: 700 }}>
                {lang === 'fa' ? 'هدیه' : 'Gift'}
              </span>
            )}
          </div>
          <div className="vgs-mono" style={{ fontSize: 11, color: 'var(--vg-ink-3)', marginTop: 2 }}>
            #{o.id} · {o.date}
          </div>
        </div>
        <div style={{ textAlign: 'end', flexShrink: 0 }}>
          {o.usd > 0 ? <Price usd={o.usd} short style={{ fontSize: 13.5, fontWeight: 800 }} /> : <span style={{ fontSize: 12.5, fontWeight: 800, color: 'var(--vg-mint)' }}>{lang === 'fa' ? 'رایگان' : 'Free'}</span>}
          <div style={{ fontSize: 11, fontWeight: 700, color: statusColor, marginTop: 2 }}>{statusLabel}</div>
        </div>
        <ChevronDown size={15} color="var(--vg-ink-3)" style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s ease' }} />
      </button>

      {open && (
        <div style={{ borderTop: '1px solid var(--vg-line)', background: 'var(--vg-bg)', padding: 14, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <code className="vgs-mono" style={{ fontSize: 12.5, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {revealed ? o.code : '••••-••••-••••-••••'}
          </code>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button
              type="button"
              onClick={() => setRevealed((r) => !r)}
              style={{ width: 30, height: 30, borderRadius: 999, display: 'grid', placeItems: 'center', background: 'var(--vg-raised)' }}
            >
              {revealed ? <EyeOff size={13} /> : <Eye size={13} />}
            </button>
            <CopyButton text={o.code} />
          </div>
        </div>
      )}
    </div>
  );
}

export function TxnList() {
  const { txns, lang, rate } = useShopStore();
  if (txns.length === 0) {
    return (
      <div style={{ borderRadius: 16, border: '1px solid var(--vg-line)', background: 'var(--vg-surface)', padding: 20, textAlign: 'center', fontSize: 12.5, color: 'var(--vg-ink-3)' }}>
        {lang === 'fa' ? 'هنوز تراکنشی ثبت نشده است.' : 'No wallet activity yet.'}
      </div>
    );
  }
  return (
    <div style={{ display: 'grid', gap: 8 }}>
      {txns.map((tx) => {
        const plus = tx.usd >= 0;
        return (
          <div
            key={tx.id}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              borderRadius: 16,
              border: '1px solid var(--vg-line)',
              background: 'var(--vg-surface)',
              padding: '12px 14px',
            }}
          >
            <span
              style={{
                width: 36,
                height: 36,
                borderRadius: 12,
                display: 'grid',
                placeItems: 'center',
                background: plus ? 'rgba(63,214,139,0.14)' : 'rgba(255,91,31,0.14)',
                color: plus ? 'var(--vg-mint)' : 'var(--vg-accent)',
                flexShrink: 0,
              }}
            >
              {plus ? <ArrowDownLeft size={16} /> : <ArrowUpRight size={16} />}
            </span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13.5, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {tr(tx.title, lang)}
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--vg-ink-3)' }}>{tx.date}</div>
            </div>
            <span className="vgs-num" style={{ fontSize: 13.5, fontWeight: 800, color: plus ? 'var(--vg-mint)' : 'var(--vg-ink)' }}>
              {plus ? '+' : '−'}
              {formatMoney(Math.abs(tx.usd), lang, { short: true, rate })}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function RedeemGiftModal({ onClose }: { onClose: () => void }) {
  const { lang, redeemGiftCode, rate } = useShopStore();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const submit = async () => {
    if (!code.trim()) return;
    setBusy(true);
    setMsg(null);
    const res = await redeemGiftCode(code.trim());
    setBusy(false);
    if (res.ok) {
      setMsg({
        ok: true,
        text:
          lang === 'fa'
            ? `مبلغ ${formatMoney(res.amountUsd ?? 5, lang, { rate })} به کیف پول شما اضافه شد!`
            : `${formatMoney(res.amountUsd ?? 5, lang, { rate })} added to your wallet!`,
      });
      setCode('');
    } else {
      setMsg({ ok: false, text: res.error || 'Error' });
    }
  };

  return (
    <div className="vgs-backdrop" onClick={onClose}>
      <div className="vgs-modal vgs-anim-sheet" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <div style={{ fontSize: 16, fontWeight: 800 }}>{lang === 'fa' ? 'اعمال کد هدیه' : 'Redeem gift code'}</div>
          <button type="button" onClick={onClose} style={{ width: 32, height: 32, borderRadius: 999, display: 'grid', placeItems: 'center', background: 'var(--vg-raised)' }}>
            <X size={15} />
          </button>
        </div>
        <p style={{ fontSize: 12.5, color: 'var(--vg-ink-2)', marginBottom: 12 }}>
          {lang === 'fa' ? 'کد شارژ هدیه کیف پول ویگاس را وارد کنید (نمونه تست: VIGAS5)' : 'Enter a Vigas wallet gift code (try: VIGAS5)'}
        </p>
        <input
          type="text"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="VIGAS5"
          className="vgs-mono"
          style={{ width: '100%', height: 46, borderRadius: 13, border: '1px solid var(--vg-line-strong)', background: 'var(--vg-bg)', padding: '0 14px', fontSize: 14, fontWeight: 700, outline: 'none' }}
        />
        {msg && (
          <div style={{ marginTop: 10, fontSize: 12.5, fontWeight: 700, color: msg.ok ? 'var(--vg-mint)' : 'var(--vg-danger)' }}>
            {msg.text}
          </div>
        )}
        <button
          type="button"
          disabled={busy || code.trim().length < 3}
          onClick={() => void submit()}
          className="vgs-btn-accent"
          style={{ marginTop: 14, width: '100%', height: 46, borderRadius: 999, fontSize: 14, fontWeight: 800, opacity: busy || code.trim().length < 3 ? 0.55 : 1 }}
        >
          {busy ? '...' : lang === 'fa' ? 'اعمال و شارژ کیف پول' : 'Redeem to wallet'}
        </button>
      </div>
    </div>
  );
}
