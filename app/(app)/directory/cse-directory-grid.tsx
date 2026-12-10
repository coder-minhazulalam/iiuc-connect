"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";

import { Reveal } from "@/components/motion/primitives";
import { Portrait } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Pagination } from "@/components/ui/nav";
import { CSE_DIRECTORY_MEMBERS } from "@/lib/directory/cse-sample";

import { MemberCard, type Member } from "./member-card";

const ALUMNI_PAGE_SIZE = 6;

export function CseDirectoryGrid({
  initialQuery = "",
  initialBatch = "",
  initialLocation = "",
  initialMentorOnly = false,
  databaseAlumni = [],
  mentorIds = [],
}: {
  initialQuery?: string;
  initialBatch?: string;
  initialLocation?: string;
  initialMentorOnly?: boolean;
  databaseAlumni?: Member[];
  mentorIds?: string[];
}) {
  const [genderFilter, setGenderFilter] = useState<"all" | "male" | "female">("all");
  const [mentorOnly, setMentorOnly] = useState(initialMentorOnly);
  const [query, setQuery] = useState(initialQuery);
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const mentoring = new Set(mentorIds);

  const { sampleAlumni, liveAlumni } = useMemo(() => {
    const sampleAlumni = CSE_DIRECTORY_MEMBERS.filter((member) => member.affiliation === "alumni");
    const seenNames = new Set(sampleAlumni.map((member) => member.full_name.trim().toLowerCase()));
    const liveAlumni: Member[] = [];

    for (const member of databaseAlumni) {
      const name = member.full_name.trim().toLowerCase();
      if (
        member.affiliation !== "alumni" ||
        member.department?.toUpperCase() !== "CSE" ||
        !name ||
        seenNames.has(name)
      ) {
        continue;
      }
      seenNames.add(name);
      liveAlumni.push(member);
    }

    return { sampleAlumni, liveAlumni };
  }, [databaseAlumni]);

  const filteredSamples = useMemo(() => {
    const q = query.trim().toLowerCase();
    const loc = initialLocation.trim().toLowerCase();
    const batch = initialBatch.trim().toLowerCase();
    return sampleAlumni.filter((member) => {
      if (genderFilter !== "all" && member.gender !== genderFilter) return false;
      if (mentorOnly && !member.open_to_mentor) return false;
      if (batch && member.batch.toLowerCase() !== batch) return false;
      if (loc && !member.location.toLowerCase().includes(loc)) return false;
      if (!q) return true;
      return (
        member.full_name.toLowerCase().includes(q) ||
        member.company.toLowerCase().includes(q) ||
        member.industry.toLowerCase().includes(q) ||
        member.job_title.toLowerCase().includes(q) ||
        member.location.toLowerCase().includes(q) ||
        member.batch.toLowerCase().includes(q) ||
        member.skills.some((skill) => skill.toLowerCase().includes(q)) ||
        member.research_interests.some((interest) => interest.toLowerCase().includes(q))
      );
    });
  }, [sampleAlumni, genderFilter, mentorOnly, query, initialBatch, initialLocation]);

  const filteredLiveAlumni = useMemo(() => {
    const q = query.trim().toLowerCase();
    const loc = initialLocation.trim().toLowerCase();
    const batch = initialBatch.trim().toLowerCase();
    return liveAlumni.filter((member) => {
      if (genderFilter !== "all") return false;
      if (mentorOnly && !mentoring.has(member.id)) return false;
      if (batch && member.batch?.toLowerCase() !== batch) return false;
      if (loc && !member.location?.toLowerCase().includes(loc)) return false;
      if (!q) return true;
      return [
        member.full_name,
        member.headline,
        member.job_title,
        member.company,
        member.location,
        member.department,
        member.batch,
        ...member.skills,
      ].some((value) => value?.toLowerCase().includes(q));
    });
  }, [liveAlumni, genderFilter, mentorOnly, mentoring, query, initialBatch, initialLocation]);

  const items = [
    ...filteredSamples.map((member) => ({ kind: "sample" as const, member })),
    ...filteredLiveAlumni.map((member) => ({ kind: "live" as const, member })),
  ];
  const pageCount = Math.max(1, Math.ceil(items.length / ALUMNI_PAGE_SIZE));
  const requestedPage = Number(searchParams.get("csePage") ?? "1");
  const page = Number.isInteger(requestedPage) && requestedPage > 0
    ? Math.min(requestedPage, pageCount)
    : 1;
  const pageItems = items.slice((page - 1) * ALUMNI_PAGE_SIZE, page * ALUMNI_PAGE_SIZE);

  const pageHref = (target: number) => {
    const params = new URLSearchParams(searchParams.toString());
    if (target > 1) params.set("csePage", String(target));
    else params.delete("csePage");
    const queryString = params.toString();
    return `${pathname}${queryString ? `?${queryString}` : ""}#cse-tech-alumni-heading`;
  };

  const resetPage = () => {
    if (!searchParams.has("csePage")) return;
    const params = new URLSearchParams(window.location.search);
    params.delete("csePage");
    const queryString = params.toString();
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}${queryString ? `?${queryString}` : ""}#cse-tech-alumni-heading`,
    );
  };

  return (
    <section
      id="cse-tech-alumni-heading"
      aria-labelledby="cse-tech-directory-heading"
      className="flex flex-col gap-5 border-t border-border pt-8"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-accent">
            IIUC CSE · Alumni Industry Network
          </p>
          <h2 id="cse-tech-directory-heading" className="mt-1 text-2xl font-extrabold text-ink">
            CSE Tech Alumni ({items.length})
          </h2>
          <p className="mt-1 text-sm text-muted">
            Click any alumni card to view full career details, district/location, mentorship availability, and connect.
          </p>
        </div>

        <input
          type="text"
          value={query}
          onChange={(event) => {
            resetPage();
            setQuery(event.target.value);
          }}
          placeholder="Filter by company, industry, skill..."
          className="min-h-11 w-full rounded-full border border-border bg-surface px-4 text-sm text-ink placeholder:text-muted focus:border-accent focus:outline-none sm:w-72"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {(["all", "male", "female"] as const).map((gender) => (
          <button
            key={gender}
            type="button"
            onClick={() => {
              resetPage();
              setGenderFilter(gender);
            }}
            className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-semibold capitalize transition-colors ${
              genderFilter === gender
                ? "border-transparent bg-accent text-on-brand"
                : "border-border bg-surface text-muted hover:text-ink"
            }`}
          >
            {gender === "all" ? "Male & Female" : gender}
          </button>
        ))}

        <button
          type="button"
          onClick={() => {
            resetPage();
            setMentorOnly((value) => !value);
          }}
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
        {pageItems.map((item) =>
          item.kind === "live" ? (
            <MemberCard
              key={item.member.id}
              member={item.member}
              mentoring={mentoring.has(item.member.id)}
            />
          ) : (
            <Reveal as="li" from="rise" key={item.member.id} className="h-full">
              <Link
                href={`/directory/cse/${item.member.slug}`}
                data-glow=""
                className="glow-card group flex h-full flex-col justify-between gap-5 rounded-2xl border border-border bg-surface p-6 no-underline transition-all duration-300 hover:-translate-y-1.5 hover:border-accent/60 hover:shadow-lift"
              >
                <div className="flex flex-col gap-4">
                  <div className="overflow-hidden rounded-2xl rounded-tr-[2.75rem]">
                    <Portrait
                      id={item.member.id}
                      name={item.member.full_name}
                      className="aspect-[16/10] w-full rounded-2xl rounded-tr-[2.75rem] transition-transform duration-300 group-hover:scale-[1.03]"
                    >
                      {item.member.open_to_mentor ? (
                        <span className="inline-flex rounded-full bg-white px-3 py-1 text-xs font-bold text-forest">
                          Open to mentor
                        </span>
                      ) : null}
                    </Portrait>
                  </div>

                  <div>
                    <h3 className="truncate text-lg font-extrabold text-ink group-hover:underline">
                      {item.member.full_name}
                    </h3>
                    <p className="mt-0.5 truncate text-xs text-muted">
                      CSE · Batch {item.member.batch} · {item.member.gender === "male" ? "Male" : "Female"}
                    </p>
                  </div>

                  <div>
                    <p className="text-sm font-semibold text-ink">
                      {item.member.job_title} · <span className="text-accent">{item.member.company}</span>
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      {item.member.industry} · {item.member.location}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {item.member.skills.slice(0, 4).map((skill) => (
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
                    <Badge tone="accent">Alumni</Badge>
                    {item.member.open_to_mentor ? (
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
          ),
        )}
      </ul>

      <Pagination
        page={page}
        pageCount={pageCount}
        hrefFor={pageHref}
        previousLabel="Previous alumni"
        nextLabel="Next alumni"
      />
    </section>
  );
}
