-- =============================================================================
-- IIUC Connect — pgTAP tests: deleting the account of an admin who decided a claim
--
-- What this proves:
--   * The account can be deleted. The claim, the decision and the audit event
--     stay; only the reference to the reviewer is cleared.
--   * A decided claim is otherwise still final.
--
-- Runs inside one transaction that is rolled back.
-- =============================================================================
begin;

create extension if not exists pgtap with schema extensions;

create temp table _tap_out (seq serial primary key, line text not null);
grant all on _tap_out to public;
grant all on sequence _tap_out_seq_seq to public;

insert into _tap_out (line) select extensions.plan(8);

-- Fixtures (fictional people): 01 claimant, 02 reviewing admin.
insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at)
values
  ('d1200000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'claimant12@test.invalid', now()),
  ('d1200000-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'reviewer12@test.invalid', now());

update public.profiles set role = 'admin' where id = 'd1200000-0000-4000-8000-000000000002';

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"d1200000-0000-4000-8000-000000000001","role":"authenticated"}', true);
insert into public.verification_requests (method, claimed_affiliation, claimed_student_id, claimed_department, claimed_batch, claimed_section_letter, claimed_section_gender)
values ('document', 'student', 'T120001', 'CSE', '45', 'D', 'M');
select set_config('request.jwt.claims', '{"sub":"d1200000-0000-4000-8000-000000000002","role":"authenticated"}', true);
update public.verification_requests set status = 'approved', review_notes = 'Card matches'
 where user_id = 'd1200000-0000-4000-8000-000000000001';
reset role;

insert into _tap_out (line) select extensions.throws_ok(
  $$ update public.verification_requests set review_notes = 'rewritten'
      where user_id = 'd1200000-0000-4000-8000-000000000001' $$,
  '22023', null,
  'the note on a decided claim cannot be rewritten');

insert into _tap_out (line) select extensions.throws_ok(
  $$ update public.verification_requests set reviewer_id = 'd1200000-0000-4000-8000-000000000001'
      where user_id = 'd1200000-0000-4000-8000-000000000001' $$,
  '22023', null,
  'a decided claim cannot be given to another reviewer');

insert into _tap_out (line) select extensions.throws_ok(
  $$ update public.verification_requests set reviewer_id = null, review_notes = 'rewritten'
      where user_id = 'd1200000-0000-4000-8000-000000000001' $$,
  '22023', null,
  'clearing the reviewer cannot carry another change with it');

insert into _tap_out (line) select extensions.lives_ok(
  $$ delete from auth.users where id = 'd1200000-0000-4000-8000-000000000002' $$,
  'the account of an admin who decided a claim can be deleted');

insert into _tap_out (line) select extensions.ok(
  (select status = 'approved' and review_notes = 'Card matches'
          and decided_at is not null and reviewer_id is null
     from public.verification_requests where user_id = 'd1200000-0000-4000-8000-000000000001'),
  'the decision stays, without the reference to the reviewer');

insert into _tap_out (line) select extensions.is(
  (select verification_status::text from public.profiles where id = 'd1200000-0000-4000-8000-000000000001'),
  'verified_student',
  'the claimant stays verified');

insert into _tap_out (line) select extensions.is(
  (select count(*)::int from public.verification_events
    where user_id = 'd1200000-0000-4000-8000-000000000001'
      and to_status = 'verified_student' and actor_id is null),
  1,
  'the audit event stays, without the actor');

insert into _tap_out (line) select extensions.throws_ok(
  $$ update public.verification_requests set status = 'rejected'
      where user_id = 'd1200000-0000-4000-8000-000000000001' $$,
  '22023', null,
  'the claim is still final after the reviewer is gone');

insert into _tap_out (line) select * from extensions.finish();
select line from _tap_out order by seq;

rollback;
