import { Suspense } from 'react';
import { getDb, listContentReports } from '@vigas/db';
import { AdminPage, AdminSkeleton } from '@/components/admin/admin-shell';
import { ReportsManager } from '@/components/admin/reports-manager';
import { getAdminUser } from '@/lib/admin';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'Reports — Admin',
  description: 'AI answers people flagged from the Vigas apps.',
  path: '/admin/reports',
  noindex: true,
});

export default function AdminReportsPage() {
  return (
    <AdminPage
      active="reports"
      crumbs={[{ name: 'Reports' }]}
      title={
        <>
          Flagged <em className="hi">answers.</em>
        </>
      }
    >
      <Suspense fallback={<AdminSkeleton />}>
        <ReportsLoader />
      </Suspense>
    </AdminPage>
  );
}

async function ReportsLoader() {
  await getAdminUser();
  const rows = await listContentReports(getDb(), { limit: 200 }).catch(() => []);
  return (
    <ReportsManager
      initial={rows.map((r) => ({
        ...r,
        createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : String(r.createdAt),
      }))}
    />
  );
}
