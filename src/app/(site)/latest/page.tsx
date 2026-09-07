import { Suspense } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHero } from '@/components/site/page-hero';
import { Section } from '@/components/ui/section';
import { Button } from '@/components/ui/button';
import { InstagramIcon } from '@/components/brand/instagram-icon';
import {
  InstagramGrid,
  InstagramGridSkeleton,
} from '@/components/site/instagram-grid';
import { InstagramCta } from '@/components/site/instagram-cta';
import { StructuredData } from '@/components/site/structured-data';
import { breadcrumbSchema } from '@/lib/structured-data';
import {
  getLastSuccessfulSyncAt,
  getPublicInstagramPosts,
} from '@/lib/instagram/posts';
import { siteConfig } from '@/lib/site';
import { formatDateTime } from '@/lib/utils';

export const metadata: Metadata = {
  title: 'Latest',
  description:
    'The latest aviation photography from V1 Spotting — synced automatically from the official @v1_spotting Instagram account.',
  alternates: { canonical: '/latest' },
  openGraph: {
    url: `${siteConfig.url}/latest`,
    title: `Latest — ${siteConfig.name}`,
    description:
      'The most recent aviation photography and plane spotting content from V1 Spotting.',
  },
};

async function LatestFeed() {
  const [posts, lastSync] = await Promise.all([
    getPublicInstagramPosts(48),
    getLastSuccessfulSyncAt(),
  ]);

  return (
    <>
      <InstagramGrid posts={posts} variant="grid" />

      {posts.length > 0 ? (
        <div className="mt-12 flex flex-col gap-6 border-t border-ink-50/10 pt-8 sm:flex-row sm:items-center sm:justify-between">
          <p className="font-mono text-[0.625rem] tracking-[0.16em] text-ink-600 uppercase">
            {posts.length} {posts.length === 1 ? 'frame' : 'frames'}
            {lastSync ? ` · synced ${formatDateTime(lastSync)}` : ''}
          </p>

          <Button asChild variant="outline">
            <a
              href={siteConfig.instagram.url}
              target="_blank"
              rel="noopener noreferrer me"
            >
              <InstagramIcon className="size-4" />
              See everything on Instagram
            </a>
          </Button>
        </div>
      ) : null}
    </>
  );
}

export default function LatestPage() {
  return (
    <>
      <StructuredData
        data={breadcrumbSchema([
          { name: 'Home', path: '/' },
          { name: 'Latest', path: '/latest' },
        ])}
      />

      <PageHero
        eyebrow={`Latest from ${siteConfig.instagram.display}`}
        title="Every recent frame."
        lede="Aviation photography from the V1 Spotting community, mirrored automatically from the official Instagram account roughly every 24 hours. Tap any frame to open the original post."
        breadcrumb={[
          { label: 'Home', href: '/' },
          { label: 'Latest', href: '/latest' },
        ]}
      >
        <div className="flex flex-col gap-3 sm:flex-row">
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
          <Button asChild size="lg" variant="ghost">
            <Link href="/apply">Apply to Join</Link>
          </Button>
        </div>
      </PageHero>

      <Section>
        <div className="container-page">
          <Suspense fallback={<InstagramGridSkeleton count={8} variant="grid" />}>
            <LatestFeed />
          </Suspense>
        </div>
      </Section>

      <InstagramCta />
    </>
  );
}
