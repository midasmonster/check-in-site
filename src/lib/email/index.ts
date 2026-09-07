import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { isEmailConfigured, isSupabaseConfigured } from '@/lib/env';
import { getAllSettings } from '@/lib/settings';
import { redactSecrets } from '@/lib/sanitize';
import { sendEmail } from '@/lib/email/provider';
import {
  adminNewApplicationEmail,
  applicationApprovedEmail,
  applicationReceivedEmail,
  applicationRejectedEmail,
  type ApplicationSummary,
  type EmailBody,
} from '@/lib/email/templates';
import type { EmailKind } from '@/types/database';

/**
 * Transactional email orchestration.
 *
 * Two rules shape everything here:
 *
 * 1. **Email never fails a request.** A person who has just submitted an
 *    application must get their reference back even if the mail provider is
 *    down, out of quota or misconfigured. Every entry point catches its own
 *    errors and the worst case is a row sitting in `email_deliveries` marked
 *    failed, which the maintenance cron retries and the admin console shows.
 *
 * 2. **Queue first, send second.** The intent to send is committed to the
 *    database before the provider is called, so a crash mid-send leaves a
 *    retryable record rather than a message nobody knows was lost. The
 *    `dedupe_key` unique index means the retry cannot double-send.
 */

/** How long to wait before the next attempt, by attempt number. */
function backoffSeconds(attempt: number): number {
  // 1m, 5m, 25m, 2h, capped. Enough to ride out a provider incident without
  // hammering it.
  const table = [60, 300, 1500, 7200];
  return table[Math.min(attempt, table.length) - 1] ?? 7200;
}

type QueuedRow = {
  id: string;
  kind: EmailKind;
  recipient: string;
  subject: string;
  dedupe_key: string;
  created: boolean;
};

/**
 * Records the intent to send, idempotently.
 * Returns the row id when this call is the one that created it — a repeat
 * returns null, which is the signal not to send again.
 */
async function queue(options: {
  kind: EmailKind;
  recipient: string;
  subject: string;
  dedupeKey: string;
  applicationId?: string | null;
}): Promise<string | null> {
  const supabase = createAdminClient();

  const { data, error } = await supabase.rpc('queue_email', {
    p_kind: options.kind,
    p_recipient: options.recipient,
    p_subject: options.subject,
    p_dedupe_key: options.dedupeKey,
    p_application_id: options.applicationId ?? null,
  });

  if (error) {
    console.error('[email] queue failed:', redactSecrets(error.message));
    return null;
  }

  const row = (data as QueuedRow[] | null)?.[0];
  if (!row) return null;

  // A duplicate is a success, not a problem: something already queued this
  // exact message.
  return row.created ? row.id : null;
}

/**
 * Performs one send and records the outcome. Never throws.
 *
 * `countAttempt` is true on the inline path, which sends immediately after
 * queueing. The retry worker passes false because `claim_pending_emails`
 * already counted the attempt when it took the row.
 */
async function deliver(
  deliveryId: string,
  recipient: string,
  body: EmailBody,
  options: { countAttempt: boolean; attempt: number }
): Promise<void> {
  const supabase = createAdminClient();
  let attempt = options.attempt;

  try {
    if (options.countAttempt) {
      const { data } = await supabase.rpc('mark_email_attempt', {
        p_id: deliveryId,
      });
      if (typeof data === 'number' && data > 0) attempt = data;
    }

    const outcome = await sendEmail({ to: recipient, body });

    if (outcome === null) {
      await supabase.rpc('mark_email_skipped', {
        p_id: deliveryId,
        p_reason: 'No mail provider configured (RESEND_API_KEY, EMAIL_FROM).',
      });
      return;
    }

    if (outcome.ok) {
      await supabase.rpc('mark_email_sent', {
        p_id: deliveryId,
        p_provider: outcome.provider,
        p_provider_message_id: outcome.messageId,
      });
      return;
    }

    await supabase.rpc('mark_email_failed', {
      p_id: deliveryId,
      p_error: outcome.error,
      p_retry_seconds: outcome.retryable ? backoffSeconds(attempt) : null,
    });
  } catch (cause) {
    // The mailer or the database threw. Record it and move on — the caller's
    // request must not be affected.
    const message = redactSecrets(
      cause instanceof Error ? cause.message : 'Unknown email error'
    );
    console.error('[email] delivery failed:', message);
    try {
      await supabase.rpc('mark_email_failed', {
        p_id: deliveryId,
        p_error: message,
        p_retry_seconds: backoffSeconds(attempt),
      });
    } catch {
      // Nothing further we can do; the row stays pending and the maintenance
      // cron will pick it up.
    }
  }
}

