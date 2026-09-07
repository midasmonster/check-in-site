import type { Metadata } from 'next';
import Link from 'next/link';
import { Lock } from 'lucide-react';
import { PageHero } from '@/components/site/page-hero';
import { Section } from '@/components/ui/section';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { InstagramIcon } from '@/components/brand/instagram-icon';
import { ApplicationForm } from '@/components/apply/application-form';
import { StructuredData } from '@/components/site/structured-data';
import { breadcrumbSchema } from '@/lib/structured-data';
import { getPublicSettings } from '@/lib/settings';
import { siteConfig } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Apply to Join',
  description:
    'Apply to join V1 Spotting — the aviation spotting and photography community. A short four-step application, read by a real person.',
  alternates: { canonical: '/apply' },
  openGraph: {
    url: `${siteConfig.url}/apply`,
    title: `Apply to Join — ${siteConfig.name}`,
    description:
      'Apply to join the V1 Spotting aviation spotting and photography community.',
  },
};

export default async function ApplyPage() {
  const settings = await getPublicSettings();

  return (
    <>
      <StructuredData
        data={breadcrumbSchema([
          { name: 'Home', path: '/' },
          { name: 'Apply', path: '/apply' },
        ])}
      />

      <PageHero
        eyebrow="Membership application"
        title="Apply to join V1 Spotting."
        lede="Four short steps. It takes about five minutes, it is read by a person, and you will get a reference number the moment you submit."
        breadcrumb={[
          { label: 'Home', href: '/' },
          { label: 'Apply', href: '/apply' },
        ]}
      />

      <Section className="py-16 sm:py-20 lg:py-24">
        <div className="container-page mx-auto max-w-4xl">
          {settings.applicationsOpen ? (
            <ApplicationForm rulesVersion={settings.communityRulesVersion} />
          ) : (
            <div className="rounded-xs border border-ink-50/12 bg-ink-925">
              <EmptyState
                icon={Lock}
                title="Applications are closed right now"
                description={settings.applicationsClosedMessage}
                action={
                  <div className="flex flex-col gap-3 sm:flex-row">
                    <Button asChild>
                      <a
                        href={siteConfig.instagram.url}
                        target="_blank"
                        rel="noopener noreferrer me"
                      >
                        <InstagramIcon className="size-4" />
                        Follow {siteConfig.instagram.display}
                      </a>
                    </Button>
                    <Button asChild variant="outline">
                      <Link href="/application-status">
                        Check an existing application
                      </Link>
                    </Button>
                  </div>
                }
              />
            </div>
          )}
        </div>
      </Section>
    </>
  );
}
