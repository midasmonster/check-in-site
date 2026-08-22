import { revalidatePath } from 'next/cache';
import {
  ApiError,
  assertSameOrigin,
  jsonOk,
  rateLimitError,
  readJsonBody,
  withApiErrorHandling,
} from '@/lib/api';
import { requireAdminApi } from '@/lib/auth';
import { adminStatusUpdateSchema, fieldErrors } from '@/lib/validation';
import { RATE_LIMITS, consumeRateLimit } from '@/lib/rate-limit';
import { fingerprintRequest } from '@/lib/hash';
import { createAdminClient } from '@/lib/supabase/admin';
import { redactSecrets } from '@/lib/sanitize';
import { z } from 'zod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ id: string }> };

const idSchema = z.uuid();

/**
 * Every handler in this file authorises independently.
 *
 * Being routed under /admin is not what protects these endpoints - a direct
 * curl to this URL hits `requireAdminApi()` first, and the underlying SQL
 * functions are granted to service_role only and re-verify the actor is an
 * active administrator before they do anything.
 */
async function readId(context: Context): Promise<string> {
  const { id } = await context.params;
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) throw new ApiError('not_found');
  return parsed.data;
}

/** PATCH — change status (approve / reject / under review / reset). */
export const PATCH = withApiErrorHandling(
  async (request: Request, context: Context) => {
    assertSameOrigin(request);

    const session = await requireAdminApi();
    const id = await readId(context);

    const limit = await consumeRateLimit(
      RATE_LIMITS.adminMutation,
      session.userId
    );
    if (!limit.allowed) throw rateLimitError(limit);

    const body = await readJsonBody(request);
    const parsed = adminStatusUpdateSchema.safeParse(body);

    if (!parsed.success) {
      throw new ApiError('validation_failed', 'That change could not be saved.', {
        details: fieldErrors(parsed.error),
      });
    }

    const { ipHash } = await fingerprintRequest(request.headers);
    const supabase = createAdminClient();

    const { data, error } = await supabase.rpc('admin_set_application_status', {
      p_application_id: id,
      p_actor_id: session.userId,
      p_status: parsed.data.status,
      p_reason: parsed.data.reason ?? null,
      p_reason_visible: parsed.data.reasonVisibleToApplicant,
      p_ip_hash: ipHash,
    });

    if (error) {
      if (error.message.includes('application_not_found')) {
        throw new ApiError('not_found', 'That application no longer exists.');
      }
      if (error.message.includes('actor_not_authorised')) {
        throw new ApiError('forbidden');
      }

      console.error('[admin] status update failed:', redactSecrets(error.message));
      throw new ApiError('server_error');
    }

    const updated = data?.[0];
    if (!updated) throw new ApiError('not_found');

    revalidatePath('/admin');
    revalidatePath('/admin/applications');
    revalidatePath(`/admin/applications/${id}`);

    return jsonOk({
      id: updated.id,
      reference: updated.reference,
      status: updated.status,
      updatedAt: updated.updated_at,
    });
  }
);

/** DELETE — permanently remove an application (audited before the delete). */
export const DELETE = withApiErrorHandling(
  async (request: Request, context: Context) => {
    assertSameOrigin(request);

    const session = await requireAdminApi();
    const id = await readId(context);

    const limit = await consumeRateLimit(
      RATE_LIMITS.adminMutation,
      session.userId
    );
    if (!limit.allowed) throw rateLimitError(limit);

    const { ipHash } = await fingerprintRequest(request.headers);
    const supabase = createAdminClient();

    const { error } = await supabase.rpc('admin_delete_application', {
      p_application_id: id,
      p_actor_id: session.userId,
      p_ip_hash: ipHash,
    });

    if (error) {
      if (error.message.includes('application_not_found')) {
        throw new ApiError('not_found', 'That application no longer exists.');
      }
      if (error.message.includes('actor_not_authorised')) {
        throw new ApiError('forbidden');
      }

      console.error('[admin] delete failed:', redactSecrets(error.message));
      throw new ApiError('server_error');
    }

    revalidatePath('/admin');
    revalidatePath('/admin/applications');

    return jsonOk({ deleted: true });
  }
);
