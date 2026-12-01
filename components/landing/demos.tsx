"use client";

import { useEffect, useState } from "react";

import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icons";
import { useInView, useReducedMotion } from "@/components/motion/primitives";
import { cn } from "@/lib/ui/cn";

/*
 * The landing page's small working models (D-038). Each one does the thing it describes, once, when
 * it scrolls into view, then rests in its finished state. They are decorative and hidden from
 * assistive technology; the text beside each says the same in words. People and times are
 * illustrative. With reduced motion they simply show the finished state.
 */

const QUERY = "pythn";
const people = [
  ["Rahim Chowdhury", "Software engineer", "Alumni"],
  ["Nusrat Jahan", "Data analyst", "Alumni"],
] as const;

/** A misspelt search that still finds people, ranked best match first. */
export function SearchDemo() {
  const [ref, inView] = useInView<HTMLDivElement>({ once: true, threshold: 0.4 });
  const reduced = useReducedMotion();
  const [chars, setChars] = useState(0);
  const [found, setFound] = useState(false);

  useEffect(() => {
    if (!inView || reduced) return;
    const timers: number[] = [];
    for (let i = 1; i <= QUERY.length; i++) timers.push(window.setTimeout(() => setChars(i), 300 + i * 120));
    timers.push(window.setTimeout(() => setFound(true), 300 + QUERY.length * 120 + 500));
    return () => timers.forEach(window.clearTimeout);
  }, [inView, reduced]);

  const typed = reduced ? QUERY.length : chars;
  const done = reduced || found;

  return (
    <div ref={ref} aria-hidden="true" className="flex flex-col gap-3 rounded-2xl border border-white/15 bg-white/[0.04] p-5 sm:p-7">
      <p className="text-sm font-semibold text-muted">Example search</p>
      <div
        className={cn(
          "flex min-h-12 items-center gap-3 rounded-full border bg-background px-5 transition-colors duration-300",
          done ? "border-brand" : "border-white/25",
        )}
      >
        <Icon name="search" className="text-muted" />
        <span className={typed ? "" : "text-muted"}>
          {typed ? QUERY.slice(0, typed) : "Search by name or skill"}
        </span>
        {!done && typed > 0 ? <span className="-ml-2 h-5 w-px animate-pulse bg-brand" /> : null}
      </div>
      <p
        className={cn(
          "flex items-center gap-2 text-sm font-semibold text-brand transition-[opacity,transform] duration-500 [transition-timing-function:var(--ease-out)]",
          done ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0",
        )}
      >
        <Icon name="check" className="size-4" />
        Small typo forgiven. Best match first.
      </p>
      {people.map(([name, role, who], i) => (
        <div
          key={name}
          style={{ transitionDelay: done ? `${i * 130}ms` : "0ms" }}
          className={cn(
            "transition-[opacity,transform] duration-500 [transition-timing-function:var(--ease-out)]",
            done ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0",
          )}
        >
          <Card className="flex items-center gap-4 bg-background">
            <Avatar id={name} name={name} size={56} />
            <div className="min-w-0">
              <p className="font-bold">{name}</p>
              <p className="text-sm text-muted">{role}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Badge tone="accent">{who}</Badge>
                <Badge tone="brand" icon="shield-check">
                  Verified
                </Badge>
              </div>
            </div>
          </Card>
        </div>
      ))}
    </div>
  );
}

const slots = ["Tue 8:00 pm", "Wed 9:30 pm", "Fri 7:00 pm"] as const;

/** Picking a free time and sending a request: Tue is tried, Wed is chosen, the request goes. */
export function RequestDemo() {
  const [ref, inView] = useInView<HTMLDivElement>({ once: true, threshold: 0.5 });
  const reduced = useReducedMotion();
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (!inView || reduced) return;
    const timers = [
      window.setTimeout(() => setStep(1), 600),
      window.setTimeout(() => setStep(2), 1400),
      window.setTimeout(() => setStep(3), 2300),
      window.setTimeout(() => setStep(4), 2500),
    ];
    return () => timers.forEach(window.clearTimeout);
  }, [inView, reduced]);

  const stage = reduced ? 4 : step;
  const chosen = stage >= 2 ? 1 : stage === 1 ? 0 : -1;
  const sent = stage >= 4;

  return (
    <div ref={ref} aria-hidden="true" className="flex flex-col gap-3">
      <p className="text-sm font-semibold text-muted">Example request</p>
      <Card className="flex flex-col gap-4 bg-white/[0.04]">
        <div className="flex items-center gap-3">
          <Avatar id="Sara Lee" name="Sara Lee" size={40} />
          <p className="font-bold">Sara Lee, mentor</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {slots.map((slot, i) => (
            <span
              key={slot}
              className={cn(
                "inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-[background-color,color,border-color,transform] duration-300 [transition-timing-function:var(--ease-out)]",
                chosen === i
                  ? "scale-105 border-transparent bg-accent font-bold text-on-brand"
                  : "border-white/30",
              )}
            >
              <Icon name="clock" className="size-4" />
              {slot}
            </span>
          ))}
        </div>
        <div
          className={cn(
            "relative grid min-h-12 place-items-center overflow-hidden rounded-full px-5 font-bold transition-[background-color,color,transform] duration-300 [transition-timing-function:var(--ease-out)]",
            sent ? "bg-accent text-on-brand" : "bg-white text-forest",
            stage === 3 && "scale-[0.97]",
          )}
        >
          <span className={cn("col-start-1 row-start-1 transition-[opacity,transform] duration-300", sent ? "-translate-y-3 opacity-0" : "opacity-100")}>
            Request this session
          </span>
          <span className={cn("col-start-1 row-start-1 flex items-center gap-2 transition-[opacity,transform] duration-300", sent ? "opacity-100" : "translate-y-3 opacity-0")}>
            <Icon name="check" className="size-5" />
            Request sent
          </span>
        </div>
      </Card>
    </div>
  );
}

