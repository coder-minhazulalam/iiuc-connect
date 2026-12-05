import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Alert, EmptyState, Skeleton } from "@/components/ui/feedback";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentAdmin } from "@/lib/auth/admin";
import { createClient } from "@/lib/supabase/server";
import { VERIFIED_STATUSES } from "@/lib/verification/status";

import { ApplyForm, BatchForm, ImportForm } from "./forms";

export const metadata: Metadata = { title: "Student directory" };

const MEMBERS_SHOWN = 500;

export default function StudentDirectoryPage() {
  return (
    <Suspense fallback={<Skeleton className="mx-auto h-96 w-full max-w-7xl rounded-2xl" />}>
      <Directory />
    </Suspense>
  );
}

async function Directory() {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/dashboard");

  const supabase = await createClient();
  const [held, latest, differences, members] = await Promise.all([
    supabase.from("student_directory").select("student_id", { count: "exact", head: true }),
    supabase
      .from("student_directory")
      .select("updated_at")
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase.rpc("directory_differences"),
    supabase
      .from("profiles")
      .select("id, full_name, batch")
      .in("verification_status", [...VERIFIED_STATUSES])
      .neq("id", admin.id)
      .order("full_name")
      .limit(MEMBERS_SHOWN),
  ]);

  if (held.error || latest.error || differences.error || members.error) {
    return <Alert tone="danger">We could not load the directory. Refresh the page to try again.</Alert>;
  }

  const count = held.count ?? 0;
  const last = latest.data
    ? new Date(latest.data.updated_at).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "Asia/Dhaka",
      })
    : null;

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
      <PageHeader
        motif="check"
        title="Student directory"
        description="The official list that confirms which section a student is in. It is real people's data: never share the file."
        actions={<Badge>{count} students held</Badge>}
      />

      <Card as="section" className="flex flex-col gap-4">
        <h2 className="text-xl font-bold">Upload the list</h2>
        <p className="text-muted">
          {last ? `Last updated on ${last}. ` : "No list has been uploaded yet, so every section is waiting. "}
          An upload adds and corrects students. It never removes anyone, and it never moves a member whose section is
          already confirmed.
        </p>
        <ImportForm />
      </Card>

      <section aria-labelledby="look-heading" className="flex flex-col gap-4">
        <h2 id="look-heading" className="text-xl font-bold">
          Members to look at
        </h2>
        {differences.data.length === 0 ? (
          <EmptyState
            icon="shield-check"
            title="Nothing to settle."
            description="Members whose details differ from the directory appear here."
          />
        ) : (
          <ul className="flex flex-col gap-4">
            {differences.data.map((d) => (
              <Card as="li" key={d.user_id} className="flex flex-col gap-4">
                <div>
                  <h3 className="text-lg font-bold break-words">{d.member_name || "Name not given"}</h3>
                  <p className="text-muted">Student ID {d.student_id}</p>
                </div>
                <dl className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <dt className="text-sm text-muted">On IIUC Connect</dt>
                    <dd className="font-medium">
                      Batch {d.member_batch ?? "not set"}, section {d.member_section ?? "not given"}
                      {d.confirmed ? "" : " (waiting)"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-sm text-muted">In the directory</dt>
                    <dd className="font-medium break-words">
                      {d.directory_name}, batch {d.directory_batch}, section {d.directory_section}
                    </dd>
                  </div>
                </dl>
                {d.user_id === admin.id ? (
                  <p className="text-sm text-muted">This is your own account, so another admin must settle it.</p>
                ) : (
                  <ApplyForm userId={d.user_id} name={d.member_name || "this member"} />
                )}
              </Card>
            ))}
          </ul>
        )}
      </section>

      <Card as="section" className="flex flex-col gap-4">
        <h2 className="text-xl font-bold">Correct a batch</h2>
        <p className="text-muted">
          Only for a member the directory does not hold. For anyone else, upload a corrected row.
        </p>
        <BatchForm
          members={members.data.map((m) => ({
            id: m.id,
            label: `${m.full_name || "Name not given"}, batch ${m.batch ?? "not set"}`,
          }))}
        />
      </Card>

      <Link href="/dashboard" className="self-start">
        Back to Home
      </Link>
    </div>
  );
}
