// Evaluates the meaning-match rule of the hybrid directory search on the 64 labelled demo members
// from supabase/demo/demo_data_more.sql (ids d4000000-0000-4000-8000-0000000000NN, eight fields of
// eight in order). Needs E2E_EMAIL and E2E_PASSWORD of a verified throwaway account, like
// embed-backfill.mjs.
//
//   node scripts/semantic-eval.mjs
//
// It calls the real search_members_hybrid for every query at several values of p_min_centred (the
// floor on the centred similarity, D-047) and reports, over the first 10 rows returned:
//   recall = labelled-relevant rows in the top 10 / min(10, relevant people that exist)
//   noise  = labelled meaning-only rows from another field, anywhere in the list
// "Labelled" means a demo_data_more member; the six older demo members are ignored in both
// metrics because their relevance is not labelled. Field labels are coarse: a founder of a
// coaching centre counts as "noise" for "entrepreneur", so noise is an upper bound.
// Queries 1 to 10 choose the floor; queries 11 to 20 are reported. The noise queries have no
// right answer: the fewer meaning-only rows they return, the better.
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const env = Object.fromEntries(
  readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split(/\r?\n/)
    .filter((l) => /^[A-Z_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]),
);
const TOPICS = ["law", "software", "medicine", "business", "civil", "teaching", "design", "telecom"];
const labelled = (id) => id.startsWith("d4000000-");
const topicOf = (id) => TOPICS[Math.floor((Number(id.slice(-2)) - 1) / 8)];

const QUERIES = [
  ["lawyer", "law"], ["doctor", "medicine"], ["coder", "software"], ["teacher", "teaching"],
  ["accountant", "business"], ["bridge builder", "civil"], ["network technician", "telecom"],
  ["graphic artist", "design"], ["court", "law"], ["hospital", "medicine"],
  // reported
  ["programmer", "software"], ["attorney", "law"], ["pharmacist", "medicine"], ["entrepreneur", "business"],
  ["school lecturer", "teaching"], ["construction site manager", "civil"], ["mobile signal", "telecom"],
  ["ui ux", "design"], ["machine learning", "software"], ["financial analyst", "business"],
];
const NOISE = ["ai", "zq", "xylophone", "pizza recipe", "weather forecast", "football", "a", "cat"];
const FLOORS = [0.08, 0.1, 0.12, 0.15, 0.18, 0.2];

const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: false },
});
const signed = await supabase.auth.signInWithPassword({
  email: process.env.E2E_EMAIL,
  password: process.env.E2E_PASSWORD,
});
if (signed.error) throw new Error(signed.error.message);

const vectors = new Map();
for (const q of [...QUERIES.map((x) => x[0]), ...NOISE]) {
  const emb = await supabase.functions.invoke("embed", { body: { mode: "query", text: q } });
  if (emb.error) throw new Error(`embed failed for "${q}"`);
  vectors.set(q, `[${emb.data.embedding.join(",")}]`);
}
const search = async (q, floor) => {
  const r = await supabase.rpc("search_members_hybrid", {
    p_query: q, p_embedding: vectors.get(q), p_limit: 50, p_min_centred: floor,
  });
  if (r.error) throw new Error(r.error.message);
  return r.data;
};
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;

const table = new Map();
for (const f of FLOORS) {
  const res = new Map();
  for (const [q] of [...QUERIES, ...NOISE.map((n) => [n])]) res.set(q, await search(q, f));
  table.set(f, res);
}
const score = (f, [q, topic]) => {
  const rows = table.get(f).get(q);
  const recall = rows.slice(0, 10).filter((r) => labelled(r.id) && topicOf(r.id) === topic).length / 8;
  const noise = rows.filter((r) => r.match_kind === "meaning" && labelled(r.id) && topicOf(r.id) !== topic).length;
  return { recall, noise };
};
console.log("floor   tuning recall  noise   reported recall  noise   noise-queries meaning rows (mean)");
for (const f of FLOORS) {
  const t = QUERIES.slice(0, 10).map((x) => score(f, x));
  const r = QUERIES.slice(10).map((x) => score(f, x));
  const n = NOISE.map((q) => table.get(f).get(q).filter((x) => x.match_kind === "meaning").length);
  console.log(
    `${f.toFixed(2)}  ${mean(t.map((x) => x.recall)).toFixed(3).padStart(12)} ${mean(t.map((x) => x.noise)).toFixed(2).padStart(7)} ` +
      `${mean(r.map((x) => x.recall)).toFixed(3).padStart(15)} ${mean(r.map((x) => x.noise)).toFixed(2).padStart(7)} ${mean(n).toFixed(2).padStart(12)}`,
  );
}
console.log("\nDefault floor 0.15, per query (recall / noise rows):");
for (const x of QUERIES) {
  const s = score(0.15, x);
  console.log(`  ${x[0].padEnd(26)} ${s.recall.toFixed(2)} / ${s.noise}`);
}
console.log("\nNoise queries at 0.15, meaning-only rows returned:");
for (const q of NOISE) console.log(`  ${q.padEnd(16)} ${table.get(0.15).get(q).filter((x) => x.match_kind === "meaning").length}`);
