import type { Metadata } from 'next';
import { cacheLife, cacheTag } from 'next/cache';
import { getDb } from '@vigas/db';
import { WebShopClient } from '@/components/shop/web-shop-client';
import { JsonLd } from '@/components/ui';
import { absoluteUrl } from '@/lib/env';
import { PREVIEW_MODE } from '@/lib/preview';
import { loadStorefrontCatalogWithin } from '@/lib/prodseller';

export const metadata: Metadata = {
  title: 'ویگاس استور — خرید اشتراک ChatGPT Plus، CapCut Pro، Claude API و سرویس‌های دیجیتال',
  description:
    'فروشگاه رسمی ویگاس (shop.vigas.app): خرید اشتراک اورجینال ChatGPT Plus، CapCut Pro، Canva Pro، ElevenLabs، کلیدهای API، VPN و شارژ آنی API ویگاس با تحویل خودکار.',
  alternates: {
    canonical: absoluteUrl('/shop'),
  },
};

async function loadCachedShopCatalog() {
  'use cache';
  // Admin edits and the stock sync refresh the shop through the 'shop' tag.
  cacheLife('content');
  cacheTag('shop');
  const catalog = await loadStorefrontCatalogWithin(PREVIEW_MODE ? null : getDb());
  return catalog;
}

export default async function WebShopPage() {
  const catalog = await loadCachedShopCatalog();

  const ld = {
    '@context': 'https://schema.org',
    '@type': 'Store',
    name: catalog.settings.shopNameFa,
    alternateName: catalog.settings.shopNameEn,
    url: absoluteUrl('/shop'),
    description:
      'فروشگاه تخصصی اشتراک هوش مصنوعی، کلید API ویگاس، اشتراک‌های پرمیوم و سرویس‌های دیجیتال با تحویل خودکار و آنی.',
    currenciesAccepted: 'IRR, USD, USDT, XTR',
    paymentAccepted: 'Bank Card, AvexPay, OxaPay, Telegram Stars',
  };

  return (
    <>
      <JsonLd data={ld} />
      <WebShopClient initialCatalog={catalog} />
    </>
  );
}
