-- ============================================================================
-- V1 SPOTTING — 0008 · Explicit service_role table privileges
--
-- Why this exists.
--
-- Migration 0001 revokes the permissive defaults from `anon` and
-- `authenticated`, and 0002/0006 grant EXECUTE on every privileged RPC to
-- `service_role`. But nothing ever granted `service_role` privileges on the
-- TABLES themselves — that was left to Supabase, which grants them by default
-- when a project is created.
--
-- Relying on a platform default for something the application cannot function
-- without is a latent failure: it breaks on a self-hosted Postgres, on a
-- project where an operator has tightened the defaults, and it fails in a
-- confusing way — sign-in reports "not an administrator" rather than
-- "the server cannot read the table".
--
-- (Found exactly that way: a correct password produced `not_an_administrator`
-- in the audit log because the admin_profiles lookup silently returned nothing.)
--
-- These grants are idempotent and safe to run on an existing project, where
-- they simply restate what Supabase already granted.
--
-- NOTE: this widens nothing that matters. `service_role` is the privileged
-- server identity, it already bypasses RLS, and its key never leaves the
-- server. `anon` and `authenticated` are untouched and remain governed by the
-- policies in 0003.
-- ============================================================================

grant usage on schema public to service_role;

grant all privileges on table
  public.admin_profiles,
  public.applications,
  public.application_notes,
  public.application_status_history,
  public.instagram_posts,
  public.instagram_sync_logs,
  public.system_settings,
  public.audit_logs,
  public.rate_limits
to service_role;

-- No sequences today (every key is a UUID), but future ones should follow.
grant usage, select on all sequences in schema public to service_role;

alter default privileges in schema public
  grant all on tables to service_role;
alter default privileges in schema public
  grant usage, select on sequences to service_role;
alter default privileges in schema public
  grant execute on functions to service_role;

-- Re-assert that the browser roles gained nothing here.
revoke all on table public.rate_limits from anon, authenticated;
