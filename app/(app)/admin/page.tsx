import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { Card } from "@/components/ui/card";
import { Alert, Skeleton } from "@/components/ui/feedback";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentAdmin } from "@/lib/auth/admin";
import { createClient } from "@/lib/supabase/server";

import { loadRecord } from "./record";
import { RecordList } from "./record-list";

export const metadata: Metadata = { title: "Admin" };

const LATEST = 5;

export default function AdminPage() {
  return (
    <Suspense fallback={<Skeleton className="mx-auto h-96 w-full max-w-3xl rounded-2xl" />}>
      <Overview />
    </Suspense>
  );
}

/** The numbers are counted as on Home, as the admin who is looking. */
async function Overview() {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/dashboard");

  const supabase = await createClient();
  const [claims, events, reports, suspended, latest] = await Promise.all([
    supabase.from("verification_requests").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabase
      .from("events")
      .select("id", { count: "exact", head: true })
      .eq("status", "waiting")
      .gt("starts_at", new Date().toISOString()),
    supabase.from("reports").select("id", { count: "exact", head: true }).is("closed_at", null),
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("verification_status", "suspended"),
    loadRecord(supabase, "decisions", LATEST),
  ]);
  // A number that could not be read is never shown as nothing waiting.
  const number = ({ count, error, status }: { count: number | null; error: object | null; status: number }) => {
    // A count asks for headers only, so a failure carries a status and no error code.
    if (error) console.error("admin overview count failed with status", status);
    return error ? null : count;
  };

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-8">
      <PageHeader motif="check" title="Admin" description="What waits for an admin, and what was decided lately." />

      <section aria-labelledby="waiting-heading" className="flex flex-col gap-4">
        <h2 id="waiting-heading" className="text-2xl font-extrabold">
          Waiting
        </h2>
        <ul className="grid gap-3 sm:grid-cols-3">
          <Tile href="/admin/verifications" label="Members to verify" count={number(claims)} />
          <Tile href="/admin/events" label="Events to check" count={number(events)} />
          <Tile href="/admin/reports" label="Open reports" count={number(reports)} />
        </ul>
      </section>

      <section aria-labelledby="members-heading" className="flex flex-col gap-4">
        <h2 id="members-heading" className="text-2xl font-extrabold">
          Members
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          <Tile href="/admin/suspended" label="Suspended members" count={number(suspended)} />
          <Tile href="/admin/directory" label="Student directory" />
        </ul>
      </section>

      <section aria-labelledby="latest-heading" className="flex flex-col gap-4">
        <h2 id="latest-heading" className="text-2xl font-extrabold">
          Latest verification decisions
        </h2>
        {latest === null ? (
          <Alert tone="danger">We could not load the decisions. Refresh the page to try again.</Alert>
        ) : latest.lines.length === 0 ? (
          <p className="text-muted">No claim has been decided yet.</p>
        ) : (
          <RecordList lines={latest.lines} level="h3" />
        )}
        <Link href="/admin/audit" className="inline-flex min-h-11 items-center self-start">
          See the whole record
        </Link>
      </section>

      <Link href="/dashboard" className="self-start">
        Back to Home
      </Link>
    </div>
  );
}

/** One place to go. `count` null means the number could not be read; left out, there is none. */
function Tile({ href, label, count }: { href: string; label: string; count?: number | null }) {
  return (
    <Card as="li" interactive className="flex flex-col gap-1">
      {count === undefined ? null : count === null ? (
        <p className="text-sm font-semibold text-danger">Could not be counted</p>
      ) : (
        <p className="text-4xl font-extrabold text-accent tabular-nums">{count}</p>
      )}
      <h3 className="font-bold">
        <Link href={href} className="text-foreground no-underline after:absolute after:inset-0">
          {label}
        </Link>
      </h3>
    </Card>
  );
}
