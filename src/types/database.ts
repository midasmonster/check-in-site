/**
 * Hand-maintained mirror of the SQL in `supabase/migrations`.
 *
 * Regenerate with the Supabase CLI if you prefer:
 *   supabase gen types typescript --linked > src/types/database.ts
 * The shape below is kept deliberately close to that output so swapping is a
 * drop-in change.
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type ApplicationStatus =
  | 'pending'
  | 'under_review'
  | 'approved'
  | 'rejected';

export type AdminRole = 'admin' | 'super_admin';
export type SyncStatus = 'running' | 'success' | 'partial' | 'failed';
export type SyncTrigger = 'cron' | 'manual' | 'startup';

export type EmailKind =
  | 'application_received'
  | 'application_approved'
  | 'application_rejected'
  | 'admin_new_application';

export type EmailStatus = 'pending' | 'sent' | 'failed' | 'skipped';

export type AdminProfileRow = {
  id: string;
  email: string;
  full_name: string | null;
  role: AdminRole;
  is_active: boolean;
  last_login_at: string | null;
  created_at: string;
  updated_at: string;
};

export type ApplicationRow = {
  id: string;
  reference: string;
  full_name: string;
  email: string;
  instagram_username: string;
  location: string;
  spotting_experience: string;
  favourite_airport: string;
  favourite_aircraft: string;
  equipment: string;
  photography_experience: string;
  about_you: string;
  why_join: string;
  contribution: string;
  agreed_to_rules: boolean;
  rules_version: number;
  status: ApplicationStatus;
  rejection_reason: string | null;
  rejection_reason_visible: boolean;
  reviewed_by: string | null;
  reviewed_at: string | null;
  submit_ip_hash: string | null;
  submit_ua_hash: string | null;
  created_at: string;
  updated_at: string;
};

export type ApplicationNoteRow = {
  id: string;
  application_id: string;
  author_id: string | null;
  author_email: string | null;
  body: string;
  created_at: string;
};

export type ApplicationStatusHistoryRow = {
  id: string;
  application_id: string;
  previous_status: ApplicationStatus | null;
  new_status: ApplicationStatus;
  changed_by: string | null;
  changed_by_email: string | null;
  reason: string | null;
  created_at: string;
};

export type InstagramPostRow = {
  id: string;
  instagram_id: string;
  media_type: 'IMAGE' | 'VIDEO' | 'CAROUSEL_ALBUM';
  media_url: string | null;
  thumbnail_url: string | null;
  cached_media_path: string | null;
  cached_at: string | null;
  permalink: string;
  caption: string | null;
  posted_at: string;
  is_hidden: boolean;
  last_seen_at: string;
  created_at: string;
  updated_at: string;
};

export type InstagramSyncLogRow = {
  id: string;
  status: SyncStatus;
  trigger: SyncTrigger;
  triggered_by: string | null;
  started_at: string;
  finished_at: string | null;
  duration_ms: number | null;
  posts_fetched: number;
  posts_created: number;
  posts_updated: number;
  error_message: string | null;
  error_code: string | null;
};

export type SystemSettingRow = {
  key: string;
  value: Json;
  description: string | null;
  is_public: boolean;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
};

export type AuditLogRow = {
  id: string;
  actor_id: string | null;
  actor_email: string | null;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  metadata: Json;
  ip_hash: string | null;
  created_at: string;
};

export type EmailDeliveryRow = {
  id: string;
  kind: EmailKind;
  recipient: string;
  subject: string;
  application_id: string | null;
  status: EmailStatus;
  attempts: number;
  max_attempts: number;
  scheduled_for: string;
  last_attempt_at: string | null;
  sent_at: string | null;
  last_error: string | null;
  provider: string | null;
  provider_message_id: string | null;
  dedupe_key: string;
  created_at: string;
  updated_at: string;
};

type Table<Row, Insert = Partial<Row>, Update = Partial<Row>> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

export type Database = {
  public: {
    Tables: {
      admin_profiles: Table<AdminProfileRow>;
      applications: Table<ApplicationRow>;
      application_notes: Table<ApplicationNoteRow>;
      application_status_history: Table<ApplicationStatusHistoryRow>;
      instagram_posts: Table<InstagramPostRow>;
      instagram_sync_logs: Table<InstagramSyncLogRow>;
      system_settings: Table<SystemSettingRow>;
      audit_logs: Table<AuditLogRow>;
      email_deliveries: Table<EmailDeliveryRow>;
    };
    Views: Record<never, never>;
    Functions: {
      is_admin: { Args: Record<string, never>; Returns: boolean };
      is_super_admin: { Args: Record<string, never>; Returns: boolean };
      consume_rate_limit: {
        Args: { p_bucket: string; p_limit: number; p_window_seconds: number };
        Returns: { allowed: boolean; remaining: number; reset_at: string }[];
      };
      record_audit: {
        Args: {
          p_actor_id: string | null;
          p_actor_email: string | null;
          p_action: string;
          p_entity_type?: string | null;
          p_entity_id?: string | null;
          p_metadata?: Json;
          p_ip_hash?: string | null;
        };
        Returns: string;
      };
      submit_application: {
        Args: {
          p_full_name: string;
          p_email: string;
          p_instagram_username: string;
          p_location: string;
          p_spotting_experience: string;
          p_favourite_airport: string;
          p_favourite_aircraft: string;
          p_equipment: string;
          p_photography_experience: string;
          p_about_you: string;
          p_why_join: string;
          p_contribution: string;
          p_rules_version: number;
          p_ip_hash?: string | null;
          p_ua_hash?: string | null;
        };
        Returns: {
          id: string;
          reference: string;
          status: ApplicationStatus;
          created_at: string;
        }[];
      };
      lookup_application_status: {
        Args: { p_reference: string; p_email: string };
        Returns: {
          reference: string;
          status: ApplicationStatus;
          submitted_at: string;
          updated_at: string;
          rejection_reason: string | null;
        }[];
      };
      admin_set_application_status: {
        Args: {
          p_application_id: string;
          p_actor_id: string;
          p_status: ApplicationStatus;
          p_reason?: string | null;
          p_reason_visible?: boolean;
          p_ip_hash?: string | null;
        };
        Returns: {
          id: string;
          reference: string;
          status: ApplicationStatus;
          updated_at: string;
        }[];
      };
      admin_add_application_note: {
        Args: {
          p_application_id: string;
          p_actor_id: string;
          p_body: string;
          p_ip_hash?: string | null;
        };
        Returns: {
          id: string;
          body: string;
          author_email: string | null;
          created_at: string;
        }[];
      };
      admin_delete_application: {
        Args: {
          p_application_id: string;
          p_actor_id: string;
          p_ip_hash?: string | null;
        };
        Returns: boolean;
      };
      admin_dashboard_stats: {
        Args: Record<string, never>;
        Returns: Json;
      };
      admin_email_stats: {
        Args: Record<string, never>;
        Returns: Json;
      };
      active_admin_emails: {
        Args: Record<string, never>;
        Returns: string[];
      };
      queue_email: {
        Args: {
          p_kind: EmailKind;
          p_recipient: string;
          p_subject: string;
          p_dedupe_key: string;
          p_application_id?: string | null;
          p_delay_seconds?: number;
        };
        Returns: {
          id: string;
          kind: EmailKind;
          recipient: string;
          subject: string;
          dedupe_key: string;
          created: boolean;
        }[];
      };
      claim_pending_emails: {
        Args: { p_limit?: number };
        Returns: {
          id: string;
          kind: EmailKind;
          recipient: string;
          subject: string;
          application_id: string | null;
          attempts: number;
          max_attempts: number;
        }[];
      };
      mark_email_attempt: {
        Args: { p_id: string };
        Returns: number;
      };
      mark_email_sent: {
        Args: {
          p_id: string;
          p_provider?: string | null;
          p_provider_message_id?: string | null;
        };
        Returns: boolean;
      };
      mark_email_failed: {
        Args: {
          p_id: string;
          p_error: string;
          p_retry_seconds?: number | null;
        };
        Returns: boolean;
      };
      mark_email_skipped: {
        Args: { p_id: string; p_reason: string };
        Returns: boolean;
      };
      purge_expired_rate_limits: {
        Args: Record<string, never>;
        Returns: number;
      };
      purge_old_audit_logs: {
        Args: { p_keep_days?: number };
        Returns: number;
      };
      purge_old_email_deliveries: {
        Args: { p_keep_days?: number };
        Returns: number;
      };
      purge_old_sync_logs: {
        Args: { p_keep_days?: number };
        Returns: number;
      };
      upsert_instagram_post: {
        Args: {
          p_instagram_id: string;
          p_media_type: string;
          p_media_url: string | null;
          p_thumbnail_url: string | null;
          p_permalink: string;
          p_caption: string | null;
          p_posted_at: string;
        };
        Returns: 'created' | 'updated';
      };
      record_admin_login: {
        Args: { p_admin_id: string; p_ip_hash?: string | null };
        Returns: undefined;
      };
      admin_set_admin_role: {
        Args: {
          p_actor_id: string;
          p_target_id: string;
          p_role: AdminRole;
          p_is_active?: boolean;
          p_ip_hash?: string | null;
        };
        Returns: AdminProfileRow;
      };
      admin_update_setting: {
        Args: {
          p_actor_id: string;
          p_key: string;
          p_value: Json;
          p_ip_hash?: string | null;
        };
        Returns: SystemSettingRow;
      };
      promote_to_admin: {
        Args: { p_email: string; p_role?: AdminRole; p_full_name?: string | null };
        Returns: AdminProfileRow;
      };
      revoke_admin: { Args: { p_email: string }; Returns: boolean };
    };
    Enums: {
      application_status: ApplicationStatus;
      admin_role: AdminRole;
      sync_status: SyncStatus;
      sync_trigger: SyncTrigger;
    };
    CompositeTypes: Record<never, never>;
  };
}

/* -------------------------------------------------------------------------- */
/* Display helpers shared by the public site and the admin dashboard           */
/* -------------------------------------------------------------------------- */

export const APPLICATION_STATUSES: ApplicationStatus[] = [
  'pending',
  'under_review',
  'approved',
  'rejected',
];

export const APPLICATION_STATUS_LABELS: Record<ApplicationStatus, string> = {
  pending: 'Pending Review',
  under_review: 'Under Review',
  approved: 'Approved',
  rejected: 'Rejected',
};

export const APPLICATION_STATUS_DESCRIPTIONS: Record<ApplicationStatus, string> =
  {
    pending: 'Received and queued. A reviewer has not opened it yet.',
    under_review: 'A reviewer is actively assessing this application.',
    approved: 'Accepted into the V1 Spotting community.',
    rejected: 'Not accepted on this occasion.',
  };
