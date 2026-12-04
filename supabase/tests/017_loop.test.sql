-- =============================================================================
-- IIUC Connect — pgTAP tests for notices, session closing, graduating and the
-- email queue (D-062). One rolled-back transaction; every check looks only at
-- its own fictional people, so it also runs beside other data.
-- 01 Admin, 02 Admin2, 03 Student, 04 Graduate (mentor), 05 Newcomer, 06 Outsider.
-- =============================================================================
begin;

create extension if not exists pgtap with schema extensions;

create temp table _tap_out (seq serial primary key, line text not null);
grant all on _tap_out to public;
grant all on sequence _tap_out_seq_seq to public;

insert into _tap_out (line) select extensions.plan(55);

create function pg_temp.act(n int) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', 'a7000000-0000-4000-8000-00000000000' || n, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.person(n int) returns uuid language sql as $$
  select ('a7000000-0000-4000-8000-00000000000' || n)::uuid;
$$;
create function pg_temp.notices(n int, k text) returns int language sql security definer as $$
  select count(*)::int from public.notifications where user_id = pg_temp.person(n) and kind::text = k;
$$;

-- A real-looking domain, because made-up ones are never emailed. Nothing is sent: the test is rolled back.
insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at)
select pg_temp.person(n), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'loop' || n || case when n = 6 then '@demo.invalid' else '@loop-check.dev' end, now()
  from generate_series(1, 6) n;
update public.profiles set full_name = 'Loop ' || right(id::text, 1) where id::text like 'a7000000-%';
update public.profiles set role = 'admin' where id in (pg_temp.person(1), pg_temp.person(2));
select private.transition_verification(pg_temp.person(1), 'affiliation_pending', null, 'test', null);
select private.transition_verification(pg_temp.person(1), 'verified_alumni', null, 'test', null);

-- -----------------------------------------------------------------------------
-- 1. A claim alerts admins, and its result reaches the member
-- -----------------------------------------------------------------------------
set local role authenticated;
select pg_temp.act(3);
insert into _tap_out (line) select extensions.lives_ok(
  $$ insert into public.verification_requests (method, claimed_affiliation, claimed_student_id, claimed_department, claimed_batch, claimed_section_letter, claimed_section_gender)
     values ('document', 'student', 'DEMO-LOOP3', 'CSE', '997', 'Z', 'M') $$, 'a student sends a claim');
insert into _tap_out (line) select extensions.is(pg_temp.notices(1, 'verification_waiting'), 1, 'an admin is told');
insert into _tap_out (line) select extensions.is(pg_temp.notices(2, 'verification_waiting'), 1, 'so is the other admin');
insert into _tap_out (line) select extensions.is(pg_temp.notices(3, 'verification_waiting'), 0, 'a member is not');

update public.verification_requests set status = 'cancelled' where user_id = pg_temp.person(3);
insert into public.verification_requests (method, claimed_affiliation, claimed_student_id, claimed_department, claimed_batch, claimed_section_letter, claimed_section_gender)
     values ('document', 'student', 'DEMO-LOOP3', 'CSE', '997', 'Z', 'M');
insert into _tap_out (line) select extensions.is(pg_temp.notices(1, 'verification_waiting'), 1,
  'withdrawing and sending again within the hour does not alert admins twice');
insert into _tap_out (line) select extensions.is(
  pg_temp.notices(3, 'verification_rejected') + pg_temp.notices(3, 'verification_approved'), 0,
  'withdrawing your own claim tells you nothing');

select pg_temp.act(1);
update public.verification_requests set status = 'rejected', review_notes = 'Too blurred.' where user_id = pg_temp.person(3) and status = 'pending';
insert into _tap_out (line) select extensions.is(pg_temp.notices(3, 'verification_rejected'), 1, 'a refusal reaches the member');
select pg_temp.act(3);
insert into public.verification_requests (method, claimed_affiliation, claimed_student_id, claimed_department, claimed_batch, claimed_section_letter, claimed_section_gender)
     values ('document', 'student', 'DEMO-LOOP3', 'CSE', '997', 'Z', 'M');
select pg_temp.act(1);
update public.verification_requests set status = 'approved' where user_id = pg_temp.person(3) and status = 'pending';
insert into _tap_out (line) select extensions.is(pg_temp.notices(3, 'verification_approved'), 1, 'an approval reaches the member');

