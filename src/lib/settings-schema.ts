/**
 * Client-safe half of the settings module.
 *
 * `src/lib/settings.ts` is server-only because it reaches the database. The
 * shape, the defaults and the human-readable labels are needed by the settings
 * form in the browser too, so they live here where no server import can follow
 * them into a client bundle.
 */

export type SettingsSnapshot = {
  applicationsOpen: boolean;
  applicationsClosedMessage: string;
  instagramSyncEnabled: boolean;
  instagramDisplayLimit: number;
  instagramCacheMedia: boolean;
  rejectionReasonVisibleDefault: boolean;
  communityRulesVersion: number;
  siteAnnouncement: string | null;
  emailNotificationsEnabled: boolean;
  emailNotifyApplicantOnDecision: boolean;
  emailNotifyAdminsOnNewApplication: boolean;
};

export const SETTINGS_DEFAULTS: SettingsSnapshot = {
  applicationsOpen: true,
  applicationsClosedMessage:
    'Applications are temporarily closed. Follow @v1_spotting for the next intake.',
  instagramSyncEnabled: true,
  instagramDisplayLimit: 12,
  instagramCacheMedia: true,
  rejectionReasonVisibleDefault: false,
  communityRulesVersion: 1,
  siteAnnouncement: null,
  emailNotificationsEnabled: true,
  emailNotifyApplicantOnDecision: true,
  emailNotifyAdminsOnNewApplication: true,
};

/** Maps a database key to the field of SettingsSnapshot it populates. */
export const SETTING_KEYS = {
  applications_open: 'applicationsOpen',
  applications_closed_message: 'applicationsClosedMessage',
  instagram_sync_enabled: 'instagramSyncEnabled',
  instagram_display_limit: 'instagramDisplayLimit',
  instagram_cache_media: 'instagramCacheMedia',
  rejection_reason_visible_default: 'rejectionReasonVisibleDefault',
  community_rules_version: 'communityRulesVersion',
  site_announcement: 'siteAnnouncement',
  email_notifications_enabled: 'emailNotificationsEnabled',
  email_notify_applicant_on_decision: 'emailNotifyApplicantOnDecision',
  email_notify_admins_on_new_application: 'emailNotifyAdminsOnNewApplication',
} as const satisfies Record<string, keyof SettingsSnapshot>;

export type SettingKey = keyof typeof SETTING_KEYS;

export const SETTING_LABELS: Record<SettingKey, { title: string; help: string }> =
  {
    applications_open: {
      title: 'Applications open',
      help: 'When off, the application form is closed and submissions are refused server-side.',
    },
    applications_closed_message: {
      title: 'Closed message',
      help: 'Shown on the apply page while applications are closed.',
    },
    instagram_sync_enabled: {
      title: 'Instagram sync enabled',
      help: 'Master switch for the scheduled 24-hour synchronisation.',
    },
    instagram_display_limit: {
      title: 'Posts on the homepage',
      help: 'How many Instagram posts the homepage grid shows. Between 3 and 24.',
    },
    instagram_cache_media: {
      title: 'Cache Instagram media',
      help: 'Copy images into Supabase Storage so the grid survives Meta CDN URL expiry.',
    },
    rejection_reason_visible_default: {
      title: 'Share rejection reasons by default',
      help: 'Pre-ticks "visible to applicant" on the review screen. Always changeable per application.',
    },
    community_rules_version: {
      title: 'Community rules version',
      help: 'Increment when the rules change. Stored against each application so you know what was accepted.',
    },
    site_announcement: {
      title: 'Site announcement',
      help: 'Optional short banner shown across the public site. Leave empty to hide it.',
    },
    email_notifications_enabled: {
      title: 'Send transactional email',
      help: 'Master switch. When off, messages are recorded as skipped instead of sent — nothing is lost, nothing goes out.',
    },
    email_notify_applicant_on_decision: {
      title: 'Email applicants on a decision',
      help: 'Sends the approval or rejection message when you change an application to approved or rejected.',
    },
    email_notify_admins_on_new_application: {
      title: 'Email admins on a new application',
      help: 'Notifies every active administrator when an application arrives. Recipients come from the admin list, not from a field here.',
    },
  };

export function isKnownSettingKey(key: string): key is SettingKey {
  return Object.prototype.hasOwnProperty.call(SETTING_KEYS, key);
}
