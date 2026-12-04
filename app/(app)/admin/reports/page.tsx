import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Alert, EmptyState, Skeleton } from "@/components/ui/feedback";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentAdmin } from "@/lib/auth/admin";
import { REASONS, splitSnapshot } from "@/lib/moderation/report";
import { createClient } from "@/lib/supabase/server";
import { formatDay } from "@/lib/ui/format";

import { NoteForm } from "../../note-form";

import { closeReport } from "./actions";

export const metadata: Metadata = { title: "Reports" };

const KIND = { member: "Member", job: "Job", event: "Event" } as const;
const COLUMNS =
  "id, kind, target_id, reason, note, snapshot, created_at, reporter_id, reported_id, closed_at, closing_note, reporter:profiles!reports_reporter_id_fkey(full_name), reported:profiles!reports_reported_id_fkey(full_name), closer:profiles!reports_closed_by_fkey(full_name)";

export default function ReportsPage({ searchParams }: PageProps<"/admin/reports">) {
  return (
    <Suspense fallback={<Skeleton className="mx-auto h-96 w-full max-w-3xl rounded-2xl" />}>
      <Reports searchParams={searchParams} />
    </Suspense>
  );
}

/** Row Level Security leaves out reports about the admin who is looking. */
async function Reports({ searchParams }: Pick<PageProps<"/admin/reports">, "searchParams">) {
  const [query, admin] = await Promise.all([searchParams, getCurrentAdmin()]);
  if (!admin) redirect("/dashboard");

  const supabase = await createClient();
  const [waiting, closed] = await Promise.all([
    supabase.from("reports").select(COLUMNS).is("closed_at", null).order("created_at").limit(100),
    supabase
      .from("reports")
      .select(COLUMNS)
      .not("closed_at", "is", null)
      .order("closed_at", { ascending: false })
      .limit(30),
  ]);
  if (waiting.error || closed.error) {
    console.error("reports failed:", (waiting.error ?? closed.error)?.code);
    return <Alert tone="danger">We could not load the reports. Refresh the page to try again.</Alert>;
  }

  // A poster may have deleted the job meanwhile; then there is nothing to open.
  const jobIds = waiting.data.filter((r) => r.kind === "job").map((r) => r.target_id);
  const jobs = jobIds.length > 0 ? await supabase.from("jobs").select("id").in("id", jobIds) : null;
  const deleted = (r: { kind: string; target_id: string }) =>
    r.kind === "job" && !!jobs?.data && !jobs.data.some((j) => j.id === r.target_id);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <PageHeader
        motif="check"
        title="Reports"
        description="Read it, open what it is about and act there, then close the report with a note. The person it is about is told nothing about the report."
      />
      {query.done !== undefined ? (
        <Alert tone="success">Closed. The person who sent it was told that it was looked at.</Alert>
      ) : null}

      <section aria-labelledby="waiting-heading" className="flex flex-col gap-4">
        <h2 id="waiting-heading" className="text-2xl font-extrabold">
          Waiting ({waiting.data.length})
        </h2>
        {waiting.data.length === 0 ? (
          <EmptyState icon="shield-check" title="No reports are waiting." />
        ) : (
          <ul className="flex flex-col gap-4">
            {waiting.data.map((r) => {
              const { title, text } = splitSnapshot(r.snapshot);
              return (
                <Card as="li" key={r.id} className="flex flex-col gap-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="ink">{KIND[r.kind]}</Badge>
                    <Badge tone="danger">{REASONS[r.reason]}</Badge>
                  </div>
                  <h3 className="text-lg font-bold break-words">{title}</h3>
                  {r.note ? (
                    <p className="break-words whitespace-pre-line">{r.note}</p>
                  ) : (
                    <p className="text-muted">They wrote nothing more.</p>
                  )}
                  <p className="text-sm break-words text-muted">
                    Sent by {r.reporter_id ? r.reporter?.full_name || "a member" : "someone who has left"} on{" "}
                    {formatDay(r.created_at)}
                  </p>
                  {text ? (
                    <details>
                      <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold underline underline-offset-4">
                        What it said when it was reported
                      </summary>
                      <p className="mt-2 rounded-xl bg-background p-4 text-sm break-words whitespace-pre-line">{text}</p>
                    </details>
                  ) : null}
                  <div className="flex flex-wrap gap-x-6 gap-y-2">
                    {r.kind === "member" ? null : deleted(r) ? (
                      <span className="text-muted">The job was deleted.</span>
                    ) : (
                      <Link href={`/${r.kind}s/${r.target_id}`}>Open the {r.kind}</Link>
                    )}
                    <Link href={`/members/${r.reported_id}`}>Open {r.reported?.full_name || "the member"}</Link>
                  </div>
                  <div className="border-t border-border pt-5">
                    {r.reporter_id === admin.id ? (
                      <p className="text-muted">You sent this one, so another admin closes it.</p>
                    ) : (
                      <NoteForm
                        action={closeReport}
                        id={r.id}
                        label="What you did about it"
                        hint="Only admins read this."
                        button="Close this report"
                        about={title}
                      />
                    )}
                  </div>
                </Card>
              );
            })}
          </ul>
        )}
      </section>

      {closed.data.length > 0 ? (
        <section aria-labelledby="closed-heading" className="flex flex-col gap-4 border-t border-border pt-6">
          <h2 id="closed-heading" className="text-2xl font-extrabold">
            Closed
          </h2>
          <p className="text-sm text-muted">The latest 30. A report is deleted 12 months after it was closed.</p>
          <ul className="flex flex-col gap-4">
            {closed.data.map((r) => (
              <li key={r.id} className="flex flex-col gap-1 border-t border-border pt-4 first:border-t-0 first:pt-0">
                <p className="font-semibold break-words">
                  {KIND[r.kind]}: {splitSnapshot(r.snapshot).title}
                </p>
                <p className="text-sm break-words text-muted">
                  {REASONS[r.reason]}. Closed on {formatDay(r.closed_at ?? r.created_at)} by{" "}
                  {r.closer?.full_name || "an admin who has left"}
                </p>
                <p className="break-words whitespace-pre-line">{r.closing_note}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <Link href="/dashboard" className="self-start">
        Back to Home
      </Link>
    </div>
  );
}