-- An admin's own claim does not alert them.
select pg_temp.act(2);
insert into public.verification_requests (method, claimed_affiliation, claimed_student_id, claimed_department, claimed_batch, claimed_graduation_year)
     values ('document', 'alumni', 'DEMO-LOOP2', 'CSE', '997', 2020);
insert into _tap_out (line) select extensions.is(pg_temp.notices(2, 'verification_waiting'), 1, 'an admin is not told of their own claim');

-- The daily nudge.
reset role;
update public.notifications set created_at = now() - interval '2 days' where user_id::text like 'a7000000-%';
select private.nudge_admins();
insert into _tap_out (line) select extensions.is(pg_temp.notices(1, 'verification_waiting'), 1, 'a fresh claim is not nudged');
update public.verification_requests set created_at = now() - interval '13 hours' where user_id = pg_temp.person(2);
select private.nudge_admins();
insert into _tap_out (line) select extensions.is(pg_temp.notices(1, 'verification_waiting'), 2, 'a claim waiting over 12 hours is');
select private.nudge_admins();
insert into _tap_out (line) select extensions.is(pg_temp.notices(1, 'verification_waiting'), 2, 'once, not on every run');

-- -----------------------------------------------------------------------------
-- 2. A waiting event alerts admins
-- -----------------------------------------------------------------------------
set local role authenticated;
select pg_temp.act(3);
insert into _tap_out (line) select extensions.lives_ok(
  $$ select public.create_event('gathering', 'Loop tea', 'Tea and talk for everyone who can come.',
       now() + interval '3 days', now() + interval '3 days 1 hour', 'community', p_place => 'Canteen') $$,
  'a member sends an event');
insert into _tap_out (line) select extensions.is(pg_temp.notices(1, 'event_waiting'), 1, 'an admin is told of it');
select pg_temp.act(1);
select public.create_event('gathering', 'Admin tea', 'Tea and talk for everyone who can come.',
       now() + interval '3 days', now() + interval '3 days 1 hour', 'community', p_place => 'Canteen');
insert into _tap_out (line) select extensions.is(pg_temp.notices(2, 'event_waiting'), 1, 'an admin''s own event, approved at once, alerts nobody');

-- -----------------------------------------------------------------------------
-- 3. A student becomes a graduate
-- -----------------------------------------------------------------------------
select pg_temp.act(3);
insert into _tap_out (line) select extensions.throws_ok(
  $$ insert into public.verification_requests (method, claimed_affiliation, claimed_student_id, claimed_department, claimed_batch, claimed_section_letter, claimed_section_gender)
     values ('document', 'student', 'DEMO-LOOP3', 'CSE', '997', 'Z', 'M') $$,
  '22023', null, 'a verified student cannot claim to be a student again');
insert into _tap_out (line) select extensions.throws_ok(
  $$ insert into public.verification_requests (method, claimed_affiliation, claimed_student_id, claimed_department, claimed_batch, claimed_graduation_year)
     values ('document', 'alumni', 'DEMO-OTHER', 'CSE', '997', 2026) $$,
  '22023', 'a verified student keeps their student ID and batch', 'nor change their student ID by graduating');
insert into _tap_out (line) select extensions.throws_ok(
  $$ insert into public.verification_requests (method, claimed_affiliation, claimed_student_id, claimed_department, claimed_batch, claimed_graduation_year)
     values ('document', 'alumni', 'DEMO-LOOP3', 'CSE', '996', 2026) $$,
  '22023', 'a verified student keeps their student ID and batch', 'nor their batch');
insert into _tap_out (line) select extensions.lives_ok(
  $$ insert into public.verification_requests (method, claimed_affiliation, claimed_student_id, claimed_department, claimed_batch, claimed_section_letter, claimed_section_gender, claimed_graduation_year)
     values ('document', 'alumni', 'DEMO-LOOP3', 'CSE', '997', 'Z', 'M', 2026) $$, 'a verified student says they graduated');
insert into _tap_out (line) select extensions.is(
  (select verification_status::text from public.profiles where id = pg_temp.person(3)), 'verified_student',
  'they stay verified while it is checked');
select pg_temp.act(1);
update public.verification_requests set status = 'rejected', review_notes = 'Not a certificate.' where user_id = pg_temp.person(3) and status = 'pending';
insert into _tap_out (line) select extensions.is(
  (select verification_status::text from public.profiles where id = pg_temp.person(3)), 'verified_student', 'a refusal leaves them verified');
