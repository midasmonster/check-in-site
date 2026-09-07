-- ============================================================================
-- V1 SPOTTING — 0006 · Administrator provisioning
--
-- Administrator access is granted by the EXISTENCE of a row in admin_profiles.
-- There is deliberately no trigger that creates a profile on sign-up: a person
-- signing up through Supabase Auth gets an account with zero privileges.
--
-- Provisioning is a two-step, explicit operation performed by the project
-- owner (see README → "Creating the first administrator").
-- ============================================================================

create or replace function public.promote_to_admin(
  p_email text,
  p_role public.admin_role default 'admin',
  p_full_name text default null
)
returns public.admin_profiles
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_profile public.admin_profiles;
begin
  select u.id into v_user_id
  from auth.users u
  where lower(u.email) = lower(btrim(p_email))
  limit 1;

  if v_user_id is null then
    raise exception
      'No auth user exists for %. Invite or create the user in Supabase Auth first.',
      p_email
      using errcode = 'P0002';
  end if;

  insert into public.admin_profiles (id, email, role, full_name, is_active)
  values (v_user_id, lower(btrim(p_email)), p_role, nullif(btrim(coalesce(p_full_name, '')), ''), true)
  on conflict (id) do update
    set role = excluded.role,
        is_active = true,
        full_name = coalesce(excluded.full_name, public.admin_profiles.full_name)
  returning * into v_profile;

  perform public.record_audit(
    null, lower(btrim(p_email)), 'admin.promoted',
    'admin_profile', v_user_id::text,
    jsonb_build_object('role', p_role), null
  );

  return v_profile;
end;
$$;

comment on function public.promote_to_admin is
  'Grants administrator access to an existing Supabase Auth user. Run from the SQL editor or a trusted server context only.';

create or replace function public.revoke_admin(p_email text)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  update public.admin_profiles p
  set is_active = false
  where lower(p.email) = lower(btrim(p_email))
  returning p.id into v_id;

  if v_id is null then
    return false;
  end if;

  perform public.record_audit(
    null, lower(btrim(p_email)), 'admin.revoked',
    'admin_profile', v_id::text, '{}'::jsonb, null
  );

  return true;
end;
$$;

comment on function public.revoke_admin is
  'Deactivates an administrator. The auth user survives but loses every privilege immediately.';

-- ----------------------------------------------------------------------------
-- Login bookkeeping. Called by the server immediately after a successful
-- password exchange, with the service role.
-- ----------------------------------------------------------------------------

create or replace function public.record_admin_login(
  p_admin_id uuid,
  p_ip_hash text default null
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_email text;
begin
  update public.admin_profiles p
  set last_login_at = now()
  where p.id = p_admin_id and p.is_active
  returning p.email into v_email;

  if v_email is null then
    return;
  end if;

  perform public.record_audit(
    p_admin_id, v_email, 'admin.login', 'admin_profile', p_admin_id::text,
    '{}'::jsonb, p_ip_hash
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- Super-admin management of the administrator directory.
-- ----------------------------------------------------------------------------

create or replace function public.admin_set_admin_role(
  p_actor_id uuid,
  p_target_id uuid,
  p_role public.admin_role,
  p_is_active boolean default true,
  p_ip_hash text default null
)
returns public.admin_profiles
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_actor public.admin_profiles;
  v_target public.admin_profiles;
begin
  select * into v_actor
  from public.admin_profiles p
  where p.id = p_actor_id and p.is_active and p.role = 'super_admin';

  if v_actor.id is null then
    raise exception 'actor_not_authorised' using errcode = 'P0001';
  end if;

  if p_actor_id = p_target_id and (p_role <> 'super_admin' or not p_is_active) then
    -- A super admin must not be able to lock themselves out.
    raise exception 'cannot_demote_self' using errcode = 'P0001';
  end if;

  update public.admin_profiles p
  set role = p_role, is_active = p_is_active
  where p.id = p_target_id
  returning * into v_target;

  if v_target.id is null then
    raise exception 'admin_not_found' using errcode = 'P0002';
  end if;

  perform public.record_audit(
    p_actor_id, v_actor.email, 'admin.role_changed',
    'admin_profile', p_target_id::text,
    jsonb_build_object('role', p_role, 'is_active', p_is_active, 'target_email', v_target.email),
    p_ip_hash
  );

  return v_target;
end;
$$;

-- ----------------------------------------------------------------------------
-- Settings updates, audited.
-- ----------------------------------------------------------------------------

create or replace function public.admin_update_setting(
  p_actor_id uuid,
  p_key text,
  p_value jsonb,
  p_ip_hash text default null
)
returns public.system_settings
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_actor_email text;
  v_row public.system_settings;
  v_previous jsonb;
begin
  select p.email into v_actor_email
  from public.admin_profiles p
  where p.id = p_actor_id and p.is_active;

  if v_actor_email is null then
    raise exception 'actor_not_authorised' using errcode = 'P0001';
  end if;

  select s.value into v_previous from public.system_settings s where s.key = p_key;

  if v_previous is null and not exists (
    select 1 from public.system_settings s where s.key = p_key
  ) then
    raise exception 'unknown_setting' using errcode = 'P0002';
  end if;

  update public.system_settings s
  set value = p_value, updated_by = p_actor_id
  where s.key = p_key
  returning * into v_row;

  perform public.record_audit(
    p_actor_id, v_actor_email, 'settings.changed',
    'system_setting', p_key,
    jsonb_build_object('key', p_key, 'previous', v_previous, 'next', p_value),
    p_ip_hash
  );

  return v_row;
end;
$$;

-- ----------------------------------------------------------------------------
-- EXECUTE privileges: service_role only. None of these are reachable with the
-- anon key or with an ordinary authenticated session.
-- ----------------------------------------------------------------------------

do $$
declare
  fn text;
  privileged constant text[] := array[
    'public.promote_to_admin(text, public.admin_role, text)',
    'public.revoke_admin(text)',
    'public.record_admin_login(uuid, text)',
    'public.admin_set_admin_role(uuid, uuid, public.admin_role, boolean, text)',
    'public.admin_update_setting(uuid, text, jsonb, text)'
  ];
begin
  foreach fn in array privileged loop
    execute format('revoke all on function %s from public, anon, authenticated', fn);
    execute format('grant execute on function %s to service_role', fn);
  end loop;
end
$$;
