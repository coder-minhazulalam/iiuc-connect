-- =============================================================================
-- IIUC Connect — pgTAP tests: verified groups (D-060)
--
-- What this proves:
--   * A section is set only from the directory, after an admin approved the claim.
--   * Nobody outside a section, batch or the verified community passes the shared
--     audience rule, and never someone of the other gender's section.
--   * Members cannot write placements or read the directory or another's section.
--   * Imports are all or nothing, repeatable, and never move a placed member.
--
-- Runs inside one transaction that is rolled back.
-- =============================================================================
begin;

create extension if not exists pgtap with schema extensions;

create temp table _tap_out (seq serial primary key, line text not null);
grant all on _tap_out to public;
grant all on sequence _tap_out_seq_seq to public;

insert into _tap_out (line) select extensions.plan(57);

-- Fixtures (fictional people)
--  1 admin, 2 second admin, 3 Esha 55 EF, 4 Emon 55 EM, 5 Dina 55 DF, 6 Older 45 EF,
--  7 Wait 55 (not in the directory), 8 newcomer, 9 Mixed (claims DM, directory says EM), 10 graduate
create function pg_temp.uid(n int) returns uuid language sql immutable as
  $$ select ('d1400000-0000-4000-8000-0000000000' || lpad(n::text, 2, '0'))::uuid $$;
create function pg_temp.act(n int) returns void language sql as
  $$ select set_config('request.jwt.claims', json_build_object('sub', pg_temp.uid(n), 'role', 'authenticated')::text, true) $$;
create function pg_temp.claim(n int, p_batch text, p_letter text, p_gender text, p_kind public.affiliation default 'student')
returns void language plpgsql as $$
begin
  perform pg_temp.act(n);
  insert into public.verification_requests
    (method, claimed_affiliation, claimed_student_id, claimed_department, claimed_batch,
     claimed_graduation_year, claimed_section_letter, claimed_section_gender)
  values ('document', p_kind, 'T14-' || lpad(n::text, 3, '0'), 'CSE', p_batch,
          case when p_kind = 'alumni' then 2019 end, p_letter, p_gender);
end $$;
create function pg_temp.approve(n int) returns void language plpgsql as $$
begin
  perform pg_temp.act(1);
  update public.verification_requests set status = 'approved' where user_id = pg_temp.uid(n) and status = 'pending';
end $$;
create function pg_temp.row14(n int, p_batch text, p_letter text, p_gender text) returns jsonb language sql as
  $$ select jsonb_build_object('student_id', 'T14-' || lpad(n::text, 3, '0'), 'full_name', 'Person ' || n,
                               'batch', p_batch, 'section_letter', p_letter, 'section_gender', p_gender) $$;
create function pg_temp.placed(n int) returns text language sql as
  $$ select concat_ws('/', p.batch, coalesce(ms.section_letter || ms.section_gender, 'waiting'))
       from public.profiles p left join public.member_sections ms on ms.user_id = p.id where p.id = pg_temp.uid(n) $$;
-- may person n see something for batch b, section l g?
create function pg_temp.sees(n int, b text, l text, g text) returns boolean language plpgsql as $$
begin
  perform pg_temp.act(n);
  return private.in_audience('section', 'CSE', b, l, g);
end $$;

insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at)
select pg_temp.uid(n), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'groups' || n || '@test.invalid', now()
  from generate_series(1, 10) n;
update public.profiles set role = 'admin' where id in (pg_temp.uid(1), pg_temp.uid(2));

-- -----------------------------------------------------------------------------
-- 1. Import, and who may run it
-- -----------------------------------------------------------------------------
set local role authenticated;
select pg_temp.act(8);
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.import_student_directory(jsonb_build_array(pg_temp.row14(3, '55', 'E', 'F'))) $$,
  '42501', null, 'a member cannot import the directory');

