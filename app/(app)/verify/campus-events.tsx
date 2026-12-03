"use client";

import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icons";
import { cn } from "@/lib/ui/cn";

type Category = "All" | "Competitions" | "Clubs & Organizations" | "Cultural" | "Academic" | "Career" | "Sports";

const CATEGORIES: Category[] = [
  "All",
  "Competitions",
  "Clubs & Organizations",
  "Cultural",
  "Academic",
  "Career",
  "Sports",
];

type CampusEvent = {
  id: string;
  category: Exclude<Category, "All">;
  tag?: string;
  title: string;
  date: string;
  location: string;
  participants: number;
  organizer: string;
};

const EVENTS: CampusEvent[] = [
  {
    id: "pc-2026",
    category: "Competitions",
    title: "IIUC Programming Contest 2026",
    date: "Apr 12, 2026 · 9:00 AM",
    location: "Central Auditorium, Kumira",
    participants: 240,
    organizer: "CSE Department & IIUC Computer Club",
  },
  {
    id: "tech-fest-2026",
    category: "Clubs & Organizations",
    title: "IIUC Tech Fest 2026",
    date: "Apr 20, 2026 · 10:00 AM",
    location: "Academic Building 1 & Central Field",
    participants: 520,
    organizer: "IIUC Computer Club",
  },
  {
    id: "nasheed-2026",
    category: "Cultural",
    title: "Islamic Cultural Program & Nasheed Evening",
    date: "Apr 25, 2026 · 4:30 PM",
    location: "Central Mosque & Auditorium",
    participants: 380,
    organizer: "IIUC Cultural & Da'wah Society",
  },
  {
    id: "female-zone-2026",
    category: "Academic",
    tag: "Female Zone",
    title: "Female Zone: Women in Tech & Research Seminar",
    date: "May 02, 2026 · 2:30 PM",
    location: "Female Campus Seminar Hall",
    participants: 165,
    organizer: "IIUC Female Zone",
  },
  {
    id: "career-webinar-2026",
    category: "Career",
    title: "Career & Higher Studies Webinar: Roadmap for Engineers",
    date: "May 08, 2026 · 8:00 PM",
    location: "Online (Zoom / IIUC Connect Live)",
    participants: 310,
    organizer: "IIUC Alumni & Career Hub",
  },
  {
    id: "sports-2026",
    category: "Sports",
    title: "Inter-Department Football & Cricket Tournament",
    date: "May 15, 2026 · 3:30 PM",
    location: "IIUC Central Sports Ground",
    participants: 190,
    organizer: "IIUC Sports Club",
  },
];

export function CampusEvents() {
  const [selected, setSelected] = useState<Category>("All");
  const [joined, setJoined] = useState<Record<string, boolean>>({});

  const filtered = selected === "All" ? EVENTS : EVENTS.filter((e) => e.category === selected);

  const toggleJoin = (id: string) => {
    setJoined((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <section aria-labelledby="campus-events-heading" className="flex flex-col gap-6 border-t border-border pt-10">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-bold tracking-widest text-accent uppercase">University Calendar</p>
          <h2 id="campus-events-heading" className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
            Campus Events, Reunions &amp; Workshops
          </h2>
        </div>
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((cat) => {
            const active = selected === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelected(cat)}
                className={cn(
                  "cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors",
                  active
                    ? "border-accent bg-accent text-on-brand"
                    : "border-border bg-surface text-muted hover:border-white/30 hover:text-foreground",
                )}
              >
                {cat === "All" ? "All Events" : cat}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {filtered.map((ev) => {
          const isJoined = Boolean(joined[ev.id]);
          return (
            <Card key={ev.id} className="flex flex-col justify-between gap-5">
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <Badge tone="neutral">{ev.category}</Badge>
                  {ev.tag ? <Badge tone="brand">{ev.tag}</Badge> : null}
                </div>
                <h3 className="text-lg leading-snug font-bold">{ev.title}</h3>
                <ul className="flex flex-col gap-2 text-sm text-muted">
                  <li className="flex items-center gap-2">
                    <Icon name="calendar" className="size-4 shrink-0 text-accent" />
                    <span>{ev.date}</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Icon name="map-pin" className="size-4 shrink-0 text-accent" />
                    <span>{ev.location}</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Icon name="users" className="size-4 shrink-0 text-accent" />
                    <span>{ev.participants + (isJoined ? 1 : 0)} Participants</span>
                  </li>
                </ul>
                <p className="text-xs text-muted">Organized by: {ev.organizer}</p>
              </div>

              <button
                type="button"
                onClick={() => toggleJoin(ev.id)}
                className={cn(
                  "button min-h-11 w-full rounded-full text-sm font-semibold transition-colors",
                  isJoined
                    ? "border border-accent/50 bg-accent/15 text-accent"
                    : "bg-accent text-on-brand hover:bg-brand-strong",
                )}
              >
                {isJoined ? "Joined ✓" : "Join Event"}
              </button>
            </Card>
          );
        })}
      </div>
    </section>
  );
}
