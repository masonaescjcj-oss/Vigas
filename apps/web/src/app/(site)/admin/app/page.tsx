import { Suspense } from 'react';
import { normalizeAppConfig } from '@vigas/core';
import { getAppConfig, getDb, listModels } from '@vigas/db';
import { AdminPage, AdminSkeleton } from '@/components/admin/admin-shell';
import { AppConfigManager } from '@/components/admin/app-config-manager';
import { getAdminUser } from '@/lib/admin';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'Mobile app — Admin',
  description: 'Remote config for the Vigas Android and iOS apps: notices, featured models, deals, versions and feature switches.',
  path: '/admin/app',
  noindex: true,
});

export default function AdminAppPage() {
  return (
    <AdminPage
      active="app"
      crumbs={[{ name: 'Mobile app' }]}
      title={
        <>
          Mobile <em className="hi">app.</em>
        </>
      }
    >
      <Suspense fallback={<AdminSkeleton />}>
        <AppConfigLoader />
      </Suspense>
    </AdminPage>
  );
}

async function AppConfigLoader() {
  await getAdminUser();
  const db = getDb();
  const [current, models] = await Promise.all([
    getAppConfig(db).catch(() => ({ config: normalizeAppConfig(null), updatedAt: null })),
    listModels(db).catch(() => []),
  ]);
  return (
    <AppConfigManager
      initial={current}
      models={models.map((m) => ({
        id: m.id,
        name: m.name,
        org: m.org,
        inputPerMillionMicros: m.inputPerMillionMicros,
        outputPerMillionMicros: m.outputPerMillionMicros,
      }))}
    />
  );
}
