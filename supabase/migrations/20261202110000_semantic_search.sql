-- =============================================================================
-- IIUC Connect — Migration 011: semantic member search (D-045)
--
--   * profiles.embedding (384 numbers from Supabase's own gte-small model, run by
--     the `embed` Edge Function; nothing leaves the project) and embedding_stale.
--     Members keep only their existing column grants, so they cannot write either
--     column; the Edge Function (service role) and the trigger below do.
--   * A trigger removes the vector of anyone private or unverified, and marks a
--     profile stale when its searchable text changes.
--   * public.search_members_hybrid(): the keyword search (search_members, unchanged)
--     merged with profiles whose embedding is close to the query's. Keyword rows
--     keep their rank; meaning-only rows score at most 0.03, below the weakest
--     keyword match (0.035). SECURITY INVOKER with the same directory rules.
--
-- ponytail: no vector index. The search scans every visible profile, as the keyword
-- search does (D-029). Add an HNSW index only if measured latency demands it.
-- =============================================================================

create extension if not exists vector with schema extensions;

alter table public.profiles add column embedding extensions.vector(384);
alter table public.profiles add column embedding_stale boolean not null default true;

create or replace function private.profiles_manage_embedding()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- A vector exists only for someone the directory may show.
  if new.visibility = 'private'
     or new.verification_status not in ('verified_student', 'verified_alumni', 'trusted_member') then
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
  return new;
end;
$$;
revoke all on function private.profiles_manage_embedding() from public;

-- "z" sorts after profiles_set_search_text, so search_text is already current when this runs.
create trigger profiles_z_manage_embedding
  before insert or update on public.profiles
  for each row execute function private.profiles_manage_embedding();

create function public.search_members_hybrid(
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
      from sem s
     where not exists (select 1 from kw where kw.id = s.id)
  )
  select m.id, m.full_name, m.headline, m.job_title, m.company, m.location, m.department,
         m.batch, m.graduation_year, m.affiliation, m.skills, m.rank,
         count(*) over () as total, m.match_kind
    from merged m
   order by m.rank desc, m.full_name, m.id
   limit least(greatest(coalesce(p_limit, 20), 1), 50)
  offset greatest(coalesce(p_offset, 0), 0)
$$;

revoke all on function public.search_members_hybrid(text, extensions.vector, public.affiliation, integer, integer, real) from public, anon;
grant execute on function public.search_members_hybrid(text, extensions.vector, public.affiliation, integer, integer, real) to authenticated;