const visibility = [
  ["Public", "Anyone can see your profile."],
  ["IIUC community", "Only verified IIUC members can see it."],
  ["Private", "Only you can see it. Contact details stay private."],
] as const;

/** The profile visibility choice, cycling through its three settings while on screen. */
export function PrivacyDemo() {
  const [ref, inView] = useInView<HTMLDivElement>({ threshold: 0.3 });
  const reduced = useReducedMotion();
  const [index, setIndex] = useState(1);

  useEffect(() => {
    if (!inView || reduced) return;
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % visibility.length), 2600);
    return () => window.clearInterval(timer);
  }, [inView, reduced]);

  return (
    <div ref={ref} aria-hidden="true" className="flex flex-col gap-3">
      <p className="text-sm font-semibold text-muted">Who can see my profile</p>
      <div className="relative grid grid-cols-3 rounded-full border border-white/20 bg-background p-1">
        <span
          style={{ transform: `translate3d(${index * 100}%, 0, 0)` }}
          className="absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/3)] rounded-full bg-accent transition-transform duration-500 [transition-timing-function:var(--ease-out)]"
        />
        {visibility.map(([label], i) => (
          <span
            key={label}
            className={cn(
              "relative z-10 grid min-h-11 place-items-center px-2 text-center text-xs font-bold transition-colors duration-300 sm:text-sm",
              index === i ? "text-on-brand" : "text-white/80",
            )}
          >
            {label}
          </span>
        ))}
      </div>
      <p className="min-h-6 text-sm text-muted">{visibility[index]?.[1]}</p>
    </div>
  );
}

const jobs = [
  ["Junior Backend Engineer", "Applied"],
  ["Data Analyst Intern", "Not taken forward"],
  ["QA Engineer", "Applied"],
] as const;

/** A short list of jobs where one application changes status. The swap loops only while on screen. */
export function JobsDemo() {
  return (
    <ul aria-hidden="true" className="flex flex-col gap-2">
      {jobs.map(([title, status], i) => (
        <li
          key={title}
          className="flex min-h-14 items-center justify-between gap-3 rounded-xl border border-white/12 bg-background/60 px-4"
        >
          <span className="font-semibold">{title}</span>
          {i === 0 ? (
            <span className="relative grid shrink-0 whitespace-nowrap">
              <span className="loop swap-a col-start-1 row-start-1 rounded-full border border-white/30 px-3 py-1 text-xs font-bold">Applied</span>
              <span className="loop swap-b col-start-1 row-start-1 rounded-full bg-accent px-3 py-1 text-xs font-bold text-on-brand">Shortlisted</span>
            </span>
          ) : (
            <span
              className={cn(
                "shrink-0 rounded-full border px-3 py-1 text-xs font-bold whitespace-nowrap",
                status === "Applied" ? "border-white/30" : "border-white/15 text-muted",
              )}
            >
              {status}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

const notices = ["A graduate accepted your session request.", "You were shortlisted for a job."] as const;

/** A bell with a count and notices that arrive one after another. Loops only while on screen. */
export function NotifyDemo() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-3">
      <div className="relative inline-flex size-12 items-center justify-center self-start rounded-full border border-white/20 bg-background">
        <Icon name="bell" className="size-6" />
        <span className="loop badge-pop absolute -top-1 -right-1 grid size-5 place-items-center rounded-full bg-accent text-xs font-extrabold text-on-brand tabular-nums">
          2
        </span>
      </div>
      <ul className="flex flex-col gap-2">
        {notices.map((text, i) => (
          <li
            key={text}
            style={{ animationDelay: `${i * 1.6}s` }}
            className="loop notice rounded-xl border border-white/12 bg-background/60 px-4 py-3 text-sm"
          >
            {text}
          </li>
        ))}
      </ul>
    </div>
  );
}
