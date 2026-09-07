import { NextResponse, after } from 'next/server';
import {
  ApiError,
  assertSameOrigin,
  jsonOk,
  rateLimitError,
  readJsonBody,
  withApiErrorHandling,
} from '@/lib/api';
import { applicationSchema, fieldErrors } from '@/lib/validation';
import { RATE_LIMITS, consumeRateLimit, consumeRateLimits } from '@/lib/rate-limit';
import { fingerprintRequest, getClientIp } from '@/lib/hash';
import { createAdminClient } from '@/lib/supabase/admin';
import { isSupabaseConfigured } from '@/lib/env';
import { getAllSettings } from '@/lib/settings';
import { redactSecrets } from '@/lib/sanitize';
import { sendApplicationReceived } from '@/lib/email';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** A genuine applicant cannot complete four steps of a form this fast. */
const MIN_COMPLETION_MS = 4000;

/**
 * POST /api/applications — public application submission.
 *
 * The only write path into the applications table from the outside world.
 * Layered defences, in the order they run:
 *
 *   1. Same-origin check (CSRF).
 *   2. A volumetric attempt limit (30/hour per origin), consumed by every
 *      request including malformed ones.
 *   3. Body size and content-type ceiling.
 *   4. Zod validation, which also sanitises every field.
 *   5. Honeypot + minimum completion time (bots), answered generically so an
 *      automated client learns nothing about which signal caught it.
 *   6. `applications_open` server-side switch - a closed intake cannot be
 *      bypassed by posting directly.
 *   7. The strict submission limit (3/hour, 8/day), consumed only now that the
 *      request is genuine - so a person fixing a typo never spends it.
 *   8. A SECURITY DEFINER SQL function that allocates the reference, inserts
 *      the row and seeds the status history in one transaction, with the
 *      duplicate-prevention indexes as the final authority.
 *
 * Client-side validation is a convenience. Nothing above depends on it.
 */
export const POST = withApiErrorHandling(async (request: Request) => {
  assertSameOrigin(request);

  if (!isSupabaseConfigured()) {
    throw new ApiError(
      'unavailable',
      'Applications are temporarily unavailable. Please try again shortly.'
    );
  }

  const ip = getClientIp(request.headers);

  const attemptLimit = await consumeRateLimit(
    RATE_LIMITS.applicationAttempt,
    ip
  );
  if (!attemptLimit.allowed) throw rateLimitError(attemptLimit);

  const body = await readJsonBody(request);
  const parsed = applicationSchema.safeParse(body);

  if (!parsed.success) {
    throw new ApiError(
      'validation_failed',
      'Please check the highlighted fields and try again.',
      { details: fieldErrors(parsed.error) }
    );
  }

  const input = parsed.data;

  // Bot signals. Both answer with the same generic error as a validation
  // failure so an automated client learns nothing about why it was refused.
  const tooFast =
    typeof input.startedAt === 'number' &&
    input.startedAt > 0 &&
    Date.now() - input.startedAt < MIN_COMPLETION_MS;

  if (input.website.length > 0 || tooFast) {
    throw new ApiError(
      'bad_request',
      'That submission could not be processed. Please try again.'
    );
  }

  const settings = await getAllSettings();
  if (!settings.applicationsOpen) {
    throw new ApiError('unavailable', settings.applicationsClosedMessage);
  }

  // Only a request that has survived every check above spends the real budget.
  const submitLimit = await consumeRateLimits([
    { rule: RATE_LIMITS.applicationSubmit, identifier: ip },
    { rule: RATE_LIMITS.applicationSubmitDaily, identifier: ip },
  ]);
  if (!submitLimit.allowed) throw rateLimitError(submitLimit);

  const { ipHash, uaHash } = await fingerprintRequest(request.headers);
  const supabase = createAdminClient();

  const { data, error } = await supabase.rpc('submit_application', {
    p_full_name: input.fullName,
    p_email: input.email,
    p_instagram_username: input.instagramUsername,
    p_location: input.location,
    p_spotting_experience: input.spottingExperience,
    p_favourite_airport: input.favouriteAirport,
    p_favourite_aircraft: input.favouriteAircraft,
    p_equipment: input.equipment,
    p_photography_experience: input.photographyExperience,
    p_about_you: input.aboutYou,
    p_why_join: input.whyJoin,
    p_contribution: input.contribution,
    p_rules_version: settings.communityRulesVersion,
    p_ip_hash: ipHash,
    p_ua_hash: uaHash,
  });

  if (error) {
    // Duplicate signals are raised by the database, so they hold even under
    // concurrent submissions.
    if (error.message.includes('duplicate_email')) {
      throw new ApiError(
        'conflict',
        'There is already an active application for that email address. Use "Check application status" to see where it stands.',
        { details: { email: ['An application already exists for this address.'] } }
      );
    }

    if (error.message.includes('duplicate_instagram')) {
      throw new ApiError(
        'conflict',
        'There is already an active application for that Instagram username.',
        {
          details: {
            instagramUsername: [
              'An application already exists for this username.',
            ],
          },
        }
      );
    }

    console.error('[applications] submit failed:', redactSecrets(error.message));
    throw new ApiError('server_error');
  }

  const created = data?.[0];
  if (!created) {
    console.error('[applications] submit returned no row');
    throw new ApiError('server_error');
  }

  // Mail goes out after the response is flushed. `after()` keeps the work
  // alive on serverless runtimes that would otherwise kill a floating promise,
  // while still not making the applicant wait on an external HTTP call. Every
  // failure inside is caught and recorded in email_deliveries — a mail outage
  // must never cost somebody their submission.
  after(async () => {
    await sendApplicationReceived({
      applicationId: created.id,
      applicantEmail: input.email,
      application: {
        reference: created.reference,
        fullName: input.fullName,
        instagramUsername: input.instagramUsername,
        location: input.location,
      },
    });
  });

  return jsonOk({
    reference: created.reference,
    status: created.status,
    submittedAt: created.created_at,
  });
});

/** Anything other than POST is refused explicitly rather than 404-ing. */
export function GET() {
  return NextResponse.json(
    { ok: false, error: { code: 'bad_request', message: 'Use POST.' } },
    { status: 405, headers: { Allow: 'POST', 'Cache-Control': 'no-store' } }
  );
}
