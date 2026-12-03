// Two members ask for the last seat at the same moment, 20 times (D-061). pgTAP has one connection
// and cannot show this. Needs an approved event with exactly one seat, open to both members:
//
//   EVENT_ID=... FORMS_PASSWORD=... node scripts/events-last-seat.mjs
//
// Uses tmp-forms-1 and tmp-forms-2 (D-059); neither may be the organiser.
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const env = Object.fromEntries(
  readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split(/\r?\n/)
    .filter((l) => /^[A-Z_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]),
);
const event = { p_event: process.env.EVENT_ID };
const people = await Promise.all(
  [1, 2].map(async (n) => {
    const client = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
      auth: { persistSession: false },
    });
    const { error } = await client.auth.signInWithPassword({
      email: `tmp-forms-${n}@example.com`,
      password: process.env.FORMS_PASSWORD,
    });
    if (error) throw new Error(error.message);
    return client;
  }),
);
const ok = ({ data, error }) => {
  if (error) throw new Error(error.message);
  return data;
};

let wrong = 0;
const firsts = [0, 0];
for (let round = 1; round <= 20; round++) {
  const got = (await Promise.all(people.map((c) => c.rpc("join_event", event)))).map(ok);
  const going = got.filter((state) => state === "going").length;
  const row = ok(await people[0].from("events").select("going_count").eq("id", event.p_event).single());
  if (going !== 1 || row.going_count !== 1) {
    wrong++;
    console.log(`round ${round}: ${got.join(", ")}, counted ${row.going_count}`);
  }
  firsts[got.indexOf("going")]++;
  // The one waiting leaves first, so nobody is moved up between rounds.
  const waiting = got.indexOf("waiting");
  for (const i of waiting === 0 ? [0, 1] : [1, 0]) ok(await people[i].rpc("leave_event", event));
}
console.log(`20 rounds, ${wrong} wrong. First in: member 1 ${firsts[0]} times, member 2 ${firsts[1]} times.`);
process.exit(wrong ? 1 : 0);
