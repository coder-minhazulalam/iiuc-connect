-- =============================================================================
-- IIUC Connect — pgTAP tests for suspending a member (D-064, task A3).
-- One rolled-back transaction; every check looks only at its own fictional people.
-- 1 Admin (verified), 2 Admin, 3 Student, 4 Graduate (mentor, poster, organiser),
-- 5 another Student, 6 someone with an open claim.
-- =============================================================================
begin;

create extension if not exists pgtap with schema extensions;

create temp table _tap_out (seq serial primary key, line text not null);
grant all on _tap_out to public;
grant all on sequence _tap_out_seq_seq to public;

insert into _tap_out (line) select extensions.plan(82);

create function pg_temp.act(n int) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', 'a9000000-0000-4000-8000-00000000000' || n, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.person(n int) returns uuid language sql as $$
  select ('a9000000-0000-4000-8000-00000000000' || n)::uuid;
$$;
create function pg_temp.notices(n int, k text) returns int language sql security definer as $$
  select count(*)::int from public.notifications where user_id = pg_temp.person(n) and kind::text = k;
$$;
create function pg_temp.status(n int) returns text language sql security definer as $$
  select verification_status::text from public.profiles where id = pg_temp.person(n);
$$;
create function pg_temp.slot(n int) returns uuid language sql as $$
  select ('a9000000-0000-4000-8000-0000000000a' || n)::uuid;
$$;
create function pg_temp.slot_status(n int) returns text language sql security definer as $$
  select status::text from public.mentor_slots where id = pg_temp.slot(n);
$$;
create function pg_temp.event(t text) returns public.events language sql security definer as $$
  select e.* from public.events e where e.title = t and e.organiser_id::text like 'a9000000-%';
$$;
-- How many rows of other people's things the caller reads, table by table.
create function pg_temp.seen(t text) returns bigint language plpgsql as $$
declare n bigint;
begin
  execute format('select count(*) from public.%I', t) into n;
  return n;
end;
$$;
create function pg_temp.rows_changed(q text) returns bigint language plpgsql as $$
declare n bigint;
begin
  execute q;
  get diagnostics n = row_count;
  return n;
end;
$$;

-- Members cannot read actor_id, so this looks with the owner's rights.
create function pg_temp.unsigned_cancels(e uuid) returns int language sql security definer as $$
  select count(*)::int from public.event_decisions where event_id = e and action = 'cancelled' and actor_id is null;
$$;

insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at)
select pg_temp.person(n), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'susp' || n || '@demo.invalid', now()
  from generate_series(1, 6) n;
update public.profiles set full_name = 'Suspcheck Person' || right(id::text, 1), department = 'CSE', batch = '996',
       visibility = 'iiuc_community'
 where id::text like 'a9000000-%';
update public.profiles set role = 'admin' where id in (pg_temp.person(1), pg_temp.person(2));
update public.profiles set affiliation = 'alumni' where id in (pg_temp.person(1), pg_temp.person(4));
update public.profiles set affiliation = 'student' where id in (pg_temp.person(3), pg_temp.person(5));
select private.transition_verification(pg_temp.person(n), 'affiliation_pending', null, 'test', null)
  from unnest(array[1, 3, 4, 5]) n;
select private.transition_verification(pg_temp.person(n),
       case when n in (1, 4) then 'verified_alumni' else 'verified_student' end::public.verification_status, null, 'test', null)
  from unnest(array[1, 3, 4, 5]) n;

insert into public.mentor_profiles (id) values (pg_temp.person(4));
insert into public.mentor_slots (id, mentor_id, starts_at)
select pg_temp.slot(n), pg_temp.person(4), date_trunc('hour', now()) + n * interval '1 day' from generate_series(1, 4) n;

-- The student has one coming session and one open request; the other student one request.
set local role authenticated;
select pg_temp.act(3);
insert into public.mentorship_requests (slot_id, duration_minutes, goal, question_1)
values (pg_temp.slot(1), 30, 'Getting a first job', 'Where do I begin?');
select pg_temp.act(4);
update public.mentorship_requests set status = 'accepted', meeting_url = 'https://meet.example.com/a' where slot_id = pg_temp.slot(1);
select pg_temp.act(3);
insert into public.mentorship_requests (slot_id, duration_minutes, goal, question_1)
values (pg_temp.slot(2), 30, 'Getting a first job', 'And then what?');
select pg_temp.act(5);
insert into public.mentorship_requests (slot_id, duration_minutes, goal, question_1)
values (pg_temp.slot(3), 30, 'Choosing a master degree', 'Abroad or here?');

