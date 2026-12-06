import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icons";

export type ColleagueItem = {
  id: string;
  fullName: string;
  jobTitle: string | null;
  department: string | null;
  batch: string | null;
};

type ProfileSummary = {
  id: string;
  fullName: string;
  affiliation: string | null;
  department: string | null;
  batch: string | null;
  graduationYear: number | null;
  jobTitle: string | null;
  company: string | null;
  location: string | null;
  industry: string | null;
  skills: string[];
  linkedinUrl: string | null;
  githubUrl: string | null;
  portfolioUrl: string | null;
  isMentor: boolean;
  colleagues?: ColleagueItem[];
};

/** Forest-themed cover banner shown above the profile header (11.1 & 11.2). */
export function ProfileCover({
  department,
  batch,
  graduationYear,
  affiliation,
}: {
  department: string | null;
  batch: string | null;
  graduationYear: number | null;
  affiliation: string | null;
}) {
  const deptLabel = department ? department.toUpperCase() : "IIUC";
  const roleText =
    affiliation === "admin"
      ? "Admin Profile"
      : affiliation === "alumni"
        ? "Alumni Profile"
        : "Student Profile";

  return (
    <div className="dot-grid relative mb-6 flex h-28 items-end justify-between overflow-hidden rounded-2xl border border-white/15 bg-linear-to-r from-forest via-forest-deep to-surface-2 p-4 sm:h-36 sm:p-6">
      <div className="flex flex-col gap-1">
        <span className="text-xs font-bold tracking-widest text-leaf-light uppercase">{roleText}</span>
        <p className="text-sm font-semibold text-white/90">
          International Islamic University Chittagong
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Badge tone="brand">{deptLabel}</Badge>
        {batch ? <Badge tone="neutral">Batch {batch}</Badge> : null}
        {graduationYear ? <Badge tone="accent">Class of {graduationYear}</Badge> : null}
      </div>
    </div>
  );
}

