-- =============================================================================
-- IIUC Connect — suspending a member (D-064)
--
-- A suspended member has the status 'suspended'. Every rule that asks for a
-- verified status then refuses them by itself: search, lists, booking, applying,
-- joining and creating. Rules that ask only "is it yours?" do not, so those
-- tables get one more policy that shuts a suspended member out (section 4).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. The status
-- -----------------------------------------------------------------------------
create function private.is_suspended(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profiles p where p.id = p_user and p.verification_status = 'suspended');
$$;
revoke all on function private.is_suspended(uuid) from public;
grant execute on function private.is_suspended(uuid) to authenticated;

-- An unconfirmed account cannot be suspended: it can reach nothing, and confirming
-- the address must still be able to move it on.
create or replace function private.is_allowed_transition(
  p_from public.verification_status,
  p_to   public.verification_status
)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case p_from
    when 'unverified' then p_to in ('email_verified')
    when 'email_verified' then p_to in ('affiliation_pending', 'verified_student', 'suspended')
    when 'affiliation_pending' then p_to in ('verified_student', 'verified_alumni', 'email_verified', 'suspended')
    when 'verified_student' then p_to in ('verified_alumni', 'trusted_member', 'email_verified', 'suspended')
    when 'verified_alumni' then p_to in ('trusted_member', 'email_verified', 'suspended')
    when 'trusted_member' then p_to in ('verified_student', 'verified_alumni', 'email_verified', 'suspended')
    when 'suspended' then p_to in ('email_verified', 'verified_student', 'verified_alumni', 'trusted_member')
    else false
  end;
$$;

-- -----------------------------------------------------------------------------
-- 2. The record: append-only, and gone only with the member's own account
-- -----------------------------------------------------------------------------
create table public.suspensions (
  id             bigint generated always as identity primary key,
  user_id        uuid not null references public.profiles (id) on delete cascade,
  actor_id       uuid references public.profiles (id) on delete set null,
  action         text not null check (action in ('suspended', 'lifted')),
  reason         text not null check (char_length(reason) between 5 and 500),
  earlier_status public.verification_status not null,
  created_at     timestamptz not null default now()
);
comment on table public.suspensions is
  'Append-only. Written only by suspend_member and restore_member. earlier_status is what lifting returns to.';
create index suspensions_user_idx on public.suspensions (user_id, id);
create index suspensions_actor_idx on public.suspensions (actor_id);

create function private.suspensions_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' and not exists (select 1 from public.profiles p where p.id = old.user_id) then
    return old;
  end if;
  -- The only permitted UPDATE is a foreign key clearing a deleted admin.
  if tg_op = 'UPDATE' and new.actor_id is null
     and to_jsonb(new) - 'actor_id' = to_jsonb(old) - 'actor_id' then
    return new;
  end if;
  raise exception 'suspensions is append-only' using errcode = '42501';
end;
$$;
revoke all on function private.suspensions_guard() from public;
create trigger suspensions_no_update_delete
  before update or delete on public.suspensions
  for each row execute function private.suspensions_guard();
create trigger suspensions_no_truncate
  before truncate on public.suspensions
  for each statement execute function private.suspensions_guard();

revoke all on public.suspensions from anon, authenticated;
revoke update, delete, truncate on public.suspensions from service_role;
grant select on public.suspensions to authenticated;
alter table public.suspensions enable row level security;
create policy suspensions_select_admin on public.suspensions for select to authenticated
  using ((select private.is_admin()));

-- -----------------------------------------------------------------------------
-- 3. Mentoring requests: an admin's suspension may cancel them
-- -----------------------------------------------------------------------------
-- As before, plus: nobody can ask a suspended graduate. Their times stay, so they
-- come back when the suspension is lifted; members who once asked for one can
-- still see it, so hiding it is not enough.
create or replace function private.requests_before_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.mentor_slots%rowtype;
begin
  -- Lock the slot so two requests for it are decided one after the other.
  select * into s from public.mentor_slots where id = new.slot_id for update;
  if not found or s.status <> 'open' or s.starts_at < now() + interval '30 minutes' then
    raise exception 'that slot is not available' using errcode = '22023';
  end if;
  if s.mentor_id = new.mentee_id then
    raise exception 'you cannot request your own slot' using errcode = '22023';
  end if;
  if private.is_suspended(s.mentor_id)
     or not exists (select 1 from public.mentor_profiles mp
                     where mp.id = s.mentor_id and mp.accepting_requests) then
    raise exception 'this mentor is not taking requests' using errcode = '22023';
  end if;

  new.mentor_id    := s.mentor_id;
  new.status       := 'pending';
  new.meeting_url  := null;
  new.responded_at := null;
  new.expires_at   := least(now() + interval '72 hours', s.starts_at);
  return new;
