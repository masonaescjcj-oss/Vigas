import { Suspense } from 'react';
import { adminGetEngagementOverview, adminGetShopOverview, getDb } from '@vigas/db';
import { AdminPage, AdminSkeleton } from '@/components/admin/admin-shell';
import { ShopManager, type AdminShopOverviewPayload } from '@/components/admin/shop-manager';
import { getAdminUser } from '@/lib/admin';
import { PREVIEW_MODE } from '@/lib/preview';
import { pageMetadata } from '@/lib/seo';
import { getShopPaymentCapabilities } from '@/lib/shop-server';

export const metadata = pageMetadata({
  title: 'Telegram Store & Marketing Engine — Admin',
  description: 'Manage Vigas Telegram Mini App Store, shop.vigas.app products, auto-stock pool, orders, tasks, and payment gateways.',
  path: '/admin/shop',
  noindex: true,
});

export default function AdminShopPage() {
  return (
    <AdminPage
      active="shop"
      crumbs={[{ name: 'TG Shop & Store' }]}
      title={
        <>
          Vigas <em className="hi">Store.</em>
        </>
      }
    >
      <Suspense fallback={<AdminSkeleton />}>
        <AdminShopLoader />
      </Suspense>
    </AdminPage>
  );
}

async function AdminShopLoader() {
  await getAdminUser();
  if (PREVIEW_MODE) {
    return <ShopManager initial={null} />;
  }
  const db = getDb();
  const initial: AdminShopOverviewPayload | null = await Promise.all([
    adminGetShopOverview(db),
    adminGetEngagementOverview(db),
    getShopPaymentCapabilities(db),
  ])
    .then(([overview, engagement, capabilities]) => ({ ...overview, ...engagement, capabilities }))
    .catch(() => null);

  return <ShopManager initial={initial} />;
}