select pg_temp.act(1);
insert into _tap_out (line) select extensions.is(
  public.import_student_directory(jsonb_build_array(
    pg_temp.row14(3, '55', 'E', 'F'), pg_temp.row14(4, '55', 'E', 'M'), pg_temp.row14(5, '55', 'D', 'F'),
    pg_temp.row14(6, '45', 'E', 'F'), pg_temp.row14(9, '55', 'E', 'M'))),
  '{"added":5,"changed":0,"unchanged":0,"confirmed":0,"attention":0}'::jsonb,
  'an admin can import the directory');
insert into _tap_out (line) select extensions.is(
  public.import_student_directory(jsonb_build_array(pg_temp.row14(3, '55', 'E', 'F'))),
  '{"added":0,"changed":0,"unchanged":1,"confirmed":0,"attention":0}'::jsonb,
  'importing the same row again changes nothing');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.import_student_directory(jsonb_build_array(pg_temp.row14(20, '55', 'E', 'F'), pg_temp.row14(21, '2022', 'E', 'F'))) $$,
  '23514', null, 'a row with an odd batch is refused');
insert into _tap_out (line) select extensions.is(
  (select count(*)::int from public.student_directory where student_id = 'T14-020'), 0,
  'and the good row beside it was not saved');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.import_student_directory(jsonb_build_array(pg_temp.row14(20, '55', 'E', 'F'), pg_temp.row14(20, '55', 'D', 'F'))) $$,
  '22023', 'a student ID appears twice', 'the same ID twice is refused');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.import_student_directory('[]'::jsonb) $$, '22023', 'give 1 to 5000 rows', 'an empty import is refused');

-- -----------------------------------------------------------------------------
-- 2. Approval places a member
-- -----------------------------------------------------------------------------
select pg_temp.claim(3, '55', 'E', 'F'), pg_temp.claim(4, '55', 'E', 'M'), pg_temp.claim(5, '55', 'D', 'F'),
       pg_temp.claim(6, '45', 'E', 'F'), pg_temp.claim(7, '55', 'D', 'M'), pg_temp.claim(9, '55', 'D', 'M'),
       pg_temp.claim(10, '30', null, null, 'alumni');
select pg_temp.act(3);
insert into _tap_out (line) select extensions.ok(
  not private.in_audience('section', 'CSE', '55', 'E', 'F') and not private.in_audience('community', 'CSE', null, null, null),
  'a claim alone opens nothing, even when the directory agrees');
select pg_temp.approve(n) from unnest(array[3, 4, 5, 6, 7, 9, 10]) n;
reset role;

insert into _tap_out (line) select extensions.is(pg_temp.placed(3), '55/EF', 'the directory agrees: confirmed at once');
insert into _tap_out (line) select extensions.is(pg_temp.placed(7), '55/waiting', 'not in the directory: batch as claimed, section waits');
insert into _tap_out (line) select extensions.is(pg_temp.placed(9), '55/EM', 'the directory differs: its section is used, not the claim');
insert into _tap_out (line) select extensions.is(pg_temp.placed(10), '30/waiting', 'a graduate without a section is approved');
insert into _tap_out (line) select extensions.is(
  (select concat_ws('/', cause::text, new_section, actor_id::text) from public.placement_events where user_id = pg_temp.uid(3)),
  'approval/EF/' || pg_temp.uid(1), 'the placement is logged with the admin');

-- -----------------------------------------------------------------------------
-- 3. The audience rule
-- -----------------------------------------------------------------------------
set local role authenticated;
insert into _tap_out (line) select extensions.ok(pg_temp.sees(3, '55', 'E', 'F'), 'a member passes for their own section');
insert into _tap_out (line) select extensions.ok(not pg_temp.sees(4, '55', 'E', 'F'), 'the male section is refused the matching female one');
insert into _tap_out (line) select extensions.ok(not pg_temp.sees(3, '55', 'E', 'M'), 'the female section is refused the matching male one');
insert into _tap_out (line) select extensions.ok(not pg_temp.sees(5, '55', 'E', 'F'), 'another letter is refused');
insert into _tap_out (line) select extensions.ok(not pg_temp.sees(6, '55', 'E', 'F'), 'another batch is refused');
insert into _tap_out (line) select extensions.ok(not pg_temp.sees(7, '55', 'D', 'M'), 'a waiting member is refused the section they claimed');
insert into _tap_out (line) select extensions.ok(not pg_temp.sees(9, '55', 'D', 'M'), 'a wrong claim gives nothing');
insert into _tap_out (line) select extensions.ok(not pg_temp.sees(1, '55', 'E', 'F'), 'an admin outside the section is refused');
insert into _tap_out (line) select extensions.ok(not pg_temp.sees(3, '55', null, null), 'a section audience without a section matches nobody');

