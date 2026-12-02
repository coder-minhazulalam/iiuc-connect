# Semantic member search: design

Date: 2026-12-02 · Status: draft for the owner's review · Source of truth for scope: `docs/plan/IIUC_Connect_Master_File_v2.md` §4 and §6.4 · Thesis claim 3 (search) · Builds on D-029.

## Goal

Make the directory search understand meaning as well as words, so "ML engineer" also finds a member titled "Machine Learning Researcher" and "doctor in Dhaka" finds a "physician". It stays one search box. Keyword matches rank exactly as they do today; members who match by meaning but share no words are added after the strong keyword matches. Nothing leaves the project: embeddings come from Supabase's own `gte-small` model.

## Decisions taken (to be logged as D-045)

- **Scope change.** The Master File lists "AI matching" under future work (Chapter 8). This brings a narrow part of it forward after the 29 Nov feature freeze. The supervisor's AI-use policy is still unanswered (Build_State, "Waiting on the team"); it must be settled before the report describes this feature.
- **Embeddings from Supabase `gte-small`, not an outside API.** Runs in an Edge Function on this project, free. Reason: member data never goes to a third party, so `/privacy` needs no new disclosure and the owner's free-tier-only rule holds. Cost: English only, 384 dimensions, weaker than large hosted models.
- **One hybrid box, not a toggle.** Keyword-only ordering is preserved, so the change cannot make existing results worse. The old function stays as the baseline for the thesis comparison.

## Out of scope

Mentor matching with a written reason, any outside AI API, LLM re-ranking, Bangla or other non-English search, an approximate-nearest-neighbour index, semantic search over jobs.

## Data model (one migration)

- `create extension if not exists vector with schema extensions` (pgvector). To verify on the hosted project before writing the migration: that it is available on the free plan, and the schema it installs into.
- `profiles.embedding extensions.vector(384)`, nullable.
- `profiles.embedding_stale boolean not null default true`.
- Trigger (extends the existing `private.profiles_set_search_text`): when any searchable field changes, set `embedding_stale = true`. When `visibility = 'private'` or the member is not verified, set `embedding = null`, so a vector exists only for someone the directory may show.
- Column grants: members cannot write `embedding` or `embedding_stale` directly. Only the server's service-role client writes the vector.
- No vector index. At the network sizes already measured (up to 5,000 members) a scan is fine and matches the existing note in D-029. Revisit with HNSW only if measured latency demands it.

Searchable text for a profile is the same fields the keyword vector uses (name, headline, job title, skills, company, department, location, industry, batch, bio), built by one pure function, `buildEmbeddingText(profile)`, in `lib/search/`.

## Producing embeddings

- Edge Function `embed` (Deno): takes `{ text }`, runs `new Supabase.ai.Session("gte-small")` with mean pooling and normalisation, returns `{ embedding: number[384] }`. `verify_jwt` on, so only signed-in users or the service role can call it. Input is capped (about 2,000 characters). It is deployed through the Supabase tool, because Docker does not run on the owner's machine.
- Profile save (`app/(app)/profile/actions.ts`): after a successful update, call `embed` with `buildEmbeddingText`, store the vector with the service-role client, clear `embedding_stale`. If the call fails the profile still saves; the flag stays true.
- Daily cron `/api/cron/embed-stale` (added to `vercel.json`, same `CRON_SECRET` check as the existing cron routes): embeds up to a fixed batch of stale, visible, verified profiles. This heals failed calls and handles new verifications.
- One-off backfill script in `scripts/` that embeds all existing visible profiles.

## Search

