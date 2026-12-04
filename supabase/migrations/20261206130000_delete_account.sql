-- =============================================================================
-- IIUC Connect — deleting your own account (D-064, D-067)
--
-- The database checks the password itself, so an open session on a shared phone is
-- not enough. Foreign keys do most of the rest: what is the member's goes, logs and
-- past events stay without a name, coming events are cancelled and seats move on.
-- Files follow in the nightly job, which deletes what no row points to.
-- =============================================================================

-- Wrong passwords only. Gone with the account.
create table private.deletion_attempts (
  id       bigint generated always as identity primary key,
  user_id  uuid not null references public.profiles (id) on delete cascade,
  tried_at timestamptz not null default now()
);
create index deletion_attempts_user_idx on private.deletion_attempts (user_id, tried_at);
alter table private.deletion_attempts enable row level security;
revoke all on private.deletion_attempts from public, anon, authenticated, service_role;

-- Answers 'deleted', 'wrong_password' or 'too_many'. A wrong password is an answer and
-- not an error, because an error would also undo the count of tries.
create function public.delete_my_account(p_password text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := (select auth.uid());
  v_role public.user_role;
  v_status public.verification_status;
  v_hash text;
begin
  -- Claims before the profile, the order in which a decision and a suspension lock them.
  perform 1 from public.verification_requests r where r.user_id = v_me and r.status = 'pending' for update;
  -- Admins go one at a time, so the last two cannot both see the other and leave none.
  if private.is_admin() then
    perform 1 from public.profiles p where p.role = 'admin' order by p.id for update;
  end if;
  -- The lock also makes tries sent together count each other.
  select p.role, p.verification_status into v_role, v_status from public.profiles p where p.id = v_me for update;
  if not found then
    raise exception 'not for you' using errcode = '42501';
  end if;
  -- Or deleting and signing up again would undo the suspension.
  if v_status = 'suspended' then
    raise exception 'suspended' using errcode = '22023';
  end if;
  if v_role = 'admin' and not exists (select 1 from public.profiles p where p.role = 'admin' and p.id <> v_me) then
    raise exception 'last admin' using errcode = '22023';
  end if;

  delete from private.deletion_attempts a where a.user_id = v_me and a.tried_at <= now() - interval '1 hour';
  if (select count(*) from private.deletion_attempts a where a.user_id = v_me) >= 5 then
    return 'too_many';
  end if;
  select nullif(u.encrypted_password, '') into v_hash from auth.users u where u.id = v_me;
  if v_hash is null or p_password is null or extensions.crypt(p_password, v_hash) <> v_hash then
    insert into private.deletion_attempts (user_id) values (v_me);
    return 'wrong_password';
  end if;

  -- While both people still exist: the triggers free the time and tell the other one.
  update public.mentorship_requests r
     set status = 'cancelled'
    from public.mentor_slots s
   where s.id = r.slot_id
     and (r.mentee_id = v_me or r.mentor_id = v_me)
     and (r.status = 'pending' or (r.status = 'accepted' and s.starts_at > now()));

  delete from auth.users u where u.id = v_me;
  return 'deleted';
end;
$$;
revoke all on function public.delete_my_account(text) from public, anon;
grant execute on function public.delete_my_account(text) to authenticated;
