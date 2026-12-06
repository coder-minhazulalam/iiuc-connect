import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/feedback";
import { Icon } from "@/components/ui/icons";
import { CSE_DIRECTORY_MEMBERS } from "@/lib/directory/cse-sample";

import { ConnectButton } from "@/app/(app)/members/[id]/connect-button";

export const metadata: Metadata = { title: "CSE Member Profile" };

export default function CseMemberDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense fallback={<Skeleton className="mx-auto h-96 w-full max-w-7xl rounded-2xl" />}>
      <CseMemberContent params={params} />
    </Suspense>
  );
}

async function CseMemberContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const member = CSE_DIRECTORY_MEMBERS.find((m) => m.slug === slug);
  if (!member) notFound();

  const initials = member.full_name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0] ?? "")
    .join("")
    .toUpperCase();

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-8">
      <Link
        href="/directory"
        className="inline-flex items-center gap-2 self-start text-sm font-semibold text-muted no-underline hover:text-ink"
      >
        <Icon name="arrow-right" className="size-4 rotate-180" />
        Back to CSE Network Directory
      </Link>

      <div className="grid items-start gap-8 lg:grid-cols-[20rem_minmax(0,1fr)]">
        <div className="flex flex-col gap-4">
          <div className="flex aspect-square items-center justify-center rounded-3xl rounded-tr-[3.5rem] border border-border bg-forest-deep text-5xl font-extrabold text-accent">
            {initials}
          </div>

          <Card className="flex flex-col gap-3">
            <h2 className="text-sm font-bold text-muted">At a glance</h2>
            <dl className="flex flex-col gap-3 text-sm">
              <div className="flex justify-between gap-4 border-t border-border pt-3 first:border-t-0 first:pt-0">
                <dt className="text-muted">Department</dt>
                <dd className="font-semibold text-ink">{member.department}</dd>
              </div>
              <div className="flex justify-between gap-4 border-t border-border pt-3">
                <dt className="text-muted">Batch</dt>
                <dd className="font-semibold text-ink">Batch {member.batch}</dd>
              </div>
              <div className="flex justify-between gap-4 border-t border-border pt-3">
                <dt className="text-muted">Gender</dt>
                <dd className="font-semibold capitalize text-ink">{member.gender}</dd>
              </div>
              {member.graduation_year ? (
                <div className="flex justify-between gap-4 border-t border-border pt-3">
                  <dt className="text-muted">Graduated</dt>
                  <dd className="font-semibold text-ink">{member.graduation_year}</dd>
                </div>
              ) : null}
              <div className="flex justify-between gap-4 border-t border-border pt-3">
                <dt className="text-muted">Location</dt>
                <dd className="text-right font-semibold text-ink">{member.location}</dd>
              </div>
              <div className="flex justify-between gap-4 border-t border-border pt-3">
                <dt className="text-muted">Industry</dt>
                <dd className="text-right font-semibold text-ink">{member.industry}</dd>
              </div>
            </dl>
          </Card>
        </div>

        <div className="flex flex-col gap-6">
          <header className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={member.affiliation === "alumni" ? "accent" : "ink"}>
                {member.affiliation === "alumni" ? "Alumni" : "Student"}
              </Badge>
              <Badge tone="brand" icon="shield-check">
                CSE Verified
              </Badge>
              {member.open_to_mentor ? (
                <Badge tone="accent">Open to Mentor</Badge>
              ) : null}
            </div>

            <h1 className="text-4xl font-extrabold text-ink sm:text-5xl">
              {member.full_name}
            </h1>
            <p className="text-lg text-muted">{member.headline}</p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <ConnectButton targetUserId={member.id} targetName={member.full_name} />
              {member.open_to_mentor ? (
                <Link
                  href="/student/mentorship/find"
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-accent/40 bg-accent/15 px-4 py-2 text-sm font-semibold text-accent no-underline hover:bg-accent/25"
                >
                  <Icon name="calendar" className="size-4" />
                  Request Mentorship
                </Link>
              ) : null}
            </div>
          </header>

          <div className="grid gap-3 rounded-2xl border border-border bg-surface p-4 sm:grid-cols-3">
            <div>
              <p className="text-xs text-muted">Current Role</p>
              <p className="mt-0.5 text-sm font-semibold text-ink">{member.job_title}</p>
            </div>
            <div>
              <p className="text-xs text-muted">Company</p>
              <p className="mt-0.5 text-sm font-semibold text-ink">{member.company}</p>
            </div>
            <div>
              <p className="text-xs text-muted">Tech Industry</p>
              <p className="mt-0.5 text-sm font-semibold text-ink">{member.industry}</p>
            </div>
          </div>

          <section className="flex flex-col gap-2 border-t border-border pt-6">
            <h2 className="text-xl font-extrabold text-ink">About</h2>
            <p className="leading-relaxed text-muted">{member.bio}</p>
          </section>

          <section className="flex flex-col gap-3 border-t border-border pt-6">
            <h2 className="text-xl font-extrabold text-ink">Skills &amp; Tech Stack</h2>
            <div className="flex flex-wrap gap-2">
              {member.skills.map((skill) => (
                <span
                  key={skill}
                  className="rounded-full border border-border bg-surface px-3.5 py-1 text-xs font-semibold text-ink"
                >
                  {skill}
                </span>
              ))}
            </div>
          </section>

          <section className="flex flex-col gap-3 border-t border-border pt-6">
            <h2 className="text-xl font-extrabold text-ink">Research Interests</h2>
            <div className="flex flex-wrap gap-2">
              {member.research_interests.map((interest) => (
                <span
                  key={interest}
                  className="rounded-full border border-accent/30 bg-accent/10 px-3.5 py-1 text-xs font-semibold text-accent"
                >
                  {interest}
                </span>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
