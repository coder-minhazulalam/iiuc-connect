/** The admin record (/admin/audit): rows of the logs put into plain words, and the place in a long list. */

export const VIEWS = {
  decisions: "Decisions",
  status: "Status log",
  suspensions: "Suspensions",
  sections: "Sections",
  events: "Events",
} as const;

export type View = keyof typeof VIEWS;

export const parseView = (value: unknown): View =>
  typeof value === "string" && Object.hasOwn(VIEWS, value) ? (value as View) : "decisions";

export const PAGE_SIZE = 25;

/** Written by the system or by the scripts that set up made-up and test members: no admin decided these. */
const NOT_DECISIONS = ["auth:email_confirmed", "demo", "e2e", "e2e reset", "uat"];

export const STATUS_LOG_FILTER = `evidence_ref.is.null,evidence_ref.not.in.(${NOT_DECISIONS.map((ref) => `"${ref}"`).join(",")})`;

/** The last row shown: its time, and its id to order rows made in the same moment. */
export type Position = { at: string; id: string };

const TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$/;
const NUMBER_ID = /^\d{1,18}$/;
const UUID_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** "2026-02-31" reads as a date to Date.parse, and the database refuses it. */
const onCalendar = (day: string) => {
  const read = new Date(`${day}T00:00:00Z`);
  return !Number.isNaN(read.getTime()) && read.toISOString().startsWith(day);
};

export const formatPosition = ({ at, id }: Position) => `${at}~${id}`;

/**
 * What the address carries goes into a database filter, so only an exact time and id pass.
 * Suspensions are numbered and the other tables use uuids; with a view, the other kind is ignored.
 */
export function parsePosition(value: unknown, view?: View): Position | null {
  if (typeof value !== "string") return null;
  const [at = "", id = "", ...rest] = value.split("~");
  const numbered = NUMBER_ID.test(id);
  const fits = (numbered || UUID_ID.test(id)) && (view === undefined || numbered === (view === "suspensions"));
  return rest.length === 0 && TIME.test(at) && onCalendar(at.slice(0, 10)) && !Number.isNaN(Date.parse(at)) && fits
    ? { at, id }
    : null;
}

/** The rows after this place, newest first. */
export const olderThan = (column: "created_at" | "decided_at", { at, id }: Position) =>
  `${column}.lt."${at}",and(${column}.eq."${at}",id.lt."${id}")`;

/** Takes one row more than a page holds, to know whether there is another page. */
export function takePage<T>(rows: T[], size: number, place: (row: T) => Position) {
  const shown = rows.slice(0, size);
  const last = rows.length > size ? shown.at(-1) : undefined;
  return { rows: shown, older: last ? formatPosition(place(last)) : null };
}

export function recordHref(view: View, before?: string) {
  const query = new URLSearchParams();
  if (view !== "decisions") query.set("view", view);
  if (before) query.set("before", before);
  return query.size > 0 ? `/admin/audit?${query}` : "/admin/audit";
}

export type Line = {
  id: string;
  at: string;
  title: string;
  memberId: string | null;
  eventId?: string;
  details: string[];
  note: string | null;
};

type Person = { full_name: string | null } | null;

const memberName = (id: string | null, person: Person) =>
  id === null ? "A member who has left" : person?.full_name?.trim() || "Name not given";

const byAdmin = (id: string | null, person: Person) =>
  `By ${id === null ? "an admin who has left" : person?.full_name?.trim() || "an admin with no name"}`;

export function decisionLine(row: {
  id: string;
  decided_at: string | null;
  status: string;
  claimed_affiliation: string;
  claimed_batch: string | null;
  claimed_graduation_year: number | null;
  review_notes: string | null;
  user_id: string;
  reviewer_id: string | null;
  member: Person;
  reviewer: Person;
}): Line {
  const graduate = row.claimed_affiliation === "alumni";
  const claim = [
    graduate ? `graduate${row.claimed_graduation_year ? ` of ${row.claimed_graduation_year}` : ""}` : "student",
    row.claimed_batch ? `batch ${row.claimed_batch}` : null,
  ]
    .filter(Boolean)
    .join(", ");
  return {
    id: row.id,
    at: row.decided_at ?? "",
    title: `${memberName(row.user_id, row.member)}: ${row.status === "approved" ? "approved" : "refused"} as a ${graduate ? "graduate" : "student"}`,
    memberId: row.user_id,
    details: [`Claimed: ${claim}`, byAdmin(row.reviewer_id, row.reviewer)],
    note: row.review_notes,
  };
}

