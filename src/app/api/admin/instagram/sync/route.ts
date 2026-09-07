import {
  assertSameOrigin,
  jsonOk,
  rateLimitError,
  withApiErrorHandling,
} from '@/lib/api';
import { requireAdminApi } from '@/lib/auth';
import { RATE_LIMITS, consumeRateLimit } from '@/lib/rate-limit';
import { fingerprintRequest } from '@/lib/hash';
import { runInstagramSync } from '@/lib/instagram/sync';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * POST /api/admin/instagram/sync — the "Sync Instagram Now" button.
 *
 * Independently authorised: calling it directly with curl still requires a
 * valid admin session. Rate limited to 4 runs per 15 minutes per administrator
 * so the button cannot be used to hammer Meta's API.
 */
export const POST = withApiErrorHandling(async (request: Request) => {
  assertSameOrigin(request);

  const session = await requireAdminApi();

  const limit = await consumeRateLimit(RATE_LIMITS.manualSync, session.userId);
  if (!limit.allowed) throw rateLimitError(limit);

  const { ipHash } = await fingerprintRequest(request.headers);

  const outcome = await runInstagramSync({
    trigger: 'manual',
    actorId: session.userId,
    actorEmail: session.email,
    ipHash,
    // A manual run is an explicit instruction, so it ignores the automatic
    // sync switch.
    force: true,
  });

  return jsonOk({
    ok: outcome.ok,
    fetched: outcome.fetched,
    created: outcome.created,
    updated: outcome.updated,
    cached: outcome.cached,
    // Administrators get the remedy text; still never the raw Graph payload
    // and never anything token-shaped.
    error: outcome.error
      ? {
          kind: outcome.error.kind,
          message: outcome.error.message,
          remedy: outcome.error.remedy,
        }
      : null,
  });
});
