-- =============================================================================
-- IIUC Connect — deleting your own account (D-064, D-067)
--
-- The database checks the password itself, so an open session on a shared phone is
-- not enough. Foreign keys do most of the rest: what is the member's goes, logs and
-- past events stay without a name, coming events are cancelled and seats move on.
-- Files follow in the nightly job, which deletes what no row points to.
-- =============================================================================

-- Gone with the account.
create table private.deletion_attempts (
  id       bigint generated always as identity primary key,
  user_id  uuid not null references public.profiles (id) on delete cascade,
  matched  boolean not null,
  tried_at timestamptz not null default clock_timestamp()
);
create index deletion_attempts_user_idx on private.deletion_attempts (user_id, tried_at);
alter table private.deletion_attempts enable row level security;
revoke all on private.deletion_attempts from public, anon, authenticated, service_role;

-- Two calls, each its own transaction. The caller shapes the query around a call and can
-- make it fail afterwards, which undoes what the call wrote. If one call both counted the
-- try and gave the answer, they could read the answer and undo the count. So this one
-- counts and answers nothing, and the next one answers from what is already counted.
create function public.try_my_password(p_password text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := (select auth.uid());
  v_hash text;
begin
  -- The lock makes tries sent together count each other.
  perform 1 from public.profiles p where p.id = v_me for update;
  if not found then
    raise exception 'not for you' using errcode = '42501';
  end if;
  delete from private.deletion_attempts a where a.user_id = v_me and a.tried_at <= now() - interval '1 hour';
  if (select count(*) from private.deletion_attempts a where a.user_id = v_me and not a.matched) >= 5 then
    return;
  end if;
  select nullif(u.encrypted_password, '') into v_hash from auth.users u where u.id = v_me;
  insert into private.deletion_attempts (user_id, matched)
  values (v_me, coalesce(extensions.crypt(p_password, v_hash) = v_hash, false));
end;
$$;

-- Answers 'deleted', 'wrong_password' or 'too_many'.
create function public.delete_my_account()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := (select auth.uid());
  v_role public.user_role;
  v_status public.verification_status;
begin
  -- Claims before the profile, the order in which a decision and a suspension lock them.
  perform 1 from public.verification_requests r where r.user_id = v_me and r.status = 'pending' for update;
  -- Admins go one at a time, so the last two cannot both see the other and leave none.
  if private.is_admin() then
    perform 1 from public.profiles p where p.role = 'admin' order by p.id for update;
  end if;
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

  if (select count(*) from private.deletion_attempts a
       where a.user_id = v_me and not a.matched and a.tried_at > now() - interval '1 hour') >= 5 then
    return 'too_many';
  end if;
  -- The last try, and only for a minute.
  if not coalesce((select a.matched and a.tried_at > now() - interval '1 minute'
                     from private.deletion_attempts a where a.user_id = v_me order by a.id desc limit 1), false) then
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
revoke all on function public.try_my_password(text) from public, anon;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.try_my_password(text) to authenticated;
grant execute on function public.delete_my_account() to authenticated;
