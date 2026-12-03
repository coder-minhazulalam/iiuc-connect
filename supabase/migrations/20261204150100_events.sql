-- =============================================================================
-- IIUC Connect — events and workshops (D-061)
--
-- Any verified member creates an event for all of CSE, their batch or their
-- section; an admin approves it before its audience sees it. Members only read
-- these tables: every change goes through a function that checks its caller and
-- locks the event first, so the limits, the last seat and the waiting list are
-- decided in one place. Error messages are read by lib/events/messages.ts.
-- =============================================================================
create type public.event_type as enum ('gathering', 'workshop', 'other');
create type public.event_status as enum ('waiting', 'approved', 'rejected', 'expired', 'cancelled');
create type public.attendance_state as enum ('going', 'waiting');

-- -----------------------------------------------------------------------------
-- 1. Tables
-- -----------------------------------------------------------------------------
create table public.events (
  id             uuid primary key default gen_random_uuid(),
  organiser_id   uuid references public.profiles (id) on delete set null,
  type           public.event_type not null,
  title          text not null check (char_length(btrim(title)) between 3 and 120),
  description    text not null check (char_length(btrim(description)) between 20 and 3000),
  topic          text check (char_length(btrim(topic)) between 2 and 120),
  speaker        text check (char_length(btrim(speaker)) between 2 and 120),
  starts_at      timestamptz not null,
  ends_at        timestamptz not null,
  place          text check (char_length(btrim(place)) between 1 and 200),
  online         boolean not null,
  seats          integer check (seats between 1 and 1000),
  audience       public.audience_kind not null,
  department     text,
  batch          text,
  section_letter text,
  section_gender text,
  status         public.event_status not null default 'waiting',
  going_count    integer not null default 0,
  approved_at    timestamptz,
  reminded_at    timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),

  constraint events_workshop_details check ((type = 'workshop') = (topic is not null and speaker is not null)
                                            and (type = 'workshop' or (topic is null and speaker is null))),
  constraint events_length check (ends_at > starts_at and ends_at <= starts_at + interval '7 days'),
  constraint events_somewhere check (place is not null or online),
  constraint events_count check (going_count >= 0 and (seats is null or going_count <= seats)),
  constraint events_audience_values check (
    case audience
      when 'community' then department is null and batch is null and section_letter is null and section_gender is null
      when 'batch' then department is not null and batch is not null and section_letter is null and section_gender is null
      when 'section' then department is not null and batch is not null and section_letter is not null and section_gender is not null
    end)
);
comment on table public.events is
  'Written only by the event functions. The audience is copied from the organiser, never typed.';
create index events_organiser_idx on public.events (organiser_id);
create index events_upcoming_idx on public.events (status, starts_at);

-- Apart from events because row security cannot hide one column.
create table public.event_links (
  event_id uuid primary key references public.events (id) on delete cascade,
  url      text not null check (char_length(url) <= 300 and url ~* '^https://[^[:space:]]+$')
);

create table public.event_decisions (
  id         uuid primary key default gen_random_uuid(),
  event_id   uuid not null references public.events (id) on delete cascade,
  actor_id   uuid references public.profiles (id) on delete set null,
  action     text not null check (action in ('approved', 'rejected', 'cancelled')),
  reason     text check (char_length(reason) <= 500),
  created_at timestamptz not null default now()
);
create index event_decisions_event_idx on public.event_decisions (event_id);
create index event_decisions_actor_idx on public.event_decisions (actor_id);

create table public.event_attendees (
  event_id  uuid not null references public.events (id) on delete cascade,
  user_id   uuid not null references public.profiles (id) on delete cascade,
  state     public.attendance_state not null,
  joined_at timestamptz not null default clock_timestamp(),
  primary key (event_id, user_id)
);
create index event_attendees_user_idx on public.event_attendees (user_id);
create index event_attendees_line_idx on public.event_attendees (event_id, joined_at, user_id) where state = 'waiting';

