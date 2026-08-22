'use client';

import * as React from 'react';
import * as CheckboxPrimitive from '@radix-ui/react-checkbox';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

export function Checkbox({
  className,
  ...props
}: React.ComponentProps<typeof CheckboxPrimitive.Root>) {
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      className={cn(
        'peer size-5 shrink-0 rounded-xs border border-ink-50/25 bg-ink-900/60',
        'transition-[background-color,border-color] duration-200 ease-[var(--ease-out-quint)]',
        'hover:border-ink-50/45',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bone',
        'data-[state=checked]:border-bone data-[state=checked]:bg-bone data-[state=checked]:text-ink-950',
        'disabled:cursor-not-allowed disabled:opacity-50',
        'aria-invalid:border-status-rejected/70',
        className
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator className="flex items-center justify-center text-current">
        <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
}
