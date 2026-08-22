import * as React from 'react';
import { cn } from '@/lib/utils';

/**
 * The one container primitive in the system.
 *
 * Panels are square-ish, hairline-bordered surfaces. There are no shadows by
 * default and no large radii - separation comes from the border and the
 * background step, which is what keeps the product looking engineered rather
 * than decorated.
 */

type PanelProps = React.ComponentProps<'div'> & {
  /** Adds a lift + border brighten on hover. Use for interactive cards only. */
  interactive?: boolean;
  tone?: 'default' | 'raised' | 'flush';
};

const tones = {
  default: 'bg-ink-925 border-ink-50/10',
  raised: 'bg-ink-900 border-ink-50/14',
  flush: 'bg-transparent border-ink-50/10',
} as const;

export function Panel({
  className,
  interactive,
  tone = 'default',
  ...props
}: PanelProps) {
  return (
    <div
      data-slot="panel"
      className={cn(
        'rounded-xs border',
        tones[tone],
        interactive &&
          'transition-[border-color,background-color,transform] duration-300 ease-[var(--ease-out-quint)] hover:-translate-y-0.5 hover:border-ink-50/28 hover:bg-ink-900',
        className
      )}
      {...props}
    />
  );
}

export function PanelHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-between gap-3 border-b border-ink-50/10 px-5 py-4',
        className
      )}
      {...props}
    />
  );
}

export function PanelTitle({ className, ...props }: React.ComponentProps<'h2'>) {
  return (
    <h2
      className={cn('text-sm font-semibold tracking-tight text-bone', className)}
      {...props}
    />
  );
}

export function PanelBody({ className, ...props }: React.ComponentProps<'div'>) {
  return <div className={cn('px-5 py-5', className)} {...props} />;
}

export function PanelFooter({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-end gap-2 border-t border-ink-50/10 px-5 py-4',
        className
      )}
      {...props}
    />
  );
}
