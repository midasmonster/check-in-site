import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Section, SectionHeading } from '@/components/ui/section';
import { Reveal } from '@/components/ui/reveal';
import { Button } from '@/components/ui/button';
import {
  InstagramGrid,
  InstagramGridSkeleton,
} from '@/components/site/instagram-grid';
import { getPublicInstagramPosts, getLastSuccessfulSyncAt } from '@/lib/instagram/posts';
import { getPublicSettings } from '@/lib/settings';
import { siteConfig } from '@/lib/site';
import { formatDate } from '@/lib/utils';

/**
 * "Latest from @v1_spotting".
 *
 * Async so it can stream: the page shell paints immediately and this section
 * fills in behind a matching skeleton. If the sync has never run, or the
 * database is unreachable, it renders an empty state and the page is fine.
 */
export async function LatestSection() {
  const settings = await getPublicSettings();
  const [posts, lastSync] = await Promise.all([
    getPublicInstagramPosts(settings.instagramDisplayLimit),
    getLastSuccessfulSyncAt(),
  ]);

  return (
    <Section id="latest">
      <div className="container-page">
        <SectionHeading
          eyebrow={`Latest from ${siteConfig.instagram.display}`}
          title="The most recent frames."
          lede="Synced automatically from the official V1 Spotting Instagram account. Tap any frame to open the original post."
          action={
            <Button asChild variant="outline">
              <Link href="/latest">
                See everything
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </Button>
          }
        />

        <Reveal className="mt-14 sm:mt-16">
          <InstagramGrid posts={posts} variant="featured" />
        </Reveal>

        {posts.length > 0 ? (
          <p className="mt-8 font-mono text-[0.625rem] tracking-[0.16em] text-ink-600 uppercase">
            {lastSync
              ? `Content synchronised ${formatDate(lastSync)}`
              : 'Content synchronised automatically every 24 hours'}
          </p>
        ) : null}
      </div>
    </Section>
  );
}

/** Streaming placeholder with the same shape, so nothing shifts on arrival. */
export function LatestSectionSkeleton() {
  return (
    <Section id="latest">
      <div className="container-page">
        <SectionHeading
          eyebrow={`Latest from ${siteConfig.instagram.display}`}
          title="The most recent frames."
          lede="Synced automatically from the official V1 Spotting Instagram account."
        />
        <div className="mt-14 sm:mt-16">
          <InstagramGridSkeleton count={5} />
        </div>
      </div>
    </Section>
  );
}