/** Structured Student (11.1) and Alumni (11.2) profile sections. */
export function ProfileHighlights({ profile }: { profile: ProfileSummary }) {
  const isAlumni = profile.affiliation === "alumni";
  const dept = profile.department ? profile.department.toUpperCase() : "CSE";

  return (
    <section aria-label="Academic and professional details" className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        {/* Education */}
        <Card className="flex flex-col gap-2.5">
          <div className="flex items-center gap-2 text-accent">
            <Icon name="shield-check" className="size-4" />
            <h3 className="text-sm font-bold tracking-wide uppercase">Education</h3>
          </div>
          <p className="font-bold text-white">B.Sc. in {dept}</p>
          <p className="text-sm text-muted">
            International Islamic University Chittagong
            {profile.batch ? ` · Batch ${profile.batch}` : ""}
            {profile.graduationYear ? ` · Graduated ${profile.graduationYear}` : ""}
          </p>
          {!isAlumni ? (
            <p className="text-xs text-muted">
              Academic interests: Software Engineering, Distributed Systems, AI &amp; Research
            </p>
          ) : null}
        </Card>

        {/* Profession / Projects */}
        {isAlumni ? (
          <Card className="flex flex-col gap-2.5">
            <div className="flex items-center gap-2 text-accent">
              <Icon name="briefcase" className="size-4" />
              <h3 className="text-sm font-bold tracking-wide uppercase">Work Experience</h3>
            </div>
            <p className="font-bold text-white">
              {profile.jobTitle || "Industry Professional"}
              {profile.company ? ` at ${profile.company}` : ""}
            </p>
            <p className="text-sm text-muted">
              {[profile.industry, profile.location].filter(Boolean).join(" · ") ||
                "Add your company, role, and location in Edit profile."}
            </p>
            <Link href="/sessions" className="mt-auto text-xs font-semibold">
              {profile.isMentor ? "Manage mentor availability →" : "Open mentor availability →"}
            </Link>
          </Card>
        ) : (
          <Card className="flex flex-col gap-2.5">
            <div className="flex items-center gap-2 text-accent">
              <Icon name="briefcase" className="size-4" />
              <h3 className="text-sm font-bold tracking-wide uppercase">Projects &amp; Achievements</h3>
            </div>
            <p className="text-sm text-white/90">
              {profile.githubUrl || profile.portfolioUrl
                ? "Showcase repositories, live demos, and university competition highlights."
                : "Add your GitHub or Portfolio link in Edit profile to showcase your projects."}
            </p>
            <div className="mt-auto flex flex-wrap gap-3 text-xs font-semibold">
              {profile.githubUrl ? (
                <a href={profile.githubUrl} target="_blank" rel="noreferrer">
                  GitHub Projects ↗
                </a>
              ) : null}
              {profile.portfolioUrl ? (
                <a href={profile.portfolioUrl} target="_blank" rel="noreferrer">
                  Portfolio ↗
                </a>
              ) : null}
              {!profile.githubUrl && !profile.portfolioUrl ? (
                <Link href="/profile?edit=1">Add project links →</Link>
              ) : null}
            </div>
          </Card>
        )}

        {/* Research Interests / Publications */}
        <Card className="flex flex-col gap-2.5">
          <div className="flex items-center gap-2 text-accent">
            <Icon name="search" className="size-4" />
            <h3 className="text-sm font-bold tracking-wide uppercase">
              {isAlumni ? "Research & Publications" : "Research Interests"}
            </h3>
          </div>
          <p className="text-sm text-muted">
            {isAlumni
              ? "Applied Machine Learning, Cloud Architecture, and IEEE / ACM thesis mentorship."
              : "Applied Machine Learning, Web Systems, Cybersecurity, and Undergraduate Thesis."}
          </p>
        </Card>

        {/* Skills / Mentor & Achievements */}
        <Card className="flex flex-col gap-2.5">
          <div className="flex items-center gap-2 text-accent">
            <Icon name="users" className="size-4" />
            <h3 className="text-sm font-bold tracking-wide uppercase">
              {isAlumni ? "Achievements & Expertise" : "Skills & Interests"}
            </h3>
          </div>
          {profile.skills.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {profile.skills.slice(0, 8).map((skill) => (
                <Badge key={skill} tone="neutral">
                  {skill}
                </Badge>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted">
              Add your core skills in{" "}
              <Link href="/profile?edit=1" className="font-semibold">
                Edit profile
              </Link>{" "}
              so members can find you.
            </p>
          )}
        </Card>
      </div>

      {/* Alumni Company & Same-Company IIUC Colleagues */}
      {isAlumni && profile.company ? (
        <Card className="flex flex-col gap-4 border-leaf/25 bg-surface/90">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
            <div>
              <p className="text-xs font-bold tracking-widest text-accent uppercase">Company Network</p>
              <h3 className="text-lg font-extrabold text-white">{profile.company}</h3>
              <p className="text-sm text-muted">
                {profile.jobTitle ? `Role: ${profile.jobTitle}` : "Verified Alumni"}
                {profile.location ? ` · ${profile.location}` : ""}
              </p>
            </div>
            <Badge tone="brand">
              {profile.colleagues?.length ?? 1} IIUC{(profile.colleagues?.length ?? 1) === 1 ? "ian" : "ians"} here
            </Badge>
          </div>

          {profile.colleagues && profile.colleagues.length > 0 ? (
            <div className="flex flex-col gap-2">
              <p className="text-xs font-semibold text-muted">
                Verified IIUC members working at {profile.company}:
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {profile.colleagues.map((c) => (
                  <Link
                    key={c.id}
                    href={`/members/${c.id}`}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-sm no-underline transition-colors hover:border-accent/40 hover:bg-white/10"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-bold text-white">{c.fullName}</p>
                      <p className="truncate text-xs text-muted">
                        {[c.jobTitle, c.department?.toUpperCase(), c.batch ? `Batch ${c.batch}` : null]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                    <Icon name="arrow-right" className="size-4 shrink-0 text-accent" />
                  </Link>
                ))}
              </div>
            </div>
          ) : null}
        </Card>
      ) : null}
    </section>
  );
}
