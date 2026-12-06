import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

import { Portrait } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/feedback";
import { Icon } from "@/components/ui/icons";
import { getCurrentUser } from "@/lib/auth/session";
import { ALUMNI_JOBS } from "@/lib/jobs/alumni-sample";
import { createClient } from "@/lib/supabase/server";

import {
  JobDirectMessage,
  type DirectMessageItem,
} from "../../job-direct-message";

export const metadata: Metadata = { title: "Alumni Job Details" };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function untypedDb(supabase: Awaited<ReturnType<typeof createClient>>): any {
  return supabase;
}

export default function AlumniJobDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense fallback={<Skeleton className="mx-auto h-96 w-full max-w-7xl rounded-2xl" />}>
      <AlumniJobContent params={params} />
    </Suspense>
  );
}

async function AlumniJobContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const [{ slug }, user] = await Promise.all([params, getCurrentUser()]);
  if (!user) redirect(`/sign-in?next=/jobs/alumni/${encodeURIComponent(slug)}`);

  const job = ALUMNI_JOBS.find((j) => j.slug === slug);
  if (!job) notFound();

  const supabase = await createClient();
  const db = untypedDb(supabase);

  const [{ data: me }, { data: dmRows }] = await Promise.all([
    supabase
      .from("profiles")
      .select("full_name")
      .eq("id", user.id)
      .maybeSingle(),
    db
      .from("direct_messages")
      .select("id, sender_id, body, created_at")
      .eq("job_id", job.id)
      .eq("sender_id", user.id)
      .order("created_at", { ascending: true }),
  ]);

  const initialMessages: DirectMessageItem[] = Array.isArray(dmRows)
    ? dmRows.map(
        (m: { id: string; sender_id: string; body: string; created_at: string }) => ({
          id: m.id,
          senderId: m.sender_id,
          senderName: me?.full_name || "You",
          body: m.body,
          createdAt: m.created_at,
        }),
      )
    : [];

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-8">
      <Link
        href="/jobs"
        className="inline-flex items-center gap-2 self-start text-sm font-semibold text-muted no-underline hover:text-ink"
      >
        <Icon name="arrow-right" className="size-4 rotate-180" />
        Back to CareerHub
      </Link>

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="flex flex-col gap-6">
          <div className="flex flex-wrap items-start gap-5">
            <div className="w-20 shrink-0 sm:w-24">
              <Portrait id={job.company} name={job.company} className="rounded-tr-3xl" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="accent">{job.job_type.replace("_", " ")}</Badge>
                <Badge tone="brand">{job.work_mode}</Badge>
              </div>
              <h1 className="mt-2 text-3xl font-extrabold text-ink sm:text-4xl">
                {job.title}
              </h1>
              <p className="mt-1 text-lg font-semibold text-accent">{job.company}</p>
              <p className="mt-1 text-sm text-muted">
                {job.location} · {job.salary_range}
              </p>
            </div>
          </div>

          <section className="rounded-2xl border border-border bg-surface p-6">
            <h2 className="text-lg font-extrabold text-ink">Role Overview</h2>
            <p className="mt-3 leading-relaxed text-muted">{job.description}</p>
          </section>

          <section className="rounded-2xl border border-border bg-surface p-6">
            <h2 className="text-lg font-extrabold text-ink">Required Skills</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {job.skills.map((skill) => (
                <span
                  key={skill}
                  className="rounded-full border border-border bg-bg/60 px-3.5 py-1 text-xs font-semibold text-ink"
                >
                  {skill}
                </span>
              ))}
            </div>
          </section>
        </div>

        <aside className="flex flex-col gap-5">
          <Card className="flex flex-col gap-4">
            <h2 className="text-base font-extrabold text-ink">Job Summary</h2>
            <dl className="flex flex-col gap-3 text-sm">
              <div className="flex justify-between gap-4 border-t border-border pt-3 first:border-t-0 first:pt-0">
                <dt className="text-muted">Posted by</dt>
                <dd className="text-right font-semibold text-ink">
                  {job.posted_by_name} (Batch {job.posted_by_batch})
                </dd>
              </div>
              <div className="flex justify-between gap-4 border-t border-border pt-3">
                <dt className="text-muted">Experience</dt>
                <dd className="font-semibold text-ink">{job.experience}</dd>
              </div>
              <div className="flex justify-between gap-4 border-t border-border pt-3">
                <dt className="text-muted">Compensation</dt>
                <dd className="font-semibold text-ink">{job.salary_range}</dd>
              </div>
              <div className="flex justify-between gap-4 border-t border-border pt-3">
                <dt className="text-muted">Work Mode</dt>
                <dd className="font-semibold text-ink">{job.work_mode}</dd>
              </div>
            </dl>
          </Card>

          <JobDirectMessage
            currentUserId={user.id}
            currentUserName={me?.full_name || "You"}
            recipientName={job.posted_by_name}
            recipientMeta={`Batch ${job.posted_by_batch} Alumni`}
            jobId={job.id}
            jobTitle={job.title}
            initialMessages={initialMessages}
          />
        </aside>
      </div>
    </div>
  );
}
