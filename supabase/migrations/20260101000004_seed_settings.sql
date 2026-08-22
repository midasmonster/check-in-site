-- ============================================================================
-- V1 SPOTTING — 0004 · Default operational settings
--
-- These are OPERATIONAL settings only. No credential, token or secret is ever
-- stored in this table — those live exclusively in server environment
-- variables. Rows marked is_public = true are readable by anonymous visitors.
-- ============================================================================

insert into public.system_settings (key, value, description, is_public) values
  (
    'applications_open',
    'true'::jsonb,
    'When false, the public application form is closed and submissions are rejected server-side.',
    true
  ),
  (
    'applications_closed_message',
    '"Applications are temporarily closed. Follow @v1_spotting for the next intake."'::jsonb,
    'Shown on /apply when applications_open is false.',
    true
  ),
  (
    'instagram_sync_enabled',
    'true'::jsonb,
    'Master switch for the scheduled Instagram synchronisation.',
    false
  ),
  (
    'instagram_display_limit',
    '12'::jsonb,
    'How many Instagram posts the public grid shows on the homepage.',
    true
  ),
  (
    'instagram_cache_media',
    'true'::jsonb,
    'Copy Instagram media into Supabase Storage so the grid survives Meta CDN URL expiry.',
    false
  ),
  (
    'rejection_reason_visible_default',
    'false'::jsonb,
    'Default value of the "share this reason with the applicant" toggle on the review screen.',
    false
  ),
  (
    'community_rules_version',
    '1'::jsonb,
    'Incremented whenever the community rules change. Stored against each application.',
    true
  ),
  (
    'site_announcement',
    'null'::jsonb,
    'Optional short banner shown site-wide. Null hides the banner.',
    true
  )
on conflict (key) do nothing;