- New function `search_members_hybrid(p_query, p_embedding vector(384), p_who, p_limit, p_offset)`, SECURITY INVOKER, same result columns as `search_members` plus `match_kind` (`keyword` or `meaning`). Same directory rules: verified, not private, not the caller, optional affiliation. It reuses the keyword scoring of `search_members` unchanged.
- A profile qualifies when it passes the existing every-word rule **or** its cosine similarity to the query is at or above a threshold. The threshold starts as a parameter default chosen from the evaluation below (not guessed in the spec), and is tuned on the evaluation set, never on the test queries it is reported on.
- Rank: keyword rank first. A semantic-only match scores `weight * similarity` with the weight set so it sits below any profile that matched every word on name, title or skills.
- A blank query returns the same listing as today; no embedding call is made.
- The directory page (`app/(app)/directory/page.tsx`) embeds the query by calling `embed` with a short timeout (about 1.5 s), then calls the hybrid function. The dashboard and the member page keep calling `search_members` unchanged.
- Failure handling: if `embed` times out or errors, the page calls `search_members` instead and logs the failure. The user sees ordinary results, never an error. A small "Showing word matches only" note is shown only in that case, so a degraded result is not mistaken for a normal one.
- Repeated identical queries are cached for a short time (server memory per instance), so paging and refreshing do not re-embed.

## Privacy

- No profile text or query leaves the Supabase project. The Edge Function runs on the project's own runtime.
- Embeddings are derived from fields members already allow the directory to show; private and unverified profiles have none. If a member turns profile visibility to private, the vector is nulled by the trigger in the same transaction.
- The query embedding is not stored. Queries are not logged beyond what the app already logs.
- `/about` and `/help` get one line each saying the search understands meaning and runs on the project's own server. `/privacy` states that embeddings are stored with the profile and deleted with it.

## Testing and evidence

- pgTAP (new file after `009`): private and unverified members never match semantically; a null embedding never matches by meaning; the caller never sees themselves; blank, hostile and very long queries behave like `search_members`; the visibility change nulls the vector; members cannot write `embedding` directly.
- Unit tests (vitest): `buildEmbeddingText` (empty fields, long bio, skills), query cleaning, the timeout and fallback path, cache behaviour.
- Evaluation, extending `supabase/eval/search_eval.sql`: about 200 synthetic profiles with real embeddings, about 20 hand-labelled queries, of which at least a third have no word overlap with the right answer. Report P@10 for keyword-only against hybrid, and server p95 latency including the embed call. Tune the threshold on one half of the queries and report on the other half. The sample is small and synthetic; the report must say so and make no claim about real members. Saved in `docs/evidence/`.
- Browser: `e2e/search.py` extended with a meaning-only query and a forced-failure query (embed unreachable) that must still return results.
- Checks before done: `npm run lint`, `npm run typecheck`, `npm test`, the pgTAP files via `execute_sql`, Supabase security advisors after the migration, the relevant `e2e/*.py` against `npm run dev`.
- Not verifiable without the owner: behaviour on a real phone, and the supervisor's view of the AI-use policy.

## Risks

- Cold start of the Edge Function adds latency to the first search after idle. The 1.5 s timeout and the keyword fallback bound the cost; measured numbers go in the evidence file.
- `gte-small` is English only. Searches in Bangla or mixed scripts fall back to keyword behaviour in practice.
- Free-tier limits on Edge Function invocations. The daily batch cap and the query cache keep use small; the evaluation records the invocation count.
- A pre-defense three days away: this is a "Could"-level addition after the freeze. If it is not finished and measured by then, the report describes it as designed, which is the Master File's own rule for unfinished work.

## Files expected to change

Migration `supabase/migrations/2026120*_semantic_search.sql`; Edge Function `supabase/functions/embed/index.ts`; `lib/search/` (text builder, embed client, cache); `app/(app)/profile/actions.ts`; `app/(app)/directory/page.tsx`; `app/api/cron/embed-stale/route.ts`; `vercel.json`; `scripts/backfill-embeddings`; new pgTAP file; `supabase/eval/`; `e2e/search.py`; `types/database.types.ts` (regenerated); `.env.example` (no new secret expected); `app/about`, `app/help`, `app/privacy` copy; `docs/plan/Decision_Log.md` (D-045), `Build_State.md`, `Dev_Journal.md`.
