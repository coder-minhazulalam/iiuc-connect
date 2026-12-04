-- =============================================================================
-- IIUC Connect — pgTAP tests for reports and for an admin closing a job (D-064, D-066, tasks A6 and A8).
-- One rolled-back transaction; every check looks only at its own fictional people.
-- 1 Admin (verified), 2 Admin (verified), 3 Student, 4 Graduate (mentor, poster, organiser),
-- 5 Student seen by nobody who wrote to 4, 6 not verified, 7 Student of another batch.
-- =============================================================================
begin;

create extension if not exists pgtap with schema extensions;

create temp table _tap_out (seq serial primary key, line text not null);
grant all on _tap_out to public;
grant all on sequence _tap_out_seq_seq to public;

insert into _tap_out (line) select extensions.plan(57);

create function pg_temp.act(n int) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', 'ab000000-0000-4000-8000-00000000000' || n, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.person(n int) returns uuid language sql as $$
  select ('ab000000-0000-4000-8000-00000000000' || n)::uuid;
$$;
create function pg_temp.notices(n int, k text) returns int language sql security definer as $$
  select count(*)::int from public.notifications where user_id = pg_temp.person(n) and kind::text = k;
$$;
create function pg_temp.job() returns uuid language sql security definer as $$
  select id from public.jobs where poster_id = pg_temp.person(4) and company = 'Repcheck Ltd';
$$;
create function pg_temp.event() returns uuid language sql security definer as $$
  select id from public.events where title = 'Repcheck batch event';
$$;
-- The open report by a on person b.
create function pg_temp.report(a int, b int, k text) returns uuid language sql security definer as $$
  select id from public.reports where reporter_id = pg_temp.person(a) and reported_id = pg_temp.person(b) and kind::text = k and closed_at is null;
$$;

insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at)
select pg_temp.person(n), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rep' || n || '@demo.invalid', now()
  from generate_series(1, 7) n;
update public.profiles set full_name = 'Repcheck Person' || right(id::text, 1), department = 'CSE', visibility = 'iiuc_community',
       batch = case when id = pg_temp.person(7) then '995' else '996' end,
       affiliation = case when id in (pg_temp.person(3), pg_temp.person(5), pg_temp.person(7)) then 'student' else 'alumni' end::public.affiliation
 where id::text like 'ab000000-%';
update public.profiles set role = 'admin' where id in (pg_temp.person(1), pg_temp.person(2));
update public.profiles set visibility = 'private' where id = pg_temp.person(5);
select private.transition_verification(pg_temp.person(n), 'affiliation_pending', null, 'test', null) from unnest(array[1, 2, 3, 4, 5, 7]) n;
select private.transition_verification(pg_temp.person(n),
       case when n in (1, 2, 4) then 'verified_alumni' else 'verified_student' end::public.verification_status, null, 'test', null)
  from unnest(array[1, 2, 3, 4, 5, 7]) n;
insert into public.mentor_profiles (id) values (pg_temp.person(4));
insert into public.mentor_slots (mentor_id, starts_at) values (pg_temp.person(4), date_trunc('hour', now()) + interval '2 days');

set local role authenticated;
select pg_temp.act(5);
insert into public.mentorship_requests (slot_id, duration_minutes, goal, question_1)
select id, 30, 'Something rude to a graduate', 'Something rude?' from public.mentor_slots where mentor_id = pg_temp.person(4);
select pg_temp.act(4);
insert into public.jobs (title, company, job_type, description)
values ('Repcheck engineer', 'Repcheck Ltd', 'full_time', 'Send 500 taka before the interview, please.');
select public.create_event('gathering', 'Repcheck batch event', 'A made-up event that exists only here.',
  now() + interval '3 days', now() + interval '3 days 2 hours', 'batch', p_place => 'Lab 1');

