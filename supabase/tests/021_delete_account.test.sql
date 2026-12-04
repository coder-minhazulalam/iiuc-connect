-- =============================================================================
-- IIUC Connect — pgTAP tests for deleting your own account (D-064, D-067, task A9).
-- One rolled-back transaction; every check looks only at its own fictional people.
-- 1 Admin, 2 Admin, 3 Student with a coming and a past session, an application, a seat and a claim,
-- 4 Graduate (mentor, poster, organiser), 5 Student waiting for that seat, 6 suspended, 7 not verified.
-- =============================================================================
begin;

create extension if not exists pgtap with schema extensions;

create temp table _tap_out (seq serial primary key, line text not null);
grant all on _tap_out to public;
grant all on sequence _tap_out_seq_seq to public;

insert into _tap_out (line) select extensions.plan(57);

create function pg_temp.act(n int) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', 'ac000000-0000-4000-8000-00000000000' || n, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.person(n int) returns uuid language sql as $$
  select ('ac000000-0000-4000-8000-00000000000' || n)::uuid;
$$;
create function pg_temp.notices(n int, k text) returns int language sql security definer as $$
  select count(*)::int from public.notifications where user_id = pg_temp.person(n) and kind::text = k;
$$;
create function pg_temp.there(n int) returns boolean language sql security definer as $$
  select exists (select 1 from auth.users where id = pg_temp.person(n)) and exists (select 1 from public.profiles where id = pg_temp.person(n));
$$;
create function pg_temp.event(t text) returns uuid language sql security definer as $$
  select id from public.events where title = t;
$$;
create function pg_temp.tries(n int) returns int language sql security definer as $$
  select count(*)::int from private.deletion_attempts where user_id = pg_temp.person(n);
$$;

create function pg_temp.del(p text) returns text language plpgsql as $$
begin
  perform public.try_my_password(p);
  return public.delete_my_account();
end;
$$;

insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, encrypted_password)
select pg_temp.person(n), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'del' || n || '@demo.invalid', now(),
       extensions.crypt('right ' || n, extensions.gen_salt('bf', 4))
  from generate_series(1, 7) n;
-- Only these two admins count here.
update public.profiles set role = 'member' where role = 'admin';
update public.profiles set full_name = 'Delcheck Person' || right(id::text, 1), department = 'CSE', batch = '994', visibility = 'iiuc_community',
       affiliation = case when id in (pg_temp.person(3), pg_temp.person(5), pg_temp.person(6)) then 'student' else 'alumni' end::public.affiliation
 where id::text like 'ac000000-%';
update public.profiles set role = 'admin' where id in (pg_temp.person(1), pg_temp.person(2));
select private.transition_verification(pg_temp.person(n), 'affiliation_pending', null, 'test', null) from unnest(array[1, 2, 4, 5, 6]) n;
select private.transition_verification(pg_temp.person(n),
       case when n in (1, 2, 4) then 'verified_alumni' else 'verified_student' end::public.verification_status, null, 'test', null)
  from unnest(array[1, 2, 4, 5, 6]) n;
insert into public.student_directory (student_id, full_name, batch, section_letter, section_gender)
values ('DEMO-DEL3', 'Delcheck Person3', '994', 'Z', 'M');

-- The student's claim, approved by admin 1, which also confirms the section.
set local role authenticated;
select pg_temp.act(3);
insert into public.verification_requests (method, claimed_affiliation, claimed_student_id, claimed_department, claimed_batch, claimed_section_letter, claimed_section_gender)
values ('document', 'student', 'DEMO-DEL3', 'CSE', '994', 'Z', 'M');
select pg_temp.act(1);
update public.verification_requests set status = 'approved', review_notes = 'Card matches' where user_id = pg_temp.person(3);
reset role;

