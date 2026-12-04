/**
 * One plain sentence per notification kind, used by the app (lib/notifications/text.ts) and by
 * the email job beside this file. No names and nothing a member typed, by design.
 */
export const NOTIFICATION_TEXT = {
  verification_approved: "Your verification was approved.",
  verification_rejected: "Your verification was not approved. Open it to read why.",
  verification_waiting: "Someone is waiting to be verified.",
  event_waiting: "An event is waiting for approval.",
  request_received: "You have a new session request.",
  request_accepted: "A graduate accepted your session request.",
  request_declined: "A graduate declined your session request.",
  request_cancelled: "A session was cancelled.",
  request_expired: "Your session request expired with no answer.",
  session_reminder: "You have a session within a day.",
  session_soon: "Your session starts within the hour.",
  session_ended: "Your session is over. Say how it went.",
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
  account_suspended: "Your account is suspended. Open it to read why.",
  account_restored: "Your account is open again.",
} as const;
