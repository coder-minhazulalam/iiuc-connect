-- The lasting test accounts for e2e/forms.py (D-058): ids e2ef4000-...-000000000001 to 3,
-- tmp-forms-1..3@example.com. Their password is in .env.e2e.local, which git ignores.
-- They stay until real members are onboarded; then run the last block.
-- Run one block at a time.

-- BEFORE A RUN: clear what earlier runs made, and let the other test accounts open the mentor.
begin;
delete from public.sessions where mentor_id::text like 'e2ef4000-%';
delete from public.mentorship_requests where mentor_id::text like 'e2ef4000-%';
delete from public.mentor_slots where mentor_id::text like 'e2ef4000-%';
delete from public.mentor_availability_rules where mentor_id::text like 'e2ef4000-%';
delete from public.mentor_profiles where id::text like 'e2ef4000-%';
delete from public.jobs where poster_id::text like 'e2ef4000-%';
delete from public.verification_requests where user_id::text like 'e2ef4000-%';
delete from public.notifications where user_id::text like 'e2ef4000-%';
update public.profiles set visibility = 'iiuc_community' where id = 'e2ef4000-0000-4000-8000-000000000001';
commit;

-- AFTER A RUN, always: leave nothing for testers to see or for the daily email job to send.
-- Removing the verification rows also lets the daily purge take the uploaded files.
begin;
delete from public.sessions where mentor_id::text like 'e2ef4000-%';
delete from public.mentorship_requests where mentor_id::text like 'e2ef4000-%';
delete from public.mentor_slots where mentor_id::text like 'e2ef4000-%';
delete from public.mentor_availability_rules where mentor_id::text like 'e2ef4000-%';
delete from public.mentor_profiles where id::text like 'e2ef4000-%';
delete from public.jobs where poster_id::text like 'e2ef4000-%';
delete from public.verification_requests where user_id::text like 'e2ef4000-%';
delete from public.notifications where user_id::text like 'e2ef4000-%';
update public.profiles set visibility = 'private' where id::text like 'e2ef4000-%';
commit;

-- BEFORE e2e/groups.py or e2e/verify.py: tmp-forms-1 is an admin for the length of the run only,
-- and tmp-forms-3 is a newcomer. Its password is not public, but demote it straight after.
update public.profiles set role = 'admin' where id = 'e2ef4000-0000-4000-8000-000000000001';

-- AFTER e2e/groups.py or e2e/verify.py, always. Run it before another run too.
begin;
update public.profiles set role = 'member' where id::text like 'e2ef4000-%';
delete from public.verification_requests where user_id = 'e2ef4000-0000-4000-8000-000000000003';
delete from public.member_sections where user_id = 'e2ef4000-0000-4000-8000-000000000003';
delete from public.student_directory where student_id like 'DEMO-E2E%';
update public.profile_private set student_id = null where user_id = 'e2ef4000-0000-4000-8000-000000000003';
select private.transition_verification(id, 'email_verified', null, 'e2e reset', null) from public.profiles
 where id = 'e2ef4000-0000-4000-8000-000000000003'
   and verification_status in ('affiliation_pending', 'verified_student', 'verified_alumni');
update public.profiles set full_name = 'Tmp Newcomer', affiliation = null, department = null, batch = null, graduation_year = null, visibility = 'private'
 where id = 'e2ef4000-0000-4000-8000-000000000003';
commit;

-- BEFORE e2e/events.py or scripts/events-last-seat.mjs: all three are in the made-up batch 999,
-- section Z (female), and tmp-forms-1 is an admin for the length of the run only.
begin;
select private.transition_verification(id, 'verified_student', null, 'e2e', null) from public.profiles
 where id = 'e2ef4000-0000-4000-8000-000000000003' and verification_status = 'email_verified';
update public.profiles set department = 'CSE', batch = '999' where id::text like 'e2ef4000-%';
insert into public.member_sections (user_id, section_letter, section_gender)
select id, 'Z', 'F' from public.profiles where id::text like 'e2ef4000-%' on conflict (user_id) do nothing;
update public.profiles set role = 'admin' where id = 'e2ef4000-0000-4000-8000-000000000001';
commit;

-- AFTER e2e/events.py or scripts/events-last-seat.mjs, always. Run it before another run too.
begin;
update public.profiles set role = 'member' where id::text like 'e2ef4000-%';
delete from public.events where organiser_id::text like 'e2ef4000-%';
delete from public.event_attendees where user_id::text like 'e2ef4000-%';
delete from public.member_sections where user_id::text like 'e2ef4000-%';
delete from public.notifications where user_id::text like 'e2ef4000-%';
update public.profiles set department = null, batch = null where id::text like 'e2ef4000-%';
select private.transition_verification(id, 'email_verified', null, 'e2e reset', null) from public.profiles
 where id = 'e2ef4000-0000-4000-8000-000000000003' and verification_status = 'verified_student';
commit;

-- WHEN REAL MEMBERS ARE ONBOARDED: remove the accounts and everything they own.
delete from auth.users where id::text like 'e2ef4000-%' and email like 'tmp-forms-%@example.com';
