"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { Reveal } from "@/components/motion/primitives";
import { Portrait } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { CSE_DIRECTORY_MEMBERS } from "@/lib/directory/cse-sample";

export function CseDirectoryGrid() {
  const [whoFilter, setWhoFilter] = useState<"all" | "alumni" | "student">("all");
  const [genderFilter, setGenderFilter] = useState<"all" | "male" | "female">("all");
  const [mentorOnly, setMentorOnly] = useState(false);
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CSE_DIRECTORY_MEMBERS.filter((m) => {
      if (whoFilter !== "all" && m.affiliation !== whoFilter) return false;
      if (genderFilter !== "all" && m.gender !== genderFilter) return false;
      if (mentorOnly && !m.open_to_mentor) return false;
      if (q) {
        return (
          m.full_name.toLowerCase().includes(q) ||
          m.company.toLowerCase().includes(q) ||
          m.industry.toLowerCase().includes(q) ||
          m.job_title.toLowerCase().includes(q) ||
          m.location.toLowerCase().includes(q) ||
          m.skills.some((s) => s.toLowerCase().includes(q)) ||
          m.research_interests.some((r) => r.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [whoFilter, genderFilter, mentorOnly, query]);

  return (
    <section aria-labelledby="cse-tech-directory-heading" className="flex flex-col gap-5 border-t border-border pt-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-accent">
            IIUC CSE · Tech Industry Network
          </p>
          <h2 id="cse-tech-directory-heading" className="mt-1 text-2xl font-extrabold text-ink">
            CSE Tech Professionals &amp; Students ({filtered.length})
          </h2>
          <p className="mt-1 text-sm text-muted">
            Click any card to view full career details, research interests, mentorship availability, and connect.
          </p>
        </div>

        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter by company, industry, skill..."
          className="min-h-11 w-full rounded-full border border-border bg-surface px-4 text-sm text-ink placeholder:text-muted focus:border-accent focus:outline-none sm:w-72"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {(["all", "alumni", "student"] as const).map((w) => (
          <button
            key={w}
            type="button"
            onClick={() => setWhoFilter(w)}
            className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-semibold capitalize transition-colors ${
              whoFilter === w
                ? "border-transparent bg-accent text-on-brand"
                : "border-border bg-surface text-muted hover:text-ink"
            }`}
          >
            {w === "all" ? "All CSE" : w === "alumni" ? "Alumni" : "Students"}
          </button>
        ))}

        <span className="mx-1 h-4 w-px bg-border" aria-hidden="true" />

        {(["all", "male", "female"] as const).map((g) => (
          <button
            key={g}
            type="button"
            onClick={() => setGenderFilter(g)}
            className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-semibold capitalize transition-colors ${
              genderFilter === g
                ? "border-transparent bg-accent text-on-brand"
                : "border-border bg-surface text-muted hover:text-ink"
            }`}
          >
            {g === "all" ? "Male & Female" : g}
          </button>
        ))}

        <button
          type="button"
          onClick={() => setMentorOnly((v) => !v)}
          className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
            mentorOnly
              ? "border-transparent bg-accent text-on-brand"
              : "border-border bg-surface text-muted hover:text-ink"
          }`}
        >
          Open to Mentor
        </button>
      </div>

      <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-8">
        {filtered.map((m) => (
          <Reveal as="li" from="rise" key={m.id} className="h-full">
            <Link
              href={`/directory/cse/${m.slug}`}
              data-glow=""
              className="glow-card group flex h-full flex-col justify-between gap-5 rounded-2xl border border-border bg-surface p-6 no-underline transition-all duration-300 hover:-translate-y-1.5 hover:border-accent/60 hover:shadow-lift"
            >
              <div className="flex flex-col gap-4">
                <div className="overflow-hidden rounded-2xl rounded-tr-[2.75rem]">
                  <Portrait
                    id={m.id}
                    name={m.full_name}
                    className="aspect-[16/10] w-full rounded-2xl rounded-tr-[2.75rem] transition-transform duration-300 group-hover:scale-[1.03]"
                  >
                    {m.open_to_mentor ? (
                      <span className="inline-flex rounded-full bg-white px-3 py-1 text-xs font-bold text-forest">
                        Open to mentor
                      </span>
                    ) : null}
                  </Portrait>
                </div>

                <div>
                  <h3 className="truncate text-lg font-extrabold text-ink group-hover:underline">
                    {m.full_name}
                  </h3>
                  <p className="mt-0.5 truncate text-xs text-muted">
                    CSE · Batch {m.batch} · {m.gender === "male" ? "Male" : "Female"}
                  </p>
                </div>

                <div>
                  <p className="text-sm font-semibold text-ink">
                    {m.job_title} · <span className="text-accent">{m.company}</span>
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    {m.industry} · {m.location}
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {m.skills.slice(0, 4).map((skill) => (
                    <span
                      key={skill}
                      className="rounded-full border border-border bg-bg/60 px-2.5 py-0.5 text-[11px] font-medium text-muted"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge tone={m.affiliation === "alumni" ? "accent" : "ink"}>
                    {m.affiliation === "alumni" ? "Alumni" : "Student"}
                  </Badge>
                  {m.open_to_mentor ? (
                    <span className="rounded-full bg-accent/15 px-2.5 py-0.5 text-[11px] font-semibold text-accent">
                      Open to Mentor
                    </span>
                  ) : null}
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-accent transition-transform duration-300 group-hover:translate-x-1">
                  View Details →
                </span>
              </div>
            </Link>
          </Reveal>
        ))}
      </ul>
    </section>
  );
}
