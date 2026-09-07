import 'server-only';
import { cache } from 'react';
import { createAdminClient } from '@/lib/supabase/admin';
import { unstable_cache } from 'next/cache';
import { createPublicClient } from '@/lib/supabase/public';
import { isSupabaseConfigured } from '@/lib/env';
import {
  SETTINGS_DEFAULTS,
  type SettingsSnapshot,
} from '@/lib/settings-schema';
import type { Json, SystemSettingRow } from '@/types/database';

/**
 * Operational settings.
 *
 * This table holds behaviour switches only - never credentials. Reads are
 * defensive: if the database is unreachable or the key is missing, the
 * documented default below is used so the site keeps working.
 */

export type { SettingsSnapshot, SettingKey } from '@/lib/settings-schema';
export {
  SETTINGS_DEFAULTS,
  SETTING_LABELS,
  isKnownSettingKey,
} from '@/lib/settings-schema';

function coerce(snapshot: SettingsSnapshot, key: string, value: Json) {
  switch (key) {
    case 'applications_open':
      snapshot.applicationsOpen = value === true;
      break;
    case 'applications_closed_message':
      if (typeof value === 'string' && value.trim()) {
        snapshot.applicationsClosedMessage = value;
      }
      break;
    case 'instagram_sync_enabled':
      snapshot.instagramSyncEnabled = value === true;
      break;
    case 'instagram_display_limit':
      if (typeof value === 'number' && Number.isFinite(value)) {
        snapshot.instagramDisplayLimit = Math.min(Math.max(Math.trunc(value), 3), 24);
      }
      break;
    case 'instagram_cache_media':
      snapshot.instagramCacheMedia = value === true;
      break;
    case 'rejection_reason_visible_default':
      snapshot.rejectionReasonVisibleDefault = value === true;
      break;
    case 'community_rules_version':
      if (typeof value === 'number' && Number.isFinite(value)) {
        snapshot.communityRulesVersion = Math.max(Math.trunc(value), 1);
      }
      break;
    case 'site_announcement':
      snapshot.siteAnnouncement =
        typeof value === 'string' && value.trim() ? value.trim() : null;
      break;
    case 'email_notifications_enabled':
      snapshot.emailNotificationsEnabled = value === true;
      break;
    case 'email_notify_applicant_on_decision':
      snapshot.emailNotifyApplicantOnDecision = value === true;
      break;
    case 'email_notify_admins_on_new_application':
      snapshot.emailNotifyAdminsOnNewApplication = value === true;
      break;
    default:
      break;
  }
}

/**
 * Public settings, readable without a session. Uses the anon-key client so the
 * `is_public` policy is what decides what comes back.
 */
export const SETTINGS_CACHE_TAG = 'system-settings';

const loadPublicSettings = unstable_cache(
  async (): Promise<{ key: string; value: Json }[]> => {
    const supabase = createPublicClient();
    if (!supabase) return [];

    const { data, error } = await supabase
      .from('system_settings')
      .select('key, value');

    if (error || !data) return [];
    return data;
  },
  ['public-settings'],
  { tags: [SETTINGS_CACHE_TAG], revalidate: 120 }
);

export const getPublicSettings = cache(async (): Promise<SettingsSnapshot> => {
  const snapshot: SettingsSnapshot = { ...SETTINGS_DEFAULTS };
  if (!isSupabaseConfigured()) return snapshot;

  try {
    for (const row of await loadPublicSettings()) {
      coerce(snapshot, row.key, row.value);
    }
  } catch {
    // Settings are a convenience, never a hard dependency.
  }

  return snapshot;
});

/** Every setting, including private ones. Admin-authorised callers only. */
export const getAllSettings = cache(async (): Promise<SettingsSnapshot> => {
  const snapshot: SettingsSnapshot = { ...SETTINGS_DEFAULTS };
  if (!isSupabaseConfigured()) return snapshot;

  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from('system_settings')
      .select('key, value');

    if (error || !data) return snapshot;
    for (const row of data) coerce(snapshot, row.key, row.value);
  } catch {
    /* fall through to defaults */
  }

  return snapshot;
});

/** Raw rows for the settings screen, so descriptions and metadata render. */
export async function getSettingRows(): Promise<SystemSettingRow[]> {
  if (!isSupabaseConfigured()) return [];

  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from('system_settings')
    .select('*')
    .order('key');

  if (error || !data) return [];
  return data;
}
