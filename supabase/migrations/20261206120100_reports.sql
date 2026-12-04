-- =============================================================================
-- IIUC Connect — reports, and an admin closing a job (D-064, D-066)
--
-- A verified member reports a member, a job or an event they can see. Only admins
-- read reports, and never one about themselves. The reported person is told nothing.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. The table
-- -----------------------------------------------------------------------------
create type public.report_kind as enum ('member', 'job', 'event');
create type public.report_reason as enum ('harassment', 'false_identity', 'spam', 'offensive', 'other');

create table public.reports (
  id           uuid primary key default gen_random_uuid(),
  reporter_id  uuid references public.profiles (id) on delete set null,
  reported_id  uuid not null references public.profiles (id) on delete cascade,
  kind         public.report_kind not null,
  target_id    uuid not null,
  reason       public.report_reason not null,
  note         text check (char_length(note) between 1 and 1000),
  snapshot     text not null,
  created_at   timestamptz not null default now(),
  closed_at    timestamptz,
  closed_by    uuid references public.profiles (id) on delete set null,
  closing_note text check (char_length(closing_note) between 5 and 500),

  constraint reports_other_needs_words check (reason <> 'other' or note is not null),
  constraint reports_closed_with_note check ((closed_at is null) = (closing_note is null))
);
comment on table public.reports is
  'Written only by send_report and close_report. reported_id is the member, the job''s poster or the event''s organiser.';
comment on column public.reports.target_id is
  'No foreign key: a poster may delete the job, and the report about it must stay.';
comment on column public.reports.snapshot is
  'What it said when it was reported; the first line is its name or title. The owner can change or delete the original.';
create unique index reports_one_open on public.reports (reporter_id, kind, target_id) where closed_at is null;
create index reports_reporter_idx on public.reports (reporter_id, created_at);
create index reports_reported_idx on public.reports (reported_id);
create index reports_closed_by_idx on public.reports (closed_by);

revoke all on public.reports from anon, authenticated;
grant select on public.reports to authenticated;
alter table public.reports enable row level security;
create policy reports_select_admin on public.reports for select to authenticated
  using ((select private.is_admin()) and reported_id <> (select auth.uid()));

