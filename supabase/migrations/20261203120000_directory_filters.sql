-- =============================================================================
-- IIUC Connect — filters on the People search (D-055, Master File 6.4)
--
-- p_filters holds any of: department, batch, year, location, industry,
-- mentoring ("true"). Text compares whole, without regard to case or outer
-- spaces. Both search functions apply it before their limits. The average
-- vector used for the meaning match is deliberately not filtered, so filtering
-- changes neither the scores nor the order of the members that stay. With no
-- filters the results are the same as before.
--
-- The functions are dropped and recreated because a parameter is added; the old
-- signatures must not remain or the API cannot choose between them.
-- =============================================================================

create function private.profile_passes(p public.profiles, f jsonb)
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(
        (coalesce(btrim(f ->> 'department'), '') = '' or lower(btrim(p.department)) = lower(btrim(f ->> 'department')))
    and (coalesce(btrim(f ->> 'batch'), '') = ''      or lower(btrim(p.batch))      = lower(btrim(f ->> 'batch')))
    and (coalesce(btrim(f ->> 'location'), '') = ''   or lower(btrim(p.location))   = lower(btrim(f ->> 'location')))
    and (coalesce(btrim(f ->> 'industry'), '') = ''   or lower(btrim(p.industry))   = lower(btrim(f ->> 'industry')))
    and (coalesce(btrim(f ->> 'year'), '') = ''       or p.graduation_year::text    = btrim(f ->> 'year'))
    and (coalesce(f ->> 'mentoring', '') <> 'true'    or exists (
           select 1 from public.mentor_profiles m where m.id = p.id and m.accepting_requests))
  , false)
$$;

revoke all on function private.profile_passes(public.profiles, jsonb) from public, anon;
grant execute on function private.profile_passes(public.profiles, jsonb) to authenticated, service_role;

drop function public.search_members_hybrid(text, extensions.vector, public.affiliation, integer, integer, real, real);
drop function public.search_members(text, public.affiliation, integer, integer);

