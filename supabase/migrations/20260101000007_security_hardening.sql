-- ============================================================================
-- V1 SPOTTING — 0007 · Security review follow-ups
--
-- Re-applies admin_dashboard_stats so that BOTH the last-success and
-- last-attempt summaries strip `error_message`.
--
-- The stored text is already redacted before it is written, so this is not a
-- secret leak — it is consistency. One of the two paths was scrubbed and the
-- other was not, and an asymmetry like that is how a real leak eventually gets
-- introduced.
-- ============================================================================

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
    'last_attempt', (
      select to_jsonb(l) - 'error_message'
      from public.instagram_sync_logs l
      order by l.started_at desc
      limit 1
    )
  );
$$;

revoke all on function public.admin_dashboard_stats() from public, anon, authenticated;
grant execute on function public.admin_dashboard_stats() to service_role;
