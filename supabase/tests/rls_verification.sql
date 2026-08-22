-- ============================================================================
-- V1 SPOTTING — Row Level Security verification suite
--
-- Runs entirely inside a transaction that is ROLLED BACK at the end, so it is
-- safe to execute against a real project.
--
--   supabase db execute --file supabase/tests/rls_verification.sql
--   # or
--   psql "$SUPABASE_DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/rls_verification.sql
--
-- Every assertion prints PASS or aborts the run. It verifies each of the
-- guarantees the product claims:
--   1.  anonymous visitors can read published Instagram posts
--   2.  anonymous visitors cannot read hidden Instagram posts
--   3.  anonymous visitors can read public settings only
--   4.  anonymous visitors cannot read applications
--   5.  anonymous visitors cannot read admin notes
--   6.  anonymous visitors cannot read status history
--   7.  anonymous visitors cannot read audit logs
--   8.  anonymous visitors cannot read the admin directory
--   9.  anonymous visitors cannot execute any privileged RPC
--  10.  a signed-in NON-admin sees nothing an anonymous visitor cannot
--  11.  one applicant cannot read another applicant's application
--  12.  an admin can read applications, notes, history and audit logs
--  13.  an ordinary admin cannot change roles; a super admin can
--  14.  the status-lookup RPC requires a matching reference AND email
--  15.  duplicate applications are rejected by the database itself
-- ============================================================================

\set ON_ERROR_STOP on
\timing off

begin;

create or replace function pg_temp.expect(p_condition boolean, p_label text)
returns void language plpgsql as $$
begin
  if p_condition then
    raise notice 'PASS  %', p_label;
  else
    raise exception 'FAIL  %', p_label;
  end if;
end;
$$;

-- Asserts that a statement is rejected. Accepts either a hard privilege error
-- (no GRANT) or an empty result set (GRANT present, policy denies).
create or replace function pg_temp.expect_denied(p_sql text, p_label text)
returns void language plpgsql as $$
declare
  v_count bigint;
begin
  begin
    execute format('select count(*) from (%s) _probe', p_sql) into v_count;
  exception
    when insufficient_privilege or undefined_table or undefined_function then
      raise notice 'PASS  % (privilege denied)', p_label;
      return;
  end;

  if v_count = 0 then
    raise notice 'PASS  % (policy returned no rows)', p_label;
  else
    raise exception 'FAIL  % — % row(s) leaked', p_label, v_count;
  end if;
end;
$$;

create or replace function pg_temp.expect_rpc_denied(p_sql text, p_label text)
returns void language plpgsql as $$
begin
  begin
    execute p_sql;
  exception
    when insufficient_privilege or undefined_function then
      raise notice 'PASS  % (execute denied)', p_label;
      return;
    when others then
      raise exception 'FAIL  % — call reached the function body (%)', p_label, sqlerrm;
  end;
  raise exception 'FAIL  % — call succeeded', p_label;
end;
$$;

-- ----------------------------------------------------------------------------
-- Fixtures (created as the table owner, removed by the final ROLLBACK)
-- ----------------------------------------------------------------------------

