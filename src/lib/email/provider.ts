import 'server-only';
import { readEmailConfig } from '@/lib/env';
import { redactSecrets } from '@/lib/sanitize';
import type { EmailBody } from '@/lib/email/templates';

/**
 * The mail transport.
 *
 * One provider (Resend), reached over plain HTTP rather than through an SDK, so
 * there is no extra dependency and the exact request that leaves the server is
 * visible in this file.
 *
 * Rules this module holds to:
 *   * The API key is read from the environment at call time and is never
 *     returned, rendered, cached in the database or written to a log. The
 *     Authorization header is the only place it appears.
 *   * Every error string is passed through `redactSecrets` before it is
 *     returned, because it ends up in `email_deliveries.last_error`, which
 *     administrators can read.
 *   * A failure is classified as retryable or terminal. Retrying a 422 for the
 *     next five days helps nobody.
 */

export type SendOutcome =
  | { ok: true; provider: string; messageId: string | null }
  | { ok: false; retryable: boolean; error: string };

const PROVIDER = 'resend';
const TIMEOUT_MS = 10_000;

export type SendRequest = { to: string; body: EmailBody };

/**
 * Sends one message.
 *
 * Returns `null` when no mailer is configured, which the caller records as
 * `skipped` rather than treating as a failure — a deployment without a mail
 * provider is a legitimate state, not an error to retry forever.
 */
export async function sendEmail(
  request: SendRequest
): Promise<SendOutcome | null> {
  const config = readEmailConfig();
  if (!config.configured) return null;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetch(`${config.baseUrl}/emails`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: config.from,
        to: [request.to],
        subject: request.body.subject,
        html: request.body.html,
        text: request.body.text,
        ...(config.replyTo ? { reply_to: config.replyTo } : {}),
      }),
      signal: controller.signal,
      cache: 'no-store',
    });

    if (response.ok) {
      const payload = (await response.json().catch(() => null)) as
        | { id?: unknown }
        | null;
      return {
        ok: true,
        provider: PROVIDER,
        messageId: typeof payload?.id === 'string' ? payload.id : null,
      };
    }

    const detail = await response.text().catch(() => '');
    return {
      ok: false,
      // 4xx is our mistake (bad address, bad payload, unverified domain) and
      // will fail identically forever. 401/403 are configuration problems,
      // also terminal. 408 and 429 are worth another go, as is anything 5xx.
      retryable:
        response.status >= 500 ||
        response.status === 408 ||
        response.status === 429,
      error: redactSecrets(
        `${response.status} ${response.statusText} ${detail}`.trim()
      ).slice(0, 2000),
    };
  } catch (cause) {
    const aborted = cause instanceof Error && cause.name === 'AbortError';
    return {
      ok: false,
      // A timeout or a dropped connection says nothing about the message
      // itself, so it is always worth retrying.
      retryable: true,
      error: redactSecrets(
        aborted
          ? `Timed out after ${TIMEOUT_MS}ms`
          : cause instanceof Error
            ? cause.message
            : 'Unknown transport error'
      ).slice(0, 2000),
    };
  } finally {
    clearTimeout(timeout);
  }
}