/**
 * Queue + attempt in one go, swallowing every error.
 *
 * `void`-ing the returned promise from a request handler is intentional at the
 * call sites: the response should not wait on an external HTTP call.
 */
async function queueAndSend(options: {
  kind: EmailKind;
  recipient: string;
  body: EmailBody;
  dedupeKey: string;
  applicationId?: string | null;
}): Promise<void> {
  try {
    if (!isSupabaseConfigured()) return;

    const deliveryId = await queue({
      kind: options.kind,
      recipient: options.recipient,
      subject: options.body.subject,
      dedupeKey: options.dedupeKey,
      applicationId: options.applicationId,
    });

    // Either the queue call failed (already logged) or this message was
    // already queued by an earlier call. Both mean: do not send now.
    if (!deliveryId) return;

    await deliver(deliveryId, options.recipient, options.body, {
      countAttempt: true,
      attempt: 1,
    });
  } catch (cause) {
    console.error(
      '[email] unexpected failure:',
      redactSecrets(cause instanceof Error ? cause.message : 'unknown')
    );
  }
}

/* -------------------------------------------------------------------------- */
/* Entry points                                                                */
/* -------------------------------------------------------------------------- */

/**
 * Applicant receipt, plus the staff alert.
 *
 * Called immediately after a successful submission. Both messages are keyed on
 * the application id, so a retried submission — or a duplicate row created by
 * some future code path — cannot produce a second copy.
 */
export async function sendApplicationReceived(options: {
  applicationId: string;
  application: ApplicationSummary;
  applicantEmail: string;
}): Promise<void> {
  const settings = await getAllSettings().catch(() => null);
  if (settings && !settings.emailNotificationsEnabled) return;

  await queueAndSend({
    kind: 'application_received',
    recipient: options.applicantEmail,
    body: applicationReceivedEmail(options.application),
    dedupeKey: `received:${options.applicationId}`,
    applicationId: options.applicationId,
  });

  if (settings && !settings.emailNotifyAdminsOnNewApplication) return;
  await notifyAdminsOfNewApplication(options.applicationId, options.application);
}

async function notifyAdminsOfNewApplication(
  applicationId: string,
  application: ApplicationSummary
): Promise<void> {
  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase.rpc('active_admin_emails');

    if (error || !data) {
      if (error) {
        console.error(
          '[email] could not read admin recipients:',
          redactSecrets(error.message)
        );
      }
      return;
    }

    const recipients = (data as unknown as string[]).filter(
      (address) => typeof address === 'string' && address.includes('@')
    );

    const body = adminNewApplicationEmail(application, applicationId);

    // Sequential, not parallel: an intake spike should not open one HTTP
    // connection per administrator per application all at once.
    for (const recipient of recipients) {
      await queueAndSend({
        kind: 'admin_new_application',
        recipient,
        body,
        // One notification per administrator per application.
        dedupeKey: `admin-new:${applicationId}:${recipient}`,
        applicationId,
      });
    }
  } catch (cause) {
    console.error(
      '[email] admin notification failed:',
      redactSecrets(cause instanceof Error ? cause.message : 'unknown')
    );
  }
}

/**
 * Decision notification.
 *
 * Only approved and rejected produce mail — "under review" and "back to
 * pending" are internal bookkeeping and an applicant does not need an inbox
 * full of them.
 *
 * The dedupe key includes the status, so a reviewer who rejects, reconsiders
 * and then approves sends exactly two messages, while clicking Approve twice
 * sends one.
 */
export async function sendApplicationDecision(options: {
  applicationId: string;
  application: ApplicationSummary;
  applicantEmail: string;
  status: 'approved' | 'rejected';
  publicReason: string | null;
}): Promise<void> {
  const settings = await getAllSettings().catch(() => null);
  if (settings && !settings.emailNotificationsEnabled) return;
  if (settings && !settings.emailNotifyApplicantOnDecision) return;

  const body =
    options.status === 'approved'
      ? applicationApprovedEmail(options.application)
      : applicationRejectedEmail(options.application, options.publicReason);

  await queueAndSend({
    kind:
      options.status === 'approved'
        ? 'application_approved'
        : 'application_rejected',
    recipient: options.applicantEmail,
    body,
    dedupeKey: `decision:${options.applicationId}:${options.status}`,
    applicationId: options.applicationId,
  });
}

