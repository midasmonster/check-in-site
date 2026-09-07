-- ============================================================================
-- V1 SPOTTING — 0009 · Transactional email and housekeeping
--
-- Adds the outbound-email side of the application workflow, plus the retention
-- jobs the earlier migrations left unaddressed.
--
-- Security notes specific to this file:
--   * There is no free-text "send to" field anywhere. An applicant email comes
--     from the application row they themselves submitted; a staff notification
--     goes to active administrators, read from admin_profiles. Nothing in the
--     admin UI can point the mailer at an arbitrary address, so this cannot be
--     turned into an open relay.
--   * The sending credential and the From address live in environment
--     variables, never in this table and never in system_settings.
--   * `dedupe_key` is the idempotency guarantee: a replayed webhook, a retried
--     cron run or a double-clicked Approve button cannot send the same message
--     twice.
--   * claim_pending_emails() uses FOR UPDATE SKIP LOCKED so two overlapping
--     workers take disjoint batches rather than racing on the same row.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Enumerated types
-- ----------------------------------------------------------------------------

do $$
begin
  if not exists (select 1 from pg_type where typname = 'email_kind') then
    create type public.email_kind as enum (
      'application_received',
      'application_approved',
      'application_rejected',
      'admin_new_application'
    );
  end if;

  if not exists (select 1 from pg_type where typname = 'email_status') then
    create type public.email_status as enum (
      'pending',
      'sent',
      'failed',
      'skipped'
    );
  end if;
end
$$;

-- ----------------------------------------------------------------------------
-- email_deliveries
--
-- One row per message the platform intends to send. The row is written before
-- the send is attempted, so a crash mid-send leaves evidence rather than a
-- silent loss, and the maintenance job can pick it up again.
-- ----------------------------------------------------------------------------

create table if not exists public.email_deliveries (
  id                  uuid primary key default gen_random_uuid(),
  kind                public.email_kind not null,
  recipient           text not null,
  subject             text not null,
  application_id      uuid references public.applications (id) on delete set null,
  status              public.email_status not null default 'pending',
  attempts            integer not null default 0,
  max_attempts        integer not null default 5,
  scheduled_for       timestamptz not null default now(),
  last_attempt_at     timestamptz,
  sent_at             timestamptz,
  last_error          text,
  provider            text,
  provider_message_id text,
  -- Idempotency. Unique across the table; NULL is not permitted precisely so
  -- that every message must declare what would make it a duplicate.
  dedupe_key          text not null,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),

  constraint email_deliveries_recipient_len check (char_length(recipient) between 3 and 254),
  constraint email_deliveries_recipient_shape check (recipient like '%@%'),
  constraint email_deliveries_subject_len check (char_length(subject) between 1 and 200),
  constraint email_deliveries_dedupe_len check (char_length(dedupe_key) between 8 and 200),
  constraint email_deliveries_attempts_sane check (attempts >= 0 and max_attempts between 1 and 20),
  constraint email_deliveries_error_len check (last_error is null or char_length(last_error) <= 2000)
);

create unique index if not exists email_deliveries_dedupe_key
  on public.email_deliveries (dedupe_key);

-- The claim query: pending rows whose time has come, oldest first.
create index if not exists email_deliveries_claimable_idx
  on public.email_deliveries (scheduled_for)
  where status = 'pending';

create index if not exists email_deliveries_created_idx
  on public.email_deliveries (created_at desc);

create index if not exists email_deliveries_application_idx
  on public.email_deliveries (application_id, created_at desc);

comment on table public.email_deliveries is
  'Outbound transactional email. Written before sending so a failure is visible and retryable. Never holds provider credentials.';
comment on column public.email_deliveries.dedupe_key is
  'Idempotency key. A repeated queue call with the same key is a no-op, so retries and double clicks cannot send twice.';
comment on column public.email_deliveries.last_error is
  'Provider error text, redacted application-side before it reaches this column.';

drop trigger if exists email_deliveries_set_updated_at on public.email_deliveries;
create trigger email_deliveries_set_updated_at
  before update on public.email_deliveries
  for each row execute function public.set_updated_at();

alter table public.email_deliveries enable row level security;

revoke all on table public.email_deliveries from anon, authenticated;
grant all privileges on table public.email_deliveries to service_role;

-- Administrators may read the log through their RLS-bound session. Nobody
-- writes through RLS at all — every write goes through the RPCs below, which
-- are granted to service_role only.
--
-- Both halves are required and are easy to get wrong: a policy alone grants
-- nothing, because PostgreSQL checks the table privilege first and refuses
-- before any policy is evaluated. SELECT only — no INSERT, UPDATE or DELETE
-- privilege exists for `authenticated` on this table at all.
grant select on public.email_deliveries to authenticated;

drop policy if exists "email_deliveries_admin_select" on public.email_deliveries;
create policy "email_deliveries_admin_select"
  on public.email_deliveries
  for select
  to authenticated
  using ((select public.is_admin()));