select pg_temp.act(3);
insert into public.verification_requests (method, claimed_affiliation, claimed_student_id, claimed_department, claimed_batch, claimed_graduation_year)
     values ('document', 'alumni', 'DEMO-LOOP3', 'CSE', '997', 2026);
update public.verification_requests set status = 'cancelled' where user_id = pg_temp.person(3) and status = 'pending';
insert into _tap_out (line) select extensions.is(
  (select verification_status::text from public.profiles where id = pg_temp.person(3)), 'verified_student', 'so does withdrawing it');
insert into _tap_out (line) select extensions.lives_ok(
  $$ insert into public.verification_requests (method, claimed_affiliation, claimed_student_id, claimed_department, claimed_batch, claimed_section_letter, claimed_section_gender, claimed_graduation_year)
     values ('document', 'alumni', 'DEMO-LOOP3', 'CSE', '997', 'Z', 'M', 2026) $$, 'they can send it again');
insert into _tap_out (line) select extensions.throws_ok(
  $$ update public.verification_requests set status = 'approved' where user_id = pg_temp.person(3) and status = 'pending' $$,
  '42501', null, 'they cannot approve it themselves');
-- While it waits an admin corrects the batch, and the directory says something else again.
reset role;
update public.profiles set batch = '998' where id = pg_temp.person(3);
insert into public.student_directory (student_id, full_name, batch, section_letter, section_gender)
values ('DEMO-LOOP3', 'Loop 3', '995', 'Y', 'M');
set local role authenticated;
select pg_temp.act(1);
update public.verification_requests set status = 'approved' where user_id = pg_temp.person(3) and status = 'pending';
insert into _tap_out (line) select extensions.results_eq(
  $$ select verification_status::text, affiliation::text, batch, graduation_year::int from public.profiles where id = pg_temp.person(3) $$,
  $$ values ('verified_alumni', 'alumni', '998', 2026) $$, 'approval makes them a graduate and keeps the batch on their record');
insert into _tap_out (line) select extensions.is(
  (select count(*)::int from public.member_sections where user_id = pg_temp.person(3)), 0,
  'nor does it apply a directory difference that no admin has applied');
insert into _tap_out (line) select extensions.is(
  (select count(*)::int from public.verification_events where user_id = pg_temp.person(3)
     and from_status = 'verified_student' and to_status = 'verified_alumni' and actor_id = pg_temp.person(1)), 1,
  'and the log says who approved it');
select pg_temp.act(3);
insert into _tap_out (line) select extensions.throws_ok(
  $$ insert into public.verification_requests (method, claimed_affiliation, claimed_student_id, claimed_department, claimed_batch, claimed_graduation_year)
     values ('document', 'alumni', 'DEMO-LOOP3', 'CSE', '997', 2026) $$,
  '22023', null, 'a verified graduate has nothing left to claim');

-- -----------------------------------------------------------------------------
-- 4. Sessions: reminders, closing by either side, closing by the job
-- -----------------------------------------------------------------------------
reset role;
select set_config('request.jwt.claims', '', true);
select private.transition_verification(pg_temp.person(n), 'affiliation_pending', null, 'test', null) from generate_series(4, 5) n;
select private.transition_verification(pg_temp.person(4), 'verified_alumni', null, 'test', null);
select private.transition_verification(pg_temp.person(5), 'verified_student', null, 'test', null);
update public.profiles set affiliation = 'alumni' where id = pg_temp.person(4);
insert into public.mentor_profiles (id, expertise_areas, accepting_requests, max_sessions_per_week) values (pg_temp.person(4), array['Loops'], true, 7);

-- Sessions made directly, because a request cannot be for a time in the past.
create temp table _s (name text primary key, id uuid not null default gen_random_uuid(), slot uuid not null default gen_random_uuid(),
                      request uuid not null default gen_random_uuid(), starts timestamptz not null, made timestamptz not null);
