'use client';

import { useState, type ReactNode } from 'react';
import { Check, Copy, Mail, PackageCheck, Star, Zap } from 'lucide-react';
import { money, num, tr, type Product } from './shop-data';
import { useStore } from './shop-store';

export function VigasMark({ className = 'h-5' }: { className?: string }) {
  // Two-eye monogram echoing the Vigas logo
  return (
    <svg viewBox="0 0 36 18" className={className} fill="none" aria-hidden>
      <circle cx="9" cy="9" r="7" stroke="currentColor" strokeWidth="2.6" />
      <circle cx="27" cy="9" r="7" stroke="currentColor" strokeWidth="2.6" />
      <circle cx="10.5" cy="9" r="2.6" fill="var(--vg-accent)" />
      <circle cx="28.5" cy="9" r="2.6" fill="var(--vg-accent)" />
    </svg>
  );
}

export function Logo({ size = 'md' }: { size?: 'md' | 'lg' }) {
  return (
    <span className="inline-flex items-center gap-2 text-ink" dir="ltr">
      <VigasMark className={size === 'lg' ? 'h-6' : 'h-[18px]'} />
      <span className={`font-serif ${size === 'lg' ? 'text-[26px]' : 'text-[22px]'} leading-none tracking-tight`}>Vigas</span>
    </span>
  );
}

export function ProductArt({ p, size = 'md', className = '' }: { p: Product; size?: 'icon' | 'xs' | 'sm' | 'md' | 'lg' | 'xl'; className?: string }) {
  const { art } = p;
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showImage = Boolean(p.imageUrl && failedUrl !== p.imageUrl);

  if (showImage && p.imageUrl) {
    if (size === 'icon') {
      return (
        <div className={`relative overflow-hidden ${className}`} style={{ background: art.bg }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={p.imageUrl}
            alt={p.name.en}
            loading="lazy"
            onError={() => setFailedUrl(p.imageUrl ?? null)}
            className="size-full object-cover"
          />
        </div>
      );
    }
    return (
      <div
        className={`relative isolate overflow-hidden ${className}`}
        style={{ background: art.bg }}
        dir="ltr"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={p.imageUrl}
          alt={p.name.en}
          loading={size === 'lg' || size === 'xl' ? 'eager' : 'lazy'}
          onError={() => setFailedUrl(p.imageUrl ?? null)}
          className="h-full w-full object-cover"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-black/15" />
      </div>
    );
  }

  if (size === 'icon')
    return (
      <div className={`grid place-items-center overflow-hidden ${className}`} style={{ background: art.bg, color: art.fg }}>
        {p.id === 'vigas-api' ? (
          <VigasMark className="h-3 text-white" />
        ) : art.dot ? (
          <span className="aspect-square w-[42%] rounded-[30%]" style={{ background: art.dot }} />
        ) : (
          <span className="text-[16px] font-black" style={{ fontFamily: 'Inter, sans-serif' }}>
            {art.mark.replace(/^II/, '')[0]}
          </span>
        )}
      </div>
    );
  const markSize = { icon: '', xs: 'text-[10px]', sm: 'text-[17px]', md: 'text-[22px]', lg: 'text-[34px]', xl: 'text-[46px]' }[size];
  const isVigas = p.id === 'vigas-api';
  return (
    <div
      className={`relative isolate flex flex-col items-center justify-center overflow-hidden ${className}`}
      style={{ background: art.bg, color: art.fg }}
      dir="ltr"
    >
      {/* sheen */}
      <div
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background: art.dark
            ? 'linear-gradient(160deg, rgba(255,255,255,0.10), transparent 40%)'
            : 'linear-gradient(180deg, transparent 55%, rgba(120,110,160,0.10))',
        }}
      />
      <div className={`flex items-center font-bold tracking-tight ${size === 'xs' ? 'gap-1 px-1' : 'gap-2'} ${markSize}`} style={{ fontFamily: 'Inter, sans-serif' }}>
        {isVigas ? (
          <>
            <VigasMark className={size === 'xs' ? 'h-2.5' : size === 'sm' ? 'h-4' : size === 'md' ? 'h-5' : 'h-8'} />
            <span className="font-serif font-normal">Vigas</span>
          </>
        ) : (
          <>
            {art.dot && <span className="inline-block aspect-square w-[0.62em] shrink-0 rounded-[30%]" style={{ background: art.dot }} />}
            <span className="truncate">{art.mark}</span>
          </>
        )}
      </div>
      {size !== 'sm' && size !== 'xs' && (
        <div className="mt-2 font-mono text-[9.5px] font-medium tracking-[0.18em] opacity-60" style={{ fontSize: size === 'xl' ? 12 : undefined }}>
          {art.sub}
        </div>
      )}
    </div>
  );
}

