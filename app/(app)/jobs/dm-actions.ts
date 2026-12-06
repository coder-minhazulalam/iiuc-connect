"use server";

import { revalidatePath } from "next/cache";

import { getCurrentUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function untypedDb(supabase: Awaited<ReturnType<typeof createClient>>): any {
  return supabase;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function sendJobDirectMessage(input: {
  recipientId?: string | null;
  recipientName: string;
  jobId: string;
  jobTitle: string;
  body: string;
}): Promise<{ ok: boolean; id?: string; persisted?: boolean; error?: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Please sign in first." };

  const trimmed = input.body.trim();
  if (!trimmed) return { ok: false, error: "Message cannot be empty." };
  if (trimmed.length > 2000) {
    return { ok: false, error: "Message is too long (max 2000 characters)." };
  }

  const supabase = await createClient();
  const db = untypedDb(supabase);

  const recipientUuid =
    input.recipientId && UUID_RE.test(input.recipientId) ? input.recipientId : null;

  const { data, error } = await db
    .from("direct_messages")
    .insert({
      sender_id: user.id,
      recipient_id: recipientUuid,
      recipient_name: input.recipientName,
      job_id: input.jobId,
      job_title: input.jobTitle,
      body: trimmed,
    })
    .select("id")
    .single();

  if (error) {
    return {
      ok: true,
      id: `local-dm-${Date.now()}`,
      persisted: false,
    };
  }

  revalidatePath(`/jobs/${input.jobId}`);
  return { ok: true, id: String(data.id), persisted: true };
}
