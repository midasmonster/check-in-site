import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { Logo } from '@/components/brand/logo';
import { LoginForm } from '@/components/admin/login-form';
import { AviationMotion } from '@/components/site/aviation-motion';
import { getAdminSession } from '@/lib/auth';

export const metadata: Metadata = {
  title: 'Sign in',
  robots: { index: false, follow: false, nocache: true },
};

export const dynamic = 'force-dynamic';

type SearchParams = Promise<{ next?: string | string[] }>;

/**
 * Only same-site admin paths are accepted, so `?next=` can never be used to
 * bounce a signed-in administrator to an external site.
 */
function safeNext(value: string | string[] | undefined): string {
  const candidate = Array.isArray(value) ? value[0] : value;
  if (!candidate) return '/admin';
  return /^\/admin(?:\/[\w\-/[\]]*)?$/.test(candidate) ? candidate : '/admin';
}

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const next = safeNext(params.next);

  // Already signed in: no reason to show the form again.
  const session = await getAdminSession();
  if (session) redirect(next);

  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-hidden bg-ink-950">
      <AviationMotion />
      <div
        aria-hidden="true"
        className="decorative absolute inset-0 -z-10 grid-field opacity-50 [mask-image:radial-gradient(65%_55%_at_50%_45%,black,transparent)]"
      />

      <header className="container-page flex h-20 shrink-0 items-center justify-between">
        <Link
          href="/"
          className="rounded-xs text-bone transition-opacity hover:opacity-80"
        >
          <Logo size="sm" />
        </Link>

        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-xs px-2 py-2 font-mono text-[0.625rem] tracking-[0.16em] text-ink-500 uppercase transition-colors hover:text-ink-200"
        >
          <ArrowLeft className="size-3" aria-hidden="true" />
          Public site
        </Link>
      </header>

      <main
        id="main"
        tabIndex={-1}
        className="container-page flex flex-1 items-center justify-center py-12 focus:outline-none"
      >
        <div className="w-full max-w-md">
          <div className="animate-rise rounded-xs border border-ink-50/12 bg-ink-925/90 p-7 backdrop-blur-sm sm:p-10">
            <p className="eyebrow flex items-center gap-2.5 text-ink-500">
              <ShieldCheck className="size-3.5" aria-hidden="true" />
              Staff access
            </p>

            <h1 className="mt-5 text-2xl font-semibold tracking-tight text-bone sm:text-3xl">
              Sign in to the console
            </h1>

            <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink-400">
              This area is for V1 Spotting administrators. Applicants can{' '}
              <Link
                href="/application-status"
                className="rounded-xs text-ink-200 underline decoration-ink-50/30 underline-offset-4 transition-colors hover:text-bone"
              >
                check an application status
              </Link>{' '}
              without signing in.
            </p>

            <div className="mt-9">
              <LoginForm next={next} />
            </div>
          </div>

          <p className="mt-6 text-center text-[0.75rem] leading-relaxed text-ink-600">
            Sign-in attempts are rate limited and recorded in the audit log.
            Accounts are created by a super administrator — there is no
            self-service registration.
          </p>
        </div>
      </main>
    </div>
  );
}
