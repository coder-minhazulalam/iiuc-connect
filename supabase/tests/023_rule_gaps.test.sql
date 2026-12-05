-- =============================================================================
-- IIUC Connect - pgTAP tests for rules that had no assertion of their own.
-- On 5 December 2026 faults were planted in the rules one at a time; these answer
-- some of those the other files did not notice: a mentor's weekly rules, what a
-- mentor may write, what a visitor may call, and what a suspended member reads.
-- One rolled-back transaction. The people and rows are those of 019:
-- 1 Admin (verified), 2 Admin, 3 Student, 4 Graduate (mentor, poster, organiser),
-- 5 another Student, 6 someone with an open claim.
-- =============================================================================
begin;

create extension if not exists pgtap with schema extensions;

create temp table _tap_out (seq serial primary key, line text not null);
grant all on _tap_out to public;
grant all on sequence _tap_out_seq_seq to public;

insert into _tap_out (line) select extensions.plan(12);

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

-- Rows these checks need on top of that.
reset role;
insert into public.mentor_availability_rules (mentor_id, weekday, start_time, end_time) values (pg_temp.person(4), 2, '20:00', '21:00');
set local session_replication_role = replica;
update public.sessions set status='completed', outcome_at = now() - interval '1 hour', starts_at = now() - interval '2 hours', closed_by = pg_temp.person(4) where mentor_id = pg_temp.person(4);
update public.mentor_slots set starts_at = now() - interval '2 hours' where id = pg_temp.slot(1);
insert into public.session_feedback (session_id, reviewer_id, reviewee_id, rating, comment) select id, mentee_id, mentor_id, 4, 'Helpful' from public.sessions where mentor_id = pg_temp.person(4);
insert into public.event_links (event_id, url) select id, 'https://meet.example.com/e' from public.events where organiser_id::text like 'a9000000-%' on conflict do nothing;
set local session_replication_role = origin;

-- 1. A mentor's rows, and what members may write.
set local role authenticated; select pg_temp.act(5);
insert into _tap_out (line) select extensions.is(pg_temp.seen('mentor_availability_rules'), 0::bigint, 'a member does not read the weekly rules of a mentor');
insert into _tap_out (line) select extensions.is(pg_temp.rows_changed('delete from public.mentor_availability_rules'), 0::bigint, 'a member does not delete the weekly rules of a mentor');
select pg_temp.act(4);
insert into _tap_out (line) select extensions.throws_ok($$ update public.mentor_slots set status = 'held' where status = 'open' $$, '42501', null, 'a mentor cannot make a free time look requested');
insert into _tap_out (line) select extensions.throws_ok($$ update public.mentor_profiles set created_at = now() $$, '42501', null, 'a mentor cannot change when they became a mentor');
insert into _tap_out (line) select extensions.throws_ok($$ insert into public.mentor_availability_rules (weekday, start_time, end_time) values (2, '20:00', '21:00') $$, '23505', null, 'the same weekly rule cannot be saved twice');
reset role;
insert into _tap_out (line) select extensions.is((select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace and has_function_privilege('anon', p.oid, 'execute')), 0::bigint, 'a visitor may call no function of the exposed schema');
insert into _tap_out (line) select extensions.is((select string_agg(table_name || ' ' || privilege_type, ', ' order by table_name) from information_schema.role_table_grants where grantee = 'authenticated' and table_schema = 'public' and privilege_type <> 'SELECT'), 'jobs DELETE, mentor_availability_rules DELETE, notifications DELETE', 'members have no other privilege to write a whole table');

-- 2. A suspended member reads none of it.
set local role authenticated; select pg_temp.act(1); select public.suspend_member(pg_temp.person(n), 'Probe reason.') from unnest(array[3,4,5]) n;
select pg_temp.act(4);
insert into _tap_out (line) select extensions.is(pg_temp.seen('mentor_profiles'), 0::bigint, 'a suspended mentor does not read their mentor profile');
insert into _tap_out (line) select extensions.is(pg_temp.seen('mentor_availability_rules'), 0::bigint, 'nor their weekly rules');
select pg_temp.act(3);
insert into _tap_out (line) select extensions.is(pg_temp.seen('session_feedback'), 0::bigint, 'a suspended member does not read the ratings they wrote');
select pg_temp.act(5);
insert into _tap_out (line) select extensions.is(pg_temp.seen('job_applications'), 0::bigint, 'nor their applications');
insert into _tap_out (line) select extensions.is(pg_temp.seen('event_attendees'), 0::bigint, 'nor their seats');

reset role;
insert into _tap_out (line) select * from extensions.finish();
select line from _tap_out order by seq;

rollback;
