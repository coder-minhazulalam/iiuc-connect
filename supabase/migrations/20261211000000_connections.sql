-- =============================================================================
-- IIUC Connect — Networking & Connections (12. Networking & Connections)
-- =============================================================================

create table if not exists public.connections (
  id           uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles (id) on delete cascade,
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  status       text not null default 'pending' check (status in ('pending', 'accepted', 'rejected')),
  created_at   timestamptz not null default now(),
  decided_at   timestamptz,
  unique (requester_id, recipient_id),
  check (requester_id <> recipient_id)
);

alter table public.connections enable row level security;

grant select, insert, update on public.connections to authenticated;

drop policy if exists connections_select on public.connections;
create policy connections_select
  on public.connections for select
  to authenticated
  using (
    requester_id = (select auth.uid())
    or recipient_id = (select auth.uid())
    or (select private.is_admin())
  );

drop policy if exists connections_insert on public.connections;
create policy connections_insert
  on public.connections for insert
  to authenticated
  with check (
    requester_id = (select auth.uid())
    and status = 'pending'
  );

drop policy if exists connections_update_recipient on public.connections;
create policy connections_update_recipient
  on public.connections for update
  to authenticated
  using (recipient_id = (select auth.uid()))
  with check (recipient_id = (select auth.uid()) and status in ('accepted', 'rejected'));
