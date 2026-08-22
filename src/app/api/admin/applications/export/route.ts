import {
  ApiError,
  assertSameOrigin,
  rateLimitError,
  withApiErrorHandling,
} from '@/lib/api';
import { requireAdminApi } from '@/lib/auth';
import { adminApplicationsQuerySchema } from '@/lib/validation';
import { RATE_LIMITS, consumeRateLimit } from '@/lib/rate-limit';
import { fingerprintRequest } from '@/lib/hash';
import { getApplicationsForExport } from '@/lib/applications';
import { toCsvRow } from '@/lib/sanitize';
import { recordAudit, AUDIT_ACTIONS } from '@/lib/audit';
import { APPLICATION_STATUS_LABELS } from '@/types/database';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const COLUMNS = [
  'Reference',
  'Status',
  'Full name',
  'Email',
  'Instagram',
  'Location',
  'Spotting experience',
  'Favourite airport',
  'Favourite aircraft',
  'Equipment',
  'Photography experience',
  'About',
  'Why join',
  'Contribution',
  'Rules version',
  'Rejection reason',
  'Reason visible to applicant',
  'Submitted (UTC)',
  'Last updated (UTC)',
  'Reviewed (UTC)',
];

/**
 * GET /api/admin/applications/export — CSV of the current filtered view.
 *
 * Two things worth noting:
 *   * Every cell goes through `csvCell`, which quotes it and neutralises
 *     spreadsheet formula injection (a value starting with = + - @ is prefixed
 *     so Excel treats it as text rather than executing it).
 *   * The export honours the same filters as the table, and the fact that an
 *     export happened - and how many rows it covered - is written to the audit
 *     log.
 */
export const GET = withApiErrorHandling(async (request: Request) => {
  assertSameOrigin(request);

  const session = await requireAdminApi();

  const limit = await consumeRateLimit(RATE_LIMITS.adminExport, session.userId);
  if (!limit.allowed) throw rateLimitError(limit);

  const url = new URL(request.url);
  const query = adminApplicationsQuerySchema.safeParse(
    Object.fromEntries(url.searchParams)
  );

  if (!query.success) throw new ApiError('bad_request');

  const rows = await getApplicationsForExport(query.data);

  const { ipHash } = await fingerprintRequest(request.headers);
  await recordAudit({
    action: AUDIT_ACTIONS.applicationsExported,
    actorId: session.userId,
    actorEmail: session.email,
    entityType: 'application',
    metadata: {
      row_count: rows.length,
      status_filter: query.data.status ?? null,
      search_used: Boolean(query.data.q),
      from: query.data.from ?? null,
      to: query.data.to ?? null,
    },
    ipHash,
  });

  const body = [
    toCsvRow(COLUMNS),
    ...rows.map((row) =>
      toCsvRow([
        row.reference,
        APPLICATION_STATUS_LABELS[row.status],
        row.full_name,
        row.email,
        `@${row.instagram_username}`,
        row.location,
        row.spotting_experience,
        row.favourite_airport,
        row.favourite_aircraft,
        row.equipment,
        row.photography_experience,
        row.about_you,
        row.why_join,
        row.contribution,
        row.rules_version,
        row.rejection_reason ?? '',
        row.rejection_reason_visible ? 'Yes' : 'No',
        row.created_at,
        row.updated_at,
        row.reviewed_at ?? '',
      ])
    ),
  ].join('\r\n');

  const stamp = new Date().toISOString().slice(0, 10);

  // BOM so Excel opens UTF-8 correctly on Windows.
  return new Response(`﻿${body}`, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="v1-spotting-applications-${stamp}.csv"`,
      'Cache-Control': 'no-store, max-age=0, must-revalidate',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  });
});
