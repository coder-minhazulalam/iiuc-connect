// Deletes ID documents and CVs that must not be kept (D-063). pg_cron calls it once a day when
// something is due (private.run_purge_job); nobody else knows the secret it needs.
//
// The database decides which files are due; Supabase allows deleting the files themselves only
// through the Storage API, which is why this exists. A failure leaves them due the next day.
import { createClient } from "npm:@supabase/supabase-js@2";

import { purgeCvs, purgeEvidence, readLimit, type PurgeDeps } from "./purge.ts";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const secret = req.headers.get("x-job-secret");
  if (!secret) return json({ error: "Not allowed." }, 401);

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const allowed = await db.rpc("check_purge_secret", { p_secret: secret });
  if (allowed.error) {
    console.error("refused:", allowed.error.code);
    return json({ error: "Not allowed." }, allowed.error.code === "42501" ? 401 : 500);
  }

  const call = async (name: string, args: Record<string, unknown>) => {
    const { data, error } = await db.rpc(name, args);
    if (error) throw new Error(`${name}: ${error.code}`);
    return data;
  };
  const deps: PurgeDeps = {
    evidenceDue: (limit) => call("evidence_purge_candidates", { p_retention_days: 30, p_limit: limit }),
    cvsDue: (limit) => call("cv_purge_candidates", { p_limit: limit }),
    async remove(bucket, paths) {
      const { data, error } = await db.storage.from(bucket).remove(paths);
      if (error) throw new Error(`remove from ${bucket}: ${error.message}`);
      return data.length;
    },
    markPurged: (ids) => call("mark_evidence_purged", { p_document_ids: ids }),
  };

  const limit = readLimit(await req.json().catch(() => null));
  // One kind failing must not keep the other from being deleted.
  const [evidence, cvs] = await Promise.allSettled([purgeEvidence(deps, limit), purgeCvs(deps, limit)]);
  for (const r of [evidence, cvs]) if (r.status === "rejected") console.error("purge failed:", r.reason?.message);
  const show = (r: PromiseSettledResult<unknown>) => (r.status === "fulfilled" ? r.value : "failed");
  const result = { evidence: show(evidence), cvs: show(cvs) };
  console.log("purge:", JSON.stringify(result));
  if (evidence.status === "rejected" || cvs.status === "rejected") return json(result, 500);

  // Admins are warned when this has not been said for two days.
  const finished = await db.rpc("purge_finished", { p_secret: secret });
  if (finished.error) {
    console.error("could not report back:", finished.error.code);
    return json(result, 500);
  }
  return json(result);
});
