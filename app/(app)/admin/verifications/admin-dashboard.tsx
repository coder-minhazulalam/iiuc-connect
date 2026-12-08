"use client";

import Link from "next/link";
import { useState, useTransition, type ReactNode } from "react";

import { signOut } from "@/app/(auth)/actions";
import { Icon, type IconName } from "@/components/ui/icons";
import { cn } from "@/lib/ui/cn";
import { isVerified } from "@/lib/verification/status";

import {
  adminDecideEvent,
  adminDeleteEvent,
  approveMemberDirect,
  decideGroupMember,
  deleteMemberByAdmin,
  moderateGroupMember,
  toggleJobStatus,
  toggleUserRestriction,
} from "./actions";

export type AdminMemberItem = {
  id: string;
  fullName: string;
  role: string;
  affiliation: string | null;
  department: string | null;
  batch: string | null;
  verificationStatus: string;
  isMentor: boolean;
  isRestricted: boolean;
  restrictedUntil?: string | null;
  profileHref?: string;
  isDirectorySample?: boolean;
};

export type AdminJobItem = {
  id: string;
  title: string;
  company: string;
  location: string | null;
  jobType: string;
  status: string;
};

export type AdminEventItem = {
  id: string;
  title: string;
  type: string;
  status: string;
  startsAt: string;
  venue: string | null;
  hostName: string;
  isCurated?: boolean;
};

export type AdminGroupRequestItem = {
  id: string;
  groupId: string;
  groupTitle: string;
  batch: string;
  gender: string;
  kind: string;
  userId: string;
  userName: string;
  userBatch: string | null;
  userDepartment: string | null;
  createdAt: string;
};

export type AdminGroupMemberItem = {
  id: string;
  groupId: string;
  groupTitle: string;
  userId: string;
  userName: string;
  userBatch: string | null;
  userDepartment: string | null;
  status: "approved" | "muted";
};

export type AdminGroupItem = {
  id: string;
  batch: string;
  gender: string;
  kind: string;
  title: string;
};

type AdminSectionId =
  | "verification"
  | "users"
  | "moderation"
  | "groups"
  | "departments"
  | "oversight"
  | "stats"
  | "audit";

type AdminSection = {
  id: AdminSectionId;
  label: string;
  subtitle: string;
  icon: IconName;
  href?: string;
  cta?: string;
  highlights?: string[];
};

const ADMIN_SECTIONS: AdminSection[] = [
  {
    id: "verification",
    label: "User Verification",
    subtitle: "Review · Approve / Reject",
    icon: "shield-check",
  },
  {
    id: "users",
    label: "User Management",
    subtitle: "Search · Edit · Disable",
    icon: "users",
    href: "/Network",
    cta: "Open Member Directory",
    highlights: [
      "Search verified and pending IIUC members by name, department, or batch",
      "Inspect member profiles and verification status",
      "Manage account roles and access via database policies",
    ],
  },
  {
    id: "moderation",
    label: "Content Moderation",
    subtitle: "Reports · Remove / Restore",
    icon: "alert",
    href: "/admin/reports",
    cta: "Open Reports Queue",
    highlights: [
      "Monitor job postings, mentorship listings, and member reports",
      "Review flagged content and take remove or restore actions",
      "Keep IIUC Connect safe and authentic for students and alumni",
    ],
  },
  {
    id: "groups",
    label: "Message Groups",
    subtitle: "Male / Female group handling",
    icon: "message",
    highlights: [
      "Manage separate Male Campus and Female Zone community message groups",
      "Assign group moderators, toggle posting permissions, and review group reports",
      "Ensure safe, verified-only access matching IIUC campus guidelines",
    ],
  },
  {
    id: "departments",
    label: "Department / Batch",
    subtitle: "Manage academic units & batches",
    icon: "home",
    href: "/admin/directory",
    cta: "Open Student Directory",
    highlights: [
      "Upload official student lists (CSV) for automatic batch and section matching",
      "Departments covered: CSE, EEE, ETE, BBA, Law, Pharmacy, Economics, ELL",
      "Batch numbers and graduation years are locked after admin approval",
    ],
  },
  {
    id: "oversight",
    label: "Opportunity / Events",
    subtitle: "Jobs & Campus Event Oversight",
    icon: "calendar",
    href: "/admin/events",
    cta: "Approve / Reject Events",
    highlights: [
      "Approve or reject student and alumni-submitted campus events",
      "Oversee alumni-posted jobs, internships, and participant capacity",
      "Ensure all opportunities meet IIUC community standards",
    ],
  },
  {
    id: "stats",
    label: "Platform Statistics",
    subtitle: "Growth, Mentorship & Jobs",
    icon: "briefcase",
    href: "/dashboard",
    cta: "View Home Overview",
    highlights: [
      "Track verified students, alumni, and active mentors",
      "Monitor open job postings and mentorship session bookings",
      "Review verification queue throughput and response times",
    ],
  },
  {
    id: "audit",
    label: "Audit / Activity",
    subtitle: "Append-only security & review log",
    icon: "clock",
    href: "/notifications",
    cta: "View Activity",
    highlights: [
      "Every verification decision writes an immutable row to verification_events",
      "Actor ID, timestamp, and review notes are preserved for thesis audit",
      "Uploaded evidence documents are automatically purged after retention",
    ],
  },
];

