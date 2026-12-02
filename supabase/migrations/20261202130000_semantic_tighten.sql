-- =============================================================================
-- IIUC Connect — Migration 012: tighten semantic search (D-046)
--
-- Found on 2 Dec on the demo data: "teacher" returned eight people, mostly students and
-- a blank "Hello World" profile. A model embeds a bare name and department as "a student",
-- which is close to nearly any query. Two changes, neither of which can lower the
-- evaluation's P@10 (the blank profiles were never relevant; meaning-only rows rank below
-- keyword rows, so capping them cannot change the top ten):
--
--   1. A profile with no headline, job title, company, bio or skills gets no embedding and
--      is not marked stale. It gets one when it gains content (the text change marks it).
--   2. At most 10 meaning-only rows are returned, the closest ones.
--
-- The 0.8 similarity threshold stays: 0.82 cost a third of P@10 on the evaluation.
-- =============================================================================

create or replace function private.profiles_manage_embedding()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  has_content boolean :=
    btrim(concat_ws('', new.headline, new.job_title, new.company, new.bio,
                    array_to_string(new.skills, ''))) <> '';
begin
  -- A vector exists only for someone the directory may show and who wrote something.
  if new.visibility = 'private'
     or new.verification_status not in ('verified_student', 'verified_alumni', 'trusted_member')
     or not has_content then
    new.embedding := null;
  end if;
  -- Searchable text changed, or the profile became eligible: it needs a new vector.
  if tg_op = 'INSERT'
     or new.search_text is distinct from old.search_text
     or new.bio is distinct from old.bio
     or new.visibility is distinct from old.visibility
     or new.verification_status is distinct from old.verification_status then
    new.embedding_stale := true;
  end if;
  -- Nothing to embed yet.
  if not has_content then
    new.embedding_stale := false;
  end if;
  return new;
end;
$$;

-- Clear the vectors of profiles that are already in the database without content.
update public.profiles
   set embedding_stale = false
 where btrim(concat_ws('', headline, job_title, company, bio, array_to_string(skills, ''))) = '';

create or replace function public.search_members_hybrid(
  p_query          text,
  p_embedding      extensions.vector(384),
  p_who            public.affiliation default null,
  p_limit          integer default 20,
  p_offset         integer default 0,
  p_min_similarity real default 0.8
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
  with kw as (
    -- the keyword search, unchanged (at most 50 rows)
    select * from public.search_members(p_query, p_who, 50, 0)
  ),
  sem as (
    select p.id, p.full_name, p.headline, p.job_title, p.company, p.location, p.department,
           p.batch, p.graduation_year, p.affiliation, p.skills,
           (1 - (p.embedding operator(extensions.<=>) p_embedding))::real as sim
      from public.profiles p
     where p_embedding is not null
       and p.embedding is not null
       and p.verification_status in ('verified_student', 'verified_alumni', 'trusted_member')
       and p.visibility <> 'private'
       and p.id <> (select auth.uid())
       and (p_who is null or p.affiliation = p_who)
       and (1 - (p.embedding operator(extensions.<=>) p_embedding)) >= p_min_similarity
     order by p.embedding operator(extensions.<=>) p_embedding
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
           (kw.rank + coalesce(0.05 * (s.sim - p_min_similarity) / nullif(1 - p_min_similarity, 0), 0))::real as rank,
           'keyword'::text as match_kind
      from kw left join sem s on s.id = kw.id
    union all
    select s.id, s.full_name, s.headline, s.job_title, s.company, s.location, s.department,
           s.batch, s.graduation_year, s.affiliation, s.skills,
           (0.03 * (s.sim - p_min_similarity) / nullif(1 - p_min_similarity, 0))::real,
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
