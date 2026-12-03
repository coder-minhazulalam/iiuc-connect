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

-- WHEN REAL MEMBERS ARE ONBOARDED: remove the accounts and everything they own.
delete from auth.users where id::text like 'e2ef4000-%' and email like 'tmp-forms-%@example.com';
