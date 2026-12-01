import { Suspense } from 'react';
import { AdminPage, AdminSkeleton } from '@/components/admin/admin-shell';
import { ShopManager, type AdminShopOverviewPayload } from '@/components/admin/shop-manager';
import { getAdminUser } from '@/lib/admin';
import { buildAdminOverviewPayload } from '@/lib/admin-shop-server';
import { PREVIEW_MODE } from '@/lib/preview';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'Vigas Store CMS & ProdSeller Control — Admin',
  description: 'Manage Vigas Store real ProdSeller catalog, per-product profit margins, post-purchase delivery, images, tasks, reward boxes, and orders.',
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
  const initial: AdminShopOverviewPayload | null = await buildAdminOverviewPayload().catch(() => null);
  return <ShopManager initial={initial} />;
}