select pg_temp.act(7);
insert into _tap_out (line) select extensions.ok(private.in_audience('batch', 'CSE', '55', null, null), 'a waiting member has the batch');
insert into _tap_out (line) select extensions.ok(private.in_audience('community', 'CSE', null, null, null), 'and the community');
insert into _tap_out (line) select extensions.ok(not private.in_audience('batch', 'CSE', '45', null, null), 'but not another batch');
insert into _tap_out (line) select extensions.ok(not private.in_audience('batch', 'EEE', '55', null, null), 'nor the same number in another department');
insert into _tap_out (line) select extensions.ok(not private.in_audience('batch', 'CSE', null, null, null), 'a batch audience without a batch matches nobody');
select pg_temp.act(8);
insert into _tap_out (line) select extensions.ok(not private.in_audience('community', 'CSE', null, null, null), 'an unverified member is refused the community');

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
insert into _tap_out (line) select extensions.throws_ok(
  $$ select private.in_audience('community', 'CSE', null, null, null) $$, '42501', null, 'a signed-out visitor cannot ask');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select count(*) from public.student_directory $$, '42501', null, 'nor read the directory');

-- -----------------------------------------------------------------------------
-- 4. What a member can read and write
-- -----------------------------------------------------------------------------
set local role authenticated;
select pg_temp.act(3);
insert into _tap_out (line) select extensions.is(
  (select count(*)::int from public.student_directory), 0, 'a member sees no directory row');
insert into _tap_out (line) select extensions.is(
  (select array_agg(user_id) from public.member_sections), array[pg_temp.uid(3)], 'a member sees only their own section');
insert into _tap_out (line) select extensions.is(
  (select count(*)::int from public.placement_events where user_id <> pg_temp.uid(3)), 0, 'and only their own placement history');
insert into _tap_out (line) select extensions.is(
  (select concat_ws('/', department, batch, section_letter || section_gender, section_waiting::text) from public.my_groups()),
  'CSE/55/EF/false', 'my_groups gives their groups');
insert into _tap_out (line) select extensions.throws_ok(
  $$ update public.member_sections set section_gender = 'M' $$, '42501', null, 'a member cannot change their section');
insert into _tap_out (line) select extensions.throws_ok(
  $$ insert into public.member_sections (user_id, section_letter, section_gender) values (pg_temp.uid(3), 'E', 'M') $$,
  '42501', null, 'nor add one');
insert into _tap_out (line) select extensions.throws_ok(
  $$ insert into public.student_directory (student_id, full_name, batch, section_letter, section_gender) values ('T14-030', 'X Y', '55', 'E', 'M') $$,
  '42501', null, 'nor write to the directory');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.apply_directory_placement(pg_temp.uid(9)) $$, '42501', null, 'nor apply a placement');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.correct_batch(pg_temp.uid(7), '54', 'because') $$, '42501', null, 'nor correct a batch');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select * from public.directory_differences() $$, '42501', null, 'nor list the differences');
select pg_temp.act(7);
insert into _tap_out (line) select extensions.ok((select section_waiting from public.my_groups()), 'a waiting student is told so');
select pg_temp.act(10);
insert into _tap_out (line) select extensions.ok(
  (select not section_waiting from public.my_groups()), 'a graduate who gave no section is not');
select pg_temp.act(8);
insert into _tap_out (line) select extensions.is((select count(*)::int from public.my_groups()), 0, 'an unverified member has no groups');

