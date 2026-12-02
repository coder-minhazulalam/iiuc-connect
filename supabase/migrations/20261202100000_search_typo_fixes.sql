-- =============================================================================
-- IIUC Connect — Migration 010: two fixes to the member search (D-044)
--
-- Found on 2 Dec by trying real typos against the hosted demo data:
--
--   1. A swapped pair of letters in a short word found nobody. "bkahs" (bKash)
--      and "dahka" (Dhaka) returned nothing: plain edit distance counts a swap
--      as two edits and a word of fewer than six letters is allowed one. A swap
--      now counts as one edit, so it is forgiven at every length from four.
--   2. A close-but-wrong word in a name outranked the right word in a skill:
--      "postgre" ranked a member named Poster (weight 1.0 x 0.8) above one whose
--      skills include PostgreSQL (0.5 x 0.9). A typo now scores 0.35 of its
--      field's weight, so a correct start of a word in a title or skill (0.45)
--      beats a typo in a name (0.35). Typos still rank name > skill > bio.
--
-- Same signature, same visibility rules (SECURITY INVOKER, verified, not
-- private, not the caller); only the typo test and one multiplier change.
-- =============================================================================

create or replace function public.search_members(
  p_query  text default '',
  p_who    public.affiliation default null,
  p_limit  integer default 20,
  p_offset integer default 0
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
