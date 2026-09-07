import Link from 'next/link';
import { ArrowUpRight, ChevronDown, ChevronLeft, ChevronRight, Inbox, Search } from 'lucide-react';
import {
  Table,
  TableWrapper,
  TBody,
  TD,
  TH,
  THead,
  TR,
} from '@/components/ui/table';
import { StatusBadge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { Button } from '@/components/ui/button';
import { formatDate, formatDateTime, cn } from '@/lib/utils';
import type { ApplicationListResult } from '@/lib/applications';
import type { AdminApplicationsQuery } from '@/lib/validation';

const COLUMNS = [
  { key: 'full_name', label: 'Applicant', sortable: true },
  { key: 'instagram', label: 'Instagram', sortable: false },
  { key: 'location', label: 'Location', sortable: false },
  { key: 'status', label: 'Status', sortable: true },
  { key: 'created_at', label: 'Submitted', sortable: true },
  { key: 'updated_at', label: 'Last updated', sortable: true },
  { key: 'actions', label: 'Actions', sortable: false },
] as const;

function buildHref(
  query: AdminApplicationsQuery,
  overrides: Partial<Record<string, string | number | undefined>>
) {
  const params = new URLSearchParams();

  const merged: Record<string, string | number | undefined> = {
    q: query.q,
    status: query.status,
    from: query.from,
    to: query.to,
    sort: query.sort,
    dir: query.dir,
    page: query.page,
    perPage: query.perPage,
    ...overrides,
  };

  for (const [key, value] of Object.entries(merged)) {
    if (value === undefined || value === '' || value === null) continue;
    // Keep the URL tidy: omit values that are already the default.
    if (key === 'page' && value === 1) continue;
    if (key === 'perPage' && value === 25) continue;
    if (key === 'sort' && value === 'created_at' && merged.dir === 'desc') continue;
    params.set(key, String(value));
  }

  const search = params.toString();
  return search ? `/admin/applications?${search}` : '/admin/applications';
}

export function ApplicationsTable({
  result,
  query,
  hasFilters,
}: {
  result: ApplicationListResult;
  query: AdminApplicationsQuery;
  hasFilters: boolean;
}) {
  if (result.rows.length === 0) {
    return (
      <div className="rounded-xs border border-ink-50/10 bg-ink-925">
        {hasFilters ? (
          <EmptyState
            icon={Search}
            title="No applications match these filters"
            description="Try a different search term, widen the date range, or clear the status filter."
            action={
              <Button asChild variant="outline">
                <Link href="/admin/applications">Clear all filters</Link>
              </Button>
            }
          />
        ) : (
          <EmptyState
            icon={Inbox}
            title="No applications yet"
            description="Applications submitted through the public site land here the moment they are received."
            action={
              <Button asChild variant="outline">
                <Link href="/apply">Open the public application form</Link>
              </Button>
            }
          />
        )}
      </div>
    );
  }

  const from = (result.page - 1) * result.perPage + 1;
  const to = Math.min(result.page * result.perPage, result.total);

  return (
    <div className="rounded-xs border border-ink-50/10 bg-ink-925">
      <TableWrapper>
        <Table>
          <caption className="sr-only">
            Applications, {from} to {to} of {result.total}. Sorted by{' '}
            {query.sort} {query.dir === 'asc' ? 'ascending' : 'descending'}.
          </caption>

          <THead>
            <TR>
              {COLUMNS.map((column) => {
                const active = column.sortable && query.sort === column.key;
                const nextDir = active && query.dir === 'desc' ? 'asc' : 'desc';

                return (
                  <TH
                    key={column.key}
                    aria-sort={
                      active
                        ? query.dir === 'asc'
                          ? 'ascending'
                          : 'descending'
                        : undefined
                    }
                    className={column.key === 'actions' ? 'text-right' : undefined}
                  >
                    {column.sortable ? (
                      <Link
                        href={buildHref(query, {
                          sort: column.key,
                          dir: nextDir,
                          page: 1,
                        })}
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-xs transition-colors hover:text-bone',
                          active && 'text-bone'
                        )}
                      >
                        {column.label}
                        <ChevronDown
                          className={cn(
                            'size-3 transition-transform duration-200',
                            active
                              ? query.dir === 'asc'
                                ? 'rotate-180 opacity-100'
                                : 'opacity-100'
                              : 'opacity-30'
                          )}
                          aria-hidden="true"
                        />
                      </Link>
                    ) : (
                      column.label
                    )}
                  </TH>
                );
              })}
            </TR>
          </THead>

          <TBody>
            {result.rows.map((application) => (
              <TR key={application.id} interactive>
                <TD>
                  <Link
                    href={`/admin/applications/${application.id}`}
                    className="group block rounded-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bone"
                  >
                    <span className="block font-medium text-bone transition-colors group-hover:text-white">
                      {application.full_name}
                    </span>
                    <span className="mt-0.5 block truncate font-mono text-[0.6875rem] text-ink-500">
                      {application.reference} · {application.email}
                    </span>
                  </Link>
                </TD>

                <TD>
                  <a
                    href={`https://www.instagram.com/${encodeURIComponent(application.instagram_username)}/`}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="inline-flex items-center gap-1.5 rounded-xs text-ink-200 transition-colors hover:text-bone"
                  >
                    @{application.instagram_username}
                    <ArrowUpRight className="size-3 opacity-50" aria-hidden="true" />
                    <span className="sr-only">(opens Instagram in a new tab)</span>
                  </a>
                </TD>

                <TD className="text-ink-300">{application.location}</TD>

                <TD>
                  <StatusBadge status={application.status} />
                </TD>

                <TD>
                  <time
                    dateTime={application.created_at}
                    title={formatDateTime(application.created_at)}
                    className="font-mono text-[0.75rem] text-ink-300 tabular-nums"
                  >
                    {formatDate(application.created_at)}
                  </time>
                </TD>

                <TD>
                  <time
                    dateTime={application.updated_at}
                    title={formatDateTime(application.updated_at)}
                    className="font-mono text-[0.75rem] text-ink-400 tabular-nums"
                  >
                    {formatDate(application.updated_at)}
                  </time>
                </TD>

                <TD className="text-right">
                  <Button asChild variant="subtle" size="sm">
                    <Link href={`/admin/applications/${application.id}`}>
                      Review
                    </Link>
                  </Button>
                </TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </TableWrapper>

      {/* Pagination ---------------------------------------------------- */}
      <nav
        aria-label="Pagination"
        className="flex flex-wrap items-center justify-between gap-3 border-t border-ink-50/10 px-4 py-3.5 sm:px-5"
      >
        <p className="font-mono text-[0.625rem] tracking-[0.14em] text-ink-500 uppercase">
          {from}–{to} of {result.total}
        </p>

        <div className="flex items-center gap-2">
          <Button
            asChild={result.page > 1}
            variant="subtle"
            size="sm"
            disabled={result.page <= 1}
          >
            {result.page > 1 ? (
              <Link href={buildHref(query, { page: result.page - 1 })}>
                <ChevronLeft className="size-3.5" aria-hidden="true" />
                Previous
              </Link>
            ) : (
              <span>
                <ChevronLeft className="size-3.5" aria-hidden="true" />
                Previous
              </span>
            )}
          </Button>

          <span className="px-2 font-mono text-[0.6875rem] text-ink-400 tabular-nums">
            {result.page} / {result.pageCount}
          </span>

          <Button
            asChild={result.page < result.pageCount}
            variant="subtle"
            size="sm"
            disabled={result.page >= result.pageCount}
          >
            {result.page < result.pageCount ? (
              <Link href={buildHref(query, { page: result.page + 1 })}>
                Next
                <ChevronRight className="size-3.5" aria-hidden="true" />
              </Link>
            ) : (
              <span>
                Next
                <ChevronRight className="size-3.5" aria-hidden="true" />
              </span>
            )}
          </Button>
        </div>
      </nav>
    </div>
  );
}

/** Skeleton with the same row height, so switching pages does not jump. */
export function ApplicationsTableSkeleton({ rows = 8 }: { rows?: number }) {
  return (
    <div
      aria-hidden="true"
      className="rounded-xs border border-ink-50/10 bg-ink-925"
    >
      <div className="border-b border-ink-50/12 px-4 py-3.5">
        <div className="h-2.5 w-40 rounded-xs bg-ink-800" />
      </div>
      <div className="divide-y divide-ink-50/8">
        {Array.from({ length: rows }).map((_, index) => (
          <div key={index} className="flex items-center gap-6 px-4 py-4">
            <div className="flex-1 space-y-2">
              <div className="h-3 w-48 rounded-xs bg-ink-800" />
              <div className="h-2.5 w-64 rounded-xs bg-ink-850" />
            </div>
            <div className="hidden h-2.5 w-28 rounded-xs bg-ink-850 sm:block" />
            <div className="h-6 w-24 rounded-xs bg-ink-850" />
            <div className="hidden h-2.5 w-20 rounded-xs bg-ink-850 lg:block" />
          </div>
        ))}
      </div>
    </div>
  );
}
