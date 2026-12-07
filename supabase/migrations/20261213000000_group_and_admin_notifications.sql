-- =============================================================================
-- IIUC Connect — Notifications for Admin Direct Approval & Batch Group Join
-- Also fixes mojibake in batch_groups.title and enables Realtime on notifications.
-- =============================================================================

-- 1. Fix any UTF-8 mojibake in batch_groups titles
update public.batch_groups
set title = replace(title, 'Â·', '·')
where title like '%Â·%';

-- 2. Update admin_verify_member to notify the approved member
create or replace function public.admin_verify_member(
  p_user_id uuid,
  p_affiliation public.affiliation
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin_id uuid := auth.uid();
  v_target_status public.verification_status;
begin
  if v_admin_id is null or not private.is_admin() then
    raise exception 'admin access required';
  end if;

  v_target_status := case
    when p_affiliation = 'alumni' then 'verified_alumni'::public.verification_status
    else 'verified_student'::public.verification_status
  end;

  update public.profiles
  set affiliation = p_affiliation,
      verification_status = v_target_status,
      updated_at = now()
  where id = p_user_id;

  update public.verification_requests
  set status = 'approved',
      reviewed_by = v_admin_id,
      reviewed_at = now(),
      review_notes = coalesce(review_notes, 'Approved directly by admin')
  where user_id = p_user_id
    and status = 'pending';

  perform private.notify(
    p_user_id,
    'verification_approved'::public.notification_kind,
    '/profile'
  );
end;
$$;

-- 3. Notify admins on new batch_group_members request, and notify member on approval/rejection
create or replace function private.notify_batch_group_member_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin record;
begin
  if tg_op = 'INSERT' and new.status = 'pending' then
    for v_admin in
      select id from public.profiles where role = 'admin'
    loop
      perform private.notify(
        v_admin.id,
        'verification_waiting'::public.notification_kind,
        '/admin/verifications'
      );
    end loop;
  elsif tg_op = 'UPDATE' and old.status is distinct from new.status then
    if new.status = 'approved' then
      perform private.notify(
        new.user_id,
        'verification_approved'::public.notification_kind,
        '/messages'
      );
    elsif new.status = 'rejected' then
      perform private.notify(
        new.user_id,
        'verification_rejected'::public.notification_kind,
        '/messages'
      );
    end if;
  end if;
  return new;
end;
$$;

revoke all on function private.notify_batch_group_member_change() from public;

drop trigger if exists batch_group_members_notify on public.batch_group_members;
create trigger batch_group_members_notify
  after insert or update of status on public.batch_group_members
  for each row execute function private.notify_batch_group_member_change();

-- 4. Ensure Realtime publication includes notifications, group chat, community, and DMs
do $$
declare
  t text;
begin
  foreach t in array array[
    'notifications',
    'batch_group_members',
    'batch_group_messages',
    'community_posts',
    'community_post_likes',
    'community_post_comments',
    'direct_messages'
  ]
  loop
    if exists (
      select 1 from pg_tables where schemaname = 'public' and tablename = t
    ) and not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end;
$$;
