-- =============================================================================
-- IIUC Connect — pgTAP tests for the People filters (D-055)
--
-- What this proves:
--   * Department, batch, graduation year, location, industry and "open to mentor"
--     narrow both search functions, alone and together, without regard to case.
--   * Filters never bring in a private or unverified member.
--   * Filtering does not change the order or the scores of the members that stay.
--   * The list of choices only holds values that listed members have.
--
-- Runs inside one transaction that is rolled back.
-- =============================================================================
begin;

create extension if not exists pgtap with schema extensions;

create temp table _tap_out (seq serial primary key, line text not null);
grant all on _tap_out to public;
grant all on sequence _tap_out_seq_seq to public;

insert into _tap_out (line) select extensions.plan(22);

-- 01 caller, 02 Ana, 03 Ben, 04 Cat, 05 Dee (private), 06 Eve (unverified), 07 admin.
insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at)
select ('f1300000-0000-4000-8000-0000000000' || lpad(n::text, 2, '0'))::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'filter' || n || '@test.invalid', now()
  from generate_series(1, 7) n;

select private.transition_verification(('f1300000-0000-4000-8000-0000000000' || lpad(n::text, 2, '0'))::uuid,
         case when n in (2, 3) then 'affiliation_pending' else 'verified_student' end::public.verification_status,
         null, 'test', null)
  from unnest(array[1, 2, 3, 4, 5, 7]) n;
select private.transition_verification(('f1300000-0000-4000-8000-0000000000' || lpad(n::text, 2, '0'))::uuid,
         'verified_alumni', null, 'test', null)
  from unnest(array[2, 3]) n;

-- Hide any other members (the demo data) so the file sees only its own world.
update public.profiles set visibility = 'private' where id::text not like 'f1300000-%';

update public.profiles set full_name = 'Caller Person', department = 'Caller Dept', visibility = 'private'
 where id = 'f1300000-0000-4000-8000-000000000001';
update public.profiles set full_name = 'Ana Filter', affiliation = 'alumni', department = 'CSE', batch = '45',
       graduation_year = 2020, location = 'Dhaka', industry = 'Software', visibility = 'iiuc_community'
 where id = 'f1300000-0000-4000-8000-000000000002';
update public.profiles set full_name = 'Ben Filter', affiliation = 'alumni', department = ' cse ', batch = '45',
       graduation_year = 2021, location = 'Chattogram', industry = 'Banking', visibility = 'iiuc_community'
 where id = 'f1300000-0000-4000-8000-000000000003';
update public.profiles set full_name = 'Cat Filter', affiliation = 'student', department = 'EEE', batch = '46',
       location = 'Dhaka', visibility = 'iiuc_community'
 where id = 'f1300000-0000-4000-8000-000000000004';
update public.profiles set full_name = 'Dee Filter', affiliation = 'student', department = 'CSE', batch = '45',
       location = 'Hiddenville', visibility = 'private'
 where id = 'f1300000-0000-4000-8000-000000000005';
update public.profiles set full_name = 'Eve Filter', affiliation = 'student', department = 'CSE', batch = '45',
       location = 'Unverifiedton', visibility = 'iiuc_community'
 where id = 'f1300000-0000-4000-8000-000000000006';
update public.profiles set role = 'admin', full_name = 'Admin Person', visibility = 'private'
 where id = 'f1300000-0000-4000-8000-000000000007';

insert into public.mentor_profiles (id, accepting_requests) values
  ('f1300000-0000-4000-8000-000000000002', true),
  ('f1300000-0000-4000-8000-000000000003', false);

-- A profile with nothing written about the person gets no vector, so give each some content.
update public.profiles set headline = 'Works on something'
 where id in ('f1300000-0000-4000-8000-000000000002', 'f1300000-0000-4000-8000-000000000003', 'f1300000-0000-4000-8000-000000000004');

-- Vectors: all lean the same way, in the order Ana, Ben, Cat from the query used below.
create function pg_temp.vec(a real, b real) returns extensions.vector language sql immutable as
  $$ select (select array_agg(case i when 1 then a when 2 then b else 0::real end order by i)
               from generate_series(1, 384) i)::extensions.vector $$;
create temp table _q (v extensions.vector(384) not null);
grant select on _q to public;
insert into _q select pg_temp.vec(1, 0);
update public.profiles set embedding = pg_temp.vec(1, 0.1), embedding_stale = false where id = 'f1300000-0000-4000-8000-000000000002';
update public.profiles set embedding = pg_temp.vec(1, 0.2), embedding_stale = false where id = 'f1300000-0000-4000-8000-000000000003';
update public.profiles set embedding = pg_temp.vec(1, 0.3), embedding_stale = false where id = 'f1300000-0000-4000-8000-000000000004';

