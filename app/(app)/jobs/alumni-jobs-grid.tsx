"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { Reveal } from "@/components/motion/primitives";
import { Portrait } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ALUMNI_JOBS } from "@/lib/jobs/alumni-sample";

const TYPE_LABELS: Record<string, string> = {
  full_time: "Full-time",
  internship: "Internship",
  part_time: "Part-time",
  contract: "Contract",
};

export function AlumniJobsGrid() {
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [modeFilter, setModeFilter] = useState<string>("all");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ALUMNI_JOBS.filter((job) => {
      if (typeFilter !== "all" && job.job_type !== typeFilter) return false;
      if (modeFilter !== "all" && job.work_mode !== modeFilter) return false;
      if (q) {
        return (
          job.title.toLowerCase().includes(q) ||
          job.company.toLowerCase().includes(q) ||
          job.location.toLowerCase().includes(q) ||
          job.posted_by_name.toLowerCase().includes(q) ||
          job.skills.some((s) => s.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [typeFilter, modeFilter, query]);

  return (
    <section aria-labelledby="alumni-jobs-heading" className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-accent">
            Posted by Verified IIUC Alumni
          </p>
          <h2 id="alumni-jobs-heading" className="mt-1 text-2xl font-extrabold text-ink">
            Alumni Tech Jobs &amp; Internships ({filtered.length})
          </h2>
        </div>

        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search role, company, skill, alumni..."
          className="min-h-11 w-full rounded-full border border-border bg-surface px-4 text-sm text-ink placeholder:text-muted focus:border-accent focus:outline-none sm:w-72"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { key: "all", label: "All Types" },
            { key: "full_time", label: "Full-time" },
            { key: "internship", label: "Internship" },
            { key: "part_time", label: "Part-time" },
            { key: "contract", label: "Contract" },
          ] as const
        ).map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTypeFilter(item.key)}
            className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              typeFilter === item.key
                ? "border-transparent bg-accent text-on-brand"
                : "border-border bg-surface text-muted hover:text-ink"
            }`}
          >
            {item.label}
          </button>
        ))}

        <span className="mx-1 h-4 w-px bg-border" aria-hidden="true" />

        {(["all", "Remote", "Hybrid", "Onsite"] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setModeFilter(m)}
            className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              modeFilter === m
                ? "border-transparent bg-accent text-on-brand"
                : "border-border bg-surface text-muted hover:text-ink"
            }`}
          >
            {m === "all" ? "All Modes" : m}
          </button>
        ))}
      </div>

      <ul className="grid gap-6 sm:grid-cols-2 lg:gap-8">
        {filtered.map((job) => (
          <Reveal as="li" from="rise" key={job.id} className="h-full">
            <Link
              href={`/jobs/alumni/${job.slug}`}
              data-glow=""
              className="glow-card group flex h-full gap-5 rounded-2xl border border-border bg-surface p-6 no-underline transition-all duration-300 hover:-translate-y-1.5 hover:border-accent/60 hover:shadow-lift"
            >
              <div className="w-16 shrink-0 self-start overflow-hidden rounded-tr-2xl sm:w-20">
                <Portrait
                  id={job.company}
                  name={job.company}
                  className="rounded-tr-2xl transition-transform duration-300 group-hover:scale-105 [&_span]:text-xl"
                />
              </div>

              <div className="flex min-w-0 flex-1 flex-col justify-between gap-4">
                <div>
                  <h3 className="text-base leading-snug font-extrabold text-ink group-hover:underline sm:text-lg">
                    {job.title}
                  </h3>
                  <p className="mt-0.5 text-sm font-semibold text-accent">
                    {job.company}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    {job.location} · {job.work_mode} · {job.salary_range}
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {job.skills.slice(0, 3).map((skill) => (
                    <span
                      key={skill}
                      className="rounded-full border border-border bg-bg/60 px-2.5 py-0.5 text-[11px] font-medium text-muted"
                    >
                      {skill}
                    </span>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone="accent">{TYPE_LABELS[job.job_type] ?? job.job_type}</Badge>
                    <span className="text-[11px] text-muted">
                      Posted by {job.posted_by_name} (Batch {job.posted_by_batch})
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-accent transition-transform duration-300 group-hover:translate-x-1">
                    View &amp; Apply →
                  </span>
                </div>
              </div>
            </Link>
          </Reveal>
        ))}
      </ul>
    </section>
  );
}