create function public.search_members(
  p_query  text default '',
  p_who    public.affiliation default null,
  p_limit  integer default 20,
  p_offset integer default 0,
  p_filters jsonb default null
)
returns table (
  id              uuid,
  full_name       text,
  headline        text,
  job_title       text,
  company         text,
  location        text,
  department      text,
  batch           text,
  graduation_year integer,
  affiliation     public.affiliation,
  skills          text[],
  rank            real,
  total           bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  with words as (
    -- At most five distinct words, letters and digits only, so quotes,
    -- wildcards and tsquery operators in the input are never interpreted.
    select w, min(ord) as ord
      from (
        select left(regexp_replace(lower(t), '[^[:alnum:]]', '', 'g'), 40) as w, ord
          from regexp_split_to_table(coalesce(p_query, ''), '\s+')
               with ordinality as s(t, ord)
      ) cleaned
     where w <> ''
     group by w
     order by min(ord)
     limit 5
  ),
  plain as (
    select string_agg(w, ' ' order by ord) as q, count(*) as n from words
  ),
  hits as (
    select p.id, p.full_name, p.headline, p.job_title, p.company, p.location,
           p.department, p.batch, p.graduation_year, p.affiliation, p.skills,
           (
             sc.score
             + 0.3 * coalesce(extensions.similarity(lower(p.full_name), plain.q), 0)
           )::real as rank
      from public.profiles p
     cross join plain
     cross join lateral (
       -- best score per word: the weight of the best field it matches, or null
       select coalesce(sum(m.best), 0) as score,
              coalesce(bool_and(m.best is not null), true) as every_word
         from (
           select (
             select max(
                      case when 'A' = any(l.weights) then 1.0
                           when 'B' = any(l.weights) then 0.5
                           when 'C' = any(l.weights) then 0.2
                           else 0.1 end
                      * case when l.lexeme = x.w then 1.0
                             when l.lexeme like x.w || '%' then 0.9
                             else 0.35 end
                    )
               from unnest(p.search_vector) as l
              where l.lexeme like x.w || '%'
                 or (length(x.w) >= 4
                     and abs(length(l.lexeme) - length(x.w)) <= 2
                     and (
                       extensions.levenshtein_less_equal(
                         l.lexeme, x.w, case when length(x.w) >= 6 then 2 else 1 end
                       ) <= case when length(x.w) >= 6 then 2 else 1 end
                       -- one pair of neighbouring letters swapped ("dahka" for "dhaka")
                       or (length(l.lexeme) = length(x.w)
                           and exists (
                             select 1
                               from generate_series(1, length(x.w) - 1) as i
                              where overlay(x.w placing substr(x.w, i + 1, 1) || substr(x.w, i, 1)
                                            from i for 2) = l.lexeme
                           ))
                     ))
           ) as best
           from words x
         ) m
     ) sc
     where p.verification_status in ('verified_student', 'verified_alumni', 'trusted_member')
       and p.visibility <> 'private'
       and p.id <> (select auth.uid())
       and (p_who is null or p.affiliation = p_who)
       and (p_filters is null or private.profile_passes(p, p_filters))
       and sc.every_word
       -- A blank query lists everyone; a query with nothing searchable in it
       -- ("%", "\") matches nobody, as it did before.
       and (plain.n > 0 or btrim(coalesce(p_query, '')) = '')
  )
  select h.id, h.full_name, h.headline, h.job_title, h.company, h.location,
         h.department, h.batch, h.graduation_year, h.affiliation, h.skills,
         h.rank, count(*) over () as total
    from hits h
   order by h.rank desc, h.full_name, h.id
   limit least(greatest(coalesce(p_limit, 20), 1), 50)
  offset greatest(coalesce(p_offset, 0), 0)
$$;

revoke all on function public.search_members(text, public.affiliation, integer, integer, jsonb) from public, anon;
grant execute on function public.search_members(text, public.affiliation, integer, integer, jsonb) to authenticated;

create function public.search_members_hybrid(
  p_query          text,
  p_embedding      extensions.vector(384),
  p_who            public.affiliation default null,
  p_limit          integer default 20,
  p_offset         integer default 0,
  p_min_similarity real default 0.8,
  p_min_centred    real default 0.15,
  p_filters        jsonb default null
)
returns table (
  id uuid, full_name text, headline text, job_title text, company text, location text,
  department text, batch text, graduation_year integer, affiliation public.affiliation,
  skills text[], rank real, total bigint, match_kind text
)
language sql
stable
security invoker
set search_path = ''
as $$
  with pool as (
    -- the profiles the caller may see, and their average vector (the "typical profile")
    select count(*) as n, extensions.avg(p.embedding) as mu
      from public.profiles p
     where p.embedding is not null
       and p.verification_status in ('verified_student', 'verified_alumni', 'trusted_member')
       and p.visibility <> 'private'
       and p.id <> (select auth.uid())
  ),
  kw as (
    -- the keyword search, unchanged (at most 50 rows)
    select * from public.search_members(p_query, p_who, 50, 0, p_filters)
  ),
  scored as (
    select p.id, p.full_name, p.headline, p.job_title, p.company, p.location, p.department,
           p.batch, p.graduation_year, p.affiliation, p.skills,
           pool.n >= 30 as centred,
           (1 - (p.embedding operator(extensions.<=>) p_embedding))::real as raw_sim,
           (1 - ((p.embedding operator(extensions.-) pool.mu)
                 operator(extensions.<=>)
                 (p_embedding operator(extensions.-) pool.mu)))::real as centred_sim
      from public.profiles p
     cross join pool
     where p_embedding is not null
       and p.embedding is not null
       and p.verification_status in ('verified_student', 'verified_alumni', 'trusted_member')
       and p.visibility <> 'private'
       and p.id <> (select auth.uid())
       and (p_who is null or p.affiliation = p_who)
       and (p_filters is null or private.profile_passes(p, p_filters))
  ),
  chosen as (
    select s.id, s.full_name, s.headline, s.job_title, s.company, s.location, s.department,
           s.batch, s.graduation_year, s.affiliation, s.skills,
           case when s.centred then s.centred_sim else s.raw_sim end as sim,
           case when s.centred then p_min_centred else p_min_similarity end as floor_sim
      from scored s
  ),
  sem as (
    select c.* from chosen c
     where c.sim <> 'NaN'::real and c.sim >= c.floor_sim
     order by c.sim desc
     limit 50
  ),
  sem_only as (
    -- meaning-only rows: the 10 closest
    select s.* from sem s
     where not exists (select 1 from kw where kw.id = s.id)
     order by s.sim desc
     limit 10
  ),
  merged as (
    -- keyword rows keep their rank (plus a small bonus for also matching by meaning);
    -- meaning-only rows score at most 0.03, below the weakest keyword match (0.035)
    select kw.id, kw.full_name, kw.headline, kw.job_title, kw.company, kw.location, kw.department,
           kw.batch, kw.graduation_year, kw.affiliation, kw.skills,
           (kw.rank + coalesce(0.05 * least(1, (s.sim - s.floor_sim) / nullif(1 - s.floor_sim, 0)), 0))::real as rank,
           'keyword'::text as match_kind
      from kw left join sem s on s.id = kw.id
    union all
    select s.id, s.full_name, s.headline, s.job_title, s.company, s.location, s.department,
           s.batch, s.graduation_year, s.affiliation, s.skills,
           (0.03 * least(1, (s.sim - s.floor_sim) / nullif(1 - s.floor_sim, 0)))::real,
           'meaning'
      from sem_only s
  )
  select m.id, m.full_name, m.headline, m.job_title, m.company, m.location, m.department,
         m.batch, m.graduation_year, m.affiliation, m.skills, m.rank,
         count(*) over () as total, m.match_kind
    from merged m
   order by m.rank desc, m.full_name, m.id
   limit least(greatest(coalesce(p_limit, 20), 1), 50)
  offset greatest(coalesce(p_offset, 0), 0)
$$;

revoke all on function public.search_members_hybrid(text, extensions.vector, public.affiliation, integer, integer, real, real, jsonb) from public, anon;
grant execute on function public.search_members_hybrid(text, extensions.vector, public.affiliation, integer, integer, real, real, jsonb) to authenticated;

-- The values the filters can offer: only those that members listed to the
-- caller actually have. The visibility test is explicit because an admin's row
-- security would otherwise include hidden members.
create function public.directory_filter_options()
returns table (field text, value text)
language sql
stable
security invoker
set search_path = ''
as $$
  with listed as (
    select p.department, p.batch, p.location, p.industry, p.graduation_year
      from public.profiles p
     where p.verification_status in ('verified_student', 'verified_alumni', 'trusted_member')
       and p.visibility <> 'private'
       and p.id <> (select auth.uid())
  ),
  pairs as (
    select x.field, btrim(x.value) as value
      from listed l
     cross join lateral (values
       ('department', l.department), ('batch', l.batch), ('location', l.location),
       ('industry', l.industry), ('year', l.graduation_year::text)
     ) as x(field, value)
     where btrim(coalesce(x.value, '')) <> ''
  ),
  unique_values as (
    -- one spelling per value, whatever the case
    select pairs.field, min(pairs.value collate "C") as value
      from pairs
     group by pairs.field, lower(pairs.value)
  )
  select u.field, u.value
    from (select unique_values.*,
                 row_number() over (partition by unique_values.field order by lower(unique_values.value)) as n
            from unique_values) u
   where u.n <= 200
   order by u.field, lower(u.value)
$$;

revoke all on function public.directory_filter_options() from public, anon;
grant execute on function public.directory_filter_options() to authenticated;
