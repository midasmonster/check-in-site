'use client';

import * as React from 'react';
import Link from 'next/link';
import { RefreshCw } from 'lucide-react';
import { Logo } from '@/components/brand/logo';
import { Button } from '@/components/ui/button';

/**
 * Route-level error boundary.
 *
 * Deliberately says nothing about what failed. `error.message` from a server
 * component is already redacted to a digest in production, and surfacing even
 * that to a visitor is noise at best and a disclosure at worst — the digest is
 * shown only so it can be quoted in a support message.
 */
export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  React.useEffect(() => {
    // Server-side logging already captured the real cause.
    console.error('[ui] rendering error', error.digest ?? '');
  }, [error]);

  return (
    <div className="flex min-h-dvh flex-col bg-ink-950">
      <header className="container-page flex h-20 shrink-0 items-center">
        <Link
          href="/"
          className="rounded-xs text-bone transition-opacity hover:opacity-80"
        >
          <Logo size="sm" />
        </Link>
      </header>

      <main className="container-page flex flex-1 items-center py-16">
        <div className="max-w-2xl">
          <p className="eyebrow text-ink-500">Something went wrong</p>

          <h1 className="mt-6 text-display-xs font-semibold text-bone sm:text-display-sm">
            We hit turbulence.
          </h1>

          <p className="mt-6 max-w-lg text-base leading-relaxed text-ink-300">
            Something went wrong on our side. Trying again usually clears it. If
            it keeps happening, let us know on Instagram.
          </p>

          <div className="mt-10 flex flex-col gap-3 sm:flex-row">
            <Button size="lg" onClick={reset}>
              <RefreshCw className="size-4" aria-hidden="true" />
              Try again
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="/">Back to the homepage</Link>
            </Button>
          </div>

          {error.digest ? (
            <p className="mt-10 font-mono text-[0.6875rem] tracking-[0.12em] text-ink-600 uppercase">
              Reference {error.digest}
            </p>
          ) : null}
        </div>
      </main>
    </div>
  );
}