grant select on _s to public;
insert into _s (name, starts, made) values
  ('tomorrow', now() + interval '20 hours',   now() - interval '5 days'),
  ('booked_today', now() + interval '21 hours', now() - interval '1 minute'),
  ('soon',     now() + interval '40 minutes', now() - interval '5 days'),
  ('next_week', now() + interval '7 days',    now() - interval '5 days'),
  ('ended',    now() - interval '1 hour',     now() - interval '5 days'),
  ('ended_b',  now() - interval '2 hours',    now() - interval '5 days'),
  ('forgotten', now() - interval '4 days',    now() - interval '9 days');
alter table public.mentorship_requests disable trigger user;
insert into public.mentor_slots (id, mentor_id, starts_at, status) select slot, pg_temp.person(4), starts, 'booked' from _s;
insert into public.mentorship_requests (id, slot_id, mentee_id, mentor_id, duration_minutes, goal, question_1, status, meeting_url)
  select request, slot, pg_temp.person(5), pg_temp.person(4), 20, 'A goal that is long enough', 'A question?', 'accepted', 'https://meet.example/x' from _s;
alter table public.mentorship_requests enable trigger user;
insert into public.sessions (id, request_id, mentor_id, mentee_id, starts_at, duration_minutes, meeting_url, created_at)
  select id, request, pg_temp.person(4), pg_temp.person(5), starts, 20, 'https://meet.example/x', made from _s;

select private.remind_sessions();
insert into _tap_out (line) select extensions.is(pg_temp.notices(4, 'session_reminder'), 1, 'the mentor is reminded the day before, once, and not of one booked today');
insert into _tap_out (line) select extensions.is(pg_temp.notices(5, 'session_reminder'), 1, 'so is the mentee');
insert into _tap_out (line) select extensions.is(pg_temp.notices(4, 'session_soon'), 1, 'the mentor is reminded within the hour');
insert into _tap_out (line) select extensions.is(pg_temp.notices(5, 'session_soon'), 1, 'so is the mentee');
insert into _tap_out (line) select extensions.is(pg_temp.notices(4, 'session_ended'), 2, 'after it ends the mentor is asked how it went');
insert into _tap_out (line) select extensions.is(pg_temp.notices(5, 'session_ended'), 2, 'so is the mentee, but not about one that is past the 3 days');
select private.remind_sessions();
insert into _tap_out (line) select extensions.is(
  (select count(*)::int from public.notifications where user_id in (pg_temp.person(4), pg_temp.person(5)) and kind::text like 'session_%'), 8,
  'a second run tells nobody anything');

set local role authenticated;
select pg_temp.act(5);
insert into _tap_out (line) select extensions.throws_ok(
  $$ update public.sessions set status = 'completed' where id = (select id from _s where name = 'soon') $$,
  '22023', null, 'a mentee cannot close a session before it ends');
update public.sessions set status = 'no_show' where id = (select id from _s where name = 'ended');
insert into _tap_out (line) select extensions.results_eq(
  $$ select status::text, closed_by from public.sessions where id = (select id from _s where name = 'ended') $$,
  $$ values ('no_show', pg_temp.person(5)) $$, 'a mentee can say it did not take place, and the row says who did');
insert into _tap_out (line) select extensions.throws_ok(
  $$ update public.sessions set closed_by = null where id = (select id from _s where name = 'ended') $$,
  '42501', null, 'nobody can write who closed it');
select pg_temp.act(6);
update public.sessions set status = 'completed' where id = (select id from _s where name = 'ended_b');
reset role;
insert into _tap_out (line) select extensions.is(
  (select status::text from public.sessions where id = (select id from _s where name = 'ended_b')), 'scheduled', 'an outsider cannot close it');
set local role authenticated;
select pg_temp.act(4);
update public.sessions set status = 'completed' where id = (select id from _s where name = 'ended_b');
insert into _tap_out (line) select extensions.is(
  (select closed_by from public.sessions where id = (select id from _s where name = 'ended_b')), pg_temp.person(4), 'the mentor still can');
update public.sessions set status = 'completed' where id = (select id from _s where name = 'ended');
insert into _tap_out (line) select extensions.is(
  (select status::text from public.sessions where id = (select id from _s where name = 'ended')), 'no_show', 'but not change the other side''s answer');

reset role;
select set_config('request.jwt.claims', '', true);
select private.close_sessions();
insert into _tap_out (line) select extensions.results_eq(
  $$ select status::text, closed_by from public.sessions where id = (select id from _s where name = 'forgotten') $$,
  $$ values ('completed', null::uuid) $$, 'after 3 days with no answer the job closes it, with nobody named');
