import { z } from "zod";

/**
 * A few words an admin must write to suspend, lift, close a job or close a report.
 * The same limits as the functions in the database.
 */
export const noteSchema = z.object({
  id: z.uuid(),
  reason: z
    .string()
    .trim()
    .min(5, { error: "Write a few words, at least 5 characters." })
    .max(500, { error: "Use 500 characters or fewer." }),
});

export type NoteFormState = {
  status: "idle" | "error";
  message?: string;
  /** What was typed, so a refusal does not lose it. */
  reason?: string;
};

/** The database's own words (raised in the suspension and report migrations) as sentences for admins. */
const TEXT = new Map([
  ["not for you", "Only another admin can do this."],
  ["not yourself", "You cannot suspend yourself."],
  ["not an admin", "Admins cannot be suspended here."],
  ["no such member", "This account no longer exists."],
  ["already suspended", "This member is already suspended. Reload the page."],
  ["not suspended", "This member is not suspended any more. Reload the page."],
  ["email not confirmed", "This account has not confirmed its email, so it can reach nothing yet."],
  ["give a reason", "Write a few words, at least 5 characters."],
  ["write a note", "Write a few words, at least 5 characters."],
  ["no such job", "This job no longer exists."],
  ["your own", "This job is yours. Close it as its poster."],
  ["already closed", "This is already closed. Reload the page."],
]);

/** Undefined for anything unexpected, which the caller logs. */
export const noteMessage = (message: string | undefined) => (message ? TEXT.get(message) : undefined);