export function AdminDashboard({
  children,
  members = [],
  jobs = [],
  events = [],
  groupRequests = [],
  groupMembers = [],
  batchGroups = [],
}: {
  children: ReactNode;
  members?: AdminMemberItem[];
  jobs?: AdminJobItem[];
  events?: AdminEventItem[];
  groupRequests?: AdminGroupRequestItem[];
  groupMembers?: AdminGroupMemberItem[];
  batchGroups?: AdminGroupItem[];
}) {
  const [active, setActive] = useState<AdminSectionId>("verification");
  const [maleGroupActive, setMaleGroupActive] = useState(true);
  const [femaleGroupActive, setFemaleGroupActive] = useState(true);
  const [groupToggleMap, setGroupToggleMap] = useState<Record<string, boolean>>({});
  const [groupFilterSearch, setGroupFilterSearch] = useState("");
  const [groupMemberStatusMap, setGroupMemberStatusMap] = useState<Record<string, "approved" | "muted" | "removed">>({});
  const [memberFilter, setMemberFilter] = useState<
    "all" | "verified" | "mentors" | "alumni" | "students" | "restricted"
  >("all");
  const [memberSearch, setMemberSearch] = useState("");
  const [restrictedMap, setRestrictedMap] = useState<Record<string, boolean>>({});
  const [restrictedUntilMap, setRestrictedUntilMap] = useState<Record<string, string | null>>({});
  const [deletedMemberIds, setDeletedMemberIds] = useState<Record<string, boolean>>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [verifiedMap, setVerifiedMap] = useState<Record<string, string>>({});
  const [actionError, setActionError] = useState<string | null>(null);
  const [jobStatusMap, setJobStatusMap] = useState<Record<string, string>>({});
  const [eventStatusMap, setEventStatusMap] = useState<Record<string, string>>({});
  const [deletedEventIds, setDeletedEventIds] = useState<Record<string, boolean>>({});
  const [eventFilter, setEventFilter] = useState<"all" | "waiting" | "approved" | "rejected">("all");
  const [groupDecisionMap, setGroupDecisionMap] = useState<Record<string, "approved" | "rejected">>({});
  const [isPending, startTransition] = useTransition();
  const current = ADMIN_SECTIONS.find((s) => s.id === active) ?? ADMIN_SECTIONS[0]!;

  const activeMembersList = members.filter((m) => !deletedMemberIds[m.id]);

  const memberCounts = {
    all: activeMembersList.length,
    verified: activeMembersList.filter((m) => {
      const status = verifiedMap[m.id] ?? m.verificationStatus;
      return m.role === "admin" || isVerified(status as Parameters<typeof isVerified>[0]);
    }).length,
    mentors: activeMembersList.filter((m) => m.isMentor).length,
    alumni: activeMembersList.filter((m) => m.affiliation === "alumni").length,
    students: activeMembersList.filter((m) => m.affiliation === "student").length,
    restricted: activeMembersList.filter((m) => restrictedMap[m.id] ?? m.isRestricted).length,
  };

  const filteredMembers = activeMembersList.filter((m) => {
    const restricted = restrictedMap[m.id] ?? m.isRestricted;
    const effectiveStatus = verifiedMap[m.id] ?? m.verificationStatus;
    const memberVerified =
      m.role === "admin" || isVerified(effectiveStatus as Parameters<typeof isVerified>[0]);
    if (memberFilter === "verified" && !memberVerified) return false;
    if (memberFilter === "mentors" && !m.isMentor) return false;
    if (memberFilter === "alumni" && m.affiliation !== "alumni") return false;
    if (memberFilter === "students" && m.affiliation !== "student") return false;
    if (memberFilter === "restricted" && !restricted) return false;
    if (memberSearch.trim()) {
      const q = memberSearch.toLowerCase();
      return (
        m.fullName.toLowerCase().includes(q) ||
        (m.department ?? "").toLowerCase().includes(q) ||
        (m.batch ?? "").toLowerCase().includes(q) ||
        (m.affiliation ?? "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handleToggleRestrict = (
    userId: string,
    currentRestricted: boolean,
    isSample?: boolean,
  ) => {
    setActionError(null);
    const next = !currentRestricted;
    setRestrictedMap((prev) => ({ ...prev, [userId]: next }));
    if (isSample) {
      setRestrictedUntilMap((prev) => ({
        ...prev,
        [userId]: next ? new Date(Date.now() + 3 * 86_400_000).toISOString() : null,
      }));
      return;
    }
    startTransition(async () => {
      const res = await toggleUserRestriction(userId, next);
      if (!res.ok) {
        setRestrictedMap((prev) => ({ ...prev, [userId]: currentRestricted }));
        setActionError(res.error ?? "Could not update restriction.");
      } else {
        setRestrictedUntilMap((prev) => ({
          ...prev,
          [userId]: res.restrictedUntil ?? null,
        }));
      }
    });
  };

  const handleDeleteMember = (userId: string, isSample?: boolean) => {
    setActionError(null);
    setConfirmDeleteId(null);
    if (isSample) {
      setDeletedMemberIds((prev) => ({ ...prev, [userId]: true }));
      return;
    }
    startTransition(async () => {
      const res = await deleteMemberByAdmin(userId);
      if (!res.ok) {
        setActionError(res.error ?? "Could not delete member.");
      } else {
        setDeletedMemberIds((prev) => ({ ...prev, [userId]: true }));
      }
    });
  };

  const handleToggleJob = (jobId: string, currentStatus: string) => {
    const next = currentStatus === "active" ? "closed" : "active";
    setJobStatusMap((prev) => ({ ...prev, [jobId]: next }));
    startTransition(async () => {
      await toggleJobStatus(jobId, next);
    });
  };

  const handleEventDecision = (
    eventId: string,
    decision: "approved" | "rejected",
    isCurated?: boolean,
  ) => {
    setActionError(null);
    setEventStatusMap((prev) => ({ ...prev, [eventId]: decision }));
    if (isCurated) return;
    startTransition(async () => {
      const res = await adminDecideEvent(eventId, decision);
      if (!res.ok) {
        setActionError(res.error ?? "Could not update event.");
      }
    });
  };

  const handleEventDelete = (eventId: string, isCurated?: boolean) => {
    setActionError(null);
    if (isCurated) {
      setDeletedEventIds((prev) => ({ ...prev, [eventId]: true }));
      return;
    }
    startTransition(async () => {
      const res = await adminDeleteEvent(eventId);
      if (!res.ok) {
        setActionError(res.error ?? "Could not delete event.");
      } else {
        setDeletedEventIds((prev) => ({ ...prev, [eventId]: true }));
      }
    });
  };

  const handleGroupDecision = (memberId: string, decision: "approved" | "rejected") => {
    setGroupDecisionMap((prev) => ({ ...prev, [memberId]: decision }));
    startTransition(async () => {
      await decideGroupMember(memberId, decision);
    });
  };

  const handleGroupMemberModerate = (
    memberId: string,
    action: "mute" | "unmute" | "remove",
  ) => {
    setGroupMemberStatusMap((prev) => ({
      ...prev,
      [memberId]: action === "remove" ? "removed" : action === "mute" ? "muted" : "approved",
    }));
    startTransition(async () => {
      await moderateGroupMember(memberId, action);
    });
  };

  const handleToggleAllGroups = (activeNext: boolean) => {
    setMaleGroupActive(activeNext);
    setFemaleGroupActive(activeNext);
    const nextMap: Record<string, boolean> = {};
    for (const g of batchGroups) nextMap[g.id] = activeNext;
    setGroupToggleMap(nextMap);
  };

  const handleApproveMember = (userId: string, affiliation: "student" | "alumni") => {
    setActionError(null);
    const nextStatus = affiliation === "alumni" ? "verified_alumni" : "verified_student";
    setVerifiedMap((prev) => ({ ...prev, [userId]: nextStatus }));
    startTransition(async () => {
      const res = await approveMemberDirect(userId, affiliation);
      if (!res.ok) {
        setVerifiedMap((prev) => {
          const copy = { ...prev };
          delete copy[userId];
          return copy;
        });
        setActionError(res.error ?? "Could not approve member.");
      }
    });
  };

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 lg:flex-row lg:items-start lg:gap-8">
      {/* Left Glassmorphism Admin Sidebar */}
      <aside
        aria-label="Admin Dashboard"
        className="w-full shrink-0 rounded-3xl border border-white/20 bg-forest-deep/75 p-4 shadow-lift backdrop-blur-2xl backdrop-saturate-150 lg:sticky lg:top-24 lg:w-72"
      >
        <div className="mb-3 flex items-center justify-between border-b border-white/10 px-2 pb-3">
          <div>
            <p className="text-xs font-bold tracking-widest text-accent uppercase">Admin</p>
            <h2 className="text-lg font-extrabold tracking-tight text-white">Dashboard</h2>
          </div>
          <span className="size-2.5 rounded-full bg-accent animate-pulse" aria-hidden="true" />
        </div>

        <nav className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:flex lg:flex-col lg:gap-1.5">
          {ADMIN_SECTIONS.map((item) => {
            const isSelected = item.id === active;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActive(item.id)}
                className={cn(
                  "group flex shrink-0 cursor-pointer items-center gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition-all duration-200 lg:w-full",
                  isSelected
                    ? "border-accent/50 bg-accent/15 text-white shadow-[0_0_20px_rgba(34,197,94,0.15)]"
                    : "border-transparent bg-transparent text-muted hover:border-white/10 hover:bg-white/5 hover:text-white",
                )}
              >
                <span
                  className={cn(
                    "flex size-8 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105",
                    isSelected ? "bg-accent text-on-brand" : "bg-white/10 text-muted group-hover:text-white",
                  )}
                >
                  <Icon name={item.icon} className="size-4" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-bold">{item.label}</span>
                  <span className="hidden truncate text-[11px] text-muted lg:block">{item.subtitle}</span>
                </span>
              </button>
            );
          })}
        </nav>

        <div className="mt-3 border-t border-white/10 pt-3">
          <form action={signOut}>
            <button
              type="submit"
              className="flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-white/25 bg-linear-to-br from-white/15 via-white/5 to-transparent px-3 text-xs font-bold text-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.25)] backdrop-blur-md transition-all duration-200 hover:border-danger/50 hover:from-danger/25 hover:text-danger"
            >
              <Icon name="logout" className="size-4" />
              <span>Sign out</span>
            </button>
          </form>
        </div>
      </aside>

      {/* Right Main Panel */}
      <div className="min-w-0 flex-1">
        {active === "verification" ? (
          <div>{children}</div>
        ) : (
          <div
            key={current.id}
            className="flex flex-col gap-6 rounded-3xl border border-white/20 bg-forest-deep/70 p-6 shadow-lift backdrop-blur-2xl sm:p-8"
          >
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-5">
              <div className="flex items-center gap-4">
                <span className="flex size-12 items-center justify-center rounded-2xl bg-accent/20 text-accent">
                  <Icon name={current.icon} className="size-6" />
                </span>
                <div>
                  <h2 className="text-2xl font-extrabold text-white">{current.label}</h2>
                  <p className="mt-0.5 text-sm text-muted">{current.subtitle}</p>
                </div>
              </div>
            </div>

            {current.id === "users" ? (
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <input
                    type="search"
                    value={memberSearch}
                    onChange={(e) => setMemberSearch(e.target.value)}
                    placeholder="Search name, department, batch..."
                    className="min-h-10 w-full rounded-full border border-white/20 bg-white/5 px-4 text-sm text-white placeholder:text-muted focus:border-accent focus:outline-none sm:max-w-xs"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: "all", label: `All (${memberCounts.all})` },
                        { id: "verified", label: `Verified (${memberCounts.verified})` },
                        { id: "mentors", label: `Mentors (${memberCounts.mentors})` },
                        { id: "alumni", label: `Alumni (${memberCounts.alumni})` },
                        { id: "students", label: `Students (${memberCounts.students})` },
                        { id: "restricted", label: `Restricted (${memberCounts.restricted})` },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setMemberFilter(tab.id)}
                        className={cn(
                          "cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
                          memberFilter === tab.id
                            ? "border-accent bg-accent text-on-brand"
                            : "border-white/15 bg-white/5 text-muted hover:text-white",
                        )}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex max-h-[28rem] flex-col gap-2.5 overflow-y-auto pr-1">
                  {actionError ? (
                    <p className="rounded-xl border border-danger/40 bg-danger/10 p-3 text-xs text-danger">
                      {actionError}
                    </p>
                  ) : null}
                  {filteredMembers.length === 0 ? (
                    <p className="rounded-2xl border border-white/10 bg-white/5 p-4 text-sm text-muted">
                      No members match this filter.
                    </p>
                  ) : (
                    filteredMembers.map((m) => {
                      const restricted = restrictedMap[m.id] ?? m.isRestricted;
                      const until =
                        restrictedUntilMap[m.id] !== undefined
                          ? restrictedUntilMap[m.id]
                          : m.restrictedUntil ?? null;
                      const effectiveStatus = verifiedMap[m.id] ?? m.verificationStatus;
                      const memberVerified =
                        m.role === "admin" ||
                        isVerified(effectiveStatus as Parameters<typeof isVerified>[0]);
                      const confirmingDelete = confirmDeleteId === m.id;
                      return (
                        <div
                          key={m.id}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 p-4"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="truncate font-bold text-white">{m.fullName}</p>
                              {m.role === "admin" ? (
                                <span className="rounded-full bg-accent/20 px-2 py-0.5 text-[11px] font-semibold text-accent">
                                  Admin
                                </span>
                              ) : m.affiliation ? (
                                <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-semibold capitalize text-white/90">
                                  {m.affiliation}
                                </span>
                              ) : null}
                              {m.role === "admin" ? null : memberVerified ? (
                                <span className="rounded-full bg-accent/20 px-2 py-0.5 text-[11px] font-semibold text-accent">
                                  Verified
                                </span>
                              ) : effectiveStatus === "pending_review" ? (
                                <span className="rounded-full bg-warn/20 px-2 py-0.5 text-[11px] font-semibold text-warn">
                                  Pending
                                </span>
                              ) : (
                                <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-muted">
                                  Registered
                                </span>
                              )}
                              {m.role !== "admin" && m.isMentor ? (
                                <span className="rounded-full bg-accent/20 px-2 py-0.5 text-[11px] font-semibold text-accent">
                                  Mentor
                                </span>
                              ) : null}
                              {restricted ? (
                                <span className="rounded-full bg-danger/20 px-2 py-0.5 text-[11px] font-semibold text-danger">
                                  {until
                                    ? `Restricted until ${new Date(until).toLocaleDateString()}`
                                    : "Restricted (3d)"}
                                </span>
                              ) : null}
                            </div>
                            <p className="mt-0.5 text-xs text-muted">
                              {[m.role === "admin" ? "Admin" : m.affiliation ?? m.role, m.department, m.batch ? `Batch ${m.batch}` : null]
                                .filter(Boolean)
                                .join(" · ")}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            {!memberVerified ? (
                              <>
                                <button
                                  type="button"
                                  disabled={isPending}
                                  onClick={() => handleApproveMember(m.id, "student")}
                                  className="cursor-pointer rounded-full border border-accent/40 bg-accent/15 px-3 py-1.5 text-xs font-semibold text-accent hover:bg-accent/25 disabled:opacity-50"
                                >
                                  Approve Student
                                </button>
                                <button
                                  type="button"
                                  disabled={isPending}
                                  onClick={() => handleApproveMember(m.id, "alumni")}
                                  className="cursor-pointer rounded-full border border-accent/40 bg-accent/15 px-3 py-1.5 text-xs font-semibold text-accent hover:bg-accent/25 disabled:opacity-50"
                                >
                                  Approve Alumni
                                </button>
                              </>
                            ) : null}
                            <Link
                              href={m.profileHref ?? `/members/${m.id}`}
                              className="rounded-full border border-white/20 px-3 py-1.5 text-xs font-semibold text-white no-underline hover:bg-white/10"
                            >
                              View Profile
                            </Link>
                            {m.role !== "admin" ? (
                              <>
                                <button
                                  type="button"
                                  disabled={isPending}
                                  onClick={() =>
                                    handleToggleRestrict(m.id, restricted, m.isDirectorySample)
                                  }
                                  className={cn(
                                    "cursor-pointer rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors",
                                    restricted
                                      ? "border-accent/40 bg-accent/15 text-accent hover:bg-accent/25"
                                      : "border-warn/40 bg-warn/15 text-warn hover:bg-warn/25",
                                  )}
                                >
                                  {restricted ? "Unrestrict" : "Restrict (3d)"}
                                </button>
                                {confirmingDelete ? (
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      disabled={isPending}
                                      onClick={() =>
                                        handleDeleteMember(m.id, m.isDirectorySample)
                                      }
                                      className="cursor-pointer rounded-full border border-danger/60 bg-danger/25 px-3 py-1.5 text-xs font-bold text-danger hover:bg-danger/35 disabled:opacity-50"
                                    >
                                      Confirm Delete
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isPending}
                                      onClick={() => setConfirmDeleteId(null)}
                                      className="cursor-pointer rounded-full border border-white/20 px-2.5 py-1.5 text-xs font-semibold text-muted hover:text-white"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={isPending}
                                    onClick={() => setConfirmDeleteId(m.id)}
                                    className="cursor-pointer rounded-full border border-danger/40 bg-danger/15 px-3 py-1.5 text-xs font-semibold text-danger hover:bg-danger/25 disabled:opacity-50"
                                  >
                                    Delete
                                  </button>
                                )}
                              </>
                            ) : null}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            ) : null}

            {current.id === "oversight" ? (
              <div className="flex flex-col gap-4">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: "all", label: `All (${events.filter((e) => !deletedEventIds[e.id]).length})` },
                      {
                        id: "waiting",
                        label: `Waiting (${events.filter((e) => !deletedEventIds[e.id] && (eventStatusMap[e.id] ?? e.status) === "waiting").length})`,
                      },
                      {
                        id: "approved",
                        label: `Approved (${events.filter((e) => !deletedEventIds[e.id] && (eventStatusMap[e.id] ?? e.status) === "approved").length})`,
                      },
                      {
                        id: "rejected",
                        label: `Rejected (${events.filter((e) => !deletedEventIds[e.id] && (eventStatusMap[e.id] ?? e.status) === "rejected").length})`,
                      },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setEventFilter(tab.id)}
                      className={cn(
                        "cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
                        eventFilter === tab.id
                          ? "border-accent bg-accent text-on-brand"
                          : "border-white/15 bg-white/5 text-muted hover:text-white",
                      )}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="flex max-h-[28rem] flex-col gap-2.5 overflow-y-auto pr-1">
                  {(() => {
                    const visibleEvents = events.filter((ev) => {
                      if (deletedEventIds[ev.id]) return false;
                      const st = eventStatusMap[ev.id] ?? ev.status;
                      if (eventFilter !== "all" && st !== eventFilter) return false;
                      return true;
                    });
                    if (visibleEvents.length === 0) {
                      return (
                        <p className="rounded-2xl border border-white/10 bg-white/5 p-4 text-sm text-muted">
                          No events match this filter.
                        </p>
                      );
                    }
                    return visibleEvents.map((ev) => {
                      const st = eventStatusMap[ev.id] ?? ev.status;
                      return (
                        <div
                          key={ev.id}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 p-4"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="truncate font-bold text-white">{ev.title}</p>
                              <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-semibold capitalize text-white/90">
                                {ev.type}
                              </span>
                              <span
                                className={cn(
                                  "rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize",
                                  st === "approved"
                                    ? "bg-accent/20 text-accent"
                                    : st === "waiting"
                                      ? "bg-warn/20 text-warn"
                                      : "bg-danger/20 text-danger",
                                )}
                              >
                                {st}
                              </span>
                            </div>
                            <p className="mt-0.5 text-xs text-muted">
                              {[
                                ev.hostName ? `Host: ${ev.hostName}` : null,
                                ev.venue ?? null,
                                ev.isCurated
                                  ? ev.startsAt
                                  : new Date(ev.startsAt).toLocaleDateString(),
                              ]
                                .filter(Boolean)
                                .join(" · ")}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <Link
                              href={ev.isCurated ? "/campusLife" : `/events/${ev.id}`}
                              className="rounded-full border border-white/20 px-3 py-1.5 text-xs font-semibold text-white no-underline hover:bg-white/10"
                            >
                              View
                            </Link>
                            {st !== "approved" ? (
                              <button
                                type="button"
                                disabled={isPending}
                                onClick={() =>
                                  handleEventDecision(ev.id, "approved", ev.isCurated)
                                }
                                className="cursor-pointer rounded-full border border-accent/40 bg-accent/15 px-3 py-1.5 text-xs font-semibold text-accent hover:bg-accent/25 disabled:opacity-50"
                              >
                                Approve
                              </button>
                            ) : null}
                            {st !== "rejected" ? (
                              <button
                                type="button"
                                disabled={isPending}
                                onClick={() =>
                                  handleEventDecision(ev.id, "rejected", ev.isCurated)
                                }
                                className="cursor-pointer rounded-full border border-warn/40 bg-warn/15 px-3 py-1.5 text-xs font-semibold text-warn hover:bg-warn/25 disabled:opacity-50"
                              >
                                Reject
                              </button>
                            ) : null}
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() => handleEventDelete(ev.id, ev.isCurated)}
                              className="cursor-pointer rounded-full border border-danger/40 bg-danger/15 px-3 py-1.5 text-xs font-semibold text-danger hover:bg-danger/25 disabled:opacity-50"
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>
              </div>
            ) : null}

            {current.id === "moderation" ? (
              <div className="flex max-h-96 flex-col gap-2.5 overflow-y-auto pr-1">
                {jobs.length === 0 ? (
                  <p className="rounded-2xl border border-white/10 bg-white/5 p-4 text-sm text-muted">
                    No job posts found.
                  </p>
                ) : (
                  jobs.map((job) => {
                    const status = jobStatusMap[job.id] ?? job.status;
                    const isActive = status === "active";
                    return (
                      <div
                        key={job.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 p-4"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="truncate font-bold text-white">{job.title}</p>
                            <span
                              className={cn(
                                "rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize",
                                isActive ? "bg-accent/20 text-accent" : "bg-white/10 text-muted",
                              )}
                            >
                              {status}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-muted">
                            {[job.company, job.location, job.jobType].filter(Boolean).join(" · ")}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Link
                            href={`/jobs/${job.id}`}
                            className="rounded-full border border-white/20 px-3 py-1.5 text-xs font-semibold text-white no-underline hover:bg-white/10"
                          >
                            View Job
                          </Link>
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleToggleJob(job.id, status)}
                            className={cn(
                              "cursor-pointer rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors",
                              isActive
                                ? "border-danger/40 bg-danger/15 text-danger hover:bg-danger/25"
                                : "border-accent/40 bg-accent/15 text-accent hover:bg-accent/25",
                            )}
                          >
                            {isActive ? "Close Post" : "Reopen"}
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            ) : null}

            {current.id === "groups" ? (
              <div className="flex flex-col gap-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="flex flex-col justify-between gap-4 rounded-2xl border border-white/15 bg-white/5 p-5">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-base font-bold text-white">Male Campus Group</h3>
                        <span
                          className={cn(
                            "rounded-full px-2.5 py-0.5 text-xs font-semibold",
                            maleGroupActive ? "bg-accent/20 text-accent" : "bg-white/10 text-muted",
                          )}
                        >
                          {maleGroupActive ? "Active" : "Paused"}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs text-muted">
                        Verified male students (55–65) &amp; alumni (40–54)
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setMaleGroupActive((v) => !v)}
                      className="button min-h-10 rounded-full border border-white/20 bg-white/10 px-4 text-xs font-semibold text-white hover:bg-white/15"
                    >
                      {maleGroupActive ? "Pause Group Posting" : "Activate Group"}
                    </button>
                  </div>

                  <div className="flex flex-col justify-between gap-4 rounded-2xl border border-white/15 bg-white/5 p-5">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-base font-bold text-white">Female Zone Group</h3>
                        <span
                          className={cn(
                            "rounded-full px-2.5 py-0.5 text-xs font-semibold",
                            femaleGroupActive ? "bg-accent/20 text-accent" : "bg-white/10 text-muted",
                          )}
                        >
                          {femaleGroupActive ? "Active" : "Paused"}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs text-muted">
                        Verified female students (55–65) &amp; alumni (40–54)
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setFemaleGroupActive((v) => !v)}
                      className="button min-h-10 rounded-full border border-white/20 bg-white/10 px-4 text-xs font-semibold text-white hover:bg-white/15"
                    >
                      {femaleGroupActive ? "Pause Group Posting" : "Activate Group"}
                    </button>
                  </div>
                </div>

                <div className="flex flex-col gap-3 rounded-2xl border border-white/15 bg-white/5 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-base font-bold text-white">
                        Pending Batch Group Join Requests ({groupRequests.length})
                      </h3>
                      <p className="text-xs text-muted">
                        Approve verified members to unlock Messenger chat in their batch group.
                      </p>
                    </div>
                    <Link
                      href="/messages"
                      className="rounded-full border border-white/20 px-3 py-1.5 text-xs font-semibold text-white no-underline hover:bg-white/10"
                    >
                      Open Messenger
                    </Link>
                  </div>

                  {groupRequests.length === 0 ? (
                    <p className="rounded-xl border border-white/10 bg-black/20 p-4 text-xs text-muted">
                      No pending batch group join requests right now.
                    </p>
                  ) : (
                    <div className="flex max-h-80 flex-col gap-2.5 overflow-y-auto pr-1">
                      {groupRequests.map((req) => {
                        const decided = groupDecisionMap[req.id];
                        return (
                          <div
                            key={req.id}
                            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/20 p-3.5"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="truncate text-sm font-bold text-white">
                                  {req.userName}
                                </p>
                                <span className="rounded-full bg-accent/20 px-2 py-0.5 text-[11px] font-semibold text-accent">
                                  {req.groupTitle}
                                </span>
                                {decided ? (
                                  <span
                                    className={cn(
                                      "rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize",
                                      decided === "approved"
                                        ? "bg-accent/20 text-accent"
                                        : "bg-danger/20 text-danger",
                                    )}
                                  >
                                    {decided}
                                  </span>
                                ) : null}
                              </div>
                              <p className="mt-0.5 text-xs text-muted">
                                {[
                                  req.kind === "alumni" ? "Alumni" : "Student",
                                  req.userDepartment,
                                  req.userBatch ? `Batch ${req.userBatch}` : null,
                                ]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </p>
                            </div>
                            {!decided ? (
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  disabled={isPending}
                                  onClick={() => handleGroupDecision(req.id, "approved")}
                                  className="cursor-pointer rounded-full border border-accent/40 bg-accent/15 px-3 py-1.5 text-xs font-semibold text-accent hover:bg-accent/25 disabled:opacity-50"
                                >
                                  Approve
                                </button>
                                <button
                                  type="button"
                                  disabled={isPending}
                                  onClick={() => handleGroupDecision(req.id, "rejected")}
                                  className="cursor-pointer rounded-full border border-danger/40 bg-danger/15 px-3 py-1.5 text-xs font-semibold text-danger hover:bg-danger/25 disabled:opacity-50"
                                >
                                  Reject
                                </button>
                              </div>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* All Batch Groups Toggle System */}
                <div className="flex flex-col gap-3 rounded-2xl border border-white/15 bg-white/5 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-base font-bold text-white">
                        All Batch Groups Toggle ({batchGroups.length})
                      </h3>
                      <p className="text-xs text-muted">
                        Toggle individual batch groups or switch all 40–65 groups at once.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleAllGroups(true)}
                        className="cursor-pointer rounded-full border border-accent/40 bg-accent/15 px-3 py-1 text-xs font-semibold text-accent hover:bg-accent/25"
                      >
                        Activate All
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleAllGroups(false)}
                        className="cursor-pointer rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold text-white hover:bg-white/15"
                      >
                        Pause All
                      </button>
                    </div>
                  </div>

                  <input
                    type="text"
                    value={groupFilterSearch}
                    onChange={(e) => setGroupFilterSearch(e.target.value)}
                    placeholder="Filter group (e.g. 55, Male, Female, Alumni)..."
                    className="min-h-10 w-full rounded-full border border-white/20 bg-black/20 px-4 text-xs text-white placeholder:text-muted focus:border-accent focus:outline-none"
                  />

                  <div className="grid max-h-64 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                    {batchGroups
                      .filter((g) => {
                        const q = groupFilterSearch.trim().toLowerCase();
                        return !q || g.title.toLowerCase().includes(q) || g.kind.toLowerCase().includes(q);
                      })
                      .map((g) => {
                        const defaultOn = g.gender === "male" ? maleGroupActive : femaleGroupActive;
                        const isOn = groupToggleMap[g.id] ?? defaultOn;
                        return (
                          <div
                            key={g.id}
                            className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/20 px-3 py-2"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-xs font-bold text-white">{g.title}</p>
                              <p className="text-[10px] uppercase text-muted">{g.kind}</p>
                            </div>
                            <button
                              type="button"
                              role="switch"
                              aria-checked={isOn}
                              onClick={() =>
                                setGroupToggleMap((prev) => ({ ...prev, [g.id]: !isOn }))
                              }
                              className={cn(
                                "cursor-pointer rounded-full px-3 py-1 text-[11px] font-semibold transition-colors",
                                isOn
                                  ? "bg-accent/20 text-accent"
                                  : "bg-white/10 text-muted",
                              )}
                            >
                              {isOn ? "ON" : "PAUSED"}
                            </button>
                          </div>
                        );
                      })}
                  </div>
                </div>

                {/* Group Members Direct View + Mute / Restrict / Remove */}
                <div className="flex flex-col gap-3 rounded-2xl border border-white/15 bg-white/5 p-5">
                  <div>
                    <h3 className="text-base font-bold text-white">
                      Group Members &amp; Moderation ({groupMembers.length})
                    </h3>
                    <p className="text-xs text-muted">
                      Directly see added members in every batch group and Mute, Restrict, or Remove them.
                    </p>
                  </div>

                  {groupMembers.length === 0 ? (
                    <p className="rounded-xl border border-white/10 bg-black/20 p-4 text-xs text-muted">
                      No approved members in batch groups yet.
                    </p>
                  ) : (
                    <div className="flex max-h-80 flex-col gap-2.5 overflow-y-auto pr-1">
                      {groupMembers.map((gm) => {
                        const currentState = groupMemberStatusMap[gm.id] ?? gm.status;
                        if (currentState === "removed") return null;
                        const isMuted = currentState === "muted";
                        const isRestricted = restrictedMap[gm.userId] ?? false;

                        return (
                          <div
                            key={gm.id}
                            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/20 p-3.5"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="truncate text-sm font-bold text-white">
                                  {gm.userName}
                                </p>
                                <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[11px] font-semibold text-accent">
                                  {gm.groupTitle}
                                </span>
                                {isMuted ? (
                                  <span className="rounded-full bg-warn/20 px-2 py-0.5 text-[11px] font-semibold text-warn">
                                    Muted
                                  </span>
                                ) : null}
                              </div>
                              <p className="mt-0.5 text-xs text-muted">
                                {[gm.userDepartment, gm.userBatch ? `Batch ${gm.userBatch}` : null]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                disabled={isPending}
                                onClick={() =>
                                  handleGroupMemberModerate(gm.id, isMuted ? "unmute" : "mute")
                                }
                                className="cursor-pointer rounded-full border border-warn/40 bg-warn/15 px-3 py-1 text-xs font-semibold text-warn hover:bg-warn/25 disabled:opacity-50"
                              >
                                {isMuted ? "Unmute" : "Mute"}
                              </button>
                              <button
                                type="button"
                                disabled={isPending}
                                onClick={() => handleToggleRestrict(gm.userId, isRestricted)}
                                className="cursor-pointer rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold text-white hover:bg-white/20 disabled:opacity-50"
                              >
                                {isRestricted ? "Unrestrict" : "Restrict"}
                              </button>
                              <button
                                type="button"
                                disabled={isPending}
                                onClick={() => handleGroupMemberModerate(gm.id, "remove")}
                                className="cursor-pointer rounded-full border border-danger/40 bg-danger/15 px-3 py-1 text-xs font-semibold text-danger hover:bg-danger/25 disabled:opacity-50"
                              >
                                Remove
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            ) : null}

            {current.href ? (
              <div className="pt-2">
                <Link
                  href={current.href}
                  className="button inline-flex min-h-12 items-center gap-2 rounded-full bg-accent px-6 text-sm font-bold text-on-brand no-underline transition-transform duration-150 hover:scale-[1.02] hover:no-underline"
                >
                  <span>{current.cta}</span>
                  <Icon name="arrow-right" className="size-4" />
                </Link>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
