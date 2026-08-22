import {
  ApiError,
  assertSameOrigin,
  jsonOk,
  rateLimitError,
  readJsonBody,
  withApiErrorHandling,
} from '@/lib/api';
import { adminLoginSchema } from '@/lib/validation';
import { RATE_LIMITS, consumeRateLimit } from '@/lib/rate-limit';
import { fingerprintRequest, getClientIp } from '@/lib/hash';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { isSupabaseConfigured } from '@/lib/env';
import { recordAudit, AUDIT_ACTIONS } from '@/lib/audit';
import { getAdminSession } from '@/lib/auth';
import { redactSecrets } from '@/lib/sanitize';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Administrator sessions.
 *
 * Authentication is Supabase Auth - a real identity provider with proper
 * password hashing, not a hand-rolled comparison. This route never sees a
 * password hash, never stores a password, and never puts a credential in a URL.
 *
 * Defences in order:
 *   1. Same-origin check.
 *   2. Per-origin limit (6 attempts / 15 min) AND per-account limit
 *      (8 attempts / 30 min), both consumed before the password is checked.
 *   3. Supabase verifies the credential.
 *   4. An active `admin_profiles` row is required. A valid Supabase user with
 *      no admin row is signed straight back out - signing up is not a way in.
 *   5. Every outcome, success or failure, is audited (never the password).
 *
 * Failures always return the same message, so the form cannot be used to
 * discover which email addresses belong to administrators.
 */
const GENERIC_LOGIN_FAILURE = 'Those credentials were not accepted.';

export const POST = withApiErrorHandling(async (request: Request) => {
  assertSameOrigin(request);

  if (!isSupabaseConfigured()) {
    throw new ApiError(
      'unavailable',
      'Authentication is not configured on this deployment.'
    );
  }

  const ip = getClientIp(request.headers);

  // Consumed even for malformed input, so a scripted client cannot probe for
  // free by sending junk.
  const originLimit = await consumeRateLimit(RATE_LIMITS.adminLogin, ip);
  if (!originLimit.allowed) throw rateLimitError(originLimit);

  const body = await readJsonBody(request);
  const parsed = adminLoginSchema.safeParse(body);

  if (!parsed.success) {
    throw new ApiError('unauthorized', GENERIC_LOGIN_FAILURE);
  }

  const { email, password, next } = parsed.data;

  const accountLimit = await consumeRateLimit(
    RATE_LIMITS.adminLoginAccount,
    email
  );
  if (!accountLimit.allowed) throw rateLimitError(accountLimit);

  const { ipHash } = await fingerprintRequest(request.headers);

  const supabase = await createClient();
  if (!supabase) throw new ApiError('unavailable');

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.user) {
    await recordAudit({
      action: AUDIT_ACTIONS.loginFailed,
      actorEmail: email,
      entityType: 'admin_profile',
      metadata: { reason: 'invalid_credentials' },
      ipHash,
    });
    throw new ApiError('unauthorized', GENERIC_LOGIN_FAILURE);
  }

  // Authenticated - but authorisation is a separate question.
  const admin = createAdminClient();
  const { data: profile } = await admin
    .from('admin_profiles')
    .select('id, is_active')
    .eq('id', data.user.id)
    .maybeSingle();

  if (!profile || !profile.is_active) {
    await supabase.auth.signOut();

    await recordAudit({
      action: AUDIT_ACTIONS.loginFailed,
      actorEmail: email,
      entityType: 'admin_profile',
      entityId: data.user.id,
      metadata: { reason: profile ? 'account_disabled' : 'not_an_administrator' },
      ipHash,
    });

    throw new ApiError('unauthorized', GENERIC_LOGIN_FAILURE);
  }

  const { error: bookkeepingError } = await admin.rpc('record_admin_login', {
    p_admin_id: profile.id,
    p_ip_hash: ipHash,
  });

  if (bookkeepingError) {
    // Bookkeeping only - never block a valid sign-in on it.
    console.error(
      '[admin] login bookkeeping failed:',
      redactSecrets(bookkeepingError.message)
    );
  }

  return jsonOk({ next });
});

/** DELETE /api/admin/session - sign out. */
export const DELETE = withApiErrorHandling(async (request: Request) => {
  assertSameOrigin(request);

  const session = await getAdminSession();
  const supabase = await createClient();

  if (supabase) await supabase.auth.signOut();

  if (session) {
    const { ipHash } = await fingerprintRequest(request.headers);
    await recordAudit({
      action: AUDIT_ACTIONS.logout,
      actorId: session.userId,
      actorEmail: session.email,
      entityType: 'admin_profile',
      entityId: session.userId,
      ipHash,
    });
  }

  return jsonOk({ signedOut: true });
});
