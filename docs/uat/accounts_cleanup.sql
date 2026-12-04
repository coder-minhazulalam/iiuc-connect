-- Removes what accounts_setup.sql made, with everything the participants did. Type the results into
-- the sheet first: this cannot be undone. Their pictures go from storage the next night.
begin;
create temp table uat_slots on commit drop as
  select r.slot_id from public.mentorship_requests r
   where r.mentee_id::text like 'aa100000-%' and r.status in ('pending', 'accepted');
delete from public.events where organiser_id::text like 'aa100000-%';
delete from auth.users where id::text like 'aa100000-%' and email like 'uat-%@example.com';
-- The times they had taken are free again.
update public.mentor_slots set status = 'open'
 where id in (select slot_id from uat_slots) and status in ('held', 'booked') and starts_at > now();
-- The made-up graduates cannot sign in any more, and lose the notices about the tests.
delete from public.notifications n using auth.users u where u.id = n.user_id and u.email like '%@demo.invalid' and u.encrypted_password <> '';
delete from auth.sessions s using auth.users u where u.id = s.user_id and u.email like '%@demo.invalid';
delete from auth.identities i using auth.users u where u.id = i.user_id and u.email like '%@demo.invalid';
update auth.users set encrypted_password = null where email like '%@demo.invalid' and encrypted_password <> '';
commit;
select count(*) as left_over from auth.users where id::text like 'aa100000-%' or (email like '%@demo.invalid' and encrypted_password <> '');
