"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

export interface EventItem {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  meta: string;
  href: string;
}

export interface JobItem {
  id: string;
  initials: string;
  company: string;
  location: string;
  type: string;
  title: string;
  postedBy: string;
  href: string;
  badgeRight?: string;
}

function getCardPositionClass(index: number, activeIndex: number, total: number) {
  if (total === 0) return "";
  const leftIndex = (activeIndex - 1 + total) % total;
  const rightIndex = (activeIndex + 1) % total;

  if (index === activeIndex) {
    return "translate-x-0 scale-100 opacity-100 z-20 pointer-events-auto";
  }
  if (index === leftIndex) {
    return "-translate-x-[18%] md:-translate-x-[58%] scale-90 md:scale-[0.88] opacity-35 md:opacity-65 z-10 cursor-pointer";
  }
  if (index === rightIndex) {
    return "translate-x-[18%] md:translate-x-[58%] scale-90 md:scale-[0.88] opacity-35 md:opacity-65 z-10 cursor-pointer";
  }
  return "translate-x-0 scale-75 opacity-0 z-0 pointer-events-none";
}

export function EventsAndJobsSection({
  events,
  jobs,
  eventsError = false,
  jobsError = false,
}: {
  events: EventItem[];
  jobs: JobItem[];
  eventsError?: boolean;
  jobsError?: boolean;
}) {
  const [eventIdx, setEventIdx] = useState(events.length > 1 ? 1 : 0);
  const [eventPaused, setEventPaused] = useState(false);

  const [jobIdx, setJobIdx] = useState(jobs.length > 1 ? 1 : 0);
  const [jobPaused, setJobPaused] = useState(false);

  const nextEvent = useCallback(() => {
    if (events.length === 0) return;
    setEventIdx((prev) => (prev + 1) % events.length);
  }, [events.length]);

  const nextJob = useCallback(() => {
    if (jobs.length === 0) return;
    setJobIdx((prev) => (prev + 1) % jobs.length);
  }, [jobs.length]);

  useEffect(() => {
    if (eventPaused || events.length <= 1) return;
    const timer = setInterval(nextEvent, 4000);
    return () => clearInterval(timer);
  }, [eventPaused, events.length, nextEvent]);

  useEffect(() => {
    if (jobPaused || jobs.length <= 1) return;
    const timer = setInterval(nextJob, 4500);
    return () => clearInterval(timer);
  }, [jobPaused, jobs.length, nextJob]);

  return (
    <div className="relative z-0 space-y-20 overflow-x-clip py-6 text-white antialiased selection:bg-emerald-500/30 selection:text-emerald-200 sm:py-8">
      {/* ==================== EVENTS SECTION ==================== */}
      <section aria-labelledby="events-heading">
        <div className="mb-10 flex items-center justify-between">
          <h2 id="events-heading" className="text-2xl font-bold tracking-tight text-white md:text-3xl">
            Events
          </h2>
          <Link
            href="/campusLife"
            className="flex items-center gap-1 text-sm font-semibold text-emerald-400 no-underline transition-colors hover:text-emerald-300"
          >
            All events <span aria-hidden="true">↗</span>
          </Link>
        </div>

        {eventsError ? (
          <p className="text-sm text-muted">We could not load the events.</p>
        ) : events.length === 0 ? (
          <p className="text-sm text-muted">
            No events yet. <Link href="/events/new">Create the first one</Link>
          </p>
        ) : (
          <div
            className="relative flex flex-col items-center"
            onMouseEnter={() => setEventPaused(true)}
            onMouseLeave={() => setEventPaused(false)}
          >
            <div className="relative flex h-[330px] w-full items-center justify-center">
              {events.map((item, index) => {
                const isCenter = index === eventIdx;
                return (
                  <div
                    key={item.id}
                    onClick={() => {
                      if (!isCenter) setEventIdx(index);
                    }}
                    className={`absolute flex h-[300px] w-[320px] flex-col justify-between overflow-hidden rounded-2xl border border-emerald-500/35 bg-gradient-to-b from-[#0d331f]/95 via-[#062012]/95 to-[#021209] p-7 shadow-[0_20px_60px_-15px_rgba(34,197,94,0.2)] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] sm:w-[420px] ${getCardPositionClass(
                      index,
                      eventIdx,
                      events.length,
                    )}`}
                    style={{
                      backgroundImage:
                        "linear-gradient(180deg, rgba(6, 26, 17, 0.45) 0%, rgba(6, 32, 18, 0.92) 62%, rgba(2, 18, 9, 0.98) 100%), url('/brand/campus-aerial.webp')",
                      backgroundPosition: "center",
                      backgroundSize: "cover",
                    }}
                  >
                    <div>
                      <span className="inline-block rounded-full border border-emerald-500/30 bg-emerald-500/20 px-3.5 py-1 text-xs font-semibold text-emerald-300">
                        {item.badge}
                      </span>
                    </div>

                    <div className="space-y-2">
                      <h3 className="text-xl leading-snug font-bold text-white">
                        {item.title}
                      </h3>
                      <p className="text-sm text-emerald-100/75">{item.subtitle}</p>
                      <p className="text-xs text-emerald-200/55">{item.meta}</p>
                    </div>

                    <div>
                      <Link
                        href={item.href}
                        onClick={(e) => {
                          if (!isCenter) e.preventDefault();
                        }}
                        className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500 px-5 py-2 text-xs font-bold text-[#02170c] no-underline shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400"
                      >
                        Explore <span aria-hidden="true">↗</span>
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* ==================== LATEST JOBS SECTION ==================== */}
      <section aria-labelledby="latest-jobs-heading">
        <div className="mb-10 flex items-center justify-between">
          <h2 id="latest-jobs-heading" className="text-2xl font-bold tracking-tight text-white md:text-3xl">
            Latest jobs
          </h2>
          <Link
            href="/jobs"
            className="flex items-center gap-1 text-sm font-semibold text-emerald-400 no-underline transition-colors hover:text-emerald-300"
          >
            All jobs <span aria-hidden="true">↗</span>
          </Link>
        </div>

        {jobsError ? (
          <p className="text-sm text-muted">We could not load jobs. Refresh the page to try again.</p>
        ) : jobs.length === 0 ? (
          <p className="text-sm text-muted">No open jobs yet.</p>
        ) : (
          <div
            className="relative flex flex-col items-center"
            onMouseEnter={() => setJobPaused(true)}
            onMouseLeave={() => setJobPaused(false)}
          >
            <div className="relative flex h-[290px] w-full items-center justify-center">
              {jobs.map((job, index) => {
                const isCenter = index === jobIdx;
                return (
                  <div
                    key={job.id}
                    onClick={() => {
                      if (!isCenter) setJobIdx(index);
                    }}
                    className={`absolute flex h-[260px] w-[320px] flex-col justify-between rounded-2xl border border-emerald-500/35 bg-gradient-to-b from-[#0b2b1a] to-[#03150b] p-7 shadow-[0_20px_60px_-15px_rgba(34,197,94,0.2)] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] sm:w-[420px] ${getCardPositionClass(
                      index,
                      jobIdx,
                      jobs.length,
                    )}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/20 text-sm font-bold text-emerald-400">
                          {job.initials}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-emerald-400">
                            {job.company}
                          </p>
                          <p className="truncate text-xs text-emerald-100/65">
                            {job.location}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full border border-emerald-500/25 bg-emerald-500/15 px-3 py-1 text-[11px] font-semibold text-emerald-300">
                        {job.type}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-lg leading-snug font-bold text-white">
                        {job.title}
                      </h3>
                      <p className="mt-1.5 text-xs text-emerald-200/60">
                        {job.postedBy}
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-2">
                      <Link
                        href={job.href}
                        onClick={(e) => {
                          if (!isCenter) e.preventDefault();
                        }}
                        className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500 px-5 py-2 text-xs font-bold text-[#02170c] no-underline shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400"
                      >
                        Explore <span aria-hidden="true">↗</span>
                      </Link>
                      <span className="text-xs font-medium text-emerald-200/60">
                        {job.badgeRight ?? "Alumni Referral"}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
