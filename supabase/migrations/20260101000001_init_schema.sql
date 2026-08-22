-- ============================================================================
-- V1 SPOTTING — 0001 · Core schema
--
-- Conventions used throughout:
--   * UUID primary keys (gen_random_uuid()).
--   * created_at / updated_at on every mutable table, updated_at maintained by
--     a trigger rather than by application code.
--   * Every foreign key has an explicit ON DELETE rule.
--   * No raw IP addresses or user agents are ever stored — only salted hashes.
--   * RLS is enabled here; the policies live in 0003_rls.sql.
-- ============================================================================

create extension if not exists "pgcrypto" with schema extensions;

-- ----------------------------------------------------------------------------
-- Enumerated types
-- ----------------------------------------------------------------------------

do $$
begin
  if not exists (select 1 from pg_type where typname = 'application_status') then
    create type public.application_status as enum (
      'pending',
      'under_review',
      'approved',
      'rejected'
    );
  end if;

  if not exists (select 1 from pg_type where typname = 'admin_role') then
    create type public.admin_role as enum ('admin', 'super_admin');
  end if;

  if not exists (select 1 from pg_type where typname = 'sync_status') then
    create type public.sync_status as enum ('running', 'success', 'partial', 'failed');
  end if;

  if not exists (select 1 from pg_type where typname = 'sync_trigger') then
    create type public.sync_trigger as enum ('cron', 'manual', 'startup');
  end if;
end
$$;

-- ----------------------------------------------------------------------------
-- updated_at maintenance
-- ----------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

comment on function public.set_updated_at is
  'Trigger helper. Keeps updated_at authoritative in the database rather than trusting clients.';

-- ============================================================================
-- admin_profiles
--
-- One row per authenticated administrator. The row — never a client-supplied
-- claim — is the single source of truth for whether a session is privileged.
-- ============================================================================

create table if not exists public.admin_profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  email        text not null,
  full_name    text,
  role         public.admin_role not null default 'admin',
  is_active    boolean not null default true,
  last_login_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),

  constraint admin_profiles_email_format check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  constraint admin_profiles_full_name_len check (full_name is null or char_length(full_name) between 1 and 120)
);

create unique index if not exists admin_profiles_email_lower_key
  on public.admin_profiles (lower(email));

create index if not exists admin_profiles_role_idx
  on public.admin_profiles (role) where is_active;

comment on table public.admin_profiles is
  'Administrator directory. Presence of an active row here is what grants admin access — never a JWT claim or client flag.';

drop trigger if exists admin_profiles_set_updated_at on public.admin_profiles;
create trigger admin_profiles_set_updated_at
  before update on public.admin_profiles
  for each row execute function public.set_updated_at();

-- ============================================================================
-- applications
-- ============================================================================

create table if not exists public.applications (
  id         uuid primary key default gen_random_uuid(),
  reference  text not null,

  -- Step 1 · Personal
  full_name           text not null,
  email               text not null,
  instagram_username  text not null,
  location            text not null,

  -- Step 2 · Aviation
  spotting_experience   text not null,
  favourite_airport     text not null,
  favourite_aircraft    text not null,
  equipment             text not null,
  photography_experience text not null,

  -- Step 3 · About you
  about_you     text not null,
  why_join      text not null,
  contribution  text not null,

  -- Step 4 · Final
  agreed_to_rules boolean not null default false,
  rules_version   integer not null default 1,

  -- Review state
  status                   public.application_status not null default 'pending',
  rejection_reason         text,
  rejection_reason_visible boolean not null default false,
  reviewed_by              uuid references public.admin_profiles (id) on delete set null,
  reviewed_at              timestamptz,

  -- Request provenance. Hashed with a server-side secret; never reversible,
  -- never shown in the UI, used only for abuse investigation.
  submit_ip_hash    text,
  submit_ua_hash    text,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint applications_reference_format check (reference ~ '^V1-[A-Z0-9]{8}$'),
  constraint applications_email_format check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  constraint applications_email_len check (char_length(email) between 5 and 254),
  constraint applications_full_name_len check (char_length(full_name) between 2 and 120),
  constraint applications_instagram_format check (instagram_username ~ '^[A-Za-z0-9._]{1,30}$'),
  constraint applications_location_len check (char_length(location) between 2 and 120),
  constraint applications_spotting_experience_len check (char_length(spotting_experience) between 1 and 120),
  constraint applications_favourite_airport_len check (char_length(favourite_airport) between 2 and 120),
  constraint applications_favourite_aircraft_len check (char_length(favourite_aircraft) between 2 and 120),
  constraint applications_equipment_len check (char_length(equipment) between 2 and 200),
  constraint applications_photography_experience_len check (char_length(photography_experience) between 1 and 120),
  constraint applications_about_you_len check (char_length(about_you) between 40 and 2000),
  constraint applications_why_join_len check (char_length(why_join) between 40 and 2000),
  constraint applications_contribution_len check (char_length(contribution) between 20 and 2000),
  constraint applications_rejection_reason_len check (rejection_reason is null or char_length(rejection_reason) <= 1000),
  -- An application can only exist if the rules were accepted.
  constraint applications_rules_accepted check (agreed_to_rules is true),
  -- A visible rejection reason requires an actual reason.
  constraint applications_rejection_reason_present
    check (not rejection_reason_visible or rejection_reason is not null)
);