-- A past session that the student closed, with a rating. Triggers refuse the past.
insert into public.mentor_profiles (id) values (pg_temp.person(4));
insert into public.mentor_slots (id, mentor_id, starts_at)
select ('ac100000-0000-4000-8000-00000000000' || d)::uuid, pg_temp.person(4), date_trunc('hour', now()) + d * interval '1 day' from generate_series(1, 3) d;
set local session_replication_role = replica;
insert into public.mentor_slots (id, mentor_id, starts_at, status) values ('ac100000-0000-4000-8000-000000000009', pg_temp.person(4), date_trunc('hour', now()) - interval '5 days', 'booked');
insert into public.mentorship_requests (id, slot_id, mentee_id, mentor_id, duration_minutes, goal, question_1, status, meeting_url)
values ('ac200000-0000-4000-8000-000000000009', 'ac100000-0000-4000-8000-000000000009', pg_temp.person(3), pg_temp.person(4), 20, 'A goal that is long enough', 'A question?', 'accepted', 'https://meet.example/x');
insert into public.sessions (id, request_id, mentor_id, mentee_id, starts_at, duration_minutes, meeting_url, status, outcome_at, closed_by)
values ('ac300000-0000-4000-8000-000000000009', 'ac200000-0000-4000-8000-000000000009', pg_temp.person(4), pg_temp.person(3),
        date_trunc('hour', now()) - interval '5 days', 20, 'https://meet.example/x', 'completed', now() - interval '4 days', pg_temp.person(3));
insert into public.session_feedback (session_id, reviewer_id, reviewee_id, rating)
values ('ac300000-0000-4000-8000-000000000009', pg_temp.person(3), pg_temp.person(4), 5);
insert into public.events (organiser_id, type, title, description, starts_at, ends_at, place, online, audience, status, approved_at)
values (pg_temp.person(4), 'gathering', 'Delcheck past', 'A made-up event that is already over.', now() - interval '3 days', now() - interval '2 days', 'Lab 1', false, 'community', 'approved', now() - interval '5 days');
set local session_replication_role = origin;

set local role authenticated;
-- Coming sessions and a request that waits.
select pg_temp.act(3);
insert into public.mentorship_requests (slot_id, duration_minutes, goal, question_1) values ('ac100000-0000-4000-8000-000000000001', 20, 'A goal that is long enough', 'A question?');
select pg_temp.act(5);
insert into public.mentorship_requests (slot_id, duration_minutes, goal, question_1) values ('ac100000-0000-4000-8000-000000000002', 20, 'A goal that is long enough', 'A question?');
select pg_temp.act(4);
update public.mentorship_requests set status = 'accepted', meeting_url = 'https://meet.example/y' where slot_id in ('ac100000-0000-4000-8000-000000000001', 'ac100000-0000-4000-8000-000000000002');
insert into public.mentor_availability_rules (weekday, start_time, end_time) values (1, '20:00', '21:00');
-- A job with two applications.
insert into public.jobs (title, company, job_type, description) values ('Delcheck engineer', 'Delcheck Ltd', 'full_time', 'A made-up job that exists only in this test.');
select pg_temp.act(3);
insert into public.job_applications (job_id) select id from public.jobs where company = 'Delcheck Ltd';
select pg_temp.act(5);
insert into public.job_applications (job_id) select id from public.jobs where company = 'Delcheck Ltd';
-- An event with one seat: the student has it, 5 waits.
select pg_temp.act(4);
select public.create_event('gathering', 'Delcheck coming', 'A made-up event that exists only here.',
  now() + interval '3 days', now() + interval '3 days 2 hours', 'batch', p_place => 'Lab 1', p_seats => 1);
