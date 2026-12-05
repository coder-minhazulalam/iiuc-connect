-- =============================================================================
-- IIUC Connect — Batch-wise Male/Female Group Chat (40-54 Alumni, 55-65 Student)
-- =============================================================================

create table if not exists public.batch_groups (
  id         uuid primary key default gen_random_uuid(),
  batch      text not null,
  gender     text not null check (gender in ('male', 'female')),
  kind       text not null check (kind in ('alumni', 'student')),
  title      text not null,
  created_at timestamptz not null default now(),
  unique (batch, gender)
);

create table if not exists public.batch_group_members (
  id         uuid primary key default gen_random_uuid(),
  group_id   uuid not null references public.batch_groups (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  status     text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  unique (group_id, user_id)
);

create table if not exists public.batch_group_messages (
  id         uuid primary key default gen_random_uuid(),
  group_id   uuid not null references public.batch_groups (id) on delete cascade,
  sender_id  uuid not null references public.profiles (id) on delete cascade,
  body       text not null check (char_length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index if not exists batch_group_messages_group_idx
  on public.batch_group_messages (group_id, created_at asc);

alter table public.batch_groups         enable row level security;
alter table public.batch_group_members  enable row level security;
alter table public.batch_group_messages enable row level security;

grant select on public.batch_groups to authenticated;
grant select, insert on public.batch_group_members to authenticated;
grant update (status, decided_at) on public.batch_group_members to authenticated;
grant select, insert on public.batch_group_messages to authenticated;

drop policy if exists batch_groups_select on public.batch_groups;
create policy batch_groups_select
  on public.batch_groups for select
  to authenticated
  using ((select private.is_verified()) or (select private.is_admin()));

drop policy if exists batch_group_members_select on public.batch_group_members;
create policy batch_group_members_select
  on public.batch_group_members for select
  to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));

drop policy if exists batch_group_members_insert_own on public.batch_group_members;
create policy batch_group_members_insert_own
  on public.batch_group_members for insert
  to authenticated
  with check (
    user_id = (select auth.uid())
    and status = 'pending'
    and (select private.is_verified())
  );

drop policy if exists batch_group_members_admin_update on public.batch_group_members;
create policy batch_group_members_admin_update
  on public.batch_group_members for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()) and status in ('approved', 'rejected'));

drop policy if exists batch_group_messages_select on public.batch_group_messages;
create policy batch_group_messages_select
  on public.batch_group_messages for select
  to authenticated
  using (
    (select private.is_admin())
    or exists (
      select 1 from public.batch_group_members m
      where m.group_id = batch_group_messages.group_id
        and m.user_id = (select auth.uid())
        and m.status = 'approved'
    )
  );

drop policy if exists batch_group_messages_insert on public.batch_group_messages;
create policy batch_group_messages_insert
  on public.batch_group_messages for insert
  to authenticated
  with check (
    sender_id = (select auth.uid())
    and (
      (select private.is_admin())
      or exists (
        select 1 from public.batch_group_members m
        where m.group_id = batch_group_messages.group_id
          and m.user_id = (select auth.uid())
          and m.status = 'approved'
      )
    )
  );

-- Seed Alumni (40-54) & Student (55-65) Male/Female groups
insert into public.batch_groups (batch, gender, kind, title)
select
  b::text,
  g,
  case when b <= 54 then 'alumni' else 'student' end,
  'Batch ' || b::text || ' · ' || case when g = 'male' then 'Male' else 'Female' end || ' Group'
from generate_series(40, 65) as b
cross join (values ('male'), ('female')) as genders(g)
on conflict (batch, gender) do nothing;