-- -----------------------------------------------------------------------------
-- 2. Sending one
-- -----------------------------------------------------------------------------
-- Something that does not exist and something they cannot see are refused alike.
create function public.send_report(
  p_kind   public.report_kind,
  p_target uuid,
  p_reason public.report_reason,
  p_note   text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := (select auth.uid());
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_owner uuid;
  v_text text;
begin
  -- One at a time for each member, so two sent together cannot pass the limits.
  perform 1 from public.profiles p where p.id = v_me for no key update;
  if not private.is_verified() then
    raise exception 'not for you' using errcode = '42501';
  end if;
  if p_kind is null or p_reason is null then
    raise exception 'choose a reason' using errcode = '22023';
  end if;
  if char_length(v_note) > 1000 then
    raise exception 'too long' using errcode = '22023';
  end if;
  if p_reason = 'other' and v_note is null then
    raise exception 'say what is wrong' using errcode = '22023';
  end if;

  if p_kind = 'member' then
    -- Also someone hidden whom they deal with: they read each other's words there.
    select p.id, concat_ws(E'\n', p.full_name, p.headline, nullif(concat_ws(', ', p.job_title, p.company), ''), p.bio,
                           p.linkedin_url, p.portfolio_url, p.github_url,
                           (select m.bio from public.mentor_profiles m where m.id = p.id))
      into v_owner, v_text
      from public.profiles p
     where p.id = p_target
       and (p.id = v_me
            or (p.visibility <> 'private' and p.verification_status in ('verified_student', 'verified_alumni', 'trusted_member'))
            or exists (select 1 from public.mentorship_requests r
                        where (r.mentee_id = v_me and r.mentor_id = p.id) or (r.mentor_id = v_me and r.mentee_id = p.id))
            or exists (select 1 from public.job_applications a join public.jobs j on j.id = a.job_id
                        where (a.applicant_id = v_me and j.poster_id = p.id) or (j.poster_id = v_me and a.applicant_id = p.id)));
  elsif p_kind = 'job' then
    select j.poster_id, concat_ws(E'\n', j.title, concat_ws(', ', j.company, j.location), j.description)
      into v_owner, v_text
      from public.jobs j
     where j.id = p_target and (j.status = 'active' or j.poster_id = v_me);
  else
    -- An event outlives its organiser's account; then there is nobody to report.
    select e.organiser_id, concat_ws(E'\n', e.title, e.topic, e.speaker, e.place,
                                     (select l.url from public.event_links l where l.event_id = e.id), e.description)
      into v_owner, v_text
      from public.events e
     where e.id = p_target
       and e.organiser_id is not null
       and (e.organiser_id = v_me
            or (e.status in ('approved', 'cancelled') and e.approved_at is not null
                and (private.is_admin()
                     or private.in_audience(e.audience, e.department, e.batch, e.section_letter, e.section_gender))));
  end if;
  if v_owner is null then
    raise exception 'not for you' using errcode = '42501';
  end if;
  if v_owner = v_me then
    raise exception 'your own' using errcode = '22023';
  end if;
  if exists (select 1 from public.reports r
              where r.reporter_id = v_me and r.kind = p_kind and r.target_id = p_target and r.closed_at is null) then
    raise exception 'already reported' using errcode = '22023';
  end if;
  if (select count(*) from public.reports r
       where r.reporter_id = v_me and r.created_at > now() - interval '24 hours') >= 10 then
    raise exception 'too many reports' using errcode = '54000';
  end if;

  insert into public.reports (reporter_id, reported_id, kind, target_id, reason, note, snapshot)
  values (v_me, v_owner, p_kind, p_target, p_reason, v_note, v_text);
  perform private.alert_admins('report_waiting', '/admin/reports', v_owner, interval '1 hour');
end;
$$;

-- -----------------------------------------------------------------------------
-- 3. Closing one
-- -----------------------------------------------------------------------------
create function public.close_report(p_report uuid, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := (select auth.uid());
  v_note text := btrim(coalesce(p_note, ''));
  r public.reports%rowtype;
begin
  if not private.is_admin() then
    raise exception 'not for you' using errcode = '42501';
  end if;
  -- One about themselves is refused like one that does not exist.
  select * into r from public.reports x where x.id = p_report and x.reported_id <> v_me for update;
  if not found or r.reporter_id = v_me then
    raise exception 'not for you' using errcode = '42501';
  end if;
  if char_length(v_note) not between 5 and 500 then
    raise exception 'write a note' using errcode = '22023';
  end if;
  if r.closed_at is not null then
    raise exception 'already closed' using errcode = '22023';
  end if;
  update public.reports set closed_at = now(), closed_by = v_me, closing_note = v_note where id = p_report;
  perform private.notify(r.reporter_id, 'report_closed', '/notifications');
end;
$$;

-- -----------------------------------------------------------------------------
-- 4. An admin closes a job
-- -----------------------------------------------------------------------------
-- The poster reads the reason, not who wrote it. Both columns can only be set here:
-- members may update named columns of jobs, and these are not among them.
alter table public.jobs
  add column taken_down_at timestamptz,
  add column take_down_reason text check (char_length(take_down_reason) between 5 and 500),
  add constraint jobs_taken_down check (
    (taken_down_at is null) = (take_down_reason is null) and (taken_down_at is null or status = 'closed'));

-- Without this the check above would refuse it too, but not in words the app can use.
create function private.jobs_stay_down()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.taken_down_at is not null and new.status = 'active' then
    raise exception 'an admin closed this job' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function private.jobs_stay_down() from public;
create trigger jobs_stay_down
  before update of status on public.jobs
  for each row execute function private.jobs_stay_down();

create function public.take_down_job(p_job uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text := btrim(coalesce(p_reason, ''));
  j public.jobs%rowtype;
begin
  if not private.is_admin() then
    raise exception 'not for you' using errcode = '42501';
  end if;
  if char_length(v_reason) not between 5 and 500 then
    raise exception 'give a reason' using errcode = '22023';
  end if;
  select * into j from public.jobs x where x.id = p_job for update;
  if not found then
    raise exception 'no such job' using errcode = 'P0002';
  end if;
  if j.poster_id = (select auth.uid()) then
    raise exception 'your own' using errcode = '22023';
  end if;
  if j.taken_down_at is not null then
    raise exception 'already closed' using errcode = '22023';
  end if;
  -- Also one its poster closed, who could otherwise open it again.
  update public.jobs set status = 'closed', taken_down_at = now(), take_down_reason = v_reason where id = p_job;
  perform private.notify(j.poster_id, 'job_closed', '/jobs/' || p_job);
end;
$$;

revoke all on function public.send_report(public.report_kind, uuid, public.report_reason, text) from public, anon;
revoke all on function public.close_report(uuid, text) from public, anon;
revoke all on function public.take_down_job(uuid, text) from public, anon;
grant execute on function public.send_report(public.report_kind, uuid, public.report_reason, text) to authenticated;
grant execute on function public.close_report(uuid, text) to authenticated;
grant execute on function public.take_down_job(uuid, text) to authenticated;

-- -----------------------------------------------------------------------------
-- 5. Every day
-- -----------------------------------------------------------------------------
-- As before, plus reports that have waited. Each admin is asked only about reports
-- they can see and close.
create or replace function private.nudge_admins()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.verification_requests
              where status = 'pending' and created_at < now() - interval '12 hours') then
    perform private.alert_admins('verification_waiting', '/admin/verifications', null, interval '12 hours');
  end if;
  if exists (select 1 from public.events
              where status = 'waiting' and starts_at > now() and created_at < now() - interval '12 hours') then
    perform private.alert_admins('event_waiting', '/admin/events', null, interval '12 hours');
  end if;
  perform private.notify(p.id, 'report_waiting', '/admin/reports')
     from public.profiles p
    where p.role = 'admin'
      and exists (select 1 from public.reports r
                   where r.closed_at is null and r.created_at < now() - interval '12 hours'
                     and r.reported_id <> p.id and r.reporter_id is distinct from p.id)
      and not exists (select 1 from public.notifications n
                       where n.user_id = p.id and n.kind = 'report_waiting' and n.created_at > now() - interval '12 hours');
end;
$$;

create function private.delete_old_reports()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.reports where closed_at < now() - interval '12 months';
$$;
revoke all on function private.delete_old_reports() from public;
select cron.schedule('delete-old-reports', '10 21 * * *', 'select private.delete_old_reports()');
