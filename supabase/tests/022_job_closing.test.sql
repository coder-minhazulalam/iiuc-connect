-- =============================================================================
-- IIUC Connect — pgTAP tests for the closing date of a job (task C1)
-- Fixtures (ids a8000000-0000-4000-8000-0000000000NN):
--   01 Alice graduate (poster)       02 Gus graduate
--   03 Sam   verified student
-- Runs in one transaction that is rolled back.
-- =============================================================================
begin;

create extension if not exists pgtap with schema extensions;

create temp table _tap_out (seq serial primary key, line text not null);
grant all on _tap_out to public;
grant all on sequence _tap_out_seq_seq to public;

create function public._as(n int) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', 'a8000000-0000-4000-8000-0000000000' || lpad(n::text, 2, '0'),
                      'role', 'authenticated')::text, true);
$$;
grant execute on function public._as(int) to public;

create function public._today() returns date language sql stable as $$
  select (now() at time zone 'Asia/Dhaka')::date;
$$;
grant execute on function public._today() to public;

insert into _tap_out (line) select extensions.plan(19);

insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at)
select ('a8000000-0000-4000-8000-0000000000' || lpad(n::text, 2, '0'))::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'c' || n || '@test.invalid', now()
  from generate_series(1, 3) n;

select private.transition_verification(id, 'affiliation_pending', null, 'test', null)
  from public.profiles where id::text like 'a8000000-%';
select private.transition_verification(id, 'verified_alumni', null, 'test', null)
  from public.profiles where id::text like 'a8000000-%' and right(id::text, 2) in ('01', '02');
select private.transition_verification(id, 'verified_student', null, 'test', null)
  from public.profiles where id::text like 'a8000000-%' and right(id::text, 2) = '03';

update public.profiles set affiliation = 'alumni',  full_name = 'Graduate ' || right(id::text, 2)
 where id::text like 'a8000000-%' and right(id::text, 2) in ('01', '02');
update public.profiles set affiliation = 'student', full_name = 'Student 03'
 where id::text like 'a8000000-%' and right(id::text, 2) = '03';

set local role authenticated;
select public._as(1);
insert into _tap_out (line) select extensions.lives_ok(
  $$ insert into public.jobs (title, company, job_type, description, closes_on)
     values ('No date', 'Acme', 'full_time', 'Build and run our payment services.', null) $$,
  'a job needs no closing date');
insert into _tap_out (line) select extensions.lives_ok(
  $$ insert into public.jobs (title, company, job_type, description, closes_on)
     values ('Ends today', 'Acme', 'full_time', 'Build and run our payment services.', public._today()) $$,
  'a job can close today');
insert into _tap_out (line) select extensions.lives_ok(
  $$ insert into public.jobs (title, company, job_type, description, closes_on)
     values ('Ends later', 'Acme', 'full_time', 'Build and run our payment services.', public._today() + 30) $$,
  'a job can close in a month');
insert into _tap_out (line) select extensions.lives_ok(
  $$ insert into public.jobs (title, company, job_type, description, closes_on)
     values ('Ran out', 'Acme', 'full_time', 'Build and run our payment services.', public._today() + 5) $$,
  'a job that will run out');
insert into _tap_out (line) select extensions.lives_ok(
  $$ insert into public.jobs (title, company, job_type, description, closes_on)
     values ('Ran out two', 'Acme', 'full_time', 'Build and run our payment services.', public._today() + 5) $$,
  'and a second one');
insert into _tap_out (line) select extensions.throws_ok(
  $$ insert into public.jobs (title, company, job_type, description, closes_on)
     values ('Yesterday', 'Acme', 'full_time', 'Build and run our payment services.', public._today() - 1) $$,
  '22023', null, 'a date in the past is refused');
insert into _tap_out (line) select extensions.throws_ok(
  $$ insert into public.jobs (title, company, job_type, description, closes_on)
     values ('Far away', 'Acme', 'full_time', 'Build and run our payment services.', public._today() + 366) $$,
  '22023', null, 'a date more than a year ahead is refused');
insert into _tap_out (line) select extensions.throws_ok(
  $$ update public.jobs set closes_on = public._today() - 1 where title = 'Ends later' $$,
  '22023', null, 'the date cannot be moved into the past');

-- Time passes: two jobs reach the end of their date.
reset role;
set local session_replication_role = replica;
update public.jobs set closes_on = public._today() - 1 where title in ('Ran out', 'Ran out two');
set local session_replication_role = origin;
set local role authenticated;
select public._as(3);
insert into _tap_out (line) select extensions.throws_ok(
  $$ insert into public.job_applications (job_id) select id from public.jobs where title = 'Ran out' $$,
  '42501', null, 'nobody can apply after the date, even before the job has closed');
insert into _tap_out (line) select extensions.lives_ok(
  $$ insert into public.job_applications (job_id) select id from public.jobs where title = 'Ends today' $$,
  'a member can still apply on the last day');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select private.close_jobs() $$,
  '42501', null, 'a member cannot run the closing job');

reset role;
insert into _tap_out (line) select extensions.is(
  (select private.close_jobs()),
  2,
  'the scheduled function closes the two jobs that ran out');
insert into _tap_out (line) select extensions.is(
  (select count(*) from public.jobs where status = 'active' and title in ('No date', 'Ends today', 'Ends later')),
  3::bigint,
  'it leaves the others open');
set local role authenticated;
select public._as(3);
insert into _tap_out (line) select extensions.is(
  (select count(*) from public.jobs where title = 'Ran out'),
  0::bigint,
  'a closed job disappears for other members');
select public._as(2);
update public.jobs set closes_on = null where title = 'Ends later';
reset role;
insert into _tap_out (line) select extensions.is(
  (select closes_on from public.jobs where title = 'Ends later'),
  public._today() + 30,
  'another graduate cannot change the date');
set local role authenticated;
select public._as(1);
insert into _tap_out (line) select extensions.lives_ok(
  $$ update public.jobs set status = 'active' where title = 'Ran out' $$,
  'the poster can open a job again after its date');
insert into _tap_out (line) select extensions.is(
  (select closes_on from public.jobs where title = 'Ran out'),
  null::date,
  'the old date is removed when it is opened again');
insert into _tap_out (line) select extensions.lives_ok(
  $$ update public.jobs set status = 'active', closes_on = public._today() + 7 where title = 'Ran out two' $$,
  'or opened again with a new date');
reset role;
insert into _tap_out (line) select extensions.is(
  (select count(*) from cron.job where jobname = 'close-jobs'),
  1::bigint,
  'the closing job is scheduled');

insert into _tap_out (line) select * from extensions.finish();
select line from _tap_out order by seq;
rollback;
