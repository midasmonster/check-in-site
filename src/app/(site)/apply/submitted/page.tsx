import type { Metadata } from 'next';
import { SubmissionConfirmation } from '@/components/apply/submission-confirmation';
import { PageHero } from '@/components/site/page-hero';
import { Section } from '@/components/ui/section';

export const metadata: Metadata = {
  title: 'Application Received',
  description: 'Your V1 Spotting membership application has been received.',
  robots: { index: false, follow: false },
};

/**
 * Confirmation screen.
 *
 * The reference is handed over through sessionStorage rather than a query
 * parameter, so it never lands in browser history, server logs or a Referer
 * header on the way to Instagram.
 */
export default function ApplicationSubmittedPage() {
  return (
    <>
      <PageHero
        eyebrow="Application received"
        title="Application Received."
        lede="Thank you — it is in the queue and a reviewer will read it properly. Keep your reference number somewhere safe."
      />

      <Section className="py-16 sm:py-20">
        <div className="container-page mx-auto max-w-3xl">
          <SubmissionConfirmation />
        </div>
      </Section>
    </>
  );
}
