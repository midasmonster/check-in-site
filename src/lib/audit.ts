import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { isSupabaseConfigured } from '@/lib/env';
import { redactSecrets } from '@/lib/sanitize';
import type { Json } from '@/types/database';

/**
 * Administrative audit trail.
 *
 * Rules:
 *   * Never pass a password, token, session or key in `metadata`.
 *   * Audit writes must never break the operation being audited - a failure to
 *     log is reported to the server console and swallowed.
 *   * Some actions (status changes, deletions, notes, settings) are audited
 *     inside their SQL function so the audit row and the change share one
 *     transaction. This helper is for the rest.
 */

export const AUDIT_ACTIONS = {
  loginSucceeded: 'admin.login',
  loginFailed: 'admin.login_failed',
  logout: 'admin.logout',
  applicationViewed: 'application.viewed',
  applicationsExported: 'application.exported',
  instagramSyncStarted: 'instagram.sync_started',
  instagramSyncFinished: 'instagram.sync_finished',
  instagramPostVisibility: 'instagram.post_visibility_changed',
} as const;

export type AuditAction = (typeof AUDIT_ACTIONS)[keyof typeof AUDIT_ACTIONS];

type RecordAuditInput = {
  action: AuditAction | string;
  actorId?: string | null;
  actorEmail?: string | null;
  entityType?: string | null;
  entityId?: string | null;
  metadata?: Record<string, Json>;
  ipHash?: string | null;
};

export async function recordAudit(input: RecordAuditInput): Promise<void> {
  if (!isSupabaseConfigured()) return;

  try {
    const supabase = createAdminClient();
    const { error } = await supabase.rpc('record_audit', {
      p_actor_id: input.actorId ?? null,
      p_actor_email: input.actorEmail ?? null,
      p_action: input.action,
      p_entity_type: input.entityType ?? null,
      p_entity_id: input.entityId ?? null,
      p_metadata: (input.metadata ?? {}) as Json,
      p_ip_hash: input.ipHash ?? null,
    });

    if (error) {
      console.error('[audit] write failed:', redactSecrets(error.message));
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'unknown';
    console.error('[audit] write threw:', redactSecrets(message));
  }
}

/** Human-readable labels for the admin audit view. */
export const AUDIT_ACTION_LABELS: Record<string, string> = {
  'admin.login': 'Signed in',
  'admin.login_failed': 'Failed sign-in attempt',
  'admin.logout': 'Signed out',
  'admin.promoted': 'Administrator promoted',
  'admin.revoked': 'Administrator revoked',
  'admin.role_changed': 'Administrator role changed',
  'application.viewed': 'Application viewed',
  'application.approved': 'Application approved',
  'application.rejected': 'Application rejected',
  'application.under_review': 'Marked under review',
  'application.status_changed': 'Status changed',
  'application.note_created': 'Internal note added',
  'application.deleted': 'Application deleted',
  'application.exported': 'Applications exported',
  'instagram.sync_started': 'Instagram sync started',
  'instagram.sync_finished': 'Instagram sync finished',
  'instagram.post_visibility_changed': 'Instagram post visibility changed',
  'settings.changed': 'Settings changed',
};

export function auditActionLabel(action: string): string {
  return AUDIT_ACTION_LABELS[action] ?? action;
}
