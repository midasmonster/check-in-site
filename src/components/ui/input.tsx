import * as React from 'react';
import { cn } from '@/lib/utils';

export type InputProps = React.ComponentProps<'input'> & {
  invalid?: boolean;
};

export function Input({ className, invalid, type = 'text', ...props }: InputProps) {
  return (
    <input
      type={type}
      data-slot="input"
      aria-invalid={invalid || undefined}
      className={cn(
        'block h-12 w-full rounded-xs border bg-ink-900/60 px-3.5 text-[0.9375rem] text-bone',
        'border-ink-50/14 placeholder:text-ink-400',
        'transition-[border-color,background-color] duration-200 ease-[var(--ease-out-quint)]',
        'hover:border-ink-50/24',
        'focus:border-ink-50/50 focus:bg-ink-900 focus:outline-none',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bone',
        'disabled:cursor-not-allowed disabled:opacity-50',
        'aria-invalid:border-status-rejected/70 aria-invalid:bg-status-rejected/[0.06]',
        // iOS zooms in on inputs below 16px; keep the mobile size at 16px.
        'text-base sm:text-[0.9375rem]',
        className
      )}
      {...props}
    />
  );
}

export function Textarea({
  className,
  invalid,
  ...props
}: React.ComponentProps<'textarea'> & { invalid?: boolean }) {
  return (
    <textarea
      data-slot="textarea"
      aria-invalid={invalid || undefined}
      className={cn(
        'block min-h-32 w-full resize-y rounded-xs border bg-ink-900/60 px-3.5 py-3 leading-relaxed text-bone',
        'border-ink-50/14 placeholder:text-ink-400',
        'transition-[border-color,background-color] duration-200 ease-[var(--ease-out-quint)]',
        'hover:border-ink-50/24',
        'focus:border-ink-50/50 focus:bg-ink-900 focus:outline-none',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bone',
        'disabled:cursor-not-allowed disabled:opacity-50',
        'aria-invalid:border-status-rejected/70 aria-invalid:bg-status-rejected/[0.06]',
        'text-base sm:text-[0.9375rem]',
        className
      )}
      {...props}
    />
  );
}

/**
 * Styled native select.
 *
 * Deliberately native rather than a JS listbox: it is the best experience on
 * mobile (system picker), needs no client JavaScript, and is accessible by
 * default.
 */
export function Select({
  className,
  invalid,
  children,
  ...props
}: React.ComponentProps<'select'> & { invalid?: boolean }) {
  return (
    <div className="relative">
      <select
        data-slot="select"
        aria-invalid={invalid || undefined}
        className={cn(
          'block h-12 w-full appearance-none rounded-xs border bg-ink-900/60 pr-10 pl-3.5 text-bone',
          'border-ink-50/14',
          'transition-[border-color,background-color] duration-200 ease-[var(--ease-out-quint)]',
          'hover:border-ink-50/24',
          'focus:border-ink-50/50 focus:bg-ink-900 focus:outline-none',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bone',
          'disabled:cursor-not-allowed disabled:opacity-50',
          'aria-invalid:border-status-rejected/70',
          'text-base sm:text-[0.9375rem]',
          // Native option lists inherit the page colours poorly on some
          // platforms; force a readable pair.
          '[&>option]:bg-ink-900 [&>option]:text-bone',
          className
        )}
        {...props}
      >
        {children}
      </select>
      <svg
        aria-hidden="true"
        viewBox="0 0 12 8"
        className="pointer-events-none absolute top-1/2 right-3.5 h-2 w-3 -translate-y-1/2 text-ink-300"
      >
        <path
          d="M1 1.5 6 6.5 11 1.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="square"
        />
      </svg>
    </div>
  );
}
