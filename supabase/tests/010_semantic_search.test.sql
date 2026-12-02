-- =============================================================================
-- IIUC Connect — pgTAP tests for migration 011 (semantic search, D-045)
--
-- What this proves:
--   * Profiles carry embedding and embedding_stale; members cannot write them.
--   * A private or unverified profile never keeps a vector; an edit to searchable
--     text marks the profile stale; writing the vector itself does not.
--   * search_members_hybrid finds a profile by meaning when no word is shared, ranks
--     keyword matches above meaning-only ones, never returns private, unverified,
--     the caller or a dissimilar profile, and falls back to keyword with no vector.
--   * anon cannot call it; hostile query text is inert.
--
-- Vectors are hand-made (dimension 1 = "law", dimension 2 = "software") so the file needs
-- no model. Runs in one rolled-back transaction; the demo members, if present, are hidden.
-- =============================================================================
begin;

create extension if not exists pgtap with schema extensions;

create temp table _tap_out (seq serial primary key, line text not null);
grant all on _tap_out to public;
grant all on sequence _tap_out_seq_seq to public;

create temp table _vec (dim int primary key, v extensions.vector(384) not null);
grant select on _vec to public;
insert into _vec
select d, (array_fill(0::real, array[d - 1]) || array[1::real] || array_fill(0::real, array[384 - d]))::extensions.vector
  from generate_series(1, 2) d;
-- dimension 3: close to "law" (cosine 0.98) but not equal, for the extra law fixtures
insert into _vec values (3, (array[1::real, 0.2::real] || array_fill(0::real, array[382]))::extensions.vector);

insert into _tap_out (line) select extensions.plan(18);

-- 01 Vera (caller)  02 Lena Law (law)  03 Sam Soft (software)  04 Priv Law (private)
-- 05 Una Law (not verified)  06 Kim Keyword (headline "lawyer", software vector)
-- 07 Blank Person (verified, no headline, job title, company, bio or skills)
-- 08-19 Extra Law 1-12 (law-like vectors, to test the cap on meaning-only rows)
insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at)
select ('f9100000-0000-4000-8000-0000000000' || lpad(n::text, 2, '0'))::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'v' || n || '@test.invalid', now()
  from generate_series(1, 19) n;
select private.transition_verification(('f9100000-0000-4000-8000-0000000000' || lpad(n::text, 2, '0'))::uuid,
                                       'verified_student', null, 'test', null)
  from generate_series(1, 19) n where n <> 5;
update public.profiles set full_name = 'Vera Viewer' where id = 'f9100000-0000-4000-8000-000000000001';
update public.profiles set full_name = 'Lena Law', headline = 'Law student' where id = 'f9100000-0000-4000-8000-000000000002';
update public.profiles set full_name = 'Sam Soft', headline = 'Software engineer' where id = 'f9100000-0000-4000-8000-000000000003';
update public.profiles set full_name = 'Priv Law', headline = 'Law student', visibility = 'private' where id = 'f9100000-0000-4000-8000-000000000004';
update public.profiles set full_name = 'Una Law', headline = 'Law student' where id = 'f9100000-0000-4000-8000-000000000005';
update public.profiles set full_name = 'Kim Keyword', headline = 'Became a lawyer' where id = 'f9100000-0000-4000-8000-000000000006';

update public.profiles set full_name = 'Blank Person' where id = 'f9100000-0000-4000-8000-000000000007';
update public.profiles set full_name = 'Extra Law ' || (right(id::text, 2)::int - 7), headline = 'Law student'
 where id::text between 'f9100000-0000-4000-8000-000000000008' and 'f9100000-0000-4000-8000-000000000019';
update public.profiles set embedding = (select v from _vec where dim = 3)
 where id::text between 'f9100000-0000-4000-8000-000000000008' and 'f9100000-0000-4000-8000-000000000019';
update public.profiles set embedding = (select v from _vec where dim = 1), embedding_stale = false
 where id = 'f9100000-0000-4000-8000-000000000007';

update public.profiles set embedding = (select v from _vec where dim = 1) where id in
  ('f9100000-0000-4000-8000-000000000002', 'f9100000-0000-4000-8000-000000000004', 'f9100000-0000-4000-8000-000000000005');
update public.profiles set embedding = (select v from _vec where dim = 2) where id in
  ('f9100000-0000-4000-8000-000000000003', 'f9100000-0000-4000-8000-000000000006');

-- Hide any other members (the demo data) so the file sees a small world.
update public.profiles set visibility = 'private' where id::text not like 'f9100000-%';

-- -----------------------------------------------------------------------------
-- 1. Structure and triggers
-- -----------------------------------------------------------------------------
insert into _tap_out (line) select extensions.is(
  (select count(*)::int from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name in ('embedding', 'embedding_stale')),
  2, 'profiles has embedding and embedding_stale');

