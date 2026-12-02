-- =============================================================================
-- IIUC Connect — Migration 013: centred meaning match (D-047)
--
-- Found on 2 Dec on 70 profiles: gte-small puts every profile at about 0.78 to 0.84 from any
-- short query, so a fixed cosine floor of 0.8 cannot tell "AI" from "law student": a search for
-- "ai" returned ten people, most with no link to it. The cause is a shared component in all
-- vectors, not the query. Fix: take the average vector of the visible profiles away from both the
-- profile vector and the query vector before measuring the angle, so only what makes a profile
-- different from the typical one counts.
--
-- Measured on the 64 labelled demo profiles (scripts/semantic-eval.mjs, docs/evidence/
-- 2026-12-02_semantic_centred_eval.txt): at centred >= 0.15, rows with no link to the query fall
-- by about three quarters for a loss of about 0.16 in recall@10.
--
-- Rules:
--   * Centred similarity is used when the caller can see at least 30 profile vectors (the average
--     of fewer is dominated by the profiles themselves); below that the old raw rule applies
--     (p_min_similarity, default 0.8).
--   * p_min_centred (default 0.15) is the new floor; p_min_similarity only matters below 30.
--   * Ranking, the cap of 10 meaning-only rows and the keyword rows are unchanged.
-- =============================================================================

drop function public.search_members_hybrid(text, extensions.vector, public.affiliation, integer, integer, real);

create function public.search_members_hybrid(
  p_query          text,
  p_embedding      extensions.vector(384),
  p_who            public.affiliation default null,
  p_limit          integer default 20,
  p_offset         integer default 0,
  p_min_similarity real default 0.8,
  p_min_centred    real default 0.15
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
    select * from public.search_members(p_query, p_who, 50, 0)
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

revoke all on function public.search_members_hybrid(text, extensions.vector, public.affiliation, integer, integer, real, real) from public, anon;
grant execute on function public.search_members_hybrid(text, extensions.vector, public.affiliation, integer, integer, real, real) to authenticated;
