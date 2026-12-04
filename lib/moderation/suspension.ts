import { z } from "zod";

/** The same limits as suspend_member and restore_member in the database. */
export const suspensionSchema = z.object({
  userId: z.uuid(),
  reason: z
    .string()
    .trim()
    .min(5, { error: "Write a few words, at least 5 characters." })
    .max(500, { error: "Use 500 characters or fewer." }),
});

export type SuspensionFormState = {
  status: "idle" | "error";
  message?: string;
  /** What was typed, so a refusal does not lose it. */
  reason?: string;
};

/** The database's own words (raised in the suspension migration) as sentences for admins. */
const TEXT = new Map([
  ["not for you", "Only another admin can do this."],
  ["not yourself", "You cannot suspend yourself."],
  ["not an admin", "Admins cannot be suspended here."],
  ["no such member", "This account no longer exists."],
  ["already suspended", "This member is already suspended. Reload the page."],
  ["not suspended", "This member is not suspended any more. Reload the page."],
  ["email not confirmed", "This account has not confirmed its email, so it can reach nothing yet."],
  ["give a reason", "Write a few words, at least 5 characters."],
]);

/** Undefined for anything unexpected, which the caller logs. */
export const suspensionMessage = (message: string | undefined) => (message ? TEXT.get(message) : undefined);