-- names of the members a search returns, in order
create function pg_temp.names(f jsonb, q text default '', who public.affiliation default null)
returns text language sql as
  $$ select coalesce(string_agg(split_part(full_name, ' ', 1), ',' order by full_name), '')
       from public.search_members(q, who, 50, 0, f) $$;
create function pg_temp.hybrid(f jsonb, q text)
returns text language sql as
  $$ select coalesce(string_agg(split_part(h.full_name, ' ', 1) || ':' || h.match_kind || ':' || h.rank, ',' order by h.o), '')
       from (select s.*, row_number() over () as o
               from public.search_members_hybrid(q, (select v from _q), null, 50, 0, 0.8, 0.15, f) s) h $$;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"f1300000-0000-4000-8000-000000000001","role":"authenticated"}', true);

insert into _tap_out (line) select extensions.is(pg_temp.names('{}'), 'Ana,Ben,Cat',
  'with no filters the listed members are returned');
insert into _tap_out (line) select extensions.is(pg_temp.names(null), 'Ana,Ben,Cat',
  'a null filter set means no filters');
insert into _tap_out (line) select extensions.is(pg_temp.names('{"department":"Cse"}'), 'Ana,Ben',
  'department ignores case and spaces, and leaves out private and unverified members');
insert into _tap_out (line) select extensions.is(pg_temp.names('{"department":"CS"}'), '',
  'a department matches whole, not by its start');
insert into _tap_out (line) select extensions.is(pg_temp.names('{"batch":"46"}'), 'Cat', 'batch filters');
insert into _tap_out (line) select extensions.is(pg_temp.names('{"year":"2020"}'), 'Ana', 'graduation year filters');
insert into _tap_out (line) select extensions.is(pg_temp.names('{"location":"dhaka"}'), 'Ana,Cat', 'location filters');
insert into _tap_out (line) select extensions.is(pg_temp.names('{"industry":"banking"}'), 'Ben', 'industry filters');
insert into _tap_out (line) select extensions.is(pg_temp.names('{"mentoring":"true"}'), 'Ana',
  'open to mentor keeps only members who accept requests');
insert into _tap_out (line) select extensions.is(pg_temp.names('{"department":"cse","location":"chattogram"}'), 'Ben',
  'filters combine');
insert into _tap_out (line) select extensions.is(pg_temp.names('{"location":"dhaka"}', '', 'student'), 'Cat',
  'filters combine with the student and graduate choice');
insert into _tap_out (line) select extensions.is(pg_temp.names('{"department":"cse"}', 'ana'), 'Ana',
  'filters combine with typed words');
insert into _tap_out (line) select extensions.is(
  (select max(total)::int from public.search_members('', null, 1, 0, '{"department":"cse"}')), 2,
  'the total counts the filtered members, not the page');
insert into _tap_out (line) select extensions.is(pg_temp.names('{"unknown":"x","department":""}'), 'Ana,Ben,Cat',
  'blank and unknown filters are ignored');

insert into _tap_out (line) select extensions.matches(pg_temp.hybrid('{}', 'qqzzvv'), '^Ana:meaning:[^,]+,Ben:meaning:[^,]+,Cat:meaning:',
  'meaning search without filters returns the three in order');
insert into _tap_out (line) select extensions.is(
  pg_temp.hybrid('{"department":"cse"}', 'qqzzvv'),
  regexp_replace(pg_temp.hybrid('{}', 'qqzzvv'), ',Cat:.*$', ''),
  'filtering the meaning search keeps the same order and scores');
insert into _tap_out (line) select extensions.matches(pg_temp.hybrid('{"batch":"46"}', 'ana'), '^Cat:meaning:[^,]+$',
  'a word match outside the filter is not returned by the hybrid search');

insert into _tap_out (line) select extensions.is(
  (select string_agg(value, ',' order by value) from public.directory_filter_options() where field = 'location'),
  'Chattogram,Dhaka',
  'choices hold only values of listed members');
insert into _tap_out (line) select extensions.is(
  (select count(*)::int from public.directory_filter_options() where field = 'department'), 2,
  'a value written two ways is offered once');

select set_config('request.jwt.claims', '{"sub":"f1300000-0000-4000-8000-000000000007","role":"authenticated"}', true);
insert into _tap_out (line) select extensions.is(
  (select count(*)::int from public.directory_filter_options() where value in ('Hiddenville', 'Unverifiedton', 'Caller Dept')), 0,
  'an admin is not offered values held only by hidden or unverified members');

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
insert into _tap_out (line) select extensions.throws_ok(
  $$ select * from public.search_members('', null, 20, 0, '{"department":"cse"}') $$, '42501', null,
  'a signed-out visitor cannot search with filters');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select * from public.directory_filter_options() $$, '42501', null,
  'a signed-out visitor cannot list the choices');
reset role;

insert into _tap_out (line) select * from extensions.finish();
select line from _tap_out order by seq;

rollback;
