'use client';

import React, { useState } from 'react';
import { Check, Copy, Minus, Plus, Star } from 'lucide-react';
import { formatMoney, formatNum, tr, useShopStore, type StoreProduct } from './shop-store';

export function VigasMark({ size = 24 }: { size?: number }) {
  return (
    <span
      style={{
        display: 'grid',
        placeItems: 'center',
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.28),
        background: 'linear-gradient(155deg,#ff8a3d,#ff5b1f)',
        boxShadow: '0 4px 14px -2px var(--vg-glow)',
        flexShrink: 0,
      }}
    >
      <svg width={size * 0.56} height={size * 0.56} viewBox="0 0 24 24" fill="none">
        <path d="M12 2L22 20H15.5L12 13.5L8.5 20H2L12 2Z" fill="#fff" />
      </svg>
    </span>
  );
}

export function Logo({ sub }: { sub?: string }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 9 }}>
      <VigasMark size={26} />
      <span style={{ fontSize: 16, fontWeight: 800, letterSpacing: '-0.02em' }}>Vigas</span>
      {sub && (
        <span
          className="vgs-mono"
          style={{
            borderRadius: 6,
            border: '1px solid color-mix(in srgb, var(--vg-accent) 32%, transparent)',
            background: 'color-mix(in srgb, var(--vg-accent) 12%, transparent)',
            padding: '2px 7px',
            fontSize: 10.5,
            fontWeight: 700,
            color: 'var(--vg-accent)',
          }}
        >
          {sub}
        </span>
      )}
    </span>
  );
}

export function ProductArt({
  p,
  size = 'md',
  style,
}: {
  p: StoreProduct;
  size?: 'sm' | 'md' | 'lg';
  style?: React.CSSProperties;
}) {
  const { bg, fg, mark, sub, dot, dark } = p.art;
  if (size === 'sm') {
    return (
      <div
        className={`vgs-art vgs-art-sm ${dark ? '' : 'is-light-card'}`}
        style={{ background: bg, color: fg, ...style }}
      >
        <span style={{ fontSize: 11, fontWeight: 900, letterSpacing: '-0.03em' }}>
          {mark.slice(0, 2).toUpperCase()}
        </span>
      </div>
    );
  }

  return (
    <div
      className={`vgs-art ${size === 'lg' ? 'vgs-art-lg' : 'vgs-art-md'} ${dark ? '' : 'is-light-card'}`}
      style={{ background: bg, color: fg, ...style }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <span
          className="vgs-mono"
          style={{
            fontSize: size === 'lg' ? 11 : 9.5,
            fontWeight: 600,
            letterSpacing: '0.13em',
            opacity: 0.65,
            textTransform: 'uppercase',
          }}
        >
          {sub}
        </span>
        {dot && (
          <span
            style={{
              width: size === 'lg' ? 12 : 9,
              height: size === 'lg' ? 12 : 9,
              borderRadius: 999,
              background: dot,
              boxShadow: `0 0 12px ${dot}`,
              flexShrink: 0,
            }}
          />
        )}
      </div>

      <div
        style={{
          fontSize: size === 'lg' ? 38 : 22,
          fontWeight: 900,
          letterSpacing: '-0.03em',
          lineHeight: 1.05,
        }}
      >
        {mark}
      </div>
    </div>
  );
}

export function Price({
  usd,
  was,
  short,
  style,
}: {
  usd: number;
  was?: number;
  short?: boolean;
  style?: React.CSSProperties;
}) {
  const { lang, rate } = useShopStore();
  return (
    <span className="vgs-num" style={{ display: 'inline-flex', alignItems: 'baseline', gap: 6, ...style }}>
      <span>{formatMoney(usd, lang, { short, rate })}</span>
      {was && was > usd && (
        <span
          style={{
            fontSize: '0.72em',
            fontWeight: 500,
            color: 'var(--vg-ink-3)',
            textDecoration: 'line-through',
          }}
        >
          {formatMoney(was, lang, { short: true, rate })}
        </span>
      )}
    </span>
  );
}

export function Rating({ value, sold }: { value: number; sold?: number }) {
  const { lang } = useShopStore();
  return (
    <span
      className="vgs-num"
      style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11.5, color: 'var(--vg-ink-2)' }}
    >
      <Star size={12} fill="var(--vg-gold)" color="var(--vg-gold)" />
      <strong style={{ fontWeight: 700, color: 'var(--vg-ink)' }}>{value.toFixed(1)}</strong>
      {sold !== undefined && (
        <span style={{ color: 'var(--vg-ink-3)' }}>
          · {formatNum(sold, lang)} {lang === 'fa' ? 'فروش' : 'sold'}
        </span>
      )}
    </span>
  );
}

