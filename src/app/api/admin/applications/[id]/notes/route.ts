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
import { requireAdminApi } from '@/lib/auth';
import { adminNoteSchema, fieldErrors } from '@/lib/validation';
import { RATE_LIMITS, consumeRateLimit } from '@/lib/rate-limit';
import { fingerprintRequest } from '@/lib/hash';
import { createAdminClient } from '@/lib/supabase/admin';
import { redactSecrets } from '@/lib/sanitize';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ id: string }> };

/**
 * POST — add an internal reviewer note.
 *
 * Notes are staff-only. There is no endpoint, view or RLS policy anywhere in
 * the system that exposes `application_notes` to an applicant or to an
 * anonymous visitor.
 */
export const POST = withApiErrorHandling(
  async (request: Request, context: Context) => {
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

    const body = await readJsonBody(request);
    const parsed = adminNoteSchema.safeParse(body);

    if (!parsed.success) {
      throw new ApiError('validation_failed', 'That note could not be saved.', {
        details: fieldErrors(parsed.error),
      });
    }

    const { ipHash } = await fingerprintRequest(request.headers);
    const supabase = createAdminClient();

    const { data, error } = await supabase.rpc('admin_add_application_note', {
      p_application_id: parsedId.data,
      p_actor_id: session.userId,
      p_body: parsed.data.body,
      p_ip_hash: ipHash,
    });

    if (error) {
      if (error.message.includes('application_not_found')) {
        throw new ApiError('not_found', 'That application no longer exists.');
      }
      if (error.message.includes('actor_not_authorised')) {
        throw new ApiError('forbidden');
      }

      console.error('[admin] note failed:', redactSecrets(error.message));
      throw new ApiError('server_error');
    }

    const note = data?.[0];
    if (!note) throw new ApiError('server_error');

    revalidatePath(`/admin/applications/${parsedId.data}`);

    return jsonOk({
      id: note.id,
      body: note.body,
      authorEmail: note.author_email,
      createdAt: note.created_at,
    });
  }
);
