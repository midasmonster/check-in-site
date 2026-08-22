import {
  ApiError,
  jsonOk,
  rateLimitError,
  withApiErrorHandling,
} from '@/lib/api';
import { RATE_LIMITS, consumeRateLimit } from '@/lib/rate-limit';
import { readCronSecret } from '@/lib/env';
import { timingSafeEqual } from '@/lib/hash';
import { runInstagramSync } from '@/lib/instagram/sync';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
/** Media caching makes this the longest-running route in the app. */
export const maxDuration = 60;

/**
 * GET /api/cron/instagram-sync
 *
 * The scheduled entry point, invoked once every 24 hours (see vercel.json).
 *
 * Authorisation is a shared secret compared in constant time. If CRON_SECRET
 * is not configured the endpoint refuses outright rather than defaulting to
 * open - an unauthenticated sync trigger would be an abuse vector, and a
 * missing secret is a deployment mistake, not a permission grant.
 *
 * Vercel Cron sends `Authorization: Bearer <CRON_SECRET>` automatically when
 * CRON_SECRET is present in the project environment.
 */
async function handle(request: Request) {
  const secret = readCronSecret();

  if (!secret) {
    throw new ApiError(
      'unavailable',
      'Scheduled synchronisation is not configured on this deployment.'
    );
  }

  const header = request.headers.get('authorization') ?? '';
  const bearer = header.startsWith('Bearer ') ? header.slice(7) : '';

  // Also accepted: the secret in a dedicated header, for schedulers that
  // cannot set Authorization.
  const alternative = request.headers.get('x-cron-secret') ?? '';

  const authorised =
    (bearer.length > 0 && timingSafeEqual(bearer, secret)) ||
    (alternative.length > 0 && timingSafeEqual(alternative, secret));

  if (!authorised) {
    // Generic 401: never reveal whether the secret was absent or merely wrong.
    throw new ApiError('unauthorized', 'Not authorised.');
  }

  /*
   * Rate limited even though it is already behind a shared secret. A leaked or
   * mis-scheduled secret should cost one sync an hour, not an unbounded stream
   * of requests against Meta's API — which would burn the app's Graph quota
   * and could get the integration throttled.
   */
  const limit = await consumeRateLimit(RATE_LIMITS.scheduledSync, 'cron');
  if (!limit.allowed) throw rateLimitError(limit);

  const outcome = await runInstagramSync({ trigger: 'cron' });

  // A failed sync is reported as 200 with ok:false. The job ran correctly; it
  // is Instagram that was unavailable, and a 5xx would make the scheduler
  // retry a call that will fail identically.
  return jsonOk({
    ok: outcome.ok,
    skipped: outcome.skipped,
    fetched: outcome.fetched,
    created: outcome.created,
    updated: outcome.updated,
    cached: outcome.cached,
    // Only the classification is returned - never the underlying Graph message.
    error: outcome.error ? { kind: outcome.error.kind } : null,
  });
}

export const GET = withApiErrorHandling(handle);
export const POST = withApiErrorHandling(handle);
