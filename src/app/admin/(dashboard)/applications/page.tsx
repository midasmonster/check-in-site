import { Suspense } from 'react';
import type { Metadata } from 'next';
import { AdminPageBody, AdminPageHeader } from '@/components/admin/admin-shell';
import { ApplicationFilters } from '@/components/admin/application-filters';
import {
  ApplicationsTable,
  ApplicationsTableSkeleton,
} from '@/components/admin/applications-table';
import { requireAdminPage } from '@/lib/auth';
import { listApplications } from '@/lib/applications';
import { adminApplicationsQuerySchema } from '@/lib/validation';

export const metadata: Metadata = { title: 'Applications' };
export const dynamic = 'force-dynamic';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

async function ApplicationsView({ searchParams }: { searchParams: SearchParams }) {
  const raw = await searchParams;

  // Every query parameter is parsed and bounded. `.catch()` on each field means
  // a hand-edited URL degrades to the default rather than erroring - and a
  // value like `perPage=100000` or `sort=password` can never reach the query.
  const query = adminApplicationsQuerySchema.parse({
    q: firstValue(raw.q),
    status: firstValue(raw.status),
    from: firstValue(raw.from),
    to: firstValue(raw.to),
    sort: firstValue(raw.sort),
    dir: firstValue(raw.dir),
    page: firstValue(raw.page),
    perPage: firstValue(raw.perPage),
  });

  const result = await listApplications(query);
  const hasFilters = Boolean(query.q || query.status || query.from || query.to);

  return (
    <div className="space-y-6">
      <ApplicationFilters total={result.total} />
      <ApplicationsTable result={result} query={query} hasFilters={hasFilters} />
    </div>
  );
}

export default async function AdminApplicationsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await requireAdminPage('/admin/applications');

  return (
    <>
      <AdminPageHeader
        title="Applications"
        description="Search, filter and review every membership application. Exports honour the filters currently applied."
        breadcrumb={[
          { label: 'Dashboard', href: '/admin' },
          { label: 'Applications', href: '/admin/applications' },
        ]}
      />

      <AdminPageBody>
        <Suspense
          fallback={
            <div className="space-y-6">
              <div
                aria-hidden="true"
                className="h-40 rounded-xs border border-ink-50/10 bg-ink-925"
              />
              <ApplicationsTableSkeleton />
            </div>
          }
        >
          <ApplicationsView searchParams={searchParams} />
        </Suspense>
      </AdminPageBody>
    </>
  );
}
