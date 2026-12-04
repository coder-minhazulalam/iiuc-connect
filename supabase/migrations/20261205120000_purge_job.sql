-- =============================================================================
-- IIUC Connect — the daily deletion of ID documents and CVs runs from the
-- database (D-063)
--
-- It was a Vercel route that needed two settings nobody had made, so it never
-- deleted anything. Now pg_cron calls the Edge Function purge-files once a day,
-- as it does for emails (D-062), and admins see a warning when it stops working.
-- What qualifies has not changed, but for one gap closed in section 2.
-- =============================================================================

-- 1. The secret ----------------------------------------------------------------
-- Only this job knows the secret, and only the function's own key may ask.
create function public.check_purge_secret(p_secret text)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from vault.decrypted_secrets s
                  where s.name = 'purge_job_secret' and s.decrypted_secret = p_secret) then
    raise exception 'wrong secret' using errcode = '42501';
  end if;
end;
$$;

-- 2. What is due, and what counts as deleted -------------------------------------
-- As before, except the last line: a file uploaded again at the path of a deleted
-- document belongs to nothing, and used to be skipped for ever.
create or replace function public.evidence_purge_candidates(
  p_retention_days integer default 30,
  p_limit integer default 100
)
returns table (path text, document_id uuid, reason text)
language sql
stable
set search_path = ''
as $$
  (select d.storage_path, d.id, 'retention'::text
     from public.verification_documents d
     join public.verification_requests r on r.id = d.request_id
    where d.purged_at is null
      and r.status <> 'pending'
      and r.decided_at < now() - make_interval(days => p_retention_days)
    order by r.decided_at
    limit p_limit)
  union all
  (select o.name, null::uuid, 'orphan'::text
     from storage.objects o
    where o.bucket_id = 'verification-documents'
      and o.created_at < now() - interval '1 day'
      and not exists (
        select 1 from public.verification_documents d where d.storage_path = o.name and d.purged_at is null
      )
    order by o.created_at
    limit p_limit);
$$;

-- The database now looks for itself: a document counts as deleted only when its
-- file is gone. A file removed by hand is settled too, instead of being retried
-- every day and taking a place in the batch.
create or replace function public.mark_evidence_purged(p_document_ids uuid[])
returns integer
language sql
set search_path = ''
as $$
  with marked as (
    update public.verification_documents d
       set purged_at = now()
     where d.id = any (p_document_ids)
       and d.purged_at is null
       and not exists (select 1 from storage.objects o
                        where o.bucket_id = 'verification-documents' and o.name = d.storage_path)
    returning 1
  )
  select count(*)::integer from marked;
$$;

-- 3. Knowing that it works ------------------------------------------------------
-- pg_net only queues a call, so the job list says "succeeded" even when the
-- function is missing or fails. The function therefore reports back when it has
-- finished, and admins are warned after two days without that.
create table private.purge_state (
  one     boolean primary key default true check (one),
  last_ok timestamptz not null default now()
);
insert into private.purge_state default values;
alter table private.purge_state enable row level security;
revoke all on private.purge_state from public, anon, authenticated, service_role;

create function public.purge_finished(p_secret text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.check_purge_secret(p_secret);
  update private.purge_state set last_ok = now() where one;
end;
$$;

create function public.purge_is_late()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_admin()
     and exists (select 1 from private.purge_state s where s.last_ok < now() - interval '2 days');
$$;

-- 4. The daily call ---------------------------------------------------------------
-- A day with nothing due counts as done.
create function private.run_purge_job(p_limit integer default 100)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
begin
  if not exists (select 1 from public.evidence_purge_candidates(30, 1))
     and not exists (select 1 from public.cv_purge_candidates(1)) then
    update private.purge_state set last_ok = now() where one;
    return;
  end if;
  select s.decrypted_secret into v_url from vault.decrypted_secrets s where s.name = 'purge_job_url';
  select s.decrypted_secret into v_secret from vault.decrypted_secrets s where s.name = 'purge_job_secret';
  if v_url is null or v_secret is null then
    raise exception 'files are due for deletion, but purge_job_url or purge_job_secret is missing from the vault';
  end if;
  perform net.http_post(
    url := v_url,
    body := jsonb_build_object('limit', p_limit),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-secret', v_secret),
    timeout_milliseconds := 60000);
end;
$$;

revoke all on function public.check_purge_secret(text) from public, anon, authenticated;
grant execute on function public.check_purge_secret(text) to service_role;
revoke all on function public.purge_finished(text) from public, anon, authenticated;
grant execute on function public.purge_finished(text) to service_role;
revoke all on function public.purge_is_late() from public, anon;
grant execute on function public.purge_is_late() to authenticated;
revoke all on function private.run_purge_job(integer) from public;

-- 20:30 UTC is 02:30 in Dhaka.
select cron.schedule('purge-files', '30 20 * * *', 'select private.run_purge_job()');