-- A job with an applicant and a CV.
select pg_temp.act(4);
insert into public.jobs (title, company, job_type, description)
values ('Suspcheck engineer', 'Demo Ltd', 'full_time', 'A made-up job that exists only inside this test.');
select pg_temp.act(5);
insert into public.job_applications (id, job_id, message, cv_path)
select 'a9000000-0000-4000-8000-0000000000c5', id, 'Please consider me.',
       pg_temp.person(5) || '/a9000000-0000-4000-8000-0000000000c5.pdf'
  from public.jobs where title = 'Suspcheck engineer';
reset role;
insert into storage.objects (bucket_id, name, owner)
values ('application-cvs', pg_temp.person(5) || '/a9000000-0000-4000-8000-0000000000c5.pdf', pg_temp.person(5));
set local role authenticated;

-- Events: the graduate's, the student's own (waiting), and an admin's with one seat.
select pg_temp.act(4);
select public.create_event('gathering', 'Suspcheck graduate event', 'A made-up event that exists only here.',
  now() + interval '3 days', now() + interval '3 days 2 hours', 'community', p_place => 'Lab 1');
select pg_temp.act(3);
select public.create_event('gathering', 'Suspcheck student event', 'A made-up event that exists only here.',
  now() + interval '3 days', now() + interval '3 days 2 hours', 'community', p_place => 'Lab 1');
select pg_temp.act(1);
select public.decide_event((pg_temp.event('Suspcheck graduate event')).id, true);
select public.create_event('gathering', 'Suspcheck one seat', 'A made-up event that exists only here.',
  now() + interval '4 days', now() + interval '4 days 2 hours', 'community', p_place => 'Lab 1', p_seats => 1);
select pg_temp.act(3);
select public.join_event((pg_temp.event('Suspcheck one seat')).id);
select pg_temp.act(5);
select public.join_event((pg_temp.event('Suspcheck one seat')).id);
select public.join_event((pg_temp.event('Suspcheck graduate event')).id);

-- Someone whose claim is open.
select pg_temp.act(6);
insert into public.verification_requests (method, claimed_affiliation, claimed_student_id, claimed_department, claimed_batch, claimed_section_letter, claimed_section_gender)
values ('document', 'student', 'DEMO-SUSP6', 'CSE', '996', 'Z', 'M');

-- -----------------------------------------------------------------------------
-- 1. Who may suspend whom
-- -----------------------------------------------------------------------------
select pg_temp.act(5);
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.suspend_member(pg_temp.person(3), 'I do not like them.') $$, '42501', null, 'a member cannot suspend anyone');
select pg_temp.act(1);
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.suspend_member(pg_temp.person(1), 'Testing on myself.') $$, '22023', null, 'an admin cannot suspend themselves');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.suspend_member(pg_temp.person(2), 'A quarrel.') $$, '22023', null, 'nor another admin');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.suspend_member(pg_temp.person(3), '  x ') $$, '22023', null, 'a reason is needed');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.suspend_member(pg_temp.person(3), repeat('x', 501)) $$, '22023', null, 'of at most 500 letters');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.suspend_member(gen_random_uuid(), 'Nobody is here.') $$, 'P0002', null, 'and a member who exists');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.restore_member(pg_temp.person(3), 'Nothing to lift.') $$, '22023', null, 'someone not suspended cannot be lifted');
insert into _tap_out (line) select extensions.is(pg_temp.status(3), 'verified_student', 'none of that changed the student');
reset role;
insert into _tap_out (line) select extensions.ok(
  not has_function_privilege('anon', 'public.suspend_member(uuid, text)', 'execute')
  and not has_function_privilege('anon', 'public.restore_member(uuid, text)', 'execute')
  and not has_function_privilege('anon', 'public.my_suspension()', 'execute'), 'a visitor can call none of it');
