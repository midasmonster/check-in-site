import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { Logo } from '@/components/brand/logo';
import { InstagramIcon } from '@/components/brand/instagram-icon';
import { footerNav, siteConfig } from '@/lib/site';

export function SiteFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-ink-50/10 bg-ink-950">
      <div className="container-page py-16 sm:py-20">
        <div className="grid gap-12 md:grid-cols-12 md:gap-8">
          {/* Brand ------------------------------------------------------- */}
          <div className="md:col-span-5 lg:col-span-6">
            <Link
              href="/"
              className="inline-block rounded-xs text-bone transition-opacity hover:opacity-80"
            >
              <Logo size="md" />
            </Link>

            <p className="mt-6 max-w-sm text-sm leading-relaxed text-ink-400">
              {siteConfig.shortDescription} Built by spotters, for spotters.
            </p>

            <a
              href={siteConfig.instagram.url}
              target="_blank"
              rel="noopener noreferrer me"
              className="group mt-7 inline-flex items-center gap-2.5 rounded-xs border border-ink-50/16 px-4 py-3 text-sm font-medium text-ink-100 transition-[border-color,background-color,color] duration-200 hover:border-ink-50/40 hover:bg-ink-50/[0.06] hover:text-bone focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bone"
            >
              <InstagramIcon className="size-4" />
              {siteConfig.instagram.display}
              <ArrowUpRight
                className="size-3.5 text-ink-400 transition-transform duration-200 group-hover:-translate-y-px group-hover:translate-x-px"
                aria-hidden="true"
              />
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          </div>

          {/* Explore ----------------------------------------------------- */}
          <nav
            aria-label="Explore"
            className="md:col-span-3 lg:col-span-3"
          >
            <h2 className="eyebrow text-ink-500">Explore</h2>
            <ul className="mt-5 space-y-3">
              {footerNav.explore.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="rounded-xs text-sm text-ink-300 transition-colors duration-200 hover:text-bone"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* Legal ------------------------------------------------------- */}
          <nav aria-label="Legal" className="md:col-span-4 lg:col-span-3">
            <h2 className="eyebrow text-ink-500">Community</h2>
            <ul className="mt-5 space-y-3">
              {footerNav.legal.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="rounded-xs text-sm text-ink-300 transition-colors duration-200 hover:text-bone"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        {/* Base line ----------------------------------------------------- */}
        <div className="mt-14 flex flex-col gap-4 border-t border-ink-50/10 pt-8 sm:flex-row sm:items-center sm:justify-between">
          <p className="font-mono text-[0.6875rem] tracking-[0.12em] text-ink-500 uppercase">
            &copy; {year} {siteConfig.name}. All rights reserved.
          </p>

          <div className="flex items-center gap-6">
            <p className="font-mono text-[0.6875rem] tracking-[0.12em] text-ink-600 uppercase">
              Photographs remain the copyright of their photographers
            </p>
            <Link
              href="/admin"
              className="rounded-xs font-mono text-[0.6875rem] tracking-[0.18em] text-ink-600 uppercase transition-colors duration-200 hover:text-ink-300"
            >
              Admin
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
