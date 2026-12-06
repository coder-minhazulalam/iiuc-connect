import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { LinkButton } from "@/components/ui/button";
import { EmptyState, Skeleton } from "@/components/ui/feedback";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentUser } from "@/lib/auth/session";
import { CLOSING_MAX_DAYS, addDays, dhakaToday } from "@/lib/jobs/closing";
import { createClient } from "@/lib/supabase/server";

import { JobForm } from "../job-form";

export const metadata: Metadata = { title: "Post a job" };

export default function NewJobPage() {
  return (
    <Suspense fallback={<Skeleton className="mx-auto h-96 w-full max-w-7xl rounded-2xl" />}>
      <NewJob />
    </Suspense>
  );
}

async function NewJob() {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in?next=/jobs/new");

  const supabase = await createClient();
  const { data: me } = await supabase
    .from("profiles")
    .select("affiliation, verification_status")
    .eq("id", user.id)
    .maybeSingle();
  if (me?.verification_status === "suspended") redirect("/verify");
  const canPost =
    me?.affiliation === "alumni" &&
    (me.verification_status === "verified_alumni" || me.verification_status === "trusted_member");

  const today = dhakaToday();

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
      <PageHeader motif="stairs"
        title="Post a job"
        description={
          canPost
            ? "Verified IIUC members can read this and apply. You can have up to 10 active jobs and can close or delete a job at any time."
            : undefined
        }
      />
      {canPost ? (
        <JobForm today={today} latest={addDays(today, CLOSING_MAX_DAYS)} />
      ) : (
        <EmptyState
          icon="shield-check"
          title="Only verified graduates can post jobs."
          description={
            me?.verification_status === "verified_student"
              ? "You are verified as a student. Once you have graduated, send your certificate to be verified as a graduate."
              : "Check your verification to see what is left to do."
          }
          action={
            <LinkButton href="/verify">
              {me?.verification_status === "verified_student" ? "I have graduated" : "Check your verification"}
            </LinkButton>
          }
        />
      )}
      {canPost ? null : <Link href="/jobs" className="back-link">Back to jobs</Link>}
    </div>
  );
}
