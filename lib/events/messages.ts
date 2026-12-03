/** The database's own words (raised in the events migration) as sentences for members. */
const TEXT: Record<string, string> = {
  "not verified": "Only verified members can do this.",
  "too many events": "You already have 3 events waiting or upcoming. Cancel one, or wait until one is over.",
  "starts too soon": "It must start at least 24 hours from now, so an admin has time to check it.",
  "starts too soon to change": "The new start must be at least an hour from now.",
  "starts too late": "It can start 180 days from now at most.",
  "no batch": "Your batch is not set, so you cannot choose it. Ask an admin to add it.",
  "no section": "Your section is not confirmed yet, so you cannot choose it.",
  "seats below going": "More people than that are already going.",
  "already started": "It has already started.",
  "already over": "It is already over.",
  "already decided": "This event was already decided or withdrawn.",
  "organiser left the group": "The organiser is no longer in that group, so it cannot be approved. Reject it with a reason.",
  "give a reason": "Write a reason of at least 5 characters. The organiser will see it.",
  "your own event": "This is your own event.",
  "not for you": "This event is not open to you. It may have been cancelled.",
  "not open": "This event is not open any more.",
};

export function eventMessage(message: string | undefined, fallback: string): string {
  return (message && TEXT[message]) || fallback;
}

/** Refusals that are part of normal use and need no server log. */
export const isExpectedRefusal = (message: string | undefined) => !!message && message in TEXT;
