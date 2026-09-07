import type { Metadata } from 'next';
import { ShieldCheck } from 'lucide-react';
import { PageHero } from '@/components/site/page-hero';
import { Section } from '@/components/ui/section';
import { StatusChecker } from '@/components/apply/status-checker';
import { APPLICATION_STATUSES, APPLICATION_STATUS_DESCRIPTIONS, APPLICATION_STATUS_LABELS } from '@/types/database';
import { StatusBadge } from '@/components/ui/badge';

export const metadata: Metadata = {
  title: 'Check Application Status',
  description:
    'Check the status of your V1 Spotting membership application using your reference number and email address.',
  alternates: { canonical: '/application-status' },
  robots: { index: true, follow: true },
};

export default function ApplicationStatusPage() {
  return (
    <>
      <PageHero
        eyebrow="Application status"
        title="Where does your application stand?"
        lede="Enter the reference number you were given and the email address you applied with. We will only ever show you your own application."
        breadcrumb={[
          { label: 'Home', href: '/' },
          { label: 'Application status', href: '/application-status' },
        ]}
        motion={false}
      />

      <Section className="py-16 sm:py-20">
        <div className="container-page mx-auto max-w-3xl">
          <StatusChecker />

          {/* Legend --------------------------------------------------- */}
          <div className="mt-14 rounded-xs border border-ink-50/10 bg-ink-925/60 px-6 py-7 sm:px-9">
            <p className="eyebrow text-ink-500">What each status means</p>
            <dl className="mt-6 divide-y divide-ink-50/10">
              {APPLICATION_STATUSES.map((status) => (
                <div
                  key={status}
                  className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-baseline sm:gap-6"
                >
                  <dt className="sm:w-44 sm:shrink-0">
                    <StatusBadge status={status} />
                    <span className="sr-only">
                      {APPLICATION_STATUS_LABELS[status]}
                    </span>
                  </dt>
                  <dd className="text-[0.875rem] leading-relaxed text-ink-400">
                    {APPLICATION_STATUS_DESCRIPTIONS[status]}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="mt-8 flex items-start gap-3 rounded-xs border border-ink-50/10 px-5 py-4">
            <ShieldCheck
              className="mt-0.5 size-4 shrink-0 text-ink-500"
              aria-hidden="true"
            />
            <p className="text-[0.8125rem] leading-relaxed text-ink-500">
              Lookups are rate limited and every failure returns the same
              message, so this page cannot be used to discover whether a
              particular reference or email address exists.
            </p>
          </div>
        </div>
      </Section>
    </>
  );
}
