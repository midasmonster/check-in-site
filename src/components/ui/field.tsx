import * as React from 'react';
import { cn } from '@/lib/utils';

/**
 * Form field scaffolding: label, optional hint, control, and error message,
 * wired together with the aria attributes that make it usable by a screen
 * reader. Every input in the product goes through this.
 */

type FieldProps = {
  id: string;
  label: string;
  hint?: string;
  error?: string | string[];
  required?: boolean;
  /** Shown right-aligned next to the label, e.g. a character counter. */
  adornment?: React.ReactNode;
  className?: string;
  children: (props: {
    id: string;
    'aria-describedby': string | undefined;
    'aria-invalid': true | undefined;
    'aria-required': true | undefined;
  }) => React.ReactNode;
};

export function Field({
  id,
  label,
  hint,
  error,
  required,
  adornment,
  className,
  children,
}: FieldProps) {
  const message = Array.isArray(error) ? error[0] : error;
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = message ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

  return (
    <div className={cn('space-y-2', className)}>
      <div className="flex items-baseline justify-between gap-3">
        <label
          htmlFor={id}
          className="text-[0.8125rem] font-medium tracking-tight text-ink-150"
        >
          {label}
          {required ? (
            <span className="ml-1 text-ink-400" aria-hidden="true">
              *
            </span>
          ) : (
            <span className="ml-1.5 text-[0.6875rem] font-normal text-ink-400">
              optional
            </span>
          )}
        </label>
        {adornment ? (
          <span className="font-mono text-[0.6875rem] text-ink-400 tabular-nums">
            {adornment}
          </span>
        ) : null}
      </div>

      {hint ? (
        <p id={hintId} className="text-[0.8125rem] leading-relaxed text-ink-400">
          {hint}
        </p>
      ) : null}

      {children({
        id,
        'aria-describedby': describedBy,
        'aria-invalid': message ? true : undefined,
        'aria-required': required ? true : undefined,
      })}

      {message ? (
        <p
          id={errorId}
          role="alert"
          className="flex items-start gap-1.5 text-[0.8125rem] leading-snug text-status-rejected"
        >
          <span aria-hidden="true" className="mt-[0.4em] block size-1 shrink-0 bg-status-rejected" />
          {message}
        </p>
      ) : null}
    </div>
  );
}

/** Standalone label for controls that manage their own aria wiring. */
export function FieldLabel({
  className,
  ...props
}: React.ComponentProps<'label'>) {
  return (
    <label
      className={cn(
        'text-[0.8125rem] font-medium tracking-tight text-ink-150',
        className
      )}
      {...props}
    />
  );
}
