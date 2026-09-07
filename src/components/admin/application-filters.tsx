'use client';

import * as React from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Download, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { FieldLabel } from '@/components/ui/field';
import {
  ADMIN_PAGE_SIZE_OPTIONS,
} from '@/lib/validation';
import {
  APPLICATION_STATUSES,
  APPLICATION_STATUS_LABELS,
} from '@/types/database';

/**
 * Search / status / date filters.
 *
 * State lives in the URL, not in component state, so a filtered view is
 * shareable, survives a refresh and can be linked to from the dashboard. The
 * search box is debounced so typing does not fire a request per keystroke.
 */
export function ApplicationFilters({ total }: { total: number }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [query, setQuery] = React.useState(searchParams.get('q') ?? '');
  const [exporting, setExporting] = React.useState(false);

  const push = React.useCallback(
    (mutate: (params: URLSearchParams) => void) => {
      const params = new URLSearchParams(searchParams.toString());
      mutate(params);
      // Any filter change invalidates the current page number.
      params.delete('page');
      const next = params.toString();
      router.replace(next ? `${pathname}?${next}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams]
  );

  React.useEffect(() => {
    const current = searchParams.get('q') ?? '';
    if (query === current) return;

    const timer = window.setTimeout(() => {
      push((params) => {
        if (query.trim()) params.set('q', query.trim());
        else params.delete('q');
      });
    }, 350);

    return () => window.clearTimeout(timer);
  }, [query, push, searchParams]);

  const status = searchParams.get('status') ?? '';
  const from = searchParams.get('from') ?? '';
  const to = searchParams.get('to') ?? '';
  const perPage = searchParams.get('perPage') ?? '25';

  const hasFilters = Boolean(query || status || from || to);

  function exportUrl() {
    const params = new URLSearchParams(searchParams.toString());
    params.delete('page');
    return `/api/admin/applications/export?${params.toString()}`;
  }

  async function handleExport() {
    setExporting(true);
    try {
      // Navigating directly would lose the same-origin header the API checks,
      // so fetch it and hand the browser a blob.
      const response = await fetch(exportUrl());
      if (!response.ok) throw new Error('export failed');

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `v1-spotting-applications-${new Date()
        .toISOString()
        .slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      const { toast } = await import('sonner');
      toast.error('Export failed', {
        description: 'Please try again in a moment.',
      });
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="rounded-xs border border-ink-50/10 bg-ink-925">
      <div className="grid gap-4 p-4 sm:p-5 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <FieldLabel htmlFor="admin-search">Search</FieldLabel>
          <div className="relative mt-2">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-400"
              aria-hidden="true"
            />
            <Input
              id="admin-search"
              type="search"
              value={query}
              placeholder="Name, email, handle, reference, location"
              autoComplete="off"
              className="pl-10"
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
        </div>

        <div className="lg:col-span-3">
          <FieldLabel htmlFor="admin-status">Status</FieldLabel>
          <div className="mt-2">
            <Select
              id="admin-status"
              value={status}
              onChange={(event) =>
                push((params) => {
                  if (event.target.value) params.set('status', event.target.value);
                  else params.delete('status');
                })
              }
            >
              <option value="">All statuses</option>
              {APPLICATION_STATUSES.map((value) => (
                <option key={value} value={value}>
                  {APPLICATION_STATUS_LABELS[value]}
                </option>
              ))}
            </Select>
          </div>
        </div>

        <div className="lg:col-span-2">
          <FieldLabel htmlFor="admin-from">Submitted from</FieldLabel>
          <div className="mt-2">
            <Input
              id="admin-from"
              type="date"
              value={from}
              max={to || undefined}
              onChange={(event) =>
                push((params) => {
                  if (event.target.value) params.set('from', event.target.value);
                  else params.delete('from');
                })
              }
            />
          </div>
        </div>

        <div className="lg:col-span-2">
          <FieldLabel htmlFor="admin-to">Submitted to</FieldLabel>
          <div className="mt-2">
            <Input
              id="admin-to"
              type="date"
              value={to}
              min={from || undefined}
              onChange={(event) =>
                push((params) => {
                  if (event.target.value) params.set('to', event.target.value);
                  else params.delete('to');
                })
              }
            />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ink-50/10 px-4 py-3.5 sm:px-5">
        <div className="flex items-center gap-4">
          <p
            className="font-mono text-[0.625rem] tracking-[0.14em] text-ink-500 uppercase"
            aria-live="polite"
          >
            {total} {total === 1 ? 'application' : 'applications'}
          </p>

          {hasFilters ? (
            <button
              type="button"
              onClick={() => {
                // Reset the controlled input here rather than syncing it from
                // the URL in an effect.
                setQuery('');
                router.replace(pathname, { scroll: false });
              }}
              className="inline-flex items-center gap-1.5 rounded-xs font-mono text-[0.625rem] tracking-[0.14em] text-ink-400 uppercase transition-colors hover:text-bone focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bone"
            >
              <X className="size-3" aria-hidden="true" />
              Clear filters
            </button>
          ) : null}
        </div>

        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 font-mono text-[0.625rem] tracking-[0.14em] text-ink-500 uppercase">
            Rows
            <select
              value={perPage}
              onChange={(event) =>
                push((params) => params.set('perPage', event.target.value))
              }
              className="rounded-xs border border-ink-50/14 bg-ink-900 px-2 py-1.5 font-mono text-[0.6875rem] text-ink-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bone"
            >
              {ADMIN_PAGE_SIZE_OPTIONS.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </label>

          <Button
            variant="subtle"
            size="sm"
            loading={exporting}
            loadingText="Preparing…"
            onClick={handleExport}
          >
            <Download className="size-3.5" aria-hidden="true" />
            Export CSV
          </Button>
        </div>
      </div>
    </div>
  );
}
