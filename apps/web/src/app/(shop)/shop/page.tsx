import type { Metadata } from 'next';
import { cacheLife, cacheTag } from 'next/cache';
import { getDb, getPreviewShopCatalog, getShopCatalog } from '@vigas/db';
import { WebShopClient } from '@/components/shop/web-shop-client';
import { JsonLd } from '@/components/ui';
import { absoluteUrl } from '@/lib/env';
import { PREVIEW_MODE } from '@/lib/preview';

export const metadata: Metadata = {
  title: 'ویگاس استور — خرید اشتراک ChatGPT Plus، Claude Pro، Gemini و اعتبار API',
  description:
    'فروشگاه رسمی ویگاس (shop.vigas.app): خرید اشتراک اورجینال ChatGPT Plus، Claude Pro، Google Gemini Pro، Cursor، تلگرام پریمیوم، استارز و شارژ آنی API ویگاس با تحویل سریع و پرداخت تومانی و دلاری.',
  alternates: {
    canonical: absoluteUrl('/shop'),
  },
};

async function loadCachedShopCatalog() {
  'use cache';
  cacheLife('content');
  cacheTag('shop');
  return PREVIEW_MODE ? getPreviewShopCatalog() : await getShopCatalog(getDb()).catch(() => getPreviewShopCatalog());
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
      'فروشگاه تخصصی اشتراک هوش مصنوعی (ChatGPT، Claude، Gemini، Cursor)، شارژ آنی API ویگاس، تلگرام پریمیوم و گیفت‌کارت با تحویل سریع و گارانتی.',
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
