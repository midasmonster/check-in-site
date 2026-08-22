import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';
import {
  APPLICATION_STATUS_LABELS,
  type ApplicationStatus,
} from '@/types/database';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-xs border px-2 py-1 font-mono text-[0.6875rem] leading-none font-medium tracking-[0.1em] uppercase whitespace-nowrap',
  {
    variants: {
      variant: {
        default: 'border-ink-50/16 bg-ink-850 text-ink-200',
        outline: 'border-ink-50/20 bg-transparent text-ink-250',
        solid: 'border-bone bg-bone text-ink-950',
        pending: 'border-ink-50/16 bg-ink-850 text-ink-250',
        under_review: 'border-status-review/40 bg-status-review/10 text-status-review',
        approved: 'border-status-approved/40 bg-status-approved/10 text-status-approved',
        rejected: 'border-status-rejected/40 bg-status-rejected/10 text-status-rejected',
      },
    },
    defaultVariants: { variant: 'default' },
  }
);

export function Badge({
  className,
  variant,
  ...props
}: React.ComponentProps<'span'> & VariantProps<typeof badgeVariants>) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

const STATUS_DOT: Record<ApplicationStatus, string> = {
  pending: 'bg-status-pending',
  under_review: 'bg-status-review',
  approved: 'bg-status-approved',
  rejected: 'bg-status-rejected',
};

/**
 * Status is communicated by the label first and the colour second, so it stays
 * legible for colour-blind readers and in monochrome print.
 */
export function StatusBadge({
  status,
  className,
  pulse = false,
}: {
  status: ApplicationStatus;
  className?: string;
  pulse?: boolean;
}) {
  return (
    <Badge variant={status} className={className}>
      <span
        aria-hidden="true"
        className={cn(
          'size-1.5 rounded-full',
          STATUS_DOT[status],
          pulse && status === 'under_review' && 'animate-pulse-dot'
        )}
      />
      {APPLICATION_STATUS_LABELS[status]}
    </Badge>
  );
}

export { badgeVariants };
