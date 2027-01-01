-- Pin the search path of every trigger function, as Supabase's security advisor recommends.
alter function public.set_updated_at() set search_path = '';
alter function public.enforce_adult() set search_path = '';
alter function public.protect_audit() set search_path = '';

-- The website connects as the table owner. Supabase's public API roles get no access at all.
do $$ declare r text; begin
  foreach r in array array['anon','authenticated'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      execute format('revoke all on all tables in schema public from %I', r);
      execute format('revoke all on all sequences in schema public from %I', r);
      execute format('alter default privileges in schema public revoke all on tables from %I', r);
      execute format('alter default privileges in schema public revoke all on sequences from %I', r);
    end if;
  end loop;
end $$;

-- Foreign keys that were not covered by an index.
create index if not exists verifications_admin_idx on profile_verifications (admin_id);
create index if not exists shortlisted_target_idx on shortlisted_profiles (target_id);
create index if not exists views_viewer_idx on profile_views (viewer_id);
create index if not exists messages_sender_idx on messages (sender_id);
create index if not exists admin_sessions_admin_idx on admin_sessions (admin_id);
create index if not exists reports_reporter_idx on reports (reporter_id);
create index if not exists reports_reported_idx on reports (reported_id);
create index if not exists reports_resolver_idx on reports (resolved_by);
create index if not exists audit_admin_idx on audit_logs (admin_id);
create index if not exists audit_user_idx on audit_logs (user_id);
create index if not exists payments_plan_idx on payments (plan_code);
create index if not exists memberships_plan_idx on memberships (plan_code);
create index if not exists memberships_granted_idx on memberships (granted_by);
create index if not exists outbound_user_idx on outbound_messages (user_id);

-- Private photo bucket on Supabase. Skipped on an ordinary PostgreSQL database.
do $$ begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('member-photos', 'member-photos', false, 4194304, array['image/webp']) on conflict (id) do nothing;
  end if;
end $$;
