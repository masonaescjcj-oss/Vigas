'use client';

import type { CSSProperties } from 'react';
import type { ShopCurrency, ShopEdition, ShopProductView } from '@vigas/db';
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

interface BrandVisualMeta {
  imgSrc?: string;
  invertOnDark?: boolean;
  accent: string;
  surfaceTint: string;
  label: string;
  subtitle: string;
}

const BRAND_META: Record<string, BrandVisualMeta> = {
  vigas: {
    accent: '#FF6A1A',
    surfaceTint: 'rgba(255, 106, 26, 0.14)',
    label: 'Vigas API',
    subtitle: 'UNIFIED GATEWAY',
  },
  openai: {
    imgSrc: '/orgs/openai.png',
    invertOnDark: true,
    accent: '#10A37F',
    surfaceTint: 'rgba(16, 163, 127, 0.14)',
    label: 'OpenAI',
    subtitle: 'CHATGPT PLUS',
  },
  anthropic: {
    imgSrc: '/tools/icons/claude.png',
    accent: '#D97757',
    surfaceTint: 'rgba(217, 119, 87, 0.15)',
    label: 'Claude',
    subtitle: 'ANTHROPIC PRO',
  },
  google: {
    imgSrc: '/orgs/google.png',
    accent: '#4285F4',
    surfaceTint: 'rgba(66, 133, 244, 0.15)',
    label: 'Google AI',
    subtitle: 'GEMINI PRO + 2TB',
  },
  cursor: {
    imgSrc: '/tools/icons/cursor.png',
    accent: '#A78BFA',
    surfaceTint: 'rgba(167, 139, 250, 0.14)',
    label: 'Cursor',
    subtitle: 'AI CODE EDITOR',
  },
  perplexity: {
    imgSrc: '/tools/icons/perplexity.png',
    accent: '#20B8CD',
    surfaceTint: 'rgba(32, 184, 205, 0.15)',
    label: 'Perplexity',
    subtitle: 'DEEP RESEARCH',
  },
  elevenlabs: {
    imgSrc: '/tools/icons/elevenlabs.png',
    invertOnDark: true,
    accent: '#E5E7EB',
    surfaceTint: 'rgba(229, 231, 235, 0.1)',
    label: 'ElevenLabs',
    subtitle: 'VOICE AI STUDIO',
  },
  suno: {
    imgSrc: '/tools/icons/suno.png',
    accent: '#F472B6',
    surfaceTint: 'rgba(244, 114, 182, 0.14)',
    label: 'Suno',
    subtitle: 'AI MUSIC PRO',
  },
  telegram: {
    accent: '#29A8EA',
    surfaceTint: 'rgba(41, 168, 234, 0.16)',
    label: 'Telegram',
    subtitle: 'OFFICIAL GIFT',
  },
  linkedin: {
    accent: '#0A66C2',
    surfaceTint: 'rgba(10, 102, 194, 0.16)',
    label: 'LinkedIn',
    subtitle: 'PREMIUM COUPON',
  },
  airtable: {
    accent: '#FCB400',
    surfaceTint: 'rgba(252, 180, 0, 0.14)',
    label: 'Airtable',
    subtitle: 'TEAM PLAN 12M',
  },
  spotify: {
    accent: '#1DB954',
    surfaceTint: 'rgba(29, 185, 84, 0.15)',
    label: 'Spotify',
    subtitle: 'INDIVIDUAL PRO',
  },
  apple: {
    accent: '#E2E8F0',
    surfaceTint: 'rgba(226, 232, 240, 0.1)',
    label: 'Apple US',
    subtitle: 'OFFICIAL GIFT CARD',
  },
};

export function getBrandVisualMeta(brand: string): BrandVisualMeta {
  return (
    BRAND_META[brand.toLowerCase()] ?? {
      accent: '#FF6A1A',
      surfaceTint: 'rgba(255, 106, 26, 0.12)',
      label: brand,
      subtitle: 'OFFICIAL PLAN',
    }
  );
}

