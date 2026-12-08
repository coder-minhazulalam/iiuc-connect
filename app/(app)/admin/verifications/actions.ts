"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getCurrentAdmin } from "@/lib/auth/admin";
import { createClient } from "@/lib/supabase/server";
import { decisionSchema } from "@/lib/verification/decision";
import type { DecisionFormState } from "@/lib/verification/form-state";

export async function decideClaim(
  _previous: DecisionFormState,
  formData: FormData,
): Promise<DecisionFormState> {
  // The page checks this too; an action can be called without the page.
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/dashboard");

  const parsed = decisionSchema.safeParse({
    requestId: formData.get("requestId"),
    decision: formData.get("decision"),
    notes: formData.get("notes") ?? "",
    confirmed: formData.get("confirmed") ?? "",
  });
  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Check the form and try again.",
    };
  }

  const { requestId, decision, notes } = parsed.data;
  const supabase = await createClient();

  // Row Level Security decides whether this admin may decide this request.
  // The database also writes the member's new status and the audit event.
  const { data, error } = await supabase
    .from("verification_requests")
    .update({
      status: decision === "approve" ? "approved" : "rejected",
      review_notes: notes || null,
    })
    .eq("id", requestId)
    .select("id");

  if (error) {
    if (error.code === "23505") {
      return {
        status: "error",
        message:
          "That student ID is already linked to another member. Check whether this person has a second account.",
      };
    }
    console.error("decision failed:", error.code);
    return {
      status: "error",
      message: "We could not save the decision. Nothing changed. Try again.",
    };
  }

  if (!data || data.length === 0) {
    return {
      status: "error",
      message: "This request was already decided, or it no longer exists.",
    };
  }

  redirect(`/admin/verifications?done=${decision}`);
}

export async function toggleUserRestriction(
  userId: string,
  nextRestricted: boolean,
): Promise<{ ok: boolean; restrictedUntil?: string | null; error?: string }> {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/dashboard");
  if (!/^[0-9a-f-]{36}$/i.test(userId)) {
    return { ok: false, error: "Invalid member ID." };
  }

  const supabase = await createClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = supabase as any;
  const { data: rpcUntil, error: rpcErr } = await db.rpc("admin_restrict_member", {
    p_user_id: userId,
    p_restrict: nextRestricted,
    p_days: 3,
  });

  if (rpcErr) {
    // Fallback if migration has not been applied yet: toggle verification_status directly.
    const { data: target } = await supabase
      .from("profiles")
      .select("affiliation, role")
      .eq("id", userId)
      .maybeSingle();
    if (!target || target.role === "admin") {
      return { ok: false, error: "Could not update restriction for this member." };
    }
    const fallbackStatus = nextRestricted
      ? "suspended"
      : target.affiliation === "alumni"
        ? "verified_alumni"
        : target.affiliation === "student"
          ? "verified_student"
          : "unverified";
    const { error: updErr } = await supabase
      .from("profiles")
      .update({ verification_status: fallbackStatus })
      .eq("id", userId);
    if (updErr) {
      return { ok: false, error: "Could not update restriction. Please try again." };
    }
  }

  revalidatePath("/admin/verifications");
  revalidatePath("/admin");
  revalidatePath("/admin/suspended");
  revalidatePath("/directory");
  return {
    ok: true,
    restrictedUntil:
      typeof rpcUntil === "string"
        ? rpcUntil
        : nextRestricted
          ? new Date(Date.now() + 3 * 86_400_000).toISOString()
          : null,
  };
}

export async function deleteMemberByAdmin(
  userId: string,
): Promise<{ ok: boolean; error?: string }> {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/dashboard");
  if (!/^[0-9a-f-]{36}$/i.test(userId)) {
    return { ok: false, error: "Invalid member ID." };
  }

  const supabase = await createClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = supabase as any;
  const { error } = await db.rpc("admin_delete_member", { p_user_id: userId });
  if (error) {
    return {
      ok: false,
      error:
        "Could not delete member. Apply the latest SQL migration (admin_delete_member) and try again.",
    };
  }

  revalidatePath("/admin/verifications");
  revalidatePath("/admin");
  revalidatePath("/directory");
  revalidatePath("/messages");
  return { ok: true };
}

