'use client';

import type { CSSProperties } from 'react';
import type { ShopCoverTheme, ShopCurrency, ShopEdition, ShopProductView } from '@vigas/db';
import { Icon, LogoMark } from '../ui';

export function formatIrt(amount: number, edition: ShopEdition = 'fa'): string {
  const n = Math.round(amount);
  if (edition === 'fa') {
    return `${n.toLocaleString('fa-IR')} تومان`;
  }
  return `${n.toLocaleString('en-US')} IRT`;
}

export function formatUsdMicros(micros: number): string {
  const usd = micros / 1_000_000;
  if (usd === 0) return '$0';
  if (usd < 1) return `$${usd.toFixed(2)}`;
  return Number.isInteger(usd) ? `$${usd}` : `$${usd.toFixed(2)}`;
}

export function formatShopMoney(amount: number, currency: ShopCurrency, edition: ShopEdition = 'fa'): string {
  if (currency === 'usd') return formatUsdMicros(amount);
  return formatIrt(amount, edition);
}

export function formatProductPriceRange(p: ShopProductView, edition: ShopEdition): string {
  if (edition === 'fa') {
    if (p.minIrt === p.maxIrt) return formatIrt(p.minIrt, 'fa');
    return `از ${formatIrt(p.minIrt, 'fa')}`;
  }
  if (p.minUsdMicros === p.maxUsdMicros) return formatUsdMicros(p.minUsdMicros);
  return `From ${formatUsdMicros(p.minUsdMicros)}`;
}

export function greetingByHour(edition: ShopEdition): string {
  const h = new Date().getHours();
  if (edition === 'fa') {
    if (h < 12) return 'صبح بخیر';
    if (h < 17) return 'ظهر بخیر';
    return 'عصر بخیر';
  }
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

export function coverThemeBg(theme: ShopCoverTheme, brandColor: string): string {
  switch (theme) {
    case 'light':
      return 'linear-gradient(155deg, #FFFFFF 0%, #F2F4F8 100%)';
    case 'orange':
      return 'linear-gradient(135deg, #FFB84D 0%, #FF6A1A 52%, #C93D0B 100%)';
    case 'blue':
      return 'linear-gradient(135deg, #4CC2FF 0%, #1F7BF2 58%, #0F3D8A 100%)';
    case 'emerald':
      return 'linear-gradient(135deg, #34D399 0%, #059669 55%, #064E3B 100%)';
    case 'purple':
      return 'linear-gradient(135deg, #C084FC 0%, #7C3AED 55%, #3B1278 100%)';
    case 'dark':
    default:
      return `linear-gradient(135deg, #1E212B 0%, #0E1016 70%, ${brandColor}33 100%)`;
  }
}

export function ShopBrandGlyph({ brand, size = 34, dark = false }: { brand: string; size?: number; dark?: boolean }) {
  const b = brand.toLowerCase();
  const fg = dark ? '#111318' : '#FFFFFF';

  if (b === 'vigas') {
    return <LogoMark size={size} color={dark ? '#FF6A1A' : '#FFFFFF'} ink={dark ? '#111318' : '#FFFFFF'} />;
  }
  if (b === 'openai' || b === 'chatgpt') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
        <circle cx="12" cy="12" r="9.5" stroke="#10A37F" strokeWidth="1.8" />
        <path
          d="M12 6.5c2.2 0 4 1.8 4 4v3c0 2.2-1.8 4-4 4s-4-1.8-4-4v-3c0-2.2 1.8-4 4-4zm0 2.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z"
          stroke="#10A37F"
          strokeWidth="1.7"
        />
      </svg>
    );
  }
  if (b === 'anthropic' || b === 'claude') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
        <path d="M12 3v18M4.5 7.5l15 9M19.5 7.5l-15 9" stroke={fg} strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  }
  if (b === 'google' || b === 'gemini') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
        <path d="M12 2.5c1.5 5.2 4.3 8 9.5 9.5-5.2 1.5-8 4.3-9.5 9.5-1.5-5.2-4.3-8-9.5-9.5 5.2-1.5 8-4.3 9.5-9.5z" fill={fg} />
      </svg>
    );
  }
  if (b === 'linkedin') {
    return (
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 3,
          fontWeight: 800,
          fontSize: Math.round(size * 0.62),
          color: '#0A66C2',
          letterSpacing: '-0.03em',
          fontFamily: 'var(--font-display), sans-serif',
        }}
      >
        Linked
        <span style={{ background: '#0A66C2', color: '#fff', borderRadius: 4, padding: '0 4px', lineHeight: 1.15 }}>in</span>
      </span>
    );
  }
  if (b === 'elevenlabs') {
    return (
      <span
        style={{
          fontWeight: 800,
          fontSize: Math.round(size * 0.56),
          color: '#0B0C10',
          letterSpacing: '-0.04em',
          fontFamily: 'var(--font-display), sans-serif',
        }}
      >
        IIElevenLabs
      </span>
    );
  }
  if (b === 'airtable') {
    return (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontWeight: 800, fontSize: Math.round(size * 0.6), color: '#111318' }}>
        <svg width={Math.round(size * 0.72)} height={Math.round(size * 0.72)} viewBox="0 0 24 24" fill="none" aria-hidden>
          <path d="M12 3 21 7.2 12 11.4 3 7.2 12 3z" fill="#FCB400" />
          <path d="M12.8 12.6 21 8.8v8.4l-8.2 3.8v-8.4z" fill="#18BFFF" />
          <path d="M11.2 12.6 3 8.8v8.4l8.2 3.8v-8.4z" fill="#F82B60" />
        </svg>
        Airtable
      </span>
    );
  }
  if (b === 'telegram') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
        <path d="M21 4.5 2.8 11.6c-1.2.5-1.2 1.2-.2 1.5l4.6 1.4 10.7-6.7c.5-.3 1-.1.6.2l-8.7 7.9-.3 4.7c.5 0 .7-.2 1-.5l2.4-2.3 4.9 3.6c.9.5 1.5.2 1.8-.8L22.5 5.9c.3-1.3-.5-1.9-1.5-1.4z" fill={fg} />
      </svg>
    );
  }
  if (b === 'apple') {
    return (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 800, fontSize: Math.round(size * 0.6), color: '#111318' }}>
        <Icon name="wallet" size={Math.round(size * 0.65)} />
        Apple US
      </span>
    );
  }
  if (b === 'spotify') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
        <circle cx="12" cy="12" r="9.5" stroke={fg} strokeWidth="1.8" />
        <path d="M7.5 10c3-.9 6.7-.6 9.5 1M8.3 13c2.4-.7 5.4-.4 7.7.8M9.2 15.8c1.8-.5 4-.3 5.8.6" stroke={fg} strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <span
      style={{
        fontWeight: 800,
        fontSize: Math.round(size * 0.54),
        color: fg,
        letterSpacing: '-0.02em',
        fontFamily: 'var(--font-display), sans-serif',
      }}
    >
      {brand}
    </span>
  );
}

