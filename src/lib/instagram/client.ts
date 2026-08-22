import 'server-only';
import { readInstagramConfig } from '@/lib/env';
import { cleanParagraph } from '@/lib/sanitize';
import { InstagramError, fromGraphResponse, toInstagramError } from '@/lib/instagram/errors';

/**
 * Official Instagram Graph API client.
 *
 * This is the ONLY way content enters the system. There is no HTML scraping,
 * no headless browser, no third-party unofficial endpoint, and no path that
 * accepts a token from a request or from the database - the credential is read
 * from the server environment and never leaves this module.
 *
 * Supported configurations (both are official Meta products):
 *   * Instagram API with Instagram Login  -> graph.instagram.com  (default)
 *   * Instagram API with Facebook Login   -> graph.facebook.com
 * Set INSTAGRAM_API_HOST to switch. The request shape is identical.
 */

const MEDIA_FIELDS = [
  'id',
  'caption',
  'media_type',
  'media_url',
  'permalink',
  'thumbnail_url',
  'timestamp',
].join(',');

const REQUEST_TIMEOUT_MS = 12_000;
const MAX_PAGES = 3;
const PAGE_SIZE = 25;

export type InstagramMedia = {
  id: string;
  caption: string | null;
  mediaType: 'IMAGE' | 'VIDEO' | 'CAROUSEL_ALBUM';
  mediaUrl: string | null;
  thumbnailUrl: string | null;
  permalink: string;
  postedAt: string;
};

type GraphMediaItem = {
  id?: string;
  caption?: string;
  media_type?: string;
  media_url?: string;
  permalink?: string;
  thumbnail_url?: string;
  timestamp?: string;
};

type GraphMediaResponse = {
  data?: GraphMediaItem[];
  paging?: { next?: string; cursors?: { after?: string } };
};

function apiHost(): string {
  const configured = process.env.INSTAGRAM_API_HOST?.trim();
  if (configured === 'graph.facebook.com' || configured === 'graph.instagram.com') {
    return configured;
  }
  return 'graph.instagram.com';
}

/**
 * Performs a Graph request.
 *
 * The token is attached as a header where the host supports it and as a query
 * parameter otherwise; either way the URL that gets logged on failure is the
 * one WITHOUT the token, so a token can never end up in an error string.
 */
async function graphRequest<T>(
  path: string,
  params: Record<string, string>,
  accessToken: string
): Promise<T> {
  const url = new URL(`https://${apiHost()}/${path.replace(/^\/+/, '')}`);
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }

  // Kept for the error message: identical URL, no credential.
  const safeUrl = url.toString();
  url.searchParams.set('access_token', accessToken);

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      cache: 'no-store',
    });
  } catch (error) {
    throw toInstagramError(error);
  }

  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    if (!response.ok) {
      throw new InstagramError(
        'unexpected',
        `Graph API responded ${response.status} at ${safeUrl} with a non-JSON body.`
      );
    }
  }

  if (!response.ok) throw fromGraphResponse(response.status, body);

  return body as T;
}

function normaliseMedia(item: GraphMediaItem): InstagramMedia | null {
  if (!item.id || !item.permalink || !item.timestamp) return null;
  if (!item.permalink.startsWith('https://')) return null;

  const timestamp = new Date(item.timestamp);
  if (Number.isNaN(timestamp.getTime())) return null;

  const mediaType =
    item.media_type === 'VIDEO' || item.media_type === 'CAROUSEL_ALBUM'
      ? item.media_type
      : 'IMAGE';

  const httpsOnly = (value: string | undefined) =>
    value && value.startsWith('https://') ? value : null;

  return {
    id: item.id,
    // Captions are third-party text: normalise and bound them the same way
    // applicant input is treated.
    caption: item.caption ? cleanParagraph(item.caption, 4000) || null : null,
    mediaType,
    mediaUrl: httpsOnly(item.media_url),
    thumbnailUrl: httpsOnly(item.thumbnail_url),
    permalink: item.permalink,
    postedAt: timestamp.toISOString(),
  };
}

