import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Alert, EmptyState, Skeleton } from "@/components/ui/feedback";
import { Icon } from "@/components/ui/icons";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentAdmin } from "@/lib/auth/admin";
import { CSE_DIRECTORY_MEMBERS } from "@/lib/directory/cse-sample";
import { CAMPUS_CURATED_EVENTS } from "@/lib/events/curated";
import { type DirectoryMatch, compareWithDirectory } from "@/lib/groups/match";
import { sectionCode } from "@/lib/groups/section";
import { createClient } from "@/lib/supabase/server";
import { relativeTime } from "@/lib/ui/format";
import { DOCUMENT_KIND_LABELS } from "@/lib/verification/claim";

import {
  AdminDashboard,
  type AdminEventItem,
  type AdminGroupItem,
  type AdminGroupMemberItem,
  type AdminGroupRequestItem,
  type AdminJobItem,
  type AdminMemberItem,
} from "./admin-dashboard";
import { DecisionForm } from "./decision-form";

export const metadata: Metadata = { title: "Verification requests" };

// Fixed messages looked up by code, so nothing from the URL is shown as text.
const NOTICES: Record<string, string> = {
  approve: "Request approved. The member is now verified.",
  reject:
    "Request rejected. The member can read your note and send a new request.",
};

const SIGNED_URL_SECONDS = 300;

export default function VerificationRequestsPage({
  searchParams,
}: PageProps<"/admin/verifications">) {
  return (
    <Suspense fallback={<Skeleton className="mx-auto h-96 w-full max-w-7xl rounded-2xl" />}>
      <Queue searchParams={searchParams} />
    </Suspense>
  );
}