set local role authenticated;

-- -----------------------------------------------------------------------------
-- 2. A student is suspended
-- -----------------------------------------------------------------------------
select pg_temp.act(1);
insert into _tap_out (line) select extensions.lives_ok(
  $$ select public.suspend_member(pg_temp.person(3), 'Sent insults to two members.') $$, 'an admin suspends a student');
insert into _tap_out (line) select extensions.is(pg_temp.status(3), 'suspended', 'their status says so');
insert into _tap_out (line) select extensions.is(
  (select string_agg(status::text, ',' order by created_at, slot_id) from public.mentorship_requests where mentee_id = pg_temp.person(3)),
  'cancelled,cancelled', 'their request and their accepted one are cancelled');
insert into _tap_out (line) select extensions.is(
  (select status::text from public.sessions where mentee_id = pg_temp.person(3)), 'cancelled', 'and the session');
insert into _tap_out (line) select extensions.is(
  pg_temp.slot_status(1) || ',' || pg_temp.slot_status(2), 'open,open', 'the mentor''s times are free again');
insert into _tap_out (line) select extensions.is(pg_temp.notices(4, 'request_cancelled'), 2, 'the mentor is told of both');
insert into _tap_out (line) select extensions.is(pg_temp.notices(3, 'request_cancelled'), 0, 'and not the suspended student');
insert into _tap_out (line) select extensions.is(
  (pg_temp.event('Suspcheck student event')).status::text, 'cancelled', 'their event is cancelled');
insert into _tap_out (line) select extensions.is(pg_temp.unsigned_cancels((pg_temp.event('Suspcheck student event')).id), 1, 'which is in that event''s record, without the admin''s name');
insert into _tap_out (line) select extensions.is(pg_temp.notices(5, 'event_place_free'), 1, 'their seat goes to the next in line');
insert into _tap_out (line) select extensions.is(
  (pg_temp.event('Suspcheck one seat')).going_count, 1, 'and is not given twice');
insert into _tap_out (line) select extensions.is(pg_temp.notices(3, 'account_suspended'), 1, 'they are told');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.suspend_member(pg_temp.person(3), 'Once more.') $$, '22023', null, 'twice is refused');

select pg_temp.act(3);
insert into _tap_out (line) select extensions.is(
  (select reason from public.my_suspension()), 'Sent insults to two members.', 'they can read why');
insert into _tap_out (line) select extensions.is(pg_temp.seen('suspensions'), 0::bigint, 'but not who did it');
insert into _tap_out (line) select extensions.is(
  (select count(*)::int from public.verification_events where to_status = 'suspended' and actor_id is null), 1,
  'nor in their own status log');
insert into _tap_out (line) select extensions.is(
  (select string_agg(id::text, ',') from public.profiles), pg_temp.person(3)::text, 'the only profile they read is their own');
insert into _tap_out (line) select extensions.is(pg_temp.seen(t), 0::bigint, 'they read nothing in ' || t)
  from unnest(array['mentor_profiles', 'mentor_availability_rules', 'mentor_slots', 'mentorship_requests', 'sessions',
                    'session_feedback', 'jobs', 'job_applications', 'events', 'event_links', 'event_decisions', 'event_attendees']) t;
insert into _tap_out (line) select extensions.is_empty(
  $$ select * from public.search_members('Suspcheck') $$, 'and search finds no one');
insert into _tap_out (line) select extensions.throws_ok(
  $$ insert into public.mentorship_requests (slot_id, duration_minutes, goal, question_1)
     values (pg_temp.slot(1), 30, 'Getting a first job', 'Where do I begin?') $$, '42501', null, 'they cannot ask for a session');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.create_event('gathering', 'Suspcheck again', 'A made-up event that exists only here.',
       now() + interval '3 days', now() + interval '3 days 2 hours', 'community', p_place => 'Lab 1') $$,
  '42501', null, 'nor create an event');
insert into _tap_out (line) select extensions.throws_ok(
  $$ insert into public.verification_requests (method, claimed_affiliation, claimed_student_id, claimed_department, claimed_batch, claimed_section_letter, claimed_section_gender)
     values ('document', 'student', 'DEMO-SUSP3', 'CSE', '996', 'Z', 'M') $$, '22023', null, 'nor send a claim to get back in');
