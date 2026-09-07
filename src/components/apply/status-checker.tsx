'use client';

import * as React from 'react';
import Link from 'next/link';
import { Search, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { StatusBadge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { statusLookupSchema, fieldErrors } from '@/lib/validation';
import {
  APPLICATION_STATUS_DESCRIPTIONS,
  type ApplicationStatus,
} from '@/types/database';
import { formatDateTime } from '@/lib/utils';

type Result = {
  reference: string;
  status: ApplicationStatus;
  submittedAt: string;
  updatedAt: string;
  rejectionReason: string | null;
};

/**
 * Public application status lookup.
 *
 * Requires the reference AND the email it was submitted with. Every failure
 * mode - unknown reference, wrong email, malformed input - produces the same
 * message, and the server pads its response time, so this form cannot be used
 * to discover which references or addresses exist.
 */
export function StatusChecker() {
  const [reference, setReference] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [errors, setErrors] = React.useState<Record<string, string[]>>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [result, setResult] = React.useState<Result | null>(null);

  const resultRef = React.useRef<HTMLDivElement>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();

    const parsed = statusLookupSchema.safeParse({ reference, email });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      setResult(null);
      setFormError(null);
      return;
    }

    setErrors({});
    setFormError(null);
    setLoading(true);
    setResult(null);

    try {
      const response = await fetch('/api/applications/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed.data),
      });

      const payload = (await response.json().catch(() => null)) as
        | { ok: boolean; data?: Result; error?: { message?: string } }
        | null;

      if (!response.ok || !payload?.ok || !payload.data) {
        setFormError(
          payload?.error?.message ??
            'We could not find an application matching that reference and email address.'
        );
        return;
      }

      setResult(payload.data);
      window.requestAnimationFrame(() => {
        resultRef.current?.focus();
      });
    } catch {
      setFormError(
        'We could not reach the server. Check your connection and try again.'
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-8">
      <form
        onSubmit={handleSubmit}
        noValidate
        className="rounded-xs border border-ink-50/10 bg-ink-925 p-6 sm:p-9"
      >
        <div className="grid gap-7 sm:grid-cols-2">
          <Field
            id="reference"
            label="Application reference"
            hint="Looks like V1-XXXXXXXX. It was shown when you submitted."
            error={errors.reference}
            required
          >
            {(aria) => (
              <Input
                {...aria}
                name="reference"
                value={reference}
                maxLength={16}
                placeholder="V1-XXXXXXXX"
                autoComplete="off"
                spellCheck={false}
                invalid={Boolean(errors.reference)}
                className="font-mono tracking-[0.08em] uppercase"
                onChange={(event) => {
                  setReference(event.target.value);
                  setFormError(null);
                }}
              />
            )}
          </Field>

          <Field
            id="email"
            label="Email address"
            hint="The address you used on the application."
            error={errors.email}
            required
          >
            {(aria) => (
              <Input
                {...aria}
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                value={email}
                maxLength={254}
                placeholder="you@example.com"
                invalid={Boolean(errors.email)}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setFormError(null);
                }}
              />
            )}
          </Field>
        </div>

        {formError ? (
          <div
            role="alert"
            className="mt-7 flex items-start gap-3 rounded-xs border border-status-review/40 bg-status-review/[0.07] px-4 py-3.5"
          >
            <TriangleAlert
              className="mt-0.5 size-4 shrink-0 text-status-review"
              aria-hidden="true"
            />
            <p className="text-[0.875rem] leading-relaxed text-ink-150">
              {formError}
            </p>
          </div>
        ) : null}

        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Button
            type="submit"
            size="lg"
            loading={loading}
            loadingText="Checking…"
            className="sm:min-w-48"
          >
            <Search className="size-4" aria-hidden="true" />
            Check status
          </Button>

          <p className="text-[0.8125rem] text-ink-500">
            Lost your reference?{' '}
            <Link
              href="/apply"
              className="rounded-xs text-ink-200 underline decoration-ink-50/30 underline-offset-4 transition-colors hover:text-bone"
            >
              Start a new application
            </Link>
            .
          </p>
        </div>
      </form>

      {loading ? (
        <div className="space-y-3" aria-hidden="true">
          <Skeleton className="h-36 w-full" />
        </div>
      ) : null}

      {result ? (
        <div
          ref={resultRef}
          tabIndex={-1}
          role="status"
          className="animate-scale-in rounded-xs border border-ink-50/14 bg-ink-925 focus:outline-none"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-ink-50/10 px-6 py-5">
            <div>
              <p className="eyebrow text-ink-500">Application</p>
              <p className="mt-2 font-mono text-lg tracking-[0.08em] text-bone">
                {result.reference}
              </p>
            </div>
            <StatusBadge status={result.status} pulse />
          </div>

          <div className="px-6 py-7 sm:px-9">
            <p className="text-[0.9375rem] leading-relaxed text-ink-200">
              {APPLICATION_STATUS_DESCRIPTIONS[result.status]}
            </p>

            {result.status === 'rejected' && result.rejectionReason ? (
              <div className="mt-6 rounded-xs border border-ink-50/12 bg-ink-900 px-5 py-4">
                <p className="font-mono text-[0.625rem] tracking-[0.16em] text-ink-500 uppercase">
                  Reviewer note
                </p>
                <p className="mt-2.5 text-[0.875rem] leading-relaxed whitespace-pre-line text-ink-200">
                  {result.rejectionReason}
                </p>
              </div>
            ) : null}

            {result.status === 'approved' ? (
              <p className="mt-5 text-[0.875rem] leading-relaxed text-ink-400">
                Welcome aboard. Keep an eye on your email and on the official
                Instagram account for the next steps.
              </p>
            ) : null}

            <dl className="mt-8 grid gap-px overflow-hidden rounded-xs border border-ink-50/10 bg-ink-50/10 sm:grid-cols-2">
              <div className="bg-ink-900 px-5 py-4">
                <dt className="font-mono text-[0.625rem] tracking-[0.16em] text-ink-500 uppercase">
                  Submitted
                </dt>
                <dd className="mt-2 text-[0.875rem] text-ink-100">
                  {formatDateTime(result.submittedAt)}
                </dd>
              </div>
              <div className="bg-ink-900 px-5 py-4">
                <dt className="font-mono text-[0.625rem] tracking-[0.16em] text-ink-500 uppercase">
                  Last updated
                </dt>
                <dd className="mt-2 text-[0.875rem] text-ink-100">
                  {formatDateTime(result.updatedAt)}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      ) : null}
    </div>
  );
}
