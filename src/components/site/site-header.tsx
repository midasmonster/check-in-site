'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X } from 'lucide-react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { Logo } from '@/components/brand/logo';
import { InstagramIcon } from '@/components/brand/instagram-icon';
import { Button } from '@/components/ui/button';
import { AnnouncementBar } from '@/components/site/announcement-bar';
import { primaryNav, siteConfig } from '@/lib/site';
import { cn } from '@/lib/utils';

/**
 * Sticky site header.
 *
 * Transparent while the hero is on screen, then settles onto a blurred
 * hairline bar. The admin entrance is present but deliberately quiet - it is
 * a staff door, not a call to action.
 */
export function SiteHeader({
  announcement = null,
}: {
  announcement?: string | null;
}) {
  const pathname = usePathname();
  const [scrolled, setScrolled] = React.useState(false);
  const [menuOpen, setMenuOpen] = React.useState(false);

  React.useEffect(() => {
    let frame = 0;

    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        setScrolled(window.scrollY > 24);
        frame = 0;
      });
    };

    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname.startsWith(href);

  return (
    <header
      className={cn(
        'fixed inset-x-0 top-0 z-40',
        'transition-[background-color,border-color,backdrop-filter] duration-300 ease-[var(--ease-out-quint)]',
        scrolled
          ? 'border-b border-ink-50/10 bg-ink-950/85 backdrop-blur-xl'
          : 'border-b border-transparent bg-transparent'
      )}
    >
      <AnnouncementBar message={announcement} />

      <div className="container-page flex h-[var(--header-h)] items-center justify-between gap-4">
        <Link
          href="/"
          className="-m-2 rounded-xs p-2 text-bone transition-opacity duration-200 hover:opacity-80"
        >
          <Logo size="sm" className="sm:hidden" withWordmark={false} />
          <Logo size="sm" className="hidden sm:inline-flex" />
        </Link>

        {/* ---------------------------------------------------------------- */}
        {/* Desktop navigation                                               */}
        {/* ---------------------------------------------------------------- */}
        <nav
          aria-label="Primary"
          className="hidden items-center gap-1 lg:flex"
        >
          {primaryNav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive(item.href) ? 'page' : undefined}
              className={cn(
                'relative rounded-xs px-3.5 py-2 text-[0.8125rem] font-medium tracking-tight transition-colors duration-200',
                isActive(item.href)
                  ? 'text-bone'
                  : 'text-ink-300 hover:text-bone'
              )}
            >
              {item.label}
              <span
                aria-hidden="true"
                className={cn(
                  'absolute inset-x-3.5 -bottom-0.5 h-px origin-left bg-bone transition-transform duration-300 ease-[var(--ease-out-quint)]',
                  isActive(item.href) ? 'scale-x-100' : 'scale-x-0'
                )}
              />
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2 sm:gap-3">
          <a
            href={siteConfig.instagram.url}
            target="_blank"
            rel="noopener noreferrer me"
            className={cn(
              'hidden items-center gap-2 rounded-xs border border-ink-50/16 px-3.5 py-2.5 text-[0.8125rem] font-medium text-ink-200 md:inline-flex',
              'transition-[border-color,color,background-color] duration-200',
              'hover:border-ink-50/40 hover:bg-ink-50/[0.06] hover:text-bone',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bone'
            )}
          >
            <InstagramIcon className="size-4" />
            <span className="hidden lg:inline">{siteConfig.instagram.display}</span>
            <span className="sr-only lg:hidden">
              V1 Spotting on Instagram (opens in a new tab)
            </span>
          </a>

          <Button asChild size="sm" className="hidden sm:inline-flex">
            <Link href="/apply">Apply to Join</Link>
          </Button>

          {/* Discreet staff entrance. */}
          <Link
            href="/admin"
            className={cn(
              'hidden rounded-xs px-2 py-2 font-mono text-[0.625rem] tracking-[0.18em] text-ink-500 uppercase lg:inline-block',
              'transition-colors duration-200 hover:text-ink-200',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bone'
            )}
          >
            Admin
          </Link>

          {/* -------------------------------------------------------------- */}
          {/* Mobile menu                                                     */}
          {/* -------------------------------------------------------------- */}
          <DialogPrimitive.Root open={menuOpen} onOpenChange={setMenuOpen}>
            <DialogPrimitive.Trigger asChild>
              <button
                type="button"
                aria-label="Open menu"
                className="-mr-2 flex size-11 items-center justify-center rounded-xs text-bone transition-colors duration-200 hover:bg-ink-50/[0.07] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bone lg:hidden"
              >
                <Menu className="size-5" aria-hidden="true" />
              </button>
            </DialogPrimitive.Trigger>

            <DialogPrimitive.Portal>
              <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-ink-950/70 backdrop-blur-sm data-[state=open]:animate-fade-in lg:hidden" />
              <DialogPrimitive.Content
                aria-label="Site menu"
                className={cn(
                  'fixed inset-y-0 right-0 z-50 flex w-full max-w-sm flex-col',
                  'border-l border-ink-50/10 bg-ink-950',
                  'data-[state=open]:animate-rise-sm lg:hidden'
                )}
              >
                <DialogPrimitive.Title className="sr-only">
                  Site menu
                </DialogPrimitive.Title>

                <div className="flex h-[var(--header-h)] shrink-0 items-center justify-between border-b border-ink-50/10 px-5">
                  <Logo size="sm" />
                  <DialogPrimitive.Close
                    aria-label="Close menu"
                    className="-mr-2 flex size-11 items-center justify-center rounded-xs text-bone transition-colors hover:bg-ink-50/[0.07] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bone"
                  >
                    <X className="size-5" aria-hidden="true" />
                  </DialogPrimitive.Close>
                </div>

                <nav
                  aria-label="Primary"
                  className="flex-1 overflow-y-auto px-5 py-6"
                >
                  <ul className="space-y-1">
                    {primaryNav.map((item, index) => (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          onClick={() => setMenuOpen(false)}
                          aria-current={isActive(item.href) ? 'page' : undefined}
                          className={cn(
                            'flex items-baseline gap-4 rounded-xs px-2 py-3.5',
                            'text-2xl font-semibold tracking-tight',
                            'transition-colors duration-200',
                            isActive(item.href)
                              ? 'text-bone'
                              : 'text-ink-300 hover:text-bone'
                          )}
                        >
                          <span className="font-mono text-[0.625rem] tracking-[0.18em] text-ink-500 tabular-nums">
                            {String(index + 1).padStart(2, '0')}
                          </span>
                          {item.label}
                        </Link>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-8 space-y-3 border-t border-ink-50/10 pt-8">
                    <Button asChild size="lg" className="w-full">
                      <Link href="/apply" onClick={() => setMenuOpen(false)}>
                        Apply to Join
                      </Link>
                    </Button>

                    <Button asChild variant="outline" size="lg" className="w-full">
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
                </nav>

                <div className="shrink-0 border-t border-ink-50/10 px-5 py-4">
                  <div className="flex items-center justify-between">
                    <Link
                      href="/application-status"
                      onClick={() => setMenuOpen(false)}
                      className="rounded-xs py-2 text-[0.8125rem] text-ink-300 transition-colors hover:text-bone"
                    >
                      Check application status
                    </Link>
                    <Link
                      href="/admin"
                      onClick={() => setMenuOpen(false)}
                      className="rounded-xs py-2 font-mono text-[0.625rem] tracking-[0.18em] text-ink-500 uppercase transition-colors hover:text-ink-200"
                    >
                      Admin
                    </Link>
                  </div>
                </div>
              </DialogPrimitive.Content>
            </DialogPrimitive.Portal>
          </DialogPrimitive.Root>
        </div>
      </div>
    </header>
  );
}
