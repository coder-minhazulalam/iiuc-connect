import Link from "next/link";
import { redirect } from "next/navigation";

import { signOut } from "@/app/(auth)/actions";
import { PushOptInBanner } from "@/components/shell/push-notifier";
import { Portrait } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Alert } from "@/components/ui/feedback";
import { Icon } from "@/components/ui/icons";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentUser } from "@/lib/auth/session";
import { memberLine } from "@/lib/directory/format";
import { sectionLabel } from "@/lib/groups/section";
import { VISIBILITY_LABELS, visibilityOf } from "@/lib/profile/schema";
import { profileStrength } from "@/lib/profile/strength";
import { createClient } from "@/lib/supabase/server";
import { isVerified } from "@/lib/verification/status";

import { MentorshipToggle } from "./mentorship-toggle";
import { ProfileForm } from "./profile-form";
import { ProfileCover, ProfileHighlights } from "./profile-highlights";
import {
  StudentDashboard,
  type DashboardConnectionItem,
  type DashboardEventItem,
  type DashboardMentorshipItem,
} from "./student-dashboard";

export async function ProfileView({
  edit = false,
  saved = false,
}: {
  edit?: boolean;
  saved?: boolean;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in?next=/profile");

  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select(
      "id, full_name, headline, bio, job_title, company, location, industry, skills, linkedin_url, portfolio_url, github_url, visibility, verification_status, role, affiliation, department, batch, graduation_year, updated_at",
    )
    .eq("id", user.id)
    .maybeSingle();

  if (!profile) {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
        <Alert tone="danger">
          We could not load your profile (your session may be from an old or deleted account). Sign out and sign in again.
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
  const verified = profile.role === "admin" || isVerified(profile.verification_status);

  if (edit) {
    return (
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
        <PageHeader
          motif="ring"
          title="Edit your profile"
          description={
            verified
              ? "Your name, department and batch come from your verified details and cannot be changed here."
              : undefined
          }
        />
        <ProfileForm
          key={profile.updated_at}
          nameLocked={verified}
          initial={{
            fullName: profile.full_name,
            headline: profile.headline ?? "",
            bio: profile.bio ?? "",
            jobTitle: profile.job_title ?? "",
            company: profile.company ?? "",
            location: profile.location ?? "",
            industry: profile.industry ?? "",
            skills: profile.skills.join(", "),
            linkedinUrl: profile.linkedin_url ?? "",
            portfolioUrl: profile.portfolio_url ?? "",
            githubUrl: profile.github_url ?? "",
            visibility: visibilityOf(profile.visibility),
          }}
        />
      </div>
    );
  }

  const details = profileStrength(profile);
  const filled = details.filter((d) => d.value);
  const missing = details.filter((d) => !d.value);
  const ratio = filled.length / details.length;
  const graduate = profile.affiliation === "alumni";
  const visibility = VISIBILITY_LABELS[visibilityOf(profile.visibility)];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = supabase as any;
  const [
    { data: groups, error: groupsError },
    { data: mentorRow },
    { data: colleagueRows },
    { data: reqRows },
    { data: connRows },
    { data: rsvpRows },
  ] = await Promise.all([
    verified
      ? supabase.rpc("my_groups").maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    supabase.from("mentor_profiles").select("id, accepting_requests").eq("id", user.id).maybeSingle(),
    verified && profile.company
      ? supabase
          .from("profiles")
          .select("id, full_name, job_title, department, batch")
          .ilike("company", profile.company)
          .in("verification_status", ["verified_alumni", "verified_student", "trusted_member"])
          .limit(20)
      : Promise.resolve({ data: [] }),
    supabase
      .from("mentorship_requests")
      .select(
        "id, status, mentee_id, mentor_id, goal, slot:mentor_slots(starts_at), mentee:profiles!mentorship_requests_mentee_id_fkey(full_name), mentor:profiles!mentorship_requests_mentor_id_fkey(full_name)",
      )
      .or(`mentor_id.eq.${user.id},mentee_id.eq.${user.id}`)
      .order("created_at", { ascending: false })
      .limit(20),
    db
      .from("connections")
      .select("id, requester_id, recipient_id, status")
      .or(`requester_id.eq.${user.id},recipient_id.eq.${user.id}`)
      .in("status", ["pending", "accepted"])
      .order("created_at", { ascending: false })
      .limit(30),
    supabase
      .from("event_attendees")
      .select("state, event:events(id, title, type, starts_at, place)")
      .eq("user_id", user.id)
      .limit(20),
  ]);

  const mentorshipItems: DashboardMentorshipItem[] = (reqRows ?? []).map((r) => {
    const sent = r.mentee_id === user.id;
    return {
      id: r.id,
      direction: sent ? "sent" : "received",
      otherUserId: sent ? r.mentor_id : r.mentee_id,
      otherName: sent
        ? r.mentor?.full_name || "Alumni Mentor"
        : r.mentee?.full_name || "Student",
      status: r.status,
      goal: r.goal,
      startsAt: r.slot?.starts_at ?? null,
    };
  });

  const connList = Array.isArray(connRows)
    ? (connRows as { id: string; requester_id: string; recipient_id: string; status: "pending" | "accepted" | "rejected" }[])
    : [];
  const connOtherIds = Array.from(
    new Set(connList.map((c) => (c.requester_id === user.id ? c.recipient_id : c.requester_id))),
  );
  const { data: connProfiles } =
    connOtherIds.length > 0
      ? await supabase
          .from("profiles")
          .select("id, full_name, affiliation, department, batch, job_title, company")
          .in("id", connOtherIds)
      : { data: [] };
  const connProfileMap = new Map((connProfiles ?? []).map((p) => [p.id, p]));

  const connections: DashboardConnectionItem[] = connList.map((c) => {
    const otherId = c.requester_id === user.id ? c.recipient_id : c.requester_id;
    const p = connProfileMap.get(otherId);
    const meta = [
      p?.affiliation === "alumni" ? "Alumni" : "Student",
      p?.batch ? `Batch ${p.batch}` : null,
      p?.job_title && p?.company ? `${p.job_title} @ ${p.company}` : p?.company ?? null,
    ]
      .filter(Boolean)
      .join(" · ");
    return {
      id: c.id,
      otherUserId: otherId,
      otherName: p?.full_name || "IIUC Member",
      otherMeta: meta,
      status: c.status,
      direction: c.requester_id === user.id ? "outgoing" : "incoming",
    };
  });

  const registeredEvents: DashboardEventItem[] = (rsvpRows ?? [])
    .filter((r) => Boolean(r.event))
    .map((r) => ({
      id: r.event!.id,
      title: r.event!.title,
      type: r.event!.type,
      startsAt: r.event!.starts_at,
      place: r.event!.place,
      state: r.state,
    }));

  const colleagues = (colleagueRows ?? []).map((c) => ({
    id: c.id,
    fullName: c.full_name || "IIUC Member",
    jobTitle: c.job_title,
    department: c.department,
    batch: c.batch,
  }));

  return (
    <StudentDashboard
      role={profile.role}
      affiliation={profile.affiliation}
      mentorshipItems={mentorshipItems}
      connections={connections}
      registeredEvents={registeredEvents}
    >
      <ProfileCover
        department={profile.department}
        batch={profile.batch}
        graduationYear={profile.graduation_year}
        affiliation={profile.role === "admin" ? "admin" : profile.affiliation}
      />
      <div className="grid items-start gap-x-12 gap-y-8 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <Portrait id={profile.id} name={profile.full_name} className="max-w-48 lg:max-w-none" />

        <div className="flex min-w-0 flex-col gap-6">
          {saved ? <Alert tone="success">Profile saved.</Alert> : null}

          <div className="flex flex-col gap-3">
            <PageHeader motif="ring" title={profile.full_name || "Your profile"} />
            {profile.role === "admin" ? (
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="accent" icon="shield-check">
                  Admin
                </Badge>
              </div>
            ) : verified ? (
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="brand" icon="shield-check">
                  Verified
                </Badge>
                {graduate && mentorRow?.accepting_requests ? (
                  <Badge tone="accent">Open to Mentor</Badge>
                ) : null}
                <p className="text-muted">{memberLine(profile)}</p>
              </div>
            ) : (
              <Alert tone="info" title="Others cannot find you yet">
                Other members can find you once your IIUC affiliation is verified.{" "}
                <Link href="/verify">Verify your affiliation</Link>
              </Alert>
            )}
            <div className="flex flex-wrap items-center gap-4">
              <LinkButton href="/profile?edit=1">Edit profile</LinkButton>
              {verified ? (
                <Link href={`/members/${profile.id}`}>See your profile as other members see it</Link>
              ) : null}
            </div>
            {graduate && profile.role !== "admin" ? (
              <MentorshipToggle initialOpen={Boolean(mentorRow?.accepting_requests)} />
            ) : null}
            {profile.role !== "admin" ? <PushOptInBanner /> : null}
          </div>

          <Card className="flex flex-col gap-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-xl font-extrabold">Profile strength</h2>
              <p className="text-sm font-semibold text-muted tabular-nums">
                {filled.length} of {details.length} added
              </p>
            </div>
            <div
              role="progressbar"
              aria-label="Profile strength"
              aria-valuemin={0}
              aria-valuemax={details.length}
              aria-valuenow={filled.length}
              className="h-2.5 overflow-hidden rounded-full bg-white/10"
            >
              <div
                style={{ transform: `scaleX(${ratio})` }}
                className="h-full origin-left rounded-full bg-accent [animation:meter-in_900ms_var(--ease-out)_backwards]"
              />
            </div>
            {missing.length > 0 ? (
              <ul className="cascade grid gap-3 sm:grid-cols-2">
                {missing.slice(0, 6).map((item) => (
                  <Card as="li" key={item.label} interactive padded={false} className="flex items-start gap-3 bg-background p-4">
                    <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full border border-white/25">
                      <Icon name="plus" className="size-4" />
                    </span>
                    <div className="min-w-0">
                      <Link
                        href="/profile?edit=1"
                        className="font-bold text-foreground no-underline after:absolute after:inset-0"
                      >
                        {item.add}
                      </Link>
                      <p className="mt-1 text-sm text-muted">{item.tip}</p>
                    </div>
                  </Card>
                ))}
              </ul>
            ) : (
              <p className="flex items-center gap-2 font-semibold text-brand">
                <Icon name="check" className="size-5" />
                Everything is filled in. Check it still reads well.
              </p>
            )}
          </Card>

          {filled.length > 0 ? (
            <dl className="cascade flex flex-col border-t border-border">
              {filled.map((d) => (
                <div key={d.label} className="grid gap-1 border-b border-border py-4 sm:grid-cols-[10rem_minmax(0,1fr)]">
                  <dt className="text-sm font-semibold text-muted">{d.label}</dt>
                  <dd className="break-words whitespace-pre-line">{d.value}</dd>
                </div>
              ))}
            </dl>
          ) : null}

          {verified ? (
            <ProfileHighlights
              profile={{
                id: profile.id,
                fullName: profile.full_name,
                affiliation: profile.affiliation,
                department: profile.department,
                batch: profile.batch,
                graduationYear: profile.graduation_year,
                jobTitle: profile.job_title,
                company: profile.company,
                location: profile.location,
                industry: profile.industry,
                skills: profile.skills,
                linkedinUrl: profile.linkedin_url,
                githubUrl: profile.github_url,
                portfolioUrl: profile.portfolio_url,
                isMentor: Boolean(mentorRow),
                colleagues,
              }}
            />
          ) : null}

          {verified ? (
            <Card as="section" className="flex flex-col gap-4">
              <div>
                <h2 className="text-xl font-extrabold">Your groups</h2>
                <p className="mt-1 text-sm text-muted">
                  They come from your verified details. Other members cannot see your section here.
                </p>
              </div>
              {groupsError || !groups ? (
                <Alert tone="danger">We could not load your groups. Refresh the page to try again.</Alert>
              ) : (
                <ul className="flex flex-col gap-3">
                  <Group name="CSE community" detail="Every verified member" />
                  {groups.batch ? (
                    <Group name={`Batch ${groups.batch}`} detail="Everyone in your batch" />
                  ) : (
                    <Group name="Batch" detail="Your batch is not set. Ask an admin to add it." waiting />
                  )}
                  {groups.section_letter && groups.section_gender ? (
                    <Group
                      name={sectionLabel(groups.section_letter, groups.section_gender)}
                      detail="Only your section"
                    />
                  ) : groups.section_waiting ? (
                    <Group
                      name="Section"
                      detail="Waiting for confirmation. It opens when the official student list confirms it."
                      waiting
                    />
                  ) : null}
                </ul>
              )}
            </Card>
          ) : null}

          <ul className="cascade grid gap-4 md:grid-cols-3">
            <Card as="li" className="flex flex-col gap-2">
              <Icon name="user" className="size-6 text-brand" />
              <h2 className="text-lg font-bold">Who can find you</h2>
              <p className="font-semibold">{visibility.title}</p>
              <p className="text-sm text-muted">{visibility.detail}</p>
              <Link href="/profile?edit=1" className="mt-auto pt-2 text-sm">
                Change this
              </Link>
            </Card>
            <Card as="li" className="flex flex-col gap-2">
              <Icon name="shield-check" className="size-6 text-brand" />
              <h2 className="text-lg font-bold">Verification</h2>
              <p className="font-semibold">{verified ? "Verified" : "Not verified yet"}</p>
              <p className="text-sm text-muted">
                {verified
                  ? "Your name, department and batch come from your verified details."
                  : "Send your details and a document, and an admin will check them."}
              </p>
              <Link href="/verify" className="mt-auto pt-2 text-sm">
                {verified ? "See your verification" : "Verify your affiliation"}
              </Link>
            </Card>
            <Card as="li" className="flex flex-col gap-2">
              <Icon name="calendar" className="size-6 text-brand" />
              <h2 className="text-lg font-bold">Mentoring</h2>
              <p className="font-semibold">{!verified ? "After verification" : graduate ? "Offer your time" : "Ask for advice"}</p>
              <p className="text-sm text-muted">
                {!verified
                  ? "Mentoring opens once you are verified."
                  : graduate
                    ? "Set weekly time windows so students can ask for a session."
                    : "Pick a graduate marked Open to mentor and ask for 15, 20 or 30 minutes."}
              </p>
              <Link
                href={!verified ? "/verify" : graduate ? "/sessions" : "/directory"}
                className="mt-auto pt-2 text-sm"
              >
                {!verified ? "Verify first" : graduate ? "Open Mentoring" : "Find a mentor"}
              </Link>
            </Card>
          </ul>
          <p className="border-t border-border pt-6 text-sm">
            <Link href="/profile/delete">Delete your account</Link>
          </p>
        </div>
      </div>
    </StudentDashboard>
  );
}

function Group({ name, detail, waiting = false }: { name: string; detail: string; waiting?: boolean }) {
  return (
    <li className="flex items-start gap-3">
      <Icon name={waiting ? "clock" : "users"} className={`mt-1 size-5 shrink-0 ${waiting ? "text-muted" : "text-brand"}`} />
      <div className="min-w-0">
        <p className="font-semibold">{name}</p>
        <p className="text-sm text-muted">{detail}</p>
      </div>
    </li>
  );
}
