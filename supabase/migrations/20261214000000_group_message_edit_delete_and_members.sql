-- =============================================================================
-- IIUC Connect — Group Members Visibility + Message Edit/Delete RLS
-- =============================================================================

-- 1. Allow approved group members to see fellow members in their own group
drop policy if exists batch_group_members_select on public.batch_group_members;
create policy batch_group_members_select
  on public.batch_group_members for select
  to authenticated
  using (
    user_id = (select auth.uid())
    or (select private.is_admin())
    or exists (
      select 1 from public.batch_group_members mine
      where mine.group_id = batch_group_members.group_id
        and mine.user_id = (select auth.uid())
        and mine.status = 'approved'
    )
  );

-- 2. Allow sender (or admin) to edit and delete messages in batch_group_messages
grant update (body), delete on public.batch_group_messages to authenticated;

drop policy if exists batch_group_messages_update on public.batch_group_messages;
create policy batch_group_messages_update
  on public.batch_group_messages for update
  to authenticated
  using (sender_id = (select auth.uid()) or (select private.is_admin()))
  with check (sender_id = (select auth.uid()) or (select private.is_admin()));

drop policy if exists batch_group_messages_delete on public.batch_group_messages;
create policy batch_group_messages_delete
  on public.batch_group_messages for delete
  to authenticated
  using (sender_id = (select auth.uid()) or (select private.is_admin()));
