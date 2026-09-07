import { jsonOk, rateLimitError, withApiErrorHandling } from '@/lib/api';
import { RATE_LIMITS, consumeRateLimit } from '@/lib/rate-limit';
import { assertCronAuthorised } from '@/lib/cron';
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
 * Authorisation is the shared CRON_SECRET, checked by assertCronAuthorised —
 * constant-time, and refusing outright when the secret is not configured.
 */
async function handle(request: Request) {
  assertCronAuthorised(request);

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
