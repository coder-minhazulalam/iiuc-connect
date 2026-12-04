-- =============================================================================
-- IIUC Connect — pgTAP tests for the daily deletion of ID documents and CVs
-- (D-063). One rolled-back transaction; nothing is sent, because pg_net sends
-- only what is committed. File 008 covers which CVs qualify.
-- =============================================================================
begin;

create extension if not exists pgtap with schema extensions;

create temp table _tap_out (seq serial primary key, line text not null);
grant all on _tap_out to public;
grant all on sequence _tap_out_seq_seq to public;

insert into _tap_out (line) select extensions.plan(25);

insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at)
values ('a8000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000',
        'authenticated', 'authenticated', 'purge-1@example.com', now());

-- 1 decided 31 days ago, 2 decided 29 days ago, 3 waiting, 4 decided 31 days ago
-- with its file already removed by hand, 5 decided 31 days ago and marked, but a
-- file was uploaded again at its path. Triggers are off because one person
-- cannot really have five claims.
set local session_replication_role = replica;
insert into public.verification_requests (id, user_id, method, claimed_affiliation, claimed_student_id, claimed_department,
                                          claimed_batch, claimed_graduation_year, status, review_notes, decided_at, created_at)
select ('a8100000-0000-4000-8000-00000000000' || n)::uuid, 'a8000000-0000-4000-8000-000000000001',
       'document', 'alumni', 'DEMO-PURGE', 'CSE', '40', 2020, s::public.verification_request_status,
       'Made up.', d, now() - interval '40 days'
  from (values (1, 'rejected', now() - interval '31 days'), (2, 'rejected', now() - interval '29 days'),
               (3, 'pending', null), (4, 'cancelled', now() - interval '31 days'),
               (5, 'rejected', now() - interval '31 days')) v(n, s, d);
insert into public.verification_documents (id, request_id, user_id, kind, storage_path, purged_at)
select ('a8200000-0000-4000-8000-00000000000' || n)::uuid, ('a8100000-0000-4000-8000-00000000000' || n)::uuid,
       'a8000000-0000-4000-8000-000000000001', 'student_id_card', 'a8-test/' || n || '.jpg',
       case when n = 5 then now() end
  from generate_series(1, 5) n;
set local session_replication_role = origin;
insert into storage.objects (bucket_id, name, created_at)
select 'verification-documents', 'a8-test/' || f, now() - a
  from (values ('1.jpg', interval '40 days'), ('2.jpg', interval '40 days'), ('3.jpg', interval '40 days'), ('5.jpg', interval '2 days'),
               ('old-orphan.jpg', interval '2 days'), ('new-orphan.jpg', interval '1 hour')) v(f, a);

-- 1. What is due
insert into _tap_out (line) select extensions.results_eq(
  $$ select path, reason from public.evidence_purge_candidates(30, 1000) where path like 'a8-test/%' order by path $$,
  $$ values ('a8-test/1.jpg', 'retention'), ('a8-test/4.jpg', 'retention'), ('a8-test/5.jpg', 'orphan'), ('a8-test/old-orphan.jpg', 'orphan') $$,
  'due: decided over 30 days ago, and files no claim points to after a day, even at the path of a deleted one; not recent or waiting ones');

-- 2. Who may ask
insert into _tap_out (line) select extensions.is(has_function_privilege(r, f, 'execute'), false, r || ' cannot run ' || f)
  from unnest(array['anon', 'authenticated']) r,
       unnest(array['public.check_purge_secret(text)', 'public.evidence_purge_candidates(integer, integer)',
                    'public.mark_evidence_purged(uuid[])', 'public.purge_finished(text)', 'private.run_purge_job(integer)']) f;

delete from vault.secrets where name in ('purge_job_secret', 'purge_job_url');
set local role service_role;
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.check_purge_secret(null) $$, '42501', null, 'no secret is set: nothing is accepted');
reset role;
select vault.create_secret('purge-secret', 'purge_job_secret');

-- 3. Files due and a setting missing is a failure that the job list shows
insert into _tap_out (line) select extensions.throws_like(
  $$ select private.run_purge_job() $$, '%missing from the vault%', 'a missing setting is an error, not silence');
select vault.create_secret('https://purge.invalid/run', 'purge_job_url');

set local role service_role;
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.check_purge_secret('wrong') $$, '42501', null, 'a wrong secret is refused');
insert into _tap_out (line) select extensions.lives_ok(
  $$ select public.check_purge_secret('purge-secret') $$, 'the right secret is accepted');

-- 4. Marking: the file has to be gone
insert into _tap_out (line) select extensions.is(
  public.mark_evidence_purged(array['a8200000-0000-4000-8000-000000000001', 'a8200000-0000-4000-8000-000000000004',
                                    'a8200000-0000-4000-8000-000000000005']::uuid[]),
  1, 'of three, only the one whose file is gone and was not yet marked is marked');
reset role;
insert into _tap_out (line) select extensions.is(
  (select purged_at from public.verification_documents where id = 'a8200000-0000-4000-8000-000000000001'),
  null, 'a document whose file is still stored is not marked as deleted');

-- 5. The call
select private.run_purge_job(7);
insert into _tap_out (line) select extensions.is(
  (select count(*)::int from net.http_request_queue q
    where q.url = 'https://purge.invalid/run' and q.headers ->> 'x-job-secret' = 'purge-secret'
      and convert_from(q.body, 'UTF8')::jsonb = '{"limit": 7}'),
  1, 'the job calls the function once, with the secret and the limit');
insert into _tap_out (line) select extensions.is(
  (select schedule from cron.job where jobname = 'purge-files' and active), '30 20 * * *', 'it runs once a day');

-- 6. Admins are warned when it stops working
create function pg_temp.late() returns boolean language plpgsql as $$
declare v boolean;
begin
  perform set_config('request.jwt.claims', '{"sub": "a8000000-0000-4000-8000-000000000001", "role": "authenticated"}', true);
  set local role authenticated;
  v := public.purge_is_late();
  reset role;
  return v;
end;
$$;
update private.purge_state set last_ok = now() - interval '3 days';
insert into _tap_out (line) select extensions.is(pg_temp.late(), false, 'a member is told nothing');
update public.profiles set role = 'admin' where id = 'a8000000-0000-4000-8000-000000000001';
insert into _tap_out (line) select extensions.is(pg_temp.late(), true, 'an admin is warned after three days without a finished run');
select private.run_purge_job(7);
insert into _tap_out (line) select extensions.is(pg_temp.late(), true, 'calling the function is not enough to stop the warning');
set local role service_role;
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.purge_finished('wrong') $$, '42501', null, 'a wrong secret cannot report a finished run');
select public.purge_finished('purge-secret');
reset role;
insert into _tap_out (line) select extensions.is(pg_temp.late(), false, 'the function reporting back stops it');
insert into _tap_out (line) select extensions.is(
  has_function_privilege('anon', 'public.purge_is_late()', 'execute'), false, 'visitors cannot ask');

insert into _tap_out (line) select * from extensions.finish();
select line from _tap_out order by seq;

rollback;
