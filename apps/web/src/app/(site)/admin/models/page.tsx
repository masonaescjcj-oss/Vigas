import { Suspense } from 'react';
import { adminListCatalog, adminListUpstreamProviders, getDb } from '@vigas/db';
import { AdminPage, AdminSkeleton } from '@/components/admin/admin-shell';
import { ModelsManager } from '@/components/admin/models-manager';
import { getAdminUser } from '@/lib/admin';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'Models & Routing — Admin',
  description: 'Manage public models, retail pricing, free/paid status, and upstream endpoint mappings.',
  path: '/admin/models',
  noindex: true,
});

export default function AdminModelsPage() {
  return (
    <AdminPage
      active="models"
      crumbs={[{ name: 'Models & Routing' }]}
      title={
        <>
          Models &amp; <em className="hi">routing.</em>
        </>
      }
    >
      <Suspense fallback={<AdminSkeleton />}>
        <ModelsLoader />
      </Suspense>
    </AdminPage>
  );
}

async function ModelsLoader() {
  await getAdminUser();
  const db = getDb();
  const [models, upstreamProviders] = await Promise.all([
    adminListCatalog(db).catch(() => []),
    adminListUpstreamProviders(db).catch(() => []),
  ]);
  const providers = upstreamProviders.map((p) => ({
    slug: p.slug,
    name: p.name,
    kind: p.kind,
    enabled: p.enabled,
    activeKeys: p.keys.filter((k) => k.enabled).length,
  }));
  return <ModelsManager initialModels={models} initialProviders={providers} />;
}
