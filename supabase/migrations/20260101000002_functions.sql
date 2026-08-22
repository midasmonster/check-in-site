-- ============================================================================
-- V1 SPOTTING — 0002 · Functions and RPCs
--
-- Security model for this file:
--   * Authorization helpers (is_admin / is_super_admin) are SECURITY DEFINER so
--     RLS policies can consult admin_profiles without recursing into its own
--     policies. They are readable by anon/authenticated but only ever return
--     the truth about the *current* session.
--   * Every mutating RPC is SECURITY DEFINER, has EXECUTE revoked from
--     anon/authenticated/PUBLIC, and is granted only to service_role. They are
--     reachable exclusively from server-side code that has already verified the
--     caller. Holding the anon key is not enough to call any of them.
--   * Every function pins `search_path` so it cannot be hijacked by a mutable
--     search path.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Authorization helpers
-- ----------------------------------------------------------------------------

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.admin_profiles p
    where p.id = (select auth.uid())
      and p.is_active
  );
$$;

comment on function public.is_admin is
  'True when the current session belongs to an active administrator. Reads admin_profiles directly — never a JWT claim.';

create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.admin_profiles p
    where p.id = (select auth.uid())
      and p.is_active
      and p.role = 'super_admin'
  );
$$;

comment on function public.is_super_admin is
  'True when the current session belongs to an active super administrator.';

-- ----------------------------------------------------------------------------
-- Reference number allocation
-- ----------------------------------------------------------------------------

create or replace function public.generate_application_reference()
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  -- 32 unambiguous characters: no I, O, 0 or 1. 256 % 32 = 0, so drawing a
  -- random byte and taking it modulo 32 is unbiased.
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  candidate text;
  i int;
  attempts int := 0;
begin
  loop
    candidate := 'V1-';
    for i in 1..8 loop
      candidate := candidate ||
        substr(alphabet, 1 + (get_byte(extensions.gen_random_bytes(1), 0) % 32), 1);
    end loop;

    exit when not exists (
      select 1 from public.applications a where a.reference = candidate
    );

    attempts := attempts + 1;
    if attempts > 32 then
      raise exception 'reference_allocation_failed';
    end if;
  end loop;

  return candidate;
end;
$$;

comment on function public.generate_application_reference is
  'Allocates an unguessable V1-XXXXXXXX reference. 32^8 ≈ 1.1e12 possibilities, which combined with rate limiting makes reference enumeration impractical.';

-- ----------------------------------------------------------------------------
-- Durable rate limiting (fixed window, shared across serverless instances)
-- ----------------------------------------------------------------------------

create or replace function public.consume_rate_limit(
  p_bucket text,
  p_limit integer,
  p_window_seconds integer
)
returns table (allowed boolean, remaining integer, reset_at timestamptz)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_hits integer;
  v_reset timestamptz;
begin
  if p_limit < 1 or p_window_seconds < 1 then
    raise exception 'invalid_rate_limit_configuration';
  end if;

  -- Opportunistic garbage collection; ~1 call in 50 pays the cost.
  if random() < 0.02 then
    delete from public.rate_limits r where r.expires_at < now() - interval '1 hour';
  end if;

  insert into public.rate_limits as rl (bucket, hits, window_start, expires_at)
  values (p_bucket, 1, now(), now() + make_interval(secs => p_window_seconds))
  on conflict (bucket) do update
    set hits = case when rl.expires_at <= now() then 1 else rl.hits + 1 end,
        window_start = case when rl.expires_at <= now() then now() else rl.window_start end,
        expires_at = case
          when rl.expires_at <= now() then now() + make_interval(secs => p_window_seconds)
          else rl.expires_at
        end
  returning rl.hits, rl.expires_at into v_hits, v_reset;

  return query select (v_hits <= p_limit), greatest(p_limit - v_hits, 0), v_reset;
end;
$$;

comment on function public.consume_rate_limit is
  'Atomically increments a fixed-window counter and reports whether the caller is within budget.';

-- ----------------------------------------------------------------------------
-- Audit logging
-- ----------------------------------------------------------------------------