select pg_temp.act(1);
select public.decide_event(pg_temp.event('Delcheck coming'), true);
select pg_temp.act(3);
select public.join_event(pg_temp.event('Delcheck coming'));
select pg_temp.act(5);
select public.join_event(pg_temp.event('Delcheck coming'));
-- Reports by and about the student, and a suspension by admin 1.
select pg_temp.act(3);
select public.send_report('member', pg_temp.person(4), 'spam', 'Sent by the student');
select pg_temp.act(5);
select public.send_report('member', pg_temp.person(3), 'harassment', 'About the student');
select pg_temp.act(1);
select public.suspend_member(pg_temp.person(6), 'A reason for the test');
select public.close_report((select id from public.reports where note = 'Sent by the student'), 'Looked at it');
reset role;
insert into storage.objects (bucket_id, name, created_at) values
  ('verification-documents', pg_temp.person(3) || '/card.jpg', now() - interval '2 days'),
  ('application-cvs', pg_temp.person(3) || '/cv.pdf', now() - interval '2 days');

-- -----------------------------------------------------------------------------
-- 1. Who may ask, and the password
-- -----------------------------------------------------------------------------
-- Two calls: the first counts the try and answers nothing, the second acts on it.
insert into _tap_out (line) select extensions.ok(
  not has_function_privilege('anon', 'public.delete_my_account()', 'execute')
  and not has_function_privilege('anon', 'public.try_my_password(text)', 'execute'), 'a visitor cannot ask');
insert into _tap_out (line) select extensions.ok(not has_table_privilege('authenticated', 'private.deletion_attempts', 'select, insert, update, delete'), 'a member cannot touch the list of tries');
insert into _tap_out (line) select extensions.is(
  (select pg_get_function_result('public.try_my_password(text)'::regprocedure)), 'void', 'trying a password answers nothing, so undoing it teaches nothing');

set local role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated"}', true);
insert into _tap_out (line) select extensions.throws_ok($$ select public.try_my_password('right 3') $$, '42501', null, 'nor can a call by nobody');
insert into _tap_out (line) select extensions.throws_ok($$ select public.delete_my_account() $$, '42501', null, 'in either step');

select pg_temp.act(3);
insert into _tap_out (line) select extensions.is(public.delete_my_account(), 'wrong_password', 'without a password nothing happens');
insert into _tap_out (line) select extensions.is(pg_temp.del('wrong'), 'wrong_password', 'a wrong password is refused');
insert into _tap_out (line) select extensions.is(pg_temp.del('right 4'), 'wrong_password', 'so is another member''s');
insert into _tap_out (line) select extensions.is(pg_temp.del(''), 'wrong_password', 'and none');
insert into _tap_out (line) select extensions.is(pg_temp.del(null), 'wrong_password', 'and null');
insert into _tap_out (line) select extensions.is(pg_temp.tries(3), 4, 'each is counted');
insert into _tap_out (line) select extensions.ok(pg_temp.there(3), 'the account is still there');
insert into _tap_out (line) select extensions.is(
  (select count(*)::int from public.sessions where status = 'scheduled' and mentee_id = pg_temp.person(3)), 1, 'so is the coming session');
insert into _tap_out (line) select extensions.is(pg_temp.notices(4, 'request_cancelled'), 0, 'and nobody was told anything');
insert into _tap_out (line) select extensions.is(pg_temp.del('wrong'), 'too_many', 'after the fifth wrong one they have to wait');
insert into _tap_out (line) select extensions.is(pg_temp.del('right 3'), 'too_many', 'also with the right password');
insert into _tap_out (line) select extensions.ok(pg_temp.there(3) and pg_temp.tries(3) = 5, 'which deletes nothing and does not make the wait longer');
select pg_temp.act(5);
insert into _tap_out (line) select extensions.is(pg_temp.del('wrong'), 'wrong_password', 'someone else''s tries are their own');
-- A right password counts for a minute, and not after a wrong one.
select public.try_my_password('right 5');
reset role;
update private.deletion_attempts set tried_at = now() - interval '2 minutes' where user_id = pg_temp.person(5) and matched;
set local role authenticated;
insert into _tap_out (line) select extensions.is(public.delete_my_account(), 'wrong_password', 'a right password counts only for a minute');
select public.try_my_password('right 5');
insert into _tap_out (line) select extensions.is(pg_temp.del('wrong'), 'wrong_password', 'and not after a wrong one');
insert into _tap_out (line) select extensions.ok(pg_temp.there(5), 'they are still there');