export function Badge({ type }: { type?: StoreProduct['badge'] }) {
  const { lang } = useShopStore();
  if (!type) return null;
  const map: Record<NonNullable<StoreProduct['badge']>, { label: { en: string; fa: string }; bg: string; color: string }> = {
    hot: { label: { en: 'Hot', fa: 'پرفروش' }, bg: 'rgba(255,91,31,0.16)', color: 'var(--vg-accent)' },
    new: { label: { en: 'New', fa: 'جدید' }, bg: 'rgba(139,123,255,0.16)', color: 'var(--vg-violet)' },
    best: { label: { en: 'Top pick', fa: 'برگزیده' }, bg: 'rgba(220,174,92,0.16)', color: 'var(--vg-gold)' },
    zero: { label: { en: '0% markup', fa: '۰٪ کارمزد' }, bg: 'rgba(63,214,139,0.15)', color: 'var(--vg-mint)' },
  };
  const m = map[type];
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        borderRadius: 999,
        background: m.bg,
        color: m.color,
        padding: '3px 9px',
        fontSize: 10.5,
        fontWeight: 700,
      }}
    >
      {tr(m.label, lang)}
    </span>
  );
}

export function CopyButton({ text, label }: { text: string; label?: string }) {
  const { lang } = useShopStore();
  const [ok, setOk] = useState(false);
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        navigator.clipboard?.writeText(text).catch(() => undefined);
        setOk(true);
        setTimeout(() => setOk(false), 1500);
      }}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 5,
        borderRadius: 999,
        border: '1px solid var(--vg-line-strong)',
        background: ok ? 'color-mix(in srgb, var(--vg-mint) 15%, var(--vg-raised))' : 'var(--vg-raised)',
        color: ok ? 'var(--vg-mint)' : 'var(--vg-ink)',
        padding: '6px 11px',
        fontSize: 11.5,
        fontWeight: 700,
        flexShrink: 0,
      }}
    >
      {ok ? <Check size={12} /> : <Copy size={12} />}
      <span>{ok ? (lang === 'fa' ? 'کپی شد' : 'Copied') : label || (lang === 'fa' ? 'کپی' : 'Copy')}</span>
    </button>
  );
}

export function Stepper({ value, onChange, max = 10 }: { value: number; onChange: (n: number) => void; max?: number }) {
  const { lang } = useShopStore();
  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
        borderRadius: 999,
        border: '1px solid var(--vg-line-strong)',
        background: 'var(--vg-surface)',
        padding: 3,
      }}
    >
      <button
        type="button"
        onClick={() => onChange(Math.max(1, value - 1))}
        disabled={value <= 1}
        aria-label="Decrease"
        style={{
          width: 28,
          height: 28,
          borderRadius: 999,
          display: 'grid',
          placeItems: 'center',
          background: 'var(--vg-raised)',
          opacity: value <= 1 ? 0.35 : 1,
        }}
      >
        <Minus size={13} />
      </button>
      <span className="vgs-num" style={{ minWidth: 26, textAlign: 'center', fontSize: 13.5, fontWeight: 700 }}>
        {formatNum(value, lang)}
      </span>
      <button
        type="button"
        onClick={() => onChange(Math.min(max, value + 1))}
        disabled={value >= max}
        aria-label="Increase"
        style={{
          width: 28,
          height: 28,
          borderRadius: 999,
          display: 'grid',
          placeItems: 'center',
          background: 'var(--vg-raised)',
          opacity: value >= max ? 0.35 : 1,
        }}
      >
        <Plus size={13} />
      </button>
    </div>
  );
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { v: T; label: string }[];
}) {
  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 2,
        borderRadius: 999,
        border: '1px solid var(--vg-line)',
        background: 'var(--vg-surface)',
        padding: 3,
      }}
    >
      {options.map((o) => {
        const active = value === o.v;
        return (
          <button
            key={o.v}
            type="button"
            onClick={() => onChange(o.v)}
            style={{
              borderRadius: 999,
              padding: '5px 12px',
              fontSize: 12,
              fontWeight: active ? 700 : 500,
              background: active ? 'var(--vg-raised)' : 'transparent',
              color: active ? 'var(--vg-ink)' : 'var(--vg-ink-2)',
              transition: 'all 0.14s ease',
            }}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function InvoiceQR({ seed, size = 136 }: { seed: string; size?: number }) {
  const cells = 15;
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const bits: boolean[] = [];
  for (let r = 0; r < cells; r++) {
    for (let c = 0; c < cells; c++) {
      const inTL = r < 5 && c < 5;
      const inTR = r < 5 && c >= cells - 5;
      const inBL = r >= cells - 5 && c < 5;
      if (inTL || inTR || inBL) {
        const rr = r >= cells - 5 ? r - (cells - 5) : r;
        const cc = c >= cells - 5 ? c - (cells - 5) : c;
        const border = rr === 0 || rr === 4 || cc === 0 || cc === 4;
        const center = rr === 2 && cc === 2;
        bits.push(border || center);
      } else {
        h ^= (r * 31 + c * 17) & 0xff;
        h = Math.imul(h, 16777619);
        bits.push(((h >>> 12) & 1) === 1);
      }
    }
  }
  const cell = size / cells;
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      style={{ background: '#fff', borderRadius: 14, padding: 8, boxSizing: 'content-box', display: 'block' }}
    >
      {bits.map((on, idx) =>
        on ? (
          <rect
            key={idx}
            x={(idx % cells) * cell}
            y={Math.floor(idx / cells) * cell}
            width={cell - 0.5}
            height={cell - 0.5}
            rx={1.5}
            fill="#0d0d0d"
          />
        ) : null,
      )}
    </svg>
  );
}