export function PostPurchaseDeliverableCard({ p, className = '' }: { p: Product; className?: string }) {
  const { lang, t } = useStore();
  const deliverableTitle = p.deliverableTitle
    ? tr(p.deliverableTitle, lang)
    : p.requiresInput
      ? t({ en: 'Activation / invite sent to your personal email', fa: 'فعال‌سازی / لینک دعوت روی ایمیل شخصی شما' })
      : t({ en: 'Ready-to-use account credentials or activation key', fa: 'مشخصات آماده ورود یا کد فعال‌سازی اختصاصی' });
  const postNote = p.postPurchaseNote
    ? tr(p.postPurchaseNote, lang)
    : p.requiresInput
      ? t({
          en: 'Enter your personal email at checkout. Activation details are delivered in Orders and via our Telegram bot.',
          fa: 'ایمیل شخصی خود را هنگام تکمیل خرید وارد کنید. پس از پرداخت، جزئیات فعال‌سازی در بخش سفارش‌ها و ربات تلگرام ارسال می‌شود.',
        })
      : t({
          en: 'Delivered immediately after payment on screen, in My Orders, and directly inside @vigasai Telegram bot.',
          fa: 'بلافاصله پس از پرداخت روی صفحه، در بخش «سفارش‌های من» و پیام مستقیم ربات تلگرام @vigasai تحویل می‌گیرید.',
        });

  return (
    <div className={`relative overflow-hidden rounded-2xl border border-accent/25 bg-surface p-4 ${className}`}>
      <div className="pointer-events-none absolute -end-12 -top-12 size-36 rounded-full bg-[radial-gradient(closest-side,var(--vg-glow),transparent)] opacity-55" />
      <div className="relative flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[13px] font-extrabold text-ink">
          <span className="grid size-7 shrink-0 place-items-center rounded-xl bg-accent/15 text-accent">
            {p.requiresInput ? <Mail className="size-4" /> : <PackageCheck className="size-4" />}
          </span>
          <span>{t({ en: 'What you receive after purchase', fa: 'پس از خرید چه چیزی دریافت می‌کنید؟' })}</span>
        </div>
        {p.requiresInput ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-gold/15 px-2.5 py-1 text-[10.5px] font-bold text-gold">
            <Mail className="size-3" />
            {t({ en: 'Email activation', fa: 'فعال‌سازی روی ایمیل شخصی' })}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-full bg-mint/12 px-2.5 py-1 text-[10.5px] font-bold text-mint">
            <Zap className="size-3" />
            {t({ en: 'Instant auto-delivery', fa: 'تحویل آنی خودکار' })}
          </span>
        )}
      </div>

      <div className="relative mt-3 rounded-xl border border-line bg-bg/75 p-3">
        <div className="text-[13px] font-bold text-ink">{deliverableTitle}</div>
        {p.deliverableFormatSample && (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="text-[11px] text-ink-3">{t({ en: 'Delivery format:', fa: 'فرمت تحویل:' })}</span>
            <code dir="ltr" className="rounded-lg border border-dashed border-line-strong bg-surface px-2.5 py-1 font-mono text-[11.5px] font-semibold text-accent">
              {p.deliverableFormatSample}
            </code>
          </div>
        )}
        <p className="mt-2 whitespace-pre-line text-[12px] leading-6 text-ink-2">{postNote}</p>
      </div>

      {p.requiresInput && (
        <div className="relative mt-2.5 flex items-center gap-2 rounded-xl border border-gold/25 bg-gold/[0.08] px-3 py-2 text-[11.5px] font-medium text-ink">
          <Mail className="size-3.5 shrink-0 text-gold" />
          <span>
            {t({
              en: 'You will enter your personal email in the next step (Checkout).',
              fa: 'در مرحله بعد (تکمیل خرید) ایمیل شخصی خود را برای فعال‌سازی وارد می‌کنید.',
            })}
          </span>
        </div>
      )}
    </div>
  );
}

export function Price({ usd, className = '' }: { usd: number; className?: string }) {
  const { lang, rate } = useStore();
  if (lang === 'fa')
    return (
      <span className={className}>
        {money(usd, 'fa', { short: true, rate })}
        <span className="ms-1 text-[0.72em] font-medium opacity-60">تومان</span>
      </span>
    );
  return <span className={className}>{money(usd, 'en', { rate })}</span>;
}