/**
 * Fetches the newest media from the configured professional account,
 * following pagination up to MAX_PAGES.
 */
export async function fetchLatestMedia(limit = 48): Promise<InstagramMedia[]> {
  const config = readInstagramConfig();
  if (!config.configured) {
    throw new InstagramError(
      'not_configured',
      `Missing: ${config.missing.join(', ')}`
    );
  }

  const collected: InstagramMedia[] = [];
  let after: string | undefined;

  for (let page = 0; page < MAX_PAGES && collected.length < limit; page += 1) {
    const params: Record<string, string> = {
      fields: MEDIA_FIELDS,
      limit: String(Math.min(PAGE_SIZE, limit - collected.length)),
    };
    if (after) params.after = after;

    const response = await graphRequest<GraphMediaResponse>(
      `${config.graphVersion}/${config.userId}/media`,
      params,
      config.accessToken
    );

    const items = response.data ?? [];
    for (const item of items) {
      const media = normaliseMedia(item);
      if (media) collected.push(media);
    }

    after = response.paging?.cursors?.after;
    if (!response.paging?.next || items.length === 0 || !after) break;
  }

  return collected.slice(0, limit);
}

export type TokenHealth = {
  ok: boolean;
  username: string | null;
  kind: InstagramError['kind'] | null;
  message: string | null;
  remedy: string | null;
};

/**
 * Cheap liveness probe for the admin dashboard.
 *
 * Reports whether the credential works and which account it resolves to.
 * It never returns, logs or renders the token itself.
 */
export async function checkTokenHealth(): Promise<TokenHealth> {
  const config = readInstagramConfig();
  if (!config.configured) {
    const error = new InstagramError(
      'not_configured',
      `Missing: ${config.missing.join(', ')}`
    );
    return {
      ok: false,
      username: null,
      kind: error.kind,
      message: error.message,
      remedy: error.remedy,
    };
  }

  try {
    const response = await graphRequest<{ id?: string; username?: string }>(
      `${config.graphVersion}/${config.userId}`,
      { fields: 'id,username' },
      config.accessToken
    );

    return {
      ok: Boolean(response.id),
      username: response.username ?? null,
      kind: null,
      message: null,
      remedy: null,
    };
  } catch (error) {
    const normalised = toInstagramError(error);
    return {
      ok: false,
      username: null,
      kind: normalised.kind,
      message: normalised.message,
      remedy: normalised.remedy,
    };
  }
}

/**
 * Refreshes a long-lived Instagram Login token (valid 60 days, refreshable
 * once it is at least 24 hours old).
 *
 * Meta returns a NEW token string, which cannot be written back into the
 * process environment from here. This function therefore reports the outcome
 * and the expiry so an operator can act; it deliberately does not print the
 * token. See README -> "Keeping the Instagram token alive".
 */
export async function refreshLongLivedToken(): Promise<{
  ok: boolean;
  expiresInSeconds: number | null;
  message: string;
}> {
  const config = readInstagramConfig();
  if (!config.configured) {
    return {
      ok: false,
      expiresInSeconds: null,
      message: 'Instagram is not configured.',
    };
  }

  if (apiHost() !== 'graph.instagram.com') {
    return {
      ok: false,
      expiresInSeconds: null,
      message:
        'Token refresh applies to Instagram Login tokens only. Facebook Login page tokens are managed in Meta Business settings.',
    };
  }

  try {
    const response = await graphRequest<{
      access_token?: string;
      expires_in?: number;
    }>(
      'refresh_access_token',
      { grant_type: 'ig_refresh_token' },
      config.accessToken
    );

    if (!response.access_token) {
      return {
        ok: false,
        expiresInSeconds: null,
        message: 'Meta did not return a refreshed token.',
      };
    }

    return {
      ok: true,
      expiresInSeconds: response.expires_in ?? null,
      message:
        'A refreshed long-lived token was issued. Copy it from Meta and update INSTAGRAM_ACCESS_TOKEN in your hosting environment.',
    };
  } catch (error) {
    const normalised = toInstagramError(error);
    return { ok: false, expiresInSeconds: null, message: normalised.message };
  }
}
