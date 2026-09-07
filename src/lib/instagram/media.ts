import type { InstagramPostRow } from '@/types/database';

/**
 * Resolves the best available image for a post.
 *
 * Order of preference:
 *   1. The copy cached in Supabase Storage. Permanent, served from our origin.
 *   2. The Meta CDN URL from the last sync. Works, but these are signed URLs
 *      that expire - which is exactly why (1) exists.
 *   3. Nothing. The card falls back to a typographic treatment rather than a
 *      broken image, and still links to the original post.
 *
 * Safe to import from client components: it only reads the public Supabase URL.
 */

export type ResolvedMedia = {
  src: string;
  /** Cached media is stable; CDN media may 404 once the signature expires. */
  ephemeral: boolean;
};

function storagePublicUrl(path: string): string | null {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!base) return null;
  const clean = base.replace(/\/+$/, '');
  return `${clean}/storage/v1/object/public/instagram-media/${path
    .split('/')
    .map(encodeURIComponent)
    .join('/')}`;
}

export function resolvePostMedia(
  post: Pick<
    InstagramPostRow,
    'cached_media_path' | 'media_url' | 'thumbnail_url' | 'media_type'
  >
): ResolvedMedia | null {
  if (post.cached_media_path) {
    const src = storagePublicUrl(post.cached_media_path);
    if (src) return { src, ephemeral: false };
  }

  // Video posts expose a poster frame in `thumbnail_url`; `media_url` on a
  // video is the MP4 itself and must not be handed to next/image.
  const remote =
    post.media_type === 'VIDEO'
      ? post.thumbnail_url
      : (post.media_url ?? post.thumbnail_url);

  if (remote && remote.startsWith('https://')) {
    return { src: remote, ephemeral: true };
  }

  return null;
}

const MEDIA_TYPE_LABELS: Record<InstagramPostRow['media_type'], string> = {
  IMAGE: 'Photo',
  VIDEO: 'Video',
  CAROUSEL_ALBUM: 'Gallery',
};

export function mediaTypeLabel(type: InstagramPostRow['media_type']): string {
  return MEDIA_TYPE_LABELS[type] ?? 'Post';
}

/**
 * First meaningful line of a caption, with hashtag tails trimmed.
 * Instagram captions routinely end in 20 hashtags; those are noise in a grid.
 */
export function captionPreview(
  caption: string | null,
  maxLength = 120
): string | null {
  if (!caption) return null;

  const withoutTrailingTags = caption
    .replace(/(?:\s*#[\wÀ-ɏ]+)+\s*$/u, '')
    .trim();

  const body = (withoutTrailingTags || caption).trim();
  if (!body) return null;

  const firstLine = body.split('\n').find((line) => line.trim().length > 0);
  const text = (firstLine ?? body).trim();

  if (text.length <= maxLength) return text;

  const slice = text.slice(0, maxLength);
  const lastSpace = slice.lastIndexOf(' ');
  return `${(lastSpace > maxLength * 0.6 ? slice.slice(0, lastSpace) : slice).trimEnd()}...`;
}

/**
 * Alt text for a post image. Instagram captions are not alt text, so this
 * describes what the image *is* and defers the caption to visible text.
 */
export function postAltText(post: {
  media_type: InstagramPostRow['media_type'];
  posted_at: string;
}): string {
  const label = mediaTypeLabel(post.media_type).toLowerCase();
  const date = new Date(post.posted_at);
  const when = Number.isNaN(date.getTime())
    ? ''
    : ` posted ${date.toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      })}`;
  return `Aviation ${label} from the V1 Spotting Instagram account${when}`;
}
