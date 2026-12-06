-- More made-up rows for e2e/admin.py, run after e2e/ci_seed.sql in the throwaway database of
-- .github/workflows/browser.yml. Never run it on a hosted project.
--   psql "$DB_URL" -v ON_ERROR_STOP=1 -v password="$FORMS_PASSWORD" -f e2e/admin_seed.sql
-- 5 has not asked to be verified, 6 was verified and then refused as a graduate, 7 was refused and
-- then deleted their account, 8 waits to be verified. 3 was suspended and let back, 4 stays suspended.
begin;
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data,
  raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token, email_change, email_change_token_new)
select ('e2ef4000-0000-4000-8000-00000000000' || n)::uuid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'tmp-forms-' || n || '@example.com', extensions.crypt(:'password', extensions.gen_salt('bf')), now(),
       '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''
  from generate_series(5, 8) n;
insert into auth.identities (id, user_id, provider_id, provider, identity_data, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text, 'email', jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true), now(), now()
  from auth.users u where u.email ~ '^tmp-forms-[5-8]@example\.com$';
update public.profiles p
   set full_name = (array['Check Newcomer', 'Check Applicant', 'Check Leaver', 'Check Waiting'])[right(p.id::text, 1)::int - 4]
 where p.id::text ~ '^e2ef4000-0000-4000-8000-00000000000[5-8]$';

create function pg_temp.person(n int) returns uuid language sql as $$
  select ('e2ef4000-0000-4000-8000-00000000000' || n)::uuid;
$$;
create function pg_temp.claim(n int, kind public.affiliation) returns void language sql as $$
  insert into public.verification_requests (user_id, method, claimed_affiliation, claimed_student_id, claimed_department, claimed_batch,
    claimed_section_letter, claimed_section_gender, claimed_graduation_year)
  values (pg_temp.person(n), 'document', kind, 'ADM-999-' || n, 'CSE', '999', 'A', 'M', case when kind = 'alumni' then 2026 end);
$$;
-- The rules look at who is signed in.
create function pg_temp.act(n int) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', pg_temp.person(n), 'role', 'authenticated')::text, true);
$$;

select pg_temp.claim(6, 'student');
select pg_temp.claim(7, 'student');
select pg_temp.act(1);
update public.verification_requests set status = 'approved' where user_id = pg_temp.person(6) and status = 'pending';
update public.verification_requests set status = 'rejected', review_notes = 'The leaver card is not readable.'
 where user_id = pg_temp.person(7) and status = 'pending';
select pg_temp.claim(6, 'alumni');
update public.verification_requests set status = 'rejected', review_notes = 'The certificate is not readable.'
 where user_id = pg_temp.person(6) and status = 'pending';
select public.suspend_member(pg_temp.person(3), 'Sent the same message to many members.');
select public.restore_member(pg_temp.person(3), 'They explained and it will not happen again.');
select public.suspend_member(pg_temp.person(4), 'Used another person''s student card.');
select set_config('request.jwt.claims', '', true);
delete from auth.users where id = pg_temp.person(7);

-- Something waiting of each kind.
select pg_temp.claim(8, 'student');
insert into public.events (organiser_id, type, title, description, starts_at, ends_at, place, online, audience, status)
values (pg_temp.person(2), 'gathering', 'Check waiting meet', 'A made-up event that waits to be checked.',
        now() + interval '5 days', now() + interval '5 days 2 hours', 'Lab 2', false, 'community', 'waiting');
select pg_temp.act(6);
select public.send_report('member', pg_temp.person(2), 'false_identity', 'A made-up report.');
select set_config('request.jwt.claims', '', true);

insert into public.event_decisions (event_id, actor_id, action)
values ('e2ef4000-0000-4000-8000-0000000000c1', pg_temp.person(1), 'approved');

-- Thirty section changes made in one moment, as an upload of the directory makes them.
insert into public.placement_events (user_id, actor_id, cause, old_batch, new_batch, new_section, reason, created_at)
select pg_temp.person(2), pg_temp.person(1), 'batch_corrected', '998', '999', 'AM', 'Tie ' || lpad(n::text, 2, '0'), now() - interval '1 hour'
  from generate_series(1, 30) n;
commit;
