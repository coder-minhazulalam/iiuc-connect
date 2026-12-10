import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { signOut } from "@/app/(auth)/actions";
import { CountUp, Headline, Reveal } from "@/components/motion/primitives";
import { LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Alert, Skeleton } from "@/components/ui/feedback";
import { Icon } from "@/components/ui/icons";
import {
  EventsAndJobsSection,
  type EventItem,
  type JobItem,
} from "@/components/landing/events-and-jobs-section";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentUser } from "@/lib/auth/session";
import { CSE_DIRECTORY_MEMBERS } from "@/lib/directory/cse-sample";
import { audienceFilter } from "@/lib/events/audience";
import { CAMPUS_CURATED_EVENTS } from "@/lib/events/curated";
import { EVENT_TYPE_LABEL, eventWhen } from "@/lib/events/format";
import { ALUMNI_JOBS } from "@/lib/jobs/alumni-sample";
import { dhakaToday, notPastClosing } from "@/lib/jobs/closing";
import { JOB_TYPE_LABEL } from "@/lib/jobs/schemas";
import { formatDhaka } from "@/lib/mentorship/time";
import { notificationText } from "@/lib/notifications/text";
import { profileStrength } from "@/lib/profile/strength";
import { createClient } from "@/lib/supabase/server";
import { formatDay, relativeTime } from "@/lib/ui/format";
import {
  VERIFICATION_COPY,
  VERIFICATION_STEPS,
  isVerified,
} from "@/lib/verification/status";

import { EVENT_COLUMNS } from "../events/event-card";

export const metadata: Metadata = { title: "Home" };

type DashboardSampleEvent = {
  id: string;
  title: string;
  topic: string;
  startsAt: string;
  place: string;
};

function dashboardSampleEvents(now: Date): DashboardSampleEvent[] {
  const samples = [
    { id: "sample-career-chat", days: 5, title: "Career chat with IIUC alumni", topic: "Software, product and career paths", place: "Online · sample event" },
    { id: "sample-project-showcase", days: 12, title: "CSE project showcase", topic: "Student projects and alumni feedback", place: "Kumira campus · sample event" },
    { id: "sample-interview-workshop", days: 19, title: "First technical interview workshop", topic: "Practice questions and interview tips", place: "Online · sample event" },
  ];

  return samples.map((sample) => ({
    ...sample,
    startsAt: new Date(now.getTime() + sample.days * 24 * 60 * 60 * 1000).toISOString(),
  }));
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <AccountStatus />
    </Suspense>
  );
}

function DashboardSkeleton() {
  return (
    <>
      <Skeleton className="h-80 rounded-2xl" />
      <Skeleton className="h-20" />
      <div className="grid gap-4 md:grid-cols-2">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-36 rounded-2xl" />
        ))}
      </div>
    </>
  );
}

