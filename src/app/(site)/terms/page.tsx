import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHero } from '@/components/site/page-hero';
import { Section } from '@/components/ui/section';
import { Reveal } from '@/components/ui/reveal';
import { Button } from '@/components/ui/button';
import { StructuredData } from '@/components/site/structured-data';
import { breadcrumbSchema } from '@/lib/structured-data';
import { communityRules, siteConfig } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Terms & Community Rules',
  description:
    'The terms of using the V1 Spotting website and the community rules every member accepts — safety, credit, conduct and accuracy.',
  alternates: { canonical: '/terms' },
};

const LAST_UPDATED = '22 August 2026';

export default function TermsPage() {
  return (
    <>
      <StructuredData
        data={breadcrumbSchema([
          { name: 'Home', path: '/' },
          { name: 'Terms & Community Rules', path: '/terms' },
        ])}
      />

      <PageHero
        eyebrow="Legal"
        title="Terms & Community Rules"
        lede="The rules are short, they are not negotiable, and every member accepts them as part of applying. They exist to keep people safe, keep photographers credited, and keep the community worth being in."
        breadcrumb={[
          { label: 'Home', href: '/' },
          { label: 'Terms', href: '/terms' },
        ]}
        motion={false}
      />

      {/* Community rules ---------------------------------------------- */}
      <Section id="community-rules">
        <div className="container-page">
          <div className="grid gap-14 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-4">
              <Reveal>
                <p className="eyebrow text-ink-500">The rules</p>
                <h2 className="mt-6 text-display-xs font-semibold text-bone sm:text-display-sm">
                  Seven rules.
                </h2>
                <p className="mt-6 text-[0.9375rem] leading-relaxed text-ink-400">
                  Breaking them — particularly the first two — is grounds for
                  removal from the community.
                </p>
              </Reveal>
            </div>

            <ol className="divide-y divide-ink-50/10 border-y border-ink-50/10 lg:col-span-7 lg:col-start-6">
              {communityRules.map((rule, index) => (
                <Reveal
                  as="li"
                  key={rule.title}
                  delay={index * 50}
                  className="flex gap-5 py-7 sm:gap-7"
                >
                  <span className="mt-1 font-mono text-[0.6875rem] tracking-[0.18em] text-ink-500 tabular-nums">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <div>
                    <h3 className="text-lg font-semibold tracking-tight text-bone">
                      {rule.title}
                    </h3>
                    <p className="mt-2.5 text-[0.9375rem] leading-relaxed text-ink-400">
                      {rule.body}
                    </p>
                  </div>
                </Reveal>
              ))}
            </ol>
          </div>
        </div>
      </Section>

      {/* Terms of use -------------------------------------------------- */}
      <Section tone="light" className="border-t border-ink-50/10">
        <div className="container-prose">
          <p className="eyebrow mb-10 text-ink-500">
            Last updated {LAST_UPDATED}
          </p>

          <div className="legal-prose [&_a:hover]:decoration-ink-950 [&_a]:text-ink-950 [&_a]:decoration-ink-950/35 [&_h2]:text-ink-950 [&_h3]:text-ink-800 [&_hr]:border-ink-950/12 [&_li::before]:bg-ink-950/40 [&_strong]:text-ink-950" style={{ color: 'var(--color-ink-600)' }}>
            <h2 id="using-this-site">Using this website</h2>
            <p>
              The public parts of this website are free to browse and require no
              account. By using the site you agree not to attempt to gain
              unauthorised access to any part of it, to interfere with its
              operation, to submit automated or fraudulent applications, or to
              use it in a way that breaks the law.
            </p>

            <h2 id="applications">Applications</h2>
            <ul>
              <li>
                Applying does not guarantee acceptance. Every application is
                reviewed by a person and may be approved or declined at our
                discretion.
              </li>
              <li>
                The information you submit must be truthful. Applications
                containing false information may be declined or later revoked.
              </li>
              <li>
                Keep your application reference safe. It, together with your
                email address, is what lets you check your status.
              </li>
              <li>
                You may hold one active application at a time. If an application
                is declined, you are welcome to apply again later.
              </li>
              <li>
                Submissions are rate limited. Repeated or automated submissions
                may be blocked.
              </li>
            </ul>

            <h2 id="membership">Membership and conduct</h2>
            <p>
              Membership is a privilege extended on the basis of the community
              rules above. Behaviour that endangers people, breaks aviation
              security rules, plagiarises another photographer, or makes the
              community hostile will result in removal — with or without prior
              warning, depending on severity.
            </p>

            <h2 id="content">Your photographs and content</h2>
            <ul>
              <li>
                <strong>You keep the copyright in your own work.</strong> Nothing
                here transfers ownership of your photographs to us.
              </li>
              <li>
                If we feature your work, you grant us permission to display and
                share it on V1 Spotting channels{' '}
                <strong>with credit to you</strong>. You can withdraw that
                permission at any time and we will remove it.
              </li>
              <li>
                You must have the right to share anything you submit. Do not
                submit work that is not yours.
              </li>
              <li>
                Content published on the official Instagram account remains
                subject to Instagram&rsquo;s own terms.
              </li>
            </ul>

            <h2 id="safety">Safety and legality</h2>
            <p>
              Aviation spotting takes place in and around live operational
              environments. You are responsible for your own safety and for
              complying with the law and with the instructions of airport
              authorities, security personnel and law enforcement wherever you
              are.{' '}
              <strong>
                V1 Spotting does not authorise access to any restricted or
                airside area
              </strong>
              , and accepts no liability for anything that happens while you are
              spotting or photographing.
            </p>

            <h2 id="availability">Availability</h2>
            <p>
              We aim to keep the site available but do not guarantee it.
              Features that depend on third-party services — including the
              Instagram content feed — may be temporarily unavailable. The site
              is provided &ldquo;as is&rdquo;, without warranties of any kind to
              the extent permitted by law.
            </p>

            <h2 id="privacy">Privacy</h2>
            <p>
              How we handle the information in your application is set out in
              our <Link href="/privacy">Privacy Policy</Link>, which forms part
              of these terms.
            </p>

            <h2 id="changes">Changes</h2>
            <p>
              We may update these terms and the community rules. The version of
              the rules you accepted is recorded against your application.
              Material changes will be announced on {siteConfig.instagram.display}.
            </p>
          </div>

          <Reveal delay={100} className="mt-14">
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button asChild size="lg" variant="inverse">
                <Link href="/apply">Apply to Join V1 Spotting</Link>
              </Button>
              <Button asChild size="lg" variant="outline-inverse">
                <Link href="/privacy">Read the Privacy Policy</Link>
              </Button>
            </div>
          </Reveal>
        </div>
      </Section>
    </>
  );
}
