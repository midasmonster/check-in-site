import 'server-only';
import { NextResponse } from 'next/server';
import { redactSecrets } from '@/lib/sanitize';
import { getSiteUrl } from '@/lib/env';
import type { RateLimitResult } from '@/lib/rate-limit';

/**
 * Shared HTTP plumbing for every API route.
 *
 * Two rules this module exists to enforce:
 *   1. Clients receive a stable machine-readable `code` and a short, safe
 *      message. Stack traces, SQL text and driver errors never leave the server.
 *   2. Every state-changing request is origin-checked before it runs.
 */

export type ApiErrorCode =
  | 'bad_request'
  | 'validation_failed'
  | 'unauthorized'
  | 'forbidden'
  | 'not_found'
  | 'conflict'
  | 'rate_limited'
  | 'unavailable'
  | 'server_error';

const STATUS_BY_CODE: Record<ApiErrorCode, number> = {
  bad_request: 400,
  validation_failed: 422,
  unauthorized: 401,
  forbidden: 403,
  not_found: 404,
  conflict: 409,
  rate_limited: 429,
  unavailable: 503,
  server_error: 500,
};

/** Deliberately vague copy for anything the user cannot act on. */
const SAFE_MESSAGE: Record<ApiErrorCode, string> = {
  bad_request: 'That request could not be processed.',
  validation_failed: 'Some of the information provided is not valid.',
  unauthorized: 'You need to sign in to do that.',
  forbidden: 'You do not have permission to do that.',
  not_found: 'That could not be found.',
  conflict: 'That conflicts with something that already exists.',
  rate_limited: 'Too many attempts. Please wait a moment and try again.',
  unavailable: 'This feature is temporarily unavailable.',
  server_error: 'Something went wrong. Please try again.',
};

export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number;
  readonly details?: Record<string, string[]>;
  readonly headers?: Record<string, string>;

  constructor(
    code: ApiErrorCode,
    message?: string,
    options?: {
      details?: Record<string, string[]>;
      headers?: Record<string, string>;
    }
  ) {
    super(message ?? SAFE_MESSAGE[code]);
    this.name = 'ApiError';
    this.code = code;
    this.status = STATUS_BY_CODE[code];
    this.details = options?.details;
    this.headers = options?.headers;
  }
}

export type ApiSuccess<T> = { ok: true; data: T };
export type ApiFailure = {
  ok: false;
  error: { code: ApiErrorCode; message: string; details?: Record<string, string[]> };
};

const NO_STORE = {
  'Cache-Control': 'no-store, max-age=0, must-revalidate',
} as const;

export function jsonOk<T>(data: T, init?: ResponseInit): NextResponse<ApiSuccess<T>> {
  return NextResponse.json(
    { ok: true, data } as ApiSuccess<T>,
    { ...init, headers: { ...NO_STORE, ...init?.headers } }
  );
}

export function jsonError(error: ApiError): NextResponse<ApiFailure> {
  return NextResponse.json(
    {
      ok: false,
      error: {
        code: error.code,
        message: error.message,
        ...(error.details ? { details: error.details } : {}),
      },
    } satisfies ApiFailure,
    { status: error.status, headers: { ...NO_STORE, ...error.headers } }
  );
}

export function rateLimitError(result: RateLimitResult): ApiError {
  return new ApiError('rate_limited', SAFE_MESSAGE.rate_limited, {
    headers: {
      'Retry-After': String(result.retryAfter),
      'X-RateLimit-Remaining': '0',
      'X-RateLimit-Reset': result.resetAt.toISOString(),
    },
  });
}

/* -------------------------------------------------------------------------- */
/* CSRF: origin verification for state-changing requests                       */
/* -------------------------------------------------------------------------- */

