import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import {
  ApiError,
  assertSameOrigin,
  jsonOk,
  rateLimitError,
  readJsonBody,
  withApiErrorHandling,
} from '@/lib/api';
import { requireSuperAdminApi } from '@/lib/auth';
import { RATE_LIMITS, consumeRateLimit } from '@/lib/rate-limit';
import { fingerprintRequest } from '@/lib/hash';
import { createAdminClient } from '@/lib/supabase/admin';
import { redactSecrets } from '@/lib/sanitize';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const bodySchema = z.object({
  role: z.enum(['admin', 'super_admin']),
  isActive: z.boolean(),
});

/**
 * PATCH /api/admin/admins/[id] — change an administrator's role or suspend them.
 *
 * Super administrators only, checked twice: `requireSuperAdminApi()` here, and
 * again inside `admin_set_admin_role()`, which re-reads the actor's row and
 * refuses anyone who is not an active super admin. The SQL function also
 * refuses to let a super admin demote or deactivate themselves, so the last
 * super admin cannot lock everyone out.
 */
export const PATCH = withApiErrorHandling(
  async (request: Request, context: { params: Promise<{ id: string }> }) => {
    assertSameOrigin(request);

    const session = await requireSuperAdminApi();

    const { id } = await context.params;
    const targetId = z.uuid().safeParse(id);
    if (!targetId.success) throw new ApiError('not_found');

    const limit = await consumeRateLimit(
      RATE_LIMITS.adminMutation,
      session.userId
    );
    if (!limit.allowed) throw rateLimitError(limit);

    const parsed = bodySchema.safeParse(await readJsonBody(request));
    if (!parsed.success) throw new ApiError('bad_request');

    const { ipHash } = await fingerprintRequest(request.headers);
    const supabase = createAdminClient();

    const { data, error } = await supabase.rpc('admin_set_admin_role', {
      p_actor_id: session.userId,
      p_target_id: targetId.data,
      p_role: parsed.data.role,
      p_is_active: parsed.data.isActive,
      p_ip_hash: ipHash,
    });

    if (error) {
      if (error.message.includes('cannot_demote_self')) {
        throw new ApiError(
          'forbidden',
          'You cannot remove your own super administrator access. Ask another super admin to do it.'
        );
      }
      if (error.message.includes('actor_not_authorised')) {
        throw new ApiError('forbidden');
      }
      if (error.message.includes('admin_not_found')) {
        throw new ApiError('not_found', 'That administrator no longer exists.');
      }

      console.error('[admin] role change failed:', redactSecrets(error.message));
      throw new ApiError('server_error');
    }

    revalidatePath('/admin/settings');

    return jsonOk({
      id: data?.id ?? targetId.data,
      role: data?.role ?? parsed.data.role,
      isActive: data?.is_active ?? parsed.data.isActive,
    });
  }
);
