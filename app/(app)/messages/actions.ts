"use server";

import { revalidatePath } from "next/cache";

import { getCurrentUser } from "@/lib/auth/session";
import { recommendBatchGroups } from "@/lib/groups/chat";
import { createClient } from "@/lib/supabase/server";
import { isVerified } from "@/lib/verification/status";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function untypedDb(supabase: Awaited<ReturnType<typeof createClient>>): any {
  return supabase;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function requestJoinBatchGroup(
  groupId: string,
): Promise<{ ok: boolean; error?: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Please sign in first." };
  if (!UUID_RE.test(groupId)) return { ok: false, error: "Invalid group." };

  const supabase = await createClient();
  const db = untypedDb(supabase);

  const [{ data: profile }, { data: myGroups }, { data: claimRow }] = await Promise.all([
    supabase
      .from("profiles")
      .select("batch, verification_status, role")
      .eq("id", user.id)
      .maybeSingle(),
    supabase.rpc("my_groups").maybeSingle(),
    supabase
      .from("verification_requests")
      .select("claimed_section_gender")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  if (!profile) return { ok: false, error: "Profile not found." };
  if (profile.role !== "admin" && !isVerified(profile.verification_status)) {
    return {
      ok: false,
      error: "Account verification is required before joining a batch group.",
    };
  }

  const { data: group, error: groupErr } = await db
    .from("batch_groups")
    .select("id, batch, gender, kind, title")
    .eq("id", groupId)
    .maybeSingle();

  if (groupErr || !group) {
    return {
      ok: false,
      error: "Batch group not available yet. Please ask an admin to run the chat migration.",
    };
  }

  const sectionGender = myGroups?.section_gender
    ? String(myGroups.section_gender)
    : claimRow?.claimed_section_gender
      ? String(claimRow.claimed_section_gender)
      : null;

  if (profile.role !== "admin") {
    const allowed = recommendBatchGroups(profile.batch, sectionGender);
    const matches = allowed.some(
      (spec) => spec.batch === String(group.batch) && spec.gender === group.gender,
    );
    if (!matches) {
      return {
        ok: false,
        error: "You can only request to join your own recommended batch group.",
      };
    }
  }

  const { data: existing } = await db
    .from("batch_group_members")
    .select("id, status")
    .eq("group_id", groupId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (existing?.status === "approved" || existing?.status === "pending") {
    return { ok: true };
  }

  if (existing?.id) {
    const { error: updErr } = await db
      .from("batch_group_members")
      .update({ status: "pending", decided_at: null })
      .eq("id", existing.id);
    if (updErr) return { ok: false, error: "Could not submit join request." };
  } else {
    const { error: insErr } = await db
      .from("batch_group_members")
      .insert({ group_id: groupId, user_id: user.id, status: "pending" });
    if (insErr) return { ok: false, error: "Could not submit join request." };
  }

  revalidatePath("/messages");
  revalidatePath("/Community");
  revalidatePath("/sessions");
  revalidatePath("/admin/verifications");
  return { ok: true };
}

export async function sendGroupMessage(
  groupId: string,
  body: string,
  attachment?: { url: string; name: string; type: string } | null,
): Promise<{ ok: boolean; error?: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Please sign in first." };
  if (!UUID_RE.test(groupId)) return { ok: false, error: "Invalid group." };

  const trimmed = body.trim();
  const hasAttachment = Boolean(attachment?.url);
  if (!trimmed && !hasAttachment) {
    return { ok: false, error: "Message or attachment cannot be empty." };
  }
  if (trimmed.length > 2000) {
    return { ok: false, error: "Message is too long (max 2000 characters)." };
  }
  if (attachment?.url && attachment.url.length > 2_500_000) {
    return { ok: false, error: "File is too large (max ~1.8 MB)." };
  }

  const supabase = await createClient();
  const db = untypedDb(supabase);

  const [{ data: profile }, { data: membership }] = await Promise.all([
    supabase.from("profiles").select("role").eq("id", user.id).maybeSingle(),
    db
      .from("batch_group_members")
      .select("status")
      .eq("group_id", groupId)
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);

  const isAdmin = profile?.role === "admin";
  if (!isAdmin && membership?.status !== "approved") {
    return {
      ok: false,
      error: "Admin approval is required before sending messages in this group.",
    };
  }

  const payload = hasAttachment
    ? {
        group_id: groupId,
        sender_id: user.id,
        body: trimmed || (attachment?.name ? `Sent ${attachment.name}` : "Attachment"),
        attachment_url: attachment!.url,
        attachment_name: attachment!.name.slice(0, 180),
        attachment_type: attachment!.type.slice(0, 120),
      }
    : {
        group_id: groupId,
        sender_id: user.id,
        body: trimmed,
      };

  const { error } = await db.from("batch_group_messages").insert(payload);

  if (error) {
    return {
      ok: false,
      error: hasAttachment
        ? "Could not send attachment. Make sure the attachments SQL migration is run."
        : "Could not send message. Please try again.",
    };
  }

  revalidatePath("/messages");
  return { ok: true };
}

export async function editGroupMessage(
  messageId: string,
  newBody: string,
): Promise<{ ok: boolean; error?: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Please sign in first." };
  if (!UUID_RE.test(messageId)) return { ok: false, error: "Invalid message." };

  const trimmed = newBody.trim();
  if (!trimmed) return { ok: false, error: "Message cannot be empty." };
  if (trimmed.length > 2000) {
    return { ok: false, error: "Message is too long (max 2000 characters)." };
  }

  const supabase = await createClient();
  const db = untypedDb(supabase);

  const [{ data: profile }, { data: msg }] = await Promise.all([
    supabase.from("profiles").select("role").eq("id", user.id).maybeSingle(),
    db
      .from("batch_group_messages")
      .select("id, sender_id")
      .eq("id", messageId)
      .maybeSingle(),
  ]);

  if (!msg) return { ok: false, error: "Message not found." };
  const isAdmin = profile?.role === "admin";
  if (!isAdmin && msg.sender_id !== user.id) {
    return { ok: false, error: "You can only edit your own messages." };
  }

  const { error } = await db
    .from("batch_group_messages")
    .update({ body: trimmed })
    .eq("id", messageId);

  if (error) return { ok: false, error: "Could not edit message." };

  revalidatePath("/messages");
  return { ok: true };
}

export async function deleteGroupMessage(
  messageId: string,
): Promise<{ ok: boolean; error?: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Please sign in first." };
  if (!UUID_RE.test(messageId)) return { ok: false, error: "Invalid message." };

  const supabase = await createClient();
  const db = untypedDb(supabase);

  const [{ data: profile }, { data: msg }] = await Promise.all([
    supabase.from("profiles").select("role").eq("id", user.id).maybeSingle(),
    db
      .from("batch_group_messages")
      .select("id, sender_id")
      .eq("id", messageId)
      .maybeSingle(),
  ]);

  if (!msg) return { ok: false, error: "Message not found." };
  const isAdmin = profile?.role === "admin";
  if (!isAdmin && msg.sender_id !== user.id) {
    return { ok: false, error: "You can only delete your own messages." };
  }

  const { error } = await db
    .from("batch_group_messages")
    .delete()
    .eq("id", messageId);

  if (error) return { ok: false, error: "Could not delete message." };

  revalidatePath("/messages");
  return { ok: true };
}
