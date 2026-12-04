-- =============================================================================
-- IIUC Connect — the daily deletion of ID documents and CVs runs from the
-- database (D-063)
--
-- It was a Vercel route that needed two settings nobody had made, so it never
-- deleted anything. Now pg_cron calls the Edge Function purge-files once a day,
-- as it does for emails (D-062). What qualifies has not changed: see
-- evidence_purge_candidates and cv_purge_candidates.
-- =============================================================================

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

-- Files due and no settings is an error, so that cron.job_run_details shows a
-- failed job rather than a quiet one.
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
revoke all on function private.run_purge_job(integer) from public;

-- 20:30 UTC is 02:30 in Dhaka.
select cron.schedule('purge-files', '30 20 * * *', 'select private.run_purge_job()');