-- -----------------------------------------------------------------------------
-- 1. Who can report what
-- -----------------------------------------------------------------------------
select pg_temp.act(3);
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.send_report('event', pg_temp.event(), 'offensive', null) $$, '42501', null, 'an event nobody has approved cannot be reported');
select pg_temp.act(1);
select public.decide_event(pg_temp.event(), true);

select pg_temp.act(6);
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.send_report('member', pg_temp.person(4), 'harassment', null) $$, '42501', null, 'someone not verified cannot report');
select pg_temp.act(3);
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.send_report('member', pg_temp.person(3), 'harassment', null) $$, '22023', null, 'nobody reports themselves');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.send_report('member', pg_temp.person(5), 'harassment', null) $$, '42501', null, 'nor someone they cannot see');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.send_report('member', pg_temp.person(6), 'harassment', null) $$, '42501', null, 'nor someone not verified');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.send_report('job', gen_random_uuid(), 'spam', null) $$, '42501', null, 'nor something that does not exist');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.send_report('member', pg_temp.person(4), 'other', '   ') $$, '22023', null, '"something else" needs words');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.send_report('member', pg_temp.person(4), 'harassment', repeat('x', 1001)) $$, '22023', null, 'of at most 1,000 letters');
insert into _tap_out (line) select extensions.lives_ok(
  $$ select public.send_report('member', pg_temp.person(4), 'harassment', '  They insulted me.  ') $$, 'a student reports a graduate');
insert into _tap_out (line) select extensions.lives_ok(
  $$ select public.send_report('job', pg_temp.job(), 'spam', null) $$, 'their job');
insert into _tap_out (line) select extensions.lives_ok(
  $$ select public.send_report('event', pg_temp.event(), 'other', 'It is not a real event.') $$, 'and their event');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.send_report('job', pg_temp.job(), 'offensive', null) $$, '22023', 'already reported', 'the same thing twice is refused');
select pg_temp.act(7);
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.send_report('event', pg_temp.event(), 'offensive', null) $$, '42501', null, 'another batch''s event cannot be reported');
insert into _tap_out (line) select extensions.lives_ok(
  $$ select public.send_report('job', pg_temp.job(), 'spam', null) $$, 'a second person may report the same job');
select pg_temp.act(4);
insert into _tap_out (line) select extensions.lives_ok(
  $$ select public.send_report('member', pg_temp.person(5), 'harassment', null) $$, 'a graduate reports a hidden student who wrote to them');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.send_report('job', pg_temp.job(), 'spam', null) $$, '22023', null, 'nobody reports their own job');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.send_report('event', pg_temp.event(), 'spam', null) $$, '22023', null, 'nor their own event');
reset role;
insert into _tap_out (line) select extensions.ok(
  not has_function_privilege('anon', 'public.send_report(public.report_kind, uuid, public.report_reason, text)', 'execute')
  and not has_function_privilege('anon', 'public.close_report(uuid, text)', 'execute')
  and not has_function_privilege('anon', 'public.take_down_job(uuid, text)', 'execute'), 'a visitor can call none of it');
insert into _tap_out (line) select extensions.ok(
  not has_table_privilege('authenticated', 'public.reports', 'insert') and not has_table_privilege('authenticated', 'public.reports', 'update')
  and not has_table_privilege('authenticated', 'public.reports', 'delete') and not has_table_privilege('anon', 'public.reports', 'select'),
  'and the table is written by the functions only');
set local role authenticated;

-- -----------------------------------------------------------------------------
-- 2. Who learns of it
-- -----------------------------------------------------------------------------
insert into _tap_out (line) select extensions.is(pg_temp.notices(1, 'report_waiting'), 1, 'admins are told once an hour');
insert into _tap_out (line) select extensions.is(pg_temp.notices(4, 'report_waiting') + pg_temp.notices(4, 'report_closed'), 0, 'the reported person is not');
select pg_temp.act(4);
insert into _tap_out (line) select extensions.is_empty($$ select 1 from public.reports $$, 'and reads none');
select pg_temp.act(3);
insert into _tap_out (line) select extensions.is_empty($$ select 1 from public.reports $$, 'nor does the one who reported');
select pg_temp.act(1);
insert into _tap_out (line) select extensions.is(
  (select count(*)::int from public.reports where reported_id::text like 'ab000000-%'), 5, 'an admin reads all five');
