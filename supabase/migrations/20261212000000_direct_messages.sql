-- =============================================================================
-- IIUC Connect — One-to-One Direct Messaging (Alumni <-> Alumni / Student)
-- Initiated from Job Card Details to ask the posting Alumni directly.
-- =============================================================================

create table if not exists public.direct_messages (
  id             uuid primary key default gen_random_uuid(),
  sender_id      uuid not null references public.profiles (id) on delete cascade,
  recipient_id   uuid references public.profiles (id) on delete cascade,
  recipient_name text,
  job_id         text not null,
  job_title      text,
  body           text not null check (char_length(trim(body)) between 1 and 2000),
  created_at     timestamptz not null default now()
);

create index if not exists direct_messages_job_idx
  on public.direct_messages (job_id, created_at asc);

alter table public.direct_messages enable row level security;

grant select, insert on public.direct_messages to authenticated;

drop policy if exists direct_messages_select on public.direct_messages;
create policy direct_messages_select
  on public.direct_messages for select
  to authenticated
  using (
    sender_id = (select auth.uid())
    or recipient_id = (select auth.uid())
    or (select private.is_admin())
  );

drop policy if exists direct_messages_insert on public.direct_messages;
create policy direct_messages_insert
  on public.direct_messages for insert
  to authenticated
  with check (sender_id = (select auth.uid()));
