import Link from 'next/link';
import { AviationMotion, DeltaMark } from '@/components/site/aviation-motion';
import { cn } from '@/lib/utils';

/**
 * Shared masthead for inner pages. Keeps every page opening with the same
 * rhythm: breadcrumb, eyebrow, display headline, lede.
 */
export function PageHero({
  eyebrow,
  title,
  lede,
  breadcrumb,
  children,
  motion = true,
  className,
}: {
  eyebrow: string;
  title: React.ReactNode;
  lede?: React.ReactNode;
  breadcrumb?: { label: string; href: string }[];
  children?: React.ReactNode;
  motion?: boolean;
  className?: string;
}) {
  return (
    <section
      className={cn(
        'relative isolate overflow-hidden border-b border-ink-50/10 bg-ink-950',
        'pt-[calc(var(--header-h)+3.5rem)] pb-16 sm:pb-20 lg:pt-[calc(var(--header-h)+6rem)] lg:pb-24',
        className
      )}
    >
      {motion ? <AviationMotion /> : null}
      <div
        aria-hidden="true"
        className="decorative absolute inset-0 -z-10 grid-field opacity-50 [mask-image:radial-gradient(70%_60%_at_30%_40%,black,transparent)]"
      />

      <div className="container-page">
        {breadcrumb && breadcrumb.length > 0 ? (
          <nav aria-label="Breadcrumb" className="mb-8">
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

        <p className="eyebrow flex animate-rise items-center gap-3 text-ink-400">
          <DeltaMark className="text-ink-500" />
          {eyebrow}
        </p>

        <h1 className="mt-6 max-w-4xl animate-rise text-display-sm font-semibold text-bone [animation-delay:80ms] sm:text-display-md lg:text-display-lg">
          {title}
        </h1>

        {lede ? (
          <p className="mt-7 max-w-2xl animate-rise text-base leading-relaxed text-ink-300 [animation-delay:150ms] sm:text-lg">
            {lede}
          </p>
        ) : null}

        {children ? (
          <div className="mt-10 animate-rise [animation-delay:220ms]">{children}</div>
        ) : null}
      </div>
    </section>
  );
}
