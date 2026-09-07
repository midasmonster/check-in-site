import 'server-only';
import { unstable_cache } from 'next/cache';
import { createPublicClient } from '@/lib/supabase/public';
import { createAdminClient } from '@/lib/supabase/admin';
import { isSupabaseConfigured } from '@/lib/env';
import type { InstagramPostRow, InstagramSyncLogRow } from '@/types/database';

/** Cache tag revalidated by the sync job so new posts appear immediately. */
export const INSTAGRAM_CACHE_TAG = 'instagram-posts';

/**
 * Public read paths for synced Instagram content.
 *
 * Every function here is failure-tolerant by design: if Supabase is
 * unconfigured, unreachable, or the sync has never run, the site renders an
 * empty state rather than an error page. Instagram is a content source, never a
 * dependency of the website working.
 */

/**
 * Newest published posts.
 *
 * Read with the anonymous client so Row Level Security still decides what is
 * visible, and cached across requests so a busy homepage does not hammer the
 * database. The sync job revalidates INSTAGRAM_CACHE_TAG when it finds
 * something new, so fresh content does not wait out the TTL.
 */
export async function getPublicInstagramPosts(
  limit = 12
): Promise<InstagramPostRow[]> {
  if (!isSupabaseConfigured()) return [];

  const take = Math.min(Math.max(limit, 1), 48);

  const load = unstable_cache(
    async (count: number): Promise<InstagramPostRow[]> => {
      const supabase = createPublicClient();
      if (!supabase) return [];

      const { data, error } = await supabase
        .from('instagram_posts')
        .select('*')
        .eq('is_hidden', false)
        .order('posted_at', { ascending: false })
        .limit(count);

      if (error || !data) return [];
      return data;
    },
    ['instagram-posts'],
    { tags: [INSTAGRAM_CACHE_TAG], revalidate: 300 }
  );

  try {
    return await load(take);
  } catch {
    return [];
  }
}

/** Admin view: includes hidden posts. Caller must already be authorised. */
export async function getAllInstagramPosts(
  limit = 48
): Promise<InstagramPostRow[]> {
  if (!isSupabaseConfigured()) return [];

  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from('instagram_posts')
      .select('*')
      .order('posted_at', { ascending: false })
      .limit(Math.min(Math.max(limit, 1), 200));

    if (error || !data) return [];
    return data;
  } catch {
    return [];
  }
}

export type InstagramSyncSnapshot = {
  totalPosts: number;
  visiblePosts: number;
  lastSuccess: InstagramSyncLogRow | null;
  lastAttempt: InstagramSyncLogRow | null;
  recentLogs: InstagramSyncLogRow[];
};

/** Everything the admin Instagram page needs, in one place. */
export async function getInstagramSyncSnapshot(): Promise<InstagramSyncSnapshot> {
  const empty: InstagramSyncSnapshot = {
    totalPosts: 0,
    visiblePosts: 0,
    lastSuccess: null,
    lastAttempt: null,
    recentLogs: [],
  };

  if (!isSupabaseConfigured()) return empty;

  try {
    const supabase = createAdminClient();

    const [totalResult, visibleResult, logsResult, successResult] =
      await Promise.all([
        supabase
          .from('instagram_posts')
          .select('id', { count: 'exact', head: true }),
        supabase
          .from('instagram_posts')
          .select('id', { count: 'exact', head: true })
          .eq('is_hidden', false),
        supabase
          .from('instagram_sync_logs')
          .select('*')
          .order('started_at', { ascending: false })
          .limit(10),
        supabase
          .from('instagram_sync_logs')
          .select('*')
          .eq('status', 'success')
          .order('started_at', { ascending: false })
          .limit(1)
          .maybeSingle(),
      ]);

    const recentLogs = logsResult.data ?? [];

    return {
      totalPosts: totalResult.count ?? 0,
      visiblePosts: visibleResult.count ?? 0,
      lastSuccess: successResult.data ?? null,
      lastAttempt: recentLogs[0] ?? null,
      recentLogs,
    };
  } catch {
    return empty;
  }
}

/** Timestamp of the most recent successful sync, for the public "as of" line. */
export async function getLastSuccessfulSyncAt(): Promise<string | null> {
  if (!isSupabaseConfigured()) return null;

  try {
    const supabase = createAdminClient();
    const { data } = await supabase
      .from('instagram_sync_logs')
      .select('finished_at, started_at')
      .eq('status', 'success')
      .order('started_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    return data?.finished_at ?? data?.started_at ?? null;
  } catch {
    return null;
  }
}
