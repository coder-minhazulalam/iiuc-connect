-- =============================================================================
-- IIUC Connect — let an admin who decided a claim have their account deleted
--
-- verification_requests.reviewer_id is "on delete set null", but the guard that
-- makes a decided claim final also refused that one write, so the account could
-- not be deleted. The guard now lets the reviewer reference be cleared when
-- nothing else in the row changes. Same idea as verification_events_guard.
-- Members hold no UPDATE grant on reviewer_id.
-- =============================================================================
create or replace function private.verification_requests_before_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.status <> 'pending' then
    -- The foreign key clearing the reviewer when that account is deleted.
    if old.reviewer_id is not null
       and new.reviewer_id is null
       and to_jsonb(new) - 'reviewer_id' = to_jsonb(old) - 'reviewer_id'
    then
      return new;
    end if;

    raise exception 'a decided verification request cannot be changed'
      using errcode = '22023';
  end if;

  if new.status = 'pending' then
    return new;
  end if;

  new.decided_at := now();
  if new.status in ('approved', 'rejected') then
    new.reviewer_id := auth.uid();
  end if;

  return new;
end;
$$;