/* -------------------------------------------------------------------------- */
/* Retry worker                                                                */
/* -------------------------------------------------------------------------- */

export type DispatchResult = {
  claimed: number;
  sent: number;
  failed: number;
  skipped: number;
};

type ClaimedRow = {
  id: string;
  kind: EmailKind;
  recipient: string;
  subject: string;
  application_id: string | null;
  attempts: number;
  max_attempts: number;
};

/**
 * Sends everything that is due — messages whose first attempt failed, and
 * anything queued while the mailer was unconfigured.
 *
 * Rebuilding the body from the application row rather than storing rendered
 * HTML keeps the table small and means a template fix applies to messages that
 * have not gone out yet.
 */
export async function dispatchPendingEmails(
  limit = 20
): Promise<DispatchResult> {
  const result: DispatchResult = { claimed: 0, sent: 0, failed: 0, skipped: 0 };
  if (!isSupabaseConfigured()) return result;

  const supabase = createAdminClient();

  const { data, error } = await supabase.rpc('claim_pending_emails', {
    p_limit: limit,
  });

  if (error) {
    console.error('[email] claim failed:', redactSecrets(error.message));
    return result;
  }

  const rows = (data as ClaimedRow[] | null) ?? [];
  result.claimed = rows.length;
  if (rows.length === 0) return result;

  // Nothing to send with. Retiring the batch as skipped stops it from being
  // reclaimed on every run until the attempt budget is burnt.
  if (!isEmailConfigured()) {
    for (const row of rows) {
      await supabase.rpc('mark_email_skipped', {
        p_id: row.id,
        p_reason: 'No mail provider configured (RESEND_API_KEY, EMAIL_FROM).',
      });
      result.skipped += 1;
    }
    return result;
  }

  const applicationIds = [
    ...new Set(rows.map((row) => row.application_id).filter(Boolean)),
  ] as string[];

  const applications = new Map<
    string,
    ApplicationSummary & { rejection_reason: string | null; rejection_reason_visible: boolean }
  >();

  if (applicationIds.length > 0) {
    const { data: appRows } = await supabase
      .from('applications')
      .select(
        'id, reference, full_name, instagram_username, location, rejection_reason, rejection_reason_visible'
      )
      .in('id', applicationIds);

    for (const row of appRows ?? []) {
      applications.set(row.id, {
        reference: row.reference,
        fullName: row.full_name,
        instagramUsername: row.instagram_username,
        location: row.location,
        rejection_reason: row.rejection_reason,
        rejection_reason_visible: row.rejection_reason_visible,
      });
    }
  }

  for (const row of rows) {
    const application = row.application_id
      ? applications.get(row.application_id)
      : undefined;

    if (!application) {
      // The application was deleted after the message was queued. There is
      // nothing left to say, so retire it rather than retrying forever.
      await supabase.rpc('mark_email_skipped', {
        p_id: row.id,
        p_reason: 'The application this message referred to no longer exists.',
      });
      result.skipped += 1;
      continue;
    }

    const body = renderFor(row.kind, application, row.application_id ?? '');
    if (!body) {
      await supabase.rpc('mark_email_skipped', {
        p_id: row.id,
        p_reason: `No template for kind "${row.kind}".`,
      });
      result.skipped += 1;
      continue;
    }

    await deliver(row.id, row.recipient, body, {
      countAttempt: false,
      attempt: row.attempts,
    });

    const { data: after } = await supabase
      .from('email_deliveries')
      .select('status')
      .eq('id', row.id)
      .maybeSingle();

    if (after?.status === 'sent') result.sent += 1;
    else if (after?.status === 'skipped') result.skipped += 1;
    else result.failed += 1;
  }

  return result;
}

function renderFor(
  kind: EmailKind,
  application: ApplicationSummary & {
    rejection_reason: string | null;
    rejection_reason_visible: boolean;
  },
  applicationId: string
): EmailBody | null {
  switch (kind) {
    case 'application_received':
      return applicationReceivedEmail(application);
    case 'application_approved':
      return applicationApprovedEmail(application);
    case 'application_rejected':
      return applicationRejectedEmail(
        application,
        application.rejection_reason_visible ? application.rejection_reason : null
      );
    case 'admin_new_application':
      return adminNewApplicationEmail(application, applicationId);
    default:
      return null;
  }
}