insert into _tap_out (line) select extensions.is(pg_temp.rows_changed(
  $$ update public.profiles set full_name = 'Another Name' where id = pg_temp.person(3) $$), 0::bigint,
  'nor change the name that was checked');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.restore_member(pg_temp.person(3), 'I forgive myself.') $$, '42501', null, 'nor lift it themselves');

select pg_temp.act(5);
insert into _tap_out (line) select extensions.is_empty(
  $$ select 1 from public.profiles where id = pg_temp.person(3) $$, 'other members no longer see them');
insert into _tap_out (line) select extensions.is_empty(
  $$ select 1 from public.search_members('Suspcheck') where id = pg_temp.person(3) $$, 'nor find them');
insert into _tap_out (line) select extensions.is(pg_temp.seen('suspensions'), 0::bigint, 'nor read that they were suspended');
insert into _tap_out (line) select extensions.is_empty($$ select * from public.my_suspension() $$, 'and have no reason to read themselves');

-- -----------------------------------------------------------------------------
-- 3. A graduate with times, a job and an event is suspended
-- -----------------------------------------------------------------------------
select pg_temp.act(4);
insert into _tap_out (line) select extensions.is(
  (select count(*)::int from storage.objects where bucket_id = 'application-cvs' and name like pg_temp.person(5) || '/%'), 1,
  'before: the poster reads the applicant''s CV');
select pg_temp.act(2);
insert into _tap_out (line) select extensions.lives_ok(
  $$ select public.suspend_member(pg_temp.person(4), 'The job asked applicants for money.') $$, 'the other admin suspends a graduate');
insert into _tap_out (line) select extensions.is(
  (select status::text from public.mentorship_requests where mentee_id = pg_temp.person(5)), 'cancelled', 'a request to them is cancelled');
insert into _tap_out (line) select extensions.is(pg_temp.notices(5, 'request_cancelled'), 1, 'the student who asked is told');
insert into _tap_out (line) select extensions.is(
  (select status::text from public.jobs where title = 'Suspcheck engineer'), 'closed', 'their job is closed');
insert into _tap_out (line) select extensions.is(
  (pg_temp.event('Suspcheck graduate event')).status::text, 'cancelled', 'their event is cancelled');
insert into _tap_out (line) select extensions.is(pg_temp.notices(5, 'event_cancelled'), 1, 'those going are told');

select pg_temp.act(4);
insert into _tap_out (line) select extensions.is(
  (select count(*)::int from storage.objects where name like 'a9000000-%'), 0, 'they no longer read the CV');
insert into _tap_out (line) select extensions.is(pg_temp.seen('job_applications'), 0::bigint, 'nor what applicants wrote');
insert into _tap_out (line) select extensions.is(pg_temp.rows_changed(
  $$ update public.jobs set status = 'active' where title = 'Suspcheck engineer' $$), 0::bigint, 'they cannot open the job again');
insert into _tap_out (line) select extensions.throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('verification-documents', pg_temp.person(4) || '/x/y.pdf') $$,
  '42501', null, 'nor upload a file');

select pg_temp.act(5);
insert into _tap_out (line) select extensions.is_empty(
  $$ select 1 from public.mentor_slots where id in (pg_temp.slot(1), pg_temp.slot(2), pg_temp.slot(4)) $$, 'their times are no longer offered');
insert into _tap_out (line) select extensions.throws_ok(
  $$ insert into public.mentorship_requests (slot_id, duration_minutes, goal, question_1)
     values (pg_temp.slot(3), 30, 'Choosing a master degree', 'Abroad or here?') $$, '22023', null,
  'not even to someone who had asked for one before');

-- -----------------------------------------------------------------------------
-- 4. Someone whose claim is open
-- -----------------------------------------------------------------------------
select pg_temp.act(1);
insert into _tap_out (line) select extensions.lives_ok(
  $$ select public.suspend_member(pg_temp.person(6), 'Sent someone else''s ID card.') $$, 'someone waiting for approval is suspended');
insert into _tap_out (line) select extensions.is(
  (select status::text from public.verification_requests where user_id = pg_temp.person(6)), 'cancelled', 'their claim is cancelled');
