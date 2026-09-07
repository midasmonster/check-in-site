import Image from 'next/image';
import { ArrowUpRight } from 'lucide-react';
import { InstagramIcon } from '@/components/brand/instagram-icon';
import { DeltaMark } from '@/components/site/aviation-motion';
import {
  captionPreview,
  mediaTypeLabel,
  postAltText,
  resolvePostMedia,
} from '@/lib/instagram/media';
import { formatDate, cn } from '@/lib/utils';
import type { InstagramPostRow } from '@/types/database';

/**
 * One post in the editorial grid.
 *
 * The whole card is the link, so the touch target is the full tile. Hover
 * reveals the caption over a scrim; on touch devices, where there is no hover,
 * the caption is shown by default via the `group-focus-within` and the
 * always-visible footer strip.
 */
export function InstagramCard({
  post,
  priority = false,
  featured = false,
  className,
  sizes,
}: {
  post: InstagramPostRow;
  priority?: boolean;
  featured?: boolean;
  className?: string;
  sizes?: string;
}) {
  const media = resolvePostMedia(post);
  const caption = captionPreview(post.caption, featured ? 180 : 110);
  const typeLabel = mediaTypeLabel(post.media_type);

  return (
    <a
      href={post.permalink}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        'group relative isolate flex flex-col overflow-hidden rounded-xs border border-ink-50/10 bg-ink-925',
        'transition-[border-color,transform] duration-300 ease-[var(--ease-out-quint)]',
        'hover:-translate-y-0.5 hover:border-ink-50/25',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bone',
        className
      )}
    >
      {/* Media -------------------------------------------------------- */}
      <div className="relative aspect-square w-full overflow-hidden bg-ink-900">
        {media ? (
          <Image
            src={media.src}
            alt={postAltText(post)}
            fill
            priority={priority}
            loading={priority ? undefined : 'lazy'}
            sizes={
              sizes ??
              (featured
                ? '(min-width: 1024px) 50vw, (min-width: 640px) 50vw, 78vw'
                : '(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 78vw')
            }
            className={cn(
              'object-cover',
              'transition-transform duration-[600ms] ease-[var(--ease-out-quint)]',
              'group-hover:scale-[1.04] group-focus-visible:scale-[1.04]'
            )}
          />
        ) : (
          /* No usable media: a typographic tile rather than a broken image. */
          <div className="flex h-full w-full flex-col justify-between p-5">
            <DeltaMark className="text-ink-600" />
            <p className="line-clamp-4 text-sm leading-relaxed text-ink-400">
              {caption ?? 'View this post on Instagram.'}
            </p>
          </div>
        )}

        {/* Scrim + caption on hover/focus */}
        <div
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/45 to-transparent',
            'opacity-0 transition-opacity duration-300',
            'group-hover:opacity-100 group-focus-visible:opacity-100'
          )}
        />

        {caption ? (
          <div
            className={cn(
              'pointer-events-none absolute inset-x-0 bottom-0 p-4 sm:p-5',
              'translate-y-2 opacity-0 transition-[opacity,transform] duration-300 ease-[var(--ease-out-quint)]',
              'group-hover:translate-y-0 group-hover:opacity-100',
              'group-focus-visible:translate-y-0 group-focus-visible:opacity-100'
            )}
          >
            <p
              className={cn(
                'text-balance leading-snug text-bone',
                featured ? 'text-sm sm:text-base' : 'text-[0.8125rem]'
              )}
            >
              {caption}
            </p>
          </div>
        ) : null}

        {/* Media type marker */}
        <span className="absolute top-3 right-3 rounded-xs border border-ink-50/20 bg-ink-950/70 px-2 py-1 font-mono text-[0.5625rem] tracking-[0.14em] text-ink-200 uppercase backdrop-blur-sm">
          {typeLabel}
        </span>
      </div>

      {/* Footer strip -------------------------------------------------- */}
      <div className="flex items-center justify-between gap-3 border-t border-ink-50/10 px-4 py-3">
        <time
          dateTime={post.posted_at}
          className="font-mono text-[0.625rem] tracking-[0.14em] text-ink-400 uppercase"
        >
          {formatDate(post.posted_at)}
        </time>

        <span className="inline-flex items-center gap-1.5 text-[0.6875rem] font-medium text-ink-300 transition-colors duration-200 group-hover:text-bone">
          <InstagramIcon className="size-3.5" />
          <span className="hidden sm:inline">View on Instagram</span>
          <span className="sm:hidden">View</span>
          <ArrowUpRight
            className="size-3 transition-transform duration-200 group-hover:-translate-y-px group-hover:translate-x-px"
            aria-hidden="true"
          />
        </span>
      </div>
    </a>
  );
}

/** Matching skeleton so the grid never collapses while data loads. */
export function InstagramCardSkeleton({
  featured = false,
  className,
}: {
  featured?: boolean;
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'overflow-hidden rounded-xs border border-ink-50/10 bg-ink-925',
        className
      )}
    >
      <div
        className={cn(
          'relative aspect-square w-full overflow-hidden bg-ink-850',
          'after:absolute after:inset-0 after:animate-shimmer after:bg-gradient-to-r after:from-transparent after:via-ink-50/[0.05] after:to-transparent'
        )}
      />
      <div className="flex items-center justify-between border-t border-ink-50/10 px-4 py-3">
        <div className="h-2.5 w-20 rounded-xs bg-ink-800" />
        <div className={cn('h-2.5 rounded-xs bg-ink-800', featured ? 'w-28' : 'w-16')} />
      </div>
    </div>
  );
}
