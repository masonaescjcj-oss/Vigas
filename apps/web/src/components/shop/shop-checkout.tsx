'use client';

import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, ArrowLeft, ArrowRight, Check, Clock, Eye, EyeOff, Loader2, Mail, ShieldCheck, Ticket, X } from 'lucide-react';
import { money, num, toToman, tr, type Order, type PayMethod, type Plan, type Product } from './shop-data';
import { getTelegramWebApp, isInsideTelegramWebView, useStore } from './shop-store';
import { CopyButton, Price, ProductArt } from './shop-ui';

/** `method` → pick how to pay; `manual` → card or USDT transfer details and receipt; then `processing` / `done`. */
export type Step = 'method' | 'manual' | 'processing' | 'done';

type Props = {
  mode: 'order' | 'topup';
  usd: number;
  product?: Product;
  plan?: Plan;
  qty?: number;
  onClose: () => void;
  onViewOrders?: () => void;
  initialStep?: Step;
};

type MethodOption = { id: PayMethod; title: string; sub: string; dot: string; cta: string; disabled?: boolean; note?: string };

function useCountdown(active: boolean, from = 30 * 60) {
  const [s, setS] = useState(from);
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setS((v) => Math.max(0, v - 1)), 1000);
    return () => clearInterval(id);
  }, [active]);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

const faDigits = (v: string) => v.replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[+d]!);

