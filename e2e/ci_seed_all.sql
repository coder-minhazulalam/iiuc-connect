-- Made-up people for the older browser scripts, in the throwaway database of .github/workflows/browser.yml.
-- Never run it on a hosted project. e2e/ci_run.sh runs it; each script then gets its block of test_accounts.sql.
-- The passwords of the e2e- accounts are the ones written in the scripts, which are public. Accounts with the same
-- addresses on the hosted database have passwords nobody knows (D-070). Keep it so.
begin;
create temp table who (id uuid, email text, password text, name text, kind public.affiliation, verified boolean);
insert into who values
  ('e2ef4000-0000-4000-8000-000000000001', 'tmp-forms-1@example.com', :'password', 'Tmp Mentor', 'alumni', true),
  ('e2ef4000-0000-4000-8000-000000000002', 'tmp-forms-2@example.com', :'password', 'Tmp Student', 'student', true),
  ('e2ef4000-0000-4000-8000-000000000003', 'tmp-forms-3@example.com', :'password', 'Tmp Newcomer', null, false),
  ('e2e61000-0000-4000-8000-000000000001', 'e2e-mentor@example.com', 'Mentor-Throwaway-6103!', 'Mia Mentor', 'alumni', true),
  ('e2e61000-0000-4000-8000-000000000002', 'e2e-private@example.com', 'Private-Throwaway-6103!', 'Priya Private', 'alumni', true),
  ('e2e61000-0000-4000-8000-000000000003', 'e2e-poster@example.com', 'Poster-Throwaway-6103!', 'Pia Poster', 'alumni', true),
  ('e2e61000-0000-4000-8000-000000000004', 'e2e-student1@example.com', 'Student1-Throwaway-6103!', 'Sid Student', 'student', true),
  ('e2e61000-0000-4000-8000-000000000005', 'e2e-student2@example.com', 'Student2-Throwaway-6103!', 'Sue Student', 'student', true),
  ('e2e70000-0000-4000-8000-000000000001', 'e2e-ui-audit@example.com', 'Audit-Throwaway-4417!', 'Ayesha Audit', 'student', true),
  ('e2e50000-0000-4000-8000-000000000001', 'e2e-search-viewer@example.com', 'Search-Throwaway-7741!', 'Vic Searcher', 'student', true),
  ('e2e50000-0000-4000-8000-000000000002', 'e2e-search-b@example.com', 'Search-Throwaway-7741!', 'Zoran Zymurgy', 'student', true),
  ('e2e50000-0000-4000-8000-000000000003', 'e2e-search-c@example.com', 'Search-Throwaway-7741!', 'Zafar Quillfeather', 'alumni', true),
  ('e2e50000-0000-4000-8000-000000000004', 'e2e-search-d@example.com', 'Search-Throwaway-7741!', 'Zeba Marlowe', 'student', true),
  ('e2e50000-0000-4000-8000-000000000005', 'e2e-search-e@example.com', 'Search-Throwaway-7741!', 'Zara Hiddenfield', 'student', true);
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data,
  raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token, email_change, email_change_token_new)
select id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', email,
       extensions.crypt(password, extensions.gen_salt('bf')), now(),
       '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''
  from who;
insert into auth.identities (id, user_id, provider_id, provider, identity_data, created_at, updated_at)
select gen_random_uuid(), id, id::text, 'email', jsonb_build_object('sub', id::text, 'email', email, 'email_verified', true), now(), now() from who;
update public.profiles p
   set full_name = w.name, affiliation = w.kind, visibility = case when w.name in ('Priya Private', 'Zara Hiddenfield') then 'private' else 'iiuc_community' end::public.profile_visibility,
       department = case when w.verified and w.email not like 'tmp-%' then 'CSE' end, batch = case when w.email = 'e2e-ui-audit@example.com' then '55' end
  from who w where p.id = w.id;
select private.transition_verification(id, 'affiliation_pending', null, 'e2e', null) from who where verified;
select private.transition_verification(id, case kind when 'alumni' then 'verified_alumni' else 'verified_student' end::public.verification_status, null, 'e2e', null)
  from who where verified;

update public.profiles set skills = '{zymurgy}' where full_name in ('Zafar Quillfeather', 'Zara Hiddenfield');
update public.profiles set headline = 'Data engineer' where full_name = 'Zafar Quillfeather';
update public.profiles set bio = 'I dabble in zymurgy at weekends.' where full_name = 'Zeba Marlowe';
insert into public.mentor_profiles (id) select id from who where name in ('Mia Mentor', 'Priya Private');
insert into public.mentor_slots (mentor_id, starts_at) select id, now() + interval '3 days' from who where name = 'Priya Private';
commit;
