-- Made-up people for e2e/safety.py in the throwaway database of .github/workflows/browser.yml.
-- Never run it on a hosted project. The password is made up for each run:
--   psql "$DB_URL" -v ON_ERROR_STOP=1 -v password="$FORMS_PASSWORD" -f e2e/ci_seed.sql
-- 1 Admin (graduate), 2 Graduate with times, two jobs, an event and a coming session, 3 Student,
-- 4 Student seen by nobody, who asked the graduate for a time.
begin;
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data,
  raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token, email_change, email_change_token_new)
select ('e2ef4000-0000-4000-8000-00000000000' || n)::uuid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'tmp-forms-' || n || '@example.com', extensions.crypt(:'password', extensions.gen_salt('bf')), now(),
       '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''
  from generate_series(1, 4) n;
insert into auth.identities (id, user_id, provider_id, provider, identity_data, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text, 'email', jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true), now(), now()
  from auth.users u where u.email like 'tmp-forms-%@example.com';

create temp table who (n int, id uuid, name text, kind public.affiliation);
insert into who
select n, ('e2ef4000-0000-4000-8000-00000000000' || n)::uuid, (array['Check Admin', 'Check Graduate', 'Check Student', 'Check Hidden'])[n],
       case when n <= 2 then 'alumni' else 'student' end::public.affiliation
  from generate_series(1, 4) n;
update public.profiles p
   set full_name = w.name, affiliation = w.kind, department = 'CSE', batch = '999', headline = 'A made-up person',
       visibility = case when w.n = 4 then 'private' else 'iiuc_community' end::public.profile_visibility,
       role = case when w.n = 1 then 'admin' else 'member' end::public.user_role
  from who w where p.id = w.id;
select private.transition_verification(id, 'affiliation_pending', null, 'e2e', null) from who;
select private.transition_verification(id, case kind when 'alumni' then 'verified_alumni' else 'verified_student' end::public.verification_status, null, 'e2e', null) from who;

insert into public.mentor_profiles (id, expertise_areas) select id, array['Checks'] from who where n = 2;
insert into public.mentor_slots (id, mentor_id, starts_at)
select ('e2ef4000-0000-4000-8000-0000000000a' || d)::uuid, (select id from who where n = 2), date_trunc('hour', now()) + d * interval '1 day'
  from generate_series(1, 3) d;
insert into public.jobs (id, poster_id, title, company, job_type, description)
select ('e2ef4000-0000-4000-8000-0000000000' || x.code)::uuid, id, x.title, 'Made-up Ltd', 'full_time', x.words
  from who, (values ('b1', 'Check engineer', 'A made-up job that exists only for this browser check.'),
                    ('b2', 'Check fee collector', 'Send 500 taka before the interview, please.')) x (code, title, words)
 where n = 2;
insert into public.events (id, organiser_id, type, title, description, starts_at, ends_at, place, online, audience, status, approved_at)
select 'e2ef4000-0000-4000-8000-0000000000c1', id, 'gathering', 'Check get-together', 'A made-up event that exists only for this browser check.',
       now() + interval '3 days', now() + interval '3 days 2 hours', 'Lab 1', false, 'community', 'approved', now() from who where n = 2;

-- The student has a session with the graduate tomorrow. The rules look at who is signed in.
insert into public.mentorship_requests (slot_id, mentee_id, mentor_id, duration_minutes, goal, question_1)
select 'e2ef4000-0000-4000-8000-0000000000a1', s.id, g.id, 20, 'A goal for a browser check', 'A question?'
  from who s, who g where s.n = 3 and g.n = 2;
select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true) from who where n = 2;
update public.mentorship_requests set status = 'accepted', meeting_url = 'https://meet.example.com/e2e';

-- The student seen by nobody asks for another time and waits for an answer.
insert into public.mentorship_requests (slot_id, mentee_id, mentor_id, duration_minutes, goal, question_1)
select 'e2ef4000-0000-4000-8000-0000000000a3', s.id, g.id, 20, 'A second goal for a browser check', 'Another question?'
  from who s, who g where s.n = 4 and g.n = 2;
commit;