-- ----------------------------------------------------------------------------
-- Recipients for staff notifications
--
-- Derived from admin_profiles, so removing an administrator also stops their
-- mail. There is deliberately no settings key holding a recipient list.
-- ----------------------------------------------------------------------------

create or replace function public.active_admin_emails()
returns setof text
language sql
stable
security definer
set search_path = ''
as $$
  select p.email
  from public.admin_profiles p
  where p.is_active
  order by p.email;
$$;

comment on function public.active_admin_emails is
  'Email addresses of active administrators. The only source of staff notification recipients.';

-- ----------------------------------------------------------------------------
-- Queue
-- ----------------------------------------------------------------------------

create or replace function public.queue_email(
  p_kind           public.email_kind,
  p_recipient      text,
  p_subject        text,
  p_dedupe_key     text,
  p_application_id uuid default null,
  p_delay_seconds  integer default 0
)
returns table (
  id          uuid,
  kind        public.email_kind,
  recipient   text,
  subject     text,
  dedupe_key  text,
  created     boolean
)
language plpgsql
security definer
set search_path = ''
as $$
-- The OUT columns above (id, kind, dedupe_key, ...) are PL/pgSQL variables and
-- would otherwise shadow the identically named table columns inside the DML.
#variable_conflict use_column
declare
  v_id      uuid;
  v_created boolean := false;
begin
  insert into public.email_deliveries (
    kind, recipient, subject, dedupe_key, application_id, scheduled_for
  )
  values (
    p_kind,
    lower(btrim(p_recipient)),
    btrim(p_subject),
    p_dedupe_key,
    p_application_id,
    now() + make_interval(secs => greatest(coalesce(p_delay_seconds, 0), 0))
  )
  on conflict (dedupe_key) do nothing
  returning public.email_deliveries.id into v_id;

  if v_id is not null then
    v_created := true;
  else
    select d.id into v_id
    from public.email_deliveries d
    where d.dedupe_key = p_dedupe_key;
  end if;

  return query
    select d.id, d.kind, d.recipient, d.subject, d.dedupe_key, v_created
    from public.email_deliveries d
    where d.id = v_id;
end;
$$;

comment on function public.queue_email is
  'Records an intended message. Idempotent on dedupe_key: a repeat returns the existing row with created = false and sends nothing new.';

-- ----------------------------------------------------------------------------
-- Claim / complete
-- ----------------------------------------------------------------------------

create or replace function public.claim_pending_emails(p_limit integer default 20)
returns table (
  id             uuid,
  kind           public.email_kind,
  recipient      text,
  subject        text,
  application_id uuid,
  attempts       integer,
  max_attempts   integer
)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_limit integer := least(greatest(coalesce(p_limit, 20), 1), 100);
begin
  return query
  with claimed as (
    select d.id
    from public.email_deliveries d
    where d.status = 'pending'
      and d.scheduled_for <= now()
      and d.attempts < d.max_attempts
    order by d.scheduled_for
    limit v_limit
    -- Two overlapping workers take disjoint batches instead of both grabbing
    -- the same row and sending it twice.
    for update skip locked
  )
  update public.email_deliveries d
     set attempts        = d.attempts + 1,
         last_attempt_at = now()
    from claimed c
   where d.id = c.id
  returning d.id, d.kind, d.recipient, d.subject, d.application_id,
            d.attempts, d.max_attempts;
end;
$$;

comment on function public.claim_pending_emails is
  'Atomically takes a batch of due messages and counts the attempt. Locks with SKIP LOCKED so concurrent workers never collide.';

/**
 * Counts an attempt on the inline send path.
 *
 * claim_pending_emails() already increments for the retry worker. The very
 * first attempt happens inline, straight after queueing, and would otherwise
 * leave a message reading "failed, 0 attempts" — which also made
 * mark_email_failed()'s remaining-budget check one attempt too generous.
 */