async function Queue({
  searchParams,
}: Pick<PageProps<"/admin/verifications">, "searchParams">) {
  const [params, admin] = await Promise.all([searchParams, getCurrentAdmin()]);
  if (!admin) redirect("/dashboard");

  const supabase = await createClient();
  const { data: requests, error } = await supabase
    .from("verification_requests")
    .select(
      "id, created_at, claimed_affiliation, claimed_student_id, claimed_department, claimed_batch, claimed_section_letter, claimed_section_gender, claimed_graduation_year, profiles!verification_requests_user_id_fkey(full_name, verification_status), verification_documents(id, kind, storage_path)",
    )
    .eq("status", "pending")
    .order("created_at", { ascending: true });

  if (error) {
    return <Alert tone="danger">We could not load the requests. Refresh the page to try again.</Alert>;
  }

  // Short-lived links: the files stay private and the links stop working.
  const paths = requests.flatMap((r) =>
    r.verification_documents.map((d) => d.storage_path),
  );
  const { data: signed } = paths.length
    ? await supabase.storage
        .from("verification-documents")
        .createSignedUrls(paths, SIGNED_URL_SECONDS)
    : { data: [] };
  const urlFor = new Map(
    (signed ?? []).map((s) => [s.path, s.signedUrl] as const),
  );

  const studentIds = requests.flatMap((r) => (r.claimed_student_id ? [r.claimed_student_id] : []));
  const { data: directory, error: directoryError } = studentIds.length
    ? await supabase
        .from("student_directory")
        .select("student_id, full_name, batch, section_letter, section_gender")
        .in("student_id", studentIds)
    : { data: [], error: null };
  const directoryRow = new Map((directory ?? []).map((d) => [d.student_id, d] as const));

  const { data: purgeLate, error: purgeError } = await supabase.rpc("purge_is_late");
  if (purgeError) console.error("purge check failed:", purgeError.code);

  // Load members, mentors, claims, jobs, and batch group requests for AdminDashboard tabs.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = supabase as any;
  const [
    { data: allProfiles },
    { data: mentorRows },
    { data: allClaims },
    { data: restrictionRows },
    { data: allJobs },
    { data: allEvents },
    { data: pendingGroupRows },
    { data: activeGroupMemberRows },
    { data: allBatchGroupRows },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, role, affiliation, department, batch, verification_status")
      .order("full_name", { ascending: true })
      .limit(500),
    supabase.from("mentor_profiles").select("id, accepting_requests").eq("accepting_requests", true),
    supabase
      .from("verification_requests")
      .select("user_id, claimed_affiliation, claimed_department, claimed_batch")
      .order("created_at", { ascending: false })
      .limit(500),
    db
      .from("profiles")
      .select("id, restricted_until")
      .not("restricted_until", "is", null)
      .then((res: { data: { id: string; restricted_until: string }[] | null }) => res)
      .catch(() => ({ data: null })),
    supabase
      .from("jobs")
      .select("id, title, company, location, job_type, status")
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("events")
      .select("id, title, type, status, starts_at, place, organiser:profiles!events_organiser_id_fkey(full_name)")
      .order("starts_at", { ascending: false })
      .limit(100),
    db
      .from("batch_group_members")
      .select(
        "id, group_id, user_id, created_at, batch_groups(title, batch, gender, kind), profiles(full_name, batch, department)",
      )
      .eq("status", "pending")
      .order("created_at", { ascending: true }),
    db
      .from("batch_group_members")
      .select(
        "id, group_id, user_id, status, batch_groups(title, batch, gender, kind), profiles(full_name, batch, department)",
      )
      .in("status", ["approved", "rejected"])
      .order("created_at", { ascending: false })
      .limit(150),
    db
      .from("batch_groups")
      .select("id, batch, gender, kind, title")
      .order("batch", { ascending: false })
      .order("gender", { ascending: true }),
  ]);

  const claimByUser = new Map<
    string,
    { affiliation: string | null; department: string | null; batch: string | null }
  >();
  for (const c of allClaims ?? []) {
    if (!claimByUser.has(c.user_id)) {
      claimByUser.set(c.user_id, {
        affiliation: c.claimed_affiliation,
        department: c.claimed_department,
        batch: c.claimed_batch,
      });
    }
  }

  const restrictedUntilByUser = new Map<string, string>();
  for (const r of restrictionRows ?? []) {
    if (r?.id && r?.restricted_until) {
      restrictedUntilByUser.set(String(r.id), String(r.restricted_until));
    }
  }

  const mentorSet = new Set((mentorRows ?? []).map((m) => m.id));
  const dbMembers: AdminMemberItem[] = (allProfiles ?? []).map((p) => {
    const claim = claimByUser.get(p.id);
    const until = restrictedUntilByUser.get(p.id) ?? null;
    const activeRestriction = p.verification_status === "suspended";
    return {
      id: p.id,
      fullName: p.full_name ?? "Member",
      role: p.role,
      affiliation: p.affiliation ?? claim?.affiliation ?? null,
      department: p.department ?? claim?.department ?? null,
      batch: p.batch ?? claim?.batch ?? null,
      verificationStatus: p.verification_status,
      isMentor: mentorSet.has(p.id),
      isRestricted: activeRestriction,
      restrictedUntil: until,
      profileHref: `/members/${p.id}`,
      isDirectorySample: false,
    };
  });

  const existingNames = new Set(dbMembers.map((m) => m.fullName.trim().toLowerCase()));
  const directoryMembers: AdminMemberItem[] = CSE_DIRECTORY_MEMBERS.filter(
    (m) => m.affiliation === "alumni" && !existingNames.has(m.full_name.trim().toLowerCase()),
  ).map((m) => ({
    id: m.id,
    fullName: m.full_name,
    role: "member",
    affiliation: m.affiliation,
    department: m.department,
    batch: m.batch,
    verificationStatus: "verified_alumni",
    isMentor: m.open_to_mentor,
    isRestricted: false,
    restrictedUntil: null,
    profileHref: `/directory/cse/${m.slug}`,
    isDirectorySample: true,
  }));

  const members: AdminMemberItem[] = [...dbMembers, ...directoryMembers];

  const jobs: AdminJobItem[] = (allJobs ?? []).map((j) => ({
    id: j.id,
    title: j.title,
    company: j.company,
    location: j.location,
    jobType: j.job_type,
    status: j.status,
  }));

  const dbEvents: AdminEventItem[] = (allEvents ?? []).map((e) => ({
    id: e.id,
    title: e.title,
    type: e.type,
    status: e.status,
    startsAt: e.starts_at,
    venue: e.place,
    hostName: e.organiser?.full_name ?? "Member",
    isCurated: false,
  }));

  const existingEventTitles = new Set(dbEvents.map((e) => e.title.trim().toLowerCase()));
  const curatedEvents: AdminEventItem[] = CAMPUS_CURATED_EVENTS.filter(
    (ev) => !existingEventTitles.has(ev.title.trim().toLowerCase()),
  ).map((ev) => ({
    id: ev.id,
    title: ev.title,
    type: ev.category,
    status: "approved",
    startsAt: ev.date,
    venue: ev.location,
    hostName: ev.organizer,
    isCurated: true,
  }));

  const events: AdminEventItem[] = [...dbEvents, ...curatedEvents];

  const groupRequests: AdminGroupRequestItem[] = Array.isArray(pendingGroupRows)
    ? pendingGroupRows.map(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (row: any) => ({
          id: String(row.id),
          groupId: String(row.group_id),
          groupTitle: String(row.batch_groups?.title ?? "Batch Group").replace(/Â·/g, "·"),
          batch: String(row.batch_groups?.batch ?? ""),
          gender: String(row.batch_groups?.gender ?? ""),
          kind: String(row.batch_groups?.kind ?? "student"),
          userId: String(row.user_id),
          userName: String(row.profiles?.full_name ?? "Member"),
          userBatch: row.profiles?.batch ? String(row.profiles.batch) : null,
          userDepartment: row.profiles?.department ? String(row.profiles.department) : null,
          createdAt: String(row.created_at ?? ""),
        }),
      )
    : [];

  const groupMembers: AdminGroupMemberItem[] = Array.isArray(activeGroupMemberRows)
    ? activeGroupMemberRows.map(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (row: any) => ({
          id: String(row.id),
          groupId: String(row.group_id),
          groupTitle: String(row.batch_groups?.title ?? "Batch Group").replace(/Â·/g, "·"),
          userId: String(row.user_id),
          userName: String(row.profiles?.full_name ?? "Member"),
          userBatch: row.profiles?.batch ? String(row.profiles.batch) : null,
          userDepartment: row.profiles?.department ? String(row.profiles.department) : null,
          status: row.status === "rejected" ? "muted" : "approved",
        }),
      )
    : [];

  const batchGroups: AdminGroupItem[] = Array.isArray(allBatchGroupRows)
    ? allBatchGroupRows.map(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (g: any) => ({
          id: String(g.id),
          batch: String(g.batch),
          gender: String(g.gender),
          kind: String(g.kind),
          title: String(g.title).replace(/Â·/g, "·"),
        }),
      )
    : [];

  const notice =
    typeof params.done === "string" ? NOTICES[params.done] : undefined;

  return (
    <AdminDashboard
      members={members}
      jobs={jobs}
      events={events}
      groupRequests={groupRequests}
      groupMembers={groupMembers}
      batchGroups={batchGroups}
    >
      <div className="flex flex-col gap-6">
      <PageHeader motif="check"
        title="Verification requests"
        description="Compare each document with the details the member gave. Approve only when they match."
        actions={
          <Badge tone={requests.length > 0 ? "warn" : "neutral"}>{requests.length} waiting</Badge>
        }
      />

      {notice ? <Alert tone="success">{notice}</Alert> : null}
      {purgeLate ? (
        <Alert tone="danger">
          Old ID documents and CVs have not been deleted for two days. Tell whoever looks after the site: the README explains
          what to check, under &quot;Deleting old files&quot;.
        </Alert>
      ) : null}

      <details className="group rounded-2xl border border-border bg-surface" open={requests.length > 0}>
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-5 py-3 font-bold marker:hidden [&::-webkit-details-marker]:hidden">
          Before you approve
          <Icon name="chevron-down" className="size-5 text-muted transition-transform duration-300 group-open:rotate-180" />
        </summary>
        <ul className="faq-answer grid gap-2 px-5 pb-5 text-muted sm:grid-cols-2">
          {[
            "The name on the document matches the name the member gave.",
            "The student ID on the card is the one they typed, and the card is theirs.",
            "The directory's name for that ID is the same person. Spellings may vary.",
            "The document is readable and looks unedited.",
            "A graduate's certificate or transcript shows a graduation year that fits their batch.",
            "If anything is unclear, decline with a note that tells the member exactly what to fix.",
          ].map((line) => (
            <li key={line} className="flex gap-2">
              <Icon name="check" className="mt-1 size-4 shrink-0 text-brand" />
              <span>{line}</span>
            </li>
          ))}
        </ul>
      </details>

      {requests.length === 0 ? (
        <EmptyState icon="shield-check" title="No requests are waiting." description="New ones appear here as members send them." />
      ) : (
        <ul className="flex flex-col gap-4">
          {requests.map((request) => (
            <Card as="li" key={request.id} className="flex flex-col gap-5">
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-3">
                  <Avatar
                    id={request.id}
                    name={request.profiles?.full_name || "Name not given"}
                    size={40}
                  />
                  <h2 className="text-xl font-bold break-words">
                    {request.profiles?.full_name || "Name not given"}
                  </h2>
                </div>
                <p className="text-sm text-muted">Sent {relativeTime(request.created_at)}</p>
                <p className="leading-7">
                  {request.claimed_affiliation === "alumni"
                    ? `Graduate, ${request.claimed_graduation_year}`
                    : "Current student"}
                  {" · "}
                  {request.claimed_department}
                  {" · batch "}
                  {request.claimed_batch}
                </p>
                {request.profiles?.verification_status === "verified_student" ? (
                  <p className="font-semibold text-brand">
                    Already verified as a student. Approving makes them a graduate, who can mentor and post jobs.
                  </p>
                ) : null}
                <p className="text-muted">
                  Student ID{" "}
                  <span className="font-medium text-foreground">
                    {request.claimed_student_id}
                  </span>
                </p>
                <p className="text-muted">
                  Section{" "}
                  <span className="font-medium text-foreground">
                    {request.claimed_section_letter && request.claimed_section_gender
                      ? sectionCode(request.claimed_section_letter, request.claimed_section_gender)
                      : "not given"}
                  </span>
                </p>
                {directoryError ? (
                  <p className="text-sm font-semibold text-danger">
                    The directory could not be checked. Refresh the page before you decide.
                  </p>
                ) : (
                  <DirectoryLine
                    match={compareWithDirectory(
                      {
                        batch: request.claimed_batch,
                        section:
                          request.claimed_section_letter && request.claimed_section_gender
                            ? sectionCode(request.claimed_section_letter, request.claimed_section_gender)
                            : null,
                      },
                      directoryRow.get(request.claimed_student_id ?? ""),
                    )}
                  />
                )}
              </div>

              <DecisionForm
                requestId={request.id}
                name={request.profiles?.full_name || "this member"}
                studentId={request.claimed_student_id ?? "not given"}
                documents={request.verification_documents.map((document) => ({
                  id: document.id,
                  label: DOCUMENT_KIND_LABELS[document.kind],
                  href: urlFor.get(document.storage_path) ?? null,
                }))}
              />
            </Card>
          ))}
        </ul>
      )}

      <Link href="/dashboard" className="back-link">
        <Icon name="arrow-right" className="rotate-180" />
        Back to Home
      </Link>
      </div>
    </AdminDashboard>
  );
}

/** What the official directory says about this student ID. */
function DirectoryLine({ match }: { match: DirectoryMatch }) {
  if (match.kind === "missing") {
    return (
      <p className="text-sm text-muted">Not in the directory. If you approve, their section waits.</p>
    );
  }
  const says = `${match.name}, batch ${match.batch}, section ${match.section}`;
  return match.kind === "match" ? (
    <p className="text-sm font-semibold text-brand">Matches the directory: {says}.</p>
  ) : (
    <p className="text-sm font-semibold text-warn">
      Differs from the directory, which says {says}. If you approve, the directory&apos;s batch and section are used.
    </p>
  );
}