insert into _tap_out (line) select extensions.is(pg_temp.status(6), 'suspended', 'and they are suspended');

-- -----------------------------------------------------------------------------
-- 5. Lifting
-- -----------------------------------------------------------------------------
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.restore_member(pg_temp.person(4), '') $$, '22023', null, 'lifting needs a note');
insert into _tap_out (line) select extensions.lives_ok(
  $$ select public.restore_member(pg_temp.person(4), 'It was a misunderstanding.') $$, 'an admin lifts it');
insert into _tap_out (line) select extensions.is(pg_temp.status(4), 'verified_alumni', 'the earlier status is back');
insert into _tap_out (line) select extensions.is(pg_temp.notices(4, 'account_restored'), 1, 'they are told');
select public.restore_member(pg_temp.person(6), 'The right card was shown.');
insert into _tap_out (line) select extensions.is(pg_temp.status(6), 'email_verified', 'the other can send a new claim');

select pg_temp.act(4);
insert into _tap_out (line) select extensions.is_empty($$ select * from public.my_suspension() $$, 'no reason is shown any more');
insert into _tap_out (line) select extensions.is_empty(
  $$ select 1 from public.verification_events where evidence_ref like 'suspension:%' and actor_id is not null $$,
  'and what they read again does not say which admin it was');
insert into _tap_out (line) select extensions.ok(
  not has_column_privilege('authenticated', 'public.event_decisions', 'actor_id', 'select'), 'nor can an organiser read who decided about an event');
select pg_temp.act(6);
insert into _tap_out (line) select extensions.is_empty(
  $$ select 1 from public.verification_events where actor_id = pg_temp.person(1) $$,
  'nor does the claim that the suspension withdrew');
select pg_temp.act(4);
insert into _tap_out (line) select extensions.is(
  (select status::text from public.jobs where title = 'Suspcheck engineer'), 'closed', 'what was closed stays closed');
insert into _tap_out (line) select extensions.is(pg_temp.rows_changed(
  $$ update public.jobs set status = 'active' where title = 'Suspcheck engineer' $$), 1::bigint, 'but they can open it again');
select pg_temp.act(5);
insert into _tap_out (line) select extensions.is(
  (select count(*)::int from public.mentor_slots where mentor_id = pg_temp.person(4)), 4, 'and their times are offered again');

-- -----------------------------------------------------------------------------
-- 6. The record
-- -----------------------------------------------------------------------------
select pg_temp.act(1);
insert into _tap_out (line) select extensions.is(
  (select string_agg(right(user_id::text, 1) || ' ' || action || ' by ' || right(actor_id::text, 1) || ' ' || earlier_status, '; ' order by id)
     from public.suspensions where user_id::text like 'a9000000-%'),
  '3 suspended by 1 verified_student; 4 suspended by 2 verified_alumni; 6 suspended by 1 email_verified; '
  || '4 lifted by 1 verified_alumni; 6 lifted by 1 email_verified', 'admins read every step, who did it and what came before');
reset role;
insert into _tap_out (line) select extensions.throws_ok(
  $$ update public.suspensions set reason = 'Rewritten.' where user_id = pg_temp.person(3) $$, '42501', null, 'a step cannot be edited');
insert into _tap_out (line) select extensions.throws_ok(
  $$ delete from public.suspensions where user_id = pg_temp.person(3) $$, '42501', null, 'nor deleted');
insert into _tap_out (line) select extensions.throws_ok(
  $$ truncate public.suspensions $$, '42501', null, 'nor all of them');
delete from auth.users where id = pg_temp.person(2);
insert into _tap_out (line) select extensions.is(
  (select count(*)::int from public.suspensions where user_id = pg_temp.person(4) and actor_id is null), 1,
  'a step stays when that admin''s account goes');
delete from auth.users where id = pg_temp.person(6);
insert into _tap_out (line) select extensions.is(
  (select count(*)::int from public.suspensions where reason like '%ID card.' or reason like 'The right card%'), 0,
  'and goes with the member''s own account');

insert into _tap_out (line) select * from extensions.finish();
select line from _tap_out order by seq;

rollback;
