// Evaluates keyword-only against hybrid search on the 64 synthetic profiles seeded for D-045
// (ids f9200000-0000-4000-8000-0000000000NN, eight topics of eight in order). Needs E2E_EMAIL and
// E2E_PASSWORD of a verified throwaway account, like embed-backfill.mjs.
//
//   node scripts/semantic-eval.mjs
//
// Metric: normalised P@10 = relevant profiles in the top 10 / min(10, relevant profiles), where
// a profile is relevant when its topic is one the query is labelled with (8 per topic).
// Queries 1 to 10 choose the similarity threshold; queries 11 to 20 are reported.
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const env = Object.fromEntries(
  readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split(/\r?\n/)
    .filter((l) => /^[A-Z_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]),
);
const TOPICS = ["law", "software", "medicine", "business", "civil", "teaching", "design", "telecom"];
const topicOf = (id) => TOPICS[Math.floor((Number(id.slice(-2)) - 1) / 8)];

const QUERIES = [
  ["lawyer", "law"], ["doctor", "medicine"], ["coder", "software"], ["teacher", "teaching"],
  ["accountant", "business"], ["bridge builder", "civil"], ["network technician", "telecom"],
  ["graphic artist", "design"], ["court", "law"], ["hospital", "medicine"],
  // reported
  ["programmer", "software"], ["attorney", "law"], ["surgeon", "medicine"], ["entrepreneur", "business"],
  ["school lecturer", "teaching"], ["construction site manager", "civil"], ["mobile signal", "telecom"],
  ["ui ux", "design"], ["machine learning", "software"], ["financial analyst", "business"],
];
const THRESHOLDS = [0.7, 0.74, 0.78, 0.8, 0.82, 0.84, 0.86, 0.88, 0.9];

const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: false },
});
const signed = await supabase.auth.signInWithPassword({
  email: process.env.E2E_EMAIL,
  password: process.env.E2E_PASSWORD,
});
if (signed.error) throw new Error(signed.error.message);

const timed = async (fn) => {
  const t = performance.now();
  const out = await fn();
  return [out, Math.round(performance.now() - t)];
};
const p10 = (rows, topic) =>
  rows.slice(0, 10).filter((r) => r.id.startsWith("f9200000-") && topicOf(r.id) === topic).length / 8;
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;

const results = [];
for (const [q, topic] of QUERIES) {
  const [emb, embedMs] = await timed(() => supabase.functions.invoke("embed", { body: { mode: "query", text: q } }));
  if (emb.error) throw new Error(`embed failed for "${q}"`);
  const vec = `[${emb.data.embedding.join(",")}]`;
  const [kw, kwMs] = await timed(() => supabase.rpc("search_members", { p_query: q, p_limit: 50 }));
  const row = { q, topic, embedMs, kwMs, keyword: p10(kw.data, topic), hybrid: {}, hybridMs: 0 };
  for (const t of THRESHOLDS) {
    const [h, ms] = await timed(() =>
      supabase.rpc("search_members_hybrid", { p_query: q, p_embedding: vec, p_limit: 50, p_min_similarity: t }),
    );
    if (h.error) throw new Error(h.error.message);
    row.hybrid[t] = p10(h.data.slice(0, 10), topic);
    row.hybridMs = Math.max(row.hybridMs, ms);
  }
  results.push(row);
  console.log(`${q.padEnd(28)} embed ${String(embedMs).padStart(5)} ms  keyword ${row.keyword.toFixed(3)}  ` +
    THRESHOLDS.map((t) => `${t}:${row.hybrid[t].toFixed(2)}`).join(" "));
}

const tune = results.slice(0, 10);
const test = results.slice(10);
console.log("\nTuning set (queries 1-10), mean normalised P@10");
console.log(`  keyword-only ${mean(tune.map((r) => r.keyword)).toFixed(3)}`);
for (const t of THRESHOLDS) console.log(`  hybrid @ ${t}: ${mean(tune.map((r) => r.hybrid[t])).toFixed(3)}`);
const best = THRESHOLDS.reduce((a, t) => (mean(tune.map((r) => r.hybrid[t])) >= mean(tune.map((r) => r.hybrid[a])) ? t : a));
console.log(`Chosen threshold (best on tuning set, ties to the higher): ${best}`);
console.log("\nReported set (queries 11-20)");
console.log(`  keyword-only ${mean(test.map((r) => r.keyword)).toFixed(3)}`);
console.log(`  hybrid @ ${best}: ${mean(test.map((r) => r.hybrid[best])).toFixed(3)}`);
const sorted = (xs) => [...xs].sort((a, b) => a - b);
const p95 = (xs) => sorted(xs)[Math.min(xs.length - 1, Math.ceil(xs.length * 0.95) - 1)];
console.log(`\nLatency over ${results.length} queries (ms): embed median ${sorted(results.map((r) => r.embedMs))[10]}, ` +
  `embed p95 ${p95(results.map((r) => r.embedMs))}, keyword p95 ${p95(results.map((r) => r.kwMs))}, ` +
  `hybrid p95 ${p95(results.map((r) => r.hybridMs))}`);
