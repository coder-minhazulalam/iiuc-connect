-- =============================================================================
-- IIUC Connect — verified groups (D-060)
--
-- Puts verified CSE members in their batch and single-gender section.
--   * student_directory  the official list, loaded by an admin
--   * member_sections    a member's confirmed section
--   * placement_events   append-only log of every placement
-- A section is written by one function, private.place_from_directory, which
-- copies it from a directory row. Nothing else can set one, not even an admin.
-- Groups are not stored: private.in_audience works them out, and events, the
-- feed and chats will use it in their policies.
-- The rules for new claims come in the next migration, with the new form.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Make existing data fit
-- -----------------------------------------------------------------------------
update public.profiles set department = 'CSE'
 where lower(btrim(department)) = 'cse' and department <> 'CSE';
-- Not a batch number (one test member typed a year). An admin sets it again.
update public.profiles set batch = null where batch !~ '^[1-9][0-9]{0,2}$';
update public.profile_private set student_id = upper(btrim(student_id))
 where student_id <> upper(btrim(student_id));

alter table public.profiles
  add constraint profiles_batch_number check (batch is null or batch ~ '^[1-9][0-9]{0,2}$');
-- One spelling per ID, so the unique index really means one member per ID.
alter table public.profile_private
  add constraint profile_private_student_id_capitals
    check (student_id is null or student_id = upper(btrim(student_id)));

-- -----------------------------------------------------------------------------
-- 2. Tables
-- -----------------------------------------------------------------------------
create type public.audience_kind as enum ('community', 'batch', 'section');
create type public.placement_cause as enum ('approval', 'directory_import', 'admin_applied', 'batch_corrected');

create table public.student_directory (
  student_id     text primary key,
  full_name      text not null,
  department     text not null default 'CSE',
  batch          text not null,
  section_letter text not null,
  section_gender text not null,
  updated_at     timestamptz not null default now(),

  constraint student_directory_id_format check (student_id ~ '^[A-Z0-9][A-Z0-9/-]{1,18}[A-Z0-9]$'),
  constraint student_directory_name_len check (char_length(btrim(full_name)) between 2 and 120),
  constraint student_directory_department check (department = 'CSE'),
  constraint student_directory_batch check (batch ~ '^[1-9][0-9]{0,2}$'),
  constraint student_directory_letter check (section_letter ~ '^[A-Z]$'),
  constraint student_directory_gender check (section_gender in ('M', 'F'))
);
comment on table public.student_directory is
  'The official CSE student list. Personal data of people who may not have joined: admins only.';

-- Apart from profiles because a section reveals gender and row security cannot hide one column.
create table public.member_sections (
  user_id        uuid primary key references public.profiles (id) on delete cascade,
  section_letter text not null,
  section_gender text not null,
  confirmed_at   timestamptz not null default now(),

  constraint member_sections_letter check (section_letter ~ '^[A-Z]$'),
  constraint member_sections_gender check (section_gender in ('M', 'F'))
);
comment on table public.member_sections is
  'Sections confirmed by the directory. Written only by private.place_from_directory and approval.';

create table public.placement_events (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid references public.profiles (id) on delete set null,
  actor_id    uuid references public.profiles (id) on delete set null,
  cause       public.placement_cause not null,
  old_batch   text,
  new_batch   text,
  old_section text,
  new_section text,
  reason      text,
  created_at  timestamptz not null default now(),

  constraint placement_events_reason_len check (reason is null or char_length(reason) <= 500)
);
create index placement_events_user_idx on public.placement_events (user_id, created_at desc);
create index placement_events_actor_idx on public.placement_events (actor_id);

alter table public.verification_requests
  add column claimed_section_letter text,
  add column claimed_section_gender text,
  add constraint verification_requests_section_format
    check ((claimed_section_letter is null and claimed_section_gender is null)
           or (claimed_section_letter is not null and claimed_section_gender is not null
               and claimed_section_letter ~ '^[A-Z]$' and claimed_section_gender in ('M', 'F')));