update public.profiles set embedding_stale = false where id = 'f9100000-0000-4000-8000-000000000002';
update public.profiles set headline = 'Law graduate' where id = 'f9100000-0000-4000-8000-000000000002';
insert into _tap_out (line) select extensions.is(
  (select embedding_stale from public.profiles where id = 'f9100000-0000-4000-8000-000000000002'),
  true, 'editing a searchable field marks the profile stale');

update public.profiles set embedding = (select v from _vec where dim = 1), embedding_stale = false
 where id = 'f9100000-0000-4000-8000-000000000002';
insert into _tap_out (line) select extensions.is(
  (select embedding_stale from public.profiles where id = 'f9100000-0000-4000-8000-000000000002'),
  false, 'writing the embedding itself does not mark the profile stale again');

update public.profiles set visibility = 'private' where id = 'f9100000-0000-4000-8000-000000000003';
insert into _tap_out (line) select extensions.is(
  (select embedding is null from public.profiles where id = 'f9100000-0000-4000-8000-000000000003'),
  true, 'making a profile private removes its embedding');
update public.profiles set visibility = 'iiuc_community' where id = 'f9100000-0000-4000-8000-000000000003';
update public.profiles set embedding = (select v from _vec where dim = 2) where id = 'f9100000-0000-4000-8000-000000000003';

insert into _tap_out (line) select extensions.is(
  (select embedding is null from public.profiles where id = 'f9100000-0000-4000-8000-000000000005'),
  true, 'an unverified profile cannot hold an embedding');

insert into _tap_out (line) select extensions.is(
  (select embedding is null from public.profiles where id = 'f9100000-0000-4000-8000-000000000007'),
  true, 'a profile with no content cannot hold an embedding');

insert into _tap_out (line) select extensions.is(
  (select embedding_stale from public.profiles where id = 'f9100000-0000-4000-8000-000000000007'),
  false, 'a profile with no content is not marked stale');

update public.profiles set headline = 'Studies law' where id = 'f9100000-0000-4000-8000-000000000007';
insert into _tap_out (line) select extensions.is(
  (select embedding_stale from public.profiles where id = 'f9100000-0000-4000-8000-000000000007'),
  true, 'a profile that gains content is marked stale');

insert into _tap_out (line) select extensions.is(
  (select has_function_privilege('anon', 'public.search_members_hybrid(text, extensions.vector, public.affiliation, integer, integer, real, real, jsonb)', 'execute')),
  false, 'anon cannot execute the hybrid search');

-- -----------------------------------------------------------------------------
-- 2. As a verified member
-- -----------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"f9100000-0000-4000-8000-000000000001","role":"authenticated"}', true);

insert into _tap_out (line) select extensions.throws_ok(
  $$ update public.profiles set embedding = null where id = 'f9100000-0000-4000-8000-000000000001' $$,
  '42501', null, 'a member cannot write the embedding column');

insert into _tap_out (line) select extensions.is(
  (select match_kind from public.search_members_hybrid('lawyer', (select v from _vec where dim = 1)) where full_name = 'Lena Law'),
  'meaning', 'a profile with no shared word is found by meaning');

insert into _tap_out (line) select extensions.is(
  (select full_name from public.search_members_hybrid('lawyer', (select v from _vec where dim = 1)) limit 1),
  'Kim Keyword', 'the keyword match ranks above the meaning-only match');

insert into _tap_out (line) select extensions.is(
  (select count(*)::int from public.search_members_hybrid('lawyer', (select v from _vec where dim = 1))
    where full_name in ('Priv Law', 'Una Law', 'Vera Viewer', 'Sam Soft')),
  0, 'private, unverified, the caller and a dissimilar profile are not returned');

insert into _tap_out (line) select extensions.is(
  (select count(*)::int from public.search_members_hybrid('lawyer', (select v from _vec where dim = 1), null, 50, 0)
    where match_kind = 'meaning'),
  10, 'at most ten meaning-only rows are returned, the closest first');

insert into _tap_out (line) select extensions.is(
  (select count(*)::int from public.search_members_hybrid('lawyer', null)),
  1, 'with no embedding it behaves like the keyword search');

insert into _tap_out (line) select extensions.is(
  (select count(*)::int from public.search_members_hybrid('lawyer', (select v from _vec where dim = 1), null, 1, 0)),
  1, 'the limit applies to the merged list');

insert into _tap_out (line) select extensions.lives_ok(
  $$ select * from public.search_members_hybrid('''); drop table public.profiles; --', (select v from _vec where dim = 1)) $$,
  'hostile query text is inert');

reset role;

-- -----------------------------------------------------------------------------
-- 3. anon
-- -----------------------------------------------------------------------------
set local role anon;
insert into _tap_out (line) select extensions.throws_ok(
  $$ select * from public.search_members_hybrid('lawyer', null) $$, '42501', null, 'anon is refused');
reset role;

insert into _tap_out (line) select * from extensions.finish();
select line from _tap_out order by seq;

rollback;
