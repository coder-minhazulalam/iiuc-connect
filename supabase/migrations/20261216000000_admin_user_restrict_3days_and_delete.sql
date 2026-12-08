-- =============================================================================
-- IIUC Connect — Admin 3-Day Restriction (Auto-Reset) & Member Deletion
-- =============================================================================

alter table public.profiles
  add column if not exists restricted_until timestamptz,
  add column if not exists pre_restrict_status public.verification_status;

create or replace function public.admin_restrict_member(
  p_user_id uuid,
  p_restrict boolean,
  p_days integer default 3
)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin_id uuid := auth.uid();
  v_role public.user_role;
  v_affiliation public.affiliation;
  v_current_status public.verification_status;
  v_pre_status public.verification_status;
  v_until timestamptz;
begin
  if v_admin_id is null or not private.is_admin() then
    raise exception 'admin access required';
  end if;

  if p_user_id = v_admin_id then
    raise exception 'cannot restrict yourself';
  end if;

  select role, affiliation, verification_status, pre_restrict_status
  into v_role, v_affiliation, v_current_status, v_pre_status
  from public.profiles
  where id = p_user_id;

  if not found then
    raise exception 'member not found';
  end if;

  if v_role = 'admin' then
    raise exception 'cannot restrict an admin';
  end if;

  if p_restrict then
    v_until := now() + make_interval(days => greatest(1, coalesce(p_days, 3)));
    update public.profiles
    set pre_restrict_status = case
          when verification_status <> 'suspended' then verification_status
          else coalesce(pre_restrict_status, case when affiliation = 'alumni' then 'verified_alumni'::public.verification_status when affiliation = 'student' then 'verified_student'::public.verification_status else 'unverified'::public.verification_status end)
        end,
        verification_status = 'suspended',
        restricted_until = v_until,
        updated_at = now()
    where id = p_user_id;
    return v_until;
  else
    update public.profiles
    set verification_status = coalesce(
          v_pre_status,
          case
            when v_affiliation = 'alumni' then 'verified_alumni'::public.verification_status
            when v_affiliation = 'student' then 'verified_student'::public.verification_status
            else 'unverified'::public.verification_status
          end
        ),
        restricted_until = null,
        pre_restrict_status = null,
        updated_at = now()
    where id = p_user_id;
    return null;
  end if;
end;
$$;

revoke all on function public.admin_restrict_member(uuid, boolean, integer) from public;
grant execute on function public.admin_restrict_member(uuid, boolean, integer) to authenticated;

create or replace function public.auto_reset_my_restriction()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_affiliation public.affiliation;
  v_pre public.verification_status;
  v_until timestamptz;
begin
  if v_uid is null then
    return false;
  end if;

  select affiliation, pre_restrict_status, restricted_until
  into v_affiliation, v_pre, v_until
  from public.profiles
  where id = v_uid;

  if v_until is not null and v_until <= now() then
    update public.profiles
    set verification_status = coalesce(
          v_pre,
          case
            when v_affiliation = 'alumni' then 'verified_alumni'::public.verification_status
            when v_affiliation = 'student' then 'verified_student'::public.verification_status
            else 'unverified'::public.verification_status
          end
        ),
        restricted_until = null,
        pre_restrict_status = null,
        updated_at = now()
    where id = v_uid;
    return true;
  end if;

  return false;
end;
$$;

revoke all on function public.auto_reset_my_restriction() from public;
grant execute on function public.auto_reset_my_restriction() to authenticated;

create or replace function public.admin_delete_member(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin_id uuid := auth.uid();
  v_role public.user_role;
begin
  if v_admin_id is null or not private.is_admin() then
    raise exception 'admin access required';
  end if;

  if p_user_id = v_admin_id then
    raise exception 'cannot delete yourself';
  end if;

  select role into v_role from public.profiles where id = p_user_id;
  if not found then
    raise exception 'member not found';
  end if;
  if v_role = 'admin' then
    raise exception 'cannot delete an admin';
  end if;

  delete from auth.users where id = p_user_id;
end;
$$;

revoke all on function public.admin_delete_member(uuid) from public;
grant execute on function public.admin_delete_member(uuid) to authenticated;
