import 'server-only';
import { revalidateTag } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { isSupabaseConfigured } from '@/lib/env';
import { fetchLatestMedia, type InstagramMedia } from '@/lib/instagram/client';
import { InstagramError, toInstagramError } from '@/lib/instagram/errors';
import { INSTAGRAM_CACHE_TAG } from '@/lib/instagram/posts';
import { getAllSettings } from '@/lib/settings';
import { recordAudit, AUDIT_ACTIONS } from '@/lib/audit';
import { redactSecrets } from '@/lib/sanitize';
import type { SyncTrigger } from '@/types/database';

/**
 * The scheduled synchronisation.
 *
 * Idempotent by construction: every post is written through
 * `upsert_instagram_post()`, which keys on the Instagram media id and has a
 * unique index behind it. Running the sync twice - or two runs overlapping -
 * cannot create a duplicate.
 *
 * Failure is contained: a sync that cannot reach Meta records the reason and
 * returns. The public website keeps serving whatever was last synced.
 */

const MEDIA_BUCKET = 'instagram-media';
const MAX_CACHED_BYTES = 8 * 1024 * 1024;
const MEDIA_FETCH_TIMEOUT_MS = 15_000;
/** Cap the work a single run will do caching images, so it cannot time out. */
const MAX_CACHE_PER_RUN = 12;

export type SyncOutcome = {
  ok: boolean;
  logId: string | null;
  fetched: number;
  created: number;
  updated: number;
  cached: number;
  skipped: boolean;
  error: {
    kind: InstagramError['kind'];
    message: string;
    remedy: string;
    code: string | null;
  } | null;
};

const EXTENSION_BY_TYPE: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
};

/**
 * Copies a Meta CDN image into Supabase Storage.
 *
 * Meta serves media from signed URLs that expire within days. Without this the
 * grid would slowly fill with broken images between syncs. Failures here are
 * non-fatal - the post is still stored, it just falls back to the CDN URL.
 */
async function cacheMedia(
  supabase: ReturnType<typeof createAdminClient>,
  media: InstagramMedia
): Promise<string | null> {
  const source =
    media.mediaType === 'VIDEO'
      ? media.thumbnailUrl
      : (media.mediaUrl ?? media.thumbnailUrl);

  if (!source) return null;

  try {
    const response = await fetch(source, {
      signal: AbortSignal.timeout(MEDIA_FETCH_TIMEOUT_MS),
      cache: 'no-store',
    });

    if (!response.ok) return null;

    const contentType = (response.headers.get('content-type') ?? '')
      .split(';')[0]
      ?.trim()
      .toLowerCase();

    const extension = contentType ? EXTENSION_BY_TYPE[contentType] : undefined;
    if (!contentType || !extension) return null;

    const declaredLength = Number(response.headers.get('content-length') ?? '0');
    if (declaredLength > MAX_CACHED_BYTES) return null;

    const buffer = await response.arrayBuffer();
    if (buffer.byteLength === 0 || buffer.byteLength > MAX_CACHED_BYTES) return null;

    // Instagram ids are numeric strings; constrain anyway so the id can never
    // escape the bucket prefix.
    const safeId = media.id.replace(/[^A-Za-z0-9_-]/g, '');
    if (!safeId) return null;

    const path = `posts/${safeId}.${extension}`;

    const { error } = await supabase.storage
      .from(MEDIA_BUCKET)
      .upload(path, buffer, {
        contentType,
        cacheControl: '31536000',
        upsert: true,
      });

    if (error) return null;
    return path;
  } catch {
    return null;
  }
}