end;
$$;

-- As before, plus v_suspended: either person is suspended, so anyone the policy
-- lets through (and suspend_member) may cancel.
create or replace function private.requests_before_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := (select auth.uid());
  s public.mentor_slots%rowtype;
  move text := old.status::text || '>' || new.status::text;
  v_suspended boolean;
begin
  if new.slot_id is distinct from old.slot_id
     or new.mentee_id is distinct from old.mentee_id
     or new.mentor_id is distinct from old.mentor_id
     or new.goal is distinct from old.goal
     or new.question_1 is distinct from old.question_1
     or new.question_2 is distinct from old.question_2
     or new.duration_minutes is distinct from old.duration_minutes then
    raise exception 'a request cannot be edited' using errcode = '22023';
  end if;

  if new.status = old.status then
    if new.meeting_url is distinct from old.meeting_url then
      raise exception 'the link can only change with the status' using errcode = '22023';
    end if;
    return new;
  end if;

  select * into s from public.mentor_slots where id = old.slot_id;
  v_suspended := private.is_suspended(old.mentor_id) or private.is_suspended(old.mentee_id);

  if move = 'pending>accepted' then
    if actor is distinct from old.mentor_id then
      raise exception 'only the mentor can accept' using errcode = '22023';
    end if;
    if old.expires_at <= now() then
      raise exception 'this request has expired' using errcode = '22023';
    end if;
    new.responded_at := now();
  elsif move = 'pending>declined' then
    if actor is distinct from old.mentor_id then
      raise exception 'only the mentor can decline' using errcode = '22023';
    end if;
    new.responded_at := now();
  elsif move = 'pending>cancelled' then
    if actor is distinct from old.mentee_id and not v_suspended then
      raise exception 'only the mentee can cancel a pending request' using errcode = '22023';
    end if;
    new.responded_at := now();
  elsif move = 'pending>expired' then
    -- Only the scheduled job (no signed-in user) may expire a request.
    if actor is not null or old.expires_at > now() then
      raise exception 'a request can only expire by the scheduled job after its time' using errcode = '22023';
    end if;
    new.responded_at := now();
  elsif move = 'accepted>cancelled' then
    if actor is distinct from old.mentor_id and actor is distinct from old.mentee_id and not v_suspended then
      raise exception 'only the mentor or mentee can cancel' using errcode = '22023';
    end if;
    if s.starts_at <= now() then
      raise exception 'a session that has started cannot be cancelled' using errcode = '22023';
    end if;
    new.meeting_url := null;
  else
    raise exception 'invalid request status change: % -> %', old.status, new.status
      using errcode = '22023';
  end if;

  return new;
end;
$$;

-- As before, except that a suspended person is never the one who is told.
create or replace function private.notify_request_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := (select auth.uid());
begin
  if new.status = old.status then
    return null;
  end if;
  case new.status
    when 'accepted' then perform private.notify(new.mentee_id, 'request_accepted', '/sessions');
    when 'declined' then perform private.notify(new.mentee_id, 'request_declined', '/sessions');
    when 'expired'  then perform private.notify(new.mentee_id, 'request_expired', '/sessions');
    when 'cancelled' then
      -- Tell the other side. A call with no signed-in user tells the mentee.
      if private.is_suspended(new.mentee_id)
         or (caller = new.mentee_id and not private.is_suspended(new.mentor_id)) then
        perform private.notify(new.mentor_id, 'request_cancelled', '/sessions');
      else
        perform private.notify(new.mentee_id, 'request_cancelled', '/sessions');
      end if;
    else null;
  end case;
  return null;
end;
$$;

-- -----------------------------------------------------------------------------
-- 4. Shut out, whatever the other policies say
-- -----------------------------------------------------------------------------
-- A restrictive policy is added to the others with "and". It also covers what is
-- their own (a request holds the other person's words, an application is read by
-- its poster), so while suspended they read only their profile, claims and notices.
do $$
declare
  t text;
