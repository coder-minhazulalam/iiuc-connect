-- =============================================================================
-- IIUC Connect — rules for new claims (D-060)
--
-- CSE only, a plain batch number, one spelling of a student ID, and a section
-- for students. A trigger and not CHECK constraints: a check also runs when an
-- old, decided claim is touched by the foreign key that clears a deleted
-- reviewer (D-053), and would block that deletion. Empty values are left to the
-- checks the table already has.
-- =============================================================================
create function private.verification_requests_check_new()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.claimed_department <> 'CSE' then
    raise exception 'only CSE is open' using errcode = '23514';
  end if;
  if new.claimed_batch !~ '^[1-9][0-9]{0,2}$' then
    raise exception 'a batch is a number such as 55' using errcode = '23514';
  end if;
  if new.claimed_student_id <> upper(btrim(new.claimed_student_id)) then
    raise exception 'a student ID is written in capitals' using errcode = '23514';
  end if;
  if new.claimed_affiliation = 'student' and new.claimed_section_letter is null then
    raise exception 'a student gives their section' using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke all on function private.verification_requests_check_new() from public;

create trigger verification_requests_check_new
  before insert on public.verification_requests
  for each row execute function private.verification_requests_check_new();
