# Semantic member search Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The directory search also finds members by meaning ("lawyer" finds "Law student"), blended into the existing keyword ranking, using Supabase's built-in `gte-small` model.

**Architecture:** One Edge Function `embed` runs `gte-small` and does every embedding write itself with the service key Supabase injects into functions, so no new secret is needed on Vercel. A trigger marks a profile stale when its searchable text changes. `search_members_hybrid` merges `search_members` (keyword) with a cosine-similarity pass. The directory page embeds the query, calls the hybrid function, and falls back to `search_members` if the embedding call fails.

**Tech Stack:** Supabase Postgres + pgvector 0.8.2 (available, not yet installed), Supabase Edge Functions (Deno, `Supabase.ai.Session`), Next.js 16 server components, `@supabase/supabase-js`, vitest, pgTAP.

**Spec:** `docs/superpowers/specs/2026-12-02-semantic-search-design.md`. Deviations from the spec, to be logged in D-045: (1) no `/api/cron/embed-stale` route and no `SUPABASE_SECRET_KEY` use: the Edge Function writes with its own service key, and stale profiles are healed by a bounded `stale` mode the directory page triggers in the background; (2) the embedding text is built in SQL from `search_text` plus `bio` (no TypeScript builder), so there is one definition; (3) the evaluation uses about 60 synthetic profiles and 20 labelled queries, not 200.

## Global Constraints

- Free tier only; nothing leaves the Supabase project (D-045 choice A).
- Vector size 384 (`gte-small`), cosine similarity, `extensions.vector` type (the project keeps extensions in the `extensions` schema).
- Directory rules unchanged: verified (`verified_student`, `verified_alumni`, `trusted_member`), not `private`, not the caller. Private and unverified profiles have `embedding = null`.
- Members must not be able to write `embedding` or `embedding_stale` (column grants already limit `authenticated` to listed columns; do not add these).
- A failed or slow embedding call never breaks the directory: fall back to `search_members` (timeout 1500 ms).
- Hybrid SQL functions are `SECURITY INVOKER`, `set search_path = ''`, executable by `authenticated` only.
- Before done: `npm run lint`, `npm run typecheck`, `npm test`, pgTAP via `execute_sql`, Supabase security advisors, `e2e/search.py` against `npm run dev`. Next.js is v16 with Cache Components: read `node_modules/next/dist/docs/` before using `after()`.
- Do not commit or push unless the owner asks.

## File Structure

- `supabase/migrations/20261202110000_semantic_search.sql`: extension, columns, stale trigger, `search_members_hybrid`.
- `supabase/tests/010_semantic_search.test.sql`: pgTAP with hand-made vectors.
- `supabase/functions/embed/index.ts`: the Edge Function (also kept in the repo for review; deployed with the Supabase tool).
- `lib/search/embed.ts` and `lib/search/embed.test.ts`: query cleaning, timeout, cache, the call to the function.
- `lib/search/directory.ts` and `lib/search/directory.test.ts`: chooses hybrid or keyword, handles fallback.
- `app/(app)/profile/actions.ts`: ask for the member's own embedding after a save.
- `app/(app)/directory/page.tsx`: use `searchDirectory`, show the fallback note, background healing.
- `scripts/embed-backfill.mjs`: one-off backfill through the function.
- `supabase/eval/semantic_eval.sql` and `docs/evidence/2026-12-02_semantic_search_eval.txt`.
- `app/about/page.tsx`, `app/help/page.tsx`, `app/privacy/page.tsx`: one sentence each.
- `docs/plan/Decision_Log.md` (D-045), `Build_State.md`, `Dev_Journal.md`.

---

### Task 1: Migration and database tests

**Files:**
- Create: `supabase/migrations/20261202110000_semantic_search.sql`
- Test: `supabase/tests/010_semantic_search.test.sql`

**Interfaces:**
- Produces: `public.profiles.embedding extensions.vector(384)` (nullable), `public.profiles.embedding_stale boolean not null default true`, `public.search_members_hybrid(p_query text, p_embedding extensions.vector(384), p_who public.affiliation default null, p_limit integer default 20, p_offset integer default 0, p_min_similarity real default 0.8)` returning the `search_members` columns plus `match_kind text` (`keyword` or `meaning`).

- [ ] **Step 1: Write the failing test** (`010_semantic_search.test.sql`). Fixtures use hand-made vectors: dimension 1 high means "law", dimension 2 high means "software".

