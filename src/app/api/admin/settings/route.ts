import { revalidatePath, revalidateTag } from 'next/cache';
import {
  ApiError,
  assertSameOrigin,
  jsonOk,
  rateLimitError,
  readJsonBody,
  withApiErrorHandling,
} from '@/lib/api';
import { requireAdminApi } from '@/lib/auth';
import { adminSettingsUpdateSchema, fieldErrors } from '@/lib/validation';
import { RATE_LIMITS, consumeRateLimit } from '@/lib/rate-limit';
import { fingerprintRequest } from '@/lib/hash';
import { createAdminClient } from '@/lib/supabase/admin';
import { isKnownSettingKey, SETTINGS_CACHE_TAG } from '@/lib/settings';
import { cleanLine } from '@/lib/sanitize';
import { redactSecrets } from '@/lib/sanitize';
import type { Json } from '@/types/database';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Coerces an incoming setting value to the exact shape that key accepts.
 *
 * This is an allow-list, not a pass-through: an unknown key is rejected, and a
 * known key can only ever receive the type it is documented to hold. That
 * stops a malformed or hostile payload from putting arbitrary JSON into a
 * value the public site then reads.
 */
function coerceSettingValue(key: string, value: unknown): Json {
  switch (key) {
    case 'applications_open':
    case 'instagram_sync_enabled':
    case 'instagram_cache_media':
    case 'rejection_reason_visible_default':
    case 'email_notifications_enabled':
    case 'email_notify_applicant_on_decision':
    case 'email_notify_admins_on_new_application':
      return value === true;

    case 'instagram_display_limit': {
      const numeric = Number(value);
      if (!Number.isFinite(numeric)) {
        throw new ApiError('validation_failed', 'That value must be a number.');
      }
      return Math.min(Math.max(Math.trunc(numeric), 3), 24);
    }

    case 'community_rules_version': {
      const numeric = Number(value);
      if (!Number.isFinite(numeric) || numeric < 1) {
        throw new ApiError(
          'validation_failed',
          'The rules version must be 1 or higher.'
        );
      }
      return Math.min(Math.trunc(numeric), 9999);
    }

    case 'applications_closed_message': {
      const text = cleanLine(typeof value === 'string' ? value : '', 300);
      if (text.length < 10) {
        throw new ApiError(
          'validation_failed',
          'The closed message needs at least 10 characters.'
        );
      }
      return text;
    }

    case 'site_announcement': {
      const text = cleanLine(typeof value === 'string' ? value : '', 200);
      return text.length === 0 ? null : text;
    }

    default:
      throw new ApiError('bad_request', 'That setting is not recognised.');
  }
}

/** PATCH /api/admin/settings — update one or more operational settings. */
export const PATCH = withApiErrorHandling(async (request: Request) => {
  assertSameOrigin(request);

  const session = await requireAdminApi();

  const limit = await consumeRateLimit(RATE_LIMITS.adminMutation, session.userId);
  if (!limit.allowed) throw rateLimitError(limit);

  const body = await readJsonBody(request);
  const parsed = adminSettingsUpdateSchema.safeParse(body);

  if (!parsed.success) {
    throw new ApiError('validation_failed', 'Those settings could not be saved.', {
      details: fieldErrors(parsed.error),
    });
  }

  const { ipHash } = await fingerprintRequest(request.headers);
  const supabase = createAdminClient();
  const applied: string[] = [];

  for (const setting of parsed.data.settings) {
    if (!isKnownSettingKey(setting.key)) {
      throw new ApiError('bad_request', 'That setting is not recognised.');
    }

    const value = coerceSettingValue(setting.key, setting.value);

    const { error } = await supabase.rpc('admin_update_setting', {
      p_actor_id: session.userId,
      p_key: setting.key,
      p_value: value,
      p_ip_hash: ipHash,
    });

    if (error) {
      if (error.message.includes('unknown_setting')) {
        throw new ApiError('bad_request', 'That setting is not recognised.');
      }
      if (error.message.includes('actor_not_authorised')) {
        throw new ApiError('forbidden');
      }

      console.error('[admin] setting update failed:', redactSecrets(error.message));
      throw new ApiError('server_error');
    }

    applied.push(setting.key);
  }

  revalidateTag(SETTINGS_CACHE_TAG, 'max');
  revalidatePath('/admin/settings');
  revalidatePath('/', 'layout');

  return jsonOk({ updated: applied });
});