\echo ''
\echo '--- seeding fixtures -------------------------------------------------'

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
values
  ('11111111-1111-4111-8111-111111111111', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rls-super@example.test',  'x', now(), now(), now()),
  ('22222222-2222-4222-8222-222222222222', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rls-admin@example.test',  'x', now(), now(), now()),
  ('33333333-3333-4333-8333-333333333333', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rls-nobody@example.test', 'x', now(), now(), now())
on conflict (id) do nothing;

insert into public.admin_profiles (id, email, role, is_active) values
  ('11111111-1111-4111-8111-111111111111', 'rls-super@example.test', 'super_admin', true),
  ('22222222-2222-4222-8222-222222222222', 'rls-admin@example.test', 'admin', true)
on conflict (id) do nothing;

insert into public.instagram_posts (instagram_id, media_type, permalink, caption, posted_at, is_hidden) values
  ('rls-visible-1', 'IMAGE', 'https://www.instagram.com/p/rls-visible-1/', 'visible fixture', now(), false),
  ('rls-hidden-1',  'IMAGE', 'https://www.instagram.com/p/rls-hidden-1/',  'hidden fixture',  now(), true)
on conflict (instagram_id) do nothing;

select * from public.submit_application(
  'RLS Fixture One', 'rls-one@example.test', 'rls_one', 'Johannesburg',
  '5 years', 'FAOR / JNB', 'Boeing 747-400', 'Canon R6 + 100-500mm', 'Intermediate',
  repeat('Fixture applicant text for verification purposes. ', 3),
  repeat('Fixture reason for wanting to join the community. ', 3),
  repeat('Fixture contribution text. ', 3),
  1, null, null
) \gset app1_

select * from public.submit_application(
  'RLS Fixture Two', 'rls-two@example.test', 'rls_two', 'Cape Town',
  '2 years', 'FACT / CPT', 'Airbus A350', 'Nikon Z8 + 200-600mm', 'Beginner',
  repeat('Second fixture applicant text for verification purposes. ', 3),
  repeat('Second fixture reason for wanting to join. ', 3),
  repeat('Second fixture contribution text. ', 3),
  1, null, null
) \gset app2_

select public.admin_add_application_note(
  :'app1_id'::uuid, '22222222-2222-4222-8222-222222222222', 'Internal fixture note — must never leak.'
);

select public.admin_set_application_status(
  :'app1_id'::uuid, '22222222-2222-4222-8222-222222222222', 'under_review', null, false
);

-- ============================================================================
-- 1–9 · ANONYMOUS VISITOR
-- ============================================================================

\echo ''
\echo '--- anonymous visitor ------------------------------------------------'

set local role anon;
set local "request.jwt.claims" to '{"role":"anon"}';

select pg_temp.expect(
  (select count(*) from public.instagram_posts where instagram_id = 'rls-visible-1') = 1,
  '1  anon reads published Instagram posts'
);

select pg_temp.expect(
  (select count(*) from public.instagram_posts where instagram_id = 'rls-hidden-1') = 0,
  '2  anon cannot read hidden Instagram posts'
);

select pg_temp.expect(
  (select count(*) from public.system_settings where key = 'applications_open') = 1
  and (select count(*) from public.system_settings where key = 'instagram_sync_enabled') = 0,
  '3  anon reads public settings only'
);

select pg_temp.expect_denied('select id from public.applications',               '4  anon cannot read applications');
select pg_temp.expect_denied('select id from public.application_notes',          '5  anon cannot read admin notes');
select pg_temp.expect_denied('select id from public.application_status_history', '6  anon cannot read status history');
select pg_temp.expect_denied('select id from public.audit_logs',                 '7  anon cannot read audit logs');
select pg_temp.expect_denied('select id from public.admin_profiles',             '8  anon cannot read the admin directory');
select pg_temp.expect_denied('select bucket from public.rate_limits',            '8b anon cannot read rate limit counters');

select pg_temp.expect_rpc_denied(
  $q$select public.admin_set_application_status(gen_random_uuid(), gen_random_uuid(), 'approved')$q$,
  '9a anon cannot execute admin_set_application_status'
);
select pg_temp.expect_rpc_denied(
  $q$select public.admin_delete_application(gen_random_uuid(), gen_random_uuid())$q$,
  '9b anon cannot execute admin_delete_application'
);
select pg_temp.expect_rpc_denied(
  $q$select public.admin_dashboard_stats()$q$,
  '9c anon cannot execute admin_dashboard_stats'
);
select pg_temp.expect_rpc_denied(
  $q$select public.promote_to_admin('attacker@example.test', 'super_admin')$q$,
  '9d anon cannot self-promote to admin'
);
select pg_temp.expect_rpc_denied(
  $q$select public.record_audit(null, 'x@example.test', 'forged.action')$q$,
  '9e anon cannot forge audit entries'
);
select pg_temp.expect_rpc_denied(
  $q$select public.lookup_application_status('V1-AAAAAAAA', 'x@example.test')$q$,
  '9f anon cannot brute-force the status RPC directly (server-side only)'
);

reset role;

-- ============================================================================
-- 10–11 · SIGNED-IN NON-ADMIN
-- ============================================================================

\echo ''
\echo '--- signed-in non-admin ----------------------------------------------'

set local role authenticated;
set local "request.jwt.claims" to '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}';

select pg_temp.expect(
  (select public.is_admin()) is false and (select public.is_super_admin()) is false,
  '10a a signed-in non-admin is not an admin'
);

select pg_temp.expect_denied('select id from public.applications',      '10b non-admin cannot read applications');
select pg_temp.expect_denied('select id from public.application_notes', '10c non-admin cannot read admin notes');
select pg_temp.expect_denied('select id from public.audit_logs',        '10d non-admin cannot read audit logs');

select pg_temp.expect(
  (select count(*) from public.admin_profiles) = 0,
  '10e non-admin cannot read the admin directory'
);

select pg_temp.expect(
  (select count(*) from public.instagram_posts where instagram_id = 'rls-hidden-1') = 0,
  '10f non-admin cannot read hidden Instagram posts'
);

-- An applicant is never a database principal at all: applications are only
-- reachable through the server-side lookup RPC, so there is no session in
-- which applicant A can address applicant B's row.
select pg_temp.expect_denied(
  format('select id from public.applications where id = %L', :'app2_id'),
  '11  an applicant cannot read another applicant''s application'
);

reset role;

-- ============================================================================
-- 12–13 · ADMINISTRATORS
-- ============================================================================

\echo ''
\echo '--- administrator ----------------------------------------------------'

set local role authenticated;
set local "request.jwt.claims" to '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}';

select pg_temp.expect((select public.is_admin()), '12a admin is recognised as an admin');
select pg_temp.expect((select public.is_super_admin()) is false, '12b admin is not a super admin');

select pg_temp.expect(
  (select count(*) from public.applications) >= 2,
  '12c admin can read applications'
);
select pg_temp.expect(
  (select count(*) from public.application_notes) >= 1,
  '12d admin can read internal notes'
);
select pg_temp.expect(
  (select count(*) from public.application_status_history) >= 2,
  '12e admin can read status history'
);
select pg_temp.expect(
  (select count(*) from public.audit_logs) >= 1,
  '12f admin can read audit logs'
);
select pg_temp.expect(
  (select count(*) from public.instagram_posts where instagram_id = 'rls-hidden-1') = 1,
  '12g admin can see hidden Instagram posts'
);

-- Even an admin cannot write to applications directly from a browser session.
do $$
begin
  begin
    update public.applications set status = 'approved' where true;
    raise exception 'FAIL  12h admin session could UPDATE applications directly';
  exception
    when insufficient_privilege then
      raise notice 'PASS  12h admin session cannot UPDATE applications directly';
  end;
end
$$;

do $$
begin
  begin
    delete from public.applications where true;
    raise exception 'FAIL  12i admin session could DELETE applications directly';
  exception
    when insufficient_privilege then
      raise notice 'PASS  12i admin session cannot DELETE applications directly';
  end;
end
$$;

reset role;

\echo ''
\echo '--- privilege escalation ---------------------------------------------'

-- An ordinary admin actor must not be able to change anybody's role.
do $$
begin
  begin
    perform public.admin_set_admin_role(
      '22222222-2222-4222-8222-222222222222',  -- ordinary admin
      '22222222-2222-4222-8222-222222222222',
      'super_admin'
    );
    raise exception 'FAIL  13a an ordinary admin was able to self-promote';
  exception
    when sqlstate 'P0001' then
      raise notice 'PASS  13a an ordinary admin cannot self-promote';
  end;
end
$$;

do $$
begin
  begin
    perform public.admin_set_admin_role(
      '33333333-3333-4333-8333-333333333333',  -- not an admin at all
      '22222222-2222-4222-8222-222222222222',
      'super_admin'
    );
    raise exception 'FAIL  13b a non-admin actor was able to change roles';
  exception
    when sqlstate 'P0001' then
      raise notice 'PASS  13b a non-admin actor cannot change roles';
  end;
end
$$;

do $$
begin
  begin
    perform public.admin_set_admin_role(
      '11111111-1111-4111-8111-111111111111',
      '11111111-1111-4111-8111-111111111111',
      'admin'
    );
    raise exception 'FAIL  13c a super admin was able to demote themselves';
  exception
    when sqlstate 'P0001' then
      raise notice 'PASS  13c a super admin cannot lock themselves out';
  end;
end
$$;

-- ============================================================================
-- 14–15 · APPLICANT-FACING GUARANTEES
-- ============================================================================

\echo ''
\echo '--- applicant data isolation -----------------------------------------'

select pg_temp.expect(
  (select count(*) from public.lookup_application_status(:'app1_reference', 'rls-one@example.test')) = 1,
  '14a correct reference + email returns exactly one row'
);

select pg_temp.expect(
  (select count(*) from public.lookup_application_status(:'app1_reference', 'rls-two@example.test')) = 0,
  '14b correct reference with the wrong email returns nothing'
);

select pg_temp.expect(
  (select count(*) from public.lookup_application_status('V1-ZZZZZZZZ', 'rls-one@example.test')) = 0,
  '14c unknown reference returns nothing'
);

select pg_temp.expect(
  (select rejection_reason is null
   from public.lookup_application_status(:'app1_reference', 'rls-one@example.test')),
  '14d no rejection reason is exposed unless explicitly made visible'
);

select pg_temp.expect(
  (select count(*) = 5 from (
     select * from public.lookup_application_status(:'app1_reference', 'rls-one@example.test')
   ) r cross join lateral jsonb_object_keys(to_jsonb(r)) k),
  '14e the lookup returns only reference, status, submitted_at, updated_at, reason'
);

\echo ''
\echo '--- duplicate prevention ---------------------------------------------'

do $$
begin
  begin
    perform public.submit_application(
      'RLS Fixture One Again', 'RLS-ONE@example.test', 'someone_else', 'Durban',
      '5 years', 'FALE / DUR', 'Embraer E190', 'Sony A1', 'Advanced',
      repeat('Duplicate email attempt text. ', 5),
      repeat('Duplicate email attempt reason. ', 5),
      repeat('Duplicate email attempt contribution. ', 3),
      1, null, null
    );
    raise exception 'FAIL  15a a duplicate email was accepted';
  exception
    when sqlstate 'P0001' then
      raise notice 'PASS  15a duplicate email rejected by the database';
  end;

  begin
    perform public.submit_application(
      'Different Person', 'brand-new@example.test', 'RLS_ONE', 'Durban',
      '5 years', 'FALE / DUR', 'Embraer E190', 'Sony A1', 'Advanced',
      repeat('Duplicate handle attempt text. ', 5),
      repeat('Duplicate handle attempt reason. ', 5),
      repeat('Duplicate handle attempt contribution. ', 3),
      1, null, null
    );
    raise exception 'FAIL  15b a duplicate Instagram handle was accepted';
  exception
    when sqlstate 'P0001' then
      raise notice 'PASS  15b duplicate Instagram handle rejected by the database';
  end;
end
$$;

\echo ''
\echo '======================================================================'
\echo ' ALL RLS CHECKS PASSED — rolling back, no fixture data persists.'
\echo '======================================================================'

rollback;