-- -----------------------------------------------------------------------------
-- 3. The log is append-only, like verification_events
-- -----------------------------------------------------------------------------
create function private.placement_events_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- The only permitted UPDATE is a foreign key clearing a deleted account.
  if tg_op = 'UPDATE'
     and to_jsonb(new) - 'user_id' - 'actor_id' = to_jsonb(old) - 'user_id' - 'actor_id'
     and (new.user_id is null or new.user_id = old.user_id)
     and (new.actor_id is null or new.actor_id = old.actor_id)
  then
    return new;
  end if;
  raise exception 'placement_events is append-only' using errcode = '42501';
end;
$$;

create trigger placement_events_no_update_delete
  before update or delete on public.placement_events
  for each row execute function private.placement_events_guard();
create trigger placement_events_no_truncate
  before truncate on public.placement_events
  for each statement execute function private.placement_events_guard();

-- -----------------------------------------------------------------------------
-- 4. Placement
-- -----------------------------------------------------------------------------
-- Copies a member's batch and section from the directory. False when their ID
-- is not in it. The only code that gives anyone a section.
create function private.place_from_directory(p_user_id uuid, p_actor_id uuid, p_cause public.placement_cause)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.student_directory%rowtype;
  v_old_batch text;
  v_old_section text;
begin
  select p.batch into v_old_batch from public.profiles p where p.id = p_user_id for update;
  select ms.section_letter || ms.section_gender into v_old_section
    from public.member_sections ms where ms.user_id = p_user_id;

  select d.* into v_row
    from public.student_directory d
    join public.profile_private pp on pp.student_id = d.student_id
   where pp.user_id = p_user_id;
  if not found then
    return false;
  end if;

  update public.profiles set batch = v_row.batch, department = v_row.department
   where id = p_user_id
     and (batch is distinct from v_row.batch or department is distinct from v_row.department);

  insert into public.member_sections (user_id, section_letter, section_gender)
  values (p_user_id, v_row.section_letter, v_row.section_gender)
  on conflict (user_id) do update
     set section_letter = excluded.section_letter,
         section_gender = excluded.section_gender,
         confirmed_at   = now();

  if v_old_batch is distinct from v_row.batch
     or v_old_section is distinct from v_row.section_letter || v_row.section_gender
  then
    insert into public.placement_events (user_id, actor_id, cause, old_batch, new_batch, old_section, new_section)
    values (p_user_id, p_actor_id, p_cause, v_old_batch, v_row.batch,
            v_old_section, v_row.section_letter || v_row.section_gender);
  end if;
  return true;
end;
$$;

