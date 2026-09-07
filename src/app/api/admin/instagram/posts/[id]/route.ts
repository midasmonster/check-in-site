import { revalidatePath, revalidateTag } from 'next/cache';
import { z } from 'zod';
import {
  ApiError,
  assertSameOrigin,
  jsonOk,
  rateLimitError,
  readJsonBody,
  withApiErrorHandling,
} from '@/lib/api';
import { requireAdminApi } from '@/lib/auth';
import { RATE_LIMITS, consumeRateLimit } from '@/lib/rate-limit';
import { fingerprintRequest } from '@/lib/hash';
import { createAdminClient } from '@/lib/supabase/admin';
import { INSTAGRAM_CACHE_TAG } from '@/lib/instagram/posts';
import { recordAudit, AUDIT_ACTIONS } from '@/lib/audit';
import { redactSecrets } from '@/lib/sanitize';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const bodySchema = z.object({ hidden: z.boolean() });

/**
 * PATCH — hide or show a synced post on the public grid.
 *
 * Visibility only. There is deliberately no endpoint for editing a caption or
 * a permalink: the mirror must stay a faithful copy of what is on Instagram.
 */
export const PATCH = withApiErrorHandling(
  async (request: Request, context: { params: Promise<{ id: string }> }) => {
    assertSameOrigin(request);

    const session = await requireAdminApi();

    const { id } = await context.params;
    const parsedId = z.uuid().safeParse(id);
    if (!parsedId.success) throw new ApiError('not_found');

    const limit = await consumeRateLimit(
      RATE_LIMITS.adminMutation,
      session.userId
    );
    if (!limit.allowed) throw rateLimitError(limit);

    const parsed = bodySchema.safeParse(await readJsonBody(request));
    if (!parsed.success) throw new ApiError('bad_request');

    const supabase = createAdminClient();

    const { data, error } = await supabase
      .from('instagram_posts')
      .update({ is_hidden: parsed.data.hidden })
      .eq('id', parsedId.data)
      .select('id, instagram_id, is_hidden')
      .maybeSingle();

    if (error) {
      console.error('[admin] post visibility failed:', redactSecrets(error.message));
      throw new ApiError('server_error');
    }

    if (!data) throw new ApiError('not_found');

    const { ipHash } = await fingerprintRequest(request.headers);
    await recordAudit({
      action: AUDIT_ACTIONS.instagramPostVisibility,
      actorId: session.userId,
      actorEmail: session.email,
      entityType: 'instagram_post',
      entityId: data.id,
      metadata: { instagram_id: data.instagram_id, hidden: data.is_hidden },
      ipHash,
    });

    revalidateTag(INSTAGRAM_CACHE_TAG, 'max');
    revalidatePath('/admin/instagram');

    return jsonOk({ id: data.id, hidden: data.is_hidden });
  }
);