```sql
begin;
create extension if not exists pgtap with schema extensions;
create temp table _tap_out (seq serial primary key, line text not null);
grant all on _tap_out to public;
grant all on sequence _tap_out_seq_seq to public;
insert into _tap_out (line) select extensions.plan(14);

-- 01 Vera (caller)  02 Lena Law (law vector)  03 Sam Soft (software vector)
-- 04 Priv Law (private, law vector)  05 Una Law (not verified, law vector)
-- 06 Kim Keyword (keyword "lawyer" in headline, software vector)
insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at)
select ('f9100000-0000-4000-8000-0000000000' || lpad(n::text, 2, '0'))::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'v' || n || '@test.invalid', now()
  from generate_series(1, 6) n;
select private.transition_verification(('f9100000-0000-4000-8000-0000000000' || lpad(n::text, 2, '0'))::uuid,
                                       'verified_student', null, 'test', null)
  from generate_series(1, 6) n where n <> 5;
update public.profiles set full_name = 'Vera Viewer' where id = 'f9100000-0000-4000-8000-000000000001';
update public.profiles set full_name = 'Lena Law', headline = 'Law student' where id = 'f9100000-0000-4000-8000-000000000002';
update public.profiles set full_name = 'Sam Soft', headline = 'Software engineer' where id = 'f9100000-0000-4000-8000-000000000003';
update public.profiles set full_name = 'Priv Law', headline = 'Law student', visibility = 'private' where id = 'f9100000-0000-4000-8000-000000000004';
update public.profiles set full_name = 'Una Law', headline = 'Law student' where id = 'f9100000-0000-4000-8000-000000000005';
update public.profiles set full_name = 'Kim Keyword', headline = 'Became a lawyer' where id = 'f9100000-0000-4000-8000-000000000006';

-- unit vectors on dimension 1 (law) or 2 (software), as 384-number arrays
create function pg_temp.vec(dim int) returns extensions.vector language sql as
$$ select (array_fill(0::real, array[dim - 1]) || array[1::real] || array_fill(0::real, array[384 - dim]))::extensions.vector $$;

update public.profiles set embedding = pg_temp.vec(1) where id in
  ('f9100000-0000-4000-8000-000000000002', 'f9100000-0000-4000-8000-000000000004', 'f9100000-0000-4000-8000-000000000005');
update public.profiles set embedding = pg_temp.vec(2) where id in
  ('f9100000-0000-4000-8000-000000000003', 'f9100000-0000-4000-8000-000000000006');

-- Structure
insert into _tap_out (line) select extensions.is(
  (select count(*)::int from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name in ('embedding', 'embedding_stale')),
  2, 'profiles has embedding and embedding_stale');

-- Triggers: a private or unverified profile never keeps a vector; an edit marks it stale
update public.profiles set embedding_stale = false where id = 'f9100000-0000-4000-8000-000000000002';
update public.profiles set headline = 'Law graduate' where id = 'f9100000-0000-4000-8000-000000000002';
insert into _tap_out (line) select extensions.is(
  (select embedding_stale from public.profiles where id = 'f9100000-0000-4000-8000-000000000002'),
  true, 'editing a searchable field marks the profile stale');

update public.profiles set embedding_stale = false where id = 'f9100000-0000-4000-8000-000000000002';
update public.profiles set embedding = pg_temp.vec(1), embedding_stale = false where id = 'f9100000-0000-4000-8000-000000000002';
insert into _tap_out (line) select extensions.is(
  (select embedding_stale from public.profiles where id = 'f9100000-0000-4000-8000-000000000002'),
  false, 'writing the embedding itself does not mark the profile stale again');

update public.profiles set visibility = 'private' where id = 'f9100000-0000-4000-8000-000000000003';
insert into _tap_out (line) select extensions.is(
  (select embedding is null from public.profiles where id = 'f9100000-0000-4000-8000-000000000003'),
  true, 'making a profile private removes its embedding');
update public.profiles set visibility = 'iiuc_community' where id = 'f9100000-0000-4000-8000-000000000003';
update public.profiles set embedding = pg_temp.vec(2) where id = 'f9100000-0000-4000-8000-000000000003';

insert into _tap_out (line) select extensions.is(
  (select embedding is null from public.profiles where id = 'f9100000-0000-4000-8000-000000000005'),
  true, 'an unverified profile cannot hold an embedding');

insert into _tap_out (line) select extensions.is(
  (select has_function_privilege('anon', 'public.search_members_hybrid(text, extensions.vector, public.affiliation, integer, integer, real)', 'execute')),
  false, 'anon cannot execute the hybrid search');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"f9100000-0000-4000-8000-000000000001","role":"authenticated"}', true);

insert into _tap_out (line) select extensions.throws_ok(
  $$ update public.profiles set embedding = null where id = 'f9100000-0000-4000-8000-000000000001' $$,
  '42501', null, 'a member cannot write the embedding column');

-- Meaning match: query "lawyer" with a law vector finds Lena Law (no shared word) as meaning, Kim by keyword
insert into _tap_out (line) select extensions.is(
  (select match_kind from public.search_members_hybrid('lawyer', pg_temp.vec(1)) where full_name = 'Lena Law'),
  'meaning', 'a profile with no shared word is found by meaning');

insert into _tap_out (line) select extensions.is(
  (select full_name from public.search_members_hybrid('lawyer', pg_temp.vec(1)) limit 1),
  'Kim Keyword', 'the keyword match ranks above the meaning-only match');

insert into _tap_out (line) select extensions.is(
  (select count(*)::int from public.search_members_hybrid('lawyer', pg_temp.vec(1))
    where full_name in ('Priv Law', 'Una Law', 'Vera Viewer', 'Sam Soft')),
  0, 'private, unverified, the caller and a dissimilar profile are not returned');

insert into _tap_out (line) select extensions.is(
  (select count(*)::int from public.search_members_hybrid('lawyer', null)),
  1, 'with no embedding it behaves like the keyword search');

insert into _tap_out (line) select extensions.is(
  (select count(*)::int from public.search_members_hybrid('lawyer', pg_temp.vec(1), null, 1, 0)),
  1, 'the limit applies to the merged list');

insert into _tap_out (line) select extensions.lives_ok(
  $$ select * from public.search_members_hybrid('''); drop table public.profiles; --', pg_temp.vec(1)) $$,
  'hostile query text is inert');

reset role;
set local role anon;
insert into _tap_out (line) select extensions.throws_ok(
  $$ select * from public.search_members_hybrid('lawyer', null) $$, '42501', null, 'anon is refused');
reset role;

insert into _tap_out (line) select * from extensions.finish();
select line from _tap_out order by seq;
rollback;
```

