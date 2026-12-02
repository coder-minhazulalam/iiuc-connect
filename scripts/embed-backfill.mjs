// Calls the `embed` Edge Function as a signed-in test account (D-045).
//
//   node scripts/embed-backfill.mjs stale          embed every stale, visible profile (loops)
//   node scripts/embed-backfill.mjs self           embed this account's own profile
//   node scripts/embed-backfill.mjs query "text"   print the length and timing of a query vector
//
// Needs E2E_EMAIL and E2E_PASSWORD in the environment: a throwaway, verified test account
// (see the seed SQL at the top of e2e/search.py). The project URL and publishable key come
// from .env.local. Delete the account when you are done.
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const env = Object.fromEntries(
  readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split(/\r?\n/)
    .filter((l) => /^[A-Z_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]),
);

const email = process.env.E2E_EMAIL;
const password = process.env.E2E_PASSWORD;
if (!email || !password) {
  console.error("Set E2E_EMAIL and E2E_PASSWORD.");
  process.exit(1);
}

const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: false },
});
const signedIn = await supabase.auth.signInWithPassword({ email, password });
if (signedIn.error) {
  console.error("Sign-in failed:", signedIn.error.message);
  process.exit(1);
}

async function call(body) {
  const started = performance.now();
  const { data, error } = await supabase.functions.invoke("embed", { body });
  const ms = Math.round(performance.now() - started);
  if (error) {
    const detail = error.context ? await error.context.text().catch(() => "") : "";
    throw new Error(`${error.message} ${detail}`.trim());
  }
  return { data, ms };
}

const mode = process.argv[2];
if (mode === "stale") {
  for (;;) {
    const { data, ms } = await call({ mode: "stale" });
    console.log(`embedded ${data.embedded}, remaining ${data.remaining} (${ms} ms)`);
    if (data.remaining === 0 || data.embedded === 0) break;
  }
} else if (mode === "self") {
  const { data, ms } = await call({ mode: "self" });
  console.log(JSON.stringify(data), `${ms} ms`);
} else if (mode === "query") {
  const { data, ms } = await call({ mode: "query", text: process.argv[3] ?? "" });
  console.log(`vector of ${data.embedding?.length} numbers (${ms} ms)`);
} else {
  console.error("Usage: node scripts/embed-backfill.mjs stale | self | query \"text\"");
  process.exit(1);
}