create or replace function public.mark_email_attempt(p_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_attempts integer;
begin
  update public.email_deliveries
     set attempts        = attempts + 1,
         last_attempt_at = now()
   where id = p_id
  returning attempts into v_attempts;

  return coalesce(v_attempts, 0);
end;
$$;

create or replace function public.mark_email_sent(
  p_id                  uuid,
  p_provider            text default null,
  p_provider_message_id text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.email_deliveries
     set status              = 'sent',
         sent_at             = now(),
         last_error          = null,
         provider            = coalesce(p_provider, provider),
         provider_message_id = p_provider_message_id
   where id = p_id;

  return found;
end;
$$;

create or replace function public.mark_email_failed(
  p_id            uuid,
  p_error         text,
  p_retry_seconds integer default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.email_deliveries;
begin
  select * into v_row from public.email_deliveries where id = p_id;
  if not found then
    return false;
  end if;

  -- Still has attempts left and the caller asked for a retry: back to pending
  -- with a later schedule. Otherwise it is terminal and stays visible as
  -- failed for an administrator to see.
  if p_retry_seconds is not null and v_row.attempts < v_row.max_attempts then
    update public.email_deliveries
       set status        = 'pending',
           scheduled_for = now() + make_interval(secs => greatest(p_retry_seconds, 1)),
           last_error    = left(coalesce(p_error, 'unknown error'), 2000)
     where id = p_id;
  else
    update public.email_deliveries
       set status     = 'failed',
           last_error = left(coalesce(p_error, 'unknown error'), 2000)
     where id = p_id;
  end if;

  return true;
end;
$$;

create or replace function public.mark_email_skipped(p_id uuid, p_reason text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.email_deliveries
     set status     = 'skipped',
         last_error = left(coalesce(p_reason, 'skipped'), 2000)
   where id = p_id;

  return found;
end;
$$;

comment on function public.mark_email_skipped is
  'Terminal state for a message that was never attempted — no mail provider configured, or notifications switched off.';

-- ----------------------------------------------------------------------------
-- Email health for the admin dashboard
-- ----------------------------------------------------------------------------

create or replace function public.admin_email_stats()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'pending',      count(*) filter (where status = 'pending'),
    'sent',         count(*) filter (where status = 'sent'),
    'failed',       count(*) filter (where status = 'failed'),
    'skipped',      count(*) filter (where status = 'skipped'),
    'sent_7_days',  count(*) filter (where status = 'sent' and sent_at >= now() - interval '7 days'),
    'oldest_pending', (
      select min(scheduled_for)
      from public.email_deliveries
      where status = 'pending'
    )
  )
  from public.email_deliveries;
$$;

-- ============================================================================
-- Housekeeping
--
-- Every one of these tables grows without bound otherwise. rate_limits is the
-- urgent one: it gains a row per bucket per window and nothing ever removed
-- them.
-- ============================================================================

create or replace function public.purge_expired_rate_limits()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_deleted integer;
begin
  delete from public.rate_limits where expires_at < now();
  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

comment on function public.purge_expired_rate_limits is
  'Removes rate-limit windows that have already elapsed. Safe to run at any time — an expired row can no longer refuse anybody.';

create or replace function public.purge_old_audit_logs(p_keep_days integer default 365)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_keep    integer := greatest(coalesce(p_keep_days, 365), 30);
  v_deleted integer;
begin
  delete from public.audit_logs
   where created_at < now() - make_interval(days => v_keep);
  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

comment on function public.purge_old_audit_logs is
  'Trims the audit trail. Floors at 30 days so a mistaken argument cannot erase the recent record.';

create or replace function public.purge_old_email_deliveries(p_keep_days integer default 90)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_keep    integer := greatest(coalesce(p_keep_days, 90), 7);
  v_deleted integer;
begin
  -- Only terminal rows. Anything still pending is left alone however old it
  -- is, so a long outage never silently discards unsent mail.
  delete from public.email_deliveries
   where status in ('sent', 'skipped')
     and created_at < now() - make_interval(days => v_keep);
  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

create or replace function public.purge_old_sync_logs(p_keep_days integer default 180)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_keep    integer := greatest(coalesce(p_keep_days, 180), 14);
  v_deleted integer;
begin
  delete from public.instagram_sync_logs
   where started_at < now() - make_interval(days => v_keep);
  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

-- ----------------------------------------------------------------------------
-- Settings
-- ----------------------------------------------------------------------------

insert into public.system_settings (key, value, description, is_public)
values
  (
    'email_notifications_enabled',
    'true'::jsonb,
    'Master switch for outbound transactional email. When off, messages are recorded as skipped rather than sent.',
    false
  ),
  (
    'email_notify_applicant_on_decision',
    'true'::jsonb,
    'Email the applicant when their application is approved or rejected.',
    false
  ),
  (
    'email_notify_admins_on_new_application',
    'true'::jsonb,
    'Email every active administrator when a new application arrives.',
    false
  )
on conflict (key) do nothing;

-- ============================================================================
-- EXECUTE privileges — service_role only, as with every other privileged RPC.
-- ============================================================================

do $$
declare
  fn text;
  privileged constant text[] := array[
    'public.active_admin_emails()',
    'public.queue_email(public.email_kind, text, text, text, uuid, integer)',
    'public.claim_pending_emails(integer)',
    'public.mark_email_attempt(uuid)',
    'public.mark_email_sent(uuid, text, text)',
    'public.mark_email_failed(uuid, text, integer)',
    'public.mark_email_skipped(uuid, text)',
    'public.admin_email_stats()',
    'public.purge_expired_rate_limits()',
    'public.purge_old_audit_logs(integer)',
    'public.purge_old_email_deliveries(integer)',
    'public.purge_old_sync_logs(integer)'
  ];
begin
  foreach fn in array privileged loop
    execute format('revoke all on function %s from public, anon, authenticated', fn);
    execute format('grant execute on function %s to service_role', fn);
  end loop;
end
$$;
