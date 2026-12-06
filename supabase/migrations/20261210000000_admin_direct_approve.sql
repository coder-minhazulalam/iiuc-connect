-- =============================================================================
-- IIUC Connect — Admin Direct Member Approval RPC
-- Allows an admin to directly approve a signed-up member as Student or Alumni
-- from Admin Dashboard -> User Management (even before document upload).
-- =============================================================================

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

  -- Close any pending verification requests for this member as approved.
  update public.verification_requests
  set status = 'approved',
      reviewed_by = v_admin_id,
      reviewed_at = now(),
      review_notes = coalesce(review_notes, 'Approved directly by admin')
  where user_id = p_user_id
    and status = 'pending';
end;
$$;

revoke all on function public.admin_verify_member(uuid, public.affiliation) from public;
grant execute on function public.admin_verify_member(uuid, public.affiliation) to authenticated;