export async function adminDecideEvent(
  eventId: string,
  decision: "approved" | "rejected",
): Promise<{ ok: boolean; error?: string }> {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/dashboard");
  if (!/^[0-9a-f-]{36}$/i.test(eventId)) {
    return { ok: false, error: "Invalid event ID." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("decide_event", {
    p_event: eventId,
    p_approve: decision === "approved",
    p_note: "",
  });
  if (error) {
    return { ok: false, error: "Could not update event status." };
  }

  revalidatePath("/admin/verifications");
  revalidatePath("/admin/events");
  revalidatePath("/events");
  revalidatePath("/campusLife");
  return { ok: true };
}

export async function adminDeleteEvent(
  eventId: string,
): Promise<{ ok: boolean; error?: string }> {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/dashboard");
  if (!/^[0-9a-f-]{36}$/i.test(eventId)) {
    return { ok: false, error: "Invalid event ID." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("events").delete().eq("id", eventId);
  if (error) {
    return { ok: false, error: "Could not delete event." };
  }

  revalidatePath("/admin/verifications");
  revalidatePath("/admin/events");
  revalidatePath("/events");
  revalidatePath("/campusLife");
  return { ok: true };
}

export async function toggleJobStatus(jobId: string, nextStatus: "active" | "closed") {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/dashboard");
  if (!/^[0-9a-f-]{36}$/i.test(jobId)) return;

  const supabase = await createClient();
  await supabase
    .from("jobs")
    .update({ status: nextStatus })
    .eq("id", jobId);

  revalidatePath("/admin/verifications");
}

export async function decideGroupMember(
  memberId: string,
  decision: "approved" | "rejected",
): Promise<{ ok: boolean; error?: string }> {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/dashboard");
  if (!/^[0-9a-f-]{36}$/i.test(memberId)) {
    return { ok: false, error: "Invalid request ID." };
  }

  const supabase = await createClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = supabase as any;
  const { error } = await db
    .from("batch_group_members")
    .update({ status: decision, decided_at: new Date().toISOString() })
    .eq("id", memberId);

  if (error) {
    return { ok: false, error: "Could not update group membership." };
  }

  revalidatePath("/admin/verifications");
  revalidatePath("/profile");
  revalidatePath("/messages");
  return { ok: true };
}

export async function approveMemberDirect(
  userId: string,
  affiliation: "student" | "alumni",
): Promise<{ ok: boolean; error?: string }> {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/dashboard");
  if (!/^[0-9a-f-]{36}$/i.test(userId)) {
    return { ok: false, error: "Invalid member ID." };
  }

  const supabase = await createClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = supabase as any;
  const { error } = await db.rpc("admin_verify_member", {
    p_user_id: userId,
    p_affiliation: affiliation,
  });

  if (error) {
    return { ok: false, error: "Could not approve member. Make sure the admin_verify_member SQL migration is applied." };
  }

  revalidatePath("/admin/verifications");
  revalidatePath("/admin");
  revalidatePath("/directory");
  revalidatePath("/Network");
  revalidatePath(`/members/${userId}`);
  return { ok: true };
}

export async function moderateGroupMember(
  memberId: string,
  action: "mute" | "unmute" | "remove",
): Promise<{ ok: boolean; error?: string }> {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/dashboard");
  if (!/^[0-9a-f-]{36}$/i.test(memberId)) {
    return { ok: false, error: "Invalid member record ID." };
  }

  const supabase = await createClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = supabase as any;

  if (action === "remove") {
    const { error } = await db
      .from("batch_group_members")
      .delete()
      .eq("id", memberId);
    if (error) return { ok: false, error: "Could not remove member from group." };
  } else {
    const nextStatus = action === "mute" ? "rejected" : "approved";
    const { error } = await db
      .from("batch_group_members")
      .update({ status: nextStatus, decided_at: new Date().toISOString() })
      .eq("id", memberId);
    if (error) return { ok: false, error: "Could not update member status." };
  }

  revalidatePath("/admin/verifications");
  revalidatePath("/admin/profile");
  revalidatePath("/messages");
  return { ok: true };
}