create trigger events_set_updated_at
  before update on public.events
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- 2. The audience rule, for anyone and not only the caller
-- -----------------------------------------------------------------------------
create function private.member_in_audience(
  p_user uuid, p_kind public.audience_kind, p_department text, p_batch text, p_section_letter text, p_section_gender text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.profiles p
     where p.id = p_user
       and p.verification_status in ('verified_student', 'verified_alumni', 'trusted_member')
       and case p_kind
             when 'community' then true
             when 'batch' then p.department = p_department and p.batch = p_batch
             when 'section' then p.department = p_department and p.batch = p_batch
               and exists (select 1 from public.member_sections ms
                            where ms.user_id = p.id
                              and ms.section_letter = p_section_letter
                              and ms.section_gender = p_section_gender)
             else false
           end
  );
$$;

create or replace function private.in_audience(
  p_kind public.audience_kind, p_department text, p_batch text, p_section_letter text, p_section_gender text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.member_in_audience((select auth.uid()), p_kind, p_department, p_batch, p_section_letter, p_section_gender);
$$;

-- Is this person (still) in the event's audience?
create function private.in_event_audience(p_user uuid, e public.events)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.member_in_audience(p_user, e.audience, e.department, e.batch, e.section_letter, e.section_gender);
$$;

-- -----------------------------------------------------------------------------
-- 3. Seats
-- -----------------------------------------------------------------------------
-- Moves the waiting list up while there are free seats. The event row is locked.
create function private.fill_seats(p_event uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  e public.events%rowtype;
  v_next uuid;
begin
  select * into e from public.events where id = p_event for update;
  if not found or e.status <> 'approved' or e.starts_at <= now() then
    return;
  end if;
  while e.seats is null or e.going_count < e.seats loop
    select a.user_id into v_next
      from public.event_attendees a
     where a.event_id = p_event and a.state = 'waiting'
     order by a.joined_at, a.user_id
     limit 1;
    exit when not found;
    update public.event_attendees set state = 'going' where event_id = p_event and user_id = v_next;
    e.going_count := e.going_count + 1;
    perform private.notify(v_next, 'event_place_free', '/events/' || p_event);
  end loop;
  update public.events set going_count = e.going_count
   where id = p_event and going_count <> e.going_count;
end;
$$;

-- Leaving, a deleted account and leaving the group all end here.
create function private.event_attendees_after_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.state = 'going' then
    update public.events set going_count = going_count - 1 where id = old.event_id;
    perform private.fill_seats(old.event_id);
  end if;
  return null;
end;
$$;
create trigger event_attendees_after_delete
  after delete on public.event_attendees
  for each row execute function private.event_attendees_after_delete();

-- Someone whose batch, section or verification changed keeps no seat in an
-- upcoming event they may no longer see.
create function private.drop_lost_seats(p_user uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.event_attendees a
   using public.events e
   where a.user_id = p_user and e.id = a.event_id and e.ends_at > now()
     and not private.in_event_audience(p_user, e);
$$;

create function private.profiles_after_group_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.drop_lost_seats(new.id);
  return null;
end;
$$;
create trigger profiles_after_group_change
  after update of verification_status, department, batch on public.profiles
  for each row
  when ((old.verification_status, old.department, old.batch) is distinct from (new.verification_status, new.department, new.batch))
  execute function private.profiles_after_group_change();

create function private.member_sections_after_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.drop_lost_seats(old.user_id);
  return null;
end;
$$;
create trigger member_sections_after_change
  after update or delete on public.member_sections
  for each row execute function private.member_sections_after_change();

-- -----------------------------------------------------------------------------
-- 4. What follows from a change of status
-- -----------------------------------------------------------------------------
-- A deleted organiser's events are cancelled (the foreign key clears the column).
create function private.events_before_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.organiser_id is not null and new.organiser_id is null
     and new.status in ('waiting', 'approved') and new.ends_at > now() then
    new.status := 'cancelled';
  end if;
  return new;
end;
$$;
create trigger events_before_update
  before update on public.events
  for each row execute function private.events_before_update();

create function private.events_after_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = old.status then
    return null;
  end if;
  if new.status = 'cancelled' and old.status = 'approved' then
    perform private.notify(a.user_id, 'event_cancelled', '/events/' || new.id)
       from public.event_attendees a where a.event_id = new.id;
  elsif new.status = 'expired' then
    perform private.notify(new.organiser_id, 'event_expired', '/events/' || new.id);
  end if;
  return null;
end;
$$;
create trigger events_after_update
  after update of status, organiser_id on public.events
  for each row execute function private.events_after_update();

-- The log is append-only. It goes only when its event does.
create function private.event_decisions_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' and not exists (select 1 from public.events e where e.id = old.event_id) then
    return old;
  end if;
  -- The only permitted UPDATE is a foreign key clearing a deleted account.
  if tg_op = 'UPDATE' and new.actor_id is null
     and to_jsonb(new) - 'actor_id' = to_jsonb(old) - 'actor_id' then
    return new;
  end if;
  raise exception 'event_decisions is append-only' using errcode = '42501';
end;
$$;
create trigger event_decisions_no_update_delete
  before update or delete on public.event_decisions
  for each row execute function private.event_decisions_guard();
create trigger event_decisions_no_truncate
  before truncate on public.event_decisions
  for each statement execute function private.event_decisions_guard();

-- A batch or section hears about its new event. All of CSE sees it on Home.
create function private.announce_event(e public.events)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notifications (user_id, kind, link)
  select p.id, 'event_new', '/events/' || e.id
    from public.profiles p
   where e.audience in ('batch', 'section')
     and p.batch = e.batch
     and p.id is distinct from e.organiser_id
     and private.in_event_audience(p.id, e);
$$;

-- -----------------------------------------------------------------------------
-- 5. What members and admins can do
-- -----------------------------------------------------------------------------
create function public.create_event(
  p_type public.event_type, p_title text, p_description text,
  p_starts_at timestamptz, p_ends_at timestamptz, p_audience public.audience_kind,
  p_topic text default null, p_speaker text default null,
  p_place text default null, p_link text default null, p_seats integer default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me public.profiles%rowtype;
  v_admin boolean := private.is_admin();
  v_letter text;
  v_gender text;
  e public.events%rowtype;
begin
  -- The lock makes two requests at once count each other for the limit.
  select * into me from public.profiles where id = (select auth.uid()) for update;
  if not found or not private.is_verified() then
    raise exception 'not verified' using errcode = '42501';
  end if;
  if not v_admin and (select count(*) from public.events x
                       where x.organiser_id = me.id and x.status in ('waiting', 'approved') and x.ends_at > now()) >= 3 then
    raise exception 'too many events' using errcode = '54000';
  end if;
  if p_starts_at < now() + (case when v_admin then interval '1 hour' else interval '24 hours' end) then
    raise exception 'starts too soon' using errcode = '22023';
  end if;
  if p_starts_at > now() + interval '180 days' then
    raise exception 'starts too late' using errcode = '22023';
  end if;
  if p_audience in ('batch', 'section') and (me.batch is null or me.department is null) then
    raise exception 'no batch' using errcode = '22023';
  end if;
  if p_audience = 'section' then
    select ms.section_letter, ms.section_gender into v_letter, v_gender
      from public.member_sections ms where ms.user_id = me.id;
    if not found then
      raise exception 'no section' using errcode = '22023';
    end if;
  end if;

  insert into public.events (
    organiser_id, type, title, description, topic, speaker, starts_at, ends_at, place, online, seats,
    audience, department, batch, section_letter, section_gender, status, approved_at)
  values (
    me.id, p_type, btrim(p_title), btrim(p_description), nullif(btrim(p_topic), ''), nullif(btrim(p_speaker), ''),
    p_starts_at, p_ends_at, nullif(btrim(p_place), ''), p_link is not null, p_seats, p_audience,
    case when p_audience <> 'community' then me.department end,
    case when p_audience <> 'community' then me.batch end,
    v_letter, v_gender,
    case when v_admin then 'approved' else 'waiting' end::public.event_status,
    case when v_admin then now() end)
  returning * into e;
  if p_link is not null then
    insert into public.event_links (event_id, url) values (e.id, p_link);
  end if;
  if v_admin then
    insert into public.event_decisions (event_id, actor_id, action) values (e.id, me.id, 'approved');
    perform private.announce_event(e);
  end if;
  return e.id;
end;
$$;

create function public.decide_event(p_event uuid, p_approve boolean, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  e public.events%rowtype;
  v_note text := btrim(coalesce(p_note, ''));
begin
  if not private.is_admin() then
    raise exception 'admins only' using errcode = '42501';
  end if;
  select * into e from public.events where id = p_event for update;
  if not found or e.status <> 'waiting' then
    raise exception 'already decided' using errcode = '22023';
  end if;

  if p_approve then
    if e.starts_at <= now() then
      raise exception 'already started' using errcode = '22023';
    end if;
    if not private.in_event_audience(e.organiser_id, e) then
      raise exception 'organiser left the group' using errcode = '22023';
    end if;
    update public.events set status = 'approved', approved_at = now() where id = p_event returning * into e;
    insert into public.event_decisions (event_id, actor_id, action) values (p_event, (select auth.uid()), 'approved');
    perform private.notify(e.organiser_id, 'event_approved', '/events/' || p_event);
    perform private.announce_event(e);
  else
    if char_length(v_note) not between 5 and 500 then
      raise exception 'give a reason' using errcode = '22023';
    end if;
    update public.events set status = 'rejected' where id = p_event;
    insert into public.event_decisions (event_id, actor_id, action, reason)
    values (p_event, (select auth.uid()), 'rejected', v_note);
    perform private.notify(e.organiser_id, 'event_rejected', '/events/' || p_event);
  end if;
end;
$$;

-- Title, text, type and audience are not here on purpose: they are what the admin approved.
create function public.update_event(
  p_event uuid, p_starts_at timestamptz, p_ends_at timestamptz,
  p_place text default null, p_link text default null, p_seats integer default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  e public.events%rowtype;
  v_place text := nullif(btrim(p_place), '');
  v_old_link text;
begin
  select * into e from public.events where id = p_event for update;
  if not found or e.organiser_id is distinct from (select auth.uid())
     or not private.in_event_audience(e.organiser_id, e) then
    raise exception 'not for you' using errcode = '42501';
  end if;
  if e.status <> 'approved' then
    raise exception 'not open' using errcode = '22023';
  end if;
  if e.starts_at <= now() then
    raise exception 'already started' using errcode = '22023';
  end if;
  if p_starts_at is distinct from e.starts_at and p_starts_at < now() + interval '1 hour' then
    raise exception 'starts too soon to change' using errcode = '22023';
  end if;
  if p_starts_at > now() + interval '180 days' then
    raise exception 'starts too late' using errcode = '22023';
  end if;
  if p_seats < e.going_count then
    raise exception 'seats below going' using errcode = '22023';
  end if;

  select l.url into v_old_link from public.event_links l where l.event_id = p_event;
  update public.events
     set starts_at = p_starts_at, ends_at = p_ends_at, place = v_place, online = p_link is not null, seats = p_seats,
         reminded_at = case when p_starts_at is distinct from starts_at and p_starts_at > now() + interval '24 hours'
                            then null else reminded_at end
   where id = p_event;
  if p_link is null then
    delete from public.event_links where event_id = p_event;
  else
    insert into public.event_links (event_id, url) values (p_event, p_link)
    on conflict (event_id) do update set url = excluded.url;
  end if;

  -- Told before the line moves up, so someone who gets a seat now is not told twice.
  if (p_starts_at, p_ends_at, v_place, p_link) is distinct from (e.starts_at, e.ends_at, e.place, v_old_link) then
    perform private.notify(a.user_id, 'event_changed', '/events/' || p_event)
       from public.event_attendees a where a.event_id = p_event;
  end if;
  perform private.fill_seats(p_event);
end;
$$;

create function public.cancel_event(p_event uuid, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  e public.events%rowtype;
  v_me uuid := (select auth.uid());
  v_own boolean;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  select * into e from public.events where id = p_event for update;
  v_own := found and e.organiser_id = v_me
           and (e.status = 'waiting' or private.in_event_audience(v_me, e));
  if not coalesce(v_own, false) and not private.is_admin() then
    raise exception 'not for you' using errcode = '42501';
  end if;
  if e.id is null or not (e.status = 'approved' or (e.status = 'waiting' and v_own)) then
    raise exception 'not open' using errcode = '22023';
  end if;
  if e.ends_at <= now() then
    raise exception 'already over' using errcode = '22023';
  end if;
  if not coalesce(v_own, false) and char_length(coalesce(v_note, '')) not between 5 and 500 then
    raise exception 'give a reason' using errcode = '22023';
  end if;

  update public.events set status = 'cancelled' where id = p_event;
  insert into public.event_decisions (event_id, actor_id, action, reason)
  values (p_event, v_me, 'cancelled', case when not coalesce(v_own, false) then v_note end);
  if not coalesce(v_own, false) then
    perform private.notify(e.organiser_id, 'event_cancelled', '/events/' || p_event);
  end if;
end;
$$;

create function public.join_event(p_event uuid)
returns public.attendance_state
language plpgsql
security definer
set search_path = ''
as $$
declare
  e public.events%rowtype;
  v_me uuid := (select auth.uid());
  v_state public.attendance_state;
begin
  -- The lock decides who gets the last seat.
  select * into e from public.events where id = p_event for update;
  if not found or e.status <> 'approved' or not private.in_event_audience(v_me, e) then
    raise exception 'not for you' using errcode = '42501';
  end if;
  if e.organiser_id = v_me then
    raise exception 'your own event' using errcode = '22023';
  end if;
  if e.starts_at <= now() then
    raise exception 'already started' using errcode = '22023';
  end if;
  select a.state into v_state from public.event_attendees a where a.event_id = p_event and a.user_id = v_me;
  if found then
    return v_state;
  end if;

  v_state := case when e.seats is null or e.going_count < e.seats then 'going' else 'waiting' end;
  insert into public.event_attendees (event_id, user_id, state) values (p_event, v_me, v_state);
  if v_state = 'going' then
    update public.events set going_count = going_count + 1 where id = p_event;
  end if;
  return v_state;
end;
$$;

create function public.leave_event(p_event uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := (select auth.uid());
  v_starts timestamptz;
begin
  if not exists (select 1 from public.event_attendees a where a.event_id = p_event and a.user_id = v_me) then
    return;
  end if;
  select e.starts_at into v_starts from public.events e where e.id = p_event for update;
  if v_starts <= now() then
    raise exception 'already started' using errcode = '22023';
  end if;
  delete from public.event_attendees where event_id = p_event and user_id = v_me;
end;
$$;

-- The names, for the organiser and admins, also of members whose profile is private.
create function public.event_people(p_event uuid)
returns table (user_id uuid, full_name text, state public.attendance_state, open_profile boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  e public.events%rowtype;
begin
  select * into e from public.events where id = p_event;
  if not found or not (private.is_admin()
       or (e.organiser_id = (select auth.uid()) and private.in_event_audience(e.organiser_id, e))) then
    raise exception 'not for you' using errcode = '42501';
  end if;
  return query
    select a.user_id, p.full_name, a.state, p.visibility <> 'private'
      from public.event_attendees a
      join public.profiles p on p.id = a.user_id
     where a.event_id = p_event
     order by a.state, a.joined_at, a.user_id;
end;
$$;

-- The caller's number in the waiting list; null when they are not in it.
create function public.my_place_in_line(p_event uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select (select count(*)::int from public.event_attendees a
           where a.event_id = p_event and a.state = 'waiting'
             and (a.joined_at, a.user_id) <= (mine.joined_at, mine.user_id))
    from public.event_attendees mine
   where mine.event_id = p_event and mine.user_id = (select auth.uid()) and mine.state = 'waiting';
$$;

-- -----------------------------------------------------------------------------
-- 6. Scheduled jobs
-- -----------------------------------------------------------------------------
create function private.expire_events()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  n integer;
begin
  update public.events set status = 'expired' where status = 'waiting' and starts_at <= now();
  get diagnostics n = row_count;
  return n;
end;
$$;

create function private.remind_events()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  e record;
  n integer := 0;
begin
  for e in
    update public.events set reminded_at = now()
     where status = 'approved' and reminded_at is null
       and starts_at > now() and starts_at <= now() + interval '24 hours'
    returning id, organiser_id
  loop
    perform private.notify(a.user_id, 'event_reminder', '/events/' || e.id)
       from public.event_attendees a where a.event_id = e.id and a.state = 'going';
    perform private.notify(e.organiser_id, 'event_reminder', '/events/' || e.id);
    n := n + 1;
  end loop;
  return n;
end;
$$;

select cron.schedule('expire-events', '*/15 * * * *', 'select private.expire_events()');
select cron.schedule('remind-events', '5 * * * *', 'select private.remind_events()');

-- -----------------------------------------------------------------------------
-- 7. Privileges and row security
-- -----------------------------------------------------------------------------
revoke all on public.events, public.event_links, public.event_decisions, public.event_attendees from anon, authenticated;
grant select on public.events, public.event_links, public.event_decisions, public.event_attendees to authenticated;

alter table public.events          enable row level security;
alter table public.event_links     enable row level security;
alter table public.event_decisions enable row level security;
alter table public.event_attendees enable row level security;

-- approved_at keeps an event cancelled before approval hidden.
create policy events_select on public.events for select to authenticated
  using (
    organiser_id = (select auth.uid())
    or (select private.is_admin())
    or (status in ('approved', 'cancelled') and approved_at is not null
        and private.in_audience(audience, department, batch, section_letter, section_gender))
  );

-- The inner reads of events go through the policy above.
create policy event_links_select on public.event_links for select to authenticated
  using (
    (select private.is_admin())
    or exists (
      select 1 from public.events e
       where e.id = event_links.event_id
         and private.in_audience(e.audience, e.department, e.batch, e.section_letter, e.section_gender)
         and (e.organiser_id = (select auth.uid())
              or (e.status = 'approved'
                  and exists (select 1 from public.event_attendees a
                               where a.event_id = e.id and a.user_id = (select auth.uid()) and a.state = 'going'))))
  );

create policy event_decisions_select on public.event_decisions for select to authenticated
  using (
    (select private.is_admin())
    or exists (select 1 from public.events e
                where e.id = event_decisions.event_id and e.organiser_id = (select auth.uid()))
  );

create policy event_attendees_select on public.event_attendees for select to authenticated
  using (user_id = (select auth.uid()));

revoke all on function private.member_in_audience(uuid, public.audience_kind, text, text, text, text) from public;
revoke all on function private.in_event_audience(uuid, public.events) from public;
revoke all on function private.fill_seats(uuid) from public;
revoke all on function private.event_attendees_after_delete() from public;
revoke all on function private.drop_lost_seats(uuid) from public;
revoke all on function private.profiles_after_group_change() from public;
revoke all on function private.member_sections_after_change() from public;
revoke all on function private.events_before_update() from public;
revoke all on function private.events_after_update() from public;
revoke all on function private.event_decisions_guard() from public;
revoke all on function private.announce_event(public.events) from public;
revoke all on function private.expire_events() from public;
revoke all on function private.remind_events() from public;

revoke all on function public.create_event(public.event_type, text, text, timestamptz, timestamptz, public.audience_kind, text, text, text, text, integer) from public, anon;
revoke all on function public.decide_event(uuid, boolean, text) from public, anon;
revoke all on function public.update_event(uuid, timestamptz, timestamptz, text, text, integer) from public, anon;
revoke all on function public.cancel_event(uuid, text) from public, anon;
revoke all on function public.join_event(uuid) from public, anon;
revoke all on function public.leave_event(uuid) from public, anon;
revoke all on function public.event_people(uuid) from public, anon;
revoke all on function public.my_place_in_line(uuid) from public, anon;
grant execute on function public.create_event(public.event_type, text, text, timestamptz, timestamptz, public.audience_kind, text, text, text, text, integer) to authenticated;
grant execute on function public.decide_event(uuid, boolean, text) to authenticated;
grant execute on function public.update_event(uuid, timestamptz, timestamptz, text, text, integer) to authenticated;
grant execute on function public.cancel_event(uuid, text) to authenticated;
grant execute on function public.join_event(uuid) to authenticated;
grant execute on function public.leave_event(uuid) to authenticated;
grant execute on function public.event_people(uuid) to authenticated;
grant execute on function public.my_place_in_line(uuid) to authenticated;