function allowedOrigins(): Set<string> {
  const origins = new Set<string>();

  const push = (value: string | undefined) => {
    if (!value) return;
    try {
      origins.add(new URL(value).origin);
    } catch {
      /* ignore malformed configuration */
    }
  };

  push(getSiteUrl());
  push(process.env.NEXT_PUBLIC_SITE_URL);
  if (process.env.VERCEL_URL) push(`https://${process.env.VERCEL_URL}`);
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    push(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
  }

  return origins;
}

/**
 * Rejects cross-site state-changing requests.
 *
 * Session cookies are already SameSite=Lax, which blocks the classic
 * cross-site form POST. This is the second layer: the request's `Origin` must
 * match the host it claims to be talking to. Requests with no Origin at all
 * (non-browser clients) are rejected for mutations.
 */
export function assertSameOrigin(request: Request): void {
  const origin = request.headers.get('origin');

  if (!origin) {
    // Some browsers omit Origin on same-origin GETs, but never on POST/PATCH/
    // DELETE from a page. Treat its absence on a mutation as hostile.
    throw new ApiError('forbidden', 'This request could not be verified.');
  }

  let requestOrigin: string;
  try {
    requestOrigin = new URL(origin).origin;
  } catch {
    throw new ApiError('forbidden', 'This request could not be verified.');
  }

  if (allowedOrigins().has(requestOrigin)) return;

  /*
   * Fall back to the Host the request actually arrived on, so preview
   * deployments and custom domains work without enumerating every hostname.
   *
   * SECURITY: only `host` is consulted, never `x-forwarded-host`. The latter
   * is an ordinary request header — anything that forwards a client-supplied
   * value would let a caller assert its own origin and switch this check off.
   * `host` cannot be set by a browser (it is a forbidden header name), which
   * is exactly the property a CSRF control needs.
   */
  const host = request.headers.get('host');
  if (!host) throw new ApiError('forbidden', 'This request could not be verified.');

  const forwardedHost = request.headers.get('x-forwarded-host');
  if (forwardedHost && forwardedHost.split(',')[0]?.trim() !== host) {
    // A proxy rewrote the host. Trust `host`, and refuse the mismatch rather
    // than silently picking whichever value is more convenient.
    throw new ApiError('forbidden', 'This request could not be verified.');
  }

  for (const proto of ['https', 'http'] as const) {
    if (requestOrigin === `${proto}://${host}`) return;
  }

  throw new ApiError('forbidden', 'This request could not be verified.');
}

/* -------------------------------------------------------------------------- */
/* Body parsing                                                                */
/* -------------------------------------------------------------------------- */

const MAX_BODY_BYTES = 64 * 1024;

/** Reads and JSON-parses a request body with a hard size ceiling. */
export async function readJsonBody(request: Request): Promise<unknown> {
  const declared = request.headers.get('content-length');
  if (declared && Number(declared) > MAX_BODY_BYTES) {
    throw new ApiError('bad_request', 'That request was too large.');
  }

  const contentType = request.headers.get('content-type') ?? '';
  if (!contentType.toLowerCase().includes('application/json')) {
    throw new ApiError('bad_request', 'Expected a JSON request body.');
  }

  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) {
    throw new ApiError('bad_request', 'That request was too large.');
  }

  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new ApiError('bad_request', 'That request body could not be read.');
  }
}

/* -------------------------------------------------------------------------- */
/* Route wrapper                                                               */
/* -------------------------------------------------------------------------- */

/**
 * Wraps a route handler so that no unexpected error can ever reach the client
 * as a stack trace. Unknown failures are logged server-side (with secrets
 * redacted) and answered with a generic 500.
 */
export function withApiErrorHandling<Args extends unknown[]>(
  handler: (...args: Args) => Promise<Response>
) {
  return async (...args: Args): Promise<Response> => {
    try {
      return await handler(...args);
    } catch (error) {
      if (error instanceof ApiError) {
        return jsonError(error);
      }

      const message =
        error instanceof Error ? error.message : 'unknown failure';
      console.error('[api] unhandled error:', redactSecrets(message));

      return jsonError(new ApiError('server_error'));
    }
  };
}