async function AccountStatus() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/sign-in?next=/dashboard");
  }

  // Row Level Security lets a member read their own row, so this needs no
  // privileged key.
  const supabase = await createClient();
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("verification_status, role, full_name")
    .eq("id", user.id)
    .maybeSingle();

  if (error || !profile) {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
        <Alert tone="danger">
          We could not load your account (your session may be from an old or deleted account). Sign out and sign up or sign in again.
        </Alert>
        <form action={signOut}>
          <button
            type="submit"
            className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-on-brand transition-opacity hover:opacity-90"
          >
            Sign out &amp; Sign in again
          </button>
        </form>
      </div>
    );
  }

  if (profile.verification_status === "suspended") redirect("/verify");

  const copy = VERIFICATION_COPY[profile.verification_status];
  const firstName = profile.full_name?.trim().split(/\s+/)[0] ?? "";
  const signedIn = user.email ? `Signed in as ${user.email}` : undefined;
  const [waitingClaims, waitingEvents, suspended, reports] =
    profile.role === "admin"
      ? await Promise.all([
          supabase.from("verification_requests").select("id", { count: "exact", head: true }).eq("status", "pending"),
          supabase
            .from("events")
            .select("id", { count: "exact", head: true })
            .eq("status", "waiting")
            .gt("starts_at", new Date().toISOString()),
          supabase.from("profiles").select("id", { count: "exact", head: true }).eq("verification_status", "suspended"),
          supabase.from("reports").select("id", { count: "exact", head: true }).is("closed_at", null),
        ])
      : [null, null, null, null];
  const adminLink =
    profile.role === "admin" ? (
      <span className="flex flex-wrap gap-x-5 gap-y-2">
        <Link href="/admin">Admin overview</Link>
        <Link href="/admin/verifications">Members to verify ({waitingClaims?.count ?? 0})</Link>
        <Link href="/admin/directory">Student directory</Link>
        <Link href="/admin/events">Events to check ({waitingEvents?.count ?? 0})</Link>
        <Link href="/admin/reports">Reports ({reports?.count ?? 0})</Link>
        <Link href="/admin/suspended">Suspended members ({suspended?.count ?? 0})</Link>
      </span>
    ) : null;

  if (!isVerified(profile.verification_status) && profile.role !== "admin") {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-8">
        <PageHeader motif="arc" title={copy.headline} description={signedIn} />
        <section aria-labelledby="steps-heading" className="flex flex-col gap-6 border-t border-border pt-6">
          <h2 id="steps-heading" className="text-2xl font-extrabold">
            Your verification
          </h2>
          <ol className="flex flex-col">
            {VERIFICATION_STEPS.map((title, index) => {
              const done = index < copy.stepsDone;
              const current = index === copy.stepsDone;
              const last = index === VERIFICATION_STEPS.length - 1;

              return (
                <li key={title} aria-current={current ? "step" : undefined} className="flex gap-4">
                  <div className="flex flex-col items-center">
                    <StepMarker done={done} current={current} />
                    {last ? null : (
                      <span aria-hidden="true" className={`w-0.5 flex-1 ${done ? "bg-brand" : "bg-border"}`} />
                    )}
                  </div>
                  <div className={`flex flex-col gap-1 ${last ? "" : "pb-8"}`}>
                    <p className={`text-lg leading-8 font-semibold ${done || current ? "" : "text-muted"}`}>
                      <span className="sr-only">
                        {done ? "Done: " : current ? "Current step: " : "Later: "}
                      </span>
                      {title}
                    </p>
                    {current && copy.detail ? <p className="max-w-prose text-muted">{copy.detail}</p> : null}
                  </div>
                </li>
              );
            })}
          </ol>
          <div className="flex flex-wrap items-center gap-4">
            {copy.action ? (
              <LinkButton href={copy.action.href} icon="arrow-right">
                {copy.action.label}
              </LinkButton>
            ) : null}
            <Link href="/profile">Edit your profile</Link>
            {adminLink}
          </div>
        </section>
      </div>
    );
  }

  // A verified member's home: upcoming sessions and what is new. Every query runs as the member,
  // so Row Level Security decides what comes back.
  const [registeredMembers, registeredAlumni, mentorsCount, jobs, mine, upcoming, recent, groups] = await Promise.all([
    supabase.from("profiles").select("id", { count: "exact", head: true }).neq("verification_status", "suspended"),
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("affiliation", "alumni").neq("verification_status", "suspended"),
    supabase.from("mentor_profiles").select("id", { count: "exact", head: true }).eq("accepting_requests", true),
    supabase
      .from("jobs")
      .select("id, title, company, location, job_type, closes_on, created_at", { count: "exact" })
      .eq("status", "active")
      .or(notPastClosing(dhakaToday()))
      .order("created_at", { ascending: false })
      .limit(4),
    supabase
      .from("profiles")
      .select(
        "headline, bio, skills, job_title, company, location, industry, linkedin_url, github_url, portfolio_url, affiliation",
      )
      .eq("id", user.id)
      .maybeSingle(),
    // Row Level Security lets an admin read every session, so ask for the viewer's own (D-052).
    supabase
      .from("sessions")
      .select("id, starts_at, duration_minutes, mentor_id, mentee_id")
      .or(`mentor_id.eq.${user.id},mentee_id.eq.${user.id}`)
      .eq("status", "scheduled")
      .gt("starts_at", new Date().toISOString())
      .order("starts_at")
      .limit(3),
    supabase
      .from("notifications")
      .select("id, kind, created_at, read_at")
      .order("created_at", { ascending: false })
      .limit(3),
    supabase.rpc("my_groups").maybeSingle(),
  ]);
  const eventNow = new Date().toISOString();
  const [communityEvents, myUpcomingEvents] = await Promise.all([
    supabase
      .from("events")
      .select(EVENT_COLUMNS)
      .or(audienceFilter(groups.data))
      .eq("status", "approved")
      .gt("ends_at", eventNow)
      .order("starts_at")
      .limit(3),
    // Organisers can see their own upcoming events, including ones awaiting review.
    // Keep this separate so admins do not see events for other groups in the member feed.
    supabase
      .from("events")
      .select(EVENT_COLUMNS)
      .eq("organiser_id", user.id)
      .in("status", ["waiting", "approved"])
      .gt("ends_at", eventNow)
      .order("starts_at")
      .limit(3),
  ]);
  const events = {
    error: communityEvents.error ?? myUpcomingEvents.error,
    data: [
      ...new Map(
        [...(communityEvents.data ?? []), ...(myUpcomingEvents.data ?? [])].map(
          (event) => [event.id, event] as const,
        ),
      ).values(),
    ]
      .sort((a, b) => a.starts_at.localeCompare(b.starts_at))
      .slice(0, 3),
  };
  const sampleJobs =
    !jobs.error && (jobs.data?.length ?? 0) === 0
      ? ALUMNI_JOBS.slice(0, 3)
      : [];
  const eventItems: EventItem[] =
    events.data.length > 0
      ? events.data.map((event) => ({
          id: event.id,
          badge: EVENT_TYPE_LABEL[event.type],
          title: event.title,
          subtitle: event.topic || "IIUC community event",
          meta: `${eventWhen(event.starts_at, event.ends_at)} · ${event.place || "Online"}`,
          href: `/events/${event.id}`,
        }))
      : CAMPUS_CURATED_EVENTS.slice(0, 6).map((event) => ({
          id: event.id,
          badge: event.category,
          title: event.title,
          subtitle: event.organizer,
          meta: `${event.date} · ${event.location}`,
          href: `/campusLife#${event.id}`,
        }));

  const initials = (company: string) =>
    company
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? "")
      .join("") || "II";

  const jobItems: JobItem[] = jobs.data?.length
    ? jobs.data.map((job) => ({
        id: job.id,
        initials: initials(job.company),
        company: job.company,
        location: job.location || "IIUC alumni opportunity",
        type: JOB_TYPE_LABEL[job.job_type],
        title: job.title,
        postedBy: job.closes_on ? `Apply by ${formatDay(job.closes_on)}` : `Posted ${relativeTime(job.created_at)}`,
        href: `/jobs/${job.id}`,
        badgeRight: "Alumni Referral",
      }))
    : sampleJobs.map((job) => ({
        id: job.id,
        initials: initials(job.company),
        company: job.company,
        location: `${job.work_mode} · ${job.location}`,
        type: JOB_TYPE_LABEL[job.job_type],
        title: job.title,
        postedBy: `Posted by ${job.posted_by_name} · Batch ${job.posted_by_batch}`,
        href: `/jobs/alumni/${job.slug}`,
        badgeRight: "Alumni Referral",
      }));
  if (events.error) console.error("home events failed:", events.error.code);
  const otherIds = [
    ...new Set((upcoming.data ?? []).map((s) => (s.mentor_id === user.id ? s.mentee_id : s.mentor_id))),
  ];
  const { data: others } = otherIds.length
    ? await supabase.from("profiles").select("id, full_name").in("id", otherIds)
    : { data: null };
  const nameOf = new Map((others ?? []).map((o) => [o.id, o.full_name]));
  const graduate = mine.data?.affiliation === "alumni";

  // The same ten things the profile page counts; the three nearest to add are suggested.
  const strength = mine.data ? profileStrength(mine.data) : [];
  const todo = strength.filter((item) => !item.value);
  const filledCount = strength.length - todo.length;

  const cseAlumni = CSE_DIRECTORY_MEMBERS.filter((m) => m.affiliation === "alumni");
  const cseMentorCount = cseAlumni.filter((m) => m.open_to_mentor).length;

  const counts = [
    { value: (registeredMembers.count ?? 0) + CSE_DIRECTORY_MEMBERS.length, label: "registered members" },
    { value: (registeredAlumni.count ?? 0) + cseAlumni.length, label: "alumni in network" },
    { value: (mentorsCount.count ?? 0) + cseMentorCount, label: "open to mentor" },
    { value: (jobs.count ?? 0) + ALUMNI_JOBS.length, label: "open jobs" },
  ];

  return (
    <>
      {profile.role === "admin" ? (
        <section className="relative overflow-hidden rounded-2xl border border-emerald-900/60 bg-[#071D12] p-6 shadow-lift sm:p-10">
          <Image
            src="/brand/campus-aerial.webp"
            alt=""
            fill
            sizes="100vw"
            className="ken-burns object-cover object-right opacity-35"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-linear-to-r from-[#071D12] via-[#071D12]/90 to-[#071D12]/35"
          />
          <div aria-hidden="true" className="glow glow-accent" />

          <div className="relative z-10 flex flex-col gap-6">
            <div className="flex flex-col items-start gap-3">
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-1 text-xs font-semibold text-emerald-300">
                <Icon name="shield-check" className="size-3.5" />
                Platform Admin
              </span>
              <h1 className="text-3xl leading-[1.08] font-extrabold tracking-tight text-white sm:text-5xl">
                Welcome back{firstName ? `, ${firstName}` : ""}
              </h1>
              <p className="max-w-xl text-sm leading-relaxed text-emerald-100/80 sm:text-base">
                Students and alumni rely on verified trust. Review pending requests, oversee campus events, and manage the IIUC CSE community.
              </p>
            </div>

            <div className="border-t border-white/10 pt-5">
              <div className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-[#05140C]/85 p-4 backdrop-blur-xl sm:flex-row sm:items-center sm:gap-6 sm:px-5 sm:py-4">
                <div className="flex shrink-0 items-center gap-2.5 pr-2">
                  <span className="flex size-8 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
                    <Icon name="shield-check" className="size-4" />
                  </span>
                  <div className="leading-tight">
                    <p className="text-xs font-bold text-white">Admin Tools</p>
                    <p className="text-[11px] text-emerald-200/60">Control Panel</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <Link
                    href="/admin"
                    className="inline-flex min-h-9 items-center rounded-full border border-white/15 bg-white/5 px-4 text-xs font-semibold text-white/90 no-underline transition-colors hover:border-emerald-500/40 hover:bg-white/10"
                  >
                    Admin overview
                  </Link>
                  <Link
                    href="/admin/verifications"
                    className="inline-flex min-h-9 items-center gap-2 rounded-full border border-emerald-500/50 bg-emerald-500/20 px-4 text-xs font-semibold text-white no-underline shadow-[0_0_20px_rgba(16,185,129,0.2)] transition-all hover:bg-emerald-500/30"
                  >
                    <span className="size-2 rounded-full bg-emerald-400" aria-hidden="true" />
                    <span>Members to verify</span>
                    <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-emerald-400 px-1.5 text-[11px] font-bold text-[#05140C] tabular-nums">
                      {waitingClaims?.count ?? 0}
                    </span>
                    <span aria-hidden="true" className="text-emerald-300">›</span>
                  </Link>
                  <Link
                    href="/admin/directory"
                    className="inline-flex min-h-9 items-center rounded-full border border-white/15 bg-white/5 px-4 text-xs font-semibold text-white/90 no-underline transition-colors hover:border-emerald-500/40 hover:bg-white/10"
                  >
                    Student directory
                  </Link>
                  <Link
                    href="/admin/events"
                    className="inline-flex min-h-9 items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 text-xs font-semibold text-white/90 no-underline transition-colors hover:border-emerald-500/40 hover:bg-white/10"
                  >
                    <span>Events to check</span>
                    <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[11px] font-bold tabular-nums">
                      {waitingEvents?.count ?? 0}
                    </span>
                  </Link>
                  <Link
                    href="/admin/reports"
                    className="inline-flex min-h-9 items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 text-xs font-semibold text-white/90 no-underline transition-colors hover:border-emerald-500/40 hover:bg-white/10"
                  >
                    <span>Reports</span>
                    <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[11px] font-bold tabular-nums">
                      {reports?.count ?? 0}
                    </span>
                  </Link>
                  <Link
                    href="/admin/suspended"
                    className="inline-flex min-h-9 items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 text-xs font-semibold text-white/90 no-underline transition-colors hover:border-emerald-500/40 hover:bg-white/10"
                  >
                    <span>Suspended members</span>
                    <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[11px] font-bold tabular-nums">
                      {suspended?.count ?? 0}
                    </span>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      ) : (
        <section className="grid items-stretch overflow-hidden rounded-2xl border border-border bg-surface lg:grid-cols-[1.25fr_1fr]">
          <div className="flex flex-col justify-center gap-5 p-6 sm:p-10">
            {/* A verified member does not need to be told again that they are verified; the headline greets them. */}
            <PageHeader title={`Welcome back${firstName ? `, ${firstName}` : ""}`} />
            <p className="max-w-prose text-lg">
              {graduate
                ? "Students are looking for someone who has been where they are going. Set your times and they can ask for a session."
                : "Ask a graduate who has been where you are going. A short session is enough to start."}
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <LinkButton href="/directory">
                Find people
              </LinkButton>
              <LinkButton href="/jobs" variant="quiet">
                See open jobs
              </LinkButton>
            </div>
            <p className="flex flex-wrap gap-x-5 gap-y-2">
              <Link href="/sessions">Your mentoring</Link>
              <Link href="/profile">Edit your profile</Link>
              {adminLink}
            </p>
          </div>
          <div className="relative min-h-52 overflow-hidden lg:min-h-80">
            <Image
              src="/brand/campus-aerial.webp"
              alt=""
              fill
              sizes="(min-width: 1024px) 34rem, 100vw"
              className="ken-burns object-cover"
            />
            <div aria-hidden="true" className="absolute inset-0 bg-linear-to-t from-surface/80 via-transparent to-transparent lg:bg-linear-to-r lg:from-surface lg:via-surface/10" />
            <div aria-hidden="true" className="glow glow-accent" />
          </div>
        </section>
      )}

      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {counts.map((c) => (
          <Reveal as="li" from="rise" key={c.label} data-glow="" className="glow-card flex items-baseline gap-2 rounded-2xl border border-border bg-surface px-6 py-5">
            <span className="text-4xl font-extrabold text-accent tabular-nums">
              <CountUp value={c.value ?? 0} />
            </span>
            <span className="text-muted">{c.label}</span>
          </Reveal>
        ))}
      </ul>

      <section aria-labelledby="week-heading" className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <Reveal from="left" className="grid">
        <Card className="flex flex-col gap-4">
          <h2 id="week-heading" className="text-2xl font-extrabold">
            Coming up
          </h2>
          {upcoming.data && upcoming.data.length > 0 ? (
            <ul className="flex flex-col gap-3">
              {upcoming.data.map((s) => (
                <li key={s.id} className="flex items-center gap-4 rounded-xl border border-border bg-background p-4">
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-accent text-on-brand">
                    <Icon name="calendar" className="size-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-bold">{formatDhaka(s.starts_at)}</p>
                    <p className="text-sm text-muted">
                      With {nameOf.get(s.mentor_id === user.id ? s.mentee_id : s.mentor_id) || "a member"} ·{" "}
                      {s.duration_minutes} minutes
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="flex flex-col items-start gap-3">
              <p className="text-muted">
                {graduate
                  ? "No sessions booked yet. Set weekly times and students can ask for them."
                  : "No sessions booked yet. A 15 to 30 minute chat with a graduate is a good first step."}
              </p>
              <LinkButton href={graduate ? "/sessions" : "/directory"} variant="quiet" icon="arrow-right">
                {graduate ? "Set your times" : "Find a mentor"}
              </LinkButton>
            </div>
          )}
        </Card>
        </Reveal>

        <Reveal from="right" delay={100} className="grid">
        <Card className="flex flex-col gap-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-2xl font-extrabold">Your profile</h2>
            <p className="text-sm font-semibold text-muted tabular-nums">
              {filledCount} of {strength.length} added
            </p>
          </div>
          <div
            role="progressbar"
            aria-label="Profile strength"
            aria-valuemin={0}
            aria-valuemax={strength.length}
            aria-valuenow={filledCount}
            className="h-2.5 overflow-hidden rounded-full bg-white/10"
          >
            <div
              style={{ transform: `scaleX(${strength.length ? filledCount / strength.length : 0})` }}
              className="h-full origin-left rounded-full bg-accent [animation:meter-in_900ms_var(--ease-out)_backwards]"
            />
          </div>
          {todo.length > 0 ? (
            <ul className="flex flex-col gap-1">
              {todo.slice(0, 3).map((item) => (
                <li key={item.label}>
                  <Link
                    href="/profile?edit=1"
                    className="flex min-h-11 items-center gap-3 rounded-xl px-2 text-foreground no-underline transition-colors duration-200 hover:bg-white/[0.06]"
                  >
                    <Icon name="plus" className="size-4 text-brand" />
                    {item.add}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="flex items-center gap-2 font-semibold text-brand">
              <Icon name="check" className="size-5" />
              Everything is filled in.
            </p>
          )}
        </Card>
        </Reveal>
      </section>

      {recent.data && recent.data.length > 0 ? (
        <section aria-labelledby="recent-heading" className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-3">
            <Headline id="recent-heading" className="text-2xl font-extrabold">
              Latest updates
            </Headline>
            <Link href="/notifications">All notifications</Link>
          </div>
          <ul className="flex flex-col gap-2">
            {recent.data.map((n) => (
              <Reveal as="li" from="rise" key={n.id} className="flex items-center gap-3 rounded-xl border border-border bg-surface px-4 py-3">
                <span
                  aria-hidden="true"
                  className={`size-2.5 shrink-0 rounded-full ${n.read_at ? "bg-white/20" : "bg-accent"}`}
                />
                <p className="min-w-0 flex-1">
                  {!n.read_at ? <span className="sr-only">Unread: </span> : null}
                  {notificationText(n.kind)}
                </p>
                <span className="shrink-0 text-sm text-muted">{relativeTime(n.created_at)}</span>
              </Reveal>
            ))}
          </ul>
        </section>
      ) : null}

      <EventsAndJobsSection
        events={eventItems}
        jobs={jobItems}
        eventsError={Boolean(events.error)}
        jobsError={Boolean(jobs.error)}
      />
    </>
  );
}

function StepMarker({ done, current }: { done: boolean; current: boolean }) {
  if (done) {
    return (
      <span
        aria-hidden="true"
        className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand text-on-brand"
      >
        <Icon name="check" className="size-5 stroke-[2.5]" />
      </span>
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`flex size-8 shrink-0 items-center justify-center rounded-full border-2 ${current ? "border-brand" : "border-border"}`}
    >
      {current ? <span className="size-3 rounded-full bg-brand" /> : null}
    </span>
  );
}