insert into _tap_out (line) select extensions.is(
  (select count(*)::int from public.sessions where id in (select id from _s) and status = 'scheduled'), 4, 'and leaves the others alone');
set local role authenticated;
select pg_temp.act(5);
insert into _tap_out (line) select extensions.lives_ok(
  $$ insert into public.session_feedback (session_id, rating) select id, 5 from _s where name = 'forgotten' $$, 'which opens feedback');

-- -----------------------------------------------------------------------------
-- 5. The email queue
-- -----------------------------------------------------------------------------
insert into _tap_out (line) select extensions.throws_ok(
  $$ select * from public.claim_emails('x', 5) $$, '42501', null, 'a member cannot call the queue');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.mark_emailed('x', array[]::uuid[]) $$, '42501', null, 'nor mark it');

reset role;
-- Only this test's rows: anything else is out of the way until the rollback.
update public.notifications set emailed_at = now();
delete from vault.secrets where name in ('email_job_secret', 'email_job_url');
select vault.create_secret('loop-secret', 'email_job_secret');
insert into public.notifications (user_id, kind, link, created_at, read_at) values
  (pg_temp.person(3), 'verification_approved', '/verify', now(), null),
  (pg_temp.person(3), 'event_new', '/events', now(), null),
  (pg_temp.person(4), 'session_soon', '/sessions', now(), now()),
  (pg_temp.person(5), 'session_soon', '/sessions', now() - interval '3 days', null),
  (pg_temp.person(6), 'session_soon', '/sessions', now(), null);
set local role service_role;
insert into _tap_out (line) select extensions.throws_ok(
  $$ select * from public.claim_emails('wrong', 5) $$, '42501', 'wrong secret', 'a wrong secret is refused');
insert into _tap_out (line) select extensions.results_eq(
  $$ select email, kind::text, link from public.claim_emails('loop-secret', 50) $$,
  $$ values ('loop3@loop-check.dev', 'verification_approved', '/verify') $$,
  'only a recent, unread notice to a real address is handed out, and never a batch announcement');
insert into _tap_out (line) select extensions.is_empty(
  $$ select * from public.claim_emails('loop-secret', 50) $$, 'a claimed notice is not handed out twice');
reset role;
update public.notifications set email_claimed_at = now() - interval '20 minutes' where user_id = pg_temp.person(3) and email_claimed_at is not null;
set local role service_role;
select public.mark_emailed('loop-secret', array(select id from public.claim_emails('loop-secret', 50)));
reset role;
insert into _tap_out (line) select extensions.ok(
  (select emailed_at is not null and email_attempts = 2 from public.notifications where user_id = pg_temp.person(3) and kind = 'verification_approved' and email_claimed_at is not null),
  'one that failed is tried again, then marked as sent');
insert into public.notifications (user_id, kind, link, email_attempts) values (pg_temp.person(4), 'session_soon', '/sessions', 3);
insert into _tap_out (line) select extensions.is((select count(*)::int from private.emails_due()), 0, 'after three tries it is left alone');
insert into public.notifications (user_id, kind, link)
  select pg_temp.person(5), 'session_soon', '/sessions' from generate_series(1, 12);
set local role service_role;
insert into _tap_out (line) select extensions.is(
  (select count(*)::int from public.claim_emails('loop-secret', 50)), 10, 'one person gets at most 10 in a day');
reset role;
delete from public.notifications where user_id = pg_temp.person(5);
insert into public.notifications (user_id, kind, link) values (pg_temp.person(5), 'session_ended', '/sessions');
insert into _tap_out (line) select extensions.is(
  (select count(*)::int from private.emails_due()), 0, 'and deleting the notices gives none back');
insert into public.notifications (user_id, kind, link) values (pg_temp.person(4), 'session_ended', '/sessions');
insert into _tap_out (line) select extensions.is(
  (select count(*)::int from private.emails_due()), 1, 'while another person''s is still sent');
delete from private.email_log;
insert into private.email_log (user_id) select gen_random_uuid() from generate_series(1, 200);
set local role service_role;
insert into _tap_out (line) select extensions.is_empty(
  $$ select * from public.claim_emails('loop-secret', 50) $$, 'nothing is handed out after 200 in a day');
reset role;

insert into _tap_out (line) select * from extensions.finish();
select line from _tap_out order by seq;

rollback;