-- -----------------------------------------------------------------------------
-- 2. Who is refused
-- -----------------------------------------------------------------------------
select pg_temp.act(6);
insert into _tap_out (line) select extensions.throws_ok($$ select pg_temp.del('right 6') $$, '22023', 'suspended', 'a suspended member cannot delete their account');
insert into _tap_out (line) select extensions.ok(pg_temp.there(6) and exists (select 1 from public.my_suspension()), 'and stays suspended');

-- -----------------------------------------------------------------------------
-- 3. The student goes, an hour later
-- -----------------------------------------------------------------------------
reset role;
update private.deletion_attempts set tried_at = now() - interval '61 minutes' where user_id = pg_temp.person(3);
set local role authenticated;
select pg_temp.act(3);
insert into _tap_out (line) select extensions.is(pg_temp.del('right 3'), 'deleted', 'after an hour the right password works');
reset role;
insert into _tap_out (line) select extensions.is(
  (select count(*)::int from auth.users where id = pg_temp.person(3)) + (select count(*)::int from public.profiles where id = pg_temp.person(3))
  + (select count(*)::int from public.profile_private where user_id = pg_temp.person(3)) + (select count(*)::int from public.member_sections where user_id = pg_temp.person(3))
  + (select count(*)::int from public.verification_requests where user_id = pg_temp.person(3)) + (select count(*)::int from public.notifications where user_id = pg_temp.person(3))
  + (select count(*)::int from private.deletion_attempts where user_id = pg_temp.person(3)), 0, 'the account, profile, section, claims, notices and tries are gone');
insert into _tap_out (line) select extensions.is(
  (select count(*)::int from public.mentorship_requests where mentee_id = pg_temp.person(3)) + (select count(*)::int from public.sessions where mentee_id = pg_temp.person(3))
  + (select count(*)::int from public.session_feedback where reviewer_id = pg_temp.person(3)), 0, 'so are the requests, sessions and feedback, also a closed one');
insert into _tap_out (line) select extensions.is(
  (select count(*)::int from public.job_applications where applicant_id = pg_temp.person(3)), 0, 'and the application');
insert into _tap_out (line) select extensions.is(pg_temp.notices(4, 'request_cancelled'), 1, 'the mentor is told that the session is cancelled, once');
insert into _tap_out (line) select extensions.is(
  (select status::text from public.mentor_slots where id = 'ac100000-0000-4000-8000-000000000001'), 'open', 'and the time is free again');
insert into _tap_out (line) select extensions.is(
  (select state::text from public.event_attendees where event_id = pg_temp.event('Delcheck coming') and user_id = pg_temp.person(5)), 'going', 'the next in line has the seat');
insert into _tap_out (line) select extensions.is(
  (select going_count from public.events where id = pg_temp.event('Delcheck coming')), 1, 'and it is counted once');
insert into _tap_out (line) select extensions.is(pg_temp.notices(5, 'event_place_free'), 1, 'and they are told');
insert into _tap_out (line) select extensions.ok(
  exists (select 1 from public.verification_events where actor_id = pg_temp.person(1) and to_status = 'verified_student' and user_id is null and notes = 'Card matches'),
  'the log keeps the decision without whose it was');
insert into _tap_out (line) select extensions.ok(
  exists (select 1 from public.placement_events where actor_id = pg_temp.person(1) and new_section = 'ZM' and user_id is null), 'and the placement');
insert into _tap_out (line) select extensions.ok(
  exists (select 1 from public.student_directory where student_id = 'DEMO-DEL3'), 'the official list is not touched');
insert into _tap_out (line) select extensions.ok(
  exists (select 1 from public.reports where note = 'Sent by the student' and reporter_id is null and closed_at is not null), 'a report they sent stays without their name');
insert into _tap_out (line) select extensions.ok(
  not exists (select 1 from public.reports where note = 'About the student'), 'one about them goes');
