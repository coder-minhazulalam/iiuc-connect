"use client";

import { useEffect, useMemo, useState } from "react";

import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icons";
import { Tilt, useInView, useReducedMotion } from "@/components/motion/primitives";
import { cn } from "@/lib/ui/cn";

/*
 * The landing page's small working models (D-038, D-039). Each one does what the words beside it
 * describe, plays once when it scrolls into view, then hands over to the visitor: type in the
 * search, pick a time, choose who sees a profile. Names, roles and times are illustrative and say
 * so. With reduced motion they open in their finished state.
 */

type Person = { name: string; role: string; dept: string; tags: string[] };

const PEOPLE: Person[] = [
  { name: "Rahim Chowdhury", role: "Software engineer", dept: "cse", tags: ["node.js", "postgresql", "backend"] },
  { name: "Nusrat Jahan", role: "Data analyst", dept: "eee", tags: ["python", "sql", "analytics"] },
  { name: "Farhan Ahmed", role: "Machine learning engineer", dept: "cse", tags: ["python", "pytorch", "research"] },
  { name: "Anika Rahman", role: "Product designer", dept: "bba", tags: ["figma", "research", "ux"] },
  { name: "Tanvir Hasan", role: "Product manager", dept: "bba", tags: ["product", "analytics", "sql"] },
];

const SUGGESTIONS = ["python", "figma", "cse"] as const;
const QUERY = "pythn";

/** Edit distance, enough to forgive one slip in a word. */
function distance(a: string, b: string) {
  const row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0]!;
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const keep = row[j]!;
      row[j] = Math.min(row[j]! + 1, row[j - 1]! + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = keep;
    }
  }
  return row[b.length]!;
}

/** Every word must match: exactly, as a prefix, or within one slip. Best matches first. */
function search(query: string): { people: Person[]; forgiven: boolean } {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return { people: [], forgiven: false };
  let forgiven = false;
  const scored = PEOPLE.map((person) => {
    const haystack = [...person.name.toLowerCase().split(" "), ...person.role.toLowerCase().split(" "), person.dept, ...person.tags];
    let total = 0;
    for (const word of words) {
      let best = 0;
      for (const h of haystack) {
        if (h === word) best = Math.max(best, 3);
        else if (h.startsWith(word)) best = Math.max(best, 2);
        else if (word.length >= 4 && distance(h, word) <= 1) best = Math.max(best, 1.5);
      }
      if (best === 0) return { person, score: 0, slip: false };
      total += best;
    }
    return { person, score: total, slip: total % 1 !== 0 };
  }).filter((s) => s.score > 0);
  scored.sort((a, b) => b.score - a.score);
  forgiven = scored.some((s) => s.slip);
  return { people: scored.map((s) => s.person), forgiven };
}

