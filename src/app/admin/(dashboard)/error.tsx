'use client';

import * as React from 'react';
import Link from 'next/link';
import { RefreshCw, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';

/**
 * Console error boundary.
 *
 * Administrators get slightly more than a visitor would - the digest, so it
 * can be matched against a server log - but still no message, stack or query.
 * The real cause is already logged server-side with secrets redacted.
 */
export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  React.useEffect(() => {
    console.error('[admin] rendering error', error.digest ?? '');
  }, [error]);

  return (
    <div className="px-5 py-16 sm:px-8 lg:px-10">
      <div className="mx-auto max-w-xl rounded-xs border border-ink-50/12 bg-ink-925 p-8">
        <span className="flex size-11 items-center justify-center border border-status-review/40 text-status-review">
          <TriangleAlert className="size-5" aria-hidden="true" />
        </span>

        <h1 className="mt-6 text-xl font-semibold tracking-tight text-bone">
          This screen could not load
        </h1>

        <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink-400">
          Something failed while rendering. The details were logged on the
          server. Retrying usually resolves a transient database or network
          issue.
        </p>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Button onClick={reset}>
            <RefreshCw className="size-4" aria-hidden="true" />
            Try again
          </Button>
          <Button asChild variant="outline">
            <Link href="/admin">Back to the dashboard</Link>
          </Button>
        </div>

        {error.digest ? (
          <p className="mt-8 font-mono text-[0.6875rem] tracking-[0.12em] text-ink-600 uppercase">
            Reference {error.digest}
          </p>
        ) : null}
      </div>
    </div>
  );
}
