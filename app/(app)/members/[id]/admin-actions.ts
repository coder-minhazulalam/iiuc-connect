"use server";

import { redirect } from "next/navigation";

import { getCurrentAdmin } from "@/lib/auth/admin";
import { suspensionMessage, suspensionSchema, type SuspensionFormState } from "@/lib/moderation/suspension";
import { createClient } from "@/lib/supabase/server";

async function run(action: "suspend" | "lift", formData: FormData): Promise<SuspensionFormState> {
  // The page checks this too; an action can be called without the page. The database checks again.
  if (!(await getCurrentAdmin())) redirect("/dashboard");

  const typed = String(formData.get("reason") ?? "");
  const parsed = suspensionSchema.safeParse({ userId: formData.get("userId"), reason: typed });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return {
      status: "error",
      message: issue?.path[0] === "reason" ? issue.message : "Reload the page and try again.",
      reason: typed,
    };
  }

  const { userId, reason } = parsed.data;
  const supabase = await createClient();
  const { error } =
    action === "suspend"
      ? await supabase.rpc("suspend_member", { p_user: userId, p_reason: reason })
      : await supabase.rpc("restore_member", { p_user: userId, p_note: reason });
  if (error) {
    const known = suspensionMessage(error.message);
    if (!known) console.error(`${action} member failed:`, error.code);
    return { status: "error", message: known ?? "We could not save this. Nothing changed. Try again.", reason: typed };
  }
  redirect(`/members/${userId}?done=${action}`);
}

export async function suspendMember(_previous: SuspensionFormState, formData: FormData) {
  return run("suspend", formData);
}

export async function liftSuspension(_previous: SuspensionFormState, formData: FormData) {
  return run("lift", formData);
}
