import type { Metadata } from 'next';
import { cacheLife, cacheTag } from 'next/cache';
import { notFound } from 'next/navigation';
import { getDb, getPreviewShopCatalog, getShopCatalog, SHOP_SEED_PRODUCTS } from '@vigas/db';
import { WebShopClient } from '@/components/shop/web-shop-client';
import { JsonLd } from '@/components/ui';
import { absoluteUrl } from '@/lib/env';
import { PREVIEW_MODE } from '@/lib/preview';

export const instant = false;

export async function generateStaticParams() {
  return SHOP_SEED_PRODUCTS.map((p) => ({ slug: p.slug }));
}

async function loadCatalog() {
  'use cache';
  cacheLife('content');
  cacheTag('shop');
  return PREVIEW_MODE ? getPreviewShopCatalog() : await getShopCatalog(getDb()).catch(() => getPreviewShopCatalog());
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const catalog = await loadCatalog();
  const product = catalog.products.find((p) => p.slug === slug);
  if (!product) return { title: 'محصول یافت نشد | ویگاس استور', robots: { index: false } };
  return {
    title: `خرید ${product.titleFa} | ویگاس استور`,
    description: product.descriptionFa || product.subtitleFa,
    alternates: {
      canonical: absoluteUrl(`/shop/p/${product.slug}`),
    },
  };
}

export default async function WebShopProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const catalog = await loadCatalog();
  const product = catalog.products.find((p) => p.slug === slug);
  if (!product) notFound();

  const productLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.titleFa,
    alternateName: product.titleEn,
    description: product.descriptionFa || product.subtitleFa,
    brand: { '@type': 'Brand', name: product.brand },
    sku: product.slug,
    aggregateRating: {
      '@type': 'AggregateRating',
      ratingValue: product.rating,
      reviewCount: Math.max(12, product.soldCount),
    },
    offers: {
      '@type': 'AggregateOffer',
      priceCurrency: 'USD',
      lowPrice: (product.minUsdMicros / 1_000_000).toFixed(2),
      highPrice: (product.maxUsdMicros / 1_000_000).toFixed(2),
      offerCount: product.variants.length,
      availability: product.totalStock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
    },
  };

  return (
    <>
      <JsonLd data={productLd} />
      <WebShopClient initialCatalog={catalog} initialProductSlug={product.slug} />
    </>
  );
}
