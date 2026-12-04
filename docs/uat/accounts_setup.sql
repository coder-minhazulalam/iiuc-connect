-- Accounts for one round of user tests (D-069). Paste the whole file into the Supabase SQL editor,
-- put a password of your own in the next statement, and run it once before the first session.
-- Never save the password in this file: the repository is public.
-- It makes:
--   uat-p01 to uat-p05@example.com   one for each participant, address confirmed, not verified yet
--   uat-helper@example.com           a verified student: asks the graduates for a session (card 5)
-- and lets you sign in as the made-up graduates who have open times, to answer the students (card 5).
-- All of them get the same password. Run accounts_cleanup.sql after the last session.
begin;
create temp table uat_password on commit drop as select 'CHANGE-ME'::text as word;
do $$
begin
  if (select word = 'CHANGE-ME' or char_length(word) < 10 from uat_password) then
    raise exception 'Put a password of at least 10 characters in place of CHANGE-ME first.';
  end if;
end $$;

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data,
  raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token, email_change, email_change_token_new)
select ('aa100000-0000-4000-8000-00000000000' || n)::uuid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       case n when 0 then 'uat-helper' else 'uat-p0' || n end || '@example.com',
       extensions.crypt(word, extensions.gen_salt('bf')), now(),
       '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''
  from generate_series(0, 5) n, uat_password;
update public.profiles
   set full_name = case when id::text like '%0' then 'Test Helper' else 'Test Person ' || right(id::text, 1) end
 where id::text like 'aa100000-%';

-- The helper is a verified student.
update public.profiles set affiliation = 'student', department = 'CSE', batch = '998' where id = 'aa100000-0000-4000-8000-000000000000';
select private.transition_verification('aa100000-0000-4000-8000-000000000000', 'affiliation_pending', null, 'uat', null);
select private.transition_verification('aa100000-0000-4000-8000-000000000000', 'verified_student', null, 'uat', null);

-- The made-up graduates with open times have no password otherwise.
update auth.users u
   set encrypted_password = extensions.crypt(word, extensions.gen_salt('bf')),
       raw_app_meta_data = '{"provider":"email","providers":["email"]}', raw_user_meta_data = '{}',
       created_at = coalesce(created_at, now()), updated_at = now(),
       confirmation_token = '', recovery_token = '', email_change = '', email_change_token_new = ''
  from uat_password
 where u.email like '%@demo.invalid'
   and exists (select 1 from public.mentor_availability_rules r where r.mentor_id = u.id);
insert into auth.identities (id, user_id, provider_id, provider, identity_data, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text, 'email', jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true), now(), now()
  from auth.users u
 where (u.id::text like 'aa100000-%' or (u.email like '%@demo.invalid' and u.encrypted_password <> ''))
   and not exists (select 1 from auth.identities i where i.user_id = u.id);
commit;

-- Look at this list. Every made-up graduate should have open times, and the event must be ahead.
select 'sign in to answer as ' || p.full_name as what, u.email as detail,
       (select count(*) from public.mentor_slots s where s.mentor_id = u.id and s.status = 'open' and s.starts_at > now() + interval '1 day') || ' open times' as state
  from auth.users u join public.profiles p on p.id = u.id where u.email like '%@demo.invalid' and u.encrypted_password <> ''
union all
select 'participants', 'uat-p01 to uat-p05@example.com', count(*) || ' of 5' from auth.users where email like 'uat-p0%@example.com'
union all
select 'card 4', title, case when starts_at > now() then 'ahead, ' || to_char(starts_at at time zone 'Asia/Dhaka', 'DD Mon HH24:MI') else 'PASSED: run demo_events.sql again (see the kit)' end
  from public.events where title = 'CSE alumni and students evening';
