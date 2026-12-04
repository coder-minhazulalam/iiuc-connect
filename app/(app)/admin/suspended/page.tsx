import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { Card } from "@/components/ui/card";
import { Alert, EmptyState, Skeleton } from "@/components/ui/feedback";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentAdmin } from "@/lib/auth/admin";
import { createClient } from "@/lib/supabase/server";
import { formatDay } from "@/lib/ui/format";

export const metadata: Metadata = { title: "Suspended members" };

export default function SuspendedPage() {
  return (
    <Suspense fallback={<Skeleton className="mx-auto h-96 w-full max-w-3xl rounded-2xl" />}>
      <SuspendedMembers />
    </Suspense>
  );
}

/** Search no longer finds a suspended member, so this is the way back to their page. */
async function SuspendedMembers() {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/dashboard");

  const supabase = await createClient();
  const { data: members, error } = await supabase
    .from("profiles")
    .select("id, full_name, suspensions!suspensions_user_id_fkey(id, action, reason, created_at)")
    .eq("verification_status", "suspended")
    .order("id", { referencedTable: "suspensions", ascending: false })
    .order("full_name")
    .limit(200);
  if (error) {
    console.error("suspended members failed:", error.code);
    return <Alert tone="danger">We could not load the members. Refresh the page to try again.</Alert>;
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <PageHeader
        motif="check"
        title="Suspended members"
        description="Open a member to read the record or lift the suspension. To suspend someone, open their page from Network."
      />
      {members.length === 0 ? (
        <EmptyState icon="shield-check" title="Nobody is suspended." />
      ) : (
        <ul className="flex flex-col gap-4">
          {members.map((member) => {
            const latest = member.suspensions[0];
            return (
              <Card as="li" key={member.id} interactive className="flex flex-col gap-2">
                <h2 className="text-lg font-bold break-words">
                  <Link href={`/members/${member.id}`} className="font-bold text-foreground no-underline after:absolute after:inset-0">
                    {member.full_name || "Name not given"}
                  </Link>
                </h2>
                {latest ? (
                  <>
                    <p className="text-sm text-muted">Since {formatDay(latest.created_at)}</p>
                    <p className="break-words whitespace-pre-line">{latest.reason}</p>
                  </>
                ) : null}
              </Card>
            );
          })}
        </ul>
      )}
      <Link href="/dashboard" className="self-start">
        Back to Home
      </Link>
    </div>
  );
}
