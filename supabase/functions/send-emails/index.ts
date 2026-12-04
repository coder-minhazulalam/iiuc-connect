// Emails the notices that the database hands out (D-062). pg_cron calls it every five minutes
// when something is due (private.run_email_job); nobody else knows the secret it needs.
//
// The database decides who gets what and how many: claim_emails() skips made-up addresses, read
// notices and batch announcements, and stops at 200 a day, 10 to one person. This only sends and
// reports back.
//
// Secrets (dashboard -> Edge Functions -> Secrets): GMAIL_USER and GMAIL_APP_PASSWORD. Without
// them nothing is claimed, so nothing is lost. Port 465, because 25 and 587 are blocked here.
import { createClient } from "npm:@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@10.6.3";

import { NOTIFICATION_TEXT } from "./text.ts";

const SITE = "https://iiuc-connect.vercel.app";
const BATCH = 20;

type Due = { id: string; email: string; kind: string; link: string };

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const secret = req.headers.get("x-job-secret");
  if (!secret) return json({ error: "Not allowed." }, 401);

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  // The secret is checked first, by an empty claim, so a stranger learns nothing and starts nothing.
  const allowed = await db.rpc("claim_emails", { p_secret: secret, p_limit: 0 });
  if (allowed.error) {
    console.error("claim refused:", allowed.error.code);
    return json({ error: "Not allowed." }, allowed.error.code === "42501" ? 401 : 500);
  }

  const user = Deno.env.get("GMAIL_USER");
  // Google shows an app password in four groups; the spaces are not part of it.
  const pass = Deno.env.get("GMAIL_APP_PASSWORD")?.replace(/\s/g, "");
  if (!user || !pass) return json({ skipped: "GMAIL_USER or GMAIL_APP_PASSWORD is not set." });

  const mail = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: { user, pass },
    connectionTimeout: 15_000,
    socketTimeout: 15_000,
  });

  // A wrong password or a blocked account must not use up the notices' three tries.
  try {
    await mail.verify();
  } catch (error) {
    console.error("Gmail refused the sign-in:", (error as { code?: string }).code);
    return json({ error: "Gmail refused the sign-in." }, 502);
  }

  // One notice is claimed at a time and the run stops at the first failure. If Gmail refuses
  // everything, for example at its daily limit, only that one uses up a try.
  let sent = 0;
  for (let i = 0; i < BATCH; i++) {
    const { data, error } = await db.rpc("claim_emails", { p_secret: secret, p_limit: 1 });
    if (error) {
      console.error("claim failed:", error.code);
      return json({ error: "Could not read the queue.", sent }, 500);
    }
    const due = (data as Due[])[0];
    if (!due) break;

    const sentence = NOTIFICATION_TEXT[due.kind as keyof typeof NOTIFICATION_TEXT] ?? "Something changed.";
    try {
      await mail.sendMail({
        from: { name: "IIUC Connect", address: user },
        to: due.email,
        subject: `IIUC Connect: ${sentence}`,
        text: `${sentence}\n\nOpen it: ${SITE}${due.link}\n\nYou get this because you have an account on IIUC Connect. Please do not reply; nobody reads this mailbox.`,
        headers: { "Auto-Submitted": "auto-generated" },
      });
    } catch (e) {
      console.error("send failed:", due.id, (e as { code?: string }).code);
      return json({ error: "Gmail did not take an email.", sent }, 502);
    }
    sent++;
    const marked = await db.rpc("mark_emailed", { p_secret: secret, p_ids: [due.id] });
    if (marked.error) {
      console.error("sent but not marked:", due.id, marked.error.code);
      return json({ error: "Could not mark an email as sent.", sent }, 500);
    }
  }
  return json({ sent });
});
