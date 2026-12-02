// Embeds text with gte-small, which runs inside Supabase. Nothing leaves the project (D-045).
//
//   { "mode": "query", "text": "..." }  -> { embedding: number[384] }
//   { "mode": "self" }                   -> { embedded: boolean }   the caller's own profile
//   { "mode": "stale" }                  -> { embedded, remaining } up to 5 stale profiles
//
// The two write modes use the service role the platform gives this function, so no secret has
// to be set anywhere else. Callers must be signed in (verify_jwt) and send no profile data.
import { createClient } from "jsr:@supabase/supabase-js@2";

declare const Supabase: { ai: { Session: new (model: string) => { run: (text: string, opts: object) => Promise<unknown> } } };

const model = new Supabase.ai.Session("gte-small");
const ELIGIBLE = ["verified_student", "verified_alumni", "trusted_member"];
const BATCH = 5; // 25 hit the free tier's compute limit (WORKER_RESOURCE_LIMIT)

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

async function embed(text: string): Promise<number[]> {
  const out = await model.run(text.slice(0, 2000), { mean_pool: true, normalize: true });
  return Array.from(out as ArrayLike<number>);
}

type Row = {
  id: string;
  search_text: string;
  bio: string | null;
  headline: string | null;
  job_title: string | null;
  company: string | null;
  industry: string | null;
  skills: string[] | null;
};
const COLUMNS = "id, search_text, bio, headline, job_title, company, industry, skills";

// What a profile means, without the parts that carry no meaning: a name, a batch number, a city
// or a department code made every profile look alike to the model (D-047).
const textOf = (r: Row) =>
  [
    r.headline,
    [r.job_title, r.company].filter(Boolean).join(" at "),
    r.industry,
    (r.skills ?? []).join(", "),
    (r.bio ?? "").slice(0, 600),
  ]
    .map((part) => (part ?? "").trim())
    .filter(Boolean)
    .join(". ");

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const url = Deno.env.get("SUPABASE_URL")!;

  // Who is calling: the user behind the JWT (verify_jwt already checked the signature).
  const asUser = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  });
  const { data: who } = await asUser.auth.getUser();
  if (!who.user) return json({ error: "Sign in first." }, 401);

  let body: { mode?: string; text?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Bad JSON" }, 400);
  }

  if (body.mode === "query") {
    const text = typeof body.text === "string" ? body.text.trim() : "";
    if (!text || text.length > 200) return json({ error: "Query must be 1 to 200 characters." }, 400);
    return json({ embedding: await embed(text.toLowerCase()) });
  }

  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const store = async (r: Row) => {
    const vector = await embed(textOf(r));
    // Only store if the profile did not change while we were embedding.
    const { data } = await admin
      .from("profiles")
      .update({ embedding: JSON.stringify(vector), embedding_stale: false })
      .eq("id", r.id)
      .eq("search_text", r.search_text)
      .select("id");
    return (data?.length ?? 0) > 0;
  };

  if (body.mode === "self") {
    const { data: me } = await admin
      .from("profiles")
      .select(`${COLUMNS}, verification_status, visibility`)
      .eq("id", who.user.id)
      .maybeSingle();
    if (!me || me.visibility === "private" || !ELIGIBLE.includes(me.verification_status)) {
      return json({ embedded: false });
    }
    return json({ embedded: await store(me) });
  }

  if (body.mode === "stale") {
    const { data: rows } = await admin
      .from("profiles")
      .select(COLUMNS)
      .eq("embedding_stale", true)
      .neq("visibility", "private")
      .in("verification_status", ELIGIBLE)
      .limit(BATCH);
    let done = 0;
    for (const r of rows ?? []) if (await store(r)) done++;
    const { count } = await admin
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("embedding_stale", true)
      .neq("visibility", "private")
      .in("verification_status", ELIGIBLE);
    return json({ embedded: done, remaining: count ?? 0 });
  }

  return json({ error: "Unknown mode." }, 400);
});
