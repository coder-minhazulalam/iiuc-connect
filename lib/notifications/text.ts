import type { Enums } from "@/types/database.types";

type Kind = Enums<"notification_kind">;

const TEXT: Record<Kind, string> = {
  request_received: "You have a new session request.",
  request_accepted: "A graduate accepted your session request.",
  request_declined: "A graduate declined your session request.",
  request_cancelled: "A session was cancelled.",
  request_expired: "Your session request expired with no answer.",
  application_received: "Someone applied to your job.",
  application_shortlisted: "You were shortlisted for a job.",
  application_rejected: "A job application was not taken forward.",
  application_withdrawn: "An applicant withdrew from your job.",
  event_approved: "Your event was approved.",
  event_rejected: "Your event was not approved. Open it to read why.",
  event_expired: "Your event's start time passed before an admin could check it.",
  event_changed: "An event you joined has a new time or place.",
  event_cancelled: "An event was cancelled.",
  event_place_free: "A seat opened up. You are going to an event.",
  event_reminder: "An event you are part of starts within a day.",
  event_new: "There is a new event for your batch or section.",
};

/** One plain sentence per kind. A row holds no names or free text by design. */
export function notificationText(kind: Kind): string {
  return TEXT[kind] ?? "Something changed.";
}

/** Never emailed: one batch could use the whole daily limit, and a daily job is too slow for a reminder (D-061). */
const IN_APP_ONLY: readonly Kind[] = ["event_new", "event_reminder"];

export const EMAILED_KINDS = (Object.keys(TEXT) as Kind[]).filter((kind) => !IN_APP_ONLY.includes(kind));