insert into _tap_out (line) select extensions.is(
  (select note from public.reports where id = pg_temp.report(3, 4, 'member')), 'They insulted me.', 'with what was written');

-- About an admin
select pg_temp.act(3);
insert into _tap_out (line) select extensions.lives_ok(
  $$ select public.send_report('member', pg_temp.person(2), 'false_identity', null) $$, 'an admin can be reported too');
select pg_temp.act(2);
insert into _tap_out (line) select extensions.is(
  (select count(*)::int from public.reports where reported_id = pg_temp.person(2)), 0, 'they do not see it');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.close_report(pg_temp.report(3, 2, 'member'), 'Nothing to see here.') $$, '42501', null, 'and cannot close it');
select pg_temp.act(1);
insert into _tap_out (line) select extensions.is(
  (select count(*)::int from public.reports where reported_id = pg_temp.person(2)), 1, 'the other admin sees it');
reset role;
delete from public.notifications where kind::text = 'report_waiting' and user_id::text like 'ab000000-%';
update public.reports set closed_at = now(), closing_note = 'Put aside.' where reported_id in (pg_temp.person(4), pg_temp.person(5));
update public.reports set created_at = now() - interval '13 hours' where reported_id = pg_temp.person(2);
select private.nudge_admins();
insert into _tap_out (line) select extensions.is(pg_temp.notices(1, 'report_waiting'), 1, 'an old report is brought up again');
insert into _tap_out (line) select extensions.is(pg_temp.notices(2, 'report_waiting'), 0, 'but not to the admin it is about');
update public.reports set closed_at = null, closing_note = null where reported_id in (pg_temp.person(4), pg_temp.person(5));
delete from public.notifications where kind::text = 'report_waiting' and user_id::text like 'ab000000-%';
set local role authenticated;
select pg_temp.act(7);
select public.send_report('member', pg_temp.person(2), 'harassment', null);
insert into _tap_out (line) select extensions.is(
  pg_temp.notices(1, 'report_waiting') || ',' || pg_temp.notices(2, 'report_waiting'), '1,0', 'nor is a new one announced to them');

-- -----------------------------------------------------------------------------
-- 3. Closing a report
-- -----------------------------------------------------------------------------
select pg_temp.act(3);
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.close_report(pg_temp.report(7, 4, 'job'), 'Looks fine to me.') $$, '42501', null, 'a member cannot close one');
select pg_temp.act(1);
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.close_report(pg_temp.report(3, 4, 'member'), ' ') $$, '22023', null, 'a note is needed');
create temp table _r as select pg_temp.report(3, 4, 'member') as id;
insert into _tap_out (line) select extensions.lives_ok(
  $$ select public.close_report((select id from _r), 'Spoke to both of them.') $$, 'an admin closes it');
insert into _tap_out (line) select extensions.is(
  (select closed_by from public.reports where id = (select id from _r)), pg_temp.person(1), 'which keeps who did');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.close_report((select id from _r), 'Once more.') $$, '22023', null, 'once only');
insert into _tap_out (line) select extensions.is(pg_temp.notices(3, 'report_closed'), 1, 'the one who reported is told');
insert into _tap_out (line) select extensions.is(pg_temp.notices(4, 'report_closed'), 0, 'the reported person is not');
select public.send_report('job', pg_temp.job(), 'spam', null);
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.close_report(pg_temp.report(1, 4, 'job'), 'I agree with myself.') $$, '42501', null, 'nobody closes a report they sent');
select pg_temp.act(3);
insert into _tap_out (line) select extensions.lives_ok(
  $$ select public.send_report('member', pg_temp.person(4), 'harassment', 'It happened again.') $$, 'after that the same person can be reported again');

