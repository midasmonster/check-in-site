import Link from 'next/link';
import type { Metadata } from 'next';
import { ArrowLeft } from 'lucide-react';
import { Logo } from '@/components/brand/logo';
import { Button } from '@/components/ui/button';
import { AviationMotion } from '@/components/site/aviation-motion';
import { InstagramIcon } from '@/components/brand/instagram-icon';
import { siteConfig } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Page not found',
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-hidden bg-ink-950">
      <AviationMotion />
      <div
        aria-hidden="true"
        className="decorative absolute inset-0 -z-10 grid-field opacity-50 [mask-image:radial-gradient(65%_55%_at_50%_45%,black,transparent)]"
      />

      <header className="container-page flex h-20 shrink-0 items-center">
        <Link
          href="/"
          className="rounded-xs text-bone transition-opacity hover:opacity-80"
        >
          <Logo size="sm" />
        </Link>
      </header>

      <main
        id="main"
        tabIndex={-1}
        className="container-page flex flex-1 items-center py-16 focus:outline-none"
      >
        <div className="max-w-2xl">
          <p className="eyebrow text-ink-500">Error 404</p>

          <h1 className="mt-6 text-display-sm font-semibold text-bone sm:text-display-md">
            This one diverted.
          </h1>

          <p className="mt-6 max-w-lg text-base leading-relaxed text-ink-300 sm:text-lg">
            The page you were looking for is not here. It may have moved, or the
            link may have been mistyped.
          </p>

          <div className="mt-10 flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg">
              <Link href="/">
                <ArrowLeft className="size-4" aria-hidden="true" />
                Back to the homepage
              </Link>
            </Button>

            <Button asChild size="lg" variant="outline">
              <Link href="/latest">See the latest content</Link>
            </Button>

            <Button asChild size="lg" variant="ghost">
              <a
                href={siteConfig.instagram.url}
                target="_blank"
                rel="noopener noreferrer me"
              >
                <InstagramIcon className="size-4" />
                {siteConfig.instagram.display}
              </a>
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
}
