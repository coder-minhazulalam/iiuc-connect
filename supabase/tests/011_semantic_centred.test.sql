-- =============================================================================
-- IIUC Connect — pgTAP tests for migration 013 (centred meaning match, D-047)
--
-- What this proves, with hand-made vectors and no model:
--   * With at least 30 visible vectors the match is centred: a query that only points at the
--     component every profile shares returns almost nothing, where a raw cosine floor of 0.8
--     would have returned a dozen people.
--   * A query along a real topic returns exactly the people of that topic, by meaning.
--   * p_min_centred is honoured, and with fewer than 30 vectors the raw rule is used.
--
-- World: 1 caller + 40 members. Every vector is 0.9 on dimension 1 (the shared part) plus 0.5 on
-- one own dimension: dimension 2 for five "law" people, 3 for five "software" people, and a
-- different one (4 to 33) for each of thirty others. Runs in one rolled-back transaction; any
-- demo members are hidden first.
-- =============================================================================
begin;

create extension if not exists pgtap with schema extensions;

create temp table _tap_out (seq serial primary key, line text not null);
grant all on _tap_out to public;
grant all on sequence _tap_out_seq_seq to public;

create temp table _vec (name text primary key, v extensions.vector(384) not null);
grant select on _vec to public;

insert into _tap_out (line) select extensions.plan(6);

insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at)
select ('f9300000-0000-4000-8000-0000000000' || lpad(n::text, 2, '0'))::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'c' || n || '@test.invalid', now()
  from generate_series(1, 41) n;
select private.transition_verification(('f9300000-0000-4000-8000-0000000000' || lpad(n::text, 2, '0'))::uuid,
                                       'verified_student', null, 'test', null)
  from generate_series(1, 41) n;

-- 1 caller; 2-6 law; 7-11 software; 12-41 fillers on dimensions 4 to 33
update public.profiles set full_name = 'Caller' where id = 'f9300000-0000-4000-8000-000000000001';
update public.profiles
   set full_name = case when right(id::text, 2)::int between 2 and 6 then 'Law Person ' || right(id::text, 2)
                        when right(id::text, 2)::int between 7 and 11 then 'Soft Person ' || right(id::text, 2)
                        else 'Filler Person ' || right(id::text, 2) end,
       headline = 'Works on something'
 where id::text like 'f9300000-%' and right(id::text, 2)::int >= 2;

-- the vector of member k: 0.9 on dimension 1, 0.5 on its own dimension
create function pg_temp.own_dim(k int) returns int language sql immutable as
  $$ select case when k between 2 and 6 then 2 when k between 7 and 11 then 3 else k - 8 end $$;
create function pg_temp.vec(d1 real, d real, dim int) returns extensions.vector language sql immutable as
  $$ select (select array_agg(case when i = 1 then d1 when i = dim then d else 0::real end order by i)
               from generate_series(1, 384) i)::extensions.vector $$;

insert into _vec select 'law', pg_temp.vec(1, 0.5, 2);
insert into _vec select 'generic', pg_temp.vec(1, 0.1, 4);        -- shared part, a hair towards filler 12
insert into _vec select 'far', pg_temp.vec(0, 1, 100);            -- nothing in common with anyone

update public.profiles p
   set embedding = pg_temp.vec(0.9, 0.5, pg_temp.own_dim(right(p.id::text, 2)::int)),
       embedding_stale = false
 where p.id::text like 'f9300000-%' and right(p.id::text, 2)::int >= 2;

-- Hide any other members (the demo data) so the file sees only its own world.
update public.profiles set visibility = 'private' where id::text not like 'f9300000-%';

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"f9300000-0000-4000-8000-000000000001","role":"authenticated"}', true);

-- 1. A generic query is, by raw cosine, close to everyone (about 0.84): the old rule would
--    have returned the 10 closest. Centred, only the profile that leans its way stays.
insert into _tap_out (line) select extensions.is(
  (select count(*)::int from public.search_members_hybrid('zzzz', (select v from _vec where name = 'generic'), null, 50, 0)
    where match_kind = 'meaning'),
  1, 'a query that only points at the shared component returns one profile, not ten');

insert into _tap_out (line) select extensions.is(
  (select full_name from public.search_members_hybrid('zzzz', (select v from _vec where name = 'generic'), null, 50, 0) limit 1),
  'Filler Person 12', 'and it is the profile that leans towards the query');

-- 2. A topic query finds its five people by meaning, and nobody else.
insert into _tap_out (line) select extensions.is(
  (select count(*)::int from public.search_members_hybrid('zzzz', (select v from _vec where name = 'law'), null, 50, 0)
    where match_kind = 'meaning' and full_name like 'Law Person %'),
  5, 'a topic query returns the five people of that topic');

insert into _tap_out (line) select extensions.is(
  (select count(*)::int from public.search_members_hybrid('zzzz', (select v from _vec where name = 'law'), null, 50, 0)
    where full_name not like 'Law Person %'),
  0, 'and nobody from another topic');

-- 3. The floor is honoured.
insert into _tap_out (line) select extensions.is(
  (select count(*)::int from public.search_members_hybrid('zzzz', (select v from _vec where name = 'law'), null, 50, 0, 0.8, 0.99)),
  0, 'p_min_centred raises the bar');

-- 4. With fewer than 30 visible vectors the raw rule applies (a world of five profiles).
reset role;
update public.profiles set visibility = 'private' where id::text like 'f9300000-%' and right(id::text, 2)::int between 12 and 41;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"f9300000-0000-4000-8000-000000000001","role":"authenticated"}', true);
insert into _tap_out (line) select extensions.is(
  (select count(*)::int from public.search_members_hybrid('zzzz', (select v from _vec where name = 'law'), null, 50, 0)
    where match_kind = 'meaning' and full_name like 'Law Person %'),
  5, 'with fewer than 30 vectors the raw rule still finds the topic');

reset role;
insert into _tap_out (line) select * from extensions.finish();
select line from _tap_out order by seq;

rollback;
