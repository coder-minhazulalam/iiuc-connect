import { z } from "zod";

import type { Database } from "@/types/database.types";

export type ReportKind = Database["public"]["Enums"]["report_kind"];
export type ReportReason = Database["public"]["Enums"]["report_reason"];

export const REASONS: Record<ReportReason, string> = {
  harassment: "Harassment or threats",
  false_identity: "False identity",
  spam: "Spam or scam",
  offensive: "Offensive content",
  other: "Something else",
};
const REASON_KEYS = Object.keys(REASONS) as [ReportReason, ...ReportReason[]];

/** The same limits as send_report in the database. */
export const reportSchema = z
  .object({
    kind: z.enum(["member", "job", "event"]),
    targetId: z.uuid(),
    reason: z.enum(REASON_KEYS, { error: "Choose a reason." }),
    note: z
      .string()
      .trim()
      .max(1000, { error: "Use 1,000 characters or fewer." })
      .transform((value) => value || undefined),
  })
  .refine((r) => r.reason !== "other" || r.note !== undefined, {
    path: ["note"],
    error: "Say in a few words what is wrong.",
  });

export type ReportFormState = {
  status: "idle" | "error" | "sent";
  message?: string;
  fieldErrors?: { reason?: string; note?: string };
  /** What was chosen and typed, so a refusal does not lose it. */
  values?: { reason: string; note: string };
};

/** The database's own words (raised in send_report) as sentences for members. */
const TEXT = new Map([
  ["already reported", "You have already reported this, and an admin has not finished with it yet."],
  ["too many reports", "You have sent 10 reports in the last 24 hours. Try again tomorrow."],
  ["not for you", "You can only report what you can see. It may have been removed or closed."],
  ["your own", "This is yours, so it cannot be reported."],
  ["say what is wrong", "Say in a few words what is wrong."],
  ["choose a reason", "Choose a reason."],
  ["too long", "Use 1,000 characters or fewer."],
]);

/** Undefined for anything unexpected, which the caller logs. */
export const reportMessage = (message: string | undefined) => (message ? TEXT.get(message) : undefined);

/** A report's copy of what it is about: the first line is its name or title. */
export function splitSnapshot(snapshot: string) {
  const [first = "", ...rest] = snapshot.split("\n");
  return { title: first.trim() || "Name not given", text: rest.join("\n").trim() };
}