create unique index if not exists applications_reference_key
  on public.applications (reference);

-- Duplicate prevention: one live application per email address and per
-- Instagram handle. Rejected applicants are free to apply again.
create unique index if not exists applications_active_email_key
  on public.applications (lower(email))
  where status <> 'rejected';

create unique index if not exists applications_active_instagram_key
  on public.applications (lower(instagram_username))
  where status <> 'rejected';

-- Lookup index for the public status checker (reference + email pair).
create index if not exists applications_reference_email_idx
  on public.applications (reference, lower(email));

create index if not exists applications_status_created_idx
  on public.applications (status, created_at desc);

create index if not exists applications_created_at_idx
  on public.applications (created_at desc);

create index if not exists applications_updated_at_idx
  on public.applications (updated_at desc);

-- Full-text search across the fields the admin table exposes.
alter table public.applications
  add column if not exists search_vector tsvector
  generated always as (
    to_tsvector(
      'simple',
      coalesce(reference, '') || ' ' ||
      coalesce(full_name, '') || ' ' ||
      coalesce(email, '') || ' ' ||
      coalesce(instagram_username, '') || ' ' ||
      coalesce(location, '') || ' ' ||
      coalesce(favourite_airport, '') || ' ' ||
      coalesce(favourite_aircraft, '')
    )
  ) stored;

create index if not exists applications_search_idx
  on public.applications using gin (search_vector);

comment on table public.applications is
  'Membership applications. Status must only ever be changed through public.admin_set_application_status() so that history and audit rows are written atomically.';

drop trigger if exists applications_set_updated_at on public.applications;
create trigger applications_set_updated_at
  before update on public.applications
  for each row execute function public.set_updated_at();

-- ============================================================================
-- application_notes — internal only, never surfaced to applicants
-- ============================================================================

create table if not exists public.application_notes (
  id             uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications (id) on delete cascade,
  author_id      uuid references public.admin_profiles (id) on delete set null,
  -- Snapshot so a note stays attributable after an admin account is removed.
  author_email   text,
  body           text not null,
  created_at     timestamptz not null default now(),

  constraint application_notes_body_len check (char_length(body) between 1 and 4000)
);

create index if not exists application_notes_application_idx
  on public.application_notes (application_id, created_at desc);

comment on table public.application_notes is
  'Internal reviewer notes. Never exposed through any public endpoint or applicant-facing view.';

-- ============================================================================
-- application_status_history
-- ============================================================================

create table if not exists public.application_status_history (
  id              uuid primary key default gen_random_uuid(),
  application_id  uuid not null references public.applications (id) on delete cascade,
  previous_status public.application_status,
  new_status      public.application_status not null,
  changed_by      uuid references public.admin_profiles (id) on delete set null,
  changed_by_email text,
  reason          text,
  created_at      timestamptz not null default now(),

  constraint application_status_history_reason_len
    check (reason is null or char_length(reason) <= 1000)
);

create index if not exists application_status_history_application_idx
  on public.application_status_history (application_id, created_at desc);

comment on table public.application_status_history is
  'Append-only record of every application status transition.';

-- ============================================================================
-- instagram_posts
-- ============================================================================

create table if not exists public.instagram_posts (
  id              uuid primary key default gen_random_uuid(),
  instagram_id    text not null,
  media_type      text not null default 'IMAGE',
  -- Meta CDN URLs are short-lived signed URLs. They are stored for immediate
  -- use but `cached_media_path` is what keeps the grid working long term.
  media_url       text,
  thumbnail_url   text,
  cached_media_path text,
  cached_at       timestamptz,
  permalink       text not null,
  caption         text,
  posted_at       timestamptz not null,
  -- Admins can hide a post from the public grid without deleting the record.
  is_hidden       boolean not null default false,
  -- Bumped on every sync that still sees the post, so deletions upstream are
  -- detectable without destructive writes.
  last_seen_at    timestamptz not null default now(),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),

  constraint instagram_posts_media_type check (
    media_type in ('IMAGE', 'VIDEO', 'CAROUSEL_ALBUM')
  ),
  constraint instagram_posts_permalink_https check (permalink ~ '^https://'),
  constraint instagram_posts_caption_len check (caption is null or char_length(caption) <= 4000)
);

-- The Instagram media id is the deduplication key. This unique constraint is
-- what makes the sync idempotent — it can never create a duplicate post.
create unique index if not exists instagram_posts_instagram_id_key
  on public.instagram_posts (instagram_id);

create index if not exists instagram_posts_public_idx
  on public.instagram_posts (posted_at desc)
  where not is_hidden;

comment on table public.instagram_posts is
  'Mirror of the newest media on the official @v1_spotting account, populated by the scheduled Instagram Graph API sync.';

