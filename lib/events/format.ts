import { sectionLabel } from "@/lib/groups/section";

const ZONE = "Asia/Dhaka";

/** Same order as the database type. */
export const EVENT_TYPES = ["gathering", "workshop", "other"] as const;

export const EVENT_TYPE_LABEL: Record<(typeof EVENT_TYPES)[number], string> = {
  gathering: "Get-together",
  workshop: "Workshop",
  other: "Event",
};

const pieces = new Intl.DateTimeFormat("en-CA", {
  timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});

/** A stored time as a datetime-local input wants it, on Bangladesh's clock. */
export function toDhakaInput(iso: string): string {
  const at = Object.fromEntries(pieces.formatToParts(new Date(iso)).map((p) => [p.type, p.value]));
  return `${at.year}-${at.month}-${at.day}T${at.hour}:${at.minute}`;
}

/** What a datetime-local input sent, read as Bangladesh time (UTC+6 all year). Null when it is not a real time. */
export function fromDhakaInput(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const at = new Date(`${value}:00+06:00`);
  if (Number.isNaN(at.getTime())) return null;
  // Some engines roll 30 February over to March, so it must read back the same.
  return toDhakaInput(at.toISOString()) === value ? at.toISOString() : null;
}

const day = new Intl.DateTimeFormat("en-GB", { timeZone: ZONE, weekday: "short", day: "numeric", month: "short" });
const clock = new Intl.DateTimeFormat("en-GB", { timeZone: ZONE, hour: "numeric", minute: "2-digit", hour12: true });

/** "Thu 10 Dec, 6:30 pm to 8:00 pm" in Bangladesh time. */
export function eventWhen(startsAt: string, endsAt: string): string {
  const [from, to] = [new Date(startsAt), new Date(endsAt)];
  const last = day.format(from) === day.format(to) ? clock.format(to) : `${day.format(to)}, ${clock.format(to)}`;
  return `${day.format(from)}, ${clock.format(from)} to ${last}`;
}

type Audience = {
  audience: "community" | "batch" | "section";
  batch: string | null;
  section_letter: string | null;
  section_gender: string | null;
};

export function audienceLabel(event: Audience): string {
  if (event.audience === "community") return "All of CSE";
  if (event.audience === "batch" || !event.section_letter || !event.section_gender) return `Batch ${event.batch}`;
  return `Batch ${event.batch}, ${sectionLabel(event.section_letter, event.section_gender)}`;
}

export function seatsLabel(going: number, seats: number | null): string {
  if (seats === null) return going === 0 ? "Nobody going yet" : `${going} going`;
  const left = seats - going;
  return left <= 0 ? `${going} going, full` : `${going} going, ${left} ${left === 1 ? "seat" : "seats"} left`;
}