- [ ] **Step 2: Run the test against the hosted database to see it fail.** Paste the file into `execute_sql` (project `zhogqnudiosaqihzvkiq`). Expected: error `type "extensions.vector" does not exist` (the extension is not installed yet).

- [ ] **Step 3: Write the migration** (`20261202110000_semantic_search.sql`).

```sql
-- Migration 011: semantic member search (D-045). Embeddings come from Supabase's own gte-small,
-- run by the `embed` Edge Function; nothing leaves the project.
create extension if not exists vector with schema extensions;

alter table public.profiles add column embedding extensions.vector(384);
alter table public.profiles add column embedding_stale boolean not null default true;
-- Members keep only the column grants they already have; embedding and embedding_stale are
-- written by the Edge Function (service role) and the trigger below, never by a member.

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

-- "z" sorts after "profiles_set_search_text", so search_text is already current when this runs.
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
```

Note on the meaning-only score: `sim` is at least `p_min_similarity`, so `(sim - min) / (1 - min)` is in 0 to 1 and the score is in 0 to 0.03. A similarity exactly at the threshold scores 0, which still sorts (ties break by name).

- [ ] **Step 4: Apply and re-run the test.** Apply the migration with `apply_migration` (name `semantic_search`, same SQL), then run `010_semantic_search.test.sql` again. Expected: 14 of 14 `ok`. If the ordering test fails, print the ranks of the two rows before changing any constant.

- [ ] **Step 5: Run the existing `009` file and the security advisors.** Expected: the same results as before this task (38 of 38 with the demo members hidden, as in D-044); advisors show only the leaked-password warning. Delete nothing; the test transactions roll back.

- [ ] **Step 6: Confirm no leftover test rows**, `select count(*) from auth.users where id::text like 'f91%'` returns 0.

---

### Task 2: The `embed` Edge Function

**Files:**
- Create: `supabase/functions/embed/index.ts` (deployed with `deploy_edge_function`, `verify_jwt: true`)

