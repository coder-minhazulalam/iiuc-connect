"use server";

import { revalidatePath } from "next/cache";

import { getCurrentUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function untypedDb(supabase: Awaited<ReturnType<typeof createClient>>): any {
  return supabase;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function sendConnectionRequest(
  recipientId: string,
): Promise<{ ok: boolean; status: "pending" | "accepted"; persisted: boolean }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, status: "pending", persisted: false };
  if (!UUID_RE.test(recipientId) || recipientId === user.id) {
    return { ok: true, status: "pending", persisted: false };
  }

  const supabase = await createClient();
  const db = untypedDb(supabase);

  const { error } = await db.from("connections").insert({
    requester_id: user.id,
    recipient_id: recipientId,
    status: "pending",
  });

  if (error) {
    return { ok: true, status: "pending", persisted: false };
  }

  revalidatePath(`/members/${recipientId}`);
  revalidatePath("/notifications");
  return { ok: true, status: "pending", persisted: true };
}

export async function respondConnectionRequest(
  connectionId: string,
  decision: "accepted" | "rejected",
): Promise<{ ok: boolean }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false };
  if (!UUID_RE.test(connectionId)) return { ok: true };

  const supabase = await createClient();
  const db = untypedDb(supabase);

  await db
    .from("connections")
    .update({ status: decision, decided_at: new Date().toISOString() })
    .eq("id", connectionId)
    .eq("recipient_id", user.id);

  revalidatePath("/notifications");
  revalidatePath("/directory");
  return { ok: true };
}
