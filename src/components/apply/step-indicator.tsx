'use client';

import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

export type StepMeta = { id: string; label: string; description: string };

/**
 * Progress through the application.
 *
 * Desktop shows the full rail; mobile collapses to a progress bar plus
 * "Step n of 4", which keeps the form itself above the fold on a phone.
 * The whole control is announced as a list to assistive technology, with the
 * current step carrying aria-current.
 */
export function StepIndicator({
  steps,
  current,
  furthest,
  onSelect,
}: {
  steps: StepMeta[];
  /** Zero-based index of the visible step. */
  current: number;
  /** Furthest step reached; earlier steps are navigable, later ones are not. */
  furthest: number;
  onSelect: (index: number) => void;
}) {
  const percent = ((current + 1) / steps.length) * 100;
  const activeStep = steps[current];

  return (
    <div>
      {/* Mobile ------------------------------------------------------- */}
      <div className="sm:hidden">
        <div className="flex items-baseline justify-between gap-4">
          <p className="font-mono text-[0.625rem] tracking-[0.18em] text-ink-400 uppercase">
            Step {current + 1} of {steps.length}
          </p>
          <p className="text-[0.8125rem] font-medium text-bone">
            {activeStep?.label}
          </p>
        </div>

        <div
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={steps.length}
          aria-valuenow={current + 1}
          aria-valuetext={`Step ${current + 1} of ${steps.length}: ${activeStep?.label ?? ''}`}
          className="mt-3 h-px w-full bg-ink-50/12"
        >
          <div
            className="h-px bg-bone transition-[width] duration-500 ease-[var(--ease-out-quint)]"
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>

      {/* Desktop ------------------------------------------------------ */}
      <ol className="hidden sm:grid sm:grid-cols-4">
        {steps.map((step, index) => {
          const complete = index < furthest;
          const active = index === current;
          const reachable = index <= furthest;

          return (
            <li key={step.id} className="relative">
              <button
                type="button"
                onClick={() => reachable && onSelect(index)}
                disabled={!reachable}
                aria-current={active ? 'step' : undefined}
                className={cn(
                  'group flex w-full flex-col gap-3 border-t pt-4 pr-4 text-left',
                  'transition-colors duration-300',
                  active
                    ? 'border-bone'
                    : complete
                      ? 'border-ink-50/35'
                      : 'border-ink-50/12',
                  reachable
                    ? 'cursor-pointer'
                    : 'cursor-not-allowed',
                  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bone'
                )}
              >
                <span className="flex items-center gap-2">
                  <span
                    className={cn(
                      'font-mono text-[0.625rem] tracking-[0.18em] tabular-nums',
                      active
                        ? 'text-bone'
                        : complete
                          ? 'text-ink-250'
                          : 'text-ink-500'
                    )}
                  >
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  {complete ? (
                    <Check
                      className="size-3 text-ink-250"
                      strokeWidth={3}
                      aria-hidden="true"
                    />
                  ) : null}
                </span>

                <span
                  className={cn(
                    'text-sm font-medium tracking-tight transition-colors duration-300',
                    active
                      ? 'text-bone'
                      : complete
                        ? 'text-ink-200 group-hover:text-bone'
                        : 'text-ink-500'
                  )}
                >
                  {step.label}
                </span>

                <span className="sr-only">
                  {complete
                    ? '(completed)'
                    : active
                      ? '(current step)'
                      : '(not yet available)'}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