begin
  foreach t in array array[
    'mentor_profiles', 'mentor_availability_rules', 'mentor_slots', 'mentorship_requests', 'sessions', 'session_feedback',
    'jobs', 'job_applications', 'events', 'event_links', 'event_decisions', 'event_attendees']
  loop
    execute format(
      'create policy %I on public.%I as restrictive for all to authenticated
         using (not (select private.is_suspended((select auth.uid()))))
         with check (not (select private.is_suspended((select auth.uid()))))',
      t || '_not_suspended', t);
  end loop;
end;
$$;

-- Their profile can be read and not changed: the name was checked, and the rule
-- that locks it asks for a verified status.
create policy profiles_update_not_suspended on public.profiles as restrictive for update to authenticated
  using (not (select private.is_suspended((select auth.uid()))));

-- ID documents and CVs: nothing up, nothing down.
create policy files_not_suspended on storage.objects as restrictive for all to authenticated
  using (not (select private.is_suspended((select auth.uid()))))
  with check (not (select private.is_suspended((select auth.uid()))));

-- A job posted or opened again in the same moment as the suspension: whoever comes
-- second sees what the first one did.
create or replace function private.jobs_after_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'active' then
    perform 1 from public.profiles p where p.id = new.poster_id for share;
    if private.is_suspended(new.poster_id) then
      raise exception 'the poster is suspended' using errcode = '42501';
    end if;
  end if;
  if (select count(*) from public.jobs j
       where j.poster_id = new.poster_id and j.status = 'active') > 10 then
    raise exception 'too many active jobs' using errcode = '54000';
  end if;
  return null;
end;
$$;

-- As before, except that a claim withdrawn by a suspension does not name the admin in
-- the member's own status log.
create or replace function private.verification_requests_after_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old_section text;
  v_before public.profiles%rowtype;
begin
  if old.status <> 'pending' or new.status = 'pending' then
    return new;
  end if;
  select p.* into v_before from public.profiles p where p.id = new.user_id for update;

  if new.status = 'approved' then
    perform private.transition_verification(
      new.user_id,
      case new.claimed_affiliation
        when 'student' then 'verified_student'::public.verification_status
        else 'verified_alumni'::public.verification_status
      end,
      new.reviewer_id, 'request:' || new.id::text, new.review_notes
    );

    -- Someone already verified only becomes a graduate. Their ID, batch and section
    -- stay as they are now, even if an admin corrected them while the claim waited.
    if v_before.verification_status = 'verified_student' then
      update public.profiles
         set affiliation     = new.claimed_affiliation,
             batch           = coalesce(batch, new.claimed_batch),
             graduation_year = coalesce(new.claimed_graduation_year, graduation_year)
       where id = new.user_id;
      update public.profile_private set student_id = new.claimed_student_id
       where user_id = new.user_id and student_id is null;
      return new;
    end if;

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
  elsif v_before.verification_status = 'affiliation_pending' then
    -- rejected or cancelled: back to a confirmed email, nothing else changes.
    perform private.transition_verification(
      new.user_id, 'email_verified',
      case when new.status = 'cancelled' and new.user_id is distinct from auth.uid() then null
           else coalesce(new.reviewer_id, auth.uid()) end,
      'request:' || new.id::text,
      case when new.status = 'rejected' then new.review_notes end
    );
  end if;

  return new;
end;
$$;

-- Nor can an organiser read which admin decided about their event. The app never asks.
revoke select on public.event_decisions from authenticated;
grant select (id, event_id, action, reason, created_at) on public.event_decisions to authenticated;

