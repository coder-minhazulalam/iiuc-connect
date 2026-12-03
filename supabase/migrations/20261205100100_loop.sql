-- =============================================================================
-- IIUC Connect — closing the loop (D-062)
--   1. Members hear the result of a verification; admins hear what is waiting.
--   2. Sessions: reminders, either side can say how it went, and one nobody
--      closes is closed after 3 days.
--   3. A verified student can become a graduate and stays verified meanwhile.
--   4. An email queue that a Supabase Edge Function empties (send-emails).
-- A notice still holds only a kind and a link: no names, nothing anyone typed.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Verification results and admin alerts
-- -----------------------------------------------------------------------------
create function private.notify_verification_decision()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.status = 'pending' and new.status = 'approved' then
    perform private.notify(new.user_id, 'verification_approved', '/verify');
  elsif old.status = 'pending' and new.status = 'rejected' then
    perform private.notify(new.user_id, 'verification_rejected', '/verify');
  end if;
  return null;
end;
$$;

create trigger notify_verification_decision
  after update of status on public.verification_requests
  for each row execute function private.notify_verification_decision();

-- One alert per admin for each kind within p_gap, so sending and withdrawing a
-- claim over and over cannot fill an admin's mailbox.
create function private.alert_admins(p_kind public.notification_kind, p_link text, p_except uuid, p_gap interval)
returns void
language sql
security definer
set search_path = ''
as $$
  select private.notify(p.id, p_kind, p_link)
    from public.profiles p
   where p.role = 'admin'
     and p.id is distinct from p_except
     and not exists (select 1 from public.notifications n
                      where n.user_id = p.id and n.kind = p_kind and n.created_at > now() - p_gap);
$$;

create function private.alert_waiting_claim()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.alert_admins('verification_waiting', '/admin/verifications', new.user_id, interval '1 hour');
  return null;
end;
$$;

create function private.alert_waiting_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.alert_admins('event_waiting', '/admin/events', new.organiser_id, interval '1 hour');
  return null;
end;
$$;

create trigger alert_waiting_claim
  after insert on public.verification_requests
  for each row when (new.status = 'pending')
  execute function private.alert_waiting_claim();
create trigger alert_waiting_event
  after insert on public.events
  for each row when (new.status = 'waiting')
  execute function private.alert_waiting_event();

-- Once a day, while something has waited over 12 hours. It also covers a claim
-- that arrived inside another's hour.
create function private.nudge_admins()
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
end;
$$;

-- -----------------------------------------------------------------------------
-- 2. Sessions
-- -----------------------------------------------------------------------------
-- closed_by is null when the job closed it, so a count can tell those apart.
alter table public.sessions
  add column closed_by         uuid references public.profiles (id) on delete set null,
  add column reminded_day_at   timestamptz,
  add column reminded_soon_at  timestamptz,
  add column asked_at          timestamptz;
create index sessions_closed_by_idx on public.sessions (closed_by);
create index sessions_scheduled_idx on public.sessions (starts_at) where status = 'scheduled';

-- Until now only a mentor could close one.
update public.sessions set closed_by = mentor_id where status in ('completed', 'no_show');

create or replace function private.sessions_before_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.request_id is distinct from old.request_id
     or new.mentor_id is distinct from old.mentor_id
     or new.mentee_id is distinct from old.mentee_id
     or new.starts_at is distinct from old.starts_at
     or new.duration_minutes is distinct from old.duration_minutes
     or new.meeting_url is distinct from old.meeting_url
     or new.outcome_at is distinct from old.outcome_at
     -- Cleared only by the foreign key, when that account is deleted.
     or (new.closed_by is not null and new.closed_by is distinct from old.closed_by) then
    raise exception 'a session cannot be edited' using errcode = '22023';
  end if;

  if new.status = old.status then
    return new;
  end if;

  if old.status = 'scheduled' and new.status in ('completed', 'no_show') then
    if now() < old.starts_at + (old.duration_minutes || ' minutes')::interval then
      raise exception 'a session can be closed only after it ends' using errcode = '22023';
    end if;
    new.outcome_at := now();
    new.closed_by  := (select auth.uid());
  elsif old.status = 'scheduled' and new.status = 'cancelled' then
    null;
  else
    raise exception 'invalid session status change: % -> %', old.status, new.status
      using errcode = '22023';
  end if;
  return new;
end;
$$;

-- Either person says how it went. The first answer stands.
drop policy sessions_update on public.sessions;
create policy sessions_update
  on public.sessions for update to authenticated
  using ((mentor_id = (select auth.uid()) or mentee_id = (select auth.uid())) and status = 'scheduled')
  with check ((mentor_id = (select auth.uid()) or mentee_id = (select auth.uid())) and status in ('completed', 'no_show'));

