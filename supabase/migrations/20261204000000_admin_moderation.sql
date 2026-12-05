-- =============================================================================
-- IIUC Connect — Admin User Restriction & Content Moderation
-- =============================================================================

alter table public.profiles
  add column if not exists is_restricted boolean not null default false;

-- Allow admins to update is_restricted on any non-admin member profile.
grant update (is_restricted) on public.profiles to authenticated;

drop policy if exists profiles_admin_restrict on public.profiles;
create policy profiles_admin_restrict
  on public.profiles for update
  to authenticated
  using ((select private.is_admin()) and id <> (select auth.uid()))
  with check ((select private.is_admin()) and id <> (select auth.uid()));

-- Allow admins to close or reopen any job post.
drop policy if exists jobs_admin_moderate on public.jobs;
create policy jobs_admin_moderate
  on public.jobs for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

-- Prevent restricted users from posting new jobs.
create or replace function private.block_restricted_poster()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.profiles p
    where p.id = new.poster_id and p.is_restricted = true
  ) then
    raise exception 'Your account is restricted from posting.' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists jobs_block_restricted on public.jobs;
create trigger jobs_block_restricted
  before insert on public.jobs
  for each row execute function private.block_restricted_poster();
