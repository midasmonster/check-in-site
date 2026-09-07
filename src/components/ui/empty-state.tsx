import * as React from 'react';
import { cn } from '@/lib/utils';

/**
 * Empty states get the same care as populated ones: a mark, a plain statement
 * of what is not here, one line explaining why, and an action where one exists.
 */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
  compact = false,
}: {
  icon?: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
  compact?: boolean;
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center text-center',
        compact ? 'px-6 py-10' : 'px-6 py-16 sm:py-20',
        className
      )}
    >
      {Icon ? (
        <span className="mb-5 flex size-11 items-center justify-center border border-ink-50/12 text-ink-400">
          <Icon className="size-5" aria-hidden={true} />
        </span>
      ) : null}

      <p className="text-[0.9375rem] font-medium text-ink-100">{title}</p>

      {description ? (
        <p className="mt-2 max-w-sm text-[0.8125rem] leading-relaxed text-ink-400">
          {description}
        </p>
      ) : null}

      {action ? <div className="mt-6">{action}</div> : null}
    </div>
  );
}
