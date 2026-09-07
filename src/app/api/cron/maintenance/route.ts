import { jsonOk, rateLimitError, withApiErrorHandling } from '@/lib/api';
import { RATE_LIMITS, consumeRateLimit } from '@/lib/rate-limit';
import { assertCronAuthorised } from '@/lib/cron';
import { createAdminClient } from '@/lib/supabase/admin';
import { isSupabaseConfigured } from '@/lib/env';
import { dispatchPendingEmails } from '@/lib/email';
import { redactSecrets } from '@/lib/sanitize';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * GET|POST /api/cron/maintenance
 *
 * The housekeeping job, scheduled every 15 minutes (see vercel.json). It does
 * two unrelated but equally unglamorous things:
 *
 *   1. **Retries email.** Anything queued while the mailer was down, out of
 *      quota or unconfigured gets another attempt here, with backoff, up to the
 *      per-message attempt budget.
 *
 *   2. **Trims the tables that would otherwise grow forever.** `rate_limits`
 *      is the pressing one — it gains a row per bucket per window and, until
 *      this existed, nothing ever removed them.
 *
 * Every step is independent: one failing must not stop the others, so each is
 * wrapped and reported separately rather than sharing a try block.
 */

/** Retention windows. Deliberately generous — disk is cheaper than regret. */
const KEEP_AUDIT_DAYS = 365;
const KEEP_EMAIL_DAYS = 90;
const KEEP_SYNC_LOG_DAYS = 180;

type StepResult = { ok: true; value: number } | { ok: false; error: string };

async function step(run: () => Promise<number>): Promise<StepResult> {
  try {
    return { ok: true, value: await run() };
  } catch (cause) {
    const error = redactSecrets(
      cause instanceof Error ? cause.message : 'unknown error'
    );
    console.error('[maintenance] step failed:', error);
    return { ok: false, error };
  }
}

async function handle(request: Request) {
  assertCronAuthorised(request);

  // Behind a shared secret already, but a leaked secret should not become an
  // unbounded way to drive database writes.
  const limit = await consumeRateLimit(
    RATE_LIMITS.scheduledMaintenance,
    'cron'
  );
  if (!limit.allowed) throw rateLimitError(limit);

  if (!isSupabaseConfigured()) {
    return jsonOk({ ok: false, reason: 'database_not_configured' });
  }

  // Email first: it is the part somebody is actually waiting on.
  const email = await dispatchPendingEmails(25);

  const supabase = createAdminClient();

  // Each RPC is called with its own argument shape rather than through a
  // generic helper, so the types stay honest.
  const count = (value: unknown): number =>
    typeof value === 'number' ? value : 0;

  const [rateLimits, auditLogs, emails, syncLogs] = await Promise.all([
    step(async () => {
      const { data, error } = await supabase.rpc('purge_expired_rate_limits');
      if (error) throw new Error(error.message);
      return count(data);
    }),
    step(async () => {
      const { data, error } = await supabase.rpc('purge_old_audit_logs', {
        p_keep_days: KEEP_AUDIT_DAYS,
      });
      if (error) throw new Error(error.message);
      return count(data);
    }),
    step(async () => {
      const { data, error } = await supabase.rpc('purge_old_email_deliveries', {
        p_keep_days: KEEP_EMAIL_DAYS,
      });
      if (error) throw new Error(error.message);
      return count(data);
    }),
    step(async () => {
      const { data, error } = await supabase.rpc('purge_old_sync_logs', {
        p_keep_days: KEEP_SYNC_LOG_DAYS,
      });
      if (error) throw new Error(error.message);
      return count(data);
    }),
  ]);

  const purge = { rateLimits, auditLogs, emails, syncLogs };
  const allOk = Object.values(purge).every((result) => result.ok);

  // 200 either way: the job ran. A 5xx would make the scheduler retry work
  // that has already partly succeeded.
  return jsonOk({
    ok: allOk,
    email,
    purged: Object.fromEntries(
      Object.entries(purge).map(([key, result]) => [
        key,
        result.ok ? result.value : null,
      ])
    ),
    // Failures are named, but the underlying message is never returned to the
    // caller — it is in the server log, redacted.
    failed: Object.entries(purge)
      .filter(([, result]) => !result.ok)
      .map(([key]) => key),
  });
}

export const GET = withApiErrorHandling(handle);
export const POST = withApiErrorHandling(handle);
