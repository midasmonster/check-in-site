import { redactSecrets } from '@/lib/sanitize';

/**
 * Normalised Instagram / Meta Graph API failures.
 *
 * Two hard rules, enforced here rather than at every call site:
 *   1. Nothing that reaches a log line, a database row or an API response may
 *      contain an access token. Every message goes through `redactSecrets`.
 *   2. The admin dashboard needs to know *what to do*, not what Meta said. Each
 *      failure carries a stable `kind` and a plain-English remedy.
 */

export type InstagramErrorKind =
  | 'not_configured'
  | 'token_invalid'
  | 'token_expired'
  | 'permission_denied'
  | 'rate_limited'
  | 'not_found'
  | 'network'
  | 'unexpected';

const REMEDIES: Record<InstagramErrorKind, string> = {
  not_configured:
    'Instagram credentials are not set on this deployment. Add INSTAGRAM_ACCESS_TOKEN and INSTAGRAM_USER_ID to the server environment.',
  token_invalid:
    'The access token was rejected by Meta. Generate a new long-lived token for the connected professional account and update INSTAGRAM_ACCESS_TOKEN.',
  token_expired:
    'The access token has expired. Long-lived Instagram tokens last 60 days and must be refreshed before then.',
  permission_denied:
    'The token is valid but lacks the required permissions. Confirm the app has instagram_business_basic (or instagram_graph_user_media) and that the account is a professional account.',
  rate_limited:
    'Meta is rate limiting this application. The next scheduled sync will retry automatically.',
  not_found:
    'The configured Instagram user id could not be found. Check INSTAGRAM_USER_ID matches the connected professional account.',
  network:
    'Could not reach the Instagram Graph API. This is usually transient; the next scheduled sync will retry.',
  unexpected:
    'The Instagram Graph API returned an unexpected response. Check the sync log below for details.',
};

export class InstagramError extends Error {
  readonly kind: InstagramErrorKind;
  readonly code: string | null;
  readonly remedy: string;
  /** True when retrying later has a realistic chance of succeeding. */
  readonly transient: boolean;

  constructor(
    kind: InstagramErrorKind,
    message: string,
    options?: { code?: string | number | null }
  ) {
    super(redactSecrets(message));
    this.name = 'InstagramError';
    this.kind = kind;
    this.code = options?.code != null ? String(options.code) : null;
    this.remedy = REMEDIES[kind];
    this.transient = kind === 'rate_limited' || kind === 'network';
  }
}

type GraphErrorBody = {
  error?: {
    message?: string;
    type?: string;
    code?: number;
    error_subcode?: number;
    fbtrace_id?: string;
  };
};

/**
 * Maps a Graph API error response onto an InstagramError.
 *
 * Meta's numeric codes are the reliable signal; the message text is not
 * stable and is only used as a fallback description.
 */
export function fromGraphResponse(
  status: number,
  body: unknown
): InstagramError {
  const parsed = (body ?? {}) as GraphErrorBody;
  const graphError = parsed.error ?? {};
  const code = graphError.code;
  const subcode = graphError.error_subcode;
  const message = graphError.message ?? `Graph API responded with ${status}.`;

  // 190 covers the whole "your token is no longer usable" family.
  if (code === 190) {
    // 463 = expired, 460 = password changed, 467 = invalidated.
    if (subcode === 463) {
      return new InstagramError('token_expired', message, { code: `190/${subcode}` });
    }
    return new InstagramError('token_invalid', message, {
      code: subcode ? `190/${subcode}` : '190',
    });
  }

  if (code === 4 || code === 17 || code === 32 || code === 613 || status === 429) {
    return new InstagramError('rate_limited', message, { code });
  }

  if (code === 10 || code === 200 || code === 803) {
    return new InstagramError('permission_denied', message, { code });
  }

  if (code === 100 && /nonexisting field|does not exist|unsupported get/i.test(message)) {
    return new InstagramError('not_found', message, { code });
  }

  if (status === 404) {
    return new InstagramError('not_found', message, { code: code ?? 404 });
  }

  if (status === 401 || status === 403) {
    return new InstagramError('permission_denied', message, { code: code ?? status });
  }

  return new InstagramError('unexpected', message, { code: code ?? status });
}

export function toInstagramError(error: unknown): InstagramError {
  if (error instanceof InstagramError) return error;

  if (error instanceof Error) {
    if (
      error.name === 'AbortError' ||
      error.name === 'TimeoutError' ||
      /fetch failed|network|ECONN|ETIMEDOUT|EAI_AGAIN/i.test(error.message)
    ) {
      return new InstagramError('network', error.message);
    }
    return new InstagramError('unexpected', error.message);
  }

  return new InstagramError('unexpected', 'Unknown failure.');
}
