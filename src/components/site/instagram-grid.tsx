import Link from 'next/link';
import { ImageOff } from 'lucide-react';
import {
  InstagramCard,
  InstagramCardSkeleton,
} from '@/components/site/instagram-card';
import { EmptyState } from '@/components/ui/empty-state';
import { Button } from '@/components/ui/button';
import { InstagramIcon } from '@/components/brand/instagram-icon';
import { siteConfig } from '@/lib/site';
import { cn } from '@/lib/utils';
import type { InstagramPostRow } from '@/types/database';

/**
 * Editorial layout for synced Instagram content.
 *
 * `featured` — magazine layout: the newest post takes a 2x2 block on large
 *              screens, the rest fill in around it. On mobile this becomes a
 *              snap-scrolling row, which is how people actually browse a feed
 *              on a phone.
 * `grid`     — even grid, used on /latest.
 */
export function InstagramGrid({
  posts,
  variant = 'featured',
  className,
}: {
  posts: InstagramPostRow[];
  variant?: 'featured' | 'grid';
  className?: string;
}) {
  if (posts.length === 0) return <InstagramEmpty />;

  if (variant === 'grid') {
    return (
      <ul
        className={cn(
          'grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4',
          className
        )}
      >
        {posts.map((post, index) => (
          <li key={post.id}>
            <InstagramCard post={post} priority={index < 4} />
          </li>
        ))}
      </ul>
    );
  }

  const [lead, ...rest] = posts;

  return (
    <ul
      className={cn(
        // Mobile: a snap-scrolling row that reads like a feed.
        'flex snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain pb-2',
        '[scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
        // Tablet and up: a real grid, no horizontal scrolling.
        'md:grid md:grid-cols-3 md:overflow-visible md:pb-0 lg:grid-cols-4',
        className
      )}
    >
      {lead ? (
        <li className="w-[78%] shrink-0 snap-start md:col-span-2 md:row-span-2 md:w-auto">
          <InstagramCard post={lead} priority featured className="h-full" />
        </li>
      ) : null}

      {rest.map((post, index) => (
        <li
          key={post.id}
          className="w-[78%] shrink-0 snap-start md:w-auto"
        >
          <InstagramCard post={post} priority={index < 2} />
        </li>
      ))}
    </ul>
  );
}

export function InstagramGridSkeleton({
  count = 5,
  variant = 'featured',
}: {
  count?: number;
  variant?: 'featured' | 'grid';
}) {
  if (variant === 'grid') {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: count }).map((_, index) => (
          <InstagramCardSkeleton key={index} />
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
      <InstagramCardSkeleton featured className="col-span-2 row-span-2" />
      {Array.from({ length: Math.max(count - 1, 0) }).map((_, index) => (
        <InstagramCardSkeleton key={index} />
      ))}
    </div>
  );
}

/**
 * Shown when the sync has not run yet, has nothing to show, or Instagram is
 * not configured. The section still gives the visitor somewhere to go.
 */
export function InstagramEmpty({ compact = false }: { compact?: boolean }) {
  return (
    <div className="rounded-xs border border-dashed border-ink-50/12 bg-ink-925/60">
      <EmptyState
        compact={compact}
        icon={ImageOff}
        title="The latest posts are not here yet"
        description="Content syncs automatically from the official V1 Spotting Instagram account. In the meantime, the feed itself is one tap away."
        action={
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button asChild>
              <a
                href={siteConfig.instagram.url}
                target="_blank"
                rel="noopener noreferrer me"
              >
                <InstagramIcon className="size-4" />
                Open {siteConfig.instagram.display}
              </a>
            </Button>
            <Button asChild variant="outline">
              <Link href="/apply">Apply to Join</Link>
            </Button>
          </div>
        }
      />
    </div>
  );
}