-- Verified members whose ID is in the directory, beside what it says. What the
-- member has is their confirmed section, or else the one they last claimed.
create function private.directory_matches()
returns table (
  user_id uuid, student_id text, member_name text, directory_name text,
  member_batch text, directory_batch text, member_section text, directory_section text,
  confirmed boolean, differs boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, d.student_id, p.full_name, d.full_name, p.batch, d.batch, m.section, x.section,
         ms.user_id is not null,
         p.batch is distinct from d.batch or coalesce(m.section, x.section) <> x.section
    from public.profiles p
    join public.profile_private pp on pp.user_id = p.id
    join public.student_directory d on d.student_id = pp.student_id
    left join public.member_sections ms on ms.user_id = p.id
    left join lateral (
      select r.claimed_section_letter || r.claimed_section_gender as section
        from public.verification_requests r
       where r.user_id = p.id and r.status = 'approved'
       order by r.decided_at desc
       limit 1
    ) c on true
    cross join lateral (select coalesce(ms.section_letter || ms.section_gender, c.section) as section) m
    cross join lateral (select d.section_letter || d.section_gender as section) x
   where p.verification_status in ('verified_student', 'verified_alumni', 'trusted_member')
$$;

-- Approval: as before, then the directory's batch and section where it has them.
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
  else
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
-- 5. What admins can do
-- -----------------------------------------------------------------------------
create function public.import_student_directory(p_rows jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_total int;
  v_added int;
  v_changed int;
  v_confirmed int := 0;
  v_member uuid;
begin
  if not private.is_admin() then
    raise exception 'admins only' using errcode = '42501';
  end if;
  if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) not between 1 and 5000 then
    raise exception 'give 1 to 5000 rows' using errcode = '22023';
  end if;
  if exists (select 1 from jsonb_to_recordset(p_rows) as r(student_id text)
              group by r.student_id having count(*) > 1) then
    raise exception 'a student ID appears twice' using errcode = '22023';
  end if;

  v_total := jsonb_array_length(p_rows);
  select count(*) filter (where d.student_id is null),
         count(*) filter (where d.student_id is not null
                            and (d.full_name, d.batch, d.section_letter, d.section_gender)
                                is distinct from (r.full_name, r.batch, r.section_letter, r.section_gender))
    into v_added, v_changed
    from jsonb_to_recordset(p_rows) as r(student_id text, full_name text, batch text, section_letter text, section_gender text)
    left join public.student_directory d on d.student_id = r.student_id;

  -- Any faulty row breaks a constraint and undoes the whole import.
  insert into public.student_directory as d (student_id, full_name, batch, section_letter, section_gender)
  select r.student_id, r.full_name, r.batch, r.section_letter, r.section_gender
    from jsonb_to_recordset(p_rows) as r(student_id text, full_name text, batch text, section_letter text, section_gender text)
  on conflict (student_id) do update
     set full_name = excluded.full_name, batch = excluded.batch,
         section_letter = excluded.section_letter, section_gender = excluded.section_gender,
         updated_at = now();

  -- Confirm who agrees and is still waiting. Never the admin running the import:
  -- they could have written the row for themselves.
  for v_member in
    select m.user_id from private.directory_matches() m
     where not m.confirmed and not m.differs and m.user_id <> (select auth.uid())
  loop
    perform private.place_from_directory(v_member, (select auth.uid()), 'directory_import');
    v_confirmed := v_confirmed + 1;
  end loop;

  return jsonb_build_object(
    'added', v_added, 'changed', v_changed, 'unchanged', v_total - v_added - v_changed,
    'confirmed', v_confirmed,
    'attention', (select count(*) from private.directory_matches() m where m.differs or not m.confirmed));
end;
$$;

create function public.directory_differences()
returns table (
  user_id uuid, student_id text, member_name text, directory_name text,
  member_batch text, directory_batch text, member_section text, directory_section text,
  confirmed boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'admins only' using errcode = '42501';
  end if;
  return query
    select m.user_id, m.student_id, m.member_name, m.directory_name, m.member_batch, m.directory_batch,
           m.member_section, m.directory_section, m.confirmed
      from private.directory_matches() m
     where m.differs or not m.confirmed
     order by m.member_name;
end;
$$;

create function public.apply_directory_placement(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'admins only' using errcode = '42501';
  end if;
  if p_user_id = (select auth.uid()) then
    raise exception 'another admin must do this' using errcode = '42501';
  end if;
  if not exists (select 1 from private.directory_matches() m where m.user_id = p_user_id) then
    raise exception 'the directory does not hold this member' using errcode = '22023';
  end if;
  perform private.place_from_directory(p_user_id, (select auth.uid()), 'admin_applied');
end;
$$;

create function public.correct_batch(p_user_id uuid, p_batch text, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old text;
  v_section text;
begin
  if not private.is_admin() then
    raise exception 'admins only' using errcode = '42501';
  end if;
  if p_user_id = (select auth.uid()) then
    raise exception 'another admin must do this' using errcode = '42501';
  end if;
  if char_length(btrim(coalesce(p_reason, ''))) not between 5 and 500 then
    raise exception 'give a reason' using errcode = '22023';
  end if;
  if p_batch is null then
    raise exception 'give a batch' using errcode = '22023';
  end if;
  if exists (select 1 from private.directory_matches() m where m.user_id = p_user_id) then
    raise exception 'the directory holds this student' using errcode = '22023';
  end if;

  select p.batch into v_old from public.profiles p
   where p.id = p_user_id
     and p.verification_status in ('verified_student', 'verified_alumni', 'trusted_member')
     for update;
  if not found then
    raise exception 'not a verified member' using errcode = '22023';
  end if;
  if v_old is not distinct from p_batch then
    return;
  end if;

  select ms.section_letter || ms.section_gender into v_section
    from public.member_sections ms where ms.user_id = p_user_id;
  update public.profiles set batch = p_batch where id = p_user_id;
  insert into public.placement_events (user_id, actor_id, cause, old_batch, new_batch, old_section, new_section, reason)
  values (p_user_id, (select auth.uid()), 'batch_corrected', v_old, p_batch, v_section, v_section, btrim(p_reason));
end;
$$;

-- -----------------------------------------------------------------------------
-- 6. What members can ask
-- -----------------------------------------------------------------------------
-- The caller's own groups, under their own row security. No row when not verified.
create function public.my_groups()
returns table (department text, batch text, section_letter text, section_gender text, section_waiting boolean)
language sql
stable
security invoker
set search_path = ''
as $$
  select p.department, p.batch, ms.section_letter, ms.section_gender,
         ms.user_id is null
         and (p.affiliation = 'student'
              or exists (select 1 from public.verification_requests r
                          where r.user_id = p.id and r.status = 'approved'
                            and r.claimed_section_letter is not null))
    from public.profiles p
    left join public.member_sections ms on ms.user_id = p.id
   where p.id = (select auth.uid())
     and p.verification_status in ('verified_student', 'verified_alumni', 'trusted_member')
$$;

-- The one rule for "who is this for". Events, posts and chats store the five
-- values and call this in their policies. Admins get nothing extra from it.
create function private.in_audience(
  p_kind public.audience_kind, p_department text, p_batch text, p_section_letter text, p_section_gender text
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
     where p.id = (select auth.uid())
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

-- -----------------------------------------------------------------------------
-- 7. Privileges and row security
-- -----------------------------------------------------------------------------
revoke all on public.student_directory, public.member_sections, public.placement_events from anon, authenticated;
grant select on public.student_directory, public.member_sections, public.placement_events to authenticated;
revoke update, delete, truncate on public.placement_events from service_role;
grant insert (claimed_section_letter, claimed_section_gender) on public.verification_requests to authenticated;

alter table public.student_directory enable row level security;
alter table public.member_sections   enable row level security;
alter table public.placement_events  enable row level security;

create policy student_directory_select_admin on public.student_directory for select to authenticated
  using ((select private.is_admin()));
create policy member_sections_select_own_or_admin on public.member_sections for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));
create policy placement_events_select_own_or_admin on public.placement_events for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));

revoke all on function private.placement_events_guard() from public;
revoke all on function private.place_from_directory(uuid, uuid, public.placement_cause) from public;
revoke all on function private.directory_matches() from public;
revoke all on function private.in_audience(public.audience_kind, text, text, text, text) from public;
grant execute on function private.in_audience(public.audience_kind, text, text, text, text) to authenticated, service_role;

revoke all on function public.import_student_directory(jsonb) from public, anon;
revoke all on function public.directory_differences() from public, anon;
revoke all on function public.apply_directory_placement(uuid) from public, anon;
revoke all on function public.correct_batch(uuid, text, text) from public, anon;
revoke all on function public.my_groups() from public, anon;
grant execute on function public.import_student_directory(jsonb) to authenticated;
grant execute on function public.directory_differences() to authenticated;
grant execute on function public.apply_directory_placement(uuid) to authenticated;
grant execute on function public.correct_batch(uuid, text, text) to authenticated;
grant execute on function public.my_groups() to authenticated;