export default function Checkout({ mode, usd: subtotal, product, plan, qty = 1, onClose, onViewOrders, initialStep = 'method' }: Props) {
  const { lang, rate, settings, t, balance, user, coupons, capabilities, dbUnavailable, startPayment, submitReceipt, refreshAccount } = useStore();
  const fa = lang === 'fa';

  // ── Coupons: earned tickets, or a code typed in and checked by the server ──
  const earned = mode === 'order' && product ? coupons.filter((c) => !c.used && (!c.cat || c.cat === product.cat)) : [];
  const [coupon, setCoupon] = useState<{ code: string; percent: number } | null>(null);
  const [couponInput, setCouponInput] = useState('');
  const [couponBusy, setCouponBusy] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);
  const pct = coupon?.percent ?? 0;
  const usd = Math.round(subtotal * (100 - pct)) / 100;

  const applyTypedCoupon = async () => {
    const code = couponInput.trim().toUpperCase();
    if (code.length < 3) return;
    setCouponBusy(true);
    setCouponError(null);
    try {
      const currency = fa ? 'irt' : 'usd';
      const sub = fa ? toToman(subtotal, rate) : Math.round(subtotal * 1_000_000);
      const res = await fetch('/api/shop/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, currency, subtotal: sub, categorySlug: product?.cat ?? null }),
      });
      const data = (await res.json().catch(() => ({}))) as { percentOff?: number; discount?: number; error?: { message?: string } };
      if (!res.ok) {
        setCouponError(data.error?.message || t({ en: 'This code is not valid.', fa: 'این کد معتبر نیست.' }));
        return;
      }
      const percent = data.percentOff ?? (sub > 0 && data.discount ? Math.round((data.discount / sub) * 100) : 0);
      if (percent <= 0) {
        setCouponError(t({ en: 'This code gives no discount here.', fa: 'این کد روی این خرید تخفیفی ندارد.' }));
        return;
      }
      setCoupon({ code, percent: Math.min(100, percent) });
      setCouponInput('');
    } catch {
      setCouponError(t({ en: 'Connection error.', fa: 'خطا در اتصال به سرور.' }));
    } finally {
      setCouponBusy(false);
    }
  };

  // ── Ways to pay, only those the server has set up ──
  const usdtAddress = settings.usdtTrc20Address?.trim() ?? '';
  const canWallet = mode === 'order' && balance >= usd && usd > 0;
  const methods = useMemo(() => {
    const list: MethodOption[] = [];
    if (mode === 'order') {
      list.push({
        id: 'wallet',
        title: t({ en: 'Wallet', fa: 'کیف پول' }),
        sub: `${money(balance, lang, { rate })}`,
        dot: '#FF5A1F',
        cta: t({ en: 'Pay from wallet', fa: 'پرداخت از کیف پول' }),
        disabled: !canWallet,
        note: !canWallet ? t({ en: 'Not enough', fa: 'ناکافی' }) : undefined,
      });
    }
    if (capabilities.avexpay) {
      list.push({ id: 'gateway', title: t({ en: 'Online', fa: 'پرداخت آنلاین' }), sub: 'AvexPay', dot: '#3EE39B', cta: t({ en: 'Pay online', fa: 'پرداخت آنلاین' }) });
    }
    if (capabilities.card && fa) {
      list.push({ id: 'card', title: 'کارت به کارت', sub: 'تومان · همه بانک‌ها', dot: '#E3B65C', cta: 'دریافت شماره کارت' });
    }
    if (capabilities.stars) {
      list.push({ id: 'stars', title: t({ en: 'Telegram Stars', fa: 'استارز تلگرام' }), sub: 'XTR', dot: '#F5C542', cta: t({ en: 'Pay with Stars', fa: 'پرداخت با استارز' }) });
    }
    if (capabilities.oxapay) {
      list.push({ id: 'oxapay', title: t({ en: 'Crypto', fa: 'ارز دیجیتال' }), sub: 'USDT · TON · BTC', dot: '#8F8CFF', cta: t({ en: 'Pay with crypto', fa: 'پرداخت با کریپتو' }) });
    } else if (capabilities.manualCrypto && usdtAddress) {
      list.push({ id: 'crypto', title: t({ en: 'Tether', fa: 'تتر' }), sub: 'USDT · TRC20', dot: '#26A17B', cta: t({ en: 'Get the address', fa: 'دریافت آدرس واریز' }) });
    }
    return list;
  }, [balance, canWallet, capabilities, fa, lang, mode, rate, t, usdtAddress]);

  const firstEnabled = methods.find((m) => !m.disabled)?.id ?? null;
  const [picked, setPicked] = useState<PayMethod | null>(null);
  const method = picked && methods.some((m) => m.id === picked && !m.disabled) ? picked : firstEnabled;
  const current = methods.find((m) => m.id === method);

  // ── Customer input (activation email etc.) ──
  const [customerInput, setCustomerInput] = useState(() => user?.email ?? '');
  const needsInput = mode === 'order' && Boolean(product?.requiresInput);
  const isEmailInput = Boolean(
    needsInput && (product?.supplierType === 'prodseller' || product?.inputPlaceholder?.includes('@') || product?.inputLabel?.en.toLowerCase().includes('email')),
  );
  const trimmedInput = customerInput.trim();
  const inputValid = !needsInput
    ? true
    : isEmailInput
      ? trimmedInput.length > 0 &&
        trimmedInput
          .split(/[\n,;]+/)
          .map((s) => s.trim())
          .filter(Boolean)
          .every((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))
      : trimmedInput.length >= 3;

  // ── Flow state ──
  const [step, setStep] = useState<Step>(initialStep);
  const [busyLabel, setBusyLabel] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [order, setOrder] = useState<Order | null>(null);
  const [manual, setManual] = useState<{ kind: 'card' | 'crypto'; exactIrt: number; payUsd: number } | null>(null);
  const [doneKind, setDoneKind] = useState<'delivered' | 'review' | 'processing' | 'topup'>('delivered');
  const [last4, setLast4] = useState('');
  const [tracking, setTracking] = useState('');
  const [txHash, setTxHash] = useState('');
  const [reveal, setReveal] = useState(true);
  const timer = useCountdown(step === 'manual');

  const finishWith = (o: Order) => {
    setOrder(o);
    setDoneKind(mode === 'topup' ? 'topup' : o.status === 'delivered' ? 'delivered' : o.status === 'review' ? 'review' : 'processing');
    setStep('done');
  };

  const pay = async () => {
    if (!method || !inputValid) return;
    setError(null);
    setBusyLabel(
      method === 'gateway' || method === 'oxapay'
        ? t({ en: 'Opening the payment page…', fa: 'در حال انتقال به درگاه پرداخت…' })
        : method === 'stars'
          ? t({ en: 'Creating the Stars invoice…', fa: 'در حال ساخت فاکتور استارز…' })
          : t({ en: 'Creating your order…', fa: 'در حال ثبت سفارش…' }),
    );
    setStep('processing');
    const res = await startPayment({
      mode,
      method,
      usd,
      product,
      planId: plan?.id,
      qty,
      coupon: coupon?.code,
      customerInput: trimmedInput || undefined,
    });

    if (res.kind === 'error') {
      setError(res.error);
      setStep('method');
      return;
    }
    setOrder(res.order);
    if (res.kind === 'done') {
      finishWith(res.order);
      return;
    }
    if (res.kind === 'redirect') {
      window.location.href = res.url;
      return;
    }
    if (res.kind === 'stars') {
      const tg = getTelegramWebApp();
      if (tg?.openInvoice && isInsideTelegramWebView()) {
        tg.openInvoice(res.url, (status) => {
          if (status === 'paid') {
            setBusyLabel(t({ en: 'Payment received, delivering…', fa: 'پرداخت دریافت شد، در حال تحویل…' }));
            window.setTimeout(() => {
              void refreshAccount().then(() => {
                setDoneKind(mode === 'topup' ? 'topup' : 'processing');
                setStep('done');
              });
            }, 1500);
          } else {
            setError(
              status === 'cancelled'
                ? t({ en: 'Payment was cancelled.', fa: 'پرداخت لغو شد.' })
                : t({ en: 'Payment did not go through.', fa: 'پرداخت انجام نشد.' }),
            );
            setStep('method');
          }
        });
      } else {
        window.open(res.url, '_blank', 'noopener,noreferrer');
        setDoneKind(mode === 'topup' ? 'topup' : 'processing');
        setStep('done');
      }
      return;
    }
    // manual transfer
    setManual({
      kind: method === 'crypto' ? 'crypto' : 'card',
      exactIrt: res.exactIrt ?? toToman(res.payUsd, rate),
      payUsd: res.payUsd,
    });
    setStep('manual');
  };

  const sendReceipt = async () => {
    if (!order || !manual) return;
    const ref =
      manual.kind === 'card' ? (tracking.trim() ? `CARD:${tracking.trim()}` : `CARD-${last4}`) : `CRYPTO:USDT-TRC20:${txHash.trim()}`;
    setError(null);
    setBusyLabel(t({ en: 'Sending your receipt…', fa: 'در حال ثبت رسید…' }));
    setStep('processing');
    const r = await submitReceipt(order.id, ref.slice(0, 120), manual.kind === 'card' ? last4 : undefined);
    if (!r.ok) {
      setError(r.error ?? null);
      setStep('manual');
      return;
    }
    setDoneKind(mode === 'topup' ? 'topup' : 'review');
    setStep('done');
  };

  const Back = fa ? ArrowRight : ArrowLeft;
  const header = (title: string, back?: () => void) => (
    <div className="flex items-center justify-between pb-4">
      {back ? (
        <button type="button" onClick={back} aria-label={t({ en: 'Back', fa: 'بازگشت' })} className="grid size-9 place-items-center rounded-full bg-raised text-ink">
          <Back className="size-4" />
        </button>
      ) : (
        <span className="size-9" />
      )}
      <h3 className="text-[15px] font-bold text-ink">{title}</h3>
      <button type="button" onClick={onClose} aria-label={t({ en: 'Close', fa: 'بستن' })} className="grid size-9 place-items-center rounded-full bg-raised text-ink">
        <X className="size-4" />
      </button>
    </div>
  );

  const errorBox = error && (
    <div role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-danger/30 bg-danger/10 p-3 text-[12.5px] font-semibold text-danger">
      <AlertCircle className="mt-0.5 size-4 shrink-0" />
      <span>{error}</span>
    </div>
  );

  /* ───────── processing ───────── */
  if (step === 'processing') {
    return (
      <div className="flex flex-col items-center py-14 text-center anim-fade" aria-live="polite">
        <div className="relative grid size-20 place-items-center">
          <div className="glow-orb absolute inset-0" />
          <Loader2 className="size-10 animate-spin text-accent" />
        </div>
        <h3 className="mt-5 text-[16px] font-bold text-ink">{busyLabel || t({ en: 'One moment…', fa: 'یک لحظه…' })}</h3>
      </div>
    );
  }

  /* ───────── done ───────── */
  if (step === 'done') {
    const delivered = doneKind === 'delivered';
    const displayCode = order?.code ?? '';
    const postNote = order?.postPurchaseNote || (product?.postPurchaseNote ? tr(product.postPurchaseNote, lang) : '');
    const instructions = order?.activationInstructions || '';
    const title =
      doneKind === 'topup'
        ? t({ en: 'Top-up request received', fa: 'درخواست شارژ ثبت شد' })
        : delivered
          ? t({ en: 'Delivered', fa: 'تحویل داده شد' })
          : doneKind === 'review'
            ? t({ en: 'Receipt sent for review', fa: 'رسید شما برای بررسی ثبت شد' })
            : t({ en: 'Activating your order', fa: 'در حال فعال‌سازی سفارش' });
    const body =
      doneKind === 'topup'
        ? t({ en: 'Your wallet is credited as soon as the payment is confirmed.', fa: 'به‌محض تأیید پرداخت، مبلغ به کیف پول شما اضافه می‌شود.' })
        : delivered
          ? t({ en: 'Saved in Orders and sent to the @vigasai bot.', fa: 'در بخش سفارش‌ها ذخیره و در ربات @vigasai هم ارسال شد.' })
          : doneKind === 'review'
            ? t({ en: 'Once the payment is checked, delivery is automatic.', fa: 'بعد از بررسی پرداخت، تحویل به‌صورت خودکار انجام می‌شود.' })
            : t({ en: 'Follow the status in My Orders.', fa: 'وضعیت را از بخش «سفارش‌های من» دنبال کنید.' });
    return (
      <div className="flex flex-col items-center pt-4 text-center anim-fade">
        <div className="relative grid size-20 place-items-center anim-pop">
          <div className={`absolute inset-0 rounded-full ${delivered ? 'bg-mint/15' : 'bg-gold/15'}`} />
          <div className={`grid size-14 place-items-center rounded-full text-bg ${delivered ? 'bg-mint' : 'bg-gold'}`}>
            {delivered ? <Check className="size-7" strokeWidth={3} /> : <Clock className="size-7" />}
          </div>
        </div>
        <h3 className="mt-5 text-xl font-bold text-ink">{title}</h3>
        <p className="mt-1.5 max-w-xs text-[13px] leading-6 text-ink-2">{body}</p>
        {mode === 'order' && product && (
          <div className="mt-6 w-full overflow-hidden rounded-2xl border border-line bg-surface text-start">
            <div className="flex items-center gap-3 border-b border-line p-3">
              <ProductArt p={product} size="xs" className="h-11 w-16 shrink-0 rounded-lg" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13.5px] font-semibold text-ink">{tr(product.name, lang)}</div>
                <div className="text-[11.5px] text-ink-3">
                  {plan && tr(plan.label, lang)} · ×{num(qty, lang)}
                  {order?.id ? ` · ${order.id}` : ''}
                </div>
              </div>
            </div>
            {delivered && displayCode && (
              <div className="p-3">
                <div className="kicker mb-2">{t({ en: 'Your credentials / code', fa: 'مشخصات / کد تحویلی شما' })}</div>
                <div className="flex items-start gap-2">
                  <div dir="ltr" className="flex-1 whitespace-pre-wrap break-all rounded-lg border border-dashed border-line-strong bg-bg px-3 py-2.5 font-mono text-[12.5px] font-semibold text-ink">
                    {reveal ? displayCode : displayCode.replace(/[A-Za-z0-9]/g, (ch, i) => (i < 4 ? ch : '•'))}
                  </div>
                  <div className="flex shrink-0 flex-col gap-1.5">
                    <button
                      type="button"
                      onClick={() => setReveal(!reveal)}
                      aria-label={reveal ? t({ en: 'Hide', fa: 'پنهان' }) : t({ en: 'Show', fa: 'نمایش' })}
                      className="grid size-10 place-items-center rounded-lg border border-line bg-raised text-ink"
                    >
                      {reveal ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </button>
                    <CopyButton text={displayCode} className="h-10" />
                  </div>
                </div>
              </div>
            )}
            {(instructions || postNote) && (
              <div className="border-t border-line bg-bg/50 p-3">
                <div className="kicker mb-1.5">{t({ en: 'How to use it', fa: 'راهنمای استفاده' })}</div>
                {instructions && <p className="whitespace-pre-line text-[12px] leading-6 text-ink">{instructions}</p>}
                {postNote && <p className="mt-1 whitespace-pre-line text-[12px] leading-6 text-ink-2">{postNote}</p>}
              </div>
            )}
          </div>
        )}
        <div className="mt-6 grid w-full gap-2">
          {mode === 'order' && onViewOrders && (
            <button type="button" onClick={onViewOrders} className="btn-accent h-12 rounded-full text-[14.5px] font-bold">
              {t({ en: 'View in orders', fa: 'مشاهده در سفارش‌ها' })}
            </button>
          )}
          <button type="button" onClick={onClose} className="h-12 rounded-full bg-raised text-[14px] font-semibold text-ink">
            {mode === 'order' ? t({ en: 'Continue shopping', fa: 'ادامه خرید' }) : t({ en: 'Done', fa: 'تمام' })}
          </button>
        </div>
      </div>
    );
  }

  /* ───────── manual transfer ───────── */
  if (step === 'manual' && manual) {
    const cardNumber = settings.cardNumber?.trim() ?? '';
    const isCard = manual.kind === 'card';
    const ready = isCard ? last4.length === 4 : txHash.trim().length >= 16;
    return (
      <div className="anim-fade">
        {header(isCard ? 'کارت به کارت' : t({ en: 'Send USDT (TRC20)', fa: 'واریز تتر (TRC20)' }))}
        <div className="text-center">
          <div className="kicker">{t({ en: 'Send exactly', fa: 'دقیقاً این مبلغ را واریز کنید' })}</div>
          <div className="mt-1 flex items-baseline justify-center gap-1.5" dir={isCard ? undefined : 'ltr'}>
            <span className="text-[34px] font-black tabular-nums text-ink">
              {isCard ? manual.exactIrt.toLocaleString('fa-IR') : manual.payUsd.toFixed(2)}
            </span>
            <span className="text-sm font-semibold text-ink-2">{isCard ? 'تومان' : 'USDT'}</span>
          </div>
          <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-raised px-2.5 py-1 font-mono text-[11px] text-ink-2">
            <span className="size-1.5 animate-pulse rounded-full bg-accent" />
            {fa ? `${faDigits(timer)} زمان باقی‌مانده` : `${timer} left`}
          </div>
          {order?.id && <div className="mt-1 font-mono text-[11px] text-ink-3">{order.id}</div>}
        </div>

        {isCard ? (
          <div className="tape-card relative mt-5 overflow-hidden rounded-2xl p-4 text-white">
            <div className="relative flex items-center justify-between text-[12px] font-semibold opacity-85">
              <span>{settings.bankName}</span>
              <span>{settings.cardHolder}</span>
            </div>
            <div dir="ltr" className="relative mt-6 text-center font-mono text-[21px] font-semibold tracking-[0.12em]">
              {cardNumber}
            </div>
            <div className="relative mt-5 flex justify-end">
              <CopyButton text={cardNumber.replace(/[\s-]/g, '')} className="border-white/15 bg-white/10 text-white" />
            </div>
          </div>
        ) : (
          <div className="mt-5 rounded-2xl border border-line bg-surface p-3">
            <div className="kicker mb-2">{t({ en: 'Address (TRON network only)', fa: 'آدرس (فقط شبکه ترون)' })}</div>
            <div className="flex items-center gap-2 rounded-xl border border-line bg-bg p-2 ps-3">
              <span dir="ltr" className="flex-1 break-all font-mono text-[12px] text-ink">
                {usdtAddress}
              </span>
              <CopyButton text={usdtAddress} />
            </div>
          </div>
        )}

        <div className="mt-4 grid gap-2">
          {isCard ? (
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="mb-1.5 block text-[11.5px] font-semibold text-ink-2">۴ رقم آخر کارت مبدأ</span>
                <input
                  dir="ltr"
                  inputMode="numeric"
                  maxLength={4}
                  value={last4}
                  onChange={(e) => setLast4(e.target.value.replace(/\D/g, ''))}
                  placeholder="••••"
                  className="h-11 w-full rounded-xl border border-line bg-bg px-3 text-center font-mono text-[15px] tracking-[0.3em] text-ink outline-none focus:border-accent"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-[11.5px] font-semibold text-ink-2">کد پیگیری (اختیاری)</span>
                <input
                  dir="ltr"
                  inputMode="numeric"
                  value={tracking}
                  onChange={(e) => setTracking(e.target.value.replace(/[^\d]/g, '').slice(0, 30))}
                  placeholder="123456"
                  className="h-11 w-full rounded-xl border border-line bg-bg px-3 text-center font-mono text-[14px] text-ink outline-none focus:border-accent"
                />
              </label>
            </div>
          ) : (
            <label className="block">
              <span className="mb-1.5 block text-[11.5px] font-semibold text-ink-2">{t({ en: 'Transaction hash (TXID)', fa: 'هش تراکنش (TXID)' })}</span>
              <input
                dir="ltr"
                value={txHash}
                onChange={(e) => setTxHash(e.target.value.trim().slice(0, 100))}
                placeholder="e3b0c442…"
                className="h-11 w-full rounded-xl border border-line bg-bg px-3 font-mono text-[12.5px] text-ink outline-none focus:border-accent"
              />
            </label>
          )}
        </div>
        {errorBox}
        <button
          type="button"
          onClick={() => void sendReceipt()}
          disabled={!ready}
          className="btn-accent mt-5 h-12 w-full rounded-full text-[14.5px] font-bold disabled:opacity-40 disabled:shadow-none"
        >
          {isCard ? 'واریز کردم · ثبت رسید' : t({ en: "I've sent it", fa: 'واریز کردم' })}
        </button>
        <p className="mt-3 text-center text-[11px] leading-5 text-ink-3">
          {t({
            en: 'Your order stays in My Orders. If you close this, you can pay later from there.',
            fa: 'سفارش در «سفارش‌های من» ثبت شده است و پس از تأیید پرداخت تحویل می‌شود.',
          })}
        </p>
      </div>
    );
  }

  /* ───────── pick a method ───────── */
  const noMethod = !method;
  return (
    <div className="anim-fade">
      {header(mode === 'order' ? t({ en: 'Checkout', fa: 'تکمیل خرید' }) : t({ en: 'Top up wallet', fa: 'شارژ کیف پول' }))}

      {product && plan ? (
        <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3">
          <ProductArt p={product} size="xs" className="h-12 w-[72px] shrink-0 rounded-xl" />
          <div className="min-w-0 flex-1">
            <div className="truncate text-[14px] font-semibold text-ink">{tr(product.name, lang)}</div>
            <div className="text-[12px] text-ink-3">
              {tr(plan.label, lang)} · ×{num(qty, lang)}
            </div>
          </div>
          <Price usd={subtotal} className="text-[14px] font-bold text-ink" />
        </div>
      ) : (
        <div className="tape-card relative overflow-hidden rounded-2xl p-4 text-white">
          <div className="text-[12px] opacity-70">{t({ en: 'Top-up amount', fa: 'مبلغ شارژ' })}</div>
          <Price usd={subtotal} className="mt-1 block text-[28px] font-black" />
        </div>
      )}

      {dbUnavailable && (
        <div className="mt-4 rounded-xl border border-gold/30 bg-gold/10 p-3 text-[12px] font-semibold text-gold">
          {t({ en: 'Payments are paused for a few minutes. Please try again shortly.', fa: 'پرداخت‌ها برای چند دقیقه متوقف است. کمی بعد دوباره تلاش کنید.' })}
        </div>
      )}

      {needsInput && product && (
        <div className="mt-4 rounded-2xl border border-gold/30 bg-gold/[0.06] p-3.5">
          <label className="block">
            <span className="mb-1.5 flex items-center gap-1.5 text-[12px] font-bold text-ink">
              <Mail className="size-3.5 text-gold" />
              {product.inputLabel ? tr(product.inputLabel, lang) : t({ en: 'Email for activation', fa: 'ایمیل برای فعال‌سازی' })}
              <span className="text-danger">*</span>
            </span>
            <div className={`flex h-11 items-center gap-2 rounded-xl border bg-bg px-3 ${trimmedInput && !inputValid ? 'border-danger/60' : 'border-line focus-within:border-accent'}`}>
              <input
                dir="ltr"
                type={isEmailInput ? 'email' : 'text'}
                value={customerInput}
                onChange={(e) => setCustomerInput(e.target.value)}
                placeholder={product.inputPlaceholder || 'you@gmail.com'}
                className="min-w-0 flex-1 bg-transparent font-mono text-[13px] text-ink outline-none placeholder:text-ink-3"
              />
              {inputValid && trimmedInput && <Check className="size-4 shrink-0 text-mint" />}
            </div>
            <span className="mt-1.5 block text-[11px] text-ink-3">
              {qty > 1 && isEmailInput
                ? t({ en: `For ${qty} items, separate emails with commas or use one for all.`, fa: `برای ${num(qty, lang)} عدد، ایمیل‌ها را با کاما جدا کنید یا یک ایمیل بنویسید.` })
                : t({ en: 'The invite or upgrade goes to this email.', fa: 'دعوت‌نامه یا فعال‌سازی روی همین ایمیل انجام می‌شود.' })}
            </span>
          </label>
        </div>
      )}

      <div className="kicker mb-2 mt-5">{t({ en: 'Payment method', fa: 'روش پرداخت' })}</div>
      {methods.length > 0 ? (
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={t({ en: 'Payment method', fa: 'روش پرداخت' })}>
          {methods.map((m) => {
            const on = method === m.id;
            return (
              <button
                key={m.id}
                type="button"
                role="radio"
                aria-checked={on}
                disabled={m.disabled}
                onClick={() => setPicked(m.id)}
                className={`flex min-h-[62px] items-center gap-2.5 rounded-2xl border px-3 py-2.5 text-start transition disabled:opacity-45 ${
                  on ? 'border-ink bg-raised' : 'border-line bg-surface'
                }`}
              >
                <span className="size-2.5 shrink-0 rounded-full" style={{ background: m.dot }} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13.5px] font-semibold text-ink">{m.title}</span>
                  <span className="block truncate text-[11px] text-ink-3" dir={m.id === 'wallet' ? undefined : 'ltr'}>
                    {m.note ? <span className="font-semibold text-danger">{m.note}</span> : m.sub}
                  </span>
                </span>
                <span className={`grid size-5 shrink-0 place-items-center rounded-full border-2 ${on ? 'border-accent bg-accent' : 'border-line-strong'}`}>
                  {on && <span className="size-1.5 rounded-full bg-white" />}
                </span>
              </button>
            );
          })}
        </div>
      ) : null}
      {noMethod && (
        <p className="mt-2 rounded-xl bg-raised p-3 text-[12px] leading-5 text-ink-2">
          {mode === 'order'
            ? t({ en: 'Top up your wallet first, then pay from it.', fa: 'ابتدا کیف پول را شارژ کنید و سپس از کیف پول پرداخت کنید.' })
            : t({ en: 'Online payments are not available right now. Please contact support.', fa: 'در حال حاضر روش پرداختی فعال نیست. با پشتیبانی در تماس باشید.' })}
        </p>
      )}

      {mode === 'order' && (
        <>
          <div className="kicker mb-2 mt-5 flex items-center gap-1.5">
            <Ticket className="size-3.5" />
            {t({ en: 'Discount code', fa: 'کد تخفیف' })}
          </div>
          {earned.length > 0 && (
            <div className="no-scrollbar -mx-1 mb-2 flex gap-2 overflow-x-auto px-1 pb-1">
              {earned.map((cp) => {
                const on = coupon?.code === cp.code;
                return (
                  <button
                    key={cp.code}
                    type="button"
                    onClick={() => setCoupon(on ? null : { code: cp.code, percent: cp.percent })}
                    aria-pressed={on}
                    className={`flex shrink-0 items-center gap-2 rounded-xl border border-dashed px-3 py-2 text-start transition ${on ? 'border-gold bg-gold/12' : 'border-gold/35 bg-surface'}`}
                  >
                    <span className="text-[16px] font-black text-gold">{num(cp.percent, lang)}٪</span>
                    <span className="leading-tight">
                      <span dir="ltr" className="block font-mono text-[11px] font-bold">
                        {cp.code}
                      </span>
                      <span className="block text-[10.5px] text-ink-3">{tr(cp.scope, lang)}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
          {coupon && !earned.some((c) => c.code === coupon.code) ? (
            <div className="flex items-center justify-between rounded-xl border border-dashed border-gold bg-gold/10 px-3 py-2.5 text-[12.5px] font-semibold text-gold">
              <span dir="ltr" className="font-mono">
                {coupon.code} · −{coupon.percent}%
              </span>
              <button type="button" onClick={() => setCoupon(null)} aria-label={t({ en: 'Remove code', fa: 'حذف کد' })}>
                <X className="size-4" />
              </button>
            </div>
          ) : (
            <div className="flex gap-2">
              <input
                dir="ltr"
                aria-label={t({ en: 'Discount code', fa: 'کد تخفیف' })}
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value.toUpperCase().slice(0, 32))}
                placeholder={t({ en: 'Have a code?', fa: 'کد تخفیف دارید؟' })}
                className="h-11 min-w-0 flex-1 rounded-xl border border-dashed border-line-strong bg-transparent px-3 font-mono text-[13px] text-ink outline-none placeholder:font-sans placeholder:text-ink-3 focus:border-accent"
              />
              <button
                type="button"
                disabled={couponBusy || couponInput.trim().length < 3}
                onClick={() => void applyTypedCoupon()}
                className="h-11 rounded-xl bg-raised px-4 text-[13px] font-semibold text-ink disabled:opacity-40"
              >
                {couponBusy ? <Loader2 className="size-4 animate-spin" /> : t({ en: 'Apply', fa: 'اعمال' })}
              </button>
            </div>
          )}
          {couponError && <p className="mt-1.5 text-[11.5px] font-semibold text-danger">{couponError}</p>}
        </>
      )}

      <div className="mt-5 space-y-2 rounded-2xl border border-line bg-surface p-3.5 text-[13px]">
        <div className="flex justify-between text-ink-2">
          <span>{t({ en: 'Subtotal', fa: 'جمع' })}</span>
          <Price usd={subtotal} />
        </div>
        {pct > 0 && (
          <div className="flex justify-between font-semibold text-gold">
            <span>
              {t({ en: 'Discount', fa: 'تخفیف' })} {num(pct, lang)}٪
            </span>
            <span dir="ltr">
              −<Price usd={subtotal - usd} />
            </span>
          </div>
        )}
        <div className="flex justify-between border-t border-line pt-2 text-[15px] font-bold text-ink">
          <span>{t({ en: 'To pay', fa: 'مبلغ قابل پرداخت' })}</span>
          <Price usd={usd} />
        </div>
      </div>

      {errorBox}

      <button
        type="button"
        onClick={() => void pay()}
        disabled={noMethod || (needsInput && !inputValid) || dbUnavailable}
        className="btn-accent mt-5 h-12 w-full rounded-full text-[14.5px] font-bold disabled:opacity-40 disabled:shadow-none"
      >
        {current?.cta ?? t({ en: 'Continue', fa: 'ادامه' })}
      </button>
      <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-ink-3">
        <ShieldCheck className="size-3.5" />
        {t({ en: 'Secure checkout · refund if not delivered', fa: 'پرداخت امن · بازگشت وجه در صورت عدم تحویل' })}
      </p>
    </div>
  );
}
