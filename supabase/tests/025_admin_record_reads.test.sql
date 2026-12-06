-- =============================================================================
-- IIUC Connect - pgTAP tests for who may read the logs behind the admin record
-- (/admin/audit, task C4b). The page asks with the signed-in person's own access,
-- so these rules are what protects it.
-- One rolled-back transaction; every check looks only at its own fictional people.
-- 1 Admin, 2 Student whose claim to be a graduate is refused, 3 Student who is
-- suspended and let back, 4 Graduate who organises an event.
-- =============================================================================
begin;

create extension if not exists pgtap with schema extensions;

create temp table _tap_out (seq serial primary key, line text not null);
grant all on _tap_out to public;
grant all on sequence _tap_out_seq_seq to public;

insert into _tap_out (line) select extensions.plan(21);

create function pg_temp.act(n int) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', 'ad000000-0000-4000-8000-00000000000' || n, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.person(n int) returns uuid language sql as $$
  select ('ad000000-0000-4000-8000-00000000000' || n)::uuid;
$$;
-- How many rows about these people the caller reads.
create function pg_temp.decisions(n int) returns int language sql as $$
  select count(*)::int from public.verification_requests where user_id = pg_temp.person(n) and status in ('approved', 'rejected');
$$;
create function pg_temp.log_rows(n int) returns int language sql as $$
  select count(*)::int from public.verification_events where user_id = pg_temp.person(n);
$$;
create function pg_temp.suspension_rows() returns int language sql as $$
  select count(*)::int from public.suspensions where user_id::text like 'ad000000-%';
$$;
create function pg_temp.section_rows(n int) returns int language sql as $$
  select count(*)::int from public.placement_events where user_id = pg_temp.person(n);
$$;
create function pg_temp.event_rows() returns int language sql as $$
  select count(*)::int from public.event_decisions where event_id = 'ad000000-0000-4000-8000-0000000000e1';
$$;

insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at)
select pg_temp.person(n), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'record' || n || '@demo.invalid', now()
  from generate_series(1, 4) n;
update public.profiles set full_name = 'Recordcheck Person' || right(id::text, 1), department = 'CSE', batch = '995',
       visibility = 'private'
 where id::text like 'ad000000-%';
update public.profiles set role = 'admin' where id = pg_temp.person(1);
update public.profiles set affiliation = 'alumni' where id in (pg_temp.person(1), pg_temp.person(4));
update public.profiles set affiliation = 'student' where id in (pg_temp.person(2), pg_temp.person(3));
select private.transition_verification(pg_temp.person(n), 'affiliation_pending', null, 'test', null)
  from unnest(array[1, 4]) n;
select private.transition_verification(pg_temp.person(n), 'verified_alumni', null, 'test', null)
  from unnest(array[1, 4]) n;

-- Two students ask to be verified and the admin approves them.
insert into public.verification_requests (user_id, method, claimed_affiliation, claimed_student_id, claimed_department, claimed_batch, claimed_section_letter, claimed_section_gender)
select pg_temp.person(n), 'document', 'student', 'REC-995-' || n, 'CSE', '995', 'A', 'M' from unnest(array[2, 3]) n;
set local role authenticated;
select pg_temp.act(1);
update public.verification_requests set status = 'approved' where user_id::text like 'ad000000-%' and status = 'pending';
reset role;

-- The first student then claims to be a graduate and is refused.
insert into public.verification_requests (user_id, method, claimed_affiliation, claimed_student_id, claimed_department, claimed_batch, claimed_section_letter, claimed_section_gender, claimed_graduation_year)
values (pg_temp.person(2), 'document', 'alumni', 'REC-995-2', 'CSE', '995', 'A', 'M', 2026);
set local role authenticated;
select pg_temp.act(1);
update public.verification_requests set status = 'rejected', review_notes = 'The certificate is not readable.'
 where user_id = pg_temp.person(2) and status = 'pending';
select public.suspend_member(pg_temp.person(3), 'A made-up reason for this test.');
select public.restore_member(pg_temp.person(3), 'A made-up reason to lift it.');
reset role;