-- -----------------------------------------------------------------------------
-- 4. An admin closes a job
-- -----------------------------------------------------------------------------
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.take_down_job(pg_temp.job(), 'I do not like it.') $$, '42501', null, 'a member cannot close someone''s job');
select pg_temp.act(1);
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.take_down_job(pg_temp.job(), 'no') $$, '22023', null, 'an admin gives a reason');
insert into _tap_out (line) select extensions.lives_ok(
  $$ select public.take_down_job(pg_temp.job(), 'It asks applicants for money.') $$, 'and closes it');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.take_down_job(pg_temp.job(), 'Once more, please.') $$, '22023', null, 'once only');
select pg_temp.act(7);
insert into _tap_out (line) select extensions.is_empty($$ select 1 from public.jobs where company = 'Repcheck Ltd' $$, 'other members no longer see it');
select pg_temp.act(4);
insert into _tap_out (line) select extensions.is(pg_temp.notices(4, 'job_closed'), 1, 'the poster is told');
insert into _tap_out (line) select extensions.is(
  (select take_down_reason from public.jobs where company = 'Repcheck Ltd'), 'It asks applicants for money.', 'and reads why');
insert into _tap_out (line) select extensions.throws_ok(
  $$ update public.jobs set status = 'active' where company = 'Repcheck Ltd' $$, '42501', null, 'they cannot open it again');
insert into _tap_out (line) select extensions.throws_ok(
  $$ update public.jobs set taken_down_at = null where company = 'Repcheck Ltd' $$, '42501', null, 'nor take the mark off');
insert into _tap_out (line) select extensions.lives_ok(
  $$ update public.jobs set description = 'Nothing suspicious here at all, really.' where company = 'Repcheck Ltd' $$, 'they can still edit it');
delete from public.jobs where company = 'Repcheck Ltd';
select pg_temp.act(1);
insert into _tap_out (line) select extensions.is(
  (select count(*)::int from public.reports where kind = 'job' and reported_id = pg_temp.person(4) and snapshot like '%Send 500 taka%'), 3,
  'the reports still hold what was reported, after it was edited and deleted');

-- -----------------------------------------------------------------------------
-- 5. Limits and how long they are kept
-- -----------------------------------------------------------------------------
reset role;
insert into public.reports (reporter_id, reported_id, kind, target_id, reason, snapshot, closed_at, closing_note)
select pg_temp.person(7), pg_temp.person(4), 'member', pg_temp.person(4), 'spam', 'x', now(), 'Counted only.' from generate_series(1, 8);
set local role authenticated;
select pg_temp.act(7);
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.send_report('member', pg_temp.person(4), 'spam', null) $$, '54000', null, 'an eleventh report in a day is refused');
reset role;
update public.reports set created_at = now() - interval '25 hours' where reporter_id = pg_temp.person(7);
set local role authenticated;
insert into _tap_out (line) select extensions.lives_ok(
  $$ select public.send_report('member', pg_temp.person(4), 'spam', null) $$, 'and accepted a day later');
reset role;
update public.reports set closed_at = now() - interval '13 months' where id = (select id from _r);
select private.delete_old_reports();
insert into _tap_out (line) select extensions.is(
  (select count(*)::int from public.reports where id = (select id from _r)) || ',' || (select count(*)::int from public.reports where reported_id = pg_temp.person(2)),
  '0,2', 'a report goes a year after it was closed, and open ones stay');
delete from auth.users where id = pg_temp.person(3);
insert into _tap_out (line) select extensions.is(
  (select count(*)::int from public.reports where reported_id = pg_temp.person(2) and reporter_id is null), 1, 'a report outlives the account that sent it');
delete from auth.users where id = pg_temp.person(4);
insert into _tap_out (line) select extensions.is(
  (select count(*)::int from public.reports where reported_id = pg_temp.person(4) or snapshot like '%Send 500 taka%'), 0, 'and goes with the account it is about');

insert into _tap_out (line) select * from extensions.finish();
select line from _tap_out order by seq;

rollback;
