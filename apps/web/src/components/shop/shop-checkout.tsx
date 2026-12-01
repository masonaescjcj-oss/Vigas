'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CreditCard,
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
  Ticket,
  Upload,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import { CRYPTO, DEST_CARD, genCode, money, num, toToman, tr, type PayMethod, type Plan, type Product } from './shop-data';
import { useStore } from './shop-store';
import { CopyButton, FakeQR, Price, ProductArt } from './shop-ui';

export type Step = 'method' | 'card' | 'crypto' | 'processing' | 'done';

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

function useCountdown(active: boolean, from = 15 * 60) {
  const [s, setS] = useState(from);
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setS((v) => Math.max(0, v - 1)), 1000);
    return () => clearInterval(id);
  }, [active]);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export default function Checkout({ mode, usd: subtotal, product, plan, qty = 1, onClose, onViewOrders, initialStep = 'method' }: Props) {
  const { lang, rate, settings, t, balance, placeOrder, topUp, coupons } = useStore();
  const usable = mode === 'order' && product ? coupons.filter((c) => !c.used && (!c.cat || c.cat === product.cat)) : [];
  const [coupon, setCoupon] = useState<string | null>(null);
  const pct = usable.find((c) => c.code === coupon)?.percent ?? 0;
  const usd = Math.round(subtotal * (100 - pct)) / 100;
  const fa = lang === 'fa';
  const canWallet = mode === 'order' && balance >= usd;
  const [step, setStep] = useState<Step>(initialStep);
  const [method, setMethod] = useState<PayMethod>(canWallet ? 'wallet' : fa ? 'card' : 'crypto');
  const [coin, setCoin] = useState<(typeof CRYPTO)[number]['id']>('usdt-trc');
  const [code, setCode] = useState(() => (initialStep === 'done' ? genCode() : ''));
  const [reveal, setReveal] = useState(false);
  const [last4, setLast4] = useState('');
  const [receiptName, setReceiptName] = useState('');
  const timer = useCountdown(step === 'card' || step === 'crypto');
  const uniq = useMemo(() => 147 + (Math.round(subtotal * 53) % 811), [subtotal]);
  const tomanExact = toToman(usd, rate) + uniq;
  const c = CRYPTO.find((x) => x.id === coin) ?? CRYPTO[0];
  const coinAddr =
    c.id === 'ton' && settings.tonAddress
      ? settings.tonAddress
      : c.id === 'usdt-trc' && settings.usdtTrc20Address
        ? settings.usdtTrc20Address
        : c.addr;
  const coinAmount = (usd / c.rate).toFixed(c.rate === 1 ? 2 : 3);

  const cardNumber = settings.cardNumber?.trim() || DEST_CARD.number;
  const cardBank = settings.bankName?.trim() || tr(DEST_CARD.bank, lang);
  const cardHolder = settings.cardHolder?.trim() || tr(DEST_CARD.holder, lang);

  const go = () => {
    if (method === 'wallet') return finish();
    setStep(method === 'card' ? 'card' : 'crypto');
  };

  const finish = () => {
    setStep('processing');
    setTimeout(() => {
      if (mode === 'order' && product && plan) {
        const o = placeOrder({ productId: product.id, planId: plan.id, qty, usd, method }, coupon ?? undefined, { last4 });
        setCode(o.code);
      } else {
        topUp(usd, method, { last4 });
      }
      setStep('done');
    }, 2000);
  };

  const Back = fa ? ArrowRight : ArrowLeft;
  const header = (title: string, back?: Step) => (
    <div className="flex items-center justify-between pb-4">
      {back ? (
        <button type="button" onClick={() => setStep(back)} className="grid size-9 place-items-center rounded-full border border-line bg-raised text-ink">
          <Back className="size-4" />
        </button>
      ) : (
        <span className="size-9" />
      )}
      <h3 className="text-[15px] font-bold text-ink">{title}</h3>
      <button type="button" onClick={onClose} className="grid size-9 place-items-center rounded-full border border-line bg-raised text-ink">
        <X className="size-4" />
      </button>
    </div>
  );

  if (step === 'processing') {
    const steps = [
      { en: 'Payment received', fa: 'دریافت پرداخت' },
      { en: 'Verifying with gateway', fa: 'تأیید با درگاه' },
      { en: mode === 'order' ? 'Issuing your code' : 'Crediting wallet', fa: mode === 'order' ? 'صدور کد شما' : 'شارژ کیف پول' },
    ];
    return (
      <div className="flex flex-col items-center py-10 text-center anim-fade">
        <div className="relative grid size-20 place-items-center">
          <div className="glow-orb absolute inset-0" />
          <Loader2 className="size-10 animate-spin text-accent" />
        </div>
        <h3 className="mt-5 text-lg font-bold text-ink">{t({ en: 'Confirming payment', fa: 'در حال تأیید پرداخت' })}</h3>
        <div className="mt-6 w-full max-w-xs space-y-2.5 text-start">
          {steps.map((s, i) => (
            <div key={i} className="flex items-center gap-3 text-[13px] text-ink-2 anim-fade" style={{ animationDelay: `${i * 0.5}s` }}>
              <span className="grid size-5 place-items-center rounded-full bg-mint/15">
                <Check className="size-3 text-mint" />
              </span>
              {tr(s, lang)}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (step === 'done') {
    return (
      <div className="flex flex-col items-center pt-4 text-center anim-fade">
        <div className="relative grid size-20 place-items-center anim-pop">
          <div className="absolute inset-0 rounded-full bg-mint/15" />
          <div className="grid size-14 place-items-center rounded-full bg-mint text-bg">
            <Check className="size-7" strokeWidth={3} />
          </div>
        </div>
        <h3 className="mt-5 text-xl font-bold text-ink">
          {mode === 'order' ? t({ en: 'Delivered instantly', fa: 'تحویل داده شد' }) : t({ en: 'Wallet charged', fa: 'کیف پول شارژ شد' })}
        </h3>
        <p className="mt-1.5 text-[13px] text-ink-2">
          {mode === 'order'
            ? t({ en: 'Your code is also saved in Orders and sent to the bot.', fa: 'کد در بخش سفارش‌ها ذخیره و در ربات هم ارسال شد.' })
            : `+${money(usd, lang, { rate })}`}
        </p>
        {mode === 'order' && product && (
          <div className="mt-6 w-full overflow-hidden rounded-2xl border border-line bg-surface text-start">
            <div className="flex items-center gap-3 border-b border-line p-3">
              <ProductArt p={product} size="xs" className="h-11 w-16 shrink-0 rounded-lg" />
              <div className="min-w-0">
                <div className="truncate text-[13.5px] font-semibold text-ink">{tr(product.name, lang)}</div>
                <div className="text-[11.5px] text-ink-3">
                  {plan && tr(plan.label, lang)} · ×{num(qty, lang)}
                </div>
              </div>
            </div>
            <div className="p-3">
              <div className="kicker mb-2">{t({ en: 'Your code', fa: 'کد شما' })}</div>
              <div className="flex items-center gap-2">
                <div dir="ltr" className="flex-1 truncate rounded-lg border border-dashed border-line-strong bg-bg px-3 py-2.5 font-mono text-[13px] font-semibold text-ink">
                  {reveal ? code : code.replace(/[A-Z0-9]/g, (ch, i) => (i < 3 ? ch : '•'))}
                </div>
                <button type="button" onClick={() => setReveal(!reveal)} className="grid size-10 place-items-center rounded-lg border border-line bg-raised text-ink">
                  {reveal ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
                <CopyButton text={code} className="h-10" />
              </div>
            </div>
          </div>
        )}
        <div className="mt-6 grid w-full gap-2">
          {mode === 'order' && onViewOrders && (
            <button type="button" onClick={onViewOrders} className="btn-accent h-12 rounded-full text-[14.5px] font-bold">
              {t({ en: 'View in orders', fa: 'مشاهده در سفارش‌ها' })}
            </button>
          )}
          <button type="button" onClick={onClose} className="h-12 rounded-full border border-line bg-raised text-[14px] font-semibold text-ink">
            {mode === 'order' ? t({ en: 'Continue shopping', fa: 'ادامه خرید' }) : t({ en: 'Done', fa: 'تمام' })}
          </button>
        </div>
      </div>
    );
  }

  if (step === 'card') {
    return (
      <div className="anim-fade">
        {header(t({ en: 'Card to card', fa: 'کارت به کارت' }), 'method')}
        <div className="rounded-2xl border border-gold/30 bg-gold/10 p-3 text-[12.5px] leading-6 text-ink">
          <b className="text-gold">مبلغ دقیق</b> را واریز کنید تا پرداخت شما به‌صورت خودکار و در کمتر از ۲ دقیقه تأیید شود.
        </div>
        <div className="mt-4 text-center">
          <div className="kicker">مبلغ قابل پرداخت</div>
          <div className="mt-1 flex items-baseline justify-center gap-1.5">
            <span className="text-[34px] font-black tabular-nums text-ink">{tomanExact.toLocaleString('fa-IR')}</span>
            <span className="text-sm font-semibold text-ink-2">تومان</span>
          </div>
          <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-raised px-2.5 py-1 font-mono text-[11px] text-ink-2">
            <span className="size-1.5 animate-pulse rounded-full bg-accent" />
            {timer.replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[+d])} زمان باقی‌مانده
          </div>
        </div>
        {/* destination card */}
        <div className="relative mt-5 overflow-hidden rounded-2xl p-4 text-white" style={{ background: 'linear-gradient(135deg,#1a1210,#3a1608 55%,#ff5b1f 140%)' }}>
          <div className="absolute -end-10 -top-10 size-40 rounded-full bg-accent/30 blur-2xl" />
          <div className="relative flex items-center justify-between">
            <span className="text-[12px] font-semibold opacity-80">{cardBank}</span>
            <CreditCard className="size-5 opacity-80" />
          </div>
          <div dir="ltr" className="relative mt-6 text-center font-mono text-[21px] font-semibold tracking-[0.12em]">
            {cardNumber}
          </div>
          <div className="relative mt-5 flex items-center justify-between">
            <span className="text-[12.5px] opacity-80">{cardHolder}</span>
            <CopyButton text={cardNumber.replace(/[\s-]/g, '')} className="border-white/15 bg-white/10 text-white" />
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2">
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
          <label className="block cursor-pointer">
            <span className="mb-1.5 block text-[11.5px] font-semibold text-ink-2">رسید (اختیاری)</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => setReceiptName(e.target.files?.[0]?.name ?? '')}
            />
            <span className="flex h-11 items-center justify-center gap-2 rounded-xl border border-dashed border-line-strong px-2 text-[12px] text-ink-2">
              <Upload className="size-4 shrink-0" />
              <span className="truncate">{receiptName || 'بارگذاری'}</span>
            </span>
          </label>
        </div>
        <button type="button" onClick={finish} disabled={last4.length < 4} className="btn-accent mt-5 h-12 w-full rounded-full text-[14.5px] font-bold disabled:opacity-40 disabled:shadow-none">
          واریز کردم
        </button>
      </div>
    );
  }

  if (step === 'crypto') {
    return (
      <div className="anim-fade">
        {header(t({ en: 'Pay with crypto', fa: 'پرداخت با ارز دیجیتال' }), 'method')}
        <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {CRYPTO.map((x) => (
            <button
              key={x.id}
              type="button"
              onClick={() => setCoin(x.id)}
              className={`flex shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-[12px] font-semibold transition ${
                coin === x.id ? 'border-accent bg-accent/10 text-ink' : 'border-line bg-raised text-ink-2'
              }`}
            >
              <span className="size-2.5 rounded-full" style={{ background: x.color }} />
              {x.coin}
              <span className="font-mono text-[10px] opacity-60">{x.net}</span>
            </button>
          ))}
        </div>
        <div className="mt-4 flex flex-col items-center rounded-2xl border border-line bg-surface p-4">
          <div className="relative">
            <FakeQR seed={coinAddr} />
            <span className="absolute left-1/2 top-1/2 grid size-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-lg border-4 border-white text-[10px] font-black text-white" style={{ background: c.color }}>
              {c.coin[0]}
            </span>
          </div>
          <div className="kicker mt-4">{t({ en: 'Send exactly', fa: 'دقیقاً ارسال کنید' })}</div>
          <div dir="ltr" className="mt-1 font-mono text-[26px] font-semibold text-ink">
            {coinAmount} <span className="text-ink-3">{c.coin}</span>
          </div>
          <div className="mt-1 text-[11.5px] text-ink-3">
            ≈ {money(usd, lang, { rate })} · {t({ en: 'network', fa: 'شبکه' })} {c.net}
          </div>
        </div>
        <div className="mt-3 flex items-center gap-2 rounded-xl border border-line bg-bg p-2 ps-3">
          <span dir="ltr" className="flex-1 truncate font-mono text-[12px] text-ink-2">
            {coinAddr}
          </span>
          <CopyButton text={coinAddr} />
        </div>
        <div className="mt-3 flex items-center justify-between rounded-xl bg-raised px-3 py-2.5 text-[12px]">
          <span className="inline-flex items-center gap-2 text-ink-2">
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-gold opacity-60" />
              <span className="relative size-2 rounded-full bg-gold" />
            </span>
            {t({ en: 'Waiting for transaction…', fa: 'در انتظار تراکنش…' })}
          </span>
          <span dir="ltr" className="font-mono font-semibold text-ink">
            {timer}
          </span>
        </div>
        <button type="button" onClick={finish} className="btn-accent mt-5 h-12 w-full rounded-full text-[14.5px] font-bold">
          {t({ en: "I've sent the payment", fa: 'ارسال کردم' })}
        </button>
        <p className="mt-3 text-center text-[11px] text-ink-3">{t({ en: 'Secured by gateway · confirmed after 1 block', fa: 'از طریق درگاه امن · تأیید پس از ۱ بلاک' })}</p>
      </div>
    );
  }

  // method selection
  const methods: { id: PayMethod; title: string; sub: string; icon: React.ReactNode; disabled?: boolean; extra?: React.ReactNode }[] = [];
  if (mode === 'order')
    methods.push({
      id: 'wallet',
      title: t({ en: 'Vigas Wallet', fa: 'کیف پول ویگاس' }),
      sub: `${money(balance, lang, { rate })} ${t({ en: 'available', fa: 'موجودی' })}`,
      icon: <Wallet className="size-[18px]" />,
      disabled: !canWallet,
      extra: !canWallet ? <span className="text-[10.5px] font-semibold text-danger">{t({ en: 'Not enough', fa: 'ناکافی' })}</span> : <Zap className="size-4 text-gold" />,
    });
  if (fa)
    methods.push({
      id: 'card',
      title: 'کارت به کارت',
      sub: 'همه بانک‌ها · تأیید خودکار ~۲ دقیقه',
      icon: <CreditCard className="size-[18px]" />,
    });
  methods.push({
    id: 'crypto',
    title: t({ en: 'Crypto', fa: 'ارز دیجیتال' }),
    sub: 'USDT · TON · TRX',
    icon: (
      <span className="flex -space-x-1.5">
        {CRYPTO.slice(0, 3).map((x) => (
          <span key={x.id} className="size-3.5 rounded-full ring-2 ring-surface" style={{ background: x.color }} />
        ))}
      </span>
    ),
  });

  return (
    <div className="anim-fade">
      {header(mode === 'order' ? t({ en: 'Checkout', fa: 'تکمیل خرید' }) : t({ en: 'Top up wallet', fa: 'شارژ کیف پول' }))}
      {product && plan && (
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
      )}
      <div className="kicker mb-2 mt-5">{t({ en: 'Payment method', fa: 'روش پرداخت' })}</div>
      <div className="overflow-hidden rounded-2xl border border-line bg-surface">
        {methods.map((m, i) => (
          <button
            key={m.id}
            type="button"
            disabled={m.disabled}
            onClick={() => setMethod(m.id)}
            className={`flex w-full items-center gap-3 p-3.5 text-start transition disabled:opacity-45 ${i > 0 ? 'border-t border-line' : ''} ${
              method === m.id ? 'bg-accent/[0.06]' : ''
            }`}
          >
            <span className={`grid size-10 place-items-center rounded-xl ${method === m.id ? 'bg-accent text-white' : 'bg-raised text-ink'}`}>{m.icon}</span>
            <span className="min-w-0 flex-1">
              <span className="block text-[14px] font-semibold text-ink">{m.title}</span>
              <span className="block truncate text-[11.5px] text-ink-3">{m.sub}</span>
            </span>
            {m.extra}
            <span className={`grid size-5 place-items-center rounded-full border-2 ${method === m.id ? 'border-accent bg-accent' : 'border-line-strong'}`}>
              {method === m.id && <span className="size-1.5 rounded-full bg-white" />}
            </span>
          </button>
        ))}
      </div>
      {!fa && <p className="mt-2 text-[11px] text-ink-3">Card-to-card is available for Toman (IRT) payments in the Persian store.</p>}
      {usable.length > 0 && (
        <>
          <div className="kicker mb-2 mt-5 flex items-center gap-1.5">
            <Ticket className="size-3.5" />
            {t({ en: 'Your discount codes', fa: 'کدهای تخفیف شما' })}
          </div>
          <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
            {usable.map((cp) => {
              const on = coupon === cp.code;
              return (
                <button
                  key={cp.code}
                  type="button"
                  onClick={() => setCoupon(on ? null : cp.code)}
                  className={`flex shrink-0 items-center gap-2 rounded-xl border border-dashed px-3 py-2 text-start transition ${on ? 'border-gold bg-gold/12' : 'border-gold/35 bg-surface'}`}
                >
                  <span className="text-[16px] font-black text-gold">{num(cp.percent, lang)}٪</span>
                  <span className="leading-tight">
                    <span dir="ltr" className="block font-mono text-[11px] font-bold">
                      {cp.code}
                    </span>
                    <span className="block text-[10.5px] text-ink-3">{tr(cp.scope, lang)}</span>
                  </span>
                  <span className={`grid size-4 place-items-center rounded-full border ${on ? 'border-gold bg-gold text-bg' : 'border-line-strong'}`}>{on && <Check className="size-2.5" strokeWidth={4} />}</span>
                </button>
              );
            })}
          </div>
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
        <div className="flex justify-between text-ink-2">
          <span>{t({ en: 'Fee', fa: 'کارمزد' })}</span>
          <span className="font-semibold text-mint">{t({ en: 'Free', fa: 'رایگان' })}</span>
        </div>
        <div className="flex justify-between border-t border-line pt-2 text-[15px] font-bold text-ink">
          <span>{t({ en: 'Total', fa: 'مبلغ کل' })}</span>
          <Price usd={usd} />
        </div>
      </div>
      <button type="button" onClick={go} className="btn-accent mt-5 h-12 w-full rounded-full text-[14.5px] font-bold">
        {method === 'wallet' ? t({ en: 'Pay from wallet', fa: 'پرداخت از کیف پول' }) : t({ en: 'Continue', fa: 'ادامه' })}
      </button>
      <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-ink-3">
        <ShieldCheck className="size-3.5" />
        {t({ en: 'Encrypted checkout · refund if not delivered', fa: 'پرداخت امن · بازگشت وجه در صورت عدم تحویل' })}
      </p>
    </div>
  );
}