drop trigger if exists instagram_posts_set_updated_at on public.instagram_posts;
create trigger instagram_posts_set_updated_at
  before update on public.instagram_posts
  for each row execute function public.set_updated_at();

-- ============================================================================
-- instagram_sync_logs
-- ============================================================================

create table if not exists public.instagram_sync_logs (
  id            uuid primary key default gen_random_uuid(),
  status        public.sync_status not null default 'running',
  trigger       public.sync_trigger not null default 'cron',
  triggered_by  uuid references public.admin_profiles (id) on delete set null,
  started_at    timestamptz not null default now(),
  finished_at   timestamptz,
  duration_ms   integer,
  posts_fetched integer not null default 0,
  posts_created integer not null default 0,
  posts_updated integer not null default 0,
  -- Sanitised, human-readable failure summary. Tokens are redacted before
  -- anything is written here (see src/lib/instagram/errors.ts).
  error_message text,
  error_code    text,

  constraint instagram_sync_logs_error_len
    check (error_message is null or char_length(error_message) <= 2000)
);

create index if not exists instagram_sync_logs_started_idx
  on public.instagram_sync_logs (started_at desc);

create index if not exists instagram_sync_logs_success_idx
  on public.instagram_sync_logs (started_at desc)
  where status = 'success';

comment on table public.instagram_sync_logs is
  'One row per sync attempt. Never contains access tokens — error text is redacted before insert.';

-- ============================================================================
-- system_settings
-- ============================================================================

create table if not exists public.system_settings (
  key         text primary key,
  value       jsonb not null,
  description text,
  -- Public settings may be read by the anon role; everything else is admin-only.
  is_public   boolean not null default false,
  updated_by  uuid references public.admin_profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),

  constraint system_settings_key_format check (key ~ '^[a-z][a-z0-9_]{2,63}$')
);

comment on table public.system_settings is
  'Operational configuration. Secrets are NEVER stored here — they live only in server environment variables.';

drop trigger if exists system_settings_set_updated_at on public.system_settings;
create trigger system_settings_set_updated_at
  before update on public.system_settings
  for each row execute function public.set_updated_at();

-- ============================================================================
-- audit_logs — append only
-- ============================================================================

create table if not exists public.audit_logs (
  id          uuid primary key default gen_random_uuid(),
  actor_id    uuid references public.admin_profiles (id) on delete set null,
  actor_email text,
  action      text not null,
  entity_type text,
  entity_id   text,
  metadata    jsonb not null default '{}'::jsonb,
  ip_hash     text,
  created_at  timestamptz not null default now(),

  constraint audit_logs_action_len check (char_length(action) between 3 and 80),
  constraint audit_logs_metadata_is_object check (jsonb_typeof(metadata) = 'object')
);

create index if not exists audit_logs_created_idx on public.audit_logs (created_at desc);
create index if not exists audit_logs_actor_idx on public.audit_logs (actor_id, created_at desc);
create index if not exists audit_logs_action_idx on public.audit_logs (action, created_at desc);
create index if not exists audit_logs_entity_idx on public.audit_logs (entity_type, entity_id);

comment on table public.audit_logs is
  'Append-only administrative audit trail. Must never contain passwords, tokens or other secrets.';

-- ============================================================================
-- rate_limits — durable counters shared by every serverless instance
-- ============================================================================

create table if not exists public.rate_limits (
  bucket      text primary key,
  hits        integer not null default 0,
  window_start timestamptz not null default now(),
  expires_at  timestamptz not null,
  created_at  timestamptz not null default now()
);

create index if not exists rate_limits_expires_idx on public.rate_limits (expires_at);

comment on table public.rate_limits is
  'Fixed-window rate limit counters. Keys are salted hashes, never raw IP addresses or email addresses.';

-- ============================================================================
-- Row Level Security — deny by default everywhere.
-- Policies are added in 0003_rls.sql. With RLS enabled and no policy present,
-- anon and authenticated roles can do nothing at all.
-- ============================================================================

alter table public.admin_profiles            enable row level security;
alter table public.applications              enable row level security;
alter table public.application_notes         enable row level security;
alter table public.application_status_history enable row level security;
alter table public.instagram_posts           enable row level security;
alter table public.instagram_sync_logs       enable row level security;
alter table public.system_settings           enable row level security;
alter table public.audit_logs                enable row level security;
alter table public.rate_limits               enable row level security;

-- Revoke the permissive defaults Supabase grants to anon/authenticated so that
-- table privileges match the policies rather than relying on RLS alone.
revoke all on public.admin_profiles             from anon, authenticated;
revoke all on public.applications               from anon, authenticated;
revoke all on public.application_notes          from anon, authenticated;
revoke all on public.application_status_history from anon, authenticated;
revoke all on public.instagram_posts            from anon, authenticated;
revoke all on public.instagram_sync_logs        from anon, authenticated;
revoke all on public.system_settings            from anon, authenticated;
revoke all on public.audit_logs                 from anon, authenticated;
revoke all on public.rate_limits                from anon, authenticated;
