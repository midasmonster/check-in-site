import { Suspense } from 'react';
import type { Metadata } from 'next';
import { EnterGate } from '@/components/site/enter-gate';
import { Hero } from '@/components/site/hero';
import { AboutSection } from '@/components/site/about-section';
import {
  LatestSection,
  LatestSectionSkeleton,
} from '@/components/site/latest-section';
import { FeaturesSection } from '@/components/site/features-section';
import { JoinSection } from '@/components/site/join-section';
import { InstagramCta } from '@/components/site/instagram-cta';
import { StructuredData } from '@/components/site/structured-data';
import { organizationSchema, websiteSchema } from '@/lib/structured-data';
import { getPublicInstagramPosts, getLastSuccessfulSyncAt } from '@/lib/instagram/posts';
import { siteConfig } from '@/lib/site';

export const metadata: Metadata = {
  title: `${siteConfig.name} — ${siteConfig.tagline}`,
  description: siteConfig.description,
  alternates: { canonical: '/' },
  openGraph: {
    url: siteConfig.url,
    title: `${siteConfig.name} — ${siteConfig.tagline}`,
    description: siteConfig.description,
  },
};

export default async function HomePage() {
  // Cheap, cached reads used only for the hero readout. The heavy content
  // section streams in separately behind Suspense.
  const [posts, lastSyncAt] = await Promise.all([
    getPublicInstagramPosts(24),
    getLastSuccessfulSyncAt(),
  ]);

  return (
    <>
      <StructuredData data={organizationSchema()} />
      <StructuredData data={websiteSchema()} />

      <EnterGate />

      <Hero lastSyncAt={lastSyncAt} postCount={posts.length} />
      <AboutSection />

      <Suspense fallback={<LatestSectionSkeleton />}>
        <LatestSection />
      </Suspense>

      <FeaturesSection />
      <JoinSection />
      <InstagramCta />
    </>
  );
}
