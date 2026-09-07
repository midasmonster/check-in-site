-- ============================================================================
-- V1 SPOTTING — 0003 · Row Level Security policies
--
-- Posture: deny by default. 0001 enabled RLS on every table and revoked all
-- table privileges from anon/authenticated. This file grants back the narrowest
-- possible set.
--
-- Who can see what:
--   anon           → published Instagram posts, public settings. Nothing else.
--   authenticated  → identical to anon, UNLESS the session has an active row in
--                    admin_profiles. A signed-in non-admin is not privileged.
--   admin          → read applications, notes, history, audit, sync logs.
--   super_admin    → additionally manage admin_profiles.
--   service_role   → bypasses RLS entirely; only ever used by server code that
--                    has already authorised the caller.
--
-- Writes to applications/notes/history/audit are NOT granted to any browser
-- role. They happen exclusively through the SECURITY DEFINER RPCs in 0002,
-- which are executable by service_role alone.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- instagram_posts — the only genuinely public table
-- ----------------------------------------------------------------------------

grant select on public.instagram_posts to anon, authenticated;

drop policy if exists "instagram_posts_public_read" on public.instagram_posts;
create policy "instagram_posts_public_read"
  on public.instagram_posts
  for select
  to anon, authenticated
  using (not is_hidden);

drop policy if exists "instagram_posts_admin_read_all" on public.instagram_posts;
create policy "instagram_posts_admin_read_all"
  on public.instagram_posts
  for select
  to authenticated
  using ((select public.is_admin()));

-- Admins may hide/unhide a post from the public grid.
grant update (is_hidden) on public.instagram_posts to authenticated;

drop policy if exists "instagram_posts_admin_update" on public.instagram_posts;
create policy "instagram_posts_admin_update"
  on public.instagram_posts
  for update
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- ----------------------------------------------------------------------------
-- system_settings — public flags readable by anyone, the rest admin-only
-- ----------------------------------------------------------------------------

grant select on public.system_settings to anon, authenticated;

drop policy if exists "system_settings_public_read" on public.system_settings;
create policy "system_settings_public_read"
  on public.system_settings
  for select
  to anon, authenticated
  using (is_public);

drop policy if exists "system_settings_admin_read" on public.system_settings;
create policy "system_settings_admin_read"
  on public.system_settings
  for select
  to authenticated
  using ((select public.is_admin()));

-- Settings are written server-side (service_role) after authorisation, so no
-- INSERT/UPDATE privilege is granted to browser roles here.

-- ----------------------------------------------------------------------------
-- applications — admin read only; no browser role may ever write
-- ----------------------------------------------------------------------------

grant select on public.applications to authenticated;

drop policy if exists "applications_admin_read" on public.applications;
create policy "applications_admin_read"
  on public.applications
  for select
  to authenticated
  using ((select public.is_admin()));

-- Deliberately absent: any INSERT/UPDATE/DELETE policy. Anonymous submission
-- goes through POST /api/applications → public.submit_application(), and every
-- administrative mutation goes through the RPCs in 0002.

-- ----------------------------------------------------------------------------
-- application_notes — internal, admin read only
-- ----------------------------------------------------------------------------

grant select on public.application_notes to authenticated;

drop policy if exists "application_notes_admin_read" on public.application_notes;
create policy "application_notes_admin_read"
  on public.application_notes
  for select
  to authenticated
  using ((select public.is_admin()));

-- ----------------------------------------------------------------------------
-- application_status_history — admin read only, append-only in practice
-- ----------------------------------------------------------------------------

grant select on public.application_status_history to authenticated;

drop policy if exists "application_status_history_admin_read" on public.application_status_history;
create policy "application_status_history_admin_read"
  on public.application_status_history
  for select
  to authenticated
  using ((select public.is_admin()));

-- ----------------------------------------------------------------------------
-- instagram_sync_logs — admin read only
-- ----------------------------------------------------------------------------

grant select on public.instagram_sync_logs to authenticated;

drop policy if exists "instagram_sync_logs_admin_read" on public.instagram_sync_logs;
create policy "instagram_sync_logs_admin_read"
  on public.instagram_sync_logs
  for select
  to authenticated
  using ((select public.is_admin()));

-- ----------------------------------------------------------------------------
-- audit_logs — admin read only, never writable from a browser
-- ----------------------------------------------------------------------------

grant select on public.audit_logs to authenticated;

drop policy if exists "audit_logs_admin_read" on public.audit_logs;
create policy "audit_logs_admin_read"
  on public.audit_logs
  for select
  to authenticated
  using ((select public.is_admin()));

-- ----------------------------------------------------------------------------
-- admin_profiles
--
-- An administrator may always read their own row (so the app can render "who
-- am I"), admins may read the directory, and only super admins may modify it.
-- ----------------------------------------------------------------------------

grant select on public.admin_profiles to authenticated;

drop policy if exists "admin_profiles_read_self" on public.admin_profiles;
create policy "admin_profiles_read_self"
  on public.admin_profiles
  for select
  to authenticated
  using (id = (select auth.uid()));

drop policy if exists "admin_profiles_admin_read" on public.admin_profiles;
create policy "admin_profiles_admin_read"
  on public.admin_profiles
  for select
  to authenticated
  using ((select public.is_admin()));

grant update (full_name) on public.admin_profiles to authenticated;

drop policy if exists "admin_profiles_update_self" on public.admin_profiles;
create policy "admin_profiles_update_self"
  on public.admin_profiles
  for update
  to authenticated
  using (id = (select auth.uid()) and (select public.is_admin()))
  with check (id = (select auth.uid()));

-- Role changes, activation and removal are super-admin operations performed
-- server-side with the service role after public.is_super_admin() is checked.

-- ----------------------------------------------------------------------------
-- rate_limits — no policy, no grant. service_role only, by design.
-- ----------------------------------------------------------------------------

-- ----------------------------------------------------------------------------
-- Lock down future objects: nothing new in `public` is automatically exposed.
-- ----------------------------------------------------------------------------

alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on functions from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
