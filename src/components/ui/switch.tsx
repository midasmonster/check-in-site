'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

/**
 * Accessible toggle built on a native button with role="switch".
 *
 * Keyboard, screen readers and forced-colours modes all get correct behaviour
 * without a listbox library, and the visual state is expressed with contrast
 * rather than colour so it survives a monochrome palette.
 */
export function Switch({
  checked,
  onCheckedChange,
  id,
  disabled,
  describedBy,
  className,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  id?: string;
  disabled?: boolean;
  describedBy?: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      id={id}
      role="switch"
      aria-checked={checked}
      aria-describedby={describedBy}
      disabled={disabled}
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border',
        'transition-[background-color,border-color] duration-200 ease-[var(--ease-out-quint)]',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bone',
        'disabled:cursor-not-allowed disabled:opacity-45',
        checked
          ? 'border-bone bg-bone'
          : 'border-ink-50/20 bg-ink-800 hover:border-ink-50/40',
        className
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'block size-4 rounded-full transition-transform duration-200 ease-[var(--ease-out-quint)]',
          checked
            ? 'translate-x-[1.4375rem] bg-ink-950'
            : 'translate-x-[0.1875rem] bg-ink-300'
        )}
      />
    </button>
  );
}
