import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";

import { Portrait } from "@/components/ui/avatar";
import { Badge, Chip } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Alert, Skeleton } from "@/components/ui/feedback";
import { Motif } from "@/components/ui/motif";
import { Icon } from "@/components/ui/icons";
import { getCurrentUser } from "@/lib/auth/session";
import { memberLine, workLine } from "@/lib/directory/format";
import { isGithubUrl, isLinkedInUrl, isPortfolioUrl } from "@/lib/profile/schema";
import { bookableAfter, formatDhaka } from "@/lib/mentorship/time";
import { createClient } from "@/lib/supabase/server";
import { isVerified } from "@/lib/verification/status";

import { ReportLink } from "../../report/report-link";
import { MemberCard, type Member as DirectoryMember } from "../../directory/member-card";

import { AdminPanel } from "./admin-panel";
import { ConnectButton } from "./connect-button";
import { RequestForm } from "./request-form";

export const metadata: Metadata = { title: "Member" };

// Fixed messages looked up by code, so nothing from the URL is shown as text.
const NOTICES: Record<string, string> = {
  suspend: "Suspended. They can read your reason, and the people they were going to meet were told.",
  lift: "The suspension is lifted, and they were told.",
};

export default function MemberPage({ params, searchParams }: PageProps<"/members/[id]">) {
  return (
    <Suspense fallback={<MemberSkeleton />}>
      <Member params={params} searchParams={searchParams} />
    </Suspense>
  );
}

function MemberSkeleton() {
  return (
    <div className="grid gap-10 lg:grid-cols-[20rem_minmax(0,1fr)]">
      <Skeleton className="aspect-[10/11] max-w-56 rounded-tr-[2.75rem] lg:max-w-none" />
      <div className="flex flex-col gap-4">
        <Skeleton className="h-14 w-3/4" />
        <Skeleton className="h-6 w-1/2" />
        <Skeleton className="h-40" />
      </div>
    </div>
  );
}