export function Rating({ value }: { value: number }) {
  const { lang } = useStore();
  return (
    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-ink-2">
      <Star className="size-3 fill-gold text-gold" />
      {num(value, lang)}
    </span>
  );
}

export function Badge({ kind, onArt = false }: { kind: NonNullable<Product['badge']>; onArt?: boolean }) {
  const { t } = useStore();
  const map = {
    hot: { cls: onArt ? 'bg-black/75 text-[#ff7a45] backdrop-blur-md' : 'bg-accent/15 text-accent', l: { en: 'Hot', fa: 'داغ' } },
    new: { cls: onArt ? 'bg-black/75 text-[#b49dff] backdrop-blur-md' : 'bg-violet/15 text-violet', l: { en: 'New', fa: 'جدید' } },
    best: { cls: onArt ? 'bg-black/75 text-[#f0c878] backdrop-blur-md' : 'bg-gold/15 text-gold', l: { en: '#1 Ranked', fa: 'رتبه ۱' } },
    zero: { cls: onArt ? 'bg-black/75 text-[#5ce6a0] backdrop-blur-md' : 'bg-mint/15 text-mint', l: { en: '$0 markup', fa: 'بدون کارمزد' } },
  }[kind];
  return <span className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${map.cls}`}>{t(map.l)}</span>;
}

export function CopyButton({ text, className = '' }: { text: string; className?: string }) {
  const { t } = useStore();
  const [ok, setOk] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard?.writeText(text).catch(() => {});
        setOk(true);
        setTimeout(() => setOk(false), 1400);
      }}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-line bg-raised px-2.5 py-1.5 text-[12px] font-semibold text-ink transition hover:border-line-strong ${className}`}
    >
      {ok ? <Check className="size-3.5 text-mint" /> : <Copy className="size-3.5" />}
      {ok ? t({ en: 'Copied', fa: 'کپی شد' }) : t({ en: 'Copy', fa: 'کپی' })}
    </button>
  );
}

export function Stepper({ value, onChange, max }: { value: number; onChange: (v: number) => void; max: number }) {
  const { lang } = useStore();
  return (
    <div className="flex items-center gap-1 rounded-full border border-line bg-bg p-1">
      <button
        type="button"
        disabled={value <= 1}
        onClick={() => onChange(value - 1)}
        className="grid size-8 place-items-center rounded-full bg-raised text-lg text-ink disabled:opacity-30"
      >
        −
      </button>
      <span className="w-8 text-center text-[15px] font-bold tabular-nums text-ink">{num(value, lang)}</span>
      <button
        type="button"
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
        className="grid size-8 place-items-center rounded-full bg-raised text-lg text-ink disabled:opacity-30"
      >
        +
      </button>
    </div>
  );
}

export function Segmented<V extends string>({
  value,
  onChange,
  options,
  size = 'md',
}: {
  value: V;
  onChange: (v: V) => void;
  options: { v: V; label: ReactNode }[];
  size?: 'sm' | 'md';
}) {
  return (
    <div className="inline-flex rounded-full border border-line bg-surface p-0.5">
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          onClick={() => onChange(o.v)}
          className={`rounded-full font-semibold transition ${size === 'sm' ? 'px-2.5 py-1 text-[11px]' : 'px-3.5 py-1.5 text-[12.5px]'} ${
            value === o.v ? 'bg-ink text-bg' : 'text-ink-2 hover:text-ink'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function QrFinder({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect width="7" height="7" rx="1.6" />
      <rect x="1" y="1" width="5" height="5" rx="1.1" fill="#fff" />
      <rect x="2" y="2" width="3" height="3" rx="0.7" />
    </g>
  );
}

/** Deterministic decorative QR-style matrix for crypto invoices */
export function FakeQR({ seed, size = 148 }: { seed: string; size?: number }) {
  const n = 25;
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const cells: ReactNode[] = [];
  const finder = (x: number, y: number) => x < 7 && y < 7;
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      if (finder(x, y) || finder(n - 1 - x, y) || finder(x, n - 1 - y)) continue;
      h = (h * 1103515245 + 12345) >>> 0;
      if ((h >>> 16) & 1) cells.push(<rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" />);
    }
  return (
    <svg viewBox={`-1.5 -1.5 ${n + 3} ${n + 3}`} width={size} height={size} className="rounded-xl bg-white" fill="#0a0908">
      {cells}
      <QrFinder x={0} y={0} />
      <QrFinder x={n - 7} y={0} />
      <QrFinder x={0} y={n - 7} />
    </svg>
  );
}