/** Crisp real brand emblem (uses bundled official PNG assets or high-precision brand SVGs). */
export function ShopBrandLogo({ brand, size = 34 }: { brand: string; size?: number }) {
  const b = brand.toLowerCase();
  const meta = getBrandVisualMeta(brand);

  if (b === 'vigas') {
    return <LogoMark size={size} color="#FF6A1A" ink="#FFFFFF" />;
  }

  if (meta.imgSrc) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={meta.imgSrc}
        alt={brand}
        width={size}
        height={size}
        loading="lazy"
        style={{
          width: size,
          height: size,
          objectFit: 'contain',
          borderRadius: Math.round(size * 0.2),
          filter: meta.invertOnDark ? 'brightness(0) invert(1)' : undefined,
        }}
      />
    );
  }

  if (b === 'telegram') {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden>
        <circle cx="16" cy="16" r="15" fill="#29A8EA" />
        <path
          d="M22.9 10.2 8.9 15.6c-.9.35-.9.9-.15 1.15l3.55 1.1 8.2-5.15c.4-.25.75-.1.45.15l-6.65 6.05-.25 3.6c.35 0 .55-.15.75-.35l1.85-1.8 3.75 2.75c.7.4 1.2.2 1.35-.65l2.45-11.55c.25-1-.35-1.45-1.4-.7z"
          fill="#FFFFFF"
        />
      </svg>
    );
  }

  if (b === 'linkedin') {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden>
        <rect x="2" y="2" width="28" height="28" rx="6" fill="#0A66C2" />
        <circle cx="10.2" cy="10.4" r="2.1" fill="#FFFFFF" />
        <rect x="8.4" y="14.1" width="3.6" height="10.2" rx="0.6" fill="#FFFFFF" />
        <path
          d="M14.4 14.1h3.4v1.45h.05c.48-.9 1.65-1.85 3.4-1.85 3.62 0 4.3 2.38 4.3 5.48v5.12h-3.6v-4.54c0-1.08-.02-2.48-1.5-2.48-1.52 0-1.75 1.18-1.75 2.4v4.62h-3.3V14.1z"
          fill="#FFFFFF"
        />
      </svg>
    );
  }

  if (b === 'spotify') {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden>
        <circle cx="16" cy="16" r="14.5" fill="#1DB954" />
        <path d="M9.6 13.1c4.1-1.2 9.2-.9 12.9 1.3" stroke="#0B0C10" strokeWidth="2.3" strokeLinecap="round" />
        <path d="M10.7 17.1c3.3-1 7.4-.6 10.4 1.1" stroke="#0B0C10" strokeWidth="2" strokeLinecap="round" />
        <path d="M11.8 20.9c2.5-.7 5.7-.4 8 .9" stroke="#0B0C10" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }

  if (b === 'airtable') {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden>
        <path d="M16 4.5 28 9.6 16 14.8 4 9.6 16 4.5z" fill="#FCB400" />
        <path d="M17.2 16.4 28 11.7v11.1L17.2 27.5V16.4z" fill="#18BFFF" />
        <path d="M14.8 16.4 4 11.7v11.1l10.8 4.7V16.4z" fill="#F82B60" />
      </svg>
    );
  }

  if (b === 'apple') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="#F8FAFC" aria-hidden>
        <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z" />
      </svg>
    );
  }

  return (
    <span
      style={{
        width: size,
        height: size,
        borderRadius: 10,
        background: meta.surfaceTint,
        color: meta.accent,
        display: 'grid',
        placeItems: 'center',
        fontWeight: 800,
        fontSize: Math.round(size * 0.48),
      }}
    >
      {brand.slice(0, 1).toUpperCase()}
    </span>
  );
}

/** High-craft studio artwork header used on Product Cards, Carousels, and Detail Pages. */
export function ShopProductCover({
  product,
  variant = 'grid',
  edition = 'fa',
  style,
}: {
  product: ShopProductView;
  variant?: 'hero' | 'grid' | 'detail' | 'web';
  edition?: ShopEdition;
  style?: CSSProperties;
}) {
  const meta = getBrandVisualMeta(product.brand);
  const badge = edition === 'fa' ? product.badgeFa : product.badgeEn;
  const firstVar = product.variants[0];
  const duration = firstVar ? (edition === 'fa' ? firstVar.durationLabelFa : firstVar.durationLabelEn) : '';
  const isInstant = firstVar?.deliveryType === 'vigas_credit' || firstVar?.deliveryType === 'auto_stock';

  if (variant === 'hero') {
    return (
      <div
        className="vg-studio-cover vg-studio-hero"
        style={{
          background: `radial-gradient(260px 180px at 85% 15%, ${meta.accent}55, transparent 72%), linear-gradient(150deg, #1b1e28 0%, #101218 100%)`,
          ...style,
        }}
      >
        <div className="vg-studio-hero-top">
          <div className="vg-studio-logo-tile lg" style={{ borderColor: `${meta.accent}44` }}>
            <ShopBrandLogo brand={product.brand} size={30} />
          </div>
          <div style={{ textAlign: 'start' }}>
            <div className="vg-studio-kicker" dir="ltr" style={{ color: meta.accent }}>
              {meta.subtitle}
            </div>
            <div className="vg-studio-wordmark" dir="ltr">
              {meta.label}
            </div>
          </div>
        </div>
        <div className="vg-studio-pills" dir="ltr">
          {product.heroPills.slice(0, 3).map((pill) => (
            <span key={pill} className="vg-studio-pill">
              {pill.replace(/^[^\w$∞+]+/, '').trim()}
            </span>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`vg-studio-cover vg-studio-${variant}`}
      style={{
        background: `radial-gradient(220px 130px at 50% 0%, ${meta.surfaceTint}, transparent 75%), linear-gradient(180deg, #151821 0%, #101219 100%)`,
        ...style,
      }}
    >
      <div className="vg-studio-top-meta">
        <span className="vg-studio-badge-soft">
          {isInstant ? (
            <>
              <Icon name="bolt" size={11} style={{ color: '#FF6A1A' }} />
              <span>{edition === 'fa' ? 'تحویل آنی' : 'Instant'}</span>
            </>
          ) : (
            <span>{badge || (edition === 'fa' ? 'اورجینال' : 'Official')}</span>
          )}
        </span>
        <span className="vg-studio-rating" dir="ltr">
          <Icon name="star" size={11} style={{ color: '#EAB308' }} />
          <span>{product.rating.toFixed(1)}</span>
        </span>
      </div>

      <div className="vg-studio-center">
        <div
          className={`vg-studio-logo-tile ${variant === 'detail' ? 'xl' : variant === 'web' ? 'lg' : 'md'}`}
          style={{ borderColor: `${meta.accent}33`, boxShadow: `0 12px 30px -10px ${meta.accent}55` }}
        >
          <ShopBrandLogo brand={product.brand} size={variant === 'detail' ? 42 : variant === 'web' ? 34 : 28} />
        </div>
        <div className="vg-studio-brand-row">
          <span className="vg-studio-brand-label" dir="ltr">
            {meta.label}
          </span>
          {duration && <span className="vg-studio-dot-sep">·</span>}
          {duration && <span className="vg-studio-dur">{duration}</span>}
        </div>
      </div>
    </div>
  );
}
