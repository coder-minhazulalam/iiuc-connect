"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";

import { signOut } from "@/app/(auth)/actions";
import { Icon, type IconName } from "@/components/ui/icons";
import { cn } from "@/lib/ui/cn";

type SectionId =
  | "profile"
  | "people"
  | "community"
  | "career"
  | "mentorship"
  | "events";

type SectionItem = {
  id: SectionId;
  label: string;
  subtitle: string;
  icon: IconName;
  href?: string;
  cta?: string;
  highlights?: string[];
};

const SECTIONS: SectionItem[] = [
  {
    id: "profile",
    label: "Complete Profile",
    subtitle: "Identity, bio, skills & privacy",
    icon: "user",
  },
  {
    id: "people",
    label: "Explore People",
    subtitle: "View Profile · Connect · Request Mentorship",
    icon: "users",
    href: "/Network",
    cta: "Open Network Directory",
    highlights: [
      "Search verified IIUC alumni and students by skill, batch, or company",
      "View full member profiles and career journeys",
      "Connect or request a 1:1 mentorship session directly",
    ],
  },
  {
    id: "community",
    label: "Community",
    subtitle: "Read · Post · Comment · Like · Save",
    icon: "home",
    href: "/Community",
    cta: "Open Community",
    highlights: [
      "Engage with verified IIUC students and alumni",
      "Join discussions, share insights, and bookmark helpful threads",
      "Stay updated with campus & alumni conversations",
    ],
  },
  {
    id: "career",
    label: "Career Hub",
    subtitle: "Jobs · Internships · Scholarships",
    icon: "briefcase",
    href: "/CareerHub",
    cta: "Explore Career Hub",
    highlights: [
      "Browse full-time jobs and internships posted by IIUC alumni",
      "Apply directly with a short note and optional private CV",
      "Track your application status in one place",
    ],
  },
  {
    id: "mentorship",
    label: "Mentorship Hub",
    subtitle: "Find Mentor · Send · Track Request",
    icon: "calendar",
    href: "/Community",
    cta: "Open Mentorship Hub",
    highlights: [
      "Browse available 15, 20, or 30-minute slots from alumni mentors",
      "Send a focused mentorship request with your goals",
      "Track upcoming sessions and meeting links",
    ],
  },
  {
    id: "events",
    label: "Events",
    subtitle: "Campus Events, Reunions & Workshops",
    icon: "shield-check",
    href: "/campusLife",
    cta: "View Campus Events",
    highlights: [
      "Discover IIUC Programming Contest, Tech Fest, and seminars",
      "Join upcoming campus events with one click",
      "Access your Digital Campus ID Pass anytime",
    ],
  },
];

export function StudentDashboard({
  children,
  role,
  affiliation,
}: {
  children: ReactNode;
  role?: string | null;
  affiliation?: string | null;
}) {
  const [active, setActive] = useState<SectionId>("profile");
  const current = SECTIONS.find((s) => s.id === active) ?? SECTIONS[0]!;
  const roleLabel = role === "admin" ? "Admin" : affiliation === "alumni" ? "Alumni" : "Student";

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 lg:flex-row lg:items-start lg:gap-8">
      {/* Left Glassmorphism Sidebar */}
      <aside
        aria-label="Student Dashboard"
        className="w-full shrink-0 rounded-3xl border border-white/20 bg-forest-deep/75 p-4 shadow-lift backdrop-blur-2xl backdrop-saturate-150 lg:sticky lg:top-24 lg:w-72"
      >
        <div className="mb-3 flex items-center justify-between border-b border-white/10 px-2 pb-3">
          <div>
            <p className="text-xs font-bold tracking-widest text-accent uppercase">{roleLabel}</p>
            <h2 className="text-lg font-extrabold tracking-tight text-white">Dashboard</h2>
          </div>
          <span className="size-2.5 rounded-full bg-leaf animate-pulse" aria-hidden="true" />
        </div>

        <nav className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:flex lg:flex-col lg:gap-1.5">
          {SECTIONS.map((item) => {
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

        <div className="mt-3 flex flex-col gap-2 border-t border-white/10 pt-3">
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
        {active === "profile" ? (
          <div className="animate-[fadeIn_250ms_ease-out]">{children}</div>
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

            {current.highlights ? (
              <ul className="flex flex-col gap-3">
                {current.highlights.map((point) => (
                  <li
                    key={point}
                    className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/5 p-4 text-sm text-white/90"
                  >
                    <Icon name="check" className="mt-0.5 size-4 shrink-0 text-accent" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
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
