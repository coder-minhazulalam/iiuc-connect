"use server";

import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/auth/session";
import { reportMessage, reportSchema, type ReportFormState } from "@/lib/moderation/report";
import { createClient } from "@/lib/supabase/server";

/** The database decides whether they may report this, and refuses a second one. */
export async function sendReport(_previous: ReportFormState, formData: FormData): Promise<ReportFormState> {
  if (!(await getCurrentUser())) redirect("/sign-in");

  const values = {
    reason: String(formData.get("reason") ?? ""),
    note: String(formData.get("note") ?? "").slice(0, 1100),
  };
  const parsed = reportSchema.safeParse({
    kind: formData.get("kind"),
    targetId: formData.get("targetId"),
    ...values,
  });
  if (!parsed.success) {
    const fieldErrors: NonNullable<ReportFormState["fieldErrors"]> = {};
    for (const issue of parsed.error.issues) {
      const field = issue.path[0];
      if (field === "reason" || field === "note") fieldErrors[field] ??= issue.message;
    }
    const known = Object.values(fieldErrors)[0];
    return { status: "error", message: known ?? "Reload the page and try again.", fieldErrors, values };
  }

  const { kind, targetId, reason, note } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("send_report", {
    p_kind: kind,
    p_target: targetId,
    p_reason: reason,
    p_note: note,
  });
  if (error) {
    const known = reportMessage(error.message);
    if (!known) console.error("send report failed:", error.code);
    return { status: "error", message: known ?? "We could not send this. Nothing was saved. Try again.", values };
  }
  return { status: "sent" };
}