-- -----------------------------------------------------------------------------
-- 5. Suspending and lifting
-- -----------------------------------------------------------------------------
create function public.suspend_member(p_user uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := (select auth.uid());
  v_reason text := btrim(coalesce(p_reason, ''));
  v_status public.verification_status;
  v_role public.user_role;
  v_id bigint;
begin
  if not private.is_admin() then
    raise exception 'not for you' using errcode = '42501';
  end if;
  if p_user = v_me then
    raise exception 'not yourself' using errcode = '22023';
  end if;
  if char_length(v_reason) not between 5 and 500 then
    raise exception 'give a reason' using errcode = '22023';
  end if;

  -- Claims before the profile, the order in which a decision locks them.
  perform 1 from public.verification_requests r where r.user_id = p_user and r.status = 'pending' for update;
  select p.role, p.verification_status into v_role, v_status from public.profiles p where p.id = p_user for update;
  if not found then
    raise exception 'no such member' using errcode = 'P0002';
  end if;
  if v_role = 'admin' then
    raise exception 'not an admin' using errcode = '22023';
  end if;
  if v_status = 'suspended' then
    raise exception 'already suspended' using errcode = '22023';
  end if;
  if v_status = 'unverified' then
    raise exception 'email not confirmed' using errcode = '22023';
  end if;

  -- An open claim is withdrawn, which moves someone waiting back to a confirmed email.
  update public.verification_requests set status = 'cancelled' where user_id = p_user and status = 'pending';
  if v_status = 'affiliation_pending' then
    v_status := 'email_verified';
  end if;

  insert into public.suspensions (user_id, actor_id, action, reason, earlier_status)
  values (p_user, v_me, 'suspended', v_reason, v_status)
  returning id into v_id;
  -- Members read their own status log and their events' decisions, so neither names the
  -- admin; only the row above does.
  -- This also gives up their seats in coming events (profiles_after_group_change).
  perform private.transition_verification(p_user, 'suspended', null, 'suspension:' || v_id, null);

  -- The triggers free the time, cancel the session and tell the other person.
  update public.mentorship_requests r
     set status = 'cancelled'
    from public.mentor_slots s
   where s.id = r.slot_id
     and (r.mentee_id = p_user or r.mentor_id = p_user)
     and (r.status = 'pending' or (r.status = 'accepted' and s.starts_at > now()));

  update public.jobs set status = 'closed' where poster_id = p_user and status = 'active';

  with gone as (
    update public.events set status = 'cancelled'
     where organiser_id = p_user and status in ('waiting', 'approved') and ends_at > now()
    returning id
  )
  insert into public.event_decisions (event_id, action)
  select gone.id, 'cancelled' from gone;

  perform private.notify(p_user, 'account_suspended', '/verify');
end;
$$;

-- What was cancelled stays cancelled.
create function public.restore_member(p_user uuid, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := (select auth.uid());
  v_note text := btrim(coalesce(p_note, ''));
  v_status public.verification_status;
  v_earlier public.verification_status;
  v_id bigint;
begin
  if not private.is_admin() or p_user = v_me then
    raise exception 'not for you' using errcode = '42501';
  end if;
  if char_length(v_note) not between 5 and 500 then
    raise exception 'give a reason' using errcode = '22023';
  end if;
  select p.verification_status into v_status from public.profiles p where p.id = p_user for update;
  if not found then
    raise exception 'no such member' using errcode = 'P0002';
  end if;
  if v_status <> 'suspended' then
    raise exception 'not suspended' using errcode = '22023';
  end if;

  select x.earlier_status into strict v_earlier
    from public.suspensions x
   where x.user_id = p_user and x.action = 'suspended'
   order by x.id desc limit 1;
  insert into public.suspensions (user_id, actor_id, action, reason, earlier_status)
  values (p_user, v_me, 'lifted', v_note, v_earlier)
  returning id into v_id;
  perform private.transition_verification(p_user, v_earlier, null, 'suspension:' || v_id, null);

  -- The nightly job made them no times meanwhile.
  perform private.generate_slots(p_user);
  perform private.notify(p_user, 'account_restored', '/dashboard');
end;
$$;

-- What a suspended member may know: why and since when, not who.
create function public.my_suspension()
returns table (reason text, since timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select x.reason, x.created_at
    from public.suspensions x
   where x.user_id = (select auth.uid()) and x.action = 'suspended'
     and private.is_suspended((select auth.uid()))
   order by x.id desc limit 1;
$$;

revoke all on function public.suspend_member(uuid, text) from public, anon;
revoke all on function public.restore_member(uuid, text) from public, anon;
revoke all on function public.my_suspension() from public, anon;
grant execute on function public.suspend_member(uuid, text) to authenticated;
grant execute on function public.restore_member(uuid, text) to authenticated;
grant execute on function public.my_suspension() to authenticated;