const BECAME: Record<string, string> = {
  verified_student: "verified as a student",
  verified_alumni: "verified as a graduate",
  trusted_member: "marked as trusted",
  affiliation_pending: "sent a claim",
  suspended: "suspended",
};

export function statusLine(row: {
  id: string;
  created_at: string;
  from_status: string;
  to_status: string;
  evidence_ref: string | null;
  notes: string | null;
  user_id: string | null;
  actor_id: string | null;
  member: Person;
  actor: Person;
}): Line {
  const own = row.actor_id !== null && row.actor_id === row.user_id;
  let words: string;
  if (row.from_status === "suspended") words = "suspension lifted";
  else if (row.from_status === "verified_student" && row.to_status === "verified_alumni") words = "became a graduate";
  else if (row.to_status !== "email_verified") words = BECAME[row.to_status] ?? "status changed";
  else if (row.from_status === "unverified") words = "confirmed their email";
  else if (row.from_status !== "affiliation_pending") words = "verification removed";
  // A refusal must carry a note and a withdrawal has none, also after the people are gone.
  else if (row.notes) words = "claim refused";
  else words = own ? "withdrew their claim" : "claim withdrawn";

  // A suspension names its admin only in its own record, so members cannot read who it was.
  const suspension = row.evidence_ref?.startsWith("suspension:") ?? false;
  const details = suspension
    ? ["Who and why: see Suspensions"]
    : own || row.actor_id === null
      ? []
      : [byAdmin(row.actor_id, row.actor)];

  return {
    id: row.id,
    at: row.created_at,
    title: `${memberName(row.user_id, row.member)}: ${words}`,
    memberId: row.user_id,
    details,
    note: row.notes,
  };
}

export function suspensionLine(row: {
  id: number;
  created_at: string;
  action: string;
  reason: string;
  user_id: string;
  actor_id: string | null;
  member: Person;
  actor: Person;
}): Line {
  return {
    id: String(row.id),
    at: row.created_at,
    title: `${memberName(row.user_id, row.member)}: ${row.action === "lifted" ? "suspension lifted" : "suspended"}`,
    memberId: row.user_id,
    details: [byAdmin(row.actor_id, row.actor)],
    note: row.reason,
  };
}

const CAUSES: Record<string, string> = {
  approval: "When their claim was approved",
  directory_import: "From an upload of the student directory",
  admin_applied: "Taken from the directory by an admin",
  batch_corrected: "Batch corrected by an admin",
};

export function sectionLine(row: {
  id: string;
  created_at: string;
  cause: string;
  old_batch: string | null;
  new_batch: string | null;
  old_section: string | null;
  new_section: string | null;
  reason: string | null;
  user_id: string | null;
  actor_id: string | null;
  member: Person;
  actor: Person;
}): Line {
  const changes = (
    [
      ["batch", row.old_batch, row.new_batch],
      ["section", row.old_section, row.new_section],
    ] as const
  )
    .filter(([, before, after]) => before !== after)
    .map(([what, before, after]) => `${what} ${before ?? "none"} to ${after ?? "none"}`);
  return {
    id: row.id,
    at: row.created_at,
    title: `${memberName(row.user_id, row.member)}: ${
      changes.join(", ") || `batch ${row.new_batch ?? "none"}, section ${row.new_section ?? "none"}, unchanged`
    }`,
    memberId: row.user_id,
    details: [CAUSES[row.cause] ?? "Changed", byAdmin(row.actor_id, row.actor)],
    note: row.reason,
  };
}

/** Who decided about an event cannot be read by anyone signed in, admins included. */
export function eventLine(row: {
  id: string;
  created_at: string;
  action: string;
  reason: string | null;
  event_id: string;
  event: { title: string } | null;
}): Line {
  return {
    id: row.id,
    at: row.created_at,
    title: `${row.event?.title ?? "An event"}: ${row.action}`,
    memberId: null,
    eventId: row.event_id,
    details: [],
    note: row.reason,
  };
}