-- -----------------------------------------------------------------------------
-- 5. A later import
-- -----------------------------------------------------------------------------
select pg_temp.act(1);
insert into _tap_out (line) select extensions.is(
  public.import_student_directory(jsonb_build_array(pg_temp.row14(7, '55', 'D', 'M'), pg_temp.row14(3, '55', 'D', 'F'))),
  '{"added":1,"changed":1,"unchanged":0,"confirmed":1,"attention":1}'::jsonb,
  'an import confirms who agrees and counts who differs');
reset role;
insert into _tap_out (line) select extensions.is(pg_temp.placed(7), '55/DM', 'the waiting member is confirmed');
insert into _tap_out (line) select extensions.is(pg_temp.placed(3), '55/EF', 'a placed member is not moved by an import');
set local role authenticated;
select pg_temp.act(1);
insert into _tap_out (line) select extensions.is(
  (select concat_ws('/', member_section, directory_section) from public.directory_differences() where user_id = pg_temp.uid(3)),
  'EF/DF', 'the difference is listed for an admin');
select public.apply_directory_placement(pg_temp.uid(3));
reset role;
insert into _tap_out (line) select extensions.is(pg_temp.placed(3), '55/DF', 'an admin can use the directory''s details');

-- An admin who is a student: the import they run must not confirm them.
update public.profiles set department = 'CSE', batch = '55' where id = pg_temp.uid(1);
select private.transition_verification(pg_temp.uid(1), 'verified_student', null, 'test', null);
update public.profile_private set student_id = 'T14-001' where user_id = pg_temp.uid(1);
set local role authenticated;
select pg_temp.act(1);
select public.import_student_directory(jsonb_build_array(pg_temp.row14(1, '55', 'E', 'F')));
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.apply_directory_placement(pg_temp.uid(1)) $$, '42501', 'another admin must do this', 'an admin cannot place themselves');
reset role;
insert into _tap_out (line) select extensions.is(pg_temp.placed(1), '55/waiting', 'nor by importing a row for themselves');

-- -----------------------------------------------------------------------------
-- 6. Correcting a batch
-- -----------------------------------------------------------------------------
set local role authenticated;
select pg_temp.act(1);
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.correct_batch(pg_temp.uid(4), '54', 'Typed wrongly') $$, '22023', 'the directory holds this student',
  'a batch the directory gives cannot be typed over');
select public.correct_batch(pg_temp.uid(10), '31', 'Typed wrongly');
reset role;
insert into _tap_out (line) select extensions.is(
  (select concat_ws('/', old_batch, new_batch, reason) from public.placement_events
    where user_id = pg_temp.uid(10) and cause = 'batch_corrected'),
  '30/31/Typed wrongly', 'a correction is logged with its reason');

-- -----------------------------------------------------------------------------
-- 7. Withdrawn verification, the log, and deleted accounts
-- -----------------------------------------------------------------------------
select private.transition_verification(pg_temp.uid(4), 'email_verified', null, 'test', null);
set local role authenticated;
insert into _tap_out (line) select extensions.ok(not pg_temp.sees(4, '55', 'E', 'M'), 'a withdrawn member loses their section');
reset role;
insert into _tap_out (line) select extensions.throws_ok(
  $$ update public.placement_events set new_section = 'EM' where user_id = pg_temp.uid(3) $$, '42501', null, 'the log cannot be edited');
insert into _tap_out (line) select extensions.throws_ok(
  $$ delete from public.placement_events where user_id = pg_temp.uid(3) $$, '42501', null, 'nor deleted from');
insert into _tap_out (line) select extensions.lives_ok(
  $$ delete from auth.users where id in (pg_temp.uid(1), pg_temp.uid(5)) $$, 'the admin and a placed member can be deleted');
insert into _tap_out (line) select extensions.is(
  (select count(*)::int from public.placement_events where new_section = 'DF' and user_id is null), 1,
  'and the deleted member''s log entry stays without the name');

insert into _tap_out (line) select * from extensions.finish();
select line from _tap_out order by seq;

rollback;