export function ShopProductCover({
  product,
  variant = 'grid',
  edition = 'fa',
  style,
}: {
  product: ShopProductView;
  variant?: 'hero' | 'grid' | 'detail';
  edition?: ShopEdition;
  style?: CSSProperties;
}) {
  const isLight = product.coverTheme === 'light';
  const bg = coverThemeBg(product.coverTheme, product.brandColor);
  const badge = edition === 'fa' ? product.badgeFa : product.badgeEn;
  const sub = product.variants[0] ? (edition === 'fa' ? product.variants[0].durationLabelFa : product.variants[0].durationLabelEn) : '';

  if (variant === 'hero') {
    return (
      <div
        className="vg-shop-cover vg-shop-cover-hero"
        style={{ background: bg, color: isLight ? '#111318' : '#FFFFFF', ...style }}
      >
        <div className="vg-shop-cover-glow" aria-hidden />
        <div className="vg-shop-cover-brandrow">
          <span className="vg-shop-cover-iconchip">
            <ShopBrandGlyph brand={product.brand} size={22} dark={isLight} />
          </span>
          <span className="vg-shop-cover-brandtitle">{product.brand === 'Vigas' ? 'Vigas API' : product.brand}</span>
        </div>
        <div className="vg-shop-cover-pills">
          {product.heroPills.slice(0, 3).map((pill, idx) => (
            <span key={pill} className={`vg-shop-cover-pill${idx === 0 ? ' primary' : ''}`}>
              {pill}
            </span>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`vg-shop-cover vg-shop-cover-${variant}${isLight ? ' is-light' : ''}`}
      style={{ background: bg, color: isLight ? '#111318' : '#FFFFFF', ...style }}
    >
      <div className="vg-shop-cover-center">
        <ShopBrandGlyph brand={product.brand} size={variant === 'detail' ? 44 : 30} dark={isLight} />
        {!['linkedin', 'elevenlabs', 'airtable', 'apple'].includes(product.brand.toLowerCase()) && (
          <div className="vg-shop-cover-name">{product.brand}</div>
        )}
        {sub && <div className="vg-shop-cover-sub">{sub}</div>}
      </div>
      {variant === 'grid' && (
        <span className="vg-shop-rating-pill" dir="ltr">
          ★ {product.rating.toFixed(1)}
        </span>
      )}
      {variant === 'detail' && badge && <span className="vg-shop-detail-badge">{badge}</span>}
    </div>
  );
}
