-- =============================================================================
-- IIUC Connect — pgTAP tests: what a new claim must look like (D-060)
-- Runs inside one transaction that is rolled back.
-- =============================================================================
begin;

create extension if not exists pgtap with schema extensions;

create temp table _tap_out (seq serial primary key, line text not null);
grant all on _tap_out to public;
grant all on sequence _tap_out_seq_seq to public;

insert into _tap_out (line) select extensions.plan(11);

insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at)
select ('d1500000-0000-4000-8000-00000000000' || n)::uuid, '00000000-0000-0000-0000-000000000000',
       'authenticated', 'authenticated', 'rules' || n || '@test.invalid', now()
  from generate_series(1, 3) n;

create function pg_temp.claim(p_id text, p_dept text, p_batch text, p_letter text, p_gender text,
                              p_kind public.affiliation default 'student')
returns void language sql as $$
  insert into public.verification_requests
    (method, claimed_affiliation, claimed_student_id, claimed_department, claimed_batch,
     claimed_graduation_year, claimed_section_letter, claimed_section_gender)
  values ('document', p_kind, p_id, p_dept, p_batch, case when p_kind = 'alumni' then 2019 end, p_letter, p_gender)
$$;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"d1500000-0000-4000-8000-000000000001","role":"authenticated"}', true);

insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.claim('T150001', 'EEE', '55', 'D', 'M') $$, '23514', 'only CSE is open', 'another department is refused');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.claim('T150001', 'cse', '55', 'D', 'M') $$, '23514', 'only CSE is open', 'so is another spelling');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.claim('T150001', 'CSE', '2022', 'D', 'M') $$, '23514', 'a batch is a number such as 55', 'a year is not a batch');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.claim('T150001', 'CSE', '055', 'D', 'M') $$, '23514', 'a batch is a number such as 55', 'nor is 055');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.claim('t150001', 'CSE', '55', 'D', 'M') $$, '23514', 'a student ID is written in capitals', 'a lower-case ID is refused');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.claim(' T150001', 'CSE', '55', 'D', 'M') $$, '23514', 'a student ID is written in capitals', 'so is one with a space');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.claim('T150001', 'CSE', '55', null, null) $$, '23514', 'a student gives their section', 'a student must give a section');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.claim('T150001', 'CSE', '30', 'D', null, 'alumni') $$, '23514', null, 'half a section is refused');
insert into _tap_out (line) select extensions.lives_ok(
  $$ select pg_temp.claim('T150001', 'CSE', '55', 'D', 'M') $$, 'a complete student claim is accepted');

select set_config('request.jwt.claims', '{"sub":"d1500000-0000-4000-8000-000000000002","role":"authenticated"}', true);
insert into _tap_out (line) select extensions.lives_ok(
  $$ select pg_temp.claim('T150002', 'CSE', '30', null, null, 'alumni') $$, 'a graduate may leave the section out');
select set_config('request.jwt.claims', '{"sub":"d1500000-0000-4000-8000-000000000003","role":"authenticated"}', true);
insert into _tap_out (line) select extensions.lives_ok(
  $$ select pg_temp.claim('T150003', 'CSE', '30', 'D', 'F', 'alumni') $$, 'or give it');

insert into _tap_out (line) select * from extensions.finish();
select line from _tap_out order by seq;

rollback;