-- The day before, within the hour, and once it has ended. A session booked after
-- a reminder's time does not get that reminder: the answer itself said when.
create function private.remind_sessions()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  s record;
begin
  for s in
    update public.sessions set reminded_day_at = now()
     where status = 'scheduled' and reminded_day_at is null
       and starts_at > now() + interval '1 hour' and starts_at <= now() + interval '24 hours'
       and created_at < starts_at - interval '24 hours'
    returning mentor_id, mentee_id
  loop
    perform private.notify(s.mentor_id, 'session_reminder', '/sessions');
    perform private.notify(s.mentee_id, 'session_reminder', '/sessions');
  end loop;

  for s in
    update public.sessions set reminded_soon_at = now()
     where status = 'scheduled' and reminded_soon_at is null
       and starts_at > now() and starts_at <= now() + interval '1 hour'
       and created_at < starts_at - interval '1 hour'
    returning mentor_id, mentee_id
  loop
    perform private.notify(s.mentor_id, 'session_soon', '/sessions');
    perform private.notify(s.mentee_id, 'session_soon', '/sessions');
  end loop;

  for s in
    update public.sessions set asked_at = now()
     where status = 'scheduled' and asked_at is null
       and starts_at + duration_minutes * interval '1 minute' <= now()
    returning mentor_id, mentee_id
  loop
    perform private.notify(s.mentor_id, 'session_ended', '/sessions');
    perform private.notify(s.mentee_id, 'session_ended', '/sessions');
  end loop;
end;
$$;

create function private.close_sessions()
returns void
language sql
security definer
set search_path = ''
as $$
  update public.sessions set status = 'completed'
   where status = 'scheduled'
     and starts_at + duration_minutes * interval '1 minute' <= now() - interval '3 days';
$$;

-- -----------------------------------------------------------------------------
-- 3. A verified student becomes a graduate
-- -----------------------------------------------------------------------------
-- The claim leaves their status alone until an admin approves it. Their student
-- ID and batch were checked once and cannot be swapped on the way.
create or replace function private.verification_requests_after_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status public.verification_status;
  v_batch text;
  v_student_id text;
begin
  select p.verification_status, p.batch into v_status, v_batch
    from public.profiles p where p.id = new.user_id for update;

  if v_status = 'verified_student' and new.claimed_affiliation = 'alumni' then
    select pp.student_id into v_student_id from public.profile_private pp where pp.user_id = new.user_id;
    if coalesce(v_student_id, new.claimed_student_id) is distinct from new.claimed_student_id
       or coalesce(v_batch, new.claimed_batch) is distinct from new.claimed_batch then
      raise exception 'a verified student keeps their student ID and batch' using errcode = '22023';
    end if;
    return new;
  end if;

  perform private.transition_verification(
    new.user_id, 'affiliation_pending', new.user_id,
    'request:' || new.id::text, null
  );
  return new;
end;
$$;

-- As before, except that a refused or withdrawn claim only moves back someone
-- who was waiting: a verified student stays verified.
create or replace function private.verification_requests_after_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old_section text;
begin
  if old.status <> 'pending' or new.status = 'pending' then
    return new;
  end if;

  if new.status = 'approved' then
    perform private.transition_verification(
      new.user_id,
      case new.claimed_affiliation
        when 'student' then 'verified_student'::public.verification_status
        else 'verified_alumni'::public.verification_status
      end,
      new.reviewer_id, 'request:' || new.id::text, new.review_notes
    );

    update public.profiles
       set affiliation     = new.claimed_affiliation,
           department      = new.claimed_department,
           batch           = new.claimed_batch,
           graduation_year = coalesce(new.claimed_graduation_year, graduation_year)
     where id = new.user_id;

    -- Raises unique_violation when another member already holds this ID, which
    -- rolls the whole approval back and tells the admin why.
    update public.profile_private
       set student_id = new.claimed_student_id
     where user_id = new.user_id;

    if not private.place_from_directory(new.user_id, new.reviewer_id, 'approval') then
      -- Approved again with an ID the directory lacks: an old section must not stay.
      delete from public.member_sections ms where ms.user_id = new.user_id
      returning ms.section_letter || ms.section_gender into v_old_section;
      if v_old_section is not null then
        insert into public.placement_events (user_id, actor_id, cause, old_batch, new_batch, old_section)
        values (new.user_id, new.reviewer_id, 'approval', new.claimed_batch, new.claimed_batch, v_old_section);
      end if;
    end if;
  elsif (select p.verification_status from public.profiles p where p.id = new.user_id) = 'affiliation_pending' then
    -- rejected or cancelled: back to a confirmed email, nothing else changes.
    perform private.transition_verification(
      new.user_id, 'email_verified',
      coalesce(new.reviewer_id, auth.uid()),
      'request:' || new.id::text,
      case when new.status = 'rejected' then new.review_notes end
    );
  end if;

  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- 4. The email queue
