'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import {
  ArrowUpRight,
  LayoutDashboard,
  Menu,
  Settings,
  ClipboardList,
  X,
} from 'lucide-react';
import { LogoMark } from '@/components/brand/logo';
import { InstagramIcon } from '@/components/brand/instagram-icon';
import { SignOutButton } from '@/components/admin/sign-out-button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type { AdminRole } from '@/types/database';

const NAV = [
  { href: '/admin', label: 'Dashboard', icon: LayoutDashboard, exact: true },
  { href: '/admin/applications', label: 'Applications', icon: ClipboardList },
  { href: '/admin/instagram', label: 'Instagram', icon: InstagramIcon },
  { href: '/admin/settings', label: 'Settings', icon: Settings },
] as const;

export type AdminIdentity = {
  email: string;
  fullName: string | null;
  role: AdminRole;
};

/**
 * Admin console shell.
 *
 * A quiet operations interface: fixed rail on desktop, sheet on mobile, and
 * nothing decorative competing with the data.
 */
export function AdminShell({
  identity,
  pendingCount,
  children,
}: {
  identity: AdminIdentity;
  pendingCount: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = React.useState(false);

  const isActive = (href: string, exact?: boolean) =>
    exact ? pathname === href : pathname.startsWith(href);

  const nav = (
    <nav aria-label="Admin" className="flex-1 px-3 py-4">
      <ul className="space-y-0.5">
        {NAV.map((item) => {
          const active = isActive(item.href, 'exact' in item ? item.exact : false);
          const Icon = item.icon;

          return (
            <li key={item.href}>
              <Link
                href={item.href}
                onClick={() => setMenuOpen(false)}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex items-center gap-3 rounded-xs px-3 py-2.5 text-sm font-medium',
                  'transition-colors duration-150',
                  active
                    ? 'bg-ink-50/[0.08] text-bone'
                    : 'text-ink-350 hover:bg-ink-50/[0.05] hover:text-ink-100'
                )}
              >
                <Icon className="size-4 shrink-0" aria-hidden="true" />
                <span className="flex-1">{item.label}</span>
                {item.href === '/admin/applications' && pendingCount > 0 ? (
                  <span
                    className="font-mono text-[0.625rem] text-ink-300 tabular-nums"
                    aria-label={`${pendingCount} awaiting review`}
                  >
                    {pendingCount}
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>

      <div className="mt-6 border-t border-ink-50/10 pt-4">
        <Link
          href="/"
          onClick={() => setMenuOpen(false)}
          className="flex items-center gap-3 rounded-xs px-3 py-2.5 text-sm text-ink-400 transition-colors hover:bg-ink-50/[0.05] hover:text-ink-100"
        >
          <ArrowUpRight className="size-4 shrink-0" aria-hidden="true" />
          View public site
        </Link>
      </div>
    </nav>
  );

  const identityBlock = (
    <div className="border-t border-ink-50/10 p-4">
      <p className="truncate text-[0.8125rem] font-medium text-ink-100">
        {identity.fullName ?? identity.email}
      </p>
      <div className="mt-2 flex items-center gap-2">
        <Badge variant="outline">
          {identity.role === 'super_admin' ? 'Super Admin' : 'Admin'}
        </Badge>
      </div>
      {identity.fullName ? (
        <p className="mt-2 truncate text-[0.75rem] text-ink-500">
          {identity.email}
        </p>
      ) : null}
      <SignOutButton className="mt-4 w-full justify-start" variant="subtle" />
    </div>
  );

  return (
    <div className="min-h-dvh bg-ink-950">
      {/* Desktop rail ------------------------------------------------- */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-ink-50/10 bg-ink-925 lg:flex">
        <div className="flex h-16 shrink-0 items-center gap-3 border-b border-ink-50/10 px-5">
          <LogoMark className="h-6 w-auto text-bone" />
          <span className="font-mono text-[0.625rem] tracking-[0.2em] text-ink-400 uppercase">
            Admin
          </span>
        </div>
        {nav}
        {identityBlock}
      </aside>

      {/* Mobile bar --------------------------------------------------- */}
      <div className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-ink-50/10 bg-ink-950/90 px-4 backdrop-blur-xl lg:hidden">
        <div className="flex items-center gap-3">
          <LogoMark className="h-5 w-auto text-bone" />
          <span className="font-mono text-[0.625rem] tracking-[0.2em] text-ink-400 uppercase">
            Admin
          </span>
        </div>

        <DialogPrimitive.Root open={menuOpen} onOpenChange={setMenuOpen}>
          <DialogPrimitive.Trigger asChild>
            <button
              type="button"
              aria-label="Open admin menu"
              className="-mr-2 flex size-11 items-center justify-center rounded-xs text-bone transition-colors hover:bg-ink-50/[0.07] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bone"
            >
              <Menu className="size-5" aria-hidden="true" />
            </button>
          </DialogPrimitive.Trigger>

          <DialogPrimitive.Portal>
            <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-ink-950/70 backdrop-blur-sm data-[state=open]:animate-fade-in" />
            <DialogPrimitive.Content className="fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-ink-50/10 bg-ink-925 data-[state=open]:animate-rise-sm">
              <DialogPrimitive.Title className="sr-only">
                Admin menu
              </DialogPrimitive.Title>
              <div className="flex h-16 shrink-0 items-center justify-between border-b border-ink-50/10 px-5">
                <LogoMark className="h-6 w-auto text-bone" />
                <DialogPrimitive.Close
                  aria-label="Close menu"
                  className="-mr-2 flex size-11 items-center justify-center rounded-xs text-bone transition-colors hover:bg-ink-50/[0.07]"
                >
                  <X className="size-5" aria-hidden="true" />
                </DialogPrimitive.Close>
              </div>
              {nav}
              {identityBlock}
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
      </div>

      {/* Content ------------------------------------------------------ */}
      {/* min-w-0: a grid/flex child defaults to min-width:auto, which lets
          long references, emails and mono strings push the page wider than the
          viewport instead of truncating. */}
      <div className="min-w-0 lg:pl-64">
        <main id="main" tabIndex={-1} className="min-w-0 focus:outline-none">
          {children}
        </main>
      </div>
    </div>
  );
}

/** Consistent page header inside the console. */
export function AdminPageHeader({
  title,
  description,
  action,
  breadcrumb,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  breadcrumb?: { label: string; href: string }[];
}) {
  return (
    <div className="border-b border-ink-50/10 bg-ink-950 px-5 py-8 sm:px-8 lg:px-10 lg:py-10">
      {breadcrumb && breadcrumb.length > 0 ? (
        <nav aria-label="Breadcrumb" className="mb-4">
          <ol className="flex flex-wrap items-center gap-2 font-mono text-[0.625rem] tracking-[0.16em] text-ink-500 uppercase">
            {breadcrumb.map((crumb, index) => (
              <li key={crumb.href} className="flex items-center gap-2">
                {index > 0 ? <span aria-hidden="true">/</span> : null}
                <Link
                  href={crumb.href}
                  className="rounded-xs transition-colors hover:text-ink-200"
                >
                  {crumb.label}
                </Link>
              </li>
            ))}
          </ol>
        </nav>
      ) : null}

      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-bone sm:text-3xl">
            {title}
          </h1>
          {description ? (
            <p className="mt-2 max-w-2xl text-[0.9375rem] leading-relaxed text-ink-400">
              {description}
            </p>
          ) : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
    </div>
  );
}

export function AdminPageBody({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('min-w-0 px-5 py-8 sm:px-8 lg:px-10', className)}>
      {children}
    </div>
  );
}
