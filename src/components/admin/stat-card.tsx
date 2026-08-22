import Link from 'next/link';
import { cn } from '@/lib/utils';

/**
 * A single figure. Numbers are the loudest thing on the page; everything else
 * is a hairline and a mono label.
 */
export function StatCard({
  label,
  value,
  hint,
  href,
  accent,
  emphasis = false,
}: {
  label: string;
  value: number | string;
  hint?: string;
  href?: string;
  /** Small coloured dot matching a status. */
  accent?: 'pending' | 'review' | 'approved' | 'rejected';
  emphasis?: boolean;
}) {
  const accentClass = accent
    ? {
        pending: 'bg-status-pending',
        review: 'bg-status-review',
        approved: 'bg-status-approved',
        rejected: 'bg-status-rejected',
      }[accent]
    : null;

  const content = (
    <>
      <div className="flex items-center gap-2">
        {accentClass ? (
          <span
            aria-hidden="true"
            className={cn('size-1.5 rounded-full', accentClass)}
          />
        ) : null}
        <p className="font-mono text-[0.625rem] tracking-[0.16em] text-ink-500 uppercase">
          {label}
        </p>
      </div>

      <p
        className={cn(
          'mt-4 font-semibold tracking-tight text-bone tabular-nums',
          emphasis ? 'text-4xl' : 'text-3xl'
        )}
      >
        {value}
      </p>

      {hint ? (
        <p className="mt-2 text-[0.75rem] leading-snug text-ink-500">{hint}</p>
      ) : null}
    </>
  );

  const className = cn(
    'block rounded-xs border border-ink-50/10 bg-ink-925 px-5 py-5',
    href &&
      'transition-[border-color,background-color] duration-200 hover:border-ink-50/25 hover:bg-ink-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bone'
  );

  if (href) {
    return (
      <Link href={href} className={className}>
        {content}
      </Link>
    );
  }

  return <div className={className}>{content}</div>;
}
