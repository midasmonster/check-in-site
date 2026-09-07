'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowRight, CircleCheck, Inbox } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CopyButton } from '@/components/ui/copy-button';
import { StatusBadge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { InstagramIcon } from '@/components/brand/instagram-icon';
import { siteConfig } from '@/lib/site';
import { formatDateTime } from '@/lib/utils';
import type { ApplicationStatus } from '@/types/database';

const SUBMISSION_KEY = 'v1s.apply.submission';

type Submission = {
  reference: string;
  status: ApplicationStatus;
  submittedAt: string;
};

const NEXT_STEPS = [
  {
    title: 'A reviewer reads it',
    body: 'Applications are read by a person, in the order they arrive. There is no automated scoring.',
  },
  {
    title: 'The status moves',
    body: 'Pending Review becomes Under Review once someone opens it, then Approved or Rejected.',
  },
  {
    title: 'You check whenever you like',
    body: 'Your reference plus the email address you applied with is all you need. No account required.',
  },
];

export function SubmissionConfirmation() {
  const [submission, setSubmission] = React.useState<Submission | null>(null);
  const [loaded, setLoaded] = React.useState(false);

  // Reading browser-only storage on mount is the one case this rule has no
  // alternative for: a lazy useState initialiser cannot be used because the
  // server render has no sessionStorage and the two would disagree, producing
  // a hydration mismatch. This runs exactly once, on mount, and never again.
  /* eslint-disable react-hooks/set-state-in-effect */
  React.useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(SUBMISSION_KEY);
      if (raw) setSubmission(JSON.parse(raw) as Submission);
    } catch {
      /* nothing to restore */
    } finally {
      setLoaded(true);
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  if (!loaded) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }

  // Reached directly, or the tab was reopened. Never a dead end.
  if (!submission) {
    return (
      <div className="rounded-xs border border-ink-50/12 bg-ink-925">
        <EmptyState
          icon={Inbox}
          title="No recent submission on this device"
          description="If you have already applied, you can look your application up with the reference number and email address you used."
          action={
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button asChild>
                <Link href="/application-status">Check Application Status</Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/apply">Start an application</Link>
              </Button>
            </div>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Reference card ------------------------------------------------ */}
      <div className="animate-scale-in rounded-xs border border-ink-50/14 bg-ink-925">
        <div className="flex items-center gap-3 border-b border-ink-50/10 px-6 py-4">
          <CircleCheck
            className="size-4 text-status-approved"
            aria-hidden="true"
          />
          <p className="eyebrow text-ink-300">Submitted successfully</p>
        </div>

        <div className="px-6 py-8 sm:px-9 sm:py-10">
          <p className="eyebrow text-ink-500">Your application reference</p>

          <div className="mt-4 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="font-mono text-3xl font-medium tracking-[0.08em] text-bone tabular-nums sm:text-4xl">
              {submission.reference}
            </p>
            <CopyButton
              value={submission.reference}
              label="Copy reference"
              copiedLabel="Copied"
              size="default"
              className="shrink-0"
            />
          </div>

          <p className="mt-5 text-[0.875rem] leading-relaxed text-ink-400">
            Save this. Together with your email address it is the only thing
            that unlocks your application status — we cannot email it to you
            again.
          </p>

          <dl className="mt-8 grid gap-px overflow-hidden rounded-xs border border-ink-50/10 bg-ink-50/10 sm:grid-cols-2">
            <div className="bg-ink-900 px-5 py-4">
              <dt className="font-mono text-[0.625rem] tracking-[0.16em] text-ink-500 uppercase">
                Submitted
              </dt>
              <dd className="mt-2 text-[0.875rem] text-ink-100">
                {formatDateTime(submission.submittedAt)}
              </dd>
            </div>
            <div className="bg-ink-900 px-5 py-4">
              <dt className="font-mono text-[0.625rem] tracking-[0.16em] text-ink-500 uppercase">
                Status
              </dt>
              <dd className="mt-2">
                <StatusBadge status={submission.status} />
              </dd>
            </div>
          </dl>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg">
              <Link href="/application-status">
                Check Application Status
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <a
                href={siteConfig.instagram.url}
                target="_blank"
                rel="noopener noreferrer me"
              >
                <InstagramIcon className="size-4" />
                Follow {siteConfig.instagram.display}
              </a>
            </Button>
          </div>
        </div>
      </div>

      {/* What happens next --------------------------------------------- */}
      <div className="rounded-xs border border-ink-50/10 bg-ink-925/60 px-6 py-7 sm:px-9">
        <p className="eyebrow text-ink-500">What happens next</p>
        <ol className="mt-6 divide-y divide-ink-50/10">
          {NEXT_STEPS.map((item, index) => (
            <li key={item.title} className="flex gap-5 py-4 first:pt-0 last:pb-0">
              <span className="mt-0.5 font-mono text-[0.6875rem] tracking-[0.18em] text-ink-500 tabular-nums">
                {String(index + 1).padStart(2, '0')}
              </span>
              <div>
                <p className="text-[0.9375rem] font-medium text-bone">
                  {item.title}
                </p>
                <p className="mt-1 text-[0.8125rem] leading-relaxed text-ink-400">
                  {item.body}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