-- -----------------------------------------------------------------------------
-- The function that sends is told nothing but these rows. Two Vault secrets set
-- by hand on a hosted project switch the job on (README, "Email"): without them
-- it does nothing, so a copy of this database never emails anyone.
create extension if not exists pg_net with schema extensions;

alter table public.notifications
  add column email_claimed_at timestamptz,
  add column email_attempts   smallint not null default 0;
create index notifications_claimed_idx on public.notifications (email_claimed_at) where email_claimed_at is not null;

-- Unread notices of the last two days for real, confirmed addresses. Demo and
-- test people use reserved domains and are never emailed: a mailbox that bounces
-- would harm the same Gmail account that sends the sign-up emails. A notice for a
-- whole batch or section stays in the app (D-061).
create function private.emails_due()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select n.id
    from public.notifications n
    join auth.users u on u.id = n.user_id
   where n.emailed_at is null
     and n.read_at is null
     and n.email_attempts < 3
     and (n.email_claimed_at is null or n.email_claimed_at < now() - interval '15 minutes')
     and n.created_at > now() - interval '2 days'
     and n.kind <> 'event_new'
     and u.email_confirmed_at is not null
     and u.deleted_at is null
     and (u.banned_until is null or u.banned_until < now())
     and u.email !~* '(\.|@)(invalid|test|example|localhost)$'
     and u.email !~* '(\.|@)example\.(com|org|net)$'
   order by n.created_at;
$$;

create function private.check_email_secret(p_secret text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from vault.decrypted_secrets s
                  where s.name = 'email_job_secret' and s.decrypted_secret = p_secret) then
    raise exception 'wrong secret' using errcode = '42501';
  end if;
end;
$$;

-- Hands out a batch and marks it taken in one step, so two runs cannot send the
-- same email. At most 200 in 24 hours: Gmail allows about 500, and sign-up and
-- password emails need the rest.
create function public.claim_emails(p_secret text, p_limit integer default 20)
returns table (id uuid, email text, kind public.notification_kind, link text)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_room integer;
begin
  perform private.check_email_secret(p_secret);
  perform pg_advisory_xact_lock(hashtext('claim_emails'));
  select 200 - count(*) into v_room from public.notifications n where n.email_claimed_at > now() - interval '24 hours';
  if v_room <= 0 then
    return;
  end if;
  return query
    with taken as (
      update public.notifications n
         set email_claimed_at = now(), email_attempts = n.email_attempts + 1
       where n.id in (select d from private.emails_due() d limit least(greatest(p_limit, 0), v_room))
      returning n.id, n.user_id, n.kind, n.link
    )
    select t.id, u.email::text, t.kind, t.link from taken t join auth.users u on u.id = t.user_id;
end;
$$;

create function public.mark_emailed(p_secret text, p_ids uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.check_email_secret(p_secret);
  update public.notifications set emailed_at = now() where id = any (p_ids);
end;
$$;

create function private.run_email_job()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
begin
  select s.decrypted_secret into v_url from vault.decrypted_secrets s where s.name = 'email_job_url';
  select s.decrypted_secret into v_secret from vault.decrypted_secrets s where s.name = 'email_job_secret';
  if v_url is null or v_secret is null or not exists (select 1 from private.emails_due()) then
    return;
  end if;
  perform net.http_post(
    url := v_url,
    body := '{}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-secret', v_secret),
    timeout_milliseconds := 60000);
end;
$$;

-- -----------------------------------------------------------------------------
-- 5. Privileges and scheduled jobs (times are UTC; 03:00 is 09:00 in Dhaka)
-- -----------------------------------------------------------------------------
revoke all on function private.notify_verification_decision() from public;
revoke all on function private.alert_admins(public.notification_kind, text, uuid, interval) from public;
revoke all on function private.alert_waiting_claim() from public;
revoke all on function private.alert_waiting_event() from public;
revoke all on function private.nudge_admins() from public;
revoke all on function private.remind_sessions() from public;
revoke all on function private.close_sessions() from public;
revoke all on function private.emails_due() from public;
revoke all on function private.check_email_secret(text) from public;
revoke all on function private.run_email_job() from public;
revoke all on function public.claim_emails(text, integer) from public, anon, authenticated;
revoke all on function public.mark_emailed(text, uuid[]) from public, anon, authenticated;
grant execute on function public.claim_emails(text, integer) to service_role;
grant execute on function public.mark_emailed(text, uuid[]) to service_role;

select cron.schedule('remind-sessions', '*/5 * * * *', 'select private.remind_sessions()');
select cron.schedule('close-sessions', '20 * * * *', 'select private.close_sessions()');
select cron.schedule('nudge-admins', '0 3 * * *', 'select private.nudge_admins()');
select cron.schedule('send-emails', '*/5 * * * *', 'select private.run_email_job()');
