import { toDhakaInput } from "@/lib/events/format";

/** How far ahead a closing date may be. The database trigger holds the same number. */
export const CLOSING_MAX_DAYS = 365;

/** Today's date, "YYYY-MM-DD", on Bangladesh's calendar. */
export const dhakaToday = (now: Date = new Date()) => toDhakaInput(now.toISOString()).slice(0, 10);

export function addDays(day: string, days: number): string {
  const at = new Date(`${day}T00:00:00Z`);
  at.setUTCDate(at.getUTCDate() + days);
  return at.toISOString().slice(0, 10);
}

/** The closing date is the last day applications are accepted. */
export const hasClosingPassed = (closesOn: string | null, today: string) =>
  closesOn !== null && closesOn < today;

/** False between a closing date passing and the hourly job that closes the post. */
export const takesApplications = (
  job: { status: string; closes_on: string | null },
  today: string,
) => job.status === "active" && !hasClosingPassed(job.closes_on, today);

/** A PostgREST `or` filter that leaves out posts whose closing date has passed. */
export const notPastClosing = (today: string) => `closes_on.is.null,closes_on.gte.${today}`;