export async function runInstagramSync(options: {
  trigger: SyncTrigger;
  actorId?: string | null;
  actorEmail?: string | null;
  ipHash?: string | null;
  /** Ignore the instagram_sync_enabled switch. Manual runs set this. */
  force?: boolean;
}): Promise<SyncOutcome> {
  const base: SyncOutcome = {
    ok: false,
    logId: null,
    fetched: 0,
    created: 0,
    updated: 0,
    cached: 0,
    skipped: false,
    error: null,
  };

  if (!isSupabaseConfigured()) {
    const error = new InstagramError(
      'not_configured',
      'Supabase is not configured, so synced posts cannot be stored.'
    );
    return {
      ...base,
      error: {
        kind: error.kind,
        message: error.message,
        remedy: error.remedy,
        code: null,
      },
    };
  }

  const supabase = createAdminClient();
  const settings = await getAllSettings();

  if (!settings.instagramSyncEnabled && !options.force) {
    return { ...base, ok: true, skipped: true };
  }

  const startedAt = Date.now();

  // Open the log first so an aborted run still leaves a trace.
  const { data: logRow } = await supabase
    .from('instagram_sync_logs')
    .insert({
      status: 'running',
      trigger: options.trigger,
      triggered_by: options.actorId ?? null,
    })
    .select('id')
    .single();

  const logId = logRow?.id ?? null;

  await recordAudit({
    action: AUDIT_ACTIONS.instagramSyncStarted,
    actorId: options.actorId ?? null,
    actorEmail: options.actorEmail ?? null,
    entityType: 'instagram_sync',
    entityId: logId,
    metadata: { trigger: options.trigger },
    ipHash: options.ipHash ?? null,
  });

  const finish = async (outcome: SyncOutcome) => {
    if (logId) {
      await supabase
        .from('instagram_sync_logs')
        .update({
          status: outcome.error
            ? outcome.created + outcome.updated > 0
              ? 'partial'
              : 'failed'
            : 'success',
          finished_at: new Date().toISOString(),
          duration_ms: Date.now() - startedAt,
          posts_fetched: outcome.fetched,
          posts_created: outcome.created,
          posts_updated: outcome.updated,
          error_message: outcome.error
            ? redactSecrets(`${outcome.error.message} — ${outcome.error.remedy}`)
            : null,
          error_code: outcome.error?.code ?? null,
        })
        .eq('id', logId);
    }

    await recordAudit({
      action: AUDIT_ACTIONS.instagramSyncFinished,
      actorId: options.actorId ?? null,
      actorEmail: options.actorEmail ?? null,
      entityType: 'instagram_sync',
      entityId: logId,
      metadata: {
        trigger: options.trigger,
        ok: outcome.ok,
        fetched: outcome.fetched,
        created: outcome.created,
        updated: outcome.updated,
        cached: outcome.cached,
        // The kind is safe to store; the raw message already went through
        // redaction above.
        error_kind: outcome.error?.kind ?? null,
      },
      ipHash: options.ipHash ?? null,
    });

    return { ...outcome, logId };
  };

  try {
    const media = await fetchLatestMedia(48);

    let created = 0;
    let updated = 0;
    let cached = 0;

    for (const item of media) {
      const { data: result, error } = await supabase.rpc('upsert_instagram_post', {
        p_instagram_id: item.id,
        p_media_type: item.mediaType,
        p_media_url: item.mediaUrl,
        p_thumbnail_url: item.thumbnailUrl,
        p_permalink: item.permalink,
        p_caption: item.caption,
        p_posted_at: item.postedAt,
      });

      if (error) {
        console.error(
          '[instagram] upsert failed:',
          redactSecrets(error.message)
        );
        continue;
      }

      if (result === 'created') created += 1;
      else updated += 1;
    }

    // Cache media for posts that do not have a local copy yet, newest first.
    if (settings.instagramCacheMedia) {
      const { data: uncached } = await supabase
        .from('instagram_posts')
        .select('id, instagram_id, media_type, media_url, thumbnail_url')
        .is('cached_media_path', null)
        .order('posted_at', { ascending: false })
        .limit(MAX_CACHE_PER_RUN);

      for (const row of uncached ?? []) {
        const source = media.find((entry) => entry.id === row.instagram_id) ?? {
          id: row.instagram_id,
          mediaType: row.media_type,
          mediaUrl: row.media_url,
          thumbnailUrl: row.thumbnail_url,
        };

        const path = await cacheMedia(supabase, source as InstagramMedia);
        if (!path) continue;

        await supabase
          .from('instagram_posts')
          .update({ cached_media_path: path, cached_at: new Date().toISOString() })
          .eq('id', row.id);

        cached += 1;
      }
    }

    // Let the public grid pick the change up immediately rather than waiting
    // out the cache TTL.
    if (created > 0 || updated > 0 || cached > 0) {
      revalidateTag(INSTAGRAM_CACHE_TAG, 'max');
    }

    return finish({
      ...base,
      ok: true,
      fetched: media.length,
      created,
      updated,
      cached,
    });
  } catch (error) {
    const normalised = toInstagramError(error);

    // Logged without the token and without a stack trace.
    console.error(
      `[instagram] sync ${normalised.kind}:`,
      redactSecrets(normalised.message)
    );

    return finish({
      ...base,
      ok: false,
      error: {
        kind: normalised.kind,
        message: normalised.message,
        remedy: normalised.remedy,
        code: normalised.code,
      },
    });
  }
}