**Interfaces:**
- Consumes: the `profiles` columns `search_text`, `bio`, `embedding`, `embedding_stale`, `verification_status`, `visibility`.
- Produces: `POST /functions/v1/embed` with a signed-in user's JWT. Bodies and replies:
  - `{ "mode": "query", "text": string }` replies `{ "embedding": number[384] }`
  - `{ "mode": "self" }` replies `{ "embedded": boolean }` (embeds the caller's own profile; `false` if not eligible)
  - `{ "mode": "stale" }` replies `{ "embedded": number, "remaining": number }` (embeds up to 25 stale eligible profiles; takes no input data)

- [ ] **Step 1: Write the function.**

```ts
// Embeds text with gte-small, which runs inside Supabase. Nothing leaves the project.
import { createClient } from "jsr:@supabase/supabase-js@2";

const model = new Supabase.ai.Session("gte-small");
const ELIGIBLE = ["verified_student", "verified_alumni", "trusted_member"];
const BATCH = 25;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

async function embed(text: string): Promise<number[]> {
  const out = await model.run(text.slice(0, 2000), { mean_pool: true, normalize: true });
  return Array.from(out as ArrayLike<number>);
}

type Row = { id: string; search_text: string; bio: string | null };
const textOf = (r: Row) => `${r.search_text} ${(r.bio ?? "").slice(0, 600)}`.trim();

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const url = Deno.env.get("SUPABASE_URL")!;
  const authHeader = req.headers.get("Authorization") ?? "";

  // Who is calling: the user behind the JWT (verify_jwt already checked the signature).
  const asUser = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: who } = await asUser.auth.getUser();
  if (!who.user) return json({ error: "Sign in first." }, 401);

  let body: { mode?: string; text?: string };
  try { body = await req.json(); } catch { return json({ error: "Bad JSON" }, 400); }

  if (body.mode === "query") {
    const text = typeof body.text === "string" ? body.text.trim() : "";
    if (!text || text.length > 200) return json({ error: "Query must be 1 to 200 characters." }, 400);
    return json({ embedding: await embed(text.toLowerCase()) });
  }

  // Both write modes use the service role the platform gives this function.
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const store = async (r: Row) => {
    const vector = await embed(textOf(r));
    // Only store if the profile did not change while we were embedding.
    const { data } = await admin.from("profiles")
      .update({ embedding: JSON.stringify(vector), embedding_stale: false })
      .eq("id", r.id).eq("search_text", r.search_text).select("id");
    return (data?.length ?? 0) > 0;
  };

  if (body.mode === "self") {
    const { data: me } = await admin.from("profiles")
      .select("id, search_text, bio, verification_status, visibility")
      .eq("id", who.user.id).maybeSingle();
    if (!me || me.visibility === "private" || !ELIGIBLE.includes(me.verification_status)) {
      return json({ embedded: false });
    }
    return json({ embedded: await store(me) });
  }

  if (body.mode === "stale") {
    const { data: rows } = await admin.from("profiles")
      .select("id, search_text, bio")
      .eq("embedding_stale", true).neq("visibility", "private")
      .in("verification_status", ELIGIBLE).limit(BATCH);
    let done = 0;
    for (const r of rows ?? []) if (await store(r)) done++;
    const { count } = await admin.from("profiles").select("id", { count: "exact", head: true })
      .eq("embedding_stale", true).neq("visibility", "private").in("verification_status", ELIGIBLE);
    return json({ embedded: done, remaining: count ?? 0 });
  }

  return json({ error: "Unknown mode." }, 400);
});
```

Stale profiles that are private or unverified keep `embedding_stale = true` forever but are never selected, so the loop ends. A profile that stays stale because `store` found it changed mid-flight is picked up on the next call.

- [ ] **Step 2: Deploy** with `deploy_edge_function` (name `embed`, entrypoint `index.ts`, `verify_jwt: true`). Expected: the function appears in `list_edge_functions`.

- [ ] **Step 3: Smoke test with a throwaway account.** Create a test user as in the header of `e2e/search.py` (seed SQL), sign in with `@supabase/supabase-js` from a one-off Node script, call `mode: "query"` and check the reply has 384 numbers, then call without a token and expect 401. Record the cold-start time and a warm time. Delete the throwaway user afterwards. If `Supabase.ai.Session` is unavailable or the call fails, stop and report; do not switch to an outside API without asking.

---

### Task 3: Query embedding client

**Files:**
- Create: `lib/search/embed.ts`
- Test: `lib/search/embed.test.ts`

**Interfaces:**
- Produces: `cleanQuery(raw: string): string` (trim, collapse spaces, lowercase, max 200 chars); `embedQuery(supabase: Pick<SupabaseClient, "functions">, query: string, opts?: { timeoutMs?: number; cache?: Map<string, number[]> }): Promise<number[] | null>` returns `null` on timeout, error, blank query or a reply that is not 384 numbers.

- [ ] **Step 1: Write the failing tests** (`embed.test.ts`): `cleanQuery("  ML   Engineer ")` is `"ml engineer"`; a 300-character query is cut to 200; `embedQuery` returns the vector from a stub `functions.invoke` that resolves `{ data: { embedding: [...384] }, error: null }`; returns `null` when invoke resolves with an error, when it rejects, when it never resolves (use `timeoutMs: 20`), when the vector has 383 numbers, and for a blank query without calling invoke; a second call with the same query hits the supplied `cache` and calls invoke once.

- [ ] **Step 2: Run** `npx vitest run lib/search/embed.test.ts`. Expected: FAIL (module missing).

- [ ] **Step 3: Implement.**

```ts
import type { SupabaseClient } from "@supabase/supabase-js";

const DIMENSIONS = 384;
const queryCache = new Map<string, { vector: number[]; at: number }>();
const CACHE_MS = 10 * 60_000;
const CACHE_MAX = 200;

export function cleanQuery(raw: string): string {
  return raw.trim().replace(/\s+/g, " ").toLowerCase().slice(0, 200);
}

type Functions = Pick<SupabaseClient, "functions">;

/** Embeds a search query with the `embed` Edge Function. Returns null on any failure. */
export async function embedQuery(
  supabase: Functions,
  query: string,
  opts: { timeoutMs?: number } = {},
): Promise<number[] | null> {
  const text = cleanQuery(query);
  if (!text) return null;
  const hit = queryCache.get(text);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.vector;

  const call = supabase.functions
    .invoke("embed", { body: { mode: "query", text } })
    .then((r) => {
      const v = (r.data as { embedding?: unknown } | null)?.embedding;
      return !r.error && Array.isArray(v) && v.length === DIMENSIONS && v.every((n) => typeof n === "number")
        ? (v as number[])
        : null;
    })
    .catch(() => null);
  const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), opts.timeoutMs ?? 1500));
  const vector = await Promise.race([call, timeout]);
  if (!vector) return null;
  if (queryCache.size >= CACHE_MAX) queryCache.clear();
  queryCache.set(text, { vector, at: Date.now() });
  return vector;
}
```

Adjust the cache test to the module-level cache (use a unique query string per test).

- [ ] **Step 4: Run the tests.** Expected: PASS. Also `npm run lint` and `npm run typecheck`.

---

### Task 4: Choose hybrid or keyword search

**Files:**
- Create: `lib/search/directory.ts`
- Test: `lib/search/directory.test.ts`

**Interfaces:**
- Consumes: `embedQuery` from Task 3, the RPCs `search_members` and `search_members_hybrid` from Task 1.
- Produces: `searchDirectory(supabase, args: { q: string; who: Affiliation | null; limit: number; offset: number }): Promise<{ rows: Row[]; error: boolean; degraded: boolean }>` where `Row` is the `search_members` row type (extra `match_kind` is ignored by callers that do not need it) and `degraded` is true only when the query was non-blank and the embedding step failed.

- [ ] **Step 1: Failing tests** with a stub client whose `rpc` and `functions.invoke` are spies: blank query calls only `search_members`; a query with a working embedding calls `search_members_hybrid` with `p_embedding` as the vector's string form and returns its rows with `degraded: false`; a failed embedding calls `search_members` and returns `degraded: true`; an `rpc` error returns `{ rows: [], error: true, degraded: false }`.

- [ ] **Step 2: Run, expect FAIL.**

- [ ] **Step 3: Implement.** The vector goes to PostgREST as the string `"[0.1,0.2,...]"`. Hybrid path: `rpc("search_members_hybrid", { p_query, p_embedding, p_who, p_limit, p_offset })`; if that rpc errors, retry once with `search_members` and mark `degraded: true`.

- [ ] **Step 4: Run the tests. Expected: PASS.**

---

### Task 5: Wire the app

**Files:**
- Modify: `app/(app)/profile/actions.ts` (after a successful update, before the redirect)
- Modify: `app/(app)/directory/page.tsx:84-95` (search call and note)

- [ ] **Step 1: Profile save.** After the update succeeds, call the function for the member's own profile and ignore failure:

```ts
  // Refresh this member's search embedding. A failure only leaves it stale; the directory
  // page heals stale profiles in the background.
  await supabase.functions.invoke("embed", { body: { mode: "self" } }).catch(() => undefined);
```

- [ ] **Step 2: Directory page.** Replace the `supabase.rpc("search_members", ...)` call with `searchDirectory(...)`; keep the existing error handling (`error` becomes the page's error branch). When `degraded` is true and `q` is not blank, render a small `Alert tone="info"` reading "Showing word matches only for now." above the results. After the response, heal stale profiles with `after()` from `next/server`: first read `node_modules/next/dist/docs/` for `after` under Cache Components, then call `supabase.functions.invoke("embed", { body: { mode: "stale" } })` at most once every 10 minutes per server instance (module-level timestamp).

- [ ] **Step 3: Check.** `npm run lint`, `npm run typecheck`, `npm test`. Then `npm run dev` and in the browser pane: sign in with a seeded test account (see `e2e/search.py` header), search `lawyer` and `machine learning` on `/directory`, confirm results render, the console has no errors, and with the function blocked (temporarily rename the invoked function in a local edit, then revert) the page still lists keyword results with the note.

---

### Task 6: Backfill and evaluation

**Files:**
- Create: `scripts/embed-backfill.mjs`, `supabase/eval/semantic_eval.sql`, `docs/evidence/2026-12-02_semantic_search_eval.txt`

- [ ] **Step 1: Backfill script.** Signs in a throwaway test account with `@supabase/supabase-js` (URL and publishable key from `.env.local`, test email and password from `E2E_EMAIL` / `E2E_PASSWORD` environment variables), then calls `embed` with `{ mode: "stale" }` in a loop until `remaining` is 0, printing each batch. Run it for the existing demo members. Expected: `remaining: 0`; `select count(*) from public.profiles where embedding is not null` equals the number of verified, non-private profiles.

- [ ] **Step 2: Evaluation data.** In `semantic_eval.sql`, insert about 60 synthetic verified profiles (ids `f9200000-...`) across law, software, medicine, business, engineering, teaching, design, with varied wording, and about 20 labelled queries, at least a third using no word that appears in the right profiles ("lawyer", "doctor", "coder", "teacher in Chattogram", and so on). Embed them with the backfill script. For each query compute P@10 for `search_members` and for `search_members_hybrid` at several `p_min_similarity` values (0.75 to 0.9); choose the threshold on the first ten queries and report on the other ten. Record the result, the model, the sample size and its limits in the evidence file, plus the embed call's cold and warm latency. Then delete the synthetic profiles and their auth users.

- [ ] **Step 3: Set the default.** Update the default `p_min_similarity` in `search_members_hybrid` through a new migration only if the chosen threshold is not 0.8 (a `create or replace` with the new default); rerun `010` and the evaluation numbers must be the ones reported.

---

### Task 7: Copy, records and final checks

**Files:**
- Modify: `app/about/page.tsx`, `app/help/page.tsx`, `app/privacy/page.tsx`, `docs/plan/Decision_Log.md`, `docs/plan/Build_State.md`, `docs/plan/Dev_Journal.md`, `types/database.types.ts`, `e2e/search.py`

- [ ] **Step 1: Copy.** One sentence each: about and help say the directory search also understands meaning, not only words, and runs on the project's own server; privacy says a numeric summary of a member's profile text is stored with the profile for search, never sent to another company, and deleted with the profile. Read each page first and match its voice.
- [ ] **Step 2: Types.** Regenerate with `generate_typescript_types` and write `types/database.types.ts`; run `npm run typecheck`.
- [ ] **Step 3: e2e.** Extend `e2e/search.py` with a meaning-only query and a case with the function unreachable; run it against `npm run dev`.
- [ ] **Step 4: Records.** Log D-045 (decision, rationale, alternatives, the three deviations from the spec, the AI-use-policy caveat, trade-offs including English only, the 100-row merge cap and the small evaluation), update `Build_State.md` and `Dev_Journal.md`, save evidence in `docs/evidence/`.
- [ ] **Step 5: Final checks.** `npm run lint`, `npm run typecheck`, `npm test`, pgTAP `009` and `010`, security advisors, the e2e script. Report exactly what ran and what did not. Do not commit or push without the owner's say.