create or replace function public.record_audit(
  p_actor_id uuid,
  p_actor_email text,
  p_action text,
  p_entity_type text default null,
  p_entity_id text default null,
  p_metadata jsonb default '{}'::jsonb,
  p_ip_hash text default null
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  insert into public.audit_logs (
    actor_id, actor_email, action, entity_type, entity_id, metadata, ip_hash
  )
  values (
    p_actor_id,
    left(p_actor_email, 254),
    p_action,
    p_entity_type,
    p_entity_id,
    coalesce(p_metadata, '{}'::jsonb),
    p_ip_hash
  )
  returning id into v_id;

  return v_id;
end;
$$;

comment on function public.record_audit is
  'Appends an audit entry. Callers must never pass secrets in p_metadata.';

-- ----------------------------------------------------------------------------
-- Application submission
--
-- Runs as one transaction: allocate a reference, insert, seed the status
-- history. Unique-index violations surface as the stable error codes
-- `duplicate_email` / `duplicate_instagram` so the API can render a friendly
-- message without inspecting Postgres internals.
-- ----------------------------------------------------------------------------

create or replace function public.submit_application(
  p_full_name text,
  p_email text,
  p_instagram_username text,
  p_location text,
  p_spotting_experience text,
  p_favourite_airport text,
  p_favourite_aircraft text,
  p_equipment text,
  p_photography_experience text,
  p_about_you text,
  p_why_join text,
  p_contribution text,
  p_rules_version integer,
  p_ip_hash text default null,
  p_ua_hash text default null
)
returns table (
  id uuid,
  reference text,
  status public.application_status,
  created_at timestamptz
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_reference text;
  v_id uuid;
  v_created timestamptz;
begin
  v_reference := public.generate_application_reference();

  begin
    insert into public.applications (
      reference, full_name, email, instagram_username, location,
      spotting_experience, favourite_airport, favourite_aircraft,
      equipment, photography_experience,
      about_you, why_join, contribution,
      agreed_to_rules, rules_version, status,
      submit_ip_hash, submit_ua_hash
    )
    values (
      v_reference, p_full_name, lower(p_email), p_instagram_username, p_location,
      p_spotting_experience, p_favourite_airport, p_favourite_aircraft,
      p_equipment, p_photography_experience,
      p_about_you, p_why_join, p_contribution,
      true, coalesce(p_rules_version, 1), 'pending',
      p_ip_hash, p_ua_hash
    )
    returning public.applications.id, public.applications.created_at
    into v_id, v_created;
  exception
    when unique_violation then
      if sqlerrm like '%applications_active_email_key%' then
        raise exception 'duplicate_email' using errcode = 'P0001';
      elsif sqlerrm like '%applications_active_instagram_key%' then
        raise exception 'duplicate_instagram' using errcode = 'P0001';
      else
        raise;
      end if;
  end;

  insert into public.application_status_history (
    application_id, previous_status, new_status, reason
  )
  values (v_id, null, 'pending', 'Application submitted');

  return query
    select v_id, v_reference, 'pending'::public.application_status, v_created;
end;
$$;

comment on function public.submit_application is
  'Creates an application and its initial history row atomically. Input must already be validated and sanitised by the API layer.';

-- ----------------------------------------------------------------------------
-- Public status lookup
--
-- Requires BOTH the reference and the matching email. Returns at most one row
-- and only the fields an applicant is entitled to see. A rejection reason is
-- returned only when an admin explicitly marked it visible.
-- ----------------------------------------------------------------------------

create or replace function public.lookup_application_status(
  p_reference text,
  p_email text
)
returns table (
  reference text,
  status public.application_status,
  submitted_at timestamptz,
  updated_at timestamptz,
  rejection_reason text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    a.reference,
    a.status,
    a.created_at as submitted_at,
    a.updated_at,
    case
      when a.status = 'rejected' and a.rejection_reason_visible then a.rejection_reason
      else null
    end as rejection_reason
  from public.applications a
  where upper(trim(p_reference)) = a.reference
    and lower(trim(p_email)) = lower(a.email)
  limit 1;
$$;

comment on function public.lookup_application_status is
  'Applicant-facing status lookup. Reference AND email must both match; no other applicant field is ever returned.';

-- ----------------------------------------------------------------------------
-- Admin: change application status
--
-- The ONLY supported way to move an application between statuses. Writes the
-- application row, the status history row and the audit row in one
-- transaction, so history can never be missing for a transition.
-- ----------------------------------------------------------------------------

create or replace function public.admin_set_application_status(
  p_application_id uuid,
  p_actor_id uuid,
  p_status public.application_status,
  p_reason text default null,
  p_reason_visible boolean default false,
  p_ip_hash text default null
)
returns table (
  id uuid,
  reference text,
  status public.application_status,
  updated_at timestamptz
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_previous public.application_status;
  v_reference text;
  v_actor_email text;
  v_updated timestamptz;
  v_reason text;
begin
  select p.email into v_actor_email
  from public.admin_profiles p
  where p.id = p_actor_id and p.is_active;

  if v_actor_email is null then
    raise exception 'actor_not_authorised' using errcode = 'P0001';
  end if;

  -- Lock the row so two reviewers cannot race a transition.
  select a.status, a.reference into v_previous, v_reference
  from public.applications a
  where a.id = p_application_id
  for update;

  if v_reference is null then
    raise exception 'application_not_found' using errcode = 'P0002';
  end if;

  v_reason := nullif(btrim(coalesce(p_reason, '')), '');

  update public.applications a
  set status = p_status,
      rejection_reason = case
        when p_status = 'rejected' then v_reason
        else null
      end,
      rejection_reason_visible = case
        when p_status = 'rejected' then coalesce(p_reason_visible, false) and v_reason is not null
        else false
      end,
      reviewed_by = p_actor_id,
      reviewed_at = now()
  where a.id = p_application_id
  returning a.updated_at into v_updated;

  -- Only record history for an actual transition; re-saving the same status
  -- (for example editing a rejection reason) must not pollute the timeline.
  if v_previous is distinct from p_status then
    insert into public.application_status_history (
      application_id, previous_status, new_status, changed_by, changed_by_email, reason
    )
    values (p_application_id, v_previous, p_status, p_actor_id, v_actor_email, v_reason);
  end if;

  perform public.record_audit(
    p_actor_id,
    v_actor_email,
    case p_status
      when 'approved' then 'application.approved'
      when 'rejected' then 'application.rejected'
      when 'under_review' then 'application.under_review'
      else 'application.status_changed'
    end,
    'application',
    p_application_id::text,
    jsonb_build_object(
      'reference', v_reference,
      'previous_status', v_previous,
      'new_status', p_status,
      'reason_provided', v_reason is not null,
      'reason_visible_to_applicant', coalesce(p_reason_visible, false)
    ),
    p_ip_hash
  );

  return query select p_application_id, v_reference, p_status, v_updated;
end;
$$;

comment on function public.admin_set_application_status is
  'Atomic status transition + history + audit. The application status must never be updated by any other path.';

-- ----------------------------------------------------------------------------
-- Admin: internal note
-- ----------------------------------------------------------------------------

create or replace function public.admin_add_application_note(
  p_application_id uuid,
  p_actor_id uuid,
  p_body text,
  p_ip_hash text default null
)
returns table (
  id uuid,
  body text,
  author_email text,
  created_at timestamptz
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_actor_email text;
  v_note_id uuid;
  v_created timestamptz;
  v_reference text;
begin
  select p.email into v_actor_email
  from public.admin_profiles p
  where p.id = p_actor_id and p.is_active;

  if v_actor_email is null then
    raise exception 'actor_not_authorised' using errcode = 'P0001';
  end if;

  select a.reference into v_reference
  from public.applications a
  where a.id = p_application_id;

  if v_reference is null then
    raise exception 'application_not_found' using errcode = 'P0002';
  end if;

  insert into public.application_notes (application_id, author_id, author_email, body)
  values (p_application_id, p_actor_id, v_actor_email, p_body)
  returning public.application_notes.id, public.application_notes.created_at
  into v_note_id, v_created;

  perform public.record_audit(
    p_actor_id, v_actor_email, 'application.note_created',
    'application', p_application_id::text,
    jsonb_build_object('reference', v_reference, 'note_id', v_note_id),
    p_ip_hash
  );

  return query select v_note_id, p_body, v_actor_email, v_created;
end;
$$;

-- ----------------------------------------------------------------------------
-- Admin: delete application
--
-- The audit entry is written BEFORE the delete and keeps a minimal snapshot so
-- the deletion remains explainable after the row is gone.
-- ----------------------------------------------------------------------------

create or replace function public.admin_delete_application(
  p_application_id uuid,
  p_actor_id uuid,
  p_ip_hash text default null
)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_actor_email text;
  v_app public.applications%rowtype;
begin
  select p.email into v_actor_email
  from public.admin_profiles p
  where p.id = p_actor_id and p.is_active;

  if v_actor_email is null then
    raise exception 'actor_not_authorised' using errcode = 'P0001';
  end if;

  select * into v_app from public.applications a where a.id = p_application_id;

  if v_app.id is null then
    raise exception 'application_not_found' using errcode = 'P0002';
  end if;

  perform public.record_audit(
    p_actor_id, v_actor_email, 'application.deleted',
    'application', p_application_id::text,
    jsonb_build_object(
      'reference', v_app.reference,
      'status_at_deletion', v_app.status,
      'submitted_at', v_app.created_at,
      'instagram_username', v_app.instagram_username
    ),
    p_ip_hash
  );

  delete from public.applications a where a.id = p_application_id;

  return true;
end;
$$;

-- ----------------------------------------------------------------------------
-- Admin: dashboard counters in a single round trip
-- ----------------------------------------------------------------------------

create or replace function public.admin_dashboard_stats()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'total',        (select count(*) from public.applications),
    'pending',      (select count(*) from public.applications where status = 'pending'),
    'under_review', (select count(*) from public.applications where status = 'under_review'),
    'approved',     (select count(*) from public.applications where status = 'approved'),
    'rejected',     (select count(*) from public.applications where status = 'rejected'),
    'today',        (select count(*) from public.applications where created_at >= date_trunc('day', now())),
    'last_7_days',  (select count(*) from public.applications where created_at >= now() - interval '7 days'),
    'instagram_posts', (select count(*) from public.instagram_posts where not is_hidden),
    'last_sync', (
      select to_jsonb(l) - 'error_message'
      from public.instagram_sync_logs l
      where l.status = 'success'
      order by l.started_at desc
      limit 1
    ),
    -- Both paths strip error_message. The stored text is already redacted,
    -- but the dashboard summary has no need of it and scrubbing consistently
    -- means one path cannot quietly drift into exposing more than the other.
    'last_attempt', (
      select to_jsonb(l) - 'error_message'
      from public.instagram_sync_logs l
      order by l.started_at desc
      limit 1
    )
  );
$$;

-- ----------------------------------------------------------------------------
-- Instagram: idempotent upsert reporting whether the row was new
-- ----------------------------------------------------------------------------

create or replace function public.upsert_instagram_post(
  p_instagram_id text,
  p_media_type text,
  p_media_url text,
  p_thumbnail_url text,
  p_permalink text,
  p_caption text,
  p_posted_at timestamptz
)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_existing_id uuid;
begin
  select p.id into v_existing_id
  from public.instagram_posts p
  where p.instagram_id = p_instagram_id;

  if v_existing_id is null then
    insert into public.instagram_posts (
      instagram_id, media_type, media_url, thumbnail_url,
      permalink, caption, posted_at, last_seen_at
    )
    values (
      p_instagram_id,
      coalesce(nullif(p_media_type, ''), 'IMAGE'),
      p_media_url, p_thumbnail_url, p_permalink, p_caption, p_posted_at, now()
    )
    -- Two concurrent syncs must never produce a duplicate.
    on conflict (instagram_id) do update
      set media_url = excluded.media_url,
          thumbnail_url = excluded.thumbnail_url,
          last_seen_at = now();
    return 'created';
  end if;

  update public.instagram_posts p
  set media_type    = coalesce(nullif(p_media_type, ''), p.media_type),
      media_url     = coalesce(p_media_url, p.media_url),
      thumbnail_url = coalesce(p_thumbnail_url, p.thumbnail_url),
      permalink     = coalesce(nullif(p_permalink, ''), p.permalink),
      caption       = p_caption,
      posted_at     = coalesce(p_posted_at, p.posted_at),
      last_seen_at  = now()
  where p.id = v_existing_id;

  return 'updated';
end;
$$;

-- ============================================================================
-- EXECUTE privileges
--
-- Default Postgres behaviour is to grant EXECUTE on new functions to PUBLIC.
-- Every privileged RPC below has that revoked and is granted to service_role
-- only, so possession of the anon key cannot reach admin behaviour.
-- ============================================================================

-- Policy helpers must be callable by the roles that RLS evaluates as.
grant execute on function public.is_admin() to anon, authenticated, service_role;
grant execute on function public.is_super_admin() to anon, authenticated, service_role;

do $$
declare
  fn text;
  privileged constant text[] := array[
    'public.generate_application_reference()',
    'public.consume_rate_limit(text, integer, integer)',
    'public.record_audit(uuid, text, text, text, text, jsonb, text)',
    'public.submit_application(text, text, text, text, text, text, text, text, text, text, text, text, integer, text, text)',
    'public.lookup_application_status(text, text)',
    'public.admin_set_application_status(uuid, uuid, public.application_status, text, boolean, text)',
    'public.admin_add_application_note(uuid, uuid, text, text)',
    'public.admin_delete_application(uuid, uuid, text)',
    'public.admin_dashboard_stats()',
    'public.upsert_instagram_post(text, text, text, text, text, text, timestamptz)'
  ];
begin
  foreach fn in array privileged loop
    execute format('revoke all on function %s from public, anon, authenticated', fn);
    execute format('grant execute on function %s to service_role', fn);
  end loop;
end
$$;