insert into public.placement_events (user_id, actor_id, cause, new_batch, new_section)
select pg_temp.person(n), pg_temp.person(1), 'approval', '995', 'AM' from unnest(array[2, 3]) n;
insert into public.events (id, organiser_id, type, title, description, starts_at, ends_at, place, online, audience, status, approved_at)
values ('ad000000-0000-4000-8000-0000000000e1', pg_temp.person(4), 'gathering', 'Recordcheck meet',
        'A made-up event that exists only inside this test.', now() + interval '3 days', now() + interval '3 days 2 hours',
        'Lab 1', false, 'community', 'approved', now());
insert into public.event_decisions (event_id, actor_id, action)
values ('ad000000-0000-4000-8000-0000000000e1', pg_temp.person(1), 'approved');

-- 1. What the record needs: an admin reads all of it, private profiles included.
set local role authenticated;
select pg_temp.act(1);
insert into _tap_out (line) select extensions.is(pg_temp.decisions(2) + pg_temp.decisions(3), 3, 'an admin reads every decision');
insert into _tap_out (line) select extensions.ok(pg_temp.log_rows(2) > 0 and pg_temp.log_rows(3) > 0, 'and every member''s status log');
insert into _tap_out (line) select extensions.is(pg_temp.suspension_rows(), 2, 'and suspensions and liftings');
insert into _tap_out (line) select extensions.is(pg_temp.section_rows(2) + pg_temp.section_rows(3), 2, 'and section changes');
insert into _tap_out (line) select extensions.is(pg_temp.event_rows(), 1, 'and event decisions');
insert into _tap_out (line) select extensions.is(
  (select count(*)::int from public.profiles where id::text like 'ad000000-%' and full_name like 'Recordcheck%'), 4,
  'and the names, also of private profiles');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select actor_id from public.event_decisions $$, '42501', null, 'but not who decided about an event');

-- 2. A refused claim of a verified student is kept only with the claim.
insert into _tap_out (line) select extensions.is(
  (select count(*)::int from public.verification_requests
    where user_id = pg_temp.person(2) and status = 'rejected' and reviewer_id = pg_temp.person(1)), 1,
  'a refused graduate claim is among the decisions, with the admin');
insert into _tap_out (line) select extensions.is(
  (select count(*)::int from public.verification_events e join public.verification_requests r on e.evidence_ref = 'request:' || r.id::text
    where r.user_id = pg_temp.person(2) and r.status = 'rejected'), 0,
  'and in no line of the status log');

-- 3. A member who opens the same tables gets their own rows at most.
select pg_temp.act(2);
insert into _tap_out (line) select extensions.is(pg_temp.decisions(3), 0, 'a member reads no one else''s decisions');
insert into _tap_out (line) select extensions.ok(pg_temp.log_rows(2) > 0, 'their own status log');
insert into _tap_out (line) select extensions.is(pg_temp.log_rows(1) + pg_temp.log_rows(3) + pg_temp.log_rows(4), 0, 'and no one else''s');
insert into _tap_out (line) select extensions.is(pg_temp.suspension_rows(), 0, 'no suspensions');
insert into _tap_out (line) select extensions.is(pg_temp.section_rows(3), 0, 'no one else''s section changes');
insert into _tap_out (line) select extensions.is(pg_temp.event_rows(), 0, 'no decisions about another''s event');

select pg_temp.act(4);
insert into _tap_out (line) select extensions.throws_ok(
  $$ select actor_id from public.event_decisions $$, '42501', null, 'an organiser cannot read who decided either');

-- 4. A visitor reads none of the five.
reset role;
set local role anon;
select set_config('request.jwt.claims', '', true);
insert into _tap_out (line)
select extensions.throws_ok(format('select 1 from public.%I', t), '42501', null, 'a visitor cannot read ' || t)
  from unnest(array['verification_requests', 'verification_events', 'suspensions', 'placement_events', 'event_decisions']) t;

reset role;
insert into _tap_out (line) select * from extensions.finish();
select line from _tap_out order by seq;

rollback;