async function Member({ params, searchParams }: PageProps<"/members/[id]">) {
  const [{ id }, query, user] = await Promise.all([params, searchParams, getCurrentUser()]);
  if (!user) redirect(`/sign-in?next=/members/${encodeURIComponent(id)}`);
  if (!z.uuid().safeParse(id).success) notFound();

  const supabase = await createClient();
  const [{ data: member }, { data: me }] = await Promise.all([
    supabase
      .from("profiles")
      .select(
        "id, full_name, headline, bio, job_title, company, location, industry, department, batch, graduation_year, affiliation, skills, linkedin_url, portfolio_url, github_url, visibility, verification_status, role",
      )
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("profiles")
      .select("verification_status, role")
      .eq("id", user.id)
      .maybeSingle(),
  ]);

  const own = id === user.id;

  const admin = me?.role === "admin";

  // Only verified members browse other members, whatever a row's own
  // visibility says. An admin also opens a hidden member, to suspend them or
  // lift it, and is told that nobody else sees the page.
  if (!own && !admin && (!me || !isVerified(me.verification_status))) redirect("/verify");
  if (!member) notFound();
  const verified = isVerified(member.verification_status);
  const suspended = member.verification_status === "suspended";
  if (own && suspended) redirect("/verify");
  const hidden = member.visibility === "private" || !verified;
  if (!own && !admin && hidden) notFound();
  const notice = admin && typeof query.done === "string" ? NOTICES[query.done] : undefined;
  // The database also constrains this, but a link is only shown if it still
  // passes the same check.
  const linkedin =
    member.linkedin_url && isLinkedInUrl(member.linkedin_url)
      ? member.linkedin_url
      : null;
  const github =
    member.github_url && isGithubUrl(member.github_url) ? member.github_url : null;
  const portfolio =
    member.portfolio_url && isPortfolioUrl(member.portfolio_url)
      ? member.portfolio_url
      : null;
  const work = workLine(member);
  const name = member.full_name || "Name not given";
  const alumni = member.affiliation === "alumni";

  // A graduate's mentor settings and open times, for another verified member to
  // request. Row Level Security already hides a private mentor's slots.
  const { data: mentor } =
    member.affiliation === "alumni" && !hidden && !own
      ? await supabase
          .from("mentor_profiles")
          .select("accepting_requests, expertise_areas, max_sessions_per_week")
          .eq("id", id)
          .maybeSingle()
      : { data: null };
  const { data: slots } = mentor?.accepting_requests
    ? await supabase
        .from("mentor_slots")
        .select("id, starts_at")
        .eq("mentor_id", id)
        .eq("status", "open")
        .gt("starts_at", bookableAfter())
        .order("starts_at")
        .limit(40)
    : { data: null };

  const links = [
    linkedin && { href: linkedin, text: "LinkedIn profile (opens in a new tab)" },
    github && { href: github, text: "GitHub profile (opens in a new tab)" },
    portfolio && { href: portfolio, text: "Portfolio or personal site (opens in a new tab)" },
  ].filter((l): l is { href: string; text: string } => Boolean(l));

  // Others from the same department, so a sparse profile still leads somewhere. The search is the
  // directory's own, so visibility rules apply; the member and the viewer are left out.
  const related: DirectoryMember[] =
    !own && !hidden && member.department
      ? ((
          await supabase.rpc("search_members", {
            p_query: member.department,
            p_limit: 5,
            p_offset: 0,
          })
        ).data ?? [])
          .filter((m) => m.id !== member.id)
          .slice(0, 4)
      : [];

  const glance = [
    ["Status", verified ? (alumni ? "IIUC graduate" : "IIUC student") : suspended ? "Suspended" : "Not verified yet"],
    ["Department", member.department ? member.department.toUpperCase() : null],
    ["Batch", member.batch ? String(member.batch) : null],
    ["Graduated", member.graduation_year ? String(member.graduation_year) : null],
    ["City", member.location],
    ["Industry", member.industry],
  ].filter((row): row is [string, string] => Boolean(row[1]));

  return (
    <div className="grid items-start gap-x-12 gap-y-8 lg:grid-cols-[20rem_minmax(0,1fr)]">
      <div className="flex flex-col gap-4 lg:row-span-2">
        <Portrait id={member.id} name={name} className="max-w-56 lg:max-w-none" />
        {glance.length > 0 ? (
          <Card className="flex flex-col gap-3">
            <h2 className="text-sm font-bold text-muted">At a glance</h2>
            <dl className="cascade flex flex-col gap-3">
              {glance.map(([label, value]) => (
                <div key={label} className="flex items-baseline justify-between gap-4 border-t border-border pt-3 first:border-t-0 first:pt-0">
                  <dt className="text-sm text-muted">{label}</dt>
                  <dd className="text-right font-semibold break-words">{value}</dd>
                </div>
              ))}
            </dl>
          </Card>
        ) : null}
      </div>

      <div className="flex flex-col gap-8 lg:col-start-2">
        {own ? (
          <Alert tone="info">
            This is how other members see your profile. <Link href="/profile">Edit it</Link>
          </Alert>
        ) : null}

        {notice ? <Alert tone="success">{notice}</Alert> : null}
        {!own && hidden ? (
          <Alert tone="info">
            Only admins see this page.{" "}
            {suspended
              ? "This member is suspended."
              : verified
                ? "This member chose to be seen by nobody else."
                : "This member is not verified."}
          </Alert>
        ) : null}

        <header className="flex flex-col gap-3">
          <h1 className="text-4xl leading-[1.05] font-extrabold break-words text-ink sm:text-6xl">
            <span className="slide-title block">{name}</span>
          </h1>
          <Motif name="underline" />
          {member.headline ? <p className="text-xl break-words">{member.headline}</p> : null}
          <div className="flex flex-wrap items-center gap-2">
            {member.role === "admin" ? (
              <Badge tone="accent" icon="shield-check">
                Admin
              </Badge>
            ) : verified ? (
              <>
                <Badge tone={alumni ? "accent" : "ink"}>{alumni ? "Graduate" : "Student"}</Badge>
                <Badge tone="brand" icon="shield-check">
                  Verified
                </Badge>
                {mentor?.accepting_requests ? (
                  <Badge tone="accent">Open to Mentor</Badge>
                ) : null}
                <p className="text-muted">{memberLine(member)}</p>
              </>
            ) : (
              <p className="text-muted">{suspended ? "Suspended" : "Affiliation not verified yet"}</p>
            )}
          </div>
          {!own && member.role !== "admin" ? (
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <ConnectButton targetUserId={member.id} targetName={name} />
              {mentor?.accepting_requests ? (
                <a
                  href="#request-heading"
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-on-brand no-underline transition-opacity hover:opacity-90"
                >
                  <Icon name="calendar" className="size-4" />
                  Request Mentorship
                </a>
              ) : null}
            </div>
          ) : null}
          {work ? (
            <p className="flex items-center gap-2 text-muted">
              <Icon name="building" className="size-4" />
              <span className="break-words">{work}</span>
            </p>
          ) : null}
          {alumni && (member.company || member.job_title || member.industry || member.graduation_year) ? (
            <div className="mt-2 grid gap-3 rounded-2xl border border-border bg-surface p-4 sm:grid-cols-2 lg:grid-cols-4">
              {member.job_title ? (
                <div>
                  <p className="text-xs text-muted">Current Role</p>
                  <p className="mt-0.5 text-sm font-semibold text-ink">{member.job_title}</p>
                </div>
              ) : null}
              {member.company ? (
                <div>
                  <p className="text-xs text-muted">Company / Organization</p>
                  <p className="mt-0.5 text-sm font-semibold text-ink">{member.company}</p>
                </div>
              ) : null}
              {member.industry ? (
                <div>
                  <p className="text-xs text-muted">Industry</p>
                  <p className="mt-0.5 text-sm font-semibold text-ink">{member.industry}</p>
                </div>
              ) : null}
              {member.graduation_year ? (
                <div>
                  <p className="text-xs text-muted">Graduation Year</p>
                  <p className="mt-0.5 text-sm font-semibold text-ink">{member.graduation_year}</p>
                </div>
              ) : null}
            </div>
          ) : null}
        </header>

        {member.bio ? (
          <section aria-labelledby="about-heading" className="flex flex-col gap-3 border-t border-border pt-6">
            <h2 id="about-heading" className="text-2xl font-extrabold">
              About
            </h2>
            <p className="max-w-prose text-lg break-words whitespace-pre-line">{member.bio}</p>
          </section>
        ) : null}

        {member.skills.length > 0 ? (
          <section aria-labelledby="skills-heading" className="flex flex-col gap-4 border-t border-border pt-6">
            <h2 id="skills-heading" className="text-2xl font-extrabold">
              Skills
            </h2>
            <ul className="cascade flex flex-wrap gap-2">
              {member.skills.map((skill) => (
                <li key={skill}>
                  <Chip>{skill}</Chip>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {links.length > 0 ? (
          <section aria-labelledby="links-heading" className="flex flex-col gap-2 border-t border-border pt-6">
            <h2 id="links-heading" className="text-2xl font-extrabold">
              Links
            </h2>
            <ul className="flex flex-col gap-1">
              {links.map((l) => (
                <li key={l.href}>
                  <a
                    href={l.href}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="inline-flex min-h-11 items-center gap-2"
                  >
                    <Icon name="link" className="size-4" />
                    {l.text}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <div className="flex flex-wrap gap-x-6 gap-y-2">
          {own && member.affiliation === "alumni" ? <Link href="/sessions">Manage your mentoring</Link> : null}
          <Link href="/directory">Back to Network</Link>
        </div>
        {!own && !hidden && me && isVerified(me.verification_status) ? <ReportLink kind="member" id={member.id} /> : null}
      </div>

      {mentor ? (
        <section
          aria-labelledby="request-heading"
          className="rounded-2xl border border-border bg-surface p-6 sm:p-8 lg:col-start-2"
        >
          <h2 id="request-heading" className="text-2xl font-extrabold">
            Request a session
          </h2>
          {mentor.accepting_requests && mentor.expertise_areas && mentor.expertise_areas.length > 0 ? (
            <div className="mt-3 flex flex-col gap-2">
              <p className="text-sm font-semibold text-muted">Can help with</p>
              <ul className="flex flex-wrap gap-2">
                {mentor.expertise_areas.map((area) => (
                  <li key={area}>
                    <Chip>{area}</Chip>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {!mentor.accepting_requests ? (
            <p className="mt-2 text-muted">This graduate is not taking requests right now.</p>
          ) : slots && slots.length > 0 ? (
            <>
              <p className="mt-2 text-sm text-muted">
                All times are Bangladesh time. The graduate has 72 hours to answer.
              </p>
              <ul className="mt-4 flex flex-col gap-3">
                {slots.map((slot) => (
                  <li key={slot.id} className="rounded-2xl bg-background p-4">
                    <p className="flex items-center gap-2 font-bold">
                      <Icon name="clock" className="size-4" />
                      {formatDhaka(slot.starts_at)}
                    </p>
                    <details className="mt-2">
                      <summary className="inline-flex min-h-10 cursor-pointer list-none items-center justify-center rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-on-brand transition-opacity hover:opacity-90 marker:hidden [&::-webkit-details-marker]:hidden">
                        Select &amp; Request Mentorship
                      </summary>
                      <div className="mt-3 rounded-xl bg-surface p-4">
                        <RequestForm slotId={slot.id} />
                      </div>
                    </details>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="mt-2 text-muted">No open times right now. Check again soon.</p>
          )}
        </section>
      ) : null}

      {admin && !own && member.role !== "admin" && member.verification_status !== "unverified" ? (
        <AdminPanel userId={member.id} name={name} suspended={suspended} />
      ) : null}

      {related.length > 0 ? (
        <section aria-labelledby="related-heading" className="flex flex-col gap-5 border-t border-border pt-8 lg:col-span-2">
          <h2 id="related-heading" className="text-2xl font-extrabold">
            More from {member.department?.toUpperCase()}
          </h2>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4 lg:gap-x-6">
            {related.map((m) => (
              <MemberCard key={m.id} member={m} />
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
