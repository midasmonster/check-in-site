import * as React from 'react';
import { cn } from '@/lib/utils';

/**
 * Data table primitives.
 *
 * The wrapper owns horizontal overflow so a wide table scrolls inside its own
 * container instead of making the whole page scroll sideways on mobile.
 */
export function TableWrapper({
  className,
  ...props
}: React.ComponentProps<'div'>) {
  return (
    <div
      className={cn(
        'w-full overflow-x-auto overscroll-x-contain',
        '[scrollbar-width:thin]',
        className
      )}
      {...props}
    />
  );
}

export function Table({ className, ...props }: React.ComponentProps<'table'>) {
  return (
    <table
      className={cn('w-full min-w-[52rem] border-collapse text-left', className)}
      {...props}
    />
  );
}

export function THead({ className, ...props }: React.ComponentProps<'thead'>) {
  return (
    <thead
      className={cn('border-b border-ink-50/12 bg-ink-925', className)}
      {...props}
    />
  );
}

export function TH({
  className,
  scope = 'col',
  ...props
}: React.ComponentProps<'th'>) {
  return (
    <th
      scope={scope}
      className={cn(
        'px-4 py-3 font-mono text-[0.6875rem] font-medium tracking-[0.14em] text-ink-350 uppercase whitespace-nowrap',
        className
      )}
      {...props}
    />
  );
}

export function TBody({ className, ...props }: React.ComponentProps<'tbody'>) {
  return <tbody className={cn('divide-y divide-ink-50/8', className)} {...props} />;
}

export function TR({
  className,
  interactive,
  ...props
}: React.ComponentProps<'tr'> & { interactive?: boolean }) {
  return (
    <tr
      className={cn(
        interactive &&
          'transition-colors duration-150 hover:bg-ink-50/[0.035] focus-within:bg-ink-50/[0.05]',
        className
      )}
      {...props}
    />
  );
}

export function TD({ className, ...props }: React.ComponentProps<'td'>) {
  return (
    <td
      className={cn('px-4 py-3.5 align-middle text-sm text-ink-150', className)}
      {...props}
    />
  );
}
