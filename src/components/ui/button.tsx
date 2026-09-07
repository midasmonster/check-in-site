'use client';

import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  [
    'relative inline-flex items-center justify-center gap-2 rounded-xs',
    'font-medium whitespace-nowrap select-none',
    'transition-[background-color,border-color,color,transform,opacity] duration-200 ease-[var(--ease-out-quint)]',
    'focus-visible:outline-2 focus-visible:outline-offset-2',
    'disabled:pointer-events-none disabled:opacity-45',
    'active:translate-y-px',
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  ].join(' '),
  {
    variants: {
      variant: {
        /** Primary CTA on the dark canvas. */
        default:
          'bg-bone text-ink-950 hover:bg-white focus-visible:outline-bone',
        /** Primary CTA on a bone / light editorial band. */
        inverse:
          'bg-ink-950 text-bone hover:bg-ink-800 focus-visible:outline-ink-950',
        outline:
          'border border-ink-50/20 bg-transparent text-bone hover:border-ink-50/45 hover:bg-ink-50/[0.06] focus-visible:outline-bone',
        'outline-inverse':
          'border border-ink-950/25 bg-transparent text-ink-900 hover:border-ink-950/55 hover:bg-ink-950/[0.05] focus-visible:outline-ink-950',
        ghost:
          'bg-transparent text-ink-200 hover:bg-ink-50/[0.07] hover:text-bone focus-visible:outline-bone',
        subtle:
          'border border-ink-50/10 bg-ink-850 text-ink-100 hover:border-ink-50/25 hover:bg-ink-800 focus-visible:outline-bone',
        destructive:
          'border border-status-rejected/45 bg-status-rejected/12 text-status-rejected hover:border-status-rejected/70 hover:bg-status-rejected/20 focus-visible:outline-status-rejected',
        link: 'h-auto p-0 text-bone underline decoration-ink-50/35 underline-offset-4 hover:decoration-bone focus-visible:outline-bone',
      },
      size: {
        sm: 'h-9 px-3.5 text-[0.8125rem]',
        default: 'h-11 px-5 text-sm',
        lg: 'h-13 px-7 text-[0.9375rem]',
        icon: 'size-10',
        'icon-sm': 'size-9',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  }
);

export type ButtonProps = React.ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
    /** Shows a spinner, disables the button and announces the busy state. */
    loading?: boolean;
    loadingText?: string;
  };

export function Button({
  className,
  variant,
  size,
  asChild = false,
  loading = false,
  loadingText,
  disabled,
  children,
  type,
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot : 'button';

  if (asChild) {
    return (
      <Comp
        data-slot="button"
        className={cn(buttonVariants({ variant, size }), className)}
        {...props}
      >
        {children}
      </Comp>
    );
  }

  return (
    <button
      data-slot="button"
      type={type ?? 'button'}
      className={cn(buttonVariants({ variant, size }), className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? (
        <>
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          <span>{loadingText ?? children}</span>
        </>
      ) : (
        children
      )}
    </button>
  );
}

export { buttonVariants };