insert into _tap_out (line) select extensions.ok(
  exists (select 1 from public.evidence_purge_candidates(30, 1000) where path = pg_temp.person(3) || '/card.jpg'), 'the nightly job finds the document');
insert into _tap_out (line) select extensions.ok(
  exists (select 1 from public.cv_purge_candidates(1000) where path = pg_temp.person(3) || '/cv.pdf'), 'and the CV');

-- A token that has not run out yet is worth nothing.
set local role authenticated;
select pg_temp.act(3);
insert into _tap_out (line) select extensions.is((select count(*)::int from public.profiles), 0, 'a token that is still valid reads no one');
insert into _tap_out (line) select extensions.throws_ok($$ select pg_temp.del('right 3') $$, '42501', null, 'and cannot ask again');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.send_report('member', pg_temp.person(4), 'spam', null) $$, '42501', null, 'nor do anything else');

-- -----------------------------------------------------------------------------
-- 4. The graduate goes
-- -----------------------------------------------------------------------------
select pg_temp.act(4);
insert into _tap_out (line) select extensions.is(pg_temp.del('right 4'), 'deleted', 'a graduate with times, a job and events can go');
reset role;
insert into _tap_out (line) select extensions.ok(not pg_temp.there(4), 'the account is gone');
insert into _tap_out (line) select extensions.is(
  (select count(*)::int from public.mentor_slots where mentor_id = pg_temp.person(4)) + (select count(*)::int from public.mentor_availability_rules where mentor_id = pg_temp.person(4))
  + (select count(*)::int from public.jobs where company = 'Delcheck Ltd') + (select count(*)::int from public.job_applications where applicant_id = pg_temp.person(5)), 0,
  'so are the times, the job and its applications');
insert into _tap_out (line) select extensions.is(pg_temp.notices(5, 'request_cancelled'), 1, 'the student with a session is told');
insert into _tap_out (line) select extensions.is(
  (select status::text from public.events where id = pg_temp.event('Delcheck coming')), 'cancelled', 'the coming event is cancelled');
insert into _tap_out (line) select extensions.is(pg_temp.notices(5, 'event_cancelled'), 1, 'and who was going is told, once');
insert into _tap_out (line) select extensions.ok(
  exists (select 1 from public.events where title = 'Delcheck past' and status = 'approved' and organiser_id is null), 'a past event stays without a name');

-- -----------------------------------------------------------------------------
-- 5. Others
-- -----------------------------------------------------------------------------
set local role authenticated;
select pg_temp.act(7);
insert into _tap_out (line) select extensions.is(pg_temp.del('right 7'), 'deleted', 'someone who never verified can go');

select pg_temp.act(1);
insert into _tap_out (line) select extensions.is(pg_temp.del('right 1'), 'deleted', 'an admin can go while there is another');
reset role;
insert into _tap_out (line) select extensions.ok(
  exists (select 1 from public.suspensions where user_id = pg_temp.person(6) and actor_id is null and reason = 'A reason for the test'), 'their suspension stays without their name');
insert into _tap_out (line) select extensions.ok(
  exists (select 1 from public.event_decisions where event_id = pg_temp.event('Delcheck coming') and action = 'approved' and actor_id is null), 'so does the event they approved');
set local role authenticated;
select pg_temp.act(2);
insert into _tap_out (line) select extensions.throws_ok($$ select pg_temp.del('right 2') $$, '22023', 'last admin', 'the last admin cannot');
insert into _tap_out (line) select extensions.ok(pg_temp.there(2), 'and is still there');
insert into _tap_out (line) select extensions.lives_ok($$ select public.restore_member(pg_temp.person(6), 'Lifted for the test') $$, 'another admin can still lift it');
select pg_temp.act(6);
insert into _tap_out (line) select extensions.is(pg_temp.del('right 6'), 'deleted', 'and then that member can go');
reset role;

insert into _tap_out (line) select * from extensions.finish();
select line from _tap_out order by seq;

rollback;
