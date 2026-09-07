import 'server-only';
import { ApiError } from '@/lib/api';
import { readCronSecret } from '@/lib/env';
import { timingSafeEqual } from '@/lib/hash';

/**
 * Authorisation for scheduled endpoints.
 *
 * A shared secret compared in constant time. Two properties matter and are easy
 * to get wrong:
 *
 *   * A missing CRON_SECRET refuses the request. It is a deployment mistake,
 *     never an implicit permission grant — the alternative is an open endpoint
 *     that anybody can drive.
 *   * The 401 is identical whether the secret was absent, malformed or simply
 *     wrong, so probing tells an attacker nothing.
 *
 * Vercel Cron sends `Authorization: Bearer <CRON_SECRET>` automatically when
 * CRON_SECRET is present in the project environment. `x-cron-secret` is
 * accepted as well, for schedulers that cannot set an Authorization header.
 */
export function assertCronAuthorised(request: Request): void {
  const secret = readCronSecret();

  if (!secret) {
    throw new ApiError(
      'unavailable',
      'Scheduled jobs are not configured on this deployment.'
    );
  }

  const header = request.headers.get('authorization') ?? '';
  const bearer = header.startsWith('Bearer ') ? header.slice(7) : '';
  const alternative = request.headers.get('x-cron-secret') ?? '';

  const authorised =
    (bearer.length > 0 && timingSafeEqual(bearer, secret)) ||
    (alternative.length > 0 && timingSafeEqual(alternative, secret));

  if (!authorised) {
    throw new ApiError('unauthorized', 'Not authorised.');
  }
}
