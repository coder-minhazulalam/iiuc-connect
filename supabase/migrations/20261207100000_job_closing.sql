-- =============================================================================
-- IIUC Connect — a closing date on jobs (task C1)
-- A poster may give the last day on which applications are taken, in Dhaka.
-- After it, nobody can apply, and a scheduled job closes the post. Jobs without
-- a date behave as before.
-- =============================================================================

alter table public.jobs add column closes_on date;

grant insert (closes_on) on public.jobs to authenticated;
grant update (closes_on) on public.jobs to authenticated;

create function private.dhaka_today()
returns date
language sql
stable
set search_path = ''
as $$ select (now() at time zone 'Asia/Dhaka')::date $$;

-- A date that is set must lie between today and a year from now. Opening an old
-- job again drops a date that has passed, or the job would close at once.
create function private.jobs_check_closing()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.status = 'active' and old.status = 'closed'
     and new.closes_on is not distinct from old.closes_on
     and new.closes_on < private.dhaka_today() then
    new.closes_on := null;
  end if;
  if new.closes_on is not null
     and (tg_op = 'INSERT' or new.closes_on is distinct from old.closes_on)
     and new.closes_on not between private.dhaka_today() and private.dhaka_today() + 365 then
    raise exception 'the closing date must be between today and a year from now' using errcode = '22023';
  end if;
  return new;
end;
$$;

create trigger jobs_check_closing
  before insert or update on public.jobs
  for each row execute function private.jobs_check_closing();

-- As before, and the last day has not passed. The scheduled job below closes the
-- post a little later; this rule holds from midnight.
drop policy applications_insert on public.job_applications;
create policy applications_insert
  on public.job_applications for insert to authenticated
  with check (
    applicant_id = (select auth.uid())
    and (select private.is_verified())
    and exists (
      select 1 from public.jobs j
       where j.id = job_applications.job_id
         and j.status = 'active'
         and j.poster_id <> (select auth.uid())
         and (j.closes_on is null or j.closes_on >= (now() at time zone 'Asia/Dhaka')::date)
    )
  );

create function private.close_jobs()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare n integer;
begin
  update public.jobs set status = 'closed'
   where status = 'active' and closes_on < private.dhaka_today();
  get diagnostics n = row_count;
  return n;
end;
$$;

revoke all on function private.dhaka_today() from public;
revoke all on function private.jobs_check_closing() from public;
revoke all on function private.close_jobs() from public;
-- The trigger runs as the member who writes the job.
grant execute on function private.dhaka_today() to authenticated;

select cron.schedule('close-jobs', '5 * * * *', 'select private.close_jobs()');
