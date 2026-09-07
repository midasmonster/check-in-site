import { NextResponse } from 'next/server';
import {
  ApiError,
  assertSameOrigin,
  jsonOk,
  rateLimitError,
  readJsonBody,
  withApiErrorHandling,
} from '@/lib/api';
import { statusLookupSchema } from '@/lib/validation';
import { RATE_LIMITS, consumeRateLimits } from '@/lib/rate-limit';
import { getClientIp } from '@/lib/hash';
import { createAdminClient } from '@/lib/supabase/admin';
import { isSupabaseConfigured } from '@/lib/env';
import { redactSecrets } from '@/lib/sanitize';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Deliberately identical response for "no such reference", "wrong email" and
 * "malformed reference". An attacker holding a list of email addresses or
 * guessing references learns nothing from the reply, and the reference space
 * (32^8) plus the rate limit below makes brute force impractical.
 */
const GENERIC_FAILURE =
  'We could not find an application matching that reference and email address. Check both and try again.';

/**
 * Constant floor on how long a lookup takes, so a hit and a miss cannot be
 * distinguished by response time.
 */
const MIN_RESPONSE_MS = 400;

async function padTiming(startedAt: number): Promise<void> {
  const elapsed = Date.now() - startedAt;
  if (elapsed >= MIN_RESPONSE_MS) return;
  await new Promise((resolve) =>
    setTimeout(resolve, MIN_RESPONSE_MS - elapsed)
  );
}

export const POST = withApiErrorHandling(async (request: Request) => {
  const startedAt = Date.now();
  assertSameOrigin(request);

  if (!isSupabaseConfigured()) {
    throw new ApiError(
      'unavailable',
      'Status checking is temporarily unavailable. Please try again shortly.'
    );
  }

  const ip = getClientIp(request.headers);
  const limit = await consumeRateLimits([
    { rule: RATE_LIMITS.statusLookup, identifier: ip },
    { rule: RATE_LIMITS.statusLookupDaily, identifier: ip },
  ]);

  if (!limit.allowed) throw rateLimitError(limit);

  const body = await readJsonBody(request);
  const parsed = statusLookupSchema.safeParse(body);

  // A malformed reference is answered exactly like a wrong one - the shape of
  // a valid reference is public, but whether one exists must not be.
  if (!parsed.success) {
    await padTiming(startedAt);
    throw new ApiError('not_found', GENERIC_FAILURE);
  }

  const supabase = createAdminClient();

  const { data, error } = await supabase.rpc('lookup_application_status', {
    p_reference: parsed.data.reference,
    p_email: parsed.data.email,
  });

  await padTiming(startedAt);

  if (error) {
    console.error('[status] lookup failed:', redactSecrets(error.message));
    throw new ApiError('server_error');
  }

  const application = data?.[0];
  if (!application) throw new ApiError('not_found', GENERIC_FAILURE);

  // Only these five fields ever leave the server. The SQL function returns
  // nothing else, and the rejection reason is null unless an administrator
  // explicitly published it.
  return jsonOk({
    reference: application.reference,
    status: application.status,
    submittedAt: application.submitted_at,
    updatedAt: application.updated_at,
    rejectionReason: application.rejection_reason,
  });
});

export function GET() {
  return NextResponse.json(
    { ok: false, error: { code: 'bad_request', message: 'Use POST.' } },
    { status: 405, headers: { Allow: 'POST', 'Cache-Control': 'no-store' } }
  );
}