/** A real search box over five illustrative people. Starts by typing a typo, then it is yours. */
export function SearchDemo() {
  const [ref, inView] = useInView<HTMLDivElement>({ once: true, threshold: 0.4 });
  const reduced = useReducedMotion();
  const [typed, setTyped] = useState(0);
  const [found, setFound] = useState(false);
  const [mine, setMine] = useState<string | null>(null);
  const [run, setRun] = useState(0);

  useEffect(() => {
    if (!inView || reduced || mine !== null) return;
    const timers: number[] = [];
    for (let i = 1; i <= QUERY.length; i++) timers.push(window.setTimeout(() => setTyped(i), 300 + i * 120));
    timers.push(window.setTimeout(() => setFound(true), 300 + QUERY.length * 120 + 500));
    return () => timers.forEach(window.clearTimeout);
  }, [inView, reduced, mine, run]);

  const value = mine ?? QUERY.slice(0, reduced ? QUERY.length : typed);
  const showResults = mine !== null || reduced || found;
  const { people, forgiven } = useMemo(() => search(value), [value]);
  const shown = showResults ? people.slice(0, 3) : [];

  return (
    <Tilt>
      <div ref={ref} className="flex flex-col gap-3 rounded-2xl border border-white/15 bg-white/[0.04] p-5 sm:p-7">
        <p className="text-sm font-semibold text-muted">Try it: example people, not real members</p>
        <form role="search" onSubmit={(event) => event.preventDefault()} className="flex flex-col gap-3">
          <label htmlFor="landing-search" className="sr-only">
            Search the example people by name, skill or department
          </label>
          <div className="flex min-h-12 items-center gap-3 rounded-full border border-white/25 bg-background px-5 transition-colors duration-300 focus-within:border-brand">
            <Icon name="search" className="shrink-0 text-muted" />
            <input
              id="landing-search"
              type="search"
              autoComplete="off"
              spellCheck={false}
              placeholder="Search by name or skill"
              value={value}
              onChange={(event) => setMine(event.target.value)}
              className="min-h-11 w-full min-w-0 bg-transparent text-base text-foreground outline-none placeholder:text-muted"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {SUGGESTIONS.map((word) => (
              <button
                key={word}
                type="button"
                onClick={() => setMine(word)}
                className="inline-flex min-h-11 items-center rounded-full border border-white/25 px-4 text-sm font-semibold text-foreground transition-colors duration-200 hover:bg-white/10"
              >
                {word}
              </button>
            ))}
            {mine !== null ? (
              <button
                type="button"
                onClick={() => {
                  setMine(null);
                  setTyped(0);
                  setFound(false);
                  setRun((n) => n + 1);
                }}
                className="inline-flex min-h-11 items-center px-2 text-sm font-semibold text-brand underline-offset-4 hover:underline"
              >
                Replay the typo
              </button>
            ) : null}
          </div>
        </form>
        <p
          role="status"
          className={cn(
            "flex min-h-6 items-center gap-2 text-sm font-semibold transition-[opacity,transform] duration-500 [transition-timing-function:var(--ease-out)]",
            showResults && value.trim() ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0",
            shown.length === 0 ? "text-muted" : "text-brand",
          )}
        >
          {shown.length > 0 ? <Icon name="check" className="size-4" /> : null}
          {/* Nothing is announced until there is something to say: an empty box is not "no match". */}
          {!showResults || !value.trim()
            ? ""
            : shown.length === 0
              ? "No match. Try a skill, a role or a department."
              : forgiven
                ? "Small typo forgiven. Best match first."
                : "Best match first."}
        </p>
        <ul className="flex min-h-[15rem] flex-col gap-3">
          {shown.map((person, i) => (
            <li
              key={person.name}
              style={{ animationDelay: `${i * 90}ms` }}
              className="[animation:rise-in_420ms_var(--ease-out)_backwards]"
            >
              <Card className="flex items-center gap-4 bg-background">
                <Avatar id={person.name} name={person.name} size={56} />
                <div className="min-w-0">
                  <p className="font-bold">{person.name}</p>
                  <p className="text-sm text-muted">{person.role}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Badge tone="accent">Graduate</Badge>
                    <Badge tone="brand" icon="shield-check">
                      Verified
                    </Badge>
                  </div>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      </div>
    </Tilt>
  );
}

const slots = ["Tue 8:00 pm", "Wed 9:30 pm", "Fri 7:00 pm"] as const;

/** Picking a free time and sending a request. It runs once by itself, then the slots are yours. */
export function RequestDemo() {
  const [ref, inView] = useInView<HTMLDivElement>({ once: true, threshold: 0.5 });
  const reduced = useReducedMotion();
  const [auto, setAuto] = useState({ chosen: -1, sent: false });
  const [mine, setMine] = useState<{ chosen: number; sent: boolean } | null>(null);
  const [hint, setHint] = useState(false);

  useEffect(() => {
    if (!inView || reduced || mine !== null) return;
    const timers = [
      window.setTimeout(() => setAuto({ chosen: 0, sent: false }), 600),
      window.setTimeout(() => setAuto({ chosen: 1, sent: false }), 1400),
      window.setTimeout(() => setAuto({ chosen: 1, sent: true }), 2400),
    ];
    return () => timers.forEach(window.clearTimeout);
  }, [inView, reduced, mine]);

  const state = mine ?? (reduced ? { chosen: 1, sent: true } : auto);

  return (
    <Tilt>
      <div ref={ref} className="flex flex-col gap-3">
        <p className="text-sm font-semibold text-muted">Try it: pick a time, then send</p>
        <Card className="flex flex-col gap-4 bg-white/[0.04]">
          <div className="flex items-center gap-3">
            <Avatar id="Sara Lee" name="Sara Lee" size={40} />
            <p className="font-bold">Sara Lee, example mentor</p>
          </div>
          <div role="group" aria-label="Free times" className="flex flex-wrap gap-2">
            {slots.map((slot, i) => (
              <button
                key={slot}
                type="button"
                aria-pressed={state.chosen === i}
                onClick={() => {
                  setHint(false);
                  setMine({ chosen: i, sent: false });
                }}
                className={cn(
                  "inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-[background-color,color,border-color,transform] duration-300 [transition-timing-function:var(--ease-out)] hover:border-white/60 active:scale-95",
                  state.chosen === i
                    ? "scale-105 border-transparent bg-accent font-bold text-on-brand hover:border-transparent"
                    : "border-white/30",
                )}
              >
                <Icon name="clock" className="size-4" />
                {slot}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              if (state.sent) return setMine({ chosen: state.chosen, sent: false });
              if (state.chosen < 0) return setHint(true);
              setHint(false);
              setMine({ chosen: state.chosen, sent: true });
            }}
            className={cn(
              "relative grid min-h-12 cursor-pointer place-items-center overflow-hidden rounded-full px-5 font-bold transition-[background-color,color,transform] duration-300 [transition-timing-function:var(--ease-out)] active:scale-[0.97]",
              state.sent ? "bg-accent text-on-brand" : "bg-white text-forest hover:bg-white/90",
            )}
          >
            <span aria-hidden={state.sent} className={cn("col-start-1 row-start-1 transition-[opacity,transform] duration-300", state.sent ? "-translate-y-3 opacity-0" : "opacity-100")}>
              Request this session
            </span>
            <span aria-hidden={!state.sent} className={cn("col-start-1 row-start-1 flex items-center gap-2 transition-[opacity,transform] duration-300", state.sent ? "opacity-100" : "translate-y-3 opacity-0")}>
              <Icon name="check" className="size-5" />
              Request sent. Press to undo
            </span>
          </button>
          <p role="status" className="min-h-5 text-sm text-muted">
            {hint ? "Choose a time first." : state.sent ? "A real request waits up to 72 hours for an answer." : ""}
          </p>
        </Card>
      </div>
    </Tilt>
  );
}

const visibility = [
  ["Everyone", "Even visitors who are not signed in can read your name, headline and work details."],
  ["IIUC members", "Only members whose affiliation is verified can find you."],
  ["Only me", "You will not appear in the directory."],
] as const;

/** The profile visibility choice. It cycles by itself while on screen until the visitor picks one. */
export function PrivacyDemo() {
  const [ref, inView] = useInView<HTMLDivElement>({ threshold: 0.3 });
  const reduced = useReducedMotion();
  const [index, setIndex] = useState(1);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (!inView || reduced || touched) return;
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % visibility.length), 2600);
    return () => window.clearInterval(timer);
  }, [inView, reduced, touched]);

  return (
    <div ref={ref} className="flex flex-col gap-3">
      <p className="text-sm font-semibold text-muted">Who can see my profile</p>
      <div role="radiogroup" aria-label="Who can see my profile" className="relative grid grid-cols-3 rounded-full border border-white/20 bg-background p-1">
        <span
          aria-hidden="true"
          style={{ transform: `translate3d(${index * 100}%, 0, 0)` }}
          className="absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/3)] rounded-full bg-accent transition-transform duration-500 [transition-timing-function:var(--ease-out)]"
        />
        {visibility.map(([label], i) => (
          <button
            key={label}
            type="button"
            role="radio"
            aria-checked={index === i}
            onClick={() => {
              setTouched(true);
              setIndex(i);
            }}
            className={cn(
              "relative z-10 grid min-h-11 cursor-pointer place-items-center rounded-full px-2 text-center text-xs font-bold transition-colors duration-300 sm:text-sm",
              index === i ? "text-on-brand" : "text-white/80 hover:text-white",
            )}
          >
            {label}
          </button>
        ))}
      </div>
      <p role="status" className="min-h-6 text-sm text-muted">
        {visibility[index]?.[1]}
      </p>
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
          className="flex min-h-14 items-center justify-between gap-3 rounded-xl border border-white/12 bg-background/60 px-4 transition-[border-color,background-color] duration-200 hover:border-white/30 hover:bg-background"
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
